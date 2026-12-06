import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import {
  ShieldAlert,
  Car,
  CreditCard,
  LogOut,
  User as UserIcon,
  Camera,
  Receipt,
  Star,
  ArrowRight,
  Plus,
  ShieldCheck,
  Globe2,
  Package,
  Smartphone,
  Upload,
  MessageCircle,
  Send,
  Share2,
} from 'lucide-react';
import { PassengerAuthGate, PassengerSession } from './components/PassengerAuthGate';
import { PassengerMap } from './components/PassengerMap';
import { LiveCameraModal } from './components/LiveCameraModal';
import { PassengerFooter } from './components/PassengerFooter';
import { LocationSearchInput } from './components/LocationSearchInput';
import {
  calculateRoadDistanceKm,
  detectCurrentLocation,
  fetchRoadRoute,
  inferRegionFromCoords,
  reverseGeocodeLocation,
  SaPlaceSuggestion,
} from './utils/saLocations';

const API_BASE = 'http://localhost:4000';
const TRIPS_STORAGE_KEY = 'hikers_web_trips_v1';

type ServiceRegion = 'Limpopo' | 'Johannesburg' | 'Pretoria' | 'Other SA';

interface RouteOption {
  id: string;
  region: ServiceRegion;
  label: string;
  originAddress: string;
  destAddress: string;
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
  distanceKm: number;
}

const SA_ROUTES: RouteOption[] = [
  {
    id: 'lp-polokwane-mall',
    region: 'Limpopo',
    label: '[Limpopo] Polokwane CBD → Mall of the North (6.8 km)',
    originAddress: 'Polokwane CBD, Limpopo',
    destAddress: 'Mall of the North, R81, Polokwane',
    originLat: -23.9045,
    originLng: 29.4689,
    destLat: -23.8654,
    destLng: 29.5032,
    distanceKm: 6.8,
  },
  {
    id: 'lp-mankweng-plk',
    region: 'Limpopo',
    label: '[Limpopo] Mankweng / UL Turfloop → Polokwane CBD (28.0 km)',
    originAddress: 'University of Limpopo, Mankweng',
    destAddress: 'Peter Mokaba Stadium / Polokwane CBD',
    originLat: -23.8888,
    originLng: 29.7385,
    destLat: -23.9045,
    destLng: 29.4689,
    distanceKm: 28.0,
  },
  {
    id: 'lp-thohoyandou',
    region: 'Limpopo',
    label: '[Limpopo] Thohoyandou CBD → UNIVEN / Sibasa (5.4 km)',
    originAddress: 'Thohoyandou Mvusuludzo Centre, LP',
    destAddress: 'University of Venda, Sibasa, LP',
    originLat: -22.9761,
    originLng: 30.4519,
    destLat: -22.9781,
    destLng: 30.4439,
    distanceKm: 5.4,
  },
  {
    id: 'jhb-sandton-rosebank',
    region: 'Johannesburg',
    label: '[Johannesburg] Sandton Gautrain → Rosebank Mall (4.2 km)',
    originAddress: 'Sandton Gautrain Station, JHB',
    destAddress: 'Rosebank Mall, Oxford Rd, JHB',
    originLat: -26.1076,
    originLng: 28.0567,
    destLat: -26.145,
    destLng: 28.0416,
    distanceKm: 4.2,
  },
  {
    id: 'jhb-rosebank-ortambo',
    region: 'Johannesburg',
    label: '[Johannesburg] Rosebank → O.R. Tambo Airport (22.5 km)',
    originAddress: 'Rosebank Gautrain Station, JHB',
    destAddress: 'O.R. Tambo International Airport, Kempton Park',
    originLat: -26.145,
    originLng: 28.0416,
    destLat: -26.1367,
    destLng: 28.2411,
    distanceKm: 22.5,
  },
  {
    id: 'jhb-soweto-cbd',
    region: 'Johannesburg',
    label: '[Johannesburg] Maponya Mall Soweto → JHB CBD (18.4 km)',
    originAddress: 'Maponya Mall, Klipspruit, Soweto',
    destAddress: 'Gandhi Square, Johannesburg CBD',
    originLat: -26.2597,
    originLng: 27.9022,
    destLat: -26.2041,
    destLng: 28.0473,
    distanceKm: 18.4,
  },
  {
    id: 'pta-hatfield-menlyn',
    region: 'Pretoria',
    label: '[Pretoria] Hatfield Gautrain → Menlyn Maine (7.4 km)',
    originAddress: 'Hatfield Gautrain Station, PTA',
    destAddress: 'Menlyn Maine Central Square, PTA',
    originLat: -25.7479,
    originLng: 28.2379,
    destLat: -25.7867,
    destLng: 28.2797,
    distanceKm: 7.4,
  },
  {
    id: 'pta-cbd-centurion',
    region: 'Pretoria',
    label: '[Pretoria] Pretoria CBD → Centurion Mall (14.2 km)',
    originAddress: 'Church Square, Pretoria CBD',
    destAddress: 'Centurion Mall, Heuwel Ave, PTA',
    originLat: -25.7461,
    originLng: 28.1881,
    destLat: -25.8594,
    destLng: 28.1869,
    distanceKm: 14.2,
  },
  {
    id: 'gp-midrand-centurion',
    region: 'Other SA',
    label: '[Other SA] Mall of Africa Midrand → Centurion Gautrain (16.5 km)',
    originAddress: 'Mall of Africa, Waterfall City, Midrand',
    destAddress: 'Centurion Gautrain Station, Gauteng',
    originLat: -26.0148,
    originLng: 28.1074,
    destLat: -25.8515,
    destLng: 28.1897,
    distanceKm: 16.5,
  },
];

const REGION_DRIVERS: Record<ServiceRegion, { name: string; car: string; plate: string; nearby: number }> = {
  Limpopo: { name: 'Kabelo Mampa', car: 'Toyota Corolla Quest', plate: 'LP 412-890', nearby: 28 },
  Johannesburg: { name: 'Sipho Ndlovu', car: 'Toyota Corolla Quest', plate: 'GP 849-210', nearby: 56 },
  Pretoria: { name: 'Mpho Chauke', car: 'Suzuki Ertiga XL', plate: 'GP 718-304 PTA', nearby: 34 },
  'Other SA': { name: 'Pieter van der Merwe', car: 'Toyota Rumion', plate: 'GP 394-821', nearby: 22 },
};

interface FareEstimate {
  vehicleClass: 'standard' | 'comfort' | 'xl' | 'bakkie';
  displayName: string;
  description: string;
  fareZar: number;
}

const SA_TARIFFS: Record<
  FareEstimate['vehicleClass'],
  { displayName: string; description: string; baseFare: number; perKm: number; perMin: number; minFare: number }
> = {
  standard: { displayName: 'Standard', description: 'Polo, Corolla Quest', baseFare: 15, perKm: 7.5, perMin: 1.0, minFare: 28 },
  comfort: { displayName: 'Comfort', description: 'Extra legroom & AC', baseFare: 22, perKm: 9.5, perMin: 1.25, minFare: 40 },
  xl: { displayName: 'HIKERS XL', description: '6-seater group & luggage', baseFare: 30, perKm: 11.5, perMin: 1.5, minFare: 55 },
  bakkie: { displayName: 'HIKERS Bakkie', description: 'Hilux / D-Max Cargo', baseFare: 45, perKm: 13.0, perMin: 1.6, minFare: 75 },
};

function computeLocalSaEstimates(distanceKm: number): FareEstimate[] {
  const durationMin = Math.max(3, Math.round((distanceKm / 35) * 60 + 3));
  return (Object.keys(SA_TARIFFS) as FareEstimate['vehicleClass'][]).map((vehicleClass) => {
    const t = SA_TARIFFS[vehicleClass];
    const fareZar = Math.max(
      t.minFare,
      Math.round(t.baseFare + distanceKm * t.perKm + durationMin * t.perMin),
    );
    return {
      vehicleClass,
      displayName: t.displayName,
      description: t.description,
      fareZar,
    };
  });
}

const DEFAULT_ESTIMATES: FareEstimate[] = computeLocalSaEstimates(SA_ROUTES[0].distanceKm);

interface TripHistoryItem {
  id: string;
  route: string;
  vehicleClass: string;
  paymentMethod: string;
  driverName: string;
  fareZar: number;
  rating?: number;
  status: string;
  createdAt: string;
}

const INITIAL_TRIPS: TripHistoryItem[] = [
  {
    id: 'HIK-8520',
    route: '[Limpopo] Polokwane CBD → Mall of the North (6.8 km)',
    vehicleClass: 'Standard',
    paymentMethod: 'cash',
    driverName: 'Kabelo Mampa',
    fareZar: 74,
    rating: 5,
    status: 'COMPLETED',
    createdAt: 'Today, 08:25',
  },
  {
    id: 'HIK-8488',
    route: '[Pretoria] Hatfield Gautrain → Menlyn Maine (7.4 km)',
    vehicleClass: 'HIKERS XL',
    paymentMethod: 'ozow',
    driverName: 'Mpho Chauke',
    fareZar: 135,
    rating: 5,
    status: 'COMPLETED',
    createdAt: 'Yesterday, 19:10',
  },
  {
    id: 'HIK-8410',
    route: '[Johannesburg] Sandton Gautrain → Rosebank Mall (4.2 km)',
    vehicleClass: 'Standard',
    paymentMethod: 'ozow',
    driverName: 'Sipho Ndlovu',
    fareZar: 48,
    rating: 5,
    status: 'COMPLETED',
    createdAt: 'Yesterday, 17:40',
  },
];

