import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardList,
  Droplets,
  Flame,
  HeartPulse,
  HelpCircle,
  Info,
  PhoneCall,
  Search,
  Shield,
  ShieldCheck,
  Sun,
  Users,
  Waves,
  Wind,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  SAFETY_GUIDES,
  type GuideTier,
  type SafetyGuideDefinition,
  type SafetyGuideId,
  type SafetyPhase,
} from '../data/disasterSafetyGuidesData';
import { SafetyIllustration } from '../components/safety-guides/SafetyIllustration';
import { StepByStepGuidePlayer } from '../components/safety-guides/StepByStepGuidePlayer';

const STORAGE_KEY = 'suraksha_safety_guides_progress_v1';

interface LocalStudyProgress {
  completedStepIds: string[];
  checkedChecklistKeys: string[];
  lastViewedGuideId: SafetyGuideId;
  lastViewedPhase: SafetyPhase;
  lastViewedStepIndex: number;
}

const DEFAULT_PROGRESS: LocalStudyProgress = {
  completedStepIds: [],
  checkedChecklistKeys: [],
  lastViewedGuideId: 'Earthquake',
  lastViewedPhase: 'DURING',
  lastViewedStepIndex: 0,
};

const loadLocalProgress = (): { progress: LocalStudyProgress; hasSavedSession: boolean } => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { progress: DEFAULT_PROGRESS, hasSavedSession: false };
    }
    const parsed = JSON.parse(raw) as Partial<LocalStudyProgress>;
    const validGuide = SAFETY_GUIDES.some((g) => g.id === parsed.lastViewedGuideId)
      ? (parsed.lastViewedGuideId as SafetyGuideId)
      : 'Earthquake';
    const validPhase: SafetyPhase =
      parsed.lastViewedPhase === 'BEFORE' ||
      parsed.lastViewedPhase === 'DURING' ||
      parsed.lastViewedPhase === 'AFTER'
        ? parsed.lastViewedPhase
        : 'DURING';

    return {
      progress: {
        completedStepIds: Array.isArray(parsed.completedStepIds) ? parsed.completedStepIds : [],
        checkedChecklistKeys: Array.isArray(parsed.checkedChecklistKeys)
          ? parsed.checkedChecklistKeys
          : [],
        lastViewedGuideId: validGuide,
        lastViewedPhase: validPhase,
        lastViewedStepIndex:
          typeof parsed.lastViewedStepIndex === 'number' && parsed.lastViewedStepIndex >= 0
            ? parsed.lastViewedStepIndex
            : 0,
      },
      hasSavedSession: true,
    };
  } catch {
    return { progress: DEFAULT_PROGRESS, hasSavedSession: false };
  }
};

const getGuideIcon = (iconName: SafetyGuideDefinition['iconName']) => {
  switch (iconName) {
    case 'Activity':
      return Activity;
    case 'Droplets':
      return Droplets;
    case 'Wind':
      return Wind;
    case 'Flame':
      return Flame;
    case 'Zap':
      return Zap;
    case 'Sun':
      return Sun;
    case 'Waves':
      return Waves;
    case 'HeartPulse':
      return HeartPulse;
    case 'Building2':
      return Building2;
    case 'ShieldCheck':
      return ShieldCheck;
  }
};

