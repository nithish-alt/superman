export type MessagingPriority = 'CRITICAL' | 'HIGH' | 'NORMAL' | 'SAFETY_CONFIRMATION';
export type MessagingMessageKind =
  | 'CHAT'
  | 'EMERGENCY_BROADCAST'
  | 'SAFETY_UPDATE'
  | 'LOCATION_SHARE'
  | 'INCIDENT_REPORT'
  | 'STUDENT_HEADCOUNT';

export type EmergencyBroadcastCategoryTag =
  | 'FIRE'
  | 'FLOOD'
  | 'EARTHQUAKE'
  | 'CYCLONE'
  | 'EVACUATION'
  | 'MEDICAL'
  | 'SECURITY'
  | 'SAFETY_CONFIRMATION'
  | 'GENERAL';

export type IncidentHazardType =
  | 'FIRE'
  | 'FLOODING'
  | 'EARTHQUAKE_DAMAGE'
  | 'BLOCKED_ROUTE'
  | 'INJURED_PERSONS'
  | 'OTHER_HAZARD';

export type ChannelCategory =
  | 'COMMAND'
  | 'ALL_STAFF'
  | 'CLASS_GROUP'
  | 'FLOOR_MARSHALS'
  | 'MEDICAL'
  | 'SECURITY'
  | 'BROADCAST'
  | 'DIRECT';

export type ConversationType = 'DIRECT' | 'GROUP' | 'BROADCAST';

export type SafetyReportStatus = 'NOT_RESPONDED' | 'NEED_HELP' | 'REACHED_PLACE';
export type LocationConsentState = 'GRANTED' | 'DENIED' | 'UNAVAILABLE' | 'SKIPPED';

export interface SchoolPresenceEntry {
  uid: string;
  schoolCode: string;
  fullName: string;
  role: 'CHAIRMAN' | 'TEACHER';
  designation: string;
  assignedLocation?: string;
  online: boolean;
  lastActiveAtMs: number;
  updatedAtMs: number;
}

export interface SchoolConversation {
  conversationId: string;
  schoolCode: string;
  conversationType: ConversationType;
  channelCategory?: ChannelCategory;
  title: string;
  description?: string;
  createdByUid: string;
  createdByName: string;
  participantUids: string[];
  lastMessageText?: string;
  lastMessagePriority?: MessagingPriority;
  lastSenderUid?: string;
  lastSenderName?: string;
  lastMessageAtMs: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export type MessageDeliveryStatus = 'SENDING' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED';

export type NetworkConnectivityStatus = 'ONLINE' | 'RECONNECTING' | 'OFFLINE';

export interface OutboxQueuedMessage {
  clientRequestId: string;
  schoolCode: string;
  conversationId: string;
  conversationType: ConversationType;
  senderUid: string;
  senderName: string;
  senderRole: 'CHAIRMAN' | 'TEACHER';
  text: string;
  kind: MessagingMessageKind;
  priority: MessagingPriority;
  requiresAck: boolean;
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
  targetUids: string[];
  createdAtMs: number;
  lastAttemptAtMs: number;
  status: 'SENDING' | 'FAILED';
  retryCount: number;
  retryable: boolean;
  lastError?: string;
}

export interface SchoolMessage {
  messageId: string;
  conversationId: string;
  schoolCode: string;
  senderUid: string;
  senderName: string;
  senderRole: 'CHAIRMAN' | 'TEACHER';
  text: string;
  kind: MessagingMessageKind;
  priority: MessagingPriority;
  requiresAck: boolean;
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
  targetUids: string[];
  clientRequestId: string;
  createdAtMs: number;
  pendingWrite?: boolean;
  deliveryStatus?: MessageDeliveryStatus;
  sendError?: string;
  retryCount?: number;
  retryable?: boolean;
}

export interface ConversationReadState {
  uid: string;
  schoolCode: string;
  conversationId: string;
  lastDeliveredAtMs: number;
  lastReadAtMs: number | null;
  updatedAtMs: number;
}

export interface MessageAcknowledgement {
  messageId: string;
  conversationId: string;
  schoolCode: string;
  teacherUid: string;
  teacherName: string;
  acknowledged: boolean;
  note?: string;
  acknowledgedAtMs: number;
}

export interface LiveSafetyReport {
  uid: string;
  schoolCode: string;
  teacherName: string;
  designation: string;
  assignedLocation?: string;
  building?: string;
  floor?: string;
  status: SafetyReportStatus;
  note?: string;
  assemblyPoint?: string;
  locationConsent: LocationConsentState;
  lat?: number;
  lng?: number;
  accuracyMeters?: number;
  locationCapturedAtMs?: number;
  updatedByUid?: string;
  updatedAtMs: number;
}

export interface SafetyTransitionHistoryEntry {
  historyId: string;
  uid: string;
  teacherName: string;
  schoolCode: string;
  previousStatus: SafetyReportStatus;
  newStatus: SafetyReportStatus;
  note?: string;
  assemblyPoint?: string;
  locationConsent: LocationConsentState;
  lat?: number;
  lng?: number;
  accuracyMeters?: number;
  changedByUid: string;
  createdAtMs: number;
}

export interface MergedTeacherSafetyRow {
  uid: string;
  fullName: string;
  designation: string;
  assignedLocation: string;
  building?: string;
  floor?: string;
  status: SafetyReportStatus;
  note?: string;
  assemblyPoint?: string;
  locationConsent: LocationConsentState;
  lat?: number;
  lng?: number;
  accuracyMeters?: number;
  locationCapturedAtMs?: number;
  updatedAtMs: number | null;
  hasReportRecord: boolean;
}

export interface PushEnvironmentDiagnostics {
  browserNotificationSupported: boolean;
  permissionState: NotificationPermission | 'unsupported';
  serviceWorkerSupported: boolean;
  vapidKeyConfigured: boolean;
  fcmSdkSupported: boolean | null;
  activeFcmToken: string | null;
  foregroundAlertsActive: boolean;
  backgroundPushReady: boolean;
  limitationReason: string;
}

export interface MessagingDiagnosticStep {
  step: string;
  label: string;
  ok: boolean;
  detail: string;
  path?: string;
}

export interface MessagingPermissionDiagnosticReport {
  checkedAtMs: number;
  uid: string | null;
  email: string | null;
  emailVerified: boolean;
  schoolCode: string;
  conversationId: string | null;
  steps: MessagingDiagnosticStep[];
}

export const DEFAULT_INSTITUTIONAL_CHANNEL_IDS = [
  'grp_emergency_command',
  'grp_all_teachers',
  'grp_class_evacuation',
  'grp_floor_marshals',
  'grp_medical_response',
  'grp_security_team',
  'brd_school_emergency',
] as const;

export function isValidFirestoreDocId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

export function canComposeInConversation(
  conversation: Pick<SchoolConversation, 'conversationType' | 'participantUids'> | null | undefined,
  currentUid: string
): boolean {
  if (!conversation || !currentUid) return false;
  if (conversation.conversationType !== 'DIRECT') return true;
  return conversation.participantUids.includes(currentUid);
}

export function sanitizeTargetUids(rawTargets: unknown[], excludeUid: string): string[] {
  if (!Array.isArray(rawTargets)) return [];
  const validIds: string[] = [];
  for (const item of rawTargets) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || trimmed === excludeUid) continue;
    if (!isValidFirestoreDocId(trimmed)) continue;
    validIds.push(trimmed);
  }
  return Array.from(new Set(validIds)).slice(0, 250);
}

