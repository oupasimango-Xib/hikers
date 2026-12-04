import 'package:flutter/material.dart';
import '../../models/ride.dart';
import '../../services/auth_service.dart';
import '../../widgets/hikers_text_input.dart';
import '../../widgets/photo_verification_modal.dart';
import '../../widgets/simulator_phone_shell.dart';

class RiderHomeScreen extends StatefulWidget {
  final HikersAuthUser? currentUser;
  final AuthService? authService;
  final VoidCallback onTriggerSos;
  final Function(VehicleClass vClass, String paymentMethod) onRequestRide;
  final VoidCallback? onLogout;

  const RiderHomeScreen({
    super.key,
    this.currentUser,
    this.authService,
    required this.onTriggerSos,
    required this.onRequestRide,
    this.onLogout,
  });

  @override
  State<RiderHomeScreen> createState() => _RiderHomeScreenState();
}

class _RiderHomeScreenState extends State<RiderHomeScreen> {
  late final AuthService _authService;
  HikersAuthUser? _user;

  int _activeTab = 0; // 0 = Ride, 1 = Trips, 2 = Profile
  String _selectedZone = 'All Areas'; // All Areas, Limpopo, Johannesburg, Pretoria, Custom
  int _selectedRouteIdx = 0;
  bool _useCustomRoute = false;
  bool _hasStop = false;
  final TextEditingController _customOriginCtrl = TextEditingController(text: 'Polokwane / Any SA Area');
  final TextEditingController _stopCtrl = TextEditingController(text: 'Mid-trip Stop');
  final TextEditingController _customDestCtrl = TextEditingController(text: 'Pretoria / Destination');
  double _customDistanceKm = 8.0;
  VehicleClass _selectedClass = VehicleClass.standard;
  String _paymentMethod = 'cash';
  String _rideState = 'idle'; // 'idle', 'matching', 'en_route', 'rating'
  String _statusText = 'All SA • Limpopo, JHB & PTA';
  String? _pickupPhotoUrl;
  double? _customOfferFare;
  int _driverRatingGiven = 5;
  List<TripRecord> _trips = [];

  final List<Map<String, dynamic>> _categories = [
    {
      'class': VehicleClass.standard,
      'title': 'Standard',
      'desc': 'Polo, Corolla Quest',
      'basePrice': 48.0,
      'icon': Icons.directions_car,
    },
    {
      'class': VehicleClass.comfort,
      'title': 'Comfort',
      'desc': 'Extra legroom & AC',
      'basePrice': 65.0,
      'icon': Icons.auto_awesome,
    },
    {
      'class': VehicleClass.xl,
      'title': 'HIKERS XL',
      'desc': '6-seater group & luggage',
      'basePrice': 82.0,
      'icon': Icons.airport_shuttle,
    },
    {
      'class': VehicleClass.bakkie,
      'title': 'HIKERS Bakkie',
      'desc': 'Hilux / D-Max Cargo',
      'basePrice': 95.0,
      'icon': Icons.local_shipping,
    },
  ];

  @override
  void initState() {
    super.initState();
    _authService = widget.authService ?? AuthService();
    _user = widget.currentUser;
    _customOriginCtrl.text = _selectedPresetRoute.origin;
    _customDestCtrl.text = _selectedPresetRoute.dest;
    _customDistanceKm = _selectedPresetRoute.distanceKm;
    _loadTrips();
  }

  void _syncInputsFromPreset() {
    _customOriginCtrl.text = _selectedPresetRoute.origin;
    _customDestCtrl.text = _selectedPresetRoute.dest;
    _customDistanceKm = _selectedPresetRoute.distanceKm;
  }

