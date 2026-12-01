import React, { useState } from 'react';
import {
  LogIn,
  Mail,
  Lock,
  ArrowRight,
  ArrowLeft,
  Building2,
  Users,
  AlertCircle,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UserRole } from '../../types';
import { soundEngine } from '../../utils/soundEngine';
import { validateEmail } from '../../services/authService';

interface LoginModalProps {
  initialRole?: UserRole;
  onBackToWelcome: () => void;
  onSwitchToRegister: (role: UserRole) => void;
  onLoginSuccess: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  initialRole = 'CHAIRMAN',
  onBackToWelcome,
  onSwitchToRegister,
  onLoginSuccess,
}) => {
  const { signInWithEmail, signInWithGoogle, sendPasswordReset } = useApp();

  const [activeRole, setActiveRole] = useState<UserRole>(initialRole);
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleRoleChange = (role: UserRole) => {
    setActiveRole(role);
    setErrorMsg(null);
    setInfoMsg(null);
    soundEngine.playTick();
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setErrorMsg('Please enter your email address');
      return;
    }
    if (!validateEmail(email)) {
      setErrorMsg('Please enter a valid email address');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password');
      return;
    }

    setBusy(true);
    const res = await signInWithEmail(email, password);
    setBusy(false);
    if (res.success) {
      if (res.lifecycleStatus === 'APPROVED') {
        onLoginSuccess();
      }
    } else {
      setErrorMsg(res.message || 'Login failed. Please check credentials.');
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    const res = await signInWithGoogle();
    setBusy(false);
    if (res.success && res.lifecycleStatus === 'APPROVED') {
      onLoginSuccess();
    } else if (!res.success) {
      setErrorMsg(res.message || 'Google login failed.');
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!validateEmail(email)) {
      setErrorMsg('Enter your registered email address first, then click Forgot Password.');
      return;
    }
    setBusy(true);
    const res = await sendPasswordReset(email);
    setBusy(false);
    if (res.success) {
      setInfoMsg(res.message || 'Password reset link sent.');
    } else {
      setErrorMsg(res.message || 'Could not send reset email.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold ${
              activeRole === 'CHAIRMAN'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
            }`}
          >
            <LogIn className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">
              {activeRole === 'CHAIRMAN' ? 'Chairman Institutional Login' : 'Teacher / Faculty Login'}
            </h3>
            <p className="text-xs text-slate-400">
              Sign in with your verified Firebase institutional account
            </p>
          </div>
        </div>

        <button
          onClick={onBackToWelcome}
          className="text-xs text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Role Options</span>
        </button>
      </div>

      <div className="p-1 bg-slate-950 rounded-xl border border-slate-800 grid grid-cols-2 gap-1">
        <button
          type="button"
          onClick={() => handleRoleChange('CHAIRMAN')}
          className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
            activeRole === 'CHAIRMAN'
              ? 'bg-amber-500 text-slate-950 shadow-md font-black'
              : 'text-slate-400 hover:text-white hover:bg-slate-900'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          <span>Chairman Login</span>
        </button>

        <button
          type="button"
          onClick={() => handleRoleChange('TEACHER')}
          className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
            activeRole === 'TEACHER'
              ? 'bg-blue-600 text-white shadow-md font-black'
              : 'text-slate-400 hover:text-white hover:bg-slate-900'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Teacher Login</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 bg-red-950/60 border border-red-500/50 rounded-xl text-xs text-red-200 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {infoMsg && (
        <div className="p-3 bg-emerald-950/60 border border-emerald-500/50 rounded-xl text-xs text-emerald-200 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>{infoMsg}</span>
        </div>
      )}

      <form onSubmit={handleLogin} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Registered Email Address
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setErrorMsg(null);
              }}
              placeholder="e.g. name@school.edu.in"
              className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-base md:text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-semibold text-slate-300">
              Account Password
            </label>
            <button
              type="button"
              onClick={handleForgotPassword}
              className="text-[11px] text-blue-400 hover:underline font-semibold cursor-pointer"
            >
              Forgot Password?
            </button>
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setErrorMsg(null);
              }}
              placeholder="••••••••"
              className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-base md:text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className={`w-full py-3 rounded-xl text-xs font-black flex items-center justify-center gap-2 shadow-lg transition-all active:scale-95 cursor-pointer disabled:opacity-60 ${
            activeRole === 'CHAIRMAN'
              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/20'
              : 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-600/30'
          }`}
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
          <span>Sign In</span>
          <ArrowRight className="w-3.5 h-3.5 ml-1" />
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={handleGoogleLogin}
          className="w-full py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
        >
          <span>Continue with Google</span>
        </button>
      </form>

      <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
        <span className="text-slate-400">
          {activeRole === 'CHAIRMAN' ? 'Need to register a new school?' : 'Not connected to your school yet?'}
        </span>
        <button
          type="button"
          onClick={() => onSwitchToRegister(activeRole)}
          className={`font-bold hover:underline cursor-pointer ${
            activeRole === 'CHAIRMAN' ? 'text-amber-400' : 'text-blue-400'
          }`}
        >
          {activeRole === 'CHAIRMAN' ? 'Register School' : 'Join with School Code'}
        </button>
      </div>
    </div>
  );
};
