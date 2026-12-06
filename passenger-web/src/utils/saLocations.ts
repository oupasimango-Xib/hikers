export type SaRegion = 'Limpopo' | 'Johannesburg' | 'Pretoria' | 'Other SA';

export interface SaPlaceSuggestion {
  id: string;
  name: string;
  subtitle: string;
  fullAddress: string;
  lat: number;
  lng: number;
  region: SaRegion;
  source: 'popular' | 'live';
}

export const POPULAR_SA_PLACES: SaPlaceSuggestion[] = [
  // Limpopo
  { id: 'lp-plk-cbd', name: 'Polokwane CBD', subtitle: 'Polokwane, Limpopo', fullAddress: 'Polokwane CBD, Limpopo', lat: -23.9045, lng: 29.4689, region: 'Limpopo', source: 'popular' },
  { id: 'lp-mall-north', name: 'Mall of the North', subtitle: 'R81, Bendor, Polokwane, Limpopo', fullAddress: 'Mall of the North, R81, Polokwane', lat: -23.8654, lng: 29.5032, region: 'Limpopo', source: 'popular' },
  { id: 'lp-savannah', name: 'Savannah Mall', subtitle: 'Grimm St, Fauna Park, Polokwane', fullAddress: 'Savannah Mall, Polokwane, Limpopo', lat: -23.9122, lng: 29.4765, region: 'Limpopo', source: 'popular' },
  { id: 'lp-peter-mokaba', name: 'Peter Mokaba Stadium', subtitle: 'Magazyn St, Polokwane, Limpopo', fullAddress: 'Peter Mokaba Stadium, Polokwane', lat: -23.9245, lng: 29.4682, region: 'Limpopo', source: 'popular' },
  { id: 'lp-seshego', name: 'Seshego Circle Centre', subtitle: 'Seshego, Polokwane, Limpopo', fullAddress: 'Seshego Circle Centre, Polokwane, Limpopo', lat: -23.8548, lng: 29.3879, region: 'Limpopo', source: 'popular' },
  { id: 'lp-mankweng', name: 'University of Limpopo (Turfloop)', subtitle: 'Mankweng, Sovenga, Limpopo', fullAddress: 'University of Limpopo, Mankweng', lat: -23.8888, lng: 29.7385, region: 'Limpopo', source: 'popular' },
  { id: 'lp-paledi', name: 'Paledi Mall', subtitle: 'Mankweng, Limpopo', fullAddress: 'Paledi Mall, Mankweng, Limpopo', lat: -23.8975, lng: 29.7294, region: 'Limpopo', source: 'popular' },
  { id: 'lp-thohoyandou', name: 'Thohoyandou CBD / Thavhani Mall', subtitle: 'Thohoyandou, Vhembe, Limpopo', fullAddress: 'Thavhani Mall, Thohoyandou, Limpopo', lat: -22.9761, lng: 30.4519, region: 'Limpopo', source: 'popular' },
  { id: 'lp-univen', name: 'University of Venda (UNIVEN)', subtitle: 'University Rd, Thohoyandou, Limpopo', fullAddress: 'University of Venda, Thohoyandou, Limpopo', lat: -22.9781, lng: 30.4439, region: 'Limpopo', source: 'popular' },
  { id: 'lp-tzaneen', name: 'Tzaneen Lifestyle Centre', subtitle: 'Tzaneen, Mopani, Limpopo', fullAddress: 'Tzaneen Lifestyle Centre, Limpopo', lat: -23.8332, lng: 30.1635, region: 'Limpopo', source: 'popular' },
  { id: 'lp-giyani', name: 'Giyani Masingita Mall', subtitle: 'Giyani, Limpopo', fullAddress: 'Masingita Mall, Giyani, Limpopo', lat: -23.3106, lng: 30.7187, region: 'Limpopo', source: 'popular' },
  { id: 'lp-mokopane', name: 'Mokopane Mall / Crossing', subtitle: 'Mokopane, Waterberg, Limpopo', fullAddress: 'Mokopane Crossing, Mokopane, Limpopo', lat: -24.1944, lng: 29.0097, region: 'Limpopo', source: 'popular' },
  { id: 'lp-makhado', name: 'Makhado Crossing (Louis Trichardt)', subtitle: 'Makhado, Limpopo', fullAddress: 'Makhado Crossing, Limpopo', lat: -23.0439, lng: 29.9032, region: 'Limpopo', source: 'popular' },
  { id: 'lp-lephalale', name: 'Lephalale Mall', subtitle: 'Lephalale, Limpopo', fullAddress: 'Lephalale Mall, Limpopo', lat: -23.6667, lng: 27.7500, region: 'Limpopo', source: 'popular' },
  { id: 'lp-burgersfort', name: 'Tubatse Crossing Mall', subtitle: 'Burgersfort, Limpopo', fullAddress: 'Tubatse Crossing Mall, Burgersfort, Limpopo', lat: -24.6776, lng: 30.3316, region: 'Limpopo', source: 'popular' },
  { id: 'lp-bela-bela', name: 'Bela-Bela Waterfront / CBD', subtitle: 'Bela-Bela, Limpopo', fullAddress: 'Bela-Bela CBD, Limpopo', lat: -24.8833, lng: 28.2833, region: 'Limpopo', source: 'popular' },

  // Johannesburg (Gauteng)
  { id: 'jhb-sandton', name: 'Sandton City & Gautrain Station', subtitle: 'Sandhurst, Sandton, Johannesburg', fullAddress: 'Sandton Gautrain Station, Johannesburg', lat: -26.1076, lng: 28.0567, region: 'Johannesburg', source: 'popular' },
  { id: 'jhb-rosebank', name: 'Rosebank Mall & Gautrain', subtitle: 'Oxford Rd, Rosebank, Johannesburg', fullAddress: 'Rosebank Mall, Oxford Rd, Johannesburg', lat: -26.1450, lng: 28.0416, region: 'Johannesburg', source: 'popular' },
  { id: 'jhb-ortambo', name: 'O.R. Tambo International Airport', subtitle: 'Kempton Park, Ekurhuleni, Gauteng', fullAddress: 'O.R. Tambo International Airport, Kempton Park', lat: -26.1367, lng: 28.2411, region: 'Johannesburg', source: 'popular' },
  { id: 'jhb-midrand', name: 'Mall of Africa (Midrand)', subtitle: 'Waterfall City, Midrand, Gauteng', fullAddress: 'Mall of Africa, Waterfall City, Midrand', lat: -26.0148, lng: 28.1074, region: 'Johannesburg', source: 'popular' },
  { id: 'jhb-braam', name: 'Wits University / Braamfontein', subtitle: 'Jorissen St, Braamfontein, Johannesburg', fullAddress: 'Wits University, Braamfontein, Johannesburg', lat: -26.1929, lng: 28.0305, region: 'Johannesburg', source: 'popular' },
  { id: 'jhb-park', name: 'Johannesburg Park Station / CBD', subtitle: 'Rissik St, Johannesburg CBD', fullAddress: 'Park Station, Johannesburg CBD', lat: -26.1977, lng: 28.0422, region: 'Johannesburg', source: 'popular' },
  { id: 'jhb-soweto', name: 'Maponya Mall (Soweto)', subtitle: 'Chris Hani Rd, Klipspruit, Soweto', fullAddress: 'Maponya Mall, Klipspruit, Soweto', lat: -26.2597, lng: 27.9022, region: 'Johannesburg', source: 'popular' },
  { id: 'jhb-fourways', name: 'Fourways Mall', subtitle: 'William Nicol Dr, Fourways, Johannesburg', fullAddress: 'Fourways Mall, Fourways, Johannesburg', lat: -26.0191, lng: 28.0044, region: 'Johannesburg', source: 'popular' },
  { id: 'jhb-maboneng', name: 'Maboneng Precinct', subtitle: 'Fox St, Johannesburg', fullAddress: 'Maboneng Precinct, Johannesburg', lat: -26.2044, lng: 28.0603, region: 'Johannesburg', source: 'popular' },
  { id: 'jhb-eastgate', name: 'Eastgate Shopping Centre', subtitle: 'Bedfordview, Johannesburg', fullAddress: 'Eastgate Shopping Centre, Bedfordview', lat: -26.1785, lng: 28.1170, region: 'Johannesburg', source: 'popular' },
  { id: 'jhb-randburg', name: 'Randburg Square', subtitle: 'Ferndale, Randburg, Johannesburg', fullAddress: 'Randburg Square, Randburg, Johannesburg', lat: -26.0941, lng: 28.0061, region: 'Johannesburg', source: 'popular' },
  { id: 'jhb-lanseria', name: 'Lanseria International Airport', subtitle: 'Lanseria, Gauteng', fullAddress: 'Lanseria International Airport, Gauteng', lat: -25.9385, lng: 27.9261, region: 'Johannesburg', source: 'popular' },

  // Pretoria / Tshwane (Gauteng)
  { id: 'pta-hatfield', name: 'Hatfield Gautrain Station', subtitle: 'Grosvenor St, Hatfield, Pretoria', fullAddress: 'Hatfield Gautrain Station, Pretoria', lat: -25.7479, lng: 28.2379, region: 'Pretoria', source: 'popular' },
  { id: 'pta-up', name: 'University of Pretoria (Tuks)', subtitle: 'Lynnwood Rd, Hatfield, Pretoria', fullAddress: 'University of Pretoria, Hatfield, Pretoria', lat: -25.7545, lng: 28.2314, region: 'Pretoria', source: 'popular' },
  { id: 'pta-menlyn', name: 'Menlyn Maine & Menlyn Park', subtitle: 'Atterbury Rd, Menlyn, Pretoria', fullAddress: 'Menlyn Maine Central Square, Pretoria', lat: -25.7867, lng: 28.2797, region: 'Pretoria', source: 'popular' },
  { id: 'pta-cbd', name: 'Pretoria CBD / Church Square', subtitle: 'Pretoria Central, Tshwane', fullAddress: 'Church Square, Pretoria CBD', lat: -25.7461, lng: 28.1881, region: 'Pretoria', source: 'popular' },
  { id: 'pta-centurion', name: 'Centurion Mall & Gautrain', subtitle: 'Heuwel Ave, Centurion, Pretoria', fullAddress: 'Centurion Mall, Heuwel Ave, Pretoria', lat: -25.8594, lng: 28.1869, region: 'Pretoria', source: 'popular' },
  { id: 'pta-brooklyn', name: 'Brooklyn Mall', subtitle: 'Fehrsen St, Brooklyn, Pretoria', fullAddress: 'Brooklyn Mall, Pretoria', lat: -25.7717, lng: 28.2351, region: 'Pretoria', source: 'popular' },
  { id: 'pta-sunnyside', name: 'Sunnypark Shopping Centre', subtitle: 'Sunnyside, Pretoria', fullAddress: 'Sunnypark, Sunnyside, Pretoria', lat: -25.7541, lng: 28.2036, region: 'Pretoria', source: 'popular' },
  { id: 'pta-soshanguve', name: 'Soshanguve Crossing Mall', subtitle: 'Ruth First Rd, Soshanguve, Pretoria', fullAddress: 'Soshanguve Crossing, Pretoria', lat: -25.5177, lng: 28.1003, region: 'Pretoria', source: 'popular' },
  { id: 'pta-wonderpark', name: 'Wonderpark Shopping Centre', subtitle: 'Karenpark, Pretoria North', fullAddress: 'Wonderpark Shopping Centre, Pretoria North', lat: -25.6730, lng: 28.1112, region: 'Pretoria', source: 'popular' },
  { id: 'pta-mamelodi', name: 'Mams Mall (Mamelodi)', subtitle: 'Tsamaya Rd, Mamelodi, Pretoria', fullAddress: 'Mams Mall, Mamelodi, Pretoria', lat: -25.7136, lng: 28.3976, region: 'Pretoria', source: 'popular' },
  { id: 'pta-hammanskraal', name: 'Jubilee Mall (Hammanskraal)', subtitle: 'Hammanskraal, Gauteng', fullAddress: 'Jubilee Mall, Hammanskraal', lat: -25.4024, lng: 28.2695, region: 'Pretoria', source: 'popular' },
];

