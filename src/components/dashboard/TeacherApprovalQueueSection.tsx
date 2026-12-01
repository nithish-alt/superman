import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Users,
  CheckCircle2,
  Check,
  X,
  MapPin,
  Mail,
  Phone,
  Ban,
  RotateCcw,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { mapFirebaseAuthError } from '../../services/firebaseAuthService';

export const TeacherApprovalQueueSection: React.FC = () => {
  const {
    userRole,
    chairmanRoster,
    approveTeacherRequest,
    rejectTeacherRequest,
    revokeTeacherAccess,
  } = useApp();

  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (userRole !== 'CHAIRMAN') return null;

  const pendingTeachers = chairmanRoster.filter((r) => r.status === 'PENDING');
  const processedTeachers = chairmanRoster.filter((r) => r.status !== 'PENDING');

  const handleAction = async (
    uid: string,
    fn: (id: string) => Promise<void>
  ) => {
    setBusyUid(uid);
    setActionError(null);
    try {
      await fn(uid);
    } catch (error) {
      setActionError(mapFirebaseAuthError(error));
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              Teacher Registration Approvals & Roster
            </h3>
            <p className="text-xs text-slate-400">
              Approve, decline, or revoke faculty access to your school emergency cadastre in Cloud Firestore.
            </p>
          </div>
        </div>

        <span className="text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2.5 py-1 rounded-full self-start sm:self-auto">
          {pendingTeachers.length} Pending Authorization
        </span>
      </div>

      {actionError && (
        <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/50 text-xs text-red-200 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Pending Queue List */}
      {pendingTeachers.length === 0 ? (
        <div className="p-6 bg-slate-950/60 border border-slate-800 rounded-xl text-center space-y-1">
          <CheckCircle2 className="w-6 h-6 text-emerald-400 mx-auto" />
          <div className="text-xs font-bold text-white">All Teacher Requests Handled</div>
          <p className="text-[11px] text-slate-400">
            No pending teacher registration requests at this time. Verified teachers joining with your School Code will appear here live.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {pendingTeachers.map((req) => (
            <div
              key={req.uid}
              className="p-4 bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-white text-sm">{req.fullName}</span>
                  <span className="text-[10px] font-mono bg-blue-500/20 text-blue-300 border border-blue-500/30 px-2 py-0.5 rounded font-bold">
                    Code: {req.schoolCode}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                  {req.email && (
                    <span className="flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5 text-slate-500" />
                      <span>{req.email}</span>
                    </span>
                  )}
                  {req.mobile && (
                    <span className="flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-slate-500" />
                      <span>{req.mobile}</span>
                    </span>
                  )}
                  {req.assignedLocation && (
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-amber-400" />
                      <span>{req.assignedLocation}</span>
                    </span>
                  )}
                  {(req.subject || req.designation) && (
                    <span className="text-slate-300">
                      Role: <strong>{req.subject || req.designation}</strong>
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full md:w-auto shrink-0">
                <button
                  type="button"
                  disabled={busyUid === req.uid}
                  onClick={() => void handleAction(req.uid, approveTeacherRequest)}
                  className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/20 transition-all active:scale-95 disabled:opacity-60 cursor-pointer"
                >
                  {busyUid === req.uid ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  <span>Approve Access</span>
                </button>

                <button
                  type="button"
                  disabled={busyUid === req.uid}
                  onClick={() => void handleAction(req.uid, rejectTeacherRequest)}
                  className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 px-3 py-2 bg-slate-800 hover:bg-red-950 hover:text-red-300 text-slate-400 border border-slate-700 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>Decline</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Institutional Teacher Roster (Approved / Declined / Revoked) */}
      {processedTeachers.length > 0 && (
        <div className="pt-2">
          <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider mb-2">
            Institutional Faculty Roster ({processedTeachers.length})
          </div>
          <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-xl bg-slate-950/40 max-h-56 overflow-y-auto">
            {processedTeachers.map((r) => (
              <div key={r.uid} className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <span className="font-semibold text-white">{r.fullName}</span>
                  {r.email && <span className="text-[11px] text-slate-400 ml-2 break-all">({r.email})</span>}
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded font-mono ${
                      r.status === 'APPROVED'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-red-500/20 text-red-300 border border-red-500/30'
                    }`}
                  >
                    {r.status}
                  </span>

                  {r.status === 'APPROVED' ? (
                    <button
                      type="button"
                      disabled={busyUid === r.uid}
                      onClick={() => void handleAction(r.uid, revokeTeacherAccess)}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-red-950/70 text-slate-300 hover:text-red-300 border border-slate-700 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      title="Revoke teacher access"
                    >
                      <Ban className="w-3 h-3" />
                      <span>Revoke</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyUid === r.uid}
                      onClick={() => void handleAction(r.uid, approveTeacherRequest)}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-emerald-950/70 text-slate-300 hover:text-emerald-300 border border-slate-700 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      title="Re-approve teacher access"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Approve</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
