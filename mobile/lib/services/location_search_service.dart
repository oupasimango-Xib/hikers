import 'dart:math' as math;
import 'package:dio/dio.dart';
import 'auth_service.dart';

class RoadRouteData {
  final double distanceKm;
  final int durationMin;
  final List<(double, double)> points;
  final bool isOsrm;

  const RoadRouteData({
    required this.distanceKm,
    required this.durationMin,
    required this.points,
    this.isOsrm = false,
  });
}

class SaLocationPlace {
  final String id;
  final String name;
  final String subtitle;
  final String fullAddress;
  final double lat;
  final double lng;
  final String region; // Limpopo | Johannesburg | Pretoria | Other SA
  final bool isLiveResult;

  const SaLocationPlace({
    required this.id,
    required this.name,
    required this.subtitle,
    required this.fullAddress,
    required this.lat,
    required this.lng,
    required this.region,
    this.isLiveResult = false,
  });
}

class LocationSearchService {
  static final Dio _dio = Dio(
    BaseOptions(
      connectTimeout: const Duration(seconds: 6),
      receiveTimeout: const Duration(seconds: 6),
      headers: const {'Accept': 'application/json'},
    ),
  );

  static const List<SaLocationPlace> popularPlaces = [
    // Limpopo
    SaLocationPlace(id: 'lp-plk-cbd', name: 'Polokwane CBD', subtitle: 'Polokwane, Limpopo', fullAddress: 'Polokwane CBD, Limpopo', lat: -23.9045, lng: 29.4689, region: 'Limpopo'),
    SaLocationPlace(id: 'lp-mall-north', name: 'Mall of the North', subtitle: 'R81, Bendor, Polokwane', fullAddress: 'Mall of the North, Polokwane', lat: -23.8654, lng: 29.5032, region: 'Limpopo'),
    SaLocationPlace(id: 'lp-savannah', name: 'Savannah Mall', subtitle: 'Fauna Park, Polokwane', fullAddress: 'Savannah Mall, Polokwane', lat: -23.9122, lng: 29.4765, region: 'Limpopo'),
    SaLocationPlace(id: 'lp-peter-mokaba', name: 'Peter Mokaba Stadium', subtitle: 'Polokwane, Limpopo', fullAddress: 'Peter Mokaba Stadium, Polokwane', lat: -23.9245, lng: 29.4682, region: 'Limpopo'),
    SaLocationPlace(id: 'lp-seshego', name: 'Seshego Circle Centre', subtitle: 'Seshego, Polokwane', fullAddress: 'Seshego Circle Centre, Limpopo', lat: -23.8548, lng: 29.3879, region: 'Limpopo'),
    SaLocationPlace(id: 'lp-mankweng', name: 'University of Limpopo (Turfloop)', subtitle: 'Mankweng, Sovenga', fullAddress: 'University of Limpopo, Mankweng', lat: -23.8888, lng: 29.7385, region: 'Limpopo'),
    SaLocationPlace(id: 'lp-paledi', name: 'Paledi Mall', subtitle: 'Mankweng, Limpopo', fullAddress: 'Paledi Mall, Mankweng', lat: -23.8975, lng: 29.7294, region: 'Limpopo'),
    SaLocationPlace(id: 'lp-thohoyandou', name: 'Thavhani Mall / Thohoyandou CBD', subtitle: 'Vhembe, Limpopo', fullAddress: 'Thavhani Mall, Thohoyandou', lat: -22.9761, lng: 30.4519, region: 'Limpopo'),
    SaLocationPlace(id: 'lp-univen', name: 'University of Venda (UNIVEN)', subtitle: 'Thohoyandou, Limpopo', fullAddress: 'University of Venda, Thohoyandou', lat: -22.9781, lng: 30.4439, region: 'Limpopo'),
    SaLocationPlace(id: 'lp-tzaneen', name: 'Tzaneen Lifestyle Centre', subtitle: 'Tzaneen, Limpopo', fullAddress: 'Tzaneen Lifestyle Centre, Limpopo', lat: -23.8332, lng: 30.1635, region: 'Limpopo'),
    SaLocationPlace(id: 'lp-giyani', name: 'Masingita Mall (Giyani)', subtitle: 'Giyani, Limpopo', fullAddress: 'Masingita Mall, Giyani', lat: -23.3106, lng: 30.7187, region: 'Limpopo'),
    SaLocationPlace(id: 'lp-mokopane', name: 'Mokopane Crossing Mall', subtitle: 'Mokopane, Limpopo', fullAddress: 'Mokopane Crossing, Limpopo', lat: -24.1944, lng: 29.0097, region: 'Limpopo'),
    SaLocationPlace(id: 'lp-makhado', name: 'Makhado Crossing', subtitle: 'Louis Trichardt, Limpopo', fullAddress: 'Makhado Crossing, Limpopo', lat: -23.0439, lng: 29.9032, region: 'Limpopo'),
    SaLocationPlace(id: 'lp-burgersfort', name: 'Tubatse Crossing Mall', subtitle: 'Burgersfort, Limpopo', fullAddress: 'Tubatse Crossing, Burgersfort', lat: -24.6776, lng: 30.3316, region: 'Limpopo'),

    // Johannesburg (Gauteng)
    SaLocationPlace(id: 'jhb-sandton', name: 'Sandton City & Gautrain', subtitle: 'Sandhurst, Johannesburg', fullAddress: 'Sandton Gautrain Station, JHB', lat: -26.1076, lng: 28.0567, region: 'Johannesburg'),
    SaLocationPlace(id: 'jhb-rosebank', name: 'Rosebank Mall & Gautrain', subtitle: 'Oxford Rd, Johannesburg', fullAddress: 'Rosebank Mall, Johannesburg', lat: -26.1450, lng: 28.0416, region: 'Johannesburg'),
    SaLocationPlace(id: 'jhb-ortambo', name: 'O.R. Tambo International Airport', subtitle: 'Kempton Park, Gauteng', fullAddress: 'O.R. Tambo International Airport', lat: -26.1367, lng: 28.2411, region: 'Johannesburg'),
    SaLocationPlace(id: 'jhb-midrand', name: 'Mall of Africa (Midrand)', subtitle: 'Waterfall City, Gauteng', fullAddress: 'Mall of Africa, Midrand', lat: -26.0148, lng: 28.1074, region: 'Johannesburg'),
    SaLocationPlace(id: 'jhb-braam', name: 'Wits University / Braamfontein', subtitle: 'Braamfontein, Johannesburg', fullAddress: 'Wits University, Braamfontein', lat: -26.1929, lng: 28.0305, region: 'Johannesburg'),
    SaLocationPlace(id: 'jhb-park', name: 'Johannesburg Park Station', subtitle: 'Johannesburg CBD', fullAddress: 'Park Station, Johannesburg CBD', lat: -26.1977, lng: 28.0422, region: 'Johannesburg'),
    SaLocationPlace(id: 'jhb-soweto', name: 'Maponya Mall (Soweto)', subtitle: 'Klipspruit, Soweto', fullAddress: 'Maponya Mall, Soweto', lat: -26.2597, lng: 27.9022, region: 'Johannesburg'),
    SaLocationPlace(id: 'jhb-fourways', name: 'Fourways Mall', subtitle: 'Fourways, Johannesburg', fullAddress: 'Fourways Mall, Johannesburg', lat: -26.0191, lng: 28.0044, region: 'Johannesburg'),
    SaLocationPlace(id: 'jhb-maboneng', name: 'Maboneng Precinct', subtitle: 'Fox St, Johannesburg', fullAddress: 'Maboneng Precinct, Johannesburg', lat: -26.2044, lng: 28.0603, region: 'Johannesburg'),
    SaLocationPlace(id: 'jhb-randburg', name: 'Randburg Square', subtitle: 'Randburg, Johannesburg', fullAddress: 'Randburg Square, Johannesburg', lat: -26.0941, lng: 28.0061, region: 'Johannesburg'),

    // Pretoria / Tshwane (Gauteng)
    SaLocationPlace(id: 'pta-hatfield', name: 'Hatfield Gautrain Station', subtitle: 'Hatfield, Pretoria', fullAddress: 'Hatfield Gautrain Station, PTA', lat: -25.7479, lng: 28.2379, region: 'Pretoria'),
    SaLocationPlace(id: 'pta-up', name: 'University of Pretoria (Tuks)', subtitle: 'Hatfield, Pretoria', fullAddress: 'University of Pretoria, Hatfield', lat: -25.7545, lng: 28.2314, region: 'Pretoria'),
    SaLocationPlace(id: 'pta-menlyn', name: 'Menlyn Maine & Menlyn Park', subtitle: 'Menlyn, Pretoria', fullAddress: 'Menlyn Maine, Pretoria', lat: -25.7867, lng: 28.2797, region: 'Pretoria'),
    SaLocationPlace(id: 'pta-cbd', name: 'Pretoria CBD / Church Square', subtitle: 'Pretoria Central', fullAddress: 'Church Square, Pretoria CBD', lat: -25.7461, lng: 28.1881, region: 'Pretoria'),
    SaLocationPlace(id: 'pta-centurion', name: 'Centurion Mall & Gautrain', subtitle: 'Centurion, Pretoria', fullAddress: 'Centurion Mall, Pretoria', lat: -25.8594, lng: 28.1869, region: 'Pretoria'),
    SaLocationPlace(id: 'pta-brooklyn', name: 'Brooklyn Mall', subtitle: 'Brooklyn, Pretoria', fullAddress: 'Brooklyn Mall, Pretoria', lat: -25.7717, lng: 28.2351, region: 'Pretoria'),
    SaLocationPlace(id: 'pta-soshanguve', name: 'Soshanguve Crossing Mall', subtitle: 'Soshanguve, Pretoria', fullAddress: 'Soshanguve Crossing, Pretoria', lat: -25.5177, lng: 28.1003, region: 'Pretoria'),
    SaLocationPlace(id: 'pta-wonderpark', name: 'Wonderpark Shopping Centre', subtitle: 'Pretoria North', fullAddress: 'Wonderpark, Pretoria North', lat: -25.6730, lng: 28.1112, region: 'Pretoria'),
    SaLocationPlace(id: 'pta-mamelodi', name: 'Mams Mall (Mamelodi)', subtitle: 'Mamelodi, Pretoria', fullAddress: 'Mams Mall, Mamelodi, Pretoria', lat: -25.7136, lng: 28.3976, region: 'Pretoria'),
  ];

