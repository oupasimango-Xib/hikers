import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:intl/intl.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'photo_picker.dart';

class HikersAuthUser {
  final String id;
  final String phone;
  final String name;
  final String role; // 'passenger' | 'driver' | 'admin' | 'safety_ops'
  final String status; // 'active' | 'pending_verification' | 'suspended'
  final String verificationStatus; // 'unverified' | 'submitted' | 'verified' | 'rejected'
  final String? email;
  final String? saIdNumber;
  final String? licenseNumber;
  final String? vehicleMake;
  final String? vehicleModel;
  final String? vehiclePlate;
  final String? vehicleColor;
  final String? vehicleClass;
  final String? prdpNumber;
  final String? profilePhotoUrl;
  final String? idDocumentPhotoUrl;
  final String? vehiclePhotoUrl;
  final bool photoVerified;
  final String? emergencyContactName;
  final String? emergencyContactPhone;
  final double rating;
  final String? accessToken;
  final bool isOnline;
  final String subscriptionPlan; // 'weekly_starter' | 'monthly_pro' | 'fleet_unlimited'
  final String subscriptionStatus; // 'active' | 'trial' | 'past_due' | 'expired'
  final double subscriptionFeeZar;
  final String? subscriptionExpiresAt;
  final String vehiclePlanType; // 'own_car' | 'vehicle_finance' | 'long_term_rental'
  final int? monthlyKmPackage;

  const HikersAuthUser({
    required this.id,
    required this.phone,
    required this.name,
    required this.role,
    this.status = 'active',
    this.verificationStatus = 'verified',
    this.email,
    this.saIdNumber,
    this.licenseNumber,
    this.vehicleMake,
    this.vehicleModel,
    this.vehiclePlate,
    this.vehicleColor,
    this.vehicleClass,
    this.prdpNumber,
    this.profilePhotoUrl,
    this.idDocumentPhotoUrl,
    this.vehiclePhotoUrl,
    this.photoVerified = false,
    this.emergencyContactName,
    this.emergencyContactPhone,
    this.rating = 5.0,
    this.accessToken,
    this.isOnline = false,
    this.subscriptionPlan = 'monthly_pro',
    this.subscriptionStatus = 'active',
    this.subscriptionFeeZar = 999.0,
    this.subscriptionExpiresAt,
    this.vehiclePlanType = 'own_car',
    this.monthlyKmPackage,
  });

  bool get isAdminRole => role == 'admin' || role == 'safety_ops';
  bool get isDriverVerified => verificationStatus == 'verified';
  bool get isAccountVerified =>
      verificationStatus == 'verified' &&
      photoVerified &&
      profilePhotoUrl != null &&
      profilePhotoUrl!.isNotEmpty &&
      (role != 'passenger' ||
          (idDocumentPhotoUrl != null &&
              idDocumentPhotoUrl!.isNotEmpty &&
              saIdNumber != null &&
              saIdNumber!.trim().length == 13));

  String get subscriptionPlanLabel {
    switch (subscriptionPlan) {
      case 'weekly_starter':
        return 'Starter Weekly (R${subscriptionFeeZar.toStringAsFixed(0)}/wk)';
      case 'fleet_unlimited':
        return 'Fleet Unlimited (R${subscriptionFeeZar.toStringAsFixed(0)}/mo)';
      default:
        return 'Pro Monthly (R${subscriptionFeeZar.toStringAsFixed(0)}/mo)';
    }
  }

  String get vehiclePlanLabel {
    switch (vehiclePlanType) {
      case 'vehicle_finance':
        return 'Vehicle Finance (from R3,500/mo)';
      case 'long_term_rental':
        final km = monthlyKmPackage != null ? ' • $monthlyKmPackage km/mo' : '';
        return 'Long-Term Rental$km';
      default:
        return 'Own Car (Zero Commission)';
    }
  }

  HikersAuthUser copyWith({
    String? name,
    String? email,
    String? status,
    String? verificationStatus,
    String? profilePhotoUrl,
    String? idDocumentPhotoUrl,
    String? vehiclePhotoUrl,
    bool? photoVerified,
    String? emergencyContactName,
    String? emergencyContactPhone,
    bool? isOnline,
    String? accessToken,
    String? subscriptionPlan,
    String? subscriptionStatus,
    double? subscriptionFeeZar,
    String? subscriptionExpiresAt,
    String? vehiclePlanType,
    int? monthlyKmPackage,
  }) {
    return HikersAuthUser(
      id: id,
      phone: phone,
      name: name ?? this.name,
      role: role,
      status: status ?? this.status,
      verificationStatus: verificationStatus ?? this.verificationStatus,
      email: email ?? this.email,
      saIdNumber: saIdNumber,
      licenseNumber: licenseNumber,
      vehicleMake: vehicleMake,
      vehicleModel: vehicleModel,
      vehiclePlate: vehiclePlate,
      vehicleColor: vehicleColor,
      vehicleClass: vehicleClass,
      prdpNumber: prdpNumber,
      profilePhotoUrl: profilePhotoUrl ?? this.profilePhotoUrl,
      idDocumentPhotoUrl: idDocumentPhotoUrl ?? this.idDocumentPhotoUrl,
      vehiclePhotoUrl: vehiclePhotoUrl ?? this.vehiclePhotoUrl,
      photoVerified: photoVerified ?? this.photoVerified,
      emergencyContactName: emergencyContactName ?? this.emergencyContactName,
      emergencyContactPhone: emergencyContactPhone ?? this.emergencyContactPhone,
      rating: rating,
      accessToken: accessToken ?? this.accessToken,
      isOnline: isOnline ?? this.isOnline,
      subscriptionPlan: subscriptionPlan ?? this.subscriptionPlan,
      subscriptionStatus: subscriptionStatus ?? this.subscriptionStatus,
      subscriptionFeeZar: subscriptionFeeZar ?? this.subscriptionFeeZar,
      subscriptionExpiresAt: subscriptionExpiresAt ?? this.subscriptionExpiresAt,
      vehiclePlanType: vehiclePlanType ?? this.vehiclePlanType,
      monthlyKmPackage: monthlyKmPackage ?? this.monthlyKmPackage,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'phone': phone,
        'name': name,
        'role': role,
        'status': status,
        'verificationStatus': verificationStatus,
        'photoVerified': photoVerified,
        'rating': rating,
        'isOnline': isOnline,
        'subscriptionPlan': subscriptionPlan,
        'subscriptionStatus': subscriptionStatus,
        'subscriptionFeeZar': subscriptionFeeZar,
        'vehiclePlanType': vehiclePlanType,
        if (subscriptionExpiresAt != null) 'subscriptionExpiresAt': subscriptionExpiresAt,
        if (monthlyKmPackage != null) 'monthlyKmPackage': monthlyKmPackage,
        if (email != null) 'email': email,
        if (saIdNumber != null) 'saIdNumber': saIdNumber,
        if (licenseNumber != null) 'licenseNumber': licenseNumber,
        if (vehicleMake != null) 'vehicleMake': vehicleMake,
        if (vehicleModel != null) 'vehicleModel': vehicleModel,
        if (vehiclePlate != null) 'vehiclePlate': vehiclePlate,
        if (vehicleColor != null) 'vehicleColor': vehicleColor,
        if (vehicleClass != null) 'vehicleClass': vehicleClass,
        if (prdpNumber != null) 'prdpNumber': prdpNumber,
        if (profilePhotoUrl != null) 'profilePhotoUrl': profilePhotoUrl,
        if (idDocumentPhotoUrl != null) 'idDocumentPhotoUrl': idDocumentPhotoUrl,
        if (vehiclePhotoUrl != null) 'vehiclePhotoUrl': vehiclePhotoUrl,
        if (emergencyContactName != null) 'emergencyContactName': emergencyContactName,
        if (emergencyContactPhone != null) 'emergencyContactPhone': emergencyContactPhone,
        if (accessToken != null) 'accessToken': accessToken,
      };

  factory HikersAuthUser.fromJson(Map<String, dynamic> json) {
    final role = (json['role'] ?? 'passenger').toString();
    final subPlan = (json['subscriptionPlan'] ?? 'monthly_pro').toString();
    final defaultFee = subPlan == 'weekly_starter'
        ? 299.0
        : subPlan == 'fleet_unlimited'
            ? 1499.0
            : 999.0;
    return HikersAuthUser(
      id: (json['id'] ?? 'local-${json['phone']}').toString(),
      phone: (json['phone'] ?? '').toString(),
      name: (json['name'] ?? 'Hikers User').toString(),
      role: role,
      status: (json['status'] ?? 'active').toString(),
      verificationStatus: (json['verificationStatus'] ??
              (role == 'driver' ? 'submitted' : 'verified'))
          .toString(),
      isOnline: json['isOnline'] == true,
      email: json['email'] as String?,
      saIdNumber: json['saIdNumber'] as String?,
      licenseNumber: json['licenseNumber'] as String?,
      vehicleMake: json['vehicleMake'] as String?,
      vehicleModel: json['vehicleModel'] as String?,
      vehiclePlate: json['vehiclePlate'] as String?,
      vehicleColor: json['vehicleColor'] as String?,
      vehicleClass: json['vehicleClass'] as String?,
      prdpNumber: json['prdpNumber'] as String?,
      profilePhotoUrl: json['profilePhotoUrl'] as String?,
      idDocumentPhotoUrl: json['idDocumentPhotoUrl'] as String?,
      vehiclePhotoUrl: json['vehiclePhotoUrl'] as String?,
      photoVerified: json['photoVerified'] == true,
      emergencyContactName: json['emergencyContactName'] as String?,
      emergencyContactPhone: json['emergencyContactPhone'] as String?,
      rating: (json['rating'] is num)
          ? (json['rating'] as num).toDouble()
          : double.tryParse((json['rating'] ?? '5.0').toString()) ?? 5.0,
      accessToken: json['accessToken'] as String?,
      subscriptionPlan: subPlan,
      subscriptionStatus: (json['subscriptionStatus'] ?? 'active').toString(),
      subscriptionFeeZar: (json['subscriptionFeeZar'] is num)
          ? (json['subscriptionFeeZar'] as num).toDouble()
          : double.tryParse((json['subscriptionFeeZar'] ?? '').toString()) ?? defaultFee,
      subscriptionExpiresAt: json['subscriptionExpiresAt']?.toString(),
      vehiclePlanType: (json['vehiclePlanType'] ?? 'own_car').toString(),
      monthlyKmPackage: (json['monthlyKmPackage'] is num)
          ? (json['monthlyKmPackage'] as num).toInt()
          : int.tryParse((json['monthlyKmPackage'] ?? '').toString()),
    );
  }
}

class OtpRequestResult {
  final bool ok;
  final String message;
  final String? errorCode; // 'NOT_REGISTERED' | 'ALREADY_REGISTERED' | 'FORBIDDEN' | 'ERROR'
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

