import 'package:dio/dio.dart';
import 'package:flutter/widgets.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;
import 'auth_service.dart';

class DriverCounterOffer {
  final String id;
  final String driverId;
  final String driverName;
  final String vehiclePlate;
  final String vehicleModel;
  final double rating;
  final double offeredFare;
  final int etaMin;

  const DriverCounterOffer({
    required this.id,
    required this.driverId,
    required this.driverName,
    required this.vehiclePlate,
    required this.vehicleModel,
    required this.rating,
    required this.offeredFare,
    required this.etaMin,
  });

  factory DriverCounterOffer.fromJson(Map<String, dynamic> json) => DriverCounterOffer(
        id: '${json['id'] ?? json['driverId'] ?? ''}',
        driverId: '${json['driverId'] ?? ''}',
        driverName: '${json['driverName'] ?? 'Verified Driver'}',
        vehiclePlate: '${json['vehiclePlate'] ?? 'GP 849-210'}',
        vehicleModel: '${json['vehicleModel'] ?? 'HIKERS Sedan'}',
        rating: double.tryParse('${json['rating'] ?? 4.9}') ?? 4.9,
        offeredFare: double.tryParse('${json['offeredFare'] ?? 0}') ?? 0,
        etaMin: int.tryParse('${json['etaMin'] ?? 4}') ?? 4,
      );
}

class RideChatMessage {
  final String id;
  final String rideId;
  final String senderRole; // 'passenger' | 'driver'
  final String senderName;
  final String text;
  final String createdAt;

  const RideChatMessage({
    required this.id,
    required this.rideId,
    required this.senderRole,
    required this.senderName,
    required this.text,
    required this.createdAt,
  });

  factory RideChatMessage.fromJson(Map<String, dynamic> json) => RideChatMessage(
        id: '${json['id'] ?? DateTime.now().millisecondsSinceEpoch}',
        rideId: '${json['rideId'] ?? ''}',
        senderRole: '${json['senderRole'] ?? 'passenger'}',
        senderName: '${json['senderName'] ?? 'User'}',
        text: '${json['text'] ?? ''}',
        createdAt: '${json['createdAt'] ?? DateTime.now().toIso8601String()}',
      );
}

class LiveRideRequest {
  final String rideId;
  final String passengerName;
  final String originAddress;
  final String destAddress;
  final double originLat;
  final double originLng;
  final double destLat;
  final double destLng;
  final double fare;
  final double distanceKm;
  final int durationMin;
  final String vehicleClass;
  final String paymentMethod;
  final List<String> ridePreferences;
  final String? pickupPhotoUrl;

  const LiveRideRequest({
    required this.rideId,
    required this.passengerName,
    required this.originAddress,
    required this.destAddress,
    required this.originLat,
    required this.originLng,
    required this.destLat,
    required this.destLng,
    required this.fare,
    required this.distanceKm,
    required this.durationMin,
    required this.vehicleClass,
    required this.paymentMethod,
    this.ridePreferences = const [],
    this.pickupPhotoUrl,
  });

  factory LiveRideRequest.fromJson(Map<String, dynamic> json) => LiveRideRequest(
        rideId: '${json['rideId'] ?? json['id'] ?? ''}',
        passengerName: '${json['passengerName'] ?? (json['passenger'] is Map ? json['passenger']['name'] : null) ?? 'Passenger'}',
        originAddress: '${json['originAddress'] ?? 'Pickup'}',
        destAddress: '${json['destAddress'] ?? 'Destination'}',
        originLat: double.tryParse('${json['originLat'] ?? -23.9045}') ?? -23.9045,
        originLng: double.tryParse('${json['originLng'] ?? 29.4689}') ?? 29.4689,
        destLat: double.tryParse('${json['destLat'] ?? -23.8654}') ?? -23.8654,
        destLng: double.tryParse('${json['destLng'] ?? 29.5032}') ?? 29.5032,
        fare: double.tryParse('${json['offeredFare'] ?? json['fare'] ?? 55}') ?? 55,
        distanceKm: double.tryParse('${json['distanceKm'] ?? 6.5}') ?? 6.5,
        durationMin: int.tryParse('${json['durationMin'] ?? 12}') ?? 12,
        vehicleClass: '${json['vehicleClass'] ?? 'standard'}',
        paymentMethod: '${json['paymentMethod'] ?? 'cash'}',
        ridePreferences: json['ridePreferences'] is List
            ? (json['ridePreferences'] as List).map((e) => '$e').toList()
            : const [],
        pickupPhotoUrl: json['pickupPhotoUrl']?.toString(),
      );
}