export function inferRegionFromCoords(lat: number, lng: number, text = ''): SaRegion {
  const lower = text.toLowerCase();
  if (
    lower.includes('limpopo') ||
    lower.includes('polokwane') ||
    lower.includes('mankweng') ||
    lower.includes('thohoyandou') ||
    lower.includes('tzaneen') ||
    lower.includes('giyani') ||
    lower.includes('mokopane') ||
    lower.includes('seshego') ||
    lat > -24.95
  ) {
    return 'Limpopo';
  }
  if (
    lower.includes('pretoria') ||
    lower.includes('tshwane') ||
    lower.includes('hatfield') ||
    lower.includes('menlyn') ||
    lower.includes('centurion') ||
    lower.includes('soshanguve') ||
    lower.includes('mamelodi') ||
    (lat <= -24.95 && lat > -25.95 && lng > 27.8 && lng < 28.6)
  ) {
    return 'Pretoria';
  }
  if (
    lower.includes('johannesburg') ||
    lower.includes('sandton') ||
    lower.includes('rosebank') ||
    lower.includes('soweto') ||
    lower.includes('midrand') ||
    lower.includes('gauteng') ||
    (lat <= -25.95 && lat > -26.6 && lng > 27.5 && lng < 28.6)
  ) {
    return 'Johannesburg';
  }
  return 'Other SA';
}

