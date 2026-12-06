import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart' as fm;
import 'package:flutter_map_cancellable_tile_provider/flutter_map_cancellable_tile_provider.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:latlong2/latlong.dart' as ll;
import '../services/live_location_service.dart';
import '../services/location_search_service.dart';
import '../services/maps_env.dart';

/// Unified real-time interactive map widget for Passenger, Driver & Admin mobile apps:
/// - Renders native/web `GoogleMap` when a Google Maps API key is configured.
/// - Renders an interactive `FlutterMap` (Esri Street/Dark tiles + Uber/Bolt moving car markers + active route)
///   out-of-the-box without requiring any API key.
/// - Uses `_LiveTelemetryMapPainter` only inside headless `flutter test` runs so tests stay offline.
class HikersLiveGoogleMap extends StatefulWidget {
  final double originLat;
  final double originLng;
  final double destLat;
  final double destLng;
  final String originLabel;
  final String destLabel;
  final String statusText;
  final String regionLabel;
  final List<LiveDriverPin> liveDrivers;
  final bool socketConnected;
  final bool isEnRoute;
  final VoidCallback? onUseMyGps;
  final double height;

  const HikersLiveGoogleMap({
    super.key,
    required this.originLat,
    required this.originLng,
    required this.destLat,
    required this.destLng,
    required this.originLabel,
    required this.destLabel,
    required this.statusText,
    this.regionLabel = 'All SA Coverage • LP / JHB / PTA',
    required this.liveDrivers,
    this.socketConnected = false,
    this.isEnRoute = false,
    this.onUseMyGps,
    this.height = 196,
  });

  @override
  State<HikersLiveGoogleMap> createState() => _HikersLiveGoogleMapState();
}

class _HikersLiveGoogleMapState extends State<HikersLiveGoogleMap> {
  GoogleMapController? _gmapController;
  final fm.MapController _fmController = fm.MapController();
  final fm.TileProvider _tileProvider = CancellableNetworkTileProvider(silenceExceptions: true);
  double _fmZoom = 13.2;
  bool _darkStyle = false;
  LiveDriverPin? _selectedDriver;
  List<(double, double)> _roadPolyline = const [];
  int? _roadEtaMin;
  int _routeFetchNonce = 0;

  @override
  void initState() {
    super.initState();
    _loadRoadPolyline();
  }

  Future<void> _loadRoadPolyline() async {
    if (_isWidgetTest) return;
    final nonce = ++_routeFetchNonce;
    final route = await LocationSearchService.fetchRoadRoute(
      widget.originLat,
      widget.originLng,
      widget.destLat,
      widget.destLng,
    );
    if (!mounted || nonce != _routeFetchNonce) return;
    setState(() {
      _roadPolyline = route.points;
      _roadEtaMin = route.durationMin;
    });
  }

  @override
  void dispose() {
    _tileProvider.dispose();
    super.dispose();
  }

  bool get _isWidgetTest =>
      const bool.fromEnvironment('FLUTTER_TEST') ||
      WidgetsBinding.instance.runtimeType.toString().contains('Test');

  Set<Marker> _buildGoogleMarkers() {
    final markers = <Marker>{
      Marker(
        markerId: const MarkerId('pickup'),
        position: LatLng(widget.originLat, widget.originLng),
        infoWindow: InfoWindow(title: 'Pickup', snippet: widget.originLabel),
        icon: BitmapDescriptor.defaultMarkerWithHue(BitmapDescriptor.hueOrange),
      ),
      Marker(
        markerId: const MarkerId('dropoff'),
        position: LatLng(widget.destLat, widget.destLng),
        infoWindow: InfoWindow(title: 'Destination', snippet: widget.destLabel),
        icon: BitmapDescriptor.defaultMarkerWithHue(BitmapDescriptor.hueGreen),
      ),
    };

    for (final drv in widget.liveDrivers) {
      markers.add(
        Marker(
          markerId: MarkerId('drv_${drv.driverId}'),
          position: LatLng(drv.lat, drv.lng),
          rotation: drv.heading,
          infoWindow: InfoWindow(
            title: drv.driverName,
            snippet: '${drv.vehiclePlate} • ${drv.vehicleClass.toUpperCase()}',
          ),
          icon: BitmapDescriptor.defaultMarkerWithHue(BitmapDescriptor.hueAzure),
        ),
      );
    }
    return markers;
  }

  Set<Polyline> _buildGooglePolylines() {
    final pts = _roadPolyline.length >= 2
        ? _roadPolyline.map((p) => LatLng(p.$1, p.$2)).toList()
        : [
            LatLng(widget.originLat, widget.originLng),
            LatLng(widget.destLat, widget.destLng),
          ];
    return {
      Polyline(
        polylineId: const PolylineId('active_route'),
        points: pts,
        color: const Color(0xFFF59E0B),
        width: 4,
      ),
    };
  }

