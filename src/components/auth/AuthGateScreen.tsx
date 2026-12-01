import React, { useState } from 'react';
import {
  ShieldAlert,
  MailCheck,
  RefreshCw,
  LogOut,
  Building2,
  KeyRound,
  Clock,
  XCircle,
  CheckCircle2,
  Copy,
  Check,
  ArrowRight,
  Loader2,
  AlertCircle,
  Search,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEngine';

export const AuthGateScreen: React.FC = () => {
  const {
    authLifecycleStatus,
    firebaseUser,
    activeMember,
    activeInstitution,
    currentUser,
    pendingChairmanDraft,
    pendingTeacherDraft,
    newlyCreatedSchool,
    clearNewlyCreatedSchool,
    resendVerificationEmail,
    checkVerificationAndRefresh,
    recoverSchoolByCode,
    openAuthModal,
    logoutUser,
    setActivePage,
  } = useApp();

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [recoveryCode, setRecoveryCode] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const handleResendVerification = async () => {
    setBusy(true);
    setFeedback(null);
    const res = await resendVerificationEmail();
    setFeedback({
      type: res.success ? 'success' : 'error',
      text: res.message || (res.success ? 'Verification email sent.' : 'Could not resend email.'),
    });
    setBusy(false);
  };

  const handleCheckStatus = async () => {
    setBusy(true);
    setFeedback(null);
    const res = await checkVerificationAndRefresh();
    if (!res.verified || res.message) {
      setFeedback({
        type: 'error',
        text: res.message || 'Verification not yet complete.',
      });
    } else if (res.lifecycleStatus === 'PENDING') {
      soundEngine.playConfirm();
      setFeedback({
        type: 'success',
        text: 'Request verified and submitted. Awaiting approval from your school Chairman.',
      });
    }
    setBusy(false);
  };

  const handleRecoverByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryCode.trim()) return;
    setBusy(true);
    setFeedback(null);
    const res = await recoverSchoolByCode(recoveryCode);
    if (!res.success) {
      setFeedback({
        type: 'error',
        text: res.message || 'Could not locate an existing membership for that School Code.',
      });
    }
    setBusy(false);
  };

  const handleCopySchoolCode = (code: string) => {
    void navigator.clipboard.writeText(code);
    setCopiedCode(true);
    soundEngine.playSuccessChord();
    setTimeout(() => setCopiedCode(false), 3000);
  };

  return (
    <div className="min-h-[100dvh] w-full relative overflow-x-hidden bg-[#060D1F] flex items-center justify-center p-3 sm:p-6">
      {/* Background atmosphere matching ColorfulLoginPortal */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <div className="absolute -top-32 -left-24 w-[32rem] h-[32rem] rounded-full bg-blue-600/20 blur-3xl" />
        <div className="absolute top-1/4 -right-24 w-[30rem] h-[30rem] rounded-full bg-cyan-500/15 blur-3xl" />
        <div className="absolute -bottom-32 left-1/3 w-[32rem] h-[32rem] rounded-full bg-amber-500/10 blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-2xl">
        {/* LOADING STATE */}
        {authLifecycleStatus === 'LOADING' && !newlyCreatedSchool && (
          <div className="rounded-3xl border border-white/15 bg-[#0A1329] p-6 sm:p-10 text-center space-y-4 shadow-2xl">
            <div className="w-14 h-14 rounded-2xl bg-blue-600/20 border border-blue-500/40 text-blue-400 mx-auto flex items-center justify-center">
              <Loader2 className="w-7 h-7 animate-spin" />
            </div>
            <h2 className="text-xl font-extrabold text-white">Restoring SURAKSHA Session</h2>
            <p className="text-xs text-slate-400">
              Verifying Firebase Authentication and institutional membership permissions...
            </p>
          </div>
        )}

        {/* NEWLY CREATED CHAIRMAN INSTITUTION CODE CONFIRMATION */}
        {newlyCreatedSchool && (
          <div className="rounded-3xl border-2 border-emerald-500/50 bg-[#0A1329] p-5 sm:p-9 text-center space-y-6 shadow-2xl">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div className="space-y-1.5">
              <span className="inline-block text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
                Registration Successful · Institution Active in Firestore
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-white pt-1">
                {newlyCreatedSchool.school.name} is Registered!
              </h2>
              <p className="text-xs text-slate-300">
                Verified Chairman account configured for <strong>{newlyCreatedSchool.user.fullName}</strong>.
              </p>
            </div>

            <div className="bg-slate-950 border-2 border-amber-500/60 rounded-2xl p-4 sm:p-6 max-w-md mx-auto space-y-3 shadow-xl">
              <span className="text-[11px] font-mono text-slate-400 uppercase tracking-wider block">
                Unique School Code for Teachers
              </span>
              <div className="text-2xl sm:text-3xl font-black font-mono text-amber-300 tracking-wider break-all">
                {newlyCreatedSchool.school.code}
              </div>

              <button
                type="button"
                onClick={() => handleCopySchoolCode(newlyCreatedSchool.school.code)}
                className="w-full py-2.5 px-4 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span className="text-emerald-300">Copied to Clipboard!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copy School Code to Share</span>
                  </>
                )}
              </button>

              <p className="text-[11px] text-slate-400 text-left pt-2 border-t border-slate-800 leading-snug">
                Share this code with your teachers so they can register and request Chairman approval.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                clearNewlyCreatedSchool();
                setActivePage('dashboard');
              }}
              className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs inline-flex items-center gap-2 shadow-lg shadow-blue-600/30 cursor-pointer"
            >
              <span>Enter Chairman Command Center</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* EMAIL VERIFICATION GATE */}
        {!newlyCreatedSchool && authLifecycleStatus === 'EMAIL_UNVERIFIED' && (
          <div className="rounded-3xl border border-amber-500/40 bg-[#0A1329] p-5 sm:p-9 space-y-6 shadow-2xl">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4 border-b border-slate-800 pb-4 sm:pb-5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-300 flex items-center justify-center shrink-0">
                  <MailCheck className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg sm:text-xl font-black text-white">Verify Your Email Address</h2>
                  <p className="text-xs text-slate-300 mt-0.5 break-all">
                    Signed in as <strong className="text-sky-300">{firebaseUser?.email}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void logoutUser()}
                className="self-start sm:self-auto shrink-0 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs text-slate-300 space-y-2 leading-relaxed">
              <p>
                SURAKSHA enforces verified Firebase email accounts before activating a Chairman institution or submitting a Teacher approval request.
              </p>
              {pendingChairmanDraft && (
                <p className="text-amber-300 font-semibold">
                  Pending School Setup: {pendingChairmanDraft.schoolName} ({pendingChairmanDraft.city}, {pendingChairmanDraft.state})
                </p>
              )}
              {pendingTeacherDraft && (
                <p className="text-blue-300 font-semibold">
                  Pending Teacher Join Request: School Code {pendingTeacherDraft.schoolCode}
                </p>
              )}
            </div>

            {feedback && (
              <div
                className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                  feedback.type === 'success'
                    ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-200'
                    : 'bg-rose-950/70 border-rose-500/50 text-rose-200'
                }`}
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{feedback.text}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={handleCheckStatus}
                className="w-full sm:flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 hover:from-blue-500 hover:to-emerald-400 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-60"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                <span>I&apos;ve Verified My Email — Continue</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={handleResendVerification}
                className="w-full sm:w-auto py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs cursor-pointer disabled:opacity-60"
              >
                Resend Verification Email
              </button>
            </div>
          </div>
        )}

        {/* VERIFIED FIREBASE USER WITHOUT INSTITUTION MEMBERSHIP */}
        {!newlyCreatedSchool && authLifecycleStatus === 'NEEDS_ONBOARDING' && (
          <div className="rounded-3xl border border-white/15 bg-[#0A1329] p-5 sm:p-9 space-y-6 shadow-2xl">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4 border-b border-slate-800 pb-4 sm:pb-5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-blue-500/20 border border-blue-500/40 text-blue-300 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg sm:text-xl font-black text-white">Complete Institutional Onboarding</h2>
                  <p className="text-xs text-slate-300 mt-0.5 break-all">
                    Verified account: <strong className="text-emerald-300">{firebaseUser?.email}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void logoutUser()}
                className="self-start sm:self-auto shrink-0 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Your Firebase account is authenticated and verified, but it is not linked to an active SURAKSHA school yet. Choose how to proceed:
            </p>

            {feedback && (
              <div
                className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                  feedback.type === 'success'
                    ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-200'
                    : 'bg-rose-950/70 border-rose-500/50 text-rose-200'
                }`}
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{feedback.text}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => openAuthModal('CHAIRMAN_REGISTER')}
                className="p-5 rounded-2xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/40 text-left space-y-2 transition-all cursor-pointer"
              >
                <Building2 className="w-6 h-6 text-amber-400" />
                <div className="text-sm font-black text-white">Chairman: Register School</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Create a new institution profile and generate a unique School Code for your teachers.
                </p>
              </button>

              <button
                type="button"
                onClick={() => openAuthModal('TEACHER_REGISTER')}
                className="p-5 rounded-2xl bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-400/40 text-left space-y-2 transition-all cursor-pointer"
              >
                <KeyRound className="w-6 h-6 text-indigo-400" />
                <div className="text-sm font-black text-white">Teacher: Join with Code</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Enter your Chairman&apos;s School Code to submit a join request for approval.
                </p>
              </button>
            </div>

            {/* Existing Chairman/Teacher school code recovery */}
            <form
              onSubmit={handleRecoverByCode}
              className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3"
            >
              <div className="text-xs font-bold text-slate-200">
                Already registered your school in Firestore with this Firebase account?
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 md:top-2.5" />
                  <input
                    type="text"
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                    placeholder="Enter your existing School Code (e.g. MPS-DEL-1102)"
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-base md:text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-sky-400"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy || !recoveryCode.trim()}
                  className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50 sm:whitespace-nowrap"
                >
                  {busy ? 'Checking...' : 'Restore School Access'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TEACHER PENDING / REJECTED / REVOKED GATE */}
        {!newlyCreatedSchool &&
          (authLifecycleStatus === 'PENDING' ||
            authLifecycleStatus === 'REJECTED' ||
            authLifecycleStatus === 'REVOKED') && (
            <div className="rounded-3xl border border-indigo-500/40 bg-[#0A1329] p-5 sm:p-9 space-y-6 shadow-2xl">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4 border-b border-slate-800 pb-4 sm:pb-5">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${
                      authLifecycleStatus === 'PENDING'
                        ? 'bg-indigo-500/20 border-indigo-400/40 text-indigo-300'
                        : 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                    }`}
                  >
                    {authLifecycleStatus === 'PENDING' ? (
                      <Clock className="w-6 h-6 animate-pulse" />
                    ) : (
                      <XCircle className="w-6 h-6" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg sm:text-xl font-black text-white">
                      {authLifecycleStatus === 'PENDING'
                        ? 'Pending Chairman Approval'
                        : authLifecycleStatus === 'REVOKED'
                        ? 'Institutional Access Revoked'
                        : 'Registration Request Declined'}
                    </h2>
                    <p className="text-xs text-slate-300 mt-0.5 break-all">
                      {activeMember?.fullName || currentUser?.fullName} · {firebaseUser?.email}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void logoutUser()}
                  className="self-start sm:self-auto shrink-0 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
                  <span className="text-slate-400">Institution</span>
                  <span className="text-white font-bold text-right break-words">
                    {activeInstitution?.schoolName || activeMember?.schoolName || 'Registered Institution'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
                  <span className="text-slate-400">School Code</span>
                  <span className="font-mono text-sky-300 font-bold break-all">
                    {activeMember?.schoolCode || currentUser?.schoolCode}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-400">Authorization Status</span>
                  <span
                    className={`px-2.5 py-0.5 rounded font-mono font-bold text-[11px] ${
                      authLifecycleStatus === 'PENDING'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    }`}
                  >
                    {authLifecycleStatus}
                  </span>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                {authLifecycleStatus === 'PENDING'
                  ? 'Your verified Teacher join request is stored in Cloud Firestore. Access to Dashboard, School Maps, Evacuation routes, and Emergency Alerts remains locked until your school Chairman approves your account.'
                  : 'Your membership is not currently approved for this institution. Contact your school Chairman if access should be restored.'}
              </p>

              {feedback && (
                <div
                  className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                    feedback.type === 'success'
                      ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-200'
                      : 'bg-rose-950/70 border-rose-500/50 text-rose-200'
                  }`}
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{feedback.text}</span>
                </div>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={handleCheckStatus}
                className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                <span>Refresh Approval Status</span>
              </button>
            </div>
          )}
      </div>
    </div>
  );
};
