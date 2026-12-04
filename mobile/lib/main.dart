import 'package:flutter/material.dart';
import 'core/theme.dart';
import 'models/ride.dart';
import 'screens/admin/admin_home_screen.dart';
import 'screens/auth/login_screen.dart';
import 'screens/auth/splash_screen.dart';
import 'screens/driver/driver_home_screen.dart';
import 'screens/rider/rider_home_screen.dart';
import 'services/auth_service.dart';

final GlobalKey<ScaffoldMessengerState> rootScaffoldMessengerKey =
    GlobalKey<ScaffoldMessengerState>();

const String _envAppRole = String.fromEnvironment('APP_ROLE', defaultValue: 'passenger');

void main() {
  runApp(const HikersApp(appRole: _envAppRole));
}

class HikersApp extends StatefulWidget {
  final String appRole; // 'passenger' | 'driver' | 'admin'
  final AuthService? authService;
  final Duration splashDuration;

  const HikersApp({
    super.key,
    this.appRole = 'passenger',
    this.authService,
    this.splashDuration = const Duration(seconds: 2),
  });

  @override
  State<HikersApp> createState() => _HikersAppState();
}

class _HikersAppState extends State<HikersApp> {
  bool _showSplash = true;
  bool _isAuthenticated = false;
  HikersAuthUser? _currentUser;

  String get _appTitle {
    switch (widget.appRole) {
      case 'driver':
        return 'HIKERS Driver';
      case 'admin':
        return 'HIKERS Admin HQ';
      default:
        return 'HIKERS Passenger';
    }
  }

  void _handleAuthSuccess(HikersAuthUser user) {
    final roleMatches = widget.appRole == 'admin'
        ? user.isAdminRole
        : user.role == widget.appRole;
    if (!roleMatches) {
      rootScaffoldMessengerKey.currentState?.showSnackBar(
        SnackBar(
          backgroundColor: Colors.redAccent,
          content: Text('Access denied: this app is restricted to ${widget.appRole} accounts.'),
        ),
      );
      return;
    }

    setState(() {
      _currentUser = user;
      _isAuthenticated = true;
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
        content: Text('EMERGENCY SOS BEACON BROADCAST TO HIKERS OPS!'),
        duration: Duration(seconds: 4),
      ),
    );
  }

  void _requestRide(VehicleClass vClass, String paymentMethod) {
    rootScaffoldMessengerKey.currentState?.showSnackBar(
      SnackBar(
        backgroundColor: const Color(0xFF10B981),
        content: Text('Searching for nearest ${vClass.name.toUpperCase()} driver...'),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      scaffoldMessengerKey: rootScaffoldMessengerKey,
      title: _appTitle,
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
            : !_isAuthenticated || _currentUser == null
                ? LoginScreen(
                    key: ValueKey('login-${widget.appRole}'),
                    appRole: widget.appRole,
                    authService: widget.authService,
                    onAuthSuccess: _handleAuthSuccess,
                  )
                : widget.appRole == 'admin'
                    ? AdminHomeScreen(
                        key: const ValueKey('admin'),
                        currentUser: _currentUser!,
                        authService: widget.authService,
                        onLogout: _logout,
                      )
                    : widget.appRole == 'driver'
                        ? DriverHomeScreen(
                            key: const ValueKey('driver'),
                            currentUser: _currentUser,
                            authService: widget.authService,
                            onTriggerSos: _triggerSos,
                            onLogout: _logout,
                          )
                        : RiderHomeScreen(
                            key: const ValueKey('rider'),
                            currentUser: _currentUser,
                            authService: widget.authService,
                            onTriggerSos: _triggerSos,
                            onRequestRide: _requestRide,
                            onLogout: _logout,
                          ),
      ),
    );
  }
}
