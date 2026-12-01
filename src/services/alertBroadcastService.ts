import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from './alertFirebase';
import {
  BLUEPRINT_LIMITS,
  EMERGENCY_BROADCAST_TEMPLATES,
  type EmergencyBroadcastCategory,
} from '../constants/emergencyBroadcasts';

export interface SchoolInstitutionRecord {
  schoolCode: string;
  schoolName: string;
  chairmanUid: string;
  chairmanName: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface InstitutionMemberRecord {
  uid: string;
  fullName: string;
  role: 'CHAIRMAN' | 'TEACHER';
  schoolCode: string;
  schoolName: string;
  chairmanUid?: string;
  designation: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'REVOKED';
  joinedAtMs: number;
  updatedAtMs: number;
}

export interface FirebaseEmergencyAlert {
  alertId: string;
  category: EmergencyBroadcastCategory;
  title: string;
  message: string;
  priority: 'CRITICAL';
  senderUid: string;
  senderName: string;
  schoolCode: string;
  schoolName: string;
  recipientUids: string[];
  totalRecipients: number;
  status: 'CREATED_NO_TEACHERS' | 'ACTIVE_BROADCAST';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AlertDeliveryReceiptRecord {
  alertId: string;
  schoolCode: string;
  senderUid: string;
  teacherUid: string;
  teacherName: string;
  delivered: boolean;
  deliveredAtMs: number | null;
  acknowledged: boolean;
  acknowledgedAtMs: number | null;
  updatedAtMs: number;
}

export interface BroadcastExecutionResult {
  success: boolean;
  alertId: string;
  totalRecipients: number;
  deliveredCount: number;
  acknowledgedCount: number;
  fcmPushSent: boolean;
  headline: string;
  details: string;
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

function clampString(value: string, maxLen: number, fallback: string): string {
  const trimmed = value.trim();
  if (!trimmed) return fallback.slice(0, maxLen);
  return trimmed.slice(0, maxLen);
}

export function normalizeSchoolCode(rawCode: string): string {
  const cleaned = rawCode
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, BLUEPRINT_LIMITS.SCHOOL_CODE_MAX);
  return cleaned;
}

export function assertValidSchoolCode(schoolCode: string): string {
  const normalized = normalizeSchoolCode(schoolCode);
  if (
    normalized.length < 3 ||
    normalized.length > BLUEPRINT_LIMITS.SCHOOL_CODE_MAX ||
    !BLUEPRINT_LIMITS.SCHOOL_CODE_PATTERN.test(normalized)
  ) {
    throw new Error(
      'Invalid School Code format. Use 3-32 uppercase letters, numbers, or hyphens (e.g., MPS-DEL-1102).'
    );
  }
  return normalized;
}

export async function fetchSchoolInstitution(
  rawSchoolCode: string
): Promise<SchoolInstitutionRecord | null> {
  const schoolCode = assertValidSchoolCode(rawSchoolCode);
  const path = `schools/${schoolCode}`;
  try {
    const snap = await getDoc(doc(db, 'schools', schoolCode));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      schoolCode: String(data.schoolCode),
      schoolName: String(data.schoolName),
      chairmanUid: String(data.chairmanUid),
      chairmanName: String(data.chairmanName),
      createdAtMs: toMillis(data.createdAt),
      updatedAtMs: toMillis(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchInstitutionMember(
  rawSchoolCode: string,
  uid: string
): Promise<InstitutionMemberRecord | null> {
  const schoolCode = assertValidSchoolCode(rawSchoolCode);
  const path = `schools/${schoolCode}/members/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'schools', schoolCode, 'members', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    const rawStatus = String(data.status || 'PENDING');
    const parsedStatus: InstitutionMemberRecord['status'] =
      rawStatus === 'APPROVED' || rawStatus === 'REJECTED' || rawStatus === 'REVOKED'
        ? rawStatus
        : 'PENDING';
    return {
      uid: String(data.uid),
      fullName: String(data.fullName),
      role: data.role === 'CHAIRMAN' ? 'CHAIRMAN' : 'TEACHER',
      schoolCode: String(data.schoolCode),
      schoolName: String(data.schoolName),
      chairmanUid: data.chairmanUid ? String(data.chairmanUid) : undefined,
      designation: String(data.designation || 'Faculty Member'),
      status: parsedStatus,
      joinedAtMs: toMillis(data.joinedAt),
      updatedAtMs: toMillis(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function initializeChairmanInstitution(params: {
  schoolCode: string;
  schoolName: string;
  chairmanName: string;
  designation?: string;
}): Promise<{ institution: SchoolInstitutionRecord; member: InstitutionMemberRecord }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Firebase authentication required. Please sign in with Google first.');
  }
  if (!user.emailVerified) {
    throw new Error('A verified Google email address is required to initialize an institution.');
  }

  const schoolCode = assertValidSchoolCode(params.schoolCode);
  const schoolName = clampString(
    params.schoolName,
    BLUEPRINT_LIMITS.SCHOOL_NAME_MAX,
    'SURAKSHA Registered School'
  );
  const fullName = clampString(
    params.chairmanName || user.displayName || 'Campus Chairman',
    BLUEPRINT_LIMITS.FULL_NAME_MAX,
    'Campus Chairman'
  );
  const designation = clampString(
    params.designation || 'Chairman / Campus Administrator',
    BLUEPRINT_LIMITS.DESIGNATION_MAX,
    'Chairman / Campus Administrator'
  );
  const email = clampString(
    user.email || 'unknown@suraksha.local',
    BLUEPRINT_LIMITS.EMAIL_MAX,
    'unknown@suraksha.local'
  );

  const path = `schools/${schoolCode}`;
  try {
    const existingSchool = await getDoc(doc(db, 'schools', schoolCode));
    if (existingSchool.exists()) {
      const existingData = existingSchool.data();
      if (existingData.chairmanUid !== user.uid) {
        throw new Error(
          `School Code ${schoolCode} is already registered to another Chairman account (${String(
            existingData.chairmanName || 'Administrator'
          )}).`
        );
      }
      const existingMember = await fetchInstitutionMember(schoolCode, user.uid);
      if (existingMember) {
        return {
          institution: {
            schoolCode,
            schoolName: String(existingData.schoolName),
            chairmanUid: String(existingData.chairmanUid),
            chairmanName: String(existingData.chairmanName),
            createdAtMs: toMillis(existingData.createdAt),
            updatedAtMs: toMillis(existingData.updatedAt),
          },
          member: existingMember,
        };
      }
    }

    const batch = writeBatch(db);
    const schoolRef = doc(db, 'schools', schoolCode);
    const memberRef = doc(db, 'schools', schoolCode, 'members', user.uid);
    const privateRef = doc(db, 'schools', schoolCode, 'members', user.uid, 'private', 'contact');

    if (!existingSchool.exists()) {
      batch.set(schoolRef, {
        schoolCode,
        schoolName,
        chairmanUid: user.uid,
        chairmanName: fullName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(memberRef, {
      uid: user.uid,
      fullName,
      role: 'CHAIRMAN',
      schoolCode,
      schoolName,
      chairmanUid: user.uid,
      designation,
      status: 'APPROVED',
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(privateRef, {
      uid: user.uid,
      email,
      schoolCode,
      chairmanUid: user.uid,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    const now = Date.now();
    return {
      institution: {
        schoolCode,
        schoolName,
        chairmanUid: user.uid,
        chairmanName: fullName,
        createdAtMs: now,
        updatedAtMs: now,
      },
      member: {
        uid: user.uid,
        fullName,
        role: 'CHAIRMAN',
        schoolCode,
        schoolName,
        chairmanUid: user.uid,
        designation,
        status: 'APPROVED',
        joinedAtMs: now,
        updatedAtMs: now,
      },
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('already registered to another Chairman')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function enrollTeacherInInstitution(params: {
  schoolCode: string;
  fullName: string;
  designation?: string;
}): Promise<{ institution: SchoolInstitutionRecord; member: InstitutionMemberRecord }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Firebase authentication required. Please sign in with Google first.');
  }
  if (!user.emailVerified) {
    throw new Error('A verified Google email address is required to enroll as a Teacher.');
  }

  const schoolCode = assertValidSchoolCode(params.schoolCode);
  const path = `schools/${schoolCode}/members/${user.uid}`;

  try {
    const institution = await fetchSchoolInstitution(schoolCode);
    if (!institution) {
      throw new Error(
        `Institution ${schoolCode} has not been initialized in Firebase by a Chairman yet. Ask your institution's Chairman to open Alert Management and initialize ${schoolCode} first.`
      );
    }

    if (institution.chairmanUid === user.uid) {
      throw new Error(
        `This Google account (${user.email}) is already registered as the Chairman of ${institution.schoolName} (${schoolCode}). To test Teacher receiving & acknowledgement, sign in with a separate Google account in Teacher role.`
      );
    }

    const existingMember = await fetchInstitutionMember(schoolCode, user.uid);
    if (existingMember) {
      return { institution, member: existingMember };
    }

    const fullName = clampString(
      params.fullName || user.displayName || 'Registered Teacher',
      BLUEPRINT_LIMITS.FULL_NAME_MAX,
      'Registered Teacher'
    );
    const designation = clampString(
      params.designation || 'Faculty / Floor Marshal',
      BLUEPRINT_LIMITS.DESIGNATION_MAX,
      'Faculty / Floor Marshal'
    );
    const email = clampString(
      user.email || 'teacher@suraksha.local',
      BLUEPRINT_LIMITS.EMAIL_MAX,
      'teacher@suraksha.local'
    );

    const batch = writeBatch(db);
    const memberRef = doc(db, 'schools', schoolCode, 'members', user.uid);
    const privateRef = doc(db, 'schools', schoolCode, 'members', user.uid, 'private', 'contact');

    batch.set(memberRef, {
      uid: user.uid,
      fullName,
      role: 'TEACHER',
      schoolCode,
      schoolName: institution.schoolName.slice(0, BLUEPRINT_LIMITS.SCHOOL_NAME_MAX),
      designation,
      status: 'PENDING',
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(privateRef, {
      uid: user.uid,
      email,
      schoolCode,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    const now = Date.now();
    return {
      institution,
      member: {
        uid: user.uid,
        fullName,
        role: 'TEACHER',
        schoolCode,
        schoolName: institution.schoolName,
        designation,
        status: 'PENDING',
        joinedAtMs: now,
        updatedAtMs: now,
      },
    };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('not been initialized') ||
        error.message.includes('already registered as the Chairman'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeSchoolTeachers(
  rawSchoolCode: string,
  _chairmanUid: string,
  onUpdate: (teachers: InstitutionMemberRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const schoolCode = assertValidSchoolCode(rawSchoolCode);
  const path = `schools/${schoolCode}/members`;
  const q = query(collection(db, 'schools', schoolCode, 'members'));

  return onSnapshot(
    q,
    (snapshot) => {
      const teachers: InstitutionMemberRecord[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        if (d.role === 'TEACHER' && d.status === 'APPROVED') {
          teachers.push({
            uid: String(d.uid),
            fullName: String(d.fullName),
            role: 'TEACHER',
            schoolCode: String(d.schoolCode),
            schoolName: String(d.schoolName),
            chairmanUid: d.chairmanUid ? String(d.chairmanUid) : undefined,
            designation: String(d.designation || 'Teacher'),
            status: 'APPROVED',
            joinedAtMs: toMillis(d.joinedAt),
            updatedAtMs: toMillis(d.updatedAt),
          });
        }
      });
      teachers.sort((a, b) => b.joinedAtMs - a.joinedAtMs);
      onUpdate(teachers);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function broadcastEmergencyAlertToSchool(params: {
  category: EmergencyBroadcastCategory;
  schoolCode: string;
  schoolName: string;
  senderName: string;
}): Promise<BroadcastExecutionResult> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required: Sign in with your Chairman Google account.');
  }
  if (!user.emailVerified) {
    throw new Error('Verified Google email required to authorize emergency broadcast.');
  }

  const schoolCode = assertValidSchoolCode(params.schoolCode);
  const template = EMERGENCY_BROADCAST_TEMPLATES[params.category];
  if (!template) {
    throw new Error('Unsupported emergency category.');
  }

  // Step 1 & 2: Verify Chairman authority and fetch eligible registered teachers in same institution
  const membersPath = `schools/${schoolCode}/members`;
  let registeredTeachers: InstitutionMemberRecord[] = [];
  let verifiedInstitutionName = clampString(
    params.schoolName,
    BLUEPRINT_LIMITS.SCHOOL_NAME_MAX,
    'SURAKSHA Institution'
  );

  try {
    const memberSnap = await getDoc(doc(db, 'schools', schoolCode, 'members', user.uid));
    if (
      !memberSnap.exists() ||
      memberSnap.data().role !== 'CHAIRMAN' ||
      memberSnap.data().status !== 'APPROVED'
    ) {
      throw new Error(
        'Access Denied: Only an approved Chairman registered for this institution can broadcast emergency alerts.'
      );
    }
    verifiedInstitutionName = clampString(
      String(memberSnap.data().schoolName || verifiedInstitutionName),
      BLUEPRINT_LIMITS.SCHOOL_NAME_MAX,
      verifiedInstitutionName
    );

    const seenRecipientUids = new Set<string>();
    const membersQuery = query(collection(db, 'schools', schoolCode, 'members'));
    const membersSnap = await getDocs(membersQuery);
    membersSnap.forEach((docSnap) => {
      const d = docSnap.data();
      const uid = String(d.uid || '');
      if (
        d.role === 'TEACHER' &&
        d.schoolCode === schoolCode &&
        d.status === 'APPROVED' &&
        uid !== user.uid &&
        !seenRecipientUids.has(uid) &&
        /^[a-zA-Z0-9_-]{1,128}$/.test(uid)
      ) {
        seenRecipientUids.add(uid);
        registeredTeachers.push({
          uid,
          fullName: String(d.fullName),
          role: 'TEACHER',
          schoolCode: String(d.schoolCode),
          schoolName: String(d.schoolName),
          chairmanUid: d.chairmanUid ? String(d.chairmanUid) : undefined,
          designation: String(d.designation || 'Teacher'),
          status: 'APPROVED',
          joinedAtMs: toMillis(d.joinedAt),
          updatedAtMs: toMillis(d.updatedAt),
        });
      }
    });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Access Denied:')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.LIST, membersPath);
  }

  const cappedTeachers = registeredTeachers.slice(0, BLUEPRINT_LIMITS.RECIPIENTS_MAX);
  const recipientUids = cappedTeachers.map((t) => t.uid);
  const totalRecipients = recipientUids.length;

  // Step 3: Create unique emergency announcement record + per-teacher pending receipts atomically
  const randomTag = Math.random().toString(36).slice(2, 7).toUpperCase();
  const alertId = `ALT_${Date.now()}_${randomTag}`;
  const alertPath = `schools/${schoolCode}/alerts/${alertId}`;

  const senderName = clampString(
    params.senderName || user.displayName || 'Chairman / Campus Administrator',
    BLUEPRINT_LIMITS.SENDER_NAME_MAX,
    'Chairman / Campus Administrator'
  );
  const title = clampString(template.officialTitle, BLUEPRINT_LIMITS.TITLE_MAX, template.officialTitle);
  const message = clampString(template.officialMessage, BLUEPRINT_LIMITS.MESSAGE_MAX, template.officialMessage);
  const status = totalRecipients > 0 ? 'ACTIVE_BROADCAST' : 'CREATED_NO_TEACHERS';

  try {
    const batch = writeBatch(db);
    const alertRef = doc(db, 'schools', schoolCode, 'alerts', alertId);

    batch.set(alertRef, {
      alertId,
      category: template.category,
      title,
      message,
      priority: 'CRITICAL',
      senderUid: user.uid,
      senderName,
      schoolCode,
      schoolName: verifiedInstitutionName,
      recipientUids,
      totalRecipients,
      status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const teacher of cappedTeachers) {
      const receiptRef = doc(db, 'schools', schoolCode, 'alerts', alertId, 'receipts', teacher.uid);
      batch.set(receiptRef, {
        alertId,
        schoolCode,
        senderUid: user.uid,
        teacherUid: teacher.uid,
        teacherName: clampString(teacher.fullName, BLUEPRINT_LIMITS.FULL_NAME_MAX, 'Teacher'),
        delivered: false,
        acknowledged: false,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    if (totalRecipients === 0) {
      return {
        success: true,
        alertId,
        totalRecipients: 0,
        deliveredCount: 0,
        acknowledgedCount: 0,
        fcmPushSent: false,
        headline: `Alert Record Created (${alertId}) — 0 Registered Teachers Enrolled`,
        details:
          'Announcement saved to Firebase Firestore, but 0 registered teacher accounts were found in this institution yet. Teachers must enroll with this School Code to receive live broadcasts. No push or teacher delivery occurred.',
      };
    }

    return {
      success: true,
      alertId,
      totalRecipients,
      deliveredCount: 0,
      acknowledgedCount: 0,
      fcmPushSent: false,
      headline: `Emergency Broadcast Queued in Firestore (${alertId})`,
      details: `Announcement saved to Firestore for ${totalRecipients} registered teacher${
        totalRecipients === 1 ? '' : 's'
      } in ${verifiedInstitutionName}. Live delivery and acknowledgement counts update automatically as teacher dashboards receive the record. (FCM web push is not configured in this project.)`,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, alertPath);
  }
}

export function subscribeChairmanBroadcasts(
  rawSchoolCode: string,
  chairmanUid: string,
  onUpdate: (alerts: FirebaseEmergencyAlert[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const schoolCode = assertValidSchoolCode(rawSchoolCode);
  const path = `schools/${schoolCode}/alerts`;
  const q = query(
    collection(db, 'schools', schoolCode, 'alerts'),
    where('schoolCode', '==', schoolCode),
    where('senderUid', '==', chairmanUid)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: FirebaseEmergencyAlert[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        items.push({
          alertId: String(d.alertId),
          category: d.category as EmergencyBroadcastCategory,
          title: String(d.title),
          message: String(d.message),
          priority: 'CRITICAL',
          senderUid: String(d.senderUid),
          senderName: String(d.senderName),
          schoolCode: String(d.schoolCode),
          schoolName: String(d.schoolName),
          recipientUids: Array.isArray(d.recipientUids) ? d.recipientUids.map(String) : [],
          totalRecipients: Number(d.totalRecipients || 0),
          status:
            d.status === 'CREATED_NO_TEACHERS' ? 'CREATED_NO_TEACHERS' : 'ACTIVE_BROADCAST',
          createdAtMs: toMillis(d.createdAt),
          updatedAtMs: toMillis(d.updatedAt),
        });
      });
      items.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeAlertReceiptsForChairman(
  rawSchoolCode: string,
  alertId: string,
  chairmanUid: string,
  onUpdate: (receipts: AlertDeliveryReceiptRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const schoolCode = assertValidSchoolCode(rawSchoolCode);
  const path = `schools/${schoolCode}/alerts/${alertId}/receipts`;
  const q = query(
    collection(db, 'schools', schoolCode, 'alerts', alertId, 'receipts'),
    where('schoolCode', '==', schoolCode),
    where('alertId', '==', alertId),
    where('senderUid', '==', chairmanUid)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const rows: AlertDeliveryReceiptRecord[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        rows.push({
          alertId: String(d.alertId),
          schoolCode: String(d.schoolCode),
          senderUid: String(d.senderUid),
          teacherUid: String(d.teacherUid),
          teacherName: String(d.teacherName),
          delivered: Boolean(d.delivered),
          deliveredAtMs: toNullableMillis(d.deliveredAt),
          acknowledged: Boolean(d.acknowledged),
          acknowledgedAtMs: toNullableMillis(d.acknowledgedAt),
          updatedAtMs: toMillis(d.updatedAt),
        });
      });
      rows.sort((a, b) => a.teacherName.localeCompare(b.teacherName));
      onUpdate(rows);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeTeacherAlerts(
  rawSchoolCode: string,
  teacherUid: string,
  onUpdate: (alerts: FirebaseEmergencyAlert[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const schoolCode = assertValidSchoolCode(rawSchoolCode);
  const path = `schools/${schoolCode}/alerts`;
  const q = query(
    collection(db, 'schools', schoolCode, 'alerts'),
    where('schoolCode', '==', schoolCode),
    where('recipientUids', 'array-contains', teacherUid)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: FirebaseEmergencyAlert[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        items.push({
          alertId: String(d.alertId),
          category: d.category as EmergencyBroadcastCategory,
          title: String(d.title),
          message: String(d.message),
          priority: 'CRITICAL',
          senderUid: String(d.senderUid),
          senderName: String(d.senderName),
          schoolCode: String(d.schoolCode),
          schoolName: String(d.schoolName),
          recipientUids: Array.isArray(d.recipientUids) ? d.recipientUids.map(String) : [],
          totalRecipients: Number(d.totalRecipients || 0),
          status:
            d.status === 'CREATED_NO_TEACHERS' ? 'CREATED_NO_TEACHERS' : 'ACTIVE_BROADCAST',
          createdAtMs: toMillis(d.createdAt),
          updatedAtMs: toMillis(d.updatedAt),
        });
      });
      items.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeTeacherOwnReceipt(
  rawSchoolCode: string,
  alertId: string,
  teacherUid: string,
  onUpdate: (receipt: AlertDeliveryReceiptRecord | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const schoolCode = assertValidSchoolCode(rawSchoolCode);
  const path = `schools/${schoolCode}/alerts/${alertId}/receipts/${teacherUid}`;
  const receiptRef = doc(db, 'schools', schoolCode, 'alerts', alertId, 'receipts', teacherUid);

  return onSnapshot(
    receiptRef,
    (docSnap) => {
      if (!docSnap.exists()) {
        onUpdate(null);
        return;
      }
      const d = docSnap.data();
      onUpdate({
        alertId: String(d.alertId),
        schoolCode: String(d.schoolCode),
        senderUid: String(d.senderUid),
        teacherUid: String(d.teacherUid),
        teacherName: String(d.teacherName),
        delivered: Boolean(d.delivered),
        deliveredAtMs: toNullableMillis(d.deliveredAt),
        acknowledged: Boolean(d.acknowledged),
        acknowledgedAtMs: toNullableMillis(d.acknowledgedAt),
        updatedAtMs: toMillis(d.updatedAt),
      });
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function markReceiptDelivered(
  rawSchoolCode: string,
  alertId: string,
  teacherUid: string
): Promise<void> {
  const schoolCode = assertValidSchoolCode(rawSchoolCode);
  const path = `schools/${schoolCode}/alerts/${alertId}/receipts/${teacherUid}`;
  const receiptRef = doc(db, 'schools', schoolCode, 'alerts', alertId, 'receipts', teacherUid);

  try {
    await updateDoc(receiptRef, {
      delivered: true,
      deliveredAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function acknowledgeAlertReceipt(
  rawSchoolCode: string,
  alertId: string,
  teacherUid: string,
  alreadyDelivered: boolean
): Promise<void> {
  const schoolCode = assertValidSchoolCode(rawSchoolCode);
  const path = `schools/${schoolCode}/alerts/${alertId}/receipts/${teacherUid}`;
  const receiptRef = doc(db, 'schools', schoolCode, 'alerts', alertId, 'receipts', teacherUid);

  try {
    const payload: Record<string, unknown> = {
      delivered: true,
      acknowledged: true,
      acknowledgedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (!alreadyDelivered) {
      payload.deliveredAt = serverTimestamp();
    }
    await updateDoc(receiptRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
