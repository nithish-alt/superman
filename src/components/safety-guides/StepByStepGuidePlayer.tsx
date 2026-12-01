import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  RotateCcw,
  Shield,
  Users,
} from 'lucide-react';
import type { SafetyGuideDefinition, SafetyPhase } from '../../data/disasterSafetyGuidesData';
import type { UserRole } from '../../types';
import { SafetyIllustration } from './SafetyIllustration';

interface StepByStepGuidePlayerProps {
  guide: SafetyGuideDefinition;
  activePhase: SafetyPhase;
  onPhaseChange: (phase: SafetyPhase) => void;
  activeStepIndex: number;
  onStepIndexChange: (index: number) => void;
  completedStepIds: string[];
  onToggleStepCompleted: (stepId: string) => void;
  onResetGuideProgress: () => void;
  userRole: UserRole;
  resumedLabel?: string | null;
}

const PHASE_META: { id: SafetyPhase; shortLabel: string; fullLabel: string }[] = [
  { id: 'BEFORE', shortLabel: 'Before', fullLabel: 'BEFORE – Preparation' },
  { id: 'DURING', shortLabel: 'During', fullLabel: 'DURING – Emergency Response' },
  { id: 'AFTER', shortLabel: 'After', fullLabel: 'AFTER – Recovery' },
];