  static String inferRegion(double lat, double lng, [String text = '']) {
    final lower = text.toLowerCase();
    if (lower.contains('limpopo') ||
        lower.contains('polokwane') ||
        lower.contains('mankweng') ||
        lower.contains('thohoyandou') ||
        lower.contains('tzaneen') ||
        lower.contains('giyani') ||
        lower.contains('mokopane') ||
        lower.contains('seshego') ||
        lat > -24.95) {
      return 'Limpopo';
    }
    if (lower.contains('pretoria') ||
        lower.contains('tshwane') ||
        lower.contains('hatfield') ||
        lower.contains('menlyn') ||
        lower.contains('centurion') ||
        lower.contains('soshanguve') ||
        lower.contains('mamelodi') ||
        (lat <= -24.95 && lat > -25.95 && lng > 27.8 && lng < 28.6)) {
      return 'Pretoria';
    }
    if (lower.contains('johannesburg') ||
        lower.contains('sandton') ||
        lower.contains('rosebank') ||
        lower.contains('soweto') ||
        lower.contains('midrand') ||
        lower.contains('gauteng') ||
        (lat <= -25.95 && lat > -26.6 && lng > 27.5 && lng < 28.6)) {
      return 'Johannesburg';
    }
    return 'Other SA';
  }

  static double calculateRoadDistanceKm(
    double lat1,
    double lng1,
    double lat2,
    double lng2,
  ) {
    double toRad(double deg) => deg * math.pi / 180.0;
    const earthRadiusKm = 6371.0;
    final dLat = toRad(lat2 - lat1);
    final dLng = toRad(lng2 - lng1);
    final a = math.sin(dLat / 2) * math.sin(dLat / 2) +
        math.cos(toRad(lat1)) *
            math.cos(toRad(lat2)) *
            math.sin(dLng / 2) *
            math.sin(dLng / 2);
    final straightKm =
        2 * earthRadiusKm * math.atan2(math.sqrt(a), math.sqrt(1 - a));
    return math.max(1.5, double.parse((straightKm * 1.25).toStringAsFixed(1)));
  }

