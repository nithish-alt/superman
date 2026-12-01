import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  buildDirectConversationId,
  canComposeInConversation,
  canTransitionSafetyStatus,
  clampAccuracyMeters,
  computeEmergencyAckSummary,
  computeLiveSafetySummary,
  computeMessageDeliveryState,
  DEFAULT_INSTITUTIONAL_CHANNEL_IDS,
  formatMessagingErrorForUser,
  formatTeacherMemberId,
  generateClientRequestId,
  inferChannelCategory,
  isFirestoreMissingIndex,
  isFirestorePermissionDenied,
  isTransientMessagingError,
  isValidFirestoreDocId,
  mergeLiveAndOutboxMessages,
  redactSensitiveFieldsForLog,
  redactSensitiveTextForLog,
  sanitizeTargetUids,
  validateMessageDraft,
  validateOutgoingMessagePayload,
  validateStudentHeadcount,
  type ConversationReadState,
  type LiveSafetyReport,
  type MessageAcknowledgement,
  type OutboxQueuedMessage,
  type SchoolMessage,
} from '../types/messaging';

let passed = 0;

function runTest(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    throw err;
  }
}

runTest('Deterministic direct conversation ID is symmetric and rejects self-chat', () => {
  const id1 = buildDirectConversationId('uidChairman', 'uidTeacherA');
  const id2 = buildDirectConversationId('uidTeacherA', 'uidChairman');
  assert.equal(id1, id2);
  assert.equal(id1, 'dm_uidChairman_uidTeacherA');
  assert.throws(() => buildDirectConversationId('uidSame', 'uidSame'));
});

runTest('Unique clientRequestId conforms to Firestore ID regex', () => {
  const r1 = generateClientRequestId('msg');
  const r2 = generateClientRequestId('msg');
  assert.notEqual(r1, r2);
  assert.match(r1, /^[a-zA-Z0-9_-]{1,128}$/);
});

runTest('Message draft validation enforces empty, length, and Teacher/Chairman role rules', () => {
  assert.equal(
    validateMessageDraft({
      text: '   ',
      kind: 'CHAT',
      priority: 'NORMAL',
      senderRole: 'TEACHER',
    }).valid,
    false
  );

  assert.equal(
    validateMessageDraft({
      text: 'x'.repeat(2001),
      kind: 'CHAT',
      priority: 'NORMAL',
      senderRole: 'CHAIRMAN',
    }).valid,
    false
  );

  assert.equal(
    validateMessageDraft({
      text: 'Unauthorized emergency broadcast',
      kind: 'EMERGENCY_BROADCAST',
      priority: 'CRITICAL',
      senderRole: 'TEACHER',
    }).valid,
    false
  );

  assert.equal(
    validateMessageDraft({
      text: 'Blocked stairwell in West Wing 2nd Floor',
      kind: 'INCIDENT_REPORT',
      priority: 'NORMAL',
      senderRole: 'TEACHER',
    }).valid,
    true
  );

  assert.equal(
    validateMessageDraft({
      text: 'Evacuate Block A via Gate 1 immediately',
      kind: 'EMERGENCY_BROADCAST',
      priority: 'CRITICAL',
      senderRole: 'CHAIRMAN',
    }).valid,
    true
  );

  assert.equal(
    validateMessageDraft({
      text: 'Confirm all classes safe at Assembly Ground Alpha',
      kind: 'EMERGENCY_BROADCAST',
      priority: 'SAFETY_CONFIRMATION',
      senderRole: 'CHAIRMAN',
    }).valid,
    true
  );
});

runTest('Student headcount validation checks bounds, totals, assembly point, and unaccounted warning', () => {
  assert.equal(
    validateStudentHeadcount({
      totalAssigned: 35,
      safelyEvacuated: 35,
      missingCount: 0,
      needsAssistanceCount: 0,
      assemblyPoint: 'North Ground',
    }).hasUnaccounted,
    false
  );

  const partial = validateStudentHeadcount({
    totalAssigned: 30,
    safelyEvacuated: 26,
    missingCount: 2,
    needsAssistanceCount: 0,
    assemblyPoint: 'East Lawn',
  });
  assert.equal(partial.valid, true);
  assert.equal(partial.unreportedCount, 2);
  assert.equal(partial.hasUnaccounted, true);

  assert.equal(
    validateStudentHeadcount({
      totalAssigned: 20,
      safelyEvacuated: 18,
      missingCount: 5,
      needsAssistanceCount: 0,
      assemblyPoint: 'Main Gate',
    }).valid,
    false
  );

  assert.equal(
    validateStudentHeadcount({
      totalAssigned: 20,
      safelyEvacuated: 20,
      missingCount: 0,
      needsAssistanceCount: 0,
      assemblyPoint: '   ',
    }).valid,
    false
  );
});

