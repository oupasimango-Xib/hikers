import React, { useState } from 'react';
import { Navigation, Clock, ArrowRight, Search, MapPin, Ban } from 'lucide-react';

export interface RideMonitorItem {
  id: string;
  passengerName: string;
  driverId?: string;
  driverName?: string;
  originAddress: string;
  destAddress: string;
  originLat?: number;
  originLng?: number;
  destLat?: number;
  destLng?: number;
  fareZar: number;
  vehicleClass: string;
  status: string;
  paymentMethod: string;
  createdAt: string;
}

interface RideMonitorProps {
  rides: RideMonitorItem[];
  onCancelRide?: (id: string, reason: string) => void;
  onLocateRide?: (ride: RideMonitorItem) => void;
}

export const RideMonitor: React.FC<RideMonitorProps> = ({
  rides,
  onCancelRide,
  onLocateRide,
}) => {
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'in_progress' | 'driver_arriving' | 'pending' | 'completed' | 'cancelled'
  >('all');
  const [query, setQuery] = useState('');

  const filteredRides = rides.filter((ride) => {
    if (statusFilter !== 'all' && ride.status !== statusFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      ride.passengerName.toLowerCase().includes(q) ||
      (ride.driverName || '').toLowerCase().includes(q) ||
      ride.originAddress.toLowerCase().includes(q) ||
      ride.destAddress.toLowerCase().includes(q)
    );
  });
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'in_progress':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-blue-500/20 text-blue-400 border border-blue-500/30 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-ping" />
            In Progress
          </span>
        );
      case 'driver_arriving':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30">
            Driver Arriving
          </span>
        );
      case 'matched':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-purple-500/20 text-purple-300 border border-purple-500/30">
            Matched
          </span>
        );
      case 'pending':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-yellow-500/20 text-yellow-300 border border-yellow-500/30 animate-pulse">
            Pending Dispatch
          </span>
        );
      case 'completed':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            Completed
          </span>
        );
      case 'cancelled':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-500/20 text-rose-400 border border-rose-500/30">
            Cancelled
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-700 text-slate-300">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden shadow-xl">
      <div className="p-5 border-b border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-slate-100 text-base flex items-center gap-2">
            <Navigation className="w-5 h-5 text-amber-400" />
            <span>Real-time Trip Dispatch Stream</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">Live monitoring across Limpopo, Johannesburg, Pretoria & National SA</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter route, rider, driver..."
              className="bg-slate-950 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-amber-500 w-48"
            />
          </div>
          <div className="flex flex-wrap bg-slate-800 p-1 rounded-lg border border-slate-700 text-[11px]">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'in_progress', label: 'Active' },
                { id: 'driver_arriving', label: 'Arriving' },
                { id: 'pending', label: 'Pending' },
                { id: 'completed', label: 'Done' },
                { id: 'cancelled', label: 'Cancelled' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setStatusFilter(f.id)}
                className={`px-2.5 py-1 rounded font-semibold ${
                  statusFilter === f.id ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-400 bg-slate-800 px-3 py-1 rounded-lg border border-slate-700 font-mono">
            {filteredRides.length}/{rides.length}
          </span>
        </div>
      </div>

      <div className="divide-y divide-slate-800/70">
        {filteredRides.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-sm">
            No trips match your current filter.
          </div>
        ) : (
          filteredRides.map((ride) => (
            <div key={ride.id} className="p-4 hover:bg-slate-800/30 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex-1 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-slate-400">#{ride.id.slice(0, 8)}</span>
                  {getStatusBadge(ride.status)}
                  <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 bg-slate-800 text-amber-400 rounded border border-slate-700">
                    {ride.vehicleClass}
                  </span>
                </div>

                {/* Pickup and Destination route display */}
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <span className="font-medium truncate max-w-[200px] text-slate-200">{ride.originAddress}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                  <span className="font-medium truncate max-w-[200px] text-slate-200">{ride.destAddress}</span>
                </div>

                <div className="flex items-center gap-4 text-[11px] text-slate-400">
                  <span>Rider: <strong className="text-slate-300">{ride.passengerName}</strong></span>
                  <span>Driver: <strong className="text-slate-300">{ride.driverName || 'Assigning...'}</strong></span>
                  <span className="uppercase font-mono text-slate-500">Pay: {ride.paymentMethod}</span>
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 sm:border-l sm:border-slate-800 sm:pl-6">
                <div className="text-left sm:text-right">
                  <p className="text-lg font-bold text-amber-400 font-mono">
                    R{Number(ride.fareZar).toFixed(2)}
                  </p>
                  <p className="text-[11px] text-slate-500 flex items-center sm:justify-end gap-1 mt-0.5">
                    <Clock className="w-3 h-3" />
                    <span>{new Date(ride.createdAt).toLocaleTimeString()}</span>
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {onLocateRide &&
                    typeof ride.originLat === 'number' &&
                    typeof ride.originLng === 'number' && (
                      <button
                        type="button"
                        onClick={() => onLocateRide(ride)}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700 text-[11px] font-semibold flex items-center gap-1"
                      >
                        <MapPin className="w-3 h-3" />
                        <span>Map</span>
                      </button>
                    )}
                  {onCancelRide && !['completed', 'cancelled'].includes(ride.status) && (
                    <button
                      type="button"
                      onClick={() => onCancelRide(ride.id, 'Cancelled by HQ Dispatch Admin')}
                      className="px-2.5 py-1 rounded-lg bg-rose-600/20 hover:bg-rose-600/40 text-rose-300 border border-rose-500/30 text-[11px] font-semibold flex items-center gap-1"
                    >
                      <Ban className="w-3 h-3" />
                      <span>Cancel</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
