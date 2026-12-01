import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Loader2,
  MapPin,
  Radio,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import {
  formatMessagingErrorForUser,
  generateClientRequestId,
  type EmergencyBroadcastCategoryTag,
  type MessagingPriority,
} from '../../types/messaging';
import type { ApprovedTeacherRosterInput } from './TeacherSafetyReportingConsole';

export type BroadcastTargetScope = 'ALL_TEACHERS' | 'BUILDINGS' | 'FLOORS' | 'RESPONSE_TEAMS';

interface EmergencyBroadcastModalProps {
  isOpen: boolean;
  onClose: () => void;
  schoolCode: string;
  approvedTeachers: ApprovedTeacherRosterInput[];
  assemblyPointOptions: string[];
  locationOptions: string[];
  onSendBroadcast: (params: {
    text: string;
    priority: MessagingPriority;
    category: EmergencyBroadcastCategoryTag;
    affectedBuilding?: string;
    affectedFloor?: string;
    assemblyPoint?: string;
    targetScopeLabel: string;
    requiresAck: boolean;
    customTargetUids?: string[];
    clientRequestId?: string;
  }) => Promise<void>;
}

const EVACUATION_TEMPLATES: Array<{
  label: string;
  category: EmergencyBroadcastCategoryTag;
  priority: MessagingPriority;
  text: string;
}> = [
  {
    label: 'Immediate Building Evacuation',
    category: 'EVACUATION',
    priority: 'CRITICAL',
    text: 'IMMEDIATE EVACUATION: Stop classroom activity now. Guide all students in single file using the nearest clear staircase to your assigned Assembly Point and submit your REACHED THE PLACE & Student Headcount status immediately.',
  },
  {
    label: 'Fire Hazard — Stairwell B Avoidance',
    category: 'FIRE',
    priority: 'CRITICAL',
    text: 'FIRE ALERT: Evacuate affected floor immediately. Close classroom doors behind you, avoid elevators and smoke-filled corridors, proceed to designated Assembly Point, and acknowledge receipt.',
  },
  {
    label: 'Earthquake Drop-Cover-Hold & Muster',
    category: 'EARTHQUAKE',
    priority: 'HIGH',
    text: 'EARTHQUAKE PROTOCOL: Execute Drop, Cover, and Hold On until shaking stops. Once safe, evacuate away from glass facades and overhead lines to the main Assembly Ground.',
  },
  {
    label: 'All-Clear & Safety Confirmation',
    category: 'SAFETY_CONFIRMATION',
    priority: 'SAFETY_CONFIRMATION',
    text: 'SAFETY CONFIRMATION REQUEST: Emergency response teams have secured the sector. Please confirm student headcount at your Assembly Point and acknowledge this advisory.',
  },
];

