import React from 'react';
import {
  MapPin,
  FileCheck2,
  Navigation,
  ShieldAlert,
  BarChart3,
  Users,
  CreditCard,
  X,
} from 'lucide-react';

export type DashboardTab =
  | 'fleet'
  | 'verification'
  | 'subscriptions'
  | 'passengers'
  | 'rides'
  | 'sos'
  | 'analytics';

interface SidebarProps {
  currentTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  pendingVerificationsCount: number;
  pastDueSubscriptionsCount?: number;
  passengersCount?: number;
  activeSosCount: number;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  pendingVerificationsCount,
  pastDueSubscriptionsCount = 0,
  passengersCount = 0,
  activeSosCount,
  mobileOpen = false,
  onCloseMobile,
}) => {
  const navItems = [
    {
      id: 'fleet' as DashboardTab,
      label: 'Live Fleet Radar',
      icon: MapPin,
      badge: null,
    },
    {
      id: 'verification' as DashboardTab,
      label: 'PrDP Driver Queue',
      icon: FileCheck2,
      badge: pendingVerificationsCount > 0 ? pendingVerificationsCount : null,
      badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    },
    {
      id: 'subscriptions' as DashboardTab,
      label: 'Driver Subscriptions',
      icon: CreditCard,
      badge: pastDueSubscriptionsCount > 0 ? pastDueSubscriptionsCount : null,
      badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
    },
    {
      id: 'passengers' as DashboardTab,
      label: 'Passenger KYC Vault',
      icon: Users,
      badge: passengersCount > 0 ? passengersCount : null,
      badgeColor: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    },
    {
      id: 'rides' as DashboardTab,
      label: 'Trip Dispatch Monitor',
      icon: Navigation,
      badge: null,
    },
    {
      id: 'sos' as DashboardTab,
      label: 'Emergency SOS Desk',
      icon: ShieldAlert,
      badge: activeSosCount > 0 ? activeSosCount : null,
      badgeColor: 'bg-rose-500 text-white animate-pulse',
    },
    {
      id: 'analytics' as DashboardTab,
      label: 'ZAR Revenue & Stats',
      icon: BarChart3,
      badge: null,
    },
  ];

  const sidebarContent = (
    <aside className="w-64 h-full bg-[#0E1726] border-r border-[#1E2D44] flex flex-col justify-between p-4">
      <div className="space-y-1">
        <div className="px-3 mb-3 flex items-center justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Control Center
          </p>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="lg:hidden p-1 rounded bg-[#111C2E] text-slate-300 hover:text-white border border-[#1E2D44]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile?.();
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all border ${
                isActive
                  ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                  : 'border-transparent text-slate-400 hover:text-slate-100 hover:bg-[#111C2E]'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`w-4 h-4 ${isActive ? 'text-amber-400' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </div>
              {item.badge !== null && (
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-full border font-bold ${item.badgeColor}`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="pt-4 border-t border-[#1E2D44]">
        <div className="p-3 bg-[#111C2E] rounded-lg border border-[#1E2D44]">
          <p className="text-xs font-semibold text-slate-200">All South Africa Active</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Limpopo • Johannesburg • Pretoria • All SA</p>
          <div className="mt-2.5 flex items-center gap-2 text-[11px] text-emerald-400 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>PostGIS Cluster Active</span>
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:flex shrink-0">{sidebarContent}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