  List<fm.Marker> _buildFlutterMapMarkers() {
    final markers = <fm.Marker>[
      fm.Marker(
        point: ll.LatLng(widget.originLat, widget.originLng),
        width: 34,
        height: 34,
        child: Container(
          decoration: BoxDecoration(
            color: const Color(0xFF0F172A),
            shape: BoxShape.circle,
            border: Border.all(color: const Color(0xFFF59E0B), width: 2.5),
            boxShadow: const [BoxShadow(color: Colors.black45, blurRadius: 6)],
          ),
          child: const Center(
            child: Text(
              'P',
              style: TextStyle(
                color: Color(0xFFF59E0B),
                fontSize: 12,
                fontWeight: FontWeight.w900,
              ),
            ),
          ),
        ),
      ),
      fm.Marker(
        point: ll.LatLng(widget.destLat, widget.destLng),
        width: 34,
        height: 34,
        child: Container(
          decoration: BoxDecoration(
            color: const Color(0xFF10B981),
            shape: BoxShape.circle,
            border: Border.all(color: Colors.white, width: 2.5),
            boxShadow: const [BoxShadow(color: Colors.black45, blurRadius: 6)],
          ),
          child: const Center(
            child: Text(
              'D',
              style: TextStyle(
                color: Colors.white,
                fontSize: 12,
                fontWeight: FontWeight.w900,
              ),
            ),
          ),
        ),
      ),
    ];

    for (final drv in widget.liveDrivers) {
      final isSelected = _selectedDriver?.driverId == drv.driverId;
      markers.add(
        fm.Marker(
          point: ll.LatLng(drv.lat, drv.lng),
          width: 72,
          height: 56,
          child: GestureDetector(
            onTap: () => setState(() => _selectedDriver = drv),
            child: _UberCarMarker(driver: drv, isSelected: isSelected),
          ),
        ),
      );
    }
    return markers;
  }

  void _moveCamera(ll.LatLng center, double zoom) {
    _fmZoom = zoom.clamp(4.0, 17.5);
    try {
      _fmController.move(center, _fmZoom);
    } catch (_) {}
  }

  void _focusRouteOnMap() {
    final midLat = (widget.originLat + widget.destLat) / 2;
    final midLng = (widget.originLng + widget.destLng) / 2;
    final maxDiff = math.max(
      (widget.originLat - widget.destLat).abs(),
      (widget.originLng - widget.destLng).abs(),
    );
    final targetZoom = maxDiff < 0.008
        ? 13.8
        : (math.log(130.0 / maxDiff) / math.ln2).clamp(5.5, 14.0);

    if (_gmapController != null) {
      _gmapController!.animateCamera(
        CameraUpdate.newLatLngZoom(LatLng(midLat, midLng), targetZoom),
      );
    } else if (isGoogleMapsSdkAvailable() == false && !_isWidgetTest) {
      _moveCamera(ll.LatLng(midLat, midLng), targetZoom);
    }
  }

  @override
  void didUpdateWidget(covariant HikersLiveGoogleMap oldWidget) {
    super.didUpdateWidget(oldWidget);
    final originChanged =
        oldWidget.originLat != widget.originLat || oldWidget.originLng != widget.originLng;
    final destChanged =
        oldWidget.destLat != widget.destLat || oldWidget.destLng != widget.destLng;
    if (originChanged || destChanged) {
      _focusRouteOnMap();
      _loadRoadPolyline();
    }
  }

  @override
  Widget build(BuildContext context) {
    final useGoogleSdk = isGoogleMapsSdkAvailable();
    final useInteractiveFlutterMap = !useGoogleSdk && !_isWidgetTest;
    final tileUrl = _darkStyle
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}'
        : 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';