export const EmergencyBroadcastModal: React.FC<EmergencyBroadcastModalProps> = ({
  isOpen,
  onClose,
  schoolCode,
  approvedTeachers,
  assemblyPointOptions,
  locationOptions,
  onSendBroadcast,
}) => {
  const [targetScope, setTargetScope] = useState<BroadcastTargetScope>('ALL_TEACHERS');
  const [priority, setPriority] = useState<MessagingPriority>('CRITICAL');
  const [category, setCategory] = useState<EmergencyBroadcastCategoryTag>('EVACUATION');
  const [affectedBuilding, setAffectedBuilding] = useState<string>('');
  const [affectedFloor, setAffectedFloor] = useState<string>('');
  const [assemblyPoint, setAssemblyPoint] = useState<string>(assemblyPointOptions[0] || '');
  const [selectedTeamLabels, setSelectedTeamLabels] = useState<string[]>([
    'Floor Marshals',
    'Medical Team',
  ]);
  const [messageText, setMessageText] = useState<string>('');
  const [requiresAck, setRequiresAck] = useState<boolean>(true);
  const [confirmStep, setConfirmStep] = useState<boolean>(false);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const draftClientRequestIdRef = useRef<string | null>(null);

  const uniqueLocations = useMemo(() => {
    const set = new Set<string>(locationOptions);
    for (const t of approvedTeachers) {
      if (t.assignedLocation) set.add(t.assignedLocation);
    }
    return Array.from(set).slice(0, 20);
  }, [locationOptions, approvedTeachers]);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      setConfirmStep(false);
      if (!draftClientRequestIdRef.current) {
        draftClientRequestIdRef.current = generateClientRequestId('brdmsg');
      }
      if (!assemblyPoint && assemblyPointOptions[0]) {
        setAssemblyPoint(assemblyPointOptions[0]);
      }
    } else {
      draftClientRequestIdRef.current = null;
    }
  }, [isOpen, assemblyPointOptions, assemblyPoint]);

  if (!isOpen) return null;

  const targetScopeLabel =
    targetScope === 'ALL_TEACHERS'
      ? `All Approved Teachers (${approvedTeachers.length})`
      : targetScope === 'BUILDINGS'
      ? `Building: ${affectedBuilding.trim() || 'Specified Sector'}`
      : targetScope === 'FLOORS'
      ? `Floor Zone: ${affectedBuilding.trim() || 'Campus'} · ${affectedFloor.trim() || 'Selected Floor'}`
      : `Response Teams (${selectedTeamLabels.join(', ') || 'All Teams'})`;

  const resolvedCustomTargets =
    targetScope === 'ALL_TEACHERS'
      ? approvedTeachers.map((t) => t.uid)
      : approvedTeachers
          .filter((t) => {
            if (targetScope === 'BUILDINGS' && affectedBuilding.trim()) {
              const hay = `${t.assignedLocation || ''} ${t.designation}`.toLowerCase();
              const needle = affectedBuilding.trim().toLowerCase();
              return hay.includes(needle);
            }
            return true;
          })
          .map((t) => t.uid);

  const effectiveTargetUids =
    resolvedCustomTargets.length > 0
      ? resolvedCustomTargets
      : approvedTeachers.map((t) => t.uid);

  const applyTemplate = (tpl: (typeof EVACUATION_TEMPLATES)[number]) => {
    setCategory(tpl.category);
    setPriority(tpl.priority);
    setMessageText(tpl.text);
    setRequiresAck(tpl.priority !== 'NORMAL');
    setErrorMsg(null);
  };

  const toggleTeamLabel = (label: string) => {
    setSelectedTeamLabels((prev) =>
      prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]
    );
  };

  const handleProceedConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim()) {
      setErrorMsg('Broadcast instructions cannot be empty.');
      return;
    }
    setErrorMsg(null);
    setConfirmStep(true);
  };

  const handleTransmit = async () => {
    if (isSending) return;
    if (!draftClientRequestIdRef.current) {
      draftClientRequestIdRef.current = generateClientRequestId('brdmsg');
    }
    setIsSending(true);
    setErrorMsg(null);
    try {
      await onSendBroadcast({
        text: messageText.trim(),
        priority,
        category,
        affectedBuilding: affectedBuilding.trim() || undefined,
        affectedFloor: affectedFloor.trim() || undefined,
        assemblyPoint: assemblyPoint.trim() || undefined,
        targetScopeLabel,
        requiresAck,
        customTargetUids: effectiveTargetUids,
        clientRequestId: draftClientRequestIdRef.current,
      });
      draftClientRequestIdRef.current = null;
      setMessageText('');
      setConfirmStep(false);
      onClose();
    } catch (err) {
      setErrorMsg(
        formatMessagingErrorForUser(err, 'Failed to transmit official emergency broadcast.')
      );
      setConfirmStep(false);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#080F1F]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="One-Click Emergency Broadcast"
    >
      <div className="animate-modal-in bg-[#111C31] border border-white/[0.1] rounded-2xl w-full max-w-2xl overflow-hidden max-h-[90dvh] flex flex-col shadow-[0_24px_60px_rgba(2,6,23,0.75)]">
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/[0.08] flex items-center justify-between gap-2 bg-[#17243B]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#F04452]/20 border border-[#F04452]/45 flex items-center justify-center text-[#F04452] shrink-0">
              <Radio className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#F8FAFC] truncate">
                Chairman Emergency Broadcast Composer
              </h3>
              <p className="text-[11px] font-mono text-[#94A3B8] truncate">
                {schoolCode} · Institutional Command · Delivery & Ack Tracking
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmStep(false);
              onClose();
            }}
            className="text-[#94A3B8] hover:text-[#F8FAFC] p-2 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:p-1.5 rounded-lg hover:bg-white/[0.06] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            aria-label="Close broadcast modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={handleProceedConfirm}
          className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1 text-xs"
        >
          {/* Quick Templates */}
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#94A3B8] mb-2">
              Quick Evacuation & Safety Templates
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {EVACUATION_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className="text-left px-3.5 py-2.5 rounded-xl bg-[#17243B] hover:bg-[#1E2E4A] active:scale-[0.99] border border-white/[0.08] hover:border-[#3478F6]/50 transition-all cursor-pointer"
                >
                  <div className="font-semibold text-[#F8FAFC]">{tpl.label}</div>
                  <div className="text-[10px] font-mono text-[#94A3B8] mt-0.5">
                    {tpl.priority} · {tpl.category}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Target Scope */}
          <div className="space-y-2">
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[#94A3B8]">
              Target Audience Scope
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'ALL_TEACHERS', label: 'All Teachers' },
                  { id: 'BUILDINGS', label: 'Selected Building' },
                  { id: 'FLOORS', label: 'Specific Floor' },
                  { id: 'RESPONSE_TEAMS', label: 'Response Teams' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTargetScope(item.id)}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                    targetScope === item.id
                      ? 'bg-[#3478F6]/20 border-[#3478F6] text-[#F8FAFC]'
                      : 'bg-[#080F1F] border-white/[0.08] text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {targetScope === 'RESPONSE_TEAMS' && (
              <div className="flex flex-wrap gap-2 pt-1">
                {[
                  'Floor Marshals',
                  'Search & Rescue',
                  'Medical Team',
                  'Security Gate Team',
                  'Evacuation Wardens',
                ].map((team) => (
                  <button
                    key={team}
                    type="button"
                    onClick={() => toggleTeamLabel(team)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                      selectedTeamLabels.includes(team)
                        ? 'bg-[#10B981]/20 border-[#10B981] text-[#10B981]'
                        : 'bg-[#080F1F] border-white/[0.08] text-[#94A3B8]'
                    }`}
                  >
                    {team}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Priority + Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-[#F8FAFC]/90 mb-1.5">
                Priority Level
              </label>
              <select
                value={priority}
                onChange={(e) => {
                  const val = e.target.value as MessagingPriority;
                  setPriority(val);
                  if (val === 'SAFETY_CONFIRMATION') setCategory('SAFETY_CONFIRMATION');
                }}
                className="w-full bg-[#080F1F] border border-white/[0.12] rounded-xl px-3 py-2.5 text-base md:text-xs font-bold text-[#F8FAFC] focus:outline-none focus:border-[#3478F6]"
              >
                <option value="CRITICAL">CRITICAL (Red Alert — Immediate Action)</option>
                <option value="HIGH">HIGH (Orange Priority Warning)</option>
                <option value="NORMAL">NORMAL (Blue Official Notice)</option>
                <option value="SAFETY_CONFIRMATION">
                  SAFETY CONFIRMATION (Green Muster Check)
                </option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#F8FAFC]/90 mb-1.5">
                Emergency Type
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as EmergencyBroadcastCategoryTag)}
                className="w-full bg-[#080F1F] border border-white/[0.12] rounded-xl px-3 py-2.5 text-base md:text-xs text-[#F8FAFC] focus:outline-none focus:border-[#3478F6]"
              >
                <option value="EVACUATION">Evacuation Order</option>
                <option value="FIRE">Fire Emergency</option>
                <option value="FLOOD">Flood / Water Intrusion</option>
                <option value="EARTHQUAKE">Earthquake Protocol</option>
                <option value="CYCLONE">Cyclone / Severe Storm</option>
                <option value="MEDICAL">Medical Emergency</option>
                <option value="SECURITY">Security Lockdown / Gate Alert</option>
                <option value="SAFETY_CONFIRMATION">Safety Confirmation / All-Clear</option>
                <option value="GENERAL">General Operational Notice</option>
              </select>
            </div>
          </div>

          {/* Building, Floor, Assembly Point */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-[#F8FAFC]/90 mb-1.5">
                Affected Building / Sector
              </label>
              <div className="relative">
                <Building2 className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-3 md:top-2.5" />
                <input
                  type="text"
                  list="broadcast-buildings"
                  maxLength={120}
                  value={affectedBuilding}
                  onChange={(e) => setAffectedBuilding(e.target.value)}
                  placeholder="e.g. Science Block A"
                  className="w-full bg-[#080F1F] border border-white/[0.12] rounded-xl pl-8 pr-3 py-2 text-base md:text-xs text-[#F8FAFC] placeholder-[#94A3B8]/65 focus:outline-none focus:border-[#3478F6]"
                />
                <datalist id="broadcast-buildings">
                  {uniqueLocations.map((loc) => (
                    <option key={loc} value={loc} />
                  ))}
                </datalist>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#F8FAFC]/90 mb-1.5">
                Affected Floor / Zone
              </label>
              <input
                type="text"
                maxLength={80}
                value={affectedFloor}
                onChange={(e) => setAffectedFloor(e.target.value)}
                placeholder="e.g. All Floors / 2nd Floor"
                className="w-full bg-[#080F1F] border border-white/[0.12] rounded-xl px-3 py-2 text-base md:text-xs text-[#F8FAFC] placeholder-[#94A3B8]/65 focus:outline-none focus:border-[#3478F6]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#F8FAFC]/90 mb-1.5">
                Designated Assembly Point
              </label>
              <div className="relative">
                <MapPin className="w-3.5 h-3.5 text-[#10B981] absolute left-3 top-3 md:top-2.5" />
                <input
                  type="text"
                  list="broadcast-assembly-points"
                  maxLength={140}
                  value={assemblyPoint}
                  onChange={(e) => setAssemblyPoint(e.target.value)}
                  placeholder="e.g. Main Assembly Ground"
                  className="w-full bg-[#080F1F] border border-white/[0.12] rounded-xl pl-8 pr-3 py-2 text-base md:text-xs text-[#F8FAFC] placeholder-[#94A3B8]/65 focus:outline-none focus:border-[#3478F6]"
                />
                <datalist id="broadcast-assembly-points">
                  {assemblyPointOptions.map((ap) => (
                    <option key={ap} value={ap} />
                  ))}
                </datalist>
              </div>
            </div>
          </div>

          {/* Broadcast Message Body */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[11px] font-semibold text-[#F8FAFC]/90">
                Official Evacuation / Emergency Instructions
              </label>
              <span className="text-[10px] font-mono text-[#94A3B8] tabular-nums">
                {messageText.length}/2000
              </span>
            </div>
            <textarea
              rows={4}
              maxLength={2000}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Write clear, actionable emergency instructions..."
              className="w-full bg-[#080F1F] border border-white/[0.12] rounded-xl p-3 text-base md:text-xs text-[#F8FAFC] placeholder-[#94A3B8]/65 focus:outline-none focus:border-[#3478F6]"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs text-[#94A3B8] cursor-pointer">
            <input
              type="checkbox"
              checked={requiresAck}
              onChange={(e) => setRequiresAck(e.target.checked)}
              className="rounded border-white/20 bg-[#080F1F] text-[#3478F6]"
            />
            <span>
              Require explicit <strong className="text-[#F8FAFC]">ACKNOWLEDGE</strong> confirmation
              from recipients (tracked separately from Read status)
            </span>
          </label>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#F04452]/15 border border-[#F04452]/50 text-xs text-red-100 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#F04452] shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {confirmStep ? (
            <div className="animate-modal-in p-4 rounded-xl bg-[#F04452]/14 border border-[#F04452]/65 space-y-3">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-[#F04452] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-[#F8FAFC]">
                    Confirm Official {priority} Broadcast Dispatch
                  </div>
                  <div className="text-[11px] text-[#94A3B8] mt-0.5 leading-relaxed">
                    Target: <strong className="text-[#F8FAFC]">{targetScopeLabel}</strong> (
                    {effectiveTargetUids.length} recipients)
                    {assemblyPoint ? ` · Assembly Point: ${assemblyPoint}` : ''}. Once transmitted,
                    this broadcast persists immediately to Firestore.
                  </div>
                </div>
              </div>
              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmStep(false)}
                  className="px-3.5 py-2.5 sm:py-2 rounded-xl bg-[#17243B] border border-white/[0.1] text-xs font-semibold text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer text-center"
                >
                  Edit Broadcast
                </button>
                <button
                  type="button"
                  disabled={isSending}
                  onClick={() => void handleTransmit()}
                  className="px-4 py-2.5 sm:py-2 rounded-xl bg-[#F04452] hover:bg-[#dc3545] active:scale-[0.98] text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-md"
                >
                  {isSending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  <span>Confirm & Dispatch Broadcast</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
              <span className="text-[11px] font-mono text-[#94A3B8] flex items-center gap-1.5 min-w-0">
                <Users className="w-3.5 h-3.5 text-[#3478F6] shrink-0" />
                <span className="truncate">Scope: {targetScopeLabel}</span>
              </span>
              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2.5 sm:py-2 rounded-xl bg-[#17243B] border border-white/[0.1] text-xs font-semibold text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2.5 sm:py-2 rounded-xl bg-[#F04452] hover:bg-[#dc3545] active:scale-[0.98] text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer shadow-md transition-all"
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>Review & Send Broadcast</span>
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
