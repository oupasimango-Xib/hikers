import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Compass,
  Crosshair,
  Eye,
  KeyRound,
  Layers,
  Maximize2,
  Navigation,
  RefreshCw,
  ShieldAlert,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  getGoogleMapsApiKey,
  loadGoogleMapsApi,
  saveGoogleMapsApiKey,
} from '../utils/googleMapsLoader';
import type { RideMonitorItem } from './RideMonitor';
import type { SosAlertItem } from './SosIncidentDesk';

export interface DriverMarker {
  id: string;
  name: string;
  phone?: string;
  vehicleMake: string;
  vehicleModel: string;
  vehiclePlate: string;
  vehicleClass: string;
  lat: number;
  lng: number;
  heading?: number;
  speed?: number;
  updatedAt?: number;
  isOnline: boolean;
  status: 'idle' | 'en_route_pickup' | 'on_trip';
}

interface FleetMapProps {
  drivers: DriverMarker[];
  rides?: RideMonitorItem[];
  sosAlerts?: SosAlertItem[];
  socketConnected?: boolean;
  lastTelemetryAt?: number | null;
  onRefresh?: () => void;
  onOpenSosTab?: () => void;
}

type FleetRegion = 'all' | 'limpopo' | 'johannesburg' | 'pretoria' | 'coastal';
type LeafletStyle = 'dark' | 'street';

