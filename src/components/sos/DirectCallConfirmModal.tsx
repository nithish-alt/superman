import React from 'react';
import { PhoneCall, X, MapPin, ShieldAlert, AlertTriangle, ExternalLink } from 'lucide-react';
import { ResolvedSchoolDetails } from '../../services/sosService';

export interface PendingCallTarget {
  number: string;
  serviceTitle: string;
  description: string;
}

interface DirectCallConfirmModalProps {
  target: PendingCallTarget | null;
  schoolDetails: ResolvedSchoolDetails;
  gpsLabel?: string | null;
  onClose: () => void;
  onDialerOpened: (target: PendingCallTarget) => void;
}

export const DirectCallConfirmModal: React.FC<DirectCallConfirmModalProps> = ({
  target,
  schoolDetails,
  gpsLabel,
  onClose,
  onDialerOpened,
}) => {
  if (!target) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-slate-900 border-2 border-red-500/80 rounded-2xl shadow-2xl overflow-hidden text-white max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 bg-red-950/60 border-b border-red-800/60 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center text-white shadow-lg shadow-red-600/30 shrink-0">
              <PhoneCall className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black tracking-tight text-white">
                Confirm Direct Emergency Call
              </h3>
              <p className="text-[11px] text-red-200">
                Requires confirmation before opening device dialer
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            aria-label="Close call confirmation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 text-xs overflow-y-auto flex-1">
          {/* Selected Emergency Number Box */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                {target.serviceTitle}
              </div>
              <div className="text-3xl font-black font-mono text-red-400 mt-0.5">
                {target.number}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">{target.description}</p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-red-500/15 border border-red-500/30 text-red-300 font-mono text-[11px] font-bold shrink-0">
              tel:{target.number}
            </span>
          </div>

          {/* Registered School Address Reference for Caller */}
          <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-blue-300">
              <MapPin className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <span>Share This Address With Emergency Operator</span>
            </div>
            <div className="font-bold text-white">{schoolDetails.schoolName}</div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              {schoolDetails.formattedAddress}
            </p>
            {gpsLabel && (
              <div className="text-[11px] font-mono text-emerald-400 pt-1">
                GPS: {gpsLabel}
              </div>
            )}
          </div>

          {/* Platform & Honest Dialer Handoff Notice */}
          <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/30 flex items-start gap-2 text-[11px] text-amber-200 leading-relaxed">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              On mobile, this opens your phone dialer with <strong>{target.number}</strong>. On desktop, it launches your operating system&apos;s calling app if configured. This does not auto-dial or verify call completion.
            </div>
          </div>

          {/* Separate from SOS Alert Notice */}
          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <ShieldAlert className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>Direct calling is independent of submitting a campus SOS log.</span>
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="sm:flex-1 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <a
              href={`tel:${target.number}`}
              onClick={() => {
                onDialerOpened(target);
              }}
              className="sm:flex-[2] py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-red-600/30 border border-red-400 transition-colors"
            >
              <PhoneCall className="w-4 h-4" />
              <span>Confirm & Open Dialer ({target.number})</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
