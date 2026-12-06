import 'dart:async';
import 'dart:math' as math;
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/widgets.dart';
import 'package:geolocator/geolocator.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;
import 'auth_service.dart';

class GpsFixResult {
  final double? lat;
  final double? lng;
  final String? errorMessage;
  final bool permissionDeniedForever;

  const GpsFixResult({
    this.lat,
    this.lng,
    this.errorMessage,
    this.permissionDeniedForever = false,
  });

  bool get hasPosition => lat != null && lng != null;
}

class LiveDriverPin {
  final String driverId;
  final String driverName;
  final String vehiclePlate;
  final String vehicleClass;
  final double lat;
  final double lng;
  final double heading;
  final double speed;
  final bool isOnline;

  const LiveDriverPin({
    required this.driverId,
    required this.driverName,
    required this.vehiclePlate,
    required this.vehicleClass,
    required this.lat,
    required this.lng,
    this.heading = 0,
    this.speed = 28,
    this.isOnline = true,
  });

  factory LiveDriverPin.fromJson(Map<String, dynamic> json) => LiveDriverPin(
        driverId: (json['driverId'] ?? 'drv').toString(),
        driverName: (json['driverName'] ?? 'Driver').toString(),
        vehiclePlate: (json['vehiclePlate'] ?? 'GP 849-210').toString(),
        vehicleClass: (json['vehicleClass'] ?? 'standard').toString(),
        lat: (json['lat'] as num?)?.toDouble() ?? -26.1952,
        lng: (json['lng'] as num?)?.toDouble() ?? 28.0345,
        heading: (json['heading'] as num?)?.toDouble() ?? 0,
        speed: (json['speed'] as num?)?.toDouble() ?? 28,
        isOnline: json['isOnline'] != false,
      );

  LiveDriverPin copyWith({
    double? lat,
    double? lng,
    double? heading,
    double? speed,
    bool? isOnline,
  }) {
    return LiveDriverPin(
      driverId: driverId,
      driverName: driverName,
      vehiclePlate: vehiclePlate,
      vehicleClass: vehicleClass,
      lat: lat ?? this.lat,
      lng: lng ?? this.lng,
      heading: heading ?? this.heading,
      speed: speed ?? this.speed,
      isOnline: isOnline ?? this.isOnline,
    );
  }
}

class LiveLocationService {
  final ValueNotifier<List<LiveDriverPin>> liveDrivers = ValueNotifier<List<LiveDriverPin>>([]);
  final ValueNotifier<bool> socketConnected = ValueNotifier<bool>(false);

  io.Socket? _socket;
  Timer? _simTimer;
  Timer? _driverBroadcastTimer;
  StreamSubscription<Position>? _positionSub;
  final Dio _dio = Dio(
    BaseOptions(
      baseUrl: AuthService.baseUrl,
      connectTimeout: const Duration(seconds: 2),
      receiveTimeout: const Duration(seconds: 3),
    ),
  );

  bool get _isWidgetTest =>
      const bool.fromEnvironment('FLUTTER_TEST') ||
      WidgetsBinding.instance.runtimeType.toString().contains('Test');

  List<LiveDriverPin> _seedNearby(double originLat, double originLng, String driverName, String driverPlate) {
    return [
      LiveDriverPin(
        driverId: 'sim-drv-1',
        driverName: driverName,
        vehiclePlate: driverPlate,
        vehicleClass: 'standard',
        lat: originLat + 0.008,
        lng: originLng - 0.009,
        heading: 35,
      ),
      LiveDriverPin(
        driverId: 'sim-drv-2',
        driverName: 'Kabelo Mampa',
        vehiclePlate: 'LP 409-882',
        vehicleClass: 'comfort',
        lat: originLat - 0.006,
        lng: originLng + 0.011,
        heading: 220,
      ),
      LiveDriverPin(
        driverId: 'sim-drv-3',
        driverName: 'Mpho Chauke',
        vehiclePlate: 'GP 718-304',
        vehicleClass: 'xl',
        lat: originLat + 0.012,
        lng: originLng + 0.005,
        heading: 140,
      ),
    ];
  }

  Future<void> startTrackingNearby({
    required double originLat,
    required double originLng,
    String driverName = 'Sipho Ndlovu',
    String driverPlate = 'GP 849-210',
  }) async {
    liveDrivers.value = _seedNearby(originLat, originLng, driverName, driverPlate);
    if (_isWidgetTest) return;

    try {
      final res = await _dio.get(
        '/drivers/nearby',
        queryParameters: {'lat': originLat, 'lng': originLng, 'radius': 35},
      );
      if (res.data is List && (res.data as List).isNotEmpty) {
        liveDrivers.value = (res.data as List)
            .map((e) => LiveDriverPin.fromJson(Map<String, dynamic>.from(e as Map)))
            .toList();
      }
    } catch (_) {}

    _connectSocket();

    _simTimer?.cancel();
    _simTimer = Timer.periodic(const Duration(seconds: 3), (_) {
      final t = DateTime.now().millisecondsSinceEpoch / 3000.0;
      liveDrivers.value = liveDrivers.value.asMap().entries.map((entry) {
        final i = entry.key;
        final d = entry.value;
        final dLat = math.sin(t + i * 2) * 0.00035;
        final dLng = math.cos(t + i * 2) * 0.00035;
        final heading = (math.atan2(dLng, dLat) * 180 / math.pi + 360) % 360;
        return d.copyWith(
          lat: d.lat + dLat,
          lng: d.lng + dLng,
          heading: heading,
          speed: 28 + (i * 5),
        );
      }).toList();
    });
  }

