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
} from 'lucide-react';
import { PassengerAuthGate, PassengerSession } from './components/PassengerAuthGate';

const API_BASE = 'http://localhost:4000';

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
  {
    vehicleClass: 'standard',
    displayName: 'Standard',
    description: 'Polo, Corolla Quest',
    fareZar: 48,
  },
  {
    vehicleClass: 'comfort',
    displayName: 'Comfort',
    description: 'Extra legroom & AC',
    fareZar: 65,
  },
  {
    vehicleClass: 'xl',
    displayName: 'HIKERS XL',
    description: '6-seater group & luggage',
    fareZar: 82,
  },
  {
    vehicleClass: 'bakkie',
    displayName: 'HIKERS Bakkie',
    description: 'Hilux / D-Max Cargo',
    fareZar: 95,
  },
];

interface TripHistoryItem {
  id: string;
  route: string;
  vehicleClass: string;
  fareZar: number;
  status: string;
  createdAt: string;
}

export default function App() {
  const [session, setSession] = useState<PassengerSession | null>(() => {
    try {
      const saved = sessionStorage.getItem('hikers_passenger_session');
      return saved ? (JSON.parse(saved) as PassengerSession) : null;
    } catch {
      return null;
    }
  });

  const [selectedRoute, setSelectedRoute] = useState<RouteOption>(SA_ROUTES[0]);
  const [estimates, setEstimates] = useState<FareEstimate[]>(DEFAULT_ESTIMATES);
  const [selectedClass, setSelectedClass] = useState<FareEstimate['vehicleClass']>('standard');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'ozow' | 'peach'>('cash');
  const [rideStatus, setRideStatus] = useState<'idle' | 'matching' | 'en_route' | 'completed'>('idle');
  const [notice, setNotice] = useState<string | null>(null);
  const [tripHistory, setTripHistory] = useState<TripHistoryItem[]>([]);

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

  const handleAuthSuccess = (user: PassengerSession) => {
    try {
      sessionStorage.setItem('hikers_passenger_session', JSON.stringify(user));
    } catch {}
    setSession(user);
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

  const handleBookRide = async () => {
    setRideStatus('matching');
    setNotice('Dispatching verified nearby driver...');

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
      setNotice('Verified driver Sipho Ndlovu (GP 849-210) is en route — ETA 3 mins.');
    }, 1500);
  };

  const handleCompleteRide = () => {
    setRideStatus('completed');
    setNotice(`Trip completed! R${activeEstimate.fareZar.toFixed(2)} via ${paymentMethod.toUpperCase()}.`);
    setTripHistory((prev) => [
      {
        id: `HIK-${Math.floor(1000 + Math.random() * 9000)}`,
        route: selectedRoute.label,
        vehicleClass: activeEstimate.displayName,
        fareZar: activeEstimate.fareZar,
        status: 'COMPLETED',
        createdAt: new Date().toLocaleTimeString(),
      },
      ...prev,
    ]);
    setTimeout(() => {
      setRideStatus('idle');
    }, 2500);
  };

  const handleTriggerSos = async () => {
    setNotice('🚨 EMERGENCY SOS BROADCAST TO HIKERS SAFETY COMMAND!');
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
              Signed in as {session.name} ({session.phone})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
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

      <main className="max-w-5xl w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-5 gap-6 flex-1">
        {/* Booking Column */}
        <section className="lg:col-span-3 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5 shadow-xl">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Navigation className="w-5 h-5 text-amber-400" />
              Request a Verified Ride
            </h2>
            <span className="text-xs font-mono text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded-full">
              SA ID Verified Rider
            </span>
          </div>

          {notice && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs font-semibold">
              {notice}
            </div>
          )}

          {/* Route Picker */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">
              Select Pickup & Dropoff Route
            </label>
            <div className="relative flex items-center">
              <MapPin className="w-4 h-4 text-amber-400 absolute left-3" />
              <select
                value={selectedRoute.id}
                disabled={rideStatus === 'matching' || rideStatus === 'en_route'}
                onChange={(e) => {
                  const found = SA_ROUTES.find((r) => r.id === e.target.value);
                  if (found) setSelectedRoute(found);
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

          {/* Vehicle Categories */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-slate-400">Choose Vehicle Category</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {estimates.map((cat) => {
                const active = cat.vehicleClass === selectedClass;
                return (
                  <button
                    key={cat.vehicleClass}
                    type="button"
                    disabled={rideStatus === 'matching' || rideStatus === 'en_route'}
                    onClick={() => setSelectedClass(cat.vehicleClass)}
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

          {/* Payment */}
          <div className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-4 py-3">
            <span className="text-xs text-slate-400 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-amber-400" />
              Payment Method
            </span>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as 'cash' | 'ozow' | 'peach')}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-bold text-amber-400"
            >
              <option value="cash">Cash to Driver</option>
              <option value="ozow">Ozow Instant EFT</option>
              <option value="peach">Peach Card</option>
            </select>
          </div>

          {/* Primary Action */}
          {rideStatus === 'en_route' ? (
            <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/40 space-y-3">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-blue-400">ADMIN-VERIFIED DRIVER EN ROUTE</span>
                <span className="text-emerald-400">ETA 3 mins</span>
              </div>
              <p className="text-sm font-bold text-white">
                Sipho Ndlovu • Toyota Corolla Quest (GP 849-210)
              </p>
              <button
                onClick={handleCompleteRide}
                className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs"
              >
                SIMULATE ARRIVAL & COMPLETE TRIP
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
                : `REQUEST ${activeEstimate.displayName.toUpperCase()} • R${activeEstimate.fareZar.toFixed(2)}`}
            </button>
          )}
        </section>

        {/* Live Telemetry & Trip History Column */}
        <aside className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl">
          <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-400" />
            Recent Trips & Security
          </h3>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5 text-xs">
            <p className="font-bold text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              Strict Driver Vetting Enabled
            </p>
            <p className="text-slate-400">
              Only drivers approved by HIKERS Admin with verified South African ID, Driver License, and PrDP can accept your booking.
            </p>
          </div>

          <div className="space-y-2.5">
            {tripHistory.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center border border-dashed border-slate-800 rounded-xl">
                No completed trips in this session yet.
              </p>
            ) : (
              tripHistory.map((trip) => (
                <div
                  key={trip.id}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-1"
                >
                  <div className="flex justify-between font-bold">
                    <span className="text-amber-400">{trip.id}</span>
                    <span className="text-emerald-400 font-mono">R{trip.fareZar.toFixed(2)}</span>
                  </div>
                  <p className="text-slate-200">{trip.route}</p>
                  <p className="text-slate-500">
                    {trip.vehicleClass} • {trip.createdAt}
                  </p>
                </div>
              ))
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
