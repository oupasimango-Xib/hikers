import { useState, useEffect } from 'react';
import {
  MapPin,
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
  Sparkles,
  Globe2,
  Package,
  Smartphone,
  Upload,
} from 'lucide-react';
import { PassengerAuthGate, PassengerSession } from './components/PassengerAuthGate';
import { PassengerMap } from './components/PassengerMap';
import { LiveCameraModal } from './components/LiveCameraModal';
import { PassengerFooter } from './components/PassengerFooter';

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
    id: 'cpt-waterfront-cbd',
    region: 'Other SA',
    label: '[Other SA] V&A Waterfront → Cape Town CBD (3.1 km)',
    originAddress: 'V&A Waterfront, Cape Town',
    destAddress: 'Adderley St, Cape Town CBD',
    originLat: -33.9036,
    originLng: 18.4205,
    destLat: -33.9249,
    destLng: 18.4241,
    distanceKm: 3.1,
  },
];

const REGION_DRIVERS: Record<ServiceRegion, { name: string; car: string; plate: string; nearby: number }> = {
  Limpopo: { name: 'Kabelo Mampa', car: 'Toyota Corolla Quest', plate: 'LP 412-890', nearby: 28 },
  Johannesburg: { name: 'Sipho Ndlovu', car: 'Toyota Corolla Quest', plate: 'GP 849-210', nearby: 56 },
  Pretoria: { name: 'Mpho Chauke', car: 'Suzuki Ertiga XL', plate: 'GP 718-304 PTA', nearby: 34 },
  'Other SA': { name: 'Pieter van der Merwe', car: 'Toyota Rumion', plate: 'CA 394-821', nearby: 22 },
};

interface FareEstimate {
  vehicleClass: 'standard' | 'comfort' | 'xl' | 'bakkie';
  displayName: string;
  description: string;
  fareZar: number;
}

const DEFAULT_ESTIMATES: FareEstimate[] = [
  { vehicleClass: 'standard', displayName: 'Standard', description: 'Polo, Corolla Quest', fareZar: 48 },
  { vehicleClass: 'comfort', displayName: 'Comfort', description: 'Extra legroom & AC', fareZar: 65 },
  { vehicleClass: 'xl', displayName: 'HIKERS XL', description: '6-seater group & luggage', fareZar: 82 },
  { vehicleClass: 'bakkie', displayName: 'HIKERS Bakkie', description: 'Hilux / D-Max Cargo', fareZar: 95 },
];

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

