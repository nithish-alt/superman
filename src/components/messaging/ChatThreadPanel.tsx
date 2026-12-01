import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  FileText,
  Flame,
  Info,
  Loader2,
  MapPin,
  Paperclip,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import {
  canComposeInConversation,
  computeEmergencyAckSummary,
  computeMessageDeliveryState,
  formatChatDateTime,
  formatChatTimestamp,
  formatMessagingErrorForUser,
  formatRelativeActivity,
  validateMessageDraft,
  type ConversationReadState,
  type MessageAcknowledgement,
  type MessagingPermissionDiagnosticReport,
  type NetworkConnectivityStatus,
  type SchoolConversation,
  type SchoolMessage,
  type SchoolPresenceEntry,
} from '../../types/messaging';
import { compressImageFileForFirestore } from '../../services/teacherSafetyFirebaseService';
import { resolveConversationDisplay } from './ConversationSidebar';

export type ThreadMessageFilter = 'ALL' | 'ALERTS' | 'REPORTS' | 'UNREAD';

export interface SendMessageResult {
  confirmed: boolean;
  queued: boolean;
  error?: string;
}

interface ChatThreadPanelProps {
  conversation: SchoolConversation | null;
  conversationsLoaded: boolean;
  messages: SchoolMessage[];
  hasMoreOlder: boolean;
  isLoadingOlder: boolean;
  readStatesByUid: Record<string, ConversationReadState>;
  openedThreadReadCutoffMs: number | null;
  acknowledgementsByMsgId: Record<string, MessageAcknowledgement[]>;
  presenceByUid: Record<string, SchoolPresenceEntry>;
  knownNamesByUid: Record<string, { fullName: string; role: string }>;
  currentUid: string;
  currentName: string;
  currentRole: 'CHAIRMAN' | 'TEACHER';
  locationTagOptions: string[];
  rulesBlocked: boolean;
  networkStatus?: NetworkConnectivityStatus;
  failedOutboxCount?: number;
  sendingOutboxCount?: number;
  onBackToListMobile: () => void;
  onLoadOlderMessages: () => Promise<void>;
  onSendMessage: (params: {
    text: string;
    locationTag?: string;
    attachmentName?: string;
    attachmentMimeType?: string;
    attachmentSizeBytes?: number;
    attachmentDataUrl?: string;
  }) => Promise<SendMessageResult | void>;
  onRetryFailedMessage?: (clientRequestId: string) => Promise<void>;
  onDismissFailedMessage?: (clientRequestId: string) => void;
  onRetryAllFailed?: () => Promise<void>;
  onAcknowledgeBroadcast: (messageId: string, note?: string) => Promise<void>;
  onOpenEmergencyBroadcastModal: () => void;
  onOpenShareLocationModal: () => void;
  onOpenReportIncidentModal: () => void;
  onOpenStudentHeadcountModal: () => void;
  onRunPermissionCheck?: (conversationId: string) => Promise<MessagingPermissionDiagnosticReport>;
}

function getDateLabel(ms: number): string {
  const date = new Date(ms);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
}

function getBroadcastCardPalette(priority: SchoolMessage['priority']): {
  container: string;
  iconBox: string;
  iconColor: string;
  badge: string;
  label: string;
  icon: React.ReactNode;
} {
  switch (priority) {
    case 'CRITICAL':
      return {
        container:
          'bg-gradient-to-br from-[#F04452]/20 via-[#17243B] to-[#111C31] border-[#F04452]/65 shadow-[0_10px_28px_rgba(240,68,82,0.16)]',
        iconBox: 'bg-[#F04452]/20 border-[#F04452]/50 animate-emergency-pulse',
        iconColor: 'text-[#F04452]',
        badge: 'bg-[#F04452]/20 text-red-100 border-[#F04452]/55',
        label: 'CRITICAL EMERGENCY',
        icon: <Flame className="w-4 h-4 text-[#F04452]" />,
      };
    case 'HIGH':
      return {
        container:
          'bg-gradient-to-br from-[#F59E0B]/18 via-[#17243B] to-[#111C31] border-[#F59E0B]/55 shadow-[0_8px_22px_rgba(245,158,11,0.12)]',
        iconBox: 'bg-[#F59E0B]/20 border-[#F59E0B]/45',
        iconColor: 'text-[#F59E0B]',
        badge: 'bg-[#F59E0B]/20 text-amber-100 border-[#F59E0B]/50',
        label: 'HIGH PRIORITY ALERT',
        icon: <AlertTriangle className="w-4 h-4 text-[#F59E0B]" />,
      };
    case 'SAFETY_CONFIRMATION':
      return {
        container:
          'bg-gradient-to-br from-[#10B981]/18 via-[#17243B] to-[#111C31] border-[#10B981]/55 shadow-[0_8px_22px_rgba(16,185,129,0.12)]',
        iconBox: 'bg-[#10B981]/20 border-[#10B981]/45',
        iconColor: 'text-[#10B981]',
        badge: 'bg-[#10B981]/20 text-emerald-100 border-[#10B981]/50',
        label: 'SAFETY CONFIRMATION',
        icon: <ShieldCheck className="w-4 h-4 text-[#10B981]" />,
      };
    default:
      return {
        container:
          'bg-gradient-to-br from-[#3478F6]/18 via-[#17243B] to-[#111C31] border-[#3478F6]/55 shadow-[0_8px_22px_rgba(52,120,246,0.12)]',
        iconBox: 'bg-[#3478F6]/20 border-[#3478F6]/45',
        iconColor: 'text-[#3478F6]',
        badge: 'bg-[#3478F6]/20 text-blue-100 border-[#3478F6]/50',
        label: 'COMMAND ADVISORY',
        icon: <Radio className="w-4 h-4 text-[#3478F6]" />,
      };
  }
}

