enum RideStatus {
  pending,
  matched,
  driverArriving,
  inProgress,
  completed,
  cancelled,
}

enum VehicleClass { standard, comfort, xl, bakkie }

class HikersRide {
  final String id;
  final String passengerId;
  final String? driverId;
  final double originLat;
  final double originLng;
  final String originAddress;
  final double destLat;
  final double destLng;
  final String destAddress;
  final RideStatus status;
  final VehicleClass vehicleClass;
  final double fareZar;
  final double distanceKm;
  final int durationMin;
  final String paymentMethod;

  HikersRide({
    required this.id,
    required this.passengerId,
    this.driverId,
    required this.originLat,
    required this.originLng,
    required this.originAddress,
    required this.destLat,
    required this.destLng,
    required this.destAddress,
    required this.status,
    required this.vehicleClass,
    required this.fareZar,
    required this.distanceKm,
    required this.durationMin,
    required this.paymentMethod,
  });

  factory HikersRide.fromJson(Map<String, dynamic> json) {
    return HikersRide(
      id: json['id'],
      passengerId: json['passengerId'],
      driverId: json['driverId'],
      originLat: (json['originLat'] as num).toDouble(),
      originLng: (json['originLng'] as num).toDouble(),
      originAddress: json['originAddress'],
      destLat: (json['destLat'] as num).toDouble(),
      destLng: (json['destLng'] as num).toDouble(),
      destAddress: json['destAddress'],
      status: RideStatus.values.firstWhere(
        (e) => e.name.toLowerCase() == (json['status'] as String).toLowerCase(),
        orElse: () => RideStatus.pending,
      ),
      vehicleClass: VehicleClass.values.firstWhere(
        (e) => e.name.toLowerCase() == (json['vehicleClass'] as String).toLowerCase(),
        orElse: () => VehicleClass.standard,
      ),
      fareZar: (json['fare'] as num).toDouble(),
      distanceKm: (json['distanceKm'] as num?)?.toDouble() ?? 0.0,
      durationMin: (json['durationMin'] as num?)?.toInt() ?? 0,
      paymentMethod: json['paymentMethod'] ?? 'cash',
    );
  }
}