  static List<SaLocationPlace> filterPopular(String query) {
    final q = query.trim().toLowerCase();
    if (q.isEmpty) return popularPlaces.take(6).toList();
    final tokens = q.split(RegExp(r'\s+')).where((t) => t.isNotEmpty).toList();
    return popularPlaces.where((p) {
      final hay = '${p.name} ${p.subtitle} ${p.fullAddress} ${p.region}'.toLowerCase();
      return tokens.every(hay.contains);
    }).take(6).toList();
  }

  static Future<List<SaLocationPlace>> searchSouthAfrica(
    String query, {
    CancelToken? cancelToken,
  }) async {
    final local = filterPopular(query);
    final trimmed = query.trim();
    if (trimmed.length < 2) return local;

    try {
      final res = await _dio.get<List<dynamic>>(
        'https://nominatim.openstreetmap.org/search',
        queryParameters: {
          'format': 'jsonv2',
          'countrycodes': 'za',
          'limit': '6',
          'addressdetails': '1',
          'q': trimmed,
        },
        cancelToken: cancelToken,
      );
      final data = res.data;
      if (data == null) return local;

      final live = <SaLocationPlace>[];
      for (final raw in data) {
        if (raw is! Map) continue;
        final lat = double.tryParse('${raw['lat']}');
        final lng = double.tryParse('${raw['lon']}');
        if (lat == null || lng == null) continue;

        final displayName = '${raw['display_name'] ?? ''}';
        final parts = displayName.split(',').map((e) => e.trim()).where((e) => e.isNotEmpty).toList();
        final rawName = '${raw['name'] ?? ''}'.trim();
        final primary = rawName.isNotEmpty ? rawName : (parts.isNotEmpty ? parts.first : displayName);
        final subtitle = parts.length > 1 ? parts.skip(1).take(3).join(', ') : 'South Africa';
        final fullAddress = parts.take(3).join(', ');

        live.add(
          SaLocationPlace(
            id: 'osm-${raw['place_id']}',
            name: primary,
            subtitle: subtitle,
            fullAddress: fullAddress.isEmpty ? primary : fullAddress,
            lat: lat,
            lng: lng,
            region: inferRegion(lat, lng, displayName),
            isLiveResult: true,
          ),
        );
      }

      final seen = <String>{};
      final merged = <SaLocationPlace>[];
      for (final item in [...local, ...live]) {
        final key = '${item.name.toLowerCase()}-${item.lat.toStringAsFixed(2)}-${item.lng.toStringAsFixed(2)}';
        if (seen.add(key)) {
          merged.add(item);
        }
      }
      return merged.take(7).toList();
    } catch (_) {
      return local;
    }
  }