export default function App() {
  const [session, setSession] = useState<PassengerSession | null>(() => {
    try {
      const saved = sessionStorage.getItem('hikers_passenger_session');
      return saved ? (JSON.parse(saved) as PassengerSession) : null;
    } catch {
      return null;
    }
  });

  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);
  const [pendingDispatchAfterAuth, setPendingDispatchAfterAuth] = useState(false);
  const [activeView, setActiveView] = useState<'home' | 'trips' | 'profile'>('home');
  const [zoneFilter, setZoneFilter] = useState<'All' | ServiceRegion | 'Custom'>('All');
  const [selectedRoute, setSelectedRoute] = useState<RouteOption>(SA_ROUTES[0]);
  const [customGpsOrigin, setCustomGpsOrigin] = useState<{
    lat: number;
    lng: number;
    region?: ServiceRegion;
  } | null>(null);
  const [customDestCoords, setCustomDestCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);
  const [pickupInput, setPickupInput] = useState(SA_ROUTES[0].originAddress);
  const [dropoffInput, setDropoffInput] = useState(SA_ROUTES[0].destAddress);
  const [tripKm, setTripKm] = useState(SA_ROUTES[0].distanceKm);
  const [showStop, setShowStop] = useState(false);
  const [stopAddress, setStopAddress] = useState('');
  const [pickupTiming, setPickupTiming] = useState<'now' | '15min' | 'schedule'>('now');
  const [riderFor, setRiderFor] = useState<'me' | 'guest'>('me');
  const [estimates, setEstimates] = useState<FareEstimate[]>(DEFAULT_ESTIMATES);
  const [selectedClass, setSelectedClass] = useState<FareEstimate['vehicleClass']>('standard');
  const [customFare, setCustomFare] = useState<number | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'ozow' | 'peach'>('cash');
  const [rideStatus, setRideStatus] = useState<'idle' | 'matching' | 'en_route' | 'rating'>('idle');
  const [activeRideId, setActiveRideId] = useState<string | null>(null);
  const [pickupPin, setPickupPin] = useState<string>('4829');
  const [liveTripStage, setLiveTripStage] = useState<'matched' | 'driver_arriving' | 'in_progress'>('matched');
  const [routeDurationMin, setRouteDurationMin] = useState<number>(12);
  const [liveMatchedDriver, setLiveMatchedDriver] = useState<{
    name: string;
    car: string;
    plate: string;
    rating?: number;
  } | null>(null);
  const [driverOffers, setDriverOffers] = useState<
    Array<{
      id: string;
      driverId: string;
      driverName: string;
      vehiclePlate: string;
      vehicleModel: string;
      rating: number;
      offeredFare: number;
      etaMin: number;
    }>
  >([]);
  const [ridePreferences, setRidePreferences] = useState<string[]>(['Air-Con On']);
  const [chatMessages, setChatMessages] = useState<
    Array<{
      id: string;
      senderRole: 'passenger' | 'driver';
      senderName: string;
      text: string;
      createdAt: string;
    }>
  >([]);
  const [chatInput, setChatInput] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [driverTip, setDriverTip] = useState<number>(0);
  const pickupPinRef = useRef(pickupPin);
  pickupPinRef.current = pickupPin;
  const chatOpenRef = useRef(chatOpen);
  chatOpenRef.current = chatOpen;
  const [ratingGiven, setRatingGiven] = useState<number>(5);
  const [notice, setNotice] = useState<string | null>(null);
  const [appDownloadPlatform, setAppDownloadPlatform] = useState<'android' | 'apple' | null>(null);
  const [liveCameraPurpose, setLiveCameraPurpose] = useState<
    'ride_pickup' | 'profile_selfie' | 'profile_id' | null
  >(null);
  const [pickupPhotoUrl, setPickupPhotoUrl] = useState<string | null>(null);
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [tripHistory, setTripHistory] = useState<TripHistoryItem[]>(() => {
    try {
      const raw = localStorage.getItem(TRIPS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as TripHistoryItem[]) : INITIAL_TRIPS;
    } catch {
      return INITIAL_TRIPS;
    }
  });

  useEffect(() => {
    if (session) {
      setEmergencyName(session.emergencyContactName || '');
      setEmergencyPhone(session.emergencyContactPhone || '');
    }
  }, [session]);

  const activeOriginLat = customGpsOrigin?.lat ?? selectedRoute.originLat;
  const activeOriginLng = customGpsOrigin?.lng ?? selectedRoute.originLng;
  const activeDestLat = customDestCoords?.lat ?? selectedRoute.destLat;
  const activeDestLng = customDestCoords?.lng ?? selectedRoute.destLng;
  const activeRegion: ServiceRegion = customGpsOrigin?.region ?? selectedRoute.region;

  useEffect(() => {
    const loadEstimates = async () => {
      const distanceKm = tripKm;
      try {
        const res = await fetch(`${API_BASE}/rides/estimate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            originLat: activeOriginLat,
            originLng: activeOriginLng,
            destLat: activeDestLat,
            destLng: activeDestLng,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            setEstimates(data);
            return;
          }
        }
      } catch {}

      setEstimates(computeLocalSaEstimates(distanceKm));
    };
    loadEstimates();
  }, [activeOriginLat, activeOriginLng, activeDestLat, activeDestLng, tripKm]);

  const applyRoutePreset = (route: RouteOption) => {
    setSelectedRoute(route);
    setCustomGpsOrigin(null);
    setCustomDestCoords(null);
    setPickupInput(route.originAddress);
    setDropoffInput(route.destAddress);
    setTripKm(route.distanceKm);
    setCustomFare(null);
  };

  const handleSelectPickupPlace = (place: SaPlaceSuggestion) => {
    setPickupInput(place.fullAddress);
    setCustomGpsOrigin({ lat: place.lat, lng: place.lng, region: place.region });
    const dist = calculateRoadDistanceKm(place.lat, place.lng, activeDestLat, activeDestLng);
    setTripKm(dist);
    setCustomFare(null);
    setNotice(`Pickup set to ${place.name} (${place.region}) • Est. ${dist.toFixed(1)} km`);
  };

  const handleSelectDropoffPlace = (place: SaPlaceSuggestion) => {
    setDropoffInput(place.fullAddress);
    setCustomDestCoords({ lat: place.lat, lng: place.lng });
    const dist = calculateRoadDistanceKm(activeOriginLat, activeOriginLng, place.lat, place.lng);
    setTripKm(dist);
    setCustomFare(null);
    setNotice(`Destination set to ${place.name} (${place.region}) • Est. ${dist.toFixed(1)} km`);
  };

  const handleUseCurrentLocation = async (lat: number, lng: number) => {
    const inferred = inferRegionFromCoords(lat, lng);
    setCustomGpsOrigin({ lat, lng, region: inferred });
    setPickupInput(`Detecting street address (${lat.toFixed(4)}, ${lng.toFixed(4)})...`);
    const dist = calculateRoadDistanceKm(lat, lng, activeDestLat, activeDestLng);
    setTripKm(dist);
    setCustomFare(null);
    const geocoded = await reverseGeocodeLocation(lat, lng);
    setCustomGpsOrigin({ lat, lng, region: geocoded.region });
    setPickupInput(geocoded.fullAddress);
    setNotice(`Pickup detected: ${geocoded.fullAddress} (${geocoded.region}) • Est. ${dist.toFixed(1)} km`);
  };

  const handleDetectCurrentLocation = async (silent = false) => {
    if (locatingGps) return;
    setLocatingGps(true);
    if (!silent) {
      setNotice('Detecting your current location...');
    }
    try {
      const detected = await detectCurrentLocation({ allowIpFallback: !silent });
      setCustomGpsOrigin({
        lat: detected.lat,
        lng: detected.lng,
        region: detected.region,
      });
      setPickupInput(detected.fullAddress);
      const dist = calculateRoadDistanceKm(
        detected.lat,
        detected.lng,
        activeDestLat,
        activeDestLng,
      );
      setTripKm(dist);
      setCustomFare(null);
      setNotice(
        detected.source === 'gps'
          ? `Current location detected: ${detected.fullAddress} (${detected.region}) • Est. ${dist.toFixed(1)} km`
          : `Approximate area detected: ${detected.fullAddress} (${detected.region}) — enable browser GPS for exact street pickup.`,
      );
    } catch (err: any) {
      if (!silent) {
        setNotice(err?.message || 'Could not detect your current location. Please allow browser location access.');
      }
    } finally {
      setLocatingGps(false);
    }
  };

  // Auto-detect current GPS location on startup if browser permission is granted
  useEffect(() => {
    handleDetectCurrentLocation(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persistSession = (updated: PassengerSession) => {
    try {
      sessionStorage.setItem('hikers_passenger_session', JSON.stringify(updated));
      const raw = localStorage.getItem('hikers_web_passengers_v1');
      const parsed = raw ? (JSON.parse(raw) as Record<string, PassengerSession>) : {};
      parsed[updated.phone] = updated;
      localStorage.setItem('hikers_web_passengers_v1', JSON.stringify(parsed));
    } catch {}
    setSession(updated);
  };

  const isSessionVerified = (user: PassengerSession | null): boolean =>
    Boolean(
      user &&
        user.photoVerified &&
        user.profilePhotoUrl &&
        user.idDocumentPhotoUrl &&
        user.saIdNumber &&
        user.verificationStatus !== 'unverified',
    );
  const isAccountVerified = isSessionVerified(session);

  const handleLogout = () => {
    try {
      sessionStorage.removeItem('hikers_passenger_session');
    } catch {}
    setSession(null);
    setActiveView('home');
  };

  const visibleRoutes =
    zoneFilter === 'All' || zoneFilter === 'Custom'
      ? SA_ROUTES
      : SA_ROUTES.filter((r) => r.region === zoneFilter);
  const activeOriginAddress = pickupInput.trim() || 'Pickup address';
  const activeDestAddress = dropoffInput.trim() || 'Dropoff address';
  const activeRouteLabel = `${activeOriginAddress} → ${activeDestAddress} (${tripKm.toFixed(1)} km)`;
  // Fetch real OSRM road distance & ETA whenever pickup or destination coordinates change
  useEffect(() => {
    let active = true;
    const loadRoadRoute = async () => {
      const route = await fetchRoadRoute(
        API_BASE,
        activeOriginLat,
        activeOriginLng,
        activeDestLat,
        activeDestLng,
      );
      if (!active) return;
      setRouteDurationMin(route.durationMin);
      if (route.source === 'osrm') {
        setTripKm(Number(route.distanceKm.toFixed(1)));
      }
    };
    loadRoadRoute();
    return () => {
      active = false;
    };
  }, [activeOriginLat, activeOriginLng, activeDestLat, activeDestLng]);

  // Real-time Socket.IO subscription for live driver counter-offers, match, and trip stage updates
  useEffect(() => {
    if (!session?.id && !activeRideId) return;
    const socket = io(API_BASE, { transports: ['websocket', 'polling'] });
    socket.on('connect', () => {
      if (session?.id) {
        socket.emit('join_room', { room: `rider:${session.id}` });
      }
      if (activeRideId) {
        socket.emit('join_room', { room: `ride:${activeRideId}` });
      }
    });

    socket.on('ride:counter_offer', (payload: any) => {
      if (!payload || (activeRideId && payload.rideId !== activeRideId)) return;
      if (Array.isArray(payload.counterOffers)) {
        setDriverOffers(payload.counterOffers);
      } else if (payload.offer) {
        setDriverOffers((prev) => [
          payload.offer,
          ...prev.filter((o) => o.driverId !== payload.offer.driverId),
        ]);
      }
      setNotice(
        `New driver offer: ${payload.offer?.driverName || 'Verified Driver'} offered R${payload.offer?.offeredFare ?? ''}!`,
      );
    });

    socket.on('ride:matched', (payload: any) => {
      if (!payload || (activeRideId && payload.rideId !== activeRideId)) return;
      setLiveMatchedDriver({
        name: payload.driverName || 'Verified Driver',
        car: payload.vehicleModel || 'HIKERS Sedan',
        plate: payload.vehiclePlate || 'GP 849-210',
        rating: payload.rating,
      });
      if (payload.pickupPin) setPickupPin(String(payload.pickupPin));
      if (typeof payload.fare === 'number') setCustomFare(payload.fare);
      setDriverOffers([]);
      setLiveTripStage('matched');
      setRideStatus('en_route');
      setNotice(
        `Matched! ${payload.driverName || 'Driver'} (${payload.vehiclePlate || ''}) is on the way — Share PIN ${payload.pickupPin || pickupPinRef.current} at pickup.`,
      );
    });

    socket.on('ride:message', (msg: any) => {
      if (!msg?.text || (activeRideId && msg.rideId && msg.rideId !== activeRideId)) return;
      setChatMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [
          ...prev,
          {
            id: String(msg.id || `m-${Date.now()}`),
            senderRole: msg.senderRole === 'driver' ? 'driver' : 'passenger',
            senderName: String(msg.senderName || 'Driver'),
            text: String(msg.text),
            createdAt: String(msg.createdAt || new Date().toISOString()),
          },
        ];
      });
      if (msg.senderRole === 'driver') {
        if (!chatOpenRef.current) {
          setUnreadChatCount((c) => c + 1);
        }
        setNotice(`Message from ${msg.senderName || 'Driver'}: "${msg.text}"`);
      }
    });

    socket.on('ride:status_changed', (updated: any) => {
      if (!updated || (activeRideId && updated.id !== activeRideId)) return;
      if (updated.status === 'driver_arriving') {
        setLiveTripStage('driver_arriving');
        setNotice('Your driver has arrived at pickup! Share your 4-digit PIN to start.');
      } else if (updated.status === 'in_progress') {
        setLiveTripStage('in_progress');
        setNotice('PIN verified! Your HIKERS trip is now in progress.');
      } else if (updated.status === 'completed') {
        setRideStatus('rating');
        setNotice('You have arrived! Please rate your driver to save your ZAR receipt.');
      } else if (updated.status === 'cancelled') {
        setRideStatus('idle');
        setActiveRideId(null);
        setDriverOffers([]);
        setLiveMatchedDriver(null);
        setChatMessages([]);
        setChatOpen(false);
        setUnreadChatCount(0);
        setNotice(updated.cancellationReason || 'Ride was cancelled.');
      }
    });

    socket.on('hq:broadcast', (bcast: any) => {
      if (!bcast?.message || bcast.audience === 'drivers') return;
      setNotice(`HIKERS HQ [${bcast.region || 'SA'}]: ${bcast.message}`);
    });

    return () => {
      socket.disconnect();
    };
  }, [session?.id, activeRideId]);

  const matchedDriver = liveMatchedDriver ?? REGION_DRIVERS[activeRegion];

  const activeEstimate = estimates.find((e) => e.vehicleClass === selectedClass) || estimates[0];
  const activeFare = customFare ?? activeEstimate.fareZar;

  const dispatchRideWithSession = async (
    activeSession: PassengerSession,
    livePickupPhotoUrl?: string,
  ) => {
    setRideStatus('matching');
    setDriverOffers([]);
    setLiveMatchedDriver(null);
    setLiveTripStage('matched');
    setNotice('Broadcasting your trip & fare offer to nearby verified HIKERS drivers...');

    if (activeSession.accessToken) {
      try {
        const res = await fetch(`${API_BASE}/rides`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${activeSession.accessToken}`,
          },
          body: JSON.stringify({
            originLat: activeOriginLat,
            originLng: activeOriginLng,
            originAddress: activeOriginAddress,
            destLat: activeDestLat,
            destLng: activeDestLng,
            destAddress: activeDestAddress,
            vehicleClass: selectedClass,
            paymentMethod,
            offeredFare: activeFare,
            ridePreferences,
            ...(livePickupPhotoUrl ? { pickupPhotoUrl: livePickupPhotoUrl } : {}),
          }),
        });
        if (res.ok) {
          const saved = await res.json();
          if (saved?.id) {
            setActiveRideId(saved.id);
            if (saved.pickupPin) setPickupPin(String(saved.pickupPin));
            setNotice(
              `Request live! Waiting for verified drivers to accept R${activeFare.toFixed(0)} or send a counter-offer (Your PIN: ${saved.pickupPin || pickupPin}).`,
            );
            return;
          }
        }
      } catch {}
    }

    // Offline demo fallback when backend is unreachable
    const demoPin = String(Math.floor(1000 + Math.random() * 9000));
    setPickupPin(demoPin);
    setTimeout(() => {
      setRideStatus('en_route');
      setNotice(
        `Verified driver ${REGION_DRIVERS[activeRegion].name} (${REGION_DRIVERS[activeRegion].plate}) is en route — Share PIN ${demoPin} at pickup.`,
      );
    }, 1400);
  };

  const handleAcceptDriverOffer = async (offer: {
    id: string;
    driverId: string;
    driverName: string;
    vehiclePlate: string;
    vehicleModel: string;
    rating: number;
    offeredFare: number;
  }) => {
    if (!session?.accessToken || !activeRideId) return;
    try {
      const res = await fetch(`${API_BASE}/rides/${activeRideId}/accept-offer`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({ offerId: offer.id }),
      });
      if (res.ok) {
        const updated = await res.json();
        setLiveMatchedDriver({
          name: offer.driverName,
          car: offer.vehicleModel,
          plate: offer.vehiclePlate,
          rating: offer.rating,
        });
        setCustomFare(offer.offeredFare);
        if (updated?.pickupPin) setPickupPin(String(updated.pickupPin));
        setDriverOffers([]);
        setRideStatus('en_route');
        setNotice(
          `Offer accepted! ${offer.driverName} (${offer.vehiclePlate}) is en route for R${offer.offeredFare} — Share PIN ${updated?.pickupPin || pickupPin}.`,
        );
      }
    } catch {
      setNotice('Could not accept offer — check network connection.');
    }
  };

  const handleCancelActiveRide = async () => {
    if (session?.accessToken && activeRideId) {
      try {
        await fetch(`${API_BASE}/rides/${activeRideId}/status`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.accessToken}`,
          },
          body: JSON.stringify({
            status: 'cancelled',
            cancellationReason: 'Cancelled by passenger',
          }),
        });
      } catch {}
    }
    setRideStatus('idle');
    setActiveRideId(null);
    setDriverOffers([]);
    setLiveMatchedDriver(null);
    setChatMessages([]);
    setChatOpen(false);
    setUnreadChatCount(0);
    setNotice('Ride request cancelled.');
  };

  const toggleRidePreference = (pref: string) => {
    setRidePreferences((prev) =>
      prev.includes(pref) ? prev.filter((p) => p !== pref) : [...prev, pref],
    );
  };

  const handleSendChatMessage = async (textToSend?: string) => {
    const clean = (textToSend ?? chatInput).trim();
    if (!clean) return;
    setChatInput('');

    if (session?.accessToken && activeRideId) {
      try {
        const res = await fetch(`${API_BASE}/rides/${activeRideId}/messages`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.accessToken}`,
          },
          body: JSON.stringify({ text: clean }),
        });
        if (res.ok) {
          const saved = await res.json();
          setChatMessages((prev) =>
            prev.some((m) => m.id === saved.id)
              ? prev
              : [
                  ...prev,
                  {
                    id: saved.id,
                    senderRole: 'passenger',
                    senderName: saved.senderName || session.name,
                    text: saved.text,
                    createdAt: saved.createdAt,
                  },
                ],
          );
          return;
        }
      } catch {}
    }

    setChatMessages((prev) => [
      ...prev,
      {
        id: `local-${Date.now()}`,
        senderRole: 'passenger',
        senderName: session?.name || 'You',
        text: clean,
        createdAt: new Date().toISOString(),
      },
    ]);
  };

  const handleShareTripWhatsApp = () => {
    const mapLink = `https://maps.google.com/?q=${activeOriginLat},${activeOriginLng}`;
    const msg =
      `HIKERS Live Trip Safety Share\n` +
      `Driver: ${matchedDriver.name}\n` +
      `Vehicle: ${matchedDriver.car} (${matchedDriver.plate})\n` +
      `Route: ${activeOriginAddress} -> ${activeDestAddress}\n` +
      `Agreed Fare: R${activeFare.toFixed(0)}\n` +
      `Live Pickup Pin: ${mapLink}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
    setNotice('Opened WhatsApp Live Trip Safety Share!');
  };

  const handleBookRide = async () => {
    if (!session) {
      setPendingDispatchAfterAuth(true);
      setAuthModalMode('login');
      return;
    }
    if (!isAccountVerified) {
      setNotice(
        'Account not verified: take your live selfie and upload your SA ID picture in Profile before requesting a ride.',
      );
      setActiveView('profile');
      return;
    }
    setLiveCameraPurpose('ride_pickup');
  };

  const handleAuthSuccess = async (user: PassengerSession) => {
    persistSession(user);
    setAuthModalMode(null);
    if (pendingDispatchAfterAuth) {
      setPendingDispatchAfterAuth(false);
      if (isSessionVerified(user)) {
        setLiveCameraPurpose('ride_pickup');
      } else {
        setActiveView('profile');
        setNotice(
          'Your account is not verified yet. Take your live selfie and upload your SA ID picture in Profile before requesting a ride.',
        );
      }
    }
  };

  const saveVerificationDocument = async (
    field: 'profilePhotoUrl' | 'idDocumentPhotoUrl',
    dataUrl: string,
  ) => {
    if (!session) return;
    const nextProfilePhoto = field === 'profilePhotoUrl' ? dataUrl : session.profilePhotoUrl;
    const nextIdPhoto = field === 'idDocumentPhotoUrl' ? dataUrl : session.idDocumentPhotoUrl;
    const bothVerified = Boolean(nextProfilePhoto && nextIdPhoto);

    const updated: PassengerSession = {
      ...session,
      [field]: dataUrl,
      photoVerified: bothVerified,
      verificationStatus: bothVerified ? 'verified' : 'unverified',
    };
    persistSession(updated);

    if (session.accessToken) {
      try {
        await fetch(`${API_BASE}/users/me`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.accessToken}`,
          },
          body: JSON.stringify({
            [field]: dataUrl,
            photoVerified: bothVerified,
          }),
        });
      } catch {}
    }

    setNotice(
      bothVerified
        ? 'Account verified! Both live selfie and SA ID picture are saved.'
        : field === 'profilePhotoUrl'
        ? 'Live selfie saved! Now upload or capture your SA ID picture to finish verification.'
        : 'SA ID picture saved! Now take your live camera selfie to finish verification.',
    );
  };

  const handleLiveCameraCapture = async (dataUrl: string) => {
    const purpose = liveCameraPurpose;
    setLiveCameraPurpose(null);
    if (!session || !purpose) return;

    if (purpose === 'ride_pickup') {
      // Keep original registration profile selfie intact; attach this live pickup picture to the ride only
      setPickupPhotoUrl(dataUrl);
      await dispatchRideWithSession(session, dataUrl);
      return;
    }

    const field: 'profilePhotoUrl' | 'idDocumentPhotoUrl' =
      purpose === 'profile_id' ? 'idDocumentPhotoUrl' : 'profilePhotoUrl';
    await saveVerificationDocument(field, dataUrl);
  };

  const handleSubmitRating = async () => {
    if (session?.accessToken && activeRideId) {
      try {
        await fetch(`${API_BASE}/rides/${activeRideId}/tip`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.accessToken}`,
          },
          body: JSON.stringify({ tipZar: driverTip, rating: ratingGiven }),
        });
      } catch {}
    }
    const totalPaid = activeFare + driverTip;
    const newTrip: TripHistoryItem = {
      id: `HIK-${Math.floor(1000 + Math.random() * 9000)}`,
      route: showStop && stopAddress.trim()
        ? `${activeRouteLabel} (Stop: ${stopAddress.trim()})`
        : activeRouteLabel,
      vehicleClass: activeEstimate.displayName,
      paymentMethod,
      driverName: matchedDriver.name,
      fareZar: totalPaid,
      rating: ratingGiven,
      status: 'COMPLETED',
      createdAt: new Date().toLocaleTimeString(),
    };
    const next = [newTrip, ...tripHistory];
    setTripHistory(next);
    try {
      localStorage.setItem(TRIPS_STORAGE_KEY, JSON.stringify(next));
    } catch {}
    setRideStatus('idle');
    setActiveRideId(null);
    setLiveMatchedDriver(null);
    setChatMessages([]);
    setChatOpen(false);
    setUnreadChatCount(0);
    setCustomFare(null);
    const tipNote = driverTip > 0 ? ` + R${driverTip} tip (100% to driver)` : '';
    setDriverTip(0);
    setNotice(`Trip completed & rated ${ratingGiven}/5${tipNote}! Receipt saved to My Trips.`);
  };

  const handleSaveEmergencyContact = async () => {
    if (!session) return;
    const updated: PassengerSession = {
      ...session,
      emergencyContactName: emergencyName.trim(),
      emergencyContactPhone: emergencyPhone.trim(),
    };
    persistSession(updated);
    setNotice('Emergency safety contact saved.');
    if (session.accessToken) {
      try {
        await fetch(`${API_BASE}/users/me`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.accessToken}`,
          },
          body: JSON.stringify({
            emergencyContactName: emergencyName.trim(),
            emergencyContactPhone: emergencyPhone.trim(),
          }),
        });
      } catch {}
    }
  };

  const handleTriggerSos = async () => {
    if (!session) {
      setAuthModalMode('login');
      return;
    }
    setNotice('EMERGENCY SOS BROADCAST TO HIKERS SAFETY COMMAND!');
    if (session.accessToken) {
      try {
        await fetch(`${API_BASE}/safety/sos`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.accessToken}`,
          },
          body: JSON.stringify({
            latitude: selectedRoute.originLat,
            longitude: selectedRoute.originLng,
            notes: 'SOS triggered from HIKERS Public Web Portal',
          }),
        });
      } catch {}
    }
  };

  // Signed-in Passenger App View (Uber Web style: passenger-only Ride + Map, Activity, Profile)
  if (session) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        <header className="sticky top-0 z-40 bg-white border-b border-slate-200 px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveView('home')}
              className="flex items-center gap-2 text-left"
            >
              <img src="/logo.png" alt="HIKERS" className="w-8 h-8 rounded-lg object-cover" />
              <span className="font-black text-xl tracking-tight text-slate-950">
                HIKERS<span className="text-amber-500">.</span>
              </span>
            </button>

            <nav className="flex items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveView('home');
                  if (selectedClass === 'bakkie') setSelectedClass('standard');
                }}
                className={`px-3 py-2 text-xs font-bold flex items-center gap-1.5 border-b-2 transition ${
                  activeView === 'home' && selectedClass !== 'bakkie'
                    ? 'border-slate-950 text-slate-950'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                <Car className="w-4 h-4" />
                <span>Ride</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveView('home');
                  setSelectedClass('bakkie');
                  setCustomFare(null);
                }}
                className={`px-3 py-2 text-xs font-bold flex items-center gap-1.5 border-b-2 transition ${
                  activeView === 'home' && selectedClass === 'bakkie'
                    ? 'border-slate-950 text-slate-950'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                <Package className="w-4 h-4" />
                <span>Bakkie</span>
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setActiveView('trips')}
              className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 border transition ${
                activeView === 'trips'
                  ? 'bg-slate-950 text-white border-slate-950'
                  : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Activity</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView('profile')}
              className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 border transition ${
                activeView === 'profile'
                  ? 'bg-slate-950 text-white border-slate-950'
                  : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
              }`}
            >
              {session.profilePhotoUrl ? (
                <img
                  src={session.profilePhotoUrl}
                  alt={session.name}
                  className="w-4 h-4 rounded-full object-cover"
                />
              ) : (
                <UserIcon className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{session.name.split(' ')[0]}</span>
            </button>

            <button
              type="button"
              onClick={handleTriggerSos}
              className="px-3 py-1.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1 shadow"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">SOS</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {notice && (
          <div className="bg-amber-50 border-b border-amber-200 px-6 py-2 text-center text-xs font-semibold text-amber-900">
            {notice}
          </div>
        )}

        {activeView === 'home' && (
          <main className="flex-1 max-w-[1400px] w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Uber-style "Get a ride" Passenger Panel */}
            <section className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h1 className="text-xl font-black text-slate-950">Get a ride</h1>
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                    isAccountVerified
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  {isAccountVerified ? 'Account Verified' : 'Verification Required'}
                </span>
              </div>

              {!isAccountVerified && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-2 text-xs">
                  <span className="text-rose-800 font-semibold">
                    Account unverified: take your live selfie and upload your SA ID picture before requesting a ride.
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveView('profile')}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold flex-shrink-0"
                  >
                    Verify Now
                  </button>
                </div>
              )}

              {/* Region Filter */}
              <div className="flex flex-wrap gap-1.5">
                {(['All', 'Limpopo', 'Johannesburg', 'Pretoria', 'Other SA'] as const).map(
                  (zone) => (
                    <button
                      key={zone}
                      type="button"
                      disabled={rideStatus !== 'idle'}
                      onClick={() => {
                        setZoneFilter(zone);
                        if (zone !== 'All') {
                          const match = SA_ROUTES.find((r) => r.region === zone);
                          if (match) applyRoutePreset(match);
                        }
                      }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                        zoneFilter === zone
                          ? 'bg-slate-950 text-white border-slate-950'
                          : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      {zone}
                    </button>
                  ),
                )}
              </div>

              {/* Search Any SA Pickup & Dropoff Address OR Choose Quick Preset */}
              <div className="space-y-2">
                <LocationSearchInput
                  value={pickupInput}
                  onChange={setPickupInput}
                  onSelectPlace={handleSelectPickupPlace}
                  onUseCurrentLocation={() => handleDetectCurrentLocation(false)}
                  locating={locatingGps}
                  disabled={rideStatus !== 'idle'}
                  variant="light"
                  icon="pickup"
                  placeholder="Search pickup or tap GPS for current location"
                />

                <div className="flex items-center gap-1.5">
                  <LocationSearchInput
                    value={dropoffInput}
                    onChange={setDropoffInput}
                    onSelectPlace={handleSelectDropoffPlace}
                    disabled={rideStatus !== 'idle'}
                    variant="light"
                    icon="dropoff"
                    placeholder="Search destination (mall, street, town...)"
                  />
                  <button
                    type="button"
                    disabled={rideStatus !== 'idle'}
                    onClick={() => setShowStop((v) => !v)}
                    title={showStop ? 'Remove stop' : 'Add stop'}
                    className="p-2.5 rounded-xl bg-[#0B1320] text-white hover:bg-slate-800 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {showStop && (
                  <LocationSearchInput
                    value={stopAddress}
                    onChange={setStopAddress}
                    onSelectPlace={(place) => setStopAddress(place.fullAddress)}
                    disabled={rideStatus !== 'idle'}
                    variant="light"
                    icon="stop"
                    placeholder="Search mid-trip stop address..."
                  />
                )}

                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
                  <select
                    value={selectedRoute.id}
                    disabled={rideStatus !== 'idle'}
                    onChange={(e) => {
                      const found = SA_ROUTES.find((r) => r.id === e.target.value);
                      if (found) applyRoutePreset(found);
                    }}
                    className="flex-1 bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-700"
                  >
                    {visibleRoutes.map((r) => (
                      <option key={r.id} value={r.id}>
                        Preset: {r.label}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={rideStatus !== 'idle' || tripKm <= 3}
                      onClick={() => {
                        setTripKm((k) => Math.max(3, Number((k - 3).toFixed(1))));
                        setCustomFare(null);
                      }}
                      className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-bold"
                    >
                      -3
                    </button>
                    <span className="font-mono font-bold">{tripKm.toFixed(0)} km</span>
                    <button
                      type="button"
                      disabled={rideStatus !== 'idle'}
                      onClick={() => {
                        setTripKm((k) => Number((k + 3).toFixed(1)));
                        setCustomFare(null);
                      }}
                      className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-bold"
                    >
                      +3
                    </button>
                  </div>
                </div>
              </div>

              {/* Pickup Timing + For Me Selectors (exact Uber screenshot controls) */}
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={pickupTiming}
                  disabled={rideStatus !== 'idle'}
                  onChange={(e) => setPickupTiming(e.target.value as 'now' | '15min' | 'schedule')}
                  className="bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800"
                >
                  <option value="now">Pickup now</option>
                  <option value="15min">In 15 mins</option>
                  <option value="schedule">Schedule later</option>
                </select>
                <select
                  value={riderFor}
                  disabled={rideStatus !== 'idle'}
                  onChange={(e) => setRiderFor(e.target.value as 'me' | 'guest')}
                  className="bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800"
                >
                  <option value="me">For me</option>
                  <option value="guest">For someone else</option>
                </select>
              </div>

              {/* Vehicle Classes */}
              <div className="space-y-1.5">
                {estimates.map((cat) => {
                  const active = cat.vehicleClass === selectedClass;
                  const eta =
                    cat.vehicleClass === 'standard'
                      ? '2 min'
                      : cat.vehicleClass === 'comfort'
                      ? '3 min'
                      : cat.vehicleClass === 'xl'
                      ? '5 min'
                      : '7 min';
                  return (
                    <button
                      key={cat.vehicleClass}
                      type="button"
                      disabled={rideStatus !== 'idle'}
                      onClick={() => {
                        setSelectedClass(cat.vehicleClass);
                        setCustomFare(null);
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl border text-left flex items-center justify-between transition ${
                        active
                          ? 'border-slate-950 bg-slate-950 text-white'
                          : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-900'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-bold flex items-center gap-1.5">
                          <Car className={`w-3.5 h-3.5 ${active ? 'text-amber-400' : 'text-slate-700'}`} />
                          <span>{cat.displayName}</span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded ${
                              active ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {eta}
                          </span>
                        </p>
                        <p className={`text-[10px] ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                          {cat.description}
                        </p>
                      </div>
                      <span className={`font-mono font-black text-sm ${active ? 'text-amber-400' : 'text-slate-950'}`}>
                        R{cat.fareZar.toFixed(0)}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Offer Fare + Payment Method */}
              <div className="flex items-center justify-between bg-slate-100 rounded-xl px-3 py-2 text-xs">
                <span className="font-semibold text-slate-700">Offer Fare:</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={rideStatus !== 'idle'}
                    onClick={() =>
                      setCustomFare(
                        Math.max(Math.max(25, Math.round(activeEstimate.fareZar * 0.8)), activeFare - 5),
                      )
                    }
                    className="w-6 h-6 rounded bg-white border border-slate-300 font-bold text-slate-800"
                  >
                    -
                  </button>
                  <span className="font-mono font-black text-slate-950">R{activeFare.toFixed(0)}</span>
                  <button
                    type="button"
                    disabled={rideStatus !== 'idle'}
                    onClick={() => setCustomFare(activeFare + 5)}
                    className="w-6 h-6 rounded bg-white border border-slate-300 font-bold text-slate-800"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between bg-slate-100 rounded-xl px-3 py-2 text-xs">
                <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-slate-700" />
                  Payment
                </span>
                <select
                  value={paymentMethod}
                  disabled={rideStatus !== 'idle'}
                  onChange={(e) => setPaymentMethod(e.target.value as 'cash' | 'ozow' | 'peach')}
                  className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold text-slate-900"
                >
                  <option value="cash">Cash to Driver</option>
                  <option value="ozow">Ozow EFT</option>
                  <option value="peach">Peach Card</option>
                </select>
              </div>

              {/* Request / Matching / En Route / Rating State */}
              {rideStatus === 'matching' ? (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-amber-800 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                      FINDING VERIFIED DRIVERS...
                    </span>
                    <span className="font-mono text-slate-700">~{routeDurationMin} min trip</span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Your R{activeFare.toFixed(0)} request is live. Drivers can accept directly or send a counter-offer below.
                  </p>
                  {driverOffers.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Live Driver Offers ({driverOffers.length})
                      </p>
                      {driverOffers.map((offer) => (
                        <div
                          key={offer.id}
                          className="p-2.5 rounded-lg bg-white border border-slate-200 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 truncate">
                              {offer.driverName} • ★ {offer.rating.toFixed(1)}
                            </p>
                            <p className="text-[10px] text-slate-500 truncate">
                              {offer.vehicleModel} ({offer.vehiclePlate}) • {offer.etaMin} min away
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleAcceptDriverOffer(offer)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] shrink-0"
                          >
                            Accept R{offer.offeredFare}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleCancelActiveRide}
                    className="w-full py-2 bg-white border border-slate-300 text-rose-600 hover:bg-rose-50 font-bold rounded-lg text-xs"
                  >
                    Cancel Request
                  </button>
                </div>
              ) : rideStatus === 'en_route' ? (
                <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 space-y-2.5">
                  <div className="flex justify-between text-[11px] font-bold">
                    <span className="text-blue-700">
                      {liveTripStage === 'in_progress'
                        ? 'TRIP IN PROGRESS'
                        : liveTripStage === 'driver_arriving'
                          ? 'DRIVER AT PICKUP'
                          : 'DRIVER EN ROUTE'}
                    </span>
                    <span className="font-mono text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                      PIN: {pickupPin}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    {(pickupPhotoUrl || session.profilePhotoUrl) && (
                      <img
                        src={pickupPhotoUrl || session.profilePhotoUrl}
                        alt="Passenger Live Pickup Photo"
                        className="w-11 h-11 rounded-xl object-cover border-2 border-emerald-500"
                      />
                    )}
                    <div>
                      <p className="text-xs font-bold text-slate-950">
                        {matchedDriver.name} • {matchedDriver.car} ({matchedDriver.plate})
                      </p>
                      <p className="text-[11px] text-emerald-700 font-semibold">
                        Share PIN {pickupPin} with your driver before starting • Fare R{activeFare.toFixed(0)}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setChatOpen((o) => !o);
                        setUnreadChatCount(0);
                      }}
                      className="flex-1 py-2 bg-[#0B1320] hover:bg-slate-800 text-white font-bold rounded-lg text-xs flex items-center justify-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-amber-400" />
                      <span>{chatOpen ? 'Hide Chat' : 'Chat Driver'}</span>
                      {unreadChatCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black">
                          {unreadChatCount}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleShareTripWhatsApp}
                      className="flex-1 py-2 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 font-bold rounded-lg text-xs flex items-center justify-center gap-1.5"
                    >
                      <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Share WhatsApp</span>
                    </button>
                  </div>

                  {chatOpen && (
                    <div className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-2">
                      <div className="max-h-32 overflow-y-auto space-y-1.5 text-[11px]">
                        {chatMessages.length === 0 ? (
                          <p className="text-slate-400 text-center py-2">
                            Send a live message to {matchedDriver.name}
                          </p>
                        ) : (
                          chatMessages.map((m) => (
                            <div
                              key={m.id}
                              className={`flex ${m.senderRole === 'passenger' ? 'justify-end' : 'justify-start'}`}
                            >
                              <div
                                className={`px-2.5 py-1.5 rounded-lg max-w-[85%] ${
                                  m.senderRole === 'passenger'
                                    ? 'bg-[#0B1320] text-white'
                                    : 'bg-slate-100 text-slate-900 border border-slate-200'
                                }`}
                              >
                                <p className="font-semibold text-[9px] opacity-70">{m.senderName}</p>
                                <p>{m.text}</p>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {["I'm at the main gate", 'Coming out in 1 min', 'Please hoot outside'].map((qr) => (
                          <button
                            key={qr}
                            type="button"
                            onClick={() => handleSendChatMessage(qr)}
                            className="px-2 py-0.5 rounded-full bg-slate-100 hover:bg-amber-100 text-slate-700 text-[10px] font-semibold"
                          >
                            {qr}
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSendChatMessage();
                          }}
                          placeholder="Type message to driver..."
                          className="flex-1 bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#0B1320]"
                        />
                        <button
                          type="button"
                          onClick={() => handleSendChatMessage()}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold"
                          aria-label="Send message"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      onClick={() => setRideStatus('rating')}
                      className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-xs"
                    >
                      Arrived • Rate Trip
                    </button>
                    <button
                      onClick={handleCancelActiveRide}
                      className="px-3 py-2 bg-white border border-slate-300 text-rose-600 font-bold rounded-lg text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : rideStatus === 'rating' ? (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5 text-center">
                  <p className="text-xs font-bold text-slate-900">Rate {matchedDriver.name}</p>
                  <div className="flex justify-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button key={star} onClick={() => setRatingGiven(star)}>
                        <Star
                          className={`w-5 h-5 ${
                            star <= ratingGiven ? 'text-amber-500 fill-amber-500' : 'text-slate-300'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                      Add 100% Driver Tip (0% Commission)
                    </p>
                    <div className="flex justify-center gap-1.5">
                      {[0, 10, 20, 50].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setDriverTip(amt)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                            driverTip === amt
                              ? 'bg-[#0B1320] text-amber-400 border-[#0B1320]'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {amt === 0 ? 'No Tip' : `+R${amt}`}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={handleSubmitRating}
                    className="w-full py-2.5 bg-slate-950 hover:bg-slate-800 text-white font-bold rounded-xl text-xs"
                  >
                    Submit Rating {driverTip > 0 ? `& R${driverTip} Tip` : '& Save Receipt'}
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {['Quiet Ride', 'Air-Con On', 'Extra Luggage', 'Assist'].map((pref) => {
                      const active = ridePreferences.includes(pref);
                      return (
                        <button
                          key={pref}
                          type="button"
                          onClick={() => toggleRidePreference(pref)}
                          className={`px-2 py-1 rounded-full text-[10px] font-bold border transition ${
                            active
                              ? 'bg-amber-100 text-amber-900 border-amber-400'
                              : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                          }`}
                        >
                          {pref}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    onClick={handleBookRide}
                    className={`w-full py-3 font-bold rounded-xl text-sm transition disabled:opacity-60 ${
                      isAccountVerified
                        ? 'bg-slate-950 hover:bg-slate-800 text-white'
                        : 'bg-rose-600 hover:bg-rose-500 text-white'
                    }`}
                  >
                    {!isAccountVerified
                      ? 'Verify Account in Profile to Request Ride'
                      : `Request ${activeEstimate.displayName} • R${activeFare.toFixed(0)}`}
                  </button>
                </div>
              )}

              {/* Download HIKERS Mobile App (Android & Apple iOS) */}
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <p className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-amber-500" />
                  <span>Get the HIKERS Mobile App (Android &amp; Apple iOS)</span>
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAppDownloadPlatform('android')}
                    className={`py-2 px-2.5 rounded-xl border text-[11px] font-bold text-left transition ${
                      appDownloadPlatform === 'android'
                        ? 'bg-slate-950 text-white border-slate-950'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span className="block text-[9px] uppercase opacity-75">Google Play</span>
                    Android App
                  </button>
                  <button
                    type="button"
                    onClick={() => setAppDownloadPlatform('apple')}
                    className={`py-2 px-2.5 rounded-xl border text-[11px] font-bold text-left transition ${
                      appDownloadPlatform === 'apple'
                        ? 'bg-slate-950 text-white border-slate-950'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span className="block text-[9px] uppercase opacity-75">App Store</span>
                    Apple iOS App
                  </button>
                </div>
                {appDownloadPlatform && (
                  <p className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                    {appDownloadPlatform === 'android'
                      ? 'Android Passenger App ready: install via Google Play or APK across Limpopo, JHB & PTA.'
                      : 'Apple iOS Passenger App ready: download from the iPhone App Store for iOS 15+ devices.'}
                  </p>
                )}
              </div>
            </section>

            {/* Right Column: Full Live Interactive South Africa Map */}
            <section className="lg:col-span-8">
              <PassengerMap
                region={activeRegion}
                originLabel={activeOriginAddress}
                destLabel={activeDestAddress}
                originLat={activeOriginLat}
                originLng={activeOriginLng}
                destLat={activeDestLat}
                destLng={activeDestLng}
                distanceKm={tripKm}
                nearbyCount={REGION_DRIVERS[activeRegion].nearby}
                driverName={matchedDriver.name}
                driverPlate={matchedDriver.plate}
                rideStatus={rideStatus}
                onUseCurrentLocation={handleUseCurrentLocation}
                onRequestDetectLocation={() => handleDetectCurrentLocation(false)}
                locatingGps={locatingGps}
              />
            </section>
          </main>
        )}

        {activeView === 'trips' && (
          <main className="flex-1 max-w-5xl w-full mx-auto p-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-black text-slate-950 flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-amber-500" />
                  Your Activity &amp; Trip Receipts
                </h2>
                <span className="text-sm font-mono font-bold text-slate-900">
                  Total: R{tripHistory.reduce((s, t) => s + t.fareZar, 0).toFixed(2)}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {tripHistory.map((trip) => (
                  <div key={trip.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="font-mono text-slate-500">
                        {trip.id} • {trip.createdAt}
                      </span>
                      <span className="font-bold text-emerald-700">{trip.status}</span>
                    </div>
                    <p className="font-bold text-slate-950 text-sm">{trip.route}</p>
                    <div className="flex justify-between items-center pt-1 border-t border-slate-200">
                      <span className="text-slate-600">
                        Driver: {trip.driverName} • {trip.vehicleClass}
                      </span>
                      <span className="font-mono font-black text-slate-950 text-sm">
                        R{trip.fareZar.toFixed(2)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </main>
        )}

        {activeView === 'profile' && (
          <main className="flex-1 max-w-5xl w-full mx-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
              <div className="flex items-center gap-4">
                {session.profilePhotoUrl ? (
                  <img
                    src={session.profilePhotoUrl}
                    alt="Passenger Selfie"
                    className="w-16 h-16 rounded-2xl object-cover border-2 border-emerald-500"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-slate-950 text-amber-400 flex items-center justify-center font-black text-xl">
                    {session.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <h2 className="text-lg font-black text-slate-950">{session.name}</h2>
                  <p className="text-xs text-slate-500 font-mono">{session.phone}</p>
                  <p className="text-xs text-emerald-700 font-semibold mt-1">
                    {session.photoVerified ? 'Camera Selfie Verified' : 'Selfie Pending'}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">South African ID</span>
                  <span className="font-mono text-slate-950 font-bold">
                    {session.saIdNumber || '940512 •••• 083'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Account</span>
                  <span className="text-slate-950 font-bold uppercase">{session.role}</span>
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setLiveCameraPurpose('profile_selfie')}
                  className="w-full p-3 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Camera className="w-4 h-4 text-amber-400" />
                  <span>Open Camera &amp; Take Selfie</span>
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="p-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold border border-emerald-300 flex items-center justify-center gap-1.5 cursor-pointer">
                    <Upload className="w-4 h-4 text-emerald-700" />
                    <span>{session.idDocumentPhotoUrl ? 'Update ID Picture' : 'Upload ID Picture'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            void saveVerificationDocument('idDocumentPhotoUrl', reader.result);
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => setLiveCameraPurpose('profile_id')}
                    className="p-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-bold border border-slate-300 flex items-center justify-center gap-1.5"
                  >
                    <Camera className="w-4 h-4 text-slate-700" />
                    <span>Camera: SA ID Photo</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
              <h3 className="text-sm font-black text-slate-950 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-600" />
                Emergency Safety Contact (SOS)
              </h3>
              <div className="space-y-3">
                <input
                  type="text"
                  value={emergencyName}
                  onChange={(e) => setEmergencyName(e.target.value)}
                  placeholder="Trusted Contact Name"
                  className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-950"
                />
                <input
                  type="tel"
                  value={emergencyPhone}
                  onChange={(e) => setEmergencyPhone(e.target.value)}
                  placeholder="Phone (+27...)"
                  className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-950"
                />
                <button
                  onClick={handleSaveEmergencyContact}
                  className="w-full py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white font-bold text-xs"
                >
                  Save Emergency Contact
                </button>
              </div>
              {session.idDocumentPhotoUrl && (
                <div className="pt-2">
                  <p className="text-[11px] text-slate-500 mb-1">Saved SA ID Document:</p>
                  <img
                    src={session.idDocumentPhotoUrl}
                    alt="SA ID"
                    className="h-24 rounded-lg border border-slate-200 object-cover"
                  />
                </div>
              )}
            </div>
          </main>
        )}
        {liveCameraPurpose && (
          <LiveCameraModal
            title={
              liveCameraPurpose === 'ride_pickup'
                ? 'Live Pickup Picture (Not a Selfie)'
                : liveCameraPurpose === 'profile_selfie'
                ? 'Account Verification Profile Selfie'
                : 'Capture SA ID With Camera'
            }
            subtitle={
              liveCameraPurpose === 'ride_pickup'
                ? 'Take a live picture of yourself right now (not a selfie) so your driver can easily identify your appearance at pickup.'
                : liveCameraPurpose === 'profile_selfie'
                ? 'Take a live front-camera selfie. This becomes your verified HIKERS profile picture.'
                : 'Camera capture only — saved gallery uploads are disabled for passenger safety.'
            }
            facing={liveCameraPurpose === 'profile_selfie' ? 'user' : 'environment'}
            onCapture={handleLiveCameraCapture}
            onClose={() => setLiveCameraPurpose(null)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Subtle Executive Top Strip */}
      <div className="bg-[#0B1320] text-slate-200 text-[11px] font-semibold tracking-wider uppercase text-center py-2 px-4 border-b border-slate-800/80 flex items-center justify-center gap-2">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
        <span>
          PRDP-VERIFIED DRIVERS • LIVE PICKUP SAFETY • SERVING LIMPOPO, JOHANNESBURG, PRETORIA &amp; ALL SOUTH AFRICA
        </span>
      </div>

      {/* Main Website Navbar (Consistent Crisp White Executive Header) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur text-slate-900 border-b border-slate-200/90 shadow-sm">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-8">
            <button
              type="button"
              onClick={() => setActiveView('home')}
              className="flex items-center gap-2.5 text-left"
            >
              <img src="/logo.png" alt="HIKERS Logo" className="w-8 h-8 rounded-lg object-cover border border-slate-200" />
              <span className="font-black text-xl tracking-tight text-[#0B1320]">
                HIKERS<span className="text-amber-600">.</span>
              </span>
            </button>

            <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-600">
              <a
                href="#ride"
                onClick={() => setActiveView('home')}
                className="hover:text-[#0B1320] transition"
              >
                Book a Ride
              </a>
              <a
                href="#vehicles"
                onClick={() => setActiveView('home')}
                className="hover:text-[#0B1320] transition"
              >
                Vehicles &amp; Safety
              </a>
              <a
                href="#regions"
                onClick={() => setActiveView('home')}
                className="hover:text-[#0B1320] transition"
              >
                SA Coverage
              </a>
              <a
                href="#download"
                onClick={() => setActiveView('home')}
                className="hover:text-[#0B1320] transition"
              >
                Passenger App
              </a>
              <button
                type="button"
                onClick={() => setAuthModalMode('login')}
                className="hover:text-[#0B1320] transition flex items-center gap-1"
              >
                <Receipt className="w-3.5 h-3.5 text-amber-600" />
                My Trips
              </button>
              <button
                type="button"
                onClick={() => setAuthModalMode('login')}
                className="hover:text-[#0B1320] transition flex items-center gap-1"
              >
                <UserIcon className="w-3.5 h-3.5 text-amber-600" />
                Profile &amp; KYC
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setPendingDispatchAfterAuth(false);
                setAuthModalMode('login');
              }}
              className="px-4 py-2 rounded-full text-xs font-bold text-slate-700 hover:bg-slate-100 transition"
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => {
                setPendingDispatchAfterAuth(false);
                setAuthModalMode('register');
              }}
              className="px-4 py-2 rounded-full bg-[#0B1320] hover:bg-slate-800 text-white text-xs font-bold transition shadow-sm"
            >
              Sign up
            </button>
          </div>
        </div>
      </header>

      {notice && (
        <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 text-center text-xs font-semibold text-amber-900">
          {notice}
        </div>
      )}

      {activeView === 'home' && (
        <main className="flex-1">
          {/* HERO SECTION */}
          <section
            id="ride"
            className="bg-gradient-to-br from-[#0B1320] via-[#111C2E] to-[#0B1320] text-white py-12 lg:py-16 border-b border-slate-800/80"
          >
            <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              {/* Left Column: Headline + Live Interactive Ride Estimator */}
              <div className="lg:col-span-7 space-y-6">
                <div className="space-y-3">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-amber-500/30 text-amber-300 text-xs font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    PrDP Verified Drivers • SA ID Protected Riders
                  </span>
                  <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-white leading-[1.08]">
                    Go anywhere across South Africa.
                  </h1>
                  <p className="text-sm sm:text-base text-slate-300 max-w-xl">
                    Book a verified ride in seconds or set your own fare across{' '}
                    <strong className="text-white">Limpopo</strong>,{' '}
                    <strong className="text-white">Johannesburg</strong>,{' '}
                    <strong className="text-white">Pretoria</strong>, and every town nationwide.
                  </p>
                </div>

                {/* Live Ride Booking Box (Open without login wall!) */}
                <div className="bg-[#111C2E]/95 border border-[#1E2D44] rounded-2xl p-6 space-y-5 shadow-2xl">
                  <div className="flex flex-wrap gap-1.5">
                    {(['All', 'Limpopo', 'Johannesburg', 'Pretoria', 'Other SA'] as const).map(
                      (zone) => (
                        <button
                          key={zone}
                          type="button"
                          disabled={rideStatus !== 'idle'}
                          onClick={() => {
                            setZoneFilter(zone);
                            if (zone !== 'All') {
                              const match = SA_ROUTES.find((r) => r.region === zone);
                              if (match) applyRoutePreset(match);
                            }
                          }}
                          className={`px-3 py-1 rounded-full text-xs font-bold border transition ${
                            zoneFilter === zone
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          {zone}
                        </button>
                      ),
                    )}
                  </div>

                  {/* Search Pickup & Dropoff Address OR Choose Quick Preset */}
                  <div className="space-y-2.5">
                    <LocationSearchInput
                      value={pickupInput}
                      onChange={setPickupInput}
                      onSelectPlace={handleSelectPickupPlace}
                      onUseCurrentLocation={() => handleDetectCurrentLocation(false)}
                      locating={locatingGps}
                      disabled={rideStatus !== 'idle'}
                      variant="dark"
                      icon="pickup"
                      placeholder="Search pickup or tap GPS for your current location"
                    />

                    <div className="flex items-center gap-2">
                      <LocationSearchInput
                        value={dropoffInput}
                        onChange={setDropoffInput}
                        onSelectPlace={handleSelectDropoffPlace}
                        disabled={rideStatus !== 'idle'}
                        variant="dark"
                        icon="dropoff"
                        placeholder="Search destination (mall, street, suburb, town)..."
                      />
                      <button
                        type="button"
                        disabled={rideStatus !== 'idle'}
                        onClick={() => setShowStop((v) => !v)}
                        className="px-3 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 text-xs font-bold flex items-center gap-1 shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{showStop ? 'Stop' : 'Add Stop'}</span>
                      </button>
                    </div>

                    {showStop && (
                      <LocationSearchInput
                        value={stopAddress}
                        onChange={setStopAddress}
                        onSelectPlace={(place) => setStopAddress(place.fullAddress)}
                        disabled={rideStatus !== 'idle'}
                        variant="dark"
                        icon="stop"
                        placeholder="Search mid-trip stop (e.g. Mall / Station / ATM)"
                      />
                    )}

                    <div className="flex items-center justify-between gap-3 text-xs">
                      <select
                        value={selectedRoute.id}
                        disabled={rideStatus !== 'idle'}
                        onChange={(e) => {
                          const found = SA_ROUTES.find((r) => r.id === e.target.value);
                          if (found) applyRoutePreset(found);
                        }}
                        className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-300"
                      >
                        {visibleRoutes.map((r) => (
                          <option key={r.id} value={r.id}>
                            Quick Preset: {r.label}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1.5 text-slate-300">
                        <button
                          type="button"
                          disabled={rideStatus !== 'idle' || tripKm <= 3}
                          onClick={() => {
                            setTripKm((k) => Math.max(3, Number((k - 3).toFixed(1))));
                            setCustomFare(null);
                          }}
                          className="px-2 py-1 rounded bg-slate-800 font-bold"
                        >
                          -3 km
                        </button>
                        <span className="font-mono font-bold text-amber-400">{tripKm.toFixed(0)} km</span>
                        <button
                          type="button"
                          disabled={rideStatus !== 'idle'}
                          onClick={() => {
                            setTripKm((k) => Number((k + 3).toFixed(1)));
                            setCustomFare(null);
                          }}
                          className="px-2 py-1 rounded bg-slate-800 font-bold"
                        >
                          +3 km
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Vehicle Class Selector */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {estimates.map((cat) => {
                      const active = cat.vehicleClass === selectedClass;
                      const eta =
                        cat.vehicleClass === 'standard'
                          ? '2 min'
                          : cat.vehicleClass === 'comfort'
                          ? '3 min'
                          : cat.vehicleClass === 'xl'
                          ? '5 min'
                          : '7 min';
                      return (
                        <button
                          key={cat.vehicleClass}
                          type="button"
                          disabled={rideStatus !== 'idle'}
                          onClick={() => {
                            setSelectedClass(cat.vehicleClass);
                            setCustomFare(null);
                          }}
                          className={`p-3.5 rounded-xl border text-left flex items-center justify-between transition ${
                            active
                              ? 'border-amber-500 bg-amber-500/10'
                              : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                          }`}
                        >
                          <div>
                            <p className="text-sm font-bold text-white flex items-center gap-1.5">
                              <Car className="w-4 h-4 text-amber-400" />
                              <span>{cat.displayName}</span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                                {eta}
                              </span>
                            </p>
                            <p className="text-[11px] text-slate-400 mt-0.5">{cat.description}</p>
                          </div>
                          <span className="text-base font-black text-amber-400 font-mono">
                            R{cat.fareZar.toFixed(0)}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Bro / inDrive Bid & Payment Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5">
                      <div>
                        <span className="text-xs font-bold text-white block">Where to &amp; for how much?</span>
                        <span className="text-[10px] text-slate-400">
                          Min fare R{Math.max(25, Math.round(activeEstimate.fareZar * 0.8))}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          disabled={rideStatus !== 'idle'}
                          onClick={() =>
                      setCustomFare(
                        Math.max(Math.max(25, Math.round(activeEstimate.fareZar * 0.8)), activeFare - 5),
                      )
                    }
                          className="w-7 h-7 rounded-lg bg-slate-800 text-amber-400 font-bold"
                        >
                          -
                        </button>
                        <span className="font-mono font-black text-white">R{activeFare.toFixed(0)}</span>
                        <button
                          type="button"
                          disabled={rideStatus !== 'idle'}
                          onClick={() => setCustomFare(activeFare + 5)}
                          className="w-7 h-7 rounded-lg bg-slate-800 text-amber-400 font-bold"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5">
                      <span className="text-xs text-slate-300 flex items-center gap-2">
                        <CreditCard className="w-4 h-4 text-amber-400" />
                        Payment
                      </span>
                      <select
                        value={paymentMethod}
                        disabled={rideStatus !== 'idle'}
                        onChange={(e) => setPaymentMethod(e.target.value as 'cash' | 'ozow' | 'peach')}
                        className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs font-bold text-amber-400"
                      >
                        <option value="cash">Cash to Driver</option>
                        <option value="ozow">Ozow EFT</option>
                        <option value="peach">Peach Card</option>
                      </select>
                    </div>
                  </div>

                  {/* Dispatch Status / Request CTA */}
                  {rideStatus === 'en_route' ? (
                    <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/40 space-y-3">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-blue-400">
                          {liveTripStage === 'in_progress'
                            ? 'TRIP IN PROGRESS'
                            : liveTripStage === 'driver_arriving'
                              ? 'DRIVER AT PICKUP'
                              : 'VERIFIED DRIVER EN ROUTE'}
                        </span>
                        <span className="font-mono text-amber-400">PICKUP PIN: {pickupPin}</span>
                      </div>
                      <p className="text-sm font-bold text-white">
                        {matchedDriver.name} • {matchedDriver.car} ({matchedDriver.plate})
                      </p>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setRideStatus('rating')}
                          className="flex-1 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs"
                        >
                          ARRIVED • RATE &amp; SAVE RECEIPT
                        </button>
                        <button
                          onClick={handleCancelActiveRide}
                          className="px-4 py-2.5 bg-slate-800 text-rose-400 font-bold rounded-xl text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : rideStatus === 'rating' ? (
                    <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/40 space-y-3 text-center">
                      <p className="text-sm font-bold text-white">Rate your trip with {matchedDriver.name}</p>
                      <div className="flex justify-center gap-2">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button key={star} onClick={() => setRatingGiven(star)}>
                            <Star
                              className={`w-6 h-6 ${
                                star <= ratingGiven ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                      <button
                        onClick={handleSubmitRating}
                        className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs"
                      >
                        SUBMIT RATING &amp; SAVE RECEIPT
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={handleBookRide}
                      disabled={rideStatus === 'matching'}
                      className="w-full py-3.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-sm tracking-wide transition flex items-center justify-center gap-2 shadow-lg disabled:opacity-60"
                    >
                      <span>
                        {rideStatus === 'matching'
                          ? 'FINDING NEAREST HIKERS DRIVER...'
                          : session
                          ? `REQUEST ${activeEstimate.displayName.toUpperCase()} • R${activeFare.toFixed(0)}`
                          : `SEE PRICES & BOOK • R${activeFare.toFixed(0)}`}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Right Column: Live Interactive South Africa Map */}
              <div className="lg:col-span-5 space-y-4">
                <PassengerMap
                  region={activeRegion}
                  originLabel={activeOriginAddress}
                  destLabel={activeDestAddress}
                  originLat={activeOriginLat}
                  originLng={activeOriginLng}
                  destLat={activeDestLat}
                  destLng={activeDestLng}
                  distanceKm={tripKm}
                  nearbyCount={REGION_DRIVERS[activeRegion].nearby}
                  driverName={matchedDriver.name}
                  driverPlate={matchedDriver.plate}
                  rideStatus={rideStatus}
                  onUseCurrentLocation={handleUseCurrentLocation}
                  onRequestDetectLocation={() => handleDetectCurrentLocation(false)}
                  locatingGps={locatingGps}
                />
              </div>
            </div>
          </section>

          {/* HOW IT WORKS */}
          <section className="py-16 px-6 bg-white border-b border-slate-200">
            <div className="max-w-6xl mx-auto space-y-10">
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-bold uppercase tracking-widest text-amber-700">
                  How It Works
                </p>
                <h2 className="text-3xl font-black tracking-tight text-[#0B1320]">
                  Built for fairness, speed, and South African security.
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {[
                  {
                    step: '01',
                    title: 'Choose Route & Fare',
                    desc: 'Pick Limpopo, Johannesburg, Pretoria, or any custom SA area and confirm or offer your price.',
                  },
                  {
                    step: '02',
                    title: 'Verified Driver Match',
                    desc: 'Every driver is PrDP, licence, vehicle, and identity verified before they can accept rides.',
                  },
                  {
                    step: '03',
                    title: 'Share PIN & Track',
                    desc: 'Confirm pickup with your 4-digit trip PIN and live pickup photo, backed by real-time GPS.',
                  },
                  {
                    step: '04',
                    title: 'Flexible Payment',
                    desc: 'Pay transparently in ZAR via Cash, Ozow Instant EFT, or Peach Card with instant digital receipts.',
                  },
                ].map((item) => (
                  <div key={item.step} className="space-y-2.5 border-t-2 border-slate-200 pt-4">
                    <span className="inline-block px-2.5 py-0.5 bg-[#0B1320] text-amber-400 font-bold text-xs rounded">
                      {item.step}
                    </span>
                    <h3 className="font-bold text-[#0B1320] text-base">{item.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* PASSENGER VEHICLES & SAFETY GUARANTEES */}
          <section id="vehicles" className="py-16 px-6 bg-[#F8FAFC] border-b border-slate-200">
            <div className="max-w-6xl mx-auto space-y-10">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-widest text-amber-700">
                    Vehicles &amp; Rider Safety
                  </p>
                  <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-[#0B1320]">
                    Every ride class you need, protected end to end.
                  </h2>
                  <p className="text-sm text-slate-600 max-w-xl">
                    From everyday commutes to group airport transfers and Bakkie utility loads, every trip includes live GPS telemetry and 24/7 SOS response.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  100% PrDP &amp; SA ID Verified Fleet
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Left Card: Passenger Ride Classes */}
                <div className="bg-white border border-slate-200 rounded-2xl p-8 space-y-5 shadow-sm">
                  <p className="text-xs font-bold uppercase tracking-widest text-amber-700">
                    Transparent ZAR Pricing
                  </p>
                  <h3 className="text-2xl font-black text-[#0B1320]">Choose the right vehicle.</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {DEFAULT_ESTIMATES.map((tier) => (
                      <div
                        key={tier.vehicleClass}
                        className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-sm text-[#0B1320]">{tier.displayName}</span>
                          <span className="font-mono font-black text-amber-700 text-sm">
                            from R{tier.fareZar}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">{tier.description}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right Card: Passenger Safety Stack */}
                <div className="bg-[#0B1320] text-white rounded-2xl p-8 space-y-5 shadow-xl border border-[#1E2D44]">
                  <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
                    Safety-First Architecture
                  </p>
                  <h3 className="text-2xl font-black">Built-in protection on every trip.</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {[
                      {
                        title: 'Live Camera Selfie + SA ID',
                        desc: 'Both riders and drivers complete identity verification before trips.',
                      },
                      {
                        title: 'Pickup Identification Photo',
                        desc: 'Live pickup photo & 4-digit Trip PIN prevent wrong-vehicle pickups.',
                      },
                      {
                        title: 'Trusted Emergency Contact',
                        desc: 'Save a family or friend contact directly in your profile.',
                      },
                      {
                        title: '24/7 Armed Response SOS',
                        desc: 'One-tap SOS broadcasts your live GPS to South Africa safety ops.',
                      },
                    ].map((item) => (
                      <div
                        key={item.title}
                        className="p-3.5 rounded-xl bg-[#111C2E] border border-[#1E2D44] space-y-1"
                      >
                        <p className="font-bold text-white">{item.title}</p>
                        <p className="text-[11px] text-slate-400 leading-relaxed">{item.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* DOWNLOAD PASSENGER MOBILE APP (ANDROID & APPLE iOS) SECTION */}
          <section id="download" className="py-16 px-6 bg-[#0B1320] text-white border-b border-slate-800/80">
            <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-4">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-amber-500/30 text-amber-300 text-xs font-semibold">
                  <Smartphone className="w-3.5 h-3.5" />
                  Android &amp; Apple iOS Passenger App
                </span>
                <h2 className="text-3xl sm:text-4xl font-black tracking-tight">
                  Book even faster in the HIKERS Passenger app.
                </h2>
                <p className="text-sm text-slate-300 max-w-xl">
                  Download the HIKERS Passenger app on <strong className="text-white">Android (Google Play)</strong> or{' '}
                  <strong className="text-white">Apple iPhone / iPad (App Store)</strong> for instant GPS pickup, camera selfie safety, trip receipts, and SOS protection across Limpopo, Johannesburg &amp; Pretoria.
                </p>
              </div>

              <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setAppDownloadPlatform('android')}
                  className="p-5 rounded-2xl bg-[#111C2E] border border-[#1E2D44] hover:border-amber-500 text-left space-y-2 transition shadow-xl"
                >
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                    Google Play • Android
                  </p>
                  <p className="text-lg font-black text-white">Download Android App</p>
                  <p className="text-xs text-slate-400">
                    For Samsung, Huawei, Xiaomi &amp; all Android 8+ phones
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setAppDownloadPlatform('apple')}
                  className="p-5 rounded-2xl bg-[#111C2E] border border-[#1E2D44] hover:border-amber-500 text-left space-y-2 transition shadow-xl"
                >
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                    App Store • Apple iOS
                  </p>
                  <p className="text-lg font-black text-white">Download Apple App</p>
                  <p className="text-xs text-slate-400">
                    For iPhone &amp; iPad running iOS 15 or newer
                  </p>
                </button>
              </div>
            </div>
            {appDownloadPlatform && (
              <div className="max-w-6xl mx-auto mt-6 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
                {appDownloadPlatform === 'android'
                  ? 'HIKERS Passenger Android App: Ready for Google Play & Android APK install on Android 8+ devices.'
                  : 'HIKERS Passenger iOS App: Ready for Apple App Store download on iPhone & iPad (iOS 15+).'}
              </div>
            )}
          </section>

          {/* SOUTH AFRICA COVERAGE SECTION */}
          <section id="regions" className="py-16 px-6 bg-white">
            <div className="max-w-6xl mx-auto space-y-8">
              <div className="flex items-center gap-2 text-amber-700 text-xs font-bold uppercase tracking-widest">
                <Globe2 className="w-4 h-4" />
                <span>Nationwide Coverage</span>
              </div>
              <h2 className="text-3xl font-black text-[#0B1320]">
                Serving every South African province — prioritizing Limpopo, Johannesburg &amp; Pretoria.
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                  {
                    region: 'Limpopo (LP)',
                    hubs: 'Polokwane CBD, Mall of the North, Mankweng (UL Turfloop), Thohoyandou, Sibasa, Tzaneen, Mokopane',
                  },
                  {
                    region: 'Johannesburg (GP)',
                    hubs: 'Sandton Gautrain, Rosebank, O.R. Tambo Airport, Braamfontein, Midrand, Soweto Maponya Mall',
                  },
                  {
                    region: 'Pretoria / Tshwane (PTA)',
                    hubs: 'Hatfield Gautrain, Menlyn Maine, Pretoria CBD, Centurion Mall, Soshanguve, Wonderpark',
                  },
                ].map((area) => (
                  <div
                    key={area.region}
                    className="p-6 rounded-2xl border border-slate-200 bg-[#F8FAFC] space-y-2"
                  >
                    <h3 className="font-black text-[#0B1320] text-lg">{area.region}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{area.hubs}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </main>
      )}

      {/* Professional Multi-Column Website Footer */}
      <PassengerFooter
        onSelectDownload={(platform) => {
          setAppDownloadPlatform(platform);
          document.getElementById('download')?.scrollIntoView({ behavior: 'smooth' });
        }}
        onNavigateSection={(sectionId) => {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
        }}
      />

      {authModalMode && (
        <PassengerAuthGate
          initialMode={authModalMode}
          onAuthSuccess={handleAuthSuccess}
          onClose={() => {
            setAuthModalMode(null);
            setPendingDispatchAfterAuth(false);
          }}
        />
      )}
    </div>
  );
}