export function clampAccuracyMeters(raw: number | undefined): number | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) return undefined;
  return Math.min(100000, Math.round(raw));
}

export function buildDirectConversationId(uidA: string, uidB: string): string {
  const cleanA = uidA.trim();
  const cleanB = uidB.trim();
  if (!cleanA || !cleanB || cleanA === cleanB) {
    throw new Error('Direct conversation requires two distinct authenticated user UIDs.');
  }
  const sorted = [cleanA, cleanB].sort();
  return `dm_${sorted[0]}_${sorted[1]}`.slice(0, 128);
}

export function generateClientRequestId(prefix = 'msg'): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'msg';
  const ts = String(Date.now()).padStart(13, '0');
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14).padEnd(12, '0');
  return `${cleanPrefix}_${ts}_${rand}`;
}

export function validateMessageDraft(params: {
  text: string;
  kind: MessagingMessageKind;
  priority: MessagingPriority;
  senderRole: 'CHAIRMAN' | 'TEACHER';
}): { valid: boolean; trimmedText: string; error?: string } {
  const trimmedText = params.text.trim();
  if (!trimmedText) {
    return { valid: false, trimmedText, error: 'Message cannot be empty.' };
  }
  if (trimmedText.length > 2000) {
    return {
      valid: false,
      trimmedText,
      error: `Message exceeds 2,000 character limit (${trimmedText.length}/2000).`,
    };
  }
  if (
    params.senderRole !== 'CHAIRMAN' &&
    (params.kind === 'EMERGENCY_BROADCAST' || params.priority !== 'NORMAL')
  ) {
    return {
      valid: false,
      trimmedText,
      error: 'Only the institution Chairman can issue CRITICAL, HIGH, or official emergency broadcasts.',
    };
  }
  return { valid: true, trimmedText };
}

const MESSAGE_REQUIRED_KEYS = [
  'messageId',
  'conversationId',
  'schoolCode',
  'senderUid',
  'senderName',
  'senderRole',
  'text',
  'kind',
  'priority',
  'requiresAck',
  'targetUids',
  'clientRequestId',
  'createdAt',
] as const;

