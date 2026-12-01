import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Compass,
  ExternalLink,
  ImagePlus,
  Loader2,
  MapPin,
  Send,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import {
  formatChatDateTime,
  formatMessagingErrorForUser,
  generateClientRequestId,
  validateStudentHeadcount,
  type IncidentHazardType,
} from '../../types/messaging';
import {
  compressImageFileForFirestore,
  requestExplicitBrowserLocation,
  type BrowserGeolocationCaptureResult,
} from '../../services/teacherSafetyFirebaseService';

// ---------------------------------------------------------------------------
// 1. SHARE MY LOCATION MODAL (Explicit Browser Consent Only)
// ---------------------------------------------------------------------------

interface ShareLocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultSector?: string;
  onSendLocation: (params: {
    text: string;
    lat: number;
    lng: number;
    accuracyMeters?: number;
    locationCapturedAtMs: number;
    locationTag?: string;
    clientRequestId?: string;
  }) => Promise<void>;
}

export const ShareLocationModal: React.FC<ShareLocationModalProps> = ({
  isOpen,
  onClose,
  defaultSector,
  onSendLocation,
}) => {
  const [geo, setGeo] = useState<BrowserGeolocationCaptureResult | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [sectorNote, setSectorNote] = useState(defaultSector || '');
  const [note, setNote] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const draftClientRequestIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      if (!draftClientRequestIdRef.current) {
        draftClientRequestIdRef.current = generateClientRequestId('loc');
      }
      if (!sectorNote && defaultSector) {
        setSectorNote(defaultSector);
      }
    } else {
      draftClientRequestIdRef.current = null;
    }
  }, [isOpen, defaultSector, sectorNote]);

  if (!isOpen) return null;

  const handleRequestGps = async () => {
    setIsCapturing(true);
    setErrorMsg(null);
    try {
      const res = await requestExplicitBrowserLocation();
      setGeo(res);
      if (res.consent !== 'GRANTED') {
        setErrorMsg(res.message);
      }
    } finally {
      setIsCapturing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!geo || geo.consent !== 'GRANTED' || geo.lat === undefined || geo.lng === undefined) {
      setErrorMsg('Grant browser GPS location permission first before sharing coordinates.');
      return;
    }
    if (!draftClientRequestIdRef.current) {
      draftClientRequestIdRef.current = generateClientRequestId('loc');
    }
    setIsSending(true);
    setErrorMsg(null);
    try {
      const textBody = note.trim()
        ? `Live GPS check-in shared${sectorNote.trim() ? ` from ${sectorNote.trim()}` : ''}: ${note.trim()}`
        : `Live GPS location shared${sectorNote.trim() ? ` (${sectorNote.trim()})` : ''}.`;
      await onSendLocation({
        text: textBody,
        lat: geo.lat,
        lng: geo.lng,
        accuracyMeters: geo.accuracyMeters,
        locationCapturedAtMs: geo.capturedAtMs || Date.now(),
        locationTag: sectorNote.trim() || undefined,
        clientRequestId: draftClientRequestIdRef.current,
      });
      draftClientRequestIdRef.current = null;
      setNote('');
      onClose();
    } catch (err) {
      setErrorMsg(formatMessagingErrorForUser(err, 'Unable to send GPS location.'));
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#080F1F]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Share My GPS Location"
    >
      <div className="animate-modal-in bg-[#111C31] border border-white/[0.1] rounded-2xl w-full max-w-md max-h-[90dvh] flex flex-col overflow-hidden text-xs shadow-[0_24px_60px_rgba(2,6,23,0.75)]">
        <div className="px-5 py-4 border-b border-white/[0.08] bg-[#17243B] flex items-center justify-between">
          <div className="flex items-center gap-2.5 font-bold text-[#F8FAFC] text-sm">
            <div className="w-8 h-8 rounded-lg bg-[#3478F6]/20 border border-[#3478F6]/45 flex items-center justify-center text-[#3478F6]">
              <Compass className="w-4 h-4" />
            </div>
            <span>Share Real-Time GPS Location</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#94A3B8] hover:text-[#F8FAFC] p-1.5 rounded-lg hover:bg-white/[0.06] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
          <p className="text-[#94A3B8] leading-relaxed">
            Location sharing requires explicit browser geolocation permission. Coordinates are never collected or shared automatically.
          </p>

          <button
            type="button"
            disabled={isCapturing}
            onClick={() => void handleRequestGps()}
            className="w-full py-2.5 px-3.5 rounded-xl bg-[#3478F6]/16 hover:bg-[#3478F6]/25 active:scale-[0.99] border border-[#3478F6]/50 text-[#3478F6] font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-all"
          >
            {isCapturing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Compass className="w-4 h-4" />
            )}
            <span>
              {geo?.consent === 'GRANTED'
                ? 'Refresh Device GPS Coordinates'
                : 'Request Browser GPS Coordinates'}
            </span>
          </button>

          {geo?.consent === 'GRANTED' && geo.lat !== undefined && geo.lng !== undefined && (
            <div className="bg-[#080F1F] border border-[#10B981]/50 rounded-xl p-3.5 space-y-1.5 font-mono text-[11px]">
              <div className="flex items-center justify-between">
                <span className="text-[#10B981] font-bold">GPS READY</span>
                <a
                  href={`https://www.google.com/maps?q=${geo.lat},${geo.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#3478F6] hover:underline inline-flex items-center gap-1"
                >
                  <span>Preview Map</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="text-[#F8FAFC] tabular-nums">
                Lat: {geo.lat.toFixed(6)} · Lng: {geo.lng.toFixed(6)}
              </div>
              <div className="text-[#94A3B8] tabular-nums">
                Accuracy: ±{geo.accuracyMeters ?? '—'}m · Captured{' '}
                {geo.capturedAtMs ? formatChatDateTime(geo.capturedAtMs) : 'now'}
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-[#F8FAFC]/90 mb-1.5">
              Campus Building / Sector Label (Optional)
            </label>
            <input
              type="text"
              maxLength={120}
              value={sectorNote}
              onChange={(e) => setSectorNote(e.target.value)}
              placeholder="e.g. East Playground Assembly Gate"
              className="w-full bg-[#080F1F] border border-white/[0.12] rounded-xl px-3.5 py-2.5 text-base md:text-xs text-[#F8FAFC] placeholder-[#94A3B8]/65 focus:outline-none focus:border-[#3478F6]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#F8FAFC]/90 mb-1.5">
              Context Note (Optional)
            </label>
            <input
              type="text"
              maxLength={240}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Escorting Grade 8 students toward North Exit"
              className="w-full bg-[#080F1F] border border-white/[0.12] rounded-xl px-3.5 py-2.5 text-base md:text-xs text-[#F8FAFC] placeholder-[#94A3B8]/65 focus:outline-none focus:border-[#3478F6]"
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#F04452]/15 border border-[#F04452]/50 text-red-100 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#F04452] shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-[#17243B] border border-white/[0.1] text-[#94A3B8] hover:text-[#F8FAFC] font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSending || geo?.consent !== 'GRANTED'}
              className="px-4 py-2 rounded-xl bg-[#3478F6] hover:bg-blue-500 active:scale-[0.98] disabled:opacity-45 text-white font-bold flex items-center gap-1.5 cursor-pointer transition-all"
            >
              {isSending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>Share Location</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. REPORT AN INCIDENT MODAL
// ---------------------------------------------------------------------------

interface ReportIncidentModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultSector?: string;
  onSendIncident: (params: {
    incidentType: IncidentHazardType;
    text: string;
    affectedBuilding?: string;
    affectedFloor?: string;
    attachmentName?: string;
    attachmentMimeType?: string;
    attachmentSizeBytes?: number;
    attachmentDataUrl?: string;
    clientRequestId?: string;
  }) => Promise<void>;
}

const INCIDENT_TYPE_OPTIONS: Array<{ value: IncidentHazardType; label: string }> = [
  { value: 'FIRE', label: 'Fire / Smoke' },
  { value: 'FLOODING', label: 'Flooding / Water Rising' },
  { value: 'EARTHQUAKE_DAMAGE', label: 'Earthquake Structural Damage' },
  { value: 'BLOCKED_ROUTE', label: 'Blocked Evacuation Route / Exit' },
  { value: 'INJURED_PERSONS', label: 'Injured Persons Requiring Triage' },
  { value: 'OTHER_HAZARD', label: 'Other Hazard / Infrastructure Failure' },
];

export const ReportIncidentModal: React.FC<ReportIncidentModalProps> = ({
  isOpen,
  onClose,
  defaultSector,
  onSendIncident,
}) => {
  const [incidentType, setIncidentType] = useState<IncidentHazardType>('BLOCKED_ROUTE');
  const [building, setBuilding] = useState(defaultSector || '');
  const [floor, setFloor] = useState('');
  const [description, setDescription] = useState('');
  const [photoMeta, setPhotoMeta] = useState<{
    name: string;
    mimeType: string;
    sizeBytes: number;
    dataUrl?: string;
    note?: string;
  } | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const draftClientRequestIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      if (!draftClientRequestIdRef.current) {
        draftClientRequestIdRef.current = generateClientRequestId('inc');
      }
      if (!building && defaultSector) {
        setBuilding(defaultSector);
      }
    } else {
      draftClientRequestIdRef.current = null;
    }
  }, [isOpen, defaultSector, building]);

  if (!isOpen) return null;

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFileForFirestore(file);
      setPhotoMeta({
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        dataUrl: compressed.dataUrl,
        note: compressed.note,
      });
    } catch {
      setErrorMsg('Unable to read the selected photo preview.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      setErrorMsg('Describe the hazard or incident before submitting.');
      return;
    }
    if (!draftClientRequestIdRef.current) {
      draftClientRequestIdRef.current = generateClientRequestId('inc');
    }
    setIsSending(true);
    setErrorMsg(null);
    try {
      await onSendIncident({
        incidentType,
        text: description.trim(),
        affectedBuilding: building.trim() || undefined,
        affectedFloor: floor.trim() || undefined,
        attachmentName: photoMeta?.name,
        attachmentMimeType: photoMeta?.mimeType,
        attachmentSizeBytes: photoMeta?.sizeBytes,
        attachmentDataUrl: photoMeta?.dataUrl,
        clientRequestId: draftClientRequestIdRef.current,
      });
      draftClientRequestIdRef.current = null;
      setDescription('');
      setPhotoMeta(null);
      onClose();
    } catch (err) {
      setErrorMsg(formatMessagingErrorForUser(err, 'Unable to transmit incident report.'));
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#080F1F]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Report Campus Hazard or Incident"
    >
      <div className="animate-modal-in bg-[#111C31] border border-white/[0.1] rounded-2xl w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden text-xs shadow-[0_24px_60px_rgba(2,6,23,0.75)]">
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/[0.08] bg-[#17243B] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 font-bold text-[#F8FAFC] text-sm">
            <div className="w-8 h-8 rounded-lg bg-[#F59E0B]/20 border border-[#F59E0B]/45 flex items-center justify-center text-[#F59E0B] shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <span>Report Campus Hazard / Incident</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#94A3B8] hover:text-[#F8FAFC] p-2 rounded-lg hover:bg-white/[0.06] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
          <div>
            <label className="block text-[11px] font-semibold text-[#F8FAFC]/90 mb-1.5">
              Hazard / Incident Category
            </label>
            <select
              value={incidentType}
              onChange={(e) => setIncidentType(e.target.value as IncidentHazardType)}
              className="w-full bg-[#080F1F] border border-white/[0.12] rounded-xl px-3.5 py-2.5 text-base md:text-xs text-[#F8FAFC] focus:outline-none focus:border-[#3478F6]"
            >
              {INCIDENT_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-[#F8FAFC]/90 mb-1.5">
                Building / Affected Sector
              </label>
              <input
                type="text"
                maxLength={120}
                value={building}
                onChange={(e) => setBuilding(e.target.value)}
                placeholder="e.g. Science Block Stairwell"
                className="w-full bg-[#080F1F] border border-white/[0.12] rounded-xl px-3.5 py-2.5 text-base md:text-xs text-[#F8FAFC] placeholder-[#94A3B8]/65 focus:outline-none focus:border-[#3478F6]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#F8FAFC]/90 mb-1.5">
                Floor / Exact Area
              </label>
              <input
                type="text"
                maxLength={80}
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
                placeholder="e.g. 1st Floor East Wing"
                className="w-full bg-[#080F1F] border border-white/[0.12] rounded-xl px-3.5 py-2.5 text-base md:text-xs text-[#F8FAFC] placeholder-[#94A3B8]/65 focus:outline-none focus:border-[#3478F6]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#F8FAFC]/90 mb-1.5">
              Incident Description & Immediate Need
            </label>
            <textarea
              rows={3}
              maxLength={1800}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe blocked paths, structural cracks, fire/smoke, or injured individuals..."
              className="w-full bg-[#080F1F] border border-white/[0.12] rounded-xl p-3 text-base md:text-xs text-[#F8FAFC] placeholder-[#94A3B8]/65 focus:outline-none focus:border-[#3478F6]"
            />
          </div>

          <div className="space-y-2">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#17243B] hover:bg-[#1E2E4A] border border-white/[0.1] text-[#F8FAFC] font-semibold cursor-pointer transition-colors">
              <ImagePlus className="w-4 h-4 text-[#3478F6]" />
              <span>Attach Photo Preview (Optional)</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => void handlePhotoChange(e)}
                className="hidden"
              />
            </label>
            {photoMeta && (
              <div className="bg-[#080F1F] border border-white/[0.08] rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-[#F8FAFC]">
                  <span className="truncate font-mono">{photoMeta.name}</span>
                  <button
                    type="button"
                    onClick={() => setPhotoMeta(null)}
                    className="text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
                {photoMeta.dataUrl && (
                  <img
                    src={photoMeta.dataUrl}
                    alt="Incident preview"
                    className="max-h-32 rounded-lg border border-white/10 object-cover"
                  />
                )}
                {photoMeta.note && (
                  <p className="text-[11px] text-[#F59E0B]">{photoMeta.note}</p>
                )}
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#F04452]/15 border border-[#F04452]/50 text-red-100 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#F04452] shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-[#17243B] border border-white/[0.1] text-[#94A3B8] hover:text-[#F8FAFC] font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSending}
              className="px-4 py-2 rounded-xl bg-[#F59E0B] hover:bg-amber-500 active:scale-[0.98] text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-all"
            >
              {isSending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>Transmit Incident Report</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. STUDENT HEADCOUNT SUBMISSION MODAL
// ---------------------------------------------------------------------------

interface StudentHeadcountModalProps {
  isOpen: boolean;
  onClose: () => void;
  assemblyPointOptions: string[];
  onSendHeadcount: (params: {
    text: string;
    assemblyPoint: string;
    headcountTotal: number;
    headcountEvacuated: number;
    headcountMissing: number;
    headcountNeedsAssistance: number;
    clientRequestId?: string;
  }) => Promise<void>;
}

export const StudentHeadcountModal: React.FC<StudentHeadcountModalProps> = ({
  isOpen,
  onClose,
  assemblyPointOptions,
  onSendHeadcount,
}) => {
  const [totalAssigned, setTotalAssigned] = useState<number>(30);
  const [safelyEvacuated, setSafelyEvacuated] = useState<number>(30);
  const [missingCount, setMissingCount] = useState<number>(0);
  const [needsAssistanceCount, setNeedsAssistanceCount] = useState<number>(0);
  const [assemblyPoint, setAssemblyPoint] = useState<string>(assemblyPointOptions[0] || '');
  const [note, setNote] = useState<string>('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const draftClientRequestIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      if (!draftClientRequestIdRef.current) {
        draftClientRequestIdRef.current = generateClientRequestId('hc');
      }
      if (!assemblyPoint && assemblyPointOptions[0]) {
        setAssemblyPoint(assemblyPointOptions[0]);
      }
    } else {
      draftClientRequestIdRef.current = null;
    }
  }, [isOpen, assemblyPointOptions, assemblyPoint]);

  if (!isOpen) return null;

  const check = validateStudentHeadcount({
    totalAssigned,
    safelyEvacuated,
    missingCount,
    needsAssistanceCount,
    assemblyPoint,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!check.valid) {
      setErrorMsg(check.error || 'Verify student headcount figures.');
      return;
    }
    if (!draftClientRequestIdRef.current) {
      draftClientRequestIdRef.current = generateClientRequestId('hc');
    }
    setIsSending(true);
    setErrorMsg(null);
    try {
      const summaryLine = `Student Headcount @ ${assemblyPoint.trim()}: ${safelyEvacuated}/${totalAssigned} safely evacuated, ${missingCount} missing/unaccounted, ${needsAssistanceCount} needing assistance.${check.unreportedCount > 0 ? ` (${check.unreportedCount} unreported)` : ''}${note.trim() ? ` Note: ${note.trim()}` : ''}`;
      await onSendHeadcount({
        text: summaryLine,
        assemblyPoint: assemblyPoint.trim(),
        headcountTotal: totalAssigned,
        headcountEvacuated: safelyEvacuated,
        headcountMissing: missingCount,
        headcountNeedsAssistance: needsAssistanceCount,
        clientRequestId: draftClientRequestIdRef.current,
      });
      draftClientRequestIdRef.current = null;
      setNote('');
      onClose();
    } catch (err) {
      setErrorMsg(formatMessagingErrorForUser(err, 'Unable to submit student headcount.'));
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#080F1F]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Submit Class Student Headcount"
    >
      <div className="animate-modal-in bg-[#111C31] border border-white/[0.1] rounded-2xl w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden text-xs shadow-[0_24px_60px_rgba(2,6,23,0.75)]">
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/[0.08] bg-[#17243B] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 font-bold text-[#F8FAFC] text-sm">
            <div className="w-8 h-8 rounded-lg bg-[#10B981]/20 border border-[#10B981]/45 flex items-center justify-center text-[#10B981] shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <span>Student Evacuation Headcount</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#94A3B8] hover:text-[#F8FAFC] p-2 rounded-lg hover:bg-white/[0.06] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-[#F8FAFC]/90 mb-1.5">
                Total Assigned Students
              </label>
              <input
                type="number"
                min={1}
                max={5000}
                value={totalAssigned}
                onChange={(e) =>
                  setTotalAssigned(
                    Math.max(0, Math.min(5000, Math.floor(Number(e.target.value) || 0)))
                  )
                }
                className="w-full bg-[#080F1F] border border-white/[0.12] rounded-xl px-3.5 py-2.5 text-base md:text-xs text-[#F8FAFC] font-mono tabular-nums focus:outline-none focus:border-[#3478F6]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#10B981] mb-1.5">
                Safely Evacuated Count
              </label>
              <input
                type="number"
                min={0}
                max={5000}
                value={safelyEvacuated}
                onChange={(e) =>
                  setSafelyEvacuated(
                    Math.max(0, Math.min(5000, Math.floor(Number(e.target.value) || 0)))
                  )
                }
                className="w-full bg-[#080F1F] border border-[#10B981]/45 rounded-xl px-3.5 py-2.5 text-base md:text-xs text-[#F8FAFC] font-mono tabular-nums focus:outline-none focus:border-[#10B981]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#F04452] mb-1.5">
                Missing / Unaccounted Count
              </label>
              <input
                type="number"
                min={0}
                max={5000}
                value={missingCount}
                onChange={(e) =>
                  setMissingCount(
                    Math.max(0, Math.min(5000, Math.floor(Number(e.target.value) || 0)))
                  )
                }
                className="w-full bg-[#080F1F] border border-[#F04452]/45 rounded-xl px-3.5 py-2.5 text-base md:text-xs text-[#F8FAFC] font-mono tabular-nums focus:outline-none focus:border-[#F04452]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#F59E0B] mb-1.5">
                Students Needing Assistance
              </label>
              <input
                type="number"
                min={0}
                max={5000}
                value={needsAssistanceCount}
                onChange={(e) =>
                  setNeedsAssistanceCount(
                    Math.max(0, Math.min(5000, Math.floor(Number(e.target.value) || 0)))
                  )
                }
                className="w-full bg-[#080F1F] border border-[#F59E0B]/45 rounded-xl px-3.5 py-2.5 text-base md:text-xs text-[#F8FAFC] font-mono tabular-nums focus:outline-none focus:border-[#F59E0B]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#F8FAFC]/90 mb-1.5">
              Assembly Point Location
            </label>
            <div className="relative">
              <MapPin className="w-3.5 h-3.5 text-[#10B981] absolute left-3 top-3" />
              <input
                type="text"
                list="headcount-assembly-points"
                maxLength={140}
                value={assemblyPoint}
                onChange={(e) => setAssemblyPoint(e.target.value)}
                placeholder="Select or enter Assembly Point..."
                className="w-full bg-[#080F1F] border border-white/[0.12] rounded-xl pl-8 pr-3.5 py-2.5 text-base md:text-xs text-[#F8FAFC] placeholder-[#94A3B8]/65 focus:outline-none focus:border-[#3478F6]"
              />
              <datalist id="headcount-assembly-points">
                {assemblyPointOptions.map((ap) => (
                  <option key={ap} value={ap} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#F8FAFC]/90 mb-1.5">
              Class / Medical Note (Optional)
            </label>
            <input
              type="text"
              maxLength={240}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Grade 9B at East Ground; 1 student with sprained ankle"
              className="w-full bg-[#080F1F] border border-white/[0.12] rounded-xl px-3.5 py-2.5 text-base md:text-xs text-[#F8FAFC] placeholder-[#94A3B8]/65 focus:outline-none focus:border-[#3478F6]"
            />
          </div>

          {check.valid && check.hasUnaccounted && (
            <div className="p-3 rounded-xl bg-[#F59E0B]/14 border border-[#F59E0B]/50 text-amber-100 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
              <span>
                Unaccounted or assistance count flagged ({missingCount} missing,{' '}
                {check.unreportedCount} unreported, {needsAssistanceCount} needing help). Unreported students are never assumed safe.
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#F04452]/15 border border-[#F04452]/50 text-red-100 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#F04452] shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-[#17243B] border border-white/[0.1] text-[#94A3B8] hover:text-[#F8FAFC] font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSending}
              className="px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-500 active:scale-[0.98] text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-all"
            >
              {isSending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>Submit Headcount</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
