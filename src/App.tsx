import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { TopNavigation } from './components/layout/TopNavigation';
import { Sidebar } from './components/layout/Sidebar';
import { MobileBottomNav } from './components/layout/MobileBottomNav';

// Pages
import { DashboardPage } from './pages/DashboardPage';
import { SchoolMapPage } from './pages/SchoolMapPage';
import { EvacuationPage } from './pages/EvacuationPage';
import { SosPage } from './pages/SosPage';
import { AlertManagementPage } from './pages/AlertManagementPage';
import { TeacherTrackingPage } from './pages/TeacherTrackingPage';
import { DisasterMonitoringPage } from './pages/DisasterMonitoringPage';
import { IndiaDisasterInfoPage } from './pages/IndiaDisasterInfoPage';
import { DisasterNewsPage } from './pages/DisasterNewsPage';
import { MessagingPage } from './pages/MessagingPage';
import { DisasterSafetyGuidesPage } from './pages/DisasterSafetyGuidesPage';
import { SettingsPage } from './pages/SettingsPage';
import { ProfilePage } from './pages/ProfilePage';
import { AuthPage } from './pages/AuthPage';
import { AuthPortalModal } from './components/auth/AuthPortalModal';

import { ColorfulLoginPortal } from './components/auth/ColorfulLoginPortal';
import { AuthGateScreen } from './components/auth/AuthGateScreen';

const AppContent: React.FC = () => {
  const {
    activePage,
    isAuthModalOpen,
    setIsAuthModalOpen,
    isSessionAuthenticated,
    authLifecycleStatus,
    newlyCreatedSchool,
  } = useApp();

  const renderActivePage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage />;
      case 'map-management':
        return <SchoolMapPage />;
      case 'evacuation':
        return <EvacuationPage />;
      case 'sos':
        return <SosPage />;
      case 'alerts':
        return <AlertManagementPage />;
      case 'teacher-tracking':
        return <TeacherTrackingPage />;
      case 'disaster-monitoring':
        return <DisasterMonitoringPage />;
      case 'india-disasters':
        return <IndiaDisasterInfoPage />;
      case 'disaster-news':
        return <DisasterNewsPage />;
      case 'messaging':
        return <MessagingPage />;
      case 'safety-guides':
        return <DisasterSafetyGuidesPage />;
      case 'settings':
        return <SettingsPage />;
      case 'profile':
        return <ProfilePage />;
      case 'auth':
        return <AuthPage />;
      default:
        return <DashboardPage />;
    }
  };

  if (newlyCreatedSchool) {
    return <AuthGateScreen />;
  }

  if (authLifecycleStatus === 'LOADING') {
    return <AuthGateScreen />;
  }

  if (authLifecycleStatus === 'UNAUTHENTICATED') {
    return (
      <>
        <ColorfulLoginPortal />
        <AuthPortalModal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
        />
      </>
    );
  }

  if (!isSessionAuthenticated || authLifecycleStatus !== 'APPROVED') {
    return (
      <>
        <AuthGateScreen />
        <AuthPortalModal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
        />
      </>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-slate-950 text-slate-100 flex flex-col font-sans">
      <TopNavigation />

      <div className="flex-1 flex min-w-0 overflow-hidden">
        <Sidebar />

        <main className="flex-1 min-w-0 overflow-y-auto p-2.5 sm:p-4 md:p-6 lg:p-8 max-w-[1600px] w-full mx-auto pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-8">
          {renderActivePage()}
        </main>
      </div>

      <MobileBottomNav />

      {/* Global Multi-Step Authentication & School Registration Portal Modal */}
      <AuthPortalModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
