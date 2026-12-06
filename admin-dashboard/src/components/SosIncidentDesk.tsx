import React from 'react';
import { ShieldAlert, ExternalLink, Check, AlertOctagon, PhoneCall, MapPin } from 'lucide-react';

export interface SosAlertItem {
  id: string;
  userName: string;
  userPhone: string;
  userRole: string;
  latitude: number;
  longitude: number;
  incidentDetails: string;
  status: 'triggered' | 'dispatched' | 'resolved' | 'false_alarm';
  createdAt: string;
}

interface SosIncidentDeskProps {
  alerts: SosAlertItem[];
  onResolve: (id: string, status: 'dispatched' | 'resolved' | 'false_alarm') => void;
  onLocateOnMap?: (lat: number, lng: number, label: string) => void;
}

export const SosIncidentDesk: React.FC<SosIncidentDeskProps> = ({
  alerts,
  onResolve,
  onLocateOnMap,
}) => {
  return (
    <div className="bg-[#111C2E] rounded-xl border border-[#1E2D44] overflow-hidden shadow-2xl">
      <div className="p-5 border-b border-[#1E2D44] bg-rose-950/20 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-600/20 text-rose-400 border border-rose-500/30 flex items-center justify-center animate-pulse">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-bold text-slate-100 text-base">South Africa Safety & Emergency Dispatch Desk</h3>
            <p className="text-xs text-rose-300">
              Immediate intervention for emergency beacons triggered in-trip
            </p>
          </div>
        </div>

        <span className="text-xs font-bold px-3 py-1 bg-rose-500/20 text-rose-300 rounded-full border border-rose-500/40">
          {alerts.filter((a) => a.status === 'triggered').length} Active Triggers
        </span>
      </div>

      <div className="divide-y divide-slate-800">
        {alerts.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <AlertOctagon className="w-10 h-10 text-emerald-500/30 mx-auto mb-2" />
            <p className="font-semibold text-slate-300">All Clear — No Active SOS Emergencies</p>
            <p className="text-xs text-slate-500 mt-1">
              Safety monitoring active across all routes in South Africa
            </p>
          </div>
        ) : (
          alerts.map((alert) => (
            <div
              key={alert.id}
              className={`p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
                alert.status === 'triggered'
                  ? 'bg-rose-950/10 hover:bg-rose-950/20'
                  : 'hover:bg-slate-800/30 opacity-75'
              }`}
            >
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      alert.status === 'triggered'
                        ? 'bg-rose-600 text-white animate-pulse'
                        : alert.status === 'dispatched'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {alert.status}
                  </span>
                  <span className="text-xs text-slate-400">
                    {new Date(alert.createdAt).toLocaleString()}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-sm">
                  <span className="font-bold text-slate-100">{alert.userName}</span>
                  <span className="text-xs capitalize px-1.5 py-0.5 rounded bg-slate-800 text-amber-400 border border-slate-700">
                    {alert.userRole}
                  </span>
                  <a
                    href={`tel:${alert.userPhone}`}
                    className="text-xs text-blue-400 hover:underline flex items-center gap-1 font-mono"
                  >
                    <PhoneCall className="w-3 h-3" />
                    <span>{alert.userPhone}</span>
                  </a>
                </div>

                <p className="text-xs text-rose-300 font-mono">
                  "{alert.incidentDetails}"
                </p>

                <div className="text-xs text-slate-400 flex items-center gap-2">
                  <span>GPS Coordinates:</span>
                  <a
                    href={`https://maps.google.com/?q=${alert.latitude},${alert.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-amber-400 hover:underline flex items-center gap-1"
                  >
                    <span>{alert.latitude.toFixed(6)}, {alert.longitude.toFixed(6)}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                {onLocateOnMap && (
                  <button
                    type="button"
                    onClick={() =>
                      onLocateOnMap(alert.latitude, alert.longitude, `SOS • ${alert.userName}`)
                    }
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700 font-bold rounded-lg text-xs flex items-center gap-1"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Fleet Map</span>
                  </button>
                )}
                {alert.status === 'triggered' && (
                  <button
                    onClick={() => onResolve(alert.id, 'dispatched')}
                    className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-xs shadow"
                  >
                    Dispatch Armed Response
                  </button>
                )}
                {alert.status !== 'resolved' && (
                  <button
                    onClick={() => onResolve(alert.id, 'resolved')}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-xs flex items-center gap-1 shadow"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Mark Resolved</span>
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