  static String formatTimestamp(DateTime dt) {
    final local = dt.toLocal();
    final now = DateTime.now().toLocal();
    final today = DateTime(now.year, now.month, now.day);
    final targetDay = DateTime(local.year, local.month, local.day);
    final diffDays = today.difference(targetDay).inDays;
    final hhmm = DateFormat('HH:mm').format(local);
    if (diffDays == 0) return 'Today, $hhmm';
    if (diffDays == 1) return 'Yesterday, $hhmm';
    return DateFormat('dd MMM, HH:mm').format(local);
  }

  static String formatIsoTimestamp(String? iso) {
    if (iso == null || iso.isEmpty) return formatTimestamp(DateTime.now());
    final parsed = DateTime.tryParse(iso);
    return parsed != null ? formatTimestamp(parsed) : iso;
  }

  static String relativeIsoDate(int daysFromNow) =>
      DateTime.now().add(Duration(days: daysFromNow)).toIso8601String().substring(0, 10);

  // Pre-seeded accounts matching backend/src/seed.ts with live dates relative to now
  static Map<String, Map<String, dynamic>> get _seedAccounts => {
    '+27820000001': {
      'id': 'seed-admin-ops',
      'phone': '+27820000001',
      'name': 'HIKERS Safety Command',
      'email': 'dispatch@hikers.co.za',
      'role': 'safety_ops',
      'verificationStatus': 'verified',
    },
    '+27831234567': {
      'id': 'seed-rider-naledi',
      'phone': '+27831234567',
      'name': 'Naledi Sithole',
      'email': 'naledi.sithole@wits.ac.za',
      'saIdNumber': '9405120184083',
      'role': 'passenger',
      'verificationStatus': 'verified',
      'photoVerified': true,
      'profilePhotoUrl': buildVerifiedSnapshotDataUrl(kind: 'selfie'),
      'idDocumentPhotoUrl': buildVerifiedSnapshotDataUrl(kind: 'id'),
    },
    '+27832345678': {
      'id': 'seed-rider-david',
      'phone': '+27832345678',
      'name': 'David Meyer',
      'email': 'david.meyer@investec.co.za',
      'saIdNumber': '8802195042081',
      'role': 'passenger',
      'verificationStatus': 'unverified',
      'photoVerified': false,
    },
    '+27725550192': {
      'id': 'pax-2',
      'phone': '+27725550192',
      'name': 'Tshepo Ramaphosa',
      'email': 'tshepo.polokwane@gmail.com',
      'saIdNumber': '9208145109081',
      'role': 'passenger',
      'verificationStatus': 'verified',
      'photoVerified': true,
      'profilePhotoUrl': buildVerifiedSnapshotDataUrl(kind: 'selfie'),
      'idDocumentPhotoUrl': buildVerifiedSnapshotDataUrl(kind: 'id'),
      'emergencyContactName': 'Mmapula Ramaphosa',
      'emergencyContactPhone': '+27829012233',
    },
    '+27849123344': {
      'id': 'pax-3',
      'phone': '+27849123344',
      'name': 'Karabo Molefe',
      'email': 'karabo.hatfield@tuks.co.za',
      'saIdNumber': '9803210234085',
      'role': 'passenger',
      'verificationStatus': 'unverified',
      'photoVerified': false,
      'emergencyContactName': 'Thandi Molefe',
      'emergencyContactPhone': '+27837771234',
    },
    '+27821110001': {
      'id': 'seed-driver-sipho',
      'phone': '+27821110001',
      'name': 'Sipho Ndlovu',
      'email': 'sipho.ndlovu@gmail.com',
      'saIdNumber': '8904125123084',
      'role': 'driver',
      'verificationStatus': 'verified',
      'licenseNumber': 'ZA-DL-890412-A',
      'prdpNumber': 'PRDP-GP-2026-091',
      'vehicleMake': 'Toyota',
      'vehicleModel': 'Corolla Quest',
      'vehiclePlate': 'GP 849-210',
      'vehicleColor': 'Silver',
      'vehicleClass': 'standard',
      'subscriptionPlan': 'monthly_pro',
      'subscriptionStatus': 'active',
      'subscriptionFeeZar': 999.0,
      'subscriptionExpiresAt': relativeIsoDate(21),
      'vehiclePlanType': 'own_car',
      'isOnline': true,
    },
    '+27821110002': {
      'id': 'seed-driver-thabo',
      'phone': '+27821110002',
      'name': 'Thabo Mokoena',
      'saIdNumber': '8607155321089',
      'role': 'driver',
      'verificationStatus': 'verified',
      'licenseNumber': 'ZA-DL-773412-B',
      'prdpNumber': 'PRDP-GP-2026-440',
      'vehicleMake': 'Toyota',
      'vehicleModel': 'Hilux Double Cab (Bakkie)',
      'vehiclePlate': 'GP 512-998',
      'vehicleColor': 'White',
      'vehicleClass': 'bakkie',
      'subscriptionPlan': 'fleet_unlimited',
      'subscriptionStatus': 'active',
      'subscriptionFeeZar': 1499.0,
      'subscriptionExpiresAt': relativeIsoDate(28),
      'vehiclePlanType': 'vehicle_finance',
      'isOnline': true,
    },
    '+27821110003': {
      'id': 'seed-driver-pieter',
      'phone': '+27821110003',
      'name': 'Pieter van der Merwe',
      'email': 'pieter.vdm@outlook.com',
      'saIdNumber': '8405195201083',
      'role': 'driver',
      'verificationStatus': 'verified',
      'licenseNumber': 'ZA-DL-651239-C',
      'prdpNumber': 'PRDP-GP-2025-102',
      'vehicleMake': 'Toyota',
      'vehicleModel': 'Rumion 7-Seater (Midrand GP)',
      'vehiclePlate': 'GP 394-821',
      'vehicleColor': 'Metallic Grey',
      'vehicleClass': 'xl',
      'subscriptionPlan': 'monthly_pro',
      'subscriptionStatus': 'active',
      'subscriptionFeeZar': 999.0,
      'subscriptionExpiresAt': relativeIsoDate(24),
      'vehiclePlanType': 'own_car',
      'isOnline': true,
    },
    '+27821110004': {
      'id': 'seed-driver-nomsa',
      'phone': '+27821110004',
      'name': 'Nomsa Khumalo',
      'email': 'nomsa.khumalo@gmail.com',
      'saIdNumber': '9008140194085',
      'role': 'driver',
      'verificationStatus': 'verified',
      'licenseNumber': 'ZA-DL-918234-A',
      'prdpNumber': 'PRDP-LP-2026-215',
      'vehicleMake': 'Volkswagen',
      'vehicleModel': 'Polo Sedan (Tzaneen LP)',
      'vehiclePlate': 'LP 712-441',
      'vehicleColor': 'Deep Blue',
      'vehicleClass': 'comfort',
      'subscriptionPlan': 'monthly_pro',
      'subscriptionStatus': 'active',
      'subscriptionFeeZar': 999.0,
      'subscriptionExpiresAt': relativeIsoDate(22),
      'vehiclePlanType': 'own_car',
      'isOnline': true,
    },
    '+27821110005': {
      'id': 'seed-driver-lwazi',
      'phone': '+27821110005',
      'name': 'Lwazi Dlamini',
      'email': 'lwazi.dlamini@gmail.com',
      'saIdNumber': '9503185102087',
      'role': 'driver',
      'verificationStatus': 'submitted',
      'licenseNumber': 'ZA-DL-991204-A',
      'prdpNumber': 'PRDP-GP-2026-991',
      'vehicleMake': 'Toyota',
      'vehicleModel': 'Starlet',
      'vehiclePlate': 'GP 632-119',
      'vehicleColor': 'Red',
      'vehicleClass': 'standard',
      'subscriptionPlan': 'weekly_starter',
      'subscriptionStatus': 'trial',
      'subscriptionFeeZar': 299.0,
      'vehiclePlanType': 'own_car',
      'isOnline': false,
    },
    '+27712345678': {
      'id': 'app-2',
      'phone': '+27712345678',
      'name': 'Kagiso Radebe',
      'saIdNumber': '9204105112084',
      'role': 'driver',
      'verificationStatus': 'submitted',
      'licenseNumber': 'ZA-DL-773412',
      'prdpNumber': 'PRDP-GP-2026-440',
      'vehicleMake': 'Isuzu',
      'vehicleModel': 'D-Max Bakkie',
      'vehiclePlate': 'GP 901-523',
      'vehicleColor': 'White',
      'vehicleClass': 'bakkie',
      'subscriptionPlan': 'monthly_pro',
      'subscriptionStatus': 'trial',
      'subscriptionFeeZar': 999.0,
      'vehiclePlanType': 'vehicle_finance',
      'isOnline': false,
    },
    '+27821110006': {
      'id': 'seed-driver-kabelo',
      'phone': '+27821110006',
      'name': 'Kabelo Mampa',
      'email': 'kabelo.polokwane@hikers.co.za',
      'saIdNumber': '9108245214082',
      'role': 'driver',
      'verificationStatus': 'verified',
      'licenseNumber': 'ZA-DL-614509-LP',
      'prdpNumber': 'PRDP-LP-2026-304',
      'vehicleMake': 'Toyota',
      'vehicleModel': 'Corolla Quest (Polokwane)',
      'vehiclePlate': 'LP 412-890',
      'vehicleColor': 'White',
      'vehicleClass': 'standard',
      'subscriptionPlan': 'monthly_pro',
      'subscriptionStatus': 'active',
      'subscriptionFeeZar': 999.0,
      'subscriptionExpiresAt': relativeIsoDate(21),
      'vehiclePlanType': 'long_term_rental',
      'monthlyKmPackage': 6000,
      'isOnline': true,
    },
    '+27821110007': {
      'id': 'seed-driver-mpho',
      'phone': '+27821110007',
      'name': 'Mpho Chauke',
      'email': 'mpho.pretoria@hikers.co.za',
      'saIdNumber': '8711035412088',
      'role': 'driver',
      'verificationStatus': 'verified',
      'licenseNumber': 'ZA-DL-509812-GP',
      'prdpNumber': 'PRDP-GP-2026-718',
      'vehicleMake': 'Suzuki',
      'vehicleModel': 'Ertiga XL (Pretoria)',
      'vehiclePlate': 'GP 718-304',
      'vehicleColor': 'Silver',
      'vehicleClass': 'xl',
      'subscriptionPlan': 'fleet_unlimited',
      'subscriptionStatus': 'past_due',
      'subscriptionFeeZar': 1499.0,
      'subscriptionExpiresAt': relativeIsoDate(-2),
      'vehiclePlanType': 'long_term_rental',
      'monthlyKmPackage': 8000,
      'isOnline': true,
    },
    '+27821110008': {
      'id': 'seed-driver-rendani',
      'phone': '+27821110008',
      'name': 'Rendani Netshivhazwaulu',
      'email': 'rendani.venda@gmail.com',
      'saIdNumber': '9306195321081',
      'role': 'driver',
      'verificationStatus': 'submitted',
      'licenseNumber': 'ZA-DL-881230-LP',
      'prdpNumber': 'PRDP-LP-2026-512',
      'vehicleMake': 'Toyota',
      'vehicleModel': 'Hilux Bakkie (Thohoyandou)',
      'vehiclePlate': 'LP 908-311',
      'vehicleColor': 'Grey',
      'vehicleClass': 'bakkie',
      'subscriptionPlan': 'weekly_starter',
      'subscriptionStatus': 'active',
      'subscriptionFeeZar': 299.0,
      'subscriptionExpiresAt': relativeIsoDate(6),
      'vehiclePlanType': 'long_term_rental',
      'monthlyKmPackage': 6000,
      'isOnline': false,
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

  static bool _roleMatchesPortal(String accountRole, String portalRole) {
    if (portalRole == 'admin' || portalRole == 'safety_ops') {
      return accountRole == 'admin' || accountRole == 'safety_ops';
    }
    return accountRole == portalRole;
  }

  Future<Map<String, Map<String, dynamic>>> _loadLocalUsers() async {
    final users = <String, Map<String, dynamic>>{};
    _seedAccounts.forEach((key, value) {
      users[key] = Map<String, dynamic>.from(value);
    });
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
    required String role, // 'passenger' | 'driver' | 'admin'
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

    if (mode == 'register' && (role == 'admin' || role == 'safety_ops')) {
      return const OtpRequestResult(
        ok: false,
        errorCode: 'FORBIDDEN',
        message: 'Admin accounts cannot be self-registered.',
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
        if (status == 403) {
          return OtpRequestResult(
            ok: false,
            errorCode: 'FORBIDDEN',
            message: serverMessage ?? 'Access denied for this portal.',
          );
        }
        if (status != null && status >= 400 && status < 500 && serverMessage != null) {
          return OtpRequestResult(
            ok: false,
            errorCode: 'ERROR',
            message: serverMessage,
          );
        }
      } catch (_) {
        // Network unreachable -> fall back to local registered user validation
      }
    }

    // 2. Local validation fallback when backend API is offline
    final localUsers = await _loadLocalUsers();
    final existing = localUsers[normalized];

    if (mode == 'login') {
      if (existing == null) {
        return const OtpRequestResult(
          ok: false,
          errorCode: 'NOT_REGISTERED',
          message: 'Account not registered yet. Please register first.',
        );
      }
      final existingRole = (existing['role'] ?? 'passenger').toString();
      if (!_roleMatchesPortal(existingRole, role)) {
        return OtpRequestResult(
          ok: false,
          errorCode: 'FORBIDDEN',
          message: 'Access denied: this number is registered as $existingRole, not $role.',
        );
      }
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
    String? licenseNumber,
    String? vehicleMake,
    String? vehicleModel,
    String? vehiclePlate,
    String? vehicleColor,
    String? vehicleClass,
    String? prdpNumber,
    String? profilePhotoUrl,
    String? idDocumentPhotoUrl,
    String? vehiclePhotoUrl,
    String? subscriptionPlan,
    double? subscriptionFeeZar,
    String? vehiclePlanType,
    int? monthlyKmPackage,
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

    if (mode == 'register' && (role == 'admin' || role == 'safety_ops')) {
      return const OtpVerifyResult(
        ok: false,
        message: 'Admin accounts cannot be self-registered.',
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
            if (licenseNumber != null && licenseNumber.trim().isNotEmpty) 'licenseNumber': licenseNumber.trim(),
            if (vehicleMake != null && vehicleMake.trim().isNotEmpty) 'vehicleMake': vehicleMake.trim(),
            if (vehicleModel != null && vehicleModel.trim().isNotEmpty) 'vehicleModel': vehicleModel.trim(),
            if (vehiclePlate != null && vehiclePlate.trim().isNotEmpty) 'vehiclePlate': vehiclePlate.trim(),
            if (vehicleColor != null && vehicleColor.trim().isNotEmpty) 'vehicleColor': vehicleColor.trim(),
            if (vehicleClass != null && vehicleClass.trim().isNotEmpty) 'vehicleClass': vehicleClass.trim(),
            if (prdpNumber != null && prdpNumber.trim().isNotEmpty) 'prdpNumber': prdpNumber.trim(),
            if (profilePhotoUrl != null && profilePhotoUrl.isNotEmpty) 'profilePhotoUrl': profilePhotoUrl,
            if (idDocumentPhotoUrl != null && idDocumentPhotoUrl.isNotEmpty) 'idDocumentPhotoUrl': idDocumentPhotoUrl,
            if (vehiclePhotoUrl != null && vehiclePhotoUrl.isNotEmpty) 'vehiclePhotoUrl': vehiclePhotoUrl,
            if (subscriptionPlan != null && subscriptionPlan.isNotEmpty) 'subscriptionPlan': subscriptionPlan,
            if (vehiclePlanType != null && vehiclePlanType.isNotEmpty) 'vehiclePlanType': vehiclePlanType,
            if (monthlyKmPackage != null) 'monthlyKmPackage': monthlyKmPackage,
          },
        );

        final data = response.data as Map<String, dynamic>;
        final userJson = Map<String, dynamic>.from(data['user'] as Map);
        userJson['accessToken'] = data['accessToken'];
        final user = HikersAuthUser.fromJson(userJson);

        if (!_roleMatchesPortal(user.role, role)) {
          return OtpVerifyResult(
            ok: false,
            message: 'Access denied: this account role (${user.role}) cannot access the $role app.',
          );
        }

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
      } catch (_) {
        // Network unreachable -> fall back to local verification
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
      final existingUser = HikersAuthUser.fromJson(existing);
      if (!_roleMatchesPortal(existingUser.role, role)) {
        return OtpVerifyResult(
          ok: false,
          message: 'Access denied: registered as ${existingUser.role}, not $role.',
        );
      }
      return OtpVerifyResult(
        ok: true,
        message: 'Welcome back!',
        user: existingUser,
      );
    }

    if (existing != null) {
      return const OtpVerifyResult(
        ok: false,
        message: 'Phone number already registered. Please log in instead.',
      );
    }

    final chosenSubPlan = subscriptionPlan ?? 'monthly_pro';
    final computedSubFee = subscriptionFeeZar ??
        (chosenSubPlan == 'weekly_starter'
            ? 299.0
            : chosenSubPlan == 'fleet_unlimited'
                ? 1499.0
                : 999.0);

    final newUser = HikersAuthUser(
      id: 'local-${DateTime.now().millisecondsSinceEpoch}',
      phone: normalized,
      name: (name != null && name.trim().isNotEmpty)
          ? name.trim()
          : (role == 'driver' ? 'Driver Partner' : 'Hikers Rider'),
      role: role,
      verificationStatus: role == 'driver'
          ? 'submitted'
          : (profilePhotoUrl != null &&
                  profilePhotoUrl.isNotEmpty &&
                  idDocumentPhotoUrl != null &&
                  idDocumentPhotoUrl.isNotEmpty
              ? 'verified'
              : 'unverified'),
      email: email?.trim(),
      saIdNumber: cleanedSaId,
      licenseNumber: licenseNumber?.trim(),
      vehicleMake: vehicleMake?.trim(),
      vehicleModel: vehicleModel?.trim(),
      vehiclePlate: vehiclePlate?.trim(),
      vehicleColor: vehicleColor?.trim(),
      vehicleClass: vehicleClass?.trim() ?? 'standard',
      prdpNumber: prdpNumber?.trim(),
      profilePhotoUrl: profilePhotoUrl,
      idDocumentPhotoUrl: idDocumentPhotoUrl,
      vehiclePhotoUrl: vehiclePhotoUrl,
      photoVerified: profilePhotoUrl != null &&
          profilePhotoUrl.isNotEmpty &&
          (role != 'passenger' || (idDocumentPhotoUrl != null && idDocumentPhotoUrl.isNotEmpty)),
      isOnline: false,
      subscriptionPlan: chosenSubPlan,
      subscriptionStatus: role == 'driver' ? 'trial' : 'active',
      subscriptionFeeZar: computedSubFee,
      vehiclePlanType: vehiclePlanType ?? 'own_car',
      monthlyKmPackage: monthlyKmPackage,
    );
    await _saveLocalUser(newUser);
    await _recordLocalSignupNotification(newUser);

    return OtpVerifyResult(
      ok: true,
      message: role == 'driver'
          ? 'Driver enrolment submitted for Admin approval.'
          : 'Account registered!',
      user: newUser,
    );
  }

  /// Refresh current user's profile (e.g., to check Admin approval of Driver enrolment)
  Future<HikersAuthUser> refreshProfile(HikersAuthUser current) async {
    if (useBackend && current.accessToken != null) {
      try {
        final response = await _dio.get(
          '/users/me',
          options: Options(headers: {'Authorization': 'Bearer ${current.accessToken}'}),
        );
        final json = Map<String, dynamic>.from(response.data as Map);
        json['accessToken'] = current.accessToken;
        final updated = HikersAuthUser.fromJson(json);
        await _saveLocalUser(updated);
        return updated;
      } catch (_) {}
    }

    final localUsers = await _loadLocalUsers();
    final stored = localUsers[current.phone];
    if (stored != null) {
      return HikersAuthUser.fromJson(stored).copyWith(accessToken: current.accessToken);
    }
    return current;
  }

  /// Admin: List all drivers & enrolment applications
  Future<List<HikersAuthUser>> listDriversForAdmin(HikersAuthUser admin) async {
    if (useBackend && admin.accessToken != null) {
      try {
        final response = await _dio.get(
          '/users/drivers',
          options: Options(headers: {'Authorization': 'Bearer ${admin.accessToken}'}),
        );
        final list = response.data as List;
        return list
            .map((e) => HikersAuthUser.fromJson(Map<String, dynamic>.from(e as Map)))
            .toList();
      } catch (_) {}
    }

    final localUsers = await _loadLocalUsers();
    return localUsers.values
        .where((u) => u['role'] == 'driver')
        .map(HikersAuthUser.fromJson)
        .toList();
  }

  /// Admin: Approve or Reject a driver enrolment
  Future<HikersAuthUser?> verifyDriver({
    required HikersAuthUser admin,
    required HikersAuthUser driver,
    required String status, // 'verified' | 'rejected'
    String? reason,
  }) async {
    if (useBackend && admin.accessToken != null) {
      try {
        final response = await _dio.patch(
          '/users/drivers/${driver.id}/verify',
          data: {
            'status': status,
            if (reason != null && reason.isNotEmpty) 'reason': reason,
          },
          options: Options(headers: {'Authorization': 'Bearer ${admin.accessToken}'}),
        );
        final updated = HikersAuthUser.fromJson(Map<String, dynamic>.from(response.data as Map));
        await _saveLocalUser(updated);
        return updated;
      } catch (_) {}
    }

    final updated = driver.copyWith(
      verificationStatus: status,
      isOnline: status == 'rejected' ? false : driver.isOnline,
    );
    await _saveLocalUser(updated);
    return updated;
  }

  /// Update user profile (photos, verification badge, emergency contact)
  Future<HikersAuthUser> updateProfile({
    required HikersAuthUser current,
    String? name,
    String? email,
    String? profilePhotoUrl,
    String? idDocumentPhotoUrl,
    String? vehiclePhotoUrl,
    bool? photoVerified,
    String? emergencyContactName,
    String? emergencyContactPhone,
    String? subscriptionPlan,
    double? subscriptionFeeZar,
    String? vehiclePlanType,
    int? monthlyKmPackage,
  }) async {
    if (useBackend && current.accessToken != null) {
      try {
        final response = await _dio.patch(
          '/users/me',
          data: {
            if (name != null) 'name': name,
            if (email != null) 'email': email,
            if (profilePhotoUrl != null) 'profilePhotoUrl': profilePhotoUrl,
            if (idDocumentPhotoUrl != null) 'idDocumentPhotoUrl': idDocumentPhotoUrl,
            if (vehiclePhotoUrl != null) 'vehiclePhotoUrl': vehiclePhotoUrl,
            if (photoVerified != null) 'photoVerified': photoVerified,
            if (emergencyContactName != null) 'emergencyContactName': emergencyContactName,
            if (emergencyContactPhone != null) 'emergencyContactPhone': emergencyContactPhone,
            if (subscriptionPlan != null) 'subscriptionPlan': subscriptionPlan,
            if (subscriptionFeeZar != null) 'subscriptionFeeZar': subscriptionFeeZar,
            if (vehiclePlanType != null) 'vehiclePlanType': vehiclePlanType,
            if (monthlyKmPackage != null) 'monthlyKmPackage': monthlyKmPackage,
          },
          options: Options(headers: {'Authorization': 'Bearer ${current.accessToken}'}),
        );
        final json = Map<String, dynamic>.from(response.data as Map);
        json['accessToken'] = current.accessToken;
        final updated = HikersAuthUser.fromJson(json);
        await _saveLocalUser(updated);
        return updated;
      } catch (_) {}
    }

    final nextProfilePhoto = profilePhotoUrl ?? current.profilePhotoUrl;
    final nextIdPhoto = idDocumentPhotoUrl ?? current.idDocumentPhotoUrl;
    final hasPassengerDocs = nextProfilePhoto != null &&
        nextProfilePhoto.isNotEmpty &&
        nextIdPhoto != null &&
        nextIdPhoto.isNotEmpty;
    final shouldVerifyPassenger = current.role == 'passenger' && hasPassengerDocs;
    final updated = current.copyWith(
      name: name,
      email: email,
      profilePhotoUrl: profilePhotoUrl,
      idDocumentPhotoUrl: idDocumentPhotoUrl,
      vehiclePhotoUrl: vehiclePhotoUrl,
      photoVerified: current.role == 'passenger' ? shouldVerifyPassenger : photoVerified,
      verificationStatus: current.role == 'passenger'
          ? (shouldVerifyPassenger ? 'verified' : 'unverified')
          : null,
      emergencyContactName: emergencyContactName,
      emergencyContactPhone: emergencyContactPhone,
      subscriptionPlan: subscriptionPlan,
      subscriptionFeeZar: subscriptionFeeZar,
      vehiclePlanType: vehiclePlanType,
      monthlyKmPackage: monthlyKmPackage,
    );
    await _saveLocalUser(updated);
    final uploadedDocs = <String>[
      if (profilePhotoUrl != null && profilePhotoUrl.isNotEmpty) 'Live Selfie / Photo',
      if (idDocumentPhotoUrl != null && idDocumentPhotoUrl.isNotEmpty) 'SA ID / PrDP Document',
      if (vehiclePhotoUrl != null && vehiclePhotoUrl.isNotEmpty) 'Vehicle Photo',
    ];
    if (uploadedDocs.isNotEmpty) {
      await _recordLocalDocumentNotification(updated, uploadedDocs);
    }
    return updated;
  }

  /// Admin: Update or renew a driver's Pure-Subscription & Rental KM plan
  Future<HikersAuthUser?> updateDriverSubscription({
    required HikersAuthUser admin,
    required HikersAuthUser driver,
    String? subscriptionPlan,
    String? subscriptionStatus,
    double? subscriptionFeeZar,
    int? extendDays,
    String? vehiclePlanType,
    int? monthlyKmPackage,
  }) async {
    if (useBackend && admin.accessToken != null) {
      try {
        final response = await _dio.patch(
          '/users/drivers/${driver.id}/subscription',
          data: {
            if (subscriptionPlan != null) 'subscriptionPlan': subscriptionPlan,
            if (subscriptionStatus != null) 'subscriptionStatus': subscriptionStatus,
            if (subscriptionFeeZar != null) 'subscriptionFeeZar': subscriptionFeeZar,
            if (extendDays != null) 'extendDays': extendDays,
            if (vehiclePlanType != null) 'vehiclePlanType': vehiclePlanType,
            if (monthlyKmPackage != null) 'monthlyKmPackage': monthlyKmPackage,
          },
          options: Options(headers: {'Authorization': 'Bearer ${admin.accessToken}'}),
        );
        final updated = HikersAuthUser.fromJson(Map<String, dynamic>.from(response.data as Map));
        await _saveLocalUser(updated);
        return updated;
      } catch (_) {}
    }

    final nextExpires = extendDays != null && extendDays > 0
        ? DateTime.now().add(Duration(days: extendDays)).toIso8601String().substring(0, 10)
        : driver.subscriptionExpiresAt;
    final updated = driver.copyWith(
      subscriptionPlan: subscriptionPlan,
      subscriptionStatus: extendDays != null ? 'active' : subscriptionStatus,
      subscriptionFeeZar: subscriptionFeeZar,
      subscriptionExpiresAt: nextExpires,
      vehiclePlanType: vehiclePlanType,
      monthlyKmPackage: monthlyKmPackage,
      isOnline: subscriptionStatus == 'expired' ? false : driver.isOnline,
    );
    await _saveLocalUser(updated);
    return updated;
  }

  /// Admin: List all registered passengers
  Future<List<HikersAuthUser>> listPassengersForAdmin(HikersAuthUser admin) async {
    if (useBackend && admin.accessToken != null) {
      try {
        final response = await _dio.get(
          '/users/passengers',
          options: Options(headers: {'Authorization': 'Bearer ${admin.accessToken}'}),
        );
        final list = response.data as List;
        return list
            .map((e) => HikersAuthUser.fromJson(Map<String, dynamic>.from(e as Map)))
            .toList();
      } catch (_) {}
    }

    final localUsers = await _loadLocalUsers();
    return localUsers.values
        .where((u) => u['role'] == 'passenger')
        .map(HikersAuthUser.fromJson)
        .toList();
  }

  /// Admin: Suspend or Reactivate a user account
  Future<HikersAuthUser?> setAccountStatus({
    required HikersAuthUser admin,
    required HikersAuthUser target,
    required String status, // 'active' | 'suspended'
  }) async {
    if (useBackend && admin.accessToken != null) {
      try {
        final response = await _dio.patch(
          '/users/${target.id}/status',
          data: {'status': status},
          options: Options(headers: {'Authorization': 'Bearer ${admin.accessToken}'}),
        );
        final updated = HikersAuthUser.fromJson(Map<String, dynamic>.from(response.data as Map));
        await _saveLocalUser(updated);
        return updated;
      } catch (_) {}
    }

    final updated = target.copyWith(
      status: status,
      isOnline: status == 'suspended' ? false : target.isOnline,
    );
    await _saveLocalUser(updated);
    return updated;
  }

  static const String _notificationsKey = 'hikers_admin_notifications_v1';

  Future<void> _recordLocalSignupNotification(HikersAuthUser user) async {
    final isDriver = user.role == 'driver';
    final docs = [
      if (user.profilePhotoUrl != null && user.profilePhotoUrl!.isNotEmpty) 'Picture',
      if (user.idDocumentPhotoUrl != null && user.idDocumentPhotoUrl!.isNotEmpty) 'SA ID / PrDP',
      if (user.vehiclePhotoUrl != null && user.vehiclePhotoUrl!.isNotEmpty) 'Vehicle Photo',
    ].join(', ');
    final notif = AdminSignupNotification(
      id: 'notif-${DateTime.now().millisecondsSinceEpoch}',
      title: isDriver ? 'New Driver Enrolled' : 'New Passenger Signed Up',
      message: isDriver
          ? '${user.name} (${user.phone}) enrolled (${user.subscriptionPlanLabel})${docs.isNotEmpty ? ' with $docs' : ''}.'
          : '${user.name} (${user.phone}) registered with live verification selfie.',
      targetRole: isDriver ? 'driver' : 'passenger',
      userName: user.name,
      userPhone: user.phone,
      subscriptionPlan: isDriver ? user.subscriptionPlan : null,
      profilePhotoUrl: user.profilePhotoUrl,
      isRead: false,
      createdAt: DateTime.now().toIso8601String(),
    );
    await _prependLocalNotification(notif);
  }

  Future<void> _recordLocalDocumentNotification(
    HikersAuthUser user,
    List<String> uploadedDocs,
  ) async {
    final isDriver = user.role == 'driver';
    final notif = AdminSignupNotification(
      id: 'notif-doc-${DateTime.now().millisecondsSinceEpoch}',
      title: isDriver
          ? 'Driver Uploaded Required Documents'
          : 'Passenger Uploaded Verification Document',
      message: '${user.name} (${user.phone}) uploaded: ${uploadedDocs.join(', ')}.',
      targetRole: isDriver ? 'driver' : 'passenger',
      userName: user.name,
      userPhone: user.phone,
      subscriptionPlan: isDriver ? user.subscriptionPlan : null,
      profilePhotoUrl: user.profilePhotoUrl,
      isRead: false,
      createdAt: DateTime.now().toIso8601String(),
    );
    await _prependLocalNotification(notif);
  }

  Future<void> _prependLocalNotification(AdminSignupNotification notif) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final existingRaw = prefs.getString(_notificationsKey);
      final List<dynamic> decoded =
          (existingRaw != null && existingRaw.isNotEmpty) ? jsonDecode(existingRaw) as List : [];
      final updated = [notif.toJson(), ...decoded];
      await prefs.setString(_notificationsKey, jsonEncode(updated));
    } catch (_) {}
  }