  @override
  void dispose() {
    _customOriginCtrl.dispose();
    _stopCtrl.dispose();
    _customDestCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadTrips() async {
    final loaded = await TripHistoryStore.loadTrips();
    if (!mounted) return;
    setState(() => _trips = loaded);
  }

  List<SaRouteOption> get _zoneRoutes => SaServiceRegions.routesForZone(_selectedZone);

  SaRouteOption get _selectedPresetRoute {
    final list = _zoneRoutes;
    final idx = _selectedRouteIdx.clamp(0, list.length - 1);
    return list[idx];
  }

  String get _activeOrigin {
    final text = _customOriginCtrl.text.trim();
    return text.isEmpty ? _selectedPresetRoute.origin : text;
  }

  String get _activeDest {
    final text = _customDestCtrl.text.trim();
    return text.isEmpty ? _selectedPresetRoute.dest : text;
  }

  double get _activeDistanceKm => _customDistanceKm;

  double get _activeMultiplier =>
      _activeDistanceKm <= 4.2 ? 1.0 : (0.35 + _activeDistanceKm * 0.175);

  String get _activeRegion => _useCustomRoute ? (_selectedZone == 'Custom' ? 'All Areas' : _selectedZone) : _selectedPresetRoute.region;

  Map<String, String> get _matchedDriver => SaServiceRegions.driverForRegion(_activeRegion);

  double _priceForCategory(Map<String, dynamic> cat) {
    final raw = (cat['basePrice'] as double) * _activeMultiplier;
    return raw.roundToDouble();
  }

  double get _standardPrice {
    final cat = _categories.firstWhere((c) => c['class'] == _selectedClass);
    return _priceForCategory(cat);
  }

  double get _activeFare => _customOfferFare ?? _standardPrice;

  String get _selectedClassTitle {
    final cat = _categories.firstWhere((c) => c['class'] == _selectedClass);
    return cat['title'] as String;
  }

  Future<void> _handleRequestRide() async {
    final isVerified = _user?.isAccountVerified ?? false;
    if (!isVerified) {
      ScaffoldMessenger.maybeOf(context)?.clearSnackBars();
      ScaffoldMessenger.maybeOf(context)?.showSnackBar(
        const SnackBar(
          backgroundColor: Color(0xFFE11D48),
          content: Text(
            'Account not verified! Please verify your selfie profile picture in Profile before requesting a ride.',
          ),
        ),
      );
      setState(() => _activeTab = 2);
      return;
    }

    final photo = await showPhotoVerificationModal(
      context,
      title: 'Live Pickup Identification Photo',
      subtitle:
          'Take a live picture of yourself right now (not a selfie) showing what you are wearing so your driver can easily identify you at pickup.',
      kind: 'pickup',
      preferFrontCamera: false,
    );
    if (photo == null || !mounted) return;

    // Keep the registration selfie intact as their profile picture; only attach this picture to the pickup ride
    setState(() {
      _pickupPhotoUrl = photo;
      _rideState = 'matching';
      _statusText = 'Searching verified drivers...';
    });

    widget.onRequestRide(_selectedClass, _paymentMethod);

    Future.delayed(const Duration(seconds: 2), () {
      if (mounted && _rideState == 'matching') {
        setState(() {
          _rideState = 'en_route';
          _statusText = 'Driver En Route (ETA 3 mins)';
        });
      }
    });
  }

  void _handleCancelRide() {
    setState(() {
      _rideState = 'idle';
      _statusText = '$_activeRegion • ${_activeDistanceKm.toStringAsFixed(1)} km';
    });
  }

  void _handleArriveAndPromptRating() {
    setState(() {
      _rideState = 'rating';
      _driverRatingGiven = 5;
      _statusText = 'Arrived • Rate your trip';
    });
  }

  Future<void> _submitRatingAndSaveTrip() async {
    final driver = _matchedDriver;
    final trip = TripRecord(
      id: 'HIK-${DateTime.now().millisecondsSinceEpoch.toString().substring(9)}',
      routeLabel: '$_activeOrigin -> $_activeDest',
      vehicleClass: _selectedClassTitle,
      paymentMethod: _paymentMethod,
      fareZar: _activeFare,
      counterpartName: driver['name'] ?? 'Sipho Ndlovu',
      status: 'COMPLETED',
      rating: _driverRatingGiven,
      timestamp: 'Just now',
    );
    final updated = await TripHistoryStore.addTrip(trip);
    if (!mounted) return;
    setState(() {
      _trips = updated;
      _rideState = 'idle';
      _customOfferFare = null;
      _statusText = 'Trip Completed • $_activeRegion';
    });
  }

  Future<void> _captureSelfie() async {
    if (_user == null) return;
    final photo = await showPhotoVerificationModal(
      context,
      title: 'Passenger Selfie Verification',
      subtitle: 'Verify your identity via live camera photo to unlock trusted rider status.',
      kind: 'selfie',
      existingPhoto: _user!.profilePhotoUrl,
    );
    if (photo == null || !mounted) return;

    final updated = await _authService.updateProfile(
      current: _user!,
      profilePhotoUrl: photo,
      photoVerified: true,
    );
    if (!mounted) return;
    setState(() => _user = updated);
    ScaffoldMessenger.maybeOf(context)?.clearSnackBars();
    ScaffoldMessenger.maybeOf(context)?.showSnackBar(
      const SnackBar(
        backgroundColor: Color(0xFF10B981),
        content: Text('Selfie verified and saved to your HIKERS profile!'),
      ),
    );
  }

  Future<void> _captureIdDocument() async {
    if (_user == null) return;
    final photo = await showPhotoVerificationModal(
      context,
      title: 'South African ID Photo',
      subtitle: 'Take a clear picture of your South African ID book or smart card.',
      kind: 'id',
      existingPhoto: _user!.idDocumentPhotoUrl,
    );
    if (photo == null || !mounted) return;

    final updated = await _authService.updateProfile(
      current: _user!,
      idDocumentPhotoUrl: photo,
    );
    if (!mounted) return;
    setState(() => _user = updated);
  }

  Future<void> _editEmergencyContact() async {
    if (_user == null) return;
    final nameCtrl = TextEditingController(text: _user!.emergencyContactName ?? '');
    final phoneCtrl = TextEditingController(text: _user!.emergencyContactPhone ?? '');

    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF1E293B),
        title: const Text('Emergency Safety Contact', style: TextStyle(color: Colors.white, fontSize: 16)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text('Contact Name', style: TextStyle(color: Color(0xFF94A3B8), fontSize: 11)),
            const SizedBox(height: 6),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
              decoration: BoxDecoration(
                color: const Color(0xFF0F172A),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: const Color(0xFF334155)),
              ),
              child: HikersTextInput(
                controller: nameCtrl,
                hintText: 'Full Name',
                style: const TextStyle(color: Colors.white, fontSize: 14),
              ),
            ),
            const SizedBox(height: 10),
            const Text('Contact Phone (+27...)', style: TextStyle(color: Color(0xFF94A3B8), fontSize: 11)),
            const SizedBox(height: 6),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
              decoration: BoxDecoration(
                color: const Color(0xFF0F172A),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: const Color(0xFF334155)),
              ),
              child: HikersTextInput(
                controller: phoneCtrl,
                hintText: '+27 82 000 0000',
                keyboardType: TextInputType.phone,
                style: const TextStyle(color: Colors.white, fontSize: 14),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancel', style: TextStyle(color: Color(0xFF94A3B8))),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFFF59E0B)),
            child: const Text('Save', style: TextStyle(color: Color(0xFF0F172A), fontWeight: FontWeight.bold)),
          ),
        ],
      ),
    );

    if (saved == true && mounted) {
      final updated = await _authService.updateProfile(
        current: _user!,
        emergencyContactName: nameCtrl.text.trim(),
        emergencyContactPhone: phoneCtrl.text.trim(),
      );
      if (mounted) setState(() => _user = updated);
    }
    nameCtrl.dispose();
    phoneCtrl.dispose();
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

    return SimulatorPhoneShell(
      headerLabel: 'HIKERS Passenger Client',
      topActions: topActions,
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
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (_user?.profilePhotoUrl != null && _user!.profilePhotoUrl!.isNotEmpty)
                          VerificationPhotoThumbnail(
                            dataUrl: _user!.profilePhotoUrl,
                            size: 28,
                            fallbackIcon: Icons.person,
                            borderRadius: BorderRadius.circular(14),
                          )
                        else
                          ClipRRect(
                            borderRadius: BorderRadius.circular(6),
                            child: Image.asset('assets/logo.png', width: 24, height: 24, fit: BoxFit.cover),
                          ),
                        const SizedBox(width: 6),
                        Flexible(
                          child: Text(
                            _user != null ? 'Hi, ${_user!.name.split(' ').first}' : 'HIKERS',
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
                          'SOS BEACON',
                          style: TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.bold,
                            fontSize: 11,
                            letterSpacing: 0.4,
                          ),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFFE11D48),
                          elevation: 4,
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                          minimumSize: Size.zero,
                          tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(20),
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),

            // Body Tab View
            Expanded(
              child: _activeTab == 0
                  ? _buildRideTab()
                  : _activeTab == 1
                      ? _buildTripsTab()
                      : _buildProfileTab(),
            ),

            // Bottom Navigation Bar (Ride | Trips | Profile)
            Container(
              decoration: const BoxDecoration(
                color: Color(0xFF020617),
                border: Border(top: BorderSide(color: Color(0xFF1E293B))),
              ),
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Row(
                children: [
                  _buildNavItem(0, Icons.local_taxi, 'Ride'),
                  _buildNavItem(1, Icons.receipt_long, 'Trips'),
                  _buildNavItem(2, Icons.person, 'Profile'),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildNavItem(int index, IconData icon, String label) {
    final active = _activeTab == index;
    return Expanded(
      child: InkWell(
        onTap: () => setState(() => _activeTab = index),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 4),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                icon,
                size: 19,
                color: active ? const Color(0xFFF59E0B) : const Color(0xFF64748B),
              ),
              const SizedBox(height: 2),
              Text(
                label,
                style: TextStyle(
                  fontSize: 10,
                  fontWeight: active ? FontWeight.bold : FontWeight.normal,
                  color: active ? const Color(0xFFF59E0B) : const Color(0xFF64748B),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildRideTab() {
    final isLocked = _rideState == 'matching' || _rideState == 'en_route' || _rideState == 'rating';
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Photo verification reminder banner if not yet selfie-verified
          if (_user != null && !_user!.photoVerified)
            GestureDetector(
              onTap: _captureSelfie,
              child: Container(
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                decoration: BoxDecoration(
                  color: const Color(0xFFF59E0B).withOpacity(0.12),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: const Color(0xFFF59E0B).withOpacity(0.45)),
                ),
                child: const Row(
                  children: [
                    Icon(Icons.camera_alt, size: 16, color: Color(0xFFF59E0B)),
                    SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Tap to take verification selfie for trusted rider status',
                        style: TextStyle(
                          color: Color(0xFFFCD34D),
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                    Icon(Icons.chevron_right, size: 16, color: Color(0xFFF59E0B)),
                  ],
                ),
              ),
            ),

          // Bro / Bolt style "Where to & for how much?" quick search trigger
          GestureDetector(
            onTap: isLocked
                ? null
                : () {
                    setState(() {
                      _useCustomRoute = true;
                      _statusText = 'Custom SA • ${_customDistanceKm.toStringAsFixed(1)} km';
                    });
                  },
            child: Container(
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              decoration: BoxDecoration(
                color: const Color(0xFF1E293B),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: const Color(0xFF334155)),
              ),
              child: Row(
                children: [
                  const Icon(Icons.search, size: 17, color: Color(0xFFF59E0B)),
                  const SizedBox(width: 8),
                  const Expanded(
                    child: Text(
                      'Where to & for how much?',
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(color: Color(0xFFE2E8F0), fontSize: 12, fontWeight: FontWeight.w600),
                    ),
                  ),
                  GestureDetector(
                    onTap: isLocked ? null : () => setState(() => _hasStop = !_hasStop),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: _hasStop ? const Color(0xFF10B981) : const Color(0xFFF59E0B),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(
                        _hasStop ? 'Stop Added' : '+ Stop',
                        style: TextStyle(
                          color: _hasStop ? Colors.white : const Color(0xFF0F172A),
                          fontSize: 10,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),

          if (_hasStop)
            Container(
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
              decoration: BoxDecoration(
                color: const Color(0xFF1E293B),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: const Color(0xFF10B981).withOpacity(0.5)),
              ),
              child: Row(
                children: [
                  const Icon(Icons.add_location_alt, size: 15, color: Color(0xFF34D399)),
                  const SizedBox(width: 8),
                  Expanded(
                    child: HikersTextInput(
                      controller: _stopCtrl,
                      enabled: !isLocked,
                      hintText: 'Add waypoint / stop address',
                      style: const TextStyle(color: Colors.white, fontSize: 12),
                      hintStyle: const TextStyle(color: Color(0xFF64748B), fontSize: 11),
                    ),
                  ),
                ],
              ),
            ),

          // Operating Region Filter (All Areas, Limpopo, Johannesburg, Pretoria, Custom)
          Container(
            margin: const EdgeInsets.only(bottom: 8),
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  ...SaServiceRegions.zones.map((zone) {
                    final selected = !_useCustomRoute && _selectedZone == zone;
                    return Padding(
                      padding: const EdgeInsets.only(right: 6),
                      child: GestureDetector(
                        onTap: isLocked
                            ? null
                            : () {
                                setState(() {
                                  _useCustomRoute = false;
                                  _selectedZone = zone;
                                  _selectedRouteIdx = 0;
                                  _syncInputsFromPreset();
                                  _customOfferFare = null;
                                  _statusText = '$zone • ${_activeDistanceKm.toStringAsFixed(1)} km';
                                });
                              },
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                          decoration: BoxDecoration(
                            color: selected ? const Color(0xFFF59E0B) : const Color(0xFF1E293B),
                            borderRadius: BorderRadius.circular(18),
                            border: Border.all(
                              color: selected ? const Color(0xFFF59E0B) : const Color(0xFF334155),
                            ),
                          ),
                          child: Text(
                            zone,
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              color: selected ? const Color(0xFF0F172A) : const Color(0xFFCBD5E1),
                            ),
                          ),
                        ),
                      ),
                    );
                  }),
                  GestureDetector(
                    onTap: isLocked
                        ? null
                        : () {
                            setState(() {
                              _useCustomRoute = true;
                              _customOfferFare = null;
                              _statusText = 'Custom SA • ${_customDistanceKm.toStringAsFixed(1)} km';
                            });
                          },
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      decoration: BoxDecoration(
                        color: _useCustomRoute ? const Color(0xFF10B981) : const Color(0xFF1E293B),
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(
                          color: _useCustomRoute ? const Color(0xFF10B981) : const Color(0xFF334155),
                        ),
                      ),
                      child: Text(
                        'Any Area',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.bold,
                          color: _useCustomRoute ? Colors.white : const Color(0xFF34D399),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),

          // Route Preset Selector + Always-Editable Pickup & Dropoff Addresses
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
            margin: const EdgeInsets.only(bottom: 8),
            decoration: BoxDecoration(
              color: const Color(0xFF1E293B),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: const Color(0xFF334155)),
            ),
            child: Row(
              children: [
                const Icon(Icons.route, size: 16, color: Color(0xFFF59E0B)),
                const SizedBox(width: 8),
                Expanded(
                  child: DropdownButton<int>(
                    isExpanded: true,
                    isDense: true,
                    value: _selectedRouteIdx.clamp(0, _zoneRoutes.length - 1),
                    dropdownColor: const Color(0xFF1E293B),
                    underline: const SizedBox(),
                    style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w600),
                    items: List.generate(_zoneRoutes.length, (i) {
                      final r = _zoneRoutes[i];
                      return DropdownMenuItem(
                        value: i,
                        child: Text(
                          '[${r.region}] ${r.label}',
                          overflow: TextOverflow.ellipsis,
                        ),
                      );
                    }),
                    onChanged: isLocked
                        ? null
                        : (val) {
                            if (val != null) {
                              setState(() {
                                _useCustomRoute = false;
                                _selectedRouteIdx = val;
                                _syncInputsFromPreset();
                                _customOfferFare = null;
                                _statusText =
                                    '${_zoneRoutes[val].region} • ${_zoneRoutes[val].distanceKm.toStringAsFixed(1)} km';
                              });
                            }
                          },
                  ),
                ),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.all(10),
            margin: const EdgeInsets.only(bottom: 10),
            decoration: BoxDecoration(
              color: const Color(0xFF1E293B),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: const Color(0xFF334155)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Type Pickup & Dropoff (Any SA Address)',
                  style: TextStyle(color: Color(0xFF34D399), fontSize: 11, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 6),
                Row(
                  children: [
                    const Icon(Icons.location_on, size: 14, color: Color(0xFFF59E0B)),
                    const SizedBox(width: 6),
                    Expanded(
                      child: HikersTextInput(
                        controller: _customOriginCtrl,
                        enabled: !isLocked,
                        style: const TextStyle(color: Colors.white, fontSize: 12),
                        hintText: 'Pickup (e.g. Giyani, Mankweng, Sandton)',
                        hintStyle: const TextStyle(color: Color(0xFF64748B), fontSize: 11),
                        onChanged: (_) => setState(() {}),
                      ),
                    ),
                  ],
                ),
                const Divider(color: Color(0xFF334155), height: 12),
                Row(
                  children: [
                    const Icon(Icons.flag, size: 14, color: Color(0xFF10B981)),
                    const SizedBox(width: 6),
                    Expanded(
                      child: HikersTextInput(
                        controller: _customDestCtrl,
                        enabled: !isLocked,
                        style: const TextStyle(color: Colors.white, fontSize: 12),
                        hintText: 'Destination (e.g. Polokwane, PTA CBD)',
                        hintStyle: const TextStyle(color: Color(0xFF64748B), fontSize: 11),
                        onChanged: (_) => setState(() {}),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        'Est. Distance: ${_customDistanceKm.toStringAsFixed(1)} km',
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 11, fontWeight: FontWeight.w600),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        InkWell(
                          onTap: isLocked || _customDistanceKm <= 3
                              ? null
                              : () => setState(() {
                                    _customDistanceKm = (_customDistanceKm - 3).clamp(3, 999);
                                    _customOfferFare = null;
                                  }),
                          borderRadius: BorderRadius.circular(14),
                          child: const Padding(
                            padding: EdgeInsets.all(4),
                            child: Icon(Icons.remove_circle_outline, size: 18, color: Color(0xFF94A3B8)),
                          ),
                        ),
                        const SizedBox(width: 4),
                        InkWell(
                          onTap: isLocked
                              ? null
                              : () => setState(() {
                                    _customDistanceKm += 3;
                                    _customOfferFare = null;
                                  }),
                          borderRadius: BorderRadius.circular(14),
                          child: const Padding(
                            padding: EdgeInsets.all(4),
                            child: Icon(Icons.add_circle_outline, size: 18, color: Color(0xFFF59E0B)),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ],
            ),
          ),

          // 1. Simulated Map Viewport
          Container(
            constraints: const BoxConstraints(minHeight: 166),
            decoration: BoxDecoration(
              color: const Color(0xFF020617),
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: const Color(0xFF1E293B)),
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(18),
              child: Stack(
                children: [
                  const Positioned.fill(child: CustomPaint(painter: _DotGridPainter())),
                  Padding(
                    padding: const EdgeInsets.all(10),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                          decoration: BoxDecoration(
                            color: const Color(0xFF0F172A).withOpacity(0.85),
                            borderRadius: BorderRadius.circular(8),
                            border: Border.all(color: const Color(0xFF334155)),
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Flexible(
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    const Icon(Icons.location_on, size: 13, color: Color(0xFFF59E0B)),
                                    const SizedBox(width: 3),
                                    Flexible(
                                      child: Text(
                                        _activeOrigin,
                                        overflow: TextOverflow.ellipsis,
                                        style: const TextStyle(
                                          color: Color(0xFF94A3B8),
                                          fontSize: 11,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const Padding(
                                padding: EdgeInsets.symmetric(horizontal: 4),
                                child: Text('->', style: TextStyle(color: Color(0xFF64748B), fontSize: 12)),
                              ),
                              Flexible(
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    const Icon(Icons.flag, size: 13, color: Color(0xFF10B981)),
                                    const SizedBox(width: 3),
                                    Flexible(
                                      child: Text(
                                        _activeDest,
                                        overflow: TextOverflow.ellipsis,
                                        style: const TextStyle(
                                          color: Color(0xFF94A3B8),
                                          fontSize: 11,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 10),
                        Column(
                          children: [
                            ClipRRect(
                              borderRadius: BorderRadius.circular(10),
                              child: Image.asset('assets/logo.png', width: 38, height: 38, fit: BoxFit.cover),
                            ),
                            const SizedBox(height: 4),
                            const Text(
                              'All SA Coverage • LP / JHB / PTA',
                              style: TextStyle(color: Color(0xFF94A3B8), fontSize: 10, fontWeight: FontWeight.w600),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Flexible(
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFF59E0B).withOpacity(0.15),
                                  borderRadius: BorderRadius.circular(8),
                                  border: Border.all(color: const Color(0xFFF59E0B).withOpacity(0.35)),
                                ),
                                child: Text(
                                  _statusText,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    color: Color(0xFFFCD34D),
                                    fontSize: 11,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(width: 6),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                              decoration: BoxDecoration(
                                color: const Color(0xFF10B981).withOpacity(0.16),
                                borderRadius: BorderRadius.circular(8),
                                border: Border.all(color: const Color(0xFF10B981).withOpacity(0.35)),
                              ),
                              child: const Text(
                                '32 Nearby',
                                style: TextStyle(
                                  color: Color(0xFF34D399),
                                  fontSize: 10,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),

          const SizedBox(height: 14),

          // Active Matching / En Route / Rating cards
          if (_rideState == 'matching')
            Container(
              margin: const EdgeInsets.only(bottom: 14),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: const Color(0xFFF59E0B).withOpacity(0.12),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: const Color(0xFFF59E0B)),
              ),
              child: Row(
                children: [
                  const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2, color: Color(0xFFF59E0B)),
                  ),
                  const SizedBox(width: 12),
                  const Expanded(
                    child: Text(
                      'Matching nearest Admin-verified driver...',
                      style: TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.bold),
                    ),
                  ),
                  TextButton(
                    onPressed: _handleCancelRide,
                    child: const Text('Cancel', style: TextStyle(color: Color(0xFFFB7185), fontSize: 12)),
                  ),
                ],
              ),
            ),

          if (_rideState == 'en_route')
            Container(
              margin: const EdgeInsets.only(bottom: 14),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: const Color(0xFF3B82F6).withOpacity(0.1),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: const Color(0xFF3B82F6).withOpacity(0.4)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Expanded(
                        child: Text(
                          'DRIVER ASSIGNED',
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(color: Color(0xFF60A5FA), fontWeight: FontWeight.bold, fontSize: 11),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                        decoration: BoxDecoration(
                          color: const Color(0xFFF59E0B).withOpacity(0.2),
                          borderRadius: BorderRadius.circular(6),
                        ),
                        child: const Text(
                          'TRIP PIN: 4829',
                          style: TextStyle(
                            color: Color(0xFFF59E0B),
                            fontWeight: FontWeight.w900,
                            fontSize: 11,
                            fontFamily: 'monospace',
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    '${_matchedDriver['name']} • ${_matchedDriver['vehicle']}',
                    style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13),
                  ),
                  Text(
                    'Plate: ${_matchedDriver['plate']} • ${_matchedDriver['hub']} (PrDP Verified)',
                    style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                  ),
                  const SizedBox(height: 10),
                  Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: const Color(0xFF0F172A),
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: const Color(0xFF10B981).withOpacity(0.4)),
                    ),
                    child: Row(
                      children: [
                        VerificationPhotoThumbnail(
                          dataUrl: _pickupPhotoUrl ?? _user?.profilePhotoUrl,
                          size: 38,
                          fallbackIcon: Icons.person_pin_circle,
                        ),
                        const SizedBox(width: 10),
                        const Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Live Pickup Picture Shared',
                                style: TextStyle(color: Color(0xFF34D399), fontWeight: FontWeight.bold, fontSize: 11),
                              ),
                              Text(
                                'Your driver sees this live picture (not your profile selfie) to spot you easily.',
                                style: TextStyle(color: Color(0xFF94A3B8), fontSize: 10),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: ElevatedButton(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: const Color(0xFF10B981),
                            padding: const EdgeInsets.symmetric(vertical: 8),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                          ),
                          onPressed: _handleArriveAndPromptRating,
                          child: const Text(
                            'COMPLETE RIDE',
                            style: TextStyle(fontWeight: FontWeight.bold, fontSize: 11),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      OutlinedButton(
                        onPressed: _handleCancelRide,
                        style: OutlinedButton.styleFrom(
                          side: const BorderSide(color: Color(0xFFE11D48)),
                          padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 12),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                        ),
                        child: const Text('Cancel', style: TextStyle(color: Color(0xFFFB7185), fontSize: 11)),
                      ),
                    ],
                  ),
                ],
              ),
            ),

          if (_rideState == 'rating')
            Container(
              margin: const EdgeInsets.only(bottom: 14),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: const Color(0xFF10B981).withOpacity(0.12),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: const Color(0xFF10B981)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    'Trip Arrived • Fare R${_activeFare.toStringAsFixed(2)}',
                    style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13),
                  ),
                  const SizedBox(height: 8),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: List.generate(5, (i) {
                      final star = i + 1;
                      return IconButton(
                        onPressed: () => setState(() => _driverRatingGiven = star),
                        icon: Icon(
                          star <= _driverRatingGiven ? Icons.star : Icons.star_border,
                          color: const Color(0xFFF59E0B),
                          size: 24,
                        ),
                      );
                    }),
                  ),
                  ElevatedButton(
                    onPressed: _submitRatingAndSaveTrip,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFFF59E0B),
                      foregroundColor: const Color(0xFF0F172A),
                      padding: const EdgeInsets.symmetric(vertical: 10),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                    ),
                    child: const Text(
                      'SUBMIT RATING & SAVE RECEIPT',
                      style: TextStyle(fontWeight: FontWeight.w900, fontSize: 11),
                    ),
                  ),
                ],
              ),
            ),

          // 3. Choose Ride Category Heading
          const Text(
            'Choose Ride Category',
            style: TextStyle(fontSize: 13, fontWeight: FontWeight.bold, color: Color(0xFFCBD5E1)),
          ),
          const SizedBox(height: 8),

          ..._categories.map((cat) {
            final isSelected = _selectedClass == cat['class'];
            final price = _priceForCategory(cat);
            final etaMin = cat['class'] == VehicleClass.standard
                ? '2 min'
                : cat['class'] == VehicleClass.comfort
                    ? '3 min'
                    : cat['class'] == VehicleClass.xl
                        ? '5 min'
                        : '7 min';

            return GestureDetector(
              onTap: isLocked
                  ? null
                  : () => setState(() {
                        _selectedClass = cat['class'] as VehicleClass;
                        _customOfferFare = null;
                      }),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 150),
                margin: const EdgeInsets.only(bottom: 8),
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                decoration: BoxDecoration(
                  color: isSelected
                      ? const Color(0xFFF59E0B).withOpacity(0.12)
                      : const Color(0xFF1E293B).withOpacity(0.5),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(
                    color: isSelected ? const Color(0xFFF59E0B) : const Color(0xFF1E293B),
                    width: isSelected ? 1.5 : 1,
                  ),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 34,
                      height: 34,
                      decoration: BoxDecoration(
                        color: isSelected
                            ? const Color(0xFFF59E0B).withOpacity(0.18)
                            : const Color(0xFF0F172A),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Icon(cat['icon'] as IconData, color: const Color(0xFFF59E0B), size: 19),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Flexible(
                                child: Text(
                                  cat['title'] as String,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: Colors.white),
                                ),
                              ),
                              const SizedBox(width: 6),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                                decoration: BoxDecoration(
                                  color: const Color(0xFF334155),
                                  borderRadius: BorderRadius.circular(6),
                                ),
                                child: Text(
                                  etaMin,
                                  style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 9, fontWeight: FontWeight.bold),
                                ),
                              ),
                            ],
                          ),
                          Text(
                            cat['desc'] as String,
                            style: const TextStyle(fontSize: 10, color: Color(0xFF94A3B8)),
                          ),
                        ],
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: isSelected ? const Color(0xFFF59E0B) : Colors.transparent,
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        'R${price.toStringAsFixed(0)}',
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w900,
                          color: isSelected ? const Color(0xFF0F172A) : const Color(0xFFF59E0B),
                          fontFamily: 'monospace',
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            );
          }),

          // inDrive-style Offer Your Fare stepper
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            margin: const EdgeInsets.only(bottom: 8),
            decoration: BoxDecoration(
              color: const Color(0xFF1E293B).withOpacity(0.6),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: const Color(0xFF334155)),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Expanded(
                  child: Text(
                    'Offer Your Fare:',
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(color: Color(0xFF94A3B8), fontSize: 12),
                  ),
                ),
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    IconButton(
                      onPressed: isLocked
                          ? null
                          : () => setState(() {
                                final minFare = (_standardPrice * 0.75).roundToDouble();
                                _customOfferFare = (_activeFare - 5).clamp(minFare, 9999.0);
                              }),
                      icon: const Icon(Icons.remove_circle_outline, size: 18, color: Color(0xFFF59E0B)),
                      padding: EdgeInsets.zero,
                      constraints: const BoxConstraints(),
                    ),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 10),
                      child: Text(
                        'R${_activeFare.toStringAsFixed(0)}',
                        style: const TextStyle(
                          color: Colors.white,
                          fontWeight: FontWeight.w900,
                          fontSize: 13,
                          fontFamily: 'monospace',
                        ),
                      ),
                    ),
                    IconButton(
                      onPressed: isLocked
                          ? null
                          : () => setState(() {
                                _customOfferFare = _activeFare + 5;
                              }),
                      icon: const Icon(Icons.add_circle_outline, size: 18, color: Color(0xFFF59E0B)),
                      padding: EdgeInsets.zero,
                      constraints: const BoxConstraints(),
                    ),
                  ],
                ),
              ],
            ),
          ),

          // 4. Payment Mode Row
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            decoration: BoxDecoration(
              color: const Color(0xFF1E293B).withOpacity(0.6),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: const Color(0xFF334155)),
            ),
            child: Row(
              children: [
                const Text('Payment:', style: TextStyle(color: Color(0xFF94A3B8), fontSize: 12)),
                const SizedBox(width: 8),
                const Icon(Icons.payments_outlined, size: 16, color: Color(0xFFF59E0B)),
                const SizedBox(width: 4),
                Expanded(
                  child: DropdownButton<String>(
                    isExpanded: true,
                    isDense: true,
                    alignment: AlignmentDirectional.centerEnd,
                    value: _paymentMethod,
                    dropdownColor: const Color(0xFF1E293B),
                    style: const TextStyle(
                      color: Color(0xFFF59E0B),
                      fontWeight: FontWeight.bold,
                      fontSize: 12,
                    ),
                    underline: const SizedBox(),
                    items: const [
                      DropdownMenuItem(value: 'cash', child: Text('Cash to Driver', overflow: TextOverflow.ellipsis)),
                      DropdownMenuItem(value: 'ozow', child: Text('Ozow Instant EFT', overflow: TextOverflow.ellipsis)),
                      DropdownMenuItem(value: 'peach', child: Text('Peach Card', overflow: TextOverflow.ellipsis)),
                    ],
                    onChanged: isLocked
                        ? null
                        : (val) {
                            if (val != null) setState(() => _paymentMethod = val);
                          },
                  ),
                ),
              ],
            ),
          ),

          const SizedBox(height: 14),

          if (_user != null && !_user!.isAccountVerified)
            Container(
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: const Color(0xFFE11D48).withOpacity(0.14),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: const Color(0xFFE11D48).withOpacity(0.5)),
              ),
              child: Row(
                children: [
                  const Icon(Icons.verified_user_outlined, size: 18, color: Color(0xFFFB7185)),
                  const SizedBox(width: 8),
                  const Expanded(
                    child: Text(
                      'Account not verified: verify your profile selfie before requesting a ride.',
                      style: TextStyle(color: Color(0xFFFECDD3), fontSize: 11, fontWeight: FontWeight.w600),
                    ),
                  ),
                  TextButton(
                    onPressed: () => setState(() => _activeTab = 2),
                    child: const Text(
                      'Verify Now',
                      style: TextStyle(color: Color(0xFFF59E0B), fontSize: 11, fontWeight: FontWeight.bold),
                    ),
                  ),
                ],
              ),
            ),

          // 5. Main Action Button
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: (_user?.isAccountVerified ?? false)
                  ? const Color(0xFFF59E0B)
                  : const Color(0xFFE11D48),
              foregroundColor: (_user?.isAccountVerified ?? false)
                  ? const Color(0xFF0F172A)
                  : Colors.white,
              elevation: 6,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
              padding: const EdgeInsets.symmetric(vertical: 15),
            ),
            onPressed: isLocked ? null : _handleRequestRide,
            child: Text(
              !(_user?.isAccountVerified ?? false)
                  ? 'VERIFY ACCOUNT TO REQUEST RIDE'
                  : _rideState == 'matching'
                      ? 'MATCHING NEAREST DRIVER...'
                      : 'REQUEST RIDE • R${_activeFare.toStringAsFixed(2)}',
              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w900, letterSpacing: 0.8),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTripsTab() {
    final totalSpent = _trips.fold<double>(0, (sum, t) => sum + t.fareZar);
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
      children: [
        Container(
          padding: const EdgeInsets.all(14),
          margin: const EdgeInsets.only(bottom: 12),
          decoration: BoxDecoration(
            color: const Color(0xFF1E293B),
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: const Color(0xFF334155)),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: [
              Column(
                children: [
                  Text(
                    '${_trips.length}',
                    style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w900),
                  ),
                  const Text('Total Trips', style: TextStyle(color: Color(0xFF94A3B8), fontSize: 11)),
                ],
              ),
              Column(
                children: [
                  Text(
                    'R ${totalSpent.toStringAsFixed(2)}',
                    style: const TextStyle(
                      color: Color(0xFFF59E0B),
                      fontSize: 18,
                      fontWeight: FontWeight.w900,
                      fontFamily: 'monospace',
                    ),
                  ),
                  const Text('Total Spent', style: TextStyle(color: Color(0xFF94A3B8), fontSize: 11)),
                ],
              ),
            ],
          ),
        ),
        const Text(
          'Your Trip Receipts & History',
          style: TextStyle(color: Color(0xFFCBD5E1), fontWeight: FontWeight.bold, fontSize: 13),
        ),
        const SizedBox(height: 8),
        ..._trips.map((t) {
          return Container(
            margin: const EdgeInsets.only(bottom: 10),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFF1E293B),
              borderRadius: BorderRadius.circular(14),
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
                        '${t.id} • ${t.timestamp}',
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      'R${t.fareZar.toStringAsFixed(2)}',
                      style: const TextStyle(
                        color: Color(0xFFF59E0B),
                        fontWeight: FontWeight.w900,
                        fontFamily: 'monospace',
                        fontSize: 13,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  t.routeLabel,
                  style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 12),
                ),
                const SizedBox(height: 4),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        'Driver: ${t.counterpartName} • ${t.vehicleClass} (${t.paymentMethod.toUpperCase()})',
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 10),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      t.status,
                      style: const TextStyle(
                        color: Color(0xFF34D399),
                        fontWeight: FontWeight.bold,
                        fontSize: 10,
                      ),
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

  Widget _buildProfileTab() {
    final user = _user;
    final maskedId = (user?.saIdNumber != null && user!.saIdNumber!.length >= 13)
        ? '${user.saIdNumber!.substring(0, 6)} •••• ${user.saIdNumber!.substring(10)}'
        : 'Not provided';

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
      children: [
        // Rider Profile Hero Card
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: const Color(0xFF1E293B),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: const Color(0xFF334155)),
          ),
          child: Row(
            children: [
              VerificationPhotoThumbnail(
                dataUrl: user?.profilePhotoUrl,
                size: 62,
                fallbackIcon: Icons.person,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      user?.name ?? 'HIKERS Passenger',
                      style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 15),
                    ),
                    Text(
                      user?.phone ?? '+27 83 123 4567',
                      style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                    ),
                    const SizedBox(height: 4),
                    Row(
                      children: [
                        Icon(
                          user?.photoVerified == true ? Icons.verified : Icons.pending_outlined,
                          size: 13,
                          color: user?.photoVerified == true
                              ? const Color(0xFF34D399)
                              : const Color(0xFFF59E0B),
                        ),
                        const SizedBox(width: 4),
                        Flexible(
                          child: Text(
                            user?.photoVerified == true
                                ? 'Selfie Verified • ${(user?.rating ?? 5.0).toStringAsFixed(2)} Rating'
                                : 'Selfie Unverified • ${(user?.rating ?? 5.0).toStringAsFixed(2)} Rating',
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              color: user?.photoVerified == true
                                  ? const Color(0xFF34D399)
                                  : const Color(0xFFF59E0B),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),

        // Photo Identity Verification Section
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: const Color(0xFF1E293B),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: const Color(0xFF334155)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'Identity & Photo Verification',
                style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13),
              ),
              const SizedBox(height: 4),
              Text(
                'South African ID: $maskedId',
                style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
              ),
              const SizedBox(height: 10),
              ElevatedButton.icon(
                onPressed: _captureSelfie,
                icon: const Icon(Icons.camera_alt, size: 16),
                label: Text(
                  user?.photoVerified == true
                      ? 'RETAKE VERIFICATION SELFIE'
                      : 'TAKE VERIFICATION SELFIE',
                  style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w900),
                ),
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFFF59E0B),
                  foregroundColor: const Color(0xFF0F172A),
                  padding: const EdgeInsets.symmetric(vertical: 11),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                ),
              ),
              const SizedBox(height: 8),
              OutlinedButton.icon(
                onPressed: _captureIdDocument,
                icon: Icon(
                  user?.idDocumentPhotoUrl != null ? Icons.check_circle : Icons.credit_card,
                  size: 16,
                  color: user?.idDocumentPhotoUrl != null
                      ? const Color(0xFF34D399)
                      : const Color(0xFFCBD5E1),
                ),
                label: Text(
                  user?.idDocumentPhotoUrl != null
                      ? 'SA ID PHOTO VERIFIED (UPDATE)'
                      : 'CAPTURE SA ID CARD PHOTO',
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.bold,
                    color: user?.idDocumentPhotoUrl != null
                        ? const Color(0xFF34D399)
                        : const Color(0xFFCBD5E1),
                  ),
                ),
                style: OutlinedButton.styleFrom(
                  side: const BorderSide(color: Color(0xFF334155)),
                  padding: const EdgeInsets.symmetric(vertical: 10),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),

        // Safety Emergency Contact
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: const Color(0xFF1E293B),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: const Color(0xFF334155)),
          ),
          child: Row(
            children: [
              const Icon(Icons.contact_emergency, color: Color(0xFFE11D48), size: 22),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Emergency Contact (SOS)',
                      style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 12),
                    ),
                    Text(
                      (user?.emergencyContactName != null && user!.emergencyContactName!.isNotEmpty)
                          ? '${user.emergencyContactName} (${user.emergencyContactPhone ?? ''})'
                          : 'Tap to add trusted contact',
                      style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                    ),
                  ],
                ),
              ),
              TextButton(
                onPressed: _editEmergencyContact,
                child: const Text('Edit', style: TextStyle(color: Color(0xFFF59E0B), fontSize: 12)),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),

        if (widget.onLogout != null)
          OutlinedButton.icon(
            onPressed: widget.onLogout,
            icon: const Icon(Icons.logout, size: 16, color: Color(0xFFFB7185)),
            label: const Text(
              'SIGN OUT OF HIKERS',
              style: TextStyle(color: Color(0xFFFB7185), fontWeight: FontWeight.bold, fontSize: 12),
            ),
            style: OutlinedButton.styleFrom(
              side: const BorderSide(color: Color(0xFFE11D48)),
              padding: const EdgeInsets.symmetric(vertical: 12),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
            ),
          ),
      ],
    );
  }
}