runTest('Channel category inference and teacher member ID formatting work across all 7 channels', () => {
  assert.equal(
    inferChannelCategory({
      conversationId: 'grp_emergency_command',
      conversationType: 'GROUP',
      title: 'Emergency Response Command',
    }),
    'COMMAND'
  );
  assert.equal(
    inferChannelCategory({
      conversationId: 'grp_all_teachers',
      conversationType: 'GROUP',
      title: 'Chairman & All Teachers',
    }),
    'ALL_STAFF'
  );
  assert.equal(
    inferChannelCategory({
      conversationId: 'grp_class_evacuation',
      conversationType: 'GROUP',
      title: 'Class-wise Evacuation Groups',
    }),
    'CLASS_GROUP'
  );
  assert.equal(
    inferChannelCategory({
      conversationId: 'grp_floor_marshals',
      conversationType: 'GROUP',
      title: 'Floor Marshals & Search Team',
    }),
    'FLOOR_MARSHALS'
  );
  assert.equal(
    inferChannelCategory({
      conversationId: 'grp_medical_response',
      conversationType: 'GROUP',
      title: 'Medical Response Team',
    }),
    'MEDICAL'
  );
  assert.equal(
    inferChannelCategory({
      conversationId: 'grp_security_team',
      conversationType: 'GROUP',
      title: 'Security Team',
    }),
    'SECURITY'
  );
  assert.equal(
    inferChannelCategory({
      conversationId: 'brd_school_emergency',
      conversationType: 'BROADCAST',
      title: 'Broadcast Channels',
    }),
    'BROADCAST'
  );
  assert.equal(formatTeacherMemberId('abc123def456', 'MPS-01'), 'MPS-01-ABC123');
});

runTest('Delivery and read watermarks accurately distinguish SENT, DELIVERED, and READ', () => {
  const msg: SchoolMessage = {
    messageId: 'msg_1',
    conversationId: 'dm_a_b',
    schoolCode: 'MPS-01',
    senderUid: 'uidA',
    senderName: 'Chairman',
    senderRole: 'CHAIRMAN',
    text: 'Check-in',
    kind: 'CHAT',
    priority: 'NORMAL',
    requiresAck: false,
    targetUids: ['uidB'],
    clientRequestId: 'msg_1',
    createdAtMs: 1000,
  };

  const sentState = computeMessageDeliveryState({
    message: msg,
    participantUids: ['uidA', 'uidB'],
    readStatesByUid: {},
  });
  assert.equal(sentState.receiptStatus, 'SENT');

  const deliveredOnlyState = computeMessageDeliveryState({
    message: msg,
    participantUids: ['uidA', 'uidB'],
    readStatesByUid: {
      uidB: {
        uid: 'uidB',
        schoolCode: 'MPS-01',
        conversationId: 'dm_a_b',
        lastDeliveredAtMs: 1200,
        lastReadAtMs: 900,
        updatedAtMs: 1200,
      },
    },
  });
  assert.equal(deliveredOnlyState.receiptStatus, 'DELIVERED');
  assert.equal(deliveredOnlyState.deliveredCount, 1);
  assert.equal(deliveredOnlyState.readCount, 0);

  const readState = computeMessageDeliveryState({
    message: msg,
    participantUids: ['uidA', 'uidB'],
    readStatesByUid: {
      uidB: {
        uid: 'uidB',
        schoolCode: 'MPS-01',
        conversationId: 'dm_a_b',
        lastDeliveredAtMs: 1300,
        lastReadAtMs: 1300,
        updatedAtMs: 1300,
      },
    },
  });
  assert.equal(readState.receiptStatus, 'READ');
  assert.equal(readState.readCount, 1);
});

