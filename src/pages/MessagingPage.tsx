import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Lock,
  MessageSquare,
  Radio,
  ShieldAlert,
} from 'lucide-react';
import {
  DEFAULT_INSTITUTIONAL_CHANNEL_IDS,
  formatMessagingErrorForUser,
  generateClientRequestId,
  isFirestorePermissionDenied,
  isTransientMessagingError,
  mergeLiveAndOutboxMessages,
  sanitizeTargetUids,
  type ConversationReadState,
  type LiveSafetyReport,
  type MessageAcknowledgement,
  type NetworkConnectivityStatus,
  type OutboxQueuedMessage,
  type PushEnvironmentDiagnostics,
  type SafetyTransitionHistoryEntry,
  type SchoolConversation,
  type SchoolMessage,
  type SchoolPresenceEntry,
} from '../types/messaging';
import { useApp } from '../context/AppContext';
import {
  acknowledgeEmergencyBroadcastMessage,
  createGroupConversationForChairman,
  ensureSchoolDefaultChannelsForChairman,
  getOrCreateDirectConversation,
  loadMessageOutbox,
  loadOlderConversationMessages,
  markConversationReadState,
  runMessagingPermissionDiagnostics,
  saveMessageOutbox,
  sendConversationMessage,
  subscribeConversationMessages,
  subscribeConversationReadStates,
  subscribeMessageAcknowledgements,
  subscribeNetworkConnectivity,
  subscribeOwnReadStateForConversation,
  subscribeSchoolConversations,
  subscribeSchoolPresence,
  upsertOwnSchoolPresence,
} from '../services/messagingFirebaseService';
import {
  subscribeOwnSafetyReportAndHistory,
  subscribeSchoolSafetyReports,
} from '../services/teacherSafetyFirebaseService';
import {
  getPushEnvironmentDiagnostics,
  registerOptionalFcmDeviceToken,
  requestBrowserNotificationPermission,
  triggerForegroundNotificationIfPermitted,
} from '../services/pushNotificationService';
import { TeacherSafetyReportingConsole } from '../components/messaging/TeacherSafetyReportingConsole';
import { ConversationSidebar } from '../components/messaging/ConversationSidebar';
import { ChatThreadPanel } from '../components/messaging/ChatThreadPanel';
import { EmergencyBroadcastModal } from '../components/messaging/EmergencyBroadcastModal';
import {
  ReportIncidentModal,
  ShareLocationModal,
  StudentHeadcountModal,
} from '../components/messaging/EmergencyToolsModals';
import {
  CreateGroupModal,
  DirectChatModal,
  type DirectoryContactCandidate,
} from '../components/messaging/NewConversationModals';
import { soundEngine } from '../utils/soundEngine';

const MESSAGE_PAGE_SIZE = 40;

