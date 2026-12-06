import 'dart:async';
import 'package:flutter/material.dart';
import '../../services/auth_service.dart';
import '../../services/live_dispatch_service.dart';
import '../../services/live_location_service.dart';
import '../../widgets/hikers_live_google_map.dart';
import '../../widgets/hikers_text_input.dart';
import '../../widgets/photo_verification_modal.dart';
import '../../widgets/simulator_phone_shell.dart';

class AdminHomeScreen extends StatefulWidget {
  final HikersAuthUser currentUser;
  final AuthService? authService;
  final VoidCallback onLogout;

  const AdminHomeScreen({
    super.key,
    required this.currentUser,
    this.authService,
    required this.onLogout,
  });

  @override
  State<AdminHomeScreen> createState() => _AdminHomeScreenState();
}

class _AdminHomeScreenState extends State<AdminHomeScreen> {
  late final AuthService _authService;
  final LiveLocationService _liveLocationService = LiveLocationService();
  final LiveDispatchService _liveDispatch = LiveDispatchService();
  int _activeTab = 0; // 0 = Enrolment, 1 = Drivers, 2 = Passengers, 3 = Trips & SOS
  String _enrolmentFilter = 'submitted'; // 'submitted' | 'verified' | 'rejected' | 'all'
  final TextEditingController _searchCtrl = TextEditingController();
  String _searchQuery = '';
  bool _isLoading = true;
  List<HikersAuthUser> _drivers = [];
  List<HikersAuthUser> _passengers = [];
  List<TripRecord> _trips = [];
  List<AdminSignupNotification> _notifications = [];
  Timer? _pollTimer;

  double _mapOriginLat = -26.1952;
  double _mapOriginLng = 28.0345;
  double _mapDestLat = -25.7479;
  double _mapDestLng = 28.2293;
  String _mapOriginLabel = 'Johannesburg Fleet Hub';
  String _mapDestLabel = 'Pretoria & Limpopo Corridor';

  List<Map<String, dynamic>> _sosAlerts = [
    {
      'id': 'sos-001',
      'user': 'Lerato Zulu',
      'role': 'passenger',
      'location': 'Emergency Beacon triggered: Vehicle diverted unexpectedly from route',
      'lat': -26.1989,
      'lng': 28.0289,
      'time': AuthService.formatTimestamp(
        DateTime.now().subtract(const Duration(minutes: 5)),
      ),
      'status': 'active',
    },
  ];
  String _lastSyncLabel = AuthService.formatTimestamp(DateTime.now());

  @override
  void initState() {
    super.initState();
    _authService = widget.authService ?? AuthService();
    _loadData();
    _liveLocationService.startAdminFleetMonitor(accessToken: widget.currentUser.accessToken);
    _liveDispatch.connectForAdmin(
      onEmergencySos: (sos) {
        if (!mounted) return;
        final lat = double.tryParse('${sos['latitude'] ?? -26.1989}') ?? -26.1989;
        final lng = double.tryParse('${sos['longitude'] ?? 28.0289}') ?? 28.0289;
        final userName = '${sos['userName'] ?? 'HIKERS User'}';
        setState(() {
          final id = '${sos['alertId'] ?? sos['id'] ?? 'sos-${DateTime.now().millisecondsSinceEpoch}'}';
          _sosAlerts = [
            {
              'id': id,
              'user': userName,
              'role': '${sos['userRole'] ?? 'passenger'}',
              'location': '${sos['incidentDetails'] ?? 'EMERGENCY SOS BEACON TRIGGERED'}',
              'lat': lat,
              'lng': lng,
              'time': AuthService.formatTimestamp(DateTime.now()),
              'status': 'active',
            },
            ..._sosAlerts.where((a) => a['id'] != id),
          ];
          _mapOriginLat = lat;
          _mapOriginLng = lng;
          _mapOriginLabel = 'SOS: $userName';
        });
        ScaffoldMessenger.maybeOf(context)?.showSnackBar(
          SnackBar(
            backgroundColor: const Color(0xFFE11D48),
            content: Text('URGENT SOS BEACON from $userName! Tap Trips & SOS tab to respond.'),
          ),
        );
      },
      onSosUpdated: (alert) {
        if (!mounted) return;
        final id = '${alert['id'] ?? ''}';
        final st = '${alert['status'] ?? 'resolved'}';
        setState(() {
          _sosAlerts = _sosAlerts
              .map((a) => a['id'] == id ? {...a, 'status': st == 'triggered' ? 'active' : st} : a)
              .toList();
        });
      },
      onOpsChanged: () {
        if (mounted) _loadData(silent: true);
      },
      onAdminNotification: (notif) {
        if (!mounted) return;
        final title = '${notif['title'] ?? 'HQ Update'}';
        ScaffoldMessenger.maybeOf(context)?.showSnackBar(
          SnackBar(
            backgroundColor: const Color(0xFF0F172A),
            content: Text('Live Alert: $title'),
          ),
        );
      },
    );
    _pollTimer = Timer.periodic(const Duration(seconds: 15), (_) {
      _loadData(silent: true);
    });
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    _liveLocationService.dispose();
    _liveDispatch.dispose();
    _searchCtrl.dispose();
    super.dispose();
  }

  bool _matchesQuery(HikersAuthUser user) {
    final q = _searchQuery.trim().toLowerCase();
    if (q.isEmpty) return true;
    return user.name.toLowerCase().contains(q) ||
        user.phone.toLowerCase().contains(q) ||
        (user.saIdNumber ?? '').toLowerCase().contains(q) ||
        (user.vehiclePlate ?? '').toLowerCase().contains(q) ||
        (user.prdpNumber ?? '').toLowerCase().contains(q);
  }

