import React, { useState } from 'react';
import { CheckCircle2, XCircle, FileText, Shield } from 'lucide-react';

export interface DriverApplicant {
  id: string;
  name: string;
  phone: string;
  saIdNumber?: string;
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
}

interface DriverVerificationQueueProps {
  applicants: DriverApplicant[];
  onVerify: (id: string, status: 'verified' | 'rejected') => void;
}

export const DriverVerificationQueue: React.FC<DriverVerificationQueueProps> = ({
  applicants,
  onVerify,
}) => {
  const [filter, setFilter] = useState<'all' | 'submitted' | 'verified' | 'rejected'>('submitted');

  const filtered = applicants.filter((a) => {
    if (filter === 'all') return true;
    return a.verificationStatus === filter;
  });

  return (
    <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden shadow-xl">
      <div className="p-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-slate-100 text-base flex items-center gap-2">
            <Shield className="w-5 h-5 text-amber-400" />
            <span>Driver PrDP Compliance & Onboarding Queue</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Mandatory South African Professional Driving Permit (PrDP) and vehicle vetting
          </p>
        </div>

        {/* Filter Pills */}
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
                    {driver.verificationStatus === 'submitted' ? (
                      <div className="flex items-center justify-end gap-2">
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
                      </div>
                    ) : (
                      <span className="text-slate-500 italic">Completed</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
