import React from 'react';
import { DollarSign, Users, Car, ShieldCheck, ShieldAlert } from 'lucide-react';

interface MetricsProps {
  totalRevenueZar: number;
  revenueSubtitle?: string;
  activeRidersCount: number;
  verifiedRidersCount?: number;
  onlineDriversCount: number;
  verifiedDriversCount?: number;
  totalDriversCount?: number;
  openSosCount?: number;
  safetyScorePercent: number;
}

export const MetricsCards: React.FC<MetricsProps> = ({
  totalRevenueZar,
  revenueSubtitle,
  activeRidersCount,
  verifiedRidersCount,
  onlineDriversCount,
  verifiedDriversCount,
  totalDriversCount,
  openSosCount = 0,
  safetyScorePercent,
}) => {
  const fleetSubtitle =
    totalDriversCount && totalDriversCount > 0
      ? `${verifiedDriversCount ?? 0}/${totalDriversCount} PrDP Verified`
      : 'SA Fleet Telemetry Active';

  const riderSubtitle =
    verifiedRidersCount !== undefined
      ? `${verifiedRidersCount} Selfie + ID Verified`
      : 'Limpopo • JHB • PTA • All SA';

  const cards = [
    {
      title: 'Gross Platform Bookings',
      value: `R${totalRevenueZar.toLocaleString('en-ZA', { minimumFractionDigits: 2 })}`,
      subtitle: revenueSubtitle || 'Live Trip & Subscription Volume',
      subtitleAlert: false,
      icon: DollarSign,
      color: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
    },
    {
      title: 'Active Fleet Online',
      value: `${onlineDriversCount} Drivers`,
      subtitle: fleetSubtitle,
      subtitleAlert: false,
      icon: Car,
      color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
    },
    {
      title: 'Registered Riders',
      value: `${activeRidersCount} Riders`,
      subtitle: riderSubtitle,
      subtitleAlert: false,
      icon: Users,
      color: 'text-indigo-300 bg-indigo-500/10 border-indigo-500/25',
    },
    {
      title: 'Trip Safety Index',
      value: `${safetyScorePercent.toFixed(1)}%`,
      subtitle:
        openSosCount > 0
          ? `${openSosCount} critical SOS open`
          : 'Zero open critical SOS',
      subtitleAlert: openSosCount > 0,
      icon: openSosCount > 0 ? ShieldAlert : ShieldCheck,
      color:
        openSosCount > 0
          ? 'text-rose-400 bg-rose-500/15 border-rose-500/30 animate-pulse'
          : 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div
            key={c.title}
            className="p-5 rounded-xl bg-[#111C2E] border border-[#1E2D44] shadow-lg flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider truncate">
                {c.title}
              </p>
              <p className="text-2xl font-black text-white mt-1 font-mono">{c.value}</p>
              <p
                className={`text-xs mt-1 truncate ${
                  c.subtitleAlert ? 'text-rose-400 font-bold' : 'text-slate-400'
                }`}
              >
                {c.subtitle}
              </p>
            </div>
            <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${c.color}`}>
              <Icon className="w-5 h-5" />
            </div>
          </div>
        );
      })}
    </div>
  );
};