class CreatedRideResponse {
  final String rideId;
  final String pickupPin;
  final double fare;

  const CreatedRideResponse({
    required this.rideId,
    required this.pickupPin,
    required this.fare,
  });
}

class LiveDispatchService {
  io.Socket? _socket;
  final Dio _dio = Dio(
    BaseOptions(
      baseUrl: AuthService.baseUrl,
      connectTimeout: const Duration(seconds: 5),
      receiveTimeout: const Duration(seconds: 6),
    ),
  );

  bool get _isWidgetTest =>
      const bool.fromEnvironment('FLUTTER_TEST') ||
      WidgetsBinding.instance.runtimeType.toString().contains('Test');

  void connectForPassenger({
    required String passengerId,
    String? activeRideId,
    required void Function(List<DriverCounterOffer> offers, DriverCounterOffer? latest) onCounterOffer,
    required void Function(Map<String, dynamic> matched) onMatched,
    required void Function(Map<String, dynamic> statusPayload) onStatusChanged,
    void Function(RideChatMessage message)? onMessage,
    void Function(Map<String, dynamic> broadcast)? onHqBroadcast,
  }) {
    if (_isWidgetTest) return;
    _socket?.dispose();
    final socket = io.io(
      AuthService.baseUrl,
      io.OptionBuilder().setTransports(['websocket', 'polling']).disableAutoConnect().build(),
    );
    socket.onConnect((_) {
      socket.emit('join_room', {'room': 'rider:$passengerId'});
      if (activeRideId != null && activeRideId.isNotEmpty) {
        socket.emit('join_room', {'room': 'ride:$activeRideId'});
      }
    });
    socket.on('ride:counter_offer', (data) {
      if (data is! Map) return;
      final map = Map<String, dynamic>.from(data);
      final rawList = map['counterOffers'];
      final offers = <DriverCounterOffer>[];
      if (rawList is List) {
        for (final item in rawList) {
          if (item is Map) {
            offers.add(DriverCounterOffer.fromJson(Map<String, dynamic>.from(item)));
          }
        }
      }
      final latest = map['offer'] is Map
          ? DriverCounterOffer.fromJson(Map<String, dynamic>.from(map['offer'] as Map))
          : null;
      onCounterOffer(offers, latest);
    });
    socket.on('ride:matched', (data) {
      if (data is Map) {
        onMatched(Map<String, dynamic>.from(data));
      }
    });
    socket.on('ride:status_changed', (data) {
      if (data is Map) {
        onStatusChanged(Map<String, dynamic>.from(data));
      }
    });
    socket.on('ride:message', (data) {
      if (data is Map && onMessage != null) {
        onMessage(RideChatMessage.fromJson(Map<String, dynamic>.from(data)));
      }
    });
    socket.on('hq:broadcast', (data) {
      if (data is Map && onHqBroadcast != null) {
        onHqBroadcast(Map<String, dynamic>.from(data));
      }
    });
    socket.connect();
    _socket = socket;
  }

  void joinRideRoom(String rideId) {
    if (_isWidgetTest || rideId.isEmpty) return;
    _socket?.emit('join_room', {'room': 'ride:$rideId'});
  }

