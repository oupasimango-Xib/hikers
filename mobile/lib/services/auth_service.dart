import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:shared_preferences/shared_preferences.dart';

class HikersAuthUser {
  final String id;
  final String phone;
  final String name;
  final String role; // 'passenger' or 'driver'
  final String? email;
  final String? saIdNumber;
  final String? vehicleMake;
  final String? vehicleModel;
  final String? vehiclePlate;
  final String? prdpNumber;
  final String? accessToken;

  const HikersAuthUser({
    required this.id,
    required this.phone,
    required this.name,
    required this.role,
    this.email,
    this.saIdNumber,
    this.vehicleMake,
    this.vehicleModel,
    this.vehiclePlate,
    this.prdpNumber,
    this.accessToken,
  });

  Map<String, dynamic> toJson() => {
        'id': id,
        'phone': phone,
        'name': name,
        'role': role,
        if (email != null) 'email': email,
        if (saIdNumber != null) 'saIdNumber': saIdNumber,
        if (vehicleMake != null) 'vehicleMake': vehicleMake,
        if (vehicleModel != null) 'vehicleModel': vehicleModel,
        if (vehiclePlate != null) 'vehiclePlate': vehiclePlate,
        if (prdpNumber != null) 'prdpNumber': prdpNumber,
        if (accessToken != null) 'accessToken': accessToken,
      };

  factory HikersAuthUser.fromJson(Map<String, dynamic> json) {
    return HikersAuthUser(
      id: (json['id'] ?? 'local-${json['phone']}').toString(),
      phone: (json['phone'] ?? '').toString(),
      name: (json['name'] ?? 'Hikers User').toString(),
      role: (json['role'] ?? 'passenger').toString(),
      email: json['email'] as String?,
      saIdNumber: json['saIdNumber'] as String?,
      vehicleMake: json['vehicleMake'] as String?,
      vehicleModel: json['vehicleModel'] as String?,
      vehiclePlate: json['vehiclePlate'] as String?,
      prdpNumber: json['prdpNumber'] as String?,
      accessToken: json['accessToken'] as String?,
    );
  }
}

class OtpRequestResult {
  final bool ok;
  final String message;
  final String? errorCode; // 'NOT_REGISTERED' | 'ALREADY_REGISTERED' | 'ERROR'
  final String? debugCode;

  const OtpRequestResult({
    required this.ok,
    required this.message,
    this.errorCode,
    this.debugCode,
  });
}

class OtpVerifyResult {
  final bool ok;
  final String message;
  final HikersAuthUser? user;

  const OtpVerifyResult({
    required this.ok,
    required this.message,
    this.user,
  });
}

class AuthService {
  static const String _storageKey = 'hikers_registered_users_v1';
  static const String baseUrl = 'http://localhost:4000';

  final bool useBackend;
  final Dio _dio;

  AuthService({this.useBackend = true})
      : _dio = Dio(
          BaseOptions(
            baseUrl: baseUrl,
            connectTimeout: const Duration(seconds: 2),
            receiveTimeout: const Duration(seconds: 3),
          ),
        );

  // Pre-seeded accounts matching backend/src/seed.ts for offline/demo resilience
  static final Map<String, Map<String, dynamic>> _seedAccounts = {
    '+27831234567': {
      'id': 'seed-rider-naledi',
      'phone': '+27831234567',
      'name': 'Naledi Sithole',
      'email': 'naledi.sithole@wits.ac.za',
      'role': 'passenger',
    },
    '+27832345678': {
      'id': 'seed-rider-david',
      'phone': '+27832345678',
      'name': 'David Meyer',
      'email': 'david.meyer@investec.co.za',
      'role': 'passenger',
    },
    '+27821110001': {
      'id': 'seed-driver-sipho',
      'phone': '+27821110001',
      'name': 'Sipho Ndlovu',
      'email': 'sipho.ndlovu@gmail.com',
      'role': 'driver',
      'vehicleMake': 'Toyota',
      'vehicleModel': 'Corolla Quest',
      'vehiclePlate': 'GP 849-210',
      'prdpNumber': 'PRDP-GP-2026-091',
    },
    '+27821110002': {
      'id': 'seed-driver-thabo',
      'phone': '+27821110002',
      'name': 'Thabo Mokoena',
      'role': 'driver',
      'vehicleMake': 'Toyota',
      'vehicleModel': 'Hilux Double Cab (Bakkie)',
      'vehiclePlate': 'GP 512-998',
      'prdpNumber': 'PRDP-GP-2026-440',
    },
  };