export const StepByStepGuidePlayer: React.FC<StepByStepGuidePlayerProps> = ({
  guide,
  activePhase,
  onPhaseChange,
  activeStepIndex,
  onStepIndexChange,
  completedStepIds,
  onToggleStepCompleted,
  onResetGuideProgress,
  userRole,
  resumedLabel,
}) => {
  const steps = guide.phases[activePhase];
  const safeIndex = Math.min(Math.max(0, activeStepIndex), Math.max(0, steps.length - 1));
  const currentStep = steps[safeIndex];

  const allGuideSteps = [
    ...guide.phases.BEFORE,
    ...guide.phases.DURING,
    ...guide.phases.AFTER,
  ];
  const totalGuideSteps = allGuideSteps.length;
  const completedCountInGuide = allGuideSteps.filter((s) =>
    completedStepIds.includes(s.id)
  ).length;
  const overallPercent =
    totalGuideSteps > 0 ? Math.round((completedCountInGuide / totalGuideSteps) * 100) : 0;

  const isCurrentCompleted = currentStep ? completedStepIds.includes(currentStep.id) : false;

  const handlePhaseSelect = (phase: SafetyPhase) => {
    onPhaseChange(phase);
    onStepIndexChange(0);
  };

  if (!currentStep) {
    return null;
  }

  const isChairman = userRole === 'CHAIRMAN';

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5">
      {/* Educational Progress Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/30">
              Interactive Step-by-Step Walkthrough
            </span>
            {resumedLabel && (
              <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                {resumedLabel}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400">
            Personal study progress for this guide:{' '}
            <span className="text-white font-semibold">
              {completedCountInGuide} of {totalGuideSteps} steps understood ({overallPercent}%)
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          {completedCountInGuide > 0 && (
            <button
              type="button"
              onClick={onResetGuideProgress}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
              <span>Reset Progress</span>
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
        <div
          className="h-full bg-emerald-500 transition-all duration-300 rounded-full"
          style={{ width: `${overallPercent}%` }}
        />
      </div>

      {/* 3 Chronological Phase Tabs */}
      <div
        role="tablist"
        aria-label="Emergency guide phases"
        className="grid grid-cols-3 gap-2 p-1.5 bg-slate-950 rounded-xl border border-slate-800"
      >
        {PHASE_META.map((phase) => {
          const phaseSteps = guide.phases[phase.id];
          const phaseCompleted = phaseSteps.filter((s) =>
            completedStepIds.includes(s.id)
          ).length;
          const isSelected = activePhase === phase.id;

          return (
            <button
              key={phase.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => handlePhaseSelect(phase.id)}
              className={`min-h-[44px] px-2 sm:px-3 py-2 rounded-lg text-xs font-bold transition-all flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 cursor-pointer ${
                isSelected
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <span className="sm:hidden">{phase.shortLabel}</span>
              <span className="hidden sm:inline">{phase.fullLabel}</span>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                  isSelected
                    ? 'bg-blue-700/80 text-blue-100'
                    : 'bg-slate-900 text-slate-400 border border-slate-800'
                }`}
              >
                {phaseCompleted}/{phaseSteps.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Step Selector Pills + Counter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-slate-950/70 p-3 rounded-xl border border-slate-800">
        <span className="text-xs font-bold text-slate-300">
          Step {safeIndex + 1} of {steps.length} ·{' '}
          <span className="text-blue-400">{activePhase} PHASE</span>
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          {steps.map((step, idx) => {
            const isStepActive = idx === safeIndex;
            const isStepDone = completedStepIds.includes(step.id);

            return (
              <button
                key={step.id}
                type="button"
                onClick={() => onStepIndexChange(idx)}
                aria-label={`Go to step ${idx + 1}: ${step.heading}`}
                className={`min-w-[38px] min-h-[38px] px-2.5 rounded-lg text-xs font-bold border transition-all flex items-center justify-center gap-1 cursor-pointer ${
                  isStepActive
                    ? 'bg-blue-600 text-white border-blue-400 ring-2 ring-blue-500/30'
                    : isStepDone
                    ? 'bg-emerald-950/40 text-emerald-300 border-emerald-500/40 hover:border-emerald-400'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700'
                }`}
              >
                <span>{idx + 1}</span>
                {isStepDone && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Single-Step Focus Card */}
      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-blue-600/20 border border-blue-500/40 text-blue-300 text-xs font-mono font-bold">
                STEP {safeIndex + 1} / {steps.length}
              </span>
              {isCurrentCompleted && (
                <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Understood
                </span>
              )}
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white leading-snug">
              {currentStep.heading}
            </h3>
          </div>
        </div>

        {/* Visual Illustration + Primary Directive Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5">
            <SafetyIllustration illustrationId={currentStep.illustrationId} />
          </div>

          <div className="lg:col-span-7 space-y-3.5">
            {/* Preserved Core Instruction */}
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
                Action Directive
              </p>
              <p className="text-sm sm:text-base text-white font-semibold leading-relaxed">
                {currentStep.instruction}
              </p>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed pt-1 border-t border-slate-800/80">
                <span className="font-semibold text-slate-200">Why this helps:</span>{' '}
                {currentStep.plainTip}
              </p>
            </div>

            {/* Warning Callout if present */}
            {currentStep.warning && (
              <div className="p-3.5 rounded-xl bg-red-950/30 border border-red-500/40 flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm text-red-200 leading-relaxed">
                  <span className="font-bold text-red-300 uppercase tracking-wide mr-1">
                    Safety Warning:
                  </span>
                  {currentStep.warning}
                </div>
              </div>
            )}

            {/* Role-Specific Action Cards (Teacher & Chairman) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div
                className={`p-3 rounded-xl border ${
                  !isChairman
                    ? 'bg-blue-950/30 border-blue-500/40'
                    : 'bg-slate-900/70 border-slate-800'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-300 mb-1">
                  <Users className="w-3.5 h-3.5" />
                  <span>Teacher Action {!isChairman ? '(Your Role)' : ''}</span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">{currentStep.teacherAction}</p>
              </div>

              <div
                className={`p-3 rounded-xl border ${
                  isChairman
                    ? 'bg-amber-950/25 border-amber-500/40'
                    : 'bg-slate-900/70 border-slate-800'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300 mb-1">
                  <Shield className="w-3.5 h-3.5" />
                  <span>Chairman Action {isChairman ? '(Your Role)' : ''}</span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">{currentStep.chairmanAction}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Step Controls (44px+ touch targets) */}
        <div className="pt-3 border-t border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          {/* Manual Completion Toggle (never auto-completed) */}
          <button
            type="button"
            onClick={() => onToggleStepCompleted(currentStep.id)}
            className={`min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-all flex items-center justify-center gap-2 cursor-pointer ${
              isCurrentCompleted
                ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/50 hover:bg-emerald-600/30'
                : 'bg-slate-900 text-slate-200 border-slate-700 hover:border-emerald-500/50 hover:text-emerald-300'
            }`}
          >
            {isCurrentCompleted ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Marked as Understood (Click to Undo)</span>
              </>
            ) : (
              <>
                <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                <span>Mark Step Understood</span>
              </>
            )}
          </button>

          {/* Previous / Next Navigation */}
          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            <button
              type="button"
              onClick={() => onStepIndexChange(safeIndex - 1)}
              disabled={safeIndex === 0}
              className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4 shrink-0" />
              <span>Previous</span>
            </button>

            <button
              type="button"
              onClick={() => onStepIndexChange(safeIndex + 1)}
              disabled={safeIndex >= steps.length - 1}
              className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Next Step</span>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