const MESSAGE_ALLOWED_KEYS = new Set<string>([
  ...MESSAGE_REQUIRED_KEYS,
  'category',
  'locationTag',
  'affectedBuilding',
  'affectedFloor',
  'assemblyPoint',
  'targetScopeLabel',
  'lat',
  'lng',
  'accuracyMeters',
  'locationCapturedAtMs',
  'incidentType',
  'attachmentName',
  'attachmentMimeType',
  'attachmentSizeBytes',
  'attachmentDataUrl',
  'headcountTotal',
  'headcountEvacuated',
  'headcountMissing',
  'headcountNeedsAssistance',
]);

const VALID_MESSAGE_KINDS = new Set([
  'CHAT',
  'EMERGENCY_BROADCAST',
  'SAFETY_UPDATE',
  'LOCATION_SHARE',
  'INCIDENT_REPORT',
  'STUDENT_HEADCOUNT',
]);

const VALID_TEACHER_MESSAGE_KINDS = new Set([
  'CHAT',
  'SAFETY_UPDATE',
  'LOCATION_SHARE',
  'INCIDENT_REPORT',
  'STUDENT_HEADCOUNT',
]);

const VALID_MESSAGE_PRIORITIES = new Set([
  'NORMAL',
  'HIGH',
  'CRITICAL',
  'SAFETY_CONFIRMATION',
]);

const VALID_MESSAGE_CATEGORIES = new Set([
  'FIRE',
  'FLOOD',
  'EARTHQUAKE',
  'CYCLONE',
  'EVACUATION',
  'MEDICAL',
  'SECURITY',
  'SAFETY_CONFIRMATION',
  'GENERAL',
]);

const VALID_INCIDENT_TYPES = new Set([
  'FIRE',
  'FLOODING',
  'EARTHQUAKE_DAMAGE',
  'BLOCKED_ROUTE',
  'INJURED_PERSONS',
  'OTHER_HAZARD',
]);

