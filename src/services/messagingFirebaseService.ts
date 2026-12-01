import {
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  OperationType,
} from './alertFirebase';
import {
  buildDirectConversationId,
  canComposeInConversation,
  clampAccuracyMeters,
  DEFAULT_INSTITUTIONAL_CHANNEL_IDS,
  generateClientRequestId,
  inferChannelCategory,
  isFirestoreMissingIndex,
  isTransientMessagingError,
  isValidFirestoreDocId,
  redactSensitiveFieldsForLog,
  redactSensitiveTextForLog,
  sanitizeTargetUids,
  validateMessageDraft,
  validateOutgoingMessagePayload,
  type ChannelCategory,
  type ConversationReadState,
  type ConversationType,
  type EmergencyBroadcastCategoryTag,
  type IncidentHazardType,
  type MessageAcknowledgement,
  type MessagingDiagnosticStep,
  type MessagingMessageKind,
  type MessagingPermissionDiagnosticReport,
  type MessagingPriority,
  type NetworkConnectivityStatus,
  type OutboxQueuedMessage,
  type SchoolConversation,
  type SchoolMessage,
  type SchoolPresenceEntry,
} from '../types/messaging';
import { normalizeSchoolCode, isValidSchoolCodeFormat } from './firebaseAuthService';

const inFlightSendKeys = new Set<string>();
const FIRESTORE_SEND_TIMEOUT_MS = 15000;

export function isDevDiagnosticsEnabled(override?: boolean): boolean {
  if (typeof override === 'boolean') return override;
  const metaEnv = (import.meta as ImportMeta & { env?: { DEV?: boolean } }).env;
  return Boolean(metaEnv?.DEV);
}

function extractFirestoreErrorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String((error as { code?: unknown }).code || 'unknown');
  }
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.toLowerCase().includes('missing or insufficient permissions')) return 'permission-denied';
  if (msg.toLowerCase().includes('offline') || msg.toLowerCase().includes('unavailable')) {
    return 'unavailable';
  }
  return 'unknown';
}

export function buildStructuredMessagingErrorRecord(params: {
  operation: string;
  operationType: OperationType;
  documentPath: string;
  error: unknown;
  conversationType?: ConversationType;
  rulePath?: string;
  retryAttempt?: number;
}) {
  const rawMsg = params.error instanceof Error ? params.error.message : String(params.error);
  const errorCode = extractFirestoreErrorCode(params.error);
  const retryable = isTransientMessagingError(params.error);
  return {
    service: 'SURAKSHA_MESSAGING',
    operation: params.operation,
    operationType: params.operationType,
    documentPath: params.documentPath,
    rulePath: params.rulePath,
    conversationType: params.conversationType,
    errorCode,
    errorMessage: redactSensitiveTextForLog(rawMsg),
    retryable,
    retryAttempt: params.retryAttempt ?? 0,
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    authUid: auth.currentUser?.uid || null,
    emailVerified: auth.currentUser?.emailVerified ?? false,
    timestampIso: new Date().toISOString(),
  };
}

function logAndWrapFirestoreMessagingError(params: {
  operation: string;
  operationType: OperationType;
  documentPath: string;
  error: unknown;
  conversationType?: ConversationType;
  rulePath?: string;
  retryAttempt?: number;
}): Error {
  const record = buildStructuredMessagingErrorRecord(params);
  console.error('[SURAKSHA Messaging] Firestore Operation Error', record);
  return new Error(
    JSON.stringify({
      error: record.errorMessage,
      code: record.errorCode,
      operationType: record.operationType,
      path: record.documentPath,
      retryable: record.retryable,
    })
  );
}

// ---------------------------------------------------------------------------
// 0. REAL-TIME NETWORK CONNECTIVITY & PERSISTENT OUTBOX HELPERS
// ---------------------------------------------------------------------------

export async function probeFirestoreReachability(
  rawSchoolCode?: string
): Promise<NetworkConnectivityStatus> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'OFFLINE';
  }
  try {
    const cleanCode =
      rawSchoolCode && isValidSchoolCodeFormat(normalizeSchoolCode(rawSchoolCode))
        ? normalizeSchoolCode(rawSchoolCode)
        : null;
    const probeRef = cleanCode
      ? doc(db, 'schools', cleanCode)
      : doc(db, 'test', 'connection');
    await getDocFromServer(probeRef);
    return 'ONLINE';
  } catch (error) {
    const code = extractFirestoreErrorCode(error);
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (
      code.includes('unavailable') ||
      code.includes('deadline-exceeded') ||
      code.includes('network') ||
      msg.includes('client is offline') ||
      msg.includes('network') ||
      msg.includes('failed to fetch')
    ) {
      return 'OFFLINE';
    }
    // Permission denied or not-found still confirms active server round-trip
    return 'ONLINE';
  }
}

export function subscribeNetworkConnectivity(
  rawSchoolCode: string,
  onChange: (status: NetworkConnectivityStatus) => void
): Unsubscribe {
  let active = true;
  let currentStatus: NetworkConnectivityStatus =
    typeof navigator !== 'undefined' && navigator.onLine === false ? 'OFFLINE' : 'ONLINE';
  onChange(currentStatus);

  const publish = (next: NetworkConnectivityStatus) => {
    if (!active) return;
    if (currentStatus !== next) {
      currentStatus = next;
      onChange(next);
    }
  };

  const verifyReachability = async () => {
    if (!active) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      publish('OFFLINE');
      return;
    }
    if (currentStatus === 'OFFLINE') {
      publish('RECONNECTING');
    }
    const reached = await probeFirestoreReachability(rawSchoolCode);
    publish(reached);
  };

  const handleOnline = () => {
    publish('RECONNECTING');
    void verifyReachability();
  };
  const handleOffline = () => {
    publish('OFFLINE');
  };
  const handleVisibility = () => {
    if (typeof document !== 'undefined' && !document.hidden) {
      void verifyReachability();
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibility);
  }

  void verifyReachability();

  const timer =
    typeof window !== 'undefined'
      ? window.setInterval(() => {
          if (currentStatus !== 'ONLINE') {
            void verifyReachability();
          }
        }, 10000)
      : null;

  return () => {
    active = false;
    if (timer !== null && typeof window !== 'undefined') {
      window.clearInterval(timer);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibility);
    }
  };
}

function outboxStorageKey(schoolCode: string, uid: string): string {
  return `suraksha_msg_outbox_v1_${schoolCode}_${uid}`;
}

