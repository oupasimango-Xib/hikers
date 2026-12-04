import 'package:flutter/material.dart';
import '../../services/auth_service.dart';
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
  int _activeTab = 0; // 0 = Enrolment, 1 = Drivers, 2 = Passengers, 3 = Trips & SOS
  String _enrolmentFilter = 'submitted'; // 'submitted' | 'verified' | 'rejected' | 'all'
  bool _isLoading = true;
  List<HikersAuthUser> _drivers = [];
  List<HikersAuthUser> _passengers = [];
  List<TripRecord> _trips = [];

  final List<Map<String, dynamic>> _sosAlerts = [
    {
      'id': 'sos-001',
      'user': 'Naledi Sithole',
      'role': 'Passenger',
      'location': 'Sandton Gautrain (Johannesburg)',
      'time': '2 mins ago',
      'status': 'active',
    },
    {
      'id': 'sos-002',
      'user': 'Kabelo Mampa',
      'role': 'Driver',
      'location': 'R71 Mankweng / Polokwane (Limpopo)',
      'time': '14 mins ago',
      'status': 'resolved',
    },
  ];

  @override
  void initState() {
    super.initState();
    _authService = widget.authService ?? AuthService();
    _loadData();
  }

  Future<void> _loadData() async {
    setState(() => _isLoading = true);
    final results = await Future.wait([
      _authService.listDriversForAdmin(widget.currentUser),
      _authService.listPassengersForAdmin(widget.currentUser),
      TripHistoryStore.loadTrips(),
    ]);
    if (!mounted) return;
    setState(() {
      _drivers = results[0] as List<HikersAuthUser>;
      _passengers = results[1] as List<HikersAuthUser>;
      _trips = results[2] as List<TripRecord>;
      _isLoading = false;
    });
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

  @override
  Widget build(BuildContext context) {
    final pendingCount = _drivers.where((d) => d.verificationStatus == 'submitted').length;
    final onlineCount = _drivers.where((d) => d.isOnline && d.isDriverVerified).length;
    final activeSosCount = _sosAlerts.where((a) => a['status'] == 'active').length;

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
                        const Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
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
                                'All SA • Limpopo, JHB & PTA',
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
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

            // KPI Summary Strip
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Row(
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
            ),
            const SizedBox(height: 10),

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
                    _buildTabButton(2, 'Riders'),
                    _buildTabButton(3, 'SOS/Trips'),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 10),

            // Active Tab Content
            Expanded(
              child: _isLoading
                  ? const Center(child: CircularProgressIndicator(color: Color(0xFFF59E0B)))
                  : _activeTab == 0
                      ? _buildEnrolmentQueue()
                      : _activeTab == 1
                          ? _buildFleetMonitor()
                          : _activeTab == 2
                              ? _buildPassengersMonitor()
                              : _buildTripsAndSos(),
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
      child: GestureDetector(
        onTap: () => setState(() => _activeTab = index),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 160),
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
      if (_enrolmentFilter == 'all') return true;
      return d.verificationStatus == _enrolmentFilter;
    }).toList();

    return ListView(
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
                  Text(
                    'Vehicle: ${driver.vehicleMake ?? ''} ${driver.vehicleModel ?? ''} (${driver.vehiclePlate ?? 'N/A'})',
                    style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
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
    return ListView.builder(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
      itemCount: _drivers.length,
      itemBuilder: (context, index) {
        final d = _drivers[index];
        final suspended = d.status == 'suspended';
        final online = d.isOnline && d.isDriverVerified && !suspended;
        return Container(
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
        );
      },
    );
  }

  Widget _buildPassengersMonitor() {
    return ListView.builder(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
      itemCount: _passengers.length,
      itemBuilder: (context, index) {
        final p = _passengers[index];
        final suspended = p.status == 'suspended';
        return Container(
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
                      p.photoVerified ? 'Selfie Verified' : 'Selfie Unverified',
                      style: TextStyle(
                        color: p.photoVerified ? const Color(0xFF34D399) : const Color(0xFFF59E0B),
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
        );
      },
    );
  }

  Widget _buildTripsAndSos() {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
      children: [
        const Text(
          'Emergency SOS Desk',
          style: TextStyle(color: Color(0xFFFB7185), fontWeight: FontWeight.bold, fontSize: 12),
        ),
        const SizedBox(height: 8),
        ..._sosAlerts.map((alert) {
          final isActive = alert['status'] == 'active';
          return Container(
            margin: const EdgeInsets.only(bottom: 10),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: isActive ? const Color(0xFFE11D48).withOpacity(0.14) : const Color(0xFF1E293B),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: isActive ? const Color(0xFFE11D48) : const Color(0xFF334155)),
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
                      (alert['status'] as String).toUpperCase(),
                      style: TextStyle(
                        color: isActive ? const Color(0xFFFB7185) : const Color(0xFF34D399),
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
                if (isActive) ...[
                  const SizedBox(height: 8),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: () => setState(() => alert['status'] = 'resolved'),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF10B981),
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 8),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                      ),
                      child: const Text(
                        'MARK INCIDENT RESOLVED',
                        style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          );
        }),
        const SizedBox(height: 12),
        const Text(
          'Platform Trips Monitor',
          style: TextStyle(color: Color(0xFFCBD5E1), fontWeight: FontWeight.bold, fontSize: 12),
        ),
        const SizedBox(height: 8),
        ..._trips.map((trip) {
          return Container(
            margin: const EdgeInsets.only(bottom: 8),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFF1E293B),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: const Color(0xFF334155)),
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
                        style: const TextStyle(color: Color(0xFF60A5FA), fontWeight: FontWeight.bold, fontSize: 11),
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
              ],
            ),
          );
        }),
      ],
    );
  }
}
