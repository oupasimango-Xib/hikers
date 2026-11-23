import React from 'react';
import { Navigation, Clock, CheckCircle2, AlertTriangle, ArrowRight } from 'lucide-react';

export interface RideMonitorItem {
  id: string;
  passengerName: string;
  driverName?: string;
  originAddress: string;
  destAddress: string;
  fareZar: number;
  vehicleClass: string;
  status: string;
  paymentMethod: string;
  createdAt: string;
}

interface RideMonitorProps {
  rides: RideMonitorItem[];
}

export const RideMonitor: React.FC<RideMonitorProps> = ({ rides }) => {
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
      <div className="p-5 border-b border-slate-800 flex items-center justify-between">
        <div>
          <h3 className="font-bold text-slate-100 text-base flex items-center gap-2">
            <Navigation className="w-5 h-5 text-amber-400" />
            <span>Real-time Trip Dispatch Stream</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">Live monitoring of customer booking requests & active rides</p>
        </div>
        <span className="text-xs text-slate-400 bg-slate-800 px-3 py-1 rounded-lg border border-slate-700">
          {rides.length} Recent Trips
        </span>
      </div>

      <div className="divide-y divide-slate-800/70">
        {rides.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-sm">
            No active rides in the dispatch queue.
          </div>
        ) : (
          rides.map((ride) => (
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

              <div className="text-right sm:border-l sm:border-slate-800 sm:pl-6">
                <p className="text-lg font-bold text-amber-400 font-mono">
                  R{Number(ride.fareZar).toFixed(2)}
                </p>
                <p className="text-[11px] text-slate-500 flex items-center justify-end gap-1 mt-0.5">
                  <Clock className="w-3 h-3" />
                  <span>{new Date(ride.createdAt).toLocaleTimeString()}</span>
                </p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
