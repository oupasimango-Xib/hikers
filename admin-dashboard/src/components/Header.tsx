import React, { useState } from 'react';
import { ShieldAlert, Radio, UserCheck, LogOut, Bell, CheckCheck, Menu } from 'lucide-react';

export interface AdminNotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  targetRole: string;
  userName: string;
  userPhone: string;
  subscriptionPlan?: string;
  profilePhotoUrl?: string;
  isRead: boolean;
  createdAt: string;
}

interface HeaderProps {
  onlineDriversCount: number;
  activeTripsCount: number;
  sosAlertsCount: number;
  adminName?: string;
  adminPhone?: string;
  onLogout?: () => void;
  onToggleMobileMenu?: () => void;
  notifications?: AdminNotificationItem[];
  onMarkNotificationRead?: (id: string) => void;
  onMarkAllRead?: () => void;
  onNotificationSelect?: (n: AdminNotificationItem) => void;
}

export const Header: React.FC<HeaderProps> = ({
  onlineDriversCount,
  activeTripsCount,
  sosAlertsCount,
  adminName = 'Safety Ops Lead',
  adminPhone = 'dispatch@hikers.co.za',
  onLogout,
  onToggleMobileMenu,
  notifications = [],
  onMarkNotificationRead,
  onMarkAllRead,
  onNotificationSelect,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <header className="h-16 bg-[#0E1726]/95 backdrop-blur border-b border-[#1E2D44] px-4 sm:px-6 flex items-center justify-between sticky top-0 z-40">
      <div className="flex items-center gap-3">
        {onToggleMobileMenu && (
          <button
            type="button"
            onClick={onToggleMobileMenu}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-2 rounded-lg bg-[#111C2E] hover:bg-slate-800 text-slate-200 border border-[#1E2D44]"
          >
            <Menu className="w-4 h-4" />
          </button>
        )}
        <img src="/logo.png" alt="HIKERS Logo" className="w-9 h-9 object-contain rounded-lg border border-amber-500/30 shadow-sm" />
        <div>
          <h1 className="font-black text-base sm:text-lg text-white tracking-tight flex items-center gap-2">
            HIKERS<span className="text-amber-400">.</span>
            <span className="text-[10px] font-bold uppercase bg-amber-500/15 text-amber-300 px-2 py-0.5 rounded border border-amber-500/30 tracking-wider">
              HQ Dispatch
            </span>
          </h1>
          <p className="hidden sm:block text-[11px] text-slate-400">South African Ride-Hailing Operations</p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        {/* Live system pills */}
        <div className="hidden sm:flex items-center gap-2.5 text-xs">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/25 font-medium">
            <Radio className="w-3.5 h-3.5 text-emerald-400" />
            <span>{onlineDriversCount} Online</span>
          </div>

          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/25 font-medium">
            <UserCheck className="w-3.5 h-3.5 text-indigo-400" />
            <span>{activeTripsCount} Active Trips</span>
          </div>

          {sosAlertsCount > 0 && (
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/40 animate-pulse font-bold">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
              <span>{sosAlertsCount} SOS</span>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            title="Admin Signup Notifications"
            className="relative p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
          >
            <Bell className="w-4 h-4 text-amber-400" />
            {unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-96 max-w-[90vw] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-xs font-black text-white uppercase tracking-wide">
                    Signup &amp; Upload Alerts
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {unreadCount} unread • {notifications.length} total
                  </p>
                </div>
                {unreadCount > 0 && onMarkAllRead && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="text-[11px] text-amber-400 hover:underline flex items-center gap-1 font-semibold"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Mark all read</span>
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-800">
                {notifications.length === 0 ? (
                  <p className="p-4 text-xs text-slate-400 text-center">
                    No signup notifications yet.
                  </p>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        onMarkNotificationRead?.(n.id);
                        onNotificationSelect?.(n);
                        setNotifOpen(false);
                      }}
                      className={`w-full text-left p-3.5 hover:bg-slate-800/70 transition flex items-start gap-3 ${
                        !n.isRead ? 'bg-amber-500/5' : ''
                      }`}
                    >
                      {n.profilePhotoUrl ? (
                        <img
                          src={n.profilePhotoUrl}
                          alt={n.userName}
                          className="w-9 h-9 rounded-lg object-cover border border-slate-700 flex-shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-amber-400 flex-shrink-0">
                          {n.userName.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white truncate">{n.title}</span>
                          <span
                            className={`text-[10px] font-black uppercase px-1.5 py-0.5 rounded ${
                              n.targetRole === 'driver'
                                ? 'bg-blue-500/20 text-blue-300'
                                : 'bg-emerald-500/20 text-emerald-300'
                            }`}
                          >
                            {n.targetRole}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 mt-0.5">{n.message}</p>
                        <p className="text-[10px] text-slate-500 mt-1">
                          {new Date(n.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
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
