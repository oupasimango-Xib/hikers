import React, { useState } from 'react';
import { CheckCircle2, XCircle, FileText, Shield, Search, Eye, X, ShieldBan, ShieldCheck } from 'lucide-react';

export interface DriverApplicant {
  id: string;
  name: string;
  phone: string;
  saIdNumber?: string;
  status?: 'active' | 'pending_verification' | 'suspended';
  profilePhotoUrl?: string;
  idDocumentPhotoUrl?: string;
  vehiclePhotoUrl?: string;
  licenseNumber: string;
  prdpNumber: string;
  vehicleMake: string;
  vehicleModel: string;
  vehiclePlate: string;
  vehicleColor: string;
  vehicleClass: string;
  verificationStatus: 'unverified' | 'submitted' | 'verified' | 'rejected';
  submittedAt: string;
  subscriptionPlan?: 'weekly_starter' | 'monthly_pro' | 'fleet_unlimited';
  subscriptionStatus?: 'active' | 'trial' | 'past_due' | 'expired';
  subscriptionFeeZar?: number;
  subscriptionExpiresAt?: string;
  vehiclePlanType?: 'own_car' | 'vehicle_finance' | 'long_term_rental';
  monthlyKmPackage?: number;
}

interface DriverVerificationQueueProps {
  applicants: DriverApplicant[];
  onVerify: (id: string, status: 'verified' | 'rejected') => void;
  onToggleStatus?: (id: string, nextStatus: 'active' | 'suspended') => void;
}