runTest('Emergency broadcast read state NEVER triggers explicit acknowledgement', () => {
  const broadcastMsg: SchoolMessage = {
    messageId: 'msg_brd_1',
    conversationId: 'brd_school_emergency',
    schoolCode: 'MPS-01',
    senderUid: 'uidChairman',
    senderName: 'Chairman',
    senderRole: 'CHAIRMAN',
    text: 'Cyclone Red Alert: Move all students to ground floor.',
    kind: 'EMERGENCY_BROADCAST',
    priority: 'CRITICAL',
    requiresAck: true,
    category: 'CYCLONE',
    targetUids: ['uidT1', 'uidT2'],
    clientRequestId: 'msg_brd_1',
    createdAtMs: 2000,
  };

  const readStatesByUid: Record<string, ConversationReadState> = {
    uidT1: {
      uid: 'uidT1',
      schoolCode: 'MPS-01',
      conversationId: 'brd_school_emergency',
      lastDeliveredAtMs: 2500,
      lastReadAtMs: 2500,
      updatedAtMs: 2500,
    },
    uidT2: {
      uid: 'uidT2',
      schoolCode: 'MPS-01',
      conversationId: 'brd_school_emergency',
      lastDeliveredAtMs: 2600,
      lastReadAtMs: 2600,
      updatedAtMs: 2600,
    },
  };

  const summaryBeforeAck = computeEmergencyAckSummary({
    message: broadcastMsg,
    participantUids: ['uidChairman', 'uidT1', 'uidT2'],
    currentUid: 'uidT1',
    acknowledgements: [],
    readStatesByUid,
  });
  assert.equal(summaryBeforeAck.readCount, 2);
  assert.equal(summaryBeforeAck.acknowledgedCount, 0);
  assert.equal(summaryBeforeAck.pendingCount, 2);
  assert.equal(summaryBeforeAck.didCurrentTeacherAck, false);

  const acks: MessageAcknowledgement[] = [
    {
      messageId: 'msg_brd_1',
      conversationId: 'brd_school_emergency',
      schoolCode: 'MPS-01',
      teacherUid: 'uidT1',
      teacherName: 'Priya Nair',
      acknowledged: true,
      acknowledgedAtMs: 3000,
    },
  ];
  const summaryAfterT1Ack = computeEmergencyAckSummary({
    message: broadcastMsg,
    participantUids: ['uidChairman', 'uidT1', 'uidT2'],
    currentUid: 'uidT1',
    acknowledgements: acks,
    readStatesByUid,
  });
  assert.equal(summaryAfterT1Ack.acknowledgedCount, 1);
  assert.equal(summaryAfterT1Ack.pendingCount, 1);
  assert.equal(summaryAfterT1Ack.didCurrentTeacherAck, true);
});

runTest('Live safety summary counts NOT_RESPONDED accurately and never treats missing report as safe', () => {
  const approvedTeachers = [
    { uid: 't1', fullName: 'Anita Rao', designation: 'Marshal', assignedLocation: 'Block A' },
    { uid: 't2', fullName: 'Bala Singh', designation: 'Coach', assignedLocation: 'Field' },
    { uid: 't3', fullName: 'Chitra Nair', designation: 'Science', assignedLocation: 'Lab 2' },
  ];

  const reports: Record<string, LiveSafetyReport> = {
    t2: {
      uid: 't2',
      schoolCode: 'MPS-01',
      teacherName: 'Bala Singh',
      designation: 'Coach',
      status: 'REACHED_PLACE',
      locationConsent: 'SKIPPED',
      updatedAtMs: 5000,
    },
    t3: {
      uid: 't3',
      schoolCode: 'MPS-01',
      teacherName: 'Chitra Nair',
      designation: 'Science',
      status: 'NEED_HELP',
      locationConsent: 'GRANTED',
      lat: 12.923,
      lng: 79.135,
      accuracyMeters: 14,
      updatedAtMs: 6000,
    },
  };

  const summary = computeLiveSafetySummary(approvedTeachers, reports);
  assert.equal(summary.totalTeachers, 3);
  assert.equal(summary.needHelpCount, 1);
  assert.equal(summary.reachedPlaceCount, 1);
  assert.equal(summary.notRespondedCount, 1);
  assert.equal(summary.rows[0].uid, 't3');
  assert.equal(summary.rows[1].uid, 't1');
  assert.equal(summary.rows[1].status, 'NOT_RESPONDED');
  assert.equal(summary.rows[2].uid, 't2');
});

runTest('Safety status authorization enforces self-only Teacher updates and Chairman reset-only', () => {
  assert.equal(
    canTransitionSafetyStatus({
      actorRole: 'TEACHER',
      actorUid: 't1',
      targetTeacherUid: 't2',
      nextStatus: 'NEED_HELP',
    }).allowed,
    false
  );
  assert.equal(
    canTransitionSafetyStatus({
      actorRole: 'TEACHER',
      actorUid: 't1',
      targetTeacherUid: 't1',
      nextStatus: 'REACHED_PLACE',
    }).allowed,
    true
  );
  assert.equal(
    canTransitionSafetyStatus({
      actorRole: 'CHAIRMAN',
      actorUid: 'c1',
      targetTeacherUid: 't1',
      nextStatus: 'REACHED_PLACE',
    }).allowed,
    false
  );
  assert.equal(
    canTransitionSafetyStatus({
      actorRole: 'CHAIRMAN',
      actorUid: 'c1',
      targetTeacherUid: 't1',
      nextStatus: 'NOT_RESPONDED',
    }).allowed,
    true
  );
});