export function validateOutgoingMessagePayload(
  payload: Record<string, unknown>,
  expected: {
    schoolCode: string;
    conversationId: string;
    messageId: string;
    authUid: string;
  }
): { valid: boolean; failedChecks: string[] } {
  const failedChecks: string[] = [];

  for (const key of MESSAGE_REQUIRED_KEYS) {
    if (!(key in payload) || payload[key] === undefined) {
      failedChecks.push(`Missing required field "${key}"`);
    }
  }
  for (const key of Object.keys(payload)) {
    if (!MESSAGE_ALLOWED_KEYS.has(key)) {
      failedChecks.push(`Disallowed field "${key}"`);
    }
    if (payload[key] === undefined) {
      failedChecks.push(`Field "${key}" cannot be undefined`);
    }
  }

  if (!isValidFirestoreDocId(payload.messageId) || payload.messageId !== expected.messageId) {
    failedChecks.push('messageId must match document ID and Firestore ID pattern');
  }
  if (!isValidFirestoreDocId(payload.conversationId) || payload.conversationId !== expected.conversationId) {
    failedChecks.push('conversationId must match parent conversation ID and Firestore ID pattern');
  }
  if (
    typeof payload.schoolCode !== 'string' ||
    !/^[A-Z0-9-]{3,32}$/.test(payload.schoolCode) ||
    payload.schoolCode !== expected.schoolCode
  ) {
    failedChecks.push('schoolCode must match parent school ID and uppercase code pattern');
  }
  if (!isValidFirestoreDocId(payload.senderUid) || payload.senderUid !== expected.authUid) {
    failedChecks.push('senderUid must equal authenticated Firebase UID');
  }
  if (typeof payload.senderName !== 'string' || payload.senderName.length < 2 || payload.senderName.length > 120) {
    failedChecks.push('senderName must be a string with length 2..120');
  }
  if (payload.senderRole !== 'CHAIRMAN' && payload.senderRole !== 'TEACHER') {
    failedChecks.push('senderRole must be CHAIRMAN or TEACHER');
  }
  if (typeof payload.text !== 'string' || payload.text.length < 1 || payload.text.length > 2000) {
    failedChecks.push('text must be a string with length 1..2000');
  }
  if (typeof payload.kind !== 'string' || !VALID_MESSAGE_KINDS.has(payload.kind)) {
    failedChecks.push('kind must be a valid message kind');
  }
  if (typeof payload.priority !== 'string' || !VALID_MESSAGE_PRIORITIES.has(payload.priority)) {
    failedChecks.push('priority must be a valid priority level');
  }
  if (typeof payload.requiresAck !== 'boolean') {
    failedChecks.push('requiresAck must be a boolean');
  }

  if (
    payload.senderRole === 'TEACHER' &&
    (typeof payload.kind !== 'string' ||
      !VALID_TEACHER_MESSAGE_KINDS.has(payload.kind) ||
      payload.priority !== 'NORMAL' ||
      payload.requiresAck !== false)
  ) {
    failedChecks.push('TEACHER role requires NORMAL priority, non-broadcast kind, and requiresAck=false');
  }

  if ('category' in payload && (typeof payload.category !== 'string' || !VALID_MESSAGE_CATEGORIES.has(payload.category))) {
    failedChecks.push('category is invalid');
  }
  const checkOptStr = (field: string, minLen: number, maxLen: number) => {
    if (field in payload) {
      const val = payload[field];
      if (typeof val !== 'string' || val.length < minLen || val.length > maxLen) {
        failedChecks.push(`${field} must be a string (${minLen}..${maxLen})`);
      }
    }
  };
  checkOptStr('locationTag', 1, 140);
  checkOptStr('affectedBuilding', 1, 120);
  checkOptStr('affectedFloor', 1, 80);
  checkOptStr('assemblyPoint', 1, 140);
  checkOptStr('targetScopeLabel', 1, 160);
  checkOptStr('attachmentName', 1, 160);
  checkOptStr('attachmentMimeType', 1, 120);
  checkOptStr('attachmentDataUrl', 0, 140000);

  if ('lat' in payload && (typeof payload.lat !== 'number' || !Number.isFinite(payload.lat) || payload.lat < -90 || payload.lat > 90)) {
    failedChecks.push('lat must be within -90..90');
  }
  if ('lng' in payload && (typeof payload.lng !== 'number' || !Number.isFinite(payload.lng) || payload.lng < -180 || payload.lng > 180)) {
    failedChecks.push('lng must be within -180..180');
  }
  if (
    'accuracyMeters' in payload &&
    (typeof payload.accuracyMeters !== 'number' ||
      !Number.isFinite(payload.accuracyMeters) ||
      payload.accuracyMeters < 0 ||
      payload.accuracyMeters > 100000)
  ) {
    failedChecks.push('accuracyMeters must be within 0..100000');
  }
  if (
    'locationCapturedAtMs' in payload &&
    (typeof payload.locationCapturedAtMs !== 'number' ||
      !Number.isInteger(payload.locationCapturedAtMs) ||
      payload.locationCapturedAtMs < 0)
  ) {
    failedChecks.push('locationCapturedAtMs must be a non-negative integer');
  }
  if ('incidentType' in payload && (typeof payload.incidentType !== 'string' || !VALID_INCIDENT_TYPES.has(payload.incidentType))) {
    failedChecks.push('incidentType is invalid');
  }
  if (
    'attachmentSizeBytes' in payload &&
    (typeof payload.attachmentSizeBytes !== 'number' ||
      !Number.isInteger(payload.attachmentSizeBytes) ||
      payload.attachmentSizeBytes < 0 ||
      payload.attachmentSizeBytes > 25000000)
  ) {
    failedChecks.push('attachmentSizeBytes must be an integer 0..25000000');
  }
  if (
    'headcountTotal' in payload &&
    (typeof payload.headcountTotal !== 'number' ||
      !Number.isInteger(payload.headcountTotal) ||
      payload.headcountTotal < 1 ||
      payload.headcountTotal > 5000)
  ) {
    failedChecks.push('headcountTotal must be an integer 1..5000');
  }
  for (const hcField of ['headcountEvacuated', 'headcountMissing', 'headcountNeedsAssistance'] as const) {
    if (
      hcField in payload &&
      (typeof payload[hcField] !== 'number' ||
        !Number.isInteger(payload[hcField]) ||
        (payload[hcField] as number) < 0 ||
        (payload[hcField] as number) > 5000)
    ) {
      failedChecks.push(`${hcField} must be an integer 0..5000`);
    }
  }

  if (!Array.isArray(payload.targetUids) || payload.targetUids.length > 250) {
    failedChecks.push('targetUids must be an array with at most 250 entries');
  } else if (payload.targetUids.length > 0) {
    const first = payload.targetUids[0];
    const last = payload.targetUids[payload.targetUids.length - 1];
    if (!isValidFirestoreDocId(first) || !isValidFirestoreDocId(last)) {
      failedChecks.push('targetUids endpoints must be valid Firestore IDs');
    }
  }

  if (!isValidFirestoreDocId(payload.clientRequestId)) {
    failedChecks.push('clientRequestId must match Firestore ID pattern');
  }
  if (payload.createdAt === null || payload.createdAt === undefined) {
    failedChecks.push('createdAt serverTimestamp sentinel or Timestamp is required');
  }

  return {
    valid: failedChecks.length === 0,
    failedChecks,
  };
}

