import React, { useState } from 'react';
import { MessageCircle, PhoneCall, Mail, Globe, X } from 'lucide-react';

interface PassengerFooterProps {
  onSelectDownload?: (platform: 'android' | 'apple') => void;
  onNavigateSection?: (sectionId: string) => void;
}

const POLICY_DETAILS: Record<string, { title: string; body: string }> = {
  'Privacy Policy': {
    title: 'HIKERS POPIA Privacy Policy',
    body: 'Personal details, SA ID verification records, live selfies, pickup photos, and GPS telemetry are processed strictly in accordance with South Africa’s Protection of Personal Information Act (POPIA) for rider/driver identity verification and trip safety.',
  },
  'Terms of Service': {
    title: 'Terms of Service',
    body: 'Rides on HIKERS are fulfilled by Admin-verified independent drivers operating on a zero-commission Pure Subscription plan. Live pickup photo verification and Trip PIN (4829) protect both parties at every pickup.',
  },
  'Legal Compliance Statement': {
    title: 'Legal Compliance Statement',
    body: 'All HIKERS drivers must present a valid South African Driving Licence, Professional Driving Permit (PrDP), South African ID, and roadworthy vehicle inspection before activation across Limpopo, Johannesburg, Pretoria, and national provinces.',
  },
  'Security Policy': {
    title: 'HIKERS Safety & Security Policy',
    body: 'Camera-only live selfie verification at signup, unverified ride blocking, live pickup identification photos, real-time GPS tracking, and 24/7 Emergency SOS monitoring ensure verifiable accountability on every trip.',
  },
  'Cancellation & Refund Policy': {
    title: 'Cancellation & Refund Policy',
    body: 'Passengers may cancel free of charge while matching or within 2 minutes of driver assignment. Digital Ozow Instant EFT and Peach Card refunds settle back to the source account within 2–5 business days.',
  },
};