export const DisasterSafetyGuidesPage: React.FC = () => {
  const { userRole, activeInstitution } = useApp();

  const initialLoad = useMemo(() => loadLocalProgress(), []);

  const [activeGuideId, setActiveGuideId] = useState<SafetyGuideId>(
    initialLoad.progress.lastViewedGuideId
  );
  const [activePhase, setActivePhase] = useState<SafetyPhase>(
    initialLoad.progress.lastViewedPhase
  );
  const [activeStepIndex, setActiveStepIndex] = useState<number>(
    initialLoad.progress.lastViewedStepIndex
  );
  const [completedStepIds, setCompletedStepIds] = useState<string[]>(
    initialLoad.progress.completedStepIds
  );
  const [checkedChecklistKeys, setCheckedChecklistKeys] = useState<string[]>(
    initialLoad.progress.checkedChecklistKeys
  );
  const [resumedBanner, setResumedBanner] = useState<string | null>(
    initialLoad.hasSavedSession && initialLoad.progress.completedStepIds.length > 0
      ? 'Resumed local study progress'
      : null
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<'ALL' | GuideTier>('ALL');

  const playerAnchorRef = useRef<HTMLDivElement | null>(null);

  // Persist strictly educational local progress separately from Firebase / live campus systems
  useEffect(() => {
    try {
      const payload: LocalStudyProgress = {
        completedStepIds,
        checkedChecklistKeys,
        lastViewedGuideId: activeGuideId,
        lastViewedPhase: activePhase,
        lastViewedStepIndex: activeStepIndex,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [
    completedStepIds,
    checkedChecklistKeys,
    activeGuideId,
    activePhase,
    activeStepIndex,
  ]);

  const currentGuide = useMemo(
    () => SAFETY_GUIDES.find((g) => g.id === activeGuideId) || SAFETY_GUIDES[0],
    [activeGuideId]
  );

  const filteredGuides = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SAFETY_GUIDES.filter((g) => {
      if (tierFilter !== 'ALL' && g.tier !== tierFilter) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.shortName.toLowerCase().includes(q) ||
        g.subtitle.toLowerCase().includes(q) ||
        g.plainOverview.toLowerCase().includes(q) ||
        g.emergencyHelpline.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, tierFilter]);

  const coreGuides = useMemo(
    () => filteredGuides.filter((g) => g.tier === 'CORE_EXISTING'),
    [filteredGuides]
  );

  const extendedGuides = useMemo(
    () => filteredGuides.filter((g) => g.tier === 'EXTENDED_OFFICIAL'),
    [filteredGuides]
  );

  const handleSelectGuide = (guideId: SafetyGuideId) => {
    setActiveGuideId(guideId);
    setActivePhase('DURING');
    setActiveStepIndex(0);
    setResumedBanner(null);

    if (window.innerWidth < 768 && playerAnchorRef.current) {
      playerAnchorRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleToggleStepCompleted = (stepId: string) => {
    setCompletedStepIds((prev) =>
      prev.includes(stepId) ? prev.filter((id) => id !== stepId) : [...prev, stepId]
    );
    setResumedBanner(null);
  };

  const handleResetGuideProgress = () => {
    const guideStepIds = new Set([
      ...currentGuide.phases.BEFORE.map((s) => s.id),
      ...currentGuide.phases.DURING.map((s) => s.id),
      ...currentGuide.phases.AFTER.map((s) => s.id),
    ]);

    setCompletedStepIds((prev) => prev.filter((id) => !guideStepIds.has(id)));
    setCheckedChecklistKeys((prev) =>
      prev.filter((key) => !key.startsWith(`${currentGuide.id}:`))
    );
    setActiveStepIndex(0);
    setResumedBanner(null);
  };

  const handleToggleChecklistItem = (idx: number) => {
    const key = `${currentGuide.id}:${idx}`;
    setCheckedChecklistKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const CurrentIcon = getGuideIcon(currentGuide.iconName);
  const isChairman = userRole === 'CHAIRMAN';

  const renderGuideCard = (guide: SafetyGuideDefinition) => {
    const CardIcon = getGuideIcon(guide.iconName);
    const isSelected = guide.id === currentGuide.id;
    const allSteps = [
      ...guide.phases.BEFORE,
      ...guide.phases.DURING,
      ...guide.phases.AFTER,
    ];
    const doneSteps = allSteps.filter((s) => completedStepIds.includes(s.id)).length;

    return (
      <button
        key={guide.id}
        type="button"
        onClick={() => handleSelectGuide(guide.id)}
        className={`w-full p-4 rounded-xl border-2 text-left transition-all flex flex-col justify-between gap-3 cursor-pointer ${
          isSelected
            ? 'bg-slate-800/80 border-blue-500 shadow-lg shadow-blue-950/40 ring-2 ring-blue-500/25'
            : 'bg-slate-900/70 border-slate-800 hover:border-slate-700 hover:bg-slate-900'
        }`}
      >
        <div className="space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${guide.accentClass}`}>
              <CardIcon className="w-5 h-5" />
            </div>

            <span
              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                guide.tier === 'CORE_EXISTING'
                  ? 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                  : 'bg-slate-800 text-slate-300 border-slate-700'
              }`}
            >
              {guide.tier === 'CORE_EXISTING' ? 'Core Campus' : 'Extended Official'}
            </span>
          </div>

          <div>
            <h3 className="text-sm sm:text-base font-bold text-white leading-snug">
              {guide.shortName}
            </h3>
            <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
              {guide.plainOverview}
            </p>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[11px]">
          <span className="text-slate-400 font-medium">{allSteps.length} steps</span>
          <span
            className={`font-semibold ${
              doneSteps === allSteps.length && allSteps.length > 0
                ? 'text-emerald-400'
                : doneSteps > 0
                ? 'text-blue-300'
                : 'text-slate-500'
            }`}
          >
            {doneSteps}/{allSteps.length} studied
          </span>
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Top Educational Handbook Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-9 h-9 rounded-lg bg-emerald-600 flex items-center justify-center text-white shadow-lg shadow-emerald-600/25 shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                DISASTER SAFETY GUIDES
              </h1>
              <span className="text-[11px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 rounded font-semibold">
                School Chairman &amp; Teacher Handbook
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
              Clear, visual, step-by-step school emergency preparedness handbook covering the 4 core campus hazards and additional official Indian school safety protocols.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="text-xs text-slate-200 bg-slate-950 px-3 py-2 rounded-lg border border-slate-800 flex items-center gap-2">
              {isChairman ? (
                <Shield className="w-4 h-4 text-amber-400 shrink-0" />
              ) : (
                <Users className="w-4 h-4 text-blue-400 shrink-0" />
              )}
              <span>
                Active View:{' '}
                <strong className="text-white">
                  {isChairman ? 'School Chairman' : 'Teacher'}
                </strong>
                {activeInstitution?.schoolName ? ` · ${activeInstitution.schoolName}` : ''}
              </span>
            </div>
          </div>
        </div>

        {/* Strict Separation Notice (Educational Local Progress Only) */}
        <div className="bg-slate-950/90 border border-slate-800 rounded-xl px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-slate-300">
          <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong className="text-slate-100">Training &amp; Reference Mode Only:</strong>{' '}
            Your study progress and checklist ticks are saved only on this browser for personal readiness review. Studying guides here does <strong className="text-slate-100">not</strong> trigger SOS requests, emergency broadcasts, or changes to live campus records.
          </p>
        </div>
      </div>

      {/* Search & Tier Filter Controls */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search guides by hazard, topic, or helpline (e.g., Earthquake, Fire, Lightning, 108)..."
              className="w-full min-h-[44px] pl-10 pr-10 py-2 rounded-xl bg-slate-950 border border-slate-800 text-base md:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'ALL', label: `All Guides (${SAFETY_GUIDES.length})` },
                { id: 'CORE_EXISTING', label: 'Core 4 Campus Guides' },
                { id: 'EXTENDED_OFFICIAL', label: 'Extended Official (6)' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTierFilter(tab.id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                  tierFilter === tab.id
                    ? 'bg-blue-600 text-white border-blue-500'
                    : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Category Selection Sections — Clearly Distinguishing Core 4 vs Extended Official */}
      {filteredGuides.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center space-y-2">
          <p className="text-sm font-semibold text-white">No safety guides match "{searchQuery}"</p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setTierFilter('ALL');
            }}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold cursor-pointer"
          >
            Show All Safety Guides
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {coreGuides.length > 0 && (
            <section className="space-y-3" aria-label="Core Campus Safety Guides">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                  <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                    Core Campus Safety Guides (4 Primary Protocols)
                  </h2>
                </div>
                <span className="text-[11px] text-slate-400">
                  Earthquake · Monsoon Flood · Tropical Cyclone · Campus Fire
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {coreGuides.map(renderGuideCard)}
              </div>
            </section>
          )}

          {extendedGuides.length > 0 && (
            <section className="space-y-3" aria-label="Extended Official Emergency Guides">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                    Extended Official School Emergency Guides (Additional Modules)
                  </h2>
                </div>
                <span className="text-[11px] text-slate-400">
                  Verified NDMA / IMD / MoE / INCOIS / NCPCR Public References
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {extendedGuides.map(renderGuideCard)}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Selected Guide Header & Honest Authority Provenance */}
      <div
        ref={playerAnchorRef}
        className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${currentGuide.accentClass}`}
            >
              <CurrentIcon className="w-6 h-6" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                    currentGuide.tier === 'CORE_EXISTING'
                      ? 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                      : 'bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  {currentGuide.tier === 'CORE_EXISTING'
                    ? 'Core Campus Protocol'
                    : 'Extended Official Protocol'}
                </span>
                <span className="text-[11px] font-mono text-red-300 bg-red-950/40 border border-red-500/30 px-2 py-0.5 rounded flex items-center gap-1">
                  <PhoneCall className="w-3 h-3 shrink-0" />
                  {currentGuide.emergencyHelpline}
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-white leading-snug">
                {currentGuide.title}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300">{currentGuide.subtitle}</p>
            </div>
          </div>

          <div className="w-full lg:w-64 shrink-0">
            <SafetyIllustration illustrationId={currentGuide.heroIllustrationId} compact />
          </div>
        </div>

        {/* Official Source & Transparent Verification Metadata (No Fabricated Dates/Signatures) */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Verified Public Source
            </p>
            <p className="text-slate-200 font-semibold mt-0.5">{currentGuide.provenance.authority}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Reference Framework
            </p>
            <p className="text-slate-200 font-medium mt-0.5">
              {currentGuide.provenance.referenceDocument}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Review &amp; Scope Status
            </p>
            <p className="text-amber-300 font-semibold mt-0.5 flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{currentGuide.provenance.verificationLabel}</span>
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">{currentGuide.provenance.scopeNote}</p>
          </div>
        </div>
      </div>

      {/* Interactive Single-Step Walkthrough Player */}
      <StepByStepGuidePlayer
        guide={currentGuide}
        activePhase={activePhase}
        onPhaseChange={setActivePhase}
        activeStepIndex={activeStepIndex}
        onStepIndexChange={setActiveStepIndex}
        completedStepIds={completedStepIds}
        onToggleStepCompleted={handleToggleStepCompleted}
        onResetGuideProgress={handleResetGuideProgress}
        userRole={userRole}
        resumedLabel={resumedBanner}
      />

      {/* Quick-Scan DOs and DON'Ts Comparison Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        <div className="bg-emerald-950/20 border border-emerald-500/40 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 pb-2.5 border-b border-emerald-500/30">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-emerald-300 uppercase tracking-wide">
              DO&apos;s (Must Follow)
            </h3>
          </div>
          <ul className="space-y-2.5 text-xs sm:text-sm text-slate-200">
            {currentGuide.dos.map((d, i) => (
              <li key={i} className="flex items-start gap-2.5 leading-relaxed">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{d}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-red-950/20 border border-red-500/40 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 pb-2.5 border-b border-red-500/30">
            <XCircle className="w-5 h-5 text-red-400 shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-red-300 uppercase tracking-wide">
              DON&apos;Ts (Strictly Prohibited)
            </h3>
          </div>
          <ul className="space-y-2.5 text-xs sm:text-sm text-slate-200">
            {currentGuide.donts.map((d, i) => (
              <li key={i} className="flex items-start gap-2.5 leading-relaxed">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{d}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Role Responsibilities (Read-Only Chairman & Teacher Alignment) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
          <h3 className="text-sm sm:text-base font-bold text-white uppercase tracking-wider">
            Campus Role Responsibilities for {currentGuide.shortName}
          </h3>
          <span className="text-[11px] text-slate-400">
            NDMA School Disaster Management Committee Role Clarity
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div
            className={`p-4 rounded-xl border space-y-2.5 ${
              isChairman
                ? 'bg-amber-950/20 border-amber-500/40'
                : 'bg-slate-950 border-slate-800'
            }`}
          >
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-amber-400 shrink-0" />
              <h4 className="text-xs sm:text-sm font-bold text-amber-300 uppercase tracking-wide">
                School Chairman / Management {isChairman ? '(Your Active Role)' : ''}
              </h4>
            </div>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-200">
              {currentGuide.roleResponsibilities.chairman.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2 leading-relaxed">
                  <span className="w-5 h-5 rounded bg-amber-500/15 text-amber-300 font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div
            className={`p-4 rounded-xl border space-y-2.5 ${
              !isChairman
                ? 'bg-blue-950/20 border-blue-500/40'
                : 'bg-slate-950 border-slate-800'
            }`}
          >
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-400 shrink-0" />
              <h4 className="text-xs sm:text-sm font-bold text-blue-300 uppercase tracking-wide">
                Class Teacher / Floor Marshal {!isChairman ? '(Your Active Role)' : ''}
              </h4>
            </div>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-200">
              {currentGuide.roleResponsibilities.teacher.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2 leading-relaxed">
                  <span className="w-5 h-5 rounded bg-blue-500/15 text-blue-300 font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Campus Preparation Checklist (Interactive Local Study Checkmarks) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-amber-400 shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-white uppercase tracking-wider">
              Campus Emergency Preparation Checklist for {currentGuide.id}
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">
            Local self-review checklist (saved on this device only)
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {currentGuide.checklist.map((item, i) => {
            const key = `${currentGuide.id}:${i}`;
            const isChecked = checkedChecklistKeys.includes(key);

            return (
              <button
                key={key}
                type="button"
                onClick={() => handleToggleChecklistItem(i)}
                className={`min-h-[48px] p-3.5 rounded-xl border text-left transition-all flex items-start gap-3 cursor-pointer ${
                  isChecked
                    ? 'bg-emerald-950/25 border-emerald-500/40 text-emerald-100'
                    : 'bg-slate-950 border-slate-800 text-slate-200 hover:border-slate-700'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold ${
                    isChecked
                      ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                      : 'bg-slate-900 border-slate-600 text-transparent'
                  }`}
                >
                  ✓
                </span>
                <span className="text-xs sm:text-sm leading-relaxed">{item}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
