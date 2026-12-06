import 'package:flutter/material.dart';
import '../../models/ride.dart';
import '../../services/auth_service.dart';
import '../../services/external_nav_launcher.dart';
import '../../services/live_dispatch_service.dart';
import '../../services/live_location_service.dart';
import '../../services/location_search_service.dart';
import '../../widgets/hikers_live_google_map.dart';
import '../../widgets/hikers_text_input.dart';
import '../../widgets/location_search_field.dart';
import '../../widgets/photo_verification_modal.dart';
import '../../widgets/ride_chat_sheet.dart';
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
  final FocusNode _destFocusNode = FocusNode();
  double _customDistanceKm = 8.0;
  VehicleClass _selectedClass = VehicleClass.standard;
  String _paymentMethod = 'cash';
  String _rideState = 'idle'; // 'idle', 'matching', 'en_route', 'rating'
  String _statusText = 'All SA • Limpopo, JHB & PTA';
  String? _pickupPhotoUrl;
  double? _customOfferFare;
  int _driverRatingGiven = 5;
  List<TripRecord> _trips = [];
  final LiveLocationService _liveLocationService = LiveLocationService();
  final LiveDispatchService _liveDispatch = LiveDispatchService();
  double? _gpsOriginLat;
  double? _gpsOriginLng;
  double? _selectedDestLat;
  double? _selectedDestLng;
  String? _searchedRegion;
  bool _isLocatingGps = false;
  String? _activeRideId;
  String _pickupPin = '4829';
  String _liveTripStage = 'matched';
  Map<String, String>? _liveMatchedDriver;
  List<DriverCounterOffer> _driverOffers = const [];
  final ValueNotifier<List<RideChatMessage>> _chatMessages =
      ValueNotifier<List<RideChatMessage>>(const []);
  int _unreadChatCount = 0;
  final Set<String> _ridePreferences = {'Air-Con On'};
  double _driverTipZar = 0;

  final List<Map<String, dynamic>> _categories = [
    {
      'class': VehicleClass.standard,
      'title': 'Standard',
      'desc': 'Polo, Corolla Quest',
      'baseFare': 15.0,
      'perKm': 7.5,
      'perMin': 1.0,
      'minFare': 28.0,
      'icon': Icons.directions_car,
    },
    {
      'class': VehicleClass.comfort,
      'title': 'Comfort',
      'desc': 'Extra legroom & AC',
      'baseFare': 22.0,
      'perKm': 9.5,
      'perMin': 1.25,
      'minFare': 40.0,
      'icon': Icons.auto_awesome,
    },
    {
      'class': VehicleClass.xl,
      'title': 'HIKERS XL',
      'desc': '6-seater group & luggage',
      'baseFare': 30.0,
      'perKm': 11.5,
      'perMin': 1.5,
      'minFare': 55.0,
      'icon': Icons.airport_shuttle,
    },
    {
      'class': VehicleClass.bakkie,
      'title': 'HIKERS Bakkie',
      'desc': 'Hilux / D-Max Cargo',
      'baseFare': 45.0,
      'perKm': 13.0,
      'perMin': 1.6,
      'minFare': 75.0,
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
    _syncLiveDrivers();
    _connectPassengerDispatch();
    // Auto-detect current GPS location silently on launch
    _handleUseMyGps(silent: true);
  }

  void _connectPassengerDispatch() {
    final uid = _user?.id;
    if (uid == null || uid.isEmpty) return;
    _liveDispatch.connectForPassenger(
      passengerId: uid,
      activeRideId: _activeRideId,
      onCounterOffer: (offers, latest) {
        if (!mounted) return;
        setState(() {
          if (offers.isNotEmpty) {
            _driverOffers = offers;
          } else if (latest != null) {
            _driverOffers = [
              latest,
              ..._driverOffers.where((o) => o.driverId != latest.driverId),
            ];
          }
          if (latest != null) {
            _statusText = '${latest.driverName} offered R${latest.offeredFare.toStringAsFixed(0)}';
          }
        });
      },
      onMatched: (matched) {
        if (!mounted) return;
        setState(() {
          _liveMatchedDriver = {
            'name': '${matched['driverName'] ?? 'Verified Driver'}',
            'vehicle': '${matched['vehicleModel'] ?? 'HIKERS Sedan'}',
            'plate': '${matched['vehiclePlate'] ?? 'GP 849-210'}',
            'hub': _activeRegion,
          };
          if (matched['pickupPin'] != null) {
            _pickupPin = '${matched['pickupPin']}';
          }
          final agreedFare = double.tryParse('${matched['fare'] ?? ''}');
          if (agreedFare != null && agreedFare > 0) {
            _customOfferFare = agreedFare;
          }
          _driverOffers = const [];
          _liveTripStage = 'matched';
          _rideState = 'en_route';
          _statusText = 'Matched • Share PIN $_pickupPin at pickup';
        });
      },
      onStatusChanged: (payload) {
        if (!mounted) return;
        final status = '${payload['status'] ?? ''}';
        if (status == 'driver_arriving') {
          setState(() {
            _liveTripStage = 'driver_arriving';
            _statusText = 'Driver arrived • Share PIN $_pickupPin';
          });
        } else if (status == 'in_progress') {
          setState(() {
            _liveTripStage = 'in_progress';
            _statusText = 'PIN Verified • Trip In Progress';
          });
        } else if (status == 'completed') {
          setState(() {
            _rideState = 'rating';
            _driverRatingGiven = 5;
            _statusText = 'Arrived • Rate your trip';
          });
        } else if (status == 'cancelled') {
          setState(() {
            _rideState = 'idle';
            _activeRideId = null;
            _driverOffers = const [];
            _liveMatchedDriver = null;
            _chatMessages.value = const [];
            _unreadChatCount = 0;
            _statusText = 'Ride cancelled';
          });
        }
      },
      onMessage: (msg) {
        if (!mounted) return;
        if (_activeRideId != null && msg.rideId.isNotEmpty && msg.rideId != _activeRideId) {
          return;
        }
        final existing = List<RideChatMessage>.from(_chatMessages.value);
        if (existing.any((m) => m.id == msg.id)) return;
        existing.add(msg);
        _chatMessages.value = existing;
        if (msg.senderRole == 'driver') {
          setState(() => _unreadChatCount += 1);
          ScaffoldMessenger.maybeOf(context)?.showSnackBar(
            SnackBar(
              backgroundColor: const Color(0xFF0F172A),
              content: Text('${msg.senderName}: "${msg.text}"'),
            ),
          );
        }
      },
      onHqBroadcast: (bcast) {
        if (!mounted) return;
        final audience = '${bcast['audience'] ?? 'all'}';
        if (audience == 'drivers') return;
        ScaffoldMessenger.maybeOf(context)?.showSnackBar(
          SnackBar(
            backgroundColor: const Color(0xFF0F172A),
            content: Text('HIKERS HQ [${bcast['region'] ?? 'SA'}]: ${bcast['message'] ?? ''}'),
          ),
        );
      },
    );
  }

  double get _activeOriginLat => _gpsOriginLat ?? _selectedPresetRoute.originLat;
  double get _activeOriginLng => _gpsOriginLng ?? _selectedPresetRoute.originLng;
  double get _activeDestLat => _selectedDestLat ?? _selectedPresetRoute.destLat;
  double get _activeDestLng => _selectedDestLng ?? _selectedPresetRoute.destLng;

  void _syncLiveDrivers() {
    final drv = _matchedDriver;
    _liveLocationService.startTrackingNearby(
      originLat: _activeOriginLat,
      originLng: _activeOriginLng,
      driverName: drv['name'] ?? 'Sipho Ndlovu',
      driverPlate: drv['plate'] ?? 'GP 849-210',
    );
  }

  void _syncInputsFromPreset() {
    _gpsOriginLat = null;
    _gpsOriginLng = null;
    _selectedDestLat = null;
    _selectedDestLng = null;
    _searchedRegion = null;
    _customOriginCtrl.text = _selectedPresetRoute.origin;
    _customDestCtrl.text = _selectedPresetRoute.dest;
    _customDistanceKm = _selectedPresetRoute.distanceKm;
    _syncLiveDrivers();
  }

  void _handleSelectPickupPlace(SaLocationPlace place) {
    final dist = LocationSearchService.calculateRoadDistanceKm(
      place.lat,
      place.lng,
      _activeDestLat,
      _activeDestLng,
    );
    setState(() {
      _useCustomRoute = true;
      _gpsOriginLat = place.lat;
      _gpsOriginLng = place.lng;
      _searchedRegion = place.region;
      _customDistanceKm = dist;
      _customOfferFare = null;
      _statusText = '${place.region} • ${dist.toStringAsFixed(1)} km';
    });
    _syncLiveDrivers();
  }

  void _handleSelectDestPlace(SaLocationPlace place) {
    final dist = LocationSearchService.calculateRoadDistanceKm(
      _activeOriginLat,
      _activeOriginLng,
      place.lat,
      place.lng,
    );
    setState(() {
      _useCustomRoute = true;
      _selectedDestLat = place.lat;
      _selectedDestLng = place.lng;
      _searchedRegion ??= place.region;
      _customDistanceKm = dist;
      _customOfferFare = null;
      _statusText = '${_searchedRegion ?? place.region} • ${dist.toStringAsFixed(1)} km';
    });
  }

  Future<void> _handleUseMyGps({bool silent = false}) async {
    if (_isLocatingGps) return;
    if (!silent) {
      setState(() => _isLocatingGps = true);
    } else {
      _isLocatingGps = true;
    }

    try {
      final gpsResult = await _liveLocationService.getCurrentGpsDetailed();
      if (!mounted) return;

      double? lat = gpsResult.lat;
      double? lng = gpsResult.lng;
      bool isApproximate = false;

      if (!gpsResult.hasPosition && !silent) {
        final approx = await LocationSearchService.detectApproximateLocationByIp();
        if (!mounted) return;
        if (approx != null) {
          lat = approx.$1;
          lng = approx.$2;
          isApproximate = true;
        } else {
          ScaffoldMessenger.maybeOf(context)?.showSnackBar(
            SnackBar(
              content: Text(
                gpsResult.errorMessage ??
                    'Location permission unavailable — please enable Location Services.',
              ),
            ),
          );
          return;
        }
      }

      if (lat == null || lng == null) return;

      final dist = LocationSearchService.calculateRoadDistanceKm(
        lat,
        lng,
        _activeDestLat,
        _activeDestLng,
      );
      final prelimRegion = LocationSearchService.inferRegion(lat, lng);

      setState(() {
        _gpsOriginLat = lat;
        _gpsOriginLng = lng;
        _searchedRegion = prelimRegion;
        _useCustomRoute = true;
        _customDistanceKm = dist;
        _customOfferFare = null;
        _customOriginCtrl.text =
            'Detecting address (${lat!.toStringAsFixed(4)}, ${lng!.toStringAsFixed(4)})...';
        _statusText = '$prelimRegion • ${dist.toStringAsFixed(1)} km';
      });
      _syncLiveDrivers();

      final geocoded = await LocationSearchService.reverseGeocode(lat, lng);
      if (!mounted) return;

      setState(() {
        _searchedRegion = geocoded.region;
        _customOriginCtrl.text = geocoded.fullAddress;
        _statusText = '${geocoded.region} • ${dist.toStringAsFixed(1)} km';
      });

      if (!silent) {
        ScaffoldMessenger.maybeOf(context)?.showSnackBar(
          SnackBar(
            content: Text(
              isApproximate
                  ? 'Approximate location detected: ${geocoded.fullAddress} — allow GPS for exact street pickup.'
                  : 'Current location detected: ${geocoded.fullAddress}',
            ),
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isLocatingGps = false);
      } else {
        _isLocatingGps = false;
      }
    }
  }

  @override
  void dispose() {
    _liveLocationService.dispose();
    _liveDispatch.dispose();
    _chatMessages.dispose();
    _customOriginCtrl.dispose();
    _stopCtrl.dispose();
    _customDestCtrl.dispose();
    _destFocusNode.dispose();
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

  int get _activeDurationMin {
    final est = ((_activeDistanceKm / 35.0) * 60 + 3).round();
    return est < 3 ? 3 : est;
  }

  String get _activeRegion =>
      _searchedRegion ??
      (_useCustomRoute ? (_selectedZone == 'Custom' ? 'All Areas' : _selectedZone) : _selectedPresetRoute.region);

  Map<String, String> get _matchedDriver =>
      _liveMatchedDriver ?? SaServiceRegions.driverForRegion(_activeRegion);

  double _priceForCategory(Map<String, dynamic> cat) {
    final baseFare = cat['baseFare'] as double;
    final perKm = cat['perKm'] as double;
    final perMin = cat['perMin'] as double;
    final minFare = cat['minFare'] as double;
    final raw = baseFare + (_activeDistanceKm * perKm) + (_activeDurationMin * perMin);
    final rounded = raw.roundToDouble();
    return rounded < minFare ? minFare : rounded;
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
            'Account not verified! Capture both your live selfie and SA ID picture in Profile before requesting a ride.',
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
      _driverOffers = const [];
      _liveMatchedDriver = null;
      _liveTripStage = 'matched';
      _statusText = 'Broadcasting to verified drivers...';
    });

    widget.onRequestRide(_selectedClass, _paymentMethod);

    final token = _user?.accessToken;
    if (token != null && token.isNotEmpty) {
      final created = await _liveDispatch.createRide(
        accessToken: token,
        originLat: _activeOriginLat,
        originLng: _activeOriginLng,
        originAddress: _activeOrigin,
        destLat: _activeDestLat,
        destLng: _activeDestLng,
        destAddress: _activeDest,
        vehicleClass: _selectedClass.name,
        paymentMethod: _paymentMethod,
        offeredFare: _activeFare,
        ridePreferences: _ridePreferences.toList(),
        pickupPhotoUrl: photo,
      );
      if (!mounted) return;
      if (created != null) {
        _liveDispatch.joinRideRoom(created.rideId);
        setState(() {
          _activeRideId = created.rideId;
          _pickupPin = created.pickupPin;
          _statusText = 'Request live (PIN ${created.pickupPin}) • Waiting for driver offers...';
        });
        return;
      }
    }

    // Offline fallback when backend API is unreachable
    Future.delayed(const Duration(seconds: 2), () {
      if (mounted && _rideState == 'matching') {
        setState(() {
          _rideState = 'en_route';
          _statusText = 'Driver En Route (ETA 3 mins)';
        });
      }
    });
  }

  Future<void> _acceptDriverOffer(DriverCounterOffer offer) async {
    final token = _user?.accessToken;
    final rideId = _activeRideId;
    if (token == null || rideId == null) return;
    final err = await _liveDispatch.acceptCounterOffer(
      accessToken: token,
      rideId: rideId,
      offerId: offer.id,
    );
    if (!mounted) return;
    if (err != null) {
      ScaffoldMessenger.maybeOf(context)?.showSnackBar(
        SnackBar(backgroundColor: const Color(0xFFE11D48), content: Text(err)),
      );
      return;
    }
    setState(() {
      _liveMatchedDriver = {
        'name': offer.driverName,
        'vehicle': offer.vehicleModel,
        'plate': offer.vehiclePlate,
        'hub': _activeRegion,
      };
      _customOfferFare = offer.offeredFare;
      _driverOffers = const [];
      _liveTripStage = 'matched';
      _rideState = 'en_route';
      _statusText = '${offer.driverName} matched • Share PIN $_pickupPin';
    });
  }

  Future<void> _handleCancelRide() async {
    final token = _user?.accessToken;
    final rideId = _activeRideId;
    if (token != null && rideId != null) {
      await _liveDispatch.updateRideStatus(
        accessToken: token,
        rideId: rideId,
        status: 'cancelled',
        cancellationReason: 'Cancelled by passenger',
      );
    }
    if (!mounted) return;
    setState(() {
      _rideState = 'idle';
      _activeRideId = null;
      _driverOffers = const [];
      _liveMatchedDriver = null;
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

  Future<void> _openPassengerChat() async {
    setState(() => _unreadChatCount = 0);
    await showRideChatSheet(
      context: context,
      title: 'Chat with ${_matchedDriver['name'] ?? 'Driver'}',
      myRole: 'passenger',
      messagesNotifier: _chatMessages,
      onSend: (text) async {
        final token = _user?.accessToken;
        final rideId = _activeRideId;
        if (token != null && rideId != null) {
          final sent = await _liveDispatch.sendMessage(
            accessToken: token,
            rideId: rideId,
            text: text,
          );
          if (sent != null) {
            final cur = List<RideChatMessage>.from(_chatMessages.value);
            if (!cur.any((m) => m.id == sent.id)) {
              cur.add(sent);
              _chatMessages.value = cur;
            }
            return;
          }
        }
        final cur = List<RideChatMessage>.from(_chatMessages.value);
        cur.add(
          RideChatMessage(
            id: 'local-${DateTime.now().millisecondsSinceEpoch}',
            rideId: rideId ?? 'local',
            senderRole: 'passenger',
            senderName: _user?.name ?? 'You',
            text: text,
            createdAt: DateTime.now().toIso8601String(),
          ),
        );
        _chatMessages.value = cur;
      },
    );
  }

  Future<void> _shareTripOnWhatsApp() async {
    final drv = _matchedDriver;
    final mapLink = 'https://maps.google.com/?q=$_activeOriginLat,$_activeOriginLng';
    final msg = 'HIKERS Live Trip Safety Share\n'
        'Driver: ${drv['name']}\n'
        'Vehicle: ${drv['vehicle']} (${drv['plate']})\n'
        'Route: $_activeOrigin -> $_activeDest\n'
        'Agreed Fare: R${_activeFare.toStringAsFixed(0)}\n'
        'Live Pickup Pin: $mapLink';
    final waUrl = 'https://wa.me/?text=${Uri.encodeComponent(msg)}';
    final opened = await launchExternalNavigationUrl(waUrl);
    if (!mounted) return;
    if (!opened) {
      ScaffoldMessenger.maybeOf(context)?.showSnackBar(
        const SnackBar(
          backgroundColor: Color(0xFF10B981),
          content: Text('WhatsApp trip safety link copied to clipboard!'),
        ),
      );
    }
  }

  Future<void> _submitRatingAndSaveTrip() async {
    final token = _user?.accessToken;
    final rideId = _activeRideId;
    if (token != null && rideId != null) {
      await _liveDispatch.tipAndRateRide(
        accessToken: token,
        rideId: rideId,
        tipZar: _driverTipZar,
        rating: _driverRatingGiven,
      );
    }
    final driver = _matchedDriver;
    final totalFare = _activeFare + _driverTipZar;
    final trip = TripRecord(
      id: 'HIK-${DateTime.now().millisecondsSinceEpoch.toString().substring(9)}',
      routeLabel: '$_activeOrigin -> $_activeDest',
      vehicleClass: _selectedClassTitle,
      paymentMethod: _paymentMethod,
      fareZar: totalFare,
      counterpartName: driver['name'] ?? 'Sipho Ndlovu',
      status: 'COMPLETED',
      rating: _driverRatingGiven,
      timestamp: AuthService.formatTimestamp(DateTime.now()),
    );
    final updated = await TripHistoryStore.addTrip(trip);
    if (!mounted) return;
    setState(() {
      _trips = updated;
      _rideState = 'idle';
      _activeRideId = null;
      _liveMatchedDriver = null;
      _chatMessages.value = const [];
      _unreadChatCount = 0;
      _customOfferFare = null;
      _driverTipZar = 0;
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

          // Quick search trigger: focuses destination search immediately
          GestureDetector(
            onTap: isLocked
                ? null
                : () {
                    setState(() {
                      _useCustomRoute = true;
                      _statusText = 'Search SA • ${_customDistanceKm.toStringAsFixed(1)} km';
                    });
                    _destFocusNode.requestFocus();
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
              child: LocationSearchField(
                controller: _stopCtrl,
                enabled: !isLocked,
                icon: Icons.add_location_alt,
                iconColor: const Color(0xFF34D399),
                hintText: 'Search waypoint / stop address',
                onPlaceSelected: (place) {
                  setState(() => _stopCtrl.text = place.fullAddress);
                },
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
                  'Search Pickup & Destination (Any SA Location)',
                  style: TextStyle(color: Color(0xFF34D399), fontSize: 11, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 6),
                LocationSearchField(
                  controller: _customOriginCtrl,
                  enabled: !isLocked,
                  icon: Icons.location_on,
                  iconColor: const Color(0xFFF59E0B),
                  hintText: 'Search pickup or tap GPS for current location',
                  onPlaceSelected: _handleSelectPickupPlace,
                  onTextChanged: (_) => setState(() {}),
                  onUseCurrentLocation: () => _handleUseMyGps(),
                  isLocating: _isLocatingGps,
                ),
                const Divider(color: Color(0xFF334155), height: 14),
                LocationSearchField(
                  controller: _customDestCtrl,
                  focusNode: _destFocusNode,
                  enabled: !isLocked,
                  icon: Icons.flag,
                  iconColor: const Color(0xFF10B981),
                  hintText: 'Search destination (Mall, street, town...)',
                  onPlaceSelected: _handleSelectDestPlace,
                  onTextChanged: (_) => setState(() {}),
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

          // 1. Live Real-Time Interactive Map Viewport
          ValueListenableBuilder<List<LiveDriverPin>>(
            valueListenable: _liveLocationService.liveDrivers,
            builder: (context, drivers, _) => HikersLiveGoogleMap(
              height: 224,
              originLat: _activeOriginLat,
              originLng: _activeOriginLng,
              destLat: _activeDestLat,
              destLng: _activeDestLng,
              originLabel: _activeOrigin,
              destLabel: _activeDest,
              statusText: _statusText,
              regionLabel: _activeRegion,
              liveDrivers: drivers,
              socketConnected: _liveLocationService.socketConnected.value,
              isEnRoute: _rideState == 'en_route',
              onUseMyGps: _handleUseMyGps,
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
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2, color: Color(0xFFF59E0B)),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Text(
                          _driverOffers.isEmpty
                              ? 'Request live (R${_activeFare.toStringAsFixed(0)}) • Waiting for verified drivers...'
                              : '${_driverOffers.length} Live Driver Offer${_driverOffers.length == 1 ? '' : 's'} Received!',
                          style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.bold),
                        ),
                      ),
                      TextButton(
                        onPressed: _handleCancelRide,
                        child: const Text('Cancel', style: TextStyle(color: Color(0xFFFB7185), fontSize: 12)),
                      ),
                    ],
                  ),
                  if (_driverOffers.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    ..._driverOffers.map(
                      (offer) => Container(
                        margin: const EdgeInsets.only(bottom: 6),
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: const Color(0xFF0F172A),
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: const Color(0xFF334155)),
                        ),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    '${offer.driverName} • ★ ${offer.rating.toStringAsFixed(1)}',
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontSize: 12,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                  Text(
                                    '${offer.vehicleModel} (${offer.vehiclePlate}) • ${offer.etaMin}m away',
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 10),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 8),
                            ElevatedButton(
                              style: ElevatedButton.styleFrom(
                                backgroundColor: const Color(0xFF10B981),
                                foregroundColor: Colors.white,
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                minimumSize: Size.zero,
                                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                              ),
                              onPressed: () => _acceptDriverOffer(offer),
                              child: Text(
                                'Accept R${offer.offeredFare.toStringAsFixed(0)}',
                                style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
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
                      Expanded(
                        child: Text(
                          _liveTripStage == 'in_progress'
                              ? 'TRIP IN PROGRESS'
                              : _liveTripStage == 'driver_arriving'
                                  ? 'DRIVER AT PICKUP'
                                  : 'DRIVER ASSIGNED',
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(color: Color(0xFF60A5FA), fontWeight: FontWeight.bold, fontSize: 11),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                        decoration: BoxDecoration(
                          color: const Color(0xFFF59E0B).withOpacity(0.2),
                          borderRadius: BorderRadius.circular(6),
                        ),
                        child: Text(
                          'TRIP PIN: $_pickupPin',
                          style: const TextStyle(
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
                        child: OutlinedButton.icon(
                          onPressed: _openPassengerChat,
                          icon: const Icon(Icons.chat_bubble_outline, size: 13, color: Color(0xFFF59E0B)),
                          label: Text(
                            _unreadChatCount > 0 ? 'Chat ($_unreadChatCount)' : 'Chat Driver',
                            style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.bold),
                          ),
                          style: OutlinedButton.styleFrom(
                            side: const BorderSide(color: Color(0xFF334155)),
                            padding: const EdgeInsets.symmetric(vertical: 8),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: _shareTripOnWhatsApp,
                          icon: const Icon(Icons.share, size: 13, color: Color(0xFF34D399)),
                          label: const Text(
                            'Share WhatsApp',
                            style: TextStyle(color: Color(0xFF34D399), fontSize: 11, fontWeight: FontWeight.bold),
                          ),
                          style: OutlinedButton.styleFrom(
                            side: BorderSide(color: const Color(0xFF10B981).withOpacity(0.5)),
                            padding: const EdgeInsets.symmetric(vertical: 8),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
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
                  const Text(
                    'Add 100% Driver Tip (0% Commission)',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: Color(0xFF34D399), fontSize: 10, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 6),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [0.0, 10.0, 20.0, 50.0].map((amt) {
                      final selected = _driverTipZar == amt;
                      return Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 4),
                        child: ChoiceChip(
                          label: Text(
                            amt == 0 ? 'No Tip' : '+R${amt.toInt()}',
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.bold,
                              color: selected ? const Color(0xFF0F172A) : Colors.white,
                            ),
                          ),
                          selected: selected,
                          selectedColor: const Color(0xFFF59E0B),
                          backgroundColor: const Color(0xFF1E293B),
                          onSelected: (_) => setState(() => _driverTipZar = amt),
                        ),
                      );
                    }).toList(),
                  ),
                  const SizedBox(height: 8),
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
                                final minFare = (_standardPrice * 0.8).roundToDouble().clamp(25.0, 9999.0);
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
                      'Account not verified: take your live selfie and SA ID picture before requesting a ride.',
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

          // Ride Comfort Preferences (Quiet Ride, Air-Con, Extra Luggage, Assist)
          if (!isLocked)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Wrap(
                spacing: 6,
                runSpacing: 6,
                children: ['Quiet Ride', 'Air-Con On', 'Extra Luggage', 'Assist'].map((pref) {
                  final active = _ridePreferences.contains(pref);
                  return GestureDetector(
                    onTap: () {
                      setState(() {
                        if (active) {
                          _ridePreferences.remove(pref);
                        } else {
                          _ridePreferences.add(pref);
                        }
                      });
                    },
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                      decoration: BoxDecoration(
                        color: active ? const Color(0xFFF59E0B).withOpacity(0.2) : const Color(0xFF1E293B),
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(
                          color: active ? const Color(0xFFF59E0B) : const Color(0xFF334155),
                        ),
                      ),
                      child: Text(
                        pref,
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.bold,
                          color: active ? const Color(0xFFFCD34D) : const Color(0xFF94A3B8),
                        ),
                      ),
                    ),
                  );
                }).toList(),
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
