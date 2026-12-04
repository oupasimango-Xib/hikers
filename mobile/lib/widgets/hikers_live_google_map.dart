import 'package:flutter/material.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import '../services/live_location_service.dart';
import '../services/maps_env.dart';

/// Unified real-time Google Maps widget:
/// Renders native/web `GoogleMap` with live driver markers & route polyline when
/// a Google Maps API key is configured, and falls back seamlessly to an
/// animated Socket.IO telemetry map canvas in tests/keyless mode.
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
  GoogleMapController? _controller;

  Set<Marker> _buildMarkers() {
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

  Set<Polyline> _buildPolylines() {
    return {
      Polyline(
        polylineId: const PolylineId('active_route'),
        points: [
          LatLng(widget.originLat, widget.originLng),
          LatLng(widget.destLat, widget.destLng),
        ],
        color: const Color(0xFFF59E0B),
        width: 4,
      ),
    };
  }

  @override
  void didUpdateWidget(covariant HikersLiveGoogleMap oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (_controller != null &&
        (oldWidget.originLat != widget.originLat || oldWidget.originLng != widget.originLng)) {
      _controller!.animateCamera(
        CameraUpdate.newLatLngZoom(LatLng(widget.originLat, widget.originLng), 13.5),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final useGoogleSdk = isGoogleMapsSdkAvailable();

    return Container(
      constraints: BoxConstraints(minHeight: widget.height),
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
              SizedBox(
                height: widget.height,
                child: GoogleMap(
                  initialCameraPosition: CameraPosition(
                    target: LatLng(widget.originLat, widget.originLng),
                    zoom: 13.2,
                  ),
                  markers: _buildMarkers(),
                  polylines: _buildPolylines(),
                  myLocationEnabled: true,
                  myLocationButtonEnabled: false,
                  zoomControlsEnabled: false,
                  onMapCreated: (ctrl) => _controller = ctrl,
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

            // Top / Bottom Overlay Controls
            Padding(
              padding: const EdgeInsets.all(10),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                    decoration: BoxDecoration(
                      color: const Color(0xFF0F172A).withOpacity(0.88),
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
                                  widget.originLabel,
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
                                  widget.destLabel,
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
                  SizedBox(height: useGoogleSdk ? 94 : 10),
                  if (!useGoogleSdk)
                    Column(
                      children: [
                        ClipRRect(
                          borderRadius: BorderRadius.circular(10),
                          child: Image.asset('assets/logo.png', width: 38, height: 38, fit: BoxFit.cover),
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
                            widget.statusText,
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
                                  padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 4),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFF0F172A).withOpacity(0.88),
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
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                            decoration: BoxDecoration(
                              color: const Color(0xFF10B981).withOpacity(0.16),
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(color: const Color(0xFF10B981).withOpacity(0.35)),
                            ),
                            child: Text(
                              useGoogleSdk
                                  ? 'Google Maps Live'
                                  : widget.socketConnected
                                      ? '${widget.liveDrivers.length} Live GPS'
                                      : '32 Nearby',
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
                ],
              ),
            ),
          ],
        ),
      ),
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
