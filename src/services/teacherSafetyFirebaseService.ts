import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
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
  canTransitionSafetyStatus,
  clampAccuracyMeters,
  generateClientRequestId,
  isFirestoreMissingIndex,
  type LiveSafetyReport,
  type LocationConsentState,
  type SafetyReportStatus,
  type SafetyTransitionHistoryEntry,
} from '../types/messaging';
import { isValidSchoolCodeFormat, normalizeSchoolCode } from './firebaseAuthService';

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'object' && val !== null && 'toMillis' in val) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function assertCleanSchoolCode(rawCode: string): string {
  const code = normalizeSchoolCode(rawCode);
  if (!isValidSchoolCodeFormat(code)) {
    throw new Error('Invalid school code.');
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

export interface BrowserGeolocationCaptureResult {
  consent: LocationConsentState;
  lat?: number;
  lng?: number;
  accuracyMeters?: number;
  capturedAtMs?: number;
  message: string;
}

export function requestExplicitBrowserLocation(
  timeoutMs = 8000
): Promise<BrowserGeolocationCaptureResult> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      resolve({
        consent: 'UNAVAILABLE',
        message: 'Browser Geolocation API is unavailable on this device. Status will still submit without coordinates.',
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        const safeAccuracy = clampAccuracyMeters(position.coords.accuracy);
        if (
          !Number.isFinite(lat) ||
          !Number.isFinite(lng) ||
          lat < -90 ||
          lat > 90 ||
          lng < -180 ||
          lng > 180
        ) {
          resolve({
            consent: 'UNAVAILABLE',
            message: 'GPS returned invalid coordinates. Status will still submit safely without coordinates.',
          });
          return;
        }
        resolve({
          consent: 'GRANTED',
          lat,
          lng,
          accuracyMeters: safeAccuracy,
          capturedAtMs: Date.now(),
          message:
            safeAccuracy !== undefined
              ? `GPS location attached (±${safeAccuracy}m accuracy).`
              : 'GPS location attached.',
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          resolve({
            consent: 'DENIED',
            message: 'Location permission declined. You can still submit your safety status without GPS.',
          });
        } else {
          resolve({
            consent: 'UNAVAILABLE',
            message: 'GPS signal timed out or unavailable. Status will still submit safely.',
          });
        }
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 15000,
      }
    );
  });
}

export async function compressImageFileForFirestore(file: File): Promise<{
  dataUrl?: string;
  note?: string;
}> {
  if (!file.type.startsWith('image/')) {
    return {
      note: 'Document metadata attached (full binary file storage requires Firebase Storage configuration).',
    };
  }
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 640;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ note: 'Unable to encode image preview.' });
          return;
        }
        try {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const jpegUrl = canvas.toDataURL('image/jpeg', 0.7);
          if (jpegUrl.length <= 130000) {
            resolve({ dataUrl: jpegUrl });
          } else {
            const compactUrl = canvas.toDataURL('image/jpeg', 0.45);
            if (compactUrl.length <= 130000) {
              resolve({ dataUrl: compactUrl });
            } else {
              resolve({
                note: 'Image metadata attached (preview exceeds Firestore 130 KB inline limit).',
              });
            }
          }
        } catch {
          resolve({ note: 'Unable to encode selected image preview.' });
        }
      };
      img.onerror = () => resolve({ note: 'Unable to decode selected image file.' });
      img.src = String(reader.result || '');
    };
    reader.onerror = () => resolve({ note: 'Unable to read selected file.' });
    reader.readAsDataURL(file);
  });
}

