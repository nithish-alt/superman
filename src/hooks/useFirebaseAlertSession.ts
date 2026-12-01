import { useMemo } from 'react';
import {
  normalizeSchoolCode,
  type InstitutionMemberRecord,
  type SchoolInstitutionRecord,
} from '../services/alertBroadcastService';
import { useApp } from '../context/AppContext';

export function useFirebaseAlertSession() {
  const {
    userRole,
    currentUser,
    firebaseUser,
    authLoading,
    activeInstitution,
    activeMember,
    chairmanRoster,
  } = useApp();

  const schoolCode = normalizeSchoolCode(
    activeInstitution?.schoolCode ||
      activeMember?.schoolCode ||
      currentUser?.schoolCode ||
      ''
  );
  const schoolName =
    activeInstitution?.schoolName ||
    activeMember?.schoolName ||
    currentUser?.schoolName ||
    'Registered Institution';

  const institution: SchoolInstitutionRecord | null = useMemo(() => {
    if (!activeInstitution) return null;
    return {
      schoolCode: activeInstitution.schoolCode,
      schoolName: activeInstitution.schoolName,
      chairmanUid: activeInstitution.chairmanUid,
      chairmanName: activeInstitution.chairmanName,
      createdAtMs: activeInstitution.createdAtMs,
      updatedAtMs: activeInstitution.updatedAtMs,
    };
  }, [activeInstitution]);

  const member: InstitutionMemberRecord | null = useMemo(() => {
    if (!activeMember) return null;
    return {
      uid: activeMember.uid,
      fullName: activeMember.fullName,
      role: activeMember.role,
      schoolCode: activeMember.schoolCode,
      schoolName: activeMember.schoolName,
      chairmanUid: activeMember.chairmanUid,
      designation: activeMember.designation,
      status: activeMember.status,
      joinedAtMs: activeMember.joinedAtMs,
      updatedAtMs: activeMember.updatedAtMs,
    };
  }, [activeMember]);

  const enrolledTeachers: InstitutionMemberRecord[] = useMemo(() => {
    if (!activeInstitution || activeMember?.role !== 'CHAIRMAN') {
      return [];
    }
    return chairmanRoster
      .filter((t) => t.status === 'APPROVED')
      .map((t) => ({
        uid: t.uid,
        fullName: t.fullName,
        role: 'TEACHER',
        schoolCode: t.schoolCode,
        schoolName: t.schoolName,
        chairmanUid: activeInstitution.chairmanUid,
        designation: t.designation || 'Teacher',
        status: 'APPROVED',
        joinedAtMs: t.joinedAtMs,
        updatedAtMs: t.updatedAtMs,
      }));
  }, [activeInstitution, activeMember?.role, chairmanRoster]);

  return {
    userRole,
    currentUser,
    schoolCode,
    setSchoolCode: (_code: string) => {},
    schoolName,
    firebaseUser,
    authLoading,
    institution,
    member,
    enrolledTeachers,
    sessionError: null as Error | null,
    handleMembershipSynced: () => {},
  };
}
