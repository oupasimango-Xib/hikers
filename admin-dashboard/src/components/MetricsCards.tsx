import React from 'react';
import { DollarSign, Users, Car, ShieldCheck } from 'lucide-react';

interface MetricsProps {
  totalRevenueZar: number;
  activeRidersCount: number;
  onlineDriversCount: number;
  safetyScorePercent: number;
}

export const MetricsCards: React.FC<MetricsProps> = ({
  totalRevenueZar,
  activeRidersCount,
  onlineDriversCount,
  safetyScorePercent,
}) => {
  const cards = [
    {
      title: 'Gross Platform Bookings',
      value: `R${totalRevenueZar.toLocaleString('en-ZA', { minimumFractionDigits: 2 })}`,
      subtitle: '+18.4% vs last week',
      icon: DollarSign,
      color: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    },
    {
      title: 'Active Fleet Online',
      value: `${onlineDriversCount} Drivers`,
      subtitle: '94% PrDP Verified',
      icon: Car,
      color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
    {
      title: 'Active Riders Today',
      value: `${activeRidersCount} Riders`,
      subtitle: 'Limpopo • JHB • PTA • All SA',
      icon: Users,
      color: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
    },
    {
      title: 'Trip Safety Incident Index',
      value: `${safetyScorePercent}%`,
      subtitle: 'Zero open critical SOS',
      icon: ShieldCheck,
      color: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div
            key={c.title}
            className="p-5 rounded-xl bg-slate-900 border border-slate-800 shadow-lg flex items-center justify-between"
          >
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{c.title}</p>
              <p className="text-2xl font-black text-slate-100 mt-1 font-mono">{c.value}</p>
              <p className="text-xs text-slate-500 mt-1">{c.subtitle}</p>
            </div>
            <div className={`w-12 h-12 rounded-xl border flex items-center justify-center ${c.color}`}>
              <Icon className="w-6 h-6" />
            </div>
          </div>
        );
      })}
    </div>
  );
};