export function loadMessageOutbox(
  rawSchoolCode: string,
  uid: string
): OutboxQueuedMessage[] {
  if (typeof window === 'undefined' || !window.localStorage || !rawSchoolCode || !uid) {
    return [];
  }
  try {
    const schoolCode = normalizeSchoolCode(rawSchoolCode);
    const raw = window.localStorage.getItem(outboxStorageKey(schoolCode, uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as OutboxQueuedMessage[];
    if (!Array.isArray(parsed)) return [];
    // Any in-flight SENDING entries left over from a prior tab session become FAILED/retryable
    return parsed
      .filter((item) => item && typeof item.clientRequestId === 'string' && item.schoolCode === schoolCode)
      .slice(-25)
      .map((item) =>
        item.status === 'SENDING'
          ? {
              ...item,
              status: 'FAILED',
              retryable: true,
              lastError:
                item.lastError ||
                'Transmission interrupted before Firestore confirmation. Ready to retry safely.',
            }
          : item
      );
  } catch {
    return [];
  }
}

export function saveMessageOutbox(
  rawSchoolCode: string,
  uid: string,
  items: OutboxQueuedMessage[]
): void {
  if (typeof window === 'undefined' || !window.localStorage || !rawSchoolCode || !uid) {
    return;
  }
  try {
    const schoolCode = normalizeSchoolCode(rawSchoolCode);
    const trimmed = items.slice(-25);
    if (trimmed.length === 0) {
      window.localStorage.removeItem(outboxStorageKey(schoolCode, uid));
    } else {
      window.localStorage.setItem(outboxStorageKey(schoolCode, uid), JSON.stringify(trimmed));
    }
  } catch {
    // Ignore storage quota / private mode failures gracefully
  }
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'object' && val !== null && 'toMillis' in val) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function toNullableMillis(val: unknown): number | null {
  if (val === undefined || val === null) return null;
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'object' && val !== null && 'toMillis' in val) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return null;
}

function assertCleanSchoolCode(rawCode: string): string {
  const code = normalizeSchoolCode(rawCode);
  if (!isValidSchoolCodeFormat(code)) {
    throw new Error('Invalid verified school code.');
  }
  return code;
}

function clamp(text: string, maxLen: number, fallback = ''): string {
  const clean = text.trim();
  if (!clean) return fallback.slice(0, maxLen);
  return clean.slice(0, maxLen);
}

function clampWithMin(
  text: string,
  minLen: number,
  maxLen: number,
  fallback: string
): string {
  const clean = text.trim();
  if (clean.length < minLen) return fallback.slice(0, maxLen);
  return clean.slice(0, maxLen);
}

// ---------------------------------------------------------------------------
// 1. REAL PRESENCE & INSTITUTION DIRECTORY (NO FAKE ONLINE STATUS)
// ---------------------------------------------------------------------------

export async function upsertOwnSchoolPresence(params: {
  schoolCode: string;
  fullName: string;
  role: 'CHAIRMAN' | 'TEACHER';
  designation: string;
  assignedLocation?: string;
  online: boolean;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;

  const schoolCode = assertCleanSchoolCode(params.schoolCode);
  const path = `schools/${schoolCode}/presence/${user.uid}`;
  const payload: Record<string, unknown> = {
    uid: user.uid,
    schoolCode,
    fullName: clampWithMin(
      params.fullName || user.displayName || 'SURAKSHA Member',
      2,
      100,
      'SURAKSHA Member'
    ),
    role: params.role,
    designation: clamp(params.designation || params.role, 120, params.role),
    online: Boolean(params.online),
    lastActiveAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.assignedLocation?.trim()) {
    payload.assignedLocation = clamp(params.assignedLocation, 140);
  }

  try {
    await setDoc(doc(db, 'schools', schoolCode, 'presence', user.uid), payload);
  } catch (error) {
    throw logAndWrapFirestoreMessagingError({
      operation: 'upsertOwnSchoolPresence',
      operationType: OperationType.WRITE,
      documentPath: path,
      error,
    });
  }
}

export function subscribeSchoolPresence(
  rawSchoolCode: string,
  onUpdate: (entries: Record<string, SchoolPresenceEntry>) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const schoolCode = assertCleanSchoolCode(rawSchoolCode);
  const path = `schools/${schoolCode}/presence`;
  const q = query(collection(db, 'schools', schoolCode, 'presence'), where('schoolCode', '==', schoolCode));

  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, SchoolPresenceEntry> = {};
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const uid = String(d.uid);
        map[uid] = {
          uid,
          schoolCode: String(d.schoolCode),
          fullName: String(d.fullName),
          role: d.role === 'CHAIRMAN' ? 'CHAIRMAN' : 'TEACHER',
          designation: String(d.designation || 'Faculty'),
          assignedLocation: d.assignedLocation ? String(d.assignedLocation) : undefined,
          online: Boolean(d.online),
          lastActiveAtMs: toMillis(d.lastActiveAt),
          updatedAtMs: toMillis(d.updatedAt),
        };
      });
      onUpdate(map);
    },
    (err) => {
      onError(
        logAndWrapFirestoreMessagingError({
          operation: 'subscribeSchoolPresence',
          operationType: OperationType.LIST,
          documentPath: path,
          error: err,
        })
      );
    }
  );
}

// ---------------------------------------------------------------------------
// 2. CONVERSATIONS (1-TO-1 DIRECT, GROUP CHANNELS, BROADCAST CHANNELS)
// ---------------------------------------------------------------------------

const VALID_CHANNEL_CATEGORIES: ChannelCategory[] = [
  'COMMAND',
  'ALL_STAFF',
  'CLASS_GROUP',
  'FLOOR_MARSHALS',
  'MEDICAL',
  'SECURITY',
  'BROADCAST',
  'DIRECT',
];

export function mapConversationDoc(
  docId: string,
  d: Record<string, unknown>
): SchoolConversation {
  const convType = String(d.conversationType || 'GROUP');
  const conversationType: ConversationType =
    convType === 'DIRECT' || convType === 'BROADCAST' ? convType : 'GROUP';
  const rawPriority = String(d.lastMessagePriority || 'NORMAL');
  const lastMessagePriority: MessagingPriority =
    rawPriority === 'CRITICAL' ||
    rawPriority === 'HIGH' ||
    rawPriority === 'SAFETY_CONFIRMATION'
      ? rawPriority
      : 'NORMAL';

  const rawCategory = d.channelCategory ? String(d.channelCategory) : undefined;
  const channelCategory = VALID_CHANNEL_CATEGORIES.includes(rawCategory as ChannelCategory)
    ? (rawCategory as ChannelCategory)
    : undefined;

  const resolvedId = docId.trim() || String(d.conversationId || '');

  const base: SchoolConversation = {
    conversationId: resolvedId,
    schoolCode: String(d.schoolCode || ''),
    conversationType,
    channelCategory,
    title: String(d.title || 'School Channel'),
    description: d.description ? String(d.description) : undefined,
    createdByUid: String(d.createdByUid || ''),
    createdByName: String(d.createdByName || 'Member'),
    participantUids: Array.isArray(d.participantUids) ? d.participantUids.map(String) : [],
    lastMessageText: d.lastMessageText ? String(d.lastMessageText) : undefined,
    lastMessagePriority,
    lastSenderUid: d.lastSenderUid ? String(d.lastSenderUid) : undefined,
    lastSenderName: d.lastSenderName ? String(d.lastSenderName) : undefined,
    lastMessageAtMs: toMillis(d.lastMessageAt),
    createdAtMs: toMillis(d.createdAt),
    updatedAtMs: toMillis(d.updatedAt),
  };

  if (!base.channelCategory) {
    base.channelCategory = inferChannelCategory(base);
  }
  return base;
}

