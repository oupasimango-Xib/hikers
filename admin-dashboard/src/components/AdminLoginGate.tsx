import React, { useState } from 'react';
import { Lock, ShieldCheck, ArrowLeft, Phone, KeyRound } from 'lucide-react';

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
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl">
        <div className="flex flex-col items-center text-center mb-6">
          <img
            src="/logo.png"
            alt="HIKERS Logo"
            className="w-20 h-20 rounded-2xl border border-amber-500/40 shadow-lg mb-4 object-cover"
          />
          <h1 className="text-2xl font-black text-amber-400 tracking-wide">HIKERS ADMIN HQ</h1>
          <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Strict Role-Based Dispatch & Driver Enrolment Control
          </p>
        </div>

        <div className="mb-5 p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-2.5 text-xs text-slate-400">
          <Lock className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Admin accounts are pre-authorized. Public self-registration is disabled.</span>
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
              className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-sm tracking-wide transition disabled:opacity-50"
            >
              {loading ? 'VERIFYING...' : 'REQUEST ADMIN OTP'}
            </button>

            <button
              type="button"
              onClick={() => {
                setPhone('082 000 0001');
                setError(null);
              }}
              className="w-full py-2 border border-slate-700 hover:border-amber-500/40 text-amber-400 text-xs font-semibold rounded-xl transition"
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
              <div className="flex justify-end mt-1">
                <button
                  type="button"
                  onClick={() => setOtp('123456')}
                  className="text-[11px] text-amber-400 hover:underline"
                >
                  Use dev code: 123456
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-sm tracking-wide transition disabled:opacity-50"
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
  );
};
