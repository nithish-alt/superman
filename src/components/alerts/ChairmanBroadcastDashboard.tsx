import React, { useEffect, useState } from 'react';
import {
  Flame,
  Waves,
  Activity,
  Wind,
  Send,
  History,
  Eye,
  CheckCircle2,
  AlertTriangle,
  X,
  Building2,
  Users,
  Clock,
  Info,
} from 'lucide-react';
import {
  EMERGENCY_BROADCAST_TEMPLATES,
  EMERGENCY_CATEGORY_ORDER,
  type EmergencyBroadcastCategory,
} from '../../constants/emergencyBroadcasts';
import {
  broadcastEmergencyAlertToSchool,
  subscribeAlertReceiptsForChairman,
  subscribeChairmanBroadcasts,
  type AlertDeliveryReceiptRecord,
  type BroadcastExecutionResult,
  type FirebaseEmergencyAlert,
  type InstitutionMemberRecord,
  type SchoolInstitutionRecord,
} from '../../services/alertBroadcastService';
import { BroadcastConfirmModal } from './BroadcastConfirmModal';
import { soundEngine } from '../../utils/soundEngine';

interface ChairmanBroadcastDashboardProps {
  firebaseUid: string | null;
  schoolCode: string;
  schoolName: string;
  senderName: string;
  institution: SchoolInstitutionRecord | null;
  member: InstitutionMemberRecord | null;
  enrolledTeachers: InstitutionMemberRecord[];
  onRequiresAuthPrompt?: () => void;
}

const CATEGORY_STYLES: Record<
  EmergencyBroadcastCategory,
  {
    icon: React.ComponentType<{ className?: string }>;
    cardClass: string;
    iconBoxClass: string;
    actionBtnClass: string;
    labelTextClass: string;
  }
> = {
  FIRE: {
    icon: Flame,
    cardClass: 'bg-red-950/25 border-red-500/40 hover:border-red-400/70',
    iconBoxClass: 'bg-red-600/20 border-red-500/40 text-red-400',
    actionBtnClass: 'bg-red-600 hover:bg-red-500 text-white',
    labelTextClass: 'text-red-400',
  },
  FLOOD: {
    icon: Waves,
    cardClass: 'bg-blue-950/25 border-blue-500/40 hover:border-blue-400/70',
    iconBoxClass: 'bg-blue-600/20 border-blue-500/40 text-blue-400',
    actionBtnClass: 'bg-blue-600 hover:bg-blue-500 text-white',
    labelTextClass: 'text-blue-400',
  },
  EARTHQUAKE: {
    icon: Activity,
    cardClass: 'bg-amber-950/25 border-amber-500/40 hover:border-amber-400/70',
    iconBoxClass: 'bg-amber-600/20 border-amber-500/40 text-amber-400',
    actionBtnClass: 'bg-amber-600 hover:bg-amber-500 text-white',
    labelTextClass: 'text-amber-400',
  },
  CYCLONE: {
    icon: Wind,
    cardClass: 'bg-cyan-950/25 border-cyan-500/40 hover:border-cyan-400/70',
    iconBoxClass: 'bg-cyan-600/20 border-cyan-500/40 text-cyan-400',
    actionBtnClass: 'bg-cyan-600 hover:bg-cyan-500 text-white',
    labelTextClass: 'text-cyan-400',
  },
};