export function subscribeSchoolConversations(
  rawSchoolCode: string,
  uid: string,
  role: 'CHAIRMAN' | 'TEACHER',
  onUpdate: (conversations: SchoolConversation[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const schoolCode = assertCleanSchoolCode(rawSchoolCode);
  const path = `schools/${schoolCode}/conversations`;

  const q =
    role === 'CHAIRMAN'
      ? query(
          collection(db, 'schools', schoolCode, 'conversations'),
          where('schoolCode', '==', schoolCode)
        )
      : query(
          collection(db, 'schools', schoolCode, 'conversations'),
          where('schoolCode', '==', schoolCode),
          where('participantUids', 'array-contains', uid)
        );

  return onSnapshot(
    q,
    (snap) => {
      const items: SchoolConversation[] = [];
      snap.forEach((docSnap) => {
        const mapped = mapConversationDoc(docSnap.id, docSnap.data());
        // Preserve 1-to-1 DIRECT privacy and prevent Chairman from composing inside third-party DMs
        if (mapped.conversationType === 'DIRECT' && !mapped.participantUids.includes(uid)) {
          return;
        }
        items.push(mapped);
      });
      items.sort((a, b) => b.lastMessageAtMs - a.lastMessageAtMs);
      onUpdate(items);
    },
    (err) => {
      onError(
        logAndWrapFirestoreMessagingError({
          operation: 'subscribeSchoolConversations',
          operationType: OperationType.LIST,
          documentPath: path,
          error: err,
        })
      );
    }
  );
}

export async function ensureSchoolDefaultChannelsForChairman(params: {
  schoolCode: string;
  schoolName: string;
  chairmanUid: string;
  chairmanName: string;
  approvedTeacherUids: string[];
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.uid !== params.chairmanUid || !user.emailVerified) {
    throw new Error('Only the verified institution Chairman can initialize school channels.');
  }
  const schoolCode = assertCleanSchoolCode(params.schoolCode);
  const cleanParticipantUids = Array.from(
    new Set([params.chairmanUid, ...params.approvedTeacherUids.filter(Boolean)])
  ).slice(0, 250);

  const defaults: Array<{
    conversationId: string;
    conversationType: ConversationType;
    channelCategory: ChannelCategory;
    title: string;
    description: string;
  }> = [
    {
      conversationId: 'grp_emergency_command',
      conversationType: 'GROUP',
      channelCategory: 'COMMAND',
      title: 'Emergency Response Command',
      description: 'Central disaster command, rapid incident escalation, and sector coordination',
    },
    {
      conversationId: 'grp_all_teachers',
      conversationType: 'GROUP',
      channelCategory: 'ALL_STAFF',
      title: 'Chairman & All Teachers',
      description: `Official institutional coordination channel for ${params.schoolName} (${schoolCode})`,
    },
    {
      conversationId: 'grp_class_evacuation',
      conversationType: 'GROUP',
      channelCategory: 'CLASS_GROUP',
      title: 'Class-wise Evacuation Groups',
      description: 'Classroom teacher evacuation check-ins, line movement, and student headcounts',
    },
    {
      conversationId: 'grp_floor_marshals',
      conversationType: 'GROUP',
      channelCategory: 'FLOOR_MARSHALS',
      title: 'Floor Marshals & Search Team',
      description: 'Corridor sweep status, blocked stairwell alerts, and room clearance confirmation',
    },
    {
      conversationId: 'grp_medical_response',
      conversationType: 'GROUP',
      channelCategory: 'MEDICAL',
      title: 'Medical Response Team',
      description: 'First-aid triage, injured person reporting, and ambulance gate handoff',
    },
    {
      conversationId: 'grp_security_team',
      conversationType: 'GROUP',
      channelCategory: 'SECURITY',
      title: 'Security Team',
      description: 'Perimeter gate lock/unlock, emergency vehicle access, and crowd safety',
    },
    {
      conversationId: 'brd_school_emergency',
      conversationType: 'BROADCAST',
      channelCategory: 'BROADCAST',
      title: 'Broadcast Channels',
      description: 'Official Chairman critical, high, general, and safety confirmation advisories',
    },
  ];

  const existingById = new Map<string, SchoolConversation>();
  try {
    const listSnap = await getDocs(
      query(
        collection(db, 'schools', schoolCode, 'conversations'),
        where('schoolCode', '==', schoolCode)
      )
    );
    listSnap.forEach((docSnap) => {
      const mapped = mapConversationDoc(docSnap.id, docSnap.data());
      existingById.set(mapped.conversationId, mapped);
    });
  } catch (error) {
    throw logAndWrapFirestoreMessagingError({
      operation: 'ensureSchoolDefaultChannelsForChairman.list',
      operationType: OperationType.LIST,
      documentPath: `schools/${schoolCode}/conversations`,
      error,
    });
  }

  const safeChairmanName = clampWithMin(
    params.chairmanName || user.displayName || 'Chairman',
    2,
    120,
    'Chairman'
  );

  for (const ch of defaults) {
    const convRef = doc(db, 'schools', schoolCode, 'conversations', ch.conversationId);
    const convPath = `schools/${schoolCode}/conversations/${ch.conversationId}`;
    try {
      const existing = existingById.get(ch.conversationId);
      if (!existing) {
        await setDoc(convRef, {
          conversationId: ch.conversationId,
          schoolCode,
          conversationType: ch.conversationType,
          channelCategory: ch.channelCategory,
          title: clamp(ch.title, 140),
          description: clamp(ch.description, 300),
          createdByUid: user.uid,
          createdByName: safeChairmanName,
          participantUids: cleanParticipantUids,
          lastMessageText: `${ch.title} channel initialized for ${schoolCode}.`,
          lastMessagePriority: 'NORMAL',
          lastMessageAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const existingParticipants = existing.participantUids;
        const hasDifference =
          cleanParticipantUids.length !== existingParticipants.length ||
          cleanParticipantUids.some((id) => !existingParticipants.includes(id));
        if (hasDifference) {
          await updateDoc(convRef, {
            participantUids: cleanParticipantUids,
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch (error) {
      throw logAndWrapFirestoreMessagingError({
        operation: 'ensureSchoolDefaultChannelsForChairman.write',
        operationType: OperationType.WRITE,
        documentPath: convPath,
        conversationType: ch.conversationType,
        error,
      });
    }
  }
}

export async function addApprovedTeacherToDefaultChannels(
  rawSchoolCode: string,
  teacherUid: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || !teacherUid.trim()) return;
  const schoolCode = assertCleanSchoolCode(rawSchoolCode);

  for (const convId of DEFAULT_INSTITUTIONAL_CHANNEL_IDS) {
    const convRef = doc(db, 'schools', schoolCode, 'conversations', convId);
    try {
      const snap = await getDoc(convRef);
      if (!snap.exists()) continue;
      const data = snap.data();
      const participants = Array.isArray(data.participantUids)
        ? data.participantUids.map(String)
        : [];
      if (participants.includes(teacherUid) || participants.length >= 250) continue;
      await updateDoc(convRef, {
        participantUids: arrayUnion(teacherUid),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Best-effort sync; default channels may not be initialized yet until Chairman visits Messaging
    }
  }
}

export async function getOrCreateDirectConversation(params: {
  schoolCode: string;
  peerUid: string;
  peerName: string;
  currentUserName: string;
}): Promise<SchoolConversation> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Verified sign-in required to open a direct chat.');
  }
  const schoolCode = assertCleanSchoolCode(params.schoolCode);
  const conversationId = buildDirectConversationId(user.uid, params.peerUid);
  const path = `schools/${schoolCode}/conversations/${conversationId}`;
  const convRef = doc(db, 'schools', schoolCode, 'conversations', conversationId);

  try {
    const existingSnap = await getDocs(
      query(
        collection(db, 'schools', schoolCode, 'conversations'),
        where('schoolCode', '==', schoolCode),
        where('conversationId', '==', conversationId),
        where('participantUids', 'array-contains', user.uid),
        limit(1)
      )
    );
    if (!existingSnap.empty) {
      const firstDoc = existingSnap.docs[0];
      return mapConversationDoc(firstDoc.id, firstDoc.data());
    }
    const sortedUids = [user.uid, params.peerUid].sort();
    const title = clamp(params.peerName || 'Direct Message', 140, 'Direct Message');
    const description = clamp(
      `Private 1-to-1 channel (${params.currentUserName} ↔ ${params.peerName})`,
      300
    );
    const createdByName = clampWithMin(
      params.currentUserName || user.displayName || 'Member',
      2,
      120,
      'Member'
    );
    await setDoc(convRef, {
      conversationId,
      schoolCode,
      conversationType: 'DIRECT',
      channelCategory: 'DIRECT',
      title,
      description,
      createdByUid: user.uid,
      createdByName,
      participantUids: sortedUids,
      lastMessageAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    return {
      conversationId,
      schoolCode,
      conversationType: 'DIRECT',
      channelCategory: 'DIRECT',
      title,
      description,
      createdByUid: user.uid,
      createdByName,
      participantUids: sortedUids,
      lastMessageAtMs: now,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    throw logAndWrapFirestoreMessagingError({
      operation: 'getOrCreateDirectConversation',
      operationType: OperationType.WRITE,
      documentPath: path,
      conversationType: 'DIRECT',
      error,
    });
  }
}

export async function createGroupConversationForChairman(params: {
  schoolCode: string;
  chairmanName: string;
  title: string;
  description: string;
  participantUids: string[];
  conversationType?: 'GROUP' | 'BROADCAST';
  channelCategory?: ChannelCategory;
}): Promise<SchoolConversation> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Verified Chairman authentication required.');
  }
  const schoolCode = assertCleanSchoolCode(params.schoolCode);
  const conversationId = generateClientRequestId(
    params.conversationType === 'BROADCAST' ? 'brd' : 'grp'
  );
  const path = `schools/${schoolCode}/conversations/${conversationId}`;
  const cleanParticipants = Array.from(new Set([user.uid, ...params.participantUids])).slice(0, 250);
  const convType: ConversationType =
    params.conversationType === 'BROADCAST' ? 'BROADCAST' : 'GROUP';
  const category: ChannelCategory =
    params.channelCategory || (convType === 'BROADCAST' ? 'BROADCAST' : 'COMMAND');

  try {
    const safeChairmanName = clampWithMin(
      params.chairmanName || user.displayName || 'Chairman',
      2,
      120,
      'Chairman'
    );
    await setDoc(doc(db, 'schools', schoolCode, 'conversations', conversationId), {
      conversationId,
      schoolCode,
      conversationType: convType,
      channelCategory: category,
      title: clamp(params.title, 140, 'Faculty Coordination Group'),
      description: clamp(params.description || 'School coordination channel', 300),
      createdByUid: user.uid,
      createdByName: safeChairmanName,
      participantUids: cleanParticipants,
      lastMessageText: 'Channel created.',
      lastMessagePriority: 'NORMAL',
      lastMessageAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    return {
      conversationId,
      schoolCode,
      conversationType: convType,
      channelCategory: category,
      title: clamp(params.title, 140, 'Faculty Coordination Group'),
      description: clamp(params.description || 'School coordination channel', 300),
      createdByUid: user.uid,
      createdByName: safeChairmanName,
      participantUids: cleanParticipants,
      lastMessageText: 'Channel created.',
      lastMessagePriority: 'NORMAL',
      lastMessageAtMs: now,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    throw logAndWrapFirestoreMessagingError({
      operation: 'createGroupConversationForChairman',
      operationType: OperationType.WRITE,
      documentPath: path,
      conversationType: convType,
      error,
    });
  }
}

// ---------------------------------------------------------------------------
// 3. MESSAGES, PAGINATION & DUPLICATE-SAFE SENDING
// ---------------------------------------------------------------------------

const VALID_KINDS: MessagingMessageKind[] = [
  'CHAT',
  'EMERGENCY_BROADCAST',
  'SAFETY_UPDATE',
  'LOCATION_SHARE',
  'INCIDENT_REPORT',
  'STUDENT_HEADCOUNT',
];

const VALID_PRIORITIES: MessagingPriority[] = [
  'CRITICAL',
  'HIGH',
  'NORMAL',
  'SAFETY_CONFIRMATION',
];

const VALID_CATEGORIES: EmergencyBroadcastCategoryTag[] = [
  'FIRE',
  'FLOOD',
  'EARTHQUAKE',
  'CYCLONE',
  'EVACUATION',
  'MEDICAL',
  'SECURITY',
  'SAFETY_CONFIRMATION',
  'GENERAL',
];

const VALID_INCIDENT_TYPES: IncidentHazardType[] = [
  'FIRE',
  'FLOODING',
  'EARTHQUAKE_DAMAGE',
  'BLOCKED_ROUTE',
  'INJURED_PERSONS',
  'OTHER_HAZARD',
];

function mapMessageDoc(
  d: Record<string, unknown>,
  pendingWrite = false
): SchoolMessage {
  const rawKind = String(d.kind || 'CHAT');
  const kind: MessagingMessageKind = VALID_KINDS.includes(rawKind as MessagingMessageKind)
    ? (rawKind as MessagingMessageKind)
    : 'CHAT';

  const rawPrio = String(d.priority || 'NORMAL');
  const priority: MessagingPriority = VALID_PRIORITIES.includes(rawPrio as MessagingPriority)
    ? (rawPrio as MessagingPriority)
    : 'NORMAL';

  const rawCat = d.category ? String(d.category) : undefined;
  const category = VALID_CATEGORIES.includes(rawCat as EmergencyBroadcastCategoryTag)
    ? (rawCat as EmergencyBroadcastCategoryTag)
    : undefined;

  const rawIncident = d.incidentType ? String(d.incidentType) : undefined;
  const incidentType = VALID_INCIDENT_TYPES.includes(rawIncident as IncidentHazardType)
    ? (rawIncident as IncidentHazardType)
    : undefined;

  return {
    messageId: String(d.messageId),
    conversationId: String(d.conversationId),
    schoolCode: String(d.schoolCode),
    senderUid: String(d.senderUid || ''),
    senderName: String(d.senderName || 'Member'),
    senderRole: d.senderRole === 'CHAIRMAN' ? 'CHAIRMAN' : 'TEACHER',
    text: String(d.text ?? ''),
    kind,
    priority,
    requiresAck: Boolean(d.requiresAck),
    category,
    locationTag: d.locationTag ? String(d.locationTag) : undefined,
    affectedBuilding: d.affectedBuilding ? String(d.affectedBuilding) : undefined,
    affectedFloor: d.affectedFloor ? String(d.affectedFloor) : undefined,
    assemblyPoint: d.assemblyPoint ? String(d.assemblyPoint) : undefined,
    targetScopeLabel: d.targetScopeLabel ? String(d.targetScopeLabel) : undefined,
    lat: typeof d.lat === 'number' ? d.lat : undefined,
    lng: typeof d.lng === 'number' ? d.lng : undefined,
    accuracyMeters: typeof d.accuracyMeters === 'number' ? d.accuracyMeters : undefined,
    locationCapturedAtMs:
      typeof d.locationCapturedAtMs === 'number' ? d.locationCapturedAtMs : undefined,
    incidentType,
    attachmentName: d.attachmentName ? String(d.attachmentName) : undefined,
    attachmentMimeType: d.attachmentMimeType ? String(d.attachmentMimeType) : undefined,
    attachmentSizeBytes:
      typeof d.attachmentSizeBytes === 'number' ? d.attachmentSizeBytes : undefined,
    attachmentDataUrl: d.attachmentDataUrl ? String(d.attachmentDataUrl) : undefined,
    headcountTotal: typeof d.headcountTotal === 'number' ? d.headcountTotal : undefined,
    headcountEvacuated:
      typeof d.headcountEvacuated === 'number' ? d.headcountEvacuated : undefined,
    headcountMissing: typeof d.headcountMissing === 'number' ? d.headcountMissing : undefined,
    headcountNeedsAssistance:
      typeof d.headcountNeedsAssistance === 'number' ? d.headcountNeedsAssistance : undefined,
    targetUids: Array.isArray(d.targetUids) ? d.targetUids.map(String) : [],
    clientRequestId: String(d.clientRequestId),
    createdAtMs: toMillis(d.createdAt),
    pendingWrite,
  };
}

export function subscribeConversationMessages(
  rawSchoolCode: string,
  conversationId: string,
  limitCount: number,
  onUpdate: (messages: SchoolMessage[], hasMore: boolean) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const schoolCode = assertCleanSchoolCode(rawSchoolCode);
  const path = `schools/${schoolCode}/conversations/${conversationId}/messages`;

  let activeUnsub: Unsubscribe | null = null;
  let cancelled = false;

  const attachQuery = (ordered: boolean) => {
    if (activeUnsub) {
      activeUnsub();
      activeUnsub = null;
    }
    const colRef = collection(db, 'schools', schoolCode, 'conversations', conversationId, 'messages');
    const q = ordered
      ? query(
          colRef,
          where('schoolCode', '==', schoolCode),
          where('conversationId', '==', conversationId),
          orderBy('createdAt', 'desc'),
          limit(limitCount)
        )
      : query(
          colRef,
          where('schoolCode', '==', schoolCode),
          where('conversationId', '==', conversationId),
          limit(limitCount)
        );

    activeUnsub = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snap) => {
        if (cancelled) return;
        const rows: SchoolMessage[] = [];
        snap.forEach((docSnap) => {
          rows.push(
            mapMessageDoc(docSnap.data(), docSnap.metadata.hasPendingWrites)
          );
        });
        rows.sort((a, b) => a.createdAtMs - b.createdAtMs);
        onUpdate(rows, snap.size >= limitCount);
      },
      (err) => {
        if (cancelled) return;
        if (ordered && isFirestoreMissingIndex(err)) {
          attachQuery(false);
          return;
        }
        onError(
          logAndWrapFirestoreMessagingError({
            operation: 'subscribeConversationMessages',
            operationType: OperationType.LIST,
            documentPath: path,
            error: err,
          })
        );
      }
    );
  };

  attachQuery(true);

  return () => {
    cancelled = true;
    if (activeUnsub) activeUnsub();
  };
}

export async function loadOlderConversationMessages(params: {
  schoolCode: string;
  conversationId: string;
  oldestCreatedAtMs: number;
  pageSize?: number;
}): Promise<SchoolMessage[]> {
  const schoolCode = assertCleanSchoolCode(params.schoolCode);
  const pageSize = params.pageSize || 40;
  const path = `schools/${schoolCode}/conversations/${params.conversationId}/messages`;
  const colRef = collection(
    db,
    'schools',
    schoolCode,
    'conversations',
    params.conversationId,
    'messages'
  );

  try {
    const q = query(
      colRef,
      where('schoolCode', '==', schoolCode),
      where('conversationId', '==', params.conversationId),
      orderBy('createdAt', 'desc'),
      startAfter(Timestamp.fromMillis(params.oldestCreatedAtMs)),
      limit(pageSize)
    );
    const snap = await getDocs(q);
    const rows: SchoolMessage[] = [];
    snap.forEach((d) => rows.push(mapMessageDoc(d.data())));
    rows.sort((a, b) => a.createdAtMs - b.createdAtMs);
    return rows;
  } catch (err) {
    if (isFirestoreMissingIndex(err)) {
      return [];
    }
    throw logAndWrapFirestoreMessagingError({
      operation: 'loadOlderConversationMessages',
      operationType: OperationType.LIST,
      documentPath: path,
      error: err,
    });
  }
}

export interface SendMessageInput {
  schoolCode: string;
  conversation: SchoolConversation;
  senderName: string;
  senderRole: 'CHAIRMAN' | 'TEACHER';
  text: string;
  kind?: MessagingMessageKind;
  priority?: MessagingPriority;
  requiresAck?: boolean;
  category?: EmergencyBroadcastCategoryTag;
  locationTag?: string;
  affectedBuilding?: string;
  affectedFloor?: string;
  assemblyPoint?: string;
  targetScopeLabel?: string;
  lat?: number;
  lng?: number;
  accuracyMeters?: number;
  locationCapturedAtMs?: number;
  incidentType?: IncidentHazardType;
  attachmentName?: string;
  attachmentMimeType?: string;
  attachmentSizeBytes?: number;
  attachmentDataUrl?: string;
  headcountTotal?: number;
  headcountEvacuated?: number;
  headcountMissing?: number;
  headcountNeedsAssistance?: number;
  customTargetUids?: string[];
  clientRequestId?: string;
  isRetry?: boolean;
  retryAttempt?: number;
}

export interface TemporaryMessageFieldSnapshot {
  field: string;
  jsType: string;
  firestoreHint: string;
  lengthOrSize: number | null;
  safeValuePreview: unknown;
}

const DIAGNOSTIC_GPS_KEYS = new Set(['lat', 'lng', 'accuracyMeters', 'locationCapturedAtMs']);
const DIAGNOSTIC_LOCATION_KEYS = new Set([
  'locationTag',
  'affectedBuilding',
  'affectedFloor',
  'assemblyPoint',
  'targetScopeLabel',
]);
const DIAGNOSTIC_STUDENT_OR_CONTENT_KEYS = new Set([
  'text',
  'headcountTotal',
  'headcountEvacuated',
  'headcountMissing',
  'headcountNeedsAssistance',
]);
const DIAGNOSTIC_ATTACHMENT_KEYS = new Set([
  'attachmentName',
  'attachmentMimeType',
  'attachmentSizeBytes',
  'attachmentDataUrl',
]);

function summarizeDiagnosticFieldValue(
  field: string,
  val: unknown
): Omit<TemporaryMessageFieldSnapshot, 'field'> {
  if (val === undefined) {
    return {
      jsType: 'undefined',
      firestoreHint: 'invalid(undefined)',
      lengthOrSize: null,
      safeValuePreview: undefined,
    };
  }
  if (val === null) {
    return { jsType: 'null', firestoreHint: 'null', lengthOrSize: null, safeValuePreview: null };
  }
  if (DIAGNOSTIC_GPS_KEYS.has(field)) {
    return {
      jsType: typeof val,
      firestoreHint: 'redacted_gps',
      lengthOrSize: null,
      safeValuePreview: '[REDACTED_GPS]',
    };
  }
  if (DIAGNOSTIC_LOCATION_KEYS.has(field)) {
    return {
      jsType: typeof val,
      firestoreHint: 'redacted_location',
      lengthOrSize: typeof val === 'string' ? val.length : null,
      safeValuePreview: '[REDACTED_LOCATION]',
    };
  }
  if (DIAGNOSTIC_STUDENT_OR_CONTENT_KEYS.has(field)) {
    return {
      jsType: typeof val,
      firestoreHint: 'redacted_student_or_text',
      lengthOrSize: typeof val === 'string' ? val.length : null,
      safeValuePreview:
        typeof val === 'string' ? `[REDACTED_TEXT len=${val.length}]` : '[REDACTED_STUDENT_INFO]',
    };
  }
  if (DIAGNOSTIC_ATTACHMENT_KEYS.has(field)) {
    return {
      jsType: typeof val,
      firestoreHint: 'redacted_attachment',
      lengthOrSize: typeof val === 'string' ? val.length : null,
      safeValuePreview: '[REDACTED_ATTACHMENT]',
    };
  }
  if (typeof val === 'string') {
    return {
      jsType: 'string',
      firestoreHint: 'string',
      lengthOrSize: val.length,
      safeValuePreview: redactSensitiveTextForLog(val),
    };
  }
  if (typeof val === 'number') {
    return {
      jsType: 'number',
      firestoreHint: Number.isInteger(val) ? 'int' : 'float/number',
      lengthOrSize: null,
      safeValuePreview: val,
    };
  }
  if (typeof val === 'boolean') {
    return { jsType: 'boolean', firestoreHint: 'bool', lengthOrSize: null, safeValuePreview: val };
  }
  if (Array.isArray(val)) {
    return {
      jsType: 'array',
      firestoreHint: `list(size=${val.length})`,
      lengthOrSize: val.length,
      safeValuePreview: val.map((v) =>
        typeof v === 'string' ? redactSensitiveTextForLog(v) : v
      ),
    };
  }
  const objDesc =
    typeof val === 'object' && '_methodName' in val
      ? String((val as { _methodName?: unknown })._methodName)
      : 'object';
  return {
    jsType: 'object',
    firestoreHint:
      objDesc === 'serverTimestamp' ? 'timestamp(serverTimestamp -> request.time)' : objDesc,
    lengthOrSize: null,
    safeValuePreview: objDesc,
  };
}

/**
 * DEVELOPMENT-ONLY DIAGNOSTIC: Summarizes and logs redacted message payload fields
 * prior to Firestore write. Strictly gated on `import.meta.env.DEV` and redacts GPS,
 * student headcounts/info, emails, tokens, and sensitive attachments.
 */
export function logTemporaryMessageFieldsBeforeWrite(
  msgPath: string,
  payload: Record<string, unknown>,
  schemaCheck: { valid: boolean; failedChecks: string[] },
  conversationType: ConversationType = 'GROUP',
  devOverride?: boolean
): TemporaryMessageFieldSnapshot[] {
  const fields: TemporaryMessageFieldSnapshot[] = Object.entries(payload).map(([field, val]) => ({
    field,
    ...summarizeDiagnosticFieldValue(field, val),
  }));

  if (!isDevDiagnosticsEnabled(devOverride)) {
    return fields;
  }

  const structuredFields = fields.reduce<
    Record<string, Omit<TemporaryMessageFieldSnapshot, 'field'>>
  >((acc, item) => {
    acc[item.field] = {
      jsType: item.jsType,
      firestoreHint: item.firestoreHint,
      lengthOrSize: item.lengthOrSize,
      safeValuePreview: item.safeValuePreview,
    };
    return acc;
  }, {});

  const safeFullPayload = redactSensitiveFieldsForLog(payload);

  if (conversationType === 'GROUP') {
    console.log(
      `[SURAKSHA Group Messaging][DEV] Redacted Outgoing Message Object -> ${msgPath}`,
      safeFullPayload
    );
  }

  console.log('[SURAKSHA Messaging][DEV] Structured Pre-Write Message Payload Log', {
    writeMethod: 'setDoc',
    conversationType,
    isGroupConversation: conversationType === 'GROUP',
    documentPath: msgPath,
    rulePath:
      '/databases/{database}/documents/schools/{schoolCode}/conversations/{conversationId}/messages/{messageId} (allow create)',
    keyCount: fields.length,
    schemaValid: schemaCheck.valid,
    schemaFailedChecks: schemaCheck.failedChecks,
    redactedPayload: safeFullPayload,
    fields: structuredFields,
  });

  return fields;
}

/**
 * DEVELOPMENT-ONLY DIAGNOSTIC: Evaluates live school/member/conversation rule prerequisites
 * without exposing PII, emails, tokens, GPS coordinates, or message contents when a write rejects.
 */
async function logTemporaryRejectedRulePath(
  error: unknown,
  ctx: {
    schoolCode: string;
    conversationId: string;
    messageId: string;
    docPath: string;
    rulePath: string;
    authUid: string;
    emailVerified: boolean;
    payload: Record<string, unknown>;
    schemaCheck: { valid: boolean; failedChecks: string[] };
  }
): Promise<void> {
  if (!isDevDiagnosticsEnabled()) return;

  const errCode = extractFirestoreErrorCode(error);
  const errMessage = redactSensitiveTextForLog(
    error instanceof Error ? error.message : String(error)
  );

  const conditionReport: Record<string, unknown> = {
    '1_isVerifiedUser': ctx.emailVerified,
    '2_isValidConversationMessage': ctx.schemaCheck,
    '3_senderUidMatchesAuth': ctx.payload.senderUid === ctx.authUid,
    '4_createdAtIsServerTimestamp':
      typeof ctx.payload.createdAt === 'object' &&
      ctx.payload.createdAt !== null &&
      '_methodName' in ctx.payload.createdAt &&
      String((ctx.payload.createdAt as { _methodName?: unknown })._methodName) ===
        'serverTimestamp',
  };

  try {
    const [schoolSnap, memberSnap, convSnap] = await Promise.all([
      getDocFromServer(doc(db, 'schools', ctx.schoolCode)).catch(() => null),
      getDocFromServer(doc(db, 'schools', ctx.schoolCode, 'members', ctx.authUid)).catch(
        () => null
      ),
      getDocFromServer(
        doc(db, 'schools', ctx.schoolCode, 'conversations', ctx.conversationId)
      ).catch(() => null),
    ]);

    const sd = schoolSnap?.exists() ? schoolSnap.data() : null;
    const md = memberSnap?.exists() ? memberSnap.data() : null;
    const cd = convSnap?.exists() ? convSnap.data() : null;
    const participantUids = Array.isArray(cd?.participantUids) ? cd.participantUids.map(String) : [];

    conditionReport['5_schoolDocExists'] = Boolean(sd);
    conditionReport['5a_schoolCodeMatches'] = sd ? String(sd.schoolCode) === ctx.schoolCode : false;
    conditionReport['5b_schoolChairmanUidMatchesAuth'] = sd
      ? String(sd.chairmanUid) === ctx.authUid
      : false;

    conditionReport['6_memberDocExists'] = Boolean(md);
    conditionReport['6a_memberUidMatchesAuth'] = md ? String(md.uid) === ctx.authUid : false;
    conditionReport['6b_memberSchoolCodeMatches'] = md
      ? String(md.schoolCode) === ctx.schoolCode
      : false;
    conditionReport['6c_memberStatusIsAPPROVED'] = md ? String(md.status) === 'APPROVED' : false;
    conditionReport['6d_memberRole'] = md ? String(md.role) : null;
    conditionReport['6e_payloadSenderRoleMatchesMemberRole'] = md
      ? String(ctx.payload.senderRole) === String(md.role)
      : false;

    conditionReport['7_conversationDocExists'] = Boolean(cd);
    conditionReport['7a_conversationType'] = cd ? String(cd.conversationType || '') : null;
    conditionReport['7b_isConversationParticipant'] = participantUids.includes(ctx.authUid);
    conditionReport['7c_chairmanGroupOrBroadcastAccess'] = Boolean(
      sd &&
        md &&
        String(sd.chairmanUid) === ctx.authUid &&
        String(md.role) === 'CHAIRMAN' &&
        (String(cd?.conversationType || '') === 'GROUP' ||
          String(cd?.conversationType || '') === 'BROADCAST')
    );

    const payloadKind = String(ctx.payload.kind || '');
    const payloadPriority = String(ctx.payload.priority || '');
    const payloadRequiresAck = ctx.payload.requiresAck;
    conditionReport['8_teacherPrivilegeCheck'] =
      md && String(md.role) === 'CHAIRMAN'
        ? 'chairman-exempt'
        : [
            'CHAT',
            'SAFETY_UPDATE',
            'LOCATION_SHARE',
            'INCIDENT_REPORT',
            'STUDENT_HEADCOUNT',
          ].includes(payloadKind) &&
          payloadPriority === 'NORMAL' &&
          payloadRequiresAck === false;
  } catch (diagErr) {
    conditionReport['diagnosticProbeError'] = redactSensitiveTextForLog(
      diagErr instanceof Error ? diagErr.message : String(diagErr)
    );
  }

  console.error('[SURAKSHA Messaging][DEV] Firestore Rule Rejection Evaluation', {
    rejectedDocumentPath: ctx.docPath,
    rejectedRulePath: ctx.rulePath,
    errorCode: errCode,
    errorMessage: errMessage,
    ruleConditionBreakdown: conditionReport,
  });
}

async function awaitWithConnectivityGuard(writePromise: Promise<void>): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const offlineErr = new Error(
      'Network offline — Firestore confirmation unavailable. Message preserved locally for retry.'
    ) as Error & { code?: string };
    offlineErr.code = 'unavailable';
    throw offlineErr;
  }

  await new Promise<void>((resolve, reject) => {
    let settled = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (timeoutId !== null) clearTimeout(timeoutId);
      if (typeof window !== 'undefined') {
        window.removeEventListener('offline', onOffline);
      }
    };

    const fail = (err: Error & { code?: string }) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    const onOffline = () => {
      const err = new Error(
        'Network connection interrupted before Firestore confirmed delivery. Safe to retry with the same message ID.'
      ) as Error & { code?: string };
      err.code = 'unavailable';
      fail(err);
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('offline', onOffline, { once: true });
    }

    timeoutId = setTimeout(() => {
      const err = new Error(
        'Firestore confirmation timed out. Message preserved safely — retry will not create duplicates.'
      ) as Error & { code?: string };
      err.code = 'deadline-exceeded';
      fail(err);
    }, FIRESTORE_SEND_TIMEOUT_MS);

    writePromise.then(
      () => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve();
      },
      (err) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(err);
      }
    );
  });
}

export async function sendConversationMessage(params: SendMessageInput): Promise<string> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Verified Firebase authentication required to send messages.');
  }

  const kind: MessagingMessageKind = params.kind || 'CHAT';
  const priority: MessagingPriority = params.priority || 'NORMAL';
  const validation = validateMessageDraft({
    text: params.text,
    kind,
    priority,
    senderRole: params.senderRole,
  });
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid message.');
  }

  const schoolCode = assertCleanSchoolCode(params.schoolCode);
  const conversationId = params.conversation.conversationId.trim();
  if (!isValidFirestoreDocId(conversationId)) {
    throw new Error(`Invalid conversation ID "${conversationId}".`);
  }
  if (!canComposeInConversation(params.conversation, user.uid)) {
    throw new Error('You are not a participant in this private direct conversation.');
  }

  const clientRequestId = params.clientRequestId || generateClientRequestId('msg');
  const lockKey = `${schoolCode}:${conversationId}:${clientRequestId}`;

  if (inFlightSendKeys.has(lockKey)) {
    throw new Error('Message transmission already in progress.');
  }

  inFlightSendKeys.add(lockKey);
  const convPath = `schools/${schoolCode}/conversations/${conversationId}`;
  const msgPath = `${convPath}/messages/${clientRequestId}`;
  const conversationType = params.conversation.conversationType;
  const retryAttempt = params.retryAttempt ?? 0;

  try {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const offlineErr = new Error(
        'Device is currently offline. Message saved locally and will retry automatically when reconnected.'
      ) as Error & { code?: string };
      offlineErr.code = 'unavailable';
      throw logAndWrapFirestoreMessagingError({
        operation: 'sendConversationMessage.offlineCheck',
        operationType: OperationType.CREATE,
        documentPath: msgPath,
        conversationType,
        retryAttempt,
        error: offlineErr,
      });
    }

    const msgRef = doc(
      db,
      'schools',
      schoolCode,
      'conversations',
      conversationId,
      'messages',
      clientRequestId
    );
    const convRef = doc(db, 'schools', schoolCode, 'conversations', conversationId);

    // Duplicate prevention on retry: since messages allow create and forbid update,
    // check server state first before issuing another create with the same deterministic ID.
    if (params.isRetry) {
      try {
        const existingSnap = await getDocFromServer(msgRef);
        if (existingSnap.exists()) {
          if (isDevDiagnosticsEnabled()) {
            console.log(
              `[SURAKSHA Messaging][DEV] Duplicate prevented on retry: ${msgPath} already confirmed in Firestore.`
            );
          }
          return clientRequestId;
        }
      } catch (probeError) {
        if (isTransientMessagingError(probeError)) {
          throw logAndWrapFirestoreMessagingError({
            operation: 'sendConversationMessage.retryExistenceProbe',
            operationType: OperationType.GET,
            documentPath: msgPath,
            conversationType,
            retryAttempt,
            error: probeError,
          });
        }
        // If doc does not exist or rules return permission-denied on missing doc read, proceed to create
      }
    }

    const rawTargets =
      params.customTargetUids && params.customTargetUids.length > 0
        ? params.customTargetUids
        : params.conversation.participantUids;
    const targetUids = sanitizeTargetUids(rawTargets, user.uid);
    const requiresAck =
      kind === 'EMERGENCY_BROADCAST' &&
      params.senderRole === 'CHAIRMAN' &&
      (params.requiresAck !== undefined ? Boolean(params.requiresAck) : priority !== 'NORMAL');

    const payload: Record<string, unknown> = {
      messageId: clientRequestId,
      conversationId,
      schoolCode,
      senderUid: user.uid,
      senderName: clampWithMin(params.senderName || user.displayName || 'Member', 2, 120, 'Member'),
      senderRole: params.senderRole,
      text: validation.trimmedText,
      kind,
      priority,
      requiresAck,
      targetUids,
      clientRequestId,
      createdAt: serverTimestamp(),
    };
    if (params.category) payload.category = params.category;
    if (params.locationTag?.trim()) payload.locationTag = clamp(params.locationTag, 140);
    if (params.affectedBuilding?.trim()) payload.affectedBuilding = clamp(params.affectedBuilding, 120);
    if (params.affectedFloor?.trim()) payload.affectedFloor = clamp(params.affectedFloor, 80);
    if (params.assemblyPoint?.trim()) payload.assemblyPoint = clamp(params.assemblyPoint, 140);
    if (params.targetScopeLabel?.trim()) payload.targetScopeLabel = clamp(params.targetScopeLabel, 160);
    if (
      typeof params.lat === 'number' &&
      Number.isFinite(params.lat) &&
      params.lat >= -90 &&
      params.lat <= 90
    ) {
      payload.lat = params.lat;
    }
    if (
      typeof params.lng === 'number' &&
      Number.isFinite(params.lng) &&
      params.lng >= -180 &&
      params.lng <= 180
    ) {
      payload.lng = params.lng;
    }
    const safeAccuracy = clampAccuracyMeters(params.accuracyMeters);
    if (safeAccuracy !== undefined) {
      payload.accuracyMeters = safeAccuracy;
    }
    if (
      typeof params.locationCapturedAtMs === 'number' &&
      Number.isFinite(params.locationCapturedAtMs) &&
      params.locationCapturedAtMs >= 0
    ) {
      payload.locationCapturedAtMs = Math.round(params.locationCapturedAtMs);
    }
    if (params.incidentType) payload.incidentType = params.incidentType;
    if (params.attachmentName?.trim()) payload.attachmentName = clamp(params.attachmentName, 160);
    if (params.attachmentMimeType?.trim()) {
      payload.attachmentMimeType = clamp(params.attachmentMimeType, 120);
    }
    if (
      typeof params.attachmentSizeBytes === 'number' &&
      Number.isFinite(params.attachmentSizeBytes) &&
      params.attachmentSizeBytes >= 0
    ) {
      payload.attachmentSizeBytes = Math.min(25000000, Math.round(params.attachmentSizeBytes));
    }
    if (
      params.attachmentDataUrl &&
      params.attachmentDataUrl.startsWith('data:image/') &&
      params.attachmentDataUrl.length <= 135000
    ) {
      payload.attachmentDataUrl = params.attachmentDataUrl;
    }
    if (
      typeof params.headcountTotal === 'number' &&
      Number.isFinite(params.headcountTotal) &&
      params.headcountTotal >= 1
    ) {
      const clampCount = (v: number | undefined) =>
        typeof v === 'number' && Number.isFinite(v) ? Math.min(5000, Math.max(0, Math.round(v))) : 0;
      payload.headcountTotal = Math.min(5000, Math.max(1, Math.round(params.headcountTotal)));
      payload.headcountEvacuated = clampCount(params.headcountEvacuated);
      payload.headcountMissing = clampCount(params.headcountMissing);
      payload.headcountNeedsAssistance = clampCount(params.headcountNeedsAssistance);
    }

    const payloadCheck = validateOutgoingMessagePayload(payload, {
      schoolCode,
      conversationId,
      messageId: clientRequestId,
      authUid: user.uid,
    });
    logTemporaryMessageFieldsBeforeWrite(msgPath, payload, payloadCheck, conversationType);

    if (!payloadCheck.valid) {
      throw new Error(
        `Outgoing message payload failed client schema verification: ${payloadCheck.failedChecks.join('; ')}`
      );
    }

    // Operation 1 (Isolated): Create message document under messages/{messageId}
    try {
      await awaitWithConnectivityGuard(setDoc(msgRef, payload));
    } catch (error) {
      const messageRulePath =
        '/databases/{database}/documents/schools/{schoolCode}/conversations/{conversationId}/messages/{messageId} (allow create)';
      const wrapped = logAndWrapFirestoreMessagingError({
        operation: 'sendConversationMessage.create',
        operationType: OperationType.CREATE,
        documentPath: msgPath,
        rulePath: messageRulePath,
        conversationType,
        retryAttempt,
        error,
      });

      await logTemporaryRejectedRulePath(error, {
        schoolCode,
        conversationId,
        messageId: clientRequestId,
        docPath: msgPath,
        rulePath: messageRulePath,
        authUid: user.uid,
        emailVerified: user.emailVerified,
        payload,
        schemaCheck: payloadCheck,
      });

      throw wrapped;
    }

    // Operation 2 (Isolated): Update conversation preview metadata without rolling back delivered message
    const previewPrefix =
      kind === 'EMERGENCY_BROADCAST'
        ? `[${priority} BROADCAST] `
        : kind === 'INCIDENT_REPORT'
        ? `[INCIDENT: ${params.incidentType || 'HAZARD'}] `
        : kind === 'STUDENT_HEADCOUNT'
        ? `[HEADCOUNT] `
        : kind === 'LOCATION_SHARE'
        ? `[GPS LOCATION] `
        : '';

    try {
      await updateDoc(convRef, {
        lastMessageText: clampWithMin(
          `${previewPrefix}${validation.trimmedText}`,
          1,
          500,
          validation.trimmedText
        ),
        lastMessagePriority: priority,
        lastSenderUid: user.uid,
        lastSenderName: clampWithMin(
          params.senderName || user.displayName || 'Member',
          2,
          120,
          'Member'
        ),
        lastMessageAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      // Structured non-fatal metadata warning; message document itself already committed
      console.warn(
        '[SURAKSHA Messaging] Conversation preview update skipped after message commit',
        buildStructuredMessagingErrorRecord({
          operation: 'sendConversationMessage.updateConversationPreview',
          operationType: OperationType.UPDATE,
          documentPath: convPath,
          rulePath:
            '/databases/{database}/documents/schools/{schoolCode}/conversations/{conversationId} (allow update)',
          conversationType,
          retryAttempt,
          error,
        })
      );
    }

    return clientRequestId;
  } finally {
    inFlightSendKeys.delete(lockKey);
  }
}

// ---------------------------------------------------------------------------
// 4. SEPARATE DELIVERY/READ WATERMARKS & EXPLICIT EMERGENCY ACKNOWLEDGEMENTS
// ---------------------------------------------------------------------------

export async function markConversationReadState(params: {
  schoolCode: string;
  conversationId: string;
  markAsRead: boolean;
  existingReadAtMs?: number | null;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const schoolCode = assertCleanSchoolCode(params.schoolCode);
  const path = `schools/${schoolCode}/conversations/${params.conversationId}/readStates/${user.uid}`;
  const ref = doc(
    db,
    'schools',
    schoolCode,
    'conversations',
    params.conversationId,
    'readStates',
    user.uid
  );

  try {
    if (params.markAsRead) {
      await setDoc(ref, {
        uid: user.uid,
        schoolCode,
        conversationId: params.conversationId,
        lastDeliveredAt: serverTimestamp(),
        lastReadAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    if (params.existingReadAtMs) {
      try {
        await updateDoc(ref, {
          lastDeliveredAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return;
      } catch {
        // Fall through to setDoc if doc didn't exist yet
      }
    }

    await setDoc(ref, {
      uid: user.uid,
      schoolCode,
      conversationId: params.conversationId,
      lastDeliveredAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    throw logAndWrapFirestoreMessagingError({
      operation: 'markConversationReadState',
      operationType: OperationType.WRITE,
      documentPath: path,
      error,
    });
  }
}

export function subscribeConversationReadStates(
  rawSchoolCode: string,
  conversationId: string,
  onUpdate: (statesByUid: Record<string, ConversationReadState>) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const schoolCode = assertCleanSchoolCode(rawSchoolCode);
  const path = `schools/${schoolCode}/conversations/${conversationId}/readStates`;
  const q = query(
    collection(db, 'schools', schoolCode, 'conversations', conversationId, 'readStates'),
    where('schoolCode', '==', schoolCode),
    where('conversationId', '==', conversationId)
  );

  return onSnapshot(
    q,
    (snap) => {
      const result: Record<string, ConversationReadState> = {};
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const uid = String(d.uid);
        result[uid] = {
          uid,
          schoolCode: String(d.schoolCode),
          conversationId: String(d.conversationId),
          lastDeliveredAtMs: toMillis(d.lastDeliveredAt),
          lastReadAtMs: toNullableMillis(d.lastReadAt),
          updatedAtMs: toMillis(d.updatedAt),
        };
      });
      onUpdate(result);
    },
    (err) => {
      onError(
        logAndWrapFirestoreMessagingError({
          operation: 'subscribeConversationReadStates',
          operationType: OperationType.LIST,
          documentPath: path,
          error: err,
        })
      );
    }
  );
}

export function subscribeOwnReadStateForConversation(
  rawSchoolCode: string,
  conversationId: string,
  uid: string,
  onUpdate: (state: ConversationReadState | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const schoolCode = assertCleanSchoolCode(rawSchoolCode);
  const path = `schools/${schoolCode}/conversations/${conversationId}/readStates`;
  const q = query(
    collection(db, 'schools', schoolCode, 'conversations', conversationId, 'readStates'),
    where('schoolCode', '==', schoolCode),
    where('conversationId', '==', conversationId),
    where('uid', '==', uid),
    limit(1)
  );

  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onUpdate(null);
        return;
      }
      const d = snap.docs[0].data();
      onUpdate({
        uid: String(d.uid),
        schoolCode: String(d.schoolCode),
        conversationId: String(d.conversationId),
        lastDeliveredAtMs: toMillis(d.lastDeliveredAt),
        lastReadAtMs: toNullableMillis(d.lastReadAt),
        updatedAtMs: toMillis(d.updatedAt),
      });
    },
    (err) => {
      onError(
        logAndWrapFirestoreMessagingError({
          operation: 'subscribeOwnReadStateForConversation',
          operationType: OperationType.LIST,
          documentPath: path,
          error: err,
        })
      );
    }
  );
}

export async function acknowledgeEmergencyBroadcastMessage(params: {
  schoolCode: string;
  conversationId: string;
  messageId: string;
  teacherName: string;
  note?: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Verified Teacher authentication required to acknowledge broadcasts.');
  }
  const schoolCode = assertCleanSchoolCode(params.schoolCode);
  const path = `schools/${schoolCode}/conversations/${params.conversationId}/messages/${params.messageId}/acknowledgements/${user.uid}`;
  const ackRef = doc(
    db,
    'schools',
    schoolCode,
    'conversations',
    params.conversationId,
    'messages',
    params.messageId,
    'acknowledgements',
    user.uid
  );

  const payload: Record<string, unknown> = {
    messageId: params.messageId,
    conversationId: params.conversationId,
    schoolCode,
    teacherUid: user.uid,
    teacherName: clampWithMin(params.teacherName || user.displayName || 'Teacher', 2, 100, 'Teacher'),
    acknowledged: true,
    acknowledgedAt: serverTimestamp(),
  };
  if (params.note?.trim()) {
    payload.note = clamp(params.note, 240);
  }

  try {
    await setDoc(ackRef, payload);
  } catch (error) {
    throw logAndWrapFirestoreMessagingError({
      operation: 'acknowledgeEmergencyBroadcastMessage',
      operationType: OperationType.WRITE,
      documentPath: path,
      error,
    });
  }
}

export function subscribeMessageAcknowledgements(
  rawSchoolCode: string,
  conversationId: string,
  messageId: string,
  role: 'CHAIRMAN' | 'TEACHER',
  currentUid: string,
  onUpdate: (acks: MessageAcknowledgement[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const schoolCode = assertCleanSchoolCode(rawSchoolCode);
  const path = `schools/${schoolCode}/conversations/${conversationId}/messages/${messageId}/acknowledgements`;
  const colRef = collection(
    db,
    'schools',
    schoolCode,
    'conversations',
    conversationId,
    'messages',
    messageId,
    'acknowledgements'
  );

  const q =
    role === 'CHAIRMAN'
      ? query(
          colRef,
          where('schoolCode', '==', schoolCode),
          where('conversationId', '==', conversationId),
          where('messageId', '==', messageId)
        )
      : query(
          colRef,
          where('schoolCode', '==', schoolCode),
          where('conversationId', '==', conversationId),
          where('messageId', '==', messageId),
          where('teacherUid', '==', currentUid)
        );

  return onSnapshot(
    q,
    (snap) => {
      const list: MessageAcknowledgement[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        list.push({
          messageId: String(d.messageId),
          conversationId: String(d.conversationId),
          schoolCode: String(d.schoolCode),
          teacherUid: String(d.teacherUid),
          teacherName: String(d.teacherName),
          acknowledged: Boolean(d.acknowledged),
          note: d.note ? String(d.note) : undefined,
          acknowledgedAtMs: toMillis(d.acknowledgedAt),
        });
      });
      list.sort((a, b) => a.acknowledgedAtMs - b.acknowledgedAtMs);
      onUpdate(list);
    },
    (err) => {
      onError(
        logAndWrapFirestoreMessagingError({
          operation: 'subscribeMessageAcknowledgements',
          operationType: OperationType.LIST,
          documentPath: path,
          error: err,
        })
      );
    }
  );
}

// ---------------------------------------------------------------------------
// 5. LIVE STEP 1-3 FIRESTORE PERMISSION SELF-DIAGNOSTICS (ERROR PANEL ONLY)
// ---------------------------------------------------------------------------

export async function runMessagingPermissionDiagnostics(params: {
  schoolCode: string;
  conversationId?: string | null;
}): Promise<MessagingPermissionDiagnosticReport> {
  const user = auth.currentUser;
  const schoolCode = assertCleanSchoolCode(params.schoolCode);
  const conversationId = params.conversationId?.trim() || null;
  const steps: MessagingDiagnosticStep[] = [];

  steps.push({
    step: 'Step 1A',
    label: 'Firebase Auth Session',
    ok: Boolean(user && user.emailVerified),
    detail: user
      ? `UID=${user.uid}, emailVerified=${String(user.emailVerified)}`
      : 'auth.currentUser is null',
  });

  if (!user) {
    return {
      checkedAtMs: Date.now(),
      uid: null,
      email: null,
      emailVerified: false,
      schoolCode,
      conversationId,
      steps,
    };
  }

  let memberRole: string | null = null;
  let memberStatus: string | null = null;

  const schoolPath = `schools/${schoolCode}`;
  try {
    const schoolSnap = await getDocFromServer(doc(db, 'schools', schoolCode));
    if (!schoolSnap.exists()) {
      steps.push({
        step: 'Step 1B',
        label: 'Institution Document',
        ok: false,
        path: schoolPath,
        detail: 'School document does not exist in Firestore.',
      });
    } else {
      const sd = schoolSnap.data();
      steps.push({
        step: 'Step 1B',
        label: 'Institution Document',
        ok: String(sd.schoolCode) === schoolCode,
        path: schoolPath,
        detail: `schoolCode=${String(sd.schoolCode)}, chairmanUid=${String(sd.chairmanUid)}, matchesCurrentUid=${String(sd.chairmanUid) === user.uid}`,
      });
    }
  } catch (err) {
    steps.push({
      step: 'Step 1B',
      label: 'Institution Document',
      ok: false,
      path: schoolPath,
      detail: err instanceof Error ? err.message : String(err),
    });
  }

  const memberPath = `schools/${schoolCode}/members/${user.uid}`;
  try {
    const memberSnap = await getDocFromServer(doc(db, 'schools', schoolCode, 'members', user.uid));
    if (!memberSnap.exists()) {
      steps.push({
        step: 'Step 1C',
        label: 'Membership Document',
        ok: false,
        path: memberPath,
        detail: 'Membership document does not exist.',
      });
    } else {
      const md = memberSnap.data();
      memberRole = String(md.role || '');
      memberStatus = String(md.status || '');
      steps.push({
        step: 'Step 1C',
        label: 'Membership Document',
        ok: memberStatus === 'APPROVED' && (memberRole === 'CHAIRMAN' || memberRole === 'TEACHER'),
        path: memberPath,
        detail: `role=${memberRole}, status=${memberStatus}, uid=${String(md.uid)}, schoolCode=${String(md.schoolCode)}`,
      });
    }
  } catch (err) {
    steps.push({
      step: 'Step 1C',
      label: 'Membership Document',
      ok: false,
      path: memberPath,
      detail: err instanceof Error ? err.message : String(err),
    });
  }

  if (conversationId) {
    const convPath = `schools/${schoolCode}/conversations/${conversationId}`;
    try {
      const convSnap = await getDocFromServer(
        doc(db, 'schools', schoolCode, 'conversations', conversationId)
      );
      if (!convSnap.exists()) {
        steps.push({
          step: 'Step 2',
          label: 'Selected Conversation Document',
          ok: false,
          path: convPath,
          detail: 'Conversation document does not exist at this ID.',
        });
      } else {
        const cd = convSnap.data();
        const participants = Array.isArray(cd.participantUids)
          ? cd.participantUids.map(String)
          : [];
        const convType = String(cd.conversationType || '');
        const inParticipants = participants.includes(user.uid);
        const authorized =
          inParticipants ||
          (memberRole === 'CHAIRMAN' && (convType === 'GROUP' || convType === 'BROADCAST'));
        steps.push({
          step: 'Step 2',
          label: 'Selected Conversation Document',
          ok: authorized,
          path: convPath,
          detail: `docId=${convSnap.id}, data.conversationId=${String(cd.conversationId || 'MISSING')}, type=${convType}, participants=${participants.length}, userInParticipants=${String(inParticipants)}, hasCreatedByName=${String('createdByName' in cd)}, hasCreatedAt=${String('createdAt' in cd)}`,
        });

        const readStatePath = `${convPath}/readStates/${user.uid}`;
        try {
          await markConversationReadState({
            schoolCode,
            conversationId,
            markAsRead: false,
          });
          steps.push({
            step: 'Step 3',
            label: 'Channel Write Access Check (readStates)',
            ok: true,
            path: readStatePath,
            detail: 'readStates write succeeded against live Firestore rules.',
          });
        } catch (err) {
          steps.push({
            step: 'Step 3',
            label: 'Channel Write Access Check (readStates)',
            ok: false,
            path: readStatePath,
            detail: err instanceof Error ? err.message : String(err),
          });
        }

        const diagRole = memberRole === 'CHAIRMAN' ? 'CHAIRMAN' : 'TEACHER';
        const diagMsgId = generateClientRequestId('diag');
        const dryRunPayload: Record<string, unknown> = {
          messageId: diagMsgId,
          conversationId,
          schoolCode,
          senderUid: user.uid,
          senderName: clampWithMin(user.displayName || 'Member', 2, 120, 'Member'),
          senderRole: diagRole,
          text: 'Diagnostic payload check',
          kind: 'CHAT',
          priority: 'NORMAL',
          requiresAck: false,
          targetUids: sanitizeTargetUids(participants, user.uid),
          clientRequestId: diagMsgId,
          createdAt: serverTimestamp(),
        };
        const payloadCheck = validateOutgoingMessagePayload(dryRunPayload, {
          schoolCode,
          conversationId,
          messageId: diagMsgId,
          authUid: user.uid,
        });
        steps.push({
          step: 'Step 4',
          label: 'Message Payload & Write Privileges Check',
          ok:
            payloadCheck.valid &&
            authorized &&
            memberStatus === 'APPROVED' &&
            (memberRole === 'CHAIRMAN' || memberRole === 'TEACHER'),
          path: `${convPath}/messages/${diagMsgId}`,
          detail: payloadCheck.valid
            ? `schemaValid=true, memberRole=${String(memberRole)}, authorized=${String(authorized)}, targets=${(dryRunPayload.targetUids as string[]).length}`
            : `schemaValid=false (${payloadCheck.failedChecks.join('; ')})`,
        });
      }
    } catch (err) {
      steps.push({
        step: 'Step 2',
        label: 'Selected Conversation Document',
        ok: false,
        path: convPath,
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return {
    checkedAtMs: Date.now(),
    uid: user.uid,
    email: null,
    emailVerified: user.emailVerified,
    schoolCode,
    conversationId,
    steps,
  };
}