export function calculateRoadDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const straightKm = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  // Multiply straight-line distance by 1.25x for realistic SA road distance
  return Math.max(1.5, Number((straightKm * 1.25).toFixed(1)));
}

export function filterPopularPlaces(query: string): SaPlaceSuggestion[] {
  const q = query.trim().toLowerCase();
  if (!q) return POPULAR_SA_PLACES.slice(0, 6);
  const tokens = q.split(/\s+/).filter(Boolean);
  return POPULAR_SA_PLACES.filter((place) => {
    const haystack = `${place.name} ${place.subtitle} ${place.fullAddress} ${place.region}`.toLowerCase();
    return tokens.every((t) => haystack.includes(t));
  }).slice(0, 6);
}

export async function searchSouthAfricaLocations(
  query: string,
  signal?: AbortSignal,
): Promise<SaPlaceSuggestion[]> {
  const localMatches = filterPopularPlaces(query);
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return localMatches;
  }

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=za&limit=6&addressdetails=1&q=${encodeURIComponent(
      trimmed,
    )}`;
    const res = await fetch(url, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return localMatches;
    const rows = (await res.json()) as Array<{
      place_id: number;
      display_name: string;
      name?: string;
      lat: string;
      lon: string;
      address?: Record<string, string>;
    }>;

    const liveResults: SaPlaceSuggestion[] = rows
      .filter((r) => Number.isFinite(Number(r.lat)) && Number.isFinite(Number(r.lon)))
      .map((r) => {
        const lat = Number(r.lat);
        const lng = Number(r.lon);
        const parts = r.display_name.split(',').map((p) => p.trim());
        const primary = r.name && r.name.trim().length > 0 ? r.name.trim() : parts[0] || r.display_name;
        const subtitle = parts.slice(1, 4).join(', ') || 'South Africa';
        const fullAddress = parts.slice(0, 3).join(', ');
        return {
          id: `osm-${r.place_id}`,
          name: primary,
          subtitle,
          fullAddress,
          lat,
          lng,
          region: inferRegionFromCoords(lat, lng, r.display_name),
          source: 'live' as const,
        };
      });

    // Deduplicate local + live suggestions by normalized name
    const seen = new Set<string>();
    const merged: SaPlaceSuggestion[] = [];
    for (const item of [...localMatches, ...liveResults]) {
      const key = `${item.name.toLowerCase()}-${item.lat.toFixed(2)}-${item.lng.toFixed(2)}`;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
    }
    return merged.slice(0, 7);
  } catch {
    return localMatches;
  }
}

export interface DetectedLocationResult {
  lat: number;
  lng: number;
  name: string;
  fullAddress: string;
  region: SaRegion;
  source: 'gps' | 'approximate';
}

export async function reverseGeocodeLocation(
  lat: number,
  lng: number,
): Promise<{ name: string; fullAddress: string; region: SaRegion }> {
  const fallbackRegion = inferRegionFromCoords(lat, lng);
  const fallbackCoordLabel = `Current Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      String(lat),
    )}&lon=${encodeURIComponent(String(lng))}&zoom=18&addressdetails=1`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return { name: fallbackCoordLabel, fullAddress: fallbackCoordLabel, region: fallbackRegion };
    }
    const data = (await res.json()) as {
      name?: string;
      display_name?: string;
      address?: Record<string, string>;
    };
    const addr = data.address || {};
    const streetPart = [addr.house_number, addr.road].filter(Boolean).join(' ').trim();
    const suburb = addr.suburb || addr.neighbourhood || addr.residential || addr.village || '';
    const city = addr.city || addr.town || addr.municipality || addr.county || addr.state || '';
    const parts = [streetPart || data.name || '', suburb, city]
      .map((s) => s.trim())
      .filter((s, idx, arr) => s.length > 0 && arr.indexOf(s) === idx);

    const displayParts = (data.display_name || '')
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);

    const fullAddress =
      parts.length > 0
        ? parts.slice(0, 3).join(', ')
        : displayParts.slice(0, 3).join(', ') || fallbackCoordLabel;
    const name = parts[0] || displayParts[0] || fallbackCoordLabel;
    const region = inferRegionFromCoords(lat, lng, `${fullAddress} ${data.display_name || ''}`);

    return { name, fullAddress, region };
  } catch {
    return { name: fallbackCoordLabel, fullAddress: fallbackCoordLabel, region: fallbackRegion };
  }
}

function getBrowserPosition(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Browser geolocation is not supported on this device.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

async function detectIpApproximateLocation(): Promise<{ lat: number; lng: number } | null> {
  try {
    const res = await fetch('https://get.geojs.io/v1/ip/geo.json', {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { latitude?: string; longitude?: string };
    const lat = Number(data.latitude);
    const lng = Number(data.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      return { lat, lng };
    }
    return null;
  } catch {
    return null;
  }
}

export async function detectCurrentLocation(options?: {
  allowIpFallback?: boolean;
}): Promise<DetectedLocationResult> {
  const allowIpFallback = options?.allowIpFallback ?? true;

  let coords: { lat: number; lng: number } | null = null;
  let source: 'gps' | 'approximate' = 'gps';
  let lastErrorMsg = 'Unable to detect your current location.';

  // 1. Try high-accuracy GPS first
  try {
    const pos = await getBrowserPosition({
      enableHighAccuracy: true,
      timeout: 7000,
      maximumAge: 30000,
    });
    coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    source = 'gps';
  } catch (err: any) {
    const code = err?.code;
    if (code === 1) {
      lastErrorMsg = 'Location permission denied. Allow location access in your browser settings.';
    } else {
      // 2. Fallback to standard network/Wi-Fi geolocation (works reliably on laptops/desktops)
      try {
        const pos = await getBrowserPosition({
          enableHighAccuracy: false,
          timeout: 8000,
          maximumAge: 120000,
        });
        coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        source = 'gps';
      } catch (fallbackErr: any) {
        if (fallbackErr?.code === 1) {
          lastErrorMsg = 'Location permission denied. Allow location access in your browser settings.';
        } else {
          lastErrorMsg = 'GPS signal unavailable. Please check device Location Services.';
        }
      }
    }
  }

  // 3. Optional approximate IP fallback if browser GPS is unavailable/blocked
  if (!coords && allowIpFallback) {
    const approx = await detectIpApproximateLocation();
    if (approx) {
      coords = approx;
      source = 'approximate';
    }
  }

  if (!coords) {
    throw new Error(lastErrorMsg);
  }

  const geocoded = await reverseGeocodeLocation(coords.lat, coords.lng);
  return {
    lat: coords.lat,
    lng: coords.lng,
    name: geocoded.name,
    fullAddress: geocoded.fullAddress,
    region: geocoded.region,
    source,
  };
}

export interface RoadRouteInfo {
  distanceKm: number;
  durationMin: number;
  polyline: Array<[number, number]>;
  source: 'osrm' | 'fallback';
}

export async function fetchRoadRoute(
  apiBase: string,
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number,
): Promise<RoadRouteInfo> {
  const fallbackKm = calculateRoadDistanceKm(originLat, originLng, destLat, destLng);
  const fallbackMin = Math.max(3, Math.round((fallbackKm / 35) * 60 + 3));
  const fallback: RoadRouteInfo = {
    distanceKm: fallbackKm,
    durationMin: fallbackMin,
    polyline: [
      [originLat, originLng],
      [destLat, destLng],
    ],
    source: 'fallback',
  };

  try {
    const res = await fetch(`${apiBase}/rides/route`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ originLat, originLng, destLat, destLng }),
    });
    if (res.ok) {
      const data = (await res.json()) as RoadRouteInfo;
      if (typeof data?.distanceKm === 'number' && Array.isArray(data?.polyline)) {
        return data;
      }
    }
  } catch {}

  try {
    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${destLng},${destLat}?overview=full&geometries=geojson`;
    const res = await fetch(osrmUrl, { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const data = (await res.json()) as {
        routes?: Array<{
          distance: number;
          duration: number;
          geometry?: { coordinates?: Array<[number, number]> };
        }>;
      };
      const first = data?.routes?.[0];
      if (first && Array.isArray(first.geometry?.coordinates)) {
        return {
          distanceKm: Math.max(1, Number((first.distance / 1000).toFixed(1))),
          durationMin: Math.max(3, Math.round(first.duration / 60)),
          polyline: first.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
          source: 'osrm',
        };
      }
    }
  } catch {}

  return fallback;
}
