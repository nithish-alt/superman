import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { AlertErrorBoundary } from '../components/alerts/AlertErrorBoundary';
import { FirebaseAlertSessionBar } from '../components/alerts/FirebaseAlertSessionBar';
import { ChairmanBroadcastDashboard } from '../components/alerts/ChairmanBroadcastDashboard';
import { TeacherNotificationDashboard } from '../components/alerts/TeacherNotificationDashboard';
import { useFirebaseAlertSession } from '../hooks/useFirebaseAlertSession';

const AlertManagementInner: React.FC = () => {
  const {
    userRole,
    currentUser,
    schoolCode,
    setSchoolCode,
    schoolName,
    firebaseUser,
    authLoading,
    institution,
    member,
    enrolledTeachers,
    sessionError,
    handleMembershipSynced,
  } = useFirebaseAlertSession();

  if (sessionError) {
    throw sessionError;
  }

  const userFullName =
    currentUser?.fullName ||
    firebaseUser?.displayName ||
    (userRole === 'CHAIRMAN' ? 'Dr. Ramesh Sharma' : 'Faculty Member');

  return (
    <div className="space-y-6">
      {/* Firebase Auth & Institutional Membership Bar */}
      <FirebaseAlertSessionBar
        userRole={userRole}
        firebaseUser={firebaseUser}
        authLoading={authLoading}
        schoolCode={schoolCode}
        schoolName={schoolName}
        userFullName={userFullName}
        designation={currentUser?.designation}
        institution={institution}
        member={member}
        enrolledTeachersCount={enrolledTeachers.length}
        onSchoolCodeChange={setSchoolCode}
        onMembershipSynced={handleMembershipSynced}
      />

      {/* Strict Role Separation */}
      {userRole === 'CHAIRMAN' ? (
        <ChairmanBroadcastDashboard
          firebaseUid={firebaseUser?.uid || null}
          schoolCode={schoolCode}
          schoolName={schoolName}
          senderName={`${userFullName} (Chairman / Campus Administrator)`}
          institution={institution}
          member={member}
          enrolledTeachers={enrolledTeachers}
        />
      ) : userRole === 'TEACHER' ? (
        <TeacherNotificationDashboard
          firebaseUid={firebaseUser?.uid || null}
          schoolCode={schoolCode}
          member={member}
        />
      ) : (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex items-start gap-3 text-xs text-slate-300">
          <ShieldAlert className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-white">
              Institutional Emergency Broadcast System
            </h2>
            <p className="leading-relaxed text-slate-400">
              Emergency broadcast controls and teacher acknowledgement dashboards are restricted to
              authenticated Chairman and Teacher accounts for your institution.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export const AlertManagementPage: React.FC = () => {
  return (
    <AlertErrorBoundary>
      <AlertManagementInner />
    </AlertErrorBoundary>
  );
};