runTest('Firestore error helpers recognize permission-denied, missing-index, and unwrap JSON cleanly', () => {
  const serializedPermErr = new Error(
    JSON.stringify({
      error: 'Missing or insufficient permissions.',
      operationType: 'write',
      path: 'schools/SS-VEL-9066/conversations/grp_all_teachers/messages/msg_123',
    })
  );
  assert.equal(isFirestorePermissionDenied(serializedPermErr), true);
  assert.equal(isFirestorePermissionDenied({ code: 'permission-denied' }), true);
  assert.equal(
    isFirestoreMissingIndex({ code: 'failed-precondition', message: 'The query requires an index' }),
    true
  );

  const formatted = formatMessagingErrorForUser(serializedPermErr);
  assert.equal(formatted.includes('{'), false);
  assert.equal(formatted.toLowerCase().includes('approved'), true);
  assert.equal(formatted.includes('write: schools/SS-VEL-9066/conversations/grp_all_teachers/messages/msg_123'), true);
});

runTest('Geolocation accuracy clamping and headcount bounds match Firestore schema limits', () => {
  assert.equal(clampAccuracyMeters(undefined), undefined);
  assert.equal(clampAccuracyMeters(Number.NaN), undefined);
  assert.equal(clampAccuracyMeters(-5), undefined);
  assert.equal(clampAccuracyMeters(14.7), 15);
  assert.equal(clampAccuracyMeters(250000), 100000);

  assert.equal(DEFAULT_INSTITUTIONAL_CHANNEL_IDS.length, 7);
  assert.equal(
    validateStudentHeadcount({
      totalAssigned: 5001,
      safelyEvacuated: 5000,
      missingCount: 0,
      needsAssistanceCount: 0,
      assemblyPoint: 'North Ground',
    }).valid,
    false
  );
});

runTest('targetUids sanitization, Firestore ID regex, and DIRECT privacy compose guard', () => {
  assert.equal(isValidFirestoreDocId('U4roDv35IPO7pN9cNRx3mIhjIM93'), true);
  assert.equal(isValidFirestoreDocId('bad uid@email.com'), false);
  assert.equal(isValidFirestoreDocId(''), false);

  const sanitized = sanitizeTargetUids(
    ['U4roDv35IPO7pN9cNRx3mIhjIM93', 'teacher_1', 'invalid space id', 'teacher_1', 'teacher-2'],
    'U4roDv35IPO7pN9cNRx3mIhjIM93'
  );
  assert.deepEqual(sanitized, ['teacher_1', 'teacher-2']);

  assert.equal(
    canComposeInConversation(
      { conversationType: 'DIRECT', participantUids: ['teacher_1', 'teacher_2'] },
      'U4roDv35IPO7pN9cNRx3mIhjIM93'
    ),
    false
  );
  assert.equal(
    canComposeInConversation(
      { conversationType: 'DIRECT', participantUids: ['U4roDv35IPO7pN9cNRx3mIhjIM93', 'teacher_2'] },
      'U4roDv35IPO7pN9cNRx3mIhjIM93'
    ),
    true
  );
  assert.equal(
    canComposeInConversation(
      { conversationType: 'GROUP', participantUids: ['teacher_1'] },
      'U4roDv35IPO7pN9cNRx3mIhjIM93'
    ),
    true
  );
});

