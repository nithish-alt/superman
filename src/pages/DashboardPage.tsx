import React from 'react';
import { useApp } from '../context/AppContext';
import { InteractiveCampusMap } from '../components/map/InteractiveCampusMap';
import {
  ShieldAlert,
  Users,
  GraduationCap,
  Activity,
  PhoneCall,
  DoorOpen,
  MapPin,
  BellRing,
  Send,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
  Clock,
  CheckCircle2,
  Volume2,
  Newspaper,
  Flame,
  Radio,
  Upload,
  Compass,
  ShieldCheck,
  Printer,
  FileText,
  Check,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Globe,
  BookOpen,
  Settings,
} from 'lucide-react';
import { soundEngine } from '../utils/soundEngine';
import { EvacuationReportModal } from '../components/evacuation/EvacuationReportModal';
import { calculateSafetyStatusCounts } from '../services/safetyStatusService';

import { LiveSafetyStatusSection } from '../components/dashboard/LiveSafetyStatusSection';
import { TeacherApprovalQueueSection } from '../components/dashboard/TeacherApprovalQueueSection';
import { DashboardTeacherAlertWidget } from '../components/alerts/DashboardTeacherAlertWidget';
import { FireReportModal } from '../components/fire/FireReportModal';

export const DashboardPage: React.FC = () => {
  const {
    userRole,
    setActivePage,
    satelliteMapImage,
    markers,
    blockedZones,
    addBlockedZone,
    removeBlockedZone,
    students,
    teachers,
    alerts,
    sosRequests,
    emergencyStatus,
    setEmergencyStatus,
    activeDisasterType,
    setActiveDisasterType,
    customOrigin,
    setCustomOrigin,
    selectedMarkerId,
    setSelectedMarkerId,
    triggerEvacuationQuickAction,
    speakInstruction,
    confirmStudentSafetyQuickAction,
    updateStudentStatus,
    resetAllTeacherSafetyStatuses,
    currentUser,
    activeInstitution,
    chairmanRoster,
  } = useApp();

  const [isReportModalOpen, setIsReportModalOpen] = React.useState(false);
  const [isFireReportModalOpen, setIsFireReportModalOpen] = React.useState(false);
  const [copiedSchoolCode, setCopiedSchoolCode] = React.useState(false);
  const [mobileAccordion, setMobileAccordion] = React.useState<
    'SAFETY' | 'MAP' | 'DRILLS' | 'TOOLS' | null
  >(null);

  // Statistics calculations
  const totalStudents = 1420;
  const totalTeachers = 84;
  const safeStudentsCount = 1380 + students.filter(
    (s) => s.evacuationStatus === 'Reached Assembly Point' || s.evacuationStatus === 'Reached Exit'
  ).length;
  const activeSosCount = sosRequests.filter((r) => r.status !== 'Resolved').length;
  const activeEmergenciesCount = alerts.filter((a) => a.severity === 'Critical' || a.severity === 'High').length;
  const safetyCounts = calculateSafetyStatusCounts(teachers);
  const pendingApprovalCount = chairmanRoster.filter((r) => r.status === 'PENDING').length;

  const exitGates = markers.filter((m) => m.type === 'EXIT_GATE');
  const assemblyPoints = markers.filter((m) => m.type === 'ASSEMBLY_POINT');
  const activeTargetMarker = markers.find((m) => m.id === selectedMarkerId) || markers[0];

  const handleTriggerScenario = (type: 'FIRE' | 'CYCLONE' | 'FLOOD' | 'NORMAL') => {
    soundEngine.playConfirm();
    if (type !== 'NORMAL') {
      // Requirement 5: Reset all teacher statuses to NOT RESPONDED when emergency is started
      resetAllTeacherSafetyStatuses();
    }
    if (type === 'FIRE') {
      setActiveDisasterType('Fire');
      setEmergencyStatus('Evacuation Active');
      addBlockedZone({
        name: 'Science Wing South Stairwell Fire',
        reason: 'Dense smoke & thermal hazard on central staircase',
        disasterType: 'Fire',
        x: 35.0,
        y: 45.0,
        radius: 8,
      });
      speakInstruction('Fire emergency protocol activated. Avoid Science Block corridor. Evacuate immediately towards Gate E and Athletic Ground.');
    } else if (type === 'CYCLONE') {
      setActiveDisasterType('Cyclone');
      setEmergencyStatus('Warning');
      speakInstruction('IMD Cyclone Warning Active. Sustained winds exceeding 75 kilometers per hour. Direct all students to ground-floor reinforced shelters.');
    } else if (type === 'FLOOD') {
      setActiveDisasterType('Flood');
      setEmergencyStatus('Warning');
      addBlockedZone({
        name: 'East Perimeter Road Drainage Overflow',
        reason: 'Monsoon waterlogging exceeding 1.5 feet',
        disasterType: 'Flood',
        x: 82.0,
        y: 50.0,
        radius: 9,
      });
      speakInstruction('Flood inundation warning. East perimeter roadway submerged. Use central elevated walkway.');
    } else {
      setActiveDisasterType('General');
      setEmergencyStatus('Normal');
      blockedZones.forEach((z) => {
        if (z.name.includes('Fire') || z.name.includes('Overflow')) {
          removeBlockedZone(z.id);
        }
      });
      speakInstruction('All clear signal sounded. Routine campus safety monitoring active.');
    }
  };

  const toggleAccordion = (key: 'SAFETY' | 'MAP' | 'DRILLS' | 'TOOLS') => {
    setMobileAccordion((prev) => (prev === key ? null : key));
  };

  const heroStatusTheme =
    emergencyStatus === 'Evacuation Active'
      ? 'from-red-950/90 via-slate-900 to-slate-900 border-red-500/50'
      : emergencyStatus === 'Warning'
      ? 'from-amber-950/80 via-slate-900 to-slate-900 border-amber-500/50'
      : 'from-blue-950/75 via-slate-900 to-slate-900 border-slate-800';

  const statusPillColor =
    emergencyStatus === 'Evacuation Active'
      ? 'bg-red-600/20 text-red-300 border-red-500/40'
      : emergencyStatus === 'Warning'
      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';

  return (
    <div className="space-y-4 md:space-y-6">
      {/* ===================================================================
          MOBILE (< md): FOCUSED ANDROID EMERGENCY COMMAND HOME
          =================================================================== */}
      <div className="md:hidden space-y-3.5">
        {/* 1. Compact Status Hero & Primary Role Action */}
        <div className={`bg-gradient-to-br ${heroStatusTheme} border rounded-2xl p-4 shadow-xl space-y-3`}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-wider text-blue-400 font-bold">
                SURAKSHA Command Center
              </div>
              <h1 className="text-base font-black text-white leading-snug truncate mt-0.5">
                {activeInstitution?.schoolName || currentUser?.schoolName || 'Campus Safety Hub'}
              </h1>
            </div>
            <span className={`px-2 py-1 rounded-lg border text-[10px] font-bold uppercase shrink-0 ${statusPillColor}`}>
              {emergencyStatus}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-300">
              <Activity className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>
                Protocol: <strong className="text-white">{activeDisasterType}</strong>
              </span>
            </div>

            {currentUser?.schoolCode && userRole === 'CHAIRMAN' && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(currentUser.schoolCode);
                  setCopiedSchoolCode(true);
                  soundEngine.playSuccessChord();
                  setTimeout(() => setCopiedSchoolCode(false), 2500);
                }}
                className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono text-[11px] font-bold"
              >
                {copiedSchoolCode ? 'Copied Code!' : `Code: ${currentUser.schoolCode}`}
              </button>
            )}
          </div>

          {/* Primary Role-Tailored Action Button */}
          {userRole === 'STUDENT' ? (
            <button
              type="button"
              onClick={() => {
                confirmStudentSafetyQuickAction(currentUser?.fullName || 'Aryan Patel');
                soundEngine.playSuccessChord();
                speakInstruction('Confirmed safe at designated assembly point.');
              }}
              className="w-full min-h-[48px] bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 active:scale-[0.99]"
            >
              <Check className="w-4 h-4" />
              <span>Confirm My Safety (1-Tap)</span>
            </button>
          ) : userRole === 'TEACHER' ? (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    students.forEach((s) => updateStudentStatus(s.id, 'Reached Assembly Point'));
                    soundEngine.playSuccessChord();
                    speakInstruction('All students marked verified safe.');
                  }}
                  className="min-h-[46px] px-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98]"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>Mark Class Safe</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActivePage('evacuation')}
                  className="min-h-[46px] px-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Compass className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Evacuation Route</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playTick();
                  setIsFireReportModalOpen(true);
                }}
                className="w-full min-h-[48px] px-4 bg-red-600 hover:bg-red-500 border border-red-400/50 text-white rounded-xl text-xs font-black tracking-wide flex items-center justify-center gap-2 shadow-lg shadow-red-600/25 active:scale-[0.99] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 cursor-pointer"
              >
                <Flame className="w-4 h-4 shrink-0" />
                <span>FIRE REPORT</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setActivePage('evacuation')}
                className="min-h-[46px] px-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-md"
              >
                <Compass className="w-4 h-4 shrink-0" />
                <span>Evacuation Map</span>
              </button>
              <button
                type="button"
                onClick={() => setActivePage('alerts')}
                className="min-h-[46px] px-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <BellRing className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Send Broadcast</span>
              </button>
            </div>
          )}
        </div>

        {/* 2. Teacher Alert Spotlight & Critical IMD Notice */}
        {userRole === 'TEACHER' && <DashboardTeacherAlertWidget />}

        <button
          type="button"
          onClick={() => setActivePage('disaster-monitoring')}
          className="w-full p-3.5 bg-red-950/35 border border-red-500/40 rounded-2xl flex items-center justify-between gap-3 text-left active:scale-[0.99] transition-all"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5 animate-pulse" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-red-200 truncate">
                Critical Alert · IMD Bay of Bengal &amp; Regional Watch
              </div>
              <div className="text-[11px] text-slate-300 truncate mt-0.5">
                Tap to inspect live cyclone/flood radar &amp; telemetry
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-red-300 shrink-0" />
        </button>

        {/* 3. Primary 2x2 Quick Actions */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.playConfirm();
              setActivePage('evacuation');
            }}
            className="min-h-[72px] p-3.5 bg-slate-900 hover:bg-slate-800/80 border border-emerald-500/35 rounded-2xl text-left flex flex-col justify-between gap-2 active:scale-[0.98]"
          >
            <div className="flex items-center justify-between">
              <div className="w-8 h-8 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center">
                <DoorOpen className="w-4 h-4" />
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
            </div>
            <div>
              <div className="text-xs font-bold text-white">Evacuation Map</div>
              <div className="text-[10px] text-slate-400">{exitGates.length} Exits · {assemblyPoints.length} Zones</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playAlarmChime();
              setActivePage('sos');
            }}
            className="min-h-[72px] p-3.5 bg-rose-950/35 hover:bg-rose-950/50 border border-red-500/45 rounded-2xl text-left flex flex-col justify-between gap-2 active:scale-[0.98]"
          >
            <div className="flex items-center justify-between">
              <div className="w-8 h-8 rounded-lg bg-red-600 text-white flex items-center justify-center shadow-md shadow-red-600/30">
                <PhoneCall className="w-4 h-4 animate-pulse" />
              </div>
              <span className="text-[10px] font-mono font-bold text-red-300">112</span>
            </div>
            <div>
              <div className="text-xs font-bold text-white">SOS Dispatch</div>
              <div className="text-[10px] text-red-200/80">1-Tap Ambulance &amp; Fire</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActivePage('messaging')}
            className="min-h-[72px] p-3.5 bg-slate-900 hover:bg-slate-800/80 border border-slate-800 rounded-2xl text-left flex flex-col justify-between gap-2 active:scale-[0.98]"
          >
            <div className="flex items-center justify-between">
              <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-400 flex items-center justify-center">
                <MessageSquare className="w-4 h-4" />
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
            </div>
            <div>
              <div className="text-xs font-bold text-white">Emergency Chat</div>
              <div className="text-[10px] text-slate-400">Faculty &amp; Coordinator Sync</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActivePage('alerts')}
            className="min-h-[72px] p-3.5 bg-slate-900 hover:bg-slate-800/80 border border-slate-800 rounded-2xl text-left flex flex-col justify-between gap-2 active:scale-[0.98]"
          >
            <div className="flex items-center justify-between">
              <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center">
                <BellRing className="w-4 h-4" />
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
            </div>
            <div>
              <div className="text-xs font-bold text-white">Alert Center</div>
              <div className="text-[10px] text-slate-400">{alerts.length} Live Notices</div>
            </div>
          </button>
        </div>

        {/* 4. Compact 2x2 Key Metrics */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-mono uppercase text-slate-400">Safe Students</div>
              <div className="text-xl font-black text-emerald-400 font-mono tabular-nums">
                {safeStudentsCount}
              </div>
            </div>
            <CheckCircle2 className="w-5 h-5 text-emerald-400/80 shrink-0" />
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-mono uppercase text-slate-400">Active Hazards</div>
              <div className="text-xl font-black text-amber-400 font-mono tabular-nums">
                {activeEmergenciesCount}
              </div>
            </div>
            <AlertTriangle className="w-5 h-5 text-amber-400/80 shrink-0" />
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-mono uppercase text-slate-400">Active SOS</div>
              <div className="text-xl font-black text-red-400 font-mono tabular-nums">
                {activeSosCount}
              </div>
            </div>
            <PhoneCall className="w-5 h-5 text-red-400/80 shrink-0" />
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-mono uppercase text-slate-400">Floor Marshals</div>
              <div className="text-xl font-black text-white font-mono tabular-nums">
                {totalTeachers}
              </div>
            </div>
            <Users className="w-5 h-5 text-indigo-400/80 shrink-0" />
          </div>
        </div>

        {/* 5. Expandable Secondary Accordions */}
        <div className="space-y-2">
          {/* Accordion A: Live Faculty Safety & Approvals (Chairman/Admin) */}
          {userRole === 'CHAIRMAN' && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
              <button
                type="button"
                onClick={() => toggleAccordion('SAFETY')}
                className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-xs font-bold text-white truncate">
                    Live Faculty Safety &amp; Approvals
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {safetyCounts.needHelpCount > 0 && (
                    <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold">
                      {safetyCounts.needHelpCount} Help
                    </span>
                  )}
                  {pendingApprovalCount > 0 && (
                    <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                      {pendingApprovalCount} Pending
                    </span>
                  )}
                  {mobileAccordion === 'SAFETY' ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </div>
              </button>
              {mobileAccordion === 'SAFETY' && (
                <div className="p-3 pt-0 space-y-4 border-t border-slate-800">
                  <LiveSafetyStatusSection />
                  <TeacherApprovalQueueSection />
                </div>
              )}
            </div>
          )}

          {/* Accordion B: Live Campus Map Preview */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => toggleAccordion('MAP')}
              className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <MapPin className="w-4 h-4 text-blue-400 shrink-0" />
                <span className="text-xs font-bold text-white truncate">
                  Campus Map Quick Preview
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-mono text-slate-400">
                  {blockedZones.length} Blocked
                </span>
                {mobileAccordion === 'MAP' ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </div>
            </button>
            {mobileAccordion === 'MAP' && (
              <div className="p-3 pt-2 space-y-2.5 border-t border-slate-800">
                <InteractiveCampusMap
                  imageSrc={satelliteMapImage}
                  markers={markers}
                  blockedZones={blockedZones}
                  selectedMarkerId={activeTargetMarker?.id}
                  highlightRouteToMarkerId={activeTargetMarker?.id}
                  customOrigin={customOrigin}
                  onSetCustomOrigin={setCustomOrigin}
                  onMarkerSelect={
                    userRole === 'TEACHER'
                      ? undefined
                      : (m) => {
                          setSelectedMarkerId(m.id);
                          speakInstruction(`Destination selected: ${m.name}`);
                        }
                  }
                  heightClass="h-[290px]"
                  hideInternalMobileRouteHud={true}
                />
                <button
                  type="button"
                  onClick={() => setActivePage('evacuation')}
                  className="w-full min-h-[44px] bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <span>Open Full Evacuation Navigation</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Accordion C: Disaster Drill Scenarios & PDF Export */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => toggleAccordion('DRILLS')}
              className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Flame className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-xs font-bold text-white truncate">
                  Drill Scenarios &amp; PDF Report
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-mono text-amber-300">{activeDisasterType}</span>
                {mobileAccordion === 'DRILLS' ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </div>
            </button>
            {mobileAccordion === 'DRILLS' && (
              <div className="p-3 pt-2 space-y-2.5 border-t border-slate-800">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleTriggerScenario('FIRE')}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs font-bold flex items-center gap-1.5 ${
                      activeDisasterType === 'Fire'
                        ? 'bg-red-950 border-red-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-red-300'
                    }`}
                  >
                    <Flame className="w-4 h-4 shrink-0" />
                    <span>Fire Drill</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTriggerScenario('CYCLONE')}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs font-bold flex items-center gap-1.5 ${
                      activeDisasterType === 'Cyclone'
                        ? 'bg-amber-950 border-amber-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-amber-300'
                    }`}
                  >
                    <Radio className="w-4 h-4 shrink-0" />
                    <span>Cyclone Drill</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTriggerScenario('FLOOD')}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs font-bold flex items-center gap-1.5 ${
                      activeDisasterType === 'Flood'
                        ? 'bg-blue-950 border-blue-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-sky-300'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Flood Drill</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTriggerScenario('NORMAL')}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs font-bold flex items-center gap-1.5 ${
                      emergencyStatus === 'Normal' && activeDisasterType === 'General'
                        ? 'bg-emerald-950 border-emerald-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-emerald-300'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Normal / Clear</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setIsReportModalOpen(true)}
                  className="w-full min-h-[44px] bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 rounded-xl text-xs font-bold flex items-center justify-center gap-2"
                >
                  <Printer className="w-4 h-4 text-blue-400" />
                  <span>Export NDMA Evacuation PDF</span>
                </button>
              </div>
            )}
          </div>

          {/* Accordion D: Secondary Modules */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => toggleAccordion('TOOLS')}
              className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Globe className="w-4 h-4 text-cyan-400 shrink-0" />
                <span className="text-xs font-bold text-white truncate">
                  Monitoring, News &amp; Guides
                </span>
              </div>
              {mobileAccordion === 'TOOLS' ? (
                <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
              )}
            </button>
            {mobileAccordion === 'TOOLS' && (
              <div className="p-3 pt-2 grid grid-cols-2 gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setActivePage('disaster-monitoring')}
                  className="min-h-[46px] p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs font-semibold text-slate-200 flex items-center gap-2"
                >
                  <Activity className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span className="truncate">Weather &amp; IMD</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActivePage('map-management')}
                  className="min-h-[46px] p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs font-semibold text-slate-200 flex items-center gap-2"
                >
                  <Upload className="w-4 h-4 text-blue-400 shrink-0" />
                  <span className="truncate">Campus Map</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActivePage('india-disasters')}
                  className="min-h-[46px] p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs font-semibold text-slate-200 flex items-center gap-2"
                >
                  <Globe className="w-4 h-4 text-orange-400 shrink-0" />
                  <span className="truncate">India Disasters</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActivePage('disaster-news')}
                  className="min-h-[46px] p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs font-semibold text-slate-200 flex items-center gap-2"
                >
                  <Newspaper className="w-4 h-4 text-purple-400 shrink-0" />
                  <span className="truncate">Disaster News</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActivePage('safety-guides')}
                  className="min-h-[46px] p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs font-semibold text-slate-200 flex items-center gap-2"
                >
                  <BookOpen className="w-4 h-4 text-indigo-400 shrink-0" />
                  <span className="truncate">Safety Guides</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActivePage('settings')}
                  className="min-h-[46px] p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs font-semibold text-slate-200 flex items-center gap-2"
                >
                  <Settings className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="truncate">Settings</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ===================================================================
          DESKTOP (>= md): PRESERVED FULL COMMAND CENTER DASHBOARD
          =================================================================== */}
      <div className="hidden md:block space-y-6">
      {/* INSTITUTIONAL MASTHEAD: Incident Command & Cadastre Telemetry (Zero AI Slop) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="font-bold text-blue-400 uppercase tracking-wide">
              SURAKSHA Incident Command System
            </span>
            <span aria-hidden="true">·</span>
            <span>NDMA & NSSP Guidelines Compliant</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-400 font-medium">
              {exitGates.length} Egress Gates & {assemblyPoints.length} Safe Grounds Mapped
            </span>
          </div>

          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
            Campus Emergency Operations & Evacuation Center
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
            Real-time geospatial pedestrian cadastre, turn-by-turn walking evacuation routing, automated hazard avoidance, and student-faculty muster verification.
          </p>
        </div>

        {/* Quick Action Badges / Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={() => {
              soundEngine.playTick();
              setIsReportModalOpen(true);
            }}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 rounded-xl text-xs font-semibold flex items-center gap-2 shadow-sm transition-all"
            title="Export official printable NDMA Evacuation Status Report"
          >
            <Printer className="w-4 h-4 text-slate-400" />
            <span>PDF Evacuation Report</span>
          </button>

          <button
            onClick={() => {
              soundEngine.playConfirm();
              setActivePage('map-management');
            }}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-lg shadow-blue-600/30 transition-transform active:scale-95"
            title={
              userRole === 'TEACHER'
                ? 'View school satellite map, exit points, and assembly grounds'
                : 'Upload school satellite photograph and mark exit/assemble points'
            }
          >
            {userRole === 'TEACHER' ? <MapPin className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
            <span>{userRole === 'TEACHER' ? 'View Campus Map' : 'Upload School Map'}</span>
          </button>
        </div>
      </div>

      {/* DISASTER DRILL SCENARIO BENCH (1-Click Realistic Emergency Triggers) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
            <Radio className="w-4 h-4 text-sky-400" />
            <span>Simulated Disaster Drill Scenarios</span>
          </div>
          <span className="text-[11px] text-slate-400 hidden sm:inline">
            Active: <strong className="text-white font-mono">{activeDisasterType} Protocol</strong>
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          <button
            onClick={() => handleTriggerScenario('FIRE')}
            className={`p-2.5 rounded-xl border text-left transition-all ${
              activeDisasterType === 'Fire'
                ? 'bg-red-950/80 border-red-500 text-white shadow-md'
                : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-300'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-red-400 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" />
                <span>Fire Emergency</span>
              </span>
              <span className="text-[10px] font-mono text-slate-400">DRILL</span>
            </div>
            <p className="text-[10px] text-slate-400 line-clamp-1">
              Blocks South Staircase · Recalculates to Gate E
            </p>
          </button>

          <button
            onClick={() => handleTriggerScenario('CYCLONE')}
            className={`p-2.5 rounded-xl border text-left transition-all ${
              activeDisasterType === 'Cyclone'
                ? 'bg-amber-950/80 border-amber-500 text-white shadow-md'
                : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-300'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5" />
                <span>Severe Cyclone</span>
              </span>
              <span className="text-[10px] font-mono text-slate-400">IMD GALE</span>
            </div>
            <p className="text-[10px] text-slate-400 line-clamp-1">
              High winds &gt;75 km/h · Directs to Ground Shelters
            </p>
          </button>

          <button
            onClick={() => handleTriggerScenario('FLOOD')}
            className={`p-2.5 rounded-xl border text-left transition-all ${
              activeDisasterType === 'Flood'
                ? 'bg-blue-950/80 border-blue-500 text-white shadow-md'
                : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-300'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-sky-400 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Monsoon Flood</span>
              </span>
              <span className="text-[10px] font-mono text-slate-400">WATERLOG</span>
            </div>
            <p className="text-[10px] text-slate-400 line-clamp-1">
              Submerges East Road · Elevated Path Active
            </p>
          </button>

          <button
            onClick={() => handleTriggerScenario('NORMAL')}
            className={`p-2.5 rounded-xl border text-left transition-all ${
              emergencyStatus === 'Normal' && activeDisasterType === 'General'
                ? 'bg-emerald-950/80 border-emerald-500 text-white shadow-md'
                : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-300'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Normal / Clear</span>
              </span>
              <span className="text-[10px] font-mono text-slate-400">STANDBY</span>
            </div>
            <p className="text-[10px] text-slate-400 line-clamp-1">
              Clears hazards · Green normal operations
            </p>
          </button>
        </div>
      </div>

      {/* ROLE-TAILORED OPERATIONAL WORKBENCH */}
      {userRole === 'STUDENT' ? (
        <div className="bg-gradient-to-r from-emerald-950/70 via-slate-900 to-slate-900 border border-emerald-500/40 rounded-2xl p-5 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
              <Compass className="w-4 h-4" />
              <span>Student Evacuation Pass · Class 11-A (Aryan Patel)</span>
            </div>
            <h2 className="text-base font-bold text-white">
              Target Egress: <span className="text-emerald-300">Gate E (Chittoor Cuddalore Highway)</span>
            </h2>
            <p className="text-xs text-slate-300">
              Estimated walking distance: <strong>650 meters</strong> (~9 minutes brisk walk along tree line). Follow the blue walking dots on the satellite map below.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => {
                confirmStudentSafetyQuickAction('Aryan Patel');
                soundEngine.playSuccessChord();
                speakInstruction('Aryan Patel confirmed safe at designated assembly point.');
              }}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black flex items-center gap-2 shadow-lg shadow-emerald-600/30 transition-transform active:scale-95"
            >
              <Check className="w-4 h-4" />
              <span>Confirm My Safety (1-Tap)</span>
            </button>
          </div>
        </div>
      ) : userRole === 'TEACHER' ? (
        <>
          <DashboardTeacherAlertWidget />
          <div className="bg-gradient-to-r from-indigo-950/70 via-slate-900 to-slate-900 border border-indigo-500/40 rounded-2xl p-5 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-400">
              <Users className="w-4 h-4" />
              <span>Floor Marshal Accountability · Class 11 (Mrs. Priya Nair)</span>
            </div>
            <h2 className="text-base font-bold text-white">
              Student Muster Roll: <span className="text-emerald-400 font-mono">30 / 32 Accounted For (94%)</span>
            </h2>
            <p className="text-xs text-slate-300">
              2 students pending physical check-in at Assembly Ground Alpha. Escort remaining group along central corridor.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.playTick();
                setIsFireReportModalOpen(true);
              }}
              className="px-4 py-2.5 bg-red-600 hover:bg-red-500 border border-red-400/50 text-white rounded-xl text-xs font-black tracking-wide flex items-center gap-2 shadow-lg shadow-red-600/25 transition-colors active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 cursor-pointer"
            >
              <Flame className="w-4 h-4 shrink-0" />
              <span>FIRE REPORT</span>
            </button>
            <button
              onClick={() => {
                students.forEach((s) => updateStudentStatus(s.id, 'Reached Assembly Point'));
                soundEngine.playSuccessChord();
                speakInstruction('All 32 Class 11 students marked verified safe.');
              }}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-lg transition-transform active:scale-95"
            >
              <Check className="w-4 h-4" />
              <span>Mark All Students Safe</span>
            </button>
            <button
              onClick={() => setActivePage('sos')}
              className="px-4 py-2.5 bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-red-300 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors"
            >
              <PhoneCall className="w-4 h-4" />
              <span>Report Missing / Assistance</span>
            </button>
          </div>
        </div>
        </>
      ) : (
        <div className="bg-gradient-to-r from-blue-950/70 via-slate-900 to-slate-900 border border-blue-500/40 rounded-2xl p-5 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-blue-400">
              <ShieldAlert className="w-4 h-4" />
              <span>
                Administrator Command Station · {currentUser?.fullName || 'Dr. Ramesh Sharma'}
              </span>
              {currentUser?.schoolCode && (
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(currentUser.schoolCode);
                    setCopiedSchoolCode(true);
                    soundEngine.playSuccessChord();
                    setTimeout(() => setCopiedSchoolCode(false), 2500);
                  }}
                  className="ml-1 px-2 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 font-mono text-[11px] transition-colors cursor-pointer"
                  title="Copy School Code to share with teachers"
                >
                  {copiedSchoolCode ? 'Copied!' : `School Code: ${currentUser.schoolCode}`}
                </button>
              )}
            </div>
            <h2 className="text-base font-bold text-white">
              {currentUser?.schoolName || 'Institutional Preparedness & Perimeter Egress Oversight'}
            </h2>
            <p className="text-xs text-slate-300">
              Upload custom drone/satellite aerial cadastre, click anywhere to mark Exit Gates or Assembly Points, or print civil defense reports.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => setActivePage('map-management')}
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-lg transition-transform active:scale-95"
            >
              <MapPin className="w-4 h-4" />
              <span>Cadastre Workbench</span>
            </button>
          </div>
        </div>
      )}

      {/* 5 MAIN STATISTICS METRICS CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {/* Total Students */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-mono uppercase">Total Students</span>
            <GraduationCap className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white font-mono mt-2">
            {totalStudents}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">Classes 6 to 12</div>
        </div>

        {/* Total Teachers */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-mono uppercase">Faculty & Staff</span>
            <Users className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white font-mono mt-2">
            {totalTeachers}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">Floor Marshals</div>
        </div>

        {/* Active Emergencies */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-amber-400">
            <span className="text-[11px] font-mono uppercase">Active Hazards</span>
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-400 font-mono mt-2">
            {activeEmergenciesCount}
          </div>
          <div className="text-[10px] text-amber-400/80 mt-1">Obstacles avoided</div>
        </div>

        {/* Safe Students */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-emerald-400">
            <span className="text-[11px] font-mono uppercase">Safe Headcount</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-400 font-mono mt-2">
            {safeStudentsCount}
          </div>
          <div className="text-[10px] text-emerald-400/80 mt-1">Verified at assembly</div>
        </div>

        {/* Active SOS Requests */}
        <div className="col-span-2 sm:col-span-1 bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-red-400">
            <span className="text-[11px] font-mono uppercase">Active SOS</span>
            <PhoneCall className="w-4 h-4" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-red-400 font-mono mt-2">
            {activeSosCount}
          </div>
          <div className="text-[10px] text-red-400/80 mt-1">Emergency priority</div>
        </div>
      </div>

      {/* 4 PRIMARY QUICK ACTIONS ROW */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* EXIT Quick Action */}
        <button
          disabled={userRole === 'TEACHER'}
          onClick={() => {
            if (userRole === 'TEACHER') return;
            soundEngine.playConfirm();
            triggerEvacuationQuickAction('EXIT');
          }}
          className={`p-4 bg-gradient-to-br from-red-950 via-slate-900 to-slate-900 border border-red-700/60 rounded-xl text-left transition-all group shadow-lg ${
            userRole === 'TEACHER'
              ? 'opacity-65 cursor-not-allowed'
              : 'hover:from-red-900 cursor-pointer active:scale-95'
          }`}
          title={
            userRole === 'TEACHER'
              ? 'View Only: Only Chairman can select Exit Gate mode'
              : 'Switch evacuation route to Exit Gates'
          }
        >
          <div className="flex items-center justify-between mb-2">
            <div className="w-9 h-9 rounded-lg bg-red-600 text-white flex items-center justify-center shadow-md">
              <DoorOpen className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-red-400 transition-colors" />
          </div>
          <div className="text-sm font-bold text-white">EXIT QUICK ACTION</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {userRole === 'TEACHER' ? 'Chairman Only (View Evacuation Map)' : 'Route to safe perimeter egress gates'}
          </div>
        </button>

        {/* ASSEMBLY Quick Action */}
        <button
          disabled={userRole === 'TEACHER'}
          onClick={() => {
            if (userRole === 'TEACHER') return;
            soundEngine.playConfirm();
            triggerEvacuationQuickAction('ASSEMBLY');
          }}
          className={`p-4 bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-900 border border-emerald-700/60 rounded-xl text-left transition-all group shadow-lg ${
            userRole === 'TEACHER'
              ? 'opacity-65 cursor-not-allowed'
              : 'hover:from-emerald-900 cursor-pointer active:scale-95'
          }`}
          title={
            userRole === 'TEACHER'
              ? 'View Only: Only Chairman can select Assembly Point mode'
              : 'Switch evacuation route to Assembly Points'
          }
        >
          <div className="flex items-center justify-between mb-2">
            <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-md">
              <MapPin className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 transition-colors" />
          </div>
          <div className="text-sm font-bold text-white">ASSEMBLY QUICK ACTION</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {userRole === 'TEACHER' ? 'Chairman Only (View Evacuation Map)' : 'Direct to central open sports fields'}
          </div>
        </button>

        {/* SOS Quick Action */}
        <button
          onClick={() => {
            soundEngine.playAlarmChime();
            setActivePage('sos');
          }}
          className="p-4 bg-gradient-to-br from-rose-950 via-slate-900 to-slate-900 hover:from-rose-900 border border-rose-700/60 rounded-xl text-left transition-all group shadow-lg cursor-pointer active:scale-95"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="w-9 h-9 rounded-lg bg-rose-600 text-white flex items-center justify-center shadow-md">
              <PhoneCall className="w-5 h-5 animate-pulse" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-rose-400 transition-colors" />
          </div>
          <div className="text-sm font-bold text-white">SOS EMERGENCY (112)</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Dispatch Ambulance, Fire or NDRF</div>
        </button>

        {/* SEND ALERT Quick Action */}
        <button
          onClick={() => {
            soundEngine.playTick();
            setActivePage('alerts');
          }}
          className="p-4 bg-gradient-to-br from-blue-950 via-slate-900 to-slate-900 hover:from-blue-900 border border-blue-700/60 rounded-xl text-left transition-all group shadow-lg cursor-pointer active:scale-95"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shadow-md">
              <Send className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-blue-400 transition-colors" />
          </div>
          <div className="text-sm font-bold text-white">SEND ALERT BROADCAST</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Notify all 1,504 campus personnel</div>
        </button>
      </div>

      {/* CHAIRMAN LIVE SAFETY STATUS DASHBOARD SECTION (Requirements 2, 3, 4, 5) */}
      <LiveSafetyStatusSection />

      {/* CHAIRMAN TEACHER APPROVAL QUEUE */}
      <TeacherApprovalQueueSection />

      {/* MAP PREVIEW & DISASTER TELEMETRY SPLIT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Interactive Map Preview */}
        <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-400 shrink-0" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Active School Map & Evacuation Route
              </h3>
            </div>
            <button
              onClick={() => setActivePage('map-management')}
              className="text-xs text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1"
            >
              <span>{userRole === 'TEACHER' ? 'View School Map & Points' : 'Manage School Photo & Points'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <InteractiveCampusMap
            imageSrc={satelliteMapImage}
            markers={markers}
            blockedZones={blockedZones}
            selectedMarkerId={activeTargetMarker?.id}
            highlightRouteToMarkerId={activeTargetMarker?.id}
            customOrigin={customOrigin}
            onSetCustomOrigin={setCustomOrigin}
            onMarkerSelect={
              userRole === 'TEACHER'
                ? undefined
                : (m) => {
                    setSelectedMarkerId(m.id);
                    speakInstruction(`Destination selected: ${m.name}`);
                  }
            }
            heightClass="h-[320px] sm:h-[380px] lg:h-[440px]"
          />

          <div className="flex flex-wrap items-center justify-between text-xs text-slate-400 pt-1">
            <span className="font-mono">
              Egress Gates: <strong className="text-white">{exitGates.length} Available</strong> · Assembly Grounds: <strong className="text-emerald-400">{assemblyPoints.length} Safe</strong>
            </span>
            <button
              onClick={() => setActivePage('evacuation')}
              className="text-xs text-slate-300 hover:text-white underline font-semibold"
            >
              Open Full Evacuation Engine
            </button>
          </div>
        </div>

        {/* Right Column: Disaster Warnings & Live Monitoring Summary */}
        <div className="lg:col-span-4 space-y-4">
          {/* Latest Disaster Warnings */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Radio className="w-4 h-4 text-rose-500 animate-pulse" />
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                  Latest Disaster Warnings
                </h3>
              </div>
              <span className="text-[10px] font-mono text-slate-400">IMD Bulletin</span>
            </div>

            <div className="space-y-2.5">
              <div className="p-3 bg-red-950/40 border border-red-500/40 rounded-xl space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-red-300">Severe Cyclonic Storm "DANA"</span>
                  <span className="text-[10px] font-mono bg-red-600 text-white px-1.5 py-0.5 rounded">
                    RED
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 leading-snug">
                  Winds 115-125 km/h gusting to 140 km/h. Coastal landfall within 18 hours. Educational closures in 14 districts.
                </p>
              </div>

              <div className="p-3 bg-amber-950/40 border border-amber-500/40 rounded-xl space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-300">Brahmaputra Flood Surge</span>
                  <span className="text-[10px] font-mono bg-amber-600 text-white px-1.5 py-0.5 rounded">
                    ORANGE
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 leading-snug">
                  Water level 0.82m above danger line at Guwahati terminal. Riparian campuses operating from 2nd floor terraces.
                </p>
              </div>
            </div>

            <button
              onClick={() => setActivePage('disaster-monitoring')}
              className="w-full py-2 bg-slate-800 hover:bg-slate-750 text-slate-300 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>View Full Monitoring Telemetry</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Student & Teacher Safety Quick Overview */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider pb-2 border-b border-slate-800">
              Campus Personnel Safety Ratio
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-400">Student Evacuation Progress</span>
                  <span className="font-mono text-emerald-400 font-bold">97.2% Safe</span>
                </div>
                <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full w-[97%]" />
                </div>
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-400">Teacher Floor Marshals Checked In</span>
                  <span className="font-mono text-blue-400 font-bold">81 / 84 Deployed</span>
                </div>
                <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden">
                  <div className="bg-blue-500 h-full w-[96%]" />
                </div>
              </div>
            </div>

            <div className="pt-2 flex gap-2">
              <button
                onClick={() => setActivePage('evacuation')}
                className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-[11px] font-semibold text-center transition-colors"
              >
                Evacuation Routes
              </button>
              <button
                onClick={() => setActivePage('teacher-tracking')}
                className="flex-1 py-1.5 bg-slate-800 hover:bg-slate-750 text-slate-200 rounded-lg text-[11px] font-semibold text-center transition-colors"
              >
                Track Teachers
              </button>
            </div>
          </div>
        </div>
      </div>
      </div>

      {/* Official Printable NDMA Evacuation PDF Report Modal */}
      <EvacuationReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        markers={markers}
        blockedZones={blockedZones}
        emergencyStatus={emergencyStatus}
        activeDisaster={activeDisasterType}
        originName={customOrigin.name}
        institutionName="Delhi Public School & Junior Science College (South Campus)"
      />

      {/* Teacher Fire Emergency Reporting UI Modal (Phase 2A UI Preview) */}
      <FireReportModal
        isOpen={isFireReportModalOpen && userRole === 'TEACHER'}
        onClose={() => setIsFireReportModalOpen(false)}
        schoolName={activeInstitution?.schoolName || currentUser?.schoolName}
        schoolCode={activeInstitution?.schoolCode || currentUser?.schoolCode}
        teacherName={currentUser?.fullName}
      />
    </div>
  );
};
