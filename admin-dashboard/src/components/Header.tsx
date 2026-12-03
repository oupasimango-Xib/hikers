import React from 'react';
import { ShieldAlert, Radio, UserCheck, LogOut } from 'lucide-react';

interface HeaderProps {
  onlineDriversCount: number;
  activeTripsCount: number;
  sosAlertsCount: number;
  adminName?: string;
  adminPhone?: string;
  onLogout?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onlineDriversCount,
  activeTripsCount,
  sosAlertsCount,
  adminName = 'Safety Ops Lead',
  adminPhone = 'dispatch@hikers.co.za',
  onLogout,
}) => {
  return (
    <header className="h-16 bg-slate-900/80 backdrop-blur border-b border-slate-800 px-6 flex items-center justify-between sticky top-0 z-40">
      <div className="flex items-center gap-3">
        <img src="/logo.png" alt="HIKERS Logo" className="w-9 h-9 object-contain rounded-lg shadow-sm" />
        <div>
          <h1 className="font-bold text-lg text-amber-400 tracking-wide flex items-center gap-2">
            HIKERS <span className="text-xs uppercase bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded border border-amber-500/30">HQ Dispatch</span>
          </h1>
          <p className="text-xs text-slate-400">South African Ride-Hailing Operations</p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        {/* Live system pills */}
        <div className="hidden sm:flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <Radio className="w-3.5 h-3.5 animate-pulse text-emerald-400" />
            <span>{onlineDriversCount} Drivers Online</span>
          </div>

          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
            <UserCheck className="w-3.5 h-3.5 text-blue-400" />
            <span>{activeTripsCount} Active Trips</span>
          </div>

          {sosAlertsCount > 0 && (
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
              <span>{sosAlertsCount} SOS Alerts</span>
            </div>
          )}
        </div>

        <div className="w-px h-6 bg-slate-800" />

        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-xs border border-amber-500/30">
            ZA
          </div>
          <div className="hidden md:block text-left text-xs">
            <p className="font-semibold text-slate-200">{adminName}</p>
            <p className="text-slate-400">{adminPhone}</p>
          </div>
          {onLogout && (
            <button
              onClick={onLogout}
              title="Sign Out"
              className="ml-2 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 border border-slate-700 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