runTest('Outgoing message payload validator enforces exact Firestore schema and role constraints', () => {
  const schoolCode = 'SS-VEL-9066';
  const conversationId = 'grp_1795630094020_17fd2c56b620';
  const messageId = 'msg_1795713308464_0dbca79c7488';
  const teacherUid = 'barath_k_uid_123';
  const chairmanUid = 'U4roDv35IPO7pN9cNRx3mIhjIM93';

  const teacherChatPayload: Record<string, unknown> = {
    messageId,
    conversationId,
    schoolCode,
    senderUid: teacherUid,
    senderName: 'barath.k',
    senderRole: 'TEACHER',
    text: 'All students in Lab 1 accounted for.',
    kind: 'CHAT',
    priority: 'NORMAL',
    requiresAck: false,
    targetUids: [chairmanUid],
    clientRequestId: messageId,
    createdAt: { _methodName: 'serverTimestamp' },
  };
  assert.deepEqual(
    validateOutgoingMessagePayload(teacherChatPayload, {
      schoolCode,
      conversationId,
      messageId,
      authUid: teacherUid,
    }),
    { valid: true, failedChecks: [] }
  );

  // Teacher cannot elevate priority or require broadcast acknowledgement
  assert.equal(
    validateOutgoingMessagePayload(
      { ...teacherChatPayload, priority: 'CRITICAL' },
      { schoolCode, conversationId, messageId, authUid: teacherUid }
    ).valid,
    false
  );
  assert.equal(
    validateOutgoingMessagePayload(
      { ...teacherChatPayload, requiresAck: true },
      { schoolCode, conversationId, messageId, authUid: teacherUid }
    ).valid,
    false
  );
  // Disallowed / undefined field must fail
  assert.equal(
    validateOutgoingMessagePayload(
      { ...teacherChatPayload, extraField: 'unexpected' },
      { schoolCode, conversationId, messageId, authUid: teacherUid }
    ).valid,
    false
  );

  // Chairman official emergency broadcast payload succeeds
  const chairmanBroadcastPayload: Record<string, unknown> = {
    messageId: 'msg_brd_test_01',
    conversationId: 'brd_school_emergency',
    schoolCode,
    senderUid: chairmanUid,
    senderName: 'Chairman Nithish',
    senderRole: 'CHAIRMAN',
    text: 'Move all classes to North Assembly Ground immediately.',
    kind: 'EMERGENCY_BROADCAST',
    priority: 'CRITICAL',
    requiresAck: true,
    category: 'EVACUATION',
    targetScopeLabel: 'All Approved Teachers',
    targetUids: [teacherUid],
    clientRequestId: 'msg_brd_test_01',
    createdAt: { _methodName: 'serverTimestamp' },
  };
  assert.deepEqual(
    validateOutgoingMessagePayload(chairmanBroadcastPayload, {
      schoolCode,
      conversationId: 'brd_school_emergency',
      messageId: 'msg_brd_test_01',
      authUid: chairmanUid,
    }),
    { valid: true, failedChecks: [] }
  );
});

