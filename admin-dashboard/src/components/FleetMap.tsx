import React, { useEffect, useRef, useState } from 'react';
import { Car, RefreshCw, Compass, KeyRound } from 'lucide-react';
import {
  getGoogleMapsApiKey,
  loadGoogleMapsApi,
  saveGoogleMapsApiKey,
} from '../utils/googleMapsLoader';

export interface DriverMarker {
  id: string;
  name: string;
  vehicleMake: string;
  vehicleModel: string;
  vehiclePlate: string;
  vehicleClass: string;
  lat: number;
  lng: number;
  isOnline: boolean;
  status: 'idle' | 'en_route_pickup' | 'on_trip';
}

interface FleetMapProps {
  drivers: DriverMarker[];
  onRefresh?: () => void;
}

type FleetRegion = 'all' | 'limpopo' | 'johannesburg' | 'pretoria' | 'coastal';

const DARK_GOOGLE_MAP_STYLES = [
  { elementType: 'geometry', stylers: [{ color: '#0f172a' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0f172a' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#94a3b8' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#1e293b' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#334155' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#020617' }] },
];

export const FleetMap: React.FC<FleetMapProps> = ({ drivers, onRefresh }) => {
  const [selectedDriver, setSelectedDriver] = useState<DriverMarker | null>(null);
  const [activeRegion, setActiveRegion] = useState<FleetRegion>('all');
  const [apiKey, setApiKey] = useState<string>(() => getGoogleMapsApiKey());
  const [keyDraft, setKeyDraft] = useState(apiKey);
  const [showKeyPrompt, setShowKeyPrompt] = useState(false);
  const [mapsSdkReady, setMapsSdkReady] = useState(false);
  const [mapsSdkError, setMapsSdkError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'radar' | 'embed'>('radar');

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<Record<string, any>>({});

  // South African regional telemetry hubs
  const regionConfigs: Record<
    FleetRegion,
    { label: string; name: string; centerLat: number; centerLng: number; zoom: number; latSpan: number; lngSpan: number }
  > = {
    all: {
      label: 'All SA',
      name: 'National SA Telemetry (LP • JHB • PTA)',
      centerLat: -26.2,
      centerLng: 28.05,
      zoom: 6,
      latSpan: 12.5,
      lngSpan: 15.0,
    },
    limpopo: {
      label: 'Limpopo (LP)',
      name: 'Limpopo / Polokwane & Vhembe Hub',
      centerLat: -23.9045,
      centerLng: 29.4689,
      zoom: 11,
      latSpan: 2.2,
      lngSpan: 2.4,
    },
    johannesburg: {
      label: 'Johannesburg (GP)',
      name: 'Johannesburg / Sandton Hub',
      centerLat: -26.2041,
      centerLng: 28.0473,
      zoom: 12,
      latSpan: 0.25,
      lngSpan: 0.3,
    },
    pretoria: {
      label: 'Pretoria (PTA)',
      name: 'Pretoria / Tshwane Hub',
      centerLat: -25.7479,
      centerLng: 28.2293,
      zoom: 12,
      latSpan: 0.25,
      lngSpan: 0.3,
    },
    coastal: {
      label: 'Other SA',
      name: 'Cape Town / Durban & National',
      centerLat: -33.9249,
      centerLng: 18.4241,
      zoom: 12,
      latSpan: 0.2,
      lngSpan: 0.25,
    },
  };

  const currentCity = regionConfigs[activeRegion];

  // Filter drivers belonging to the active region
  const cityDrivers = drivers.filter((d) => {
    if (activeRegion === 'all') return true;
    if (activeRegion === 'limpopo') {
      return d.vehiclePlate.startsWith('LP') || d.lat > -24.8;
    }
    if (activeRegion === 'pretoria') {
      return d.lat <= -24.8 && d.lat > -25.95;
    }
    if (activeRegion === 'johannesburg') {
      return (d.vehiclePlate.startsWith('GP') && d.lat <= -25.95) || (d.lat <= -25.95 && d.lat > -27.5);
    }
    return d.vehiclePlate.startsWith('CA') || d.lat <= -27.5;
  });

  // Load Google Maps SDK when key exists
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
          center: { lat: currentCity.centerLat, lng: currentCity.centerLng },
          zoom: currentCity.zoom,
          styles: DARK_GOOGLE_MAP_STYLES,
          mapTypeControl: false,
          streetViewControl: false,
        });
        mapInstanceRef.current = map;
        markersRef.current = {};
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

  // Recenter Google Maps on region change
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!mapsSdkReady || !map) return;
    map.setCenter({ lat: currentCity.centerLat, lng: currentCity.centerLng });
    map.setZoom(currentCity.zoom);
  }, [mapsSdkReady, activeRegion]);

  // Live update Google Maps Fleet Markers on GPS telemetry updates
  useEffect(() => {
    const map = mapInstanceRef.current;
    const gmaps = window.google?.maps;
    if (!mapsSdkReady || !map || !gmaps) return;

    const activeIds = new Set(cityDrivers.map((d) => d.id));
    Object.keys(markersRef.current).forEach((id) => {
      if (!activeIds.has(id)) {
        markersRef.current[id].setMap(null);
        delete markersRef.current[id];
      }
    });

    cityDrivers.forEach((driver) => {
      const existing = markersRef.current[driver.id];
      if (existing) {
        existing.setPosition({ lat: driver.lat, lng: driver.lng });
      } else {
        const marker = new gmaps.Marker({
          position: { lat: driver.lat, lng: driver.lng },
          map,
          title: `${driver.name} (${driver.vehiclePlate})`,
          label: {
            text: driver.vehiclePlate,
            color: '#f8fafc',
            fontSize: '10px',
            fontWeight: 'bold',
          },
          icon: {
            path: gmaps.SymbolPath.CIRCLE,
            scale: 9,
            fillColor: driver.isOnline ? '#10b981' : '#64748b',
            fillOpacity: 1,
            strokeColor: '#ffffff',
            strokeWeight: 2,
          },
        });
        marker.addListener('click', () => setSelectedDriver(driver));
        markersRef.current[driver.id] = marker;
      }
    });
  }, [mapsSdkReady, cityDrivers]);

  const toMapCoords = (lat: number, lng: number) => {
    const rawX = ((lng - (currentCity.centerLng - currentCity.lngSpan / 2)) / currentCity.lngSpan) * 100;
    const rawY = (((currentCity.centerLat + currentCity.latSpan / 2) - lat) / currentCity.latSpan) * 100;
    return {
      x: Math.min(88, Math.max(12, rawX)),
      y: Math.min(82, Math.max(12, rawY)),
    };
  };

  const handleSaveApiKey = (e: React.FormEvent) => {
    e.preventDefault();
    saveGoogleMapsApiKey(keyDraft);
    setApiKey(keyDraft.trim());
    setShowKeyPrompt(false);
  };

  return (
    <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden flex flex-col h-[650px] shadow-2xl relative">
      {/* Top Map Controls */}
      <div className="p-4 border-b border-slate-800 bg-slate-900/90 backdrop-blur flex flex-wrap items-center justify-between gap-2 z-10">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex flex-wrap bg-slate-800 p-1 rounded-lg border border-slate-700 gap-1">
            {(Object.keys(regionConfigs) as FleetRegion[]).map((key) => (
              <button
                key={key}
                onClick={() => setActiveRegion(key)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
                  activeRegion === key
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {regionConfigs[key].label}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-400 hidden xl:inline">
            {cityDrivers.length} nodes active
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!mapsSdkReady && (
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'radar' ? 'embed' : 'radar'))}
              className="p-1.5 px-2.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-700 text-xs font-semibold"
            >
              {viewMode === 'radar' ? 'Google Map View' : 'Fleet GPS Radar'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowKeyPrompt((v) => !v)}
            className="p-1.5 px-2.5 rounded-lg bg-slate-800 text-amber-400 hover:bg-slate-700 border border-slate-700 text-xs font-semibold flex items-center gap-1"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>{mapsSdkReady ? 'Google Maps Live' : 'Maps API Key'}</span>
          </button>
          {onRefresh && (
            <button
              onClick={onRefresh}
              className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700 text-xs flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sync GPS</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Map Viewport */}
      <div className="relative flex-1 bg-slate-950 overflow-hidden select-none">
        {apiKey && !mapsSdkError ? (
          <div ref={mapContainerRef} className="w-full h-full" />
        ) : viewMode === 'embed' ? (
          <iframe
            title={`HIKERS Google Fleet Map - ${currentCity.label}`}
            src={`https://maps.google.com/maps?q=${currentCity.centerLat},${currentCity.centerLng}&z=${currentCity.zoom}&output=embed`}
            className="w-full h-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        ) : (
          <>
            <div className="absolute inset-0 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:24px_24px] opacity-60" />
            <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-40">
              <line x1="10%" y1="20%" x2="90%" y2="80%" stroke="#334155" strokeWidth="3" />
              <line x1="20%" y1="90%" x2="80%" y2="10%" stroke="#334155" strokeWidth="2" />
              <line x1="5%" y1="50%" x2="95%" y2="50%" stroke="#475569" strokeWidth="4" strokeDasharray="6 6" />
              <line x1="50%" y1="5%" x2="50%" y2="95%" stroke="#334155" strokeWidth="2" />
              <circle cx="50%" cy="50%" r="90" stroke="#f59e0b" strokeWidth="1" fill="none" opacity="0.2" className="animate-pulse" />
              <circle cx="50%" cy="50%" r="180" stroke="#f59e0b" strokeWidth="1" fill="none" opacity="0.1" />
            </svg>

            {cityDrivers.map((driver) => {
              const { x, y } = toMapCoords(driver.lat, driver.lng);
              const isSelected = selectedDriver?.id === driver.id;

              return (
                <button
                  key={driver.id}
                  onClick={() => setSelectedDriver(driver)}
                  style={{ left: `${x}%`, top: `${y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 group transition-all duration-500 hover:scale-125 z-20"
                >
                  <div className="relative flex flex-col items-center">
                    {driver.isOnline && (
                      <span className="absolute -inset-1 rounded-full bg-emerald-400/30 animate-ping" />
                    )}
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shadow-lg border-2 transition-all ${
                        isSelected
                          ? 'bg-amber-400 text-slate-950 border-white scale-110'
                          : driver.vehicleClass === 'bakkie'
                          ? 'bg-amber-600 text-white border-amber-300'
                          : driver.isOnline
                          ? 'bg-emerald-600 text-white border-emerald-300'
                          : 'bg-slate-700 text-slate-300 border-slate-500'
                      }`}
                    >
                      <Car className="w-4 h-4" />
                    </div>
                    <div className="mt-1 px-1.5 py-0.5 rounded bg-slate-900/90 border border-slate-700 text-[9px] font-mono text-slate-200 tracking-wider shadow whitespace-nowrap">
                      {driver.vehiclePlate}
                    </div>
                  </div>
                </button>
              );
            })}
          </>
        )}

        {/* API Key Prompt */}
        {showKeyPrompt && (
          <form
            onSubmit={handleSaveApiKey}
            className="absolute top-4 left-4 z-30 w-80 max-w-[90%] bg-slate-900 border border-slate-700 rounded-xl p-4 shadow-2xl space-y-2 text-xs"
          >
            <p className="font-bold text-amber-400">Configure Live Google Maps Fleet Key</p>
            <p className="text-[11px] text-slate-300">
              Enter your Google Maps JavaScript API key (or set <code className="text-amber-300">VITE_GOOGLE_MAPS_API_KEY</code> in <code className="text-amber-300">.env</code>).
            </p>
            {mapsSdkError && <p className="text-[11px] text-rose-400">{mapsSdkError}</p>}
            <input
              type="text"
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
              placeholder="AIzaSy..."
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowKeyPrompt(false)}
                className="px-2.5 py-1 rounded bg-slate-800 text-slate-300"
              >
                Close
              </button>
              <button
                type="submit"
                className="px-3 py-1 rounded bg-amber-500 text-slate-950 font-bold"
              >
                Activate
              </button>
            </div>
          </form>
        )}

        {/* Center Radar Scanner Icon */}
        <div className="absolute bottom-4 left-4 bg-slate-900/90 backdrop-blur px-3 py-1.5 rounded-lg border border-slate-800 text-[11px] text-slate-300 flex items-center gap-2 z-20">
          <Compass className="w-3.5 h-3.5 text-amber-400 animate-spin" style={{ animationDuration: '8s' }} />
          <span>{currentCity.name}</span>
          <span className="text-slate-600">|</span>
          <span className="text-emerald-400 font-mono">
            {currentCity.centerLat.toFixed(4)}, {currentCity.centerLng.toFixed(4)}
          </span>
        </div>

        {/* Selected Driver Drawer */}
        {selectedDriver && (
          <div className="absolute top-4 right-4 w-72 bg-slate-900/95 backdrop-blur-md rounded-xl border border-slate-700 p-4 shadow-2xl z-30">
            <div className="flex items-start justify-between pb-3 border-b border-slate-800">
              <div>
                <h4 className="font-bold text-slate-100 text-sm">{selectedDriver.name}</h4>
                <p className="text-xs text-amber-400 capitalize">{selectedDriver.vehicleClass} Driver</p>
              </div>
              <button
                onClick={() => setSelectedDriver(null)}
                className="text-slate-400 hover:text-slate-200 text-xs px-1.5 py-0.5 rounded bg-slate-800"
              >
                ✕
              </button>
            </div>

            <div className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Vehicle:</span>
                <span className="font-semibold text-slate-200">
                  {selectedDriver.vehicleMake} {selectedDriver.vehicleModel}
                </span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>License Plate:</span>
                <span className="font-mono font-bold text-amber-300 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
                  {selectedDriver.vehiclePlate}
                </span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Status:</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    selectedDriver.isOnline
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      : 'bg-slate-700 text-slate-400'
                  }`}
                >
                  {selectedDriver.isOnline ? 'Online / Ready' : 'Offline'}
                </span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>GPS Location:</span>
                <span className="font-mono text-slate-300">
                  {selectedDriver.lat.toFixed(4)}, {selectedDriver.lng.toFixed(4)}
                </span>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800 flex gap-2">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${selectedDriver.lat},${selectedDriver.lng}`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 py-1.5 text-center bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-xs shadow"
              >
                Locate on Google Maps
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
