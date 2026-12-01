import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Flame,
  Info,
  MapPin,
  ShieldAlert,
  X,
} from 'lucide-react';

export interface FireReportDraftPreview {
  floor: string;
  location: string;
  description: string;
  createdAtPreview: string;
}

interface FireReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  schoolName?: string;
  schoolCode?: string;
  teacherName?: string;
}

const FLOOR_PRESETS = [
  'Ground Floor',
  'First Floor',
  'Second Floor',
  'Third Floor',
  'Other / Custom',
] as const;

const LOCATION_PRESETS = [
  'Classroom',
  'Laboratory',
  'Library',
  'Corridor',
  'Staircase',
  'Office',
  'Other / Custom',
] as const;

type FloorPreset = (typeof FLOOR_PRESETS)[number];
type LocationPreset = (typeof LOCATION_PRESETS)[number];
type ModalStep = 'FORM' | 'CONFIRM' | 'PREVIEW_COMPLETE';

const MAX_DESCRIPTION_LENGTH = 500;

export const FireReportModal: React.FC<FireReportModalProps> = ({
  isOpen,
  onClose,
  schoolName,
  schoolCode,
  teacherName,
}) => {
  const [step, setStep] = useState<ModalStep>('FORM');
  const [selectedFloor, setSelectedFloor] = useState<FloorPreset | ''>('');
  const [customFloor, setCustomFloor] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<LocationPreset | ''>('');
  const [exactLocationDetail, setExactLocationDetail] = useState('');
  const [description, setDescription] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [previewSummary, setPreviewSummary] = useState<FireReportDraftPreview | null>(null);

  const submitLockRef = useRef(false);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  // Reset form state cleanly whenever modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setStep('FORM');
      setSelectedFloor('');
      setCustomFloor('');
      setSelectedLocation('');
      setExactLocationDetail('');
      setDescription('');
      setValidationError(null);
      setIsSubmitting(false);
      setPreviewSummary(null);
      submitLockRef.current = false;
      window.setTimeout(() => {
        closeBtnRef.current?.focus();
      }, 20);
    }
  }, [isOpen]);

  // Keyboard Escape support
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const resolvedFloor =
    selectedFloor === 'Other / Custom' ? customFloor.trim() : selectedFloor;

  const resolvedLocation = (() => {
    if (!selectedLocation) return '';
    const detail = exactLocationDetail.trim();
    if (selectedLocation === 'Other / Custom') {
      return detail;
    }
    return detail ? `${selectedLocation} — ${detail}` : selectedLocation;
  })();

  const locationPlaceholder = (() => {
    switch (selectedLocation) {
      case 'Classroom':
        return 'e.g., Room 204 / Class 10-B';
      case 'Laboratory':
        return 'e.g., Chemistry Lab / Computer Lab';
      case 'Library':
        return 'e.g., Reading Hall / North Archive';
      case 'Corridor':
        return 'e.g., East Wing Main Corridor';
      case 'Staircase':
        return 'e.g., South Exit Stairwell';
      case 'Office':
        return 'e.g., Staff Room / Principal Office';
      case 'Other / Custom':
        return 'Enter exact school location (required)';
      default:
        return 'Enter room number or exact area';
    }
  })();

  const handleProceedToConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || isSubmitting) return;

    if (!selectedFloor) {
      setValidationError('Please select the affected floor before continuing.');
      return;
    }
    if (selectedFloor === 'Other / Custom' && !customFloor.trim()) {
      setValidationError('Please enter the custom floor name or level.');
      return;
    }
    if (!selectedLocation) {
      setValidationError('Please select the affected classroom or school location.');
      return;
    }
    if (selectedLocation === 'Other / Custom' && !exactLocationDetail.trim()) {
      setValidationError('Please enter the exact location when "Other / Custom" is selected.');
      return;
    }
    if (description.length > MAX_DESCRIPTION_LENGTH) {
      setValidationError(`Additional information cannot exceed ${MAX_DESCRIPTION_LENGTH} characters.`);
      return;
    }

    setValidationError(null);
    setStep('CONFIRM');
  };

  const handleConfirmPreviewSubmit = () => {
    if (submitLockRef.current || isSubmitting) return;
    submitLockRef.current = true;
    setIsSubmitting(true);

    const summary: FireReportDraftPreview = {
      floor: resolvedFloor,
      location: resolvedLocation,
      description: description.trim(),
      createdAtPreview: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    };

    // UI-only preview confirmation (no Firestore write, no notification delivery)
    setPreviewSummary(summary);
    setStep('PREVIEW_COMPLETE');
    setIsSubmitting(false);
  };

  const remainingChars = MAX_DESCRIPTION_LENGTH - description.length;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fire-report-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div className="bg-slate-900 border border-red-500/40 rounded-2xl w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl">
        {/* Modal Header */}
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-800 bg-slate-900 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-red-600/20 border border-red-500/50 flex items-center justify-center text-red-400 shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="fire-report-modal-title"
                className="text-sm sm:text-base font-black text-white leading-tight truncate"
              >
                Fire Emergency Report
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {schoolName ? `${schoolName}${schoolCode ? ` · ${schoolCode}` : ''}` : 'Teacher Incident Reporting Interface'}
              </p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close fire report modal"
            className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Honest UI-Only Backend Boundary Notice */}
          <div className="p-3 rounded-xl bg-amber-950/35 border border-amber-500/35 text-xs text-amber-200 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5 leading-relaxed">
              <div className="font-bold text-amber-100">UI Preview Only (Phase 2A)</div>
              <p className="text-[11px] text-amber-200/90">
                This reporting interface is not yet connected to the Firebase backend or emergency notification delivery. Submitting confirms the form UI locally only.
              </p>
            </div>
          </div>

          {step === 'FORM' && (
            <form id="fire-report-form" onSubmit={handleProceedToConfirm} className="space-y-4">
              {/* A. Affected Floor */}
              <fieldset className="space-y-2">
                <legend className="text-xs font-bold text-white flex items-center gap-1.5">
                  <span>A. Affected Floor</span>
                  <span className="text-red-400" aria-hidden="true">*</span>
                </legend>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Affected Floor">
                  {FLOOR_PRESETS.map((floorOption) => {
                    const isSelected = selectedFloor === floorOption;
                    return (
                      <button
                        key={floorOption}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => {
                          setSelectedFloor(floorOption);
                          setValidationError(null);
                        }}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 cursor-pointer ${
                          isSelected
                            ? 'bg-red-600 border-red-400 text-white shadow-sm'
                            : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-200'
                        } ${floorOption === 'Other / Custom' ? 'col-span-2 sm:col-span-2' : ''}`}
                      >
                        {floorOption}
                      </button>
                    );
                  })}
                </div>

                {selectedFloor === 'Other / Custom' && (
                  <div className="pt-1">
                    <label
                      htmlFor="fire-custom-floor"
                      className="block text-[11px] font-semibold text-slate-300 mb-1"
                    >
                      Custom Floor / Level <span className="text-red-400">*</span>
                    </label>
                    <input
                      id="fire-custom-floor"
                      type="text"
                      maxLength={60}
                      value={customFloor}
                      onChange={(e) => {
                        setCustomFloor(e.target.value);
                        setValidationError(null);
                      }}
                      placeholder="e.g., Basement, Fourth Floor, Terrace"
                      className="w-full min-h-[44px] bg-slate-950 border border-slate-700 focus:border-red-500 rounded-xl px-3.5 py-2.5 text-sm sm:text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-red-500"
                    />
                  </div>
                )}
              </fieldset>

              {/* B. Affected Classroom / Location */}
              <fieldset className="space-y-2">
                <legend className="text-xs font-bold text-white flex items-center gap-1.5">
                  <span>B. Affected Classroom / Location</span>
                  <span className="text-red-400" aria-hidden="true">*</span>
                </legend>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Affected Classroom or Location">
                  {LOCATION_PRESETS.map((locOption) => {
                    const isSelected = selectedLocation === locOption;
                    return (
                      <button
                        key={locOption}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => {
                          setSelectedLocation(locOption);
                          setValidationError(null);
                        }}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 cursor-pointer ${
                          isSelected
                            ? 'bg-red-600 border-red-400 text-white shadow-sm'
                            : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-200'
                        } ${locOption === 'Other / Custom' ? 'col-span-2 sm:col-span-3' : ''}`}
                      >
                        {locOption}
                      </button>
                    );
                  })}
                </div>

                <div className="pt-1">
                  <label
                    htmlFor="fire-exact-location"
                    className="block text-[11px] font-semibold text-slate-300 mb-1"
                  >
                    Exact Classroom / Location Name{' '}
                    {selectedLocation === 'Other / Custom' ? (
                      <span className="text-red-400">* (Required)</span>
                    ) : (
                      <span className="text-slate-400">(Optional detail)</span>
                    )}
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="fire-exact-location"
                      type="text"
                      maxLength={100}
                      value={exactLocationDetail}
                      onChange={(e) => {
                        setExactLocationDetail(e.target.value);
                        setValidationError(null);
                      }}
                      placeholder={locationPlaceholder}
                      className="w-full min-h-[44px] bg-slate-950 border border-slate-700 focus:border-red-500 rounded-xl pl-9 pr-3.5 py-2.5 text-sm sm:text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-red-500"
                    />
                  </div>
                </div>
              </fieldset>

              {/* C. Additional Information */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="fire-additional-info"
                    className="text-xs font-bold text-white"
                  >
                    C. Additional Information <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <span
                    className={`text-[11px] font-mono tabular-nums ${
                      remainingChars < 50 ? 'text-amber-400' : 'text-slate-400'
                    }`}
                  >
                    {description.length} / {MAX_DESCRIPTION_LENGTH}
                  </span>
                </div>
                <textarea
                  id="fire-additional-info"
                  rows={3}
                  maxLength={MAX_DESCRIPTION_LENGTH}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value.slice(0, MAX_DESCRIPTION_LENGTH));
                    setValidationError(null);
                  }}
                  placeholder="Smoke observed near electrical panel, visibility low, students evacuating via north exit..."
                  className="w-full bg-slate-950 border border-slate-700 focus:border-red-500 rounded-xl p-3 text-sm sm:text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-red-500 resize-y"
                />
              </div>

              {validationError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-950/60 border border-red-500/50 text-xs text-red-200 flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{validationError}</span>
                </div>
              )}
            </form>
          )}

          {step === 'CONFIRM' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/45 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-red-300 uppercase tracking-wider">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>Confirm Fire Emergency Details</span>
                </div>

                <dl className="space-y-2.5 text-xs">
                  <div className="flex flex-col sm:flex-row sm:justify-between gap-0.5 border-b border-red-500/20 pb-2">
                    <dt className="text-slate-400">Reporting Teacher</dt>
                    <dd className="font-semibold text-white">{teacherName || 'Teacher Account'}</dd>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:justify-between gap-0.5 border-b border-red-500/20 pb-2">
                    <dt className="text-slate-400">Affected Floor</dt>
                    <dd className="font-bold text-white">{resolvedFloor}</dd>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:justify-between gap-0.5 border-b border-red-500/20 pb-2">
                    <dt className="text-slate-400">Classroom / Location</dt>
                    <dd className="font-bold text-white">{resolvedLocation}</dd>
                  </div>
                  <div className="space-y-1">
                    <dt className="text-slate-400">Additional Information</dt>
                    <dd className="text-slate-200 bg-slate-950/70 border border-slate-800 rounded-lg p-2.5">
                      {description.trim() ? description.trim() : 'No additional description provided.'}
                    </dd>
                  </div>
                </dl>
              </div>

              <p className="text-[11px] text-slate-300 leading-relaxed">
                Confirming will validate this report in UI preview mode only. No Firestore document will be written and no live alerts will be dispatched in Phase 2A.
              </p>
            </div>
          )}

          {step === 'PREVIEW_COMPLETE' && previewSummary && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-700 space-y-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-amber-400 shrink-0" />
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      UI Preview Confirmed — Not Sent
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Captured locally at {previewSummary.createdAtPreview} · Backend delivery disabled in Phase 2A
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800 space-y-1.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Floor:</span>
                    <span className="font-semibold text-white text-right">{previewSummary.floor}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Location:</span>
                    <span className="font-semibold text-white text-right">{previewSummary.location}</span>
                  </div>
                  {previewSummary.description && (
                    <div className="pt-1">
                      <span className="text-slate-400 block mb-1">Description:</span>
                      <p className="text-slate-200 bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                        {previewSummary.description}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer Actions */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-slate-800 bg-slate-900/95 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 shrink-0">
          {step === 'FORM' && (
            <>
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="fire-report-form"
                disabled={isSubmitting}
                className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black tracking-wide flex items-center justify-center gap-2 shadow-lg shadow-red-600/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 disabled:opacity-50 cursor-pointer"
              >
                <Flame className="w-4 h-4 shrink-0" />
                <span>REPORT FIRE EMERGENCY</span>
              </button>
            </>
          )}

          {step === 'CONFIRM' && (
            <>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setStep('FORM')}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 disabled:opacity-50 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Edit Details</span>
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleConfirmPreviewSubmit}
                className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black tracking-wide flex items-center justify-center gap-2 shadow-lg shadow-red-600/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 disabled:opacity-50 cursor-pointer"
              >
                <Flame className="w-4 h-4 shrink-0" />
                <span>CONFIRM FIRE REPORT</span>
              </button>
            </>
          )}

          {step === 'PREVIEW_COMPLETE' && (
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 cursor-pointer"
            >
              Close Preview
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