  /// Admin: List signup notifications for new passengers & drivers
  Future<List<AdminSignupNotification>> listAdminNotifications(HikersAuthUser admin) async {
    if (useBackend && admin.accessToken != null) {
      try {
        final response = await _dio.get(
          '/notifications/admin',
          options: Options(headers: {'Authorization': 'Bearer ${admin.accessToken}'}),
        );
        final list = response.data as List;
        return list
            .map((e) => AdminSignupNotification.fromJson(Map<String, dynamic>.from(e as Map)))
            .toList();
      } catch (_) {}
    }

    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_notificationsKey);
      if (raw != null && raw.isNotEmpty) {
        final list = jsonDecode(raw) as List;
        if (list.isNotEmpty) {
          return list
              .map((e) => AdminSignupNotification.fromJson(Map<String, dynamic>.from(e as Map)))
              .toList();
        }
      }
    } catch (_) {}
    return [
      AdminSignupNotification(
        id: 'notif-seed-driver',
        title: 'New Driver Signed Up',
        message: 'Lwazi Dlamini (+27821110005) registered as a driver (weekly_starter). Awaiting Admin review.',
        targetRole: 'driver',
        userName: 'Lwazi Dlamini',
        userPhone: '+27821110005',
        subscriptionPlan: 'weekly_starter',
        isRead: false,
        createdAt: DateTime.now().subtract(const Duration(minutes: 7)).toIso8601String(),
      ),
      AdminSignupNotification(
        id: 'notif-seed-pax',
        title: 'New Passenger Signed Up',
        message: 'Naledi Sithole (+27831234567) registered as a verified passenger.',
        targetRole: 'passenger',
        userName: 'Naledi Sithole',
        userPhone: '+27831234567',
        isRead: true,
        createdAt: DateTime.now().subtract(const Duration(hours: 1)).toIso8601String(),
      ),
    ];
  }

  Future<void> markAllAdminNotificationsRead(HikersAuthUser admin) async {
    if (useBackend && admin.accessToken != null) {
      try {
        await _dio.patch(
          '/notifications/admin/read-all',
          options: Options(headers: {'Authorization': 'Bearer ${admin.accessToken}'}),
        );
      } catch (_) {}
    }
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_notificationsKey);
      if (raw != null && raw.isNotEmpty) {
        final list = (jsonDecode(raw) as List)
            .map((e) => Map<String, dynamic>.from(e as Map)..['isRead'] = true)
            .toList();
        await prefs.setString(_notificationsKey, jsonEncode(list));
      }
    } catch (_) {}
  }

  /// Admin: Fetch platform rides for Dispatch Monitor
  Future<List<TripRecord>> listRidesForAdmin(HikersAuthUser admin) async {
    if (useBackend && admin.accessToken != null) {
      try {
        final response = await _dio.get(
          '/rides',
          options: Options(headers: {'Authorization': 'Bearer ${admin.accessToken}'}),
        );
        if (response.data is List && (response.data as List).isNotEmpty) {
          return (response.data as List).map((raw) {
            final r = Map<String, dynamic>.from(raw as Map);
            final passenger = r['passenger'] as Map?;
            final driver = r['driver'] as Map?;
            return TripRecord(
              id: (r['id'] ?? '').toString(),
              routeLabel: '${r['originAddress'] ?? 'Pickup'} -> ${r['destAddress'] ?? 'Dropoff'}',
              vehicleClass: (r['vehicleClass'] ?? 'standard').toString(),
              paymentMethod: (r['paymentMethod'] ?? 'cash').toString(),
              fareZar: double.tryParse('${r['fare'] ?? 0}') ?? 0.0,
              counterpartName:
                  '${passenger?['name'] ?? 'Rider'} • ${driver?['name'] ?? 'Assigning'}',
              status: (r['status'] ?? 'pending').toString().toUpperCase(),
              timestamp: formatIsoTimestamp(r['createdAt']?.toString()),
              originLat: (r['originLat'] as num?)?.toDouble(),
              originLng: (r['originLng'] as num?)?.toDouble(),
              destLat: (r['destLat'] as num?)?.toDouble(),
              destLng: (r['destLng'] as num?)?.toDouble(),
            );
          }).toList();
        }
      } catch (_) {}
    }
    // Fallback matching Admin Web initialRides 1:1 (+ any rider trips saved locally)
    final savedTrips = await TripHistoryStore.loadTripsIfStored();
    final seedAdminRides = <TripRecord>[
      TripRecord(
        id: 'ride-900l',
        routeLabel: 'Polokwane CBD, Limpopo -> Mall of the North, Polokwane',
        vehicleClass: 'standard',
        paymentMethod: 'cash',
        fareZar: 74.0,
        counterpartName: 'Tshepo Ramaphosa • Kabelo Mampa',
        status: 'IN_PROGRESS',
        timestamp: DateTime.now().subtract(const Duration(minutes: 7)).toIso8601String(),
        originLat: -23.9045,
        originLng: 29.4689,
        destLat: -23.8781,
        destLng: 29.5008,
      ),
      TripRecord(
        id: 'ride-901p',
        routeLabel: 'Hatfield Gautrain Station, PTA -> Menlyn Maine, Pretoria',
        vehicleClass: 'xl',
        paymentMethod: 'ozow',
        fareZar: 135.0,
        counterpartName: 'Karabo Molefe • Mpho Chauke',
        status: 'DRIVER_ARRIVING',
        timestamp: DateTime.now().subtract(const Duration(minutes: 9)).toIso8601String(),
        originLat: -25.7479,
        originLng: 28.2379,
        destLat: -25.7867,
        destLng: 28.2797,
      ),
      TripRecord(
        id: 'ride-901a',
        routeLabel: 'Rosebank Gautrain Station, JHB -> Sandton City Mall, JHB',
        vehicleClass: 'bakkie',
        paymentMethod: 'ozow',
        fareZar: 85.0,
        counterpartName: 'Naledi Sithole • Thabo Mokoena',
        status: 'IN_PROGRESS',
        timestamp: DateTime.now().subtract(const Duration(minutes: 10)).toIso8601String(),
        originLat: -26.1467,
        originLng: 28.0416,
        destLat: -26.1076,
        destLng: 28.0567,
      ),
      TripRecord(
        id: 'ride-902b',
        routeLabel: 'Braamfontein, JHB -> Maboneng Precinct, JHB',
        vehicleClass: 'standard',
        paymentMethod: 'cash',
        fareZar: 55.0,
        counterpartName: 'David Meyer • Sipho Ndlovu',
        status: 'DRIVER_ARRIVING',
        timestamp: DateTime.now().subtract(const Duration(minutes: 20)).toIso8601String(),
        originLat: -26.1929,
        originLng: 28.0305,
        destLat: -26.2044,
        destLng: 28.0603,
      ),
      TripRecord(
        id: 'ride-903c',
        routeLabel: 'Mall of Africa, Midrand, GP -> Centurion Gautrain, PTA',
        vehicleClass: 'comfort',
        paymentMethod: 'peach',
        fareZar: 110.0,
        counterpartName: 'Amina Patel • Assigning...',
        status: 'PENDING',
        timestamp: DateTime.now().subtract(const Duration(minutes: 3)).toIso8601String(),
        originLat: -26.0148,
        originLng: 28.1074,
        destLat: -25.8515,
        destLng: 28.1897,
      ),
    ];
    return [...savedTrips, ...seedAdminRides];
  }

  /// Admin: Cancel or update ride dispatch status
  Future<bool> updateRideStatusForAdmin({
    required HikersAuthUser admin,
    required String rideId,
    required String status,
    String? reason,
  }) async {
    if (useBackend && admin.accessToken != null) {
      try {
        await _dio.patch(
          '/rides/$rideId/status',
          data: {
            'status': status,
            if (reason != null && reason.isNotEmpty) 'cancellationReason': reason,
          },
          options: Options(headers: {'Authorization': 'Bearer ${admin.accessToken}'}),
        );
        return true;
      } catch (_) {}
    }
    return false;
  }

  /// Admin: List live SOS emergency alerts
  Future<List<Map<String, dynamic>>> listSosAlertsForAdmin(HikersAuthUser admin) async {
    if (useBackend && admin.accessToken != null) {
      try {
        final response = await _dio.get(
          '/safety/alerts',
          options: Options(headers: {'Authorization': 'Bearer ${admin.accessToken}'}),
        );
        if (response.data is List && (response.data as List).isNotEmpty) {
          return (response.data as List).map((raw) {
            final a = Map<String, dynamic>.from(raw as Map);
            final u = a['user'] as Map?;
            return <String, dynamic>{
              'id': (a['id'] ?? '').toString(),
              'user': (u?['name'] ?? 'HIKERS User').toString(),
              'role': (a['userRole'] ?? u?['role'] ?? 'passenger').toString(),
              'location': (a['incidentDetails'] ?? 'Emergency SOS triggered').toString(),
              'lat': (a['latitude'] as num?)?.toDouble() ?? -26.1989,
              'lng': (a['longitude'] as num?)?.toDouble() ?? 28.0289,
              'time': formatIsoTimestamp(a['createdAt']?.toString()),
              'status': (a['status'] == 'triggered' ? 'active' : (a['status'] ?? 'active')).toString(),
            };
          }).toList();
        }
      } catch (_) {}
    }
    return [
      {
        'id': 'sos-001',
        'user': 'Lerato Zulu',
        'role': 'passenger',
        'location': 'Emergency Beacon triggered: Vehicle diverted unexpectedly from route',
        'lat': -26.1989,
        'lng': 28.0289,
        'time': formatTimestamp(DateTime.now().subtract(const Duration(minutes: 5))),
        'status': 'active',
      },
    ];
  }

  /// Admin: Dispatch armed response / resolve SOS beacon
  Future<void> resolveSosAlertForAdmin({
    required HikersAuthUser admin,
    required String alertId,
    required String status, // 'dispatched' | 'resolved'
  }) async {
    if (useBackend && admin.accessToken != null) {
      try {
        await _dio.patch(
          '/safety/alerts/$alertId',
          data: {'status': status},
          options: Options(headers: {'Authorization': 'Bearer ${admin.accessToken}'}),
        );
      } catch (_) {}
    }
  }
}

