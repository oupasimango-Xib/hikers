import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Car,
  CreditCard,
  FileCheck2,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  PhoneCall,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';

export interface AdminSession {
  id: string;
  name: string;
  phone: string;
  role: string;
  accessToken?: string;
}

interface AdminLoginGateProps {
  onLoginSuccess: (session: AdminSession) => void;
}

const API_BASE = 'http://localhost:4000';

const ADMIN_POLICY_DOCS: Record<string, { title: string; body: string }> = {
  'POPIA Data Governance': {
    title: 'HIKERS POPIA Admin & KYC Governance',
    body: 'All passenger selfies, South African ID images, driver PrDP licences, and vehicle inspection photos displayed in HQ Dispatch are encrypted in transit and access-logged per POPIA statutory retention rules.',
  },
  'Driver Enrolment Standard': {
    title: 'Driver Verification & PrDP Compliance',
    body: 'Drivers remain locked from going online or accepting trips until an Admin verifies their live photo, South African ID, valid Driving Licence, Professional Driving Permit (PrDP), and vehicle inspection record.',
  },
  'SOS Incident Protocol': {
    title: 'Emergency SOS & Armed Response SLA',
    body: 'Critical SOS beacons triggered in-trip stream to admin:dashboard via Socket.IO in real time with live GPS coordinates, caller phone, and role so Safety Ops can dispatch armed response and update resolution status immediately.',
  },
  'Fleet Operator Terms': {
    title: 'Pure-Subscription Fleet Operator Terms',
    body: 'HIKERS operates on a 0% trip commission subscription model (Weekly Starter R299, Monthly Pro R999, Fleet Unlimited R1,499). Admins monitor trial, active, and past-due billing statuses across South Africa.',
  },
};

function normalizeZaPhone(input: string): string {
  const cleaned = input.replace(/[\s\-()]/g, '').trim();
  if (!cleaned) return '';
  if (cleaned.startsWith('+27')) return cleaned;
  if (cleaned.startsWith('27') && cleaned.length >= 11) return `+${cleaned}`;
  if (cleaned.startsWith('0')) return `+27${cleaned.substring(1)}`;
  return `+27${cleaned}`;
}