export function validateStudentHeadcount(params: {
  totalAssigned: number;
  safelyEvacuated: number;
  missingCount: number;
  needsAssistanceCount: number;
  assemblyPoint: string;
}): {
  valid: boolean;
  unreportedCount: number;
  hasUnaccounted: boolean;
  error?: string;
} {
  const { totalAssigned, safelyEvacuated, missingCount, needsAssistanceCount, assemblyPoint } = params;
  if (!Number.isInteger(totalAssigned) || totalAssigned < 1 || totalAssigned > 5000) {
    return {
      valid: false,
      unreportedCount: 0,
      hasUnaccounted: true,
      error: 'Total assigned students must be an integer between 1 and 5,000.',
    };
  }
  if (
    !Number.isInteger(safelyEvacuated) ||
    safelyEvacuated < 0 ||
    !Number.isInteger(missingCount) ||
    missingCount < 0 ||
    !Number.isInteger(needsAssistanceCount) ||
    needsAssistanceCount < 0
  ) {
    return {
      valid: false,
      unreportedCount: 0,
      hasUnaccounted: true,
      error: 'Student headcount figures must be non-negative integers.',
    };
  }
  const accountedSum = safelyEvacuated + missingCount + needsAssistanceCount;
  if (accountedSum > totalAssigned) {
    return {
      valid: false,
      unreportedCount: 0,
      hasUnaccounted: true,
      error: `Evacuated (${safelyEvacuated}) + Missing (${missingCount}) + Needs Assistance (${needsAssistanceCount}) cannot exceed Total Assigned (${totalAssigned}).`,
    };
  }
  if (!assemblyPoint.trim()) {
    return {
      valid: false,
      unreportedCount: totalAssigned - accountedSum,
      hasUnaccounted: true,
      error: 'Please enter or select the assembly point or shelter sector.',
    };
  }
  const unreportedCount = totalAssigned - accountedSum;
  return {
    valid: true,
    unreportedCount,
    hasUnaccounted: missingCount > 0 || unreportedCount > 0 || needsAssistanceCount > 0,
  };
}

export function computeMessageDeliveryState(params: {
  message: SchoolMessage;
  participantUids: string[];
  readStatesByUid: Record<string, ConversationReadState>;
}): {
  receiptStatus: MessageDeliveryStatus;
  deliveredCount: number;
  readCount: number;
  totalRecipients: number;
} {
  const recipients = params.participantUids.filter((uid) => uid !== params.message.senderUid);
  if (params.message.deliveryStatus === 'FAILED') {
    return {
      receiptStatus: 'FAILED',
      deliveredCount: 0,
      readCount: 0,
      totalRecipients: recipients.length,
    };
  }
  if (params.message.deliveryStatus === 'SENDING' || params.message.pendingWrite) {
    return {
      receiptStatus: 'SENDING',
      deliveredCount: 0,
      readCount: 0,
      totalRecipients: recipients.length,
    };
  }
  if (recipients.length === 0) {
    return {
      receiptStatus: 'SENT',
      deliveredCount: 0,
      readCount: 0,
      totalRecipients: 0,
    };
  }

  let deliveredCount = 0;
  let readCount = 0;
  for (const uid of recipients) {
    const state = params.readStatesByUid[uid];
    if (!state) continue;
    if (state.lastDeliveredAtMs >= params.message.createdAtMs) {
      deliveredCount += 1;
    }
    if (state.lastReadAtMs !== null && state.lastReadAtMs >= params.message.createdAtMs) {
      readCount += 1;
    }
  }

  const receiptStatus: MessageDeliveryStatus =
    readCount > 0 ? 'READ' : deliveredCount > 0 ? 'DELIVERED' : 'SENT';

  return {
    receiptStatus,
    deliveredCount,
    readCount,
    totalRecipients: recipients.length,
  };
}

export function mergeLiveAndOutboxMessages(
  liveMessages: SchoolMessage[],
  outboxMessages: OutboxQueuedMessage[],
  conversationId: string
): SchoolMessage[] {
  const byId = new Map<string, SchoolMessage>();
  for (const m of liveMessages) {
    byId.set(m.messageId, m);
  }
  for (const item of outboxMessages) {
    if (item.conversationId !== conversationId) continue;
    const existingLive = byId.get(item.clientRequestId);
    // Once Firestore confirms the document on server (!pendingWrite), prefer the server message
    if (existingLive && !existingLive.pendingWrite) {
      continue;
    }
    byId.set(item.clientRequestId, {
      messageId: item.clientRequestId,
      conversationId: item.conversationId,
      schoolCode: item.schoolCode,
      senderUid: item.senderUid,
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
      targetUids: item.targetUids,
      clientRequestId: item.clientRequestId,
      createdAtMs: existingLive?.createdAtMs ?? item.createdAtMs,
      pendingWrite: item.status === 'SENDING' || Boolean(existingLive?.pendingWrite),
      deliveryStatus: item.status === 'FAILED' ? 'FAILED' : 'SENDING',
      sendError: item.lastError,
      retryCount: item.retryCount,
      retryable: item.retryable,
    });
  }
  return Array.from(byId.values()).sort((a, b) => a.createdAtMs - b.createdAtMs);
}