class AdminSignupNotification {
  final String id;
  final String title;
  final String message;
  final String targetRole; // 'passenger' | 'driver'
  final String userName;
  final String userPhone;
  final String? subscriptionPlan;
  final String? profilePhotoUrl;
  final bool isRead;
  final String createdAt;

  const AdminSignupNotification({
    required this.id,
    required this.title,
    required this.message,
    required this.targetRole,
    required this.userName,
    required this.userPhone,
    this.subscriptionPlan,
    this.profilePhotoUrl,
    this.isRead = false,
    required this.createdAt,
  });

  factory AdminSignupNotification.fromJson(Map<String, dynamic> json) => AdminSignupNotification(
        id: (json['id'] ?? '').toString(),
        title: (json['title'] ?? 'New Signup').toString(),
        message: (json['message'] ?? '').toString(),
        targetRole: (json['targetRole'] ?? 'passenger').toString(),
        userName: (json['userName'] ?? 'HIKERS User').toString(),
        userPhone: (json['userPhone'] ?? '').toString(),
        subscriptionPlan: json['subscriptionPlan']?.toString(),
        profilePhotoUrl: json['profilePhotoUrl']?.toString(),
        isRead: json['isRead'] == true,
        createdAt: (json['createdAt'] ?? DateTime.now().toIso8601String()).toString(),
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'title': title,
        'message': message,
        'targetRole': targetRole,
        'userName': userName,
        'userPhone': userPhone,
        if (subscriptionPlan != null) 'subscriptionPlan': subscriptionPlan,
        if (profilePhotoUrl != null) 'profilePhotoUrl': profilePhotoUrl,
        'isRead': isRead,
        'createdAt': createdAt,
      };
}

