import React from 'react';
import { useApp } from '../../context/AppContext';
import { useFirebaseAlertSession } from '../../hooks/useFirebaseAlertSession';
import { AlertErrorBoundary } from './AlertErrorBoundary';
import { TeacherNotificationDashboard } from './TeacherNotificationDashboard';

const DashboardTeacherAlertInner: React.FC = () => {
  const { userRole, setActivePage } = useApp();
  const { firebaseUser, schoolCode, member, sessionError } = useFirebaseAlertSession();

  if (sessionError) {
    throw sessionError;
  }

  if (userRole !== 'TEACHER') {
    return null;
  }

  return (
    <TeacherNotificationDashboard
      firebaseUid={firebaseUser?.uid || null}
      schoolCode={schoolCode}
      member={member}
      compact
      onNavigateToAlerts={() => setActivePage('alerts')}
    />
  );
};

export const DashboardTeacherAlertWidget: React.FC = () => {
  return (
    <AlertErrorBoundary>
      <DashboardTeacherAlertInner />
    </AlertErrorBoundary>
  );
};