  static Future<SaLocationPlace> reverseGeocode(double lat, double lng) async {
    final fallbackRegion = inferRegion(lat, lng);
    final fallbackLabel =
        'Current Location (${lat.toStringAsFixed(4)}, ${lng.toStringAsFixed(4)})';
    try {
      final res = await _dio.get<Map<String, dynamic>>(
        'https://nominatim.openstreetmap.org/reverse',
        queryParameters: {
          'format': 'jsonv2',
          'lat': lat.toString(),
          'lon': lng.toString(),
          'zoom': '18',
          'addressdetails': '1',
        },
      );
      final data = res.data;
      if (data == null) {
        return SaLocationPlace(
          id: 'gps-current',
          name: fallbackLabel,
          subtitle: '$fallbackRegion, South Africa',
          fullAddress: fallbackLabel,
          lat: lat,
          lng: lng,
          region: fallbackRegion,
          isLiveResult: true,
        );
      }

      final addr = data['address'] is Map
          ? Map<String, dynamic>.from(data['address'] as Map)
          : <String, dynamic>{};
      final house = '${addr['house_number'] ?? ''}'.trim();
      final road = '${addr['road'] ?? ''}'.trim();
      final street = [house, road].where((s) => s.isNotEmpty).join(' ');
      final suburb =
          '${addr['suburb'] ?? addr['neighbourhood'] ?? addr['residential'] ?? addr['village'] ?? ''}'
              .trim();
      final city =
          '${addr['city'] ?? addr['town'] ?? addr['municipality'] ?? addr['county'] ?? addr['state'] ?? ''}'
              .trim();
      final rawName = '${data['name'] ?? ''}'.trim();
      final displayName = '${data['display_name'] ?? ''}'.trim();

      final parts = <String>[];
      for (final p in [street.isNotEmpty ? street : rawName, suburb, city]) {
        if (p.isNotEmpty && !parts.contains(p)) {
          parts.add(p);
        }
      }
      final displayParts = displayName
          .split(',')
          .map((e) => e.trim())
          .where((e) => e.isNotEmpty)
          .toList();

      final fullAddress = parts.isNotEmpty
          ? parts.take(3).join(', ')
          : (displayParts.isNotEmpty ? displayParts.take(3).join(', ') : fallbackLabel);
      final primaryName = parts.isNotEmpty
          ? parts.first
          : (displayParts.isNotEmpty ? displayParts.first : fallbackLabel);
      final region = inferRegion(lat, lng, '$fullAddress $displayName');

      return SaLocationPlace(
        id: 'gps-current',
        name: primaryName,
        subtitle: '$region, South Africa',
        fullAddress: fullAddress,
        lat: lat,
        lng: lng,
        region: region,
        isLiveResult: true,
      );
    } catch (_) {
      return SaLocationPlace(
        id: 'gps-current',
        name: fallbackLabel,
        subtitle: '$fallbackRegion, South Africa',
        fullAddress: fallbackLabel,
        lat: lat,
        lng: lng,
        region: fallbackRegion,
        isLiveResult: true,
      );
    }
  }

