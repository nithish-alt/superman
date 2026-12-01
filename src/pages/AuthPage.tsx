import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { WelcomeScreen } from '../components/auth/WelcomeScreen';
import { ChairmanRegistrationModal } from '../components/auth/ChairmanRegistrationModal';
import { TeacherRegistrationModal } from '../components/auth/TeacherRegistrationModal';
import { LoginModal } from '../components/auth/LoginModal';
import { ColorfulLoginPortal } from '../components/auth/ColorfulLoginPortal';
import { ShieldAlert, ArrowLeft, LogIn, UserPlus } from 'lucide-react';

export const AuthPage: React.FC = () => {
  const {
    authInitialView,
    setAuthInitialView,
    setActivePage,
  } = useApp();

  const [tabMode, setTabMode] = useState<'LOGIN_PORTAL' | 'ONBOARDING'>('LOGIN_PORTAL');

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Top Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-sky-400">
            <ShieldAlert className="w-4 h-4" />
            <span>SURAKSHA Accounts & Institution Onboarding</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
            Login & Campus Registration Portal
          </h1>
          <p className="text-xs text-slate-300">
            Manage verified Firebase institutional authentication and onboarding.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            onClick={() => setTabMode('LOGIN_PORTAL')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              tabMode === 'LOGIN_PORTAL'
                ? 'bg-gradient-to-r from-blue-600 to-emerald-500 text-white shadow-md'
                : 'bg-slate-800 text-slate-300 border border-slate-700 hover:text-white'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Login Portal</span>
          </button>

          <button
            onClick={() => {
              setTabMode('ONBOARDING');
              setAuthInitialView('WELCOME');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              tabMode === 'ONBOARDING'
                ? 'bg-amber-500 text-slate-950 shadow-md'
                : 'bg-slate-800 text-slate-300 border border-slate-700 hover:text-white'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>School Registration</span>
          </button>

          <button
            onClick={() => setActivePage('dashboard')}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Workspace</span>
          </button>
        </div>
      </div>

      {tabMode === 'LOGIN_PORTAL' ? (
        <ColorfulLoginPortal embedded={true} />
      ) : (
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl">
          {authInitialView === 'WELCOME' && (
            <WelcomeScreen onSelectView={(view) => setAuthInitialView(view)} />
          )}

          {authInitialView === 'CHAIRMAN_REGISTER' && (
            <ChairmanRegistrationModal
              onBackToWelcome={() => setAuthInitialView('WELCOME')}
              onSuccessComplete={() => {
                setActivePage('dashboard');
              }}
            />
          )}

          {authInitialView === 'TEACHER_REGISTER' && (
            <TeacherRegistrationModal
              onBackToWelcome={() => setAuthInitialView('WELCOME')}
              onSuccessComplete={() => {}}
            />
          )}

          {authInitialView === 'CHAIRMAN_LOGIN' && (
            <LoginModal
              initialRole="CHAIRMAN"
              onBackToWelcome={() => setAuthInitialView('WELCOME')}
              onSwitchToRegister={() => setAuthInitialView('CHAIRMAN_REGISTER')}
              onLoginSuccess={() => {
                setActivePage('dashboard');
              }}
            />
          )}

          {authInitialView === 'TEACHER_LOGIN' && (
            <LoginModal
              initialRole="TEACHER"
              onBackToWelcome={() => setAuthInitialView('WELCOME')}
              onSwitchToRegister={() => setAuthInitialView('TEACHER_REGISTER')}
              onLoginSuccess={() => {
                setActivePage('evacuation');
              }}
            />
          )}
        </div>
      )}
    </div>
  );
};
