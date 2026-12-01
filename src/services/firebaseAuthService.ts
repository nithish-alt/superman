import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  fetchSignInMethodsForEmail,
  linkWithCredential,
  linkWithPopup,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './alertFirebase';
import { BLUEPRINT_LIMITS } from '../constants/emergencyBroadcasts';
import type { AuthUser, SchoolRecord } from '../types';

export type MemberApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'REVOKED';

export type AuthLifecycleStatus =
  | 'LOADING'
  | 'UNAUTHENTICATED'
  | 'EMAIL_UNVERIFIED'
  | 'NEEDS_ONBOARDING'
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'REVOKED';

export interface PublicSchoolDirectoryRecord {
  schoolCode: string;
  schoolName: string;
  schoolType?: string;
  city?: string;
  district?: string;
  state?: string;
  active: boolean;
}

export interface UnifiedInstitutionRecord {
  schoolCode: string;
  schoolName: string;
  chairmanUid: string;
  chairmanName: string;
  schoolType?: string;
  chairmanDesignation?: string;
  state?: string;
  district?: string;
  city?: string;
  fullAddress?: string;
  pinCode?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface UnifiedMemberRecord {
  uid: string;
  fullName: string;
  role: 'CHAIRMAN' | 'TEACHER';
  schoolCode: string;
  schoolName: string;
  chairmanUid?: string;
  designation: string;
  assignedLocation?: string;
  subject?: string;
  status: MemberApprovalStatus;
  joinedAtMs: number;
  updatedAtMs: number;
}

export interface RosterTeacherEntry {
  uid: string;
  fullName: string;
  email: string;
  mobile: string;
  schoolCode: string;
  schoolName: string;
  designation: string;
  assignedLocation?: string;
  subject?: string;
  status: MemberApprovalStatus;
  joinedAtMs: number;
  updatedAtMs: number;
}

export interface ResolvedFirebaseSession {
  lifecycleStatus: AuthLifecycleStatus;
  firebaseUser: User | null;
  authUser: AuthUser | null;
  schoolRecord: SchoolRecord | null;
  institution: UnifiedInstitutionRecord | null;
  member: UnifiedMemberRecord | null;
  providerIds: string[];
  emailVerified: boolean;
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'object' && val !== null && 'toMillis' in val) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function clamp(val: string, maxLen: number, fallback: string): string {
  const trimmed = val.trim();
  if (!trimmed) return fallback.slice(0, maxLen);
  return trimmed.slice(0, maxLen);
}

export function normalizeSchoolCode(rawCode: string): string {
  return rawCode
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, BLUEPRINT_LIMITS.SCHOOL_CODE_MAX);
}

export function isValidSchoolCodeFormat(code: string): boolean {
  return (
    code.length >= 3 &&
    code.length <= BLUEPRINT_LIMITS.SCHOOL_CODE_MAX &&
    BLUEPRINT_LIMITS.SCHOOL_CODE_PATTERN.test(code)
  );
}