  static Future<(double, double)?> detectApproximateLocationByIp() async {
    try {
      final res = await _dio.get<Map<String, dynamic>>(
        'https://get.geojs.io/v1/ip/geo.json',
      );
      final data = res.data;
      if (data == null) return null;
      final lat = double.tryParse('${data['latitude']}');
      final lng = double.tryParse('${data['longitude']}');
      if (lat == null || lng == null) return null;
      return (lat, lng);
    } catch (_) {
      return null;
    }
  }

  static Future<RoadRouteData> fetchRoadRoute(
    double originLat,
    double originLng,
    double destLat,
    double destLng,
  ) async {
    final fallbackKm = calculateRoadDistanceKm(originLat, originLng, destLat, destLng);
    final fallbackMin = math.max(3, ((fallbackKm / 35.0) * 60 + 3).round());
    final fallback = RoadRouteData(
      distanceKm: fallbackKm,
      durationMin: fallbackMin,
      points: [(originLat, originLng), (destLat, destLng)],
      isOsrm: false,
    );

    // 1. Try HIKERS backend OSRM proxy first
    try {
      final res = await _dio.post<Map<String, dynamic>>(
        '${AuthService.baseUrl}/rides/route',
        data: {
          'originLat': originLat,
          'originLng': originLng,
          'destLat': destLat,
          'destLng': destLng,
        },
      );
      final data = res.data;
      if (data != null && data['polyline'] is List) {
        final pts = <(double, double)>[];
        for (final pair in data['polyline'] as List) {
          if (pair is List && pair.length >= 2) {
            final lat = (pair[0] as num?)?.toDouble();
            final lng = (pair[1] as num?)?.toDouble();
            if (lat != null && lng != null) pts.add((lat, lng));
          }
        }
        if (pts.length >= 2) {
          return RoadRouteData(
            distanceKm: ((data['distanceKm'] as num?)?.toDouble() ?? fallbackKm),
            durationMin: ((data['durationMin'] as num?)?.toInt() ?? fallbackMin),
            points: pts,
            isOsrm: data['source'] == 'osrm',
          );
        }
      }
    } catch (_) {}

    // 2. Fallback to direct public OSRM routing
    try {
      final res = await _dio.get<Map<String, dynamic>>(
        'https://router.project-osrm.org/route/v1/driving/$originLng,$originLat;$destLng,$destLat',
        queryParameters: {'overview': 'full', 'geometries': 'geojson'},
      );
      final routes = res.data?['routes'];
      if (routes is List && routes.isNotEmpty) {
        final first = routes.first as Map;
        final geom = first['geometry'];
        final coords = geom is Map ? geom['coordinates'] : null;
        if (coords is List && coords.length >= 2) {
          final step = coords.length > 140 ? (coords.length / 140).ceil() : 1;
          final pts = <(double, double)>[];
          for (var i = 0; i < coords.length; i += step) {
            final c = coords[i] as List;
            pts.add(((c[1] as num).toDouble(), (c[0] as num).toDouble()));
          }
          final last = coords.last as List;
          pts.add(((last[1] as num).toDouble(), (last[0] as num).toDouble()));
          final distKm = math.max(
            1.0,
            double.parse((((first['distance'] as num).toDouble()) / 1000.0).toStringAsFixed(1)),
          );
          final durMin = math.max(3, (((first['duration'] as num).toDouble()) / 60.0).round());
          return RoadRouteData(
            distanceKm: distKm,
            durationMin: durMin,
            points: pts,
            isOsrm: true,
          );
        }
      }
    } catch (_) {}

    return fallback;
  }
}
