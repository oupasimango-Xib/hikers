import 'package:flutter/material.dart';
import 'core/theme.dart';
import 'screens/auth/login_screen.dart';
import 'screens/auth/splash_screen.dart';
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
  final Duration splashDuration;

  const HikersApp({
    super.key,
    this.authService,
    this.splashDuration = const Duration(seconds: 2),
  });

  @override
  State<HikersApp> createState() => _HikersAppState();
}

class _HikersAppState extends State<HikersApp> {
  bool _showSplash = true;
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
      home: AnimatedSwitcher(
        duration: const Duration(milliseconds: 350),
        child: _showSplash
            ? SplashScreen(
                key: const ValueKey('splash'),
                duration: widget.splashDuration,
                onFinished: () {
                  if (mounted) setState(() => _showSplash = false);
                },
              )
            : !_isAuthenticated
                ? LoginScreen(
                    key: const ValueKey('login'),
                    authService: widget.authService,
                    onAuthSuccess: _handleAuthSuccess,
                  )
                : _userRole == 'driver'
                    ? DriverHomeScreen(
                        key: const ValueKey('driver'),
                        currentUser: _currentUser,
                        onTriggerSos: _triggerSos,
                        onSwitchRole: _switchRole,
                        onLogout: _logout,
                      )
                    : RiderHomeScreen(
                        key: const ValueKey('rider'),
                        currentUser: _currentUser,
                        onTriggerSos: _triggerSos,
                        onRequestRide: _requestRide,
                        onSwitchRole: _switchRole,
                        onLogout: _logout,
                      ),
      ),
    );
  }
}