class TripRecord {
  final String id;
  final String routeLabel;
  final String vehicleClass;
  final String paymentMethod;
  final double fareZar;
  final String counterpartName; // Driver name (for passenger) or Passenger name (for driver)
  final String status; // 'COMPLETED' | 'CANCELLED' | 'PENDING' | 'IN_PROGRESS'
  final int? rating;
  final String timestamp;
  final double? originLat;
  final double? originLng;
  final double? destLat;
  final double? destLng;

  const TripRecord({
    required this.id,
    required this.routeLabel,
    required this.vehicleClass,
    required this.paymentMethod,
    required this.fareZar,
    required this.counterpartName,
    required this.status,
    this.rating,
    required this.timestamp,
    this.originLat,
    this.originLng,
    this.destLat,
    this.destLng,
  });

  TripRecord copyWith({String? status}) => TripRecord(
        id: id,
        routeLabel: routeLabel,
        vehicleClass: vehicleClass,
        paymentMethod: paymentMethod,
        fareZar: fareZar,
        counterpartName: counterpartName,
        status: status ?? this.status,
        rating: rating,
        timestamp: timestamp,
        originLat: originLat,
        originLng: originLng,
        destLat: destLat,
        destLng: destLng,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'routeLabel': routeLabel,
        'vehicleClass': vehicleClass,
        'paymentMethod': paymentMethod,
        'fareZar': fareZar,
        'counterpartName': counterpartName,
        'status': status,
        if (rating != null) 'rating': rating,
        'timestamp': timestamp,
        if (originLat != null) 'originLat': originLat,
        if (originLng != null) 'originLng': originLng,
        if (destLat != null) 'destLat': destLat,
        if (destLng != null) 'destLng': destLng,
      };