class _DotGridPainter extends CustomPainter {
  const _DotGridPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final dotPaint = Paint()
      ..color = const Color(0xFF334155).withOpacity(0.42)
      ..style = PaintingStyle.fill;

    const spacing = 16.0;
    for (double x = 8; x < size.width; x += spacing) {
      for (double y = 8; y < size.height; y += spacing) {
        canvas.drawCircle(Offset(x, y), 1.0, dotPaint);
      }
    }

    // Subtle street corridors + Bro/Uber-style route polyline
    final roadPaint = Paint()
      ..color = const Color(0xFF1E293B)
      ..strokeWidth = 2.0
      ..style = PaintingStyle.stroke;
    canvas.drawLine(Offset(0, size.height * 0.35), Offset(size.width, size.height * 0.72), roadPaint);
    canvas.drawLine(Offset(size.width * 0.25, 0), Offset(size.width * 0.78, size.height), roadPaint);

    final routePaint = Paint()
      ..color = const Color(0xFFF59E0B).withOpacity(0.75)
      ..strokeWidth = 2.6
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;
    final routePath = Path()
      ..moveTo(size.width * 0.16, size.height * 0.65)
      ..lineTo(size.width * 0.42, size.height * 0.42)
      ..lineTo(size.width * 0.66, size.height * 0.56)
      ..lineTo(size.width * 0.85, size.height * 0.36);
    canvas.drawPath(routePath, routePaint);

    // Pickup & Dropoff pins + nearby vehicle beacons
    canvas.drawCircle(
      Offset(size.width * 0.16, size.height * 0.65),
      4.5,
      Paint()..color = const Color(0xFFF59E0B),
    );
    canvas.drawCircle(
      Offset(size.width * 0.85, size.height * 0.36),
      4.5,
      Paint()..color = const Color(0xFF10B981),
    );
    for (final pt in [
      Offset(size.width * 0.30, size.height * 0.55),
      Offset(size.width * 0.54, size.height * 0.74),
      Offset(size.width * 0.72, size.height * 0.26),
    ]) {
      canvas.drawCircle(pt, 3.0, Paint()..color = const Color(0xFF60A5FA).withOpacity(0.8));
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