export const PassengerFooter: React.FC<PassengerFooterProps> = ({
  onSelectDownload,
  onNavigateSection,
}) => {
  const [activePolicy, setActivePolicy] = useState<string | null>(null);

  const handleLinkAction = (label: string, sectionId?: string) => {
    if (POLICY_DETAILS[label]) {
      setActivePolicy(label);
      return;
    }
    if (label.includes('Google Play')) {
      onSelectDownload?.('android');
      return;
    }
    if (label.includes('App Store')) {
      onSelectDownload?.('apple');
      return;
    }
    if (sectionId && onNavigateSection) {
      onNavigateSection(sectionId);
    }
  };

  return (
    <footer className="bg-[#0B1320] text-slate-300 border-t border-slate-800/80 pt-14 pb-8 px-6">
      <div className="max-w-6xl mx-auto space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Left Brand + Contact Block */}
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="HIKERS"
                className="w-8 h-8 rounded-lg object-cover border border-amber-500/40 shadow-sm"
              />
              <span className="text-2xl font-black tracking-tight text-white">
                HIKERS<span className="text-amber-400">.</span>
              </span>
            </div>

            <p className="text-[11px] font-mono font-bold tracking-wider uppercase text-amber-400/90 leading-relaxed max-w-xs">
              SAFE, VERIFIED RIDES ACROSS SOUTH AFRICA — FAIR FARES, PRDP-CHECKED DRIVERS.
            </p>

            <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
              140 Nelson Mandela Dr, Polokwane, Limpopo &amp; 138 Kelvin Rd, Morningside, Sandton, Gauteng, South Africa
            </p>

            <div>
              <a
                href="mailto:support@hikers.co.za"
                className="text-xs font-semibold text-amber-400 hover:text-amber-300 hover:underline inline-flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>support@hikers.co.za</span>
              </a>
            </div>

            <div className="pt-3 border-t border-slate-800 space-y-3 max-w-xs">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                PASSENGER SUPPORT
              </p>

              <div>
                <p className="text-xs font-bold text-slate-300">WhatsApp Support</p>
                <a
                  href="https://wa.me/27765568165"
                  target="_blank"
                  rel="noreferrer"
                  className="text-lg font-black text-white hover:text-emerald-400 tracking-tight inline-flex items-center gap-2 transition"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-400" />
                  <span>076 556 8165</span>
                </a>
                <p className="text-[11px] text-slate-500">
                  Fastest response • WhatsApp only
                </p>
              </div>

              <div className="pt-2 border-t border-slate-800">
                <p className="text-xs font-bold text-slate-300">Call Support</p>
                <a
                  href="tel:+27765568165"
                  className="text-lg font-black text-white hover:text-amber-400 tracking-tight inline-flex items-center gap-2 transition"
                >
                  <PhoneCall className="w-4 h-4 text-amber-400" />
                  <span>076 556 8165</span>
                </a>
                <p className="text-[11px] text-slate-500">
                  Mon–Sun • 06:00–22:00 SAST
                </p>
              </div>
            </div>

            {/* Social / Quick Support Icons */}
            <div className="pt-2 flex items-center gap-2.5">
              <a
                href="https://wa.me/27765568165"
                target="_blank"
                rel="noreferrer"
                title="Chat with HIKERS on WhatsApp"
                className="w-8 h-8 rounded-full bg-[#111C2E] border border-[#1E2D44] hover:border-emerald-400 text-emerald-400 flex items-center justify-center transition"
              >
                <MessageCircle className="w-4 h-4" />
              </a>
              <a
                href="mailto:support@hikers.co.za"
                title="Email support@hikers.co.za"
                className="w-8 h-8 rounded-full bg-[#111C2E] border border-[#1E2D44] hover:border-amber-400 text-slate-300 flex items-center justify-center transition"
              >
                <Mail className="w-4 h-4" />
              </a>
              <a
                href="tel:+27765568165"
                title="Call 076 556 8165"
                className="w-8 h-8 rounded-full bg-[#111C2E] border border-[#1E2D44] hover:border-amber-400 text-slate-300 flex items-center justify-center transition"
              >
                <PhoneCall className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={() => onNavigateSection?.('regions')}
                title="South Africa Regional Coverage"
                className="w-8 h-8 rounded-full bg-[#111C2E] border border-[#1E2D44] hover:border-amber-400 text-slate-300 flex items-center justify-center transition"
              >
                <Globe className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Right Multi-Column Links (Strictly Passenger-Focused) */}
          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-6 text-xs">
            <div className="space-y-2.5">
              <h4 className="font-bold text-amber-400 text-xs uppercase tracking-wider">Riders</h4>
              <ul className="space-y-2 text-slate-400">
                {[
                  { label: 'Book a Ride', sec: 'ride' },
                  { label: 'HIKERS Bakkie', sec: 'vehicles' },
                  { label: 'Vehicle Classes', sec: 'vehicles' },
                  { label: 'Safety & Live Selfie', sec: 'vehicles' },
                  { label: 'Transparent Pricing', sec: 'ride' },
                  { label: 'SA Coverage', sec: 'regions' },
                ].map((item) => (
                  <li key={item.label}>
                    <button
                      type="button"
                      onClick={() => handleLinkAction(item.label, item.sec)}
                      className="hover:text-white text-left transition"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-bold text-amber-400 text-xs uppercase tracking-wider">Company</h4>
              <ul className="space-y-2 text-slate-400">
                {[
                  { label: 'About HIKERS', sec: 'regions' },
                  { label: 'Limpopo & Gauteng', sec: 'regions' },
                  { label: '24/7 SOS Protection', sec: 'vehicles' },
                  { label: 'Support Desk', sec: 'support' },
                ].map((item) => (
                  <li key={item.label}>
                    <button
                      type="button"
                      onClick={() =>
                        item.sec === 'support'
                          ? window.open('https://wa.me/27765568165', '_blank')
                          : handleLinkAction(item.label, item.sec)
                      }
                      className="hover:text-white text-left transition"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-bold text-amber-400 text-xs uppercase tracking-wider">Legal</h4>
              <ul className="space-y-2 text-slate-400">
                {['Privacy Policy', 'Terms of Service', 'Legal Compliance Statement'].map(
                  (label) => (
                    <li key={label}>
                      <button
                        type="button"
                        onClick={() => handleLinkAction(label)}
                        className="hover:text-white text-left transition"
                      >
                        {label}
                      </button>
                    </li>
                  ),
                )}
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-bold text-amber-400 text-xs uppercase tracking-wider">Policies</h4>
              <ul className="space-y-2 text-slate-400">
                {[
                  'Terms of Service',
                  'Privacy Policy',
                  'Security Policy',
                  'Cancellation & Refund Policy',
                ].map((label, idx) => (
                  <li key={`${label}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => handleLinkAction(label)}
                      className="hover:text-white text-left transition"
                    >
                      {idx === 0 ? 'Terms & Conditions' : label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-bold text-amber-400 text-xs uppercase tracking-wider">Passenger App</h4>
              <ul className="space-y-2 text-slate-400">
                {['Rider (Google Play)', 'Rider (App Store)'].map((label) => (
                  <li key={label}>
                    <button
                      type="button"
                      onClick={() => handleLinkAction(label)}
                      className="hover:text-white text-left transition"
                    >
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Trust & Currency Strip */}
        <div className="border-t border-slate-800/80 pt-6 space-y-4 text-center">
          <p className="text-[11px] font-mono tracking-widest uppercase text-slate-400">
            🇿🇦 PROUDLY BUILT IN SOUTH AFRICA &nbsp; • &nbsp; VERIFIED DRIVERS &nbsp; • &nbsp; 24/7 EMERGENCY SOS PROTECTION
          </p>
          <div className="border-t border-slate-800/80 pt-4 text-xs text-slate-500">
            All transactions are processed in South African Rand (ZAR).
          </div>
          <div className="border-t border-slate-800/80 pt-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <span>© 2026 HIKERS South Africa. All rights reserved.</span>
            <span>WhatsApp Support: 076 556 8165 • Email: support@hikers.co.za</span>
          </div>
        </div>
      </div>

      {activePolicy && POLICY_DETAILS[activePolicy] && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-2xl space-y-3 text-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base">{POLICY_DETAILS[activePolicy].title}</h3>
              <button
                type="button"
                onClick={() => setActivePolicy(null)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {POLICY_DETAILS[activePolicy].body}
            </p>
            <div className="pt-2 flex items-center justify-between text-[11px] text-slate-500 border-t border-slate-100">
              <span>Questions? WhatsApp 076 556 8165</span>
              <button
                type="button"
                onClick={() => setActivePolicy(null)}
                className="px-3 py-1.5 rounded-lg bg-slate-950 text-white font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
};