  factory TripRecord.fromJson(Map<String, dynamic> json) {
    return TripRecord(
      id: (json['id'] ?? '').toString(),
      routeLabel: (json['routeLabel'] ?? '').toString(),
      vehicleClass: (json['vehicleClass'] ?? 'Standard').toString(),
      paymentMethod: (json['paymentMethod'] ?? 'cash').toString(),
      fareZar: (json['fareZar'] as num?)?.toDouble() ?? 0.0,
      counterpartName: (json['counterpartName'] ?? '').toString(),
      status: (json['status'] ?? 'COMPLETED').toString(),
      rating: json['rating'] as int?,
      timestamp: (json['timestamp'] ?? '').toString(),
      originLat: (json['originLat'] as num?)?.toDouble(),
      originLng: (json['originLng'] as num?)?.toDouble(),
      destLat: (json['destLat'] as num?)?.toDouble(),
      destLng: (json['destLng'] as num?)?.toDouble(),
    );
  }
}

class SaRouteOption {
  final String id;
  final String region;
  final String origin;
  final String dest;
  final double distanceKm;

  const SaRouteOption({
    required this.id,
    required this.region,
    required this.origin,
    required this.dest,
    required this.distanceKm,
  });

  String get label => '$origin -> $dest (${distanceKm.toStringAsFixed(1)} km)';

