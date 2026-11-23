enum UserRole { passenger, driver, admin, safetyOps }

class HikersUser {
  final String id;
  final String phone;
  final String? name;
  final String? email;
  final UserRole role;
  final String? vehicleMake;
  final String? vehicleModel;
  final String? vehiclePlate;
  final String? vehicleClass;
  final bool isOnline;
  final double rating;

  HikersUser({
    required this.id,
    required this.phone,
    this.name,
    this.email,
    required this.role,
    this.vehicleMake,
    this.vehicleModel,
    this.vehiclePlate,
    this.vehicleClass,
    this.isOnline = false,
    this.rating = 5.0,
  });

  factory HikersUser.fromJson(Map<String, dynamic> json) {
    return HikersUser(
      id: json['id'],
      phone: json['phone'],
      name: json['name'],
      email: json['email'],
      role: json['role'] == 'driver' ? UserRole.driver : UserRole.passenger,
      vehicleMake: json['vehicleMake'],
      vehicleModel: json['vehicleModel'],
      vehiclePlate: json['vehiclePlate'],
      vehicleClass: json['vehicleClass'],
      isOnline: json['isOnline'] ?? false,
      rating: (json['rating'] as num?)?.toDouble() ?? 5.0,
    );
  }
}