function mapSafetyReportDoc(d: Record<string, unknown>): LiveSafetyReport {
  const rawStatus = String(d.status || 'NOT_RESPONDED');
  const status: SafetyReportStatus =
    rawStatus === 'NEED_HELP' || rawStatus === 'REACHED_PLACE'
      ? rawStatus
      : 'NOT_RESPONDED';
  const rawConsent = String(d.locationConsent || 'SKIPPED');
  const locationConsent: LocationConsentState =
    rawConsent === 'GRANTED' || rawConsent === 'DENIED' || rawConsent === 'UNAVAILABLE'
      ? rawConsent
      : 'SKIPPED';

  return {
    uid: String(d.uid),
    schoolCode: String(d.schoolCode),
    teacherName: String(d.teacherName),
    designation: String(d.designation || 'Faculty Member'),
    assignedLocation: d.assignedLocation ? String(d.assignedLocation) : undefined,
    building: d.building ? String(d.building) : undefined,
    floor: d.floor ? String(d.floor) : undefined,
    status,
    note: d.note ? String(d.note) : undefined,
    assemblyPoint: d.assemblyPoint ? String(d.assemblyPoint) : undefined,
    locationConsent,
    lat: typeof d.lat === 'number' ? d.lat : undefined,
    lng: typeof d.lng === 'number' ? d.lng : undefined,
    accuracyMeters: typeof d.accuracyMeters === 'number' ? d.accuracyMeters : undefined,
    locationCapturedAtMs:
      typeof d.locationCapturedAtMs === 'number' ? d.locationCapturedAtMs : undefined,
    updatedByUid: d.updatedByUid ? String(d.updatedByUid) : undefined,
    updatedAtMs: toMillis(d.updatedAt),
  };
}

function mapHistoryDoc(d: Record<string, unknown>): SafetyTransitionHistoryEntry {
  const parseSt = (v: unknown): SafetyReportStatus => {
    const s = String(v || 'NOT_RESPONDED');
    return s === 'NEED_HELP' || s === 'REACHED_PLACE' ? s : 'NOT_RESPONDED';
  };
  const rawConsent = String(d.locationConsent || 'SKIPPED');
  const locationConsent: LocationConsentState =
    rawConsent === 'GRANTED' || rawConsent === 'DENIED' || rawConsent === 'UNAVAILABLE'
      ? rawConsent
      : 'SKIPPED';

  return {
    historyId: String(d.historyId),
    uid: String(d.uid),
    teacherName: String(d.teacherName),
    schoolCode: String(d.schoolCode),
    previousStatus: parseSt(d.previousStatus),
    newStatus: parseSt(d.newStatus),
    note: d.note ? String(d.note) : undefined,
    assemblyPoint: d.assemblyPoint ? String(d.assemblyPoint) : undefined,
    locationConsent,
    lat: typeof d.lat === 'number' ? d.lat : undefined,
    lng: typeof d.lng === 'number' ? d.lng : undefined,
    accuracyMeters: typeof d.accuracyMeters === 'number' ? d.accuracyMeters : undefined,
    changedByUid: String(d.changedByUid),
    createdAtMs: toMillis(d.createdAt),
  };
}

