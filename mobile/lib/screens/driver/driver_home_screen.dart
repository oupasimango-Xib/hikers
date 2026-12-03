import 'package:flutter/material.dart';
import '../../services/auth_service.dart';
import '../../widgets/simulator_phone_shell.dart';

class DriverHomeScreen extends StatefulWidget {
  final HikersAuthUser? currentUser;
  final AuthService? authService;
  final VoidCallback onTriggerSos;
  final VoidCallback? onLogout;

  const DriverHomeScreen({
    super.key,
    this.currentUser,
    this.authService,
    required this.onTriggerSos,
    this.onLogout,
  });

  @override
  State<DriverHomeScreen> createState() => _DriverHomeScreenState();
}

class _DriverHomeScreenState extends State<DriverHomeScreen> {
  late final AuthService _authService;
  HikersAuthUser? _driver;
  bool _isOnline = false;
  bool _hasIncomingRequest = false;
  bool _isOnTrip = false;
  bool _isCheckingApproval = false;
  double _todayEarnings = 620.00;
  int _completedTrips = 5;

  bool get _isVerified => (_driver?.verificationStatus ?? 'verified') == 'verified';

  @override
  void initState() {
    super.initState();
    _authService = widget.authService ?? AuthService();
    _driver = widget.currentUser;
    _isOnline = _isVerified;
  }

  Future<void> _refreshApprovalStatus() async {
    if (_driver == null) return;
    setState(() => _isCheckingApproval = true);
    final updated = await _authService.refreshProfile(_driver!);
    if (!mounted) return;
    setState(() {
      _driver = updated;
      _isCheckingApproval = false;
      if (updated.isDriverVerified) {
        _isOnline = true;
      }
    });
  }