export function computeEmergencyAckSummary(params: {
  message: SchoolMessage;
  participantUids: string[];
  currentUid: string;
  acknowledgements: MessageAcknowledgement[];
  readStatesByUid: Record<string, ConversationReadState>;
}): {
  totalTargets: number;
  deliveredCount: number;
  readCount: number;
  acknowledgedCount: number;
  pendingCount: number;
  didCurrentTeacherAck: boolean;
  acknowledgedByUid: Record<string, MessageAcknowledgement>;
} {
  const rawTargets =
    params.message.targetUids.length > 0
      ? params.message.targetUids
      : params.participantUids.filter((uid) => uid !== params.message.senderUid);
  const targets = Array.from(new Set(rawTargets.filter((uid) => uid !== params.message.senderUid)));

  const acknowledgedByUid: Record<string, MessageAcknowledgement> = {};
  for (const ack of params.acknowledgements) {
    if (ack.acknowledged) {
      acknowledgedByUid[ack.teacherUid] = ack;
    }
  }

  let deliveredCount = 0;
  let readCount = 0;
  let acknowledgedCount = 0;

  for (const uid of targets) {
    const state = params.readStatesByUid[uid];
    if (state) {
      if (state.lastDeliveredAtMs >= params.message.createdAtMs) deliveredCount += 1;
      if (state.lastReadAtMs !== null && state.lastReadAtMs >= params.message.createdAtMs) {
        readCount += 1;
      }
    }
    if (acknowledgedByUid[uid]) {
      acknowledgedCount += 1;
    }
  }

  return {
    totalTargets: targets.length,
    deliveredCount,
    readCount,
    acknowledgedCount,
    pendingCount: Math.max(0, targets.length - acknowledgedCount),
    didCurrentTeacherAck: Boolean(acknowledgedByUid[params.currentUid]),
    acknowledgedByUid,
  };
}

export function computeLiveSafetySummary(
  approvedTeachers: Array<{
    uid: string;
    fullName: string;
    designation: string;
    assignedLocation?: string;
  }>,
  reportsByUid: Record<string, LiveSafetyReport>
): {
  totalTeachers: number;
  needHelpCount: number;
  reachedPlaceCount: number;
  notRespondedCount: number;
  rows: MergedTeacherSafetyRow[];
} {
  const rows: MergedTeacherSafetyRow[] = approvedTeachers.map((teacher) => {
    const report = reportsByUid[teacher.uid];
    // Never treat missing record or NOT_RESPONDED as safe or in danger
    const status: SafetyReportStatus = report?.status || 'NOT_RESPONDED';
    return {
      uid: teacher.uid,
      fullName: teacher.fullName,
      designation: report?.designation || teacher.designation || 'Faculty Member',
      assignedLocation:
        report?.assignedLocation || teacher.assignedLocation || 'Unassigned Campus Sector',
      building: report?.building,
      floor: report?.floor,
      status,
      note: report?.note,
      assemblyPoint: report?.assemblyPoint,
      locationConsent: report?.locationConsent || 'SKIPPED',
      lat: report?.lat,
      lng: report?.lng,
      accuracyMeters: report?.accuracyMeters,
      locationCapturedAtMs: report?.locationCapturedAtMs,
      updatedAtMs: report ? report.updatedAtMs : null,
      hasReportRecord: Boolean(report),
    };
  });

  // Sort urgent NEED_HELP first, then NOT_RESPONDED, then REACHED_PLACE
  const rank: Record<SafetyReportStatus, number> = {
    NEED_HELP: 0,
    NOT_RESPONDED: 1,
    REACHED_PLACE: 2,
  };
  rows.sort((a, b) => {
    const diff = rank[a.status] - rank[b.status];
    if (diff !== 0) return diff;
    return a.fullName.localeCompare(b.fullName);
  });

  let needHelpCount = 0;
  let reachedPlaceCount = 0;
  let notRespondedCount = 0;
  for (const row of rows) {
    if (row.status === 'NEED_HELP') needHelpCount += 1;
    else if (row.status === 'REACHED_PLACE') reachedPlaceCount += 1;
    else notRespondedCount += 1;
  }

  return {
    totalTeachers: rows.length,
    needHelpCount,
    reachedPlaceCount,
    notRespondedCount,
    rows,
  };
}

