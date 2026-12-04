import React, { useState } from 'react';
import { Car, RefreshCw, Compass } from 'lucide-react';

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

export const FleetMap: React.FC<FleetMapProps> = ({ drivers, onRefresh }) => {
  const [selectedDriver, setSelectedDriver] = useState<DriverMarker | null>(null);
  const [activeRegion, setActiveRegion] = useState<FleetRegion>('all');

  // South African regional telemetry hubs
  const regionConfigs: Record<
    FleetRegion,
    { label: string; name: string; centerLat: number; centerLng: number; latSpan: number; lngSpan: number }
  > = {
    all: {
      label: 'All SA',
      name: 'National SA Telemetry (LP • JHB • PTA)',
      centerLat: -28.0,
      centerLng: 25.0,
      latSpan: 12.5,
      lngSpan: 15.0,
    },
    limpopo: {
      label: 'Limpopo (LP)',
      name: 'Limpopo / Polokwane & Vhembe Hub',
      centerLat: -23.9045,
      centerLng: 29.4689,
      latSpan: 2.2,
      lngSpan: 2.4,
    },
    johannesburg: {
      label: 'Johannesburg (GP)',
      name: 'Johannesburg / Sandton Hub',
      centerLat: -26.2041,
      centerLng: 28.0473,
      latSpan: 0.25,
      lngSpan: 0.3,
    },
    pretoria: {
      label: 'Pretoria (PTA)',
      name: 'Pretoria / Tshwane Hub',
      centerLat: -25.7479,
      centerLng: 28.2293,
      latSpan: 0.25,
      lngSpan: 0.3,
    },
    coastal: {
      label: 'Other SA',
      name: 'Cape Town / Durban & National',
      centerLat: -33.9249,
      centerLng: 18.4241,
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

  // Convert GPS lat/lng to percentage coordinates on map canvas
  const toMapCoords = (lat: number, lng: number) => {
    const rawX = ((lng - (currentCity.centerLng - currentCity.lngSpan / 2)) / currentCity.lngSpan) * 100;
    const rawY = (((currentCity.centerLat + currentCity.latSpan / 2) - lat) / currentCity.latSpan) * 100;
    return {
      x: Math.min(88, Math.max(12, rawX)),
      y: Math.min(82, Math.max(12, rawY)),
    };
  };

  return (
    <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden flex flex-col h-[650px] shadow-2xl relative">
      {/* Top Map Controls */}
      <div className="p-4 border-b border-slate-800 bg-slate-900/90 backdrop-blur flex items-center justify-between z-10">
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
        {/* Stylized Dark Grid Map */}
        <div className="absolute inset-0 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:24px_24px] opacity-60" />

        {/* City Road Network Vector Simulation */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-40">
          <line x1="10%" y1="20%" x2="90%" y2="80%" stroke="#334155" strokeWidth="3" />
          <line x1="20%" y1="90%" x2="80%" y2="10%" stroke="#334155" strokeWidth="2" />
          <line x1="5%" y1="50%" x2="95%" y2="50%" stroke="#475569" strokeWidth="4" strokeDasharray="6 6" />
          <line x1="50%" y1="5%" x2="50%" y2="95%" stroke="#334155" strokeWidth="2" />
          <circle cx="50%" cy="50%" r="90" stroke="#f59e0b" strokeWidth="1" fill="none" opacity="0.2" className="animate-pulse" />
          <circle cx="50%" cy="50%" r="180" stroke="#f59e0b" strokeWidth="1" fill="none" opacity="0.1" />
        </svg>

        {/* Center Radar Scanner Icon */}
        <div className="absolute bottom-4 left-4 bg-slate-900/80 backdrop-blur px-3 py-1.5 rounded-lg border border-slate-800 text-[11px] text-slate-400 flex items-center gap-2">
          <Compass className="w-3.5 h-3.5 text-amber-400 animate-spin" style={{ animationDuration: '8s' }} />
          <span>{currentCity.name}</span>
          <span className="text-slate-600">|</span>
          <span className="text-emerald-400 font-mono">
            {currentCity.centerLat.toFixed(4)}, {currentCity.centerLng.toFixed(4)}
          </span>
        </div>

        {/* Driver Markers */}
        {cityDrivers.map((driver) => {
          const { x, y } = toMapCoords(driver.lat, driver.lng);
          const isSelected = selectedDriver?.id === driver.id;

          return (
            <button
              key={driver.id}
              onClick={() => setSelectedDriver(driver)}
              style={{ left: `${x}%`, top: `${y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 group transition-transform duration-500 hover:scale-125 z-20"
            >
              <div className="relative flex flex-col items-center">
                {/* Ping animation if online */}
                {driver.isOnline && (
                  <span className="absolute -inset-1 rounded-full bg-emerald-400/30 animate-ping" />
                )}

                {/* Marker Pin */}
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

                {/* Plate Pill */}
                <div className="mt-1 px-1.5 py-0.5 rounded bg-slate-900/90 border border-slate-700 text-[9px] font-mono text-slate-200 tracking-wider shadow whitespace-nowrap">
                  {driver.vehiclePlate}
                </div>
              </div>
            </button>
          );
        })}

        {/* Selected Driver Drawer / Popover */}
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
              <button className="flex-1 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-xs shadow">
                Dispatch Ride
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
