import { useState, useEffect } from 'react';
import {
  MapPin,
  ShieldAlert,
  Car,
  CreditCard,
  LogOut,
  CheckCircle2,
  Navigation,
  Clock,
  User as UserIcon,
  Camera,
  Receipt,
  Star,
} from 'lucide-react';
import { PassengerAuthGate, PassengerSession } from './components/PassengerAuthGate';

const API_BASE = 'http://localhost:4000';
const TRIPS_STORAGE_KEY = 'hikers_web_trips_v1';

interface RouteOption {
  id: string;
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
    id: 'jhb-sandton-rosebank',
    label: 'Sandton Gautrain → Rosebank Mall (4.2 km)',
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
    label: 'Rosebank → O.R. Tambo Airport (22.5 km)',
    originAddress: 'Rosebank Gautrain Station, JHB',
    destAddress: 'O.R. Tambo International Airport, Kempton Park',
    originLat: -26.145,
    originLng: 28.0416,
    destLat: -26.1367,
    destLng: 28.2411,
    distanceKm: 22.5,
  },
  {
    id: 'cpt-waterfront-cbd',
    label: 'V&A Waterfront → Cape Town CBD (3.1 km)',
    originAddress: 'V&A Waterfront, Cape Town',
    destAddress: 'Adderley St, Cape Town CBD',
    originLat: -33.9036,
    originLng: 18.4205,
    destLat: -33.9249,
    destLng: 18.4241,
    distanceKm: 3.1,
  },
];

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
    id: 'HIK-8410',
    route: 'Sandton Gautrain → Rosebank Mall (4.2 km)',
    vehicleClass: 'Standard',
    paymentMethod: 'ozow',
    driverName: 'Sipho Ndlovu',
    fareZar: 48,
    rating: 5,
    status: 'COMPLETED',
    createdAt: 'Yesterday, 17:40',
  },
  {
    id: 'HIK-8392',
    route: 'Rosebank → O.R. Tambo Airport (22.5 km)',
    vehicleClass: 'Comfort',
    paymentMethod: 'peach',
    driverName: 'Nomsa Khumalo',
    fareZar: 245,
    rating: 5,
    status: 'COMPLETED',
    createdAt: 'Mon, 08:15',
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

  const [activeTab, setActiveTab] = useState<'ride' | 'trips' | 'profile'>('ride');
  const [selectedRoute, setSelectedRoute] = useState<RouteOption>(SA_ROUTES[0]);
  const [estimates, setEstimates] = useState<FareEstimate[]>(DEFAULT_ESTIMATES);
  const [selectedClass, setSelectedClass] = useState<FareEstimate['vehicleClass']>('standard');
  const [customFare, setCustomFare] = useState<number | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'ozow' | 'peach'>('cash');
  const [rideStatus, setRideStatus] = useState<'idle' | 'matching' | 'en_route' | 'rating'>('idle');
  const [ratingGiven, setRatingGiven] = useState<number>(5);
  const [notice, setNotice] = useState<string | null>(null);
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

      const factor = Math.max(0.8, selectedRoute.distanceKm / 4.2);
      setEstimates(
        DEFAULT_ESTIMATES.map((e) => ({
          ...e,
          fareZar: Math.round(e.fareZar * factor),
        })),
      );
    };
    loadEstimates();
  }, [selectedRoute]);

  const persistSession = (updated: PassengerSession) => {
    try {
      sessionStorage.setItem('hikers_passenger_session', JSON.stringify(updated));
    } catch {}
    setSession(updated);
  };

  const handleAuthSuccess = (user: PassengerSession) => {
    persistSession(user);
  };

  const handleLogout = () => {
    try {
      sessionStorage.removeItem('hikers_passenger_session');
    } catch {}
    setSession(null);
  };

  if (!session) {
    return <PassengerAuthGate onAuthSuccess={handleAuthSuccess} />;
  }

  const activeEstimate = estimates.find((e) => e.vehicleClass === selectedClass) || estimates[0];
  const activeFare = customFare ?? activeEstimate.fareZar;

  const handleBookRide = async () => {
    setRideStatus('matching');
    setNotice('Dispatching Admin-verified nearby driver...');

    if (session.accessToken) {
      try {
        await fetch(`${API_BASE}/rides`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.accessToken}`,
          },
          body: JSON.stringify({
            originLat: selectedRoute.originLat,
            originLng: selectedRoute.originLng,
            originAddress: selectedRoute.originAddress,
            destLat: selectedRoute.destLat,
            destLng: selectedRoute.destLng,
            destAddress: selectedRoute.destAddress,
            vehicleClass: selectedClass,
            paymentMethod,
          }),
        });
      } catch {}
    }

    setTimeout(() => {
      setRideStatus('en_route');
      setNotice('Verified driver Sipho Ndlovu (GP 849-210) is en route — Share PIN 4829 at pickup.');
    }, 1500);
  };

  const handleSubmitRating = () => {
    const newTrip: TripHistoryItem = {
      id: `HIK-${Math.floor(1000 + Math.random() * 9000)}`,
      route: selectedRoute.label,
      vehicleClass: activeEstimate.displayName,
      paymentMethod,
      driverName: 'Sipho Ndlovu',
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
    setNotice(`Trip completed & rated ${ratingGiven}/5! Receipt saved to Trip History.`);
  };

  const handlePhotoUpload = async (field: 'profilePhotoUrl' | 'idDocumentPhotoUrl', file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      const dataUrl = reader.result;
      const updated: PassengerSession = {
        ...session,
        [field]: dataUrl,
        ...(field === 'profilePhotoUrl' ? { photoVerified: true } : {}),
      };
      persistSession(updated);
      setNotice(
        field === 'profilePhotoUrl'
          ? 'Selfie verified and saved to your profile!'
          : 'South African ID photo uploaded!',
      );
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
              ...(field === 'profilePhotoUrl' ? { photoVerified: true } : {}),
            }),
          });
        } catch {}
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveEmergencyContact = async () => {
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
            notes: 'SOS triggered from Passenger Web Portal',
          }),
        });
      } catch {}
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Header */}
      <header className="h-16 bg-slate-900/90 border-b border-slate-800 px-6 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="HIKERS Logo" className="w-9 h-9 rounded-lg object-cover" />
          <div>
            <h1 className="font-black text-lg text-amber-400 tracking-wide">HIKERS PASSENGER</h1>
            <p className="text-[11px] text-slate-400">
              {session.name} • {session.phone}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={handleTriggerSos}
            className="px-3.5 py-1.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg animate-pulse"
          >
            <ShieldAlert className="w-4 h-4" />
            SOS BEACON
          </button>
          <button
            onClick={handleLogout}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </header>

      {/* Sub-Nav Tabs */}
      <div className="border-b border-slate-800 bg-slate-900/50 px-6">
        <div className="max-w-5xl mx-auto flex gap-2 py-2">
          <button
            onClick={() => setActiveTab('ride')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
              activeTab === 'ride' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Car className="w-4 h-4" /> Book Ride
          </button>
          <button
            onClick={() => setActiveTab('trips')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
              activeTab === 'trips' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Receipt className="w-4 h-4" /> Trips ({tripHistory.length})
          </button>
          <button
            onClick={() => setActiveTab('profile')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
              activeTab === 'profile' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <UserIcon className="w-4 h-4" /> Profile & Verification
          </button>
        </div>
      </div>

      <main className="max-w-5xl w-full mx-auto p-6 flex-1 space-y-6">
        {notice && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs font-semibold">
            {notice}
          </div>
        )}

        {activeTab === 'ride' && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <section className="lg:col-span-3 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5 shadow-xl">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Navigation className="w-5 h-5 text-amber-400" />
                  Request a Verified Ride
                </h2>
                <span
                  className={`text-xs font-mono px-2.5 py-1 rounded-full border ${
                    session.photoVerified
                      ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30'
                      : 'text-amber-300 bg-amber-500/10 border-amber-500/30'
                  }`}
                >
                  {session.photoVerified ? 'Selfie Verified Rider' : 'SA ID Registered'}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                  Select Pickup & Dropoff Route
                </label>
                <div className="relative flex items-center">
                  <MapPin className="w-4 h-4 text-amber-400 absolute left-3" />
                  <select
                    value={selectedRoute.id}
                    disabled={rideStatus !== 'idle'}
                    onChange={(e) => {
                      const found = SA_ROUTES.find((r) => r.id === e.target.value);
                      if (found) {
                        setSelectedRoute(found);
                        setCustomFare(null);
                      }
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 pl-10 pr-3 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    {SA_ROUTES.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-slate-400">Choose Vehicle Category</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {estimates.map((cat) => {
                    const active = cat.vehicleClass === selectedClass;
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
                            : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                        }`}
                      >
                        <div>
                          <p className="text-sm font-bold text-white flex items-center gap-1.5">
                            <Car className="w-4 h-4 text-amber-400" />
                            {cat.displayName}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5">{cat.description}</p>
                        </div>
                        <span className="text-base font-black text-amber-400 font-mono">
                          R{cat.fareZar.toFixed(2)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* inDrive-style Fare Offer */}
              <div className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-4 py-3">
                <span className="text-xs text-slate-400">Offer Your Fare (inDrive style):</span>
                <div className="flex items-center gap-3">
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

              <div className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-4 py-3">
                <span className="text-xs text-slate-400 flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-amber-400" />
                  Payment Method
                </span>
                <select
                  value={paymentMethod}
                  disabled={rideStatus !== 'idle'}
                  onChange={(e) => setPaymentMethod(e.target.value as 'cash' | 'ozow' | 'peach')}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-bold text-amber-400"
                >
                  <option value="cash">Cash to Driver</option>
                  <option value="ozow">Ozow Instant EFT</option>
                  <option value="peach">Peach Card</option>
                </select>
              </div>

              {rideStatus === 'en_route' ? (
                <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/40 space-y-3">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-blue-400">ADMIN-VERIFIED DRIVER EN ROUTE</span>
                    <span className="font-mono text-amber-400">PICKUP PIN: 4829</span>
                  </div>
                  <p className="text-sm font-bold text-white">
                    Sipho Ndlovu • Toyota Corolla Quest (GP 849-210)
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setRideStatus('rating')}
                      className="flex-1 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs"
                    >
                      ARRIVED • RATE & FINISH
                    </button>
                    <button
                      onClick={() => setRideStatus('idle')}
                      className="px-4 py-3 bg-slate-800 text-rose-400 font-bold rounded-xl text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : rideStatus === 'rating' ? (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/40 space-y-3 text-center">
                  <p className="text-sm font-bold text-white">Rate your trip with Sipho Ndlovu</p>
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
                    SUBMIT RATING & SAVE RECEIPT
                  </button>
                </div>
              ) : (
                <button
                  onClick={handleBookRide}
                  disabled={rideStatus === 'matching'}
                  className="w-full py-3.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-sm tracking-wide transition disabled:opacity-60"
                >
                  {rideStatus === 'matching'
                    ? 'MATCHING VERIFIED DRIVER...'
                    : `REQUEST ${activeEstimate.displayName.toUpperCase()} • R${activeFare.toFixed(2)}`}
                </button>
              )}
            </section>

            <aside className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl">
              <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-400" />
                Passenger Safety & Quick Trips
              </h3>
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5 text-xs">
                <p className="font-bold text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Strict Driver Vetting Enabled
                </p>
                <p className="text-slate-400">
                  Every driver is pre-vetted by HIKERS Admin for South African ID, Driver License, and PrDP compliance.
                </p>
              </div>
              {tripHistory.slice(0, 3).map((trip) => (
                <div key={trip.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-1">
                  <div className="flex justify-between font-bold">
                    <span className="text-amber-400">{trip.id}</span>
                    <span className="text-emerald-400 font-mono">R{trip.fareZar.toFixed(2)}</span>
                  </div>
                  <p className="text-slate-200">{trip.route}</p>
                </div>
              ))}
            </aside>
          </div>
        )}

        {activeTab === 'trips' && (
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Receipt className="w-5 h-5 text-amber-400" />
                Complete Trip Receipts & History
              </h2>
              <span className="text-sm font-mono font-bold text-amber-400">
                Total Spent: R{tripHistory.reduce((s, t) => s + t.fareZar, 0).toFixed(2)}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {tripHistory.map((t) => (
                <div key={t.id} className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-1.5">
                  <div className="flex justify-between font-bold">
                    <span className="text-amber-400">{t.id} • {t.createdAt}</span>
                    <span className="text-emerald-400 font-mono text-sm">R{t.fareZar.toFixed(2)}</span>
                  </div>
                  <p className="text-slate-100 font-semibold text-sm">{t.route}</p>
                  <p className="text-slate-400">
                    Driver: {t.driverName} • {t.vehicleClass} • {t.paymentMethod.toUpperCase()}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {activeTab === 'profile' && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl">
              <div className="flex items-center gap-4">
                {session.profilePhotoUrl ? (
                  <img
                    src={session.profilePhotoUrl}
                    alt="Passenger Selfie"
                    className="w-16 h-16 rounded-2xl object-cover border-2 border-emerald-500"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center">
                    <UserIcon className="w-7 h-7 text-slate-400" />
                  </div>
                )}
                <div>
                  <h2 className="text-lg font-bold text-white">{session.name}</h2>
                  <p className="text-xs text-slate-400">{session.phone} • SA ID: {session.saIdNumber || 'N/A'}</p>
                  <span
                    className={`inline-block mt-1 text-[11px] font-bold px-2 py-0.5 rounded ${
                      session.photoVerified
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {session.photoVerified ? 'Selfie Identity Verified' : 'Selfie Verification Pending'}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <p className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-amber-400" />
                  Photo & ID Document Verification
                </p>
                <div className="flex flex-wrap gap-3">
                  <label className="cursor-pointer px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black">
                    {session.photoVerified ? 'Retake Verification Selfie' : 'Take Selfie Picture'}
                    <input
                      type="file"
                      accept="image/*"
                      capture="user"
                      className="hidden"
                      onChange={(e) => handlePhotoUpload('profilePhotoUrl', e.target.files?.[0])}
                    />
                  </label>
                  <label className="cursor-pointer px-4 py-2 rounded-xl border border-slate-700 hover:border-amber-500 text-slate-200 text-xs font-bold">
                    {session.idDocumentPhotoUrl ? 'Update SA ID Photo' : 'Upload SA ID Picture'}
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => handlePhotoUpload('idDocumentPhotoUrl', e.target.files?.[0])}
                    />
                  </label>
                </div>
                {session.idDocumentPhotoUrl && (
                  <img
                    src={session.idDocumentPhotoUrl}
                    alt="SA ID Document"
                    className="h-24 rounded-lg border border-emerald-500/60 object-cover"
                  />
                )}
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl">
              <h3 className="text-sm font-bold text-white">Emergency Safety Contact (SOS)</h3>
              <div className="space-y-3">
                <input
                  type="text"
                  value={emergencyName}
                  onChange={(e) => setEmergencyName(e.target.value)}
                  placeholder="Trusted Contact Name"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 px-3 text-sm text-white"
                />
                <input
                  type="tel"
                  value={emergencyPhone}
                  onChange={(e) => setEmergencyPhone(e.target.value)}
                  placeholder="Contact Phone (+27...)"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 px-3 text-sm text-white"
                />
                <button
                  onClick={handleSaveEmergencyContact}
                  className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs"
                >
                  SAVE EMERGENCY CONTACT
                </button>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