  double get fareMultiplier => distanceKm <= 4.2 ? 1.0 : (0.35 + distanceKm * 0.175);

  double get originLat {
    switch (id) {
      case 'lp-polokwane-mall':
        return -23.9045;
      case 'lp-mankweng-plk':
        return -23.8889;
      case 'lp-thohoyandou':
        return -22.9456;
      case 'lp-tzaneen':
        return -23.8332;
      case 'jhb-sandton-rosebank':
        return -26.1076;
      case 'jhb-rosebank-ortambo':
        return -26.1450;
      case 'jhb-soweto-cbd':
        return -26.2667;
      case 'pta-hatfield-menlyn':
        return -25.7479;
      case 'pta-cbd-centurion':
        return -25.7461;
      case 'pta-soshanguve':
        return -25.5177;
      case 'sa-midrand-centurion':
        return -26.0148;
      case 'sa-dbn-umhlanga':
        return -29.7276;
      default:
        return -26.1952;
    }
  }

  double get originLng {
    switch (id) {
      case 'lp-polokwane-mall':
        return 29.4689;
      case 'lp-mankweng-plk':
        return 29.7386;
      case 'lp-thohoyandou':
        return 30.4850;
      case 'lp-tzaneen':
        return 30.1635;
      case 'jhb-sandton-rosebank':
        return 28.0567;
      case 'jhb-rosebank-ortambo':
        return 28.0410;
      case 'jhb-soweto-cbd':
        return 27.9016;
      case 'pta-hatfield-menlyn':
        return 28.2381;
      case 'pta-cbd-centurion':
        return 28.1881;
      case 'pta-soshanguve':
        return 28.1003;
      case 'sa-midrand-centurion':
        return 28.1074;
      case 'sa-dbn-umhlanga':
        return 31.0825;
      default:
        return 28.0345;
    }
  }