  void connectForDriver({
    required String driverId,
    required void Function(LiveRideRequest req) onNewRequest,
    required void Function(String rideId) onRideTaken,
    required void Function(Map<String, dynamic> matched) onMatched,
    required void Function(Map<String, dynamic> statusPayload) onStatusChanged,
    void Function(RideChatMessage message)? onMessage,
    void Function(double tipZar, int rating, String passengerName)? onTipReceived,
    void Function(Map<String, dynamic> broadcast)? onHqBroadcast,
    void Function(Map<String, dynamic> verificationPayload)? onVerificationChanged,
  }) {
    if (_isWidgetTest) return;
    _socket?.dispose();
    final socket = io.io(
      AuthService.baseUrl,
      io.OptionBuilder().setTransports(['websocket', 'polling']).disableAutoConnect().build(),
    );
    socket.onConnect((_) {
      socket.emit('join_room', {'room': 'driver:$driverId'});
      socket.emit('join_room', {'room': 'drivers:live'});
    });
    socket.on('ride:new_request', (data) {
      if (data is Map) {
        onNewRequest(LiveRideRequest.fromJson(Map<String, dynamic>.from(data)));
      }
    });
    socket.on('ride:taken', (data) {
      if (data is Map && data['rideId'] != null) {
        onRideTaken('${data['rideId']}');
      }
    });
    socket.on('ride:matched', (data) {
      if (data is Map) {
        onMatched(Map<String, dynamic>.from(data));
      }
    });
    socket.on('ride:status_changed', (data) {
      if (data is Map) {
        onStatusChanged(Map<String, dynamic>.from(data));
      }
    });
    socket.on('ride:message', (data) {
      if (data is Map && onMessage != null) {
        onMessage(RideChatMessage.fromJson(Map<String, dynamic>.from(data)));
      }
    });
    socket.on('ride:tip_received', (data) {
      if (data is Map && onTipReceived != null) {
        final tip = double.tryParse('${data['tipZar'] ?? 0}') ?? 0;
        final rating = int.tryParse('${data['rating'] ?? 5}') ?? 5;
        final name = '${data['passengerName'] ?? 'Passenger'}';
        onTipReceived(tip, rating, name);
      }
    });
    socket.on('hq:broadcast', (data) {
      if (data is Map && onHqBroadcast != null) {
        onHqBroadcast(Map<String, dynamic>.from(data));
      }
    });
    socket.on('driver:verification_changed', (data) {
      if (data is Map && onVerificationChanged != null) {
        onVerificationChanged(Map<String, dynamic>.from(data));
      }
    });
    socket.on('user:status_changed', (data) {
      if (data is Map && onVerificationChanged != null) {
        onVerificationChanged(Map<String, dynamic>.from(data));
      }
    });
    socket.connect();
    _socket = socket;
  }

  void connectForAdmin({
    required void Function(Map<String, dynamic> sos) onEmergencySos,
    required void Function(Map<String, dynamic> alert) onSosUpdated,
    required void Function() onOpsChanged,
    void Function(Map<String, dynamic> notif)? onAdminNotification,
  }) {
    if (_isWidgetTest) return;
    _socket?.dispose();
    final socket = io.io(
      AuthService.baseUrl,
      io.OptionBuilder().setTransports(['websocket', 'polling']).disableAutoConnect().build(),
    );
    socket.onConnect((_) {
      socket.emit('join_room', {'room': 'admin:dashboard'});
      socket.emit('join_room', {'room': 'drivers:live'});
    });
    socket.on('safety:emergency_sos', (data) {
      if (data is Map) onEmergencySos(Map<String, dynamic>.from(data));
    });
    socket.on('safety:alert_updated', (data) {
      if (data is Map) onSosUpdated(Map<String, dynamic>.from(data));
    });
    socket.on('ride:created', (_) => onOpsChanged());
    socket.on('ride:status_changed', (_) => onOpsChanged());
    socket.on('ride:counter_offer', (_) => onOpsChanged());
    socket.on('admin:user_updated', (_) => onOpsChanged());
    socket.on('admin:new_signup', (data) {
      if (data is Map && onAdminNotification != null) {
        onAdminNotification(Map<String, dynamic>.from(data));
      }
      onOpsChanged();
    });
    socket.on('hq:broadcast', (_) => onOpsChanged());
    socket.connect();
    _socket = socket;
  }