  Future<void> startAdminFleetMonitor({String? accessToken}) async {
    liveDrivers.value = const [
      LiveDriverPin(
        driverId: 'drv-1',
        driverName: 'Sipho Ndlovu',
        vehiclePlate: 'GP 849-210',
        vehicleClass: 'standard',
        lat: -26.1952,
        lng: 28.0345,
        heading: 42,
      ),
      LiveDriverPin(
        driverId: 'drv-2',
        driverName: 'Thabo Mokoena',
        vehiclePlate: 'GP 512-998',
        vehicleClass: 'bakkie',
        lat: -26.1450,
        lng: 28.0560,
        heading: 120,
      ),
      LiveDriverPin(
        driverId: 'drv-3',
        driverName: 'Pieter van der Merwe',
        vehiclePlate: 'GP 394-821',
        vehicleClass: 'xl',
        lat: -25.9992,
        lng: 28.1263,
        heading: 15,
      ),
      LiveDriverPin(
        driverId: 'drv-4',
        driverName: 'Nomsa Khumalo',
        vehiclePlate: 'LP 712-441',
        vehicleClass: 'comfort',
        lat: -23.8332,
        lng: 30.1635,
        heading: 260,
      ),
      LiveDriverPin(
        driverId: 'drv-5',
        driverName: 'Kabelo Mampa',
        vehiclePlate: 'LP 412-890',
        vehicleClass: 'standard',
        lat: -23.9045,
        lng: 29.4689,
        heading: 85,
      ),
      LiveDriverPin(
        driverId: 'drv-6',
        driverName: 'Mpho Chauke',
        vehiclePlate: 'GP 718-304',
        vehicleClass: 'xl',
        lat: -25.7479,
        lng: 28.2379,
        heading: 210,
      ),
    ];
    if (_isWidgetTest) return;

    if (accessToken != null && accessToken.isNotEmpty) {
      try {
        final res = await _dio.get(
          '/drivers/fleet',
          options: Options(headers: {'Authorization': 'Bearer $accessToken'}),
        );
        if (res.data is List && (res.data as List).isNotEmpty) {
          liveDrivers.value = (res.data as List)
              .map((e) => LiveDriverPin.fromJson(Map<String, dynamic>.from(e as Map)))
              .toList();
        }
      } catch (_) {}
    }

    _connectSocket(joinAdminRoom: true);

    _simTimer?.cancel();
    _simTimer = Timer.periodic(const Duration(seconds: 3), (_) {
      final t = DateTime.now().millisecondsSinceEpoch / 3500.0;
      liveDrivers.value = liveDrivers.value.asMap().entries.map((entry) {
        final i = entry.key;
        final d = entry.value;
        if (!d.driverId.startsWith('drv-')) return d;
        final dLat = math.sin(t + i * 1.7) * 0.0004;
        final dLng = math.cos(t + i * 1.7) * 0.0004;
        final heading = (math.atan2(dLng, dLat) * 180 / math.pi + 360) % 360;
        return d.copyWith(
          lat: d.lat + dLat,
          lng: d.lng + dLng,
          heading: heading,
          speed: 32 + (i * 4),
        );
      }).toList();
    });
  }

  void startDriverBroadcast({
    required String driverId,
    required String driverName,
    required String vehiclePlate,
    required double initialLat,
    required double initialLng,
    String? rideId,
    void Function(double lat, double lng)? onPosition,
  }) {
    liveDrivers.value = [
      LiveDriverPin(
        driverId: driverId,
        driverName: driverName,
        vehiclePlate: vehiclePlate,
        vehicleClass: 'standard',
        lat: initialLat,
        lng: initialLng,
        isOnline: true,
      ),
    ];
    if (_isWidgetTest) return;

    _connectSocket();

    var currentLat = initialLat;
    var currentLng = initialLng;

    void emitLocation(double lat, double lng, double heading, double speed) {
      currentLat = lat;
      currentLng = lng;
      liveDrivers.value = [
        LiveDriverPin(
          driverId: driverId,
          driverName: driverName,
          vehiclePlate: vehiclePlate,
          vehicleClass: 'standard',
          lat: lat,
          lng: lng,
          heading: heading,
          speed: speed,
          isOnline: true,
        ),
      ];
      onPosition?.call(lat, lng);
      _socket?.emit('driver:update_location', {
        'driverId': driverId,
        'lat': lat,
        'lng': lng,
        'heading': heading,
        'speed': speed,
        if (rideId != null) 'rideId': rideId,
      });
    }

    getCurrentGps().then((pos) {
      if (pos != null) {
        emitLocation(pos.$1, pos.$2, 0, 0);
      }
    });

    try {
      _positionSub?.cancel();
      _positionSub = Geolocator.getPositionStream(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          distanceFilter: 15,
        ),
      ).listen(
        (pos) => emitLocation(pos.latitude, pos.longitude, pos.heading, pos.speed),
        onError: (_) {},
      );
    } catch (_) {}

