import React, { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { Plus, Minus, Navigation, Car, MapPin, Flag, KeyRound, LocateFixed } from 'lucide-react';
import {
  getGoogleMapsApiKey,
  loadGoogleMapsApi,
  saveGoogleMapsApiKey,
} from '../utils/googleMapsLoader';

const API_BASE = 'http://localhost:4000';

export interface LiveMapDriver {
  driverId: string;
  driverName: string;
  vehiclePlate: string;
  vehicleClass: string;
  lat: number;
  lng: number;
  heading?: number;
  isOnline: boolean;
}

interface PassengerMapProps {
  region: 'Limpopo' | 'Johannesburg' | 'Pretoria' | 'Other SA';
  originLabel: string;
  destLabel: string;
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
  distanceKm: number;
  nearbyCount: number;
  driverName?: string;
  driverPlate?: string;
  rideStatus: 'idle' | 'matching' | 'en_route' | 'rating';
  onUseCurrentLocation?: (lat: number, lng: number) => void;
}

const REGION_LANDMARKS: Record<
  PassengerMapProps['region'],
  {
    centerTitle: string;
    highways: string[];
    landmarks: { name: string; x: number; y: number }[];
    parks: { name: string; x: number; y: number }[];
  }
> = {
  Johannesburg: {
    centerTitle: 'JOHANNESBURG CENTRAL',
    highways: ['M1', 'M2', 'N1', 'N3'],
    landmarks: [
      { name: 'Sandton Gautrain', x: 56, y: 18 },
      { name: 'Rosebank Mall', x: 48, y: 31 },
      { name: 'Wits / Braamfontein', x: 35, y: 50 },
      { name: 'O.R. Tambo Airport', x: 84, y: 36 },
      { name: 'Soweto / Maponya', x: 18, y: 74 },
      { name: 'Johannesburg Stadium', x: 74, y: 55 },
    ],
    parks: [
      { name: 'Zoo Lake Park', x: 40, y: 24 },
      { name: 'Houghton Golf', x: 67, y: 26 },
    ],
  },
  Limpopo: {
    centerTitle: 'POLOKWANE • LIMPOPO',
    highways: ['N1', 'R71', 'R81', 'R101'],
    landmarks: [
      { name: 'Polokwane CBD', x: 34, y: 52 },
      { name: 'Mall of the North', x: 52, y: 35 },
      { name: 'Peter Mokaba Stadium', x: 28, y: 67 },
      { name: 'Mankweng (UL Turfloop)', x: 74, y: 54 },
      { name: 'Thohoyandou / Sibasa', x: 82, y: 20 },
      { name: 'Tzaneen Hub', x: 79, y: 76 },
    ],
    parks: [
      { name: 'Polokwane Reserve', x: 38, y: 78 },
      { name: 'Turfloop Nature', x: 64, y: 40 },
    ],
  },
  Pretoria: {
    centerTitle: 'PRETORIA / TSHWANE',
    highways: ['N1', 'N4', 'R21', 'M1'],
    landmarks: [
      { name: 'Hatfield Gautrain', x: 46, y: 40 },
      { name: 'Menlyn Maine', x: 68, y: 56 },
      { name: 'Pretoria CBD', x: 28, y: 46 },
      { name: 'Centurion Mall', x: 32, y: 78 },
      { name: 'Soshanguve Crossing', x: 22, y: 18 },
      { name: 'Wonderpark North', x: 42, y: 22 },
    ],
    parks: [
      { name: 'Union Buildings', x: 36, y: 36 },
      { name: 'Groenkloof Reserve', x: 46, y: 64 },
    ],
  },
  'Other SA': {
    centerTitle: 'SOUTH AFRICA NATIONAL',
    highways: ['N1', 'N2', 'N3', 'M3'],
    landmarks: [
      { name: 'V&A Waterfront CPT', x: 24, y: 40 },
      { name: 'Cape Town CBD', x: 34, y: 56 },
      { name: 'Durban Umhlanga', x: 74, y: 44 },
      { name: 'King Shaka Airport', x: 80, y: 24 },
    ],
    parks: [
      { name: 'Green Point Park', x: 18, y: 30 },
      { name: 'Kirstenbosch', x: 32, y: 74 },
    ],
  },
};

function buildInitialDrivers(
  originLat: number,
  originLng: number,
  driverName?: string,
  driverPlate?: string,
): LiveMapDriver[] {
  return [
    {
      driverId: 'sim-drv-1',
      driverName: driverName || 'Sipho Ndlovu',
      vehiclePlate: driverPlate || 'GP 849-210',
      vehicleClass: 'standard',
      lat: originLat + 0.008,
      lng: originLng - 0.009,
      heading: 35,
      isOnline: true,
    },
    {
      driverId: 'sim-drv-2',
      driverName: 'Kabelo Mampa',
      vehiclePlate: 'LP 409-882',
      vehicleClass: 'comfort',
      lat: originLat - 0.006,
      lng: originLng + 0.011,
      heading: 220,
      isOnline: true,
    },
    {
      driverId: 'sim-drv-3',
      driverName: 'Mpho Chauke',
      vehiclePlate: 'GP 718-304',
      vehicleClass: 'xl',
      lat: originLat + 0.012,
      lng: originLng + 0.005,
      heading: 140,
      isOnline: true,
    },
    {
      driverId: 'sim-drv-4',
      driverName: 'Thabo Mokoena',
      vehiclePlate: 'GP 512-998',
      vehicleClass: 'bakkie',
      lat: originLat - 0.011,
      lng: originLng - 0.005,
      heading: 85,
      isOnline: true,
    },
  ];
}

export const PassengerMap: React.FC<PassengerMapProps> = ({
  region,
  originLabel,
  destLabel,
  originLat,
  originLng,
  destLat,
  destLng,
  distanceKm,
  nearbyCount,
  driverName,
  driverPlate,
  rideStatus,
  onUseCurrentLocation,
}) => {
  const [zoom, setZoom] = useState<number>(1);
  const [apiKey, setApiKey] = useState<string>(() => getGoogleMapsApiKey());
  const [showKeyPrompt, setShowKeyPrompt] = useState(false);
  const [keyDraft, setKeyDraft] = useState(apiKey);
  const [mapsSdkReady, setMapsSdkReady] = useState(false);
  const [mapsSdkError, setMapsSdkError] = useState<string | null>(null);
  const [fallbackMode, setFallbackMode] = useState<'embed' | 'radar'>('embed');
  const [liveDrivers, setLiveDrivers] = useState<LiveMapDriver[]>(() =>
    buildInitialDrivers(originLat, originLng, driverName, driverPlate),
  );
  const [socketConnected, setSocketConnected] = useState(false);
  const [locating, setLocating] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const driverMarkersRef = useRef<Record<string, any>>({});
  const routeOverlayRef = useRef<{ origin?: any; dest?: any; polyline?: any; renderer?: any }>({});

  const meta = REGION_LANDMARKS[region];

  // Fetch initial nearby drivers & subscribe to real-time Socket.IO driver telemetry
  useEffect(() => {
    let active = true;
    const loadNearby = async () => {
      try {
        const res = await fetch(
          `${API_BASE}/drivers/nearby?lat=${originLat}&lng=${originLng}&radius=35`,
        );
        if (res.ok) {
          const list = await res.json();
          if (active && Array.isArray(list) && list.length > 0) {
            setLiveDrivers(list);
            return;
          }
        }
      } catch {}
      if (active) {
        setLiveDrivers(buildInitialDrivers(originLat, originLng, driverName, driverPlate));
      }
    };
    loadNearby();

    const socket = io(API_BASE, { transports: ['websocket', 'polling'] });
    socket.on('connect', () => {
      if (!active) return;
      setSocketConnected(true);
      socket.emit('join_room', { room: 'drivers:live' });
    });
    socket.on('disconnect', () => {
      if (active) setSocketConnected(false);
    });
    socket.on('driver:location_changed', (loc: LiveMapDriver) => {
      if (!active || typeof loc?.lat !== 'number' || typeof loc?.lng !== 'number') return;
      setLiveDrivers((prev) => {
        const idx = prev.findIndex((d) => d.driverId === loc.driverId);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = loc;
          return next;
        }
        return [loc, ...prev];
      });
    });

    return () => {
      active = false;
      socket.disconnect();
    };
  }, [originLat, originLng, driverName, driverPlate]);

  // Smooth real-time vehicle motion (moves matched driver toward pickup when en_route)
  useEffect(() => {
    const timer = window.setInterval(() => {
      setLiveDrivers((prev) =>
        prev.map((drv, i) => {
          if (rideStatus === 'en_route' && i === 0) {
            const nextLat = drv.lat + (originLat - drv.lat) * 0.12;
            const nextLng = drv.lng + (originLng - drv.lng) * 0.12;
            return { ...drv, lat: nextLat, lng: nextLng };
          }
          const deltaLat = Math.sin(Date.now() / 3000 + i * 2) * 0.00035;
          const deltaLng = Math.cos(Date.now() / 3000 + i * 2) * 0.00035;
          return { ...drv, lat: drv.lat + deltaLat, lng: drv.lng + deltaLng };
        }),
      );
    }, 2200);
    return () => window.clearInterval(timer);
  }, [rideStatus, originLat, originLng]);

  // Initialize interactive Google Maps JS SDK when API key is configured
  useEffect(() => {
    if (!apiKey) {
      setMapsSdkReady(false);
      return;
    }
    let cancelled = false;
    setMapsSdkError(null);
    loadGoogleMapsApi(apiKey)
      .then((gmaps) => {
        if (cancelled || !mapContainerRef.current) return;
        const map = new gmaps.Map(mapContainerRef.current, {
          center: { lat: originLat, lng: originLng },
          zoom: 13,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
        });
        mapInstanceRef.current = map;
        driverMarkersRef.current = {};
        routeOverlayRef.current = {};
        setMapsSdkReady(true);
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setMapsSdkReady(false);
          setMapsSdkError(err.message);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [apiKey]);

  // Sync Origin, Destination & Directions Route on Google Maps SDK
  useEffect(() => {
    const map = mapInstanceRef.current;
    const gmaps = window.google?.maps;
    if (!mapsSdkReady || !map || !gmaps) return;

    const overlays = routeOverlayRef.current;
    overlays.origin?.setMap(null);
    overlays.dest?.setMap(null);
    overlays.polyline?.setMap(null);
    overlays.renderer?.setMap(null);

    overlays.origin = new gmaps.Marker({
      position: { lat: originLat, lng: originLng },
      map,
      title: `Pickup: ${originLabel}`,
      label: { text: 'P', color: '#ffffff', fontWeight: 'bold' },
    });

    overlays.dest = new gmaps.Marker({
      position: { lat: destLat, lng: destLng },
      map,
      title: `Dropoff: ${destLabel}`,
      label: { text: 'D', color: '#ffffff', fontWeight: 'bold' },
    });

    const bounds = new gmaps.LatLngBounds();
    bounds.extend({ lat: originLat, lng: originLng });
    bounds.extend({ lat: destLat, lng: destLng });
    map.fitBounds(bounds, 70);

    const directionsService = new gmaps.DirectionsService();
    const renderer = new gmaps.DirectionsRenderer({
      map,
      suppressMarkers: true,
      polylineOptions: {
        strokeColor: '#0f172a',
        strokeWeight: 5,
        strokeOpacity: 0.9,
      },
    });
    overlays.renderer = renderer;

    directionsService.route(
      {
        origin: { lat: originLat, lng: originLng },
        destination: { lat: destLat, lng: destLng },
        travelMode: gmaps.TravelMode.DRIVING,
      },
      (result: any, status: string) => {
        if (status === 'OK') {
          renderer.setDirections(result);
        } else {
          overlays.polyline = new gmaps.Polyline({
            path: [
              { lat: originLat, lng: originLng },
              { lat: destLat, lng: destLng },
            ],
            geodesic: true,
            strokeColor: '#f59e0b',
            strokeOpacity: 0.9,
            strokeWeight: 4,
            map,
          });
        }
      },
    );
  }, [mapsSdkReady, originLat, originLng, destLat, destLng, originLabel, destLabel]);

  // Stream real-time Driver Marker updates on Google Maps SDK
  useEffect(() => {
    const map = mapInstanceRef.current;
    const gmaps = window.google?.maps;
    if (!mapsSdkReady || !map || !gmaps) return;

    liveDrivers.forEach((drv) => {
      const existing = driverMarkersRef.current[drv.driverId];
      if (existing) {
        existing.setPosition({ lat: drv.lat, lng: drv.lng });
      } else {
        driverMarkersRef.current[drv.driverId] = new gmaps.Marker({
          position: { lat: drv.lat, lng: drv.lng },
          map,
          title: `${drv.driverName} (${drv.vehiclePlate})`,
          icon: {
            path: gmaps.SymbolPath.FORWARD_CLOSED_ARROW,
            scale: 5,
            fillColor: '#f59e0b',
            fillOpacity: 1,
            strokeColor: '#0f172a',
            strokeWeight: 1.5,
            rotation: drv.heading || 0,
          },
        });
      }
    });
  }, [mapsSdkReady, liveDrivers]);

  const handleUseMyGps = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onUseCurrentLocation?.(pos.coords.latitude, pos.coords.longitude);
        if (mapInstanceRef.current) {
          mapInstanceRef.current.panTo({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
        }
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 6000 },
    );
  };

  const handleSaveApiKey = (e: React.FormEvent) => {
    e.preventDefault();
    saveGoogleMapsApiKey(keyDraft);
    setApiKey(keyDraft.trim());
    setShowKeyPrompt(false);
  };

  const googleDirectionsUrl = `https://www.google.com/maps/dir/?api=1&origin=${originLat},${originLng}&destination=${destLat},${destLng}&travelmode=driving`;
  const googleEmbedUrl = `https://maps.google.com/maps?q=${originLat},${originLng}&z=13&output=embed`;

  // Map simulated telemetry pins to radar viewport
  const toPercent = (lat: number, lng: number) => {
    const span = 0.04;
    const x = 50 + ((lng - originLng) / span) * 45;
    const y = 50 - ((lat - originLat) / span) * 45;
    return {
      x: Math.min(88, Math.max(12, x)),
      y: Math.min(82, Math.max(14, y)),
    };
  };

  return (
    <div className="relative w-full h-[560px] lg:h-[640px] rounded-2xl overflow-hidden border border-slate-200 bg-[#eaeef3] shadow-lg select-none">
      {/* Live Interactive Google Maps JS SDK Canvas (when API key is configured) */}
      {apiKey && !mapsSdkError ? (
        <div ref={mapContainerRef} className="w-full h-full" />
      ) : fallbackMode === 'embed' ? (
        <div className="w-full h-full relative">
          <iframe
            title={`Google Map - ${region}`}
            src={googleEmbedUrl}
            className="w-full h-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      ) : (
        /* Interactive Light-Theme Street Canvas fallback */
        <div
          className="w-full h-full transition-transform duration-300 ease-out origin-center relative"
          style={{
            transform: `scale(${zoom})`,
            backgroundImage: `
              linear-gradient(to right, rgba(255,255,255,0.85) 1px, transparent 1px),
              linear-gradient(to bottom, rgba(255,255,255,0.85) 1px, transparent 1px),
              linear-gradient(to right, rgba(203,213,225,0.4) 1px, transparent 1px),
              linear-gradient(to bottom, rgba(203,213,225,0.4) 1px, transparent 1px)
            `,
            backgroundSize: '96px 96px, 96px 96px, 24px 24px, 24px 24px',
          }}
        >
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <path d="M -5 52 Q 30 48, 55 50 T 105 45" fill="none" stroke="#f8fafc" strokeWidth="3.5" />
            <path d="M 48 -5 Q 50 38, 45 65 T 49 105" fill="none" stroke="#f8fafc" strokeWidth="3.2" />
            <path d="M -5 52 Q 30 48, 55 50 T 105 45" fill="none" stroke="#fde68a" strokeWidth="1.2" />
            <path d="M 48 -5 Q 50 38, 45 65 T 49 105" fill="none" stroke="#fde68a" strokeWidth="1.2" />
            <path
              d="M 30 65 C 40 50, 54 46, 70 35"
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.15"
              strokeLinecap="round"
            />
          </svg>

          {meta.landmarks.map((lm) => (
            <div
              key={lm.name}
              style={{ left: `${lm.x}%`, top: `${lm.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            >
              <span className="px-1.5 py-0.5 rounded bg-white/90 border border-slate-200 text-[9px] font-semibold text-slate-600 shadow-sm whitespace-nowrap">
                {lm.name}
              </span>
            </div>
          ))}

          {liveDrivers.map((drv, idx) => {
            const { x, y } = toPercent(drv.lat, drv.lng);
            return (
              <div
                key={drv.driverId}
                style={{ left: `${x}%`, top: `${y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-1000"
                title={`${drv.driverName} (${drv.vehiclePlate})`}
              >
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center shadow border ${
                    rideStatus === 'en_route' && idx === 0
                      ? 'bg-amber-500 text-slate-950 border-white scale-110'
                      : 'bg-slate-900 text-amber-400 border-white'
                  }`}
                >
                  <Car className="w-3.5 h-3.5" />
                </div>
              </div>
            );
          })}

          <div
            style={{ left: '30%', top: '65%' }}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
          >
            <div className="px-2 py-0.5 rounded-md bg-slate-950 text-white text-[10px] font-bold shadow whitespace-nowrap mb-1 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-amber-400" />
              <span className="max-w-[140px] truncate">{originLabel}</span>
            </div>
            <div className="w-4 h-4 rounded-full bg-slate-950 border-2 border-amber-400 shadow-md" />
          </div>

          <div
            style={{ left: '70%', top: '35%' }}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
          >
            <div className="px-2 py-0.5 rounded-md bg-emerald-700 text-white text-[10px] font-bold shadow whitespace-nowrap mb-1 flex items-center gap-1">
              <Flag className="w-3 h-3 text-emerald-200" />
              <span className="max-w-[140px] truncate">{destLabel}</span>
            </div>
            <div className="w-4 h-4 rounded-sm bg-emerald-600 border-2 border-white shadow-md" />
          </div>
        </div>
      )}

      {/* Top Floating Telemetry Pill */}
      <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto bg-white/95 backdrop-blur px-3 py-1.5 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center gap-2 text-xs text-slate-700">
          <Navigation className="w-3.5 h-3.5 text-amber-500" />
          <span className="font-bold text-slate-900">
            {mapsSdkReady ? 'Live Google Maps' : `${region} Google Map`}
          </span>
          <span className="text-slate-300">|</span>
          <span className="font-mono text-[11px]">{distanceKm.toFixed(1)} km</span>
          <span className="text-slate-300">|</span>
          <span className="text-emerald-700 font-bold flex items-center gap-1">
            <span
              className={`w-2 h-2 rounded-full ${
                socketConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
              }`}
            />
            {Math.max(nearbyCount, liveDrivers.length)} live cars
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {!mapsSdkReady && (
            <button
              type="button"
              onClick={() => setFallbackMode((m) => (m === 'embed' ? 'radar' : 'embed'))}
              className="bg-white/95 backdrop-blur px-2.5 py-1.5 rounded-xl border border-slate-200 shadow-sm text-[11px] font-bold text-slate-800 hover:bg-slate-100"
            >
              {fallbackMode === 'embed' ? 'Show Live Cars Overlay' : 'Show Google Map'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowKeyPrompt((v) => !v)}
            title="Configure Google Maps JavaScript API Key"
            className="bg-slate-950/90 text-amber-400 px-2.5 py-1.5 rounded-xl border border-slate-700 shadow-sm text-[11px] font-bold flex items-center gap-1 hover:bg-slate-900"
          >
            <KeyRound className="w-3 h-3" />
            <span>{mapsSdkReady ? 'Maps Key Active' : 'Google Maps Key'}</span>
          </button>
        </div>
      </div>

      {rideStatus === 'en_route' && driverName && (
        <div className="absolute top-14 left-3 pointer-events-auto bg-slate-950 text-white px-3 py-1.5 rounded-xl border border-amber-500/40 shadow-md text-xs flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          <span className="font-bold">{driverName} en route</span>
          <span className="font-mono text-amber-400">{driverPlate}</span>
          {liveDrivers[0] && (
            <span className="font-mono text-[10px] text-slate-400">
              ({liveDrivers[0].lat.toFixed(4)}, {liveDrivers[0].lng.toFixed(4)})
            </span>
          )}
        </div>
      )}

      {/* Optional Google Maps Key Drawer */}
      {showKeyPrompt && (
        <form
          onSubmit={handleSaveApiKey}
          className="absolute top-14 right-3 z-30 w-80 max-w-[90%] bg-slate-950 text-white p-3.5 rounded-xl border border-slate-700 shadow-2xl space-y-2 text-xs"
        >
          <p className="font-bold text-amber-400">Enable Full Google Maps SDK</p>
          <p className="text-[11px] text-slate-300">
            Paste a Google Maps JavaScript API key (or set <code className="text-amber-300">VITE_GOOGLE_MAPS_API_KEY</code> in <code className="text-amber-300">.env</code>) for native moving markers &amp; turn-by-turn routes.
          </p>
          {mapsSdkError && <p className="text-[11px] text-rose-400">{mapsSdkError}</p>}
          <input
            type="text"
            value={keyDraft}
            onChange={(e) => setKeyDraft(e.target.value)}
            placeholder="AIzaSy..."
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white"
          />
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setShowKeyPrompt(false)}
              className="px-2.5 py-1 rounded bg-slate-800 text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1 rounded bg-amber-500 text-slate-950 font-bold"
            >
              Save Key
            </button>
          </div>
        </form>
      )}

      {/* Bottom Left GPS + Open Google Maps Directions */}
      <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur px-3 py-1.5 rounded-lg border border-slate-200 shadow-sm text-[11px] text-slate-600 flex items-center gap-2.5">
        {onUseCurrentLocation && (
          <button
            type="button"
            onClick={handleUseMyGps}
            disabled={locating}
            className="text-amber-600 hover:text-amber-700 font-bold flex items-center gap-1"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span>{locating ? 'Locating...' : 'My GPS'}</span>
          </button>
        )}
        <span className="font-mono">
          {originLat.toFixed(4)}, {originLng.toFixed(4)}
        </span>
        <a
          href={googleDirectionsUrl}
          target="_blank"
          rel="noreferrer"
          className="text-blue-600 hover:underline font-semibold"
        >
          Open Google Maps
        </a>
      </div>

      {/* Bottom Right Map Zoom Controls */}
      {!mapsSdkReady && fallbackMode === 'radar' && (
        <div className="absolute bottom-3 right-3 flex flex-col bg-white rounded-xl border border-slate-200 shadow-md overflow-hidden">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
            title="Zoom in"
            className="p-2.5 hover:bg-slate-100 text-slate-800 border-b border-slate-200"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
            title="Zoom out"
            className="p-2.5 hover:bg-slate-100 text-slate-800"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
