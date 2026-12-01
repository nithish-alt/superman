import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  Filter,
  History,
  Layers,
  Loader2,
  MapPin,
  MessageSquare,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import {
  computeLiveSafetySummary,
  formatChatDateTime,
  formatChatTimestamp,
  formatMessagingErrorForUser,
  formatRelativeActivity,
  formatTeacherMemberId,
  type LiveSafetyReport,
  type SafetyReportStatus,
  type SafetyTransitionHistoryEntry,
} from '../../types/messaging';
import {
  requestExplicitBrowserLocation,
  resetSchoolSafetyReportsForDrill,
  submitOwnTeacherSafetyReport,
  type BrowserGeolocationCaptureResult,
} from '../../services/teacherSafetyFirebaseService';
import { soundEngine } from '../../utils/soundEngine';

export interface ApprovedTeacherRosterInput {
  uid: string;
  fullName: string;
  designation: string;
  assignedLocation?: string;
}

interface TeacherSafetyReportingConsoleProps {
  schoolCode: string;
  schoolName: string;
  currentUid: string;
  currentName: string;
  currentRole: 'CHAIRMAN' | 'TEACHER';
  currentDesignation: string;
  currentAssignedLocation?: string;
  approvedTeachers: ApprovedTeacherRosterInput[];
  reportsByUid: Record<string, LiveSafetyReport>;
  ownReport: LiveSafetyReport | null;
  ownHistory: SafetyTransitionHistoryEntry[];
  assemblyPointOptions: string[];
  rulesBlocked: boolean;
  onStartDirectChat?: (teacherUid: string, teacherName: string) => void;
  onCrossPostSafetyUpdate?: (params: {
    status: 'NEED_HELP' | 'REACHED_PLACE';
    assemblyPoint?: string;
    building?: string;
    floor?: string;
    note?: string;
    location?: BrowserGeolocationCaptureResult | null;
  }) => Promise<void>;
}

