import React, { useState } from 'react';
import {
  CreditCard,
  Search,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Car,
  Sparkles,
  X,
} from 'lucide-react';
import { DriverApplicant } from './DriverVerificationQueue';

interface DriverSubscriptionsProps {
  drivers: DriverApplicant[];
  onUpdateSubscription: (
    id: string,
    payload: {
      subscriptionPlan?: 'weekly_starter' | 'monthly_pro' | 'fleet_unlimited';
      subscriptionStatus?: 'active' | 'trial' | 'past_due' | 'expired';
      subscriptionFeeZar?: number;
      extendDays?: number;
      vehiclePlanType?: 'own_car' | 'vehicle_finance' | 'long_term_rental';
      monthlyKmPackage?: number;
    },
  ) => void;
}

const PLAN_LABELS: Record<string, { label: string; defaultFee: number; period: string }> = {
  weekly_starter: { label: 'Starter Weekly', defaultFee: 299, period: '/wk' },
  monthly_pro: { label: 'Pro Monthly', defaultFee: 999, period: '/mo' },
  fleet_unlimited: { label: 'Fleet Unlimited', defaultFee: 1499, period: '/mo' },
};

const VEHICLE_MODE_LABELS: Record<string, string> = {
  own_car: 'Own Car (Zero Commission)',
  vehicle_finance: 'Vehicle Finance (from R3,500/mo)',
  long_term_rental: 'Long-Term Rental',
};