export const ChatThreadPanel: React.FC<ChatThreadPanelProps> = ({
  conversation,
  conversationsLoaded,
  messages,
  hasMoreOlder,
  isLoadingOlder,
  readStatesByUid,
  openedThreadReadCutoffMs,
  acknowledgementsByMsgId,
  presenceByUid,
  knownNamesByUid,
  currentUid,
  currentRole,
  locationTagOptions,
  rulesBlocked,
  networkStatus = 'ONLINE',
  failedOutboxCount = 0,
  sendingOutboxCount = 0,
  onBackToListMobile,
  onLoadOlderMessages,
  onSendMessage,
  onRetryFailedMessage,
  onDismissFailedMessage,
  onRetryAllFailed,
  onAcknowledgeBroadcast,
  onOpenEmergencyBroadcastModal,
  onOpenShareLocationModal,
  onOpenReportIncidentModal,
  onOpenStudentHeadcountModal,
  onRunPermissionCheck,
}) => {
  const [draftText, setDraftText] = useState('');
  const [selectedLocationTag, setSelectedLocationTag] = useState<string>('');
  const [attachment, setAttachment] = useState<{
    name: string;
    mimeType: string;
    sizeBytes: number;
    dataUrl?: string;
    note?: string;
  } | null>(null);
  const [threadSearch, setThreadSearch] = useState('');
  const [threadFilter, setThreadFilter] = useState<ThreadMessageFilter>('ALL');
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [diagReport, setDiagReport] = useState<MessagingPermissionDiagnosticReport | null>(null);
  const [diagRunning, setDiagRunning] = useState(false);
  const [showParticipantsDrawer, setShowParticipantsDrawer] = useState(false);
  const [expandedAckMsgId, setExpandedAckMsgId] = useState<string | null>(null);
  const [ackBusyId, setAckBusyId] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [showMobileTools, setShowMobileTools] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const prevConversationIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!conversation) return;
    const isConvSwitch = prevConversationIdRef.current !== conversation.conversationId;
    prevConversationIdRef.current = conversation.conversationId;
    if (isConvSwitch) {
      setShowParticipantsDrawer(false);
      setSendError(null);
      setDiagReport(null);
      setThreadSearch('');
      setThreadFilter('ALL');
    }
    if (!threadSearch && threadFilter === 'ALL' && typeof messagesEndRef.current?.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: isConvSwitch ? 'auto' : 'smooth' });
    }
  }, [conversation, messages.length, threadSearch, threadFilter]);

  const resolvedHeader = useMemo(() => {
    if (!conversation) return null;
    return resolveConversationDisplay(
      conversation,
      currentUid,
      presenceByUid,
      knownNamesByUid
    );
  }, [conversation, currentUid, presenceByUid, knownNamesByUid]);

  const onlineParticipantCount = useMemo(() => {
    if (!conversation) return 0;
    return conversation.participantUids.filter((uid) => presenceByUid[uid]?.online).length;
  }, [conversation, presenceByUid]);

  const filteredMessages = useMemo(() => {
    const q = threadSearch.trim().toLowerCase();
    return messages.filter((msg) => {
      if (threadFilter === 'ALERTS') {
        if (msg.kind !== 'EMERGENCY_BROADCAST' && msg.priority === 'NORMAL') return false;
      } else if (threadFilter === 'REPORTS') {
        if (
          msg.kind !== 'INCIDENT_REPORT' &&
          msg.kind !== 'STUDENT_HEADCOUNT' &&
          msg.kind !== 'LOCATION_SHARE' &&
          msg.kind !== 'SAFETY_UPDATE'
        ) {
          return false;
        }
      } else if (threadFilter === 'UNREAD') {
        if (msg.senderUid === currentUid) return false;
        if (openedThreadReadCutoffMs !== null && msg.createdAtMs <= openedThreadReadCutoffMs) {
          return false;
        }
      }

      if (!q) return true;
      return (
        msg.text.toLowerCase().includes(q) ||
        msg.senderName.toLowerCase().includes(q) ||
        (msg.affectedBuilding || '').toLowerCase().includes(q) ||
        (msg.affectedFloor || '').toLowerCase().includes(q) ||
        (msg.assemblyPoint || '').toLowerCase().includes(q) ||
        (msg.locationTag || '').toLowerCase().includes(q) ||
        (msg.incidentType || '').toLowerCase().includes(q)
      );
    });
  }, [messages, threadFilter, threadSearch, currentUid, openedThreadReadCutoffMs]);

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const processed = await compressImageFileForFirestore(file);
      setAttachment({
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        dataUrl: processed.dataUrl,
        note: processed.note,
      });
    } catch {
      setSendError('Unable to read the selected attachment file.');
    } finally {
      e.target.value = '';
    }
  };

  const canCompose = useMemo(
    () => canComposeInConversation(conversation, currentUid),
    [conversation, currentUid]
  );

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!conversation || isSending || rulesBlocked || !canCompose) return;

    const textToSend =
      draftText.trim() ||
      (attachment ? `Shared attachment: ${attachment.name}` : '');

    const check = validateMessageDraft({
      text: textToSend,
      kind: 'CHAT',
      priority: 'NORMAL',
      senderRole: currentRole,
    });
    if (!check.valid) {
      setSendError(check.error || 'Enter a valid message.');
      return;
    }

    setIsSending(true);
    setSendError(null);
    setDiagReport(null);
    try {
      const result = await onSendMessage({
        text: check.trimmedText,
        locationTag: selectedLocationTag || undefined,
        attachmentName: attachment?.name,
        attachmentMimeType: attachment?.mimeType,
        attachmentSizeBytes: attachment?.sizeBytes,
        attachmentDataUrl: attachment?.dataUrl,
      });
      if (!result || result.confirmed || result.queued) {
        setDraftText('');
        setAttachment(null);
      }
      if (result && !result.confirmed && result.error) {
        setSendError(result.error);
      }
    } catch (err) {
      setSendError(
        formatMessagingErrorForUser(
          err,
          'Failed to transmit message to Firestore. Your draft is preserved.'
        )
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleRetryItem = async (clientRequestId: string) => {
    if (!onRetryFailedMessage || retryingId) return;
    setRetryingId(clientRequestId);
    setSendError(null);
    try {
      await onRetryFailedMessage(clientRequestId);
    } finally {
      setRetryingId(null);
    }
  };

  const handleAckClick = async (messageId: string) => {
    if (ackBusyId) return;
    setAckBusyId(messageId);
    try {
      await onAcknowledgeBroadcast(messageId);
    } catch (err) {
      setSendError(
        formatMessagingErrorForUser(err, 'Unable to record acknowledgement in Firestore.')
      );
    } finally {
      setAckBusyId(null);
    }
  };

  if (!conversationsLoaded && !rulesBlocked) {
    return (
      <div className="flex flex-col h-full min-h-[420px] md:min-h-[580px] bg-[#0B1325] p-5 space-y-4">
        <div className="h-14 rounded-xl bg-[#111C31] border border-white/[0.06] animate-pulse" />
        <div className="flex-1 space-y-3 py-4">
          <div className="h-24 w-3/4 rounded-2xl bg-[#111C31] border border-white/[0.06] animate-pulse" />
          <div className="h-16 w-1/2 ml-auto rounded-2xl bg-[#17243B] border border-white/[0.06] animate-pulse" />
          <div className="h-28 w-4/5 rounded-2xl bg-[#111C31] border border-white/[0.06] animate-pulse" />
        </div>
        <div className="h-20 rounded-xl bg-[#111C31] border border-white/[0.06] animate-pulse" />
      </div>
    );
  }

  if (!conversation || !resolvedHeader) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[420px] md:min-h-[580px] bg-[#0B1325] p-6 sm:p-8 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-[#17243B] border border-white/[0.08] flex items-center justify-center text-[#3478F6]">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-bold text-[#F8FAFC]">Select an Emergency Channel or Chat</h3>
        <p className="text-xs text-[#94A3B8] max-w-sm leading-relaxed">
          Choose an institutional response channel or direct message thread on the left to coordinate safety operations, inspect command broadcasts, or submit field reports.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-[420px] md:min-h-[580px] bg-[#0B1325]">
      {/* Elevated Channel Header */}
      <div className="px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-white/[0.07] bg-[#111C31] space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBackToListMobile}
              className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#17243B] border border-white/[0.1] text-[#F8FAFC] cursor-pointer shrink-0"
              aria-label="Back to channels"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-[#F8FAFC] truncate">
                  {resolvedHeader.title}
                </h3>
                <span className="text-[11px] font-mono text-[#94A3B8]">
                  · {conversation.conversationType} ·{' '}
                  {conversation.conversationType === 'DIRECT' ? (
                    <span
                      className={
                        resolvedHeader.peerOnline ? 'text-[#10B981] font-semibold' : 'text-[#94A3B8]'
                      }
                    >
                      {formatRelativeActivity(
                        resolvedHeader.peerLastActiveMs,
                        resolvedHeader.peerOnline
                      )}
                    </span>
                  ) : (
                    <span className="tabular-nums">
                      {conversation.participantUids.length} members ·{' '}
                      <span className="text-[#10B981]">{onlineParticipantCount} online</span>
                    </span>
                  )}
                </span>
              </div>
              <p className="text-xs text-[#94A3B8] truncate mt-0.5">
                {resolvedHeader.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowMobileSearch((v) => !v)}
              className={`sm:hidden min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border text-xs font-semibold cursor-pointer ${
                showMobileSearch || threadSearch || threadFilter !== 'ALL'
                  ? 'bg-[#3478F6]/20 border-[#3478F6] text-[#F8FAFC]'
                  : 'bg-[#17243B] border-white/[0.09] text-[#94A3B8]'
              }`}
              aria-label="Toggle thread search and filters"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowParticipantsDrawer((v) => !v)}
              className={`min-h-[42px] sm:min-h-0 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-all active:scale-[0.98] ${
                showParticipantsDrawer
                  ? 'bg-[#3478F6]/20 border-[#3478F6] text-[#F8FAFC]'
                  : 'bg-[#17243B] border-white/[0.09] text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-[#3478F6]" />
              <span className="hidden sm:inline">Participants</span>
            </button>
          </div>
        </div>

        {/* Inline Message Search & Thread Filter Tabs (Always shown >= sm; toggled on mobile) */}
        <div
          className={`${
            showMobileSearch || threadSearch || threadFilter !== 'ALL' ? 'flex' : 'hidden sm:flex'
          } flex-col sm:flex-row sm:items-center justify-between gap-2`}
        >
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-2.5 sm:top-2" />
            <input
              type="text"
              value={threadSearch}
              onChange={(e) => setThreadSearch(e.target.value)}
              placeholder="Search messages or sectors..."
              className="w-full bg-[#080F1F] border border-white/[0.09] rounded-xl pl-8 pr-3 py-1.5 text-base sm:text-[11px] text-[#F8FAFC] placeholder-[#94A3B8]/70 focus:outline-none focus:border-[#3478F6]"
            />
          </div>

          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'ALL', label: 'All Messages' },
                { id: 'ALERTS', label: 'Alerts' },
                { id: 'REPORTS', label: 'Field Reports' },
                { id: 'UNREAD', label: 'Since Last Read' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setThreadFilter(f.id)}
                className={`min-h-[34px] sm:min-h-0 px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  threadFilter === f.id
                    ? 'bg-[#3478F6] text-white'
                    : 'bg-[#17243B]/80 border border-white/[0.07] text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Authorized Participants Drawer */}
      {showParticipantsDrawer && (
        <div className="animate-modal-in px-4 sm:px-5 py-3 bg-[#17243B] border-b border-white/[0.08] space-y-2 max-h-44 overflow-y-auto">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#94A3B8]">
            Authorized Channel Roster ({conversation.participantUids.length})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {conversation.participantUids.map((uid) => {
              const pres = presenceByUid[uid];
              const known = knownNamesByUid[uid];
              const name = pres?.fullName || known?.fullName || uid;
              const role = pres?.role || known?.role || 'MEMBER';
              return (
                <div
                  key={uid}
                  className="px-3 py-2 rounded-xl bg-[#111C31] border border-white/[0.07] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        pres?.online ? 'bg-[#10B981]' : 'bg-[#94A3B8]/40'
                      }`}
                    />
                    <span className="font-medium text-[#F8FAFC] truncate">{name}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 text-[10px] font-mono text-[#94A3B8]">
                    <span>{role}</span>
                    {pres && <span>· {formatRelativeActivity(pres.lastActiveAtMs, pres.online)}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Message Stream */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
        {hasMoreOlder && (
          <div className="flex justify-center pb-2">
            <button
              type="button"
              disabled={isLoadingOlder}
              onClick={() => void onLoadOlderMessages()}
              className="px-3.5 py-1.5 rounded-xl bg-[#17243B] hover:bg-[#1E2E4A] border border-white/[0.09] text-xs font-semibold text-[#3478F6] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isLoadingOlder && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Load older messages</span>
            </button>
          </div>
        )}

        {filteredMessages.length === 0 ? (
          <div className="h-56 flex flex-col items-center justify-center text-center text-xs text-[#94A3B8] space-y-1.5">
            <p className="font-semibold text-[#F8FAFC]">
              {messages.length === 0
                ? 'No messages in this channel yet.'
                : 'No messages match your search or filter.'}
            </p>
            <p className="max-w-xs">
              Messages and emergency reports transmitted here synchronize automatically via Firestore.
            </p>
          </div>
        ) : (
          filteredMessages.map((msg, idx) => {
            const prevMsg = idx > 0 ? filteredMessages[idx - 1] : null;
            const currentDateLabel = getDateLabel(msg.createdAtMs);
            const prevDateLabel = prevMsg ? getDateLabel(prevMsg.createdAtMs) : null;
            const showDateDivider = currentDateLabel !== prevDateLabel;

            const isOwnMessage = msg.senderUid === currentUid;
            const isGroupedWithPrev =
              Boolean(prevMsg) &&
              !showDateDivider &&
              prevMsg?.kind === 'CHAT' &&
              msg.kind === 'CHAT' &&
              prevMsg.senderUid === msg.senderUid &&
              msg.createdAtMs - prevMsg.createdAtMs < 180000;

            // 1. PREMIUM EMERGENCY ANNOUNCEMENT CARD
            if (msg.kind === 'EMERGENCY_BROADCAST') {
              const palette = getBroadcastCardPalette(msg.priority);
              const msgAcks = acknowledgementsByMsgId[msg.messageId] || [];
              const ackSummary = computeEmergencyAckSummary({
                message: msg,
                participantUids: conversation.participantUids,
                currentUid,
                acknowledgements: msgAcks,
                readStatesByUid,
              });
              const isDetailsExpanded = expandedAckMsgId === msg.messageId;
              const currentUserIsTarget =
                msg.senderUid !== currentUid &&
                (msg.targetUids.length === 0 || msg.targetUids.includes(currentUid));

              return (
                <React.Fragment key={msg.messageId}>
                  {showDateDivider && (
                    <div className="flex items-center justify-center my-3">
                      <span className="px-3 py-0.5 rounded-lg bg-[#111C31] border border-white/[0.07] text-[10px] font-mono text-[#94A3B8]">
                        {currentDateLabel}
                      </span>
                    </div>
                  )}

                  <div className={`my-3 rounded-2xl border p-4 sm:p-5 space-y-3.5 ${palette.container}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <div className={`w-8 h-8 rounded-lg border flex items-center justify-center ${palette.iconBox}`}>
                          {palette.icon}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${palette.badge}`}
                            >
                              {palette.label}
                            </span>
                            {msg.category && (
                              <span className="text-[11px] font-mono text-[#F8FAFC]/80">
                                · {msg.category}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#94A3B8] mt-0.5">
                            Issued by <strong className="text-[#F8FAFC]">{msg.senderName}</strong> ·{' '}
                            {msg.senderRole}
                          </div>
                        </div>
                      </div>

                      <span className="text-[11px] font-mono text-[#94A3B8] tabular-nums">
                        {formatChatDateTime(msg.createdAtMs)}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm font-medium text-[#F8FAFC] leading-relaxed whitespace-pre-wrap">
                      {msg.text}
                    </p>

                    {(msg.affectedBuilding ||
                      msg.affectedFloor ||
                      msg.assemblyPoint ||
                      msg.locationTag ||
                      msg.targetScopeLabel) && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-mono text-[#F8FAFC]/90 bg-[#080F1F]/65 border border-white/[0.08] rounded-xl px-3.5 py-2.5">
                        {(msg.affectedBuilding || msg.affectedFloor || msg.locationTag) && (
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#3478F6]" />
                            <span>
                              Sector: {msg.affectedBuilding || msg.locationTag}
                              {msg.affectedFloor ? ` · ${msg.affectedFloor}` : ''}
                            </span>
                          </span>
                        )}
                        {msg.assemblyPoint && (
                          <span className="inline-flex items-center gap-1 text-[#10B981]">
                            Assembly Point: {msg.assemblyPoint}
                          </span>
                        )}
                        {msg.targetScopeLabel && (
                          <span className="text-[#94A3B8]">Scope: {msg.targetScopeLabel}</span>
                        )}
                      </div>
                    )}

                    {/* Delivery, Read & Explicit Acknowledge Section */}
                    <div className="pt-3 border-t border-white/[0.09] space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[#94A3B8]">
                        <div className="flex flex-wrap items-center gap-3">
                          <span>Delivered: {ackSummary.deliveredCount}/{ackSummary.totalTargets}</span>
                          <span>Read: {ackSummary.readCount}/{ackSummary.totalTargets}</span>
                          <span className="text-[#10B981] font-semibold">
                            Acknowledged: {ackSummary.acknowledgedCount}/{ackSummary.totalTargets}
                          </span>
                        </div>
                        {ackSummary.pendingCount > 0 && (
                          <span className="text-[#F59E0B] font-semibold">
                            Pending Ack: {ackSummary.pendingCount}
                          </span>
                        )}
                      </div>

                      {ackSummary.totalTargets > 0 && (
                        <div className="w-full h-1.5 rounded-full bg-[#080F1F] overflow-hidden">
                          <div
                            className="h-full bg-[#10B981] transition-all duration-300"
                            style={{
                              width: `${Math.round(
                                (ackSummary.acknowledgedCount / ackSummary.totalTargets) * 100
                              )}%`,
                            }}
                          />
                        </div>
                      )}

                      {currentRole === 'TEACHER' && currentUserIsTarget && msg.requiresAck && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="text-[11px] text-[#94A3B8]">
                            Read status is recorded automatically; confirm compliance with Acknowledge.
                          </span>
                          {ackSummary.didCurrentTeacherAck ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#10B981]/18 border border-[#10B981]/50 text-[#10B981] text-xs font-bold">
                              <CheckCircle2 className="w-4 h-4" />
                              <span>
                                Acknowledged at{' '}
                                {formatChatTimestamp(
                                  ackSummary.acknowledgedByUid[currentUid]?.acknowledgedAtMs ?? 0
                                )}
                              </span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={ackBusyId === msg.messageId || rulesBlocked}
                              onClick={() => void handleAckClick(msg.messageId)}
                              className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-500 active:scale-[0.98] text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-all shadow-md"
                            >
                              {ackBusyId === msg.messageId ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                              <span>ACKNOWLEDGE</span>
                            </button>
                          )}
                        </div>
                      )}

                      {currentRole === 'CHAIRMAN' && (
                        <div>
                          <div className="flex items-center justify-end">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedAckMsgId(isDetailsExpanded ? null : msg.messageId)
                              }
                              className="text-[11px] font-semibold text-[#F8FAFC]/90 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                            >
                              <span>
                                {isDetailsExpanded
                                  ? 'Hide Recipient Receipts'
                                  : 'View Recipient Delivery & Ack Log'}
                              </span>
                              {isDetailsExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>

                          {isDetailsExpanded && (
                            <div className="mt-2 bg-[#080F1F]/80 border border-white/[0.08] rounded-xl divide-y divide-white/[0.06] max-h-40 overflow-y-auto">
                              {(msg.targetUids.length > 0
                                ? msg.targetUids
                                : conversation.participantUids.filter((u) => u !== msg.senderUid)
                              ).map((uid) => {
                                const ack = ackSummary.acknowledgedByUid[uid];
                                const rs = readStatesByUid[uid];
                                const delivered = Boolean(
                                  rs && rs.lastDeliveredAtMs >= msg.createdAtMs
                                );
                                const read = Boolean(
                                  rs &&
                                    rs.lastReadAtMs !== null &&
                                    rs.lastReadAtMs >= msg.createdAtMs
                                );
                                const name =
                                  ack?.teacherName ||
                                  presenceByUid[uid]?.fullName ||
                                  knownNamesByUid[uid]?.fullName ||
                                  uid;

                                return (
                                  <div
                                    key={uid}
                                    className="px-3.5 py-2 flex items-center justify-between text-[11px]"
                                  >
                                    <span className="text-[#F8FAFC] font-medium truncate">
                                      {name}
                                    </span>
                                    <span
                                      className={`font-mono ${
                                        ack
                                          ? 'text-[#10B981] font-bold'
                                          : read
                                          ? 'text-[#3478F6]'
                                          : delivered
                                          ? 'text-[#94A3B8]'
                                          : 'text-[#F59E0B]'
                                      }`}
                                    >
                                      {ack
                                        ? `Acknowledged (${formatChatTimestamp(ack.acknowledgedAtMs)})`
                                        : read
                                        ? 'Read (Pending Ack)'
                                        : delivered
                                        ? 'Delivered (Pending Ack)'
                                        : 'Pending'}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}

                      {isOwnMessage && (() => {
                        const ownDelivery = computeMessageDeliveryState({
                          message: msg,
                          participantUids: conversation.participantUids,
                          readStatesByUid,
                        });
                        return (
                          <div className="flex items-center justify-end gap-1.5 text-[10px] font-mono text-[#94A3B8]">
                            {ownDelivery.receiptStatus === 'SENDING' && (
                              <>
                                <Loader2 className="w-3 h-3 animate-spin text-[#F59E0B]" />
                                <span className="text-[#F59E0B]">SENDING</span>
                              </>
                            )}
                            {ownDelivery.receiptStatus === 'FAILED' && (
                              <>
                                <AlertTriangle className="w-3 h-3 text-[#F04452]" />
                                <span className="text-[#F04452] font-semibold">FAILED</span>
                              </>
                            )}
                            {ownDelivery.receiptStatus === 'SENT' && (
                              <>
                                <Check className="w-3 h-3 text-[#94A3B8]" />
                                <span>SENT</span>
                              </>
                            )}
                            {ownDelivery.receiptStatus === 'DELIVERED' && (
                              <>
                                <CheckCheck className="w-3.5 h-3.5 text-[#F8FAFC]/85" />
                                <span>
                                  DELIVERED {ownDelivery.deliveredCount}/{ownDelivery.totalRecipients}
                                </span>
                              </>
                            )}
                            {ownDelivery.receiptStatus === 'READ' && (
                              <>
                                <CheckCheck className="w-3.5 h-3.5 text-[#10B981]" />
                                <span className="text-[#10B981] font-semibold">
                                  READ {ownDelivery.readCount}/{ownDelivery.totalRecipients}
                                </span>
                              </>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </React.Fragment>
              );
            }

            // 2. STRUCTURED FIELD REPORTS & LIVE SAFETY UPDATES
            if (msg.kind !== 'CHAT') {
              const isHelpUpdate =
                msg.kind === 'SAFETY_UPDATE' && msg.text.toUpperCase().includes('NEED HELP');
              const isIncident = msg.kind === 'INCIDENT_REPORT';
              const isHeadcount = msg.kind === 'STUDENT_HEADCOUNT';
              const isLocation = msg.kind === 'LOCATION_SHARE';

              const cardStyle =
                isHelpUpdate || isIncident
                  ? 'bg-gradient-to-br from-[#F04452]/14 to-[#17243B] border-[#F04452]/50'
                  : isHeadcount
                  ? 'bg-gradient-to-br from-[#10B981]/14 to-[#17243B] border-[#10B981]/50'
                  : isLocation
                  ? 'bg-gradient-to-br from-[#3478F6]/14 to-[#17243B] border-[#3478F6]/50'
                  : 'bg-gradient-to-br from-[#10B981]/14 to-[#17243B] border-[#10B981]/50';

              return (
                <React.Fragment key={msg.messageId}>
                  {showDateDivider && (
                    <div className="flex items-center justify-center my-3">
                      <span className="px-3 py-0.5 rounded-lg bg-[#111C31] border border-white/[0.07] text-[10px] font-mono text-[#94A3B8]">
                        {currentDateLabel}
                      </span>
                    </div>
                  )}

                  <div className={`my-2 rounded-2xl border p-4 space-y-2.5 text-xs ${cardStyle}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-[#F8FAFC]">
                        {isIncident ? (
                          <ShieldAlert className="w-4 h-4 text-[#F59E0B]" />
                        ) : isHeadcount ? (
                          <Users className="w-4 h-4 text-[#10B981]" />
                        ) : isLocation ? (
                          <Compass className="w-4 h-4 text-[#3478F6]" />
                        ) : (
                          <AlertOctagon
                            className={`w-4 h-4 ${isHelpUpdate ? 'text-[#F04452]' : 'text-[#10B981]'}`}
                          />
                        )}
                        <span>
                          {isIncident
                            ? `INCIDENT REPORT · ${msg.incidentType || 'HAZARD'}`
                            : isHeadcount
                            ? 'STUDENT EVACUATION HEADCOUNT'
                            : isLocation
                            ? 'LIVE GPS LOCATION CHECK-IN'
                            : 'LIVE TEACHER SAFETY UPDATE'}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-[#94A3B8] tabular-nums">
                        {formatChatDateTime(msg.createdAtMs)}
                      </span>
                    </div>

                    <div className="text-[11px] text-[#94A3B8]">
                      Reported by <strong className="text-[#F8FAFC]">{msg.senderName}</strong> ·{' '}
                      {msg.senderRole}
                    </div>

                    <p className="text-[#F8FAFC] leading-relaxed whitespace-pre-wrap">{msg.text}</p>

                    {isHeadcount && msg.headcountTotal !== undefined && (
                      <div className="space-y-2 pt-1">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px] tabular-nums">
                          <div className="bg-[#080F1F]/70 border border-white/[0.08] rounded-xl px-3 py-2">
                            <div className="text-[#94A3B8]">Assigned</div>
                            <div className="text-[#F8FAFC] font-bold text-sm">{msg.headcountTotal}</div>
                          </div>
                          <div className="bg-[#080F1F]/70 border border-[#10B981]/40 rounded-xl px-3 py-2">
                            <div className="text-[#10B981]">Evacuated</div>
                            <div className="text-[#10B981] font-bold text-sm">
                              {msg.headcountEvacuated ?? 0}
                            </div>
                          </div>
                          <div className="bg-[#080F1F]/70 border border-[#F04452]/40 rounded-xl px-3 py-2">
                            <div className="text-[#F04452]">Missing</div>
                            <div className="text-[#F04452] font-bold text-sm">
                              {msg.headcountMissing ?? 0}
                            </div>
                          </div>
                          <div className="bg-[#080F1F]/70 border border-[#F59E0B]/40 rounded-xl px-3 py-2">
                            <div className="text-[#F59E0B]">Needs Help</div>
                            <div className="text-[#F59E0B] font-bold text-sm">
                              {msg.headcountNeedsAssistance ?? 0}
                            </div>
                          </div>
                        </div>
                        {((msg.headcountMissing ?? 0) > 0 ||
                          (msg.headcountNeedsAssistance ?? 0) > 0 ||
                          (msg.headcountEvacuated ?? 0) < msg.headcountTotal) && (
                          <div className="text-[11px] text-[#F59E0B] font-semibold flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              Attention: Unreported or missing students require active verification.
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {(msg.affectedBuilding ||
                      msg.affectedFloor ||
                      msg.assemblyPoint ||
                      msg.locationTag ||
                      (msg.lat !== undefined && msg.lng !== undefined)) && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-[#F8FAFC]/90 pt-1">
                        {(msg.affectedBuilding || msg.affectedFloor || msg.locationTag) && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#3478F6]" />
                            {msg.affectedBuilding || msg.locationTag}
                            {msg.affectedFloor ? ` · ${msg.affectedFloor}` : ''}
                          </span>
                        )}
                        {msg.assemblyPoint && (
                          <span className="text-[#10B981]">Assembly: {msg.assemblyPoint}</span>
                        )}
                        {msg.lat !== undefined && msg.lng !== undefined && (
                          <a
                            href={`https://www.google.com/maps?q=${msg.lat},${msg.lng}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#3478F6] hover:underline inline-flex items-center gap-1 tabular-nums"
                          >
                            <span>
                              GPS: {msg.lat.toFixed(5)}, {msg.lng.toFixed(5)}
                              {msg.accuracyMeters !== undefined && ` (±${msg.accuracyMeters}m)`}
                            </span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    )}

                    {msg.attachmentDataUrl && (
                      <img
                        src={msg.attachmentDataUrl}
                        alt={msg.attachmentName || 'Incident photo'}
                        className="max-h-48 rounded-xl border border-white/15 object-cover mt-1"
                      />
                    )}

                    {isOwnMessage && (() => {
                      const cardDelivery = computeMessageDeliveryState({
                        message: msg,
                        participantUids: conversation.participantUids,
                        readStatesByUid,
                      });
                      return (
                        <div className="pt-1.5 border-t border-white/[0.06] flex items-center justify-end gap-1.5 text-[10px] font-mono text-[#94A3B8]">
                          {cardDelivery.receiptStatus === 'SENDING' && (
                            <>
                              <Loader2 className="w-3 h-3 animate-spin text-[#F59E0B]" />
                              <span className="text-[#F59E0B]">SENDING</span>
                            </>
                          )}
                          {cardDelivery.receiptStatus === 'FAILED' && (
                            <>
                              <AlertTriangle className="w-3 h-3 text-[#F04452]" />
                              <span className="text-[#F04452] font-semibold">FAILED</span>
                            </>
                          )}
                          {cardDelivery.receiptStatus === 'SENT' && (
                            <>
                              <Check className="w-3 h-3" />
                              <span>SENT</span>
                            </>
                          )}
                          {cardDelivery.receiptStatus === 'DELIVERED' && (
                            <>
                              <CheckCheck className="w-3.5 h-3.5 text-[#F8FAFC]/85" />
                              <span>
                                {conversation.conversationType === 'GROUP'
                                  ? `DELIVERED ${cardDelivery.deliveredCount}/${cardDelivery.totalRecipients}`
                                  : 'DELIVERED'}
                              </span>
                            </>
                          )}
                          {cardDelivery.receiptStatus === 'READ' && (
                            <>
                              <CheckCheck className="w-3.5 h-3.5 text-[#10B981]" />
                              <span className="text-[#10B981] font-semibold">
                                {conversation.conversationType === 'GROUP'
                                  ? `READ ${cardDelivery.readCount}/${cardDelivery.totalRecipients}`
                                  : 'READ'}
                              </span>
                            </>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </React.Fragment>
              );
            }

            // 3. STANDARD CHAT BUBBLE
            const delivery = isOwnMessage
              ? computeMessageDeliveryState({
                  message: msg,
                  participantUids: conversation.participantUids,
                  readStatesByUid,
                })
              : null;

            return (
              <React.Fragment key={msg.messageId}>
                {showDateDivider && (
                  <div className="flex items-center justify-center my-3">
                    <span className="px-3 py-0.5 rounded-lg bg-[#111C31] border border-white/[0.07] text-[10px] font-mono text-[#94A3B8]">
                      {currentDateLabel}
                    </span>
                  </div>
                )}

                <div
                  className={`flex flex-col ${isOwnMessage ? 'items-end' : 'items-start'} ${
                    isGroupedWithPrev ? 'mt-0.5' : 'mt-3'
                  }`}
                >
                  {!isGroupedWithPrev && (
                    <div className="flex items-center gap-2 mb-1 text-[11px] text-[#94A3B8]">
                      <span className="font-semibold text-[#F8FAFC]">{msg.senderName}</span>
                      <span className="text-[10px] font-mono text-[#94A3B8]">
                        · {msg.senderRole}
                      </span>
                      <span className="font-mono text-[10px] tabular-nums">
                        · {formatChatTimestamp(msg.createdAtMs)}
                      </span>
                    </div>
                  )}

                  <div
                    className={`px-4 py-2.5 rounded-2xl max-w-md text-xs leading-relaxed border shadow-sm ${
                      isOwnMessage
                        ? 'bg-gradient-to-br from-[#3478F6] to-[#5667F1] text-[#F8FAFC] border-[#3478F6]/60 rounded-br-sm'
                        : 'bg-[#17243B] text-[#F8FAFC] border-white/[0.08] rounded-bl-sm'
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">{msg.text}</p>

                    {msg.attachmentDataUrl ? (
                      <div className="mt-2 space-y-1">
                        <img
                          src={msg.attachmentDataUrl}
                          alt={msg.attachmentName || 'Image attachment'}
                          className="max-h-48 rounded-xl border border-white/15 object-cover"
                        />
                        {msg.attachmentName && (
                          <div className="text-[10px] font-mono opacity-85">
                            {msg.attachmentName}
                          </div>
                        )}
                      </div>
                    ) : msg.attachmentName ? (
                      <div className="mt-2 px-3 py-2 rounded-xl bg-[#080F1F]/55 border border-white/15 text-[11px] font-mono flex items-center gap-2">
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{msg.attachmentName}</span>
                        {msg.attachmentSizeBytes !== undefined && (
                          <span className="opacity-75 shrink-0 tabular-nums">
                            ({Math.max(1, Math.round(msg.attachmentSizeBytes / 1024))} KB)
                          </span>
                        )}
                      </div>
                    ) : null}

                    {msg.locationTag && (
                      <div className="mt-2 px-2.5 py-1 rounded-lg bg-[#080F1F]/45 border border-white/15 text-[11px] font-mono inline-flex items-center gap-1.5">
                        <MapPin className="w-3 h-3 text-[#3478F6]" />
                        <span>{msg.locationTag}</span>
                      </div>
                    )}

                    {isOwnMessage && delivery && (
                      <div className="mt-1.5 space-y-1">
                        <div className="flex items-center justify-end gap-1.5 text-[10px] font-mono text-white/85">
                          {isGroupedWithPrev && (
                            <span className="tabular-nums mr-1">
                              {formatChatTimestamp(msg.createdAtMs)}
                            </span>
                          )}
                          {delivery.receiptStatus === 'SENDING' ? (
                            <>
                              <Loader2 className="w-3 h-3 animate-spin text-amber-200" />
                              <span className="text-amber-100 font-semibold">SENDING</span>
                            </>
                          ) : delivery.receiptStatus === 'FAILED' ? (
                            <>
                              <AlertTriangle className="w-3 h-3 text-red-200" />
                              <span className="text-red-100 font-bold">FAILED</span>
                            </>
                          ) : delivery.receiptStatus === 'SENT' ? (
                            <>
                              <Check className="w-3 h-3" />
                              <span>SENT</span>
                            </>
                          ) : delivery.receiptStatus === 'DELIVERED' ? (
                            <>
                              <CheckCheck className="w-3.5 h-3.5 text-white/90" />
                              <span>
                                {conversation.conversationType === 'GROUP'
                                  ? `DELIVERED ${delivery.deliveredCount}/${delivery.totalRecipients}`
                                  : 'DELIVERED'}
                              </span>
                            </>
                          ) : (
                            <>
                              <CheckCheck className="w-3.5 h-3.5 text-[#10B981]" />
                              <span className="text-emerald-200 font-semibold">
                                {conversation.conversationType === 'GROUP'
                                  ? `READ ${delivery.readCount}/${delivery.totalRecipients}`
                                  : 'READ'}
                              </span>
                            </>
                          )}
                        </div>

                        {delivery.receiptStatus === 'FAILED' && (
                          <div className="pt-1 border-t border-white/20 flex flex-wrap items-center justify-between gap-2 text-[10px]">
                            <span className="text-red-100/95 break-words sm:truncate sm:max-w-[230px]">
                              {msg.sendError || 'Not yet confirmed by Firestore'}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {onRetryFailedMessage && (
                                <button
                                  type="button"
                                  disabled={retryingId === msg.clientRequestId || networkStatus === 'OFFLINE'}
                                  onClick={() => void handleRetryItem(msg.clientRequestId)}
                                  className="px-2 py-0.5 rounded-md bg-[#080F1F]/70 hover:bg-[#080F1F] text-white font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                >
                                  {retryingId === msg.clientRequestId ? (
                                    <Loader2 className="w-2.5 h-2.5 animate-spin" />
                                  ) : (
                                    <RefreshCw className="w-2.5 h-2.5" />
                                  )}
                                  <span>Retry</span>
                                </button>
                              )}
                              {onDismissFailedMessage && (
                                <button
                                  type="button"
                                  onClick={() => onDismissFailedMessage(msg.clientRequestId)}
                                  className="px-1.5 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-white/90 font-semibold cursor-pointer"
                                >
                                  Dismiss
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </React.Fragment>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Modern Composer & Emergency Tools Bar */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="p-3.5 sm:p-4 border-t border-white/[0.07] bg-[#111C31] space-y-2.5"
      >
        {(networkStatus !== 'ONLINE' || failedOutboxCount > 0 || sendingOutboxCount > 0) && (
          <div
            className={`px-3.5 py-2 rounded-xl border text-[11px] flex flex-wrap items-center justify-between gap-2 ${
              networkStatus === 'OFFLINE' || failedOutboxCount > 0
                ? 'bg-[#F59E0B]/12 border-[#F59E0B]/45 text-amber-100'
                : 'bg-[#3478F6]/12 border-[#3478F6]/45 text-blue-100'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {networkStatus === 'OFFLINE' ? (
                <WifiOff className="w-3.5 h-3.5 text-[#F04452] shrink-0" />
              ) : (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F59E0B] shrink-0" />
              )}
              <span>
                {networkStatus === 'OFFLINE'
                  ? `Offline mode — messages you send are preserved locally${failedOutboxCount > 0 ? ` (${failedOutboxCount} waiting)` : ''} and retry safely when online.`
                  : networkStatus === 'RECONNECTING'
                  ? 'Reconnecting to Firestore...'
                  : failedOutboxCount > 0
                  ? `${failedOutboxCount} message${failedOutboxCount > 1 ? 's' : ''} awaiting safe retry confirmation.`
                  : `Confirming ${sendingOutboxCount} message${sendingOutboxCount > 1 ? 's' : ''} with Firestore...`}
              </span>
            </div>
            {failedOutboxCount > 0 && networkStatus === 'ONLINE' && onRetryAllFailed && (
              <button
                type="button"
                onClick={() => void onRetryAllFailed()}
                className="px-2.5 py-1 rounded-lg bg-[#17243B] border border-white/[0.15] text-[10px] font-bold text-[#F8FAFC] hover:bg-[#1E2E4A] inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Retry Failed ({failedOutboxCount})</span>
              </button>
            )}
          </div>
        )}

        {sendError && (
          <div className="px-3.5 py-2.5 rounded-xl bg-[#F04452]/15 border border-[#F04452]/55 text-xs text-red-100 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0">
                <AlertTriangle className="w-3.5 h-3.5 text-[#F04452] shrink-0 mt-0.5" />
                <span className="break-words">{sendError}</span>
              </div>
              {onRunPermissionCheck && (
                <button
                  type="button"
                  disabled={diagRunning}
                  onClick={() => {
                    if (!conversation) return;
                    setDiagRunning(true);
                    void onRunPermissionCheck(conversation.conversationId)
                      .then(setDiagReport)
                      .finally(() => setDiagRunning(false));
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#17243B] border border-white/[0.15] text-[10px] font-semibold text-[#F8FAFC] hover:bg-[#1E2E4A] shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {diagRunning ? 'Checking...' : 'Check Permissions'}
                </button>
              )}
            </div>

            {diagReport && (
              <div className="bg-[#080F1F]/80 border border-white/[0.1] rounded-lg p-2.5 space-y-1 text-[10px] font-mono">
                {diagReport.steps.map((s) => (
                  <div key={s.step} className="flex items-start gap-2">
                    <span className={s.ok ? 'text-[#10B981]' : 'text-[#F04452]'}>
                      [{s.ok ? 'PASS' : 'FAIL'}]
                    </span>
                    <span className="text-[#F8FAFC] break-all">
                      {s.step} ({s.label}): {s.detail}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {attachment && (
          <div className="px-3.5 py-2 rounded-xl bg-[#17243B] border border-white/[0.1] text-[11px] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="w-4 h-4 text-[#3478F6] shrink-0" />
              <div className="min-w-0">
                <div className="text-[#F8FAFC] font-mono truncate">{attachment.name}</div>
                {attachment.note && (
                  <div className="text-[#F59E0B] text-[10px]">{attachment.note}</div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAttachment(null)}
              className="text-[#94A3B8] hover:text-[#F8FAFC] p-1 cursor-pointer"
              aria-label="Remove attachment"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Emergency Tools Strip: Always visible >= sm; toggled drawer on mobile */}
        <div
          className={`${
            showMobileTools ? 'flex' : 'hidden sm:flex'
          } flex-wrap items-center justify-between gap-2 pb-1`}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {currentRole === 'CHAIRMAN' && (
              <button
                type="button"
                disabled={rulesBlocked}
                onClick={onOpenEmergencyBroadcastModal}
                className="min-h-[38px] sm:min-h-0 px-3 py-1.5 rounded-xl bg-[#F04452]/18 hover:bg-[#F04452] active:scale-[0.98] border border-[#F04452]/50 text-[11px] font-bold text-[#F04452] hover:text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-45 transition-all"
              >
                <Radio className="w-3.5 h-3.5" />
                <span>One-Click Broadcast</span>
              </button>
            )}

            <button
              type="button"
              disabled={rulesBlocked}
              onClick={onOpenShareLocationModal}
              className="min-h-[38px] sm:min-h-0 px-2.5 py-1.5 rounded-xl bg-[#17243B] hover:bg-[#1E2E4A] active:scale-[0.98] border border-white/[0.08] text-[11px] font-semibold text-[#3478F6] flex items-center gap-1 cursor-pointer disabled:opacity-45 transition-all"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Share Location</span>
            </button>

            <button
              type="button"
              disabled={rulesBlocked}
              onClick={onOpenReportIncidentModal}
              className="min-h-[38px] sm:min-h-0 px-2.5 py-1.5 rounded-xl bg-[#17243B] hover:bg-[#1E2E4A] active:scale-[0.98] border border-white/[0.08] text-[11px] font-semibold text-[#F59E0B] flex items-center gap-1 cursor-pointer disabled:opacity-45 transition-all"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Report Incident</span>
            </button>

            <button
              type="button"
              disabled={rulesBlocked}
              onClick={onOpenStudentHeadcountModal}
              className="min-h-[38px] sm:min-h-0 px-2.5 py-1.5 rounded-xl bg-[#17243B] hover:bg-[#1E2E4A] active:scale-[0.98] border border-white/[0.08] text-[11px] font-semibold text-[#10B981] flex items-center gap-1 cursor-pointer disabled:opacity-45 transition-all"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Student Headcount</span>
            </button>

            <label
              title="Attach image preview or document metadata"
              className="min-h-[38px] sm:min-h-0 px-2.5 py-1.5 rounded-xl bg-[#17243B] hover:bg-[#1E2E4A] active:scale-[0.98] border border-white/[0.08] text-[11px] font-semibold text-[#F8FAFC] flex items-center gap-1 cursor-pointer transition-all"
            >
              <Paperclip className="w-3.5 h-3.5 text-[#94A3B8]" />
              <span>Attach</span>
              <input type="file" onChange={(e) => void handleFilePick(e)} className="hidden" />
            </label>
          </div>

          <div className="flex items-center gap-1.5 w-full sm:w-auto">
            <MapPin className="w-3.5 h-3.5 text-[#3478F6] shrink-0" />
            <select
              aria-label="Campus Sector Tag"
              value={selectedLocationTag}
              onChange={(e) => setSelectedLocationTag(e.target.value)}
              className="w-full sm:w-auto bg-[#080F1F] border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-base sm:text-[11px] text-[#F8FAFC] focus:outline-none focus:border-[#3478F6] sm:max-w-[165px]"
            >
              <option value="">No sector tag</option>
              {locationTagOptions.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={() => setShowMobileTools((v) => !v)}
            className={`sm:hidden min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
              showMobileTools || selectedLocationTag
                ? 'bg-[#3478F6]/20 border-[#3478F6] text-[#3478F6]'
                : 'bg-[#17243B] border-white/[0.1] text-[#94A3B8]'
            }`}
            title="Emergency Tools & Attachments"
            aria-label="Toggle Emergency Tools"
          >
            {showMobileTools ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          </button>

          <textarea
            rows={2}
            maxLength={2000}
            disabled={rulesBlocked || !canCompose}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSubmit();
              }
            }}
            placeholder={
              rulesBlocked
                ? 'Firestore messaging rules awaiting deployment...'
                : !canCompose
                ? 'Private 1-to-1 conversation — only the two participants can send messages here.'
                : `Message ${resolvedHeader.title}...`
            }
            className="flex-1 min-w-0 rounded-xl px-3 py-2 text-base md:text-xs text-[#F8FAFC] bg-[#080F1F] border border-white/[0.1] focus:border-[#3478F6] placeholder-[#94A3B8]/70 resize-none focus:outline-none disabled:opacity-50 transition-colors"
          />

          <button
            type="submit"
            disabled={isSending || rulesBlocked || !canCompose || (!draftText.trim() && !attachment)}
            className="min-h-[44px] px-3.5 sm:px-4 py-3 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#3478F6] to-[#7957E8] hover:brightness-110 active:scale-[0.98] flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-40 transition-all shadow-[0_6px_18px_rgba(52,120,246,0.28)]"
          >
            {isSending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            <span className="hidden xs:inline sm:inline">{isSending ? 'Sending' : 'Send'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
