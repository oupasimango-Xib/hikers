import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Compass,
  Crosshair,
  ExternalLink,
  Eye,
  KeyRound,
  Layers,
  MapPin,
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
  externalFocus?: {
    lat: number;
    lng: number;
    zoom?: number;
    label: string;
    nonce: number;
  } | null;
  onRefresh?: () => void;
  onOpenSosTab?: () => void;
}

type FleetRegion = 'all' | 'limpopo' | 'johannesburg' | 'pretoria' | 'coastal';
type MapDisplayMode = 'google' | 'street' | 'dark';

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
    centerLat: -26.2041,
    centerLng: 28.0473,
    zoom: 11,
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
    centerLat: -26.1952,
    centerLng: 28.0345,
    zoom: 12,
  },
  pretoria: {
    label: 'Pretoria (PTA)',
    name: 'Pretoria / Tshwane Hub',
    centerLat: -25.7479,
    centerLng: 28.2293,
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
  if (driver.status === 'on_trip') return '#2563eb';
  if (driver.vehicleClass === 'bakkie') return '#d97706';
  return '#10b981';
}

const GMAPS_CAR_SVG_PATH =
  'M -6,-13 C -7,-13 -8,-11 -8,-9 L -8,10 C -8,12 -7,13 -6,13 L 6,13 C 7,13 8,12 8,10 L 8,-9 C 8,-11 7,-13 6,-13 Z';

