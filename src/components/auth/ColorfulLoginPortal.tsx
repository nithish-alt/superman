import React, { useState } from 'react';
import {
  ShieldAlert,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Compass,
  ShieldCheck,
  BellRing,
  AlertCircle,
  LogIn,
  UserPlus,
  KeyRound,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { validateEmail } from '../../services/authService';
import { soundEngine } from '../../utils/soundEngine';

interface ColorfulLoginPortalProps {
  embedded?: boolean;
  onComplete?: (selectedRole: 'TEACHER' | 'CHAIRMAN') => void;
}

export const ColorfulLoginPortal: React.FC<ColorfulLoginPortalProps> = ({
  embedded = false,
}) => {
  const {
    signInWithEmail,
    signInWithGoogle,
    sendPasswordReset,
    openAuthModal,
  } = useApp();

  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [showForgotMode, setShowForgotMode] = useState<boolean>(false);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMsg('Please enter your registered email address.');
      return;
    }
    if (!validateEmail(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address (for example: name@school.edu.in).');
      return;
    }

    if (showForgotMode) {
      setBusy(true);
      const res = await sendPasswordReset(trimmedEmail);
      setBusy(false);
      if (res.success) {
        soundEngine.playSuccessChord();
        setInfoMsg(res.message || 'Password reset email sent.');
        setShowForgotMode(false);
      } else {
        setErrorMsg(res.message || 'Could not send password reset email.');
      }
      return;
    }

    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setBusy(true);
    const res = await signInWithEmail(trimmedEmail, password);
    setBusy(false);
    if (!res.success) {
      setErrorMsg(res.message || 'Authentication failed. Please check your email and password.');
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    const res = await signInWithGoogle();
    setBusy(false);
    if (!res.success) {
      setErrorMsg(res.message || 'Google sign-in failed.');
    }
  };

  const outerClass = embedded
    ? 'w-full rounded-3xl overflow-hidden shadow-2xl bg-[linear-gradient(180deg,#1638B5_0%,#1D5BD6_34%,#0891D6_68%,#14C6E6_100%)]'
    : 'min-h-[100dvh] w-full overflow-x-hidden bg-[linear-gradient(180deg,#1638B5_0%,#1D5BD6_34%,#0891D6_68%,#14C6E6_100%)] flex flex-col justify-center px-4 py-6 sm:px-6 sm:py-10 lg:px-10';

  return (
    <div className={outerClass}>
      <div
        className={`w-full mx-auto ${
          embedded ? 'p-4 sm:p-8' : 'max-w-md lg:max-w-5xl'
        }`}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
          {/* Desktop Side Feature Panel & Mobile Compact Brand Hero */}
          <div className="lg:col-span-5 text-white space-y-5">
            {/* Brand Header Lockup */}
            <div className="flex flex-col items-center text-center lg:items-start lg:text-left space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-white/15 border border-white/35 backdrop-blur-sm flex items-center justify-center shadow-lg shadow-blue-950/25">
                <ShieldAlert className="w-9 h-9 text-white" />
              </div>

              <div className="space-y-1">
                <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
                  SURAKSHA
                </h1>
                <p className="text-xs sm:text-sm font-medium text-sky-100">
                  School Safety &amp; Emergency Coordination Portal
                </p>
              </div>
            </div>

            {/* Extended Overview Visible on Desktop (keeps mobile above-the-fold focused on Login) */}
            <div className="hidden lg:block space-y-4 pt-2">
              <h2 className="text-2xl font-extrabold leading-snug text-white [text-wrap:balance]">
                Protect Every Classroom with Instant Campus Coordination.
              </h2>
              <p className="text-sm text-sky-50/90 leading-relaxed">
                Unified Firebase institutional sign-in automatically loads your verified Chairman command desk or approved Teacher workspace.
              </p>

              <div className="space-y-3 pt-2">
                <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/12 border border-white/25 backdrop-blur-sm">
                  <div className="w-9 h-9 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <Compass className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">Live Campus Satellite Routes</div>
                    <p className="text-[11px] text-sky-50/90 mt-0.5 leading-relaxed">
                      Clear Exit Gate &amp; Assembly Point walking pathways across school blocks.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/12 border border-white/25 backdrop-blur-sm">
                  <div className="w-9 h-9 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">Role-Verified Institutional Access</div>
                    <p className="text-[11px] text-sky-50/90 mt-0.5 leading-relaxed">
                      Chairman and Teacher permissions enforced directly via Firebase Authentication &amp; Firestore rules.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/12 border border-white/25 backdrop-blur-sm">
                  <div className="w-9 h-9 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <BellRing className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">Direct SOS &amp; Broadcast Alerts</div>
                    <p className="text-[11px] text-sky-50/90 mt-0.5 leading-relaxed">
                      Real-time emergency broadcasting with per-teacher acknowledgement receipts.
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-white/25 flex items-center justify-between text-xs text-sky-100 font-medium">
                <span>NDMA &amp; NSSP Aligned</span>
                <span>Firebase Auth Protected</span>
              </div>
            </div>
          </div>

          {/* Primary Auth Form Column (Centered max-w-md so desktop inputs stay crisp) */}
          <div className="lg:col-span-7 w-full max-w-md mx-auto">
            <div className="rounded-3xl bg-white/12 border border-white/25 backdrop-blur-md p-5 sm:p-7 shadow-[0_20px_50px_rgba(7,26,82,0.28)] space-y-5">
              <div className="text-center sm:text-left space-y-1">
                <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                  {showForgotMode ? 'Reset Your Password' : 'Sign In'}
                </h2>
                <p className="text-xs sm:text-sm text-sky-50/90 leading-relaxed">
                  {showForgotMode
                    ? 'Enter your registered email address to receive a Firebase password reset link.'
                    : 'Sign in with your verified email and password or Google account.'}
                </p>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3.5 rounded-2xl bg-white border border-red-200 text-xs text-red-700 font-semibold flex items-start gap-2.5 shadow-sm"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{errorMsg}</span>
                </div>
              )}

              {infoMsg && (
                <div
                  role="status"
                  className="p-3.5 rounded-2xl bg-white border border-sky-200 text-xs text-[#0E2B7A] font-semibold flex items-start gap-2.5 shadow-sm"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#163DB8] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{infoMsg}</span>
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="suraksha-login-email"
                    className="block text-xs sm:text-sm font-semibold text-white mb-1.5"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#1D4ED8] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="suraksha-login-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder="you@school.edu.in"
                      className="w-full min-h-[48px] bg-white border border-white/80 rounded-2xl pl-11 pr-4 py-3 text-base sm:text-sm text-[#0F2454] placeholder-slate-400 shadow-sm focus:outline-none focus:ring-4 focus:ring-white/35 transition-all"
                    />
                  </div>
                </div>

                {!showForgotMode && (
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label
                        htmlFor="suraksha-login-password"
                        className="block text-xs sm:text-sm font-semibold text-white"
                      >
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setShowForgotMode(true);
                          setErrorMsg(null);
                          setInfoMsg(null);
                        }}
                        className="min-h-[32px] px-1 text-xs text-white hover:text-sky-100 underline underline-offset-2 font-semibold cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#1D4ED8] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="suraksha-login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setErrorMsg(null);
                        }}
                        placeholder="Enter your password"
                        className="w-full min-h-[48px] bg-white border border-white/80 rounded-2xl pl-11 pr-12 py-3 text-base sm:text-sm text-[#0F2454] placeholder-slate-400 shadow-sm focus:outline-none focus:ring-4 focus:ring-white/35 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-[#1638B5] rounded-xl transition-colors cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full min-h-[48px] py-3 px-5 rounded-2xl bg-[#0D2B82] hover:bg-[#092166] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-950/30 transition-all active:scale-[0.99] cursor-pointer disabled:opacity-60"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                  <span>{showForgotMode ? 'Send Password Reset Email' : 'Sign In'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                {showForgotMode && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowForgotMode(false);
                      setErrorMsg(null);
                    }}
                    className="w-full min-h-[44px] py-2 px-4 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/35 text-xs font-semibold text-white transition-colors cursor-pointer"
                  >
                    Back to Email &amp; Password Sign-In
                  </button>
                )}
              </form>

              {!showForgotMode && (
                <div className="space-y-3">
                  <div className="relative flex items-center py-0.5">
                    <div className="flex-grow border-t border-white/30" />
                    <span className="flex-shrink mx-3 text-[11px] text-white/90 uppercase font-semibold tracking-wider">
                      or
                    </span>
                    <div className="flex-grow border-t border-white/30" />
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleGoogleSignIn}
                    className="w-full min-h-[48px] py-3 px-4 rounded-2xl bg-white hover:bg-sky-50 text-[#0F2454] font-bold text-sm flex items-center justify-center gap-2.5 shadow-md transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.13H1.02v3.14C3.03 21.17 7.19 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.03 14.04A7.18 7.18 0 0 1 4.65 12c0-.71.13-1.4.38-2.04V6.82H1.02A11.98 11.98 0 0 0 0 12c0 1.93.46 3.76 1.02 5.18l4.01-3.14z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.83c1.8 0 3.41.62 4.68 1.84l3.5-3.5C18.07 1.19 15.3 0 12 0 7.19 0 3.03 2.83 1.02 6.82l4.01 3.14c.98-2.94 3.73-5.13 6.97-5.13z"
                      />
                    </svg>
                    <span>Continue with Google</span>
                  </button>
                </div>
              )}

              {/* New User Onboarding Actions */}
              <div className="pt-4 border-t border-white/25 space-y-2.5">
                <p className="text-xs font-semibold text-white text-center sm:text-left">
                  New to SURAKSHA? Register your role:
                </p>
                <div className="grid grid-cols-1 gap-2.5">
                  <button
                    type="button"
                    onClick={() => openAuthModal('CHAIRMAN_REGISTER')}
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#0D2B82]/90 hover:bg-[#092166] border border-white/25 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4 shrink-0" />
                    <span>Chairman: Register School</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openAuthModal('TEACHER_REGISTER')}
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/40 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4 shrink-0" />
                    <span>Teacher: Join with Code</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Compact mobile trust footer */}
            <p className="lg:hidden text-center text-[11px] font-medium text-white/90 mt-4">
              NDMA &amp; NSSP Aligned · Firebase Auth Protected
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