runTest('Firestore rules keep messages allow create strictly within document lookup budget without weakening security', () => {
  const rulesText = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');

  // Verify security invariants remain enforced
  assert.equal(rulesText.includes('request.auth.token.email_verified == true'), true);
  assert.equal(rulesText.includes("memberData.status == 'APPROVED'"), true);
  assert.equal(rulesText.includes('schoolData.chairmanUid == request.auth.uid'), true);
  assert.equal(rulesText.includes('canCreateConversationMessage(schoolCode, conversationId, incoming())'), true);

  // Extract canCreateConversationMessage body and ensure at most 3 get*() and 3 exists() calls
  const fnMatch = rulesText.match(
    /function canCreateConversationMessage\([^)]*\)\s*\{([\s\S]*?)\n\s*\}/
  );
  assert.ok(fnMatch, 'canCreateConversationMessage helper must exist in firestore.rules');
  const fnBody = fnMatch[1];
  const existsCount = (fnBody.match(/\bexists\(/g) || []).length;
  const getterCount = (fnBody.match(/\bget(School|Member|Conversation|ConversationMessage)?\(/g) || []).length;
  assert.ok(existsCount <= 3, `Expected <= 3 exists() calls in canCreateConversationMessage, got ${existsCount}`);
  assert.ok(getterCount <= 3, `Expected <= 3 get*() calls in canCreateConversationMessage, got ${getterCount}`);
});

runTest('Message delivery states cover all 5 states: SENDING, SENT, DELIVERED, READ, FAILED', () => {
  const baseMsg: SchoolMessage = {
    messageId: 'msg_state_1',
    conversationId: 'grp_all_teachers',
    schoolCode: 'SS-VEL-9066',
    senderUid: 'chairman_uid',
    senderName: 'Chairman Nithish',
    senderRole: 'CHAIRMAN',
    text: 'Assembly check',
    kind: 'CHAT',
    priority: 'NORMAL',
    requiresAck: false,
    targetUids: ['teacher_uid_1'],
    clientRequestId: 'msg_state_1',
    createdAtMs: 5000,
  };

  // 1. SENDING (pendingWrite or deliveryStatus SENDING)
  assert.equal(
    computeMessageDeliveryState({
      message: { ...baseMsg, deliveryStatus: 'SENDING', pendingWrite: true },
      participantUids: ['chairman_uid', 'teacher_uid_1'],
      readStatesByUid: {},
    }).receiptStatus,
    'SENDING'
  );

  // 2. FAILED
  assert.equal(
    computeMessageDeliveryState({
      message: { ...baseMsg, deliveryStatus: 'FAILED', sendError: 'Network offline' },
      participantUids: ['chairman_uid', 'teacher_uid_1'],
      readStatesByUid: {},
    }).receiptStatus,
    'FAILED'
  );

  // 3. SENT (confirmed by server, no recipient readStates >= createdAtMs)
  assert.equal(
    computeMessageDeliveryState({
      message: baseMsg,
      participantUids: ['chairman_uid', 'teacher_uid_1'],
      readStatesByUid: {},
    }).receiptStatus,
    'SENT'
  );

  // 4. DELIVERED
  assert.equal(
    computeMessageDeliveryState({
      message: baseMsg,
      participantUids: ['chairman_uid', 'teacher_uid_1'],
      readStatesByUid: {
        teacher_uid_1: {
          uid: 'teacher_uid_1',
          schoolCode: 'SS-VEL-9066',
          conversationId: 'grp_all_teachers',
          lastDeliveredAtMs: 5500,
          lastReadAtMs: null,
          updatedAtMs: 5500,
        },
      },
    }).receiptStatus,
    'DELIVERED'
  );

  // 5. READ
  assert.equal(
    computeMessageDeliveryState({
      message: baseMsg,
      participantUids: ['chairman_uid', 'teacher_uid_1'],
      readStatesByUid: {
        teacher_uid_1: {
          uid: 'teacher_uid_1',
          schoolCode: 'SS-VEL-9066',
          conversationId: 'grp_all_teachers',
          lastDeliveredAtMs: 6000,
          lastReadAtMs: 6000,
          updatedAtMs: 6000,
        },
      },
    }).receiptStatus,
    'READ'
  );
});

runTest('Deterministic ID outbox merge preserves interrupted messages and deduplicates upon Firestore confirmation', () => {
  const queuedItem: OutboxQueuedMessage = {
    clientRequestId: 'msg_1795800000000_detid001',
    schoolCode: 'SS-VEL-9066',
    conversationId: 'grp_emergency_command',
    conversationType: 'GROUP',
    senderUid: 'teacher_uid',
    senderName: 'barath.k',
    senderRole: 'TEACHER',
    text: 'Classroom 4B evacuated cleanly.',
    kind: 'CHAT',
    priority: 'NORMAL',
    requiresAck: false,
    targetUids: ['chairman_uid'],
    createdAtMs: 10000,
    lastAttemptAtMs: 10500,
    status: 'FAILED',
    retryCount: 1,
    retryable: true,
    lastError: 'Device is currently offline.',
  };

  // While offline: outbox FAILED entry appears in thread without duplicate
  const offlineMerged = mergeLiveAndOutboxMessages([], [queuedItem], 'grp_emergency_command');
  assert.equal(offlineMerged.length, 1);
  assert.equal(offlineMerged[0].deliveryStatus, 'FAILED');
  assert.equal(offlineMerged[0].clientRequestId, 'msg_1795800000000_detid001');

  // If Firestore has only local pendingWrite=true snapshot, status stays SENDING (never claims SENT)
  const pendingSnap: SchoolMessage = {
    ...offlineMerged[0],
    pendingWrite: true,
    deliveryStatus: undefined,
  };
  const pendingMerged = mergeLiveAndOutboxMessages(
    [pendingSnap],
    [{ ...queuedItem, status: 'SENDING' }],
    'grp_emergency_command'
  );
  assert.equal(pendingMerged.length, 1);
  assert.equal(
    computeMessageDeliveryState({
      message: pendingMerged[0],
      participantUids: ['teacher_uid', 'chairman_uid'],
      readStatesByUid: {},
    }).receiptStatus,
    'SENDING'
  );

  // Once Firestore confirms server commit (pendingWrite=false), outbox entry is superseded cleanly with 1 item
  const confirmedServerMsg: SchoolMessage = {
    ...pendingSnap,
    pendingWrite: false,
    createdAtMs: 10900,
  };
  const confirmedMerged = mergeLiveAndOutboxMessages(
    [confirmedServerMsg],
    [queuedItem],
    'grp_emergency_command'
  );
  assert.equal(confirmedMerged.length, 1);
  assert.equal(confirmedMerged[0].deliveryStatus, undefined);
  assert.equal(
    computeMessageDeliveryState({
      message: confirmedMerged[0],
      participantUids: ['teacher_uid', 'chairman_uid'],
      readStatesByUid: {},
    }).receiptStatus,
    'SENT'
  );
});

runTest('Transient network errors are retryable while Firestore permission-denied errors are non-retryable', () => {
  assert.equal(isTransientMessagingError({ code: 'unavailable', message: 'Backend unavailable' }), true);
  assert.equal(isTransientMessagingError(new Error('Failed to get document because the client is offline.')), true);
  assert.equal(isTransientMessagingError({ code: 'deadline-exceeded', message: 'Request timed out' }), true);
  assert.equal(
    isTransientMessagingError(
      JSON.stringify({
        error: 'Missing or insufficient permissions.',
        code: 'permission-denied',
        retryable: false,
      })
    ),
    false
  );
  assert.equal(isTransientMessagingError({ code: 'permission-denied', message: 'Missing or insufficient permissions.' }), false);
});

runTest('Log redaction removes GPS coordinates, student headcounts, emails, tokens, and attachments', () => {
  const sensitivePayload: Record<string, unknown> = {
    messageId: 'msg_123',
    conversationId: 'grp_all_teachers',
    schoolCode: 'SS-VEL-9066',
    senderUid: 'uid_teacher_1',
    senderName: 'barath.k',
    senderRole: 'TEACHER',
    text: 'Student A safe at 12.92345, 79.13567 contact barath@school.edu Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig',
    kind: 'STUDENT_HEADCOUNT',
    priority: 'NORMAL',
    requiresAck: false,
    lat: 12.92345,
    lng: 79.13567,
    accuracyMeters: 12,
    locationCapturedAtMs: 1795800000000,
    locationTag: 'Science Block Stairwell 2',
    assemblyPoint: 'North Ground Gate',
    headcountTotal: 42,
    headcountEvacuated: 40,
    headcountMissing: 2,
    headcountNeedsAssistance: 0,
    email: 'barath.k@school.edu',
    fcmToken: 'fcm-secret-token-xyz-999',
    attachmentName: 'class-roster-grade8.png',
    attachmentMimeType: 'image/png',
    attachmentSizeBytes: 84210,
    attachmentDataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAUA',
    targetUids: ['uid_chairman_1'],
    clientRequestId: 'msg_123',
    createdAt: { _methodName: 'serverTimestamp' },
  };

  const redacted = redactSensitiveFieldsForLog(sensitivePayload);
  const serialized = JSON.stringify(redacted);

  assert.equal(serialized.includes('12.92345'), false);
  assert.equal(serialized.includes('79.13567'), false);
  assert.equal(serialized.includes('barath.k@school.edu'), false);
  assert.equal(serialized.includes('fcm-secret-token-xyz-999'), false);
  assert.equal(serialized.includes('iVBORw0KGgo'), false);
  assert.equal(serialized.includes('class-roster-grade8.png'), false);
  assert.equal(serialized.includes('Science Block Stairwell 2'), false);
  assert.equal(serialized.includes('North Ground Gate'), false);
  assert.equal(redacted.headcountTotal, '[REDACTED_STUDENT_INFO]');
  assert.equal(redacted.headcountMissing, '[REDACTED_STUDENT_INFO]');
  assert.equal(redacted.lat, '[REDACTED_GPS]');
  assert.equal(redacted.lng, '[REDACTED_GPS]');
  assert.equal(redacted.email, '[REDACTED_EMAIL]');
  assert.equal(redacted.fcmToken, '[REDACTED_TOKEN]');
  assert.equal(redacted.attachmentDataUrl, '[REDACTED_ATTACHMENT len=50]');
  assert.equal(redacted.messageId, 'msg_123');
  assert.equal(redacted.schoolCode, 'SS-VEL-9066');

  const redactedText = redactSensitiveTextForLog(
    'User nithish@school.edu token=secret123 lat=13.0827, 80.2707 data:image/jpeg;base64,ABCD1234'
  );
  assert.equal(redactedText.includes('nithish@school.edu'), false);
  assert.equal(redactedText.includes('secret123'), false);
  assert.equal(redactedText.includes('ABCD1234'), false);
  assert.equal(redactedText.includes('13.0827'), false);
});

runTest('Service enforces dev-only payload debug gating, deterministic server probe on retry, and no email logging', () => {
  const serviceText = readFileSync(resolve(process.cwd(), 'src/services/messagingFirebaseService.ts'), 'utf8');
  assert.equal(serviceText.includes('isDevDiagnosticsEnabled'), true);
  assert.equal(serviceText.includes('if (!isDevDiagnosticsEnabled(devOverride)) {\n    return fields;'), true);
  assert.equal(serviceText.includes('if (params.isRetry) {'), true);
  assert.equal(serviceText.includes('getDocFromServer(msgRef)'), true);
  assert.equal(serviceText.includes('redactSensitiveFieldsForLog'), true);
  assert.equal(serviceText.includes('redactSensitiveTextForLog'), true);
  // Ensure messaging service no longer calls handleFirestoreError (which logs raw email)
  assert.equal(serviceText.includes('handleFirestoreError'), false);
});

runTest('Chairman-to-Teacher and Teacher-to-Chairman separate-account GROUP messaging payloads and receipts validate end-to-end', () => {
  const schoolCode = 'SS-VEL-9066';
  const groupConvId = 'grp_emergency_command';
  const chairmanUid = 'uid_chairman_nithish';
  const teacherUid = 'uid_teacher_barath';
  const participants = [chairmanUid, teacherUid];

  // Step 1: Chairman creates message -> Teacher initially unread -> Teacher delivers & reads
  const chairmanMsgId = generateClientRequestId('msg');
  const chairmanPayload: Record<string, unknown> = {
    messageId: chairmanMsgId,
    conversationId: groupConvId,
    schoolCode,
    senderUid: chairmanUid,
    senderName: 'nithish',
    senderRole: 'CHAIRMAN',
    text: 'All teachers report assembly sector readiness in Emergency Command.',
    kind: 'CHAT',
    priority: 'NORMAL',
    requiresAck: false,
    targetUids: sanitizeTargetUids(participants, chairmanUid),
    clientRequestId: chairmanMsgId,
    createdAt: { _methodName: 'serverTimestamp' },
  };
  assert.deepEqual(
    validateOutgoingMessagePayload(chairmanPayload, {
      schoolCode,
      conversationId: groupConvId,
      messageId: chairmanMsgId,
      authUid: chairmanUid,
    }),
    { valid: true, failedChecks: [] }
  );

  // Step 2: Teacher replies using separate Teacher account -> validates cleanly under TEACHER role
  const teacherMsgId = generateClientRequestId('msg');
  const teacherReplyPayload: Record<string, unknown> = {
    messageId: teacherMsgId,
    conversationId: groupConvId,
    schoolCode,
    senderUid: teacherUid,
    senderName: 'barath.k',
    senderRole: 'TEACHER',
    text: 'Science Block evacuated. 34/34 students at North Ground.',
    kind: 'CHAT',
    priority: 'NORMAL',
    requiresAck: false,
    targetUids: sanitizeTargetUids(participants, teacherUid),
    clientRequestId: teacherMsgId,
    createdAt: { _methodName: 'serverTimestamp' },
  };
  assert.deepEqual(
    validateOutgoingMessagePayload(teacherReplyPayload, {
      schoolCode,
      conversationId: groupConvId,
      messageId: teacherMsgId,
      authUid: teacherUid,
    }),
    { valid: true, failedChecks: [] }
  );

  // Step 3: Verify Teacher reply state progression when Chairman receives & opens thread
  const teacherMsgModel: SchoolMessage = {
    messageId: teacherMsgId,
    conversationId: groupConvId,
    schoolCode,
    senderUid: teacherUid,
    senderName: 'barath.k',
    senderRole: 'TEACHER',
    text: String(teacherReplyPayload.text),
    kind: 'CHAT',
    priority: 'NORMAL',
    requiresAck: false,
    targetUids: [chairmanUid],
    clientRequestId: teacherMsgId,
    createdAtMs: 20000,
    pendingWrite: false,
  };
  assert.equal(
    computeMessageDeliveryState({
      message: teacherMsgModel,
      participantUids: participants,
      readStatesByUid: {},
    }).receiptStatus,
    'SENT'
  );
  assert.equal(
    computeMessageDeliveryState({
      message: teacherMsgModel,
      participantUids: participants,
      readStatesByUid: {
        [chairmanUid]: {
          uid: chairmanUid,
          schoolCode,
          conversationId: groupConvId,
          lastDeliveredAtMs: 21000,
          lastReadAtMs: 21500,
          updatedAtMs: 21500,
        },
      },
    }).receiptStatus,
    'READ'
  );
});

console.log(`ALL ${passed} MESSAGING & SAFETY UNIT TESTS PASSED.`);