const DARK_GOOGLE_MAP_STYLES = [
  { elementType: 'geometry', stylers: [{ color: '#0f172a' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0f172a' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#94a3b8' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#1e293b' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#334155' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#020617' }] },
];

const REGION_CONFIGS: Record<
  FleetRegion,
  { label: string; name: string; centerLat: number; centerLng: number; zoom: number }
> = {
  all: {
    label: 'All SA',
    name: 'National SA Telemetry (LP • JHB • PTA • CPT)',
    centerLat: -26.8,
    centerLng: 26.8,
    zoom: 6,
  },
  limpopo: {
    label: 'Limpopo (LP)',
    name: 'Limpopo / Polokwane & Vhembe Hub',
    centerLat: -23.9045,
    centerLng: 29.4689,
    zoom: 12,
  },
  johannesburg: {
    label: 'Johannesburg (GP)',
    name: 'Johannesburg / Sandton Hub',
    centerLat: -26.185,
    centerLng: 28.045,
    zoom: 12,
  },
  pretoria: {
    label: 'Pretoria (PTA)',
    name: 'Pretoria / Tshwane Hub',
    centerLat: -25.755,
    centerLng: 28.235,
    zoom: 12,
  },
  coastal: {
    label: 'Other SA',
    name: 'Cape Town / Durban & Coastal Hubs',
    centerLat: -33.9249,
    centerLng: 18.4241,
    zoom: 12,
  },
};

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function driverInRegion(d: DriverMarker, region: FleetRegion): boolean {
  if (region === 'all') return true;
  if (region === 'limpopo') return d.vehiclePlate.startsWith('LP') || d.lat > -24.8;
  if (region === 'pretoria') return d.lat <= -24.8 && d.lat > -25.95;
  if (region === 'johannesburg') {
    return (d.vehiclePlate.startsWith('GP') && d.lat <= -25.95) || (d.lat <= -25.95 && d.lat > -27.5);
  }
  return d.vehiclePlate.startsWith('CA') || d.lat <= -27.5;
}

function getDriverColor(driver: DriverMarker): string {
  if (!driver.isOnline) return '#64748b';
  if (driver.status === 'on_trip') return '#3b82f6';
  if (driver.vehicleClass === 'bakkie') return '#f59e0b';
  return '#10b981';
}

export const FleetMap: React.FC<FleetMapProps> = ({
  drivers,
  rides = [],
  sosAlerts = [],
  socketConnected = false,
  lastTelemetryAt,
  onRefresh,
  onOpenSosTab,
}) => {
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);
  const [followDriverId, setFollowDriverId] = useState<string | null>(null);
  const [activeRegion, setActiveRegion] = useState<FleetRegion>('all');
  const [tileStyle, setTileStyle] = useState<LeafletStyle>('dark');
  const [showRides, setShowRides] = useState(true);
  const [showSos, setShowSos] = useState(true);
  const [showRoster, setShowRoster] = useState(true);
  const [apiKey, setApiKey] = useState<string>(() => getGoogleMapsApiKey());
  const [keyDraft, setKeyDraft] = useState(apiKey);
  const [showKeyPrompt, setShowKeyPrompt] = useState(false);
  const [mapsSdkReady, setMapsSdkReady] = useState(false);
  const [mapsSdkError, setMapsSdkError] = useState<string | null>(null);

  // Google Maps refs
  const gmapContainerRef = useRef<HTMLDivElement | null>(null);
  const gmapInstanceRef = useRef<any>(null);
  const gmapMarkersRef = useRef<Record<string, any>>({});
  const gmapOverlaysRef = useRef<any[]>([]);

  // Leaflet live map refs (active whenever Google Maps JS SDK is not loaded)
  const leafletContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const leafletTileLayerRef = useRef<L.TileLayer | null>(null);
  const leafletRefLayerRef = useRef<L.TileLayer | null>(null);
  const leafletDriversLayerRef = useRef<L.LayerGroup | null>(null);
  const leafletRidesLayerRef = useRef<L.LayerGroup | null>(null);
  const leafletSosLayerRef = useRef<L.LayerGroup | null>(null);
  const leafletDriverMarkersRef = useRef<Record<string, L.Marker>>({});

  const usingGoogleSdk = Boolean(apiKey && !mapsSdkError);
  const currentRegion = REGION_CONFIGS[activeRegion];

  const cityDrivers = useMemo(
    () => drivers.filter((d) => driverInRegion(d, activeRegion)),
    [drivers, activeRegion],
  );

  const selectedDriver = useMemo(
    () => drivers.find((d) => d.id === selectedDriverId) ?? null,
    [drivers, selectedDriverId],
  );

  const liveRides = useMemo(
    () =>
      rides.filter(
        (r) =>
          typeof r.originLat === 'number' &&
          typeof r.originLng === 'number' &&
          !['completed', 'cancelled'].includes(r.status),
      ),
    [rides],
  );

  const activeSosAlerts = useMemo(
    () =>
      sosAlerts.filter(
        (a) =>
          (a.status === 'triggered' || a.status === 'dispatched') &&
          Number.isFinite(a.latitude) &&
          Number.isFinite(a.longitude),
      ),
    [sosAlerts],
  );

  // Initialize Leaflet Map whenever Google Maps SDK is not active
  useEffect(() => {
    if (usingGoogleSdk || !leafletContainerRef.current) return;

    const map = L.map(leafletContainerRef.current, {
      center: [currentRegion.centerLat, currentRegion.centerLng],
      zoom: currentRegion.zoom,
      zoomControl: false,
      attributionControl: true,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const driversGroup = L.layerGroup().addTo(map);
    const ridesGroup = L.layerGroup().addTo(map);
    const sosGroup = L.layerGroup().addTo(map);

    leafletMapRef.current = map;
    leafletDriversLayerRef.current = driversGroup;
    leafletRidesLayerRef.current = ridesGroup;
    leafletSosLayerRef.current = sosGroup;
    leafletDriverMarkersRef.current = {};

    return () => {
      leafletDriverMarkersRef.current = {};
      leafletDriversLayerRef.current = null;
      leafletRidesLayerRef.current = null;
      leafletSosLayerRef.current = null;
      leafletTileLayerRef.current = null;
      leafletRefLayerRef.current = null;
      map.remove();
      leafletMapRef.current = null;
    };
  }, [usingGoogleSdk]);

  // Switch Leaflet Base Tile Layer (Keyless Esri Dark Ops vs Street Map — zero API key required)
  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map || usingGoogleSdk) return;

    if (leafletTileLayerRef.current) {
      map.removeLayer(leafletTileLayerRef.current);
      leafletTileLayerRef.current = null;
    }
    if (leafletRefLayerRef.current) {
      map.removeLayer(leafletRefLayerRef.current);
      leafletRefLayerRef.current = null;
    }

    if (tileStyle === 'dark') {
      const darkBase = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Tiles &copy; Esri',
          maxZoom: 16,
        },
      );
      const darkLabels = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Labels &copy; Esri',
          maxZoom: 16,
        },
      );
      darkBase.addTo(map);
      darkLabels.addTo(map);
      leafletTileLayerRef.current = darkBase;
      leafletRefLayerRef.current = darkLabels;
    } else {
      const streetLayer = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Tiles &copy; Esri',
          maxZoom: 18,
        },
      );
      streetLayer.addTo(map);
      leafletTileLayerRef.current = streetLayer;
    }
  }, [tileStyle, usingGoogleSdk]);

  // Load Google Maps SDK if an API key exists
  useEffect(() => {
    if (!apiKey) {
      setMapsSdkReady(false);
      return;
    }
    let cancelled = false;
    setMapsSdkError(null);
    loadGoogleMapsApi(apiKey)
      .then((gmaps) => {
        if (cancelled || !gmapContainerRef.current) return;
        const map = new gmaps.Map(gmapContainerRef.current, {
          center: { lat: currentRegion.centerLat, lng: currentRegion.centerLng },
          zoom: currentRegion.zoom,
          styles: DARK_GOOGLE_MAP_STYLES,
          mapTypeControl: false,
          streetViewControl: false,
        });
        gmapInstanceRef.current = map;
        gmapMarkersRef.current = {};
        gmapOverlaysRef.current = [];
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

  // Pan & zoom smoothly when switching regional hubs
  const focusCoordinates = (lat: number, lng: number, zoom = 14) => {
    if (usingGoogleSdk && gmapInstanceRef.current) {
      gmapInstanceRef.current.panTo({ lat, lng });
      gmapInstanceRef.current.setZoom(zoom);
      return;
    }
    if (leafletMapRef.current) {
      leafletMapRef.current.flyTo([lat, lng], zoom, { duration: 0.7 });
    }
  };

  useEffect(() => {
    setFollowDriverId(null);
    if (usingGoogleSdk && mapsSdkReady && gmapInstanceRef.current) {
      gmapInstanceRef.current.setCenter({
        lat: currentRegion.centerLat,
        lng: currentRegion.centerLng,
      });
      gmapInstanceRef.current.setZoom(currentRegion.zoom);
      return;
    }
    if (!usingGoogleSdk && leafletMapRef.current) {
      leafletMapRef.current.flyTo([currentRegion.centerLat, currentRegion.centerLng], currentRegion.zoom, {
        duration: 0.7,
      });
    }
  }, [activeRegion, mapsSdkReady, usingGoogleSdk]);

  // Auto-follow selected driver as GPS telemetry updates
  useEffect(() => {
    if (!followDriverId) return;
    const target = drivers.find((d) => d.id === followDriverId);
    if (!target) return;
    if (usingGoogleSdk && gmapInstanceRef.current) {
      gmapInstanceRef.current.panTo({ lat: target.lat, lng: target.lng });
    } else if (!usingGoogleSdk && leafletMapRef.current) {
      leafletMapRef.current.panTo([target.lat, target.lng], { animate: true });
    }
  }, [drivers, followDriverId, usingGoogleSdk]);

  // Sync Leaflet Driver Markers cleanly without recreating unchanged DOM nodes
  useEffect(() => {
    const layerGroup = leafletDriversLayerRef.current;
    if (usingGoogleSdk || !layerGroup) return;

    const activeIds = new Set(cityDrivers.map((d) => d.id));
    Object.keys(leafletDriverMarkersRef.current).forEach((id) => {
      if (!activeIds.has(id)) {
        layerGroup.removeLayer(leafletDriverMarkersRef.current[id]);
        delete leafletDriverMarkersRef.current[id];
      }
    });

    cityDrivers.forEach((driver) => {
      const color = getDriverColor(driver);
      const isSelected = selectedDriverId === driver.id;
      const rotation = Number.isFinite(driver.heading) ? Number(driver.heading) : 0;
      const iconHtml = `
        <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);cursor:pointer;">
          <div style="position:relative;width:${isSelected ? 34 : 28}px;height:${isSelected ? 34 : 28}px;border-radius:9999px;background:${color};border:2px solid ${isSelected ? '#fbbf24' : '#ffffff'};box-shadow:0 4px 12px rgba(0,0,0,0.65);display:flex;align-items:center;justify-content:center;color:#ffffff;font-weight:800;font-size:12px;">
            <span style="display:inline-block;transform:rotate(${rotation}deg);">▲</span>
          </div>
          <span style="margin-top:3px;padding:1px 5px;border-radius:4px;background:rgba(15,23,42,0.92);border:1px solid ${isSelected ? '#fbbf24' : '#334155'};color:#f8fafc;font-family:monospace;font-size:9px;font-weight:700;white-space:nowrap;">
            ${escapeHtml(driver.vehiclePlate)}
          </span>
        </div>
      `;

      const icon = L.divIcon({
        html: iconHtml,
        className: 'hikers-leaflet-div-icon',
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const existing = leafletDriverMarkersRef.current[driver.id];
      if (existing) {
        existing.setLatLng([driver.lat, driver.lng]);
        existing.setIcon(icon);
      } else {
        const marker = L.marker([driver.lat, driver.lng], { icon });
        marker.on('click', () => {
          setSelectedDriverId(driver.id);
        });
        marker.addTo(layerGroup);
        leafletDriverMarkersRef.current[driver.id] = marker;
      }
    });
  }, [cityDrivers, selectedDriverId, usingGoogleSdk]);

  // Sync Leaflet Active Rides Polylines & Pickup/Dropoff Pins
  useEffect(() => {
    const layerGroup = leafletRidesLayerRef.current;
    if (usingGoogleSdk || !layerGroup) return;

    layerGroup.clearLayers();
    if (!showRides) return;

    liveRides.forEach((ride) => {
      if (typeof ride.originLat !== 'number' || typeof ride.originLng !== 'number') return;

      const pickupMarker = L.circleMarker([ride.originLat, ride.originLng], {
        radius: 6,
        color: '#ffffff',
        weight: 2,
        fillColor: '#10b981',
        fillOpacity: 1,
      });
      pickupMarker.bindPopup(
        `<div style="font-size:12px;line-height:1.4">
          <div style="font-weight:700;color:#fbbf24">Trip #${escapeHtml(ride.id.slice(0, 8))} • ${escapeHtml(ride.status.toUpperCase())}</div>
          <div>Rider: <b>${escapeHtml(ride.passengerName)}</b></div>
          <div>Driver: ${escapeHtml(ride.driverName || 'Assigning...')}</div>
          <div>Pickup: ${escapeHtml(ride.originAddress)}</div>
          <div>Dropoff: ${escapeHtml(ride.destAddress)}</div>
          <div style="margin-top:4px;color:#34d399;font-weight:700">R${Number(ride.fareZar || 0).toFixed(2)}</div>
        </div>`,
      );
      pickupMarker.addTo(layerGroup);

      if (typeof ride.destLat === 'number' && typeof ride.destLng === 'number') {
        const routeLine = L.polyline(
          [
            [ride.originLat, ride.originLng],
            [ride.destLat, ride.destLng],
          ],
          {
            color: ride.status === 'in_progress' ? '#38bdf8' : '#fbbf24',
            weight: 3,
            dashArray: ride.status === 'in_progress' ? undefined : '6 6',
            opacity: 0.85,
          },
        );
        routeLine.addTo(layerGroup);

        const destMarker = L.circleMarker([ride.destLat, ride.destLng], {
          radius: 6,
          color: '#ffffff',
          weight: 2,
          fillColor: '#f59e0b',
          fillOpacity: 1,
        });
        destMarker.bindPopup(
          `<div style="font-size:12px"><b>Dropoff:</b> ${escapeHtml(ride.destAddress)}</div>`,
        );
        destMarker.addTo(layerGroup);
      }
    });
  }, [liveRides, showRides, usingGoogleSdk]);

  // Sync Leaflet SOS Emergency Beacons
  useEffect(() => {
    const layerGroup = leafletSosLayerRef.current;
    if (usingGoogleSdk || !layerGroup) return;

    layerGroup.clearLayers();
    if (!showSos) return;

    activeSosAlerts.forEach((alert) => {
      const halo = L.circleMarker([alert.latitude, alert.longitude], {
        radius: 18,
        color: '#f43f5e',
        weight: 2,
        fillColor: '#f43f5e',
        fillOpacity: 0.25,
      });
      halo.addTo(layerGroup);

      const beaconIcon = L.divIcon({
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);cursor:pointer;">
            <div style="padding:3px 7px;border-radius:9999px;background:#e11d48;color:#ffffff;border:2px solid #ffffff;font-size:10px;font-weight:900;box-shadow:0 0 18px rgba(244,63,94,0.9);white-space:nowrap;">
              SOS • ${escapeHtml(alert.userName)}
            </div>
          </div>
        `,
        className: 'hikers-leaflet-div-icon',
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([alert.latitude, alert.longitude], { icon: beaconIcon });
      marker.bindPopup(
        `<div style="font-size:12px;line-height:1.4">
          <div style="color:#fb7185;font-weight:900">EMERGENCY SOS (${escapeHtml(alert.status.toUpperCase())})</div>
          <div><b>${escapeHtml(alert.userName)}</b> (${escapeHtml(alert.userRole)})</div>
          <div>Phone: ${escapeHtml(alert.userPhone)}</div>
          <div style="margin-top:4px;color:#fecdd3">${escapeHtml(alert.incidentDetails)}</div>
        </div>`,
      );
      marker.addTo(layerGroup);
    });
  }, [activeSosAlerts, showSos, usingGoogleSdk]);

  // Live update Google Maps SDK Markers, Trips & SOS when SDK key is configured
  useEffect(() => {
    const map = gmapInstanceRef.current;
    const gmaps = window.google?.maps;
    if (!usingGoogleSdk || !mapsSdkReady || !map || !gmaps) return;

    const activeIds = new Set(cityDrivers.map((d) => d.id));
    Object.keys(gmapMarkersRef.current).forEach((id) => {
      if (!activeIds.has(id)) {
        gmapMarkersRef.current[id].setMap(null);
        delete gmapMarkersRef.current[id];
      }
    });

    cityDrivers.forEach((driver) => {
      const existing = gmapMarkersRef.current[driver.id];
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
            fillColor: getDriverColor(driver),
            fillOpacity: 1,
            strokeColor: '#ffffff',
            strokeWeight: 2,
          },
        });
        marker.addListener('click', () => setSelectedDriverId(driver.id));
        gmapMarkersRef.current[driver.id] = marker;
      }
    });

    gmapOverlaysRef.current.forEach((ov) => ov.setMap(null));
    gmapOverlaysRef.current = [];

    if (showRides) {
      liveRides.forEach((ride) => {
        if (typeof ride.originLat !== 'number' || typeof ride.originLng !== 'number') return;
        const pMarker = new gmaps.Marker({
          position: { lat: ride.originLat, lng: ride.originLng },
          map,
          label: { text: 'P', color: '#ffffff', fontWeight: 'bold', fontSize: '10px' },
          title: `Pickup: ${ride.originAddress}`,
        });
        gmapOverlaysRef.current.push(pMarker);

        if (typeof ride.destLat === 'number' && typeof ride.destLng === 'number') {
          const line = new gmaps.Polyline({
            path: [
              { lat: ride.originLat, lng: ride.originLng },
              { lat: ride.destLat, lng: ride.destLng },
            ],
            strokeColor: ride.status === 'in_progress' ? '#38bdf8' : '#fbbf24',
            strokeOpacity: 0.9,
            strokeWeight: 3,
            map,
          });
          gmapOverlaysRef.current.push(line);
        }
      });
    }

    if (showSos) {
      activeSosAlerts.forEach((alert) => {
        const sosMarker = new gmaps.Marker({
          position: { lat: alert.latitude, lng: alert.longitude },
          map,
          title: `SOS: ${alert.userName}`,
          icon: {
            path: gmaps.SymbolPath.CIRCLE,
            scale: 12,
            fillColor: '#e11d48',
            fillOpacity: 0.9,
            strokeColor: '#ffffff',
            strokeWeight: 2,
          },
        });
        gmapOverlaysRef.current.push(sosMarker);
      });
    }
  }, [usingGoogleSdk, mapsSdkReady, cityDrivers, liveRides, activeSosAlerts, showRides, showSos]);

  const handleFitAll = () => {
    setFollowDriverId(null);
    const points: Array<[number, number]> = cityDrivers.map((d) => [d.lat, d.lng]);
    if (showRides) {
      liveRides.forEach((r) => {
        if (typeof r.originLat === 'number' && typeof r.originLng === 'number') {
          points.push([r.originLat, r.originLng]);
        }
        if (typeof r.destLat === 'number' && typeof r.destLng === 'number') {
          points.push([r.destLat, r.destLng]);
        }
      });
    }
    if (showSos) {
      activeSosAlerts.forEach((a) => points.push([a.latitude, a.longitude]));
    }
    if (points.length === 0) return;

    if (usingGoogleSdk && gmapInstanceRef.current && window.google?.maps) {
      const bounds = new window.google.maps.LatLngBounds();
      points.forEach(([lat, lng]) => bounds.extend({ lat, lng }));
      gmapInstanceRef.current.fitBounds(bounds, 60);
      return;
    }

    if (leafletMapRef.current) {
      leafletMapRef.current.fitBounds(L.latLngBounds(points), { padding: [45, 45], maxZoom: 14 });
    }
  };

  const handleSaveApiKey = (e: React.FormEvent) => {
    e.preventDefault();
    saveGoogleMapsApiKey(keyDraft);
    setApiKey(keyDraft.trim());
    setShowKeyPrompt(false);
  };

  return (
    <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden flex flex-col h-[680px] shadow-2xl relative">
      {/* Top Map Controls */}
      <div className="p-3.5 border-b border-slate-800 bg-slate-900/95 backdrop-blur flex flex-wrap items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex flex-wrap bg-slate-800 p-1 rounded-lg border border-slate-700 gap-1">
            {(Object.keys(REGION_CONFIGS) as FleetRegion[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveRegion(key)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
                  activeRegion === key
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {REGION_CONFIGS[key].label}
              </button>
            ))}
          </div>

          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5 border ${
              socketConnected
                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
            }`}
          >
            {socketConnected ? (
              <Wifi className="w-3 h-3 animate-pulse" />
            ) : (
              <WifiOff className="w-3 h-3" />
            )}
            <span>{socketConnected ? 'Real-Time Stream Live' : 'Telemetry Polling'}</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowRides((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 ${
              showRides
                ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>Trips ({liveRides.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSos((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 ${
              showSos && activeSosAlerts.length > 0
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse'
                : showSos
                ? 'bg-slate-800 text-rose-300 border-slate-700'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>SOS ({activeSosAlerts.length})</span>
          </button>

          {!usingGoogleSdk && (
            <button
              type="button"
              onClick={() => setTileStyle((s) => (s === 'dark' ? 'street' : 'dark'))}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-700 text-xs font-semibold flex items-center gap-1.5"
            >
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              <span>{tileStyle === 'dark' ? 'Dark Ops' : 'Street Map'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleFitAll}
            title="Fit all active fleet markers"
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-700 text-xs font-semibold flex items-center gap-1"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Fit All</span>
          </button>

          <button
            type="button"
            onClick={() => setShowRoster((v) => !v)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-700 text-xs font-semibold flex items-center gap-1"
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{showRoster ? 'Hide Feed' : 'Live Feed'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowKeyPrompt((v) => !v)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-amber-400 hover:bg-slate-700 border border-slate-700 text-xs font-semibold flex items-center gap-1"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>{mapsSdkReady ? 'Google Live' : 'Google Key'}</span>
          </button>

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700 text-xs flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sync</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Map Viewport + Collapsible Live Roster */}
      <div className="relative flex-1 flex overflow-hidden bg-slate-950">
        {showRoster && (
          <aside className="w-64 lg:w-72 bg-slate-900/95 border-r border-slate-800 flex flex-col overflow-hidden z-10 flex-shrink-0">
            <div className="px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between text-xs">
              <span className="font-bold text-slate-200 uppercase tracking-wider">
                Live Dispatch Feed
              </span>
              <span className="text-[11px] font-mono text-emerald-400">
                {cityDrivers.filter((d) => d.isOnline).length}/{cityDrivers.length} online
              </span>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-800/70">
              {activeSosAlerts.map((alert) => (
                <button
                  key={alert.id}
                  type="button"
                  onClick={() => {
                    setFollowDriverId(null);
                    focusCoordinates(alert.latitude, alert.longitude, 15);
                  }}
                  className="w-full text-left p-3 bg-rose-950/30 hover:bg-rose-950/50 transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-rose-600 text-white">
                      SOS BEACON
                    </span>
                    <span className="text-[10px] font-mono text-rose-300">Locate →</span>
                  </div>
                  <p className="text-xs font-bold text-white mt-1">{alert.userName}</p>
                  <p className="text-[11px] text-rose-200 truncate">{alert.incidentDetails}</p>
                </button>
              ))}

              {liveRides.map((ride) => (
                <button
                  key={ride.id}
                  type="button"
                  disabled={typeof ride.originLat !== 'number'}
                  onClick={() => {
                    if (typeof ride.originLat === 'number' && typeof ride.originLng === 'number') {
                      setFollowDriverId(null);
                      focusCoordinates(ride.originLat, ride.originLng, 14);
                    }
                  }}
                  className="w-full text-left p-3 hover:bg-slate-800/50 transition disabled:opacity-50"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/30">
                      {ride.status.replace('_', ' ')}
                    </span>
                    <span className="text-[11px] font-mono font-bold text-amber-400">
                      R{Number(ride.fareZar || 0).toFixed(0)}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-100 mt-1 truncate">
                    {ride.passengerName} → {ride.destAddress}
                  </p>
                  <p className="text-[10px] text-slate-400 truncate">
                    Driver: {ride.driverName || 'Assigning...'}
                  </p>
                </button>
              ))}

              {cityDrivers.map((driver) => {
                const isSelected = selectedDriver?.id === driver.id;
                const isFollowing = followDriverId === driver.id;
                return (
                  <button
                    key={driver.id}
                    type="button"
                    onClick={() => {
                      setSelectedDriverId(driver.id);
                      focusCoordinates(driver.lat, driver.lng, 14);
                    }}
                    className={`w-full text-left p-3 transition flex items-center justify-between gap-2 ${
                      isSelected ? 'bg-amber-500/10' : 'hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full flex-shrink-0"
                          style={{ backgroundColor: getDriverColor(driver) }}
                        />
                        <span className="text-xs font-bold text-slate-100 truncate">
                          {driver.name}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate">
                        {driver.vehicleMake} {driver.vehicleModel}
                      </p>
                      <p className="text-[10px] font-mono text-amber-300 mt-0.5">
                        {driver.vehiclePlate} {driver.speed ? `• ${Math.round(driver.speed)} km/h` : ''}
                      </p>
                    </div>
                    {isFollowing && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        LIVE
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </aside>
        )}

        <div className="relative flex-1 bg-slate-950 overflow-hidden select-none">
          {usingGoogleSdk ? (
            <div ref={gmapContainerRef} className="w-full h-full" />
          ) : (
            <div ref={leafletContainerRef} className="w-full h-full hikers-leaflet-map" />
          )}

          {/* API Key Prompt */}
          {showKeyPrompt && (
            <form
              onSubmit={handleSaveApiKey}
              className="absolute top-4 left-4 z-30 w-80 max-w-[90%] bg-slate-900/95 backdrop-blur border border-slate-700 rounded-xl p-4 shadow-2xl space-y-2 text-xs"
            >
              <p className="font-bold text-amber-400">Optional Google Maps JS SDK Key</p>
              <p className="text-[11px] text-slate-300">
                Live Leaflet map uses keyless Esri tiles automatically. Add a key here (or <code className="text-amber-300">VITE_GOOGLE_MAPS_API_KEY</code>) only if you want Google Maps JS SDK.
              </p>
              {mapsSdkError && <p className="text-[11px] text-rose-400">{mapsSdkError}</p>}
              <input
                type="text"
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                placeholder="AIzaSy... (leave empty for Leaflet)"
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
                  Apply
                </button>
              </div>
            </form>
          )}

          {/* Telemetry Status Overlay */}
          <div className="absolute bottom-4 left-4 bg-slate-900/90 backdrop-blur px-3 py-1.5 rounded-lg border border-slate-700/80 text-[11px] text-slate-300 flex items-center gap-2 z-20 pointer-events-none">
            <Compass className="w-3.5 h-3.5 text-amber-400 animate-spin" style={{ animationDuration: '8s' }} />
            <span>{currentRegion.name}</span>
            <span className="text-slate-600">|</span>
            <span className="text-emerald-400 font-mono">
              {usingGoogleSdk ? 'Google Maps SDK' : tileStyle === 'dark' ? 'Dark Ops Live' : 'Street Map Live'}
            </span>
            {lastTelemetryAt && (
              <>
                <span className="text-slate-600">|</span>
                <span className="font-mono text-slate-400">
                  Ping {new Date(lastTelemetryAt).toLocaleTimeString()}
                </span>
              </>
            )}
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
                  type="button"
                  onClick={() => {
                    setSelectedDriverId(null);
                    if (followDriverId === selectedDriver.id) setFollowDriverId(null);
                  }}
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
                    {selectedDriver.isOnline ? selectedDriver.status.replace('_', ' ') : 'Offline'}
                  </span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>GPS Coordinates:</span>
                  <span className="font-mono text-slate-300">
                    {selectedDriver.lat.toFixed(4)}, {selectedDriver.lng.toFixed(4)}
                  </span>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-800 flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setFollowDriverId((prev) =>
                      prev === selectedDriver.id ? null : selectedDriver.id,
                    )
                  }
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 border ${
                    followDriverId === selectedDriver.id
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>{followDriverId === selectedDriver.id ? 'Following' : 'Follow Live'}</span>
                </button>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${selectedDriver.lat},${selectedDriver.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 text-center bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-xs shadow"
                >
                  Open GMaps
                </a>
              </div>
            </div>
          )}

          {activeSosAlerts.length > 0 && onOpenSosTab && (
            <button
              type="button"
              onClick={onOpenSosTab}
              className="absolute bottom-4 right-14 z-20 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-black shadow-lg flex items-center gap-1.5 animate-pulse"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>{activeSosAlerts.length} Active SOS → Open Desk</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
