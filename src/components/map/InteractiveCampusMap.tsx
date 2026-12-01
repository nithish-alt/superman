/**
 * SURAKSHA Interactive Campus Map Component
 * Powered by Topological Pathway Graph & Automatic A* Evacuation Route Finder
 */

import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  CampusMarker,
  BlockedZone,
  StudentRecord,
  TeacherRecord,
} from '../../types';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  RotateCcw,
  Compass,
  AlertOctagon,
  DoorOpen,
  MapPin,
  Volume2,
  Navigation,
  Clock,
  LocateFixed,
  Route as RouteIcon,
  HelpCircle,
  X,
  Check,
  ChevronRight,
  ShieldCheck,
  ListOrdered,
  Sparkles,
  Info,
  Footprints,
  Cpu,
  Radio,
  Activity,
  Trash2,
  SlidersHorizontal,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEngine';
import {
  findEvacuationRoutes,
  CAMPUS_WAYPOINT_NODES,
  CAMPUS_PATHWAY_EDGES,
  EvacuationRoute,
} from '../../utils/evacuationRouting';
import { RoutingSpecsModal } from '../evacuation/RoutingSpecsModal';

interface InteractiveCampusMapProps {
  imageSrc: string;
  markers?: CampusMarker[];
  blockedZones?: BlockedZone[];
  students?: StudentRecord[];
  teachers?: TeacherRecord[];
  selectedMarkerId?: string | null;
  onMarkerSelect?: (marker: CampusMarker) => void;
  onMapClick?: (coords: { x: number; y: number }) => void;
  isAddMarkerActive?: boolean;
  isAddBlockedActive?: boolean;
  isSetOriginActive?: boolean;
  highlightRouteToMarkerId?: string | null;
  evacuationMode?: 'EXIT' | 'ASSEMBLY' | null;
  activeDisaster?: 'Flood' | 'Earthquake' | 'Cyclone' | 'Fire' | 'General';
  customOrigin?: { x: number; y: number; name: string };
  onSetCustomOrigin?: (origin: { x: number; y: number; name: string }) => void;
  showStudents?: boolean;
  showTeachers?: boolean;
  showBlockedZones?: boolean;
  heightClass?: string;
  onSpeakRoute?: (text: string) => void;
  onDoubleTapPlacePoint?: (type: 'EXIT_GATE' | 'ASSEMBLY_POINT', coords: { x: number; y: number }) => void;
  hideInternalMobileRouteHud?: boolean;
  mobileCompactControls?: boolean;
}

