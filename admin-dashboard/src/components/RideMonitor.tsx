import React, { useState } from 'react';
import { Navigation, Clock, ArrowRight, Search, MapPin, Ban, Camera, X, MessageSquare, UserCheck } from 'lucide-react';

export interface RideChatAuditItem {
  id: string;
  senderRole: 'passenger' | 'driver';
  senderName: string;
  text: string;
  createdAt: string;
}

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
  driverTipZar?: number;
  pickupPin?: string;
  ridePreferences?: string[];
  counterOffersCount?: number;
  distanceKm?: number;
  vehicleClass: string;
  status: string;
  paymentMethod: string;
  paymentStatus?: string;
  pickupPhotoUrl?: string;
  cancellationReason?: string;
  createdAt: string;
}

interface RideMonitorProps {
  rides: RideMonitorItem[];
  verifiedDrivers?: Array<{ id: string; name: string; vehiclePlate: string }>;
  onCancelRide?: (id: string, reason: string) => void;
  onLocateRide?: (ride: RideMonitorItem) => void;
  onAssignDriver?: (rideId: string, driverId: string) => Promise<void> | void;
  onFetchChat?: (rideId: string) => Promise<RideChatAuditItem[]>;
}

export const RideMonitor: React.FC<RideMonitorProps> = ({
  rides,
  verifiedDrivers = [],
  onCancelRide,
  onLocateRide,
  onAssignDriver,
  onFetchChat,
}) => {
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'in_progress' | 'driver_arriving' | 'pending' | 'completed' | 'cancelled'
  >('all');
  const [query, setQuery] = useState('');
  const [inspectedRide, setInspectedRide] = useState<RideMonitorItem | null>(null);
  const [chatLog, setChatLog] = useState<RideChatAuditItem[]>([]);
  const [loadingChat, setLoadingChat] = useState(false);
  const [selectedDriverByRide, setSelectedDriverByRide] = useState<Record<string, string>>({});

  const openInspector = async (ride: RideMonitorItem) => {
    setInspectedRide(ride);
    setChatLog([]);
    if (onFetchChat) {
      setLoadingChat(true);
      try {
        const msgs = await onFetchChat(ride.id);
        setChatLog(msgs);
      } finally {
        setLoadingChat(false);
      }
    }
  };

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
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
            In Progress
          </span>
        );
      case 'driver_arriving':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500/15 text-amber-300 border border-amber-500/30">
            Driver Arriving
          </span>
        );
      case 'matched':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
            Matched
          </span>
        );
      case 'pending':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500/15 text-amber-300 border border-amber-500/30">
            Pending Dispatch
          </span>
        );
      case 'completed':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            Completed
          </span>
        );
      case 'cancelled':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-500/15 text-rose-300 border border-rose-500/30">
            Cancelled
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-800 text-slate-300 border border-slate-700">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="bg-[#111C2E] rounded-xl border border-[#1E2D44] overflow-hidden shadow-xl">
      <div className="p-5 border-b border-[#1E2D44] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-slate-100 text-base flex items-center gap-2">
            <Navigation className="w-5 h-5 text-amber-400" />
            <span>Real-Time Trip Dispatch Stream</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Live trip telemetry, pickup identification photos, payment channels &amp; dispatch overrides
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter route, rider, driver..."
              className="bg-[#0B1320] border border-[#1E2D44] rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-amber-500 w-48"
            />
          </div>
          <div className="flex flex-wrap bg-[#0B1320] p-1 rounded-lg border border-[#1E2D44] text-[11px]">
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
                className={`px-2.5 py-1 rounded font-semibold transition ${
                  statusFilter === f.id
                    ? 'bg-amber-500 text-[#0B1320]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-300 bg-[#0B1320] px-3 py-1 rounded-lg border border-[#1E2D44] font-mono">
            {filteredRides.length}/{rides.length}
          </span>
        </div>
      </div>

      <div className="divide-y divide-[#1E2D44]/80">
        {filteredRides.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">
            No trips match your current filter.
          </div>
        ) : (
          filteredRides.map((ride) => (
            <div
              key={ride.id}
              className="p-4 hover:bg-[#162338]/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3 flex-1 min-w-0">
                {ride.pickupPhotoUrl && (
                  <button
                    type="button"
                    onClick={() => setInspectedRide(ride)}
                    title="Inspect passenger live pickup photo"
                    className="shrink-0 relative group"
                  >
                    <img
                      src={ride.pickupPhotoUrl}
                      alt={`${ride.passengerName} pickup`}
                      className="w-11 h-11 rounded-xl object-cover border border-emerald-500/50 group-hover:border-amber-400 transition"
                    />
                    <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#0B1320] border border-emerald-500 flex items-center justify-center">
                      <Camera className="w-2.5 h-2.5 text-emerald-400" />
                    </span>
                  </button>
                )}

                <div className="flex-1 space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-400">#{ride.id.slice(0, 8)}</span>
                    {getStatusBadge(ride.status)}
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 bg-[#0B1320] text-amber-400 rounded border border-[#1E2D44]">
                      {ride.vehicleClass}
                    </span>
                    {ride.distanceKm && ride.distanceKm > 0 && (
                      <span className="text-[10px] font-mono text-slate-400">
                        {Number(ride.distanceKm).toFixed(1)} km
                      </span>
                    )}
                    {ride.pickupPhotoUrl && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                        Pickup Photo Verified
                      </span>
                    )}
                  </div>

                  {/* Pickup and Destination route display */}
                  <div className="flex items-center gap-2 text-xs text-slate-300">
                    <span className="font-medium truncate max-w-[220px] text-slate-100">{ride.originAddress}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                    <span className="font-medium truncate max-w-[220px] text-slate-100">{ride.destAddress}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
                    <span>
                      Rider: <strong className="text-slate-200">{ride.passengerName}</strong>
                    </span>
                    <span>
                      Driver: <strong className="text-slate-200">{ride.driverName || 'Assigning...'}</strong>
                    </span>
                    <span className="uppercase font-mono text-slate-400">
                      Pay: {ride.paymentMethod}
                      {ride.paymentStatus ? ` (${ride.paymentStatus})` : ''}
                    </span>
                    {ride.pickupPin && (
                      <span className="font-mono text-amber-400">PIN: {ride.pickupPin}</span>
                    )}
                    {typeof ride.driverTipZar === 'number' && ride.driverTipZar > 0 && (
                      <span className="font-mono text-emerald-400">+R{ride.driverTipZar.toFixed(0)} Tip</span>
                    )}
                    {typeof ride.counterOffersCount === 'number' && ride.counterOffersCount > 0 && (
                      <span className="text-indigo-300 font-semibold">
                        {ride.counterOffersCount} offer{ride.counterOffersCount === 1 ? '' : 's'}
                      </span>
                    )}
                  </div>
                  {ride.ridePreferences && ride.ridePreferences.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {ride.ridePreferences.map((pref) => (
                        <span
                          key={pref}
                          className="px-1.5 py-0.5 rounded bg-[#0B1320] border border-[#1E2D44] text-[10px] text-amber-300 font-medium"
                        >
                          {pref}
                        </span>
                      ))}
                    </div>
                  )}
                  {onAssignDriver &&
                    ride.status === 'pending' &&
                    verifiedDrivers.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <select
                          value={selectedDriverByRide[ride.id] || verifiedDrivers[0].id}
                          onChange={(e) =>
                            setSelectedDriverByRide((prev) => ({
                              ...prev,
                              [ride.id]: e.target.value,
                            }))
                          }
                          className="bg-[#0B1320] border border-[#1E2D44] rounded-lg px-2 py-1 text-[11px] text-slate-200 focus:outline-none focus:border-amber-500"
                        >
                          {verifiedDrivers.map((drv) => (
                            <option key={drv.id} value={drv.id}>
                              {drv.name} ({drv.vehiclePlate})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            onAssignDriver(
                              ride.id,
                              selectedDriverByRide[ride.id] || verifiedDrivers[0].id,
                            )
                          }
                          className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B1320] font-bold text-[11px] flex items-center gap-1"
                        >
                          <UserCheck className="w-3 h-3" />
                          <span>Force Dispatch</span>
                        </button>
                      </div>
                    )}
                  {ride.cancellationReason && (
                    <p className="text-[11px] text-rose-300">
                      Cancellation note: {ride.cancellationReason}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 sm:border-l sm:border-[#1E2D44] sm:pl-6">
                <div className="text-left sm:text-right">
                  <p className="text-lg font-bold text-amber-400 font-mono">
                    R{Number(ride.fareZar).toFixed(2)}
                  </p>
                  <p className="text-[11px] text-slate-400 flex items-center sm:justify-end gap-1 mt-0.5">
                    <Clock className="w-3 h-3" />
                    <span>{new Date(ride.createdAt).toLocaleTimeString()}</span>
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openInspector(ride)}
                    className="px-2.5 py-1 rounded-lg bg-[#0B1320] hover:bg-slate-800 text-emerald-300 border border-[#1E2D44] text-[11px] font-semibold flex items-center gap-1"
                  >
                    {ride.pickupPhotoUrl ? (
                      <Camera className="w-3 h-3" />
                    ) : (
                      <MessageSquare className="w-3 h-3" />
                    )}
                    <span>Inspect</span>
                  </button>
                  {onLocateRide &&
                    typeof ride.originLat === 'number' &&
                    typeof ride.originLng === 'number' && (
                      <button
                        type="button"
                        onClick={() => onLocateRide(ride)}
                        className="px-2.5 py-1 rounded-lg bg-[#0B1320] hover:bg-slate-800 text-indigo-300 border border-[#1E2D44] text-[11px] font-semibold flex items-center gap-1"
                      >
                        <MapPin className="w-3 h-3" />
                        <span>Map</span>
                      </button>
                    )}
                  {onCancelRide && !['completed', 'cancelled'].includes(ride.status) && (
                    <button
                      type="button"
                      onClick={() => onCancelRide(ride.id, 'Cancelled by HQ Dispatch Admin')}
                      className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 text-[11px] font-semibold flex items-center gap-1"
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

      {/* Live Pickup Identification Photo Inspection Modal */}
      {inspectedRide && (
        <div className="fixed inset-0 z-50 bg-[#0B1320]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111C2E] border border-[#1E2D44] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1E2D44] pb-3">
              <div>
                <h4 className="font-bold text-white text-sm">
                  Live Pickup Photo • #{inspectedRide.id.slice(0, 8)}
                </h4>
                <p className="text-xs text-slate-400">
                  Rider: {inspectedRide.passengerName} • Driver: {inspectedRide.driverName || 'Assigning'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedRide(null)}
                className="p-1.5 rounded-lg bg-[#0B1320] text-slate-300 hover:text-white border border-[#1E2D44]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {inspectedRide.pickupPhotoUrl && (
              <img
                src={inspectedRide.pickupPhotoUrl}
                alt="Passenger live pickup verification"
                className="w-full max-h-72 object-cover rounded-xl border border-emerald-500/40"
              />
            )}
            <div className="p-3 rounded-xl bg-[#0B1320] border border-[#1E2D44] text-xs space-y-1 text-slate-300">
              <p>
                <span className="text-slate-500">Pickup:</span> {inspectedRide.originAddress}
              </p>
              <p>
                <span className="text-slate-500">Dropoff:</span> {inspectedRide.destAddress}
              </p>
              <p>
                <span className="text-slate-500">Fare:</span>{' '}
                <span className="font-mono font-bold text-amber-400">
                  R{Number(inspectedRide.fareZar).toFixed(2)}
                </span>
                {inspectedRide.pickupPin && (
                  <span className="ml-3 font-mono text-emerald-400">
                    PIN: {inspectedRide.pickupPin}
                  </span>
                )}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#0B1320] border border-[#1E2D44] space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <MessageSquare className="w-3 h-3 text-amber-400" />
                <span>Ride Chat Safety Audit</span>
              </p>
              {loadingChat ? (
                <p className="text-xs text-slate-500">Loading messages...</p>
              ) : chatLog.length === 0 ? (
                <p className="text-xs text-slate-500">No chat messages logged for this trip.</p>
              ) : (
                <div className="max-h-36 overflow-y-auto space-y-1.5 text-xs">
                  {chatLog.map((m) => (
                    <div key={m.id} className="p-2 rounded-lg bg-[#111C2E] border border-[#1E2D44]">
                      <div className="flex justify-between text-[10px] text-slate-400">
                        <span className="font-bold text-slate-200">
                          {m.senderName} ({m.senderRole})
                        </span>
                        <span>{new Date(m.createdAt).toLocaleTimeString()}</span>
                      </div>
                      <p className="text-slate-300 mt-0.5">{m.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