export const TeacherSafetyReportingConsole: React.FC<TeacherSafetyReportingConsoleProps> = ({
  schoolCode,
  schoolName,
  currentUid,
  currentName,
  currentRole,
  currentDesignation,
  currentAssignedLocation,
  approvedTeachers,
  reportsByUid,
  ownReport,
  ownHistory,
  assemblyPointOptions,
  rulesBlocked,
  onStartDirectChat,
  onCrossPostSafetyUpdate,
}) => {
  const [pendingAction, setPendingAction] = useState<'NEED_HELP' | 'REACHED_PLACE' | null>(null);
  const [buildingInput, setBuildingInput] = useState<string>(
    ownReport?.building || currentAssignedLocation || ''
  );
  const [floorInput, setFloorInput] = useState<string>(ownReport?.floor || '');
  const [assemblyInput, setAssemblyInput] = useState<string>(
    ownReport?.assemblyPoint || assemblyPointOptions[0] || ''
  );
  const [noteInput, setNoteInput] = useState<string>('');
  const [geoResult, setGeoResult] = useState<BrowserGeolocationCaptureResult | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [showHistory, setShowHistory] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Chairman states
  const [statusFilter, setStatusFilter] = useState<'ALL' | SafetyReportStatus>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [inspectedTeacherUid, setInspectedTeacherUid] = useState<string>('');
  const [confirmResetOpen, setConfirmResetOpen] = useState<boolean>(false);
  const [isResetting, setIsResetting] = useState<boolean>(false);

  useEffect(() => {
    if (pendingAction) return;
    if (!buildingInput && (ownReport?.building || currentAssignedLocation)) {
      setBuildingInput(ownReport?.building || currentAssignedLocation || '');
    }
    if (!floorInput && ownReport?.floor) {
      setFloorInput(ownReport.floor);
    }
    if (!assemblyInput && (ownReport?.assemblyPoint || assemblyPointOptions[0])) {
      setAssemblyInput(ownReport?.assemblyPoint || assemblyPointOptions[0] || '');
    }
  }, [
    pendingAction,
    ownReport?.building,
    ownReport?.floor,
    ownReport?.assemblyPoint,
    currentAssignedLocation,
    assemblyPointOptions,
    buildingInput,
    floorInput,
    assemblyInput,
  ]);

  const currentOwnStatus: SafetyReportStatus = ownReport?.status || 'NOT_RESPONDED';
  const ownTeacherId = useMemo(
    () => formatTeacherMemberId(currentUid, schoolCode),
    [currentUid, schoolCode]
  );

  const summary = useMemo(
    () => computeLiveSafetySummary(approvedTeachers, reportsByUid),
    [approvedTeachers, reportsByUid]
  );

  const effectiveInspectedRow = useMemo(() => {
    if (summary.rows.length === 0) return null;
    if (inspectedTeacherUid) {
      const match = summary.rows.find((r) => r.uid === inspectedTeacherUid);
      if (match) return match;
    }
    return summary.rows[0];
  }, [summary.rows, inspectedTeacherUid]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return summary.rows.filter((row) => {
      const matchesStatus = statusFilter === 'ALL' || row.status === statusFilter;
      const teacherCode = formatTeacherMemberId(row.uid, schoolCode).toLowerCase();
      const matchesQuery =
        !q ||
        row.fullName.toLowerCase().includes(q) ||
        teacherCode.includes(q) ||
        row.designation.toLowerCase().includes(q) ||
        row.assignedLocation.toLowerCase().includes(q) ||
        (row.building || '').toLowerCase().includes(q) ||
        (row.floor || '').toLowerCase().includes(q) ||
        (row.note || '').toLowerCase().includes(q) ||
        (row.assemblyPoint || '').toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [summary.rows, statusFilter, searchTerm, schoolCode]);

  const handleOpenConfirm = (status: 'NEED_HELP' | 'REACHED_PLACE') => {
    setPendingAction(status);
    setFeedback(null);
    if (!buildingInput && (ownReport?.building || currentAssignedLocation)) {
      setBuildingInput(ownReport?.building || currentAssignedLocation || '');
    }
    if (!floorInput && ownReport?.floor) {
      setFloorInput(ownReport.floor);
    }
    if (status === 'REACHED_PLACE' && !assemblyInput) {
      setAssemblyInput(ownReport?.assemblyPoint || assemblyPointOptions[0] || '');
    }
  };

  const handleAttachLocation = async () => {
    setIsLocating(true);
    try {
      const res = await requestExplicitBrowserLocation();
      setGeoResult(res);
    } finally {
      setIsLocating(false);
    }
  };

  const handleConfirmSubmit = async () => {
    if (!pendingAction || isSubmitting) return;
    if (pendingAction === 'REACHED_PLACE' && !assemblyInput.trim()) {
      setFeedback({
        type: 'error',
        text: 'Please select or enter the Assembly Point or safe shelter location before confirming safe arrival.',
      });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);
    try {
      const cleanBuilding = buildingInput.trim() || undefined;
      const cleanFloor = floorInput.trim() || undefined;
      const cleanAssembly =
        pendingAction === 'REACHED_PLACE' ? assemblyInput.trim() : assemblyInput.trim() || undefined;
      const cleanNote = noteInput.trim() || undefined;

      await submitOwnTeacherSafetyReport({
        schoolCode,
        teacherName: currentName,
        designation: currentDesignation,
        assignedLocation: currentAssignedLocation,
        building: cleanBuilding,
        floor: cleanFloor,
        previousStatus: currentOwnStatus,
        newStatus: pendingAction,
        note: cleanNote,
        assemblyPoint: cleanAssembly,
        location: geoResult,
      });

      if (onCrossPostSafetyUpdate) {
        await onCrossPostSafetyUpdate({
          status: pendingAction,
          assemblyPoint: cleanAssembly,
          building: cleanBuilding,
          floor: cleanFloor,
          note: cleanNote,
          location: geoResult,
        }).catch(() => {
          // Cross-posting to Emergency Response Command is best-effort if channel exists
        });
      }

      if (pendingAction === 'NEED_HELP') {
        soundEngine.playTick(420);
      } else {
        soundEngine.playSuccessChord();
      }

      setFeedback({
        type: 'success',
        text:
          pendingAction === 'NEED_HELP'
            ? 'NEED HELP distress report transmitted to Firebase, Chairman Dashboard, and Emergency Response Command.'
            : `REACHED THE PLACE confirmed${cleanAssembly ? ` at ${cleanAssembly}` : ''} in Firebase.`,
      });
      setPendingAction(null);
      setNoteInput('');
    } catch (err) {
      setFeedback({
        type: 'error',
        text: formatMessagingErrorForUser(
          err,
          'Unable to submit safety report. Check network connection and retry.'
        ),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChairmanReset = async () => {
    if (isResetting || currentRole !== 'CHAIRMAN') return;
    setIsResetting(true);
    setFeedback(null);
    try {
      await resetSchoolSafetyReportsForDrill({
        schoolCode,
        teachers: summary.rows.map((r) => ({
          uid: r.uid,
          fullName: r.fullName,
          designation: r.designation,
          assignedLocation: r.assignedLocation,
          previousStatus: r.status,
        })),
      });
      soundEngine.playConfirm();
      setConfirmResetOpen(false);
      setFeedback({
        type: 'success',
        text: `New safety check initiated for ${summary.rows.length} approved faculty members. All statuses reset to NOT RESPONDED.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: formatMessagingErrorForUser(
          err,
          'Failed to reset safety reports. Please try again.'
        ),
      });
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <section
      aria-label="Teacher Live Safety Reporting Console"
      className="bg-gradient-to-br from-[#111C31] via-[#111C31] to-[#15223B] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4 shadow-[0_14px_38px_rgba(3,7,18,0.48)]"
    >
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-white/[0.07]">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#3478F6]/25 to-[#7957E8]/25 border border-[#3478F6]/40 flex items-center justify-center text-[#F8FAFC] shrink-0 shadow-[0_6px_18px_rgba(52,120,246,0.18)]">
            <ShieldCheck className="w-5 h-5 text-[#3478F6]" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#3478F6]">
                LIVE SAFETY REPORTING
              </span>
              <span className="text-xs text-[#94A3B8]">·</span>
              <span className="text-[11px] font-mono text-[#94A3B8] tabular-nums">
                {schoolCode} · {summary.totalTeachers} Enrolled Faculty
              </span>
            </div>
            <h2 className="text-base font-bold text-[#F8FAFC] tracking-tight mt-0.5">
              {currentRole === 'CHAIRMAN'
                ? 'Faculty Safety Accountability Overview'
                : 'Personal Emergency Check-In Console'}
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5 truncate">
              {currentRole === 'CHAIRMAN'
                ? `Live roll call for ${schoolName}. Unsubmitted personnel remain marked NOT RESPONDED.`
                : `Instant emergency check-in for ${schoolName}. Unsubmitted status stays NOT RESPONDED.`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {currentRole === 'TEACHER' && (
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="px-3.5 py-2 rounded-xl bg-[#17243B] hover:bg-[#1E2E4A] active:scale-[0.98] border border-white/[0.09] text-xs font-semibold text-[#F8FAFC] flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <History className="w-3.5 h-3.5 text-[#3478F6]" />
              <span>History ({ownHistory.length})</span>
            </button>
          )}

          {currentRole === 'CHAIRMAN' && (
            <button
              type="button"
              disabled={rulesBlocked || summary.rows.length === 0}
              onClick={() => setConfirmResetOpen((v) => !v)}
              className="px-3.5 py-2 rounded-xl bg-[#17243B] hover:bg-[#F59E0B]/15 active:scale-[0.98] disabled:opacity-45 border border-[#F59E0B]/35 text-xs font-semibold text-[#F59E0B] flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Start New Safety Check</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`px-4 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-3 transition-all ${
            feedback.type === 'success'
              ? 'bg-[#10B981]/12 border-[#10B981]/45 text-emerald-100'
              : 'bg-[#F04452]/14 border-[#F04452]/45 text-red-100'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <Check className="w-4 h-4 text-[#10B981] shrink-0" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-[#F04452] shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[#94A3B8] hover:text-[#F8FAFC] p-1 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ==================== TEACHER REPORTING CONSOLE ==================== */}
      {currentRole === 'TEACHER' && (
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-stretch">
            {/* Teacher Identity & Telemetry Card */}
            <div className="xl:col-span-5 bg-[#17243B] border border-white/[0.08] rounded-xl p-4 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#3478F6] to-[#7957E8] flex items-center justify-center text-[#F8FAFC] font-bold text-sm shrink-0 shadow-md">
                    {(currentName.trim().charAt(0) || 'T').toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#F8FAFC] truncate">{currentName}</div>
                    <div className="text-[11px] font-mono text-[#94A3B8] truncate">
                      ID: {ownTeacherId} · {currentDesignation}
                    </div>
                    <div className="text-xs text-[#F8FAFC]/90 mt-1 flex items-center gap-1.5 truncate">
                      <Building2 className="w-3.5 h-3.5 text-[#3478F6] shrink-0" />
                      <span>
                        {ownReport?.building || currentAssignedLocation || 'Assigned Sector'}
                        {ownReport?.floor ? ` · ${ownReport.floor}` : ''}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2.5 border-t border-white/[0.07] text-[11px]">
                <div>
                  <div className="text-[#94A3B8] uppercase font-mono text-[10px]">Last Updated</div>
                  <div className="text-[#F8FAFC] font-mono tabular-nums mt-0.5 truncate">
                    {ownReport
                      ? formatChatDateTime(ownReport.updatedAtMs)
                      : 'Awaiting check-in'}
                  </div>
                  {ownReport?.assemblyPoint && (
                    <div className="text-[#10B981] mt-0.5 truncate font-medium">
                      At {ownReport.assemblyPoint}
                    </div>
                  )}
                </div>

                <div>
                  <div className="text-[#94A3B8] uppercase font-mono text-[10px]">GPS Consent</div>
                  {ownReport?.lat !== undefined && ownReport?.lng !== undefined ? (
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <span className="text-[#3478F6] font-mono tabular-nums truncate">
                        {ownReport.lat.toFixed(4)}, {ownReport.lng.toFixed(4)}
                        {ownReport.accuracyMeters !== undefined && ` (±${ownReport.accuracyMeters}m)`}
                      </span>
                      <a
                        href={`https://www.google.com/maps?q=${ownReport.lat},${ownReport.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#3478F6] hover:text-blue-300 inline-flex items-center gap-0.5 shrink-0 font-semibold"
                      >
                        <span>Map</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  ) : (
                    <div className="text-[#94A3B8] mt-0.5">Optional · Not shared</div>
                  )}
                </div>
              </div>
            </div>

            {/* 3 Premium Safety Status Cards (Interactive & Highlighted) */}
            <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* NEED HELP CARD */}
              <button
                type="button"
                disabled={rulesBlocked || isSubmitting}
                onClick={() => handleOpenConfirm('NEED_HELP')}
                className={`group text-left rounded-xl p-4 border transition-all duration-150 active:scale-[0.985] cursor-pointer disabled:opacity-50 flex flex-col justify-between gap-3 ${
                  currentOwnStatus === 'NEED_HELP' || pendingAction === 'NEED_HELP'
                    ? 'bg-gradient-to-br from-[#F04452]/28 via-[#F04452]/14 to-[#17243B] border-[#F04452] shadow-[0_8px_24px_rgba(240,68,82,0.22)] animate-emergency-pulse'
                    : 'bg-gradient-to-br from-[#F04452]/14 to-[#17243B] border-[#F04452]/40 hover:border-[#F04452] hover:-translate-y-0.5'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <div className="w-9 h-9 rounded-lg bg-[#F04452]/20 border border-[#F04452]/40 flex items-center justify-center text-[#F04452]">
                    <AlertOctagon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#F04452] font-bold">
                    {currentOwnStatus === 'NEED_HELP' ? 'ACTIVE DISTRESS' : 'TAP TO ALERT'}
                  </span>
                </div>
                <div>
                  <div className="text-sm font-bold text-[#F8FAFC]">NEED HELP</div>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">
                    Transmit immediate distress & hazard sector to Chairman.
                  </p>
                </div>
              </button>

              {/* REACHED THE PLACE CARD */}
              <button
                type="button"
                disabled={rulesBlocked || isSubmitting}
                onClick={() => handleOpenConfirm('REACHED_PLACE')}
                className={`group text-left rounded-xl p-4 border transition-all duration-150 active:scale-[0.985] cursor-pointer disabled:opacity-50 flex flex-col justify-between gap-3 ${
                  currentOwnStatus === 'REACHED_PLACE' || pendingAction === 'REACHED_PLACE'
                    ? 'bg-gradient-to-br from-[#10B981]/28 via-[#10B981]/14 to-[#17243B] border-[#10B981] shadow-[0_8px_24px_rgba(16,185,129,0.2)]'
                    : 'bg-gradient-to-br from-[#10B981]/14 to-[#17243B] border-[#10B981]/40 hover:border-[#10B981] hover:-translate-y-0.5'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <div className="w-9 h-9 rounded-lg bg-[#10B981]/20 border border-[#10B981]/40 flex items-center justify-center text-[#10B981]">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#10B981] font-bold">
                    {currentOwnStatus === 'REACHED_PLACE' ? 'CONFIRMED SAFE' : 'TAP CHECK-IN'}
                  </span>
                </div>
                <div>
                  <div className="text-sm font-bold text-[#F8FAFC]">REACHED THE PLACE</div>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">
                    Confirm arrival at safe Assembly Point with timestamp.
                  </p>
                </div>
              </button>

              {/* NOT RESPONDED CARD (Automatic Unconfirmed State) */}
              <div
                aria-label="Automatic unconfirmed status card"
                className={`rounded-xl p-4 border flex flex-col justify-between gap-3 transition-all ${
                  currentOwnStatus === 'NOT_RESPONDED'
                    ? 'bg-gradient-to-br from-[#F59E0B]/22 via-[#F59E0B]/10 to-[#17243B] border-[#F59E0B]/70'
                    : 'bg-[#17243B]/65 border-white/[0.06] opacity-70'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <div className="w-9 h-9 rounded-lg bg-[#F59E0B]/18 border border-[#F59E0B]/40 flex items-center justify-center text-[#F59E0B]">
                    <Clock className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#F59E0B] font-bold">
                    {currentOwnStatus === 'NOT_RESPONDED' ? 'CURRENT STATE' : 'AUTO DEFAULT'}
                  </span>
                </div>
                <div>
                  <div className="text-sm font-bold text-[#F8FAFC]">NOT RESPONDED</div>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">
                    Shown until you confirm. Never treated as safe or in danger.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Confirmation & Sector/Floor/GPS Drawer */}
          {pendingAction && (
            <div
              className={`animate-modal-in rounded-xl border p-4 space-y-3.5 ${
                pendingAction === 'NEED_HELP'
                  ? 'bg-[#F04452]/10 border-[#F04452]/65'
                  : 'bg-[#10B981]/10 border-[#10B981]/65'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#F8FAFC]">
                    {pendingAction === 'NEED_HELP'
                      ? 'Confirm Urgent Distress Report (NEED HELP)'
                      : 'Confirm Safe Arrival (REACHED THE PLACE)'}
                  </h3>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    {pendingAction === 'NEED_HELP'
                      ? 'Updates your status to NEED HELP, notifies Chairman Command, and posts an urgent update to Emergency Response Command.'
                      : 'Records your Assembly Point & check-in time in Firestore, sets status to REACHED THE PLACE, and alerts the Chairman.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingAction(null)}
                  className="text-[#94A3B8] hover:text-[#F8FAFC] p-1 cursor-pointer"
                  aria-label="Cancel confirmation"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#F8FAFC]/90 mb-1">
                    Building / Wing
                  </label>
                  <div className="relative">
                    <Building2 className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-2.5" />
                    <input
                      type="text"
                      maxLength={100}
                      value={buildingInput}
                      onChange={(e) => setBuildingInput(e.target.value)}
                      placeholder="e.g. Science Block B"
                      className="w-full bg-[#080F1F] border border-white/[0.12] rounded-xl pl-8 pr-3 py-2 text-xs text-[#F8FAFC] placeholder-[#94A3B8]/60 focus:outline-none focus:border-[#3478F6]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#F8FAFC]/90 mb-1">
                    Floor / Room
                  </label>
                  <div className="relative">
                    <Layers className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-2.5" />
                    <input
                      type="text"
                      maxLength={60}
                      value={floorInput}
                      onChange={(e) => setFloorInput(e.target.value)}
                      placeholder="e.g. 2nd Floor, Lab 204"
                      className="w-full bg-[#080F1F] border border-white/[0.12] rounded-xl pl-8 pr-3 py-2 text-xs text-[#F8FAFC] placeholder-[#94A3B8]/60 focus:outline-none focus:border-[#3478F6]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#F8FAFC]/90 mb-1">
                    {pendingAction === 'REACHED_PLACE'
                      ? 'Assembly Point (Required)'
                      : 'Nearest Safe Sector / Assembly Point'}
                  </label>
                  <input
                    type="text"
                    list="suraksha-assembly-points"
                    maxLength={140}
                    value={assemblyInput}
                    onChange={(e) => setAssemblyInput(e.target.value)}
                    placeholder="Select or type Assembly Point..."
                    className="w-full bg-[#080F1F] border border-white/[0.12] rounded-xl px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#94A3B8]/60 focus:outline-none focus:border-[#3478F6]"
                  />
                  <datalist id="suraksha-assembly-points">
                    {assemblyPointOptions.map((ap) => (
                      <option key={ap} value={ap} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#F8FAFC]/90 mb-1">
                    Situation Note (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={300}
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder={
                      pendingAction === 'NEED_HELP'
                        ? 'e.g. Smoke in corridor, 22 students'
                        : 'e.g. Class 9A safely assembled'
                    }
                    className="w-full bg-[#080F1F] border border-white/[0.12] rounded-xl px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#94A3B8]/60 focus:outline-none focus:border-[#3478F6]"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isLocating}
                    onClick={() => void handleAttachLocation()}
                    className="px-3.5 py-2 rounded-xl bg-[#17243B] hover:bg-[#1F2F4C] active:scale-[0.98] border border-white/[0.1] text-xs font-semibold text-[#3478F6] flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-all"
                  >
                    {isLocating ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Compass className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {geoResult?.consent === 'GRANTED'
                        ? 'Refresh GPS Coordinates'
                        : 'Share Current GPS Location'}
                    </span>
                  </button>
                  {geoResult && (
                    <span className="text-[11px] font-mono text-[#94A3B8]">
                      {geoResult.message}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPendingAction(null)}
                    className="px-3.5 py-2 rounded-xl bg-[#17243B] hover:bg-[#1E2E4A] border border-white/[0.1] text-xs font-semibold text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void handleConfirmSubmit()}
                    className={`px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer active:scale-[0.98] disabled:opacity-60 transition-all ${
                      pendingAction === 'NEED_HELP'
                        ? 'bg-[#F04452] hover:bg-[#dc3545] shadow-md'
                        : 'bg-[#10B981] hover:bg-[#0ea572] shadow-md'
                    }`}
                  >
                    {isSubmitting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    <span>{isSubmitting ? 'Transmitting...' : 'Confirm & Transmit'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Check-In Transition History Drawer */}
          {showHistory && (
            <div className="bg-[#080F1F]/70 border border-white/[0.08] rounded-xl p-3.5 space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#94A3B8]">
                Verified Safety Transition History
              </div>
              {ownHistory.length === 0 ? (
                <p className="text-xs text-[#94A3B8] py-2">
                  No transitions logged in Firestore yet.
                </p>
              ) : (
                <div className="divide-y divide-white/[0.06] max-h-44 overflow-y-auto">
                  {ownHistory.map((item) => (
                    <div
                      key={item.historyId}
                      className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] text-[#94A3B8]">
                          {item.previousStatus} →
                        </span>
                        <span
                          className={`font-bold ${
                            item.newStatus === 'REACHED_PLACE'
                              ? 'text-[#10B981]'
                              : item.newStatus === 'NEED_HELP'
                              ? 'text-[#F04452]'
                              : 'text-[#F59E0B]'
                          }`}
                        >
                          {item.newStatus}
                        </span>
                        {item.assemblyPoint && (
                          <span className="text-[#F8FAFC]">· {item.assemblyPoint}</span>
                        )}
                        {item.note && (
                          <span className="text-[#94A3B8] italic">“{item.note}”</span>
                        )}
                      </div>
                      <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums shrink-0">
                        {formatChatDateTime(item.createdAtMs)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== CHAIRMAN LIVE ACCOUNTABILITY DASHBOARD ==================== */}
      {currentRole === 'CHAIRMAN' && (
        <div className="space-y-4">
          {confirmResetOpen && (
            <div className="animate-modal-in bg-[#F59E0B]/12 border border-[#F59E0B]/55 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-amber-100">
                <strong>Reset all {summary.rows.length} approved teachers to NOT RESPONDED?</strong>{' '}
                Historical check-in logs remain preserved in Firestore.
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="px-3 py-1.5 rounded-lg bg-[#17243B] border border-white/[0.1] text-xs text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isResetting}
                  onClick={() => void handleChairmanReset()}
                  className="px-3.5 py-1.5 rounded-lg bg-[#F59E0B] hover:bg-amber-500 text-xs font-bold text-slate-950 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isResetting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Confirm Drill Reset</span>
                </button>
              </div>
            </div>
          )}

          {/* 3 Large Status Cards + Faculty Inspector Dropdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* NEED HELP KPI CARD */}
              <button
                type="button"
                onClick={() =>
                  setStatusFilter((prev) => (prev === 'NEED_HELP' ? 'ALL' : 'NEED_HELP'))
                }
                className={`text-left p-4 rounded-xl border transition-all duration-150 active:scale-[0.985] cursor-pointer flex flex-col justify-between gap-2.5 ${
                  statusFilter === 'NEED_HELP'
                    ? 'bg-gradient-to-br from-[#F04452]/28 to-[#17243B] border-[#F04452] shadow-[0_8px_22px_rgba(240,68,82,0.22)]'
                    : summary.needHelpCount > 0
                    ? 'bg-gradient-to-br from-[#F04452]/18 to-[#17243B] border-[#F04452]/60 hover:border-[#F04452] animate-emergency-pulse'
                    : 'bg-gradient-to-br from-[#F04452]/12 to-[#17243B] border-[#F04452]/35 hover:border-[#F04452]'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#F04452]">
                    NEED HELP
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-[#F04452]/20 flex items-center justify-center text-[#F04452]">
                    <AlertOctagon className="w-4 h-4" />
                  </div>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-3xl font-bold text-[#F8FAFC] font-mono tabular-nums">
                    {summary.needHelpCount}
                  </span>
                  <span className="text-[11px] text-[#94A3B8]">
                    {summary.needHelpCount > 0 ? 'Dispatch team' : 'Zero distress'}
                  </span>
                </div>
              </button>

              {/* REACHED THE PLACE KPI CARD */}
              <button
                type="button"
                onClick={() =>
                  setStatusFilter((prev) => (prev === 'REACHED_PLACE' ? 'ALL' : 'REACHED_PLACE'))
                }
                className={`text-left p-4 rounded-xl border transition-all duration-150 active:scale-[0.985] cursor-pointer flex flex-col justify-between gap-2.5 ${
                  statusFilter === 'REACHED_PLACE'
                    ? 'bg-gradient-to-br from-[#10B981]/28 to-[#17243B] border-[#10B981] shadow-[0_8px_22px_rgba(16,185,129,0.2)]'
                    : 'bg-gradient-to-br from-[#10B981]/12 to-[#17243B] border-[#10B981]/35 hover:border-[#10B981]'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#10B981]">
                    REACHED PLACE
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-[#10B981]/20 flex items-center justify-center text-[#10B981]">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-3xl font-bold text-[#F8FAFC] font-mono tabular-nums">
                    {summary.reachedPlaceCount}
                  </span>
                  <span className="text-[11px] text-[#94A3B8] font-mono tabular-nums">
                    {summary.totalTeachers > 0
                      ? `${Math.round((summary.reachedPlaceCount / summary.totalTeachers) * 100)}% safe`
                      : '0 teachers'}
                  </span>
                </div>
              </button>

              {/* NOT RESPONDED KPI CARD */}
              <button
                type="button"
                onClick={() =>
                  setStatusFilter((prev) => (prev === 'NOT_RESPONDED' ? 'ALL' : 'NOT_RESPONDED'))
                }
                className={`text-left p-4 rounded-xl border transition-all duration-150 active:scale-[0.985] cursor-pointer flex flex-col justify-between gap-2.5 ${
                  statusFilter === 'NOT_RESPONDED'
                    ? 'bg-gradient-to-br from-[#F59E0B]/28 to-[#17243B] border-[#F59E0B] shadow-[0_8px_22px_rgba(245,158,11,0.18)]'
                    : 'bg-gradient-to-br from-[#F59E0B]/12 to-[#17243B] border-[#F59E0B]/35 hover:border-[#F59E0B]'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#F59E0B]">
                    NOT RESPONDED
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-[#F59E0B]/20 flex items-center justify-center text-[#F59E0B]">
                    <Clock className="w-4 h-4" />
                  </div>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-3xl font-bold text-[#F8FAFC] font-mono tabular-nums">
                    {summary.notRespondedCount}
                  </span>
                  <span className="text-[11px] text-[#94A3B8]">Unconfirmed</span>
                </div>
              </button>
            </div>

            {/* Chairman Faculty Inspector Card + Dropdown */}
            <div className="lg:col-span-5 bg-[#17243B] border border-white/[0.08] rounded-xl p-4 flex flex-col justify-between gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="chairman-teacher-inspector"
                  className="text-[11px] font-bold uppercase tracking-wider text-[#3478F6] flex items-center gap-1.5"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Faculty Inspector</span>
                </label>
                <select
                  id="chairman-teacher-inspector"
                  value={effectiveInspectedRow?.uid || ''}
                  onChange={(e) => setInspectedTeacherUid(e.target.value)}
                  className="w-full sm:w-auto bg-[#080F1F] border border-white/[0.12] rounded-lg px-2.5 py-1.5 text-base md:text-xs text-[#F8FAFC] focus:outline-none focus:border-[#3478F6] sm:max-w-[220px]"
                >
                  {summary.rows.length === 0 ? (
                    <option value="">No approved faculty</option>
                  ) : (
                    summary.rows.map((r) => (
                      <option key={r.uid} value={r.uid}>
                        {r.fullName} (
                        {r.status === 'NEED_HELP'
                          ? 'HELP'
                          : r.status === 'REACHED_PLACE'
                          ? 'SAFE'
                          : 'PENDING'}
                        )
                      </option>
                    ))
                  )}
                </select>
              </div>

              {effectiveInspectedRow ? (
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-[#F8FAFC] truncate">
                        {effectiveInspectedRow.fullName}
                      </div>
                      <div className="text-[11px] font-mono text-[#94A3B8] truncate">
                        {formatTeacherMemberId(effectiveInspectedRow.uid, schoolCode)} ·{' '}
                        {effectiveInspectedRow.designation}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border shrink-0 ${
                        effectiveInspectedRow.status === 'REACHED_PLACE'
                          ? 'bg-[#10B981]/18 text-[#10B981] border-[#10B981]/45'
                          : effectiveInspectedRow.status === 'NEED_HELP'
                          ? 'bg-[#F04452]/20 text-[#F04452] border-[#F04452]/55'
                          : 'bg-[#F59E0B]/18 text-[#F59E0B] border-[#F59E0B]/45'
                      }`}
                    >
                      {effectiveInspectedRow.status === 'REACHED_PLACE'
                        ? 'REACHED'
                        : effectiveInspectedRow.status === 'NEED_HELP'
                        ? 'NEED HELP'
                        : 'NOT RESPONDED'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#F8FAFC]/85 pt-2 border-t border-white/[0.07]">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 text-[#3478F6] shrink-0" />
                      {effectiveInspectedRow.assemblyPoint ||
                        effectiveInspectedRow.building ||
                        effectiveInspectedRow.assignedLocation}
                      {effectiveInspectedRow.floor ? ` (${effectiveInspectedRow.floor})` : ''}
                    </span>
                    <span className="font-mono text-[#94A3B8] tabular-nums shrink-0">
                      {effectiveInspectedRow.updatedAtMs
                        ? formatChatTimestamp(effectiveInspectedRow.updatedAtMs)
                        : 'No response'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    {effectiveInspectedRow.lat !== undefined &&
                    effectiveInspectedRow.lng !== undefined ? (
                      <a
                        href={`https://www.google.com/maps?q=${effectiveInspectedRow.lat},${effectiveInspectedRow.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-mono text-[#3478F6] hover:underline inline-flex items-center gap-1 tabular-nums"
                      >
                        <Compass className="w-3 h-3" />
                        <span>
                          {effectiveInspectedRow.lat.toFixed(4)},{' '}
                          {effectiveInspectedRow.lng.toFixed(4)}
                        </span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="text-[11px] text-[#94A3B8]">GPS not shared</span>
                    )}

                    {effectiveInspectedRow.uid !== currentUid && onStartDirectChat && (
                      <button
                        type="button"
                        disabled={rulesBlocked}
                        onClick={() =>
                          onStartDirectChat(
                            effectiveInspectedRow.uid,
                            effectiveInspectedRow.fullName
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#3478F6] hover:bg-blue-500 active:scale-[0.98] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-40"
                      >
                        <MessageSquare className="w-3 h-3" />
                        <span>Direct Message</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#94A3B8] py-2">
                  No approved teachers enrolled yet.
                </p>
              )}
            </div>
          </div>

          {/* Filter Bar & Faculty Table */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <Filter className="w-3.5 h-3.5 text-[#94A3B8] mr-1" />
              {(['ALL', 'NEED_HELP', 'NOT_RESPONDED', 'REACHED_PLACE'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                    statusFilter === tab
                      ? 'bg-[#3478F6] text-white border-[#3478F6]'
                      : 'bg-[#17243B] text-[#94A3B8] border-white/[0.08] hover:text-[#F8FAFC]'
                  }`}
                >
                  {tab === 'ALL'
                    ? `All (${summary.totalTeachers})`
                    : tab === 'NEED_HELP'
                    ? `Need Help (${summary.needHelpCount})`
                    : tab === 'NOT_RESPONDED'
                    ? `Not Responded (${summary.notRespondedCount})`
                    : `Reached (${summary.reachedPlaceCount})`}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search faculty, ID, sector..."
                className="w-full bg-[#080F1F] border border-white/[0.1] rounded-xl pl-8 pr-3 py-1.5 text-base md:text-xs text-[#F8FAFC] placeholder-[#94A3B8]/70 focus:outline-none focus:border-[#3478F6]"
              />
            </div>
          </div>

          <div className="border border-white/[0.07] rounded-xl overflow-hidden bg-[#080F1F]/65">
            {/* Mobile Cards View (< md) */}
            <div className="md:hidden max-h-80 overflow-y-auto divide-y divide-white/[0.06]">
              {filteredRows.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#94A3B8]">
                  {approvedTeachers.length === 0
                    ? 'No approved teachers enrolled for this institution yet.'
                    : 'No faculty members match the selected filter.'}
                </div>
              ) : (
                filteredRows.map((row) => (
                  <div
                    key={row.uid}
                    onClick={() => setInspectedTeacherUid(row.uid)}
                    className={`p-3.5 space-y-2 transition-colors ${
                      row.status === 'NEED_HELP'
                        ? 'bg-[#F04452]/10'
                        : effectiveInspectedRow?.uid === row.uid
                        ? 'bg-[#17243B]/90'
                        : 'hover:bg-[#17243B]/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#F8FAFC] truncate">{row.fullName}</div>
                        <div className="text-[11px] text-[#94A3B8] truncate">
                          {formatTeacherMemberId(row.uid, schoolCode)} · {row.designation}
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border shrink-0 ${
                          row.status === 'REACHED_PLACE'
                            ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/40'
                            : row.status === 'NEED_HELP'
                            ? 'bg-[#F04452]/20 text-[#F04452] border-[#F04452]/50'
                            : 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40'
                        }`}
                      >
                        {row.status === 'REACHED_PLACE'
                          ? 'REACHED'
                          : row.status === 'NEED_HELP'
                          ? 'NEED HELP'
                          : 'NOT RESPONDED'}
                      </span>
                    </div>

                    <div className="text-[11px] text-[#F8FAFC]/85">
                      {row.assemblyPoint || row.building || row.assignedLocation}
                      {row.floor ? ` · ${row.floor}` : ''}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="text-[11px] font-mono text-[#94A3B8]">
                        {row.updatedAtMs ? formatRelativeActivity(row.updatedAtMs, false) : 'Awaiting'}
                        {row.lat !== undefined && row.lng !== undefined && (
                          <>
                            {' · '}
                            <a
                              href={`https://www.google.com/maps?q=${row.lat},${row.lng}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-[#3478F6] hover:underline"
                            >
                              GPS
                            </a>
                          </>
                        )}
                      </div>
                      {row.uid !== currentUid && onStartDirectChat && (
                        <button
                          type="button"
                          disabled={rulesBlocked}
                          onClick={(e) => {
                            e.stopPropagation();
                            onStartDirectChat(row.uid, row.fullName);
                          }}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#3478F6]/20 border border-[#3478F6]/45 text-[#3478F6] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Chat</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Table View (>= md) */}
            <div className="hidden md:block overflow-x-auto max-h-56 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#17243B] border-b border-white/[0.07] text-[10px] font-mono uppercase tracking-wider text-[#94A3B8] sticky top-0">
                  <tr>
                    <th className="py-2.5 px-3.5">Faculty Member</th>
                    <th className="py-2.5 px-3.5">Safety Status</th>
                    <th className="py-2.5 px-3.5">Building / Place</th>
                    <th className="py-2.5 px-3.5">GPS Consent</th>
                    <th className="py-2.5 px-3.5">Last Update</th>
                    <th className="py-2.5 px-3.5 text-right">Contact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-xs text-[#94A3B8]">
                        {approvedTeachers.length === 0
                          ? 'No approved teachers enrolled for this institution yet.'
                          : 'No faculty members match the selected filter.'}
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row) => (
                      <tr
                        key={row.uid}
                        onClick={() => setInspectedTeacherUid(row.uid)}
                        className={`cursor-pointer transition-colors ${
                          row.status === 'NEED_HELP'
                            ? 'bg-[#F04452]/10 hover:bg-[#F04452]/18'
                            : effectiveInspectedRow?.uid === row.uid
                            ? 'bg-[#17243B]/90'
                            : 'hover:bg-[#17243B]/55'
                        }`}
                      >
                        <td className="py-2.5 px-3.5">
                          <div className="font-semibold text-[#F8FAFC]">{row.fullName}</div>
                          <div className="text-[11px] text-[#94A3B8]">
                            {formatTeacherMemberId(row.uid, schoolCode)} · {row.designation}
                          </div>
                        </td>
                        <td className="py-2.5 px-3.5">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border ${
                              row.status === 'REACHED_PLACE'
                                ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/40'
                                : row.status === 'NEED_HELP'
                                ? 'bg-[#F04452]/20 text-[#F04452] border-[#F04452]/50'
                                : 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40'
                            }`}
                          >
                            {row.status === 'REACHED_PLACE'
                              ? 'REACHED'
                              : row.status === 'NEED_HELP'
                              ? 'NEED HELP'
                              : 'NOT RESPONDED'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3.5 text-[#F8FAFC]/85">
                          <div className="truncate max-w-[200px]">
                            {row.assemblyPoint || row.building || row.assignedLocation}
                            {row.floor ? ` · ${row.floor}` : ''}
                          </div>
                          {row.note && (
                            <div className="text-[11px] text-[#94A3B8] truncate max-w-[210px]">
                              {row.note}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3.5 font-mono text-[11px] tabular-nums">
                          {row.lat !== undefined && row.lng !== undefined ? (
                            <a
                              href={`https://www.google.com/maps?q=${row.lat},${row.lng}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-[#3478F6] hover:underline inline-flex items-center gap-1"
                            >
                              <span>
                                {row.lat.toFixed(4)}, {row.lng.toFixed(4)}
                              </span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span className="text-[#94A3B8]">Not shared</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3.5 font-mono text-[11px] text-[#94A3B8] tabular-nums">
                          {row.updatedAtMs
                            ? formatRelativeActivity(row.updatedAtMs, false)
                            : 'Awaiting'}
                        </td>
                        <td className="py-2.5 px-3.5 text-right">
                          {row.uid !== currentUid && onStartDirectChat && (
                            <button
                              type="button"
                              disabled={rulesBlocked}
                              onClick={(e) => {
                                e.stopPropagation();
                                onStartDirectChat(row.uid, row.fullName);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#3478F6]/18 hover:bg-[#3478F6] border border-[#3478F6]/40 text-[#3478F6] hover:text-white text-[11px] font-semibold inline-flex items-center gap-1 transition-all cursor-pointer disabled:opacity-40"
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span>Chat</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