function buildUberStyleCarHtml(driver: DriverMarker, isSelected: boolean): string {
  const accent = getDriverColor(driver);
  const rotation = Number.isFinite(driver.heading) ? Number(driver.heading) : 0;
  const isBakkie = driver.vehicleClass === 'bakkie';
  const bodyFill = !driver.isOnline ? '#cbd5e1' : isBakkie ? '#fbbf24' : '#ffffff';
  const roofFill = !driver.isOnline ? '#94a3b8' : isBakkie ? '#d97706' : '#f1f5f9';
  const size = isSelected ? 42 : 36;

  return `
    <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);cursor:pointer;">
      <div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;">
        ${
          driver.isOnline
            ? `<span style="position:absolute;inset:2px;border-radius:9999px;background:${accent};opacity:${
                isSelected ? '0.32' : '0.18'
              };border:1.5px solid ${accent};"></span>`
            : ''
        }
        <svg width="${size}" height="${size}" viewBox="0 0 40 40" style="transform:rotate(${rotation}deg);filter:drop-shadow(0 3px 5px rgba(15,23,42,0.55));transition:transform 0.6s ease;">
          <!-- Headlight beams when online -->
          ${
            driver.isOnline
              ? `<path d="M13 6 L10 0 L17 0 L16 6 Z" fill="#fef08a" opacity="0.55" />
                 <path d="M24 6 L23 0 L30 0 L27 6 Z" fill="#fef08a" opacity="0.55" />`
              : ''
          }
          <!-- Car Chassis -->
          <rect x="11" y="5" width="18" height="30" rx="5" fill="${bodyFill}" stroke="${
            isSelected ? '#f59e0b' : '#0f172a'
          }" stroke-width="${isSelected ? '2.2' : '1.5'}" />
          <!-- Front Windshield -->
          <path d="M13 12 Q20 9.5 27 12 L26 17 L14 17 Z" fill="#0f172a" />
          <!-- Roof / Cabin -->
          <rect x="14" y="17.5" width="12" height="${isBakkie ? '6' : '9'}" rx="2" fill="${roofFill}" stroke="#334155" stroke-width="0.6" />
          ${
            isBakkie
              ? `<rect x="13" y="24.5" width="14" height="8" rx="1.5" fill="#1e293b" opacity="0.85" />`
              : `<path d="M14 27 L26 27 L25 31 Q20 32.5 15 31 Z" fill="#0f172a" opacity="0.85" />`
          }
          <!-- Status indicator light on roof -->
          <circle cx="20" cy="20.5" r="2" fill="${accent}" />
          <!-- Side Mirrors -->
          <rect x="9.2" y="12.5" width="2" height="3.2" rx="0.8" fill="${bodyFill}" stroke="#0f172a" stroke-width="0.8" />
          <rect x="28.8" y="12.5" width="2" height="3.2" rx="0.8" fill="${bodyFill}" stroke="#0f172a" stroke-width="0.8" />
        </svg>
      </div>
      <div style="margin-top:-2px;padding:1.5px 6px;border-radius:9999px;background:${
        isSelected ? '#f59e0b' : '#0f172a'
      };color:${isSelected ? '#020617' : '#ffffff'};border:1.5px solid ${
    isSelected ? '#ffffff' : accent
  };font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:9px;font-weight:800;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.4);">
        ${escapeHtml(driver.vehiclePlate)}
      </div>
    </div>
  `;
}

export const FleetMap: React.FC<FleetMapProps> = ({
  drivers,
  rides = [],
  sosAlerts = [],
  socketConnected = false,
  lastTelemetryAt,
  externalFocus,
  onRefresh,
  onOpenSosTab,
}) => {
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);
  const [followDriverId, setFollowDriverId] = useState<string | null>(null);
  const [activeRegion, setActiveRegion] = useState<FleetRegion>('all');
  // Default to bright Street Map with moving Uber/Bolt-style driver car markers
  const [mapMode, setMapMode] = useState<MapDisplayMode>('street');
  const [focusTarget, setFocusTarget] = useState<{
    lat: number;
    lng: number;
    zoom: number;
    label: string;
  }>(() => ({
    lat: -26.17,
    lng: 28.045,
    zoom: 12,
    label: REGION_CONFIGS.all.name,
  }));

  const [showRides, setShowRides] = useState(true);
  const [showSos, setShowSos] = useState(true);
  const [showRoster, setShowRoster] = useState(true);
  const [apiKey, setApiKey] = useState<string>(() => getGoogleMapsApiKey());
  const [keyDraft, setKeyDraft] = useState(apiKey);
  const [showKeyPrompt, setShowKeyPrompt] = useState(false);
  const [mapsSdkReady, setMapsSdkReady] = useState(false);
  const [mapsSdkError, setMapsSdkError] = useState<string | null>(null);

  // Google Maps JS SDK refs
  const gmapContainerRef = useRef<HTMLDivElement | null>(null);
  const gmapInstanceRef = useRef<any>(null);
  const gmapMarkersRef = useRef<Record<string, any>>({});
  const gmapOverlaysRef = useRef<any[]>([]);

  // Leaflet live multi-marker overlay refs
  const leafletContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const leafletTileLayerRef = useRef<L.TileLayer | null>(null);
  const leafletRefLayerRef = useRef<L.TileLayer | null>(null);
  const leafletDriversLayerRef = useRef<L.LayerGroup | null>(null);
  const leafletRidesLayerRef = useRef<L.LayerGroup | null>(null);
  const leafletSosLayerRef = useRef<L.LayerGroup | null>(null);
  const leafletDriverMarkersRef = useRef<Record<string, L.Marker>>({});

  const usingGoogleSdk = Boolean(apiKey && !mapsSdkError);
  const usingLeaflet = !usingGoogleSdk && mapMode !== 'google';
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

  // Initialize Leaflet Map only when user toggles a multi-marker Leaflet layer (Street / Dark)
  useEffect(() => {
    if (!usingLeaflet || !leafletContainerRef.current) return;

    const map = L.map(leafletContainerRef.current, {
      center: [focusTarget.lat, focusTarget.lng],
      zoom: activeRegion === 'all' ? 12 : focusTarget.zoom,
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
  }, [usingLeaflet]);

  // Switch Leaflet Base Tile Layer (Keyless Esri Street Map vs Dark Ops)
  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map || !usingLeaflet) return;

    if (leafletTileLayerRef.current) {
      map.removeLayer(leafletTileLayerRef.current);
      leafletTileLayerRef.current = null;
    }
    if (leafletRefLayerRef.current) {
      map.removeLayer(leafletRefLayerRef.current);
      leafletRefLayerRef.current = null;
    }

    if (mapMode === 'dark') {
      const darkBase = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        { attribution: 'Tiles &copy; Esri', maxZoom: 16 },
      );
      const darkLabels = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
        { attribution: 'Labels &copy; Esri', maxZoom: 16 },
      );
      darkBase.addTo(map);
      darkLabels.addTo(map);
      leafletTileLayerRef.current = darkBase;
      leafletRefLayerRef.current = darkLabels;
    } else {
      const streetLayer = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
        { attribution: 'Tiles &copy; Esri', maxZoom: 18 },
      );
      streetLayer.addTo(map);
      leafletTileLayerRef.current = streetLayer;
    }
  }, [mapMode, usingLeaflet]);

  // Load Google Maps JS SDK when an API key exists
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
          zoom: activeRegion === 'all' ? 6 : currentRegion.zoom,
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

  const focusCoordinates = (lat: number, lng: number, zoom = 14, label?: string) => {
    setFocusTarget({
      lat,
      lng,
      zoom,
      label: label || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    });
    if (usingGoogleSdk && gmapInstanceRef.current) {
      gmapInstanceRef.current.panTo({ lat, lng });
      gmapInstanceRef.current.setZoom(zoom);
      return;
    }
    if (usingLeaflet && leafletMapRef.current) {
      leafletMapRef.current.flyTo([lat, lng], zoom, { duration: 0.7 });
    }
  };

  useEffect(() => {
    setFollowDriverId(null);
    setFocusTarget({
      lat: currentRegion.centerLat,
      lng: currentRegion.centerLng,
      zoom: currentRegion.zoom,
      label: currentRegion.name,
    });
    if (usingGoogleSdk && mapsSdkReady && gmapInstanceRef.current) {
      gmapInstanceRef.current.setCenter({
        lat: currentRegion.centerLat,
        lng: currentRegion.centerLng,
      });
      gmapInstanceRef.current.setZoom(activeRegion === 'all' ? 6 : currentRegion.zoom);
      return;
    }
    if (usingLeaflet && leafletMapRef.current) {
      leafletMapRef.current.flyTo(
        [currentRegion.centerLat, currentRegion.centerLng],
        activeRegion === 'all' ? 12 : currentRegion.zoom,
        { duration: 0.7 },
      );
    }
  }, [activeRegion, mapsSdkReady, usingGoogleSdk, usingLeaflet]);

  // Honor external focus requests (e.g. clicking "Map" from Trips or SOS Desk)
  useEffect(() => {
    if (!externalFocus) return;
    setFollowDriverId(null);
    setSelectedDriverId(null);
    focusCoordinates(
      externalFocus.lat,
      externalFocus.lng,
      externalFocus.zoom ?? 15,
      externalFocus.label,
    );
  }, [externalFocus?.nonce]);

  // Auto-follow selected driver as live GPS updates arrive
  useEffect(() => {
    if (!followDriverId) return;
    const target = drivers.find((d) => d.id === followDriverId);
    if (!target) return;
    setFocusTarget((prev) => ({
      ...prev,
      lat: target.lat,
      lng: target.lng,
      label: `${target.name} (${target.vehiclePlate})`,
    }));
    if (usingGoogleSdk && gmapInstanceRef.current) {
      gmapInstanceRef.current.panTo({ lat: target.lat, lng: target.lng });
    } else if (usingLeaflet && leafletMapRef.current) {
      leafletMapRef.current.panTo([target.lat, target.lng], { animate: true });
    }
  }, [drivers, followDriverId, usingGoogleSdk, usingLeaflet]);

  // Sync Leaflet Driver Markers
  useEffect(() => {
    const layerGroup = leafletDriversLayerRef.current;
    if (!usingLeaflet || !layerGroup) return;

    const activeIds = new Set(cityDrivers.map((d) => d.id));
    Object.keys(leafletDriverMarkersRef.current).forEach((id) => {
      if (!activeIds.has(id)) {
        layerGroup.removeLayer(leafletDriverMarkersRef.current[id]);
        delete leafletDriverMarkersRef.current[id];
      }
    });

    cityDrivers.forEach((driver) => {
      const isSelected = selectedDriverId === driver.id;
      const iconHtml = buildUberStyleCarHtml(driver, isSelected);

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
  }, [cityDrivers, selectedDriverId, usingLeaflet]);

  // Sync Leaflet Active Rides Polylines & Pickup/Dropoff Pins
  useEffect(() => {
    const layerGroup = leafletRidesLayerRef.current;
    if (!usingLeaflet || !layerGroup) return;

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
  }, [liveRides, showRides, usingLeaflet]);

  // Sync Leaflet SOS Emergency Beacons
  useEffect(() => {
    const layerGroup = leafletSosLayerRef.current;
    if (!usingLeaflet || !layerGroup) return;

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
          <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-150%);cursor:pointer;">
            <div class="hikers-sos-pill" style="padding:3px 7px;border-radius:9999px;background:#e11d48;color:#ffffff;border:2px solid #ffffff;font-size:10px;font-weight:900;white-space:nowrap;">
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
  }, [activeSosAlerts, showSos, usingLeaflet]);

  // Sync Google Maps JS SDK Markers, Trips & SOS when SDK key is configured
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
      const carIcon = {
        path: GMAPS_CAR_SVG_PATH,
        scale: 1.25,
        fillColor: driver.isOnline ? getDriverColor(driver) : '#94a3b8',
        fillOpacity: 1,
        strokeColor: '#0f172a',
        strokeWeight: 1.5,
        rotation: Number.isFinite(driver.heading) ? Number(driver.heading) : 0,
      };
      if (existing) {
        existing.setPosition({ lat: driver.lat, lng: driver.lng });
        existing.setIcon(carIcon);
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
          icon: carIcon,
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

    if (usingLeaflet && leafletMapRef.current) {
      leafletMapRef.current.fitBounds(L.latLngBounds(points), { padding: [45, 45], maxZoom: 14 });
      return;
    }

    setMapMode('street');
  };

  const cycleMapMode = () => {
    setMapMode((prev) => (prev === 'street' ? 'dark' : prev === 'dark' ? 'google' : 'street'));
  };

  const handleSaveApiKey = (e: React.FormEvent) => {
    e.preventDefault();
    saveGoogleMapsApiKey(keyDraft);
    setApiKey(keyDraft.trim());
    setShowKeyPrompt(false);
  };

  const googleEmbedUrl = `https://maps.google.com/maps?q=${focusTarget.lat},${focusTarget.lng}&z=${focusTarget.zoom}&output=embed`;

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
              onClick={cycleMapMode}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-700 text-xs font-semibold flex items-center gap-1.5"
            >
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              <span>
                {mapMode === 'street'
                  ? 'Live Cars (Street)'
                  : mapMode === 'dark'
                  ? 'Live Cars (Dark)'
                  : 'Google Map Embed'}
              </span>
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
            <span>{mapsSdkReady ? 'Maps Key Active' : 'Google Maps Key'}</span>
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
                    setSelectedDriverId(null);
                    focusCoordinates(
                      alert.latitude,
                      alert.longitude,
                      15,
                      `SOS • ${alert.userName}`,
                    );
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
                      setSelectedDriverId(null);
                      focusCoordinates(
                        ride.originLat,
                        ride.originLng,
                        14,
                        `Trip: ${ride.passengerName} → ${ride.destAddress}`,
                      );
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
                      focusCoordinates(
                        driver.lat,
                        driver.lng,
                        15,
                        `${driver.name} (${driver.vehiclePlate})`,
                      );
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

        <div className="relative flex-1 bg-[#eaeef3] overflow-hidden select-none">
          {usingGoogleSdk ? (
            <div ref={gmapContainerRef} className="w-full h-full" />
          ) : mapMode === 'google' ? (
            <iframe
              title={`HIKERS Google Fleet Map - ${focusTarget.label}`}
              src={googleEmbedUrl}
              className="w-full h-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          ) : (
            <div ref={leafletContainerRef} className="w-full h-full hikers-leaflet-map" />
          )}

          {/* Top Floating Status Pill (matching PassengerMap) */}
          <div className="pointer-events-none absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 z-20">
            <div className="pointer-events-auto bg-white/95 backdrop-blur px-3 py-1.5 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center gap-2 text-xs text-slate-700">
              <MapPin className="w-3.5 h-3.5 text-amber-500" />
              <span className="font-bold text-slate-900 truncate max-w-[260px]">
                {usingGoogleSdk ? 'Live Google Maps' : focusTarget.label}
              </span>
              <span className="text-slate-300">|</span>
              <span className="text-emerald-700 font-bold flex items-center gap-1">
                <span
                  className={`w-2 h-2 rounded-full ${
                    socketConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                  }`}
                />
                {cityDrivers.filter((d) => d.isOnline).length} live cars
              </span>
            </div>
          </div>

          {/* API Key Prompt */}
          {showKeyPrompt && (
            <form
              onSubmit={handleSaveApiKey}
              className="absolute top-14 right-3 z-30 w-80 max-w-[90%] bg-slate-950/95 backdrop-blur border border-slate-700 rounded-xl p-4 shadow-2xl space-y-2 text-xs text-white"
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
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-white"
              />
              <div className="flex justify-end gap-2">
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

          {/* Bottom-Left Coordinates & Open Google Maps Pill (matching PassengerMap) */}
          <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur px-3 py-1.5 rounded-lg border border-slate-200 shadow-sm text-[11px] text-slate-700 flex items-center gap-2 z-20">
            <Compass className="w-3.5 h-3.5 text-amber-500 animate-spin" style={{ animationDuration: '8s' }} />
            <span className="font-mono font-semibold text-slate-800">
              {focusTarget.lat.toFixed(4)}, {focusTarget.lng.toFixed(4)}
            </span>
            {lastTelemetryAt && (
              <>
                <span className="text-slate-300">|</span>
                <span className="font-mono text-slate-500">
                  Ping {new Date(lastTelemetryAt).toLocaleTimeString()}
                </span>
              </>
            )}
            <span className="text-slate-300">|</span>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${focusTarget.lat},${focusTarget.lng}`}
              target="_blank"
              rel="noreferrer"
              className="text-blue-600 hover:underline font-semibold flex items-center gap-1"
            >
              <span>Open Google Maps</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Selected Driver Drawer */}
          {selectedDriver && (
            <div className="absolute top-14 right-4 w-72 bg-slate-900/95 backdrop-blur-md rounded-xl border border-slate-700 p-4 shadow-2xl z-30">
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
              className="absolute bottom-3 right-14 z-20 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-black shadow-lg flex items-center gap-1.5 animate-pulse"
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
