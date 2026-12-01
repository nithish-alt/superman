import React from 'react';
import { ShieldAlert, MapPin, Send, X, Building2, Compass, CheckCircle2, Phone } from 'lucide-react';
import { EmergencyServiceType, UserRole } from '../../types';
import { ResolvedSchoolDetails, getSOSCategoryConfig, UNIFIED_EMERGENCY_NUMBER } from '../../services/sosService';
import { PendingCallTarget } from './DirectCallConfirmModal';

interface SosConfirmationModalProps {
  isOpen: boolean;
  service: EmergencyServiceType;
  emergencyType: string;
  userName: string;
  userRole: UserRole;
  locationText: string;
  coords: { lat: number; lng: number } | null;
  gpsAccuracyMeters?: number;
  message: string;
  additionalInfo?: string;
  schoolDetails: ResolvedSchoolDetails;
  onCancel: () => void;
  onConfirmSubmit: () => void;
  onRequestDirectCall: (target: PendingCallTarget) => void;
}

export const SosConfirmationModal: React.FC<SosConfirmationModalProps> = ({
  isOpen,
  service,
  emergencyType,
  userName,
  userRole,
  locationText,
  coords,
  gpsAccuracyMeters,
  message,
  additionalInfo,
  schoolDetails,
  onCancel,
  onConfirmSubmit,
  onRequestDirectCall,
}) => {
  if (!isOpen) return null;

  const categoryConfig = getSOSCategoryConfig(service);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-lg bg-slate-900 border-2 border-red-500/80 rounded-2xl shadow-2xl overflow-hidden text-white max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 bg-red-950/60 border-b border-red-800/60 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center text-white shadow-lg shadow-red-600/30 shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black text-white">
                Confirm Emergency SOS Dispatch
              </h3>
              <p className="text-[11px] text-red-200">
                Verify school address, location & category before alerting marshals
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-2 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            aria-label="Cancel SOS confirmation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 text-xs overflow-y-auto flex-1">
          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-slate-400">Emergency Category:</span>
              <span className={`font-black ${categoryConfig.accentText}`}>
                {categoryConfig.categoryTitle} ({service})
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-slate-400">Specific Incident:</span>
              <span className="font-semibold text-white">{emergencyType}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-slate-400">Caller:</span>
              <span className="font-semibold text-white">
                {userName} ({userRole})
              </span>
            </div>
          </div>

          {/* Registered School Address Block */}
          <div className="p-3.5 rounded-xl bg-blue-950/30 border border-blue-500/30 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-blue-300">
                <Building2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span>Registered School Address Attached</span>
              </div>
              <span className="font-mono text-[10px] text-blue-200 bg-blue-500/20 px-1.5 py-0.5 rounded">
                {schoolDetails.schoolCode}
              </span>
            </div>
            <div className="font-bold text-white">{schoolDetails.schoolName}</div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              {schoolDetails.formattedAddress}
            </p>
          </div>

          {/* Campus Location & GPS */}
          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
              <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Campus Location & GPS</span>
            </div>
            <div className="text-slate-200 font-medium">{locationText}</div>
            <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
              <Compass className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              {coords ? (
                <span>
                  {coords.lat.toFixed(5)}° N, {coords.lng.toFixed(5)}° E
                  {gpsAccuracyMeters ? ` (±${gpsAccuracyMeters}m)` : ''}
                </span>
              ) : (
                <span>GPS unavailable — campus text location & school address will be sent</span>
              )}
            </div>
          </div>

          {/* Emergency Details */}
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
            <div className="text-[11px] font-bold text-slate-400">Emergency Message</div>
            <p className="text-slate-200 leading-relaxed">{message}</p>
            {additionalInfo && (
              <p className="text-[11px] text-slate-400 pt-1">Note: {additionalInfo}</p>
            )}
          </div>

          <div className="flex items-start gap-2 text-[11px] text-slate-300 bg-emerald-950/25 border border-emerald-500/30 p-3 rounded-xl">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Submitting logs this incident to the live SOS Queue and delivers an instant alert to Chairman Command & Floor Marshals. Need voice call assistance? Use Direct Call separately below.
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onCancel}
              className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs transition-colors cursor-pointer"
            >
              Edit Details
            </button>
            <button
              type="button"
              onClick={() =>
                onRequestDirectCall({
                  number: UNIFIED_EMERGENCY_NUMBER,
                  serviceTitle: 'National Unified Emergency Helpline (112)',
                  description: 'Separate voice call to emergency services (does not replace SOS log)',
                })
              }
              className="py-2.5 px-3.5 rounded-xl bg-slate-800 hover:bg-red-950/60 border border-red-500/50 text-red-300 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Call 112</span>
            </button>
            <button
              type="button"
              onClick={onConfirmSubmit}
              className="flex-1 py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-red-600/30 border border-red-400 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Confirm & Send SOS</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
