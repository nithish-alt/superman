import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  User,
  ShieldCheck,
  CheckCircle2,
  KeyRound,
  Link2,
  LogOut,
  AlertCircle,
  Building2,
  Lock,
  Loader2,
  BellRing,
  MapPin,
  Radar,
  Users,
  BookOpen,
  Settings,
  Globe,
  Newspaper,
  ChevronRight,
} from 'lucide-react';
import type { PageId } from '../types';

export const ProfilePage: React.FC = () => {
  const {
    userRole,
    currentUser,
    activeInstitution,
    activeMember,
    firebaseUser,
    authProviderIds,
    linkGoogleAccount,
    linkPasswordAccount,
    logoutUser,
    setActivePage,
  } = useApp();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const hasPasswordProvider = authProviderIds.includes('password');
  const hasGoogleProvider = authProviderIds.includes('google.com');

  const displayName = currentUser?.fullName || firebaseUser?.displayName || 'Authenticated User';
  const displayEmail = firebaseUser?.email || currentUser?.email || '—';
  const displaySchool = activeInstitution?.schoolName || currentUser?.schoolName || 'Registered Institution';
  const displaySchoolCode = activeMember?.schoolCode || currentUser?.schoolCode || '—';

  const badgeColor =
    userRole === 'CHAIRMAN'
      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
      : 'bg-blue-500/20 text-blue-300 border-blue-500/40';

  const handleLinkGoogle = async () => {
    setBusy(true);
    setFeedback(null);
    const res = await linkGoogleAccount();
    setFeedback({
      type: res.success ? 'success' : 'error',
      text: res.message || (res.success ? 'Google account linked.' : 'Could not link Google.'),
    });
    setBusy(false);
  };

  const handleLinkPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (newPassword.length < 6) {
      setFeedback({ type: 'error', text: 'Password must be at least 6 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ type: 'error', text: 'Passwords do not match.' });
      return;
    }
    setBusy(true);
    const res = await linkPasswordAccount(newPassword);
    if (res.success) {
      setNewPassword('');
      setConfirmPassword('');
    }
    setFeedback({
      type: res.success ? 'success' : 'error',
      text: res.message || (res.success ? 'Password linked.' : 'Could not add password.'),
    });
    setBusy(false);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow shrink-0">
              <User className="w-4 h-4" />
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-white">USER PROFILE &amp; AUTHENTICATION CREDENTIALS</h1>
            <span className={`text-xs px-2 py-0.5 rounded font-mono border shrink-0 ${badgeColor}`}>
              {userRole}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Verified Firebase institutional identity, school membership record, and sign-in provider controls.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void logoutUser()}
          className="px-4 py-2 min-h-[40px] sm:min-h-0 bg-red-950/60 hover:bg-red-900/60 text-red-200 rounded-lg text-xs font-bold border border-red-500/40 flex items-center gap-1.5 self-start md:self-auto shrink-0 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 text-red-400" />
          <span>Sign Out</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-start gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-red-950/60 border-red-500/40 text-red-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Verified Institutional Identity Card */}
        <div className="lg:col-span-5 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-2xl space-y-5">
          <div className="flex items-start justify-between gap-2">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-2xl font-bold shadow-lg shadow-blue-600/30 shrink-0">
              {displayName.split(' ').map((n) => n[0]).slice(0, 2).join('')}
            </div>
            <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border shrink-0 ${badgeColor}`}>
              {activeMember?.status || 'APPROVED'}
            </span>
          </div>

          <div>
            <h2 className="text-xl font-bold text-white">{displayName}</h2>
            <div className="text-xs text-blue-400 font-mono mt-0.5">
              {activeMember?.designation || currentUser?.designation || userRole}
            </div>
            <div className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span>{displaySchool}</span>
            </div>
          </div>

          <div className="space-y-2.5 pt-3 border-t border-slate-800 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-400 shrink-0">School Code:</span>
              <span className="font-mono font-bold text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                {displaySchoolCode}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <span className="text-slate-400 shrink-0">Verified Email:</span>
              <span className="text-slate-200 font-mono text-[11px] truncate max-w-full sm:max-w-[200px]">
                {displayEmail}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-400 shrink-0">Mobile Contact:</span>
              <span className="font-mono text-slate-200">{currentUser?.mobile || '—'}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <span className="text-slate-400 shrink-0">Firebase UID:</span>
              <span className="font-mono text-[10px] text-slate-400 truncate max-w-full sm:max-w-[180px]">
                {firebaseUser?.uid || '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Right Column: Sign-In Providers & Safe Account Linking */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-800">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Linked Firebase Sign-In Providers
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-white">Google Sign-In</div>
                  <div className="text-[11px] text-slate-400">OAuth Popup Provider</div>
                </div>
                {hasGoogleProvider ? (
                  <span className="text-[10px] font-mono font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded shrink-0">
                    LINKED
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleLinkGoogle}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Link Google</span>
                  </button>
                )}
              </div>

              <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-white">Email &amp; Password</div>
                  <div className="text-[11px] text-slate-400">Verified Credential</div>
                </div>
                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border shrink-0 ${
                    hasPasswordProvider
                      ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30'
                      : 'text-slate-400 bg-slate-800 border-slate-700'
                  }`}
                >
                  {hasPasswordProvider ? 'LINKED' : 'NOT SET'}
                </span>
              </div>
            </div>

            {!hasPasswordProvider && (
              <form onSubmit={handleLinkPassword} className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Add Email &amp; Password Login to This Account</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3 md:top-2.5" />
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New password (min 6 chars)"
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-8 pr-3 py-2 text-base md:text-xs text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm password"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-base md:text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Link Password Credential</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Mobile-Only Quick Navigation to Secondary SURAKSHA Modules */}
      <div className="md:hidden bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
            Campus Modules &amp; Tools
          </h3>
          <span className="text-[10px] font-mono text-slate-400">Quick Access</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {(
            [
              { id: 'alerts', label: 'Alert Broadcasts', icon: BellRing, color: 'text-amber-400 bg-amber-500/10 border-amber-500/25' },
              { id: 'map-management', label: 'Upload Campus Map', icon: MapPin, color: 'text-blue-400 bg-blue-500/10 border-blue-500/25' },
              { id: 'disaster-monitoring', label: 'Weather & IMD', icon: Radar, color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/25' },
              ...(userRole !== 'STUDENT'
                ? [{ id: 'teacher-tracking' as PageId, label: 'Faculty Tracking', icon: Users, color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25' }]
                : []),
              { id: 'safety-guides', label: 'Safety Guides', icon: BookOpen, color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/25' },
              { id: 'india-disasters', label: 'India Disasters', icon: Globe, color: 'text-orange-400 bg-orange-500/10 border-orange-500/25' },
              { id: 'disaster-news', label: 'Disaster News', icon: Newspaper, color: 'text-purple-400 bg-purple-500/10 border-purple-500/25' },
              { id: 'settings', label: 'App Settings', icon: Settings, color: 'text-slate-300 bg-slate-800 border-slate-700' },
            ] as { id: PageId; label: string; icon: React.ComponentType<{ className?: string }>; color: string }[]
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActivePage(item.id)}
                className="min-h-[52px] p-3 bg-slate-950/90 hover:bg-slate-800/80 border border-slate-800 rounded-xl flex items-center justify-between gap-2 text-left active:scale-[0.98] transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${item.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-semibold text-slate-200 leading-tight truncate">
                    {item.label}
                  </span>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
