import React, { useState } from 'react';
import { Phone, User, CreditCard, Mail, KeyRound, ArrowLeft, ShieldCheck, Camera, Upload, X } from 'lucide-react';
import { LiveCameraModal } from './LiveCameraModal';

export interface PassengerSession {
  id: string;
  name: string;
  phone: string;
  saIdNumber?: string;
  email?: string;
  profilePhotoUrl?: string;
  idDocumentPhotoUrl?: string;
  photoVerified?: boolean;
  verificationStatus?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  role: string;
  accessToken?: string;
}

interface PassengerAuthGateProps {
  onAuthSuccess: (session: PassengerSession) => void;
  initialMode?: 'login' | 'register';
  onClose?: () => void;
}

const API_BASE = 'http://localhost:4000';
const LOCAL_USERS_KEY = 'hikers_web_passengers_v1';

const DEMO_VERIFIED_AVATAR =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'><rect width='120' height='120' rx='20' fill='%230f172a'/><circle cx='60' cy='46' r='20' fill='%23e2e8f0'/><path d='M28 106c4-22 20-32 32-32s28 10 32 32' fill='%23e2e8f0'/><circle cx='96' cy='96' r='14' fill='%2310b981'/><path d='M90 96l4 4 8-8' stroke='%23fff' stroke-width='3' fill='none' stroke-linecap='round' stroke-linejoin='round'/></svg>";

const SEEDED_PASSENGERS: Record<string, PassengerSession> = {
  '+27831234567': {
    id: 'seed-rider-naledi',
    name: 'Naledi Sithole',
    phone: '+27831234567',
    saIdNumber: '9405120184083',
    email: 'naledi.sithole@wits.ac.za',
    profilePhotoUrl: DEMO_VERIFIED_AVATAR,
    idDocumentPhotoUrl: DEMO_VERIFIED_AVATAR,
    photoVerified: true,
    verificationStatus: 'verified',
    role: 'passenger',
  },
  '+27832345678': {
    id: 'seed-rider-david',
    name: 'David Meyer',
    phone: '+27832345678',
    saIdNumber: '8802195042081',
    email: 'david.meyer@investec.co.za',
    photoVerified: false,
    verificationStatus: 'unverified',
    role: 'passenger',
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

function isValidSaId(input: string): boolean {
  const cleaned = input.replace(/\s+/g, '').trim();
  if (!/^\d{13}$/.test(cleaned)) return false;
  const month = parseInt(cleaned.slice(2, 4), 10);
  const day = parseInt(cleaned.slice(4, 6), 10);
  return month >= 1 && month <= 12 && day >= 1 && day <= 31;
}

function loadLocalPassengers(): Record<string, PassengerSession> {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, PassengerSession>) : {};
    return { ...SEEDED_PASSENGERS, ...parsed };
  } catch {
    return { ...SEEDED_PASSENGERS };
  }
}

function saveLocalPassenger(user: PassengerSession) {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, PassengerSession>) : {};
    parsed[user.phone] = user;
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(parsed));
  } catch {}
}

