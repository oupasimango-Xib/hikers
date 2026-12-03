import 'package:flutter/material.dart';
import 'core/theme.dart';
import 'screens/auth/login_screen.dart';
import 'screens/rider/rider_home_screen.dart';
import 'screens/driver/driver_home_screen.dart';
import 'models/ride.dart';
import 'services/auth_service.dart';

final GlobalKey<ScaffoldMessengerState> rootScaffoldMessengerKey =
    GlobalKey<ScaffoldMessengerState>();

void main() {
  runApp(const HikersApp());
}

class HikersApp extends StatefulWidget {
  final AuthService? authService;

  const HikersApp({super.key, this.authService});

  @override
  State<HikersApp> createState() => _HikersAppState();
}

class _HikersAppState extends State<HikersApp> {
  bool _isAuthenticated = false;
  String _userRole = 'passenger'; // 'passenger' or 'driver'
  HikersAuthUser? _currentUser;

  void _handleAuthSuccess(HikersAuthUser user) {
    setState(() {
      _currentUser = user;
      _userRole = user.role;
      _isAuthenticated = true;
    });
  }

  void _switchRole() {
    setState(() {
      _userRole = _userRole == 'driver' ? 'passenger' : 'driver';
    });
  }

  void _logout() {
    setState(() {
      _currentUser = null;
      _isAuthenticated = false;
    });
  }

  void _triggerSos() {
    rootScaffoldMessengerKey.currentState?.showSnackBar(
      const SnackBar(
        backgroundColor: Colors.redAccent,
        content: Text('🚨 EMERGENCY SOS BEACON BROADCAST TO HIKERS OPS!'),
        duration: Duration(seconds: 4),
      ),
    );
  }

  void _requestRide(VehicleClass vClass, String paymentMethod) {
    rootScaffoldMessengerKey.currentState?.showSnackBar(
      SnackBar(
        backgroundColor: const Color(0xFF10B981),
        content: Text('🚕 Searching for nearest ${vClass.name.toUpperCase()} driver...'),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      scaffoldMessengerKey: rootScaffoldMessengerKey,
      title: 'HIKERS Ride-Hailing',
      debugShowCheckedModeBanner: false,
      theme: HikersTheme.darkTheme,
      home: !_isAuthenticated
          ? LoginScreen(
              authService: widget.authService,
              onAuthSuccess: _handleAuthSuccess,
            )
          : _userRole == 'driver'
              ? DriverHomeScreen(
                  currentUser: _currentUser,
                  onTriggerSos: _triggerSos,
                  onSwitchRole: _switchRole,
                  onLogout: _logout,
                )
              : RiderHomeScreen(
                  currentUser: _currentUser,
                  onTriggerSos: _triggerSos,
                  onRequestRide: _requestRide,
                  onSwitchRole: _switchRole,
                  onLogout: _logout,
                ),
    );
  }
}
