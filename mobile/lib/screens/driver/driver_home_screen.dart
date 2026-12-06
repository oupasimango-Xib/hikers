import 'package:flutter/material.dart';
import '../../services/auth_service.dart';
import '../../services/external_nav_launcher.dart';
import '../../services/live_dispatch_service.dart';
import '../../services/live_location_service.dart';
import '../../services/location_search_service.dart';
import '../../services/photo_picker.dart';
import '../../widgets/hikers_live_google_map.dart';
import '../../widgets/hikers_text_input.dart';
import '../../widgets/photo_verification_modal.dart';
import '../../widgets/ride_chat_sheet.dart';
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

  int _activeTab = 0; // 0 = Dispatch, 1 = Trips & Earnings, 2 = Profile & Docs
  String _selectedZone = 'All Areas';
  int _dispatchIdx = 0;
  bool _isOnline = false;
  bool _hasIncomingRequest = false;
  String _tripStage = 'idle'; // 'idle' | 'arriving' | 'in_progress'
  bool _isCheckingApproval = false;
  double _todayEarnings = 620.00;
  double _offeredFare = 74.00;
  int _completedTrips = 5;
  List<TripRecord> _trips = [];
  final LiveLocationService _liveLocationService = LiveLocationService();
  final LiveDispatchService _liveDispatch = LiveDispatchService();
  double? _driverGpsLat;
  double? _driverGpsLng;
  String? _driverGpsLabel;
  bool _isLocatingDriver = false;
  LiveRideRequest? _liveIncomingRequest;
  String? _activeLiveRideId;
  bool _counterOfferSent = false;
  String _activePassengerName = 'Naledi Sithole';
  String? _activePickupPhotoUrl;
  bool _arrivedNotified = false;
  final ValueNotifier<List<RideChatMessage>> _chatMessages =
      ValueNotifier<List<RideChatMessage>>(const []);
  int _unreadChatCount = 0;

  bool get _isVerified => (_driver?.verificationStatus ?? 'verified') == 'verified';

  SaRouteOption get _activeDispatchRoute {
    final zoneRoutes = SaServiceRegions.routesForZone(_selectedZone);
    return zoneRoutes[_dispatchIdx % zoneRoutes.length];
  }

  double get _baseDispatchFare => (_activeDispatchRoute.fareMultiplier * 48.0).roundToDouble();

  @override
  void initState() {
    super.initState();
    _authService = widget.authService ?? AuthService();
    _driver = widget.currentUser;
    if ((_driver?.vehiclePlate ?? '').toUpperCase().startsWith('LP')) {
      _selectedZone = 'Limpopo';
    }
    _offeredFare = _baseDispatchFare;
    _isOnline = _isVerified;
    _loadTrips();
    if (_isOnline) {
      _startGpsBroadcast();
    }
    _connectDriverDispatch();
    _detectDriverLocation(silent: true);
  }

  Future<void> _connectDriverDispatch() async {
    final drvId = _driver?.id ?? 'seed-driver-sipho';
    _liveDispatch.connectForDriver(
      driverId: drvId,
      onNewRequest: (req) {
        if (!mounted || !_isOnline || _tripStage != 'idle') return;
        setState(() {
          _liveIncomingRequest = req;
          _activePassengerName = req.passengerName;
          _activePickupPhotoUrl = req.pickupPhotoUrl;
          _offeredFare = req.fare;
          _counterOfferSent = false;
          _hasIncomingRequest = true;
        });
      },
      onRideTaken: (takenRideId) {
        if (!mounted) return;
        if (_liveIncomingRequest?.rideId == takenRideId && _activeLiveRideId != takenRideId) {
          setState(() {
            _liveIncomingRequest = null;
            _hasIncomingRequest = false;
            _counterOfferSent = false;
          });
        }
      },
      onMatched: (matched) {
        if (!mounted) return;
        final matchedId = '${matched['rideId'] ?? _liveIncomingRequest?.rideId ?? ''}';
        if (matchedId.isNotEmpty) {
          _liveDispatch.joinRideRoom(matchedId);
        }
        setState(() {
          _activeLiveRideId = matchedId.isNotEmpty ? matchedId : null;
          _activePassengerName = '${matched['passengerName'] ?? _activePassengerName}';
          final agreed = double.tryParse('${matched['fare'] ?? ''}');
          if (agreed != null && agreed > 0) _offeredFare = agreed;
          _hasIncomingRequest = false;
          _counterOfferSent = false;
          _arrivedNotified = false;
          _tripStage = 'arriving';
        });
        ScaffoldMessenger.maybeOf(context)?.showSnackBar(
          SnackBar(
            backgroundColor: const Color(0xFF10B981),
            content: Text(
              'Passenger accepted your R${_offeredFare.toStringAsFixed(0)} offer! Head to pickup.',
            ),
          ),
        );
      },
      onStatusChanged: (payload) {
        if (!mounted) return;
        final status = '${payload['status'] ?? ''}';
        if (status == 'cancelled' && payload['id'] == _activeLiveRideId) {
          setState(() {
            _tripStage = 'idle';
            _activeLiveRideId = null;
            _liveIncomingRequest = null;
            _arrivedNotified = false;
            _chatMessages.value = const [];
            _unreadChatCount = 0;
          });
          ScaffoldMessenger.maybeOf(context)?.showSnackBar(
            const SnackBar(
              backgroundColor: Color(0xFFE11D48),
              content: Text('Passenger cancelled the active ride.'),
            ),
          );
        }
      },
      onMessage: (msg) {
        if (!mounted) return;
        if (_activeLiveRideId != null && msg.rideId.isNotEmpty && msg.rideId != _activeLiveRideId) {
          return;
        }
        final existing = List<RideChatMessage>.from(_chatMessages.value);
        if (existing.any((m) => m.id == msg.id)) return;
        existing.add(msg);
        _chatMessages.value = existing;
        if (msg.senderRole == 'passenger') {
          setState(() => _unreadChatCount += 1);
          ScaffoldMessenger.maybeOf(context)?.showSnackBar(
            SnackBar(
              backgroundColor: const Color(0xFF0F172A),
              content: Text('${msg.senderName}: "${msg.text}"'),
            ),
          );
        }
      },
      onTipReceived: (tipZar, rating, passengerName) {
        if (!mounted) return;
        setState(() {
          if (tipZar > 0) _todayEarnings += tipZar;
        });
        ScaffoldMessenger.maybeOf(context)?.showSnackBar(
          SnackBar(
            backgroundColor: const Color(0xFF10B981),
            content: Text(
              tipZar > 0
                  ? '$passengerName rated you $rating/5 and tipped +R${tipZar.toStringAsFixed(0)} (100% yours)!'
                  : '$passengerName rated your trip $rating/5!',
            ),
          ),
        );
      },
      onHqBroadcast: (bcast) {
        if (!mounted) return;
        final audience = '${bcast['audience'] ?? 'all'}';
        if (audience == 'passengers') return;
        ScaffoldMessenger.maybeOf(context)?.showSnackBar(
          SnackBar(
            backgroundColor: const Color(0xFFF59E0B),
            content: Text(
              'HQ [${bcast['region'] ?? 'SA'}]: ${bcast['message'] ?? ''}',
              style: const TextStyle(color: Color(0xFF0F172A), fontWeight: FontWeight.bold),
            ),
          ),
        );
      },
      onVerificationChanged: (payload) {
        if (!mounted) return;
        _refreshApprovalStatus();
        final nextStatus = '${payload['verificationStatus'] ?? payload['status'] ?? ''}';
        ScaffoldMessenger.maybeOf(context)?.showSnackBar(
          SnackBar(
            backgroundColor: nextStatus == 'verified' ? const Color(0xFF10B981) : const Color(0xFFE11D48),
            content: Text(
              nextStatus == 'verified'
                  ? 'Admin approved your driver account! You are now unlocked for live dispatch.'
                  : 'Admin updated your account status to ${nextStatus.toUpperCase()}.',
            ),
          ),
        );
      },
    );

    final token = _driver?.accessToken;
    if (token != null && token.isNotEmpty && _tripStage == 'idle') {
      final pending = await _liveDispatch.fetchPendingRides(token);
      if (mounted && pending.isNotEmpty && !_hasIncomingRequest && _tripStage == 'idle') {
        final first = pending.first;
        setState(() {
          _liveIncomingRequest = first;
          _activePassengerName = first.passengerName;
          _activePickupPhotoUrl = first.pickupPhotoUrl;
          _offeredFare = first.fare;
          _counterOfferSent = false;
          _hasIncomingRequest = true;
        });
      }
    }
  }

  Future<void> _detectDriverLocation({bool silent = false}) async {
    if (_isLocatingDriver) return;
    _isLocatingDriver = true;
    try {
      final fix = await _liveLocationService.getCurrentGpsDetailed();
      if (!mounted) return;
      double? lat = fix.lat;
      double? lng = fix.lng;
      bool approx = false;
      if (!fix.hasPosition && !silent) {
        final ipPos = await LocationSearchService.detectApproximateLocationByIp();
        if (!mounted) return;
        if (ipPos != null) {
          lat = ipPos.$1;
          lng = ipPos.$2;
          approx = true;
        } else {
          ScaffoldMessenger.maybeOf(context)?.showSnackBar(
            SnackBar(
              content: Text(
                fix.errorMessage ?? 'Unable to detect driver GPS location.',
              ),
            ),
          );
          return;
        }
      }
      if (lat == null || lng == null) return;
      final geocoded = await LocationSearchService.reverseGeocode(lat, lng);
      if (!mounted) return;
      setState(() {
        _driverGpsLat = lat;
        _driverGpsLng = lng;
        _driverGpsLabel = geocoded.fullAddress;
      });
      if (_isOnline) {
        _startGpsBroadcast();
      }
      if (!silent) {
        ScaffoldMessenger.maybeOf(context)?.showSnackBar(
          SnackBar(
            content: Text(
              approx
                  ? 'Approximate driver area: ${geocoded.fullAddress} — enable GPS for exact tracking.'
                  : 'Driver GPS locked: ${geocoded.fullAddress}',
            ),
          ),
        );
      }
    } finally {
      _isLocatingDriver = false;
    }
  }

  void _startGpsBroadcast() {
    _liveLocationService.startDriverBroadcast(
      driverId: _driver?.id ?? 'seed-driver-sipho',
      driverName: _driver?.name ?? 'Sipho Ndlovu',
      vehiclePlate: _driver?.vehiclePlate ?? 'GP 849-210',
      initialLat: _driverGpsLat ?? _activeDispatchRoute.originLat,
      initialLng: _driverGpsLng ?? _activeDispatchRoute.originLng,
    );
  }

  @override
  void dispose() {
    _liveLocationService.dispose();
    _liveDispatch.dispose();
    _chatMessages.dispose();
    super.dispose();
  }

  Future<void> _loadTrips() async {
    final loaded = await TripHistoryStore.loadTrips();
    if (!mounted) return;
    setState(() => _trips = loaded);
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

  Future<void> _acceptRide() async {
    final liveReq = _liveIncomingRequest;
    final token = _driver?.accessToken;
    if (liveReq != null && token != null && token.isNotEmpty) {
      final err = await _liveDispatch.acceptRide(token, liveReq.rideId);
      if (!mounted) return;
      if (err != null) {
        ScaffoldMessenger.maybeOf(context)?.showSnackBar(
          SnackBar(backgroundColor: const Color(0xFFE11D48), content: Text(err)),
        );
        return;
      }
      _activeLiveRideId = liveReq.rideId;
      _liveDispatch.joinRideRoom(liveReq.rideId);
    }
    setState(() {
      _hasIncomingRequest = false;
      _counterOfferSent = false;
      _arrivedNotified = false;
      _chatMessages.value = const [];
      _unreadChatCount = 0;
      _tripStage = 'arriving';
    });
    ScaffoldMessenger.maybeOf(context)?.showSnackBar(
      const SnackBar(
        backgroundColor: Color(0xFF10B981),
        content: Text('Ride Accepted! Routing navigation to passenger...'),
      ),
    );
  }

  Future<void> _sendCounterOffer() async {
    final liveReq = _liveIncomingRequest;
    final token = _driver?.accessToken;
    if (liveReq == null || token == null || token.isEmpty) {
      setState(() => _offeredFare += 10);
      ScaffoldMessenger.maybeOf(context)?.showSnackBar(
        SnackBar(
          backgroundColor: const Color(0xFFF59E0B),
          content: Text('Counter-offer updated to R${_offeredFare.toStringAsFixed(0)}'),
        ),
      );
      return;
    }

    final err = await _liveDispatch.submitCounterOffer(
      accessToken: token,
      rideId: liveReq.rideId,
      offeredFare: _offeredFare,
      etaMin: 4,
    );
    if (!mounted) return;
    if (err != null) {
      ScaffoldMessenger.maybeOf(context)?.showSnackBar(
        SnackBar(backgroundColor: const Color(0xFFE11D48), content: Text(err)),
      );
      return;
    }
    setState(() => _counterOfferSent = true);
    ScaffoldMessenger.maybeOf(context)?.showSnackBar(
      SnackBar(
        backgroundColor: const Color(0xFFF59E0B),
        content: Text(
          'Counter-offer R${_offeredFare.toStringAsFixed(0)} sent to ${liveReq.passengerName}! Waiting for acceptance...',
        ),
      ),
    );
  }

  Future<void> _notifyArrivedAtPickup() async {
    final liveRideId = _activeLiveRideId;
    final token = _driver?.accessToken;
    if (liveRideId != null && token != null && token.isNotEmpty) {
      await _liveDispatch.updateRideStatus(
        accessToken: token,
        rideId: liveRideId,
        status: 'driver_arriving',
      );
    }
    if (!mounted) return;
    setState(() => _arrivedNotified = true);
    ScaffoldMessenger.maybeOf(context)?.showSnackBar(
      SnackBar(
        backgroundColor: const Color(0xFF2563EB),
        content: Text('Notified $_activePassengerName that you have arrived outside!'),
      ),
    );
  }

  Future<void> _openDriverChat() async {
    setState(() => _unreadChatCount = 0);
    await showRideChatSheet(
      context: context,
      title: 'Chat with $_activePassengerName',
      myRole: 'driver',
      messagesNotifier: _chatMessages,
      onSend: (text) async {
        final token = _driver?.accessToken;
        final rideId = _activeLiveRideId;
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
            senderRole: 'driver',
            senderName: _driver?.name ?? 'Driver',
            text: text,
            createdAt: DateTime.now().toIso8601String(),
          ),
        );
        _chatMessages.value = cur;
      },
    );
  }

  Future<void> _promptPinAndStartTrip() async {
    final liveRideId = _activeLiveRideId;
    final token = _driver?.accessToken;

    if (liveRideId == null || token == null || token.isEmpty) {
      setState(() => _tripStage = 'in_progress');
      return;
    }

    final pinCtrl = TextEditingController();
    final enteredPin = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF0F172A),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: const Text(
          'Verify 4-Digit Pickup PIN',
          style: TextStyle(color: Colors.white, fontSize: 15, fontWeight: FontWeight.bold),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              'Ask $_activePassengerName for their 4-digit HIKERS Trip PIN before starting.',
              style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 12),
            ),
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              decoration: BoxDecoration(
                color: const Color(0xFF1E293B),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: const Color(0xFF334155)),
              ),
              child: HikersTextInput(
                controller: pinCtrl,
                keyboardType: TextInputType.number,
                hintText: 'Enter 4-digit PIN (e.g. 4829)',
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 16,
                  fontWeight: FontWeight.bold,
                  fontFamily: 'monospace',
                ),
                hintStyle: const TextStyle(color: Color(0xFF64748B), fontSize: 12),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Cancel', style: TextStyle(color: Color(0xFF94A3B8))),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFF10B981),
              foregroundColor: Colors.white,
            ),
            onPressed: () => Navigator.of(ctx).pop(pinCtrl.text.trim()),
            child: const Text('Verify & Start'),
          ),
        ],
      ),
    );
    pinCtrl.dispose();

    if (enteredPin == null || enteredPin.isEmpty || !mounted) return;
    final err = await _liveDispatch.updateRideStatus(
      accessToken: token,
      rideId: liveRideId,
      status: 'in_progress',
      pickupPin: enteredPin,
    );
    if (!mounted) return;
    if (err != null) {
      ScaffoldMessenger.maybeOf(context)?.showSnackBar(
        SnackBar(backgroundColor: const Color(0xFFE11D48), content: Text(err)),
      );
      return;
    }
    setState(() => _tripStage = 'in_progress');
    ScaffoldMessenger.maybeOf(context)?.showSnackBar(
      const SnackBar(
        backgroundColor: Color(0xFF10B981),
        content: Text('Pickup PIN verified! Trip is now in progress.'),
      ),
    );
  }

  Future<void> _openTurnByTurnNavigation() async {
    final isPickupLeg = _tripStage == 'arriving';
    final targetLat = isPickupLeg
        ? (_liveIncomingRequest?.originLat ?? _activeDispatchRoute.originLat)
        : (_liveIncomingRequest?.destLat ?? _activeDispatchRoute.destLat);
    final targetLng = isPickupLeg
        ? (_liveIncomingRequest?.originLng ?? _activeDispatchRoute.originLng)
        : (_liveIncomingRequest?.destLng ?? _activeDispatchRoute.destLng);
    final url =
        'https://www.google.com/maps/dir/?api=1&destination=$targetLat,$targetLng&travelmode=driving';
    final opened = await launchExternalNavigationUrl(url);
    if (!mounted) return;
    if (!opened) {
      ScaffoldMessenger.maybeOf(context)?.showSnackBar(
        SnackBar(
          content: Text('Google Maps route link copied: $url'),
        ),
      );
    }
  }

  void _declineRide() {
    setState(() {
      _hasIncomingRequest = false;
      _liveIncomingRequest = null;
      _counterOfferSent = false;
      _dispatchIdx += 1;
      _offeredFare = _baseDispatchFare;
    });
  }

  Future<void> _completeTrip() async {
    final liveRideId = _activeLiveRideId;
    final token = _driver?.accessToken;
    if (liveRideId != null && token != null && token.isNotEmpty) {
      await _liveDispatch.updateRideStatus(
        accessToken: token,
        rideId: liveRideId,
        status: 'completed',
      );
    }
    final earned = _offeredFare;
    final routeText = _liveIncomingRequest != null
        ? '${_liveIncomingRequest!.originAddress} -> ${_liveIncomingRequest!.destAddress}'
        : '${_activeDispatchRoute.origin} -> ${_activeDispatchRoute.dest}';
    final trip = TripRecord(
      id: 'HIK-${DateTime.now().millisecondsSinceEpoch.toString().substring(9)}',
      routeLabel: routeText,
      vehicleClass: (_driver?.vehicleClass ?? 'standard').toUpperCase(),
      paymentMethod: _liveIncomingRequest?.paymentMethod ?? 'cash',
      fareZar: earned,
      counterpartName: _activePassengerName,
      status: 'COMPLETED',
      rating: 5,
      timestamp: AuthService.formatTimestamp(DateTime.now()),
    );
    final updated = await TripHistoryStore.addTrip(trip);
    if (!mounted) return;

    setState(() {
      _trips = updated;
      _tripStage = 'idle';
      _activeLiveRideId = null;
      _liveIncomingRequest = null;
      _todayEarnings += earned;
      _completedTrips += 1;
      _dispatchIdx += 1;
      _offeredFare = _baseDispatchFare;
    });
    ScaffoldMessenger.maybeOf(context)?.showSnackBar(
      SnackBar(
        backgroundColor: const Color(0xFF10B981),
        content: Text('Trip Completed! R${earned.toStringAsFixed(2)} received (100% yours • 0% comm).'),
      ),
    );
  }

  Future<void> _selectSubscriptionPlan(String planKey, double feeZar) async {
    if (_driver == null) return;
    final updated = await _authService.updateProfile(
      current: _driver!,
      subscriptionPlan: planKey,
      subscriptionFeeZar: feeZar,
    );
    if (!mounted) return;
    setState(() => _driver = updated);
    ScaffoldMessenger.maybeOf(context)?.showSnackBar(
      SnackBar(
        backgroundColor: const Color(0xFFF59E0B),
        content: Text('Switched to ${updated.subscriptionPlanLabel} — Keep 100% of rides!'),
      ),
    );
  }

  Future<void> _selectVehicleProgram(String vehiclePlanType, {int? kmPackage}) async {
    if (_driver == null) return;
    final updated = await _authService.updateProfile(
      current: _driver!,
      vehiclePlanType: vehiclePlanType,
      monthlyKmPackage: kmPackage,
    );
    if (!mounted) return;
    setState(() => _driver = updated);
  }

  Future<void> _capturePhoto(String kind) async {
    if (_driver == null) return;
    final title = kind == 'selfie'
        ? 'Driver Selfie Verification'
        : kind == 'vehicle'
            ? 'Vehicle & Number Plate Photo'
            : 'SA ID / PrDP Document Photo';
    final subtitle = kind == 'selfie'
        ? 'Center your face clearly inside the camera frame.'
        : kind == 'vehicle'
            ? 'Take a clear picture of your vehicle and registration plate.'
            : 'Take a clear picture of your South African ID or PrDP card.';

    final existing = kind == 'selfie'
        ? _driver!.profilePhotoUrl
        : kind == 'vehicle'
            ? _driver!.vehiclePhotoUrl
            : _driver!.idDocumentPhotoUrl;

    final captured = await showPhotoVerificationModal(
      context,
      title: title,
      subtitle: subtitle,
      kind: kind,
      existingPhoto: existing,
    );
    if (captured == null || !mounted) return;

    final updated = await _authService.updateProfile(
      current: _driver!,
      profilePhotoUrl: kind == 'selfie' ? captured : null,
      idDocumentPhotoUrl: kind == 'id' ? captured : null,
      vehiclePhotoUrl: kind == 'vehicle' ? captured : null,
      photoVerified: kind == 'selfie' ? true : null,
    );
    if (!mounted) return;
    setState(() => _driver = updated);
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
      headerLabel: 'HIKERS Driver Partner',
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
                        if (_driver?.profilePhotoUrl != null && _driver!.profilePhotoUrl!.isNotEmpty)
                          VerificationPhotoThumbnail(
                            dataUrl: _driver!.profilePhotoUrl,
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
                          style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 11),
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
            ),

            // Body Tab View
            Expanded(
              child: _activeTab == 0
                  ? _buildDispatchTab()
                  : _activeTab == 1
                      ? _buildEarningsTab()
                      : _buildProfileTab(),
            ),

            // Bottom Navigation Bar
            Container(
              decoration: const BoxDecoration(
                color: Color(0xFF020617),
                border: Border(top: BorderSide(color: Color(0xFF1E293B))),
              ),
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Row(
                children: [
                  _buildNavItem(0, Icons.bolt, 'Dispatch'),
                  _buildNavItem(1, Icons.account_balance_wallet, 'Earnings'),
                  _buildNavItem(2, Icons.verified_user, 'Profile & Docs'),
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

  Widget _buildDispatchTab() {
    final vehicleSummary = _driver != null && _driver!.vehicleModel != null
        ? '${_driver!.vehicleMake ?? ''} ${_driver!.vehicleModel} (${_driver!.vehiclePlate ?? 'Pending Plate'})'
        : 'Toyota Corolla Quest (GP 849-210)';

    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Strict Enrolment Gate for Unverified / Pending / Rejected Drivers
          if (!_isVerified) ...[
            Container(
              padding: const EdgeInsets.all(14),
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
                        size: 20,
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
                        : 'For passenger safety, dispatch is locked until an Admin verifies your SA ID, Selfie, License, PrDP, and vehicle.',
                    style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 11),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'SA ID: ${_driver?.saIdNumber ?? 'N/A'}\n'
                    'DL: ${_driver?.licenseNumber ?? 'N/A'} • PrDP: ${_driver?.prdpNumber ?? 'N/A'}\n'
                    'Vehicle: $vehicleSummary',
                    style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: () => _capturePhoto('selfie'),
                          icon: const Icon(Icons.camera_alt, size: 14, color: Color(0xFFF59E0B)),
                          label: const Text(
                            'Selfie',
                            style: TextStyle(color: Color(0xFFF59E0B), fontSize: 11, fontWeight: FontWeight.bold),
                          ),
                          style: OutlinedButton.styleFrom(
                            side: const BorderSide(color: Color(0xFF334155)),
                            padding: const EdgeInsets.symmetric(vertical: 8),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: ElevatedButton.icon(
                          onPressed: _isCheckingApproval ? null : _refreshApprovalStatus,
                          icon: const Icon(Icons.refresh, size: 14),
                          label: Text(
                            _isCheckingApproval ? 'CHECKING' : 'CHECK STATUS',
                            style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w900),
                          ),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: const Color(0xFFF59E0B),
                            foregroundColor: const Color(0xFF0F172A),
                            padding: const EdgeInsets.symmetric(vertical: 8),
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
          ],

          // 1. Duty Toggle Card
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: const Color(0xFF1E293B),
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
                                      ? 'Receiving dispatch in $_selectedZone'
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
                  onPressed: _isVerified
                      ? () {
                          setState(() => _isOnline = !_isOnline);
                          if (_isOnline) {
                            _startGpsBroadcast();
                            _connectDriverDispatch();
                          }
                        }
                      : null,
                  child: Text(
                    _isOnline ? 'DUTY ON' : 'DUTY OFF',
                    style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 11),
                  ),
                ),
              ],
            ),
          ),

          const SizedBox(height: 10),

          // Pure-Subscription Plan Banner
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            decoration: BoxDecoration(
              color: (_driver?.subscriptionStatus ?? 'active') == 'past_due'
                  ? const Color(0xFFE11D48).withOpacity(0.14)
                  : const Color(0xFF10B981).withOpacity(0.12),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: (_driver?.subscriptionStatus ?? 'active') == 'past_due'
                    ? const Color(0xFFE11D48)
                    : const Color(0xFF10B981).withOpacity(0.4),
              ),
            ),
            child: Row(
              children: [
                Icon(
                  Icons.verified,
                  size: 16,
                  color: (_driver?.subscriptionStatus ?? 'active') == 'past_due'
                      ? const Color(0xFFFB7185)
                      : const Color(0xFF34D399),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'PURE SUBSCRIPTION: ${_driver?.subscriptionPlanLabel ?? 'Pro Monthly (R999/mo)'} • 0% Commission',
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.bold),
                  ),
                ),
              ],
            ),
          ),

          const SizedBox(height: 10),

          // Operating Zone Filter
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: SaServiceRegions.zones.map((zone) {
                final selected = _selectedZone == zone;
                return Padding(
                  padding: const EdgeInsets.only(right: 6),
                  child: GestureDetector(
                    onTap: () => setState(() {
                      _selectedZone = zone;
                      _dispatchIdx = 0;
                      _offeredFare = _baseDispatchFare;
                    }),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                      decoration: BoxDecoration(
                        color: selected ? const Color(0xFFF59E0B) : const Color(0xFF1E293B),
                        borderRadius: BorderRadius.circular(16),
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
              }).toList(),
            ),
          ),

          const SizedBox(height: 12),

          ValueListenableBuilder<List<LiveDriverPin>>(
            valueListenable: _liveLocationService.liveDrivers,
            builder: (context, drivers, _) => HikersLiveGoogleMap(
              height: 192,
              originLat: _liveIncomingRequest?.originLat ?? _driverGpsLat ?? _activeDispatchRoute.originLat,
              originLng: _liveIncomingRequest?.originLng ?? _driverGpsLng ?? _activeDispatchRoute.originLng,
              destLat: _liveIncomingRequest?.destLat ?? _activeDispatchRoute.destLat,
              destLng: _liveIncomingRequest?.destLng ?? _activeDispatchRoute.destLng,
              originLabel: _liveIncomingRequest?.originAddress ?? _driverGpsLabel ?? _activeDispatchRoute.origin,
              destLabel: _liveIncomingRequest?.destAddress ?? _activeDispatchRoute.dest,
              statusText: _tripStage != 'idle'
                  ? 'Active Route Navigation'
                  : _isOnline
                      ? 'Live GPS Broadcasting'
                      : 'GPS Standby (Offline)',
              regionLabel: 'Driver Live GPS • $_selectedZone',
              liveDrivers: drivers,
              socketConnected: _liveLocationService.socketConnected.value,
              isEnRoute: _tripStage != 'idle',
              onUseMyGps: () => _detectDriverLocation(),
            ),
          ),

          const SizedBox(height: 12),

          // 2. Earnings Card
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: const Color(0xFF1E293B).withOpacity(0.6),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xFF334155).withOpacity(0.6)),
            ),
            child: Column(
              children: [
                const Text("Today's Earnings", style: TextStyle(color: Color(0xFF94A3B8), fontSize: 11)),
                const SizedBox(height: 4),
                Text(
                  'R ${_todayEarnings.toStringAsFixed(2)}',
                  style: const TextStyle(
                    fontSize: 26,
                    fontWeight: FontWeight.w900,
                    color: Color(0xFFF59E0B),
                    fontFamily: 'monospace',
                  ),
                ),
                const SizedBox(height: 10),
                const Divider(color: Color(0xFF334155), height: 1),
                const SizedBox(height: 10),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceAround,
                  children: [
                    _buildStat('Trips', '$_completedTrips'),
                    _buildStat('Online', '4.1 hrs'),
                    _buildStat('Rating', '4.92 / 5'),
                  ],
                ),
              ],
            ),
          ),

          const SizedBox(height: 14),

          // 3. Incoming Dispatch Card (with Counter-Offer like inDrive!)
          if (_hasIncomingRequest)
            Container(
              margin: const EdgeInsets.only(bottom: 14),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: const Color(0xFFF59E0B).withOpacity(0.12),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: const Color(0xFFF59E0B), width: 2),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        _liveIncomingRequest != null ? 'LIVE PASSENGER REQUEST' : 'INCOMING DISPATCH',
                        style: const TextStyle(
                          color: Color(0xFFF59E0B),
                          fontWeight: FontWeight.w900,
                          fontSize: 12,
                        ),
                      ),
                      Text(
                        _counterOfferSent ? 'OFFER SENT' : 'LIVE',
                        style: TextStyle(
                          color: _counterOfferSent ? const Color(0xFF10B981) : const Color(0xFFFB7185),
                          fontWeight: FontWeight.w900,
                          fontFamily: 'monospace',
                          fontSize: 12,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'R ${_offeredFare.toStringAsFixed(2)}',
                    style: const TextStyle(
                      fontSize: 24,
                      fontWeight: FontWeight.w900,
                      color: Colors.white,
                      fontFamily: 'monospace',
                    ),
                  ),
                  Text(
                    _liveIncomingRequest != null
                        ? '${_liveIncomingRequest!.originAddress} -> ${_liveIncomingRequest!.destAddress} (${_liveIncomingRequest!.distanceKm.toStringAsFixed(1)} km)'
                        : '[${_activeDispatchRoute.region}] ${_activeDispatchRoute.label}',
                    style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 12),
                  ),
                  if (_liveIncomingRequest != null &&
                      _liveIncomingRequest!.ridePreferences.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 5,
                      runSpacing: 5,
                      children: _liveIncomingRequest!.ridePreferences
                          .map(
                            (p) => Container(
                              padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                              decoration: BoxDecoration(
                                color: const Color(0xFF0F172A),
                                borderRadius: BorderRadius.circular(10),
                                border: Border.all(color: const Color(0xFFF59E0B).withOpacity(0.5)),
                              ),
                              child: Text(
                                p,
                                style: const TextStyle(
                                  color: Color(0xFFFCD34D),
                                  fontSize: 9,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ),
                          )
                          .toList(),
                    ),
                  ],
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      VerificationPhotoThumbnail(
                        dataUrl: _activePickupPhotoUrl ?? buildVerifiedSnapshotDataUrl(kind: 'pickup'),
                        size: 42,
                        fallbackIcon: Icons.person,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Passenger: $_activePassengerName • Verified Account',
                              style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.bold),
                            ),
                            const Text(
                              'Live Pickup Picture Shared (Not Selfie) • Easy Pickup ID',
                              style: TextStyle(color: Color(0xFF34D399), fontSize: 10, fontWeight: FontWeight.w600),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        flex: 2,
                        child: ElevatedButton(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: const Color(0xFF10B981),
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(vertical: 11),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                          ),
                          onPressed: _acceptRide,
                          child: const Text(
                            'ACCEPT',
                            style: TextStyle(fontWeight: FontWeight.w900, fontSize: 12),
                          ),
                        ),
                      ),
                      const SizedBox(width: 6),
                      Expanded(
                        child: OutlinedButton(
                          style: OutlinedButton.styleFrom(
                            foregroundColor: const Color(0xFFF59E0B),
                            side: const BorderSide(color: Color(0xFFF59E0B)),
                            padding: const EdgeInsets.symmetric(vertical: 11),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                          ),
                          onPressed: () {
                            setState(() => _offeredFare += 10);
                          },
                          child: const Text(
                            '+R10',
                            style: TextStyle(fontWeight: FontWeight.bold, fontSize: 11),
                          ),
                        ),
                      ),
                      const SizedBox(width: 6),
                      Expanded(
                        child: OutlinedButton(
                          style: OutlinedButton.styleFrom(
                            foregroundColor: const Color(0xFF94A3B8),
                            side: const BorderSide(color: Color(0xFF334155)),
                            padding: const EdgeInsets.symmetric(vertical: 11),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                          ),
                          onPressed: _declineRide,
                          child: const Text(
                            'SKIP',
                            style: TextStyle(fontWeight: FontWeight.bold, fontSize: 11),
                          ),
                        ),
                      ),
                    ],
                  ),
                  if (_liveIncomingRequest != null) ...[
                    const SizedBox(height: 8),
                    OutlinedButton.icon(
                      icon: const Icon(Icons.local_offer, size: 14, color: Color(0xFFF59E0B)),
                      label: Text(
                        _counterOfferSent
                            ? 'RESEND COUNTER-OFFER • R${_offeredFare.toStringAsFixed(0)}'
                            : 'SEND COUNTER-OFFER • R${_offeredFare.toStringAsFixed(0)}',
                        style: const TextStyle(
                          color: Color(0xFFF59E0B),
                          fontWeight: FontWeight.bold,
                          fontSize: 11,
                        ),
                      ),
                      style: OutlinedButton.styleFrom(
                        side: const BorderSide(color: Color(0xFFF59E0B)),
                        padding: const EdgeInsets.symmetric(vertical: 9),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                      ),
                      onPressed: _sendCounterOffer,
                    ),
                  ],
                ],
              ),
            ),

          // 4. Active Trip Controls
          if (_tripStage != 'idle')
            Container(
              margin: const EdgeInsets.only(bottom: 14),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: const Color(0xFF3B82F6).withOpacity(0.12),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: const Color(0xFF3B82F6).withOpacity(0.4), width: 1.5),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        _tripStage == 'arriving' ? 'HEADING TO PICKUP' : 'TRIP IN PROGRESS',
                        style: const TextStyle(color: Color(0xFF60A5FA), fontWeight: FontWeight.w900, fontSize: 12),
                      ),
                      Text(
                        'R ${_offeredFare.toStringAsFixed(2)}',
                        style: const TextStyle(color: Color(0xFFF59E0B), fontWeight: FontWeight.bold, fontSize: 12),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      VerificationPhotoThumbnail(
                        dataUrl: _activePickupPhotoUrl ?? buildVerifiedSnapshotDataUrl(kind: 'pickup'),
                        size: 40,
                        fallbackIcon: Icons.person,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              '$_activePassengerName • ${_activeLiveRideId != null ? "Ask Passenger for 4-Digit PIN" : "Demo PIN: 4829"}',
                              style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.bold),
                            ),
                            const Text(
                              'Verify Passenger via Live Pickup Picture at Pickup',
                              style: TextStyle(color: Color(0xFF34D399), fontSize: 10, fontWeight: FontWeight.w600),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          icon: const Icon(Icons.chat_bubble_outline, size: 14, color: Color(0xFFF59E0B)),
                          label: Text(
                            _unreadChatCount > 0 ? 'CHAT ($_unreadChatCount)' : 'CHAT PASSENGER',
                            style: const TextStyle(
                              color: Colors.white,
                              fontWeight: FontWeight.bold,
                              fontSize: 10,
                            ),
                          ),
                          style: OutlinedButton.styleFrom(
                            side: const BorderSide(color: Color(0xFF334155)),
                            padding: const EdgeInsets.symmetric(vertical: 9),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                          ),
                          onPressed: _openDriverChat,
                        ),
                      ),
                      const SizedBox(width: 6),
                      Expanded(
                        child: OutlinedButton.icon(
                          icon: const Icon(Icons.navigation, size: 14, color: Color(0xFF60A5FA)),
                          label: Text(
                            _tripStage == 'arriving' ? 'NAV PICKUP' : 'NAV DROPOFF',
                            style: const TextStyle(
                              color: Color(0xFF93C5FD),
                              fontWeight: FontWeight.bold,
                              fontSize: 10,
                            ),
                          ),
                          style: OutlinedButton.styleFrom(
                            side: BorderSide(color: const Color(0xFF3B82F6).withOpacity(0.6)),
                            padding: const EdgeInsets.symmetric(vertical: 9),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                          ),
                          onPressed: _openTurnByTurnNavigation,
                        ),
                      ),
                    ],
                  ),
                  if (_tripStage == 'arriving' && !_arrivedNotified) ...[
                    const SizedBox(height: 8),
                    OutlinedButton.icon(
                      icon: const Icon(Icons.notifications_active, size: 14, color: Color(0xFF34D399)),
                      label: const Text(
                        "I'VE ARRIVED AT PICKUP",
                        style: TextStyle(
                          color: Color(0xFF34D399),
                          fontWeight: FontWeight.bold,
                          fontSize: 11,
                        ),
                      ),
                      style: OutlinedButton.styleFrom(
                        side: BorderSide(color: const Color(0xFF10B981).withOpacity(0.6)),
                        padding: const EdgeInsets.symmetric(vertical: 9),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                      ),
                      onPressed: _notifyArrivedAtPickup,
                    ),
                  ],
                  const SizedBox(height: 8),
                  ElevatedButton(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: _tripStage == 'arriving'
                          ? const Color(0xFF10B981)
                          : const Color(0xFFF59E0B),
                      foregroundColor: _tripStage == 'arriving' ? Colors.white : const Color(0xFF0F172A),
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                    ),
                    onPressed: _tripStage == 'arriving'
                        ? _promptPinAndStartTrip
                        : _completeTrip,
                    child: Text(
                      _tripStage == 'arriving'
                          ? 'VERIFY PICKUP PIN & START TRIP'
                          : 'COMPLETE TRIP & COLLECT FARE',
                      style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 12),
                    ),
                  ),
                ],
              ),
            ),

          if (!_hasIncomingRequest && _tripStage == 'idle')
            OutlinedButton.icon(
              icon: const Icon(Icons.bolt, color: Color(0xFFF59E0B), size: 18),
              label: const Text(
                'SIMULATE INCOMING DISPATCH',
                style: TextStyle(color: Color(0xFFF59E0B), fontWeight: FontWeight.bold, fontSize: 12),
              ),
              style: OutlinedButton.styleFrom(
                side: BorderSide(color: const Color(0xFFF59E0B).withOpacity(0.5)),
                padding: const EdgeInsets.symmetric(vertical: 13),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
              ),
              onPressed: _isOnline ? () => setState(() => _hasIncomingRequest = true) : null,
            ),

          const SizedBox(height: 18),

          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFF020617),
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
    );
  }

  Widget _buildSubPlanBtn(String planKey, String label, double feeZar, bool selected) {
    return Expanded(
      child: InkWell(
        onTap: () => _selectSubscriptionPlan(planKey, feeZar),
        borderRadius: BorderRadius.circular(10),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 6),
          decoration: BoxDecoration(
            color: selected ? const Color(0xFFF59E0B) : const Color(0xFF0F172A),
            borderRadius: BorderRadius.circular(10),
            border: Border.all(
              color: selected ? const Color(0xFFF59E0B) : const Color(0xFF334155),
            ),
          ),
          alignment: Alignment.center,
          child: Text(
            label,
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 10,
              fontWeight: FontWeight.bold,
              color: selected ? const Color(0xFF0F172A) : const Color(0xFFCBD5E1),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildVehicleModeChip(String label, String mode, bool selected, {int? km}) {
    return GestureDetector(
      onTap: () => _selectVehicleProgram(mode, kmPackage: km),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: selected ? const Color(0xFF10B981).withOpacity(0.18) : const Color(0xFF0F172A),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: selected ? const Color(0xFF10B981) : const Color(0xFF334155),
          ),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 10,
            fontWeight: FontWeight.bold,
            color: selected ? const Color(0xFF34D399) : const Color(0xFF94A3B8),
          ),
        ),
      ),
    );
  }

  Widget _buildEarningsTab() {
    final driverTake = _todayEarnings; // 100% kept under Pure-Subscription
    final activePlan = _driver?.subscriptionPlan ?? 'monthly_pro';
    final vehicleMode = _driver?.vehiclePlanType ?? 'own_car';
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
      children: [
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: const Color(0xFF1E293B),
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: const Color(0xFF334155)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Pure Subscription Payout (100% Driver Keep)',
                style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13),
              ),
              const SizedBox(height: 10),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Expanded(
                    child: Text(
                      'Gross Fares Collected:',
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(color: Color(0xFF94A3B8), fontSize: 12),
                    ),
                  ),
                  Text('R ${_todayEarnings.toStringAsFixed(2)}',
                      style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontFamily: 'monospace')),
                ],
              ),
              const SizedBox(height: 4),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Expanded(
                    child: Text(
                      'Your 100% Net Earnings:',
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(color: Color(0xFF34D399), fontSize: 12),
                    ),
                  ),
                  Text('R ${driverTake.toStringAsFixed(2)}',
                      style: const TextStyle(color: Color(0xFF34D399), fontWeight: FontWeight.w900, fontFamily: 'monospace')),
                ],
              ),
              const SizedBox(height: 4),
              const Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      'Trip Commission Fee:',
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                    ),
                  ),
                  Text('R 0.00 (0%)',
                      style: TextStyle(color: Color(0xFFF59E0B), fontSize: 11, fontFamily: 'monospace', fontWeight: FontWeight.bold)),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: const Color(0xFF1E293B),
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: const Color(0xFFF59E0B).withOpacity(0.35)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Driver Subscription & Vehicle Options',
                style: TextStyle(color: Color(0xFFFCD34D), fontWeight: FontWeight.bold, fontSize: 13),
              ),
              const SizedBox(height: 4),
              Text(
                'Status: ${(_driver?.subscriptionStatus ?? 'active').toUpperCase()} • ${(_driver?.vehiclePlanLabel ?? 'Own Car')}',
                style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  _buildSubPlanBtn('weekly_starter', 'Starter\nR299/wk', 299, activePlan == 'weekly_starter'),
                  const SizedBox(width: 6),
                  _buildSubPlanBtn('monthly_pro', 'Pro\nR999/mo', 999, activePlan == 'monthly_pro'),
                  const SizedBox(width: 6),
                  _buildSubPlanBtn('fleet_unlimited', 'Unlimited\nR1499/mo', 1499, activePlan == 'fleet_unlimited'),
                ],
              ),
              const SizedBox(height: 10),
              const Text(
                'Vehicle Path (Bro / HIKERS Partner)',
                style: TextStyle(color: Color(0xFFCBD5E1), fontSize: 11, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 6),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  _buildVehicleModeChip('Own Car', 'own_car', vehicleMode == 'own_car'),
                  _buildVehicleModeChip('Finance (R3.5k+)', 'vehicle_finance', vehicleMode == 'vehicle_finance'),
                  _buildVehicleModeChip('Rental (6,000km)', 'long_term_rental', vehicleMode == 'long_term_rental', km: 6000),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        const Text(
          'Completed Driver Trips',
          style: TextStyle(color: Color(0xFFCBD5E1), fontWeight: FontWeight.bold, fontSize: 13),
        ),
        const SizedBox(height: 8),
        ..._trips.map((t) {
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
                        '${t.id} • ${t.timestamp}',
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 10),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      'R${t.fareZar.toStringAsFixed(2)}',
                      style: const TextStyle(color: Color(0xFFF59E0B), fontWeight: FontWeight.w900, fontFamily: 'monospace'),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(t.routeLabel, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 12)),
                Text(
                  'Passenger: ${t.counterpartName} • ${t.paymentMethod.toUpperCase()}',
                  style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 10),
                ),
              ],
            ),
          );
        }),
      ],
    );
  }

  Widget _buildProfileTab() {
    final d = _driver;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
      children: [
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
                dataUrl: d?.profilePhotoUrl,
                size: 62,
                fallbackIcon: Icons.person,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(d?.name ?? 'Driver Partner',
                        style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 15)),
                    Text(d?.phone ?? '', style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11)),
                    const SizedBox(height: 4),
                    Text(
                      'Status: ${(d?.verificationStatus ?? 'verified').toUpperCase()}',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.bold,
                        color: _isVerified ? const Color(0xFF34D399) : const Color(0xFFF59E0B),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),

        // Driver Verification Photos (Selfie, SA ID/PrDP, Vehicle Photo)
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
                'Driver Verification Documents & Camera Capture',
                style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 12),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => _capturePhoto('selfie'),
                      icon: const Icon(Icons.face, size: 15, color: Color(0xFFF59E0B)),
                      label: const FittedBox(
                        fit: BoxFit.scaleDown,
                        child: Text('Selfie', style: TextStyle(color: Color(0xFFF59E0B), fontSize: 11)),
                      ),
                      style: OutlinedButton.styleFrom(side: const BorderSide(color: Color(0xFF334155))),
                    ),
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => _capturePhoto('id'),
                      icon: const Icon(Icons.credit_card, size: 15, color: Color(0xFF34D399)),
                      label: const FittedBox(
                        fit: BoxFit.scaleDown,
                        child: Text('ID / PrDP', style: TextStyle(color: Color(0xFF34D399), fontSize: 11)),
                      ),
                      style: OutlinedButton.styleFrom(side: const BorderSide(color: Color(0xFF334155))),
                    ),
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => _capturePhoto('vehicle'),
                      icon: const Icon(Icons.directions_car, size: 15, color: Color(0xFF60A5FA)),
                      label: const FittedBox(
                        fit: BoxFit.scaleDown,
                        child: Text('Vehicle', style: TextStyle(color: Color(0xFF60A5FA), fontSize: 11)),
                      ),
                      style: OutlinedButton.styleFrom(side: const BorderSide(color: Color(0xFF334155))),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceAround,
                children: [
                  VerificationPhotoThumbnail(dataUrl: d?.profilePhotoUrl, size: 52, fallbackIcon: Icons.face),
                  VerificationPhotoThumbnail(dataUrl: d?.idDocumentPhotoUrl, size: 52, fallbackIcon: Icons.credit_card),
                  VerificationPhotoThumbnail(dataUrl: d?.vehiclePhotoUrl, size: 52, fallbackIcon: Icons.directions_car),
                ],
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
              'SIGN OUT OF DRIVER APP',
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

  Widget _buildStat(String label, String value) {
    return Column(
      children: [
        Text(value, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: Colors.white)),
        const SizedBox(height: 2),
        Text(label, style: const TextStyle(fontSize: 10, color: Color(0xFF94A3B8))),
      ],
    );
  }
}