  double get destLat {
    switch (id) {
      case 'lp-polokwane-mall':
        return -23.8768;
      case 'lp-mankweng-plk':
        return -23.9245;
      case 'lp-thohoyandou':
        return -22.9765;
      case 'lp-tzaneen':
        return -23.8891;
      case 'jhb-sandton-rosebank':
        return -26.1450;
      case 'jhb-rosebank-ortambo':
        return -26.1367;
      case 'jhb-soweto-cbd':
        return -26.2041;
      case 'pta-hatfield-menlyn':
        return -25.7824;
      case 'pta-cbd-centurion':
        return -25.8603;
      case 'pta-soshanguve':
        return -25.6730;
      case 'sa-midrand-centurion':
        return -25.8515;
      case 'sa-dbn-umhlanga':
        return -29.6144;
      default:
        return originLat + 0.035;
    }
  }

  double get destLng {
    switch (id) {
      case 'lp-polokwane-mall':
        return 29.4962;
      case 'lp-mankweng-plk':
        return 29.4682;
      case 'lp-thohoyandou':
        return 30.4436;
      case 'lp-tzaneen':
        return 30.2966;
      case 'jhb-sandton-rosebank':
        return 28.0410;
      case 'jhb-rosebank-ortambo':
        return 28.2411;
      case 'jhb-soweto-cbd':
        return 28.0473;
      case 'pta-hatfield-menlyn':
        return 28.2753;
      case 'pta-cbd-centurion':
        return 28.1894;
      case 'pta-soshanguve':
        return 28.1112;
      case 'sa-midrand-centurion':
        return 28.1897;
      case 'sa-dbn-umhlanga':
        return 31.1197;
      default:
        return originLng + 0.035;
    }
  }
}

class SaServiceRegions {
  static const List<String> zones = [
    'All Areas',
    'Limpopo',
    'Johannesburg',
    'Pretoria',
    'Other SA',
  ];

  static const List<SaRouteOption> routes = [
    SaRouteOption(
      id: 'lp-polokwane-mall',
      region: 'Limpopo',
      origin: 'Polokwane CBD',
      dest: 'Mall of the North',
      distanceKm: 6.8,
    ),
    SaRouteOption(
      id: 'lp-mankweng-plk',
      region: 'Limpopo',
      origin: 'Mankweng (UL Turfloop)',
      dest: 'Polokwane Peter Mokaba',
      distanceKm: 28.0,
    ),
    SaRouteOption(
      id: 'lp-thohoyandou',
      region: 'Limpopo',
      origin: 'Thohoyandou CBD',
      dest: 'UNIVEN / Sibasa',
      distanceKm: 5.4,
    ),
    SaRouteOption(
      id: 'lp-tzaneen',
      region: 'Limpopo',
      origin: 'Tzaneen Lifestyle Mall',
      dest: 'Nkowankowa Township',
      distanceKm: 14.5,
    ),
    SaRouteOption(
      id: 'jhb-sandton-rosebank',
      region: 'Johannesburg',
      origin: 'Sandton Gautrain',
      dest: 'Rosebank Mall',
      distanceKm: 4.2,
    ),
    SaRouteOption(
      id: 'jhb-rosebank-ortambo',
      region: 'Johannesburg',
      origin: 'Rosebank Station',
      dest: 'O.R. Tambo Airport',
      distanceKm: 22.5,
    ),
    SaRouteOption(
      id: 'jhb-soweto-cbd',
      region: 'Johannesburg',
      origin: 'Maponya Mall Soweto',
      dest: 'Johannesburg CBD',
      distanceKm: 18.4,
    ),
    SaRouteOption(
      id: 'pta-hatfield-menlyn',
      region: 'Pretoria',
      origin: 'Hatfield Gautrain',
      dest: 'Menlyn Maine Pretoria',
      distanceKm: 7.4,
    ),
    SaRouteOption(
      id: 'pta-cbd-centurion',
      region: 'Pretoria',
      origin: 'Pretoria CBD',
      dest: 'Centurion Mall',
      distanceKm: 14.2,
    ),
    SaRouteOption(
      id: 'pta-soshanguve',
      region: 'Pretoria',
      origin: 'Soshanguve Crossing',
      dest: 'Wonderpark / PTA North',
      distanceKm: 21.0,
    ),
    SaRouteOption(
      id: 'sa-midrand-centurion',
      region: 'Other SA',
      origin: 'Mall of Africa Midrand',
      dest: 'Centurion Gautrain',
      distanceKm: 16.5,
    ),
    SaRouteOption(
      id: 'sa-dbn-umhlanga',
      region: 'Other SA',
      origin: 'Durban Umhlanga Rocks',
      dest: 'King Shaka Airport',
      distanceKm: 17.2,
    ),
  ];

  static List<SaRouteOption> routesForZone(String zone) {
    if (zone == 'All Areas' || zone == 'Custom') return routes;
    final filtered = routes.where((r) => r.region == zone).toList();
    return filtered.isEmpty ? routes : filtered;
  }

  static Map<String, String> driverForRegion(String region) {
    switch (region) {
      case 'Limpopo':
        return {
          'name': 'Kabelo Mampa',
          'vehicle': 'Toyota Corolla Quest',
          'plate': 'LP 412-890',
          'hub': 'Polokwane / Limpopo',
        };
      case 'Pretoria':
        return {
          'name': 'Mpho Chauke',
          'vehicle': 'Suzuki Ertiga XL',
          'plate': 'GP 718-304 (PTA)',
          'hub': 'Hatfield / Pretoria',
        };
      case 'Other SA':
        return {
          'name': 'Pieter van der Merwe',
          'vehicle': 'Toyota Rumion',
          'plate': 'GP 394-821',
          'hub': 'South Africa Dispatch',
        };
      default:
        return {
          'name': 'Sipho Ndlovu',
          'vehicle': 'Toyota Corolla Quest',
          'plate': 'GP 849-210',
          'hub': 'Sandton / Johannesburg',
        };
    }
  }
}

class TripHistoryStore {
  static const String _key = 'hikers_trip_history_v1';

  static List<TripRecord> get _defaultTrips => [
        TripRecord(
          id: 'HIK-8520',
          routeLabel: 'Polokwane CBD -> Mall of the North',
          vehicleClass: 'Standard',
          paymentMethod: 'cash',
          fareZar: 74.0,
          counterpartName: 'Kabelo Mampa',
          status: 'COMPLETED',
          rating: 5,
          timestamp: AuthService.formatTimestamp(
            DateTime.now().subtract(const Duration(minutes: 45)),
          ),
        ),
        TripRecord(
          id: 'HIK-8488',
          routeLabel: 'Hatfield Gautrain -> Menlyn Maine Pretoria',
          vehicleClass: 'XL',
          paymentMethod: 'ozow',
          fareZar: 135.0,
          counterpartName: 'Mpho Chauke',
          status: 'COMPLETED',
          rating: 5,
          timestamp: AuthService.formatTimestamp(
            DateTime.now().subtract(const Duration(hours: 20)),
          ),
        ),
        TripRecord(
          id: 'HIK-8410',
          routeLabel: 'Sandton Gautrain -> Rosebank Mall',
          vehicleClass: 'Standard',
          paymentMethod: 'ozow',
          fareZar: 48.0,
          counterpartName: 'Sipho Ndlovu',
          status: 'COMPLETED',
          rating: 5,
          timestamp: AuthService.formatTimestamp(
            DateTime.now().subtract(const Duration(hours: 23)),
          ),
        ),
      ];

  static Future<List<TripRecord>> loadTripsIfStored() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_key);
      if (raw != null && raw.isNotEmpty) {
        final list = jsonDecode(raw) as List;
        return list
            .map((e) => TripRecord.fromJson(Map<String, dynamic>.from(e as Map)))
            .toList();
      }
    } catch (_) {}
    return [];
  }

  static Future<List<TripRecord>> loadTrips() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_key);
      if (raw != null && raw.isNotEmpty) {
        final list = jsonDecode(raw) as List;
        return list
            .map((e) => TripRecord.fromJson(Map<String, dynamic>.from(e as Map)))
            .toList();
      }
    } catch (_) {}
    return List<TripRecord>.from(_defaultTrips);
  }

  static Future<List<TripRecord>> addTrip(TripRecord trip) async {
    final current = await loadTrips();
    final updated = [trip, ...current];
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_key, jsonEncode(updated.map((t) => t.toJson()).toList()));
    } catch (_) {}
    return updated;
  }
}