export function canTransitionSafetyStatus(params: {
  actorRole: 'CHAIRMAN' | 'TEACHER';
  actorUid: string;
  targetTeacherUid: string;
  nextStatus: SafetyReportStatus;
}): { allowed: boolean; reason?: string } {
  if (!params.actorUid || !params.targetTeacherUid) {
    return { allowed: false, reason: 'Authenticated UID required.' };
  }
  if (params.actorRole === 'TEACHER') {
    if (params.actorUid !== params.targetTeacherUid) {
      return {
        allowed: false,
        reason: 'Teachers can only update their own authenticated safety status.',
      };
    }
    return { allowed: true };
  }
  if (params.actorRole === 'CHAIRMAN') {
    if (params.nextStatus !== 'NOT_RESPONDED') {
      return {
        allowed: false,
        reason: 'Chairman can only reset teacher safety statuses to NOT_RESPONDED for drills.',
      };
    }
    return { allowed: true };
  }
  return { allowed: false, reason: 'Unauthorized role.' };
}

export function inferChannelCategory(conv: Pick<SchoolConversation, 'conversationId' | 'conversationType' | 'channelCategory' | 'title'>): ChannelCategory {
  if (conv.channelCategory) return conv.channelCategory;
  if (conv.conversationType === 'DIRECT') return 'DIRECT';
  if (conv.conversationType === 'BROADCAST' || conv.conversationId.startsWith('brd_')) return 'BROADCAST';
  const id = conv.conversationId.toLowerCase();
  const title = conv.title.toLowerCase();
  if (id.includes('emergency_command') || title.includes('emergency response command')) return 'COMMAND';
  if (id.includes('all_teachers') || title.includes('all teachers')) return 'ALL_STAFF';
  if (id.includes('class') || title.includes('class')) return 'CLASS_GROUP';
  if (id.includes('marshal') || title.includes('marshal') || title.includes('search')) return 'FLOOR_MARSHALS';
  if (id.includes('medical') || title.includes('medical')) return 'MEDICAL';
  if (id.includes('security') || title.includes('security')) return 'SECURITY';
  return 'COMMAND';
}

export function formatTeacherMemberId(uid: string, schoolCode?: string): string {
  const shortUid = uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase() || 'FAC';
  return schoolCode ? `${schoolCode}-${shortUid}` : `FAC-${shortUid}`;
}

export function isFirestorePermissionDenied(error: unknown): boolean {
  const msg =
    error instanceof Error
      ? error.message.toLowerCase()
      : typeof error === 'string'
      ? error.toLowerCase()
      : '';
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code).toLowerCase()
      : '';
  return (
    code.includes('permission-denied') ||
    msg.includes('permission-denied') ||
    msg.includes('missing or insufficient permissions')
  );
}

export function isFirestoreMissingIndex(error: unknown): boolean {
  const msg =
    error instanceof Error
      ? error.message.toLowerCase()
      : typeof error === 'string'
      ? error.toLowerCase()
      : '';
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code).toLowerCase()
      : '';
  return code.includes('failed-precondition') || msg.includes('requires an index');
}

export function isTransientMessagingError(error: unknown): boolean {
  if (isFirestorePermissionDenied(error)) return false;

  const rawMsg =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
      ? error
      : '';
  const msg = rawMsg.toLowerCase();
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code).toLowerCase()
      : '';

  if (msg.startsWith('{') && msg.includes('"retryable"')) {
    try {
      const parsed = JSON.parse(rawMsg) as { retryable?: unknown };
      if (typeof parsed.retryable === 'boolean') {
        return parsed.retryable;
      }
    } catch {
      // fall through to heuristic checks
    }
  }

  return (
    code.includes('unavailable') ||
    code.includes('deadline-exceeded') ||
    code.includes('aborted') ||
    code.includes('resource-exhausted') ||
    code.includes('internal') ||
    code.includes('network-request-failed') ||
    msg.includes('client is offline') ||
    msg.includes('network offline') ||
    msg.includes('offline') ||
    msg.includes('timed out') ||
    msg.includes('timeout') ||
    msg.includes('unavailable') ||
    msg.includes('failed to fetch') ||
    msg.includes('network')
  );
}

export function redactSensitiveTextForLog(input: string): string {
  if (!input) return '';
  return input
    .replace(/data:[a-zA-Z0-9.+/-]+;base64,[A-Za-z0-9+/=]+/gi, '[REDACTED_DATA_URL]')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED_TOKEN]')
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{6,}(?:\.[A-Za-z0-9_-]*)?/g, '[REDACTED_JWT]')
    .replace(
      /\b(token|fcmtoken|idtoken|accesstoken|apikey|secret|password|auth(?:orization)?)\s*[:=]\s*["']?[^"',\s}\]]+/gi,
      '$1=[REDACTED_TOKEN]'
    )
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[REDACTED_EMAIL]')
    .replace(
      /\b(lat(?:itude)?|lng|lon(?:gitude)?)\s*[:=]\s*-?\d+(?:\.\d+)?/gi,
      '$1=[REDACTED_GPS]'
    )
    .replace(
      /(?:^|[\s(])(-?(?:[1-8]?\d(?:\.\d{3,})|90(?:\.0{3,})))\s*,\s*(-?(?:1[0-7]\d(?:\.\d{3,})|[1-9]?\d(?:\.\d{3,})|180(?:\.0{3,})))(?=$|[\s),])/g,
      ' [REDACTED_GPS_COORDS]'
    );
}