  void _acceptRide() {
    setState(() {
      _hasIncomingRequest = false;
      _isOnTrip = true;
    });
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        backgroundColor: Color(0xFF10B981),
        content: Text('✅ Ride Accepted! Routing navigation to passenger...'),
      ),
    );
  }

  void _declineRide() {
    setState(() {
      _hasIncomingRequest = false;
    });
  }

  void _completeTrip() {
    setState(() {
      _isOnTrip = false;
      _todayEarnings += 48.00;
      _completedTrips += 1;
    });
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        backgroundColor: Color(0xFF10B981),
        content: Text('🎉 Trip Completed! R48.00 cash payment received.'),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final topActions = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (widget.onLogout != null)
          IconButton(
            onPressed: widget.onLogout,
            tooltip: 'Sign Out',
            icon: const Icon(Icons.logout, size: 15, color: Color(0xFF94A3B8)),
            padding: const EdgeInsets.all(4),
            constraints: const BoxConstraints(),
          ),
      ],
    );

    final vehicleSummary = _driver != null && _driver!.vehicleModel != null
        ? '${_driver!.vehicleMake ?? ''} ${_driver!.vehicleModel} (${_driver!.vehiclePlate ?? 'Pending Plate'})'
        : 'Toyota Corolla Quest (GP 849-210)';

    return SimulatorPhoneShell(
      headerLabel: 'HIKERS Driver Partner',
      topActions: topActions,
      child: Container(
        color: const Color(0xFF0F172A), // bg-slate-900 like simulator
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Top Driver Header Row
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        ClipRRect(
                          borderRadius: BorderRadius.circular(6),
                          child: Image.asset('assets/logo.png', width: 24, height: 24, fit: BoxFit.cover),
                        ),
                        const SizedBox(width: 6),
                        Flexible(
                          child: Text(
                            _driver?.name ?? 'HIKERS Driver',
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontWeight: FontWeight.w900,
                              color: Color(0xFFF59E0B),
                              fontSize: 15,
                              letterSpacing: 0.6,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (widget.onLogout != null)
                        Padding(
                          padding: const EdgeInsets.only(right: 6.0),
                          child: InkWell(
                            onTap: widget.onLogout,
                            borderRadius: BorderRadius.circular(16),
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 5),
                              decoration: BoxDecoration(
                                color: const Color(0xFF1E293B),
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(color: const Color(0xFF334155)),
                              ),
                              child: const Icon(Icons.logout, size: 13, color: Color(0xFF94A3B8)),
                            ),
                          ),
                        ),
                      ElevatedButton.icon(
                        onPressed: widget.onTriggerSos,
                        icon: const Icon(Icons.shield, size: 13, color: Colors.white),
                        label: const Text(
                          'SOS',
                          style: TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.bold,
                            fontSize: 11,
                          ),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFFE11D48),
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                          minimumSize: Size.zero,
                          tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 12),

              // Strict Enrolment Gate for Unverified / Pending / Rejected Drivers
              if (!_isVerified) ...[
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: _driver?.verificationStatus == 'rejected'
                        ? const Color(0xFFE11D48).withOpacity(0.14)
                        : const Color(0xFFF59E0B).withOpacity(0.12),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: _driver?.verificationStatus == 'rejected'
                          ? const Color(0xFFE11D48)
                          : const Color(0xFFF59E0B),
                      width: 1.5,
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        children: [
                          Icon(
                            _driver?.verificationStatus == 'rejected'
                                ? Icons.gpp_bad
                                : Icons.verified_user_outlined,
                            color: _driver?.verificationStatus == 'rejected'
                                ? const Color(0xFFFB7185)
                                : const Color(0xFFF59E0B),
                            size: 22,
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              _driver?.verificationStatus == 'rejected'
                                  ? 'ENROLMENT REJECTED'
                                  : 'ENROLMENT PENDING ADMIN REVIEW',
                              style: TextStyle(
                                fontWeight: FontWeight.w900,
                                fontSize: 12,
                                color: _driver?.verificationStatus == 'rejected'
                                    ? const Color(0xFFFB7185)
                                    : const Color(0xFFFCD34D),
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Text(
                        _driver?.verificationStatus == 'rejected'
                            ? 'Your driver enrolment was not approved. Please contact HIKERS Operations.'
                            : 'For passenger safety, dispatch is locked until an Admin verifies your SA ID, Driver License, PrDP, and vehicle.',
                        style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 12),
                      ),
                      const SizedBox(height: 10),
                      Text(
                        'SA ID: ${_driver?.saIdNumber ?? 'N/A'}\n'
                        'License: ${_driver?.licenseNumber ?? 'N/A'} • PrDP: ${_driver?.prdpNumber ?? 'N/A'}\n'
                        'Vehicle: $vehicleSummary',
                        style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                      ),
                      const SizedBox(height: 12),
                      ElevatedButton.icon(
                        onPressed: _isCheckingApproval ? null : _refreshApprovalStatus,
                        icon: const Icon(Icons.refresh, size: 15),
                        label: Text(
                          _isCheckingApproval ? 'CHECKING...' : 'CHECK APPROVAL STATUS',
                          style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w900),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFFF59E0B),
                          foregroundColor: const Color(0xFF0F172A),
                          padding: const EdgeInsets.symmetric(vertical: 10),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
              ],

              // 1. Duty Toggle Card (matching simulator.html)
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: const Color(0xFF1E293B), // bg-slate-800
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(
                        color: _isOnline ? const Color(0xFF10B981) : const Color(0xFF334155),
                        width: 1.5,
                      ),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Row(
                            children: [
                              Container(
                                width: 10,
                                height: 10,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: _isOnline ? const Color(0xFF10B981) : const Color(0xFF64748B),
                                  boxShadow: _isOnline
                                      ? [
                                          BoxShadow(
                                            color: const Color(0xFF10B981).withOpacity(0.6),
                                            blurRadius: 8,
                                            spreadRadius: 2,
                                          ),
                                        ]
                                      : null,
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      !_isVerified
                                          ? 'DISPATCH LOCKED'
                                          : _isOnline
                                              ? 'ONLINE & ACTIVE'
                                              : 'OFFLINE',
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                        fontWeight: FontWeight.w900,
                                        fontSize: 13,
                                        color: _isOnline ? const Color(0xFF10B981) : const Color(0xFF94A3B8),
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      !_isVerified
                                          ? 'Admin verification required'
                                          : _isOnline
                                              ? 'Receiving dispatch in Sandton'
                                              : 'Go online to start earning ZAR',
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(color: Color(0xFF64748B), fontSize: 11),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 8),
                        ElevatedButton(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: _isOnline ? const Color(0xFF10B981) : const Color(0xFF334155),
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                          ),
                          onPressed: _isVerified ? () => setState(() => _isOnline = !_isOnline) : null,
                          child: Text(
                            _isOnline ? 'DUTY ON' : 'DUTY OFF',
                            style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 11),
                          ),
                        ),
                      ],
                    ),
                  ),

                  const SizedBox(height: 16),

                  // 2. Earnings Card (matching simulator.html)
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: const Color(0xFF1E293B).withOpacity(0.6),
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: const Color(0xFF334155).withOpacity(0.6)),
                    ),
                    child: Column(
                      children: [
                        const Text(
                          'Today\'s Earnings',
                          style: TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'R ${_todayEarnings.toStringAsFixed(2)}',
                          style: const TextStyle(
                            fontSize: 28,
                            fontWeight: FontWeight.w900,
                            color: Color(0xFFF59E0B),
                            fontFamily: 'monospace',
                          ),
                        ),
                        const SizedBox(height: 12),
                        const Divider(color: Color(0xFF334155), height: 1),
                        const SizedBox(height: 10),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceAround,
                          children: [
                            _buildStat('Trips', '$_completedTrips'),
                            _buildStat('Online', '4.1 hrs'),
                            _buildStat('Rating', '⭐ 4.92'),
                          ],
                        ),
                      ],
                    ),
                  ),

                  const SizedBox(height: 16),

                  // 3. Incoming Dispatch Request Card (matching simulator.html)
                  if (_hasIncomingRequest)
                    Container(
                      margin: const EdgeInsets.only(bottom: 16),
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: const Color(0xFFF59E0B).withOpacity(0.12),
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: const Color(0xFFF59E0B), width: 2),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          const Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                'INCOMING DISPATCH',
                                style: TextStyle(
                                  color: Color(0xFFF59E0B),
                                  fontWeight: FontWeight.w900,
                                  fontSize: 12,
                                  letterSpacing: 0.5,
                                ),
                              ),
                              Text(
                                '15s',
                                style: TextStyle(
                                  color: Color(0xFFFB7185),
                                  fontWeight: FontWeight.w900,
                                  fontFamily: 'monospace',
                                  fontSize: 13,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          const Text(
                            'R 48.00',
                            style: TextStyle(
                              fontSize: 26,
                              fontWeight: FontWeight.w900,
                              color: Colors.white,
                              fontFamily: 'monospace',
                            ),
                          ),
                          const SizedBox(height: 2),
                          const Text(
                            'Sandton Gautrain → Rosebank Mall (4.2 km)',
                            style: TextStyle(color: Color(0xFFCBD5E1), fontSize: 12),
                          ),
                          const SizedBox(height: 14),
                          Row(
                            children: [
                              Expanded(
                                flex: 2,
                                child: ElevatedButton(
                                  style: ElevatedButton.styleFrom(
                                    backgroundColor: const Color(0xFF10B981),
                                    foregroundColor: Colors.white,
                                    padding: const EdgeInsets.symmetric(vertical: 12),
                                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                                  ),
                                  onPressed: _acceptRide,
                                  child: const Text(
                                    'ACCEPT RIDE',
                                    style: TextStyle(fontWeight: FontWeight.w900, fontSize: 12),
                                  ),
                                ),
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: OutlinedButton(
                                  style: OutlinedButton.styleFrom(
                                    foregroundColor: const Color(0xFF94A3B8),
                                    side: const BorderSide(color: Color(0xFF334155)),
                                    padding: const EdgeInsets.symmetric(vertical: 12),
                                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                                  ),
                                  onPressed: _declineRide,
                                  child: const Text(
                                    'DECLINE',
                                    style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),

                  // 4. Active Trip Box (when in progress)
                  if (_isOnTrip)
                    Container(
                      margin: const EdgeInsets.only(bottom: 16),
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: const Color(0xFF3B82F6).withOpacity(0.12),
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: const Color(0xFF3B82F6).withOpacity(0.4), width: 1.5),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          const Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                'TRIP IN PROGRESS',
                                style: TextStyle(
                                  color: Color(0xFF60A5FA),
                                  fontWeight: FontWeight.w900,
                                  fontSize: 12,
                                ),
                              ),
                              Text(
                                'On Route',
                                style: TextStyle(
                                  color: Color(0xFF34D399),
                                  fontWeight: FontWeight.bold,
                                  fontSize: 12,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          const Text(
                            'Passenger: Naledi Sithole (+27 82 555 1234)',
                            style: TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.bold),
                          ),
                          const SizedBox(height: 12),
                          ElevatedButton(
                            style: ElevatedButton.styleFrom(
                              backgroundColor: const Color(0xFFF59E0B),
                              foregroundColor: const Color(0xFF0F172A),
                              padding: const EdgeInsets.symmetric(vertical: 12),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                            ),
                            onPressed: _completeTrip,
                            child: const Text(
                              'COMPLETE TRIP & COLLECT CASH',
                              style: TextStyle(fontWeight: FontWeight.w900, fontSize: 12),
                            ),
                          ),
                        ],
                      ),
                    ),

                  // 5. Simulate Incoming Request Button (when idle)
                  if (!_hasIncomingRequest && !_isOnTrip)
                    OutlinedButton.icon(
                      icon: const Icon(Icons.bolt, color: Color(0xFFF59E0B), size: 18),
                      label: const Text(
                        'SIMULATE INCOMING DISPATCH',
                        style: TextStyle(
                          color: Color(0xFFF59E0B),
                          fontWeight: FontWeight.bold,
                          fontSize: 12,
                        ),
                      ),
                      style: OutlinedButton.styleFrom(
                        side: BorderSide(color: const Color(0xFFF59E0B).withOpacity(0.5)),
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      onPressed: _isOnline ? () => setState(() => _hasIncomingRequest = true) : null,
                    ),

                  const SizedBox(height: 24),

                  // 6. Bottom Vehicle Footer (matching simulator.html)
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: const Color(0xFF020617), // bg-slate-950
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: const Color(0xFF1E293B)),
                    ),
                    child: Row(
                      children: [
                        ClipRRect(
                          borderRadius: BorderRadius.circular(6),
                          child: Image.asset('assets/logo.png', width: 28, height: 28, fit: BoxFit.cover),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            '$vehicleSummary • ${_isVerified ? "PrDP Verified" : "Pending PrDP Review"}',
                            style: const TextStyle(color: Color(0xFF64748B), fontSize: 11),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
    );
  }

  Widget _buildStat(String label, String value) {
    return Column(
      children: [
        Text(
          value,
          style: const TextStyle(
            fontWeight: FontWeight.bold,
            fontSize: 13,
            color: Colors.white,
          ),
        ),
        const SizedBox(height: 2),
        Text(
          label,
          style: const TextStyle(fontSize: 10, color: Color(0xFF94A3B8)),
        ),
      ],
    );
  }
}