function formatDateTime(ms: number | null): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const ChairmanBroadcastDashboard: React.FC<ChairmanBroadcastDashboardProps> = ({
  firebaseUid,
  schoolCode,
  schoolName,
  senderName,
  institution,
  member,
  enrolledTeachers,
  onRequiresAuthPrompt,
}) => {
  const [selectedCategory, setSelectedCategory] =
    useState<EmergencyBroadcastCategory | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [broadcastFeedback, setBroadcastFeedback] =
    useState<BroadcastExecutionResult | null>(null);
  const [broadcastError, setBroadcastError] = useState<string | null>(null);

  const [historyAlerts, setHistoryAlerts] = useState<FirebaseEmergencyAlert[]>([]);
  const [receiptsByAlert, setReceiptsByAlert] = useState<
    Record<string, AlertDeliveryReceiptRecord[]>
  >({});
  const [inspectedAlertId, setInspectedAlertId] = useState<string | null>(null);
  const [subscriptionError, setSubscriptionError] = useState<Error | null>(null);
  const [mobileSectionTab, setMobileSectionTab] = useState<'COMPOSE' | 'HISTORY'>('COMPOSE');

  if (subscriptionError) {
    throw subscriptionError;
  }

  const isAuthorizedChairman =
    Boolean(firebaseUid) &&
    Boolean(institution) &&
    member?.role === 'CHAIRMAN' &&
    institution?.chairmanUid === firebaseUid;

  // Subscribe to Chairman broadcast history in Firestore
  useEffect(() => {
    if (!firebaseUid || !isAuthorizedChairman) {
      setHistoryAlerts([]);
      return;
    }

    const activeCode = institution?.schoolCode || schoolCode;
    const unsub = subscribeChairmanBroadcasts(
      activeCode,
      firebaseUid,
      (items) => {
        setHistoryAlerts(items);
      },
      (err) => {
        setSubscriptionError(err);
      }
    );

    return () => unsub();
  }, [firebaseUid, isAuthorizedChairman, institution?.schoolCode, schoolCode]);

  // Subscribe to per-teacher receipts for each broadcast in history
  useEffect(() => {
    if (!firebaseUid || !isAuthorizedChairman || historyAlerts.length === 0) {
      setReceiptsByAlert({});
      return;
    }

    const activeCode = institution?.schoolCode || schoolCode;
    const unsubs = historyAlerts.map((alert) =>
      subscribeAlertReceiptsForChairman(
        activeCode,
        alert.alertId,
        firebaseUid,
        (rows) => {
          setReceiptsByAlert((prev) => ({ ...prev, [alert.alertId]: rows }));
        },
        (err) => {
          setSubscriptionError(err);
        }
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [firebaseUid, isAuthorizedChairman, historyAlerts, institution?.schoolCode, schoolCode]);

  const handleSelectEmergency = (category: EmergencyBroadcastCategory) => {
    setBroadcastError(null);
    if (!firebaseUid || !isAuthorizedChairman) {
      soundEngine.playTick();
      setBroadcastError(
        'A verified Firebase Chairman session is required before issuing institutional emergency broadcasts.'
      );
      onRequiresAuthPrompt?.();
      return;
    }
    soundEngine.playTick();
    setSelectedCategory(category);
  };

  const handleConfirmBroadcast = async () => {
    if (!selectedCategory) return;
    setIsSubmitting(true);
    setBroadcastError(null);
    setBroadcastFeedback(null);

    try {
      const result = await broadcastEmergencyAlertToSchool({
        category: selectedCategory,
        schoolCode: institution?.schoolCode || schoolCode,
        schoolName: institution?.schoolName || schoolName,
        senderName,
      });
      soundEngine.playAlarmChime();
      setBroadcastFeedback(result);
      setSelectedCategory(null);
    } catch (err) {
      soundEngine.playTick(320);
      let msg = err instanceof Error ? err.message : 'Emergency broadcast failed.';
      try {
        const parsed = JSON.parse(msg);
        if (parsed?.error) msg = parsed.error;
      } catch {
        // plain error message
      }
      setBroadcastError(msg);
      setSelectedCategory(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const inspectedAlert =
    historyAlerts.find((a) => a.alertId === inspectedAlertId) || null;
  const inspectedReceipts = inspectedAlert
    ? receiptsByAlert[inspectedAlert.alertId] || []
    : [];

  return (
    <div className="space-y-4 md:space-y-6">
      {/* MOBILE (< md): Clean Segmented Switcher between Send Alert & Broadcast History */}
      <div className="md:hidden grid grid-cols-2 gap-1.5 bg-slate-900 border border-slate-800 p-1 rounded-2xl">
        <button
          type="button"
          onClick={() => setMobileSectionTab('COMPOSE')}
          className={`min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            mobileSectionTab === 'COMPOSE'
              ? 'bg-red-600 text-white shadow'
              : 'text-slate-300'
          }`}
        >
          <Send className="w-3.5 h-3.5" />
          <span>Send Alert</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileSectionTab('HISTORY')}
          className={`min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            mobileSectionTab === 'HISTORY'
              ? 'bg-blue-600 text-white shadow'
              : 'text-slate-300'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>History ({historyAlerts.length})</span>
        </button>
      </div>

      {/* QUICK EMERGENCY BROADCAST HEADER & 4 LARGE BUTTONS */}
      <section className={`${mobileSectionTab === 'COMPOSE' ? 'block' : 'hidden md:block'} bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5 sm:space-y-6`}>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-4 sm:pb-5">
          <div className="space-y-1.5 min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              QUICK EMERGENCY BROADCAST
            </h1>
            <p className="text-sm text-slate-300">
              Select an emergency category to notify all registered teachers immediately.
            </p>
          </div>
          <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2 font-mono tabular-nums">
            <span>{institution?.schoolName || schoolName}</span>
            <span aria-hidden="true">·</span>
            <span>{enrolledTeachers.length} Registered Teachers</span>
          </div>
        </div>

        {/* Feedback / Error Banners */}
        {broadcastFeedback && (
          <div
            className={`rounded-xl p-4 border text-xs space-y-1.5 ${
              broadcastFeedback.totalRecipients > 0
                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-100'
                : 'bg-amber-950/40 border-amber-500/40 text-amber-100'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{broadcastFeedback.headline}</span>
              </div>
              <button
                type="button"
                onClick={() => setBroadcastFeedback(null)}
                className="text-slate-400 hover:text-white"
                aria-label="Dismiss status banner"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="leading-relaxed opacity-90">{broadcastFeedback.details}</p>
          </div>
        )}

        {broadcastError && (
          <div className="rounded-xl p-4 bg-red-950/40 border border-red-500/40 text-red-200 text-xs flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{broadcastError}</span>
            </div>
            <button
              type="button"
              onClick={() => setBroadcastError(null)}
              className="text-red-300 hover:text-white shrink-0"
              aria-label="Dismiss error banner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* EXACTLY FOUR LARGE EMERGENCY ALERT BUTTONS */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {EMERGENCY_CATEGORY_ORDER.map((categoryKey) => {
            const template = EMERGENCY_BROADCAST_TEMPLATES[categoryKey];
            const style = CATEGORY_STYLES[categoryKey];
            const Icon = style.icon;

            return (
              <button
                key={categoryKey}
                type="button"
                onClick={() => handleSelectEmergency(categoryKey)}
                className={`group text-left rounded-2xl border p-4 sm:p-6 transition-all duration-150 cursor-pointer flex flex-col justify-between gap-4 sm:gap-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 active:scale-[0.99] ${style.cardClass}`}
              >
                <div className="flex items-start gap-3.5 sm:gap-4">
                  <div
                    className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl border flex items-center justify-center shrink-0 ${style.iconBoxClass}`}
                  >
                    <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                  </div>
                  <div className="space-y-1.5 min-w-0">
                    <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                      {template.buttonLabel}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      {template.shortDescription}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10">
                  <span className={`text-xs font-semibold ${style.labelTextClass}`}>
                    Predefined CRITICAL Protocol
                  </span>
                  <span
                    className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${style.actionBtnClass}`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>SEND ALERT</span>
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* CHAIRMAN BROADCAST HISTORY */}
      <section className={`${mobileSectionTab === 'HISTORY' ? 'block' : 'hidden md:block'} bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <History className="w-4 h-4 text-slate-300" />
            <h2 className="text-base font-bold text-white">Chairman Broadcast History</h2>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {historyAlerts.length} Official Broadcast{historyAlerts.length === 1 ? '' : 's'}
          </span>
        </div>

        {!isAuthorizedChairman ? (
          <div className="p-6 text-center rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 space-y-1">
            <p className="font-semibold text-slate-200">
              Chairman Firebase session required to view institutional broadcast history
            </p>
            <p>
              Sign in with your verified Chairman Firebase account linked to this institution to access
              real-time broadcast logs and teacher delivery receipts.
            </p>
          </div>
        ) : historyAlerts.length === 0 ? (
          <div className="p-8 text-center rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 space-y-1">
            <p className="font-semibold text-slate-200">No emergency broadcasts sent yet</p>
            <p>
              Select one of the four emergency categories above to issue your first official
              institutional broadcast.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card View */}
            <div className="md:hidden space-y-3">
              {historyAlerts.map((alert) => {
                const receipts = receiptsByAlert[alert.alertId] || [];
                const deliveredCount = receipts.filter((r) => r.delivered).length;
                const acknowledgedCount = receipts.filter((r) => r.acknowledged).length;
                const total = alert.totalRecipients;

                let statusText = 'Awaiting Delivery';
                let statusClass = 'text-amber-300';
                if (total === 0 || alert.status === 'CREATED_NO_TEACHERS') {
                  statusText = 'No Registered Teachers';
                  statusClass = 'text-slate-400';
                } else if (acknowledgedCount === total) {
                  statusText = 'All Acknowledged';
                  statusClass = 'text-emerald-400';
                } else if (deliveredCount === total) {
                  statusText = 'Delivered to All';
                  statusClass = 'text-blue-400';
                } else if (deliveredCount > 0) {
                  statusText = 'Partially Delivered';
                  statusClass = 'text-sky-300';
                }

                const catStyle = CATEGORY_STYLES[alert.category];

                return (
                  <div
                    key={alert.alertId}
                    className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`font-bold ${catStyle.labelTextClass}`}>{alert.category}</span>
                      <span className={`font-semibold ${statusClass}`}>{statusText}</span>
                    </div>
                    <div className="font-semibold text-white">{alert.title}</div>
                    <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                      {formatDateTime(alert.createdAtMs)}
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 text-center font-mono tabular-nums">
                      <div className="bg-slate-900 rounded-lg p-1.5">
                        <div className="text-[10px] text-slate-400">Recipients</div>
                        <div className="font-bold text-white">{total}</div>
                      </div>
                      <div className="bg-slate-900 rounded-lg p-1.5">
                        <div className="text-[10px] text-slate-400">Delivered</div>
                        <div className="font-bold text-blue-300">{deliveredCount}</div>
                      </div>
                      <div className="bg-slate-900 rounded-lg p-1.5">
                        <div className="text-[10px] text-slate-400">Ack</div>
                        <div className="font-bold text-emerald-400">{acknowledgedCount}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspectedAlertId(alert.alertId)}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Inspect Receipts</span>
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-3 pr-4 font-semibold">Emergency Type</th>
                    <th className="py-3 pr-4 font-semibold">Announcement Title</th>
                    <th className="py-3 pr-4 font-semibold">Date & Time</th>
                    <th className="py-3 pr-4 font-semibold text-right">Recipients</th>
                    <th className="py-3 pr-4 font-semibold text-right">Delivered</th>
                    <th className="py-3 pr-4 font-semibold text-right">Acknowledged</th>
                    <th className="py-3 pr-4 font-semibold">Broadcast Status</th>
                    <th className="py-3 font-semibold text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {historyAlerts.map((alert) => {
                    const receipts = receiptsByAlert[alert.alertId] || [];
                    const deliveredCount = receipts.filter((r) => r.delivered).length;
                    const acknowledgedCount = receipts.filter((r) => r.acknowledged).length;
                    const total = alert.totalRecipients;

                    let statusText = 'Awaiting Delivery';
                    let statusClass = 'text-amber-300';
                    if (total === 0 || alert.status === 'CREATED_NO_TEACHERS') {
                      statusText = 'No Registered Teachers';
                      statusClass = 'text-slate-400';
                    } else if (acknowledgedCount === total) {
                      statusText = 'All Acknowledged';
                      statusClass = 'text-emerald-400';
                    } else if (deliveredCount === total) {
                      statusText = 'Delivered to All';
                      statusClass = 'text-blue-400';
                    } else if (deliveredCount > 0) {
                      statusText = 'Partially Delivered';
                      statusClass = 'text-sky-300';
                    }

                    const catStyle = CATEGORY_STYLES[alert.category];

                    return (
                      <tr
                        key={alert.alertId}
                        className="hover:bg-slate-800/30 transition-colors"
                      >
                        <td className="py-3.5 pr-4 font-bold whitespace-nowrap">
                          <span className={catStyle.labelTextClass}>{alert.category}</span>
                        </td>
                        <td className="py-3.5 pr-4 text-white font-medium max-w-xs">
                          <div className="truncate">{alert.title}</div>
                        </td>
                        <td className="py-3.5 pr-4 text-slate-300 font-mono tabular-nums whitespace-nowrap">
                          {formatDateTime(alert.createdAtMs)}
                        </td>
                        <td className="py-3.5 pr-4 text-right font-mono tabular-nums text-white">
                          {total}
                        </td>
                        <td className="py-3.5 pr-4 text-right font-mono tabular-nums text-blue-300">
                          {deliveredCount}
                        </td>
                        <td className="py-3.5 pr-4 text-right font-mono tabular-nums text-emerald-400 font-bold">
                          {acknowledgedCount}
                        </td>
                        <td className={`py-3.5 pr-4 font-semibold whitespace-nowrap ${statusClass}`}>
                          {statusText}
                        </td>
                        <td className="py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => setInspectedAlertId(alert.alertId)}
                            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Inspect</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* CONFIRMATION POPUP */}
      <BroadcastConfirmModal
        category={selectedCategory}
        institutionName={institution?.schoolName || schoolName}
        schoolCode={institution?.schoolCode || schoolCode}
        recipientCount={enrolledTeachers.length}
        isSubmitting={isSubmitting}
        onCancel={() => !isSubmitting && setSelectedCategory(null)}
        onConfirm={handleConfirmBroadcast}
      />

      {/* INSPECT PREVIOUS BROADCAST MODAL */}
      {inspectedAlert && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-950/70 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-mono text-slate-400 truncate">
                  {inspectedAlert.category} · {inspectedAlert.alertId}
                </div>
                <h3 className="text-sm font-bold text-white">{inspectedAlert.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectedAlertId(null)}
                className="p-2 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Close broadcast inspection"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-5 text-xs flex-1">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
                <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 shrink-0" />
                    {inspectedAlert.schoolName} ({inspectedAlert.schoolCode})
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    {formatDateTime(inspectedAlert.createdAtMs)}
                  </span>
                </div>
                <p className="text-sm text-slate-200 leading-relaxed">
                  {inspectedAlert.message}
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold text-white flex items-center gap-2">
                    <Users className="w-4 h-4 text-slate-400" />
                    <span>Per-Teacher Delivery & Read Tracking</span>
                  </h4>
                  <span className="text-slate-400 font-mono tabular-nums">
                    {inspectedReceipts.filter((r) => r.acknowledged).length} /{' '}
                    {inspectedAlert.totalRecipients} Acknowledged
                  </span>
                </div>

                {inspectedReceipts.length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 text-slate-400 flex items-center gap-2">
                    <Info className="w-4 h-4 shrink-0" />
                    <span>No teacher recipients were enrolled at broadcast time.</span>
                  </div>
                ) : (
                  <div className="border border-slate-800 rounded-xl overflow-hidden">
                    {/* Mobile Receipt Cards (< sm) */}
                    <div className="sm:hidden divide-y divide-slate-800/70">
                      {inspectedReceipts.map((r) => (
                        <div key={r.teacherUid} className="p-3 space-y-1 bg-slate-950/60">
                          <div className="font-semibold text-white text-xs">{r.teacherName}</div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                            {r.delivered ? (
                              <span className="text-blue-300">
                                Delivered · {formatDateTime(r.deliveredAtMs)}
                              </span>
                            ) : (
                              <span className="text-amber-300">Pending sync</span>
                            )}
                            {r.acknowledged ? (
                              <span className="text-emerald-400 font-bold">
                                Ack · {formatDateTime(r.acknowledgedAtMs)}
                              </span>
                            ) : (
                              <span className="text-slate-400">Unread</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Receipt Table (>= sm) */}
                    <div className="hidden sm:block overflow-x-auto">
                      <table className="w-full text-left border-collapse min-w-[440px]">
                        <thead>
                          <tr className="bg-slate-950 text-slate-400 border-b border-slate-800">
                            <th className="py-2.5 px-3 font-semibold">Teacher</th>
                            <th className="py-2.5 px-3 font-semibold">Delivery Status</th>
                            <th className="py-2.5 px-3 font-semibold">Acknowledgement</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70">
                          {inspectedReceipts.map((r) => (
                            <tr key={r.teacherUid}>
                              <td className="py-2.5 px-3 font-medium text-white">
                                {r.teacherName}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums">
                                {r.delivered ? (
                                  <span className="text-blue-300">
                                    Delivered · {formatDateTime(r.deliveredAtMs)}
                                  </span>
                                ) : (
                                  <span className="text-amber-300">Pending teacher sync</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums">
                                {r.acknowledged ? (
                                  <span className="text-emerald-400 font-semibold">
                                    Acknowledged · {formatDateTime(r.acknowledgedAtMs)}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">Unread / Unacknowledged</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
