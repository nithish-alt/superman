import React from 'react';
import {
  ShieldAlert,
  Users,
  Building2,
  UserPlus,
  LogIn,
  CheckCircle2,
  ArrowRight,
  School,
} from 'lucide-react';
import { soundEngine } from '../../utils/soundEngine';
import { AuthViewMode } from '../../context/AppContext';

interface WelcomeScreenProps {
  onSelectView: (view: AuthViewMode) => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  onSelectView,
}) => {
  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="text-center space-y-2">
        <div className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-300 text-xs font-semibold">
          <ShieldAlert className="w-3.5 h-3.5 text-blue-400 shrink-0" />
          <span>SURAKSHA Institutional Portal</span>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <span>NDMA Guidelines Compliant</span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
          Welcome to SURAKSHA
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 max-w-xl mx-auto leading-relaxed">
          The national standard for campus pedestrian evacuation, emergency incident command, and real-time faculty-student safety accounting.
        </p>
      </div>

      {/* Two Primary Role Cards: Chairman vs Teacher */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
        {/* CARD 1: CHAIRMAN */}
        <div className="bg-slate-900/90 border-2 border-amber-500/30 hover:border-amber-500/70 rounded-2xl p-4 sm:p-6 transition-all shadow-xl flex flex-col justify-between group relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full blur-2xl pointer-events-none" />

          <div>
            <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
              <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 flex items-center justify-center shadow-lg shadow-amber-500/10">
                <Building2 className="w-6 h-6" />
              </div>
              <span className="text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded uppercase">
                Institutional Authority
              </span>
            </div>

            <h3 className="text-lg font-black text-white group-hover:text-amber-300 transition-colors">
              Chairman / Administrator
            </h3>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Register your educational institution, upload custom aerial satellite maps, designate egress points, and manage campus safety.
            </p>

            <ul className="mt-4 space-y-2 text-xs text-slate-300 border-t border-slate-800/80 pt-3">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Verified Firebase Authentication & school registration</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Generates a unique School Code to share with teachers</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Full incident command & teacher authorization control</span>
              </li>
            </ul>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-800/80 space-y-2.5">
            <button
              onClick={() => {
                soundEngine.playConfirm();
                onSelectView('CHAIRMAN_REGISTER');
              }}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-600/20 transition-all active:scale-95 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Register School (Step-by-Step)</span>
              <ArrowRight className="w-3.5 h-3.5 ml-auto" />
            </button>

            <button
              onClick={() => {
                soundEngine.playTick();
                onSelectView('CHAIRMAN_LOGIN');
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
            >
              <LogIn className="w-4 h-4 text-amber-400" />
              <span>Chairman Login</span>
            </button>
          </div>
        </div>

        {/* CARD 2: TEACHER */}
        <div className="bg-slate-900/90 border-2 border-blue-500/30 hover:border-blue-500/70 rounded-2xl p-4 sm:p-6 transition-all shadow-xl flex flex-col justify-between group relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 rounded-full blur-2xl pointer-events-none" />

          <div>
            <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
              <div className="w-12 h-12 rounded-xl bg-blue-500/20 border border-blue-500/40 text-blue-300 flex items-center justify-center shadow-lg shadow-blue-500/10">
                <Users className="w-6 h-6" />
              </div>
              <span className="text-[10px] font-mono font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30 px-2 py-0.5 rounded uppercase">
                Faculty & Floor Marshal
              </span>
            </div>

            <h3 className="text-lg font-black text-white group-hover:text-blue-300 transition-colors">
              Teacher / Faculty
            </h3>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Connect to your registered institution using your Chairman&apos;s School Code to view evacuation paths and report student cohort safety.
            </p>

            <ul className="mt-4 space-y-2 text-xs text-slate-300 border-t border-slate-800/80 pt-3">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span>Verified Teacher onboarding via Chairman School Code</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span>View cadastre maps, exit gates, and safe muster grounds</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span>Real-time emergency broadcast acknowledgements</span>
              </li>
            </ul>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-800/80 space-y-2.5">
            <button
              onClick={() => {
                soundEngine.playConfirm();
                onSelectView('TEACHER_REGISTER');
              }}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-blue-600/30 transition-all active:scale-95 cursor-pointer"
            >
              <School className="w-4 h-4" />
              <span>Join School with Code</span>
              <ArrowRight className="w-3.5 h-3.5 ml-auto" />
            </button>

            <button
              onClick={() => {
                soundEngine.playTick();
                onSelectView('TEACHER_LOGIN');
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
            >
              <LogIn className="w-4 h-4 text-blue-400" />
              <span>Teacher Login</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
