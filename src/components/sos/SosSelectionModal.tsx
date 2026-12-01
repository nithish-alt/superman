import React from 'react';
import {
  Ambulance,
  Flame,
  Shield,
  LifeBuoy,
  Phone,
  X,
  CheckCircle2,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import { EmergencyServiceType } from '../../types';
import { SOS_CATEGORIES, UNIFIED_EMERGENCY_NUMBER } from '../../services/sosService';
import { PendingCallTarget } from './DirectCallConfirmModal';

interface SosSelectionModalProps {
  isOpen: boolean;
  selectedService: EmergencyServiceType;
  onClose: () => void;
  onSelectCategory: (service: EmergencyServiceType, proceedToConfirm?: boolean) => void;
  onRequestDirectCall: (target: PendingCallTarget) => void;
}

const iconMap: Record<EmergencyServiceType, typeof Ambulance> = {
  Ambulance,
  'Fire and Rescue': Flame,
  Police: Shield,
  'Disaster Rescue Team': LifeBuoy,
};

export const SosSelectionModal: React.FC<SosSelectionModalProps> = ({
  isOpen,
  selectedService,
  onClose,
  onSelectCategory,
  onRequestDirectCall,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden text-white max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 sm:p-5 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center text-white shadow-lg shadow-red-600/30 shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-black text-white">
                Select Emergency Category
              </h3>
              <p className="text-xs text-slate-400">
                Choose one of the 4 emergency categories for SOS dispatch or place a direct call
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            aria-label="Close emergency category selection"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5 overflow-y-auto flex-1">
          {SOS_CATEGORIES.map((cat) => {
            const Icon = iconMap[cat.type];
            const isActive = selectedService === cat.type;
            const primaryCall = cat.primaryCallOptions[0];

            return (
              <div
                key={cat.type}
                className={`rounded-xl border-2 p-4 flex flex-col justify-between transition-all ${
                  isActive
                    ? `${cat.accentBorder} bg-slate-800/90 shadow-lg`
                    : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${cat.accentBg} ${cat.accentText}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-mono font-bold text-slate-200 bg-slate-900 border border-slate-700 px-2 py-0.5 rounded">
                      Helpline: {cat.helplineDisplay}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-black text-white">
                      {cat.stepNumber}. {cat.categoryTitle}
                    </h4>
                    {isActive && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                  </div>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">{cat.description}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCategory(cat.type, true);
                    }}
                    className="flex-1 py-2.5 sm:py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>Select for SOS</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onRequestDirectCall({
                        number: primaryCall.number,
                        serviceTitle: `${cat.categoryTitle} (${cat.serviceBadge})`,
                        description: primaryCall.description,
                      })
                    }
                    className="py-2.5 sm:py-2 px-3 rounded-lg bg-red-600/20 hover:bg-red-600 border border-red-500/50 text-red-200 hover:text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>{primaryCall.shortLabel}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-4 sm:px-5 py-3.5 bg-slate-950/90 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-slate-400">
            All-in-one India National Emergency Number remains active offline & without GPS.
          </span>
          <button
            type="button"
            onClick={() =>
              onRequestDirectCall({
                number: UNIFIED_EMERGENCY_NUMBER,
                serviceTitle: 'National Unified Emergency Helpline (112)',
                description: 'Police, Fire & Medical unified national emergency response desk',
              })
            }
            className="px-4 py-2.5 sm:py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black flex items-center justify-center gap-2 shadow-lg shadow-red-600/30 border border-red-400 cursor-pointer whitespace-nowrap"
          >
            <Phone className="w-3.5 h-3.5" />
            <span>CALL 112 NOW</span>
          </button>
        </div>
      </div>
    </div>
  );
};