export function mapFirebaseAuthError(error: unknown): string {
  const errObj = error as { code?: string; message?: string };
  const rawCode = typeof errObj?.code === 'string' ? errObj.code : '';
  let rawMessage = typeof errObj?.message === 'string' ? errObj.message : String(error || '');

  // Unwrap serialized FirestoreErrorInfo cleanly without leaking raw internals to UI
  if (rawMessage.startsWith('{') && rawMessage.includes('"operationType"')) {
    try {
      const parsed = JSON.parse(rawMessage) as { error?: string };
      if (parsed?.error) rawMessage = parsed.error;
    } catch {
      // keep rawMessage
    }
  }

  const lower = rawMessage.toLowerCase();

  if (rawCode === 'auth/email-already-in-use') {
    return 'This email address is already registered. Please sign in or reset your password.';
  }
  if (rawCode === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (
    rawCode === 'auth/wrong-password' ||
    rawCode === 'auth/invalid-credential' ||
    rawCode === 'auth/user-not-found' ||
    rawCode === 'auth/invalid-login-credentials'
  ) {
    return 'Incorrect email or password. Check your credentials or use Forgot Password.';
  }
  if (rawCode === 'auth/weak-password') {
    return 'Password is too weak. Please use at least 6 characters with a strong mix of letters and numbers.';
  }
  if (rawCode === 'auth/too-many-requests') {
    return 'Too many attempts detected. Please wait a few minutes and try again.';
  }
  if (rawCode === 'auth/user-disabled') {
    return 'This account has been disabled. Contact your institutional administrator.';
  }
  if (rawCode === 'auth/user-token-expired' || rawCode === 'auth/requires-recent-login') {
    return 'Your authentication session expired. Please sign in again to continue.';
  }
  if (rawCode === 'auth/account-exists-with-different-credential') {
    return 'An account already exists with this email using a different sign-in method. Sign in with your existing method first, then securely link Google from your Profile page.';
  }
  if (rawCode === 'auth/provider-already-linked') {
    return 'This sign-in provider is already linked to your account.';
  }
  if (rawCode === 'auth/credential-already-in-use') {
    return 'That Google or credential account is already associated with a different SURAKSHA user.';
  }
  if (rawCode === 'auth/popup-closed-by-user' || rawCode === 'auth/cancelled-popup-request') {
    return 'Google sign-in popup was closed before completing authentication.';
  }
  if (rawCode === 'auth/popup-blocked') {
    return 'Browser blocked the Google sign-in popup. Allow popups for this site and try again.';
  }
  if (rawCode === 'auth/unauthorized-domain') {
    return 'This app domain is not yet authorized in Firebase Authentication Console settings.';
  }
  if (rawCode === 'auth/operation-not-allowed') {
    return 'Email/Password or Google sign-in provider is not enabled yet in Firebase Authentication Console.';
  }
  if (
    rawCode === 'auth/network-request-failed' ||
    rawCode === 'unavailable' ||
    lower.includes('client is offline') ||
    lower.includes('network')
  ) {
    return 'Network unavailable. Check your internet connection and try again.';
  }
  if (
    rawCode === 'permission-denied' ||
    lower.includes('missing or insufficient permissions') ||
    lower.includes('permission_denied')
  ) {
    return 'Access denied by Firestore security rules. Ensure your email is verified and your account has Chairman approval for this institution.';
  }
  if (
    rawMessage.includes('School Code') ||
    rawMessage.includes('Email verification') ||
    rawMessage.includes('Chairman') ||
    rawMessage.includes('Teacher') ||
    rawMessage.includes('School invitation')
  ) {
    return rawMessage;
  }

  return 'Authentication request could not be completed. Please verify your details and try again.';
}

export function subscribeToFirebaseAuthState(
  callback: (user: User | null) => void
): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithEmailUnified(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  await cred.user.reload();
  await cred.user.getIdToken(true);
  return cred.user;
}

export async function registerEmailAccountUnified(params: {
  email: string;
  password: string;
  fullName: string;
}): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
  if (params.fullName.trim()) {
    await updateProfile(cred.user, {
      displayName: params.fullName.trim().slice(0, BLUEPRINT_LIMITS.FULL_NAME_MAX),
    });
  }
  await sendEmailVerification(cred.user);
  return cred.user;
}

export async function signInWithGoogleUnified(): Promise<User> {
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    await cred.user.getIdToken(true);
    return cred.user;
  } catch (error) {
    const errObj = error as { code?: string; customData?: { email?: string } };
    if (errObj?.code === 'auth/account-exists-with-different-credential') {
      const conflictEmail = errObj?.customData?.email;
      if (conflictEmail) {
        try {
          const methods = await fetchSignInMethodsForEmail(auth, conflictEmail);
          if (methods.includes('password')) {
            throw new Error(
              `An account for ${conflictEmail} is already registered with Email & Password. Sign in with your password first, then link Google from your Profile page.`
            );
          }
        } catch (nestedErr) {
          if (nestedErr instanceof Error && nestedErr.message.includes('already registered')) {
            throw nestedErr;
          }
        }
      }
    }
    throw error;
  }
}