export async function submitOwnTeacherSafetyReport(params: {
  schoolCode: string;
  teacherName: string;
  designation: string;
  assignedLocation?: string;
  building?: string;
  floor?: string;
  previousStatus: SafetyReportStatus;
  newStatus: SafetyReportStatus;
  note?: string;
  assemblyPoint?: string;
  location?: BrowserGeolocationCaptureResult | null;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Verified Teacher authentication required to submit safety status.');
  }

  const check = canTransitionSafetyStatus({
    actorRole: 'TEACHER',
    actorUid: user.uid,
    targetTeacherUid: user.uid,
    nextStatus: params.newStatus,
  });
  if (!check.allowed) {
    throw new Error(check.reason || 'Unauthorized safety status update.');
  }

  const schoolCode = assertCleanSchoolCode(params.schoolCode);
  const historyId = generateClientRequestId('saf');
  const reportPath = `schools/${schoolCode}/safetyReports/${user.uid}`;

  const locConsent: LocationConsentState = params.location?.consent || 'SKIPPED';
  const hasRealCoords =
    locConsent === 'GRANTED' &&
    typeof params.location?.lat === 'number' &&
    Number.isFinite(params.location.lat) &&
    params.location.lat >= -90 &&
    params.location.lat <= 90 &&
    typeof params.location?.lng === 'number' &&
    Number.isFinite(params.location.lng) &&
    params.location.lng >= -180 &&
    params.location.lng <= 180;

  const safeTeacherName = clampWithMin(
    params.teacherName || user.displayName || 'Teacher',
    2,
    100,
    'Teacher'
  );

  const reportPayload: Record<string, unknown> = {
    uid: user.uid,
    schoolCode,
    teacherName: safeTeacherName,
    designation: clamp(params.designation || 'Faculty', 120, 'Faculty'),
    status: params.newStatus,
    locationConsent: hasRealCoords ? 'GRANTED' : locConsent === 'GRANTED' ? 'UNAVAILABLE' : locConsent,
    updatedByUid: user.uid,
    updatedAt: serverTimestamp(),
  };

  const historyPayload: Record<string, unknown> = {
    historyId,
    uid: user.uid,
    teacherName: safeTeacherName,
    schoolCode,
    previousStatus: params.previousStatus,
    newStatus: params.newStatus,
    locationConsent: reportPayload.locationConsent,
    changedByUid: user.uid,
    createdAt: serverTimestamp(),
  };

  if (params.assignedLocation?.trim()) {
    reportPayload.assignedLocation = clamp(params.assignedLocation, 140);
  }
  if (params.building?.trim()) {
    reportPayload.building = clamp(params.building, 100);
  }
  if (params.floor?.trim()) {
    reportPayload.floor = clamp(params.floor, 60);
  }
  if (params.note?.trim()) {
    reportPayload.note = clamp(params.note, 300);
    historyPayload.note = clamp(params.note, 300);
  }
  if (params.assemblyPoint?.trim()) {
    reportPayload.assemblyPoint = clamp(params.assemblyPoint, 140);
    historyPayload.assemblyPoint = clamp(params.assemblyPoint, 140);
  }
  if (hasRealCoords && params.location) {
    reportPayload.lat = params.location.lat;
    reportPayload.lng = params.location.lng;
    historyPayload.lat = params.location.lat;
    historyPayload.lng = params.location.lng;
    const clampedAcc = clampAccuracyMeters(params.location.accuracyMeters);
    if (clampedAcc !== undefined) {
      reportPayload.accuracyMeters = clampedAcc;
      historyPayload.accuracyMeters = clampedAcc;
    }
    if (
      typeof params.location.capturedAtMs === 'number' &&
      Number.isFinite(params.location.capturedAtMs) &&
      params.location.capturedAtMs >= 0
    ) {
      reportPayload.locationCapturedAtMs = Math.round(params.location.capturedAtMs);
    }
  }

  try {
    const batch = writeBatch(db);
    const reportRef = doc(db, 'schools', schoolCode, 'safetyReports', user.uid);
    const historyRef = doc(db, 'schools', schoolCode, 'safetyReports', user.uid, 'history', historyId);

    batch.set(reportRef, reportPayload);
    batch.set(historyRef, historyPayload);

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, reportPath);
  }
}

