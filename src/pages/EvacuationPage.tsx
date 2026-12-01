/**
 * SURAKSHA Evacuation Management Page
 * Automatic Evacuation Route Finder with Real Topological Pathway Graph & Obstacle Avoidance
 */

import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { InteractiveCampusMap } from '../components/map/InteractiveCampusMap';
import { DisasterCategory, CampusMarker } from '../types';
import {
  DoorOpen,
  MapPin,
  Flame,
  Droplets,
  Wind,
  Activity,
  AlertOctagon,
  ShieldAlert,
  CheckCircle2,
  Navigation,
  Info,
  Plus,
  Trash2,
  X,
  Volume2,
  FileDown,
  Route as RouteIcon,
  Footprints,
  Clock,
  LocateFixed,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  ShieldCheck,
  Cpu,
  Sparkles,
} from 'lucide-react';
import { EvacuationReportModal } from '../components/evacuation/EvacuationReportModal';
import { RoutingSpecsModal } from '../components/evacuation/RoutingSpecsModal';
import { findEvacuationRoutes } from '../utils/evacuationRouting';
import { soundEngine } from '../utils/soundEngine';

export const EvacuationPage: React.FC = () => {
  const {
    satelliteMapImage,
    markers,
    blockedZones,
    addBlockedZone,
    removeBlockedZone,
    evacuationTargetType,
    setEvacuationTargetType,
    selectedMarkerId,
    setSelectedMarkerId,
    activeDisasterType,
    setActiveDisasterType,
    userRole,
    emergencyStatus,
    setEmergencyStatus,
    toggleSiren,
    isSirenPlaying,
    customOrigin,
    setCustomOrigin,
    speakInstruction,
    setActivePage,
    loadKingstonCampusPreset,
    loadModelCampusPreset,
  } = useApp();

  const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);
  const [isSpecsModalOpen, setIsSpecsModalOpen] = useState<boolean>(false);
  const [isMarkingHazard, setIsMarkingHazard] = useState<boolean>(false);
  const [isSettingMyLocation, setIsSettingMyLocation] = useState<boolean>(false);
  const [newHazardName, setNewHazardName] = useState<string>('Corridor Blockage');
  const [newHazardReason, setNewHazardReason] = useState<string>('Waterlogging / Smoke build-up');
  const [selectedRouteType, setSelectedRouteType] = useState<'RECOMMENDED' | 'ALTERNATIVE'>('RECOMMENDED');
  const [mobileSheetExpanded, setMobileSheetExpanded] = useState<boolean>(false);
  const [mobileSheetTab, setMobileSheetTab] = useState<'ROUTE' | 'DESTINATIONS' | 'ORIGIN' | 'HAZARDS'>('ROUTE');

  // Filter markers by active target
  const exitGates = markers.filter((m) => m.type === 'EXIT_GATE');
  const assemblyPoints = markers.filter((m) => m.type === 'ASSEMBLY_POINT');
  const activeMarkerList = evacuationTargetType === 'EXIT' ? exitGates : assemblyPoints;

  // Selected destination marker
  const destinationMarker: CampusMarker | undefined =
    markers.find((m) => m.id === selectedMarkerId) ||
    activeMarkerList[0] ||
    markers[0];

  // Automatic Evacuation Route Finder Calculation
  const routeFinderResult = useMemo(() => {
    if (!destinationMarker) return null;
    return findEvacuationRoutes(customOrigin, destinationMarker, markers, blockedZones);
  }, [customOrigin, destinationMarker, markers, blockedZones]);

  const activeRoute = useMemo(() => {
    if (!routeFinderResult) return null;
    if (selectedRouteType === 'ALTERNATIVE' && routeFinderResult.alternativeRoutes.length > 0) {
      return routeFinderResult.alternativeRoutes[0];
    }
    return routeFinderResult.recommendedRoute;
  }, [routeFinderResult, selectedRouteType]);

  const handleSelectTargetType = (type: 'EXIT' | 'ASSEMBLY') => {
    if (userRole === 'TEACHER') return;
    setEvacuationTargetType(type);
    const firstOfKind = markers.find(
      (m) => m.type === (type === 'EXIT' ? 'EXIT_GATE' : 'ASSEMBLY_POINT')
    );
    if (firstOfKind) {
      setSelectedMarkerId(firstOfKind.id);
    }
    setSelectedRouteType('RECOMMENDED');
  };

  const handleMapClickForHazard = (coords: { x: number; y: number }) => {
    if (!isMarkingHazard || userRole !== 'CHAIRMAN') return;

    addBlockedZone({
      name: newHazardName,
      reason: newHazardReason,
      disasterType: activeDisasterType,
      x: coords.x,
      y: coords.y,
      radius: 6.5,
    });

    setIsMarkingHazard(false);
  };

  const originPresets = [
    { name: 'Main Academic Block (Room 102)', x: 48, y: 28 },
    { name: 'Science Wing B (Floor 2)', x: 26, y: 25 },
    { name: 'Central Library & Reading Hall', x: 29, y: 65 },
    { name: 'Arts & Languages Arcade', x: 67, y: 23 },
    { name: 'Student Canteen & Quad', x: 69, y: 65 },
  ];

  const disasterOptions: Array<{
    type: DisasterCategory;
    icon: typeof Flame;
    label: string;
    description: string;
    color: string;
  }> = [
    {
      type: 'Fire',
      icon: Flame,
      label: 'Fire Hazard',
      description: 'Avoid elevators; proceed via smoke-free stairwells.',
      color: 'hover:border-rose-500 hover:bg-rose-500/10',
    },
    {
      type: 'Earthquake',
      icon: Activity,
      label: 'Earthquake Tremor',
      description: 'Drop, Cover, and Hold; evacuate to open assembly ground.',
      color: 'hover:border-amber-500 hover:bg-amber-500/10',
    },
    {
      type: 'Cyclone',
      icon: Wind,
      label: 'Severe Cyclone',
      description: 'Beware flying debris; steer clear of glass curtain walls.',
      color: 'hover:border-teal-500 hover:bg-teal-500/10',
    },
    {
      type: 'Flood',
      icon: Droplets,
      label: 'Monsoon Flood',
      description: 'Avoid subways, basements, and open culverts.',
      color: 'hover:border-blue-500 hover:bg-blue-500/10',
    },
  ];

  const estMins = activeRoute ? Math.floor(activeRoute.estimatedSeconds / 60) : 0;
  const estSecs = activeRoute ? activeRoute.estimatedSeconds % 60 : 0;

  return (
    <div className="space-y-4 lg:space-y-6">
      {/* ===================================================================
          MOBILE & TABLET (< lg): NATIVE EVACUATION MAP + EXPANDABLE BOTTOM SHEET
          =================================================================== */}
      <div className="lg:hidden space-y-2.5">
        {/* Compact Mode & Scenario Quick Bar */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-2.5 space-y-2 shadow-lg">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={userRole === 'TEACHER'}
              onClick={() => handleSelectTargetType('EXIT')}
              className={`min-h-[44px] px-3 py-2 rounded-xl border font-bold text-xs flex items-center justify-between gap-2 transition-all ${
                evacuationTargetType === 'EXIT'
                  ? 'bg-red-600 border-red-400 text-white shadow-md shadow-red-600/25'
                  : 'bg-slate-950 border-slate-800 text-slate-300'
              } ${userRole === 'TEACHER' ? 'opacity-80' : 'active:scale-[0.98]'}`}
            >
              <span className="flex items-center gap-1.5 truncate">
                <DoorOpen className="w-4 h-4 shrink-0" />
                <span>Exit Gates</span>
              </span>
              <span className="font-mono text-[11px] bg-black/25 px-1.5 py-0.5 rounded">
                {exitGates.length}
              </span>
            </button>

            <button
              type="button"
              disabled={userRole === 'TEACHER'}
              onClick={() => handleSelectTargetType('ASSEMBLY')}
              className={`min-h-[44px] px-3 py-2 rounded-xl border font-bold text-xs flex items-center justify-between gap-2 transition-all ${
                evacuationTargetType === 'ASSEMBLY'
                  ? 'bg-emerald-600 border-emerald-400 text-white shadow-md shadow-emerald-600/25'
                  : 'bg-slate-950 border-slate-800 text-slate-300'
              } ${userRole === 'TEACHER' ? 'opacity-80' : 'active:scale-[0.98]'}`}
            >
              <span className="flex items-center gap-1.5 truncate">
                <MapPin className="w-4 h-4 shrink-0" />
                <span>Assembly</span>
              </span>
              <span className="font-mono text-[11px] bg-black/25 px-1.5 py-0.5 rounded">
                {assemblyPoints.length}
              </span>
            </button>
          </div>

          {/* 1-Row Horizontally Scrollable Action Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setIsSettingMyLocation((prev) => !prev)}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-[11px] font-bold border flex items-center gap-1.5 shrink-0 transition-all ${
                isSettingMyLocation
                  ? 'bg-amber-500 text-slate-950 border-amber-400 animate-pulse'
                  : 'bg-blue-600/15 text-blue-300 border-blue-500/30'
              }`}
            >
              <LocateFixed className="w-3.5 h-3.5 shrink-0" />
              <span className="max-w-[140px] truncate">
                {isSettingMyLocation ? 'Tap Map Now...' : customOrigin.name.split('(')[0].trim()}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileSheetTab('ORIGIN');
                setMobileSheetExpanded(true);
              }}
              className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-950 border border-slate-800 text-amber-300 flex items-center gap-1 shrink-0"
            >
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              <span>{activeDisasterType}</span>
            </button>

            {userRole === 'CHAIRMAN' && (
              <button
                type="button"
                onClick={() => setIsMarkingHazard((prev) => !prev)}
                className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-[11px] font-bold border flex items-center gap-1 shrink-0 ${
                  isMarkingHazard
                    ? 'bg-red-600 text-white border-red-400 animate-pulse'
                    : 'bg-red-950/60 text-red-200 border-red-800/70'
                }`}
              >
                <AlertOctagon className="w-3.5 h-3.5 shrink-0" />
                <span>{isMarkingHazard ? 'Tap Hazard' : 'Mark Hazard'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsReportModalOpen(true)}
              className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-950 border border-slate-800 text-slate-200 flex items-center gap-1 shrink-0"
            >
              <FileDown className="w-3.5 h-3.5 text-blue-400" />
              <span>PDF</span>
            </button>
          </div>
        </div>

        {/* Hero Interactive Campus Map */}
        <InteractiveCampusMap
          imageSrc={satelliteMapImage}
          markers={markers}
          blockedZones={blockedZones}
          selectedMarkerId={destinationMarker?.id}
          onMarkerSelect={
            userRole === 'TEACHER'
              ? undefined
              : (m) => {
                  setSelectedMarkerId(m.id);
                  setEvacuationTargetType(m.type === 'EXIT_GATE' ? 'EXIT' : 'ASSEMBLY');
                }
          }
          highlightRouteToMarkerId={destinationMarker?.id}
          evacuationMode={evacuationTargetType}
          activeDisaster={activeDisasterType}
          customOrigin={customOrigin}
          isSetOriginActive={isSettingMyLocation}
          onSetCustomOrigin={(orig) => {
            setCustomOrigin(orig);
            setIsSettingMyLocation(false);
          }}
          onSpeakRoute={speakInstruction}
          isAddBlockedActive={userRole === 'CHAIRMAN' && isMarkingHazard}
          onMapClick={userRole === 'TEACHER' ? undefined : handleMapClickForHazard}
          heightClass="h-[52dvh] min-h-[320px]"
          hideInternalMobileRouteHud={true}
        />

        {/* Expandable Evacuation Bottom Sheet */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
          {/* Drag Handle & Always-Visible Peek Route Summary */}
          <div className="p-3.5 space-y-2.5">
            <button
              type="button"
              onClick={() => setMobileSheetExpanded((prev) => !prev)}
              className="w-full flex flex-col items-center gap-1.5 text-left cursor-pointer"
              aria-expanded={mobileSheetExpanded}
            >
              <span className="w-10 h-1 rounded-full bg-slate-700" />
            </button>

            {routeFinderResult?.status === 'ALL_BLOCKED' ? (
              <div className="p-3 rounded-xl bg-red-950/70 border border-red-500/60 space-y-2">
                <div className="flex items-start gap-2 text-xs text-red-200">
                  <AlertOctagon className="w-4 h-4 text-red-400 shrink-0 mt-0.5 animate-pulse" />
                  <div>
                    <div className="font-bold text-white">Route Blocked by Hazard Zones</div>
                    <p className="text-[11px] text-red-200/90 mt-0.5">
                      {routeFinderResult.warningMessage || 'Choose a different safe destination.'}
                    </p>
                  </div>
                </div>
                {userRole !== 'TEACHER' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (routeFinderResult.safeDestinations.length > 0) {
                        setSelectedMarkerId(routeFinderResult.safeDestinations[0].id);
                      } else {
                        setMobileSheetTab('DESTINATIONS');
                        setMobileSheetExpanded(true);
                      }
                    }}
                    className="w-full min-h-[44px] bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-black flex items-center justify-center gap-1.5"
                  >
                    <Navigation className="w-4 h-4" />
                    <span>
                      {routeFinderResult.safeDestinations.length > 0
                        ? `Switch to ${routeFinderResult.safeDestinations[0].name}`
                        : 'Choose Alternative Destination'}
                    </span>
                  </button>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setMobileSheetExpanded((prev) => !prev)}
                  className="flex-1 min-w-0 text-left flex items-center gap-2.5 cursor-pointer"
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                      evacuationTargetType === 'EXIT'
                        ? 'bg-red-600/20 border-red-500/40 text-red-400'
                        : 'bg-emerald-600/20 border-emerald-500/40 text-emerald-400'
                    }`}
                  >
                    {evacuationTargetType === 'EXIT' ? (
                      <DoorOpen className="w-5 h-5" />
                    ) : (
                      <MapPin className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {destinationMarker?.name || 'Select Destination'}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] mt-0.5">
                      {activeRoute ? (
                        <>
                          <span className="font-mono font-bold text-emerald-400">
                            {activeRoute.totalDistanceMeters}m
                          </span>
                          <span className="text-slate-500">·</span>
                          <span className="font-mono text-slate-200">
                            {estMins > 0 ? `${estMins}m ${estSecs}s` : `${estSecs}s`}
                          </span>
                          {activeRoute.hazardAvoidedCount > 0 && (
                            <span className="text-[10px] text-amber-300 bg-amber-500/15 px-1.5 py-0.5 rounded font-semibold">
                              Avoided {activeRoute.hazardAvoidedCount}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-slate-400">Calculating pathway...</span>
                      )}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  {activeRoute && (
                    <button
                      type="button"
                      onClick={() =>
                        speakInstruction(
                          `Proceed ${activeRoute.totalDistanceMeters} meters via campus walkways toward ${destinationMarker?.name || 'exit point'}.`
                        )
                      }
                      className="min-h-[44px] min-w-[44px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center shadow-md active:scale-95"
                      title="Speak Voice Route"
                      aria-label="Speak Voice Route"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  )}
                  {userRole !== 'TEACHER' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileSheetTab('DESTINATIONS');
                        setMobileSheetExpanded(true);
                      }}
                      className="min-h-[44px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200"
                    >
                      Change
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setMobileSheetExpanded((prev) => !prev)}
                    className="min-h-[44px] min-w-[40px] rounded-xl bg-slate-950 border border-slate-800 text-slate-300 flex items-center justify-center"
                    aria-label={mobileSheetExpanded ? 'Collapse route details' : 'Expand route details'}
                  >
                    {mobileSheetExpanded ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronUp className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Expandable Sheet Drawer Content */}
          {mobileSheetExpanded && (
            <div className="border-t border-slate-800 bg-slate-950/60 p-3.5 space-y-3">
              {/* Sheet Tabs */}
              <div className="grid grid-cols-4 gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800">
                {(
                  [
                    { id: 'ROUTE', label: 'Route' },
                    { id: 'DESTINATIONS', label: `Points (${activeMarkerList.length})` },
                    { id: 'ORIGIN', label: 'Start' },
                    { id: 'HAZARDS', label: `Hazards (${blockedZones.length})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMobileSheetTab(tab.id)}
                    className={`min-h-[38px] px-1.5 py-1 rounded-lg text-[11px] font-bold transition-all truncate ${
                      mobileSheetTab === tab.id
                        ? 'bg-blue-600 text-white shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* TAB 1: ROUTE & TURN-BY-TURN STEPS */}
              {mobileSheetTab === 'ROUTE' && (
                <div className="space-y-3">
                  {routeFinderResult?.alternativeRoutes && routeFinderResult.alternativeRoutes.length > 0 && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedRouteType('RECOMMENDED')}
                        className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold ${
                          selectedRouteType === 'RECOMMENDED'
                            ? 'bg-emerald-600 text-white border-emerald-400'
                            : 'bg-slate-900 text-slate-300 border-slate-800'
                        }`}
                      >
                        Recommended Route
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedRouteType('ALTERNATIVE')}
                        className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold ${
                          selectedRouteType === 'ALTERNATIVE'
                            ? 'bg-cyan-600 text-white border-cyan-400'
                            : 'bg-slate-900 text-slate-300 border-slate-800'
                        }`}
                      >
                        Alternative ({routeFinderResult.alternativeRoutes[0].totalDistanceMeters}m)
                      </button>
                    </div>
                  )}

                  {activeRoute && (
                    <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                      <div className="text-[11px] font-bold text-amber-400 flex items-center justify-between pb-1">
                        <span className="flex items-center gap-1.5">
                          <Footprints className="w-3.5 h-3.5" />
                          <span>Turn-by-Turn Pathway Steps ({activeRoute.segments.length})</span>
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          From {customOrigin.name.split('(')[0]}
                        </span>
                      </div>
                      {activeRoute.segments.map((seg, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-slate-100 truncate">
                              {idx + 1}. {seg.to.name}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {seg.pathwayName} ({seg.surface})
                            </div>
                          </div>
                          <span className="font-mono text-emerald-400 font-bold shrink-0">
                            {seg.distanceMeters}m
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 text-[11px] text-slate-400 leading-relaxed">
                    <span className="font-bold text-amber-400 block mb-1">Evacuation Protocol:</span>
                    Walk single file along pathway edges. Never run on staircases. Leave heavy backpacks behind.
                  </div>
                </div>
              )}

              {/* TAB 2: DESTINATIONS SELECTOR */}
              {mobileSheetTab === 'DESTINATIONS' && (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {userRole === 'TEACHER' && (
                    <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/30 text-[11px] text-blue-200">
                      Assigned destination is controlled by your School Chairman (Read-Only).
                    </div>
                  )}
                  {activeMarkerList.map((marker) => {
                    const isSelected = destinationMarker?.id === marker.id;
                    return (
                      <button
                        key={marker.id}
                        type="button"
                        disabled={userRole === 'TEACHER'}
                        onClick={() => {
                          if (userRole === 'TEACHER') return;
                          setSelectedMarkerId(marker.id);
                          setSelectedRouteType('RECOMMENDED');
                          speakInstruction(`Route updated to ${marker.name}`);
                          setMobileSheetTab('ROUTE');
                        }}
                        className={`w-full min-h-[56px] p-3 rounded-xl border text-left flex items-center justify-between gap-2 transition-all ${
                          isSelected
                            ? evacuationTargetType === 'EXIT'
                              ? 'bg-red-950/80 border-red-500 text-white'
                              : 'bg-emerald-950/80 border-emerald-500 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-300'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                evacuationTargetType === 'EXIT' ? 'bg-red-500' : 'bg-emerald-500'
                              }`}
                            />
                            <span className="text-xs font-bold truncate">{marker.name}</span>
                          </div>
                          <div className="text-[11px] text-slate-400 truncate mt-0.5">
                            {marker.details || `Capacity: ${marker.capacity || 1000}`}
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* TAB 3: ORIGIN & DISASTER SCENARIO */}
              {mobileSheetTab === 'ORIGIN' && (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => {
                      setIsSettingMyLocation((prev) => !prev);
                      setMobileSheetExpanded(false);
                    }}
                    className={`w-full min-h-[46px] rounded-xl text-xs font-black flex items-center justify-center gap-2 border ${
                      isSettingMyLocation
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-blue-600 text-white border-blue-500'
                    }`}
                  >
                    <LocateFixed className="w-4 h-4" />
                    <span>{isSettingMyLocation ? 'Cancel Tap Map Mode' : 'Tap Map to Pin My Current Room'}</span>
                  </button>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      Quick Origin Presets
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {originPresets.map((preset) => (
                        <button
                          key={preset.name}
                          type="button"
                          onClick={() => {
                            setCustomOrigin(preset);
                            setIsSettingMyLocation(false);
                            speakInstruction(`Starting location switched to ${preset.name}.`);
                          }}
                          className={`min-h-[42px] px-3 py-2 rounded-xl border text-left text-xs font-semibold truncate ${
                            customOrigin.name === preset.name
                              ? 'bg-blue-600/25 border-blue-500 text-white'
                              : 'bg-slate-900 border-slate-800 text-slate-300'
                          }`}
                        >
                          {preset.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      Disaster Scenario Protocol
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {disasterOptions.map((item) => {
                        const Icon = item.icon;
                        const isSelected = activeDisasterType === item.type;
                        return (
                          <button
                            key={item.type}
                            type="button"
                            onClick={() => setActiveDisasterType(item.type)}
                            className={`min-h-[48px] p-2.5 rounded-xl border text-left flex items-center gap-2 ${
                              isSelected
                                ? 'bg-slate-800 border-blue-500 text-white'
                                : 'bg-slate-900 border-slate-800 text-slate-300'
                            }`}
                          >
                            <Icon className="w-4 h-4 text-amber-400 shrink-0" />
                            <span className="text-xs font-bold truncate">{item.type}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: HAZARDS & TOOLS */}
              {mobileSheetTab === 'HAZARDS' && (
                <div className="space-y-3">
                  {userRole === 'CHAIRMAN' && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMarkingHazard((prev) => !prev);
                        setMobileSheetExpanded(false);
                      }}
                      className={`w-full min-h-[46px] rounded-xl text-xs font-black flex items-center justify-center gap-2 border ${
                        isMarkingHazard
                          ? 'bg-red-600 text-white border-red-400 animate-pulse'
                          : 'bg-red-950/70 text-red-200 border-red-700'
                      }`}
                    >
                      <Plus className="w-4 h-4" />
                      <span>{isMarkingHazard ? 'Tap Unsafe Area on Map...' : 'Mark Unsafe / Blocked Area'}</span>
                    </button>
                  )}

                  {blockedZones.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-400 bg-slate-900 rounded-xl border border-slate-800">
                      All campus pathways currently clear.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {blockedZones.map((z) => (
                        <div
                          key={z.id}
                          className="p-2.5 rounded-xl bg-red-950/40 border border-red-500/40 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-red-200 truncate">{z.name}</div>
                            <div className="text-[11px] text-red-300/80 truncate">{z.reason}</div>
                          </div>
                          {userRole === 'CHAIRMAN' && (
                            <button
                              type="button"
                              onClick={() => removeBlockedZone(z.id)}
                              className="min-h-[38px] min-w-[38px] rounded-lg bg-red-900/60 text-red-200 flex items-center justify-center shrink-0"
                              title="Clear Blockade"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsSpecsModalOpen(true)}
                      className="min-h-[42px] px-3 py-2 bg-slate-900 border border-slate-800 text-slate-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Cpu className="w-4 h-4 text-blue-400" />
                      <span>Routing Specs</span>
                    </button>
                    {userRole !== 'TEACHER' && (
                      <button
                        type="button"
                        onClick={() => {
                          loadModelCampusPreset();
                          soundEngine.playConfirm();
                        }}
                        className="min-h-[42px] px-3 py-2 bg-slate-900 border border-slate-800 text-slate-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <Sparkles className="w-4 h-4 text-amber-400" />
                        <span>Model Campus</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ===================================================================
          DESKTOP (>= lg): PRESERVED FULL EVACUATION WORKBENCH
          =================================================================== */}
      <div className="hidden lg:block space-y-6">
      {/* Top Banner: Evacuation Management & Protocol Control */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight">AUTOMATIC EVACUATION ROUTE FINDER</h1>
            <span className="text-xs bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded font-mono font-bold flex items-center gap-1 shrink-0">
              <Sparkles className="w-3 h-3 text-amber-400" />
              <span>A* Pathfinding Active</span>
            </span>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
            {userRole === 'TEACHER'
              ? 'View-only evacuation map showing the active Exit Gate or Assembly Point, walking route, hazard alerts, and turn-by-turn guidance assigned by your School Chairman.'
              : 'Select any Exit Gate or Assembly Point to automatically compute the safest walking route along physical campus walkways, with real-time hazard avoidance, directional chevrons, and alternative paths.'}
          </p>
        </div>

        {/* Drill / Siren / Export PDF Actions */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {userRole !== 'TEACHER' && (
            <button
              onClick={() => {
                loadModelCampusPreset();
                soundEngine.playConfirm();
              }}
              className="px-2.5 py-1.5 rounded-md text-[11px] font-bold transition-all bg-blue-600 text-white shadow-sm"
              title="Standard School Campus Cadastre"
            >
              Model School Campus
            </button>
          )}

          <button
            onClick={() => setIsSpecsModalOpen(true)}
            className="px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all bg-slate-800 hover:bg-slate-750 text-slate-300 border border-slate-700 active:scale-95"
            title="Inspect Routing Engine & Map Data Specification"
          >
            <Cpu className="w-3.5 h-3.5 text-blue-400" />
            <span className="hidden sm:inline">Engine Specs</span>
          </button>

          <button
            onClick={() => setIsReportModalOpen(true)}
            className="px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-600/30 active:scale-95 cursor-pointer"
            title="Export printable PDF report of current exit gates and assembly points status"
          >
            <FileDown className="w-4 h-4" />
            <span>Export Status PDF</span>
          </button>
        </div>
      </div>

      {/* TWO LARGE COMMAND BUTTONS: RED (EXIT) & GREEN (ASSEMBLY) - Locked Read-Only for Teachers */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
        {/* RED BUTTON: EXIT */}
        <button
          disabled={userRole === 'TEACHER'}
          onClick={() => handleSelectTargetType('EXIT')}
          className={`p-4 sm:p-6 rounded-2xl border-2 transition-all flex items-center justify-between gap-3 shadow-2xl relative overflow-hidden group ${
            userRole === 'TEACHER' ? 'cursor-default' : 'cursor-pointer'
          } ${
            evacuationTargetType === 'EXIT'
              ? 'bg-gradient-to-r from-red-950 via-red-900 to-rose-900 border-red-500 text-white shadow-red-900/40 ring-2 ring-red-500/50'
              : `bg-slate-900 border-slate-800 text-slate-300 ${
                  userRole === 'TEACHER' ? 'opacity-60' : 'hover:border-red-700/60 hover:bg-slate-850'
                }`
          }`}
        >
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <div
              className={`w-11 h-11 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0 shadow-lg ${
                evacuationTargetType === 'EXIT'
                  ? 'bg-red-600 text-white shadow-red-600/50'
                  : 'bg-red-950/60 text-red-400 border border-red-800'
              }`}
            >
              <DoorOpen className="w-6 h-6 sm:w-8 sm:h-8" />
            </div>
            <div className="text-left min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="text-base sm:text-xl font-black tracking-tight text-white">RED BUTTON: EXIT</span>
                {evacuationTargetType === 'EXIT' && (
                  <span className="text-[10px] bg-red-500 text-white px-2 py-0.5 rounded-full font-bold uppercase tracking-wider animate-pulse">
                    {userRole === 'TEACHER' ? 'Assigned by Chairman' : 'Active Mode'}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 mt-1">
                {userRole === 'TEACHER'
                  ? 'View-only mode: Chairman controls Exit Gate selection and switching.'
                  : 'Calculate automatic walking routes to exterior egress gates for perimeter release.'}
              </p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="text-lg sm:text-2xl font-black text-white font-mono">{exitGates.length}</span>
            <div className="text-[9px] sm:text-[10px] text-slate-400 uppercase font-mono">Gates</div>
          </div>
        </button>

        {/* GREEN BUTTON: ASSEMBLY */}
        <button
          disabled={userRole === 'TEACHER'}
          onClick={() => handleSelectTargetType('ASSEMBLY')}
          className={`p-4 sm:p-6 rounded-2xl border-2 transition-all flex items-center justify-between gap-3 shadow-2xl relative overflow-hidden group ${
            userRole === 'TEACHER' ? 'cursor-default' : 'cursor-pointer'
          } ${
            evacuationTargetType === 'ASSEMBLY'
              ? 'bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-900 border-emerald-500 text-white shadow-emerald-900/40 ring-2 ring-emerald-500/50'
              : `bg-slate-900 border-slate-800 text-slate-300 ${
                  userRole === 'TEACHER' ? 'opacity-60' : 'hover:border-emerald-700/60 hover:bg-slate-850'
                }`
          }`}
        >
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <div
              className={`w-11 h-11 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0 shadow-lg ${
                evacuationTargetType === 'ASSEMBLY'
                  ? 'bg-emerald-600 text-white shadow-emerald-600/50'
                  : 'bg-emerald-950/60 text-emerald-400 border border-emerald-800'
              }`}
            >
              <MapPin className="w-6 h-6 sm:w-8 sm:h-8" />
            </div>
            <div className="text-left min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="text-base sm:text-xl font-black tracking-tight text-white">GREEN BUTTON: ASSEMBLY</span>
                {evacuationTargetType === 'ASSEMBLY' && (
                  <span className="text-[10px] bg-emerald-500 text-white px-2 py-0.5 rounded-full font-bold uppercase tracking-wider animate-pulse">
                    {userRole === 'TEACHER' ? 'Assigned by Chairman' : 'Active Mode'}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 mt-1">
                {userRole === 'TEACHER'
                  ? 'View-only mode: Chairman controls Assembly Point selection and switching.'
                  : 'Direct cohorts to designated central open fields, away from structural fall hazards.'}
              </p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="text-lg sm:text-2xl font-black text-white font-mono">{assemblyPoints.length}</span>
            <div className="text-[9px] sm:text-[10px] text-slate-400 uppercase font-mono">Zones</div>
          </div>
        </button>
      </div>

      {/* Starting Location Quick Switcher Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <LocateFixed className="w-4 h-4 text-blue-400 shrink-0" />
          <span className="font-bold text-white">Your Starting Location (Origin):</span>
          <span className="font-mono text-blue-300 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/30 truncate max-w-full">
            {customOrigin.name}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setIsSettingMyLocation((prev) => !prev)}
            className={`px-3 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-all border ${
              isSettingMyLocation
                ? 'bg-amber-500 text-slate-950 border-amber-400 animate-pulse shadow-sm'
                : 'bg-blue-600 hover:bg-blue-500 text-white border-blue-400 shadow-sm'
            }`}
            title="Click anywhere on the map to set your current starting location"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span>{isSettingMyLocation ? 'Click Map Now...' : 'Set My Location Here'}</span>
          </button>

          <span className="text-slate-400 text-[11px] mx-1 hidden sm:inline">Presets:</span>
          {originPresets.map((preset) => (
            <button
              key={preset.name}
              onClick={() => {
                setCustomOrigin(preset);
                setIsSettingMyLocation(false);
                speakInstruction(`Starting location switched to ${preset.name}. Recalculating routes.`);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all border ${
                customOrigin.name === preset.name
                  ? 'bg-blue-600 text-white border-blue-400 shadow-sm'
                  : 'bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-800'
              }`}
            >
              {preset.name.split('(')[0]}
            </button>
          ))}
        </div>
      </div>

      {/* Disaster Mode Selection Strip */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-400" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">
              Disaster Protocol Scenario:
            </span>
            <span className="text-xs text-slate-400 hidden sm:inline">
              (Adjusts safety routing priorities & instructions)
            </span>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            Selected: <strong className="text-white">{activeDisasterType}</strong>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {disasterOptions.map((opt) => {
            const isSelected = activeDisasterType === opt.type;
            const Icon = opt.icon;

            return (
              <button
                key={opt.type}
                disabled={userRole === 'TEACHER'}
                onClick={() => {
                  if (userRole === 'TEACHER') return;
                  setActiveDisasterType(opt.type);
                }}
                className={`p-3 rounded-lg border text-left transition-all ${
                  userRole === 'TEACHER' ? 'cursor-default' : ''
                } ${
                  isSelected
                    ? 'bg-slate-800 border-blue-500 text-white shadow-md'
                    : `bg-slate-950/60 border-slate-800 text-slate-400 ${userRole === 'TEACHER' ? 'opacity-65' : opt.color}`
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <Icon className={`w-4 h-4 ${isSelected ? 'text-blue-400' : 'text-slate-400'}`} />
                  <span className="text-xs font-bold text-white">{opt.label}</span>
                </div>
                <p className="text-[10px] text-slate-400 line-clamp-1">{opt.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Grid: Interactive Map + Destination & Route Intelligence */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Map Viewport with Animated Route Line */}
        <div className="lg:col-span-8 space-y-4">
          <InteractiveCampusMap
            imageSrc={satelliteMapImage}
            markers={markers}
            blockedZones={blockedZones}
            selectedMarkerId={destinationMarker?.id}
            onMarkerSelect={
              userRole === 'TEACHER'
                ? undefined
                : (m) => {
                    setSelectedMarkerId(m.id);
                    setEvacuationTargetType(m.type === 'EXIT_GATE' ? 'EXIT' : 'ASSEMBLY');
                  }
            }
            highlightRouteToMarkerId={destinationMarker?.id}
            evacuationMode={evacuationTargetType}
            activeDisaster={activeDisasterType}
            customOrigin={customOrigin}
            isSetOriginActive={isSettingMyLocation}
            onSetCustomOrigin={(orig) => {
              setCustomOrigin(orig);
              setIsSettingMyLocation(false);
            }}
            onSpeakRoute={speakInstruction}
            isAddBlockedActive={userRole === 'CHAIRMAN' && isMarkingHazard}
            onMapClick={userRole === 'TEACHER' ? undefined : handleMapClickForHazard}
            heightClass="h-[360px] sm:h-[460px] lg:h-[560px]"
          />

          {/* Hazard Marking Bar (Chairman only) */}
          {userRole === 'CHAIRMAN' && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                <AlertOctagon className="w-4 h-4 text-red-400" />
                <span className="font-bold text-white">Hazard Avoidance:</span>
                <span className="text-slate-400 hidden sm:inline">
                  Mark simulated structural or fire hazards to block unsafe corridors.
                </span>
              </div>

              <div className="flex items-center gap-2">
                {isMarkingHazard ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-amber-300 font-bold animate-pulse">
                      Click location on map...
                    </span>
                    <button
                      onClick={() => setIsMarkingHazard(false)}
                      className="px-2.5 py-1 bg-slate-800 text-slate-300 hover:text-white rounded text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setIsMarkingHazard(true)}
                    className="px-3 py-1.5 bg-red-950/80 hover:bg-red-900 border border-red-700 text-red-200 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Mark Blocked / Unsafe Area</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Blocked Zones Active List */}
          {blockedZones.length > 0 && (
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-3 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-red-400 uppercase tracking-wider flex items-center gap-1">
                <AlertOctagon className="w-3 h-3" />
                Active Blockades ({blockedZones.length}):
              </span>
              {blockedZones.map((z) => (
                <div
                  key={z.id}
                  className="bg-red-950/80 border border-red-800 text-red-200 text-xs px-2.5 py-1 rounded-lg flex items-center gap-2"
                >
                  <span className="font-semibold">{z.name}</span>
                  <span className="text-[10px] text-red-400">({z.reason})</span>
                  {userRole === 'CHAIRMAN' && (
                    <button
                      onClick={() => removeBlockedZone(z.id)}
                      className="text-red-400 hover:text-white ml-1"
                      title="Clear Blockage"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Destination Selector & Route Intelligence Card */}
        <div className="lg:col-span-4 space-y-5">
          {/* Destination Selector Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
              <div className="flex items-center gap-2">
                <Navigation className="w-4 h-4 text-blue-400" />
                <h3 className="text-sm font-bold text-white uppercase">
                  {userRole === 'TEACHER'
                    ? evacuationTargetType === 'EXIT'
                      ? 'ASSIGNED EXIT GATES (VIEW ONLY)'
                      : 'ASSIGNED ASSEMBLY POINTS (VIEW ONLY)'
                    : evacuationTargetType === 'EXIT'
                    ? 'SELECT EXIT GATE'
                    : 'SELECT ASSEMBLY POINT'}
                </h3>
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                {userRole === 'TEACHER' ? 'Read-Only' : `${activeMarkerList.length} Options`}
              </span>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {activeMarkerList.map((marker) => {
                const isSelected = destinationMarker?.id === marker.id;

                return (
                  <button
                    key={marker.id}
                    disabled={userRole === 'TEACHER'}
                    onClick={() => {
                      if (userRole === 'TEACHER') return;
                      setSelectedMarkerId(marker.id);
                      setSelectedRouteType('RECOMMENDED');
                      speakInstruction(`Route updated to ${marker.name}`);
                    }}
                    className={`w-full p-3 rounded-lg border text-left transition-all flex items-start justify-between gap-2 ${
                      userRole === 'TEACHER' ? 'cursor-default' : 'cursor-pointer'
                    } ${
                      isSelected
                        ? evacuationTargetType === 'EXIT'
                          ? 'bg-red-950/80 border-red-500 shadow-md ring-1 ring-red-500/40 text-white'
                          : 'bg-emerald-950/80 border-emerald-500 shadow-md ring-1 ring-emerald-500/40 text-white'
                        : `bg-slate-950/60 border-slate-800 ${
                            userRole === 'TEACHER' ? 'opacity-70' : 'hover:border-slate-700'
                          } text-slate-300`
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            evacuationTargetType === 'EXIT' ? 'bg-red-500' : 'bg-emerald-500'
                          }`}
                        />
                        <span className="text-xs font-bold">{marker.name}</span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">{marker.details}</p>
                      <div className="text-[10px] text-slate-500 mt-1 font-mono">
                        Safe Capacity: {marker.capacity || 1000} persons
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                          marker.status === 'OPEN'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {marker.status}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tactical Route Information Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <RouteIcon className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-bold text-white uppercase tracking-wider">
                  Automatic Route Intelligence
                </span>
              </div>
              <span className="text-[10px] font-mono bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded border border-blue-500/30">
                Topological Graph v3.2
              </span>
            </div>

            {/* If all routes to destination are blocked */}
            {routeFinderResult?.status === 'ALL_BLOCKED' ? (
              <div className="p-3.5 bg-red-950/80 border border-red-500 rounded-xl space-y-2 text-white">
                <div className="flex items-center gap-2 font-black text-xs text-red-300 uppercase">
                  <AlertOctagon className="w-4 h-4 text-red-400" />
                  <span>Pathways Blocked</span>
                </div>
                <p className="text-xs text-red-200 leading-relaxed">
                  {routeFinderResult.warningMessage}
                </p>
                {routeFinderResult.safeDestinations.length > 0 && userRole !== 'TEACHER' && (
                  <button
                    onClick={() => setSelectedMarkerId(routeFinderResult.safeDestinations[0].id)}
                    className="w-full mt-2 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 shadow-md"
                  >
                    <span>Switch to Safe Destination: {routeFinderResult.safeDestinations[0].name.slice(0, 20)}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ) : activeRoute ? (
              <div className="space-y-3">
                {/* Route Mode Switcher (Recommended vs Alternative) */}
                {routeFinderResult?.alternativeRoutes && routeFinderResult.alternativeRoutes.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950 rounded-xl border border-slate-800">
                    <button
                      onClick={() => setSelectedRouteType('RECOMMENDED')}
                      className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all text-center ${
                        selectedRouteType === 'RECOMMENDED'
                          ? 'bg-blue-600 text-white shadow-md'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Recommended ({routeFinderResult.recommendedRoute?.totalDistanceMeters}m)
                    </button>
                    <button
                      onClick={() => setSelectedRouteType('ALTERNATIVE')}
                      className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all text-center ${
                        selectedRouteType === 'ALTERNATIVE'
                          ? 'bg-cyan-600 text-white shadow-md'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Alternative (+{routeFinderResult.alternativeRoutes[0].totalDistanceMeters - (routeFinderResult.recommendedRoute?.totalDistanceMeters || 0)}m)
                    </button>
                  </div>
                )}

                {/* Key Metrics */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800 text-center">
                    <div className="text-[10px] text-slate-400 uppercase font-mono">Actual Walk Distance</div>
                    <div className="text-base font-black text-emerald-400 font-mono">
                      {activeRoute.totalDistanceMeters} meters
                    </div>
                  </div>

                  <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800 text-center">
                    <div className="text-[10px] text-slate-400 uppercase font-mono">Estimated Walk Time</div>
                    <div className="text-base font-black text-white font-mono">
                      {estMins > 0 ? `${estMins}m ${estSecs}s` : `${estSecs}s`}
                    </div>
                  </div>
                </div>

                {/* Route Status Strip */}
                <div className="space-y-2 text-xs">
                  <div className="flex flex-wrap justify-between items-center gap-2 py-1 border-b border-slate-800/60">
                    <span className="text-slate-400">Origin Starting Point:</span>
                    <span className="font-semibold text-white truncate max-w-full sm:max-w-[190px]">{customOrigin.name}</span>
                  </div>
                  <div className="flex flex-wrap justify-between items-center gap-2 py-1 border-b border-slate-800/60">
                    <span className="text-slate-400">Target Destination:</span>
                    <span
                      className={`font-bold ${
                        evacuationTargetType === 'EXIT' ? 'text-red-400' : 'text-emerald-400'
                      }`}
                    >
                      {destinationMarker?.name || 'Selected Waypoint'}
                    </span>
                  </div>
                  <div className="flex flex-wrap justify-between items-center gap-2 py-1 border-b border-slate-800/60">
                    <span className="text-slate-400">Obstacle Avoidance:</span>
                    <span className="flex items-center gap-1 text-emerald-400 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {activeRoute.hazardAvoidedCount > 0
                        ? `Avoided ${activeRoute.hazardAvoidedCount} Hazard Zones`
                        : 'Clear Walkway Path'}
                    </span>
                  </div>
                  <div className="flex flex-wrap justify-between items-center gap-2 py-1">
                    <span className="text-slate-400">Directional Flow:</span>
                    <span className="text-blue-300 font-medium">Follow Green/Red Chevron Arrows</span>
                  </div>
                </div>

                {/* Step-by-Step Waypoint Guidance */}
                <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                  <div className="text-[11px] font-bold text-amber-400 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Footprints className="w-3.5 h-3.5" />
                      <span>Physical Pathway Steps ({activeRoute.segments.length})</span>
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">True Cadastre Nodes</span>
                  </div>

                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    {activeRoute.segments.map((seg, idx) => (
                      <div
                        key={idx}
                        className="text-[11px] p-1.5 rounded bg-slate-900 border border-slate-800/80 flex items-start justify-between gap-2"
                      >
                        <div className="leading-tight">
                          <span className="font-bold text-slate-200">
                            {idx + 1}. {seg.to.name.slice(0, 24)}
                          </span>
                          <div className="text-[10px] text-slate-400">{seg.pathwayName}</div>
                        </div>
                        <span className="font-mono text-emerald-400 font-bold shrink-0">{seg.distanceMeters}m</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            {/* Safety Information Box */}
            <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-1.5">
              <div className="text-[11px] font-bold text-amber-400 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5" />
                <span>Standard Evacuation Protocol</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                1. Walk in single file along the right edge of pathways.
                <br />
                2. Do NOT run or push peers on staircases.
                <br />
                3. Leave heavy backpacks inside the classroom; take only personal emergency ID cards.
              </p>
            </div>
          </div>

          {/* Verification Disclaimer */}
          <div className="p-3 bg-blue-500/10 border border-blue-500/30 rounded-xl text-[11px] text-blue-200/90 leading-tight flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
            <div>
              <strong>Cadastral Verification:</strong> All routes calculated by SURAKSHA's topological engine follow genuine ground corridors and pedestrian ways. Straight line approximations are rejected.
            </div>
          </div>
        </div>
      </div>
      </div>

      {/* Printable Evacuation Status PDF Report Modal */}
      <EvacuationReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        markers={markers}
        blockedZones={blockedZones}
        emergencyStatus={emergencyStatus}
        activeDisaster={activeDisasterType}
        originName={customOrigin.name}
      />

      {/* Routing Engine & Map Data Specification Modal */}
      <RoutingSpecsModal
        isOpen={isSpecsModalOpen}
        onClose={() => setIsSpecsModalOpen(false)}
      />
    </div>
  );
};
