import React, { useEffect, useRef, useState } from 'react';
import {
  Flame,
  Waves,
  Activity,
  Wind,
  CheckCircle2,
  BellRing,
  Check,
  Loader2,
  Building2,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import {
  acknowledgeAlertReceipt,
  markReceiptDelivered,
  subscribeTeacherAlerts,
  subscribeTeacherOwnReceipt,
  type AlertDeliveryReceiptRecord,
  type FirebaseEmergencyAlert,
  type InstitutionMemberRecord,
} from '../../services/alertBroadcastService';
import type { EmergencyBroadcastCategory } from '../../constants/emergencyBroadcasts';
import { soundEngine } from '../../utils/soundEngine';

interface TeacherNotificationDashboardProps {
  firebaseUid: string | null;
  schoolCode: string;
  member: InstitutionMemberRecord | null;
  compact?: boolean;
  onNavigateToAlerts?: () => void;
}

const CATEGORY_META: Record<
  EmergencyBroadcastCategory,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    accentText: string;
    unreadSurface: string;
  }
> = {
  FIRE: {
    label: 'FIRE EMERGENCY',
    icon: Flame,
    accentText: 'text-red-400',
    unreadSurface: 'bg-red-950/35 border-red-500/60',
  },
  FLOOD: {
    label: 'FLOOD EMERGENCY',
    icon: Waves,
    accentText: 'text-blue-400',
    unreadSurface: 'bg-blue-950/35 border-blue-500/60',
  },
  EARTHQUAKE: {
    label: 'EARTHQUAKE EMERGENCY',
    icon: Activity,
    accentText: 'text-amber-400',
    unreadSurface: 'bg-amber-950/35 border-amber-500/60',
  },
  CYCLONE: {
    label: 'CYCLONE EMERGENCY',
    icon: Wind,
    accentText: 'text-cyan-400',
    unreadSurface: 'bg-cyan-950/35 border-cyan-500/60',
  },
};

