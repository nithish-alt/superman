import React from 'react';
import type { User } from 'firebase/auth';
import {
  ShieldCheck,
  Loader2,
  Users,
} from 'lucide-react';
import type {
  InstitutionMemberRecord,
  SchoolInstitutionRecord,
} from '../../services/alertBroadcastService';
import type { UserRole } from '../../types';

interface FirebaseAlertSessionBarProps {
  userRole: UserRole;
  firebaseUser: User | null;
  authLoading: boolean;
  schoolCode: string;
  schoolName: string;
  userFullName: string;
  designation?: string;
  institution: SchoolInstitutionRecord | null;
  member: InstitutionMemberRecord | null;
  enrolledTeachersCount: number;
  onSchoolCodeChange: (newCode: string) => void;
  onMembershipSynced: (
    institution: SchoolInstitutionRecord,
    member: InstitutionMemberRecord
  ) => void;
}

export const FirebaseAlertSessionBar: React.FC<FirebaseAlertSessionBarProps> = ({
  firebaseUser,
  authLoading,
  schoolCode,
  schoolName,
  institution,
  member,
  enrolledTeachersCount,
}) => {
  if (authLoading) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center gap-3 text-xs text-slate-300">
        <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
        <span>Verifying Firebase institutional session...</span>
      </div>
    );
  }

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="font-semibold text-white">
            Firebase Institutional Broadcast Backend
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">{institution?.schoolCode || schoolCode}</span>
          <span aria-hidden="true">·</span>
          <span>{institution?.schoolName || schoolName}</span>
        </div>

        {firebaseUser && member ? (
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
            <span>Authenticated as {firebaseUser.email}</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-emerald-400">
              Verified Role: {member.role} ({member.status})
            </span>
            {member.role === 'CHAIRMAN' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono tabular-nums text-blue-300">
                  <Users className="w-3.5 h-3.5" />
                  {enrolledTeachersCount} Approved Teachers
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="text-slate-400">
              Realtime Firestore Sync Active (FCM Web Push not configured)
            </span>
          </div>
        ) : (
          <p className="text-xs text-amber-300">
            Waiting for verified institutional membership session.
          </p>
        )}
      </div>
    </div>
  );
};