  Future<CreatedRideResponse?> createRide({
    required String accessToken,
    required double originLat,
    required double originLng,
    required String originAddress,
    required double destLat,
    required double destLng,
    required String destAddress,
    required String vehicleClass,
    required String paymentMethod,
    required double offeredFare,
    List<String> ridePreferences = const [],
    String? pickupPhotoUrl,
  }) async {
    if (_isWidgetTest || accessToken.isEmpty) return null;
    try {
      final res = await _dio.post<Map<String, dynamic>>(
        '/rides',
        data: {
          'originLat': originLat,
          'originLng': originLng,
          'originAddress': originAddress,
          'destLat': destLat,
          'destLng': destLng,
          'destAddress': destAddress,
          'vehicleClass': vehicleClass,
          'paymentMethod': paymentMethod,
          'offeredFare': offeredFare,
          if (ridePreferences.isNotEmpty) 'ridePreferences': ridePreferences,
          if (pickupPhotoUrl != null) 'pickupPhotoUrl': pickupPhotoUrl,
        },
        options: Options(headers: {'Authorization': 'Bearer $accessToken'}),
      );
      final data = res.data;
      if (data == null || data['id'] == null) return null;
      return CreatedRideResponse(
        rideId: '${data['id']}',
        pickupPin: '${data['pickupPin'] ?? '4829'}',
        fare: double.tryParse('${data['fare'] ?? offeredFare}') ?? offeredFare,
      );
    } catch (_) {
      return null;
    }
  }

  Future<List<LiveRideRequest>> fetchPendingRides(String accessToken) async {
    if (_isWidgetTest || accessToken.isEmpty) return const [];
    try {
      final res = await _dio.get<List<dynamic>>(
        '/rides',
        queryParameters: {'status': 'pending'},
        options: Options(headers: {'Authorization': 'Bearer $accessToken'}),
      );
      final data = res.data;
      if (data == null) return const [];
      return data
          .whereType<Map>()
          .map((m) => LiveRideRequest.fromJson(Map<String, dynamic>.from(m)))
          .toList();
    } catch (_) {
      return const [];
    }
  }

  Future<String?> acceptRide(String accessToken, String rideId) async {
    if (_isWidgetTest || accessToken.isEmpty) return null;
    try {
      await _dio.post(
        '/rides/$rideId/accept',
        options: Options(headers: {'Authorization': 'Bearer $accessToken'}),
      );
      return null;
    } on DioException catch (e) {
      final msg = e.response?.data is Map ? e.response?.data['message'] : null;
      return msg?.toString() ?? 'Could not accept ride.';
    } catch (_) {
      return 'Could not accept ride.';
    }
  }

  Future<String?> submitCounterOffer({
    required String accessToken,
    required String rideId,
    required double offeredFare,
    int etaMin = 4,
  }) async {
    if (_isWidgetTest || accessToken.isEmpty) return null;
    try {
      await _dio.post(
        '/rides/$rideId/offer',
        data: {'offeredFare': offeredFare, 'etaMin': etaMin},
        options: Options(headers: {'Authorization': 'Bearer $accessToken'}),
      );
      return null;
    } on DioException catch (e) {
      final msg = e.response?.data is Map ? e.response?.data['message'] : null;
      return msg?.toString() ?? 'Could not send counter-offer.';
    } catch (_) {
      return 'Could not send counter-offer.';
    }
  }

  Future<String?> acceptCounterOffer({
    required String accessToken,
    required String rideId,
    required String offerId,
  }) async {
    if (_isWidgetTest || accessToken.isEmpty) return null;
    try {
      await _dio.post(
        '/rides/$rideId/accept-offer',
        data: {'offerId': offerId},
        options: Options(headers: {'Authorization': 'Bearer $accessToken'}),
      );
      return null;
    } on DioException catch (e) {
      final msg = e.response?.data is Map ? e.response?.data['message'] : null;
      return msg?.toString() ?? 'Could not accept driver offer.';
    } catch (_) {
      return 'Could not accept driver offer.';
    }
  }