export async function linkGoogleToCurrentUser(): Promise<User> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('You must be signed in before linking Google.');
  }
  if (!user.emailVerified) {
    throw new Error('Verify your current email address before linking another provider.');
  }
  const res = await linkWithPopup(user, googleProvider);
  await res.user.reload();
  return res.user;
}

export async function linkPasswordToCurrentUser(password: string): Promise<User> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('You must be signed in with a valid email before adding a password.');
  }
  if (!user.emailVerified) {
    throw new Error('Email verification is required before linking Email & Password sign-in.');
  }
  const cred = EmailAuthProvider.credential(user.email, password);
  const res = await linkWithCredential(user, cred);
  await res.user.reload();
  return res.user;
}

export async function resendVerificationEmailUnified(): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in first to resend a verification email.');
  }
  await sendEmailVerification(user);
}

export async function reloadVerifiedFirebaseUser(): Promise<User | null> {
  const user = auth.currentUser;
  if (!user) return null;
  await user.reload();
  await user.getIdToken(true);
  return auth.currentUser;
}

export async function sendPasswordResetUnified(email: string): Promise<void> {
  const cleanEmail = email.trim();
  if (!cleanEmail) {
    throw new Error('Please enter your registered email address to receive a password reset link.');
  }
  await sendPasswordResetEmail(auth, cleanEmail);
}

export async function signOutUnified(): Promise<void> {
  await signOut(auth);
}