const KM_PACKAGES = [
  { km: '10,000 Kms / month', desc: 'For full-time high-volume drivers' },
  { km: '8,000 Kms / month', desc: 'For full-time drivers' },
  { km: '6,000 Kms / month', desc: 'For strong full-time drivers' },
  { km: '5,000 Kms / month', desc: 'For regular metro commuters' },
  { km: '4,000 Kms / month', desc: 'For part-time / regular drivers' },
  { km: '3,000 Kms / month', desc: 'For part-time schedules' },
  { km: '1,500 Kms / month', desc: 'For light / weekend drivers' },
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
  const [customGpsOrigin, setCustomGpsOrigin] = useState<{ lat: number; lng: number } | null>(null);
  const [pickupInput, setPickupInput] = useState(SA_ROUTES[0].originAddress);
  const [dropoffInput, setDropoffInput] = useState(SA_ROUTES[0].destAddress);
  const [tripKm, setTripKm] = useState(SA_ROUTES[0].distanceKm);
  const [showStop, setShowStop] = useState(false);
  const [stopAddress, setStopAddress] = useState('');
  const [selectedKmPkg, setSelectedKmPkg] = useState('6,000 Kms / month');
  const [pickupTiming, setPickupTiming] = useState<'now' | '15min' | 'schedule'>('now');
  const [riderFor, setRiderFor] = useState<'me' | 'guest'>('me');
  const [estimates, setEstimates] = useState<FareEstimate[]>(DEFAULT_ESTIMATES);
  const [selectedClass, setSelectedClass] = useState<FareEstimate['vehicleClass']>('standard');
  const [customFare, setCustomFare] = useState<number | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'ozow' | 'peach'>('cash');
  const [rideStatus, setRideStatus] = useState<'idle' | 'matching' | 'en_route' | 'rating'>('idle');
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

  useEffect(() => {
    const loadEstimates = async () => {
      const distanceKm = tripKm;
      if (pickupInput === selectedRoute.originAddress && dropoffInput === selectedRoute.destAddress) {
        try {
          const res = await fetch(`${API_BASE}/rides/estimate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              originLat: selectedRoute.originLat,
              originLng: selectedRoute.originLng,
              destLat: selectedRoute.destLat,
              destLng: selectedRoute.destLng,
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
      }

      const factor = distanceKm <= 4.2 ? 1.0 : 0.35 + distanceKm * 0.175;
      setEstimates(
        DEFAULT_ESTIMATES.map((e) => ({
          ...e,
          fareZar: Math.round(e.fareZar * factor),
        })),
      );
    };
    loadEstimates();
  }, [selectedRoute, pickupInput, dropoffInput, tripKm]);

  const applyRoutePreset = (route: RouteOption) => {
    setSelectedRoute(route);
    setCustomGpsOrigin(null);
    setPickupInput(route.originAddress);
    setDropoffInput(route.destAddress);
    setTripKm(route.distanceKm);
    setCustomFare(null);
  };

  const activeOriginLat = customGpsOrigin?.lat ?? selectedRoute.originLat;
  const activeOriginLng = customGpsOrigin?.lng ?? selectedRoute.originLng;
  const handleUseCurrentLocation = (lat: number, lng: number) => {
    setCustomGpsOrigin({ lat, lng });
    setPickupInput(`My Current GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
    setNotice('Pickup location synced to your live device GPS.');
  };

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
  const matchedDriver = REGION_DRIVERS[selectedRoute.region];

  const activeEstimate = estimates.find((e) => e.vehicleClass === selectedClass) || estimates[0];
  const activeFare = customFare ?? activeEstimate.fareZar;

  const dispatchRideWithSession = async (
    activeSession: PassengerSession,
    livePickupPhotoUrl?: string,
  ) => {
    setRideStatus('matching');
    setNotice('Finding nearest Admin-verified HIKERS driver...');

    if (activeSession.accessToken) {
      try {
        await fetch(`${API_BASE}/rides`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${activeSession.accessToken}`,
          },
          body: JSON.stringify({
            originLat: activeOriginLat,
            originLng: activeOriginLng,
            originAddress: activeOriginAddress,
            destLat: selectedRoute.destLat,
            destLng: selectedRoute.destLng,
            destAddress: activeDestAddress,
            vehicleClass: selectedClass,
            paymentMethod,
            ...(livePickupPhotoUrl ? { pickupPhotoUrl: livePickupPhotoUrl } : {}),
          }),
        });
      } catch {}
    }

    setTimeout(() => {
      setRideStatus('en_route');
      setNotice(
        `Verified driver ${matchedDriver.name} (${matchedDriver.plate}) is en route — Share PIN 4829 at pickup.`,
      );
    }, 1400);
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

  const handleSubmitRating = () => {
    const newTrip: TripHistoryItem = {
      id: `HIK-${Math.floor(1000 + Math.random() * 9000)}`,
      route: showStop && stopAddress.trim()
        ? `${activeRouteLabel} (Stop: ${stopAddress.trim()})`
        : activeRouteLabel,
      vehicleClass: activeEstimate.displayName,
      paymentMethod,
      driverName: matchedDriver.name,
      fareZar: activeFare,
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
    setCustomFare(null);
    setNotice(`Trip completed & rated ${ratingGiven}/5! Receipt saved to My Trips.`);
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

              {/* Type Any Address OR Choose Quick Preset */}
              <div className="space-y-2">
                <div className="relative flex items-center">
                  <MapPin className="w-4 h-4 text-slate-900 absolute left-3" />
                  <input
                    type="text"
                    disabled={rideStatus !== 'idle'}
                    value={pickupInput}
                    onChange={(e) => setPickupInput(e.target.value)}
                    placeholder="Type pickup street address (e.g. 12 Kerk St, Polokwane)"
                    className="w-full bg-slate-100 border border-slate-200 rounded-xl py-2.5 pl-9 pr-3 text-xs font-medium text-slate-900 focus:outline-none focus:border-slate-950"
                  />
                </div>

                <div className="relative flex items-center gap-1.5">
                  <input
                    type="text"
                    disabled={rideStatus !== 'idle'}
                    value={dropoffInput}
                    onChange={(e) => setDropoffInput(e.target.value)}
                    placeholder="Type dropoff address (e.g. Sandton City, Hatfield)"
                    className="flex-1 bg-slate-100 border border-slate-200 rounded-xl py-2.5 px-3 text-xs font-medium text-slate-900 focus:outline-none focus:border-slate-950"
                  />
                  <button
                    type="button"
                    disabled={rideStatus !== 'idle'}
                    onClick={() => setShowStop((v) => !v)}
                    title={showStop ? 'Remove stop' : 'Add stop'}
                    className="p-2.5 rounded-xl bg-slate-950 text-white hover:bg-slate-800"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {showStop && (
                  <input
                    type="text"
                    disabled={rideStatus !== 'idle'}
                    value={stopAddress}
                    onChange={(e) => setStopAddress(e.target.value)}
                    placeholder="Add mid-trip stop address..."
                    className="w-full bg-slate-100 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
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
                    onClick={() => setCustomFare(Math.max(30, activeFare - 5))}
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

              {/* Request / En Route / Rating State */}
              {rideStatus === 'en_route' ? (
                <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 space-y-2.5">
                  <div className="flex justify-between text-[11px] font-bold">
                    <span className="text-blue-700">DRIVER EN ROUTE</span>
                    <span className="font-mono text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
                      PIN: 4829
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
                        Your live pickup picture (not a selfie) is shared so the driver can identify you easily
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setRideStatus('rating')}
                      className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-xs"
                    >
                      Arrived • Rate Trip
                    </button>
                    <button
                      onClick={() => setRideStatus('idle')}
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
                  <button
                    onClick={handleSubmitRating}
                    className="w-full py-2.5 bg-slate-950 hover:bg-slate-800 text-white font-bold rounded-xl text-xs"
                  >
                    Submit Rating &amp; Save Receipt
                  </button>
                </div>
              ) : (
                <button
                  onClick={handleBookRide}
                  disabled={rideStatus === 'matching'}
                  className={`w-full py-3 font-bold rounded-xl text-sm transition disabled:opacity-60 ${
                    isAccountVerified
                      ? 'bg-slate-950 hover:bg-slate-800 text-white'
                      : 'bg-rose-600 hover:bg-rose-500 text-white'
                  }`}
                >
                  {!isAccountVerified
                    ? 'Verify Account in Profile to Request Ride'
                    : rideStatus === 'matching'
                    ? 'Finding nearest driver...'
                    : `Request ${activeEstimate.displayName} • R${activeFare.toFixed(0)}`}
                </button>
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
                region={selectedRoute.region}
                originLabel={activeOriginAddress}
                destLabel={activeDestAddress}
                originLat={activeOriginLat}
                originLng={activeOriginLng}
                destLat={selectedRoute.destLat}
                destLng={selectedRoute.destLng}
                distanceKm={tripKm}
                nearbyCount={matchedDriver.nearby}
                driverName={matchedDriver.name}
                driverPlate={matchedDriver.plate}
                rideStatus={rideStatus}
                onUseCurrentLocation={handleUseCurrentLocation}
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
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* Top Announcement Bar (Bro-style) */}
      <div className="bg-amber-500 text-slate-950 text-[11px] font-black tracking-wider uppercase text-center py-2 px-4">
        PURE SUBSCRIPTION • ZERO COMMISSION FOR DRIVERS — SERVING LIMPOPO, JOHANNESBURG, PRETORIA &amp; ALL SOUTH AFRICA
      </div>

      {/* Main Website Navbar (Uber / Bro style) */}
      <header className="sticky top-0 z-40 bg-slate-950 text-white border-b border-slate-800/80">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-8">
            <button
              type="button"
              onClick={() => setActiveView('home')}
              className="flex items-center gap-2.5 text-left"
            >
              <img src="/logo.png" alt="HIKERS Logo" className="w-8 h-8 rounded-lg object-cover" />
              <span className="font-black text-xl tracking-tight text-white">
                HIKERS<span className="text-amber-400">.</span>
              </span>
            </button>

            <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-300">
              <a
                href="#ride"
                onClick={() => setActiveView('home')}
                className="hover:text-amber-400 transition"
              >
                Ride
              </a>
              <a
                href="#drive"
                onClick={() => setActiveView('home')}
                className="hover:text-amber-400 transition"
              >
                Drive &amp; Subscriptions
              </a>
              <a
                href="#regions"
                onClick={() => setActiveView('home')}
                className="hover:text-amber-400 transition"
              >
                SA Coverage
              </a>
              <a
                href="#download"
                onClick={() => setActiveView('home')}
                className="hover:text-amber-400 transition"
              >
                Download App
              </a>
              <button
                type="button"
                onClick={() => setAuthModalMode('login')}
                className="hover:text-amber-400 transition flex items-center gap-1"
              >
                <Receipt className="w-3.5 h-3.5" />
                My Trips
              </button>
              <button
                type="button"
                onClick={() => setAuthModalMode('login')}
                className="hover:text-amber-400 transition flex items-center gap-1"
              >
                <UserIcon className="w-3.5 h-3.5" />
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
              className="px-4 py-2 rounded-full text-xs font-bold text-white hover:bg-slate-800 transition"
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => {
                setPendingDispatchAfterAuth(false);
                setAuthModalMode('register');
              }}
              className="px-4 py-2 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition shadow"
            >
              Sign up
            </button>
          </div>
        </div>
      </header>

      {notice && (
        <div className="bg-slate-900 border-b border-amber-500/30 px-6 py-2.5 text-center text-xs font-semibold text-amber-300">
          {notice}
        </div>
      )}

      {activeView === 'home' && (
        <main className="flex-1">
          {/* HERO SECTION (Uber / Bro Website Layout) */}
          <section id="ride" className="bg-slate-950 text-white py-12 lg:py-16 border-b border-slate-900">
            <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              {/* Left Column: Headline + Live Interactive Ride Estimator */}
              <div className="lg:col-span-7 space-y-6">
                <div className="space-y-3">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold">
                    <ShieldCheck className="w-3.5 h-3.5" />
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
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5 shadow-2xl">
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

                  {/* Type Pickup & Dropoff Address OR Choose Quick Preset */}
                  <div className="space-y-2.5">
                    <div className="relative flex items-center">
                      <MapPin className="w-4 h-4 text-amber-400 absolute left-3" />
                      <input
                        type="text"
                        disabled={rideStatus !== 'idle'}
                        value={pickupInput}
                        onChange={(e) => setPickupInput(e.target.value)}
                        placeholder="Type pickup street address (Limpopo, JHB, Pretoria, or any SA area)"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 pl-10 pr-3 text-xs sm:text-sm text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        disabled={rideStatus !== 'idle'}
                        value={dropoffInput}
                        onChange={(e) => setDropoffInput(e.target.value)}
                        placeholder="Type dropoff destination address..."
                        className="flex-1 bg-slate-950 border border-slate-800 rounded-xl py-3 px-3.5 text-xs sm:text-sm text-white focus:outline-none focus:border-amber-500"
                      />
                      <button
                        type="button"
                        disabled={rideStatus !== 'idle'}
                        onClick={() => setShowStop((v) => !v)}
                        className="px-3 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 text-xs font-bold flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{showStop ? 'Stop' : 'Add Stop'}</span>
                      </button>
                    </div>

                    {showStop && (
                      <input
                        type="text"
                        disabled={rideStatus !== 'idle'}
                        value={stopAddress}
                        onChange={(e) => setStopAddress(e.target.value)}
                        placeholder="Optional mid-trip stop (e.g. Mall / Station / ATM)"
                        className="w-full bg-slate-950 border border-emerald-500/40 rounded-xl px-3.5 py-2.5 text-xs text-white"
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
                          Min fare R{Math.max(30, Math.round(activeEstimate.fareZar * 0.75))}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          disabled={rideStatus !== 'idle'}
                          onClick={() => setCustomFare(Math.max(30, activeFare - 5))}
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
                        <span className="text-blue-400">VERIFIED DRIVER EN ROUTE</span>
                        <span className="font-mono text-amber-400">PICKUP PIN: 4829</span>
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
                          onClick={() => setRideStatus('idle')}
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
                  region={selectedRoute.region}
                  originLabel={activeOriginAddress}
                  destLabel={activeDestAddress}
                  originLat={activeOriginLat}
                  originLng={activeOriginLng}
                  destLat={selectedRoute.destLat}
                  destLng={selectedRoute.destLng}
                  distanceKm={tripKm}
                  nearbyCount={matchedDriver.nearby}
                  driverName={matchedDriver.name}
                  driverPlate={matchedDriver.plate}
                  rideStatus={rideStatus}
                  onUseCurrentLocation={handleUseCurrentLocation}
                />
              </div>
            </div>
          </section>

          {/* HOW IT WORKS (Exact Bro 4-Step Editorial Layout) */}
          <section className="py-16 px-6 bg-white border-b border-slate-200">
            <div className="max-w-6xl mx-auto space-y-10">
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-black uppercase tracking-widest text-amber-600">
                  How It Works
                </p>
                <h2 className="text-3xl font-black tracking-tight text-slate-950">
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
                    title: 'Strict KYC Match',
                    desc: 'Every driver is PrDP, licence, vehicle, and photo verified by HIKERS HQ before going online.',
                  },
                  {
                    step: '03',
                    title: 'Share PIN & Track',
                    desc: 'Confirm pickup with your 4-digit trip PIN (4829) and share live GPS + SOS protection.',
                  },
                  {
                    step: '04',
                    title: 'Drivers Keep 100%',
                    desc: 'With Pure Subscription, drivers pay R0 commission per ride — safer, happier service.',
                  },
                ].map((item) => (
                  <div key={item.step} className="space-y-2.5 border-t-2 border-slate-200 pt-4">
                    <span className="inline-block px-2 py-0.5 bg-amber-500 text-slate-950 font-black text-xs rounded">
                      {item.step}
                    </span>
                    <h3 className="font-bold text-slate-950 text-base">{item.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* DRIVE & SUBSCRIPTION OPTIONS (Bro Screenshots 3-7 Style!) */}
          <section id="drive" className="py-16 px-6 bg-slate-50 border-b border-slate-200">
            <div className="max-w-6xl mx-auto space-y-10">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-2">
                  <p className="text-xs font-black uppercase tracking-widest text-amber-600">
                    Pure Subscription • No Commission
                  </p>
                  <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-950">
                    How do you want to get on the road?
                  </h2>
                  <p className="text-sm text-slate-600 max-w-xl">
                    Drive your own car with R299/wk or R999/mo subscriptions, explore vehicle finance, or pick a flexible monthly kilometre rental package.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-950 text-amber-400 text-xs font-bold">
                  <Sparkles className="w-3.5 h-3.5" />
                  Monitored Live in HIKERS Admin
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Left Card: Own Your Own Car (Vehicle Finance) */}
                <div className="bg-white border border-slate-200 rounded-2xl p-8 space-y-5 shadow-sm">
                  <p className="text-xs font-bold uppercase tracking-widest text-amber-600">
                    Vehicle Finance
                  </p>
                  <h3 className="text-2xl font-black text-slate-950">Own your own car.</h3>
                  <p className="text-sm text-slate-600">
                    HIKERS helps e-hailing drivers work towards full vehicle ownership through participating South African dealership partners.
                  </p>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <p className="text-xs text-slate-500">From</p>
                    <p className="text-2xl font-black text-amber-600 font-mono">R3,500 / month*</p>
                    <p className="text-[11px] text-slate-500">
                      Requires valid SA ID, Driver Licence + PrDP &amp; Proof of Address
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-800 font-semibold">
                      Starter: R299/wk
                    </span>
                    <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-800 font-semibold">
                      Pro Monthly: R999/mo
                    </span>
                    <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-800 font-semibold">
                      Unlimited Fleet: R1,499/mo
                    </span>
                  </div>
                </div>

                {/* Right Card: Long-Term Rental & Choose Your Kilometres */}
                <div className="bg-slate-950 text-white rounded-2xl p-8 space-y-5 shadow-xl">
                  <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
                    Long-Term Rental • Keep 100%
                  </p>
                  <h3 className="text-2xl font-black">Choose your kilometres.</h3>
                  <p className="text-sm text-slate-300">
                    Select the monthly kilometre package built around how much you drive in Limpopo, Johannesburg, or Pretoria:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {KM_PACKAGES.map((pkg) => {
                      const active = selectedKmPkg === pkg.km;
                      return (
                        <button
                          key={pkg.km}
                          type="button"
                          onClick={() => setSelectedKmPkg(pkg.km)}
                          className={`p-3 rounded-xl border text-left transition ${
                            active
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-slate-900 border-slate-800 text-slate-200 hover:border-slate-700'
                          }`}
                        >
                          <p className="text-xs font-black">{pkg.km}</p>
                          <p className={`text-[10px] ${active ? 'text-slate-900' : 'text-slate-400'}`}>
                            {pkg.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* DOWNLOAD MOBILE APP (ANDROID & APPLE iOS) SECTION */}
          <section id="download" className="py-16 px-6 bg-slate-950 text-white border-b border-slate-900">
            <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-4">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
                  <Smartphone className="w-3.5 h-3.5" />
                  Android &amp; Apple iOS Mobile Apps
                </span>
                <h2 className="text-3xl sm:text-4xl font-black tracking-tight">
                  It&apos;s easier in the HIKERS apps.
                </h2>
                <p className="text-sm text-slate-300 max-w-xl">
                  Download the HIKERS mobile app on <strong className="text-white">Android (Google Play)</strong> or{' '}
                  <strong className="text-white">Apple iPhone / iPad (App Store)</strong> for instant GPS pickup, camera selfie safety, trip receipts, and SOS protection across Limpopo, Johannesburg &amp; Pretoria.
                </p>
              </div>

              <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setAppDownloadPlatform('android')}
                  className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-amber-500 text-left space-y-2 transition shadow-xl"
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
                  className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-amber-500 text-left space-y-2 transition shadow-xl"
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
                  ? 'Android Mobile Build: Ready for Google Play & Android APK deployment (`Passenger`, `Driver`, and `Admin` apps).'
                  : 'Apple iOS Mobile Build: Ready for Apple App Store deployment on iPhone & iPad (`Passenger`, `Driver`, and `Admin` apps).'}
              </div>
            )}
          </section>

          {/* SOUTH AFRICA COVERAGE SECTION */}
          <section id="regions" className="py-16 px-6 bg-white">
            <div className="max-w-6xl mx-auto space-y-8">
              <div className="flex items-center gap-2 text-amber-600 text-xs font-black uppercase tracking-widest">
                <Globe2 className="w-4 h-4" />
                <span>Nationwide Operations</span>
              </div>
              <h2 className="text-3xl font-black text-slate-950">
                Built for every South African province — prioritizing Limpopo, Johannesburg &amp; Pretoria.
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
                    className="p-6 rounded-2xl border border-slate-200 bg-slate-50 space-y-2"
                  >
                    <h3 className="font-black text-slate-950 text-lg">{area.region}</h3>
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