  Future<String?> updateRideStatus({
    required String accessToken,
    required String rideId,
    required String status,
    String? pickupPin,
    String? cancellationReason,
  }) async {
    if (_isWidgetTest || accessToken.isEmpty) return null;
    try {
      await _dio.patch(
        '/rides/$rideId/status',
        data: {
          'status': status,
          if (pickupPin != null) 'pickupPin': pickupPin,
          if (cancellationReason != null) 'cancellationReason': cancellationReason,
        },
        options: Options(headers: {'Authorization': 'Bearer $accessToken'}),
      );
      return null;
    } on DioException catch (e) {
      final msg = e.response?.data is Map ? e.response?.data['message'] : null;
      return msg?.toString() ?? 'Could not update ride status.';
    } catch (_) {
      return 'Could not update ride status.';
    }
  }

  Future<RideChatMessage?> sendMessage({
    required String accessToken,
    required String rideId,
    required String text,
  }) async {
    if (_isWidgetTest || accessToken.isEmpty || rideId.isEmpty) return null;
    try {
      final res = await _dio.post<Map<String, dynamic>>(
        '/rides/$rideId/messages',
        data: {'text': text.trim()},
        options: Options(headers: {'Authorization': 'Bearer $accessToken'}),
      );
      if (res.data == null) return null;
      return RideChatMessage.fromJson(res.data!);
    } catch (_) {
      return null;
    }
  }

  Future<void> tipAndRateRide({
    required String accessToken,
    required String rideId,
    required double tipZar,
    required int rating,
  }) async {
    if (_isWidgetTest || accessToken.isEmpty || rideId.isEmpty) return;
    try {
      await _dio.post(
        '/rides/$rideId/tip',
        data: {'tipZar': tipZar, 'rating': rating},
        options: Options(headers: {'Authorization': 'Bearer $accessToken'}),
      );
    } catch (_) {}
  }

  Future<List<RideChatMessage>> fetchRideMessages({
    required String accessToken,
    required String rideId,
  }) async {
    if (_isWidgetTest || accessToken.isEmpty || rideId.isEmpty) return const [];
    try {
      final res = await _dio.get<List<dynamic>>(
        '/rides/$rideId/messages',
        options: Options(headers: {'Authorization': 'Bearer $accessToken'}),
      );
      final data = res.data;
      if (data == null) return const [];
      return data
          .whereType<Map>()
          .map((m) => RideChatMessage.fromJson(Map<String, dynamic>.from(m)))
          .toList();
    } catch (_) {
      return const [];
    }
  }

  Future<String?> adminAssignDriver({
    required String accessToken,
    required String rideId,
    required String driverId,
  }) async {
    if (_isWidgetTest || accessToken.isEmpty) return null;
    try {
      await _dio.post(
        '/rides/$rideId/assign-driver',
        data: {'driverId': driverId},
        options: Options(headers: {'Authorization': 'Bearer $accessToken'}),
      );
      return null;
    } on DioException catch (e) {
      final msg = e.response?.data is Map ? e.response?.data['message'] : null;
      return msg?.toString() ?? 'Could not assign driver.';
    } catch (_) {
      return 'Could not assign driver.';
    }
  }

  Future<String?> sendHqBroadcast({
    required String accessToken,
    required String title,
    required String message,
    String audience = 'drivers',
    String region = 'All SA',
  }) async {
    if (_isWidgetTest || accessToken.isEmpty) return null;
    try {
      await _dio.post(
        '/notifications/broadcast',
        data: {
          'title': title,
          'message': message,
          'audience': audience,
          'region': region,
        },
        options: Options(headers: {'Authorization': 'Bearer $accessToken'}),
      );
      return null;
    } on DioException catch (e) {
      final msg = e.response?.data is Map ? e.response?.data['message'] : null;
      return msg?.toString() ?? 'Could not send HQ broadcast.';
    } catch (_) {
      return 'Could not send HQ broadcast.';
    }
  }

  void dispose() {
    _socket?.dispose();
    _socket = null;
  }
}