const GPS_FIELDS = new Set(['lat', 'lng', 'accuracyMeters', 'locationCapturedAtMs']);
const STUDENT_OR_CONTENT_FIELDS = new Set([
  'headcountTotal',
  'headcountEvacuated',
  'headcountMissing',
  'headcountNeedsAssistance',
  'text',
  'note',
  'studentName',
  'students',
]);
const LOCATION_META_FIELDS = new Set([
  'locationTag',
  'affectedBuilding',
  'affectedFloor',
  'assemblyPoint',
  'targetScopeLabel',
]);
const EMAIL_OR_TOKEN_FIELDS = new Set([
  'email',
  'userEmail',
  'senderEmail',
  'token',
  'fcmToken',
  'idToken',
  'accessToken',
  'refreshToken',
  'apiKey',
  'authorization',
]);
const ATTACHMENT_FIELDS = new Set([
  'attachmentDataUrl',
  'attachmentName',
  'attachmentMimeType',
  'attachmentSizeBytes',
]);

export function redactSensitiveFieldsForLog(
  payload: Record<string, unknown>
): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(payload)) {
    if (GPS_FIELDS.has(key)) {
      sanitized[key] = '[REDACTED_GPS]';
      continue;
    }
    if (LOCATION_META_FIELDS.has(key)) {
      sanitized[key] = '[REDACTED_LOCATION]';
      continue;
    }
    if (STUDENT_OR_CONTENT_FIELDS.has(key)) {
      sanitized[key] =
        typeof val === 'string'
          ? `[REDACTED_STUDENT_OR_TEXT len=${val.length}]`
          : '[REDACTED_STUDENT_INFO]';
      continue;
    }
    if (EMAIL_OR_TOKEN_FIELDS.has(key)) {
      sanitized[key] = key.toLowerCase().includes('email')
        ? '[REDACTED_EMAIL]'
        : '[REDACTED_TOKEN]';
      continue;
    }
    if (ATTACHMENT_FIELDS.has(key)) {
      sanitized[key] =
        typeof val === 'string'
          ? `[REDACTED_ATTACHMENT len=${val.length}]`
          : '[REDACTED_ATTACHMENT]';
      continue;
    }
    if (
      typeof val === 'object' &&
      val !== null &&
      '_methodName' in val &&
      String((val as { _methodName?: unknown })._methodName) === 'serverTimestamp'
    ) {
      sanitized[key] = 'FieldValue(serverTimestamp -> request.time)';
      continue;
    }
    if (typeof val === 'string') {
      sanitized[key] = redactSensitiveTextForLog(val);
      continue;
    }
    if (Array.isArray(val)) {
      sanitized[key] = val.map((item) =>
        typeof item === 'string' ? redactSensitiveTextForLog(item) : item
      );
      continue;
    }
    sanitized[key] = val;
  }
  return sanitized;
}

export function formatMessagingErrorForUser(
  error: unknown,
  fallback = 'Operation could not be completed. Please try again.'
): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
      ? error
      : fallback;

  if (raw.startsWith('{') && raw.includes('"error"')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
      if (parsed.error) {
        const opPathSuffix =
          parsed.operationType && parsed.path
            ? ` [${parsed.operationType}: ${parsed.path}]`
            : parsed.path
            ? ` [${parsed.path}]`
            : '';
        if (parsed.error.toLowerCase().includes('missing or insufficient permissions')) {
          return `Firestore permission denied. Verify your email is verified, your institutional membership is APPROVED, and you have access to this channel.${opPathSuffix}`;
        }
        return `${parsed.error}${opPathSuffix}`;
      }
    } catch {
      // fall through
    }
  }

  if (isFirestorePermissionDenied(error)) {
    return 'Firestore permission denied. Verify your email is verified, your institutional membership is APPROVED, and you have access to this channel.';
  }

  return raw || fallback;
}

export function formatChatTimestamp(ms: number): string {
  if (!ms || Number.isNaN(ms)) return '—';
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatChatDateTime(ms: number): string {
  if (!ms || Number.isNaN(ms)) return '—';
  return new Date(ms).toLocaleString([], {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeActivity(ms: number | null | undefined, online?: boolean): string {
  if (online) return 'Online now';
  if (!ms || Number.isNaN(ms)) return 'Presence unavailable';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Active just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Last active ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Last active ${diffHr}h ago`;
  return `Last active ${new Date(ms).toLocaleDateString([], { day: '2-digit', month: 'short' })}`;
}
