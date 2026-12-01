import React from 'react';
import { useApp, AuthViewMode } from '../../context/AppContext';
import { X, ShieldAlert } from 'lucide-react';
import { WelcomeScreen } from './WelcomeScreen';
import { ChairmanRegistrationModal } from './ChairmanRegistrationModal';
import { TeacherRegistrationModal } from './TeacherRegistrationModal';
import { LoginModal } from './LoginModal';

interface AuthPortalModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialView?: AuthViewMode;
}

export const AuthPortalModal: React.FC<AuthPortalModalProps> = ({
  isOpen,
  onClose,
  initialView = 'WELCOME',
}) => {
  const {
    authInitialView,
    setAuthInitialView,
    setActivePage,
  } = useApp();

  const currentView = authInitialView || initialView;

  if (!isOpen) return null;

  const isCanvaFlow =
    currentView === 'CHAIRMAN_REGISTER' || currentView === 'TEACHER_REGISTER';

  if (isCanvaFlow) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center sm:p-5 bg-[#082266]/70 backdrop-blur-md animate-in fade-in duration-150">
        <div className="w-full h-[100dvh] sm:h-auto sm:max-h-[92dvh] sm:max-w-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col bg-[linear-gradient(180deg,#1638B5_0%,#1D5BD6_34%,#0891D6_68%,#14C6E6_100%)] border-0 sm:border sm:border-white/30">
          {/* Top Header Bar */}
          <div className="px-4 sm:px-6 py-3.5 bg-[#0D2B82]/40 border-b border-white/20 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/35 flex items-center justify-center text-white shadow-sm shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-black text-white text-sm sm:text-base tracking-tight">
                    SURAKSHA
                  </span>
                  <span className="text-[10px] font-semibold text-sky-100 uppercase tracking-wider">
                    {currentView === 'CHAIRMAN_REGISTER'
                      ? 'Chairman Registration'
                      : 'Teacher Join'}
                  </span>
                </div>
                <p className="text-[11px] text-sky-100/90 truncate">
                  {currentView === 'CHAIRMAN_REGISTER'
                    ? 'Register Institution · 5-Step Setup'
                    : 'Connect to Registered School via Code'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white transition-colors cursor-pointer shrink-0"
              title="Close Portal"
              aria-label="Close Portal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="p-4 sm:p-7 pb-8 flex-1 overflow-y-auto overscroll-contain">
            {currentView === 'CHAIRMAN_REGISTER' && (
              <ChairmanRegistrationModal
                onBackToWelcome={() => setAuthInitialView('WELCOME')}
                onSuccessComplete={() => {
                  onClose();
                  setActivePage('dashboard');
                }}
              />
            )}

            {currentView === 'TEACHER_REGISTER' && (
              <TeacherRegistrationModal
                onBackToWelcome={() => setAuthInitialView('WELCOME')}
                onSuccessComplete={() => {
                  onClose();
                }}
              />
            )}
          </div>

          {/* Bottom Bar */}
          <div className="px-4 sm:px-6 py-2.5 bg-[#0D2B82]/25 border-t border-white/20 flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-white/90 shrink-0">
            <span>NDMA Guidelines Aligned</span>
            <span>Firebase Auth · Cloud Firestore</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-700/80 rounded-3xl w-full max-w-3xl max-h-[92dvh] sm:max-h-[90vh] shadow-2xl overflow-hidden flex flex-col my-auto border-t-2 border-t-blue-500/80">
        {/* Top Institutional Header Bar */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center text-white shadow-md shadow-red-600/30 shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-black text-white text-sm tracking-tight">SURAKSHA</span>
                <span className="text-[10px] font-mono bg-blue-500/20 text-blue-300 px-1.5 py-0.2 rounded border border-blue-500/30">
                  PORTAL
                </span>
              </div>
              <p className="text-[10px] text-slate-400 truncate">
                School Registration & Unified Firebase Authentication
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer shrink-0"
            title="Close Portal"
            aria-label="Close Portal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-8 flex-1 overflow-y-auto">
          {currentView === 'WELCOME' && (
            <WelcomeScreen onSelectView={(view) => setAuthInitialView(view)} />
          )}

          {currentView === 'CHAIRMAN_LOGIN' && (
            <LoginModal
              initialRole="CHAIRMAN"
              onBackToWelcome={() => setAuthInitialView('WELCOME')}
              onSwitchToRegister={() => setAuthInitialView('CHAIRMAN_REGISTER')}
              onLoginSuccess={() => {
                onClose();
                setActivePage('dashboard');
              }}
            />
          )}

          {currentView === 'TEACHER_LOGIN' && (
            <LoginModal
              initialRole="TEACHER"
              onBackToWelcome={() => setAuthInitialView('WELCOME')}
              onSwitchToRegister={() => setAuthInitialView('TEACHER_REGISTER')}
              onLoginSuccess={() => {
                onClose();
                setActivePage('dashboard');
              }}
            />
          )}
        </div>

        <div className="px-4 sm:px-6 py-3 bg-slate-950/60 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-slate-500 shrink-0">
          <span>National Disaster Management Guidelines Compliant</span>
          <span>Firebase Authentication · Cloud Firestore Rules</span>
        </div>
      </div>
    </div>
  );
};