export const MessagingPage: React.FC = () => {
  const {
    firebaseUser,
    activeInstitution,
    activeMember,
    chairmanRoster,
    markers,
    openAuthModal,
  } = useApp();

  const schoolCode = activeInstitution?.schoolCode || activeMember?.schoolCode || '';
  const schoolName = activeInstitution?.schoolName || activeMember?.schoolName || 'Registered Institution';
  const currentUid = firebaseUser?.uid || '';
  const currentRole: 'CHAIRMAN' | 'TEACHER' =
    activeMember?.role === 'CHAIRMAN' ? 'CHAIRMAN' : 'TEACHER';
  const currentName = activeMember?.fullName || firebaseUser?.displayName || 'Verified Member';
  const currentDesignation =
    activeMember?.designation || (currentRole === 'CHAIRMAN' ? 'Chairman' : 'Faculty Member');

  const isAuthorizedSession = Boolean(
    firebaseUser?.emailVerified &&
      activeMember?.status === 'APPROVED' &&
      schoolCode &&
      currentUid
  );

  // Rules deployment / permission state
  const [rulesBlocked, setRulesBlocked] = useState(false);
  const [backendErrorDetail, setBackendErrorDetail] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Presence & Conversations
  const [presenceByUid, setPresenceByUid] = useState<Record<string, SchoolPresenceEntry>>({});
  const [conversations, setConversations] = useState<SchoolConversation[]>([]);
  const [conversationsLoaded, setConversationsLoaded] = useState(false);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<'LIST' | 'THREAD'>('LIST');
  const [mobileSafetyExpanded, setMobileSafetyExpanded] = useState(false);
  const [ownReadStateByConvId, setOwnReadStateByConvId] = useState<
    Record<string, ConversationReadState | null>
  >({});
  const [isInitializingChannels, setIsInitializingChannels] = useState(false);

  // Active thread stream & pagination
  const [liveMessages, setLiveMessages] = useState<SchoolMessage[]>([]);
  const [olderMessages, setOlderMessages] = useState<SchoolMessage[]>([]);
  const [hasMoreOlder, setHasMoreOlder] = useState(false);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [readStatesByUid, setReadStatesByUid] = useState<Record<string, ConversationReadState>>({});
  const [openedThreadReadCutoffMs, setOpenedThreadReadCutoffMs] = useState<number | null>(null);
  const [acknowledgementsByMsgId, setAcknowledgementsByMsgId] = useState<
    Record<string, MessageAcknowledgement[]>
  >({});

  // Live Safety Reporting state
  const [safetyReportsByUid, setSafetyReportsByUid] = useState<Record<string, LiveSafetyReport>>({});
  const [ownSafetyReport, setOwnSafetyReport] = useState<LiveSafetyReport | null>(null);
  const [ownSafetyHistory, setOwnSafetyHistory] = useState<SafetyTransitionHistoryEntry[]>([]);

  // Modals & Push diagnostics
  const [isDirectModalOpen, setIsDirectModalOpen] = useState(false);
  const [isCreateGroupModalOpen, setIsCreateGroupModalOpen] = useState(false);
  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState(false);
  const [isShareLocationModalOpen, setIsShareLocationModalOpen] = useState(false);
  const [isReportIncidentModalOpen, setIsReportIncidentModalOpen] = useState(false);
  const [isStudentHeadcountModalOpen, setIsStudentHeadcountModalOpen] = useState(false);
  const [isPushPanelOpen, setIsPushPanelOpen] = useState(false);
  const [pushDiagnostics, setPushDiagnostics] = useState<PushEnvironmentDiagnostics | null>(null);
  const [pushActionNote, setPushActionNote] = useState<string | null>(null);

  // Real-time connectivity monitoring & persistent local outbox for network interruptions
  const [networkStatus, setNetworkStatus] = useState<NetworkConnectivityStatus>('ONLINE');
  const [outboxMessages, setOutboxMessages] = useState<OutboxQueuedMessage[]>([]);

  const initialConvLoadDoneRef = useRef(false);
  const prevConvLastMsgMsRef = useRef<Record<string, number>>({});
  const autoSyncedChannelsKeyRef = useRef<string>('');
  const rulesBlockedRef = useRef(rulesBlocked);
  rulesBlockedRef.current = rulesBlocked;
  const lastMarkedReadKeyRef = useRef<string>('');
  const ownReadAtMsRef = useRef<number | null | undefined>(undefined);
  const outboxRef = useRef<OutboxQueuedMessage[]>([]);
  outboxRef.current = outboxMessages;
  const retryingOutboxIdsRef = useRef<Set<string>>(new Set());
  const conversationsRef = useRef<SchoolConversation[]>([]);
  conversationsRef.current = conversations;

  const handleBackendError = useCallback((err: unknown) => {
    if (isFirestorePermissionDenied(err)) {
      rulesBlockedRef.current = true;
      setRulesBlocked(true);
      setBackendErrorDetail(formatMessagingErrorForUser(err));
    }
  }, []);

  const handleActionError = useCallback((err: unknown) => {
    setActionError(formatMessagingErrorForUser(err));
  }, []);

  useEffect(() => {
    void getPushEnvironmentDiagnostics().then(setPushDiagnostics);
  }, []);

  // 0. Real-time Firestore & browser connectivity monitoring + persistent outbox load/save
  useEffect(() => {
    if (!isAuthorizedSession || !schoolCode) {
      setNetworkStatus('ONLINE');
      return;
    }
    return subscribeNetworkConnectivity(schoolCode, (status) => {
      setNetworkStatus(status);
    });
  }, [isAuthorizedSession, schoolCode]);

  useEffect(() => {
    if (!isAuthorizedSession || !schoolCode || !currentUid) {
      setOutboxMessages([]);
      return;
    }
    setOutboxMessages(loadMessageOutbox(schoolCode, currentUid));
  }, [isAuthorizedSession, schoolCode, currentUid]);

  useEffect(() => {
    if (!isAuthorizedSession || !schoolCode || !currentUid) return;
    saveMessageOutbox(schoolCode, currentUid, outboxMessages);
  }, [isAuthorizedSession, schoolCode, currentUid, outboxMessages]);

  // 1. Live Presence heartbeat & visibility lifecycle
  useEffect(() => {
    if (!isAuthorizedSession) return;

    let cancelled = false;
    const publishPresence = async (online: boolean) => {
      if (cancelled || rulesBlockedRef.current) return;
      try {
        await upsertOwnSchoolPresence({
          schoolCode,
          fullName: currentName,
          role: currentRole,
          designation: currentDesignation,
          assignedLocation: activeMember?.assignedLocation,
          online,
        });
        if (!cancelled) {
          rulesBlockedRef.current = false;
          setRulesBlocked(false);
        }
      } catch (err) {
        if (!cancelled) handleBackendError(err);
      }
    };

    void publishPresence(!document.hidden);

    const handleVisibility = () => {
      void publishPresence(!document.hidden);
    };
    const handlePageHide = () => {
      void publishPresence(false);
    };

    const interval = window.setInterval(() => {
      if (!document.hidden && !rulesBlockedRef.current) {
        void publishPresence(true);
      }
    }, 60000);

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);

    const unsubPresence = subscribeSchoolPresence(
      schoolCode,
      (map) => {
        setPresenceByUid(map);
        rulesBlockedRef.current = false;
        setRulesBlocked(false);
      },
      handleBackendError
    );

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      unsubPresence();
      if (!rulesBlockedRef.current) {
        void upsertOwnSchoolPresence({
          schoolCode,
          fullName: currentName,
          role: currentRole,
          designation: currentDesignation,
          assignedLocation: activeMember?.assignedLocation,
          online: false,
        }).catch(() => {
          // best-effort offline transition
        });
      }
    };
  }, [
    isAuthorizedSession,
    schoolCode,
    currentName,
    currentRole,
    currentDesignation,
    activeMember?.assignedLocation,
    handleBackendError,
  ]);

  // 2. Subscribe to School Conversations
  useEffect(() => {
    if (!isAuthorizedSession) return;
    initialConvLoadDoneRef.current = false;
    setConversationsLoaded(false);

    const unsub = subscribeSchoolConversations(
      schoolCode,
      currentUid,
      currentRole,
      (list) => {
        setConversations(list);
        setConversationsLoaded(true);
        setRulesBlocked(false);

        setSelectedConversationId((prev) => {
          if (prev && list.some((c) => c.conversationId === prev)) return prev;
          return list[0]?.conversationId || null;
        });

        if (initialConvLoadDoneRef.current) {
          for (const conv of list) {
            const prevMs = prevConvLastMsgMsRef.current[conv.conversationId] || 0;
            if (
              conv.lastMessageAtMs > prevMs &&
              conv.lastSenderUid &&
              conv.lastSenderUid !== currentUid &&
              conv.lastMessageText
            ) {
              triggerForegroundNotificationIfPermitted({
                messageId: `${conv.conversationId}_${conv.lastMessageAtMs}`,
                title: `${conv.lastSenderName || conv.title} · ${schoolCode}`,
                body: conv.lastMessageText,
                priority:
                  conv.lastMessagePriority === 'CRITICAL' ||
                  conv.lastMessagePriority === 'HIGH'
                    ? conv.lastMessagePriority
                    : 'NORMAL',
                onClick: () => {
                  setSelectedConversationId(conv.conversationId);
                  setMobileView('THREAD');
                },
              });
            }
          }
        }
        const nextMap: Record<string, number> = {};
        for (const c of list) {
          nextMap[c.conversationId] = c.lastMessageAtMs;
        }
        prevConvLastMsgMsRef.current = nextMap;
        initialConvLoadDoneRef.current = true;
      },
      (err) => {
        setConversationsLoaded(true);
        handleBackendError(err);
      }
    );

    return () => unsub();
  }, [isAuthorizedSession, schoolCode, currentUid, currentRole, handleBackendError]);

  // 2b. Subscribe to own readStates across listed conversations for real unread tracking
  const conversationIdsKey = useMemo(
    () =>
      conversations
        .map((c) => c.conversationId)
        .sort()
        .join(','),
    [conversations]
  );

  useEffect(() => {
    if (!isAuthorizedSession || !conversationIdsKey || rulesBlocked) return;
    const ids = conversationIdsKey.split(',').filter(Boolean).slice(0, 30);

    const unsubs = ids.map((convId) =>
      subscribeOwnReadStateForConversation(
        schoolCode,
        convId,
        currentUid,
        (state) => {
          setOwnReadStateByConvId((prev) => ({
            ...prev,
            [convId]: state,
          }));
        },
        handleBackendError
      )
    );

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [isAuthorizedSession, schoolCode, currentUid, conversationIdsKey, rulesBlocked, handleBackendError]);

  const approvedTeachers = useMemo(
    () =>
      chairmanRoster
        .filter((t) => t.status === 'APPROVED')
        .map((t) => ({
          uid: t.uid,
          fullName: t.fullName,
          designation: t.designation || t.subject || 'Faculty Member',
          assignedLocation: t.assignedLocation,
        })),
    [chairmanRoster]
  );

  const hasMissingDefaultChannels = useMemo(() => {
    const existingIds = new Set(conversations.map((c) => c.conversationId));
    return DEFAULT_INSTITUTIONAL_CHANNEL_IDS.some((id) => !existingIds.has(id));
  }, [conversations]);

  const handleInitializeDefaultChannels = useCallback(async () => {
    if (currentRole !== 'CHAIRMAN' || isInitializingChannels || !isAuthorizedSession) return;
    setIsInitializingChannels(true);
    setActionError(null);
    try {
      await ensureSchoolDefaultChannelsForChairman({
        schoolCode,
        schoolName,
        chairmanUid: currentUid,
        chairmanName: currentName,
        approvedTeacherUids: approvedTeachers.map((t) => t.uid),
      });
      soundEngine.playConfirm();
    } catch (err) {
      handleActionError(err);
    } finally {
      setIsInitializingChannels(false);
    }
  }, [
    currentRole,
    isInitializingChannels,
    isAuthorizedSession,
    schoolCode,
    schoolName,
    currentUid,
    currentName,
    approvedTeachers,
    handleActionError,
  ]);

  const approvedTeacherUidsKey = useMemo(
    () =>
      approvedTeachers
        .map((t) => t.uid)
        .sort()
        .join(','),
    [approvedTeachers]
  );

  useEffect(() => {
    if (
      !isAuthorizedSession ||
      currentRole !== 'CHAIRMAN' ||
      !conversationsLoaded ||
      rulesBlocked
    ) {
      return;
    }
    const syncKey = `${schoolCode}:${approvedTeacherUidsKey}`;
    if (autoSyncedChannelsKeyRef.current === syncKey) return;
    autoSyncedChannelsKeyRef.current = syncKey;

    void ensureSchoolDefaultChannelsForChairman({
      schoolCode,
      schoolName,
      chairmanUid: currentUid,
      chairmanName: currentName,
      approvedTeacherUids: approvedTeachers.map((t) => t.uid),
    }).catch(handleActionError);
  }, [
    isAuthorizedSession,
    currentRole,
    conversationsLoaded,
    rulesBlocked,
    schoolCode,
    schoolName,
    currentUid,
    currentName,
    approvedTeachers,
    approvedTeacherUidsKey,
    handleActionError,
  ]);

  // 3. Subscribe to Active Thread Messages & Read States
  const activeConversation = useMemo(
    () => conversations.find((c) => c.conversationId === selectedConversationId) || null,
    [conversations, selectedConversationId]
  );

  const ownReadStateByConvIdRef = useRef<Record<string, ConversationReadState | null>>({});
  ownReadStateByConvIdRef.current = ownReadStateByConvId;

  useEffect(() => {
    setOlderMessages([]);
    setLiveMessages([]);
    setReadStatesByUid({});
    setAcknowledgementsByMsgId({});
    lastMarkedReadKeyRef.current = '';

    if (!isAuthorizedSession || !selectedConversationId || rulesBlocked) return;

    setOpenedThreadReadCutoffMs(
      ownReadStateByConvIdRef.current[selectedConversationId]?.lastReadAtMs ?? null
    );

    const unsubMsgs = subscribeConversationMessages(
      schoolCode,
      selectedConversationId,
      MESSAGE_PAGE_SIZE,
      (msgs, hasMore) => {
        setLiveMessages(msgs);
        setHasMoreOlder(hasMore);
      },
      handleBackendError
    );

    const unsubReads = subscribeConversationReadStates(
      schoolCode,
      selectedConversationId,
      (states) => {
        setReadStatesByUid(states);
      },
      handleBackendError
    );

    return () => {
      unsubMsgs();
      unsubReads();
    };
  }, [isAuthorizedSession, schoolCode, selectedConversationId, rulesBlocked, handleBackendError]);

  const ownReadState = readStatesByUid[currentUid];
  ownReadAtMsRef.current = ownReadState?.lastReadAtMs;
  const isCurrentParticipant = Boolean(activeConversation?.participantUids.includes(currentUid));
  const canWriteActiveThread =
    isCurrentParticipant ||
    (currentRole === 'CHAIRMAN' && activeConversation?.conversationType !== 'DIRECT');
  const lastLiveMsg = liveMessages[liveMessages.length - 1];
  const lastLiveMsgId = lastLiveMsg?.messageId || '';
  const lastLiveMsgSender = lastLiveMsg?.senderUid || '';
  const lastLiveMsgCreatedAtMs = lastLiveMsg?.createdAtMs || 0;

  useEffect(() => {
    if (!isAuthorizedSession || !selectedConversationId || rulesBlocked) return;
    if (!canWriteActiveThread) return;
    if (!lastLiveMsgId || lastLiveMsgSender === currentUid) return;
    if (ownReadAtMsRef.current && ownReadAtMsRef.current >= lastLiveMsgCreatedAtMs) return;

    const markKey = `${selectedConversationId}:${lastLiveMsgId}`;
    if (lastMarkedReadKeyRef.current === markKey) return;
    lastMarkedReadKeyRef.current = markKey;

    void markConversationReadState({
      schoolCode,
      conversationId: selectedConversationId,
      markAsRead: true,
      existingReadAtMs: ownReadAtMsRef.current,
    }).catch(() => {
      lastMarkedReadKeyRef.current = '';
    });
  }, [
    isAuthorizedSession,
    schoolCode,
    selectedConversationId,
    canWriteActiveThread,
    currentUid,
    lastLiveMsgId,
    lastLiveMsgSender,
    lastLiveMsgCreatedAtMs,
    rulesBlocked,
  ]);

  // Prune outbox entries once Firestore live stream confirms the server write (!pendingWrite)
  useEffect(() => {
    if (liveMessages.length === 0 || outboxRef.current.length === 0) return;
    const confirmedIds = new Set(
      liveMessages.filter((m) => !m.pendingWrite).map((m) => m.messageId)
    );
    if (confirmedIds.size === 0) return;
    setOutboxMessages((prev) => {
      const next = prev.filter((item) => !confirmedIds.has(item.clientRequestId));
      return next.length === prev.length ? prev : next;
    });
  }, [liveMessages]);

  const transmitQueuedMessage = useCallback(
    async (
      item: OutboxQueuedMessage,
      isRetry: boolean
    ): Promise<{ confirmed: boolean; error?: string }> => {
      if (retryingOutboxIdsRef.current.has(item.clientRequestId)) {
        return { confirmed: false, error: 'Message transmission already in progress.' };
      }

      const resolvedConv =
        conversationsRef.current.find((c) => c.conversationId === item.conversationId) || {
          conversationId: item.conversationId,
          schoolCode: item.schoolCode,
          conversationType: item.conversationType,
          title: 'School Channel',
          createdByUid: item.senderUid,
          createdByName: item.senderName,
          participantUids: item.targetUids,
          lastMessageAtMs: item.createdAtMs,
          createdAtMs: item.createdAtMs,
          updatedAtMs: item.createdAtMs,
        };

      retryingOutboxIdsRef.current.add(item.clientRequestId);
      setOutboxMessages((prev) =>
        prev.map((entry) =>
          entry.clientRequestId === item.clientRequestId
            ? { ...entry, status: 'SENDING', lastAttemptAtMs: Date.now(), lastError: undefined }
            : entry
        )
      );

      try {
        await sendConversationMessage({
          schoolCode: item.schoolCode,
          conversation: resolvedConv,
          senderName: item.senderName,
          senderRole: item.senderRole,
          text: item.text,
          kind: item.kind,
          priority: item.priority,
          requiresAck: item.requiresAck,
          category: item.category,
          locationTag: item.locationTag,
          affectedBuilding: item.affectedBuilding,
          affectedFloor: item.affectedFloor,
          assemblyPoint: item.assemblyPoint,
          targetScopeLabel: item.targetScopeLabel,
          lat: item.lat,
          lng: item.lng,
          accuracyMeters: item.accuracyMeters,
          locationCapturedAtMs: item.locationCapturedAtMs,
          incidentType: item.incidentType,
          attachmentName: item.attachmentName,
          attachmentMimeType: item.attachmentMimeType,
          attachmentSizeBytes: item.attachmentSizeBytes,
          attachmentDataUrl: item.attachmentDataUrl,
          headcountTotal: item.headcountTotal,
          headcountEvacuated: item.headcountEvacuated,
          headcountMissing: item.headcountMissing,
          headcountNeedsAssistance: item.headcountNeedsAssistance,
          customTargetUids: item.targetUids,
          clientRequestId: item.clientRequestId,
          isRetry,
          retryAttempt: isRetry ? item.retryCount + 1 : 0,
        });

        setOutboxMessages((prev) =>
          prev.filter((entry) => entry.clientRequestId !== item.clientRequestId)
        );
        soundEngine.playConfirm();
        return { confirmed: true };
      } catch (err) {
        const retryable = isTransientMessagingError(err);
        const formattedErr = formatMessagingErrorForUser(
          err,
          'Firestore confirmation failed. Message preserved locally for safe retry.'
        );
        setOutboxMessages((prev) =>
          prev.map((entry) =>
            entry.clientRequestId === item.clientRequestId
              ? {
                  ...entry,
                  status: 'FAILED',
                  retryCount: isRetry ? entry.retryCount + 1 : entry.retryCount,
                  retryable,
                  lastError: formattedErr,
                  lastAttemptAtMs: Date.now(),
                }
              : entry
          )
        );
        return { confirmed: false, error: formattedErr };
      } finally {
        retryingOutboxIdsRef.current.delete(item.clientRequestId);
      }
    },
    []
  );

  // Automatic duplicate-safe retry when connectivity recovers back to ONLINE
  useEffect(() => {
    if (!isAuthorizedSession || networkStatus !== 'ONLINE' || !conversationsLoaded || rulesBlocked) {
      return;
    }
    const candidates = outboxRef.current.filter(
      (item) =>
        item.status === 'FAILED' &&
        item.retryable &&
        item.retryCount < 5 &&
        !retryingOutboxIdsRef.current.has(item.clientRequestId)
    );
    if (candidates.length === 0) return;

    let cancelled = false;
    const runAutoRetry = async () => {
      for (const item of candidates) {
        if (cancelled) break;
        await transmitQueuedMessage(item, true);
      }
    };
    void runAutoRetry();

    return () => {
      cancelled = true;
    };
  }, [isAuthorizedSession, networkStatus, conversationsLoaded, rulesBlocked, transmitQueuedMessage]);

  const combinedMessages = useMemo(() => {
    const byId = new Map<string, SchoolMessage>();
    for (const m of olderMessages) byId.set(m.messageId, m);
    for (const m of liveMessages) byId.set(m.messageId, m);
    const serverMerged = Array.from(byId.values());
    if (!selectedConversationId) {
      return serverMerged.sort((a, b) => a.createdAtMs - b.createdAtMs);
    }
    return mergeLiveAndOutboxMessages(serverMerged, outboxMessages, selectedConversationId);
  }, [olderMessages, liveMessages, outboxMessages, selectedConversationId]);

  const activeThreadOutboxCounts = useMemo(() => {
    if (!selectedConversationId) return { failed: 0, sending: 0 };
    let failed = 0;
    let sending = 0;
    for (const item of outboxMessages) {
      if (item.conversationId !== selectedConversationId) continue;
      if (item.status === 'FAILED') failed += 1;
      else if (item.status === 'SENDING') sending += 1;
    }
    return { failed, sending };
  }, [outboxMessages, selectedConversationId]);

  // 4. Subscribe to Explicit Emergency Broadcast Acknowledgements
  const broadcastMsgIdsKey = useMemo(
    () =>
      combinedMessages
        .filter((m) => m.kind === 'EMERGENCY_BROADCAST' && m.requiresAck)
        .map((m) => m.messageId)
        .sort()
        .join(','),
    [combinedMessages]
  );

  useEffect(() => {
    if (!isAuthorizedSession || !selectedConversationId || !broadcastMsgIdsKey || rulesBlocked) {
      return;
    }

    const ids = broadcastMsgIdsKey.split(',').filter(Boolean);
    const unsubs = ids.map((messageId) =>
      subscribeMessageAcknowledgements(
        schoolCode,
        selectedConversationId,
        messageId,
        currentRole,
        currentUid,
        (acks) => {
          setAcknowledgementsByMsgId((prev) => ({
            ...prev,
            [messageId]: acks,
          }));
        },
        handleBackendError
      )
    );

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [
    isAuthorizedSession,
    schoolCode,
    selectedConversationId,
    broadcastMsgIdsKey,
    currentRole,
    currentUid,
    rulesBlocked,
    handleBackendError,
  ]);

  // 5. Live Safety Reporting Listeners
  useEffect(() => {
    if (!isAuthorizedSession || rulesBlocked) return;

    if (currentRole === 'CHAIRMAN') {
      const unsub = subscribeSchoolSafetyReports(
        schoolCode,
        (reports) => {
          setSafetyReportsByUid(reports);
          rulesBlockedRef.current = false;
          setRulesBlocked(false);
        },
        handleBackendError
      );
      return () => unsub();
    }

    const unsubOwn = subscribeOwnSafetyReportAndHistory(
      schoolCode,
      currentUid,
      (report) => {
        setOwnSafetyReport(report);
        rulesBlockedRef.current = false;
        setRulesBlocked(false);
      },
      (history) => {
        setOwnSafetyHistory(history);
      },
      handleBackendError
    );
    return () => unsubOwn();
  }, [isAuthorizedSession, schoolCode, currentUid, currentRole, rulesBlocked, handleBackendError]);

  const knownNamesByUid = useMemo(() => {
    const map: Record<string, { fullName: string; role: string }> = {};
    if (activeInstitution) {
      map[activeInstitution.chairmanUid] = {
        fullName: activeInstitution.chairmanName,
        role: 'CHAIRMAN',
      };
    }
    for (const t of chairmanRoster) {
      if (t.status === 'APPROVED') {
        map[t.uid] = { fullName: t.fullName, role: 'TEACHER' };
      }
    }
    for (const entry of Object.values(presenceByUid)) {
      map[entry.uid] = { fullName: entry.fullName, role: entry.role };
    }
    map[currentUid] = { fullName: currentName, role: currentRole };
    return map;
  }, [activeInstitution, chairmanRoster, presenceByUid, currentUid, currentName, currentRole]);

  const directChatCandidates = useMemo<DirectoryContactCandidate[]>(() => {
    const byUid = new Map<string, DirectoryContactCandidate>();
    if (activeInstitution && activeInstitution.chairmanUid !== currentUid) {
      byUid.set(activeInstitution.chairmanUid, {
        uid: activeInstitution.chairmanUid,
        fullName: activeInstitution.chairmanName,
        role: 'CHAIRMAN',
        designation: activeInstitution.chairmanDesignation || 'Chairman',
      });
    }
    for (const t of approvedTeachers) {
      if (t.uid !== currentUid) {
        byUid.set(t.uid, {
          uid: t.uid,
          fullName: t.fullName,
          role: 'TEACHER',
          designation: t.designation,
          assignedLocation: t.assignedLocation,
        });
      }
    }
    for (const p of Object.values(presenceByUid)) {
      if (p.uid !== currentUid && !byUid.has(p.uid)) {
        byUid.set(p.uid, {
          uid: p.uid,
          fullName: p.fullName,
          role: p.role,
          designation: p.designation,
          assignedLocation: p.assignedLocation,
        });
      }
    }
    return Array.from(byUid.values()).sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [activeInstitution, approvedTeachers, presenceByUid, currentUid]);

  const unreadCountByConvId = useMemo(() => {
    const map: Record<string, number> = {};
    for (const conv of conversations) {
      if (conv.conversationId === selectedConversationId) {
        map[conv.conversationId] = 0;
        continue;
      }
      if (!conv.lastSenderUid || conv.lastSenderUid === currentUid) {
        map[conv.conversationId] = 0;
        continue;
      }
      const ownRs = ownReadStateByConvId[conv.conversationId];
      const readAt = ownRs?.lastReadAtMs ?? 0;
      map[conv.conversationId] = conv.lastMessageAtMs > readAt ? 1 : 0;
    }
    return map;
  }, [conversations, selectedConversationId, currentUid, ownReadStateByConvId]);

  const assemblyPointOptions = useMemo(() => {
    const list = markers
      .filter((m) => m.type === 'ASSEMBLY_POINT' || m.type === 'EXIT_GATE')
      .map((m) => m.name)
      .filter(Boolean);
    return Array.from(new Set(list)).slice(0, 20);
  }, [markers]);

  const locationTagOptions = useMemo(() => {
    const set = new Set<string>();
    if (activeMember?.assignedLocation) set.add(activeMember.assignedLocation);
    for (const m of markers) {
      if (m.name) set.add(m.name);
    }
    return Array.from(set).slice(0, 25);
  }, [activeMember?.assignedLocation, markers]);

  const emergencyCommandConv = useMemo(
    () =>
      conversations.find((c) => c.conversationId === 'grp_emergency_command') ||
      conversations.find((c) => c.conversationId === 'brd_school_emergency') ||
      conversations[0] ||
      null,
    [conversations]
  );

  const broadcastTargetConv = useMemo(
    () =>
      conversations.find((c) => c.conversationId === 'brd_school_emergency') ||
      activeConversation ||
      emergencyCommandConv,
    [conversations, activeConversation, emergencyCommandConv]
  );

  const handleOpenOrStartDirectChat = async (peerUid: string, peerName: string) => {
    setActionError(null);
    const conv = await getOrCreateDirectConversation({
      schoolCode,
      peerUid,
      peerName,
      currentUserName: currentName,
    });
    setSelectedConversationId(conv.conversationId);
    setMobileView('THREAD');
  };

  const handleStartDirectChatFromConsole = async (peerUid: string, peerName: string) => {
    try {
      await handleOpenOrStartDirectChat(peerUid, peerName);
    } catch (err) {
      setActionError(
        formatMessagingErrorForUser(err, 'Unable to open direct chat with faculty member.')
      );
    }
  };

  const handleLoadOlder = async () => {
    if (!selectedConversationId || isLoadingOlder || combinedMessages.length === 0) return;
    setIsLoadingOlder(true);
    setActionError(null);
    try {
      const oldest = combinedMessages[0].createdAtMs;
      const fetched = await loadOlderConversationMessages({
        schoolCode,
        conversationId: selectedConversationId,
        oldestCreatedAtMs: oldest,
        pageSize: MESSAGE_PAGE_SIZE,
      });
      if (fetched.length === 0) {
        setHasMoreOlder(false);
      } else {
        setOlderMessages((prev) => [...fetched, ...prev]);
        setHasMoreOlder(fetched.length >= MESSAGE_PAGE_SIZE);
      }
    } catch (err) {
      setActionError(formatMessagingErrorForUser(err, 'Unable to load older messages.'));
    } finally {
      setIsLoadingOlder(false);
    }
  };

  const handleRequestNotifications = async () => {
    const res = await requestBrowserNotificationPermission();
    setPushActionNote(res.message);
    let token: string | null = null;
    if (res.granted && schoolCode) {
      const fcmRes = await registerOptionalFcmDeviceToken(schoolCode);
      token = fcmRes.token;
      if (fcmRes.registered) {
        setPushActionNote(fcmRes.reason);
      }
    }
    const diag = await getPushEnvironmentDiagnostics(token);
    setPushDiagnostics(diag);
  };

  if (!isAuthorizedSession) {
    return (
      <div className="bg-[#111C31] border border-white/[0.08] rounded-2xl p-8 text-center space-y-4 max-w-xl mx-auto mt-8 shadow-[0_20px_50px_rgba(2,6,23,0.6)]">
        <div className="w-12 h-12 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/40 flex items-center justify-center text-[#F59E0B] mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-lg font-bold text-[#F8FAFC]">
          Verified School Membership Required
        </h1>
        <p className="text-xs text-[#94A3B8] leading-relaxed">
          SURAKSHA Messaging and Live Safety Reporting require a verified Firebase account with an APPROVED Chairman or Teacher membership in your registered school institution.
        </p>
        <button
          type="button"
          onClick={() => openAuthModal('WELCOME')}
          className="px-4 py-2 rounded-xl bg-[#3478F6] hover:bg-blue-500 text-xs font-bold text-white cursor-pointer"
        >
          Open Account & Verification Portal
        </button>
      </div>
    );
  }

  return (
    <div className="bg-[#080F1F] rounded-2xl p-2.5 sm:p-5 border border-white/[0.06] space-y-3 md:space-y-5 shadow-[0_24px_60px_rgba(2,6,23,0.6)]">
      {/* MOBILE (< md): Compact Messaging Command Strip */}
      <div className="md:hidden bg-[#111C31] border border-white/[0.08] rounded-2xl p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#3478F6] to-[#7957E8] flex items-center justify-center text-white shrink-0">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-bold text-[#F8FAFC] truncate">
                Emergency Chat
              </h1>
              <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#94A3B8] truncate">
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    rulesBlocked
                      ? 'bg-[#F59E0B]'
                      : networkStatus === 'OFFLINE'
                      ? 'bg-[#F04452]'
                      : 'bg-[#10B981]'
                  }`}
                />
                <span>
                  {rulesBlocked
                    ? 'Rules Pending'
                    : networkStatus === 'OFFLINE'
                    ? 'Offline · Queued'
                    : `${schoolCode} · Synced`}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {currentRole === 'CHAIRMAN' && (
              <button
                type="button"
                disabled={rulesBlocked || !broadcastTargetConv}
                onClick={() => setIsBroadcastModalOpen(true)}
                className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-[#F04452] disabled:opacity-45 text-[11px] font-bold text-white flex items-center gap-1"
              >
                <Radio className="w-3.5 h-3.5 shrink-0" />
                <span>Broadcast</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsPushPanelOpen((v) => !v)}
              className={`min-h-[40px] min-w-[40px] rounded-xl border flex items-center justify-center ${
                pushDiagnostics?.foregroundAlertsActive
                  ? 'bg-[#10B981]/15 border-[#10B981]/45 text-[#10B981]'
                  : 'bg-[#17243B] border-white/[0.09] text-[#F59E0B]'
              }`}
              aria-label="Notification Setup"
            >
              {pushDiagnostics?.foregroundAlertsActive ? (
                <Bell className="w-4 h-4" />
              ) : (
                <BellOff className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Expandable Safety Check-In Toggle Strip */}
        <button
          type="button"
          onClick={() => setMobileSafetyExpanded((prev) => !prev)}
          className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#080F1F] border border-white/[0.08] flex items-center justify-between gap-2 text-xs"
        >
          <div className="flex items-center gap-2 min-w-0">
            <ShieldAlert className="w-4 h-4 text-[#10B981] shrink-0" />
            <span className="font-semibold text-[#F8FAFC] truncate">
              {currentRole === 'CHAIRMAN'
                ? 'Faculty Safety Roll-Call Console'
                : `My Safety Check-In (${ownSafetyReport?.status || 'Update Status'})`}
            </span>
          </div>
          {mobileSafetyExpanded ? (
            <ChevronUp className="w-4 h-4 text-[#94A3B8] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#94A3B8] shrink-0" />
          )}
        </button>
      </div>

      {/* DESKTOP (>= md): Top Emergency Command Header (Preserved) */}
      <div className="hidden md:flex bg-gradient-to-r from-[#111C31] via-[#111C31] to-[#17243B] border border-white/[0.08] rounded-2xl p-5 flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_10px_30px_rgba(3,7,18,0.4)]">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#3478F6] to-[#7957E8] flex items-center justify-center text-white shrink-0 shadow-[0_6px_18px_rgba(52,120,246,0.3)]">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-[#F8FAFC] tracking-tight">
                Midnight Emergency Command & Safety Centre
              </h1>
              <span className="text-xs font-mono text-[#94A3B8]">
                · {schoolCode} · {currentRole}
              </span>
            </div>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Real-time emergency messaging, faculty accountability, command broadcasts, and field reporting for {schoolName}.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {currentRole === 'CHAIRMAN' && (
            <button
              type="button"
              disabled={rulesBlocked || !broadcastTargetConv}
              onClick={() => setIsBroadcastModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-[#F04452] hover:bg-[#dc3545] active:scale-[0.98] disabled:opacity-45 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer transition-all shadow-[0_6px_18px_rgba(240,68,82,0.28)]"
            >
              <Radio className="w-3.5 h-3.5" />
              <span>One-Click Emergency Broadcast</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsPushPanelOpen((v) => !v)}
            className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
              pushDiagnostics?.foregroundAlertsActive
                ? 'bg-[#10B981]/14 border-[#10B981]/45 text-[#10B981]'
                : 'bg-[#17243B] border-white/[0.09] text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            {pushDiagnostics?.foregroundAlertsActive ? (
              <Bell className="w-3.5 h-3.5 text-[#10B981]" />
            ) : (
              <BellOff className="w-3.5 h-3.5 text-[#F59E0B]" />
            )}
            <span>
              {pushDiagnostics?.foregroundAlertsActive
                ? 'Foreground Alerts On'
                : 'Alerts Setup'}
            </span>
          </button>

          <div className="flex items-center gap-2 text-xs font-mono bg-[#080F1F] px-3 py-2 rounded-xl border border-white/[0.08]">
            <span
              className={`w-2 h-2 rounded-full ${
                rulesBlocked
                  ? 'bg-[#F59E0B]'
                  : networkStatus === 'OFFLINE'
                  ? 'bg-[#F04452]'
                  : networkStatus === 'RECONNECTING'
                  ? 'bg-[#F59E0B]'
                  : 'bg-[#10B981]'
              }`}
            />
            <span
              className={
                rulesBlocked
                  ? 'text-[#F59E0B]'
                  : networkStatus === 'OFFLINE'
                  ? 'text-[#F04452]'
                  : networkStatus === 'RECONNECTING'
                  ? 'text-[#F59E0B]'
                  : 'text-[#F8FAFC]/90'
              }
            >
              {rulesBlocked
                ? 'Rules Deployment Pending'
                : networkStatus === 'OFFLINE'
                ? 'Offline · Queued Locally'
                : networkStatus === 'RECONNECTING'
                ? 'Reconnecting Firestore...'
                : 'Firestore Sync Active'}
            </span>
          </div>
        </div>
      </div>

      {/* Rules Deployment Required Notice */}
      {rulesBlocked && (
        <div
          role="alert"
          className="bg-[#F59E0B]/12 border border-[#F59E0B]/50 rounded-2xl p-4 flex items-start gap-3 text-xs text-amber-100"
        >
          <ShieldAlert className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold text-[#F8FAFC]">
              Firestore Messaging & Safety Sync Permission Check Failed
            </div>
            <p className="text-[#94A3B8] leading-relaxed">
              {backendErrorDetail ||
                `Firestore rejected stream access on your school's messaging or safety collections. Confirm your account email is verified, your membership in ${schoolCode} is APPROVED, and the latest firestore.rules are active.`}
            </p>
          </div>
        </div>
      )}

      {actionError && !rulesBlocked && (
        <div
          role="alert"
          className="bg-[#F04452]/14 border border-[#F04452]/50 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs text-red-100"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#F04452] shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-xs font-semibold text-red-200 hover:text-white cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Browser Notification Diagnostics */}
      {isPushPanelOpen && pushDiagnostics && (
        <div className="animate-modal-in bg-[#111C31] border border-white/[0.09] rounded-2xl p-4 space-y-3 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-white/[0.07]">
            <div className="flex items-center gap-2 font-bold text-[#F8FAFC]">
              <Info className="w-4 h-4 text-[#3478F6]" />
              <span>Browser Notification & Push Diagnostics</span>
            </div>
            <div className="flex items-center gap-2">
              {pushDiagnostics.permissionState !== 'granted' && (
                <button
                  type="button"
                  onClick={() => void handleRequestNotifications()}
                  className="px-3 py-1.5 rounded-xl bg-[#3478F6] hover:bg-blue-500 text-white font-semibold cursor-pointer"
                >
                  Enable Foreground Browser Alerts
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsPushPanelOpen(false)}
                className="px-2.5 py-1.5 rounded-xl bg-[#17243B] text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono text-[11px]">
            <div className="bg-[#080F1F] border border-white/[0.07] rounded-xl p-3">
              <div className="text-[#94A3B8]">Notification Permission</div>
              <div className="text-[#F8FAFC] font-bold mt-0.5 uppercase">
                {pushDiagnostics.permissionState}
              </div>
            </div>
            <div className="bg-[#080F1F] border border-white/[0.07] rounded-xl p-3">
              <div className="text-[#94A3B8]">Foreground Tab Alerts</div>
              <div
                className={`font-bold mt-0.5 ${
                  pushDiagnostics.foregroundAlertsActive
                    ? 'text-[#10B981]'
                    : 'text-[#F59E0B]'
                }`}
              >
                {pushDiagnostics.foregroundAlertsActive ? 'READY (TAB OPEN)' : 'PERMISSION NEEDED'}
              </div>
            </div>
            <div className="bg-[#080F1F] border border-white/[0.07] rounded-xl p-3">
              <div className="text-[#94A3B8]">Background Push (FCM)</div>
              <div className="text-[#F59E0B] font-bold mt-0.5">
                {pushDiagnostics.vapidKeyConfigured ? 'CLIENT TOKEN ONLY' : 'NOT CONFIGURED'}
              </div>
            </div>
          </div>

          <p className="text-[11px] text-[#94A3B8] leading-relaxed flex items-start gap-2">
            {pushDiagnostics.foregroundAlertsActive ? (
              <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
            )}
            <span>{pushActionNote || pushDiagnostics.limitationReason}</span>
          </p>
        </div>
      )}

      {/* TOP SECTION: Teacher Live Safety Reporting Console / Chairman Accountability (Collapsible on Mobile) */}
      <div className={mobileSafetyExpanded ? 'block' : 'hidden md:block'}>
        <TeacherSafetyReportingConsole
          schoolCode={schoolCode}
          schoolName={schoolName}
          currentUid={currentUid}
          currentName={currentName}
          currentRole={currentRole}
          currentDesignation={currentDesignation}
          currentAssignedLocation={activeMember?.assignedLocation}
          approvedTeachers={approvedTeachers}
          reportsByUid={safetyReportsByUid}
          ownReport={ownSafetyReport}
          ownHistory={ownSafetyHistory}
          assemblyPointOptions={assemblyPointOptions}
          rulesBlocked={rulesBlocked}
          onStartDirectChat={(uid, name) => void handleStartDirectChatFromConsole(uid, name)}
          onCrossPostSafetyUpdate={async ({
            status,
            assemblyPoint,
            building,
            floor,
            note,
            location,
          }) => {
            if (!emergencyCommandConv || rulesBlocked) return;
            const locDesc = [building, floor].filter(Boolean).join(' · ');
            const textBody =
              status === 'NEED_HELP'
                ? `URGENT NEED HELP reported by ${currentName}${locDesc ? ` (${locDesc})` : ''}${note ? ` — ${note}` : ''}`
                : `SAFE CHECK-IN (REACHED THE PLACE) confirmed by ${currentName}${assemblyPoint ? ` at ${assemblyPoint}` : ''}${note ? ` — ${note}` : ''}`;

            await sendConversationMessage({
              schoolCode,
              conversation: emergencyCommandConv,
              senderName: currentName,
              senderRole: currentRole,
              text: textBody,
              kind: 'SAFETY_UPDATE',
              priority: 'NORMAL',
              affectedBuilding: building,
              affectedFloor: floor,
              assemblyPoint,
              lat: location?.consent === 'GRANTED' ? location.lat : undefined,
              lng: location?.consent === 'GRANTED' ? location.lng : undefined,
              accuracyMeters:
                location?.consent === 'GRANTED' ? location.accuracyMeters : undefined,
              locationCapturedAtMs:
                location?.consent === 'GRANTED' ? location.capturedAtMs : undefined,
            });
          }}
        />
      </div>

      {/* MAIN TWO-COLUMN EMERGENCY COMMUNICATION WORKSPACE */}
      <div className="bg-[#111C31] border border-white/[0.08] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 md:min-h-[620px] shadow-[0_16px_42px_rgba(3,7,18,0.52)]">
        {/* Left Conversation & Channel Directory */}
        <div
          className={`md:col-span-4 ${
            mobileView === 'THREAD' ? 'hidden md:block' : 'block'
          } h-[calc(100dvh-13rem)] min-h-[400px] md:h-[620px]`}
        >
          <ConversationSidebar
            conversations={conversations}
            conversationsLoaded={conversationsLoaded}
            selectedConversationId={selectedConversationId}
            unreadCountByConvId={unreadCountByConvId}
            currentUid={currentUid}
            currentRole={currentRole}
            currentName={currentName}
            presenceByUid={presenceByUid}
            knownNamesByUid={knownNamesByUid}
            rulesBlocked={rulesBlocked}
            isInitializingChannels={isInitializingChannels}
            hasMissingDefaultChannels={hasMissingDefaultChannels}
            onSelectConversation={(convId) => {
              setSelectedConversationId(convId);
              setMobileView('THREAD');
            }}
            onOpenDirectModal={() => setIsDirectModalOpen(true)}
            onOpenCreateGroupModal={() => setIsCreateGroupModalOpen(true)}
            onInitializeDefaultChannels={() => void handleInitializeDefaultChannels()}
          />
        </div>

        {/* Right Active Thread & Emergency Broadcast Workspace */}
        <div
          className={`md:col-span-8 ${
            mobileView === 'LIST' ? 'hidden md:block' : 'block'
          } h-[calc(100dvh-13rem)] min-h-[400px] md:h-[620px]`}
        >
          <ChatThreadPanel
            conversation={activeConversation}
            conversationsLoaded={conversationsLoaded}
            messages={combinedMessages}
            hasMoreOlder={hasMoreOlder}
            isLoadingOlder={isLoadingOlder}
            readStatesByUid={readStatesByUid}
            openedThreadReadCutoffMs={openedThreadReadCutoffMs}
            acknowledgementsByMsgId={acknowledgementsByMsgId}
            presenceByUid={presenceByUid}
            knownNamesByUid={knownNamesByUid}
            currentUid={currentUid}
            currentName={currentName}
            currentRole={currentRole}
            locationTagOptions={locationTagOptions}
            rulesBlocked={rulesBlocked}
            networkStatus={networkStatus}
            failedOutboxCount={activeThreadOutboxCounts.failed}
            sendingOutboxCount={activeThreadOutboxCounts.sending}
            onBackToListMobile={() => setMobileView('LIST')}
            onLoadOlderMessages={handleLoadOlder}
            onSendMessage={async (draft) => {
              if (!activeConversation) {
                return { confirmed: false, queued: false, error: 'Select a channel first.' };
              }
              const clientRequestId = generateClientRequestId('msg');
              const now = Date.now();
              const queuedItem: OutboxQueuedMessage = {
                clientRequestId,
                schoolCode,
                conversationId: activeConversation.conversationId,
                conversationType: activeConversation.conversationType,
                senderUid: currentUid,
                senderName: currentName,
                senderRole: currentRole,
                text: draft.text,
                kind: 'CHAT',
                priority: 'NORMAL',
                requiresAck: false,
                locationTag: draft.locationTag,
                attachmentName: draft.attachmentName,
                attachmentMimeType: draft.attachmentMimeType,
                attachmentSizeBytes: draft.attachmentSizeBytes,
                attachmentDataUrl: draft.attachmentDataUrl,
                targetUids: sanitizeTargetUids(activeConversation.participantUids, currentUid),
                createdAtMs: now,
                lastAttemptAtMs: now,
                status: 'SENDING',
                retryCount: 0,
                retryable: true,
              };
              setOutboxMessages((prev) => [...prev, queuedItem]);
              const result = await transmitQueuedMessage(queuedItem, false);
              return {
                confirmed: result.confirmed,
                queued: true,
                error: result.error,
              };
            }}
            onRetryFailedMessage={async (clientRequestId) => {
              const target = outboxRef.current.find(
                (entry) => entry.clientRequestId === clientRequestId
              );
              if (!target) return;
              await transmitQueuedMessage(target, true);
            }}
            onDismissFailedMessage={(clientRequestId) => {
              setOutboxMessages((prev) =>
                prev.filter((entry) => entry.clientRequestId !== clientRequestId)
              );
            }}
            onRetryAllFailed={async () => {
              if (!selectedConversationId) return;
              const items = outboxRef.current.filter(
                (entry) =>
                  entry.conversationId === selectedConversationId && entry.status === 'FAILED'
              );
              for (const item of items) {
                await transmitQueuedMessage(item, true);
              }
            }}
            onAcknowledgeBroadcast={async (messageId, note) => {
              if (!selectedConversationId) return;
              await acknowledgeEmergencyBroadcastMessage({
                schoolCode,
                conversationId: selectedConversationId,
                messageId,
                teacherName: currentName,
                note,
              });
              soundEngine.playSuccessChord();
            }}
            onOpenEmergencyBroadcastModal={() => setIsBroadcastModalOpen(true)}
            onOpenShareLocationModal={() => setIsShareLocationModalOpen(true)}
            onOpenReportIncidentModal={() => setIsReportIncidentModalOpen(true)}
            onOpenStudentHeadcountModal={() => setIsStudentHeadcountModalOpen(true)}
            onRunPermissionCheck={(conversationId) =>
              runMessagingPermissionDiagnostics({ schoolCode, conversationId })
            }
          />
        </div>
      </div>

      {/* MODALS */}
      <DirectChatModal
        isOpen={isDirectModalOpen}
        onClose={() => setIsDirectModalOpen(false)}
        candidates={directChatCandidates}
        presenceByUid={presenceByUid}
        onSelectPeer={async (peer) => {
          await handleOpenOrStartDirectChat(peer.uid, peer.fullName);
        }}
      />

      {currentRole === 'CHAIRMAN' && (
        <>
          <CreateGroupModal
            isOpen={isCreateGroupModalOpen}
            onClose={() => setIsCreateGroupModalOpen(false)}
            teachers={approvedTeachers.map((t) => ({
              uid: t.uid,
              fullName: t.fullName,
              role: 'TEACHER',
              designation: t.designation,
              assignedLocation: t.assignedLocation,
            }))}
            onCreateGroup={async ({ title, description, participantUids, conversationType }) => {
              const created = await createGroupConversationForChairman({
                schoolCode,
                chairmanName: currentName,
                title,
                description,
                participantUids,
                conversationType,
              });
              setSelectedConversationId(created.conversationId);
              setMobileView('THREAD');
            }}
          />

          <EmergencyBroadcastModal
            isOpen={isBroadcastModalOpen}
            onClose={() => setIsBroadcastModalOpen(false)}
            schoolCode={schoolCode}
            approvedTeachers={approvedTeachers}
            assemblyPointOptions={assemblyPointOptions}
            locationOptions={locationTagOptions}
            onSendBroadcast={async ({
              text,
              priority,
              category,
              affectedBuilding,
              affectedFloor,
              assemblyPoint,
              targetScopeLabel,
              requiresAck,
              customTargetUids,
              clientRequestId,
            }) => {
              const targetConv = broadcastTargetConv || activeConversation;
              if (!targetConv) {
                throw new Error('Initialize institutional channels before dispatching broadcasts.');
              }
              await sendConversationMessage({
                schoolCode,
                conversation: targetConv,
                senderName: currentName,
                senderRole: 'CHAIRMAN',
                text,
                kind: 'EMERGENCY_BROADCAST',
                priority,
                category,
                affectedBuilding,
                affectedFloor,
                assemblyPoint,
                targetScopeLabel,
                requiresAck,
                customTargetUids,
                clientRequestId,
                isRetry: Boolean(clientRequestId),
              });
              setSelectedConversationId(targetConv.conversationId);
              setMobileView('THREAD');
              soundEngine.playTick(440);
            }}
          />
        </>
      )}

      <ShareLocationModal
        isOpen={isShareLocationModalOpen}
        onClose={() => setIsShareLocationModalOpen(false)}
        defaultSector={activeMember?.assignedLocation}
        onSendLocation={async (loc) => {
          if (!activeConversation) {
            throw new Error('Select a channel before sharing GPS location.');
          }
          await sendConversationMessage({
            schoolCode,
            conversation: activeConversation,
            senderName: currentName,
            senderRole: currentRole,
            text: loc.text,
            kind: 'LOCATION_SHARE',
            priority: 'NORMAL',
            lat: loc.lat,
            lng: loc.lng,
            accuracyMeters: loc.accuracyMeters,
            locationCapturedAtMs: loc.locationCapturedAtMs,
            locationTag: loc.locationTag,
            clientRequestId: loc.clientRequestId,
            isRetry: Boolean(loc.clientRequestId),
          });
          soundEngine.playConfirm();
        }}
      />

      <ReportIncidentModal
        isOpen={isReportIncidentModalOpen}
        onClose={() => setIsReportIncidentModalOpen(false)}
        defaultSector={activeMember?.assignedLocation}
        onSendIncident={async (inc) => {
          const targetConv = activeConversation || emergencyCommandConv;
          if (!targetConv) {
            throw new Error('No emergency channel available for incident reporting.');
          }
          await sendConversationMessage({
            schoolCode,
            conversation: targetConv,
            senderName: currentName,
            senderRole: currentRole,
            text: inc.text,
            kind: 'INCIDENT_REPORT',
            priority: 'NORMAL',
            incidentType: inc.incidentType,
            affectedBuilding: inc.affectedBuilding,
            affectedFloor: inc.affectedFloor,
            attachmentName: inc.attachmentName,
            attachmentMimeType: inc.attachmentMimeType,
            attachmentSizeBytes: inc.attachmentSizeBytes,
            attachmentDataUrl: inc.attachmentDataUrl,
            clientRequestId: inc.clientRequestId,
            isRetry: Boolean(inc.clientRequestId),
          });
          soundEngine.playConfirm();
        }}
      />

      <StudentHeadcountModal
        isOpen={isStudentHeadcountModalOpen}
        onClose={() => setIsStudentHeadcountModalOpen(false)}
        assemblyPointOptions={assemblyPointOptions}
        onSendHeadcount={async (hc) => {
          const targetConv = activeConversation || emergencyCommandConv;
          if (!targetConv) {
            throw new Error('No emergency channel available for headcount submission.');
          }
          await sendConversationMessage({
            schoolCode,
            conversation: targetConv,
            senderName: currentName,
            senderRole: currentRole,
            text: hc.text,
            kind: 'STUDENT_HEADCOUNT',
            priority: 'NORMAL',
            assemblyPoint: hc.assemblyPoint,
            headcountTotal: hc.headcountTotal,
            headcountEvacuated: hc.headcountEvacuated,
            headcountMissing: hc.headcountMissing,
            headcountNeedsAssistance: hc.headcountNeedsAssistance,
            clientRequestId: hc.clientRequestId,
            isRetry: Boolean(hc.clientRequestId),
          });
          soundEngine.playSuccessChord();
        }}
      />
    </div>
  );
};