function formatTimestamp(ms: number | null): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const TeacherNotificationDashboard: React.FC<TeacherNotificationDashboardProps> = ({
  firebaseUid,
  schoolCode,
  member,
  compact = false,
  onNavigateToAlerts,
}) => {
  const [alerts, setAlerts] = useState<FirebaseEmergencyAlert[]>([]);
  const [receipts, setReceipts] = useState<Record<string, AlertDeliveryReceiptRecord | null>>({});
  const [acknowledgingId, setAcknowledgingId] = useState<string | null>(null);
  const [subscriptionError, setSubscriptionError] = useState<Error | null>(null);
  const deliveryTriggeredRef = useRef<Set<string>>(new Set());

  if (subscriptionError) {
    throw subscriptionError;
  }

  const activeSchoolCode = member?.schoolCode || schoolCode;

  // Subscribe to institutional emergency alerts addressed to this teacher
  useEffect(() => {
    if (!firebaseUid || !member || member.role !== 'TEACHER' || member.status !== 'APPROVED') {
      setAlerts([]);
      return;
    }

    const unsub = subscribeTeacherAlerts(
      activeSchoolCode,
      firebaseUid,
      (incomingAlerts) => {
        setAlerts(incomingAlerts);
      },
      (err) => {
        setSubscriptionError(err);
      }
    );

    return () => unsub();
  }, [firebaseUid, member, activeSchoolCode]);

  // Subscribe to this teacher's own receipt for each alert and mark delivered automatically
  useEffect(() => {
    if (!firebaseUid || !member || alerts.length === 0) {
      setReceipts({});
      return;
    }

    const unsubs = alerts.map((alert) =>
      subscribeTeacherOwnReceipt(
        activeSchoolCode,
        alert.alertId,
        firebaseUid,
        (receipt) => {
          setReceipts((prev) => ({ ...prev, [alert.alertId]: receipt }));
          if (
            receipt &&
            !receipt.delivered &&
            !deliveryTriggeredRef.current.has(alert.alertId)
          ) {
            deliveryTriggeredRef.current.add(alert.alertId);
            void markReceiptDelivered(activeSchoolCode, alert.alertId, firebaseUid);
          }
        },
        (err) => {
          setSubscriptionError(err);
        }
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [firebaseUid, member, alerts, activeSchoolCode]);

  const handleAcknowledge = async (alert: FirebaseEmergencyAlert) => {
    if (!firebaseUid) return;
    setAcknowledgingId(alert.alertId);
    try {
      const receipt = receipts[alert.alertId];
      await acknowledgeAlertReceipt(
        activeSchoolCode,
        alert.alertId,
        firebaseUid,
        Boolean(receipt?.delivered)
      );
      soundEngine.playSuccessChord();
    } catch (err) {
      setSubscriptionError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setAcknowledgingId(null);
    }
  };

  const unreadAlerts = alerts.filter((a) => !receipts[a.alertId]?.acknowledged);
  const displayedAlerts = compact ? unreadAlerts : alerts;

  if (compact) {
    if (
      !firebaseUid ||
      !member ||
      member.role !== 'TEACHER' ||
      member.status !== 'APPROVED' ||
      unreadAlerts.length === 0
    ) {
      return null;
    }
  }

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <BellRing className="w-5 h-5 text-red-400 shrink-0" />
            <h1 className="text-lg sm:text-xl font-bold text-white">
              Teacher Emergency Notification Dashboard
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-300">
            Official emergency announcements issued by your institution Chairman / Campus Administrator.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs font-mono tabular-nums shrink-0">
          <span className={unreadAlerts.length > 0 ? 'text-red-400 font-bold' : 'text-emerald-400'}>
            {unreadAlerts.length} Unread
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="text-slate-400">{alerts.length} Total</span>
          {compact && onNavigateToAlerts && (
            <button
              type="button"
              onClick={onNavigateToAlerts}
              className="sm:ml-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg font-sans font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Alert Center
            </button>
          )}
        </div>
      </div>

      {!firebaseUid || !member || member.status !== 'APPROVED' ? (
        <div className="p-8 text-center rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 space-y-1">
          <p className="font-semibold text-slate-200">
            Approved Teacher Firebase session required to receive live emergency alerts
          </p>
          <p>
            Complete email verification and Chairman approval for your institution School Code to access
            real-time emergency broadcasts.
          </p>
        </div>
      ) : member.role !== 'TEACHER' ? (
        <div className="p-6 rounded-xl bg-amber-950/30 border border-amber-500/40 text-xs text-amber-200 space-y-1">
          <p className="font-bold">
            Current Firebase account is registered as Chairman for {member.schoolName} ({member.schoolCode})
          </p>
          <p>
            To receive and acknowledge Teacher alerts in real time, sign out from the header and sign in
            with an approved Teacher account registered under {member.schoolCode}.
          </p>
        </div>
      ) : displayedAlerts.length === 0 ? (
        <div className="p-8 text-center rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 space-y-1">
          <p className="font-semibold text-slate-200">
            No active emergency announcements for {member.schoolName}
          </p>
          <p>
            New emergency broadcasts issued by your Chairman will appear here immediately with sound
            and confirmation status.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {displayedAlerts.map((alert) => {
            const receipt = receipts[alert.alertId];
            const isAcknowledged = Boolean(receipt?.acknowledged);
            const meta = CATEGORY_META[alert.category];
            const Icon = meta.icon;

            return (
              <article
                key={alert.alertId}
                className={`rounded-2xl border p-4 sm:p-5 transition-colors space-y-4 ${
                  isAcknowledged
                    ? 'bg-slate-950/70 border-slate-800'
                    : meta.unreadSurface
                }`}
              >
                {/* Top metadata line (Zero-pill clean typography) */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2 font-semibold">
                    <span className={`inline-flex items-center gap-1.5 ${meta.accentText}`}>
                      <Icon className="w-4 h-4" />
                      <span>{meta.label}</span>
                    </span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span className="text-red-400 inline-flex items-center gap-1 font-mono">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Priority: {alert.priority}
                    </span>
                  </div>

                  <div className="font-semibold font-mono tabular-nums">
                    {isAcknowledged ? (
                      <span className="text-emerald-400 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Read & Acknowledged
                      </span>
                    ) : (
                      <span className="text-red-300">Unread · Action Required</span>
                    )}
                  </div>
                </div>

                {/* Title & Complete Predefined Message */}
                <div className="space-y-2">
                  <h2 className="text-base sm:text-lg font-bold text-white">
                    {alert.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                    {alert.message}
                  </p>
                </div>

                {/* Footer Info & ACKNOWLEDGE Button */}
                <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-300">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>
                      Sender: <strong className="text-white">Chairman / Campus Administrator</strong> ({alert.senderName})
                    </span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5 text-slate-400" />
                      {alert.schoolName}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {formatTimestamp(alert.createdAtMs)}
                    </span>
                  </div>

                  {!isAcknowledged ? (
                    <button
                      type="button"
                      disabled={acknowledgingId === alert.alertId}
                      onClick={() => handleAcknowledge(alert)}
                      className="w-full sm:w-auto min-h-[48px] sm:min-h-0 px-4 py-2.5 sm:py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {acknowledgingId === alert.alertId ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>ACKNOWLEDGE</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="text-xs font-mono tabular-nums text-emerald-400 whitespace-nowrap shrink-0">
                      Acknowledged {formatTimestamp(receipt?.acknowledgedAtMs ?? null)}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
