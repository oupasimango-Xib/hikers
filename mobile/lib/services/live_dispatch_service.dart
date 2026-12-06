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

  void dispose() {
    _socket?.dispose();
    _socket = null;
  }
}
