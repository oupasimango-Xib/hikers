import React, { useState } from 'react';
import { Users, Search, CheckCircle2, AlertTriangle, ShieldBan, ShieldCheck, Eye, X } from 'lucide-react';

export interface PassengerRecord {
  id: string;
  name: string;
  phone: string;
  email?: string;
  saIdNumber?: string;
  status: 'active' | 'pending_verification' | 'suspended';
  photoVerified?: boolean;
  profilePhotoUrl?: string;
  idDocumentPhotoUrl?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  rating?: number;
  createdAt?: string;
}

interface PassengerDirectoryProps {
  passengers: PassengerRecord[];
  onToggleStatus: (id: string, nextStatus: 'active' | 'suspended') => void;
}

export const PassengerDirectory: React.FC<PassengerDirectoryProps> = ({
  passengers,
  onToggleStatus,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'verified' | 'suspended'>('all');
  const [inspected, setInspected] = useState<PassengerRecord | null>(null);

  const isPassengerVerified = (p: PassengerRecord) =>
    Boolean(p.photoVerified && p.idDocumentPhotoUrl);

  const filtered = passengers.filter((p) => {
    const q = query.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.phone.toLowerCase().includes(q) ||
      (p.saIdNumber || '').includes(q);
    if (!matchesSearch) return false;
    if (filter === 'verified') return isPassengerVerified(p);
    if (filter === 'suspended') return p.status === 'suspended';
    return true;
  });

  return (
    <div className="bg-[#111C2E] rounded-xl border border-[#1E2D44] overflow-hidden shadow-xl">
      <div className="p-5 border-b border-[#1E2D44] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-slate-100 text-base flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-300" />
            <span>Registered Passengers &amp; KYC Identity Vault</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Monitor SA ID verification, selfie status, emergency contacts, and account security
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, phone or SA ID..."
              className="bg-[#0B1320] border border-[#1E2D44] rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-amber-500 w-56"
            />
          </div>

          <div className="flex bg-[#0B1320] p-1 rounded-lg border border-[#1E2D44] text-xs">
            {(['all', 'verified', 'suspended'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-3 py-1 font-semibold rounded-md capitalize transition-all ${
                  filter === tab
                    ? 'bg-amber-500 text-[#0B1320] shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab === 'verified' ? 'ID + Selfie OK' : tab}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
            <tr>
              <th className="py-3 px-4">Passenger & Selfie</th>
              <th className="py-3 px-4">SA ID Number</th>
              <th className="py-3 px-4">Verification</th>
              <th className="py-3 px-4">Emergency Contact</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500">
                  No passenger accounts match your current filter.
                </td>
              </tr>
            ) : (
              filtered.map((p) => {
                const suspended = p.status === 'suspended';
                return (
                  <tr key={p.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        {p.profilePhotoUrl ? (
                          <img
                            src={p.profilePhotoUrl}
                            alt={p.name}
                            className="w-9 h-9 rounded-lg object-cover border border-emerald-500/60"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-amber-400">
                            {p.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <p className="font-semibold text-slate-200">{p.name}</p>
                          <p className="text-slate-400 font-mono">{p.phone}</p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-amber-300">
                      {p.saIdNumber || 'Pending KYC'}
                    </td>

                    <td className="py-3.5 px-4">
                      {isPassengerVerified(p) ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                          <CheckCircle2 className="w-3 h-3" /> Selfie + ID Verified
                        </span>
                      ) : p.profilePhotoUrl || p.photoVerified ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          <AlertTriangle className="w-3 h-3" /> Missing SA ID Photo
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                          <AlertTriangle className="w-3 h-3" /> Unverified KYC
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-slate-300">
                      {p.emergencyContactName ? (
                        <div>
                          <p className="font-medium">{p.emergencyContactName}</p>
                          <p className="text-slate-400 font-mono text-[11px]">{p.emergencyContactPhone}</p>
                        </div>
                      ) : (
                        <span className="text-slate-500">Not set</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          suspended
                            ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                            : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setInspected(p)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1 font-semibold"
                        >
                          <Eye className="w-3.5 h-3.5 text-blue-400" />
                          <span>Inspect</span>
                        </button>
                        <button
                          onClick={() => onToggleStatus(p.id, suspended ? 'active' : 'suspended')}
                          className={`px-2.5 py-1.5 rounded-lg font-bold flex items-center gap-1 ${
                            suspended
                              ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                              : 'bg-rose-600/20 hover:bg-rose-600/40 text-rose-300 border border-rose-500/30'
                          }`}
                        >
                          {suspended ? (
                            <>
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>Activate</span>
                            </>
                          ) : (
                            <>
                              <ShieldBan className="w-3.5 h-3.5" />
                              <span>Suspend</span>
                            </>
                          )}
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

      {/* Inspection Modal */}
      {inspected && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h4 className="font-bold text-white text-base">{inspected.name}</h4>
                <p className="text-xs text-slate-400 font-mono">
                  {inspected.phone} • SA ID: {inspected.saIdNumber || 'Pending'}
                </p>
              </div>
              <button
                onClick={() => setInspected(null)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                <p className="text-[11px] font-bold text-slate-400 uppercase">Live Selfie</p>
                {inspected.profilePhotoUrl ? (
                  <img
                    src={inspected.profilePhotoUrl}
                    alt="Selfie"
                    className="w-full h-36 object-cover rounded-lg border border-emerald-500/40"
                  />
                ) : (
                  <div className="h-36 rounded-lg bg-slate-900 flex items-center justify-center text-xs text-slate-500">
                    No Selfie Uploaded
                  </div>
                )}
              </div>
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                <p className="text-[11px] font-bold text-slate-400 uppercase">SA ID Document</p>
                {inspected.idDocumentPhotoUrl ? (
                  <img
                    src={inspected.idDocumentPhotoUrl}
                    alt="ID Doc"
                    className="w-full h-36 object-cover rounded-lg border border-amber-500/40"
                  />
                ) : (
                  <div className="h-36 rounded-lg bg-slate-900 flex items-center justify-center text-xs text-slate-500">
                    No ID Photo Uploaded
                  </div>
                )}
              </div>
            </div>

            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs space-y-1">
              <p className="text-slate-400">
                Email: <span className="text-slate-200">{inspected.email || 'Not provided'}</span>
              </p>
              <p className="text-slate-400">
                Emergency Contact:{' '}
                <span className="text-slate-200">
                  {inspected.emergencyContactName
                    ? `${inspected.emergencyContactName} (${inspected.emergencyContactPhone})`
                    : 'Not configured'}
                </span>
              </p>
              <p className="text-slate-400">
                Rider Safety Score: <span className="text-amber-400 font-bold">{(inspected.rating ?? 5.0).toFixed(2)} ★</span>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
