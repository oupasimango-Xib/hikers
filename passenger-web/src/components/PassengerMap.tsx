import React, { useState } from 'react';
import { Plus, Minus, Navigation, Car, MapPin, Flag } from 'lucide-react';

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

const NEARBY_CAR_POSITIONS = [
  { x: 43, y: 46, deg: 15 },
  { x: 52, y: 49, deg: -35 },
  { x: 58, y: 44, deg: 75 },
  { x: 47, y: 56, deg: 120 },
  { x: 63, y: 52, deg: -80 },
  { x: 39, y: 38, deg: 45 },
  { x: 66, y: 37, deg: -15 },
  { x: 54, y: 63, deg: 165 },
];

export const PassengerMap: React.FC<PassengerMapProps> = ({
  region,
  originLabel,
  destLabel,
  originLat,
  originLng,
  distanceKm,
  nearbyCount,
  driverName,
  driverPlate,
  rideStatus,
}) => {
  const [zoom, setZoom] = useState<number>(1);
  const meta = REGION_LANDMARKS[region];

  return (
    <div className="relative w-full h-[560px] lg:h-[640px] rounded-2xl overflow-hidden border border-slate-200 bg-[#eaeef3] shadow-lg select-none">
      {/* Zoomable Light-Theme Street Canvas (Uber Web aesthetic) */}
      <div
        className="absolute inset-0 transition-transform duration-300 ease-out"
        style={{ transform: `scale(${zoom})`, transformOrigin: '50% 50%' }}
      >
        {/* Subtle Urban Block Grid & Arterial Roads */}
        <svg className="w-full h-full" viewBox="0 0 1000 700" preserveAspectRatio="none">
          {/* City block grid lines */}
          <g stroke="#dce2e9" strokeWidth="2">
            {Array.from({ length: 14 }).map((_, i) => (
              <line key={`v-${i}`} x1={i * 75} y1="0" x2={i * 75} y2="700" />
            ))}
            {Array.from({ length: 10 }).map((_, i) => (
              <line key={`h-${i}`} x1="0" y1={i * 72} x2="1000" y2={i * 72} />
            ))}
          </g>

          {/* Regional Arterials / Highways */}
          <g fill="none" stroke="#9eb5e5" strokeWidth="7" strokeLinecap="round">
            <path d="M 40 520 Q 340 460 640 480 T 980 410" />
            <path d="M 460 20 Q 490 260 510 420 T 620 680" />
            <path d="M 120 140 Q 410 290 880 120" />
          </g>
          <g fill="none" stroke="#b9c8eb" strokeWidth="4" strokeLinecap="round">
            <path d="M 140 660 L 820 180" />
            <path d="M 70 300 L 920 560" />
          </g>

          {/* Active Route Polyline (Pickup -> Dropoff) */}
          <path
            d="M 290 410 L 420 350 L 560 390 L 700 245"
            fill="none"
            stroke="#0f172a"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M 290 410 L 420 350 L 560 390 L 700 245"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="3"
            strokeDasharray="10 8"
            strokeLinecap="round"
          />
        </svg>

        {/* Green Park Areas */}
        {meta.parks.map((p) => (
          <div
            key={p.name}
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 rounded-full bg-emerald-200/80 border border-emerald-400/50 text-[10px] font-semibold text-emerald-900 whitespace-nowrap"
          >
            {p.name}
          </div>
        ))}

        {/* Regional Watermark Label */}
        <div className="absolute left-1/2 top-[53%] -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none">
          <p className="text-xs sm:text-sm font-black tracking-[0.22em] text-blue-600/60 uppercase">
            {meta.centerTitle}
          </p>
        </div>

        {/* Highway Shields */}
        {meta.highways.map((hw, i) => (
          <div
            key={hw}
            style={{
              left: `${22 + i * 21}%`,
              top: `${i % 2 === 0 ? 64 : 28}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-black shadow-sm"
          >
            {hw}
          </div>
        ))}

        {/* Area / Landmark Labels */}
        {meta.landmarks.map((lm) => (
          <div
            key={lm.name}
            style={{ left: `${lm.x}%`, top: `${lm.y}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 bg-white/90 backdrop-blur-sm px-2 py-0.5 rounded-md border border-slate-300/80 shadow-sm text-[10px] font-semibold text-slate-700 whitespace-nowrap"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
            <span>{lm.name}</span>
          </div>
        ))}

        {/* Nearby Verified Vehicles */}
        {NEARBY_CAR_POSITIONS.map((c, idx) => (
          <div
            key={idx}
            style={{
              left: `${c.x}%`,
              top: `${c.y}%`,
              transform: `translate(-50%, -50%) rotate(${c.deg}deg)`,
            }}
            title="Verified HIKERS Driver Nearby"
            className="absolute w-6 h-4 rounded bg-slate-900 border border-amber-400 shadow-md flex items-center justify-center"
          >
            <Car className="w-3 h-3 text-amber-400" />
          </div>
        ))}

        {/* Pickup Marker */}
        <div
          style={{ left: '29%', top: '58.5%' }}
          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
        >
          <div className="px-2 py-0.5 rounded-md bg-slate-950 text-white text-[10px] font-bold shadow whitespace-nowrap mb-1 flex items-center gap-1">
            <MapPin className="w-3 h-3 text-amber-400" />
            <span className="max-w-[140px] truncate">{originLabel}</span>
          </div>
          <div className="w-4 h-4 rounded-full bg-slate-950 border-2 border-amber-400 shadow-md" />
        </div>

        {/* Dropoff Marker */}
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

      {/* Top Floating Telemetry Pill */}
      <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto bg-white/95 backdrop-blur px-3 py-1.5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-2 text-xs text-slate-700">
          <Navigation className="w-3.5 h-3.5 text-amber-500" />
          <span className="font-bold text-slate-900">{region} Map</span>
          <span className="text-slate-300">|</span>
          <span className="font-mono text-[11px]">{distanceKm.toFixed(1)} km</span>
          <span className="text-slate-300">|</span>
          <span className="text-emerald-700 font-bold">{nearbyCount} drivers nearby</span>
        </div>

        {rideStatus === 'en_route' && driverName && (
          <div className="pointer-events-auto bg-slate-950 text-white px-3 py-1.5 rounded-xl border border-amber-500/40 shadow-md text-xs flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span className="font-bold">{driverName}</span>
            <span className="font-mono text-amber-400">{driverPlate}</span>
          </div>
        )}
      </div>

      {/* Bottom Left GPS + OSM External Link */}
      <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur px-3 py-1.5 rounded-lg border border-slate-200 shadow-sm text-[11px] text-slate-600 flex items-center gap-2">
        <span className="font-mono">
          {originLat.toFixed(4)}, {originLng.toFixed(4)}
        </span>
        <a
          href={`https://www.openstreetmap.org/?mlat=${originLat}&mlon=${originLng}#map=13/${originLat}/${originLng}`}
          target="_blank"
          rel="noreferrer"
          className="text-blue-600 hover:underline font-semibold"
        >
          Open Live OSM
        </a>
      </div>

      {/* Bottom Right Map Zoom Controls (+ / -) matching Uber */}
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
    </div>
  );
};