export const DriverSubscriptions: React.FC<DriverSubscriptionsProps> = ({
  drivers,
  onUpdateSubscription,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'past_due' | 'rental'>('all');
  const [editingDriver, setEditingDriver] = useState<DriverApplicant | null>(null);
  const [planChoice, setPlanChoice] = useState<'weekly_starter' | 'monthly_pro' | 'fleet_unlimited'>('monthly_pro');
  const [vehicleChoice, setVehicleChoice] = useState<'own_car' | 'vehicle_finance' | 'long_term_rental'>('own_car');
  const [kmChoice, setKmChoice] = useState<number>(5000);
  const [statusChoice, setStatusChoice] = useState<'active' | 'trial' | 'past_due' | 'expired'>('active');

  const activePaid = drivers.filter(
    (d) => (d.subscriptionStatus || 'active') === 'active',
  );
  const pastDueDrivers = drivers.filter(
    (d) => d.subscriptionStatus === 'past_due' || d.subscriptionStatus === 'expired',
  );
  const rentalOrFinance = drivers.filter(
    (d) => d.vehiclePlanType === 'long_term_rental' || d.vehiclePlanType === 'vehicle_finance',
  );

  const monthlyRecurringZar = drivers.reduce((acc, d) => {
    if (d.subscriptionStatus === 'expired') return acc;
    const plan = d.subscriptionPlan || 'monthly_pro';
    const fee = Number(d.subscriptionFeeZar ?? PLAN_LABELS[plan]?.defaultFee ?? 999);
    return acc + (plan === 'weekly_starter' ? fee * 4 : fee);
  }, 0);

  const filtered = drivers.filter((d) => {
    const q = query.trim().toLowerCase();
    const matchesSearch =
      !q ||
      d.name.toLowerCase().includes(q) ||
      d.phone.toLowerCase().includes(q) ||
      d.vehiclePlate.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (filter === 'active') return (d.subscriptionStatus || 'active') === 'active';
    if (filter === 'past_due') {
      return d.subscriptionStatus === 'past_due' || d.subscriptionStatus === 'expired';
    }
    if (filter === 'rental') {
      return d.vehiclePlanType === 'long_term_rental' || d.vehiclePlanType === 'vehicle_finance';
    }
    return true;
  });

  const openManageModal = (d: DriverApplicant) => {
    setEditingDriver(d);
    setPlanChoice(d.subscriptionPlan || 'monthly_pro');
    setVehicleChoice(d.vehiclePlanType || 'own_car');
    setKmChoice(d.monthlyKmPackage || 5000);
    setStatusChoice(d.subscriptionStatus || 'active');
  };

  const savePlanChanges = () => {
    if (!editingDriver) return;
    const meta = PLAN_LABELS[planChoice] || PLAN_LABELS.monthly_pro;
    onUpdateSubscription(editingDriver.id, {
      subscriptionPlan: planChoice,
      subscriptionFeeZar: meta.defaultFee,
      subscriptionStatus: statusChoice,
      vehiclePlanType: vehicleChoice,
      monthlyKmPackage: vehicleChoice === 'long_term_rental' ? kmChoice : undefined,
      extendDays: statusChoice === 'active' ? (planChoice === 'weekly_starter' ? 7 : 30) : undefined,
    });
    setEditingDriver(null);
  };

  return (
    <div className="space-y-5">
      {/* Pure Subscription KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#111C2E] border border-[#1E2D44]">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Projected Sub MRR</p>
          <p className="text-2xl font-black text-amber-400 font-mono mt-1">
            R{monthlyRecurringZar.toLocaleString('en-ZA')}
          </p>
          <p className="text-[11px] text-emerald-400 mt-1">Pure Subscription • 0% Commission</p>
        </div>
        <div className="p-4 rounded-xl bg-[#111C2E] border border-[#1E2D44]">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Active Plans</p>
          <p className="text-2xl font-black text-emerald-400 font-mono mt-1">{activePaid.length}</p>
          <p className="text-[11px] text-slate-400 mt-1">Drivers keeping 100% of fares</p>
        </div>
        <div className="p-4 rounded-xl bg-[#111C2E] border border-[#1E2D44]">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Past Due / Expiring</p>
          <p className="text-2xl font-black text-rose-400 font-mono mt-1">{pastDueDrivers.length}</p>
          <p className="text-[11px] text-slate-400 mt-1">Follow up for renewal payment</p>
        </div>
        <div className="p-4 rounded-xl bg-[#111C2E] border border-[#1E2D44]">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Rental &amp; Finance</p>
          <p className="text-2xl font-black text-indigo-300 font-mono mt-1">{rentalOrFinance.length}</p>
          <p className="text-[11px] text-slate-400 mt-1">KM packages &amp; ownership path</p>
        </div>
      </div>

      {/* Official Driver Program Catalog (Managed by HQ Ops — Moved from Passenger Web) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-5 rounded-xl bg-[#111C2E] border border-[#1E2D44] space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                Driver Subscription &amp; Finance Catalog
              </p>
              <h4 className="text-sm font-bold text-white mt-0.5">
                Zero-Commission Tiers &amp; Vehicle Ownership Program
              </h4>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              0% Trip Fee
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <div className="p-3 rounded-lg bg-[#0B1320] border border-[#1E2D44]">
              <p className="font-bold text-slate-200">Starter Weekly</p>
              <p className="font-mono font-black text-amber-400 text-sm mt-0.5">R299/wk</p>
              <p className="text-[10px] text-slate-400 mt-0.5">7-day dispatch pass</p>
            </div>
            <div className="p-3 rounded-lg bg-[#0B1320] border border-amber-500/30">
              <p className="font-bold text-slate-200">Pro Monthly</p>
              <p className="font-mono font-black text-amber-400 text-sm mt-0.5">R999/mo</p>
              <p className="text-[10px] text-slate-400 mt-0.5">Full-time drivers</p>
            </div>
            <div className="p-3 rounded-lg bg-[#0B1320] border border-[#1E2D44]">
              <p className="font-bold text-slate-200">Fleet Unlimited</p>
              <p className="font-mono font-black text-amber-400 text-sm mt-0.5">R1,499/mo</p>
              <p className="text-[10px] text-slate-400 mt-0.5">Multi-vehicle partners</p>
            </div>
          </div>
          <div className="p-3 rounded-lg bg-[#0B1320] border border-[#1E2D44] flex items-center justify-between text-xs">
            <div>
              <p className="font-bold text-slate-200">Own Your Own Car — Vehicle Finance Partner Program</p>
              <p className="text-[11px] text-slate-400">Requires SA ID, Driver Licence + PrDP &amp; Proof of Address</p>
            </div>
            <span className="font-mono font-black text-emerald-400 shrink-0 ml-3">from R3,500/mo</span>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[#111C2E] border border-[#1E2D44] space-y-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
              Long-Term Rental KM Packages
            </p>
            <h4 className="text-sm font-bold text-white mt-0.5">
              Active Monthly Kilometre Tiers (Limpopo, Johannesburg &amp; Pretoria)
            </h4>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            {[
              { km: '10,000 km/mo', note: 'High-volume full-time' },
              { km: '8,000 km/mo', note: 'Full-time metro' },
              { km: '6,000 km/mo', note: 'Standard full-time' },
              { km: '5,000 km/mo', note: 'Regular commuter' },
              { km: '4,000 km/mo', note: 'Part-time regular' },
              { km: '3,000 km/mo', note: 'Part-time schedule' },
              { km: '1,500 km/mo', note: 'Weekend / light' },
            ].map((pkg) => (
              <div
                key={pkg.km}
                className="p-2.5 rounded-lg bg-[#0B1320] border border-[#1E2D44]"
              >
                <p className="font-mono font-bold text-slate-100 text-[11px]">{pkg.km}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">{pkg.note}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Main Subscriptions Table */}
      <div className="bg-[#111C2E] rounded-xl border border-[#1E2D44] overflow-hidden shadow-xl">
        <div className="p-5 border-b border-[#1E2D44] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-slate-100 text-base flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-amber-400" />
              <span>Driver Subscription Plans &amp; Vehicle Packages</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Manage Pure-Subscription plans, 0% commission passes, vehicle finance, and monthly KM packages
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search driver or plate..."
                className="bg-[#0B1320] border border-[#1E2D44] rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-amber-500 w-48"
              />
            </div>

            <div className="flex bg-[#0B1320] p-1 rounded-lg border border-[#1E2D44] text-xs">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'active', label: 'Active' },
                  { id: 'past_due', label: 'Past Due' },
                  { id: 'rental', label: 'Rental / Finance' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1 font-semibold rounded-md transition-all ${
                    filter === tab.id
                      ? 'bg-amber-500 text-slate-950 shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Driver</th>
                <th className="py-3 px-4">Subscription Plan</th>
                <th className="py-3 px-4">Vehicle & KM Option</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Renewal / Expiry</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No driver subscriptions match the filter.
                  </td>
                </tr>
              ) : (
                filtered.map((d) => {
                  const planKey = d.subscriptionPlan || 'monthly_pro';
                  const planInfo = PLAN_LABELS[planKey] || PLAN_LABELS.monthly_pro;
                  const fee = Number(d.subscriptionFeeZar ?? planInfo.defaultFee);
                  const subStatus = d.subscriptionStatus || 'active';
                  const vType = d.vehiclePlanType || 'own_car';

                  return (
                    <tr key={d.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          {d.profilePhotoUrl ? (
                            <img
                              src={d.profilePhotoUrl}
                              alt={d.name}
                              className="w-8 h-8 rounded-lg object-cover border border-amber-500/40"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-amber-400">
                              {d.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <p className="font-semibold text-slate-200">{d.name}</p>
                            <p className="text-[11px] text-slate-400 font-mono">
                              {d.vehiclePlate} • {d.phone}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 font-bold text-amber-300">
                          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                          <span>{planInfo.label}</span>
                          <span className="font-mono text-white">
                            R{fee.toFixed(0)}
                            {planInfo.period}
                          </span>
                        </div>
                        <p className="text-[10px] text-emerald-400 font-semibold mt-0.5">
                          0% Commission • Driver keeps 100%
                        </p>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 text-slate-200 font-medium">
                          <Car className="w-3.5 h-3.5 text-blue-400" />
                          <span>{VEHICLE_MODE_LABELS[vType] || vType}</span>
                        </div>
                        {vType === 'long_term_rental' && d.monthlyKmPackage && (
                          <p className="text-[11px] font-mono text-amber-300 mt-0.5">
                            {d.monthlyKmPackage.toLocaleString('en-ZA')} Kms / month
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {subStatus === 'active' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                            <CheckCircle2 className="w-3 h-3" /> Active
                          </span>
                        ) : subStatus === 'trial' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-blue-500/20 text-blue-300 border border-blue-500/30">
                            7-Day Trial
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse">
                            <AlertTriangle className="w-3 h-3" /> {subStatus.replace('_', ' ')}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 font-mono text-slate-300">
                        {d.subscriptionExpiresAt
                          ? new Date(d.subscriptionExpiresAt).toLocaleDateString('en-ZA')
                          : 'Auto-renews'}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() =>
                              onUpdateSubscription(d.id, {
                                subscriptionStatus: 'active',
                                extendDays: planKey === 'weekly_starter' ? 7 : 30,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>{planKey === 'weekly_starter' ? 'Renew +7d' : 'Renew +30d'}</span>
                          </button>
                          <button
                            onClick={() => openManageModal(d)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold"
                          >
                            Manage
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manage Subscription Modal */}
      {editingDriver && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h4 className="font-bold text-white text-base">
                  Manage Subscription: {editingDriver.name}
                </h4>
                <p className="text-xs text-slate-400 font-mono">{editingDriver.vehiclePlate}</p>
              </div>
              <button
                onClick={() => setEditingDriver(null)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 font-semibold mb-1.5">
                  Subscription Tier (Pure Subscription • Keep 100%)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['weekly_starter', 'monthly_pro', 'fleet_unlimited'] as const).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setPlanChoice(tier)}
                      className={`p-2.5 rounded-xl border text-left ${
                        planChoice === tier
                          ? 'bg-amber-500/15 border-amber-500 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      <p className="font-bold">{PLAN_LABELS[tier].label}</p>
                      <p className="font-mono text-amber-400 mt-0.5">
                        R{PLAN_LABELS[tier].defaultFee}
                        {PLAN_LABELS[tier].period}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1.5">
                  Vehicle Ownership / Rental Program
                </label>
                <select
                  value={vehicleChoice}
                  onChange={(e) =>
                    setVehicleChoice(
                      e.target.value as 'own_car' | 'vehicle_finance' | 'long_term_rental',
                    )
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-slate-100"
                >
                  <option value="own_car">Own Car (Driver Vehicle)</option>
                  <option value="vehicle_finance">Vehicle Finance (from R3,500/month)</option>
                  <option value="long_term_rental">Long-Term Rental (KM Package)</option>
                </select>
              </div>

              {vehicleChoice === 'long_term_rental' && (
                <div>
                  <label className="block text-slate-400 font-semibold mb-1.5">
                    Monthly Kilometre Package
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[1500, 3000, 4000, 5000, 6000, 8000, 10000].map((km) => (
                      <button
                        key={km}
                        type="button"
                        onClick={() => setKmChoice(km)}
                        className={`px-2.5 py-1 rounded-lg font-mono font-bold border ${
                          kmChoice === km
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-slate-950 text-slate-300 border-slate-800'
                        }`}
                      >
                        {km.toLocaleString('en-ZA')} km
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-slate-400 font-semibold mb-1.5">Billing Status</label>
                <select
                  value={statusChoice}
                  onChange={(e) =>
                    setStatusChoice(e.target.value as 'active' | 'trial' | 'past_due' | 'expired')
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-slate-100"
                >
                  <option value="active">ACTIVE (Keep 100% / Dispatch Enabled)</option>
                  <option value="trial">TRIAL (7-Day Zero-Commission Trial)</option>
                  <option value="past_due">PAST DUE (Grace Period Notice)</option>
                  <option value="expired">EXPIRED (Dispatch Paused)</option>
                </select>
              </div>
            </div>

            <button
              onClick={savePlanChanges}
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs"
            >
              SAVE SUBSCRIPTION CHANGES
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