  Future<void> _inspectUserDialog(HikersAuthUser target) async {
    final isDriver = target.role == 'driver';
    final suspended = target.status == 'suspended';
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF0F172A),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: const BorderSide(color: Color(0xFF334155)),
        ),
        title: Row(
          children: [
            VerificationPhotoThumbnail(
              dataUrl: target.profilePhotoUrl,
              size: 42,
              fallbackIcon: isDriver ? Icons.local_taxi : Icons.person,
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    target.name,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(color: Colors.white, fontSize: 15, fontWeight: FontWeight.bold),
                  ),
                  Text(
                    '${target.role.toUpperCase()} • ${target.phone}',
                    style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                  ),
                ],
              ),
            ),
          ],
        ),
        content: SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                'SA ID: ${target.saIdNumber ?? 'Not provided'}',
                style: const TextStyle(color: Color(0xFFFCD34D), fontSize: 11, fontFamily: 'monospace'),
              ),
              if (target.email != null)
                Text('Email: ${target.email}', style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 11)),
              if (isDriver) ...[
                const SizedBox(height: 6),
                Text(
                  'License: ${target.licenseNumber ?? 'N/A'} • PrDP: ${target.prdpNumber ?? 'N/A'}',
                  style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 11),
                ),
                Text(
                  'Vehicle: ${target.vehicleColor ?? ''} ${target.vehicleMake ?? ''} ${target.vehicleModel ?? ''} (${target.vehiclePlate ?? 'N/A'})',
                  style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                ),
                const SizedBox(height: 6),
                Text(
                  'Subscription: ${target.subscriptionPlanLabel} (${target.subscriptionStatus.toUpperCase()})',
                  style: const TextStyle(color: Color(0xFF34D399), fontSize: 11, fontWeight: FontWeight.w600),
                ),
                Text(
                  'Vehicle Plan: ${target.vehiclePlanLabel}',
                  style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 11),
                ),
              ] else ...[
                const SizedBox(height: 6),
                Text(
                  'Emergency Contact: ${target.emergencyContactName ?? 'Not set'} ${target.emergencyContactPhone ?? ''}',
                  style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                ),
              ],
              const SizedBox(height: 12),
              const Text(
                'VERIFICATION DOCUMENTS',
                style: TextStyle(color: Color(0xFF64748B), fontSize: 10, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: Column(
                      children: [
                        VerificationPhotoThumbnail(
                          dataUrl: target.profilePhotoUrl,
                          size: 62,
                          fallbackIcon: Icons.face,
                        ),
                        const SizedBox(height: 4),
                        const Text('Selfie', style: TextStyle(color: Color(0xFF94A3B8), fontSize: 10)),
                      ],
                    ),
                  ),
                  Expanded(
                    child: Column(
                      children: [
                        VerificationPhotoThumbnail(
                          dataUrl: target.idDocumentPhotoUrl,
                          size: 62,
                          fallbackIcon: Icons.badge,
                        ),
                        const SizedBox(height: 4),
                        const Text('SA ID / PrDP', style: TextStyle(color: Color(0xFF94A3B8), fontSize: 10)),
                      ],
                    ),
                  ),
                  if (isDriver)
                    Expanded(
                      child: Column(
                        children: [
                          VerificationPhotoThumbnail(
                            dataUrl: target.vehiclePhotoUrl,
                            size: 62,
                            fallbackIcon: Icons.directions_car,
                          ),
                          const SizedBox(height: 4),
                          const Text('Vehicle', style: TextStyle(color: Color(0xFF94A3B8), fontSize: 10)),
                        ],
                      ),
                    ),
                ],
              ),
            ],
          ),
        ),
        actions: [
          if (isDriver && target.verificationStatus != 'verified')
            TextButton(
              onPressed: () {
                Navigator.of(ctx).pop();
                _handleVerify(target, 'verified');
              },
              child: const Text('APPROVE', style: TextStyle(color: Color(0xFF10B981), fontWeight: FontWeight.bold)),
            ),
          if (isDriver && target.verificationStatus == 'submitted')
            TextButton(
              onPressed: () {
                Navigator.of(ctx).pop();
                _handleVerify(target, 'rejected');
              },
              child: const Text('REJECT', style: TextStyle(color: Color(0xFFFB7185))),
            ),
          TextButton(
            onPressed: () {
              Navigator.of(ctx).pop();
              _toggleSuspend(target);
            },
            child: Text(
              suspended ? 'ACTIVATE' : 'SUSPEND',
              style: TextStyle(color: suspended ? const Color(0xFF34D399) : const Color(0xFFF59E0B)),
            ),
          ),
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('CLOSE', style: TextStyle(color: Color(0xFF94A3B8))),
          ),
        ],
      ),
    );
  }

  Future<void> _loadData({bool silent = false}) async {
    if (!silent) {
      setState(() => _isLoading = true);
    }
    final results = await Future.wait([
      _authService.listDriversForAdmin(widget.currentUser),
      _authService.listPassengersForAdmin(widget.currentUser),
      _authService.listRidesForAdmin(widget.currentUser),
      _authService.listAdminNotifications(widget.currentUser),
      _authService.listSosAlertsForAdmin(widget.currentUser),
    ]);
    if (!mounted) return;
    setState(() {
      _drivers = results[0] as List<HikersAuthUser>;
      _passengers = results[1] as List<HikersAuthUser>;
      _trips = results[2] as List<TripRecord>;
      _notifications = results[3] as List<AdminSignupNotification>;
      final fetchedSos = results[4] as List<Map<String, dynamic>>;
      if (fetchedSos.isNotEmpty) {
        _sosAlerts = fetchedSos.map((e) => Map<String, dynamic>.from(e)).toList();
      }
      _lastSyncLabel = AuthService.formatTimestamp(DateTime.now());
      _isLoading = false;
    });
  }

  Future<void> _handleCancelRide(TripRecord trip) async {
    setState(() {
      _trips = _trips
          .map((t) => t.id == trip.id ? t.copyWith(status: 'CANCELLED') : t)
          .toList();
    });
    await _authService.updateRideStatusForAdmin(
      admin: widget.currentUser,
      rideId: trip.id,
      status: 'cancelled',
      reason: 'Cancelled by HQ Mobile Admin',
    );
    if (!mounted) return;
    ScaffoldMessenger.maybeOf(context)?.showSnackBar(
      SnackBar(
        backgroundColor: const Color(0xFFE11D48),
        content: Text('Trip ${trip.id} cancelled by Admin.'),
      ),
    );
  }

  Future<void> _handleResolveSos(Map<String, dynamic> alert, String status) async {
    setState(() => alert['status'] = status);
    await _authService.resolveSosAlertForAdmin(
      admin: widget.currentUser,
      alertId: (alert['id'] ?? '').toString(),
      status: status,
    );
  }

  void _focusMapOn({
    required double lat,
    required double lng,
    double? destLat,
    double? destLng,
    required String originLabel,
    String? destLabel,
  }) {
    setState(() {
      _mapOriginLat = lat;
      _mapOriginLng = lng;
      _mapDestLat = destLat ?? lat;
      _mapDestLng = destLng ?? lng;
      _mapOriginLabel = originLabel;
      _mapDestLabel = destLabel ?? originLabel;
    });
  }

  Future<void> _showBroadcastDialog() async {
    final msgCtrl = TextEditingController();
    var audience = 'drivers';
    var region = 'All SA';
    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => AlertDialog(
          backgroundColor: const Color(0xFF0F172A),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(18),
            side: const BorderSide(color: Color(0xFF334155)),
          ),
          title: const Row(
            children: [
              Icon(Icons.campaign, color: Color(0xFFF59E0B), size: 20),
              SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Live HQ Fleet Broadcast',
                  style: TextStyle(color: Colors.white, fontSize: 14, fontWeight: FontWeight.bold),
                ),
              ),
            ],
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: DropdownButton<String>(
                      isExpanded: true,
                      value: audience,
                      dropdownColor: const Color(0xFF1E293B),
                      style: const TextStyle(color: Colors.white, fontSize: 11),
                      items: const [
                        DropdownMenuItem(value: 'drivers', child: Text('Online Drivers')),
                        DropdownMenuItem(value: 'all', child: Text('All Users')),
                        DropdownMenuItem(value: 'passengers', child: Text('Passengers')),
                      ],
                      onChanged: (v) {
                        if (v != null) setModalState(() => audience = v);
                      },
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: DropdownButton<String>(
                      isExpanded: true,
                      value: region,
                      dropdownColor: const Color(0xFF1E293B),
                      style: const TextStyle(color: Color(0xFFF59E0B), fontSize: 11),
                      items: const [
                        DropdownMenuItem(value: 'All SA', child: Text('All SA')),
                        DropdownMenuItem(value: 'Limpopo', child: Text('Limpopo')),
                        DropdownMenuItem(value: 'Johannesburg', child: Text('Johannesburg')),
                        DropdownMenuItem(value: 'Pretoria', child: Text('Pretoria')),
                      ],
                      onChanged: (v) {
                        if (v != null) setModalState(() => region = v);
                      },
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
                decoration: BoxDecoration(
                  color: const Color(0xFF1E293B),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: const Color(0xFF334155)),
                ),
                child: HikersTextInput(
                  controller: msgCtrl,
                  hintText: 'e.g. High demand at Polokwane CBD / Sandton!',
                  style: const TextStyle(color: Colors.white, fontSize: 12),
                  hintStyle: const TextStyle(color: Color(0xFF64748B), fontSize: 11),
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('CANCEL', style: TextStyle(color: Color(0xFF94A3B8))),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFFF59E0B),
                foregroundColor: const Color(0xFF0F172A),
              ),
              onPressed: () async {
                final text = msgCtrl.text.trim();
                if (text.isEmpty) return;
                Navigator.of(ctx).pop();
                final err = await _liveDispatch.sendHqBroadcast(
                  accessToken: widget.currentUser.accessToken ?? '',
                  title: 'HQ $region Dispatch Alert',
                  message: text,
                  audience: audience,
                  region: region,
                );
                if (!mounted) return;
                ScaffoldMessenger.maybeOf(context)?.showSnackBar(
                  SnackBar(
                    backgroundColor: err == null ? const Color(0xFF10B981) : const Color(0xFFE11D48),
                    content: Text(
                      err ?? 'Live broadcast sent to ${audience.toUpperCase()} ($region)!',
                    ),
                  ),
                );
              },
              child: const Text('SEND LIVE', style: TextStyle(fontWeight: FontWeight.bold)),
            ),
          ],
        ),
      ),
    );
    msgCtrl.dispose();
  }

  Future<void> _showAssignDriverDialog(TripRecord trip) async {
    final verified = _drivers
        .where((d) => d.isDriverVerified && d.status != 'suspended')
        .toList();
    if (verified.isEmpty) {
      ScaffoldMessenger.maybeOf(context)?.showSnackBar(
        const SnackBar(content: Text('No verified active drivers available to assign.')),
      );
      return;
    }
    var selectedId = verified.first.id;
    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => AlertDialog(
          backgroundColor: const Color(0xFF0F172A),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(18),
            side: const BorderSide(color: Color(0xFF334155)),
          ),
          title: const Text(
            'Force Dispatch Driver',
            style: TextStyle(color: Colors.white, fontSize: 14, fontWeight: FontWeight.bold),
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                trip.routeLabel,
                style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
              ),
              const SizedBox(height: 10),
              DropdownButton<String>(
                isExpanded: true,
                value: selectedId,
                dropdownColor: const Color(0xFF1E293B),
                style: const TextStyle(color: Colors.white, fontSize: 12),
                items: verified
                    .map(
                      (d) => DropdownMenuItem(
                        value: d.id,
                        child: Text('${d.name} (${d.vehiclePlate ?? 'Verified'})'),
                      ),
                    )
                    .toList(),
                onChanged: (v) {
                  if (v != null) setModalState(() => selectedId = v);
                },
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('CANCEL', style: TextStyle(color: Color(0xFF94A3B8))),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFFF59E0B),
                foregroundColor: const Color(0xFF0F172A),
              ),
              onPressed: () async {
                Navigator.of(ctx).pop();
                final err = await _liveDispatch.adminAssignDriver(
                  accessToken: widget.currentUser.accessToken ?? '',
                  rideId: trip.id,
                  driverId: selectedId,
                );
                if (!mounted) return;
                ScaffoldMessenger.maybeOf(context)?.showSnackBar(
                  SnackBar(
                    backgroundColor: err == null ? const Color(0xFF10B981) : const Color(0xFFE11D48),
                    content: Text(err ?? 'Driver dispatched to trip ${trip.id}!'),
                  ),
                );
                _loadData(silent: true);
              },
              child: const Text('ASSIGN', style: TextStyle(fontWeight: FontWeight.bold)),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _showChatAuditDialog(TripRecord trip) async {
    final msgs = await _liveDispatch.fetchRideMessages(
      accessToken: widget.currentUser.accessToken ?? '',
      rideId: trip.id,
    );
    if (!mounted) return;
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF0F172A),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: const BorderSide(color: Color(0xFF334155)),
        ),
        title: const Text(
          'Ride Chat Safety Audit',
          style: TextStyle(color: Colors.white, fontSize: 14, fontWeight: FontWeight.bold),
        ),
        content: SizedBox(
          width: 300,
          child: msgs.isEmpty
              ? const Text(
                  'No chat messages recorded for this trip.',
                  style: TextStyle(color: Color(0xFF94A3B8), fontSize: 12),
                )
              : SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: msgs
                        .map(
                          (m) => Container(
                            margin: const EdgeInsets.only(bottom: 6),
                            padding: const EdgeInsets.all(8),
                            decoration: BoxDecoration(
                              color: const Color(0xFF1E293B),
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '${m.senderName} (${m.senderRole})',
                                  style: const TextStyle(
                                    color: Color(0xFFF59E0B),
                                    fontSize: 10,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  m.text,
                                  style: const TextStyle(color: Colors.white, fontSize: 11),
                                ),
                              ],
                            ),
                          ),
                        )
                        .toList(),
                  ),
                ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('CLOSE', style: TextStyle(color: Color(0xFF94A3B8))),
          ),
        ],
      ),
    );
  }

  Future<void> _showNotificationsDialog() async {
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF0F172A),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: const BorderSide(color: Color(0xFF334155)),
        ),
        title: const Row(
          children: [
            Icon(Icons.notifications_active, color: Color(0xFFF59E0B), size: 20),
            SizedBox(width: 8),
            Expanded(
              child: Text(
                'Admin Signup & Upload Alerts',
                overflow: TextOverflow.ellipsis,
                style: TextStyle(color: Colors.white, fontSize: 14, fontWeight: FontWeight.bold),
              ),
            ),
          ],
        ),
        content: SizedBox(
          width: 300,
          child: _notifications.isEmpty
              ? const Text(
                  'No new passenger or driver signup alerts yet.',
                  style: TextStyle(color: Color(0xFF94A3B8), fontSize: 12),
                )
              : SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: _notifications.map((n) {
                      final isDriver = n.targetRole == 'driver';
                      return InkWell(
                        onTap: () {
                          Navigator.of(ctx).pop();
                          setState(() => _activeTab = isDriver ? 0 : 2);
                        },
                        borderRadius: BorderRadius.circular(12),
                        child: Container(
                          margin: const EdgeInsets.only(bottom: 8),
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: n.isRead
                                ? const Color(0xFF1E293B)
                                : const Color(0xFFF59E0B).withOpacity(0.12),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(
                              color: n.isRead
                                  ? const Color(0xFF334155)
                                  : const Color(0xFFF59E0B).withOpacity(0.5),
                            ),
                          ),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              VerificationPhotoThumbnail(
                                dataUrl: n.profilePhotoUrl,
                                size: 36,
                                fallbackIcon: isDriver ? Icons.local_taxi : Icons.person,
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      n.title,
                                      style: const TextStyle(
                                        color: Colors.white,
                                        fontWeight: FontWeight.bold,
                                        fontSize: 11,
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      n.message,
                                      style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 10),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    }).toList(),
                  ),
                ),
        ),
        actions: [
          if (_notifications.any((n) => !n.isRead))
            TextButton(
              onPressed: () async {
                await _authService.markAllAdminNotificationsRead(widget.currentUser);
                if (!mounted) return;
                setState(() {
                  _notifications = _notifications
                      .map(
                        (n) => AdminSignupNotification(
                          id: n.id,
                          title: n.title,
                          message: n.message,
                          targetRole: n.targetRole,
                          userName: n.userName,
                          userPhone: n.userPhone,
                          subscriptionPlan: n.subscriptionPlan,
                          profilePhotoUrl: n.profilePhotoUrl,
                          isRead: true,
                          createdAt: n.createdAt,
                        ),
                      )
                      .toList();
                });
                if (ctx.mounted) Navigator.of(ctx).pop();
              },
              child: const Text('MARK ALL READ', style: TextStyle(color: Color(0xFFF59E0B), fontSize: 11)),
            ),
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('CLOSE', style: TextStyle(color: Color(0xFF94A3B8))),
          ),
        ],
      ),
    );
  }

  Future<void> _handleVerify(HikersAuthUser driver, String status) async {
    final updated = await _authService.verifyDriver(
      admin: widget.currentUser,
      driver: driver,
      status: status,
    );
    if (!mounted || updated == null) return;
    setState(() {
      _drivers = _drivers.map((d) => d.id == driver.id ? updated : d).toList();
    });
    ScaffoldMessenger.maybeOf(context)?.showSnackBar(
      SnackBar(
        backgroundColor:
            status == 'verified' ? const Color(0xFF10B981) : const Color(0xFFE11D48),
        content: Text(
          status == 'verified'
              ? 'Approved ${driver.name} for active dispatch'
              : 'Rejected ${driver.name} enrolment',
        ),
      ),
    );
  }

  Future<void> _toggleSuspend(HikersAuthUser target) async {
    final nextStatus = target.status == 'suspended' ? 'active' : 'suspended';
    final updated = await _authService.setAccountStatus(
      admin: widget.currentUser,
      target: target,
      status: nextStatus,
    );
    if (!mounted || updated == null) return;
    setState(() {
      if (target.role == 'driver') {
        _drivers = _drivers.map((d) => d.id == target.id ? updated : d).toList();
      } else {
        _passengers = _passengers.map((p) => p.id == target.id ? updated : p).toList();
      }
    });
  }

  Future<void> _updateSubscription(
    HikersAuthUser driver, {
    String? subscriptionStatus,
    int? extendDays,
  }) async {
    final updated = await _authService.updateDriverSubscription(
      admin: widget.currentUser,
      driver: driver,
      subscriptionStatus: subscriptionStatus,
      extendDays: extendDays,
    );
    if (!mounted || updated == null) return;
    setState(() {
      _drivers = _drivers.map((d) => d.id == driver.id ? updated : d).toList();
    });
    ScaffoldMessenger.maybeOf(context)?.showSnackBar(
      SnackBar(
        backgroundColor: extendDays != null ? const Color(0xFF10B981) : const Color(0xFFF59E0B),
        content: Text(
          extendDays != null
              ? 'Renewed ${driver.name} subscription (+$extendDays days)'
              : 'Updated ${driver.name} subscription status to ${updated.subscriptionStatus.toUpperCase()}',
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final pendingCount = _drivers.where((d) => d.verificationStatus == 'submitted').length;
    final onlineCount = _drivers.where((d) => d.isOnline && d.isDriverVerified).length;
    final activeSosCount = _sosAlerts.where((a) => a['status'] == 'active').length;
    final activeTrips = _trips.where((t) => t.status.toUpperCase() != 'CANCELLED').toList();
    final tripsZar = activeTrips.fold<double>(0, (s, t) => s + t.fareZar);
    final subMrrZar = _drivers.fold<double>(0, (s, d) {
      if (d.subscriptionStatus == 'expired') return s;
      final fee = d.subscriptionFeeZar;
      return s + (d.subscriptionPlan == 'weekly_starter' ? fee * 4 : fee);
    });
    final totalPlatformZar = tripsZar + subMrrZar;

    return SimulatorPhoneShell(
      headerLabel: 'Admin Mobile Operations',
      topActions: IconButton(
        onPressed: widget.onLogout,
        tooltip: 'Sign Out',
        icon: const Icon(Icons.logout, size: 15, color: Color(0xFF94A3B8)),
        padding: const EdgeInsets.all(4),
        constraints: const BoxConstraints(),
      ),
      child: Container(
        color: const Color(0xFF0F172A),
        child: Column(
          children: [
            // Header
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Row(
                      children: [
                        ClipRRect(
                          borderRadius: BorderRadius.circular(6),
                          child: Image.asset('assets/logo.png', width: 26, height: 26, fit: BoxFit.cover),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'HIKERS ADMIN',
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontWeight: FontWeight.w900,
                                  color: Color(0xFFF59E0B),
                                  fontSize: 15,
                                  letterSpacing: 0.8,
                                ),
                              ),
                              Text(
                                'All SA • Synced $_lastSyncLabel',
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: Color(0xFF94A3B8),
                                  fontSize: 10,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      IconButton(
                        onPressed: _showBroadcastDialog,
                        tooltip: 'Live HQ Fleet Broadcast',
                        icon: const Icon(Icons.campaign, size: 19, color: Color(0xFF34D399)),
                        padding: const EdgeInsets.all(6),
                        constraints: const BoxConstraints(),
                      ),
                      Stack(
                        clipBehavior: Clip.none,
                        children: [
                          IconButton(
                            key: const Key('admin-notifications-bell'),
                            onPressed: _showNotificationsDialog,
                            tooltip: 'Signup Notifications',
                            icon: const Icon(Icons.notifications_none, size: 19, color: Color(0xFFF59E0B)),
                            padding: const EdgeInsets.all(6),
                            constraints: const BoxConstraints(),
                          ),
                          if (_notifications.where((n) => !n.isRead).isNotEmpty)
                            Positioned(
                              right: 2,
                              top: 2,
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 1),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFE11D48),
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: Text(
                                  '${_notifications.where((n) => !n.isRead).length}',
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 9,
                                    fontWeight: FontWeight.w900,
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(width: 2),
                      IconButton(
                        onPressed: _loadData,
                        tooltip: 'Refresh',
                        icon: const Icon(Icons.refresh, size: 18, color: Color(0xFF94A3B8)),
                        padding: const EdgeInsets.all(6),
                        constraints: const BoxConstraints(),
                      ),
                      const SizedBox(width: 4),
                      InkWell(
                        onTap: widget.onLogout,
                        borderRadius: BorderRadius.circular(14),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
                          decoration: BoxDecoration(
                            color: const Color(0xFF1E293B),
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(color: const Color(0xFF334155)),
                          ),
                          child: const Icon(Icons.logout, size: 14, color: Color(0xFF94A3B8)),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),

            // KPI Summary Strip + Quick ZAR Banner
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Column(
                children: [
                  Row(
                    children: [
                      _buildMetricPill('Pending', '$pendingCount', const Color(0xFFF59E0B)),
                      const SizedBox(width: 6),
                      _buildMetricPill('Online', '$onlineCount', const Color(0xFF10B981)),
                      const SizedBox(width: 6),
                      _buildMetricPill('Riders', '${_passengers.length}', const Color(0xFF60A5FA)),
                      const SizedBox(width: 6),
                      _buildMetricPill('SOS', '$activeSosCount', const Color(0xFFE11D48)),
                    ],
                  ),
                  const SizedBox(height: 6),
                  InkWell(
                    onTap: () => setState(() => _activeTab = 5),
                    borderRadius: BorderRadius.circular(10),
                    child: Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                      decoration: BoxDecoration(
                        color: const Color(0xFF1E293B),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: const Color(0xFFF59E0B).withOpacity(0.35)),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          const Expanded(
                            child: Text(
                              'ZAR Volume (Trips + Subs)',
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(color: Color(0xFFCBD5E1), fontSize: 10, fontWeight: FontWeight.w600),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            'R${totalPlatformZar.toStringAsFixed(0)} →',
                            style: const TextStyle(
                              color: Color(0xFFF59E0B),
                              fontWeight: FontWeight.w900,
                              fontSize: 12,
                              fontFamily: 'monospace',
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 8),

            // Tabs
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Container(
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: const Color(0xFF1E293B),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: const Color(0xFF334155)),
                ),
                child: Row(
                  children: [
                    _buildTabButton(0, 'Enrol'),
                    _buildTabButton(1, 'Drivers'),
                    _buildTabButton(2, 'Subs'),
                    _buildTabButton(3, 'Riders'),
                    _buildTabButton(4, 'SOS/Trips'),
                    _buildTabButton(5, 'ZAR'),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 8),

            if (_activeTab < 4)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                  decoration: BoxDecoration(
                    color: const Color(0xFF1E293B),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: const Color(0xFF334155)),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.search, size: 15, color: Color(0xFF94A3B8)),
                      const SizedBox(width: 8),
                      Expanded(
                        child: HikersTextInput(
                          controller: _searchCtrl,
                          style: const TextStyle(color: Colors.white, fontSize: 12),
                          hintText: 'Search name, SA ID, phone or plate...',
                          hintStyle: const TextStyle(color: Color(0xFF64748B), fontSize: 11),
                          onChanged: (v) => setState(() => _searchQuery = v),
                        ),
                      ),
                      if (_searchQuery.isNotEmpty)
                        GestureDetector(
                          onTap: () {
                            _searchCtrl.clear();
                            setState(() => _searchQuery = '');
                          },
                          child: const Icon(Icons.close, size: 14, color: Color(0xFF94A3B8)),
                        ),
                    ],
                  ),
                ),
              ),

            // Active Tab Content
            Expanded(
              child: _isLoading
                  ? const Center(child: CircularProgressIndicator(color: Color(0xFFF59E0B)))
                  : _activeTab == 0
                      ? _buildEnrolmentQueue()
                      : _activeTab == 1
                          ? _buildFleetMonitor()
                          : _activeTab == 2
                              ? _buildSubscriptionsMonitor()
                              : _activeTab == 3
                                  ? _buildPassengersMonitor()
                                  : _activeTab == 4
                                      ? _buildTripsAndSos()
                                      : _buildZarAnalytics(),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMetricPill(String label, String value, Color accent) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 7, horizontal: 6),
        decoration: BoxDecoration(
          color: const Color(0xFF1E293B),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: accent.withOpacity(0.35)),
        ),
        child: Column(
          children: [
            Text(
              value,
              style: TextStyle(
                color: accent,
                fontWeight: FontWeight.w900,
                fontSize: 15,
                fontFamily: 'monospace',
              ),
            ),
            Text(
              label,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 10),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTabButton(int index, String label) {
    final selected = _activeTab == index;
    return Expanded(
      child: InkWell(
        key: Key('admin-tab-$index'),
        borderRadius: BorderRadius.circular(9),
        onTap: () => setState(() => _activeTab = index),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 2),
          decoration: BoxDecoration(
            color: selected ? const Color(0xFFF59E0B) : Colors.transparent,
            borderRadius: BorderRadius.circular(9),
          ),
          alignment: Alignment.center,
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(
              label,
              style: TextStyle(
                color: selected ? const Color(0xFF0F172A) : const Color(0xFF94A3B8),
                fontWeight: FontWeight.bold,
                fontSize: 11,
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildEnrolmentQueue() {
    final filtered = _drivers.where((d) {
      if (!_matchesQuery(d)) return false;
      if (_enrolmentFilter == 'all') return true;
      return d.verificationStatus == _enrolmentFilter;
    }).toList();

    return ListView(
      key: const ValueKey('enrol-list'),
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
      children: [
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: ['submitted', 'verified', 'rejected', 'all'].map((f) {
              final active = _enrolmentFilter == f;
              final label = f == 'submitted' ? 'Pending Review' : f.toUpperCase();
              return Padding(
                padding: const EdgeInsets.only(right: 6),
                child: ChoiceChip(
                  label: Text(
                    label,
                    style: TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.bold,
                      color: active ? const Color(0xFF0F172A) : const Color(0xFF94A3B8),
                    ),
                  ),
                  selected: active,
                  selectedColor: const Color(0xFFF59E0B),
                  backgroundColor: const Color(0xFF1E293B),
                  side: const BorderSide(color: Color(0xFF334155)),
                  onSelected: (_) => setState(() => _enrolmentFilter = f),
                ),
              );
            }).toList(),
          ),
        ),
        const SizedBox(height: 10),
        if (filtered.isEmpty)
          Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: const Color(0xFF1E293B).withOpacity(0.5),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: const Color(0xFF334155)),
            ),
            child: const Text(
              'No driver enrolments match this filter.',
              textAlign: TextAlign.center,
              style: TextStyle(color: Color(0xFF94A3B8), fontSize: 12),
            ),
          )
        else
          ...filtered.map((driver) {
            final isPending = driver.verificationStatus == 'submitted';
            return Container(
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: const Color(0xFF1E293B),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(
                  color: isPending
                      ? const Color(0xFFF59E0B).withOpacity(0.5)
                      : const Color(0xFF334155),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      VerificationPhotoThumbnail(
                        dataUrl: driver.profilePhotoUrl,
                        size: 44,
                        fallbackIcon: Icons.person,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              driver.name,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 14),
                            ),
                            Text(
                              driver.phone,
                              style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                            ),
                          ],
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(
                          color: driver.verificationStatus == 'verified'
                              ? const Color(0xFF10B981).withOpacity(0.18)
                              : driver.verificationStatus == 'rejected'
                                  ? const Color(0xFFE11D48).withOpacity(0.18)
                                  : const Color(0xFFF59E0B).withOpacity(0.18),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Text(
                          driver.verificationStatus.toUpperCase(),
                          style: TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.bold,
                            color: driver.verificationStatus == 'verified'
                                ? const Color(0xFF34D399)
                                : driver.verificationStatus == 'rejected'
                                    ? const Color(0xFFFB7185)
                                    : const Color(0xFFFCD34D),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text('SA ID: ${driver.saIdNumber ?? 'Not provided'}',
                      style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 11)),
                  Text('DL: ${driver.licenseNumber ?? 'N/A'} • PrDP: ${driver.prdpNumber ?? 'N/A'}',
                      style: const TextStyle(color: Color(0xFFFCD34D), fontSize: 11)),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Text(
                          'Vehicle: ${driver.vehicleMake ?? ''} ${driver.vehicleModel ?? ''} (${driver.vehiclePlate ?? 'N/A'})',
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                        ),
                      ),
                      GestureDetector(
                        onTap: () => _inspectUserDialog(driver),
                        child: const Text(
                          'Inspect Docs',
                          style: TextStyle(
                            color: Color(0xFF60A5FA),
                            fontSize: 11,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                    ],
                  ),
                  if (driver.idDocumentPhotoUrl != null || driver.vehiclePhotoUrl != null) ...[
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        if (driver.idDocumentPhotoUrl != null) ...[
                          VerificationPhotoThumbnail(
                            dataUrl: driver.idDocumentPhotoUrl,
                            size: 38,
                            fallbackIcon: Icons.credit_card,
                          ),
                          const SizedBox(width: 8),
                        ],
                        if (driver.vehiclePhotoUrl != null)
                          VerificationPhotoThumbnail(
                            dataUrl: driver.vehiclePhotoUrl,
                            size: 38,
                            fallbackIcon: Icons.directions_car,
                          ),
                      ],
                    ),
                  ],
                  if (driver.verificationStatus != 'verified') ...[
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Expanded(
                          child: ElevatedButton(
                            onPressed: () => _handleVerify(driver, 'verified'),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: const Color(0xFF10B981),
                              foregroundColor: Colors.white,
                              padding: const EdgeInsets.symmetric(vertical: 8),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                            ),
                            child: const Text('APPROVE', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w900)),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: OutlinedButton(
                            onPressed: () => _handleVerify(driver, 'rejected'),
                            style: OutlinedButton.styleFrom(
                              foregroundColor: const Color(0xFFFB7185),
                              side: const BorderSide(color: Color(0xFFE11D48)),
                              padding: const EdgeInsets.symmetric(vertical: 8),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                            ),
                            child: const Text('REJECT', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
                          ),
                        ),
                      ],
                    ),
                  ],
                ],
              ),
            );
          }),
      ],
    );
  }

  Widget _buildFleetMonitor() {
    final visibleDrivers = _drivers.where(_matchesQuery).toList();
    return ListView.builder(
      key: const ValueKey('fleet-list'),
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
      itemCount: visibleDrivers.length,
      itemBuilder: (context, index) {
        final d = visibleDrivers[index];
        final suspended = d.status == 'suspended';
        final online = d.isOnline && d.isDriverVerified && !suspended;
        return InkWell(
          onTap: () => _inspectUserDialog(d),
          borderRadius: BorderRadius.circular(12),
          child: Container(
          margin: const EdgeInsets.only(bottom: 8),
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: const Color(0xFF1E293B),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
              color: suspended
                  ? const Color(0xFFE11D48)
                  : online
                      ? const Color(0xFF10B981).withOpacity(0.5)
                      : const Color(0xFF334155),
            ),
          ),
          child: Row(
            children: [
              VerificationPhotoThumbnail(
                dataUrl: d.profilePhotoUrl,
                size: 40,
                fallbackIcon: Icons.local_taxi,
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(d.name, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13)),
                    Text(
                      '${d.vehicleMake ?? ''} ${d.vehicleModel ?? ''} • ${d.vehiclePlate ?? ''}',
                      style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                    ),
                    Text(
                      suspended
                          ? 'SUSPENDED'
                          : online
                              ? 'ONLINE'
                              : (d.isDriverVerified ? 'OFFLINE' : 'UNVERIFIED'),
                      style: TextStyle(
                        color: suspended
                            ? const Color(0xFFFB7185)
                            : online
                                ? const Color(0xFF34D399)
                                : const Color(0xFF94A3B8),
                        fontWeight: FontWeight.bold,
                        fontSize: 10,
                      ),
                    ),
                  ],
                ),
              ),
              TextButton(
                onPressed: () => _toggleSuspend(d),
                child: Text(
                  suspended ? 'Activate' : 'Suspend',
                  style: TextStyle(
                    color: suspended ? const Color(0xFF34D399) : const Color(0xFFFB7185),
                    fontSize: 11,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
            ],
          ),
          ),
        );
      },
    );
  }

  Widget _buildSubscriptionsMonitor() {
    final visibleDrivers = _drivers.where(_matchesQuery).toList();
    final activeSubs = _drivers.where((d) => d.subscriptionStatus == 'active').length;
    final pastDueSubs = _drivers
        .where((d) => d.subscriptionStatus == 'past_due' || d.subscriptionStatus == 'expired')
        .length;
    final mrrZar = _drivers.fold<double>(0, (sum, d) {
      if (d.subscriptionStatus == 'expired') return sum;
      final mult = d.subscriptionPlan == 'weekly_starter' ? 4.0 : 1.0;
      return sum + d.subscriptionFeeZar * mult;
    });

    return ListView(
      key: const ValueKey('subs-list'),
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
      children: [
        Container(
          margin: const EdgeInsets.only(bottom: 10),
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: const Color(0xFF1E293B),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: const Color(0xFFF59E0B).withOpacity(0.4)),
          ),
          child: Row(
            children: [
              Expanded(
                flex: 2,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Pure-Sub MRR (0% Comm)',
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(color: Color(0xFF94A3B8), fontSize: 10),
                    ),
                    Text(
                      'R${mrrZar.toStringAsFixed(0)}',
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: Color(0xFFF59E0B),
                        fontWeight: FontWeight.w900,
                        fontSize: 15,
                        fontFamily: 'monospace',
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Active', style: TextStyle(color: Color(0xFF94A3B8), fontSize: 10)),
                    Text(
                      '$activeSubs',
                      style: const TextStyle(color: Color(0xFF34D399), fontWeight: FontWeight.bold, fontSize: 14),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Past Due', style: TextStyle(color: Color(0xFF94A3B8), fontSize: 10)),
                    Text(
                      '$pastDueSubs',
                      style: const TextStyle(color: Color(0xFFFB7185), fontWeight: FontWeight.bold, fontSize: 14),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        ...visibleDrivers.map((d) {
          final isPastDue = d.subscriptionStatus == 'past_due' || d.subscriptionStatus == 'expired';
          final daysToExtend = d.subscriptionPlan == 'weekly_starter' ? 7 : 30;
          return Container(
            margin: const EdgeInsets.only(bottom: 8),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFF1E293B),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: isPastDue ? const Color(0xFFE11D48) : const Color(0xFF334155),
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    VerificationPhotoThumbnail(
                      dataUrl: d.profilePhotoUrl,
                      size: 36,
                      fallbackIcon: Icons.credit_card,
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '${d.name} • ${d.vehiclePlate ?? ''}',
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 12),
                          ),
                          Text(
                            d.subscriptionPlanLabel,
                            style: const TextStyle(color: Color(0xFFFCD34D), fontSize: 11, fontWeight: FontWeight.w600),
                          ),
                        ],
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                      decoration: BoxDecoration(
                        color: isPastDue
                            ? const Color(0xFFE11D48).withOpacity(0.18)
                            : const Color(0xFF10B981).withOpacity(0.18),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        d.subscriptionStatus.toUpperCase().replaceAll('_', ' '),
                        style: TextStyle(
                          fontSize: 9,
                          fontWeight: FontWeight.bold,
                          color: isPastDue ? const Color(0xFFFB7185) : const Color(0xFF34D399),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  '${d.vehiclePlanLabel}${d.subscriptionExpiresAt != null ? ' • Exp: ${d.subscriptionExpiresAt}' : ''}',
                  style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 10),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: ElevatedButton(
                        onPressed: () => _updateSubscription(d, extendDays: daysToExtend),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF10B981),
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 7),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                        ),
                        child: Text(
                          'RENEW +${daysToExtend}D (KEEP 100%)',
                          style: const TextStyle(fontSize: 10, fontWeight: FontWeight.bold),
                        ),
                      ),
                    ),
                    const SizedBox(width: 6),
                    OutlinedButton(
                      onPressed: () => _inspectUserDialog(d),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: const Color(0xFF60A5FA),
                        side: const BorderSide(color: Color(0xFF334155)),
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                      ),
                      child: const Text('DETAILS', style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold)),
                    ),
                  ],
                ),
              ],
            ),
          );
        }),
      ],
    );
  }

  Widget _buildPassengersMonitor() {
    final visiblePassengers = _passengers.where(_matchesQuery).toList();
    return ListView.builder(
      key: const ValueKey('pax-list'),
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
      itemCount: visiblePassengers.length,
      itemBuilder: (context, index) {
        final p = visiblePassengers[index];
        final suspended = p.status == 'suspended';
        return InkWell(
          onTap: () => _inspectUserDialog(p),
          borderRadius: BorderRadius.circular(12),
          child: Container(
          margin: const EdgeInsets.only(bottom: 8),
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: const Color(0xFF1E293B),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: suspended ? const Color(0xFFE11D48) : const Color(0xFF334155)),
          ),
          child: Row(
            children: [
              VerificationPhotoThumbnail(dataUrl: p.profilePhotoUrl, size: 40, fallbackIcon: Icons.person),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(p.name, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13)),
                    Text('${p.phone} • SA ID: ${p.saIdNumber ?? 'N/A'}',
                        style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 10)),
                    Text(
                      p.isAccountVerified
                          ? 'Selfie + ID Verified'
                          : (p.profilePhotoUrl != null && p.profilePhotoUrl!.isNotEmpty) || p.photoVerified
                              ? 'Missing SA ID Photo'
                              : 'Unverified KYC',
                      style: TextStyle(
                        color: p.isAccountVerified
                            ? const Color(0xFF34D399)
                            : (p.profilePhotoUrl != null && p.profilePhotoUrl!.isNotEmpty) || p.photoVerified
                                ? const Color(0xFFF59E0B)
                                : const Color(0xFFFB7185),
                        fontSize: 10,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
              ),
              TextButton(
                onPressed: () => _toggleSuspend(p),
                child: Text(
                  suspended ? 'Activate' : 'Suspend',
                  style: TextStyle(
                    color: suspended ? const Color(0xFF34D399) : const Color(0xFFFB7185),
                    fontSize: 11,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
            ],
          ),
          ),
        );
      },
    );
  }

  Widget _buildTripsAndSos() {
    final activeTrips = _trips.where((t) => t.status.toUpperCase() != 'CANCELLED').toList();
    final grossZar = activeTrips.fold<double>(0, (s, t) => s + t.fareZar);
    final subMrrZar = _drivers.fold<double>(0, (s, d) {
      if (d.subscriptionStatus == 'expired') return s;
      final fee = d.subscriptionFeeZar;
      return s + (d.subscriptionPlan == 'weekly_starter' ? fee * 4 : fee);
    });

    return ListView(
      key: const ValueKey('sos-list'),
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
      children: [
        Container(
          margin: const EdgeInsets.only(bottom: 12),
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: const Color(0xFF1E293B),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: const Color(0xFFF59E0B).withOpacity(0.35)),
          ),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Trips (100%)',
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(color: Color(0xFF94A3B8), fontSize: 10),
                    ),
                    Text(
                      'R${grossZar.toStringAsFixed(0)}',
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: Color(0xFF34D399),
                        fontWeight: FontWeight.w900,
                        fontSize: 14,
                        fontFamily: 'monospace',
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Sub MRR',
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(color: Color(0xFF94A3B8), fontSize: 10),
                    ),
                    Text(
                      'R${subMrrZar.toStringAsFixed(0)}',
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: Color(0xFFF59E0B),
                        fontWeight: FontWeight.bold,
                        fontSize: 13,
                        fontFamily: 'monospace',
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    const Text(
                      'Active Trips',
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(color: Color(0xFF94A3B8), fontSize: 10),
                    ),
                    Text(
                      '${activeTrips.length}/${_trips.length}',
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: Color(0xFF60A5FA),
                        fontWeight: FontWeight.bold,
                        fontSize: 13,
                        fontFamily: 'monospace',
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const Text(
          'Emergency SOS Desk',
          style: TextStyle(color: Color(0xFFFB7185), fontWeight: FontWeight.bold, fontSize: 12),
        ),
        const SizedBox(height: 8),
        ..._sosAlerts.map((alert) {
          final status = alert['status'] as String;
          final isActive = status == 'active';
          final isDispatched = status == 'dispatched';
          return Container(
            margin: const EdgeInsets.only(bottom: 10),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: isActive ? const Color(0xFFE11D48).withOpacity(0.14) : const Color(0xFF1E293B),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: isActive
                    ? const Color(0xFFE11D48)
                    : isDispatched
                        ? const Color(0xFFF59E0B)
                        : const Color(0xFF334155),
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        'SOS: ${alert['user']} (${alert['role']})',
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 12),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      status.toUpperCase(),
                      style: TextStyle(
                        color: isActive
                            ? const Color(0xFFFB7185)
                            : isDispatched
                                ? const Color(0xFFF59E0B)
                                : const Color(0xFF34D399),
                        fontWeight: FontWeight.bold,
                        fontSize: 10,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  'Location: ${alert['location']} • ${alert['time']}',
                  style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 11),
                ),
                if (status != 'resolved') ...[
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      if (alert['lat'] != null && alert['lng'] != null)
                        OutlinedButton(
                          onPressed: () => _focusMapOn(
                            lat: (alert['lat'] as num).toDouble(),
                            lng: (alert['lng'] as num).toDouble(),
                            originLabel: 'SOS: ${alert['user']}',
                          ),
                          style: OutlinedButton.styleFrom(
                            foregroundColor: const Color(0xFF60A5FA),
                            side: const BorderSide(color: Color(0xFF334155)),
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                          ),
                          child: const Text(
                            'LOCATE',
                            style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold),
                          ),
                        ),
                      if (isActive)
                        OutlinedButton(
                          onPressed: () => _handleResolveSos(alert, 'dispatched'),
                          style: OutlinedButton.styleFrom(
                            foregroundColor: const Color(0xFFF59E0B),
                            side: const BorderSide(color: Color(0xFFF59E0B)),
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                          ),
                          child: const Text(
                            'DISPATCH RESPONSE',
                            style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold),
                          ),
                        ),
                      ElevatedButton(
                        onPressed: () => _handleResolveSos(alert, 'resolved'),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF10B981),
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                        ),
                        child: const Text(
                          'MARK RESOLVED',
                          style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold),
                        ),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          );
        }),
        const SizedBox(height: 12),
        const Text(
          'Live National Fleet Radar Map',
          style: TextStyle(color: Color(0xFFCBD5E1), fontWeight: FontWeight.bold, fontSize: 12),
        ),
        const SizedBox(height: 8),
        ValueListenableBuilder<List<LiveDriverPin>>(
          valueListenable: _liveLocationService.liveDrivers,
          builder: (context, drivers, _) => HikersLiveGoogleMap(
            height: 200,
            originLat: _mapOriginLat,
            originLng: _mapOriginLng,
            destLat: _mapDestLat,
            destLng: _mapDestLng,
            originLabel: _mapOriginLabel,
            destLabel: _mapDestLabel,
            statusText: 'South Africa Live Fleet',
            regionLabel: 'Limpopo • JHB • PTA',
            liveDrivers: drivers,
            socketConnected: _liveLocationService.socketConnected.value,
          ),
        ),
        const SizedBox(height: 12),
        const Text(
          'Platform Trips Monitor',
          style: TextStyle(color: Color(0xFFCBD5E1), fontWeight: FontWeight.bold, fontSize: 12),
        ),
        const SizedBox(height: 8),
        ..._trips.map((trip) {
          final isCancelled = trip.status.toUpperCase() == 'CANCELLED';
          final isDone = trip.status.toUpperCase() == 'COMPLETED';
          return Container(
            margin: const EdgeInsets.only(bottom: 8),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFF1E293B),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: isCancelled ? const Color(0xFFE11D48).withOpacity(0.5) : const Color(0xFF334155),
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        '${trip.id} • ${trip.status}',
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          color: isCancelled ? const Color(0xFFFB7185) : const Color(0xFF60A5FA),
                          fontWeight: FontWeight.bold,
                          fontSize: 11,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      'R${trip.fareZar.toStringAsFixed(2)}',
                      style: const TextStyle(
                        color: Color(0xFFF59E0B),
                        fontWeight: FontWeight.w900,
                        fontSize: 12,
                        fontFamily: 'monospace',
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(trip.routeLabel, style: const TextStyle(color: Colors.white, fontSize: 12)),
                Text(
                  '${trip.counterpartName} • ${trip.vehicleClass} (${trip.paymentMethod.toUpperCase()})',
                  style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                ),
                if (trip.originLat != null || (!isDone && !isCancelled)) ...[
                  const SizedBox(height: 8),
                  Wrap(
                    alignment: WrapAlignment.end,
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      if (trip.status.toUpperCase() == 'PENDING')
                        OutlinedButton(
                          onPressed: () => _showAssignDriverDialog(trip),
                          style: OutlinedButton.styleFrom(
                            foregroundColor: const Color(0xFFF59E0B),
                            side: const BorderSide(color: Color(0xFFF59E0B)),
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                            minimumSize: Size.zero,
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                          ),
                          child: const Text('ASSIGN', style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold)),
                        ),
                      OutlinedButton(
                        onPressed: () => _showChatAuditDialog(trip),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: const Color(0xFF34D399),
                          side: const BorderSide(color: Color(0xFF334155)),
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                          minimumSize: Size.zero,
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                        ),
                        child: const Text('CHAT', style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold)),
                      ),
                      if (trip.originLat != null && trip.originLng != null)
                        OutlinedButton(
                          onPressed: () => _focusMapOn(
                            lat: trip.originLat!,
                            lng: trip.originLng!,
                            destLat: trip.destLat,
                            destLng: trip.destLng,
                            originLabel: trip.routeLabel.split('->').first.trim(),
                            destLabel: trip.routeLabel.contains('->')
                                ? trip.routeLabel.split('->').last.trim()
                                : trip.routeLabel,
                          ),
                          style: OutlinedButton.styleFrom(
                            foregroundColor: const Color(0xFF60A5FA),
                            side: const BorderSide(color: Color(0xFF334155)),
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                            minimumSize: Size.zero,
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                          ),
                          child: const Text('MAP', style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold)),
                        ),
                      if (!isDone && !isCancelled)
                        OutlinedButton(
                          onPressed: () => _handleCancelRide(trip),
                          style: OutlinedButton.styleFrom(
                            foregroundColor: const Color(0xFFFB7185),
                            side: const BorderSide(color: Color(0xFFE11D48)),
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                            minimumSize: Size.zero,
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                          ),
                          child: const Text('CANCEL', style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold)),
                        ),
                    ],
                  ),
                ],
              ],
            ),
          );
        }),
      ],
    );
  }

  Widget _buildZarAnalytics() {
    final activeTrips = _trips.where((t) => t.status.toUpperCase() != 'CANCELLED').toList();
    final tripsTotal = activeTrips.fold<double>(0, (s, t) => s + t.fareZar);
    final bakkieTotal = activeTrips
        .where((t) => t.vehicleClass.toLowerCase().contains('bakkie'))
        .fold<double>(0, (s, t) => s + t.fareZar);
    final passengerCommutesTotal = tripsTotal - bakkieTotal;
    final subMrr = _drivers.fold<double>(0, (s, d) {
      if (d.subscriptionStatus == 'expired') return s;
      final fee = d.subscriptionFeeZar;
      return s + (d.subscriptionPlan == 'weekly_starter' ? fee * 4 : fee);
    });
    final totalVolume = tripsTotal + subMrr;

    double jhb = 0, lp = 0, pta = 0, other = 0;
    int ozowCount = 0, cashCount = 0, peachCount = 0;
    for (final t in activeTrips) {
      final route = t.routeLabel.toLowerCase();
      if (route.contains('limpopo') ||
          route.contains('polokwane') ||
          route.contains('mankweng') ||
          route.contains('thohoyandou') ||
          route.contains('tzaneen') ||
          route.contains('lp')) {
        lp += t.fareZar;
      } else if (route.contains('pretoria') ||
          route.contains('hatfield') ||
          route.contains('menlyn') ||
          route.contains('centurion') ||
          route.contains('soshanguve') ||
          route.contains('pta')) {
        pta += t.fareZar;
      } else if (route.contains('jhb') ||
          route.contains('johannesburg') ||
          route.contains('sandton') ||
          route.contains('rosebank') ||
          route.contains('soweto') ||
          route.contains('tambo')) {
        jhb += t.fareZar;
      } else {
        other += t.fareZar;
      }

      final pay = t.paymentMethod.toLowerCase();
      if (pay == 'ozow') {
        ozowCount++;
      } else if (pay == 'peach') {
        peachCount++;
      } else {
        cashCount++;
      }
    }

    final regionDenom = (jhb + lp + pta + other) > 0 ? (jhb + lp + pta + other) : 1.0;
    final payDenom = (ozowCount + cashCount + peachCount) > 0
        ? (ozowCount + cashCount + peachCount)
        : 1;

    return ListView(
      key: const ValueKey('zar-analytics-list'),
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
      children: [
        const Text(
          'South Africa ZAR Revenue & Stats',
          style: TextStyle(color: Color(0xFFF59E0B), fontWeight: FontWeight.w900, fontSize: 13),
        ),
        const SizedBox(height: 4),
        const Text(
          '100% ride fares to verified drivers • 0% commission Pure-Subscription model',
          style: TextStyle(color: Color(0xFF94A3B8), fontSize: 10),
        ),
        const SizedBox(height: 10),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: const Color(0xFF1E293B),
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: const Color(0xFFF59E0B).withOpacity(0.45)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'GROSS PLATFORM ZAR VOLUME',
                style: TextStyle(color: Color(0xFF94A3B8), fontSize: 10, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 4),
              Text(
                'R${totalVolume.toStringAsFixed(2)}',
                style: const TextStyle(
                  color: Color(0xFFF59E0B),
                  fontWeight: FontWeight.w900,
                  fontSize: 22,
                  fontFamily: 'monospace',
                ),
              ),
              Text(
                '${activeTrips.length} active/done trips (R${tripsTotal.toStringAsFixed(0)}) + ${_drivers.length} driver plans',
                style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 11),
              ),
            ],
          ),
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: _buildZarStatCard(
                'Bakkie Utility',
                'R${bakkieTotal.toStringAsFixed(0)}',
                const Color(0xFFF59E0B),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: _buildZarStatCard(
                'Std / Comfort / XL',
                'R${passengerCommutesTotal.toStringAsFixed(0)}',
                const Color(0xFF34D399),
              ),
            ),
          ],
        ),
        const SizedBox(height: 8),
        _buildZarStatCard(
          'Platform Pure-Subscription MRR (0% Comm)',
          'R${subMrr.toStringAsFixed(2)} / mo',
          const Color(0xFF60A5FA),
        ),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: const Color(0xFF1E293B),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: const Color(0xFF334155)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Regional Demand Share (Live Trips)',
                style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 12),
              ),
              const SizedBox(height: 8),
              _buildProgressStat('Johannesburg Metro (GP)', jhb / regionDenom, 'R${jhb.toStringAsFixed(0)}', const Color(0xFFF59E0B)),
              _buildProgressStat('Limpopo (Polokwane / LP)', lp / regionDenom, 'R${lp.toStringAsFixed(0)}', const Color(0xFF10B981)),
              _buildProgressStat('Pretoria / Tshwane (PTA)', pta / regionDenom, 'R${pta.toStringAsFixed(0)}', const Color(0xFF60A5FA)),
              _buildProgressStat('Other South Africa', other / regionDenom, 'R${other.toStringAsFixed(0)}', const Color(0xFF94A3B8)),
            ],
          ),
        ),
        const SizedBox(height: 10),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: const Color(0xFF1E293B),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: const Color(0xFF334155)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Payment Channel Split (Live Trips)',
                style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 12),
              ),
              const SizedBox(height: 8),
              _buildProgressStat('Ozow Instant EFT', ozowCount / payDenom, '$ozowCount trips', const Color(0xFF34D399)),
              _buildProgressStat('Cash to Driver', cashCount / payDenom, '$cashCount trips', const Color(0xFFFBBF24)),
              _buildProgressStat('Peach Card', peachCount / payDenom, '$peachCount trips', const Color(0xFF60A5FA)),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildZarStatCard(String label, String value, Color accent) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: const Color(0xFF1E293B),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFF334155)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 10),
          ),
          const SizedBox(height: 4),
          Text(
            value,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: accent,
              fontWeight: FontWeight.w900,
              fontSize: 14,
              fontFamily: 'monospace',
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildProgressStat(String label, double ratio, String trailing, Color color) {
    final pct = (ratio.clamp(0.0, 1.0) * 100).round();
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  label,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 11),
                ),
              ),
              Text(
                '$trailing ($pct%)',
                style: const TextStyle(color: Colors.white, fontSize: 11, fontFamily: 'monospace'),
              ),
            ],
          ),
          const SizedBox(height: 4),
          ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: LinearProgressIndicator(
              value: ratio.clamp(0.0, 1.0),
              minHeight: 6,
              backgroundColor: const Color(0xFF0F172A),
              color: color,
            ),
          ),
        ],
      ),
    );
  }
}