export async function lookupPublicSchoolDirectory(
  rawSchoolCode: string
): Promise<PublicSchoolDirectoryRecord | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Email verification is required before validating a School Code.');
  }

  const schoolCode = normalizeSchoolCode(rawSchoolCode);
  if (!isValidSchoolCodeFormat(schoolCode)) {
    throw new Error('School invitation invalid: School Code must be 3–32 uppercase letters, numbers, or hyphens.');
  }

  const path = `schoolDirectory/${schoolCode}`;
  try {
    const snap = await getDoc(doc(db, 'schoolDirectory', schoolCode));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      schoolCode: String(d.schoolCode),
      schoolName: String(d.schoolName),
      schoolType: d.schoolType ? String(d.schoolType) : undefined,
      city: d.city ? String(d.city) : undefined,
      district: d.district ? String(d.district) : undefined,
      state: d.state ? String(d.state) : undefined,
      active: Boolean(d.active),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export interface CreateChairmanSchoolInput {
  schoolCode: string;
  fullName: string;
  mobile: string;
  schoolName: string;
  schoolType: string;
  chairmanDesignation: string;
  state: string;
  district: string;
  city: string;
  fullAddress: string;
  pinCode: string;
}

export async function createChairmanInstitutionAtomically(
  input: CreateChairmanSchoolInput
): Promise<ResolvedFirebaseSession> {
  const user = await reloadVerifiedFirebaseUser();
  if (!user) {
    throw new Error('Authentication required. Please create or sign in to your Firebase account first.');
  }
  if (!user.emailVerified) {
    throw new Error(
      'Email verification required: Click the verification link sent to your email before creating the school institution.'
    );
  }

  const schoolCode = normalizeSchoolCode(input.schoolCode);
  if (!isValidSchoolCodeFormat(schoolCode)) {
    throw new Error('Generated School Code format is invalid. Please retry.');
  }

  const fullName = clamp(input.fullName || user.displayName || 'Chairman', BLUEPRINT_LIMITS.FULL_NAME_MAX, 'Chairman');
  const schoolName = clamp(input.schoolName, BLUEPRINT_LIMITS.SCHOOL_NAME_MAX, 'SURAKSHA Institution');
  const schoolType = clamp(input.schoolType || 'Educational Institution', 120, 'Educational Institution');
  const chairmanDesignation = clamp(
    input.chairmanDesignation || 'Chairman & Incident Commander',
    BLUEPRINT_LIMITS.DESIGNATION_MAX,
    'Chairman & Incident Commander'
  );
  const state = clamp(input.state || 'India', 100, 'India');
  const district = clamp(input.district || 'District', 100, 'District');
  const city = clamp(input.city || 'City', 100, 'City');
  const fullAddress = clamp(input.fullAddress || `${city}, ${district}, ${state}`, 300, `${city}, ${state}`);
  const pinCode = clamp(input.pinCode || '000000', 12, '000000');
  const email = clamp(user.email || 'chairman@suraksha.local', BLUEPRINT_LIMITS.EMAIL_MAX, 'chairman@suraksha.local');
  const mobile = clamp(input.mobile || '0000000000', 30, '0000000000');

  // Check if school already exists in directory before writing
  try {
    const existingDir = await getDoc(doc(db, 'schoolDirectory', schoolCode));
    if (existingDir.exists()) {
      throw new Error(
        `School Code ${schoolCode} already exists. Duplicate school ownership is not permitted.`
      );
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('already exists')) {
      throw err;
    }
    // If permission denied / offline, let the atomic commit handle enforcement
  }

  const batchPath = `schools/${schoolCode}`;
  try {
    const batch = writeBatch(db);
    const schoolRef = doc(db, 'schools', schoolCode);
    const dirRef = doc(db, 'schoolDirectory', schoolCode);
    const memberRef = doc(db, 'schools', schoolCode, 'members', user.uid);
    const privateRef = doc(db, 'schools', schoolCode, 'members', user.uid, 'private', 'contact');
    const userIndexRef = doc(db, 'users', user.uid);

    batch.set(schoolRef, {
      schoolCode,
      schoolName,
      chairmanUid: user.uid,
      chairmanName: fullName,
      schoolType,
      chairmanDesignation,
      state,
      district,
      city,
      fullAddress,
      pinCode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(dirRef, {
      schoolCode,
      schoolName,
      schoolType,
      city,
      district,
      state,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(memberRef, {
      uid: user.uid,
      fullName,
      role: 'CHAIRMAN',
      schoolCode,
      schoolName,
      chairmanUid: user.uid,
      designation: chairmanDesignation,
      status: 'APPROVED',
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(privateRef, {
      uid: user.uid,
      email,
      mobile,
      schoolCode,
      chairmanUid: user.uid,
      updatedAt: serverTimestamp(),
    });

    batch.set(userIndexRef, {
      uid: user.uid,
      primarySchoolCode: schoolCode,
      fullName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    return await resolveAuthenticatedSession(user, [schoolCode]);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, batchPath);
  }
}

export interface SubmitTeacherJoinInput {
  schoolCode: string;
  fullName: string;
  mobile: string;
  subject?: string;
  assignedLocation?: string;
}

export async function submitTeacherJoinRequestAtomically(
  input: SubmitTeacherJoinInput
): Promise<ResolvedFirebaseSession> {
  const user = await reloadVerifiedFirebaseUser();
  if (!user) {
    throw new Error('Authentication required. Please sign in first.');
  }
  if (!user.emailVerified) {
    throw new Error(
      'Email verification required: Click the verification link sent to your email before submitting your Teacher join request.'
    );
  }

  const schoolCode = normalizeSchoolCode(input.schoolCode);
  if (!isValidSchoolCodeFormat(schoolCode)) {
    throw new Error('School invitation invalid: Please enter a valid School Code.');
  }

  const directoryEntry = await lookupPublicSchoolDirectory(schoolCode);
  if (!directoryEntry || !directoryEntry.active) {
    throw new Error(
      `School invitation invalid: No active institution found for School Code "${schoolCode}". Ask your school Chairman to verify the code.`
    );
  }

  const memberPath = `schools/${schoolCode}/members/${user.uid}`;
  try {
    const existingMemberSnap = await getDoc(doc(db, 'schools', schoolCode, 'members', user.uid));
    if (existingMemberSnap.exists()) {
      const existingData = existingMemberSnap.data();
      if (existingData.role === 'CHAIRMAN') {
        throw new Error(
          'This account is already registered as the Chairman of this institution. Please use a separate Teacher account.'
        );
      }
      // Ensure /users/{uid} pointer exists without overwriting status
      const existingUserSnap = await getDoc(doc(db, 'users', user.uid));
      if (!existingUserSnap.exists()) {
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          primarySchoolCode: schoolCode,
          fullName: String(existingData.fullName || input.fullName || 'Teacher'),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return await resolveAuthenticatedSession(user, [schoolCode]);
    }

    const fullName = clamp(input.fullName || user.displayName || 'Teacher', BLUEPRINT_LIMITS.FULL_NAME_MAX, 'Teacher');
    const subject = clamp(input.subject || 'Faculty / Floor Marshal', 120, 'Faculty / Floor Marshal');
    const assignedLocation = clamp(input.assignedLocation || 'Main Academic Block', 140, 'Main Academic Block');
    const email = clamp(user.email || 'teacher@suraksha.local', BLUEPRINT_LIMITS.EMAIL_MAX, 'teacher@suraksha.local');
    const mobile = clamp(input.mobile || '0000000000', 30, '0000000000');
    const schoolName = clamp(directoryEntry.schoolName, BLUEPRINT_LIMITS.SCHOOL_NAME_MAX, 'Registered Institution');

    const batch = writeBatch(db);
    const memberRef = doc(db, 'schools', schoolCode, 'members', user.uid);
    const privateRef = doc(db, 'schools', schoolCode, 'members', user.uid, 'private', 'contact');
    const userIndexRef = doc(db, 'users', user.uid);

    // Strictly PENDING — Firestore rules enforce status == 'PENDING' on teacher creation
    batch.set(memberRef, {
      uid: user.uid,
      fullName,
      role: 'TEACHER',
      schoolCode,
      schoolName,
      designation: subject,
      assignedLocation,
      subject,
      status: 'PENDING',
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(privateRef, {
      uid: user.uid,
      email,
      mobile,
      schoolCode,
      updatedAt: serverTimestamp(),
    });

    batch.set(userIndexRef, {
      uid: user.uid,
      primarySchoolCode: schoolCode,
      fullName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return await resolveAuthenticatedSession(user, [schoolCode]);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, memberPath);
  }
}

async function tryBackfillPreUpgradeRecords(
  user: User,
  schoolCode: string
): Promise<{
  memberData: Record<string, unknown>;
  institutionData: Record<string, unknown> | null;
} | null> {
  try {
    const memberSnap = await getDoc(doc(db, 'schools', schoolCode, 'members', user.uid));
    if (!memberSnap.exists()) return null;

    const memberData = memberSnap.data();
    const role = memberData.role === 'CHAIRMAN' ? 'CHAIRMAN' : 'TEACHER';
    const status = String(memberData.status || 'APPROVED') as MemberApprovalStatus;

    // Backfill /users/{uid} index pointer if missing
    try {
      const userSnap = await getDoc(doc(db, 'users', user.uid));
      if (!userSnap.exists()) {
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          primarySchoolCode: schoolCode,
          fullName: clamp(String(memberData.fullName || user.displayName || 'User'), BLUEPRINT_LIMITS.FULL_NAME_MAX, 'User'),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-fatal if rules prevent backfill before deployment
    }

    let institutionData: Record<string, unknown> | null = null;
    if (role === 'CHAIRMAN' || status === 'APPROVED') {
      const instSnap = await getDoc(doc(db, 'schools', schoolCode));
      if (instSnap.exists()) {
        institutionData = instSnap.data();

        // If this user is the Chairman and schoolDirectory is missing, backfill it non-destructively
        if (role === 'CHAIRMAN' && String(institutionData.chairmanUid) === user.uid) {
          try {
            const dirSnap = await getDoc(doc(db, 'schoolDirectory', schoolCode));
            if (!dirSnap.exists()) {
              await setDoc(doc(db, 'schoolDirectory', schoolCode), {
                schoolCode,
                schoolName: clamp(String(institutionData.schoolName), BLUEPRINT_LIMITS.SCHOOL_NAME_MAX, 'SURAKSHA School'),
                active: true,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          } catch {
            // Non-fatal if rules not yet deployed
          }
        }
      }
    }

    return { memberData, institutionData };
  } catch {
    return null;
  }
}

export async function resolveAuthenticatedSession(
  user: User | null,
  candidateSchoolCodes: string[] = []
): Promise<ResolvedFirebaseSession> {
  if (!user) {
    return {
      lifecycleStatus: 'UNAUTHENTICATED',
      firebaseUser: null,
      authUser: null,
      schoolRecord: null,
      institution: null,
      member: null,
      providerIds: [],
      emailVerified: false,
    };
  }

  const providerIds = user.providerData.map((p) => p.providerId).filter(Boolean);

  if (!user.emailVerified) {
    return {
      lifecycleStatus: 'EMAIL_UNVERIFIED',
      firebaseUser: user,
      authUser: null,
      schoolRecord: null,
      institution: null,
      member: null,
      providerIds,
      emailVerified: false,
    };
  }

  let resolvedSchoolCode: string | null = null;
  let preloadedMember: Record<string, unknown> | null = null;
  let preloadedInstitution: Record<string, unknown> | null = null;

  // 1. Primary lookup: /users/{uid}
  try {
    const userIndexSnap = await getDoc(doc(db, 'users', user.uid));
    if (userIndexSnap.exists()) {
      resolvedSchoolCode = normalizeSchoolCode(String(userIndexSnap.data().primarySchoolCode || ''));
    }
  } catch {
    // If rules deny /users/{uid} (e.g. before new rules deploy), fall through safely to member probes
  }

  // 2. Fallback probe for pre-upgrade Chairman/Teacher accounts already in Firestore
  if (!resolvedSchoolCode) {
    const uniqueCandidates = Array.from(
      new Set(
        candidateSchoolCodes
          .map(normalizeSchoolCode)
          .filter((c) => isValidSchoolCodeFormat(c))
      )
    );
    for (const code of uniqueCandidates) {
      const found = await tryBackfillPreUpgradeRecords(user, code);
      if (found) {
        resolvedSchoolCode = code;
        preloadedMember = found.memberData;
        preloadedInstitution = found.institutionData;
        break;
      }
    }
  }

  if (!resolvedSchoolCode) {
    return {
      lifecycleStatus: 'NEEDS_ONBOARDING',
      firebaseUser: user,
      authUser: null,
      schoolRecord: null,
      institution: null,
      member: null,
      providerIds,
      emailVerified: true,
    };
  }

  // 3. Load authoritative Firestore membership document: /schools/{schoolCode}/members/{uid}
  const memberPath = `schools/${resolvedSchoolCode}/members/${user.uid}`;
  let memberData = preloadedMember;
  if (!memberData) {
    try {
      const memberSnap = await getDoc(doc(db, 'schools', resolvedSchoolCode, 'members', user.uid));
      if (!memberSnap.exists()) {
        return {
          lifecycleStatus: 'NEEDS_ONBOARDING',
          firebaseUser: user,
          authUser: null,
          schoolRecord: null,
          institution: null,
          member: null,
          providerIds,
          emailVerified: true,
        };
      }
      memberData = memberSnap.data();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, memberPath);
    }
  }

  const rawStatus = String(memberData.status || 'PENDING');
  const status: MemberApprovalStatus =
    rawStatus === 'APPROVED' ||
    rawStatus === 'REJECTED' ||
    rawStatus === 'REVOKED'
      ? rawStatus
      : 'PENDING';
  const role = memberData.role === 'CHAIRMAN' ? 'CHAIRMAN' : 'TEACHER';

  const member: UnifiedMemberRecord = {
    uid: String(memberData.uid),
    fullName: String(memberData.fullName || user.displayName || 'User'),
    role,
    schoolCode: String(memberData.schoolCode),
    schoolName: String(memberData.schoolName),
    chairmanUid: memberData.chairmanUid ? String(memberData.chairmanUid) : undefined,
    designation: String(memberData.designation || (role === 'CHAIRMAN' ? 'Chairman' : 'Teacher')),
    assignedLocation: memberData.assignedLocation ? String(memberData.assignedLocation) : undefined,
    subject: memberData.subject ? String(memberData.subject) : undefined,
    status,
    joinedAtMs: toMillis(memberData.joinedAt),
    updatedAtMs: toMillis(memberData.updatedAt),
  };

  // 4. Load private contact (for mobile/email) if available
  let mobile = '';
  let contactEmail = user.email || '';
  try {
    const contactSnap = await getDoc(
      doc(db, 'schools', resolvedSchoolCode, 'members', user.uid, 'private', 'contact')
    );
    if (contactSnap.exists()) {
      const c = contactSnap.data();
      if (c.mobile) mobile = String(c.mobile);
      if (c.email) contactEmail = String(c.email);
    }
  } catch {
    // non-fatal
  }

  // 5. Load full institution document only when Chairman or APPROVED member
  let institutionData = preloadedInstitution;
  let dirData: PublicSchoolDirectoryRecord | null = null;
  if (role === 'CHAIRMAN' || status === 'APPROVED') {
    if (!institutionData) {
      try {
        const instSnap = await getDoc(doc(db, 'schools', resolvedSchoolCode));
        if (instSnap.exists()) {
          institutionData = instSnap.data();
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `schools/${resolvedSchoolCode}`);
      }
    }

    // Backfill schoolDirectory for pre-upgrade Chairman on login if missing
    if (role === 'CHAIRMAN' && institutionData && String(institutionData.chairmanUid) === user.uid) {
      try {
        const dirSnap = await getDoc(doc(db, 'schoolDirectory', resolvedSchoolCode));
        if (!dirSnap.exists()) {
          await setDoc(doc(db, 'schoolDirectory', resolvedSchoolCode), {
            schoolCode: resolvedSchoolCode,
            schoolName: clamp(String(institutionData.schoolName), BLUEPRINT_LIMITS.SCHOOL_NAME_MAX, 'SURAKSHA School'),
            active: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Ignore if rules not yet deployed
      }
    }
  } else {
    try {
      dirData = await lookupPublicSchoolDirectory(resolvedSchoolCode);
    } catch {
      // non-fatal
    }
  }

  const institution: UnifiedInstitutionRecord | null = institutionData
    ? {
        schoolCode: String(institutionData.schoolCode),
        schoolName: String(institutionData.schoolName),
        chairmanUid: String(institutionData.chairmanUid),
        chairmanName: String(institutionData.chairmanName),
        schoolType: institutionData.schoolType ? String(institutionData.schoolType) : undefined,
        chairmanDesignation: institutionData.chairmanDesignation
          ? String(institutionData.chairmanDesignation)
          : undefined,
        state: institutionData.state ? String(institutionData.state) : undefined,
        district: institutionData.district ? String(institutionData.district) : undefined,
        city: institutionData.city ? String(institutionData.city) : undefined,
        fullAddress: institutionData.fullAddress ? String(institutionData.fullAddress) : undefined,
        pinCode: institutionData.pinCode ? String(institutionData.pinCode) : undefined,
        createdAtMs: toMillis(institutionData.createdAt),
        updatedAtMs: toMillis(institutionData.updatedAt),
      }
    : null;

  const schoolRecord: SchoolRecord | null = institution
    ? {
        id: `SCH-${institution.schoolCode}`,
        code: institution.schoolCode,
        name: institution.schoolName,
        schoolType: institution.schoolType || 'Educational Institution',
        chairmanName: institution.chairmanName,
        chairmanDesignation: institution.chairmanDesignation || 'Chairman & Incident Commander',
        state: institution.state || 'India',
        district: institution.district || '',
        city: institution.city || '',
        fullAddress: institution.fullAddress || institution.schoolName,
        pinCode: institution.pinCode || '',
        registeredAt: new Date(institution.createdAtMs).toISOString().split('T')[0],
      }
    : dirData
    ? {
        id: `SCH-${dirData.schoolCode}`,
        code: dirData.schoolCode,
        name: dirData.schoolName,
        schoolType: dirData.schoolType || 'Educational Institution',
        chairmanName: 'Institution Chairman',
        chairmanDesignation: 'Chairman',
        state: dirData.state || 'India',
        district: dirData.district || '',
        city: dirData.city || '',
        fullAddress: dirData.city ? `${dirData.city}, ${dirData.state || ''}` : dirData.schoolName,
        pinCode: '',
        registeredAt: new Date(member.joinedAtMs).toISOString().split('T')[0],
      }
    : null;

  const authUser: AuthUser = {
    id: user.uid,
    email: contactEmail,
    fullName: member.fullName,
    mobile: mobile || '+91 —',
    role: member.role,
    schoolId: `SCH-${member.schoolCode}`,
    schoolCode: member.schoolCode,
    schoolName: institution?.schoolName || member.schoolName,
    designation: member.designation,
    approvalStatus:
      status === 'APPROVED'
        ? 'APPROVED'
        : status === 'PENDING'
        ? 'PENDING'
        : 'REJECTED',
    joinedAt: new Date(member.joinedAtMs).toISOString().split('T')[0],
  };

  return {
    lifecycleStatus: status,
    firebaseUser: user,
    authUser,
    schoolRecord,
    institution,
    member,
    providerIds,
    emailVerified: true,
  };
}

export async function recoverExistingSchoolSessionByCode(
  rawSchoolCode: string
): Promise<ResolvedFirebaseSession> {
  const user = await reloadVerifiedFirebaseUser();
  if (!user || !user.emailVerified) {
    throw new Error('Verified Firebase sign-in required to recover an existing school session.');
  }
  const schoolCode = normalizeSchoolCode(rawSchoolCode);
  if (!isValidSchoolCodeFormat(schoolCode)) {
    throw new Error('Invalid School Code format.');
  }
  const session = await resolveAuthenticatedSession(user, [schoolCode]);
  if (session.lifecycleStatus === 'NEEDS_ONBOARDING') {
    throw new Error(
      `No existing membership record was found under School Code "${schoolCode}" for ${user.email}.`
    );
  }
  return session;
}

export function subscribeChairmanTeacherRoster(
  rawSchoolCode: string,
  _chairmanUid: string,
  onUpdate: (teachers: RosterTeacherEntry[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const schoolCode = normalizeSchoolCode(rawSchoolCode);
  const path = `schools/${schoolCode}/members`;
  const q = query(collection(db, 'schools', schoolCode, 'members'));

  return onSnapshot(
    q,
    (snapshot) => {
      const baseTeachers: RosterTeacherEntry[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        if (d.role === 'TEACHER') {
          const st = String(d.status || 'PENDING');
          const status: MemberApprovalStatus =
            st === 'APPROVED' || st === 'REJECTED' || st === 'REVOKED' ? st : 'PENDING';
          baseTeachers.push({
            uid: String(d.uid),
            fullName: String(d.fullName),
            email: '',
            mobile: '',
            schoolCode: String(d.schoolCode),
            schoolName: String(d.schoolName),
            designation: String(d.designation || 'Teacher'),
            assignedLocation: d.assignedLocation ? String(d.assignedLocation) : undefined,
            subject: d.subject ? String(d.subject) : undefined,
            status,
            joinedAtMs: toMillis(d.joinedAt),
            updatedAtMs: toMillis(d.updatedAt),
          });
        }
      });

      baseTeachers.sort((a, b) => b.joinedAtMs - a.joinedAtMs);
      onUpdate(baseTeachers);

      // Hydrate private contact fields (authorized for verified Chairman only)
      if (baseTeachers.length > 0) {
        void Promise.all(
          baseTeachers.map(async (t) => {
            try {
              const contactSnap = await getDoc(
                doc(db, 'schools', schoolCode, 'members', t.uid, 'private', 'contact')
              );
              if (contactSnap.exists()) {
                const c = contactSnap.data();
                return {
                  ...t,
                  email: c.email ? String(c.email) : '',
                  mobile: c.mobile ? String(c.mobile) : '',
                };
              }
            } catch {
              // ignore individual contact lookup failure
            }
            return t;
          })
        ).then((hydrated) => {
          onUpdate(hydrated);
        });
      }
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

export async function updateTeacherMembershipStatus(
  rawSchoolCode: string,
  teacherUid: string,
  nextStatus: 'APPROVED' | 'REJECTED' | 'REVOKED'
): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Chairman authentication required.');
  }
  const schoolCode = normalizeSchoolCode(rawSchoolCode);
  const path = `schools/${schoolCode}/members/${teacherUid}`;

  try {
    await updateDoc(doc(db, 'schools', schoolCode, 'members', teacherUid), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