export const DriverVerificationQueue: React.FC<DriverVerificationQueueProps> = ({
  applicants,
  onVerify,
  onToggleStatus,
}) => {
  const [filter, setFilter] = useState<'all' | 'submitted' | 'verified' | 'rejected'>('submitted');
  const [search, setSearch] = useState('');
  const [inspected, setInspected] = useState<DriverApplicant | null>(null);

  const filtered = applicants.filter((a) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      a.name.toLowerCase().includes(q) ||
      a.phone.toLowerCase().includes(q) ||
      a.vehiclePlate.toLowerCase().includes(q) ||
      (a.saIdNumber || '').includes(q);
    if (!matchesSearch) return false;
    if (filter === 'all') return true;
    return a.verificationStatus === filter;
  });

  return (
    <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden shadow-xl">
      <div className="p-5 border-b border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-slate-100 text-base flex items-center gap-2">
            <Shield className="w-5 h-5 text-amber-400" />
            <span>Driver PrDP Compliance & Onboarding Queue</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Inspect uploaded Selfie, SA ID / PrDP, and Vehicle photos before granting dispatch access
          </p>
        </div>

        {/* Search & Filter Pills */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search driver, plate, SA ID..."
              className="bg-slate-950 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-amber-500 w-52"
            />
          </div>

          <div className="flex bg-slate-800 p-1 rounded-lg border border-slate-700 text-xs">
            {(['submitted', 'verified', 'rejected', 'all'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-3 py-1 font-semibold rounded-md capitalize transition-all ${
                  filter === tab
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab === 'submitted' ? 'Pending Review' : tab}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
            <tr>
              <th className="py-3 px-4">Driver Name & Contact</th>
              <th className="py-3 px-4">PrDP & License No</th>
              <th className="py-3 px-4">Vehicle Details</th>
              <th className="py-3 px-4">Class</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Verification Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500">
                  No drivers found for filter "{filter}".
                </td>
              </tr>
            ) : (
              filtered.map((driver) => (
                <tr key={driver.id} className="hover:bg-slate-800/30 transition-colors">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2.5">
                      {driver.profilePhotoUrl && (
                        <img
                          src={driver.profilePhotoUrl}
                          alt={driver.name}
                          className="w-9 h-9 rounded-lg object-cover border border-emerald-500/60"
                        />
                      )}
                      <div>
                        <p className="font-semibold text-slate-200">{driver.name}</p>
                        <p className="text-slate-400 font-mono">{driver.phone}</p>
                        {driver.saIdNumber && (
                          <p className="text-[11px] text-amber-300/90 font-mono mt-0.5">
                            ID: {driver.saIdNumber}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>

                  <td className="py-3.5 px-4 font-mono">
                    <div className="flex items-center gap-1.5 text-amber-400">
                      <FileText className="w-3.5 h-3.5" />
                      <span className="font-semibold">PrDP: {driver.prdpNumber || 'NOT SUBMITTED'}</span>
                    </div>
                    <p className="text-slate-400 mt-0.5">DL: {driver.licenseNumber}</p>
                  </td>

                  <td className="py-3.5 px-4">
                    <p className="text-slate-200 font-medium">
                      {driver.vehicleColor} {driver.vehicleMake} {driver.vehicleModel}
                    </p>
                    <span className="font-mono text-[10px] bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700 text-amber-300">
                      {driver.vehiclePlate}
                    </span>
                  </td>

                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2 py-0.5 rounded uppercase font-bold text-[10px] ${
                        driver.vehicleClass === 'bakkie'
                          ? 'bg-amber-600/20 text-amber-400 border border-amber-600/40'
                          : driver.vehicleClass === 'xl'
                          ? 'bg-blue-600/20 text-blue-400 border border-blue-600/40'
                          : 'bg-emerald-600/20 text-emerald-400 border border-emerald-600/40'
                      }`}
                    >
                      {driver.vehicleClass}
                    </span>
                  </td>

                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        driver.verificationStatus === 'verified'
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : driver.verificationStatus === 'rejected'
                          ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                          : 'bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse'
                      }`}
                    >
                      {driver.verificationStatus}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => setInspected(driver)}
                        className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded font-semibold text-xs flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5 text-blue-400" />
                        <span>Inspect Docs</span>
                      </button>

                      {driver.verificationStatus === 'submitted' ? (
                        <>
                          <button
                            onClick={() => onVerify(driver.id, 'verified')}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-semibold text-xs flex items-center gap-1 shadow"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            onClick={() => onVerify(driver.id, 'rejected')}
                            className="px-2.5 py-1 bg-rose-600/80 hover:bg-rose-600 text-white rounded font-semibold text-xs flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </>
                      ) : (
                        onToggleStatus && (
                          <button
                            onClick={() =>
                              onToggleStatus(
                                driver.id,
                                driver.status === 'suspended' ? 'active' : 'suspended',
                              )
                            }
                            className={`px-2.5 py-1 rounded font-semibold text-xs flex items-center gap-1 ${
                              driver.status === 'suspended'
                                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                : 'bg-rose-600/20 hover:bg-rose-600/40 text-rose-300 border border-rose-500/30'
                            }`}
                          >
                            {driver.status === 'suspended' ? (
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
                        )
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Document & Photo Inspection Modal */}
      {inspected && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h4 className="font-bold text-white text-base">
                  Driver Dossier: {inspected.name}
                </h4>
                <p className="text-xs text-slate-400 font-mono">
                  {inspected.phone} • SA ID: {inspected.saIdNumber || 'N/A'} • Plate: {inspected.vehiclePlate}
                </p>
              </div>
              <button
                onClick={() => setInspected(null)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { label: 'Driver Selfie', url: inspected.profilePhotoUrl },
                { label: 'SA ID / PrDP Card', url: inspected.idDocumentPhotoUrl },
                { label: 'Vehicle & Plate Photo', url: inspected.vehiclePhotoUrl },
              ].map((doc) => (
                <div
                  key={doc.label}
                  className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2"
                >
                  <p className="text-[11px] font-bold text-slate-400 uppercase">{doc.label}</p>
                  {doc.url ? (
                    <img
                      src={doc.url}
                      alt={doc.label}
                      className="w-full h-36 object-cover rounded-lg border border-emerald-500/40"
                    />
                  ) : (
                    <div className="h-36 rounded-lg bg-slate-900 flex items-center justify-center text-xs text-slate-500 text-center px-2">
                      Not Uploaded Yet
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs">
              <div>
                <p className="text-slate-400">Driver License</p>
                <p className="font-mono text-white font-semibold">{inspected.licenseNumber}</p>
              </div>
              <div>
                <p className="text-slate-400">PrDP Permit</p>
                <p className="font-mono text-amber-400 font-semibold">{inspected.prdpNumber}</p>
              </div>
              <div>
                <p className="text-slate-400">Vehicle</p>
                <p className="text-white font-semibold">
                  {inspected.vehicleColor} {inspected.vehicleMake} {inspected.vehicleModel}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Verification Status</p>
                <p className="text-emerald-400 font-bold uppercase">{inspected.verificationStatus}</p>
              </div>
            </div>

            {inspected.verificationStatus !== 'verified' && (
              <div className="flex gap-3 pt-1">
                <button
                  onClick={() => {
                    onVerify(inspected.id, 'verified');
                    setInspected(null);
                  }}
                  className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs"
                >
                  APPROVE FOR DISPATCH
                </button>
                <button
                  onClick={() => {
                    onVerify(inspected.id, 'rejected');
                    setInspected(null);
                  }}
                  className="flex-1 py-2.5 bg-rose-600/20 hover:bg-rose-600/40 text-rose-300 border border-rose-500/40 rounded-xl font-bold text-xs"
                >
                  REJECT APPLICATION
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
