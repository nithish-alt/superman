/**
 * SURAKSHA Live Safety Status Dashboard Component
 * Section 2 & 3: Chairman's Live Safety Status Dashboard with 3 Status Cards & Teacher Status List
 */

import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { TeacherRecord, TeacherSafetyStatus } from '../../types';
import { calculateSafetyStatusCounts } from '../../services/safetyStatusService';
import {
  ShieldCheck,
  CheckCircle2,
  AlertOctagon,
  Clock,
  Search,
  RotateCcw,
  MessageSquare,
  MapPin,
  Compass,
  Radio,
  Sparkles,
  PhoneCall,
  Check,
  X,
  ExternalLink,
  ChevronRight,
  Filter,
} from 'lucide-react';
import { soundEngine } from '../../utils/soundEngine';

export const LiveSafetyStatusSection: React.FC = () => {
  const {
    teachers,
    updateTeacherSafetyStatus,
    resetAllTeacherSafetyStatuses,
    setActivePage,
    setActiveReportingTeacherId,
    speakInstruction,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | TeacherSafetyStatus>('ALL');
  const [actionSuccessNotice, setActionSuccessNotice] = useState<string | null>(null);

  // Compute live safety status counts
  const { safeCount, needHelpCount, notRespondedCount, totalTeachers, safePercentage } = useMemo(() => {
    return calculateSafetyStatusCounts(teachers);
  }, [teachers]);

  // Filter teachers list by search query and status tab
  const filteredTeachers = useMemo(() => {
    return teachers.filter((teacher) => {
      const currentStatus: TeacherSafetyStatus = teacher.safetyStatus || 'NOT RESPONDED';
      const matchesStatus = statusFilter === 'ALL' || currentStatus === statusFilter;
      const matchesSearch =
        teacher.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        teacher.employeeId.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (teacher.assignedLocation || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        teacher.currentLocation.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesStatus && matchesSearch;
    });
  }, [teachers, statusFilter, searchQuery]);

  const handleSimulateStatus = (teacher: TeacherRecord, status: TeacherSafetyStatus) => {
    updateTeacherSafetyStatus(teacher.id, status);
    const label = status === 'SAFE' ? 'SAFE (REACHED THE PLACE)' : status === 'NEED HELP' ? 'NEED HELP' : 'NOT RESPONDED';
    setActionSuccessNotice(`Updated ${teacher.name} status to ${label}`);
    setTimeout(() => setActionSuccessNotice(null), 4000);
  };

  const handleResetAllForEmergency = () => {
    resetAllTeacherSafetyStatuses();
    setActionSuccessNotice('Emergency drill simulation initiated: All teacher statuses reset to NOT RESPONDED.');
    setTimeout(() => setActionSuccessNotice(null), 5000);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-6">
      {/* SECTION HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-blue-600/30 border border-blue-500/50 flex items-center justify-center text-blue-400 shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <h2 className="text-lg font-black text-white tracking-tight">
              LIVE SAFETY STATUS
            </h2>
            <span className="text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded font-bold flex items-center gap-1 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
              <span>Real-Time Roster</span>
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Live personnel safety responses reported from teacher messaging consoles across campus sectors.
          </p>
        </div>

        {/* Section Actions: Reset for Emergency & Go to Messaging Page */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleResetAllForEmergency}
            className="px-3 py-2 min-h-[40px] sm:min-h-0 bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 shadow-sm cursor-pointer"
            title="Reset all teacher statuses to NOT RESPONDED for a new emergency drill"
          >
            <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
            <span>Reset All (New Emergency)</span>
          </button>

          <button
            onClick={() => {
              soundEngine.playConfirm();
              setActivePage('messaging');
            }}
            className="px-3.5 py-2 min-h-[40px] sm:min-h-0 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black flex items-center gap-1.5 shadow-lg shadow-indigo-600/30 transition-all active:scale-95 cursor-pointer"
            title="Open Messaging Page to test teacher response buttons"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Open Messaging Console</span>
          </button>
        </div>
      </div>

      {/* FEEDBACK TOAST */}
      {actionSuccessNotice && (
        <div className="bg-blue-950/80 border border-blue-500/50 text-blue-200 px-4 py-2.5 rounded-xl text-xs flex items-center justify-between shadow-lg animate-in fade-in">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{actionSuccessNotice}</span>
          </div>
          <button onClick={() => setActionSuccessNotice(null)} className="text-slate-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3 STATUS CARDS (Requirement 2) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* CARD 1: SAFE (Green) */}
        <div
          onClick={() => setStatusFilter(statusFilter === 'SAFE' ? 'ALL' : 'SAFE')}
          className={`p-4 sm:p-5 rounded-2xl border-2 transition-all cursor-pointer select-none relative overflow-hidden group ${
            statusFilter === 'SAFE'
              ? 'bg-emerald-950/60 border-emerald-500 shadow-xl ring-2 ring-emerald-500/40'
              : 'bg-emerald-950/20 border-emerald-900/60 hover:border-emerald-500/70 hover:bg-emerald-950/40'
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                <span className="text-xs font-black text-emerald-400 uppercase tracking-wider">
                  SAFE
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Selected <strong>REACHED THE PLACE</strong>
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>

          <div className="mt-4 flex items-baseline justify-between">
            <span className="text-3xl font-black text-white font-mono tracking-tight">
              {safeCount}
            </span>
            <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/20 px-2 py-0.5 rounded">
              {totalTeachers > 0 ? Math.round((safeCount / totalTeachers) * 100) : 0}% of Faculty
            </span>
          </div>

          <div className="mt-2 w-full bg-slate-950 h-1.5 rounded-full overflow-hidden border border-slate-800">
            <div
              className="bg-emerald-500 h-full rounded-full transition-all duration-300"
              style={{ width: `${totalTeachers > 0 ? (safeCount / totalTeachers) * 100 : 0}%` }}
            />
          </div>
        </div>

        {/* CARD 2: NEED HELP (Red) */}
        <div
          onClick={() => setStatusFilter(statusFilter === 'NEED HELP' ? 'ALL' : 'NEED HELP')}
          className={`p-4 sm:p-5 rounded-2xl border-2 transition-all cursor-pointer select-none relative overflow-hidden group ${
            statusFilter === 'NEED HELP'
              ? 'bg-red-950/70 border-red-500 shadow-xl ring-2 ring-red-500/40'
              : 'bg-red-950/20 border-red-900/60 hover:border-red-500/70 hover:bg-red-950/40'
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-full bg-red-500 ${needHelpCount > 0 ? 'animate-ping' : ''}`} />
                <span className="text-xs font-black text-red-400 uppercase tracking-wider">
                  NEED HELP
                </span>
                {needHelpCount > 0 && (
                  <span className="text-[9px] bg-red-600 text-white font-black px-1.5 py-0.5 rounded uppercase animate-pulse">
                    Urgent
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400">
                Selected <strong>NEED HELP</strong>
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-red-500/20 border border-red-500/40 text-red-400 flex items-center justify-center shrink-0">
              <AlertOctagon className={`w-5 h-5 ${needHelpCount > 0 ? 'animate-bounce' : ''}`} />
            </div>
          </div>

          <div className="mt-4 flex items-baseline justify-between">
            <span className="text-3xl font-black text-white font-mono tracking-tight">
              {needHelpCount}
            </span>
            <span
              className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${
                needHelpCount > 0 ? 'text-red-300 bg-red-500/30' : 'text-slate-400 bg-slate-800'
              }`}
            >
              {needHelpCount > 0 ? `${needHelpCount} Distressed` : 'Zero Distress'}
            </span>
          </div>

          <div className="mt-2 w-full bg-slate-950 h-1.5 rounded-full overflow-hidden border border-slate-800">
            <div
              className="bg-red-500 h-full rounded-full transition-all duration-300"
              style={{ width: `${totalTeachers > 0 ? (needHelpCount / totalTeachers) * 100 : 0}%` }}
            />
          </div>
        </div>

        {/* CARD 3: NOT RESPONDED (Orange) */}
        <div
          onClick={() => setStatusFilter(statusFilter === 'NOT RESPONDED' ? 'ALL' : 'NOT RESPONDED')}
          className={`p-4 sm:p-5 rounded-2xl border-2 transition-all cursor-pointer select-none relative overflow-hidden group ${
            statusFilter === 'NOT RESPONDED'
              ? 'bg-amber-950/60 border-amber-500 shadow-xl ring-2 ring-amber-500/40'
              : 'bg-amber-950/20 border-amber-900/60 hover:border-amber-500/70 hover:bg-amber-950/40'
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                <span className="text-xs font-black text-amber-400 uppercase tracking-wider">
                  NOT RESPONDED
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Awaiting button selection
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div className="mt-4 flex items-baseline justify-between">
            <span className="text-3xl font-black text-white font-mono tracking-tight">
              {notRespondedCount}
            </span>
            <span className="text-xs font-mono font-bold text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded">
              Pending Check-in
            </span>
          </div>

          <div className="mt-2 w-full bg-slate-950 h-1.5 rounded-full overflow-hidden border border-slate-800">
            <div
              className="bg-amber-500 h-full rounded-full transition-all duration-300"
              style={{ width: `${totalTeachers > 0 ? (notRespondedCount / totalTeachers) * 100 : 0}%` }}
            />
          </div>
        </div>
      </div>

      {/* TEACHER STATUS LIST & FILTER CONTROLS (Requirement 3) */}
      <div className="space-y-3 pt-2">
        {/* Controls: Search + Status Filter Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-400 text-[11px] mr-1 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5" />
              <span>Filter:</span>
            </span>
            <button
              onClick={() => setStatusFilter('ALL')}
              className={`px-3 py-1 rounded-lg font-bold text-xs transition-colors ${
                statusFilter === 'ALL'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              All ({teachers.length})
            </button>
            <button
              onClick={() => setStatusFilter('SAFE')}
              className={`px-3 py-1 rounded-lg font-bold text-xs transition-colors flex items-center gap-1 ${
                statusFilter === 'SAFE'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-emerald-950/40 text-emerald-300 border border-emerald-800/60 hover:bg-emerald-900/50'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>Safe ({safeCount})</span>
            </button>
            <button
              onClick={() => setStatusFilter('NEED HELP')}
              className={`px-3 py-1 rounded-lg font-bold text-xs transition-colors flex items-center gap-1 ${
                statusFilter === 'NEED HELP'
                  ? 'bg-red-600 text-white'
                  : 'bg-red-950/40 text-red-300 border border-red-800/60 hover:bg-red-900/50'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
              <span>Need Help ({needHelpCount})</span>
            </button>
            <button
              onClick={() => setStatusFilter('NOT RESPONDED')}
              className={`px-3 py-1 rounded-lg font-bold text-xs transition-colors flex items-center gap-1 ${
                statusFilter === 'NOT RESPONDED'
                  ? 'bg-amber-600 text-white'
                  : 'bg-amber-950/40 text-amber-300 border border-amber-800/60 hover:bg-amber-900/50'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              <span>Not Responded ({notRespondedCount})</span>
            </button>
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3 md:top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search teacher, wing or GPS..."
              className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-8 pr-3 py-2 md:py-1.5 text-base md:text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* MOBILE TEACHER CARDS */}
        <div className="md:hidden space-y-3">
          {filteredTeachers.length === 0 ? (
            <div className="p-6 text-center text-slate-400 text-xs border border-slate-800 rounded-2xl bg-slate-950/60">
              No teachers found matching your current search or filter criteria.
            </div>
          ) : (
            filteredTeachers.map((teacher) => {
              const status: TeacherSafetyStatus = teacher.safetyStatus || 'NOT RESPONDED';
              const isSafe = status === 'SAFE';
              const isNeedHelp = status === 'NEED HELP';
              const isNotResponded = status === 'NOT RESPONDED';

              return (
                <div
                  key={teacher.id}
                  className={`p-3.5 rounded-2xl border space-y-3 text-xs ${
                    isNeedHelp
                      ? 'bg-red-950/20 border-red-500/40'
                      : 'bg-slate-950/75 border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl font-bold flex items-center justify-center text-xs shrink-0 ${
                          isSafe
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : isNeedHelp
                            ? 'bg-red-500/20 text-red-300 border border-red-500/40 animate-pulse'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        }`}
                      >
                        {teacher.name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-white flex flex-wrap items-center gap-1.5">
                          <span>{teacher.name}</span>
                          <span className="font-mono text-[10px] text-slate-400 bg-slate-900 px-1 py-0.5 rounded border border-slate-800">
                            {teacher.employeeId}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {teacher.emergencyRole || teacher.subject}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border shrink-0 ${
                        isSafe
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                          : isNeedHelp
                          ? 'bg-red-500/20 text-red-300 border-red-500/50 animate-pulse'
                          : 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isSafe ? 'bg-emerald-400' : isNeedHelp ? 'bg-red-500 animate-ping' : 'bg-amber-400'
                        }`}
                      />
                      <span>{status}</span>
                    </span>
                  </div>

                  <div className="space-y-1 text-[11px] bg-slate-900/70 rounded-xl p-2.5 border border-slate-800/80">
                    <div className="flex items-center gap-1.5 text-slate-200">
                      <MapPin className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                      <span className="truncate">{teacher.assignedLocation || teacher.currentLocation}</span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono text-slate-300">
                      <Compass className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span className="truncate">{teacher.gpsLocation || '12.9230° N, 79.1350° E [Demo Data]'}</span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className={isNotResponded ? 'text-amber-400 italic' : isNeedHelp ? 'text-red-300 font-bold' : 'text-slate-300'}>
                        {teacher.responseTime || 'Awaiting response'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      onClick={() => handleSimulateStatus(teacher, 'SAFE')}
                      disabled={isSafe}
                      className={`flex-1 min-h-[38px] px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all border ${
                        isSafe
                          ? 'bg-emerald-950/40 text-emerald-400/60 border-emerald-900/40 cursor-default'
                          : 'bg-emerald-900/40 hover:bg-emerald-600 text-emerald-200 border-emerald-700/60 hover:text-white cursor-pointer active:scale-95'
                      }`}
                    >
                      Reached Place
                    </button>
                    <button
                      onClick={() => handleSimulateStatus(teacher, 'NEED HELP')}
                      disabled={isNeedHelp}
                      className={`flex-1 min-h-[38px] px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all border ${
                        isNeedHelp
                          ? 'bg-red-950/40 text-red-400/60 border-red-900/40 cursor-default'
                          : 'bg-red-900/40 hover:bg-red-600 text-red-200 border-red-700/60 hover:text-white cursor-pointer active:scale-95'
                      }`}
                    >
                      Need Help
                    </button>
                    <button
                      onClick={() => {
                        setActiveReportingTeacherId(teacher.id);
                        setActivePage('messaging');
                      }}
                      className="min-h-[38px] min-w-[38px] p-2 rounded-lg text-slate-300 hover:text-white bg-slate-900 border border-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                      title={`Open Messaging Console as ${teacher.name}`}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* TEACHER LIST TABLE (Desktop & Tablet) */}
        <div className="hidden md:block border border-slate-800 rounded-2xl overflow-hidden bg-slate-950/60">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/90 border-b border-slate-800 text-slate-400 font-mono text-[11px] uppercase">
                <tr>
                  <th className="py-3 px-4">Teacher Name & Role</th>
                  <th className="py-3 px-4">Safety Status</th>
                  <th className="py-3 px-4">Assigned Location</th>
                  <th className="py-3 px-4">GPS Location</th>
                  <th className="py-3 px-4">Response Time</th>
                  <th className="py-3 px-4 text-right">Quick Simulation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredTeachers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400 text-xs">
                      No teachers found matching your current search or filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredTeachers.map((teacher) => {
                    const status: TeacherSafetyStatus = teacher.safetyStatus || 'NOT RESPONDED';
                    const isSafe = status === 'SAFE';
                    const isNeedHelp = status === 'NEED HELP';
                    const isNotResponded = status === 'NOT RESPONDED';

                    return (
                      <tr
                        key={teacher.id}
                        className={`hover:bg-slate-900/60 transition-colors ${
                          isNeedHelp ? 'bg-red-950/15' : ''
                        }`}
                      >
                        {/* 1. Teacher Name */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`w-8 h-8 rounded-xl font-bold flex items-center justify-center text-xs shrink-0 ${
                                isSafe
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  : isNeedHelp
                                  ? 'bg-red-500/20 text-red-300 border border-red-500/40 animate-pulse'
                                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                              }`}
                            >
                              {teacher.name.charAt(0)}
                            </div>
                            <div>
                              <div className="font-bold text-white text-xs flex items-center gap-1.5">
                                <span>{teacher.name}</span>
                                <span className="font-mono text-[10px] text-slate-400 bg-slate-900 px-1 py-0.5 rounded border border-slate-800">
                                  {teacher.employeeId}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400 mt-0.5 truncate max-w-xs">
                                {teacher.emergencyRole || teacher.subject}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* 2. Safety Status (Status colours: Green = SAFE, Red = NEED HELP, Orange = NOT RESPONDED) */}
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider border shadow-sm ${
                              isSafe
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                                : isNeedHelp
                                ? 'bg-red-500/20 text-red-300 border-red-500/50 animate-pulse'
                                : 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${
                                isSafe ? 'bg-emerald-400' : isNeedHelp ? 'bg-red-500 animate-ping' : 'bg-amber-400'
                              }`}
                            />
                            <span>{status}</span>
                          </span>
                        </td>

                        {/* 3. Assigned Location */}
                        <td className="py-3.5 px-4 text-slate-200">
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                            <span className="font-medium truncate max-w-xs">
                              {teacher.assignedLocation || teacher.currentLocation}
                            </span>
                          </div>
                        </td>

                        {/* 4. GPS Location (Clearly labelled demonstration data) */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1 text-[11px] font-mono text-slate-300 bg-slate-900/90 px-2 py-1 rounded-lg border border-slate-800 shrink-0 w-fit">
                            <Compass className="w-3 h-3 text-cyan-400 shrink-0" />
                            <span>{teacher.gpsLocation || '12.9230° N, 79.1350° E [Demo Data]'}</span>
                          </div>
                        </td>

                        {/* 5. Response Time */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1 font-mono text-[11px]">
                            <Clock className="w-3 h-3 text-slate-400" />
                            <span
                              className={
                                isNotResponded ? 'text-amber-400 italic' : isNeedHelp ? 'text-red-300 font-bold' : 'text-slate-300'
                              }
                            >
                              {teacher.responseTime || 'Awaiting response'}
                            </span>
                          </div>
                        </td>

                        {/* 6. Quick Interactive Simulation Triggers */}
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Mark Safe Trigger */}
                            <button
                              onClick={() => handleSimulateStatus(teacher, 'SAFE')}
                              disabled={isSafe}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all border ${
                                isSafe
                                  ? 'bg-emerald-950/40 text-emerald-400/60 border-emerald-900/40 cursor-default'
                                  : 'bg-emerald-900/40 hover:bg-emerald-600 text-emerald-200 border-emerald-700/60 hover:text-white cursor-pointer active:scale-95'
                              }`}
                              title="Simulate teacher clicking REACHED THE PLACE"
                            >
                              Reached Place
                            </button>

                            {/* Mark Help Trigger */}
                            <button
                              onClick={() => handleSimulateStatus(teacher, 'NEED HELP')}
                              disabled={isNeedHelp}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all border ${
                                isNeedHelp
                                  ? 'bg-red-950/40 text-red-400/60 border-red-900/40 cursor-default'
                                  : 'bg-red-900/40 hover:bg-red-600 text-red-200 border-red-700/60 hover:text-white cursor-pointer active:scale-95'
                              }`}
                              title="Simulate teacher clicking NEED HELP"
                            >
                              Need Help
                            </button>

                            {/* Test from Messaging Page */}
                            <button
                              onClick={() => {
                                setActiveReportingTeacherId(teacher.id);
                                setActivePage('messaging');
                              }}
                              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                              title={`Open Messaging Console as ${teacher.name}`}
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
