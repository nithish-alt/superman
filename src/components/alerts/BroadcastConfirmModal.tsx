import React from 'react';
import {
  Flame,
  Waves,
  Activity,
  Wind,
  ShieldAlert,
  Building2,
  Users,
  X,
  Send,
  Loader2,
} from 'lucide-react';
import {
  EMERGENCY_BROADCAST_TEMPLATES,
  type EmergencyBroadcastCategory,
} from '../../constants/emergencyBroadcasts';

interface BroadcastConfirmModalProps {
  category: EmergencyBroadcastCategory | null;
  institutionName: string;
  schoolCode: string;
  recipientCount: number;
  isSubmitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const BroadcastConfirmModal: React.FC<BroadcastConfirmModalProps> = ({
  category,
  institutionName,
  schoolCode,
  recipientCount,
  isSubmitting,
  onCancel,
  onConfirm,
}) => {
  if (!category) return null;

  const template = EMERGENCY_BROADCAST_TEMPLATES[category];

  const categoryIcon = {
    FIRE: <Flame className="w-5 h-5 text-red-400" />,
    FLOOD: <Waves className="w-5 h-5 text-blue-400" />,
    EARTHQUAKE: <Activity className="w-5 h-5 text-amber-400" />,
    CYCLONE: <Wind className="w-5 h-5 text-cyan-400" />,
  }[category];

  const accentConfirmBtn = {
    FIRE: 'bg-red-600 hover:bg-red-500 border-red-400/50',
    FLOOD: 'bg-blue-600 hover:bg-blue-500 border-blue-400/50',
    EARTHQUAKE: 'bg-amber-600 hover:bg-amber-500 border-amber-400/50',
    CYCLONE: 'bg-cyan-600 hover:bg-cyan-500 border-cyan-400/50',
  }[category];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-broadcast-heading"
    >
      <div className="w-full max-w-xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 max-h-[90dvh] flex flex-col">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-950/70 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-red-600/15 border border-red-500/30 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5 text-red-400" />
            </div>
            <div className="min-w-0">
              <h2
                id="confirm-broadcast-heading"
                className="text-sm font-bold text-white tracking-wide"
              >
                CONFIRM EMERGENCY BROADCAST
              </h2>
              <p className="text-xs text-slate-400">
                Verify institutional emergency notice before transmission
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            className="p-2 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg flex items-center justify-center shrink-0 transition-colors disabled:opacity-50 cursor-pointer"
            aria-label="Close confirmation dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Details */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 space-y-1">
              <div className="text-slate-400 font-medium">Selected Emergency</div>
              <div className="font-bold text-white flex items-center gap-1.5">
                {categoryIcon}
                <span>{template.buttonLabel}</span>
              </div>
            </div>

            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 space-y-1">
              <div className="text-slate-400 font-medium">Recipient</div>
              <div className="font-bold text-white flex items-center gap-1.5">
                <Users className="w-4 h-4 text-slate-400 shrink-0" />
                <span>All Registered Teachers</span>
              </div>
              <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                {recipientCount} verified in Firebase
              </div>
            </div>

            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 space-y-1">
              <div className="text-slate-400 font-medium">Institution</div>
              <div className="font-bold text-white flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="truncate">{institutionName}</span>
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                {schoolCode}
              </div>
            </div>
          </div>

          {/* Predefined Official Message */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
              <span>Official Announcement Preview</span>
              <span className="font-mono font-semibold text-red-400">
                Priority: CRITICAL
              </span>
            </div>
            <h3 className="text-sm font-bold text-white">{template.officialTitle}</h3>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              {template.officialMessage}
            </p>
          </div>

          {recipientCount === 0 && (
            <div className="bg-amber-950/40 border border-amber-500/40 rounded-xl p-3 text-xs text-amber-200 leading-relaxed">
              <strong>0 registered teacher accounts</strong> are currently enrolled in Firebase under{' '}
              <span className="font-mono">{schoolCode}</span>. The emergency announcement record will
              still be stored in Firestore, but 0 teachers will receive live delivery until they enroll.
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-950/70 border-t border-slate-800 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            CANCEL
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onConfirm}
            className={`w-full sm:w-auto min-h-[44px] sm:min-h-0 px-5 py-2.5 text-white border rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer ${accentConfirmBtn}`}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>TRANSMITTING...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>CONFIRM & SEND</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