  /// Normalize South African phone formats (e.g. "082 123 4567" -> "+27821234567")
  static String normalizePhone(String input) {
    final cleaned = input.replaceAll(RegExp(r'[\s\-\(\)]'), '').trim();
    if (cleaned.isEmpty) return '';
    if (cleaned.startsWith('+27')) return cleaned;
    if (cleaned.startsWith('27') && cleaned.length >= 11) return '+$cleaned';
    if (cleaned.startsWith('0')) return '+27${cleaned.substring(1)}';
    return '+27$cleaned';
  }

  /// Validate 13-digit South African ID number (YYMMDDSSSSCAZ)
  static bool isValidSaId(String input) {
    final cleaned = input.replaceAll(RegExp(r'\s+'), '').trim();
    if (!RegExp(r'^\d{13}$').hasMatch(cleaned)) return false;
    final month = int.tryParse(cleaned.substring(2, 4)) ?? 0;
    final day = int.tryParse(cleaned.substring(4, 6)) ?? 0;
    return month >= 1 && month <= 12 && day >= 1 && day <= 31;
  }

  Future<Map<String, Map<String, dynamic>>> _loadLocalUsers() async {
    final users = Map<String, Map<String, dynamic>>.from(_seedAccounts);
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_storageKey);
      if (raw != null && raw.isNotEmpty) {
        final decoded = jsonDecode(raw) as Map<String, dynamic>;
        decoded.forEach((key, value) {
          if (value is Map<String, dynamic>) {
            users[key] = value;
          }
        });
      }
    } catch (_) {
      // Ignore storage errors in restricted environments
    }
    return users;
  }

  Future<void> _saveLocalUser(HikersAuthUser user) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_storageKey);
      final Map<String, dynamic> stored =
          (raw != null && raw.isNotEmpty) ? jsonDecode(raw) as Map<String, dynamic> : {};
      stored[user.phone] = user.toJson();
      await prefs.setString(_storageKey, jsonEncode(stored));
    } catch (_) {
      // Ignore storage errors in restricted environments
    }
  }

  Future<OtpRequestResult> requestOtp({
    required String phone,
    required String role,
    required String mode, // 'login' | 'register'
  }) async {
    final normalized = normalizePhone(phone);
    if (normalized.length < 11) {
      return const OtpRequestResult(
        ok: false,
        errorCode: 'ERROR',
        message: 'Please enter a valid South African phone number.',
      );
    }

    // 1. Try live NestJS backend API first
    if (useBackend) {
      try {
        final response = await _dio.post(
          '/auth/request-otp',
          data: {
            'phone': normalized,
            'role': role,
            'mode': mode,
          },
        );
        final data = response.data as Map<String, dynamic>;
        return OtpRequestResult(
          ok: true,
          message: (data['message'] ?? 'Verification code sent via SMS').toString(),
          debugCode: data['debugCode']?.toString() ?? '123456',
        );
      } on DioException catch (e) {
        final status = e.response?.statusCode;
        final body = e.response?.data;
        final serverMessage = (body is Map && body['message'] != null)
            ? (body['message'] is List ? (body['message'] as List).join(', ') : body['message'].toString())
            : null;

        if (status == 404) {
          return OtpRequestResult(
            ok: false,
            errorCode: 'NOT_REGISTERED',
            message: serverMessage ?? 'Account not registered. Please register first.',
          );
        }
        if (status == 409) {
          return OtpRequestResult(
            ok: false,
            errorCode: 'ALREADY_REGISTERED',
            message: serverMessage ?? 'Phone number already registered. Please log in instead.',
          );
        }
        if (status != null && status >= 400 && status < 500 && serverMessage != null) {
          return OtpRequestResult(
            ok: false,
            errorCode: 'ERROR',
            message: serverMessage,
          );
        }
        // Network unreachable -> fall back to local registered user validation
      } catch (_) {
        // Fall back to local registered user validation
      }
    }

    // 2. Local validation fallback when backend API is offline
    final localUsers = await _loadLocalUsers();
    final existing = localUsers[normalized];

    if (mode == 'login' && existing == null) {
      return const OtpRequestResult(
        ok: false,
        errorCode: 'NOT_REGISTERED',
        message: 'Account not registered yet. Please register first.',
      );
    }

    if (mode == 'register' && existing != null) {
      return const OtpRequestResult(
        ok: false,
        errorCode: 'ALREADY_REGISTERED',
        message: 'Phone number already registered. Please log in instead.',
      );
    }

    return const OtpRequestResult(
      ok: true,
      message: 'Verification code sent (Dev OTP: 123456)',
      debugCode: '123456',
    );
  }

  Future<OtpVerifyResult> verifyOtp({
    required String phone,
    required String code,
    required String role,
    required String mode, // 'login' | 'register'
    String? name,
    String? email,
    String? saIdNumber,
    String? vehicleMake,
    String? vehicleModel,
    String? vehiclePlate,
    String? prdpNumber,
  }) async {
    final normalized = normalizePhone(phone);
    final trimmedCode = code.trim();
    final cleanedSaId = saIdNumber?.replaceAll(RegExp(r'\s+'), '').trim();

    if (trimmedCode.length < 4) {
      return const OtpVerifyResult(
        ok: false,
        message: 'Please enter the 6-digit verification code.',
      );
    }

    if (mode == 'register' && (cleanedSaId == null || !isValidSaId(cleanedSaId))) {
      return const OtpVerifyResult(
        ok: false,
        message: 'Valid 13-digit South African ID number is required.',
      );
    }

    // 1. Try live NestJS backend API first
    if (useBackend) {
      try {
        final response = await _dio.post(
          '/auth/verify-otp',
          data: {
            'phone': normalized,
            'code': trimmedCode,
            'mode': mode,
            if (name != null && name.trim().isNotEmpty) 'name': name.trim(),
            if (email != null && email.trim().isNotEmpty) 'email': email.trim(),
            if (cleanedSaId != null && cleanedSaId.isNotEmpty) 'saIdNumber': cleanedSaId,
            if (vehicleMake != null && vehicleMake.trim().isNotEmpty) 'vehicleMake': vehicleMake.trim(),
            if (vehicleModel != null && vehicleModel.trim().isNotEmpty) 'vehicleModel': vehicleModel.trim(),
            if (vehiclePlate != null && vehiclePlate.trim().isNotEmpty) 'vehiclePlate': vehiclePlate.trim(),
            if (prdpNumber != null && prdpNumber.trim().isNotEmpty) 'prdpNumber': prdpNumber.trim(),
          },
        );

        final data = response.data as Map<String, dynamic>;
        final userJson = Map<String, dynamic>.from(data['user'] as Map);
        userJson['accessToken'] = data['accessToken'];
        final user = HikersAuthUser.fromJson(userJson);
        await _saveLocalUser(user);

        return OtpVerifyResult(
          ok: true,
          message: mode == 'register' ? 'Registration complete!' : 'Welcome back!',
          user: user,
        );
      } on DioException catch (e) {
        final status = e.response?.statusCode;
        final body = e.response?.data;
        final serverMessage = (body is Map && body['message'] != null)
            ? body['message'].toString()
            : null;

        if (status != null && status >= 400 && status < 500 && serverMessage != null) {
          return OtpVerifyResult(
            ok: false,
            message: serverMessage,
          );
        }
        // Network unreachable -> fall back to local verification
      } catch (_) {
        // Fall back to local verification
      }
    }

    // 2. Local fallback when backend API is offline
    if (trimmedCode != '123456') {
      return const OtpVerifyResult(
        ok: false,
        message: 'Invalid verification code. Use 123456 in dev mode.',
      );
    }

    final localUsers = await _loadLocalUsers();
    final existing = localUsers[normalized];

    if (mode == 'login') {
      if (existing == null) {
        return const OtpVerifyResult(
          ok: false,
          message: 'Account not registered yet. Please register first.',
        );
      }
      return OtpVerifyResult(
        ok: true,
        message: 'Welcome back!',
        user: HikersAuthUser.fromJson(existing),
      );
    }

    // Register new user locally
    if (existing != null) {
      return const OtpVerifyResult(
        ok: false,
        message: 'Phone number already registered. Please log in instead.',
      );
    }

    final newUser = HikersAuthUser(
      id: 'local-${DateTime.now().millisecondsSinceEpoch}',
      phone: normalized,
      name: (name != null && name.trim().isNotEmpty)
          ? name.trim()
          : (role == 'driver' ? 'Driver Partner' : 'Hikers Rider'),
      role: role,
      email: email?.trim(),
      saIdNumber: cleanedSaId,
      vehicleMake: vehicleMake?.trim(),
      vehicleModel: vehicleModel?.trim(),
      vehiclePlate: vehiclePlate?.trim(),
      prdpNumber: prdpNumber?.trim(),
    );
    await _saveLocalUser(newUser);

    return OtpVerifyResult(
      ok: true,
      message: 'Account registered!',
      user: newUser,
    );
  }
}