export const InteractiveCampusMap: React.FC<InteractiveCampusMapProps> = ({
  imageSrc,
  markers = [],
  blockedZones = [],
  students = [],
  teachers = [],
  selectedMarkerId = null,
  onMarkerSelect,
  onMapClick,
  isAddMarkerActive = false,
  isAddBlockedActive = false,
  isSetOriginActive = false,
  highlightRouteToMarkerId = null,
  evacuationMode = null,
  activeDisaster = 'General',
  customOrigin = { x: 48, y: 28, name: 'Main Academic Block (Room 102)' },
  onSetCustomOrigin,
  showStudents = false,
  showTeachers = false,
  showBlockedZones = true,
  heightClass = 'h-[520px]',
  onSpeakRoute,
  onDoubleTapPlacePoint,
  hideInternalMobileRouteHud = false,
  mobileCompactControls = false,
}) => {
  const {
    addMarker,
    setSelectedMarkerId,
    setEvacuationTargetType,
    setCustomOrigin: setAppCustomOrigin,
    speakInstruction,
    userRole,
    loadKingstonCampusPreset,
    loadModelCampusPreset,
    deleteCustomPhoto,
    isCustomPhotoUploaded,
  } = useApp();
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Google Maps walking navigation presentation states
  const [showAnnotatedBlueprint, setShowAnnotatedBlueprint] = useState<boolean>(false);
  const [routeStyleMode, setRouteStyleMode] = useState<'GOOGLE_MAPS_DOTS' | 'VECTOR_LINE'>('GOOGLE_MAPS_DOTS');
  const [showRadarSweep, setShowRadarSweep] = useState<boolean>(false);

  // Routing UI states
  const [activeRouteType, setActiveRouteType] = useState<'RECOMMENDED' | 'ALTERNATIVE'>('RECOMMENDED');
  const [showTurnByTurn, setShowTurnByTurn] = useState<boolean>(false);
  const [showSpecsModal, setShowSpecsModal] = useState<boolean>(false);
  const [showMobileControlsMenu, setShowMobileControlsMenu] = useState<boolean>(false);

  // Chairman's Click-to-Save Marker Modal / Popover
  const [chairmanClickMenu, setChairmanClickMenu] = useState<{ x: number; y: number } | null>(null);
  const [newPointType, setNewPointType] = useState<'EXIT_GATE' | 'ASSEMBLY_POINT'>('EXIT_GATE');
  const [newPointName, setNewPointName] = useState<string>('');
  const [newPointCapacity, setNewPointCapacity] = useState<number>(1500);

  // Double-tap/click popup state
  const [doubleTapMenu, setDoubleTapMenu] = useState<{ x: number; y: number } | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number }>({ time: 0, x: 0, y: 0 });

  // Student/Teacher Click "Set My Location" Popover
  const [userLocationMenu, setUserLocationMenu] = useState<{ x: number; y: number } | null>(null);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string | null>(null);

  // Touch pan & pinch-zoom tracking refs
  const touchPanRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originPanX: number;
    originPanY: number;
    moved: boolean;
  }>({ active: false, startX: 0, startY: 0, originPanX: 0, originPanY: 0, moved: false });
  const pinchRef = useRef<{ active: boolean; initialDist: number; initialZoom: number }>({
    active: false,
    initialDist: 0,
    initialZoom: 1,
  });

  // Target Destination Marker
  const targetMarker =
    markers.find((m) => m.id === (highlightRouteToMarkerId || selectedMarkerId)) ||
    (markers.length > 0 ? markers[0] : null);

  const origin = customOrigin;

  // Real Topological Automatic Route Finder Calculation
  const routingResult = useMemo(() => {
    if (!targetMarker) return null;
    return findEvacuationRoutes(origin, targetMarker, markers, blockedZones);
  }, [origin, targetMarker, markers, blockedZones]);

  // Active Selected Route
  const activeRoute: EvacuationRoute | null = useMemo(() => {
    if (!routingResult) return null;
    if (activeRouteType === 'ALTERNATIVE' && routingResult.alternativeRoutes.length > 0) {
      return routingResult.alternativeRoutes[0];
    }
    return routingResult.recommendedRoute;
  }, [routingResult, activeRouteType]);

  // Node Map for fast coordinate lookup
  const nodeMap = useMemo(() => {
    return new Map(CAMPUS_WAYPOINT_NODES.map((n) => [n.id, n]));
  }, []);

  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (userRole === 'TEACHER') return;
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const xPct = Math.max(0, Math.min(100, (clickX / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, (clickY / rect.height) * 100));

    setDoubleTapMenu({
      x: Number(xPct.toFixed(1)),
      y: Number(yPct.toFixed(1)),
    });
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchRef.current = {
        active: true,
        initialDist: Math.hypot(dx, dy) || 1,
        initialZoom: zoom,
      };
      touchPanRef.current.active = false;
      return;
    }
    if (e.touches.length === 1 && !isAddMarkerActive && !isAddBlockedActive && !isSetOriginActive) {
      const t = e.touches[0];
      touchPanRef.current = {
        active: true,
        startX: t.clientX,
        startY: t.clientY,
        originPanX: pan.x,
        originPanY: pan.y,
        moved: false,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchRef.current.active) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const currentDist = Math.hypot(dx, dy);
      const scaleFactor = currentDist / pinchRef.current.initialDist;
      const nextZoom = Math.max(0.75, Math.min(3.0, Number((pinchRef.current.initialZoom * scaleFactor).toFixed(2))));
      setZoom(nextZoom);
      return;
    }
    if (e.touches.length === 1 && touchPanRef.current.active) {
      const t = e.touches[0];
      const deltaX = t.clientX - touchPanRef.current.startX;
      const deltaY = t.clientY - touchPanRef.current.startY;
      if (Math.hypot(deltaX, deltaY) > 6) {
        touchPanRef.current.moved = true;
      }
      if (touchPanRef.current.moved) {
        const nextX = touchPanRef.current.originPanX + deltaX;
        const nextY = touchPanRef.current.originPanY + deltaY;
        if (mobileCompactControls && containerRef.current) {
          const rect = containerRef.current.getBoundingClientRect();
          const maxPanX = Math.max(48, ((zoom - 1) * rect.width) / 2 + 48);
          const maxPanY = Math.max(48, ((zoom - 1) * rect.height) / 2 + 48);
          setPan({
            x: Math.max(-maxPanX, Math.min(maxPanX, nextX)),
            y: Math.max(-maxPanY, Math.min(maxPanY, nextY)),
          });
        } else {
          setPan({
            x: nextX,
            y: nextY,
          });
        }
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (pinchRef.current.active) {
      if (e.touches.length < 2) {
        pinchRef.current.active = false;
      }
      return;
    }
    const wasMoved = touchPanRef.current.moved;
    touchPanRef.current.active = false;
    touchPanRef.current.moved = false;
    if (wasMoved || userRole === 'TEACHER') return;

    const now = Date.now();
    const touch = e.changedTouches[0];
    if (!touch) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = touch.clientX - rect.left;
    const y = touch.clientY - rect.top;

    const delta = now - lastTapRef.current.time;
    const dist = Math.hypot(x - lastTapRef.current.x, y - lastTapRef.current.y);

    if (delta > 40 && delta < 350 && dist < 35) {
      const xPct = Math.max(0, Math.min(100, (x / rect.width) * 100));
      const yPct = Math.max(0, Math.min(100, (y / rect.height) * 100));
      setDoubleTapMenu({
        x: Number(xPct.toFixed(1)),
        y: Number(yPct.toFixed(1)),
      });
      lastTapRef.current = { time: 0, x: 0, y: 0 };
    } else {
      lastTapRef.current = { time: now, x, y };
    }
  };

  const handleChoosePointFromDoubleTap = (
    type: 'EXIT_GATE' | 'ASSEMBLY_POINT',
    coords: { x: number; y: number }
  ) => {
    const isExit = type === 'EXIT_GATE';
    const existingCount = markers.filter((m) => m.type === type).length;
    const name = isExit
      ? `Exit Gate ${existingCount + 1}`
      : `Assembly Point ${String.fromCharCode(65 + existingCount)}`;
    const created = addMarker({
      type,
      name,
      x: coords.x,
      y: coords.y,
      capacity: isExit ? 1200 : 2500,
      status: 'OPEN',
      gateCode: isExit ? `EG-0${existingCount + 1}` : `AP-${String.fromCharCode(65 + existingCount)}`,
      details: isExit ? 'Designated perimeter exit point' : 'Safe open ground muster area',
    });

    setSelectedMarkerId(created.id);
    setEvacuationTargetType(isExit ? 'EXIT' : 'ASSEMBLY');
    if (onMarkerSelect) {
      onMarkerSelect(created);
    }
    if (onDoubleTapPlacePoint) {
      onDoubleTapPlacePoint(type, coords);
    }
    soundEngine.playSuccessChord();
    speakInstruction(`New ${isExit ? 'Exit Point' : 'Assemble Point'} pinned at ${name}. Automatic walking route displayed.`);
    setDoubleTapMenu(null);
  };

  // Chairman single-click on map to mark Exit Gate or Assembly Point
  const handleSaveChairmanPoint = (overrideType?: 'EXIT_GATE' | 'ASSEMBLY_POINT') => {
    if (!chairmanClickMenu) return;
    const effectiveType = overrideType || newPointType;
    const isExit = effectiveType === 'EXIT_GATE';
    const existingCount = markers.filter((m) => m.type === effectiveType).length;
    const defaultName = isExit
      ? `Exit Gate ${existingCount + 1}`
      : `Assembly Point ${String.fromCharCode(65 + existingCount)}`;
    const finalName = (!overrideType && newPointName.trim()) ? newPointName.trim() : defaultName;

    const created = addMarker({
      type: effectiveType,
      name: finalName,
      x: chairmanClickMenu.x,
      y: chairmanClickMenu.y,
      capacity: newPointCapacity,
      status: 'OPEN',
      gateCode: isExit ? `EG-0${existingCount + 1}` : `AP-${String.fromCharCode(65 + existingCount)}`,
      details: isExit ? 'Designated perimeter egress portal' : 'Safe open ground assembly staging area',
    });

    setSelectedMarkerId(created.id);
    setEvacuationTargetType(isExit ? 'EXIT' : 'ASSEMBLY');
    if (onMarkerSelect) {
      onMarkerSelect(created);
    }
    soundEngine.playSuccessChord();
    speakInstruction(`Location saved. New ${isExit ? 'Exit Gate' : 'Assembly Point'} ${finalName} is active. Walking route displayed.`);
    setChairmanClickMenu(null);
  };

  // Zoom limits
  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 0.25, 3.0));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 0.25, 0.75));
  const handleReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!isFullscreen) {
      setIsFullscreen(true);
      if (!document.fullscreenElement) {
        containerRef.current.requestFullscreen().catch(() => {
          // Fallback fixed full-viewport mode remains active inside sandboxed iframes
        });
      }
    } else {
      setIsFullscreen(false);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    }
  };

  useEffect(() => {
    const handleFsChange = () => {
      if (document.fullscreenElement) {
        setIsFullscreen(true);
      } else {
        setIsFullscreen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button === 0 && !isAddMarkerActive && !isAddBlockedActive && !isSetOriginActive) {
      setIsDragging(true);
      setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging) {
      setPan({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleMapSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const xPct = Math.max(0, Math.min(100, (clickX / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, (clickY / rect.height) * 100));

    const coords = {
      x: Number(xPct.toFixed(1)),
      y: Number(yPct.toFixed(1)),
    };

    if (isSetOriginActive) {
      const originPayload = {
        x: coords.x,
        y: coords.y,
        name: `My Location (${coords.x}%, ${coords.y}%)`,
      };
      if (onSetCustomOrigin) {
        onSetCustomOrigin(originPayload);
      } else {
        setAppCustomOrigin(originPayload);
      }
      soundEngine.playSuccessChord();
      speakInstruction('Starting location updated. Recalculating walking route.');
      return;
    }

    // Teachers clicking anywhere on map: Allow "Set My Starting Location Here" only (cannot edit Exit/Assembly points)
    if (userRole === 'TEACHER' || userRole === 'STUDENT') {
      setUserLocationMenu(coords);
      return;
    }

    if (isAddBlockedActive) {
      onMapClick?.(coords);
      return;
    }

    // Chairman clicks anywhere on map: Show two options: 1. Exit Gate 2. Assembly Point
    if (userRole === 'CHAIRMAN' || isAddMarkerActive) {
      setChairmanClickMenu(coords);
      const isExit = newPointType === 'EXIT_GATE';
      const existingCount = markers.filter((m) => m.type === newPointType).length;
      setNewPointName(
        isExit
          ? `Exit Gate ${existingCount + 1}`
          : `Assembly Point ${String.fromCharCode(65 + existingCount)}`
      );
      return;
    }

    if (onMapClick) {
      onMapClick(coords);
    }
  };

  // Convert waypoints array into smooth SVG path
  const makeSvgPath = (pts: Array<{ x: number; y: number }>) => {
    if (!pts || pts.length < 2) return '';
    return pts.reduce((acc, p, idx) => (idx === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`), '');
  };

  // Render directional chevrons along path segments
  const renderDirectionalChevrons = (pts: Array<{ x: number; y: number }>, color: string) => {
    if (!pts || pts.length < 2) return null;
    const chevrons: React.ReactNode[] = [];

    for (let i = 0; i < pts.length - 1; i++) {
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const dx = (p2.x - p1.x) * 1.15;
      const dy = p2.y - p1.y;
      const len = Math.sqrt(dx * dx + dy * dy);
      if (len < 1.0) continue;

      const angle = (Math.atan2(p2.y - p1.y, (p2.x - p1.x) * 1.15) * 180) / Math.PI;

      // Place arrow at 50% along segment
      const midX = p1.x + (p2.x - p1.x) * 0.5;
      const midY = p1.y + (p2.y - p1.y) * 0.5;

      chevrons.push(
        <g key={`chev-${i}`} transform={`translate(${midX}, ${midY}) rotate(${angle})`}>
          <polygon
            points="-1.2,-1.3 1.8,0 -1.2,1.3"
            fill={color}
            stroke="#020617"
            strokeWidth="0.4"
            className="animate-pulse"
          />
        </g>
      );

      // If segment is long (> 16%), add a second arrow at 80%
      if (len > 16) {
        const midX2 = p1.x + (p2.x - p1.x) * 0.82;
        const midY2 = p1.y + (p2.y - p1.y) * 0.82;
        chevrons.push(
          <g key={`chev2-${i}`} transform={`translate(${midX2}, ${midY2}) rotate(${angle})`}>
            <polygon
              points="-1.2,-1.3 1.8,0 -1.2,1.3"
              fill={color}
              stroke="#020617"
              strokeWidth="0.4"
            />
          </g>
        );
      }
    }

    return chevrons;
  };

  const handleTriggerVoice = () => {
    if (!targetMarker || !activeRoute) return;
    const typeLabel = targetMarker.type === 'EXIT_GATE' ? 'Exit Gate' : 'Assembly Point';
    const msg = `Automatic route active. From ${origin.name}, proceed ${activeRoute.totalDistanceMeters} meters along highlighted pathway to ${typeLabel} ${targetMarker.name}. Estimated time: ${Math.round(activeRoute.estimatedSeconds / 60)} minutes. Follow directional arrows. Walk briskly, do not run.`;
    if (onSpeakRoute) {
      onSpeakRoute(msg);
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(msg));
    }
  };

  const distanceMeters = activeRoute?.totalDistanceMeters ?? 0;
  const estimatedSeconds = activeRoute?.estimatedSeconds ?? 0;
  const estimatedMins = Math.floor(estimatedSeconds / 60);
  const estimatedSecs = estimatedSeconds % 60;

  // Exact Google Maps walking badge positioning:
  // In Screenshot 1, the white walking badge floats right at the main corner turn (57.5, 52.0)
  const etaBadgePosition = useMemo(() => {
    if (!activeRoute || activeRoute.points.length === 0) return null;
    // Check if route passes near turn point (57.5, 52.0)
    const turnPoint = activeRoute.points.find(
      (p) => Math.abs(p.x - 57.5) < 3.5 && Math.abs(p.y - 52.0) < 3.5
    );
    if (turnPoint) {
      return { x: turnPoint.x, y: turnPoint.y };
    }
    // If not, find waypoint at ~45% distance along route
    const midIdx = Math.max(
      1,
      Math.min(activeRoute.points.length - 2, Math.floor(activeRoute.points.length * 0.45))
    );
    return activeRoute.points[midIdx] || activeRoute.points[0];
  }, [activeRoute]);

  return (
    <div
      ref={containerRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 w-full h-[100dvh] bg-slate-950 overflow-hidden select-none flex flex-col justify-between'
          : `relative w-full ${heightClass} bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 shadow-2xl select-none flex flex-col justify-between`
      }
    >
      {/* Mobile (< sm) Minimal Top-Left Context Pill + Vertical Top-Right Floating Controls */}
      <div
        className={`sm:hidden absolute ${
          mobileCompactControls ? 'top-2 left-2 right-12' : 'top-2.5 left-2.5 right-14'
        } z-20 flex items-center gap-1.5 pointer-events-none`}
      >
        <div
          className={`pointer-events-auto inline-flex items-center gap-1.5 bg-slate-900/90 backdrop-blur rounded-xl border border-slate-700/80 shadow-lg max-w-full ${
            mobileCompactControls ? 'px-2 py-1 text-[10px]' : 'px-2.5 py-1.5 text-[11px]'
          }`}
        >
          <Compass className={`${mobileCompactControls ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-rose-500 shrink-0`} />
          {isAddBlockedActive && userRole === 'CHAIRMAN' ? (
            <span className="font-bold text-rose-300 truncate">Tap Unsafe Zone</span>
          ) : isSetOriginActive ? (
            <span className="font-bold text-blue-300 truncate">Tap Your Location</span>
          ) : userRole === 'CHAIRMAN' ? (
            <span className="font-semibold text-amber-300 truncate">Tap Map to Pin</span>
          ) : (
            <span className="font-semibold text-slate-200 truncate">
              {targetMarker ? targetMarker.name : 'Campus Map'}
            </span>
          )}

          {isCustomPhotoUploaded && userRole === 'CHAIRMAN' && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playConfirm();
                deleteCustomPhoto();
              }}
              className="ml-1 flex items-center gap-1 px-2 py-0.5 bg-red-600 text-white rounded-md text-[10px] font-bold shrink-0"
              title="Delete custom photo"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Mobile (< sm) Floating Controls */}
      {mobileCompactControls ? (
        <div className="sm:hidden absolute top-2 right-2 z-25 flex flex-col items-end gap-1 pointer-events-auto">
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => {
                handleZoomIn();
                soundEngine.playTick(950);
              }}
              className="w-8 h-8 rounded-lg bg-slate-900/90 backdrop-blur border border-slate-700/80 text-white flex items-center justify-center shadow-lg active:scale-95"
              title="Zoom In"
              aria-label="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                handleZoomOut();
                soundEngine.playTick(750);
              }}
              className="w-8 h-8 rounded-lg bg-slate-900/90 backdrop-blur border border-slate-700/80 text-white flex items-center justify-center shadow-lg active:scale-95"
              title="Zoom Out"
              aria-label="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setShowMobileControlsMenu((prev) => !prev);
                soundEngine.playTick();
              }}
              className={`w-8 h-8 rounded-lg backdrop-blur border flex items-center justify-center shadow-lg active:scale-95 ${
                showMobileControlsMenu || showRadarSweep || isFullscreen
                  ? 'bg-blue-600 border-blue-400 text-white'
                  : 'bg-slate-900/90 border-slate-700/80 text-slate-200'
              }`}
              title="More Map Controls"
              aria-label="More Map Controls"
              aria-expanded={showMobileControlsMenu}
            >
              {showMobileControlsMenu ? (
                <X className="w-3.5 h-3.5" />
              ) : (
                <SlidersHorizontal className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {showMobileControlsMenu && (
            <div className="mt-1 bg-slate-900/95 backdrop-blur border border-slate-700 rounded-xl p-1.5 shadow-2xl grid grid-cols-2 gap-1.5 w-36 animate-in fade-in zoom-in-95 duration-150">
              <button
                type="button"
                onClick={() => {
                  handleReset();
                  soundEngine.playTick(600);
                  setShowMobileControlsMenu(false);
                }}
                className="min-h-[36px] px-2 py-1 rounded-lg bg-slate-800/90 text-slate-200 text-[10px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3 shrink-0" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowRadarSweep((prev) => !prev);
                  soundEngine.playSonarPing();
                }}
                className={`min-h-[36px] px-2 py-1 rounded-lg text-[10px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap ${
                  showRadarSweep ? 'bg-sky-600 text-white' : 'bg-slate-800/90 text-sky-300'
                }`}
              >
                <Radio className={`w-3 h-3 shrink-0 ${showRadarSweep ? 'animate-pulse' : ''}`} />
                <span>Radar</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  toggleFullscreen();
                  soundEngine.playConfirm();
                  setShowMobileControlsMenu(false);
                }}
                className={`min-h-[36px] px-2 py-1 rounded-lg text-[10px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap ${
                  isFullscreen ? 'bg-blue-600 text-white' : 'bg-slate-800/90 text-slate-200'
                }`}
              >
                {isFullscreen ? <Minimize2 className="w-3 h-3 shrink-0" /> : <Maximize2 className="w-3 h-3 shrink-0" />}
                <span>{isFullscreen ? 'Exit' : 'Full'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSpecsModal(true);
                  soundEngine.playTick();
                  setShowMobileControlsMenu(false);
                }}
                className="min-h-[36px] px-2 py-1 rounded-lg bg-slate-800/90 text-blue-300 text-[10px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Cpu className="w-3 h-3 shrink-0" />
                <span>Specs</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="sm:hidden absolute top-2.5 right-2.5 z-25 flex flex-col gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={() => {
              handleZoomIn();
              soundEngine.playTick(950);
            }}
            className="w-9 h-9 rounded-xl bg-slate-900/90 backdrop-blur border border-slate-700/80 text-white flex items-center justify-center shadow-lg active:scale-95"
            title="Zoom In"
            aria-label="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              handleZoomOut();
              soundEngine.playTick(750);
            }}
            className="w-9 h-9 rounded-xl bg-slate-900/90 backdrop-blur border border-slate-700/80 text-white flex items-center justify-center shadow-lg active:scale-95"
            title="Zoom Out"
            aria-label="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              handleReset();
              soundEngine.playTick(600);
            }}
            className="w-9 h-9 rounded-xl bg-slate-900/90 backdrop-blur border border-slate-700/80 text-slate-200 flex items-center justify-center shadow-lg active:scale-95"
            title="Reset View"
            aria-label="Reset View"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setShowRadarSweep((prev) => !prev);
              soundEngine.playSonarPing();
            }}
            className={`w-9 h-9 rounded-xl backdrop-blur border flex items-center justify-center shadow-lg active:scale-95 ${
              showRadarSweep
                ? 'bg-sky-600 border-sky-400 text-white'
                : 'bg-slate-900/90 border-slate-700/80 text-sky-400'
            }`}
            title="Toggle Radar Sweep"
            aria-label="Toggle Radar Sweep"
          >
            <Radio className={`w-4 h-4 ${showRadarSweep ? 'animate-pulse' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => {
              toggleFullscreen();
              soundEngine.playConfirm();
            }}
            className={`w-9 h-9 rounded-xl backdrop-blur border flex items-center justify-center shadow-lg active:scale-95 ${
              isFullscreen
                ? 'bg-blue-600 border-blue-400 text-white'
                : 'bg-slate-900/90 border-slate-700/80 text-slate-200'
            }`}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            aria-label="Toggle Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setShowSpecsModal(true);
              soundEngine.playTick();
            }}
            className="w-9 h-9 rounded-xl bg-slate-900/90 backdrop-blur border border-slate-700/80 text-blue-400 flex items-center justify-center shadow-lg active:scale-95"
            title="Routing Specs"
            aria-label="Routing Specs"
          >
            <Cpu className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Desktop & Tablet (>= sm) Top Map Controls Toolbar - Preserved */}
      <div className="hidden sm:flex absolute top-3 left-3 right-12 z-20 flex-wrap items-center justify-start pointer-events-none gap-2">
        <div className="flex flex-wrap items-center gap-2 pointer-events-auto bg-slate-900/90 backdrop-blur px-2.5 py-1.5 rounded-xl border border-slate-700/80 shadow-lg text-xs max-w-full">
          <Compass className="w-4 h-4 text-rose-500 shrink-0" />
          <span className="font-bold text-white tracking-wide whitespace-nowrap">
            SURAKSHA MAP
          </span>

          {userRole === 'CHAIRMAN' ? (
            <span className="text-[11px] font-semibold text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded border border-amber-500/30 whitespace-nowrap">
              Click map to pin Exit or Assembly Point
            </span>
          ) : userRole === 'TEACHER' ? (
            <span className="hidden xl:inline text-[11px] text-blue-300 bg-blue-500/15 px-2 py-0.5 rounded border border-blue-500/30 font-semibold whitespace-nowrap">
              Click map to Set My Location
            </span>
          ) : (
            <span className="hidden xl:inline text-[11px] text-blue-300 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/30 font-medium whitespace-nowrap">
              Select Gate or Assembly Point
            </span>
          )}

          {isAddBlockedActive && userRole === 'CHAIRMAN' && (
            <span className="text-[11px] font-bold text-rose-300 bg-rose-500/20 px-2 py-0.5 rounded border border-rose-500/40 whitespace-nowrap">
              Click to place unsafe zone
            </span>
          )}

          {isCustomPhotoUploaded && userRole === 'CHAIRMAN' && (
            <button
              onClick={() => {
                soundEngine.playConfirm();
                deleteCustomPhoto();
              }}
              className="flex items-center gap-1 px-2.5 py-1 bg-red-600 hover:bg-red-500 text-white rounded-lg text-[10px] font-bold transition-all shadow-md active:scale-95 whitespace-nowrap"
              title="Delete custom uploaded satellite photo and restore official campus map"
            >
              <Trash2 className="w-3 h-3" />
              <span>Delete Photo</span>
            </button>
          )}
        </div>

        {/* Real-time Route HUD & Diagnostics */}
        {targetMarker && routingResult?.status !== 'ALL_BLOCKED' && activeRoute && (
          <div className="hidden lg:flex items-center gap-2 pointer-events-auto bg-slate-900/90 backdrop-blur px-2.5 py-1.5 rounded-xl border border-slate-700 shadow-lg text-xs">
            <RouteIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="text-slate-300 whitespace-nowrap">
              To <strong className="text-white">{targetMarker.name.slice(0, 16)}</strong>:
            </span>
            <span className="font-mono font-bold text-emerald-400 whitespace-nowrap">{distanceMeters}m</span>
            <span className="text-slate-500">·</span>
            <span className="font-mono text-slate-300 whitespace-nowrap">
              {estimatedMins > 0 ? `${estimatedMins}m ${estimatedSecs}s` : `${estimatedSecs}s`}
            </span>

            {routingResult?.alternativeRoutes && routingResult.alternativeRoutes.length > 0 && (
              <button
                onClick={() =>
                  setActiveRouteType((prev) => (prev === 'RECOMMENDED' ? 'ALTERNATIVE' : 'RECOMMENDED'))
                }
                className={`ml-1 px-2 py-0.5 rounded text-[10px] font-bold transition-all border whitespace-nowrap ${
                  activeRouteType === 'ALTERNATIVE'
                    ? 'bg-cyan-600 text-white border-cyan-400'
                    : 'bg-cyan-950/60 text-cyan-300 border-cyan-700 hover:bg-cyan-900'
                }`}
                title="Toggle between primary and alternative routes"
              >
                {activeRouteType === 'ALTERNATIVE' ? 'Viewing Alt' : 'Alt Route'}
              </button>
            )}

            <button
              onClick={() => setShowTurnByTurn((prev) => !prev)}
              className="p-1 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors"
              title="View Turn-by-Turn Waypoint Directions"
            >
              <ListOrdered className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={handleTriggerVoice}
              className="p-1 bg-blue-600/30 hover:bg-blue-600 text-blue-300 hover:text-white rounded transition-colors"
              title="Speak Voice Evacuation Directions"
            >
              <Volume2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Map Options: Radar, Specs, Zoom & Fullscreen */}
        <div className="flex items-center gap-1 bg-slate-900/90 backdrop-blur p-1 rounded-xl border border-slate-700/80 shadow-lg pointer-events-auto">
          <button
            onClick={() => {
              setShowRadarSweep((prev) => !prev);
              soundEngine.playSonarPing();
            }}
            className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap ${
              showRadarSweep
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
            title="Toggle Tactical Doppler Weather & Disaster Radar Sweep"
          >
            <Radio className={`w-3.5 h-3.5 ${showRadarSweep ? 'animate-pulse text-white' : 'text-sky-400'}`} />
            <span>Radar</span>
          </button>

          <button
            onClick={() => {
              setShowSpecsModal(true);
              soundEngine.playTick();
            }}
            className="px-2 py-1 text-slate-300 hover:text-white hover:bg-slate-800 rounded text-[11px] font-semibold flex items-center gap-1 border-r border-slate-700/80 mr-1 whitespace-nowrap"
            title="Inspect Routing Engine & Real Map Data Architecture"
          >
            <Cpu className="w-3.5 h-3.5 text-blue-400" />
            <span>Specs</span>
          </button>
          <button
            onClick={() => {
              handleZoomIn();
              soundEngine.playTick(950);
            }}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              handleZoomOut();
              soundEngine.playTick(750);
            }}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              handleReset();
              soundEngine.playTick(600);
            }}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors"
            title="Reset View"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              toggleFullscreen();
              soundEngine.playConfirm();
            }}
            className={`px-2 py-1 rounded transition-colors flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap ${
              isFullscreen
                ? 'bg-blue-600 text-white hover:bg-blue-500'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
            title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Fullscreen'}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-4 h-4" />
                <span>Exit Fullscreen</span>
              </>
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Floating Critical Alert: All Routes Blocked */}
      {routingResult?.status === 'ALL_BLOCKED' && (
        <div
          className={`absolute ${
            mobileCompactControls ? 'top-11 sm:top-14 p-3 sm:p-4' : 'top-14 p-4'
          } left-1/2 transform -translate-x-1/2 z-35 max-w-lg w-[92%] bg-red-950/98 border-2 border-red-500 rounded-2xl shadow-2xl backdrop-blur text-white animate-in fade-in slide-in-from-top-2`}
        >
          <div className="flex items-start gap-3">
            <AlertOctagon className="w-6 h-6 text-red-400 shrink-0 mt-0.5 animate-pulse" />
            <div className="space-y-1.5 flex-1">
              <div className="font-black text-xs uppercase tracking-wide text-red-300 flex items-center justify-between">
                <span>NO SAFE EVACUATION ROUTE AVAILABLE</span>
                <span className="text-[10px] font-mono bg-red-500/30 text-red-200 px-2 py-0.5 rounded">
                  Pathways Severed
                </span>
              </div>
              <p className="text-xs text-red-100 leading-relaxed">
                {routingResult.warningMessage}
              </p>
              {routingResult.safeDestinations.length > 0 && userRole !== 'TEACHER' && (
                <div className="pt-2 flex items-center gap-2">
                  <span className="text-[11px] text-slate-300">Recommended Alternative:</span>
                  <button
                    onClick={() => {
                      setSelectedMarkerId(routingResult.safeDestinations[0].id);
                      speakInstruction(`Re-routed to safe unblocked destination: ${routingResult.safeDestinations[0].name}`);
                    }}
                    className="px-3 py-1 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-md transition-all active:scale-95"
                  >
                    <span>Switch to {routingResult.safeDestinations[0].name.slice(0, 24)}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              {routingResult.safeDestinations.length > 0 && userRole === 'TEACHER' && (
                <div className="pt-2 text-[11px] text-amber-300 font-semibold">
                  Recommended safe zone: {routingResult.safeDestinations[0].name}. Contact Chairman command to switch destination.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Interactive Map Viewport Surface */}
      <div
        className={`relative flex-1 min-h-0 w-full overflow-hidden touch-none ${
          isSetOriginActive || (userRole !== 'TEACHER' && (isAddMarkerActive || isAddBlockedActive || userRole === 'CHAIRMAN'))
            ? 'cursor-crosshair'
            : isDragging
            ? 'cursor-grabbing'
            : 'cursor-grab'
        }`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div
          className="relative w-full h-full transition-transform duration-75 origin-center"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
          onClick={handleMapSurfaceClick}
          onDoubleClick={handleDoubleClick}
        >
          {/* Base School Satellite Photo */}
          <img
            src={imageSrc}
            alt="School Campus Satellite Overview"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover pointer-events-none select-none brightness-95 contrast-105"
            onError={(e) => {
              const target = e.target as HTMLElement;
              target.style.display = 'none';
            }}
          />

          {/* SVG Overlay for Vector Routes & Arrows */}
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            <defs>
              <pattern
                id="hazardHatch"
                width="4"
                height="4"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <line x1="0" y1="0" x2="0" y2="4" stroke="#EF4444" strokeWidth="1.5" strokeOpacity="0.4" />
              </pattern>
              <radialGradient id="radarSweepGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.5" />
                <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Subtle Campus Pathway Grid (Zero Fake Routes Reference) */}
            {CAMPUS_PATHWAY_EDGES.map((edge) => {
              const fromN = nodeMap.get(edge.from);
              const toN = nodeMap.get(edge.to);
              if (!fromN || !toN) return null;
              return (
                <line
                  key={edge.id}
                  x1={fromN.x}
                  y1={fromN.y}
                  x2={toN.x}
                  y2={toN.y}
                  stroke="#475569"
                  strokeWidth="0.35"
                  strokeDasharray="0.8 0.8"
                  strokeOpacity="0.3"
                />
              );
            })}

            {/* Blocked / Hazard Zones */}
            {showBlockedZones &&
              blockedZones.map((zone) => (
                <g key={zone.id}>
                  <circle
                    cx={zone.x}
                    cy={zone.y}
                    r={zone.radius}
                    fill="url(#hazardHatch)"
                    stroke="#EF4444"
                    strokeWidth="0.6"
                    strokeDasharray="1.5 1"
                    className="animate-pulse"
                  />
                  <circle
                    cx={zone.x}
                    cy={zone.y}
                    r={zone.radius * 0.3}
                    fill="#EF4444"
                    fillOpacity="0.35"
                  />
                </g>
              ))}

            {/* Alternative Route: Google Maps Muted Dots */}
            {routingResult?.alternativeRoutes[0] && activeRouteType === 'RECOMMENDED' && (
              <g className="cursor-pointer" onClick={() => setActiveRouteType('ALTERNATIVE')}>
                <path
                  d={makeSvgPath(routingResult.alternativeRoutes[0].points)}
                  fill="none"
                  stroke="#0f172a"
                  strokeWidth="3.2"
                  strokeDasharray="0 2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={makeSvgPath(routingResult.alternativeRoutes[0].points)}
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="2.0"
                  strokeDasharray="0 2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            )}

            {/* Active Walking Evacuation Route (Google Maps Navigation Style) */}
            {activeRoute && (
              <g>
                {routeStyleMode === 'GOOGLE_MAPS_DOTS' ? (
                  <>
                    {/* 1. Dark navy border for satellite contrast */}
                    <path
                      d={makeSvgPath(activeRoute.points)}
                      fill="none"
                      stroke="#091e42"
                      strokeWidth="3.8"
                      strokeDasharray="0 2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {/* 2. Authentic Google Maps Blue Circular Walking Dots */}
                    <path
                      d={makeSvgPath(activeRoute.points)}
                      fill="none"
                      stroke="#2563EB"
                      strokeWidth="2.5"
                      strokeDasharray="0 2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {/* 3. Dot reflection core highlight */}
                    <path
                      d={makeSvgPath(activeRoute.points)}
                      fill="none"
                      stroke="#93C5FD"
                      strokeWidth="0.8"
                      strokeDasharray="0 2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </>
                ) : (
                  <>
                    <path
                      d={makeSvgPath(activeRoute.points)}
                      fill="none"
                      stroke={targetMarker?.type === 'EXIT_GATE' ? '#EF4444' : '#10B981'}
                      strokeWidth="3.4"
                      strokeOpacity="0.4"
                      strokeLinecap="round"
                    />
                    <path
                      d={makeSvgPath(activeRoute.points)}
                      fill="none"
                      stroke={targetMarker?.type === 'EXIT_GATE' ? '#F87171' : '#34D399'}
                      strokeWidth="2.0"
                      strokeLinecap="round"
                    />
                  </>
                )}

                {/* Real Directional Chevrons along every walkway segment */}
                {renderDirectionalChevrons(
                  activeRoute.points,
                  routeStyleMode === 'GOOGLE_MAPS_DOTS' ? '#60A5FA' : (targetMarker?.type === 'EXIT_GATE' ? '#EF4444' : '#10B981')
                )}
              </g>
            )}

            {/* Tactical Doppler Radar Sweep Layer */}
            {showRadarSweep && (
              <g className="pointer-events-none">
                <circle cx="50" cy="50" r="48" fill="none" stroke="#38bdf8" strokeWidth="0.25" strokeDasharray="1 1" opacity="0.4" />
                <circle cx="50" cy="50" r="32" fill="none" stroke="#38bdf8" strokeWidth="0.2" opacity="0.3" />
                <circle cx="50" cy="50" r="16" fill="none" stroke="#38bdf8" strokeWidth="0.2" opacity="0.3" />
                <line x1="50" y1="2" x2="50" y2="98" stroke="#38bdf8" strokeWidth="0.15" opacity="0.25" />
                <line x1="2" y1="50" x2="98" y2="50" stroke="#38bdf8" strokeWidth="0.15" opacity="0.25" />
                <g className="animate-[spin_5s_linear_infinite]" style={{ transformOrigin: '50px 50px' }}>
                  <polygon points="50,50 50,2 85,15" fill="url(#radarSweepGrad)" opacity="0.4" />
                </g>
              </g>
            )}
          </svg>

          {/* Blocked Zone Labels */}
          {showBlockedZones &&
            blockedZones.map((zone) => (
              <div
                key={`label-${zone.id}`}
                className={`absolute pointer-events-none transform -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 bg-red-950/95 text-red-200 border border-red-500/70 font-bold rounded shadow-lg backdrop-blur whitespace-nowrap ${
                  mobileCompactControls
                    ? 'text-[9px] sm:text-[10px] px-1.5 sm:px-2 py-0.5 max-w-[140px] sm:max-w-none truncate'
                    : 'text-[10px] px-2 py-0.5'
                }`}
                style={{ left: `${zone.x}%`, top: `${zone.y}%` }}
              >
                <AlertOctagon className="w-3 h-3 text-red-400 shrink-0" />
                <span className="truncate">UNSAFE: {zone.name}</span>
              </div>
            ))}

          {/* Floating Google Maps Walking ETA Callout Box (Screenshot 1) */}
          {activeRoute && etaBadgePosition && (
            <div
              className="absolute z-35 transform -translate-x-1/2 -translate-y-full cursor-pointer pointer-events-auto transition-transform hover:scale-110 active:scale-95"
              style={{
                left: `${etaBadgePosition.x}%`,
                top: `${etaBadgePosition.y}%`,
                marginTop: mobileCompactControls ? '-6px' : '-12px',
              }}
              onClick={() => setShowTurnByTurn((prev) => !prev)}
              title="Click to view turn-by-turn walking directions"
            >
              <div
                className={`bg-white text-slate-900 shadow-2xl border border-slate-300 flex flex-col items-center select-none whitespace-nowrap ${
                  mobileCompactControls
                    ? 'px-2 py-0.5 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl'
                    : 'px-3 py-1.5 rounded-xl'
                }`}
              >
                <div
                  className={`flex items-center gap-1 sm:gap-1.5 font-black text-slate-900 whitespace-nowrap ${
                    mobileCompactControls ? 'text-[10px] sm:text-xs' : 'text-xs'
                  }`}
                >
                  <Footprints className={`${mobileCompactControls ? 'w-3 h-3 sm:w-3.5 sm:h-3.5' : 'w-3.5 h-3.5'} text-blue-600 shrink-0`} />
                  <span>{estimatedMins > 0 ? `${estimatedMins} min` : `${estimatedSecs}s`}</span>
                </div>
                <span className={`${mobileCompactControls ? 'text-[9px] sm:text-[10px]' : 'text-[10px]'} font-mono text-slate-500 font-bold whitespace-nowrap`}>
                  {distanceMeters}m
                </span>
              </div>
              <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[7px] border-t-white mx-auto drop-shadow-md -mt-[1px]" />
            </div>
          )}

          {/* Google Maps Teardrop Red Destination Drop-Pin on Target (Screenshot 1) */}
          {targetMarker && (
            <div
              className="absolute transform -translate-x-1/2 -translate-y-full z-40 pointer-events-none transition-all"
              style={{
                left: `${targetMarker.x}%`,
                top: `${targetMarker.y}%`,
                marginTop: '-4px',
              }}
            >
              <div className="flex flex-col items-center">
                <div
                  className={`${
                    mobileCompactControls ? 'w-5 h-5 sm:w-7 sm:h-7' : 'w-7 h-7'
                  } rounded-full bg-[#EA4335] border-2 border-white shadow-2xl flex items-center justify-center animate-bounce`}
                >
                  <div className={`${mobileCompactControls ? 'w-2 h-2 sm:w-2.5 sm:h-2.5' : 'w-2.5 h-2.5'} rounded-full bg-white shadow-inner`} />
                </div>
                <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[8px] border-t-[#EA4335] -mt-[2px] drop-shadow-md" />
              </div>
            </div>
          )}

          {/* User Starting Origin: Google Maps Blue Circle & Pulsing Beacon (Screenshot 1) */}
          <div
            className="absolute transform -translate-x-1/2 -translate-y-1/2 z-35 pointer-events-none"
            style={{ left: `${origin.x}%`, top: `${origin.y}%` }}
          >
            <div className="relative flex items-center justify-center">
              <span className="absolute w-8 h-8 rounded-full bg-blue-500/30 animate-ping" />
              <span className="absolute w-6 h-6 rounded-full bg-blue-500/40 animate-pulse" />
              <div className="w-5 h-5 rounded-full bg-[#1A73E8] border-2 border-white shadow-2xl flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-white" />
              </div>
              <div
                className={`absolute top-6 left-1/2 -translate-x-1/2 whitespace-nowrap bg-slate-900/95 backdrop-blur text-white font-bold rounded shadow-xl border border-slate-700 flex items-center gap-1.5 ${
                  mobileCompactControls
                    ? 'text-[9px] sm:text-[10px] px-1.5 sm:px-2.5 py-0.5 max-w-[115px] sm:max-w-none'
                    : 'text-[10px] px-2.5 py-0.5'
                }`}
              >
                <span className={mobileCompactControls ? 'truncate sm:overflow-visible sm:whitespace-nowrap' : ''}>
                  {origin.name}
                </span>
              </div>
            </div>
          </div>

          {/* Exit Points & Assemble Points on Map */}
          {markers.map((marker) => {
            const isSelected = (selectedMarkerId || highlightRouteToMarkerId) === marker.id;
            const isExit = marker.type === 'EXIT_GATE';

            return (
              <div
                key={marker.id}
                onClick={(e) => {
                  e.stopPropagation();
                  if (userRole === 'TEACHER') return;
                  onMarkerSelect?.(marker);
                  setSelectedMarkerId(marker.id);
                  speakInstruction(`Destination selected: ${marker.name}. Calculating route.`);
                }}
                className={`absolute transform -translate-x-1/2 -translate-y-1/2 z-25 transition-transform ${
                  userRole === 'TEACHER' ? 'cursor-default' : 'cursor-pointer'
                } ${
                  isSelected
                    ? mobileCompactControls
                      ? 'scale-110 sm:scale-125 z-30'
                      : 'scale-125 z-30'
                    : userRole === 'TEACHER'
                    ? ''
                    : 'hover:scale-115'
                }`}
                style={{ left: `${marker.x}%`, top: `${marker.y}%` }}
                title={userRole === 'TEACHER' ? `${marker.name} (View Only)` : `Click to select ${marker.name}`}
              >
                <div
                  className={`flex items-center rounded-xl shadow-2xl font-bold border backdrop-blur transition-all whitespace-nowrap ${
                    mobileCompactControls
                      ? 'gap-1 sm:gap-1.5 px-2 py-1 sm:px-3 sm:py-1.5 text-[10px] sm:text-xs'
                      : 'gap-1.5 px-3 py-1.5 text-xs'
                  } ${
                    isExit
                      ? isSelected
                        ? 'bg-red-600 text-white border-white ring-2 sm:ring-4 ring-red-500/50'
                        : `bg-red-950/90 text-red-100 border-red-500 ${userRole === 'TEACHER' ? 'opacity-75' : 'hover:bg-red-800'}`
                      : isSelected
                      ? 'bg-emerald-600 text-white border-white ring-2 sm:ring-4 ring-emerald-500/50'
                      : `bg-emerald-950/90 text-emerald-100 border-emerald-500 ${userRole === 'TEACHER' ? 'opacity-75' : 'hover:bg-emerald-800'}`
                  }`}
                >
                  {isExit ? (
                    <DoorOpen className={`${mobileCompactControls ? 'w-3 h-3 sm:w-3.5 sm:h-3.5' : 'w-3.5 h-3.5'} shrink-0`} />
                  ) : (
                    <MapPin className={`${mobileCompactControls ? 'w-3 h-3 sm:w-3.5 sm:h-3.5' : 'w-3.5 h-3.5'} shrink-0`} />
                  )}
                  <span className="whitespace-nowrap">{marker.gateCode || marker.name.slice(0, 16)}</span>
                  {isSelected && (
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping shrink-0" />
                  )}
                </div>

                {/* Subtitle tooltip on hover/select */}
                {isSelected && (
                  <div
                    className={`${
                      mobileCompactControls ? 'hidden sm:block' : ''
                    } absolute left-1/2 transform -translate-x-1/2 mt-1 whitespace-nowrap bg-slate-900 text-white text-[10px] font-medium px-2 py-1 rounded shadow-xl border border-slate-700 pointer-events-none`}
                  >
                    {marker.name} · Cap: {marker.capacity || 1000} · Status: {marker.status}
                  </div>
                )}
              </div>
            );
          })}

          {/* Teacher Location Markers (Demo Tracking) */}
          {showTeachers &&
            teachers.map((teacher) => {
              const isTeacherOpen = selectedTeacherId === teacher.id;
              return (
                <div
                  key={teacher.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedTeacherId((prev) => (prev === teacher.id ? null : teacher.id));
                  }}
                  className="absolute transform -translate-x-1/2 -translate-y-1/2 z-16 group cursor-pointer"
                  style={{ left: `${teacher.x}%`, top: `${teacher.y}%` }}
                >
                  <div className="w-6 h-6 sm:w-5 sm:h-5 rounded-md bg-indigo-600 border-2 border-indigo-300 shadow-xl flex items-center justify-center text-[9px] font-black text-white">
                    T
                  </div>
                  <div
                    className={`${
                      isTeacherOpen ? 'block' : 'hidden group-hover:block'
                    } absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 w-48 sm:w-52 bg-slate-900 border border-slate-700 p-2.5 rounded-lg text-white text-xs shadow-2xl z-30 pointer-events-none`}
                  >
                    <div className="font-bold text-indigo-300">{teacher.name}</div>
                    <div className="text-[10px] text-slate-300">{teacher.emergencyRole}</div>
                    <div className="text-[10px] text-emerald-400 font-semibold mt-0.5">
                      {teacher.evacuationStatus}
                    </div>
                  </div>
                </div>
              );
            })}

          {/* CHAIRMAN'S ONE-CLICK LOCATION PLACEMENT POPOVER (Desktop anchored >= sm) */}
          {chairmanClickMenu && userRole === 'CHAIRMAN' && (
            <div
              className="hidden sm:block absolute z-50 transform -translate-x-1/2 -translate-y-1/2 animate-in fade-in zoom-in-95 duration-150"
              style={{
                left: `${chairmanClickMenu.x}%`,
                top: `${chairmanClickMenu.y}%`,
              }}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onDoubleClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-col items-center">
                <div className="w-3.5 h-3.5 rounded-full bg-amber-400 border-2 border-white shadow-xl animate-bounce mb-1" />

                <div className="w-72 bg-slate-900/98 backdrop-blur-md rounded-2xl border-2 border-amber-500 p-4 shadow-2xl text-white space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                      <span className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                        Chairman: Mark Location
                      </span>
                    </div>
                    <button
                      onClick={() => setChairmanClickMenu(null)}
                      className="p-1 text-slate-400 hover:text-white rounded-md hover:bg-slate-800 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-[10px] text-slate-300">
                    Location: <strong className="text-amber-300 font-mono">({chairmanClickMenu.x}%, {chairmanClickMenu.y}%)</strong>. Choose type to save:
                  </p>

                  {/* 2 Options: 1. Exit Gate 2. Assembly Point - 1-Click Instant Save & Route */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleSaveChairmanPoint('EXIT_GATE')}
                      className="p-3 rounded-xl text-xs font-black flex flex-col items-center gap-1 transition-all bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-600/30 border border-red-400 active:scale-95"
                    >
                      <DoorOpen className="w-5 h-5" />
                      <span>1. Exit Gate</span>
                      <span className="text-[9px] text-red-100 font-normal">Save & Show Route</span>
                    </button>

                    <button
                      onClick={() => handleSaveChairmanPoint('ASSEMBLY_POINT')}
                      className="p-3 rounded-xl text-xs font-black flex flex-col items-center gap-1 transition-all bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30 border border-emerald-400 active:scale-95"
                    >
                      <MapPin className="w-5 h-5" />
                      <span>2. Assembly Point</span>
                      <span className="text-[9px] text-emerald-100 font-normal">Save & Show Route</span>
                    </button>
                  </div>

                  <div className="pt-1">
                    <label className="block text-[10px] font-bold text-slate-400 mb-1">
                      Custom Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={newPointName}
                      onChange={(e) => setNewPointName(e.target.value)}
                      placeholder="e.g. Exit Gate 5 or Assembly Ground D"
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <button
                    onClick={() => handleSaveChairmanPoint()}
                    className="w-full py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-amber-500/30 transition-all active:scale-95"
                  >
                    <Check className="w-4 h-4" />
                    <span>Save Custom Name & Show Route</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Teacher / Student Click Popover: Set My Starting Location Here (Desktop anchored >= sm) */}
          {userLocationMenu && userRole !== 'CHAIRMAN' && (
            <div
              className="hidden sm:block absolute z-50 transform -translate-x-1/2 -translate-y-1/2 animate-in fade-in zoom-in-95 duration-150"
              style={{
                left: `${userLocationMenu.x}%`,
                top: `${userLocationMenu.y}%`,
              }}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div className="w-64 bg-slate-900/98 backdrop-blur-md rounded-2xl border-2 border-blue-500 p-3.5 shadow-2xl text-white space-y-2.5">
                <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
                  <span className="text-[11px] font-bold text-blue-300">
                    {userRole === 'TEACHER' ? 'Teacher Location Pin' : 'Map Location Options'}
                  </span>
                  <button onClick={() => setUserLocationMenu(null)} className="text-slate-400 hover:text-white">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-[10px] text-slate-300">
                  Coordinates: <strong className="text-blue-300 font-mono">({userLocationMenu.x}%, {userLocationMenu.y}%)</strong>
                </p>

                <div className="space-y-1.5">
                  <button
                    onClick={() => {
                      const nextOrigin = {
                        x: userLocationMenu.x,
                        y: userLocationMenu.y,
                        name: `My Location (${userLocationMenu.x}%, ${userLocationMenu.y}%)`,
                      };
                      if (onSetCustomOrigin) {
                        onSetCustomOrigin(nextOrigin);
                      } else {
                        setAppCustomOrigin(nextOrigin);
                      }
                      soundEngine.playSuccessChord();
                      speakInstruction('Starting location set here. Recalculating walking route.');
                      setUserLocationMenu(null);
                    }}
                    className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-md active:scale-95"
                  >
                    <LocateFixed className="w-3.5 h-3.5" />
                    <span>Set My Starting Location Here</span>
                  </button>

                  {userRole !== 'TEACHER' && (
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <button
                        onClick={() => {
                          handleChoosePointFromDoubleTap('EXIT_GATE', userLocationMenu);
                          setUserLocationMenu(null);
                        }}
                        className="p-2 rounded-lg bg-red-950/70 hover:bg-red-900 border border-red-700 text-red-200 text-[11px] font-bold flex items-center justify-center gap-1"
                      >
                        <DoorOpen className="w-3.5 h-3.5 text-red-400" />
                        <span>1. Exit Gate</span>
                      </button>

                      <button
                        onClick={() => {
                          handleChoosePointFromDoubleTap('ASSEMBLY_POINT', userLocationMenu);
                          setUserLocationMenu(null);
                        }}
                        className="p-2 rounded-lg bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-700 text-emerald-200 text-[11px] font-bold flex items-center justify-center gap-1"
                      >
                        <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                        <span>2. Assembly</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Double Tap / Double Click Quick Action Popover (Desktop anchored >= sm) */}
          {doubleTapMenu && userRole !== 'TEACHER' && (
            <div
              className="hidden sm:block absolute z-50 transform -translate-x-1/2 -translate-y-1/2 animate-in fade-in zoom-in-95 duration-150"
              style={{
                left: `${doubleTapMenu.x}%`,
                top: `${doubleTapMenu.y}%`,
              }}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onDoubleClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-col items-center">
                <div className="w-3.5 h-3.5 rounded-full bg-amber-400 border-2 border-white shadow-xl animate-bounce mb-1" />

                <div className="w-64 bg-slate-900/98 backdrop-blur-md rounded-2xl border-2 border-amber-500/80 p-3.5 shadow-2xl text-white">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                      <span className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                        Choose Location Type
                      </span>
                    </div>
                    <button
                      onClick={() => setDoubleTapMenu(null)}
                      className="p-1 text-slate-400 hover:text-white rounded-md hover:bg-slate-800 transition-colors"
                      title="Close"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-[10px] text-slate-300 mb-2.5">
                    Tapped at <span className="font-mono text-amber-300 font-bold">({doubleTapMenu.x}%, {doubleTapMenu.y}%)</span>:
                  </p>

                  <div className="space-y-2">
                    {/* Option 1: EXIST POINT */}
                    <button
                      onClick={() => handleChoosePointFromDoubleTap('EXIT_GATE', doubleTapMenu)}
                      className="w-full p-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center justify-between group shadow-lg shadow-red-600/30 transition-all active:scale-95 border border-red-400/40"
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-red-700/80 flex items-center justify-center shrink-0">
                          <DoorOpen className="w-4 h-4 text-white" />
                        </div>
                        <div className="text-left">
                          <div className="font-black text-xs text-white">1. EXIST POINT</div>
                          <div className="text-[9px] text-red-100 font-normal">Exit Gate / Perimeter Door</div>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold bg-white/20 px-2 py-0.5 rounded uppercase">Add</span>
                    </button>

                    {/* Option 2: ASSEMBLE POINT */}
                    <button
                      onClick={() => handleChoosePointFromDoubleTap('ASSEMBLY_POINT', doubleTapMenu)}
                      className="w-full p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-between group shadow-lg shadow-emerald-600/30 transition-all active:scale-95 border border-emerald-400/40"
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-emerald-700/80 flex items-center justify-center shrink-0">
                          <MapPin className="w-4 h-4 text-white" />
                        </div>
                        <div className="text-left">
                          <div className="font-black text-xs text-white">2. ASSEMBLE POINT</div>
                          <div className="text-[9px] text-emerald-100 font-normal">Safe Muster Area / Ground</div>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold bg-white/20 px-2 py-0.5 rounded uppercase">Add</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom-Left Map Options Dock (Hidden on < sm when mobileCompactControls moves toggle below canvas) */}
        <div
          className={`${
            mobileCompactControls ? 'hidden sm:flex' : 'flex'
          } absolute bottom-2.5 left-2.5 sm:bottom-3 sm:left-3 z-25 pointer-events-auto flex-wrap items-end gap-2 select-none`}
        >
          {/* Compact Zoom +/- & 50m Metric Scale Bar (Desktop/tablet — mobile uses right vertical stack) */}
          <div className="hidden sm:flex items-center gap-1.5 bg-slate-900/90 backdrop-blur p-1.5 rounded-xl border border-slate-700/80 shadow-xl">
            <button
              onClick={() => {
                soundEngine.playTick(950);
                handleZoomIn();
              }}
              className="w-7 h-7 flex items-center justify-center rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-base transition-colors"
              title="Zoom In"
            >
              +
            </button>
            <button
              onClick={() => {
                soundEngine.playTick(750);
                handleZoomOut();
              }}
              className="w-7 h-7 flex items-center justify-center rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-base transition-colors"
              title="Zoom Out"
            >
              −
            </button>
            <div className="flex items-center gap-1.5 px-1.5 text-slate-200 border-l border-slate-700">
              <div className="flex flex-col items-center">
                <span className="text-[9px] font-mono font-bold leading-none">50 m</span>
                <div className="w-9 h-1 border-b-2 border-l-2 border-r-2 border-slate-300 mt-0.5" />
              </div>
            </div>
          </div>

          {/* Walking Route Presentation Style Toggle */}
          <div className="bg-slate-900/90 text-white rounded-xl shadow-xl border border-slate-700/80 p-1 sm:p-1.5 flex items-center gap-2 backdrop-blur">
            <span className="text-[11px] font-bold text-slate-300 pl-1.5 items-center gap-1.5 hidden sm:flex">
              <Footprints className="w-3.5 h-3.5 text-blue-400" />
              <span>Route:</span>
            </span>

            <button
              onClick={() => {
                soundEngine.playTick();
                setRouteStyleMode((prev) =>
                  prev === 'GOOGLE_MAPS_DOTS' ? 'VECTOR_LINE' : 'GOOGLE_MAPS_DOTS'
                );
              }}
              className={`min-h-[34px] sm:min-h-0 px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-bold transition-all border cursor-pointer active:scale-95 whitespace-nowrap ${
                routeStyleMode === 'GOOGLE_MAPS_DOTS'
                  ? 'bg-blue-600 text-white border-blue-400 shadow-md font-black'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
              title="Toggle between Google Maps walking dots (● ● ●) and solid vector line"
            >
              {routeStyleMode === 'GOOGLE_MAPS_DOTS' ? '● ● ● Walking Dots' : 'Solid Line'}
            </button>
          </div>
        </div>

        {/* Slide-out Turn-by-Turn Waypoint Guidance Drawer */}
        {showTurnByTurn && activeRoute && (
          <div
            className={`absolute ${
              mobileCompactControls ? 'bottom-2 sm:bottom-16 max-h-48 sm:max-h-72' : 'bottom-12 sm:bottom-16 max-h-60 sm:max-h-72'
            } left-2.5 right-2.5 sm:right-auto sm:left-3 z-30 sm:w-80 bg-slate-900/98 backdrop-blur border border-slate-700 rounded-2xl p-3.5 sm:p-4 shadow-2xl flex flex-col text-white animate-in slide-in-from-bottom-2`}
          >
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                <Footprints className="w-4 h-4" />
                <span>Turn-by-Turn Pathway Steps</span>
              </div>
              <button
                onClick={() => setShowTurnByTurn(false)}
                className="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-2 pr-1 text-xs">
              <div className="text-[10px] text-slate-400 font-mono">
                Total: <strong>{activeRoute.totalDistanceMeters}m</strong> (~{Math.round(activeRoute.estimatedSeconds / 60)} min walk)
              </div>
              {activeRoute.segments.map((seg, idx) => (
                <div key={idx} className="p-2 rounded-lg bg-slate-950 border border-slate-800 space-y-0.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-200 gap-2">
                    <span className="truncate">Step {idx + 1}: {seg.to.name.slice(0, 24)}</span>
                    <span className="font-mono text-emerald-400 shrink-0">{seg.distanceMeters}m</span>
                  </div>
                  <div className="text-[10px] text-slate-400">{seg.pathwayName} ({seg.surface})</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Mobile Non-Overlapping Route & Walking Dots Bar (< sm, strictly when mobileCompactControls is enabled) */}
      {mobileCompactControls && (
        <div className="sm:hidden bg-slate-900/95 border-t border-slate-800 px-2.5 py-2 flex items-center justify-between gap-2 text-[11px] z-10">
          <div className="flex items-center gap-1.5 min-w-0">
            <RouteIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            {targetMarker && routingResult?.status !== 'ALL_BLOCKED' && activeRoute ? (
              <span className="text-slate-300 truncate">
                <strong className="text-white">{targetMarker.gateCode || targetMarker.name}</strong>{' '}
                <span className="font-mono font-bold text-emerald-400">{distanceMeters}m</span>{' '}
                <span className="font-mono text-slate-400">
                  ({estimatedMins > 0 ? `${estimatedMins}m ${estimatedSecs}s` : `${estimatedSecs}s`})
                </span>
              </span>
            ) : (
              <span className="text-slate-400 truncate">Zoom: {Math.round(zoom * 100)}%</span>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playTick();
              setRouteStyleMode((prev) =>
                prev === 'GOOGLE_MAPS_DOTS' ? 'VECTOR_LINE' : 'GOOGLE_MAPS_DOTS'
              );
            }}
            className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border cursor-pointer active:scale-95 whitespace-nowrap shrink-0 ${
              routeStyleMode === 'GOOGLE_MAPS_DOTS'
                ? 'bg-blue-600 text-white border-blue-400 shadow-sm'
                : 'bg-slate-800 text-slate-300 border-slate-700'
            }`}
            title="Toggle between walking dots and solid vector line"
          >
            {routeStyleMode === 'GOOGLE_MAPS_DOTS' ? '● ● ● Walking Dots' : 'Solid Line'}
          </button>
        </div>
      )}

      {/* Mobile & Tablet Route HUD Bar (< lg) — suppressed when parent page uses dedicated bottom sheet */}
      {!hideInternalMobileRouteHud && targetMarker && routingResult?.status !== 'ALL_BLOCKED' && activeRoute && (
        <div className="lg:hidden bg-slate-900 border-t border-slate-800 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs z-10">
          <div className="flex items-center gap-1.5 min-w-0">
            <RouteIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="text-slate-300 truncate max-w-[140px]">
              To <strong className="text-white">{targetMarker.name}</strong>
            </span>
            <span className="font-mono font-bold text-emerald-400 shrink-0">{distanceMeters}m</span>
            <span className="text-slate-500">·</span>
            <span className="font-mono text-slate-300 shrink-0">
              {estimatedMins > 0 ? `${estimatedMins}m ${estimatedSecs}s` : `${estimatedSecs}s`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {routingResult?.alternativeRoutes && routingResult.alternativeRoutes.length > 0 && (
              <button
                onClick={() =>
                  setActiveRouteType((prev) => (prev === 'RECOMMENDED' ? 'ALTERNATIVE' : 'RECOMMENDED'))
                }
                className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border whitespace-nowrap ${
                  activeRouteType === 'ALTERNATIVE'
                    ? 'bg-cyan-600 text-white border-cyan-400'
                    : 'bg-cyan-950/60 text-cyan-300 border-cyan-700'
                }`}
              >
                {activeRouteType === 'ALTERNATIVE' ? 'Alt Active' : 'Alt Route'}
              </button>
            )}
            <button
              onClick={() => setShowTurnByTurn((prev) => !prev)}
              className="min-h-[36px] px-2.5 py-1 bg-slate-800 text-slate-200 border border-slate-700 rounded-lg text-[11px] font-semibold flex items-center gap-1"
            >
              <ListOrdered className="w-3.5 h-3.5" />
              <span>Steps</span>
            </button>
            <button
              onClick={handleTriggerVoice}
              className="min-h-[36px] px-2.5 py-1 bg-blue-600/30 text-blue-200 border border-blue-500/40 rounded-lg text-[11px] font-semibold flex items-center gap-1"
              aria-label="Speak Route Directions"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Voice</span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile Bottom-Sheet Placement Modals (< sm, rendered above MobileBottomNav) */}
      {chairmanClickMenu && userRole === 'CHAIRMAN' && (
        <div
          className={`sm:hidden fixed inset-x-3 ${
            mobileCompactControls ? 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))]' : 'bottom-[4.5rem]'
          } z-50 bg-slate-900/98 backdrop-blur-md rounded-2xl border-2 border-amber-500 p-4 shadow-2xl text-white space-y-3 animate-modal-in`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              <span className="text-xs font-black uppercase tracking-wider text-amber-300">
                Chairman: Mark Location ({chairmanClickMenu.x}%, {chairmanClickMenu.y}%)
              </span>
            </div>
            <button
              onClick={() => setChairmanClickMenu(null)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => handleSaveChairmanPoint('EXIT_GATE')}
              className="p-3 rounded-xl text-xs font-black flex flex-col items-center gap-1 bg-red-600 text-white border border-red-400 active:scale-95"
            >
              <DoorOpen className="w-5 h-5" />
              <span>1. Exit Gate</span>
            </button>
            <button
              onClick={() => handleSaveChairmanPoint('ASSEMBLY_POINT')}
              className="p-3 rounded-xl text-xs font-black flex flex-col items-center gap-1 bg-emerald-600 text-white border border-emerald-400 active:scale-95"
            >
              <MapPin className="w-5 h-5" />
              <span>2. Assembly Point</span>
            </button>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={newPointName}
              onChange={(e) => setNewPointName(e.target.value)}
              placeholder="Custom point name (optional)"
              className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-base md:text-xs text-white focus:outline-none focus:border-amber-500"
            />
            <button
              onClick={() => handleSaveChairmanPoint()}
              className="px-4 py-2 bg-amber-500 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1 shrink-0"
            >
              <Check className="w-4 h-4" />
              <span>Save</span>
            </button>
          </div>
        </div>
      )}

      {userLocationMenu && userRole !== 'CHAIRMAN' && (
        <div
          className={`sm:hidden fixed inset-x-3 ${
            mobileCompactControls ? 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))]' : 'bottom-[4.5rem]'
          } z-50 bg-slate-900/98 backdrop-blur-md rounded-2xl border-2 border-blue-500 p-4 shadow-2xl text-white space-y-3 animate-modal-in`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <span className="text-xs font-bold text-blue-300">
              {userRole === 'TEACHER' ? 'Teacher Location Pin' : 'Map Location Options'} ({userLocationMenu.x}%, {userLocationMenu.y}%)
            </span>
            <button
              onClick={() => setUserLocationMenu(null)}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            onClick={() => {
              const nextOrigin = {
                x: userLocationMenu.x,
                y: userLocationMenu.y,
                name: `My Location (${userLocationMenu.x}%, ${userLocationMenu.y}%)`,
              };
              if (onSetCustomOrigin) {
                onSetCustomOrigin(nextOrigin);
              } else {
                setAppCustomOrigin(nextOrigin);
              }
              soundEngine.playSuccessChord();
              speakInstruction('Starting location set here. Recalculating walking route.');
              setUserLocationMenu(null);
            }}
            className="w-full min-h-[44px] py-2.5 bg-blue-600 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <LocateFixed className="w-4 h-4" />
            <span>Set My Starting Location Here</span>
          </button>
        </div>
      )}

      {doubleTapMenu && userRole !== 'TEACHER' && (
        <div
          className={`sm:hidden fixed inset-x-3 ${
            mobileCompactControls ? 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))]' : 'bottom-[4.5rem]'
          } z-50 bg-slate-900/98 backdrop-blur-md rounded-2xl border-2 border-amber-500/80 p-4 shadow-2xl text-white space-y-2.5 animate-modal-in`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <span className="text-xs font-black uppercase text-amber-300">
              Pin Point ({doubleTapMenu.x}%, {doubleTapMenu.y}%)
            </span>
            <button
              onClick={() => setDoubleTapMenu(null)}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => handleChoosePointFromDoubleTap('EXIT_GATE', doubleTapMenu)}
              className="min-h-[44px] p-2.5 rounded-xl bg-red-600 text-white font-bold text-xs flex items-center justify-center gap-1.5"
            >
              <DoorOpen className="w-4 h-4" />
              <span>1. Exit Gate</span>
            </button>
            <button
              onClick={() => handleChoosePointFromDoubleTap('ASSEMBLY_POINT', doubleTapMenu)}
              className="min-h-[44px] p-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-1.5"
            >
              <MapPin className="w-4 h-4" />
              <span>2. Assemble</span>
            </button>
          </div>
        </div>
      )}

      {/* Bottom Interactive Point Selector Strip (Suppressed on < lg when parent page renders sheet) */}
      <div
        className={`${
          hideInternalMobileRouteHud ? 'hidden lg:flex' : 'flex'
        } p-3 bg-slate-900/95 backdrop-blur border-t border-slate-800 flex-wrap items-center justify-between text-xs text-slate-300 gap-2 z-10`}
      >
        {userRole === 'TEACHER' ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-blue-300 uppercase tracking-wider flex items-center gap-1.5">
              <RouteIcon className="w-3.5 h-3.5 text-blue-400" />
              <span>Assigned Destination (View Only):</span>
            </span>
            {targetMarker && (
              <span
                className={`px-2.5 py-1 rounded-lg text-xs font-bold border flex items-center gap-1.5 ${
                  targetMarker.type === 'EXIT_GATE'
                    ? 'bg-red-600/20 text-red-200 border-red-500/50'
                    : 'bg-emerald-600/20 text-emerald-200 border-emerald-500/50'
                }`}
              >
                {targetMarker.type === 'EXIT_GATE' ? (
                  <DoorOpen className="w-3 h-3 text-red-400" />
                ) : (
                  <MapPin className="w-3 h-3 text-emerald-400" />
                )}
                <span>{targetMarker.name}</span>
              </span>
            )}
            <span className="text-[11px] text-slate-400">
              Only School Chairman can change or select Exit Gates & Assembly Points.
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <RouteIcon className="w-3.5 h-3.5 text-blue-400" />
              <span>Select Destination:</span>
            </span>
            {markers.map((m) => {
              const isSelected = (selectedMarkerId || highlightRouteToMarkerId) === m.id;
              const isExit = m.type === 'EXIT_GATE';

              return (
                <button
                  key={m.id}
                  onClick={() => {
                    onMarkerSelect?.(m);
                    setSelectedMarkerId(m.id);
                    speakInstruction(`Destination selected: ${m.name}. Route updated.`);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all border flex items-center gap-1.5 ${
                    isSelected
                      ? isExit
                        ? 'bg-red-600 text-white border-white shadow-md'
                        : 'bg-emerald-600 text-white border-white shadow-md'
                      : isExit
                      ? 'bg-red-950/60 text-red-200 border-red-800 hover:bg-red-900'
                      : 'bg-emerald-950/60 text-emerald-200 border-emerald-800 hover:bg-emerald-900'
                  }`}
                >
                  {isExit ? <DoorOpen className="w-3 h-3" /> : <MapPin className="w-3 h-3" />}
                  <span>{m.gateCode || m.name.slice(0, 14)}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="text-[11px] text-slate-400 font-mono flex items-center gap-3">
          <span>Directional Arrows Active</span>
          <span>·</span>
          <span>Zoom: {Math.round(zoom * 100)}%</span>
        </div>
      </div>

      {/* Routing Engine & Real Map Data Specs Modal */}
      <RoutingSpecsModal isOpen={showSpecsModal} onClose={() => setShowSpecsModal(false)} />
    </div>
  );
};