    _driverBroadcastTimer?.cancel();
    _driverBroadcastTimer = Timer.periodic(const Duration(seconds: 4), (_) {
      final t = DateTime.now().millisecondsSinceEpoch / 4000.0;
      emitLocation(
        currentLat + math.sin(t) * 0.00025,
        currentLng + math.cos(t) * 0.00025,
        (t * 25) % 360,
        32,
      );
    });
  }

  Future<GpsFixResult> getCurrentGpsDetailed() async {
    if (_isWidgetTest) {
      return const GpsFixResult(errorMessage: 'GPS disabled in test mode.');
    }
    try {
      if (!kIsWeb) {
        final serviceEnabled = await Geolocator.isLocationServiceEnabled();
        if (!serviceEnabled) {
          return const GpsFixResult(
            errorMessage: 'Device Location Services are turned off. Please enable GPS.',
          );
        }
      }

      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) {
        perm = await Geolocator.requestPermission();
      }
      if (perm == LocationPermission.deniedForever) {
        return const GpsFixResult(
          errorMessage: 'Location permission is permanently denied. Enable it in settings.',
          permissionDeniedForever: true,
        );
      }
      if (perm == LocationPermission.denied) {
        return const GpsFixResult(
          errorMessage: 'Location permission denied. Allow location access to detect pickup.',
        );
      }

      // 1. Try high-accuracy GPS fix
      try {
        final pos = await Geolocator.getCurrentPosition(
          desiredAccuracy: LocationAccuracy.high,
          timeLimit: const Duration(seconds: 8),
        );
        return GpsFixResult(lat: pos.latitude, lng: pos.longitude);
      } catch (_) {
        // 2. Fallback to medium/network accuracy (reliable indoors & on desktop/web)
        try {
          final pos = await Geolocator.getCurrentPosition(
            desiredAccuracy: LocationAccuracy.medium,
            timeLimit: const Duration(seconds: 6),
          );
          return GpsFixResult(lat: pos.latitude, lng: pos.longitude);
        } catch (_) {
          // 3. Fallback to last known cached GPS fix on Android/iOS
          if (!kIsWeb) {
            final last = await Geolocator.getLastKnownPosition();
            if (last != null) {
              return GpsFixResult(lat: last.latitude, lng: last.longitude);
            }
          }
          return const GpsFixResult(
            errorMessage: 'GPS signal timed out. Check Location Services and try again.',
          );
        }
      }
    } catch (_) {
      return const GpsFixResult(
        errorMessage: 'Unable to read GPS location on this device.',
      );
    }
  }

  Future<(double, double)?> getCurrentGps() async {
    final result = await getCurrentGpsDetailed();
    if (result.hasPosition) {
      return (result.lat!, result.lng!);
    }
    return null;
  }

  void _connectSocket({bool joinAdminRoom = false}) {
    if (_socket != null) return;
    final socket = io.io(
      AuthService.baseUrl,
      io.OptionBuilder().setTransports(['websocket', 'polling']).disableAutoConnect().build(),
    );
    socket.onConnect((_) {
      socketConnected.value = true;
      socket.emit('join_room', {'room': 'drivers:live'});
      if (joinAdminRoom) {
        socket.emit('join_room', {'room': 'admin:dashboard'});
      }
    });
    socket.onDisconnect((_) {
      socketConnected.value = false;
    });
    socket.on('driver:location_changed', (payload) {
      if (payload is! Map) return;
      final pin = LiveDriverPin.fromJson(Map<String, dynamic>.from(payload));
      final existing = List<LiveDriverPin>.from(liveDrivers.value);
      final idx = existing.indexWhere((d) => d.driverId == pin.driverId);
      if (idx >= 0) {
        existing[idx] = pin;
      } else {
        existing.insert(0, pin);
      }
      liveDrivers.value = existing;
    });
    socket.connect();
    _socket = socket;
  }

  void dispose() {
    _simTimer?.cancel();
    _driverBroadcastTimer?.cancel();
    _positionSub?.cancel();
    _socket?.dispose();
    _socket = null;
    liveDrivers.dispose();
    socketConnected.dispose();
  }
}