export const PassengerAuthGate: React.FC<PassengerAuthGateProps> = ({
  onAuthSuccess,
  initialMode = 'login',
  onClose,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [saIdNumber, setSaIdNumber] = useState('');
  const [email, setEmail] = useState('');
  const [selfiePhoto, setSelfiePhoto] = useState<string>('');
  const [idDocumentPhoto, setIdDocumentPhoto] = useState<string>('');
  const [cameraTarget, setCameraTarget] = useState<'selfie' | 'id' | null>(null);
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState<{ text: string; type: 'error' | 'info' } | null>(null);
  const [normalizedPhone, setNormalizedPhone] = useState('');

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);

    const norm = normalizeZaPhone(phone);
    if (norm.length < 11) {
      setBanner({ text: 'Please enter a valid South African phone number.', type: 'error' });
      return;
    }

    if (mode === 'register') {
      if (!name.trim()) {
        setBanner({ text: 'Full Name is required for registration.', type: 'error' });
        return;
      }
      if (!isValidSaId(saIdNumber)) {
        setBanner({
          text: 'Valid 13-digit South African ID number is required for registration.',
          type: 'error',
        });
        return;
      }
      if (!email.trim() || !/\S+@\S+\.\S+/.test(email.trim())) {
        setBanner({
          text: 'A valid Email Address is required for registration.',
          type: 'error',
        });
        return;
      }
      if (!selfiePhoto) {
        setBanner({
          text: 'Please open your camera and take your live selfie first before registering.',
          type: 'error',
        });
        return;
      }
      if (!idDocumentPhoto) {
        setBanner({
          text: 'Please upload or capture your South African ID picture for verification.',
          type: 'error',
        });
        return;
      }
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/request-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: norm, role: 'passenger', mode }),
      });

      if (res.ok) {
        setNormalizedPhone(norm);
        setStep('otp');
        setLoading(false);
        return;
      }

      const err = await res.json().catch(() => ({}));
      if (res.status === 404) {
        setMode('register');
        setBanner({ text: 'Not registered yet. Please complete registration first.', type: 'error' });
      } else if (res.status === 409) {
        setMode('login');
        setBanner({ text: 'Already registered! Please log in instead.', type: 'info' });
      } else {
        setBanner({ text: err.message || 'Unable to authenticate passenger.', type: 'error' });
      }
      setLoading(false);
      return;
    } catch {
      const localUsers = loadLocalPassengers();
      const existing = localUsers[norm];
      if (mode === 'login' && !existing) {
        setMode('register');
        setBanner({ text: 'Not registered yet. Please complete registration first.', type: 'error' });
        setLoading(false);
        return;
      }
      if (mode === 'register' && existing) {
        setMode('login');
        setBanner({ text: 'Already registered! Please log in instead.', type: 'info' });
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
    setBanner(null);
    if (otp.trim().length < 4) {
      setBanner({ text: 'Enter the 6-digit SMS code.', type: 'error' });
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
          mode,
          ...(mode === 'register'
            ? {
                name: name.trim(),
                saIdNumber: saIdNumber.replace(/\s+/g, '').trim(),
                ...(email.trim() ? { email: email.trim() } : {}),
                ...(selfiePhoto ? { profilePhotoUrl: selfiePhoto } : {}),
                ...(idDocumentPhoto ? { idDocumentPhotoUrl: idDocumentPhoto } : {}),
              }
            : {}),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.user?.role !== 'passenger') {
          setBanner({
            text: `Access denied: this account (${data.user?.role}) cannot use the Passenger portal.`,
            type: 'error',
          });
          setLoading(false);
          return;
        }
        const session: PassengerSession = {
          id: data.user.id,
          name: data.user.name,
          phone: data.user.phone,
          saIdNumber: data.user.saIdNumber,
          email: data.user.email,
          profilePhotoUrl: data.user.profilePhotoUrl || selfiePhoto || undefined,
          idDocumentPhotoUrl: data.user.idDocumentPhotoUrl || idDocumentPhoto || undefined,
          photoVerified: Boolean(
            data.user.photoVerified || (selfiePhoto && idDocumentPhoto),
          ),
          verificationStatus:
            data.user.verificationStatus ||
            (data.user.photoVerified || (selfiePhoto && idDocumentPhoto)
              ? 'verified'
              : 'unverified'),
          role: 'passenger',
          accessToken: data.accessToken,
        };
        saveLocalPassenger(session);
        onAuthSuccess(session);
        return;
      }

      const err = await res.json().catch(() => ({}));
      setBanner({ text: err.message || 'Invalid verification code.', type: 'error' });
      setLoading(false);
      return;
    } catch {
      if (otp.trim() !== '123456') {
        setBanner({ text: 'Invalid verification code (Dev OTP: 123456).', type: 'error' });
        setLoading(false);
        return;
      }
      const localUsers = loadLocalPassengers();
      if (mode === 'login') {
        const existing = localUsers[normalizedPhone];
        if (!existing) {
          setBanner({ text: 'Account not found. Please register first.', type: 'error' });
          setStep('form');
          setMode('register');
          setLoading(false);
          return;
        }
        onAuthSuccess(existing);
        return;
      }

      const newUser: PassengerSession = {
        id: `local-${Date.now()}`,
        name: name.trim(),
        phone: normalizedPhone,
        saIdNumber: saIdNumber.replace(/\s+/g, '').trim(),
        email: email.trim() || undefined,
        profilePhotoUrl: selfiePhoto || undefined,
        idDocumentPhotoUrl: idDocumentPhoto || undefined,
        photoVerified: Boolean(selfiePhoto && idDocumentPhoto),
        verificationStatus: selfiePhoto && idDocumentPhoto ? 'verified' : 'unverified',
        role: 'passenger',
      };
      saveLocalPassenger(newUser);
      onAuthSuccess(newUser);
    }
  };

  return (
    <div
      className={
        onClose
          ? 'fixed inset-0 z-50 bg-[#0B1320]/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto'
          : 'min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4'
      }
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-7 shadow-2xl relative text-slate-900 my-auto">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="absolute top-4 right-4 p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
          >
            <X className="w-4 h-4" />
          </button>
        )}
        <div className="flex flex-col items-center text-center mb-6">
          <img
            src="/logo.png"
            alt="HIKERS Logo"
            className="w-16 h-16 rounded-2xl border border-slate-200 shadow-sm mb-3 object-cover"
          />
          <h1 className="text-2xl font-black text-[#0B1320] tracking-tight">
            HIKERS<span className="text-amber-600">.</span>
          </h1>
          <p className="text-xs text-slate-600 bg-slate-100 border border-slate-200 px-3 py-1 rounded-full mt-2 flex items-center gap-1.5 font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            Passenger Account &amp; Verification
          </p>
        </div>

        {banner && (
          <div
            className={`mb-4 p-3 rounded-xl border text-xs font-medium ${
              banner.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-700'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            {banner.text}
          </div>
        )}

        {step === 'form' ? (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setBanner(null);
                }}
                className={`py-2 text-xs font-bold rounded-lg transition ${
                  mode === 'login' ? 'bg-[#0B1320] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Log in
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setBanner(null);
                }}
                className={`py-2 text-xs font-bold rounded-lg transition ${
                  mode === 'register' ? 'bg-[#0B1320] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create account
              </button>
            </div>

            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                  <div className="relative flex items-center">
                    <User className="w-4 h-4 text-slate-400 absolute left-3" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Thabo Mbeki"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#0B1320]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    South African ID Number (13 digits)
                  </label>
                  <div className="relative flex items-center">
                    <CreditCard className="w-4 h-4 text-slate-400 absolute left-3" />
                    <input
                      type="text"
                      maxLength={13}
                      value={saIdNumber}
                      onChange={(e) => setSaIdNumber(e.target.value)}
                      placeholder="9001015009087"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-10 pr-3 text-sm font-mono text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#0B1320]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Address
                  </label>
                  <div className="relative flex items-center">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.co.za"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#0B1320]"
                    />
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                      <Camera className="w-4 h-4 text-amber-600" />
                      Registration Selfie
                    </span>
                    {selfiePhoto ? (
                      <span className="text-emerald-700 font-bold">Ready</span>
                    ) : (
                      <span className="text-amber-700 font-semibold">Required</span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Used as your verified HIKERS profile picture for rider and driver safety.
                  </p>
                  <div className="flex items-center gap-3">
                    {selfiePhoto && (
                      <img
                        src={selfiePhoto}
                        alt="Selfie Preview"
                        className="w-11 h-11 rounded-lg object-cover border border-emerald-500"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => setCameraTarget('selfie')}
                      className="flex-1 text-center py-2 px-3 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-bold hover:border-[#0B1320] transition flex items-center justify-center gap-1.5"
                    >
                      <Camera className="w-3.5 h-3.5 text-amber-600" />
                      <span>{selfiePhoto ? 'Retake Live Selfie' : 'Open Camera & Take Selfie'}</span>
                    </button>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-emerald-600" />
                      South African ID Picture
                    </span>
                    {idDocumentPhoto ? (
                      <span className="text-emerald-700 font-bold">Uploaded</span>
                    ) : (
                      <span className="text-amber-700 font-semibold">Required</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {idDocumentPhoto && (
                      <img
                        src={idDocumentPhoto}
                        alt="SA ID Preview"
                        className="w-11 h-11 rounded-lg object-cover border border-emerald-500 flex-shrink-0"
                      />
                    )}
                    <label className="flex-1 text-center py-2 px-2.5 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-bold hover:border-emerald-600 transition flex items-center justify-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{idDocumentPhoto ? 'Change ID File' : 'Upload ID Picture'}</span>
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
                              setIdDocumentPhoto(reader.result);
                            }
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setCameraTarget('id')}
                      className="py-2 px-2.5 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-bold hover:border-[#0B1320] transition flex items-center justify-center gap-1"
                    >
                      <Camera className="w-3.5 h-3.5 text-amber-600" />
                      <span>Camera</span>
                    </button>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Phone Number (South Africa)
              </label>
              <div className="relative flex items-center">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3" />
                <span className="text-sm font-bold text-slate-700 pl-9 pr-1.5">+27</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="83 123 4567"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pr-3 pl-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#0B1320]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#0B1320] hover:bg-slate-800 text-white font-bold rounded-xl text-sm tracking-wide transition disabled:opacity-50 shadow-sm"
            >
              {loading ? 'Processing...' : mode === 'login' ? 'Continue with OTP' : 'Create Account & Send OTP'}
            </button>

            {mode === 'login' && (
              <button
                type="button"
                onClick={() => {
                  setPhone('083 123 4567');
                  setBanner(null);
                }}
                className="w-full py-2 border border-slate-200 hover:border-slate-300 bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl transition"
              >
                Use Demo Passenger: 083 123 4567
              </button>
            )}
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Enter 6-Digit SMS OTP (Sent to {normalizedPhone})
              </label>
              <div className="relative flex items-center">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3" />
                <input
                  type="text"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="123456"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 pl-10 pr-3 text-lg font-mono tracking-widest text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#0B1320]"
                />
              </div>
              <div className="flex justify-end mt-1">
                <button
                  type="button"
                  onClick={() => setOtp('123456')}
                  className="text-[11px] text-amber-700 hover:underline font-semibold"
                >
                  Use dev code: 123456
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm tracking-wide transition disabled:opacity-50 shadow-sm"
            >
              {loading ? 'Verifying...' : mode === 'register' ? 'Verify & Create Account' : 'Verify & Sign In'}
            </button>

            <button
              type="button"
              onClick={() => setStep('form')}
              className="w-full py-2 text-slate-500 hover:text-slate-800 text-xs flex items-center justify-center gap-1 font-medium"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
          </form>
        )}
      </div>

      {cameraTarget && (
        <LiveCameraModal
          title={
            cameraTarget === 'selfie'
              ? 'Registration Profile Selfie'
              : 'South African ID Card Picture'
          }
          subtitle={
            cameraTarget === 'selfie'
              ? 'Take a live selfie with your front camera. This becomes your verified profile picture.'
              : 'Hold your SA ID book or smart card clearly in front of your camera.'
          }
          facing={cameraTarget === 'selfie' ? 'user' : 'environment'}
          onCapture={(url) => {
            if (cameraTarget === 'selfie') {
              setSelfiePhoto(url);
            } else {
              setIdDocumentPhoto(url);
            }
            setCameraTarget(null);
          }}
          onClose={() => setCameraTarget(null)}
        />
      )}
    </div>
  );
};