export async function resetSchoolSafetyReportsForDrill(params: {
  schoolCode: string;
  teachers: Array<{
    uid: string;
    fullName: string;
    designation: string;
    assignedLocation?: string;
    previousStatus: SafetyReportStatus;
  }>;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Verified Chairman authentication required to reset safety drill.');
  }
  const schoolCode = assertCleanSchoolCode(params.schoolCode);
  const path = `schools/${schoolCode}/safetyReports`;

  if (params.teachers.length === 0) return;

  try {
    const chunkSize = 200;
    for (let i = 0; i < params.teachers.length; i += chunkSize) {
      const slice = params.teachers.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const teacher of slice) {
        const historyId = generateClientRequestId('rst');
        const reportRef = doc(db, 'schools', schoolCode, 'safetyReports', teacher.uid);
        const historyRef = doc(
          db,
          'schools',
          schoolCode,
          'safetyReports',
          teacher.uid,
          'history',
          historyId
        );

        const safeTeacherName = clampWithMin(teacher.fullName, 2, 100, 'Teacher');
        const rPayload: Record<string, unknown> = {
          uid: teacher.uid,
          schoolCode,
          teacherName: safeTeacherName,
          designation: clamp(teacher.designation || 'Faculty', 120, 'Faculty'),
          status: 'NOT_RESPONDED',
          note: 'Emergency safety check initiated by Chairman',
          locationConsent: 'SKIPPED',
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        };
        if (teacher.assignedLocation?.trim()) {
          rPayload.assignedLocation = clamp(teacher.assignedLocation, 140);
        }

        batch.set(reportRef, rPayload);
        batch.set(historyRef, {
          historyId,
          uid: teacher.uid,
          teacherName: safeTeacherName,
          schoolCode,
          previousStatus: teacher.previousStatus,
          newStatus: 'NOT_RESPONDED',
          note: 'Drill reset by Chairman',
          locationConsent: 'SKIPPED',
          changedByUid: user.uid,
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeSchoolSafetyReports(
  rawSchoolCode: string,
  onUpdate: (reportsByUid: Record<string, LiveSafetyReport>) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const schoolCode = assertCleanSchoolCode(rawSchoolCode);
  const path = `schools/${schoolCode}/safetyReports`;
  const q = query(
    collection(db, 'schools', schoolCode, 'safetyReports'),
    where('schoolCode', '==', schoolCode)
  );

  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, LiveSafetyReport> = {};
      snap.forEach((docSnap) => {
        const mapped = mapSafetyReportDoc(docSnap.data());
        map[mapped.uid] = mapped;
      });
      onUpdate(map);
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

export function subscribeOwnSafetyReportAndHistory(
  rawSchoolCode: string,
  uid: string,
  onReport: (report: LiveSafetyReport | null) => void,
  onHistory: (entries: SafetyTransitionHistoryEntry[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const schoolCode = assertCleanSchoolCode(rawSchoolCode);
  const reportListPath = `schools/${schoolCode}/safetyReports`;
  const historyPath = `schools/${schoolCode}/safetyReports/${uid}/history`;

  const unsubReport = onSnapshot(
    query(
      collection(db, 'schools', schoolCode, 'safetyReports'),
      where('schoolCode', '==', schoolCode),
      where('uid', '==', uid),
      limit(1)
    ),
    (snap) => {
      if (snap.empty) {
        onReport(null);
        return;
      }
      onReport(mapSafetyReportDoc(snap.docs[0].data()));
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, reportListPath);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  let unsubHistory: Unsubscribe | null = null;
  let cancelled = false;

  const attachHistory = (ordered: boolean) => {
    if (unsubHistory) {
      unsubHistory();
      unsubHistory = null;
    }
    const colRef = collection(db, 'schools', schoolCode, 'safetyReports', uid, 'history');
    const q = ordered
      ? query(
          colRef,
          where('schoolCode', '==', schoolCode),
          where('uid', '==', uid),
          orderBy('createdAt', 'desc'),
          limit(25)
        )
      : query(
          colRef,
          where('schoolCode', '==', schoolCode),
          where('uid', '==', uid),
          limit(25)
        );

    unsubHistory = onSnapshot(
      q,
      (snap) => {
        if (cancelled) return;
        const rows: SafetyTransitionHistoryEntry[] = [];
        snap.forEach((d) => rows.push(mapHistoryDoc(d.data())));
        rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
        onHistory(rows);
      },
      (err) => {
        if (cancelled) return;
        if (ordered && isFirestoreMissingIndex(err)) {
          attachHistory(false);
          return;
        }
        try {
          handleFirestoreError(err, OperationType.LIST, historyPath);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  };

  attachHistory(true);

  return () => {
    cancelled = true;
    unsubReport();
    if (unsubHistory) unsubHistory();
  };
}