export const AdminLoginGate: React.FC<AdminLoginGateProps> = ({ onLoginSuccess }) => {
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [normalizedPhone, setNormalizedPhone] = useState('');
  const [activePolicy, setActivePolicy] = useState<string | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);

  const focusLoginCard = () => {
    phoneInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    phoneInputRef.current?.focus();
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const norm = normalizeZaPhone(phone);
    if (norm.length < 11) {
      setError('Enter a valid authorized admin phone number.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/request-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: norm, role: 'safety_ops', mode: 'login' }),
      });

      if (res.ok) {
        setNormalizedPhone(norm);
        setStep('otp');
        setLoading(false);
        return;
      }

      const data = await res.json().catch(() => ({}));
      setError(data.message || 'Access denied: Admin credentials required.');
      setLoading(false);
      return;
    } catch {
      // Backend offline fallback: strictly allow only seeded Safety Ops phone
      if (norm !== '+27820000001') {
        setError('Access denied: only pre-authorized Admin / Safety Ops accounts may log in.');
        setLoading(false);
        return;
      }
      setNormalizedPhone(norm);
      setStep('otp');
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (otp.trim().length < 4) {
      setError('Enter the 6-digit verification code.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: normalizedPhone,
          code: otp.trim(),
          mode: 'login',
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const role = data.user?.role;
        if (role !== 'admin' && role !== 'safety_ops') {
          setError('Access denied: Admin privileges required.');
          setLoading(false);
          return;
        }
        onLoginSuccess({
          id: data.user.id,
          name: data.user.name || 'HIKERS Safety Command',
          phone: data.user.phone,
          role,
          accessToken: data.accessToken,
        });
        return;
      }

      const errData = await res.json().catch(() => ({}));
      setError(errData.message || 'Invalid verification code.');
      setLoading(false);
      return;
    } catch {
      if (normalizedPhone === '+27820000001' && otp.trim() === '123456') {
        onLoginSuccess({
          id: 'seed-admin-ops',
          name: 'HIKERS Safety Command',
          phone: normalizedPhone,
          role: 'safety_ops',
        });
        return;
      }
      setError('Invalid verification code (Dev OTP: 123456).');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Enterprise Fleet Portal Header (Uber Fleet / Bolt Business inspired) */}
      <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="HIKERS Logo"
              className="w-9 h-9 rounded-xl object-cover border border-amber-500/40 shadow"
            />
            <div className="flex items-center gap-2.5">
              <span className="text-xl font-black tracking-tight text-white">
                HIKERS<span className="text-amber-400">.</span>
              </span>
              <span className="hidden sm:inline-block text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30">
                Fleet &amp; Safety Portal
              </span>
            </div>
          </div>

          <nav className="hidden lg:flex items-center gap-6 text-xs font-semibold text-slate-300">
            <a href="#ops-modules" className="hover:text-amber-400 transition">
              Fleet Radar
            </a>
            <a href="#ops-modules" className="hover:text-amber-400 transition">
              Driver KYC &amp; PrDP
            </a>
            <a href="#ops-modules" className="hover:text-amber-400 transition">
              Pure Subscriptions
            </a>
            <a href="#ops-modules" className="hover:text-amber-400 transition">
              24/7 SOS Desk
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[11px] font-bold">
              <Radio className="w-3 h-3 animate-pulse" />
              <span>SA Telemetry Online</span>
            </div>
            <a
              href="https://wa.me/27765568165"
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 transition"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
              <span>076 556 8165</span>
            </a>
            <button
              type="button"
              onClick={focusLoginCard}
              className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs tracking-wide transition shadow"
            >
              HQ Sign In
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Hero + Portal Login */}
      <main className="flex-1">
        <section className="relative overflow-hidden border-b border-slate-800/80 bg-[radial-gradient(ellipse_at_top_right,_rgba(245,158,11,0.12),_transparent_55%)]">
          <div className="max-w-7xl mx-auto px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Operations Overview */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-700 text-[11px] font-bold uppercase tracking-wider text-amber-400">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>South Africa National Dispatch • Zero-Commission Fleet</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white leading-[1.1]">
                Real-Time Fleet Dispatch,{' '}
                <span className="text-amber-400">Driver KYC</span> &amp; Live Safety Command.
              </h1>

              <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
                Built for HIKERS operations teams across <strong className="text-white">Limpopo</strong>,{' '}
                <strong className="text-white">Johannesburg</strong>, <strong className="text-white">Pretoria</strong>,
                and coastal metros. Track moving vehicles live, verify SA ID &amp; PrDP documents, manage driver
                subscriptions, and respond to emergency SOS beacons in one command center.
              </p>

              {/* Live Ops Highlights Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
                <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800">
                  <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold uppercase tracking-wide">
                    <MapPin className="w-4 h-4" />
                    <span>Live Fleet Map</span>
                  </div>
                  <p className="text-lg font-black text-white mt-1.5">Real-Time GPS</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Socket.IO vehicle pins, active routes &amp; street tiles
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800">
                  <div className="flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-wide">
                    <FileCheck2 className="w-4 h-4" />
                    <span>Strict KYC Gate</span>
                  </div>
                  <p className="text-lg font-black text-white mt-1.5">Selfie + SA ID</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Inspect passenger IDs, driver PrDPs &amp; vehicle photos
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800">
                  <div className="flex items-center gap-2 text-rose-400 text-xs font-bold uppercase tracking-wide">
                    <ShieldAlert className="w-4 h-4" />
                    <span>Safety &amp; Alerts</span>
                  </div>
                  <p className="text-lg font-black text-white mt-1.5">24/7 SOS Desk</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Instant signup bells &amp; armed response dispatch
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-amber-400" />
                  Instant Admin Notifications
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-emerald-400" />
                  Ozow EFT • Peach Card • Cash
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-blue-400" />
                  Role-Gated 2FA OTP Access
                </span>
              </div>
            </div>

            {/* Right Column: Elevated Admin Authorization Card */}
            <div className="lg:col-span-5">
              <div className="w-full max-w-md mx-auto bg-slate-900/95 border border-slate-700/80 rounded-2xl p-7 shadow-2xl">
                <div className="flex items-center gap-3.5 pb-5 border-b border-slate-800">
                  <img
                    src="/logo.png"
                    alt="HIKERS Logo"
                    className="w-12 h-12 rounded-xl border border-amber-500/40 shadow object-cover shrink-0"
                  />
                  <div>
                    <h2 className="text-lg font-black text-white tracking-tight">HIKERS ADMIN HQ</h2>
                    <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>Authorized Operations Sign-In</span>
                    </p>
                  </div>
                </div>

                <div className="my-5 p-3 rounded-xl bg-slate-950/90 border border-slate-800 flex items-center gap-2.5 text-xs text-slate-400">
                  <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    Admin accounts are pre-authorized. Public self-registration is disabled for security.
                  </span>
                </div>

                {error && (
                  <div className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-medium">
                    {error}
                  </div>
                )}

                {step === 'phone' ? (
                  <form onSubmit={handleRequestOtp} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Authorized Admin Phone (South Africa)
                      </label>
                      <div className="relative flex items-center">
                        <Phone className="w-4 h-4 text-amber-400 absolute left-3" />
                        <span className="text-sm font-bold text-slate-200 pl-9 pr-1.5">+27</span>
                        <input
                          ref={phoneInputRef}
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="82 000 0001"
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 pr-3 pl-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-sm tracking-wide transition disabled:opacity-50 shadow-lg"
                    >
                      {loading ? 'VERIFYING...' : 'REQUEST ADMIN OTP'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPhone('082 000 0001');
                        setError(null);
                      }}
                      className="w-full py-2.5 border border-slate-700 hover:border-amber-500/40 hover:bg-slate-800/60 text-amber-400 text-xs font-semibold rounded-xl transition"
                    >
                      Fill Seeded Safety Admin: 082 000 0001
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Enter 6-Digit 2FA OTP Code (Sent to {normalizedPhone})
                      </label>
                      <div className="relative flex items-center">
                        <KeyRound className="w-4 h-4 text-amber-400 absolute left-3" />
                        <input
                          type="text"
                          maxLength={6}
                          value={otp}
                          onChange={(e) => setOtp(e.target.value)}
                          placeholder="123456"
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 pl-10 pr-3 text-lg font-mono tracking-widest text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <div className="flex justify-end mt-1.5">
                        <button
                          type="button"
                          onClick={() => setOtp('123456')}
                          className="text-[11px] text-amber-400 hover:underline font-semibold"
                        >
                          Use dev code: 123456
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-sm tracking-wide transition disabled:opacity-50 shadow-lg"
                    >
                      {loading ? 'AUTHENTICATING...' : 'VERIFY & ENTER HQ'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setStep('phone');
                        setError(null);
                      }}
                      className="w-full py-2 text-slate-400 hover:text-slate-200 text-xs flex items-center justify-center gap-1"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> Back to phone input
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Bolt Fleet / Uber Manager Style Command Modules Section */}
        <section id="ops-modules" className="max-w-7xl mx-auto px-6 py-12 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
                Enterprise Command Capabilities
              </p>
              <h3 className="text-2xl font-black text-white mt-1">
                Everything Ops Needs to Run South Africa Rides
              </h3>
            </div>
            <button
              type="button"
              onClick={focusLoginCard}
              className="text-xs font-bold text-amber-400 hover:underline"
            >
              Sign in above to launch console →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center">
                <Car className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-white text-sm">Real-Time Car Radar</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Follow Standard, Comfort, XL, and Bakkie vehicles moving live across city streets, active trip routes,
                and SOS coordinates.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-white text-sm">Passenger &amp; Driver KYC</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Approve or reject pending driver enrolments and inspect live selfies, SA ID pictures, PrDP permits, and
                account status.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-400 flex items-center justify-center">
                <CreditCard className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-white text-sm">Pure-Subscription Billing</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Manage Weekly Starter (R299), Monthly Pro (R999), Fleet Unlimited (R1,499), and km rental packages with
                0% ride commission.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-white text-sm">SOS &amp; Live Notifications</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Receive instant alerts for every new passenger signup, driver enrolment/document upload, and in-trip
                emergency SOS beacon.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Bro-Inspired Multi-Column Enterprise Portal Footer */}
      <footer className="bg-slate-900/90 border-t border-slate-800 pt-12 pb-8 px-6 text-slate-300">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-4 space-y-3">
              <div className="flex items-center gap-2.5">
                <img
                  src="/logo.png"
                  alt="HIKERS"
                  className="w-8 h-8 rounded-lg object-cover border border-amber-500/40"
                />
                <span className="text-xl font-black text-white">
                  HIKERS<span className="text-amber-400">.</span>
                </span>
              </div>
              <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-amber-400 max-w-xs">
                OPERATIONS COMMAND • LIMPOPO, GAUTENG &amp; NATIONAL SOUTH AFRICA
              </p>
              <p className="text-xs text-slate-400 max-w-xs leading-relaxed">
                140 Nelson Mandela Dr, Polokwane, Limpopo &amp; 138 Kelvin Rd, Morningside, Sandton, Gauteng
              </p>
              <div className="pt-2 space-y-2 text-xs">
                <a
                  href="mailto:support@hikers.co.za"
                  className="text-amber-400 hover:underline font-semibold inline-flex items-center gap-1.5"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>support@hikers.co.za</span>
                </a>
                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <a
                    href="https://wa.me/27765568165"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 font-bold text-white hover:text-emerald-400"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                    <span>WhatsApp: 076 556 8165</span>
                  </a>
                  <a
                    href="tel:+27765568165"
                    className="inline-flex items-center gap-1.5 font-bold text-white hover:text-amber-400"
                  >
                    <PhoneCall className="w-3.5 h-3.5 text-amber-400" />
                    <span>076 556 8165</span>
                  </a>
                </div>
              </div>
            </div>

            <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-6 text-xs">
              <div className="space-y-2.5">
                <h5 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Admin Modules
                </h5>
                <ul className="space-y-1.5 text-slate-300">
                  <li>
                    <button type="button" onClick={focusLoginCard} className="hover:text-amber-400">
                      Live Fleet Radar Map
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={focusLoginCard} className="hover:text-amber-400">
                      PrDP Driver Queue
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={focusLoginCard} className="hover:text-amber-400">
                      Passenger KYC Vault
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={focusLoginCard} className="hover:text-amber-400">
                      Trip Dispatch &amp; ZAR Stats
                    </button>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <h5 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  South Africa Hubs
                </h5>
                <ul className="space-y-1.5 text-slate-400">
                  <li>Polokwane &amp; Turfloop (LP)</li>
                  <li>Thohoyandou &amp; Tzaneen (LP)</li>
                  <li>Johannesburg &amp; Sandton (GP)</li>
                  <li>Pretoria / Tshwane (PTA)</li>
                  <li>Cape Town &amp; Durban (SA)</li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <h5 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Governance &amp; Policies
                </h5>
                <ul className="space-y-1.5 text-slate-300">
                  {Object.keys(ADMIN_POLICY_DOCS).map((docKey) => (
                    <li key={docKey}>
                      <button
                        type="button"
                        onClick={() => setActivePolicy(docKey)}
                        className="hover:text-amber-400 text-left"
                      >
                        {docKey}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="pt-5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-500">
            <span>© {new Date().getFullYear()} HIKERS Mobility (Pty) Ltd • South Africa HQ Operations</span>
            <span className="font-mono text-emerald-400">PostGIS Cluster • Socket.IO Live • 2FA Protected</span>
          </div>
        </div>
      </footer>

      {activePolicy && ADMIN_POLICY_DOCS[activePolicy] && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-6 shadow-2xl space-y-3">
            <div className="flex items-start justify-between gap-3">
              <h4 className="font-black text-amber-400 text-sm">
                {ADMIN_POLICY_DOCS[activePolicy].title}
              </h4>
              <button
                type="button"
                onClick={() => setActivePolicy(null)}
                className="p-1 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {ADMIN_POLICY_DOCS[activePolicy].body}
            </p>
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setActivePolicy(null)}
                className="px-4 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