    return SizedBox(
      height: widget.height,
      child: Container(
        decoration: BoxDecoration(
          color: const Color(0xFF020617),
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: const Color(0xFF1E293B)),
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(18),
          child: Stack(
            children: [
              if (useGoogleSdk)
                Positioned.fill(
                  child: GoogleMap(
                    initialCameraPosition: CameraPosition(
                      target: LatLng(widget.originLat, widget.originLng),
                      zoom: 13.2,
                    ),
                    markers: _buildGoogleMarkers(),
                    polylines: _buildGooglePolylines(),
                    myLocationEnabled: true,
                    myLocationButtonEnabled: false,
                    zoomControlsEnabled: false,
                    onMapCreated: (ctrl) => _gmapController = ctrl,
                  ),
                )
              else if (useInteractiveFlutterMap)
                Positioned.fill(
                  child: fm.FlutterMap(
                    mapController: _fmController,
                    options: fm.MapOptions(
                      initialCenter: ll.LatLng(widget.originLat, widget.originLng),
                      initialZoom: _fmZoom,
                      onPositionChanged: (pos, _) {
                        _fmZoom = pos.zoom;
                      },
                    ),
                    children: [
                      fm.TileLayer(
                        urlTemplate: tileUrl,
                        tileProvider: _tileProvider,
                        userAgentPackageName: 'za.co.hikers.mobile',
                      ),
                      if (_darkStyle)
                        fm.TileLayer(
                          urlTemplate:
                              'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
                          tileProvider: _tileProvider,
                          userAgentPackageName: 'za.co.hikers.mobile',
                        ),
                      fm.PolylineLayer(
                        polylines: [
                          fm.Polyline(
                            points: _roadPolyline.length >= 2
                                ? _roadPolyline.map((p) => ll.LatLng(p.$1, p.$2)).toList()
                                : [
                                    ll.LatLng(widget.originLat, widget.originLng),
                                    ll.LatLng(widget.destLat, widget.destLng),
                                  ],
                            color: widget.isEnRoute
                                ? const Color(0xFF2563EB)
                                : const Color(0xFF0F172A),
                            strokeWidth: 4.0,
                          ),
                        ],
                      ),
                      fm.MarkerLayer(markers: _buildFlutterMapMarkers()),
                    ],
                  ),
                )
              else
                Positioned.fill(
                  child: CustomPaint(
                    painter: _LiveTelemetryMapPainter(
                      originLat: widget.originLat,
                      originLng: widget.originLng,
                      drivers: widget.liveDrivers,
                    ),
                  ),
                ),

              // Top Route Bar
              Positioned(
                top: 8,
                left: 8,
                right: 8,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  decoration: BoxDecoration(
                    color: const Color(0xFF0F172A).withOpacity(0.9),
                    borderRadius: BorderRadius.circular(10),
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
                                widget.originLabel,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: Colors.white,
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
                        child: Text('->', style: TextStyle(color: Color(0xFFF59E0B), fontSize: 12)),
                      ),
                      Flexible(
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(Icons.flag, size: 13, color: Color(0xFF10B981)),
                            const SizedBox(width: 3),
                            Flexible(
                              child: Text(
                                widget.destLabel,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: Colors.white,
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
              ),

              if (!useGoogleSdk && !useInteractiveFlutterMap)
                Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(10),
                        child: Image.asset('assets/logo.png', width: 34, height: 34, fit: BoxFit.cover),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '${widget.regionLabel} • ${widget.originLat.toStringAsFixed(3)}, ${widget.originLng.toStringAsFixed(3)}',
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

              // Right-side Quick Interactive Controls (Zoom, Map Style, Center)
              if (useInteractiveFlutterMap)
                Positioned(
                  right: 8,
                  top: 46,
                  child: Column(
                    children: [
                      _MapControlButton(
                        icon: _darkStyle ? Icons.map : Icons.dark_mode,
                        tooltip: _darkStyle ? 'Street Map' : 'Dark Ops',
                        onTap: () => setState(() => _darkStyle = !_darkStyle),
                      ),
                      const SizedBox(height: 4),
                      _MapControlButton(
                        icon: Icons.add,
                        tooltip: 'Zoom in',
                        onTap: () => _moveCamera(
                          ll.LatLng(widget.originLat, widget.originLng),
                          _fmZoom + 1.0,
                        ),
                      ),
                      const SizedBox(height: 4),
                      _MapControlButton(
                        icon: Icons.remove,
                        tooltip: 'Zoom out',
                        onTap: () => _moveCamera(
                          ll.LatLng(widget.originLat, widget.originLng),
                          _fmZoom - 1.0,
                        ),
                      ),
                    ],
                  ),
                ),

              // Bottom Status, Selected Car, GPS & Live Cars Counter
              Positioned(
                bottom: 8,
                left: 8,
                right: 8,
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Flexible(
                      child: GestureDetector(
                        onTap: () {
                          if (_selectedDriver != null) {
                            setState(() => _selectedDriver = null);
                          }
                        },
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                          decoration: BoxDecoration(
                            color: const Color(0xFF0F172A).withOpacity(0.9),
                            borderRadius: BorderRadius.circular(8),
                            border: Border.all(
                              color: const Color(0xFFF59E0B).withOpacity(0.55),
                            ),
                          ),
                          child: Text(
                            _selectedDriver != null
                                ? '${_selectedDriver!.driverName} • ${_selectedDriver!.vehiclePlate}'
                                : _roadEtaMin != null
                                    ? '${widget.statusText} • ~${_roadEtaMin}m'
                                    : widget.statusText,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: Color(0xFFFCD34D),
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 6),
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (widget.onUseMyGps != null)
                          Padding(
                            padding: const EdgeInsets.only(right: 6),
                            child: InkWell(
                              onTap: widget.onUseMyGps,
                              borderRadius: BorderRadius.circular(8),
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 5),
                                decoration: BoxDecoration(
                                  color: const Color(0xFF0F172A).withOpacity(0.9),
                                  borderRadius: BorderRadius.circular(8),
                                  border: Border.all(color: const Color(0xFF334155)),
                                ),
                                child: const Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(Icons.my_location, size: 11, color: Color(0xFFF59E0B)),
                                    SizedBox(width: 3),
                                    Text(
                                      'GPS',
                                      style: TextStyle(
                                        color: Color(0xFFFCD34D),
                                        fontSize: 10,
                                        fontWeight: FontWeight.bold,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
                          decoration: BoxDecoration(
                            color: const Color(0xFF0F172A).withOpacity(0.9),
                            borderRadius: BorderRadius.circular(8),
                            border: Border.all(color: const Color(0xFF10B981).withOpacity(0.55)),
                          ),
                          child: Text(
                            useGoogleSdk
                                ? 'Google Maps Live'
                                : widget.socketConnected
                                    ? '${widget.liveDrivers.length} Live GPS'
                                    : '${widget.liveDrivers.length} Cars Live',
                            style: const TextStyle(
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
    );
  }
}

class _MapControlButton extends StatelessWidget {
  final IconData icon;
  final String tooltip;
  final VoidCallback onTap;

  const _MapControlButton({
    required this.icon,
    required this.tooltip,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: tooltip,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(8),
        child: Container(
          width: 28,
          height: 28,
          decoration: BoxDecoration(
            color: const Color(0xFF0F172A).withOpacity(0.9),
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: const Color(0xFF334155)),
          ),
          child: Icon(icon, size: 15, color: Colors.white),
        ),
      ),
    );
  }
}

class _UberCarMarker extends StatelessWidget {
  final LiveDriverPin driver;
  final bool isSelected;

  const _UberCarMarker({required this.driver, required this.isSelected});

  @override
  Widget build(BuildContext context) {
    final accent = !driver.isOnline
        ? const Color(0xFF64748B)
        : driver.vehicleClass == 'bakkie'
            ? const Color(0xFFF59E0B)
            : const Color(0xFF10B981);

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Transform.rotate(
          angle: driver.heading * math.pi / 180,
          child: Container(
            width: isSelected ? 30 : 26,
            height: isSelected ? 30 : 26,
            decoration: BoxDecoration(
              color: driver.vehicleClass == 'bakkie' ? const Color(0xFFFBBF24) : Colors.white,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(
                color: isSelected ? const Color(0xFFF59E0B) : const Color(0xFF0F172A),
                width: isSelected ? 2.2 : 1.5,
              ),
              boxShadow: const [BoxShadow(color: Colors.black45, blurRadius: 5)],
            ),
            child: Center(
              child: Icon(
                driver.vehicleClass == 'bakkie' ? Icons.local_shipping : Icons.directions_car,
                size: isSelected ? 17 : 15,
                color: const Color(0xFF0F172A),
              ),
            ),
          ),
        ),
        const SizedBox(height: 2),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
          decoration: BoxDecoration(
            color: isSelected ? const Color(0xFFF59E0B) : const Color(0xFF0F172A),
            borderRadius: BorderRadius.circular(6),
            border: Border.all(color: accent, width: 1),
          ),
          child: Text(
            driver.vehiclePlate,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: isSelected ? const Color(0xFF0F172A) : Colors.white,
              fontSize: 8,
              fontWeight: FontWeight.w800,
              fontFamily: 'monospace',
            ),
          ),
        ),
      ],
    );
  }
}

class _LiveTelemetryMapPainter extends CustomPainter {
  final double originLat;
  final double originLng;
  final List<LiveDriverPin> drivers;

  const _LiveTelemetryMapPainter({
    required this.originLat,
    required this.originLng,
    required this.drivers,
  });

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

    final carPaint = Paint()..color = const Color(0xFF60A5FA).withOpacity(0.9);
    for (final drv in drivers) {
      final normX = (0.5 + ((drv.lng - originLng) / 0.03) * 0.35).clamp(0.12, 0.88);
      final normY = (0.5 - ((drv.lat - originLat) / 0.03) * 0.35).clamp(0.15, 0.85);
      canvas.drawCircle(Offset(size.width * normX, size.height * normY), 3.6, carPaint);
    }
  }

  @override
  bool shouldRepaint(covariant _LiveTelemetryMapPainter oldDelegate) =>
      oldDelegate.drivers != drivers ||
      oldDelegate.originLat != originLat ||
      oldDelegate.originLng != originLng;
}
