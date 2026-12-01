import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { EmergencyServiceType, SOSRequest } from '../types';
import {
  PhoneCall,
  Ambulance,
  Flame,
  Shield,
  LifeBuoy,
  MapPin,
  Send,
  CheckCircle2,
  AlertTriangle,
  LocateFixed,
  Compass,
  Check,
  Phone,
  FileText,
  Building2,
  ShieldAlert,
  Layers,
  WifiOff,
  Lock,
  BellRing,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { soundEngine } from '../utils/soundEngine';
import {
  SOS_CATEGORIES,
  UNIFIED_EMERGENCY_NUMBER,
  getSOSCategoryConfig,
  resolveRegisteredSchoolForSOS,
  canUpdateSOSStatus,
} from '../services/sosService';
import { DirectCallConfirmModal, PendingCallTarget } from '../components/sos/DirectCallConfirmModal';
import { SosSelectionModal } from '../components/sos/SosSelectionModal';
import { SosConfirmationModal } from '../components/sos/SosConfirmationModal';

const CATEGORY_ICONS: Record<EmergencyServiceType, typeof Ambulance> = {
  Ambulance,
  'Fire and Rescue': Flame,
  Police: Shield,
  'Disaster Rescue Team': LifeBuoy,
};

export const SosPage: React.FC = () => {
  const {
    userRole,
    currentUser,
    registeredSchools,
    submitSOSRequest,
    sosRequests,
    updateSOSStatus,
  } = useApp();

  const schoolDetails = useMemo(
    () => resolveRegisteredSchoolForSOS(currentUser, registeredSchools),
    [currentUser, registeredSchools]
  );

  const [selectedService, setSelectedService] = useState<EmergencyServiceType>('Ambulance');
  const activeCategoryConfig = useMemo(
    () => getSOSCategoryConfig(selectedService),
    [selectedService]
  );

  const [userName, setUserName] = useState<string>(
    currentUser?.fullName
      ? `${currentUser.fullName} (${userRole === 'CHAIRMAN' ? 'Chairman' : userRole === 'TEACHER' ? 'Teacher' : 'Student'})`
      : userRole === 'CHAIRMAN'
      ? 'Dr. Ramesh Sharma (Chairman)'
      : userRole === 'TEACHER'
      ? 'Mrs. Priya Nair (Teacher)'
      : 'Aryan Patel (Student Class 11)'
  );
  const [emergencyType, setEmergencyType] = useState<string>(activeCategoryConfig.defaultEmergencyType);
  const [locationText, setLocationText] = useState<string>('Academic Block A, Ground Floor Staircase');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>({
    lat: 28.5647,
    lng: 77.1949,
  });
  const [gpsAccuracyMeters, setGpsAccuracyMeters] = useState<number | undefined>(undefined);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [isLocatingGps, setIsLocatingGps] = useState<boolean>(false);

  const [emergencyMessage, setEmergencyMessage] = useState<string>(
    'Student slipped during staircase exit drill, minor limb pain, needs stretcher or first-aid kit.'
  );
  const [additionalInfo, setAdditionalInfo] = useState<string>('Accompanied by Class Teacher and peer volunteer.');

  // Modals & Popups
  const [isSelectionPopupOpen, setIsSelectionPopupOpen] = useState<boolean>(false);
  const [isSosConfirmOpen, setIsSosConfirmOpen] = useState<boolean>(false);
  const [pendingCallTarget, setPendingCallTarget] = useState<PendingCallTarget | null>(null);
  const [dialerHandoffNotice, setDialerHandoffNotice] = useState<string | null>(null);

  // Offline / GPS-independent connectivity tracking (never blocks Direct Calling)
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Confirmed submission & History filters
  const [latestSubmittedSOS, setLatestSubmittedSOS] = useState<SOSRequest | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'ALL' | 'ACTIVE' | 'RESOLVED'>('ALL');
  const [unitDrafts, setUnitDrafts] = useState<Record<string, string>>({});
  const [mobileShowSchoolAddr, setMobileShowSchoolAddr] = useState<boolean>(false);
  const [mobileShowRadar, setMobileShowRadar] = useState<boolean>(false);
  const [mobileShowHistory, setMobileShowHistory] = useState<boolean>(false);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleSelectCategory = (service: EmergencyServiceType, focusForm = false) => {
    setSelectedService(service);
    const config = getSOSCategoryConfig(service);
    setEmergencyType(config.defaultEmergencyType);
    if (focusForm) {
      setIsSelectionPopupOpen(false);
    }
  };

  // Browser Geolocation API (with graceful fallback)
  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('GPS unavailable in this browser. Campus address & text location remain active.');
      return;
    }

    setIsLocatingGps(true);
    setGeoStatus('Detecting live GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(5));
        const lng = Number(position.coords.longitude.toFixed(5));
        const accuracy = Math.round(position.coords.accuracy || 10);
        setCoords({ lat, lng });
        setGpsAccuracyMeters(accuracy);
        setGeoStatus(`GPS Locked: ${lat}° N, ${lng}° E (±${accuracy}m accuracy)`);
        setIsLocatingGps(false);
      },
      (error) => {
        setGeoStatus(`GPS unavailable (${error.message}). Registered school address and manual location remain ready.`);
        setIsLocatingGps(false);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // Step A: Open Emergency Confirmation Interface before dispatching SOS
  const handleReviewSOS = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userName.trim() || !emergencyMessage.trim() || !locationText.trim()) return;
    setIsSosConfirmOpen(true);
  };

  // Step B: Confirmed SOS Submission
  const handleConfirmSubmitSOS = () => {
    const reqId = submitSOSRequest({
      userName: userName.trim(),
      userRole,
      service: selectedService,
      emergencyType,
      location: locationText.trim(),
      schoolName: schoolDetails.schoolName,
      schoolCode: schoolDetails.schoolCode,
      schoolAddress: schoolDetails.formattedAddress,
      latitude: coords?.lat,
      longitude: coords?.lng,
      gpsAccuracyMeters,
      message: emergencyMessage.trim(),
      additionalInfo: additionalInfo.trim() || undefined,
    });

    soundEngine.playAlarmChime();
    setIsSosConfirmOpen(false);
    setLatestSubmittedSOS({
      id: reqId,
      userName: userName.trim(),
      userRole,
      service: selectedService,
      emergencyType,
      location: locationText.trim(),
      schoolName: schoolDetails.schoolName,
      schoolCode: schoolDetails.schoolCode,
      schoolAddress: schoolDetails.formattedAddress,
      latitude: coords?.lat,
      longitude: coords?.lng,
      gpsAccuracyMeters,
      message: emergencyMessage.trim(),
      additionalInfo: additionalInfo.trim() || undefined,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      status: 'Received',
    });
  };

  const handleDialerOpened = (target: PendingCallTarget) => {
    setPendingCallTarget(null);
    setDialerHandoffNotice(
      `Dialer handoff initiated for ${target.number} (${target.serviceTitle}). Please complete or cancel the call inside your phone dialer or OS calling app — SURAKSHA cannot verify whether the call was connected.`
    );
  };

  const filteredSosHistory = useMemo(() => {
    return sosRequests.filter((req) => {
      if (historyFilter === 'ACTIVE') return req.status !== 'Resolved';
      if (historyFilter === 'RESOLVED') return req.status === 'Resolved';
      return true;
    });
  }, [sosRequests, historyFilter]);

  const isChairman = canUpdateSOSStatus(userRole);

  return (
    <div className="space-y-4 md:space-y-6">
      {/* MOBILE (< md): IMMEDIATE EMERGENCY CALLING HERO */}
      <div className="md:hidden bg-slate-900 border border-red-500/40 rounded-2xl p-3.5 space-y-2.5 shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center text-white shrink-0">
              <PhoneCall className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-black text-white truncate">SOS EMERGENCY</h1>
              <div className="text-[10px] font-mono text-slate-400 truncate">
                {schoolDetails.schoolCode} · {!isOnline ? 'Offline Dialing Ready' : 'GPS & Dialer Ready'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsSelectionPopupOpen(true)}
            className="min-h-[40px] px-2.5 py-1.5 bg-slate-800 border border-slate-700 text-slate-200 rounded-xl text-[11px] font-bold flex items-center gap-1 shrink-0"
          >
            <Layers className="w-3.5 h-3.5 text-blue-400" />
            <span>Guide</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            setPendingCallTarget({
              number: UNIFIED_EMERGENCY_NUMBER,
              serviceTitle: 'National Unified Emergency Helpline (112)',
              description: 'All-in-one India Police, Fire & Medical Emergency Response',
            })
          }
          className="w-full min-h-[52px] bg-red-600 hover:bg-red-500 text-white rounded-xl text-sm font-black flex items-center justify-center gap-2 shadow-lg shadow-red-600/35 border border-red-400 active:scale-[0.99]"
        >
          <Phone className="w-4 h-4 animate-bounce shrink-0" />
          <span>CALL 112 (UNIFIED EMERGENCY)</span>
        </button>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() =>
              setPendingCallTarget({
                number: '108',
                serviceTitle: 'Medical Emergency (108 Ambulance)',
                description: 'Medical Emergency helpline (108 / 102)',
              })
            }
            className="min-h-[46px] p-2 rounded-xl bg-rose-950/40 border border-rose-500/40 text-center flex flex-col items-center justify-center"
          >
            <span className="text-xs font-black font-mono text-white">108</span>
            <span className="text-[10px] text-rose-300 font-semibold">Medical</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setPendingCallTarget({
                number: '101',
                serviceTitle: 'Fire Emergency (101 Fire Brigade)',
                description: 'Municipal fire & rescue control room',
              })
            }
            className="min-h-[46px] p-2 rounded-xl bg-amber-950/40 border border-amber-500/40 text-center flex flex-col items-center justify-center"
          >
            <span className="text-xs font-black font-mono text-white">101</span>
            <span className="text-[10px] text-amber-300 font-semibold">Fire</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setPendingCallTarget({
                number: '112',
                serviceTitle: 'Police / Disaster Rescue (112)',
                description: 'Police rapid response & disaster rescue',
              })
            }
            className="min-h-[46px] p-2 rounded-xl bg-blue-950/40 border border-blue-500/40 text-center flex flex-col items-center justify-center"
          >
            <span className="text-xs font-black font-mono text-white">112</span>
            <span className="text-[10px] text-blue-300 font-semibold">Police / Rescue</span>
          </button>
        </div>

        {dialerHandoffNotice && (
          <div className="p-2.5 rounded-xl bg-blue-950/50 border border-blue-500/40 text-[11px] text-blue-200 flex items-start justify-between gap-2">
            <span>{dialerHandoffNotice}</span>
            <button
              type="button"
              onClick={() => setDialerHandoffNotice(null)}
              className="text-slate-300 font-bold shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* DESKTOP (>= md): Top Banner with Emergency Selection Popup & Permanent CALL 112 Button */}
      <div className="hidden md:flex bg-slate-900 border border-slate-800 rounded-xl p-5 flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center text-white shadow-lg shadow-red-600/30 shrink-0">
              <PhoneCall className="w-4 h-4" />
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-white">SOS EMERGENCY SYSTEM</h1>
            <span className="text-xs bg-red-600/20 text-red-300 border border-red-500/30 px-2 py-0.5 rounded font-mono">
              {schoolDetails.schoolCode}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Dispatch campus SOS requests with verified school address and GPS coordinates, or use Direct Emergency Calling separately anytime.
          </p>
        </div>

        {/* Permanent CALL 112 + Quick Selection Popup Actions */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsSelectionPopupOpen(true)}
            className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Layers className="w-4 h-4 text-blue-400" />
            <span>Emergency Selection Popup</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setPendingCallTarget({
                number: UNIFIED_EMERGENCY_NUMBER,
                serviceTitle: 'National Unified Emergency Helpline (112)',
                description: 'All-in-one India Police, Fire & Medical Emergency Response',
              })
            }
            className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-black flex items-center gap-2 shadow-xl shadow-red-600/40 border border-red-400 transition-transform active:scale-95 cursor-pointer"
          >
            <Phone className="w-4 h-4 animate-bounce shrink-0" />
            <span>CALL 112 (UNIFIED EMERGENCY)</span>
          </button>
        </div>
      </div>

      {/* SECTION 10 (DESKTOP >= md): PROMINENT DIRECT EMERGENCY CALLING PANEL */}
      <div className="hidden md:block bg-slate-900 border-2 border-red-500/40 rounded-xl p-5 space-y-4 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <PhoneCall className="w-4 h-4 text-red-400" />
              <h2 className="text-sm font-black text-white uppercase tracking-wider">
                Direct Emergency Calling (Voice Dialer)
              </h2>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                Available Even Without GPS or Internet
              </span>
              {!isOnline && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1">
                  <WifiOff className="w-3 h-3" />
                  <span>Offline Mode: Direct Calling Active</span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Calls are separate from the campus SOS log and always ask for your confirmation before opening your phone dialer or desktop calling app.
            </p>
          </div>

          {/* Permanent Unified 112 Pill Button Inside Direct Call Panel */}
          <button
            type="button"
            onClick={() =>
              setPendingCallTarget({
                number: UNIFIED_EMERGENCY_NUMBER,
                serviceTitle: 'Unified Emergency Number (112)',
                description: 'Police, Fire & Disaster unified emergency dispatch',
              })
            }
            className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-black flex items-center gap-2 shadow-lg shadow-red-600/30 border border-red-400 shrink-0 cursor-pointer"
          >
            <Phone className="w-3.5 h-3.5" />
            <span>CALL 112</span>
          </button>
        </div>

        {/* Highlighted Direct Numbers for Selected Emergency Category */}
        <div className="p-4 rounded-xl bg-slate-950/90 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase text-slate-400">
              Recommended Helpline for Selected Category: <strong className="text-white">{activeCategoryConfig.categoryTitle}</strong>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-2xl font-black font-mono text-red-400">
                {activeCategoryConfig.helplineDisplay}
              </span>
              <span className="text-xs text-slate-300">
                {activeCategoryConfig.serviceBadge} · Unified Backup: <strong className="text-white font-mono">112</strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeCategoryConfig.primaryCallOptions.map((opt) => (
              <button
                key={opt.number}
                type="button"
                onClick={() =>
                  setPendingCallTarget({
                    number: opt.number,
                    serviceTitle: `${activeCategoryConfig.categoryTitle} — ${opt.shortLabel}`,
                    description: opt.description,
                  })
                }
                className="px-4 py-2.5 rounded-xl bg-red-600/20 hover:bg-red-600 border border-red-500/60 text-red-100 hover:text-white text-xs font-black flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>{opt.label}</span>
              </button>
            ))}

            {activeCategoryConfig.helplineDisplay !== '112' && (
              <button
                type="button"
                onClick={() =>
                  setPendingCallTarget({
                    number: UNIFIED_EMERGENCY_NUMBER,
                    serviceTitle: `${activeCategoryConfig.categoryTitle} — Unified 112`,
                    description: 'National unified emergency escalation line',
                  })
                }
                className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5 text-red-400" />
                <span>Or Call 112</span>
              </button>
            )}
          </div>
        </div>

        {/* All 4 Direct Emergency Calling Quick Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() =>
              setPendingCallTarget({
                number: '108',
                serviceTitle: 'Medical Emergency (108 Ambulance)',
                description: 'Medical Emergency helpline (108 / 102)',
              })
            }
            className="p-3 rounded-xl bg-rose-950/30 hover:bg-rose-950/60 border border-rose-500/40 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-rose-300 text-xs font-bold">
              <span>Medical Emergency</span>
              <Phone className="w-3.5 h-3.5" />
            </div>
            <div className="text-base font-black font-mono text-white mt-1">108 / 102</div>
            <div className="text-[11px] text-slate-400">Tap to confirm &amp; dial 108</div>
          </button>

          <button
            type="button"
            onClick={() =>
              setPendingCallTarget({
                number: '101',
                serviceTitle: 'Fire Emergency (101 Fire Brigade)',
                description: 'Municipal fire & rescue control room',
              })
            }
            className="p-3 rounded-xl bg-amber-950/30 hover:bg-amber-950/60 border border-amber-500/40 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-amber-300 text-xs font-bold">
              <span>Fire Emergency</span>
              <Phone className="w-3.5 h-3.5" />
            </div>
            <div className="text-base font-black font-mono text-white mt-1">101</div>
            <div className="text-[11px] text-slate-400">Tap to confirm &amp; dial 101</div>
          </button>

          <button
            type="button"
            onClick={() =>
              setPendingCallTarget({
                number: '112',
                serviceTitle: 'Police Emergency (112)',
                description: 'Police rapid response & campus perimeter support',
              })
            }
            className="p-3 rounded-xl bg-blue-950/30 hover:bg-blue-950/60 border border-blue-500/40 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-blue-300 text-xs font-bold">
              <span>Police Emergency</span>
              <Phone className="w-3.5 h-3.5" />
            </div>
            <div className="text-base font-black font-mono text-white mt-1">112</div>
            <div className="text-[11px] text-slate-400">Tap to confirm &amp; dial 112</div>
          </button>

          <button
            type="button"
            onClick={() =>
              setPendingCallTarget({
                number: '112',
                serviceTitle: 'Disaster Rescue (112)',
                description: 'Disaster Rescue coordination via National 112',
              })
            }
            className="p-3 rounded-xl bg-emerald-950/30 hover:bg-emerald-950/60 border border-emerald-500/40 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-emerald-300 text-xs font-bold">
              <span>Disaster Rescue</span>
              <Phone className="w-3.5 h-3.5" />
            </div>
            <div className="text-base font-black font-mono text-white mt-1">112</div>
            <div className="text-[11px] text-slate-400">Tap to confirm &amp; dial 112</div>
          </button>
        </div>

        {/* Honest Dialer Handoff Banner (Never claims call connected) */}
        {dialerHandoffNotice && (
          <div className="p-3.5 rounded-xl bg-blue-950/40 border border-blue-500/40 text-xs text-blue-200 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              <PhoneCall className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
              <span>{dialerHandoffNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setDialerHandoffNotice(null)}
              className="text-slate-400 hover:text-white text-[11px] font-bold shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* STEP 1: 4 EMERGENCY CATEGORIES (2x2 compact cards on mobile, 4-col detailed on desktop) */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="text-xs font-bold text-slate-300 uppercase tracking-wider">
            Step 1: Select Emergency Category
          </div>
          <span className="hidden md:inline text-[11px] text-slate-400">
            Selecting a category updates the SOS form and Direct Call helpline automatically
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 md:gap-4">
          {SOS_CATEGORIES.map((svc) => {
            const isSelected = selectedService === svc.type;
            const Icon = CATEGORY_ICONS[svc.type];
            const firstCall = svc.primaryCallOptions[0];

            return (
              <div
                key={svc.type}
                onClick={() => handleSelectCategory(svc.type)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSelectCategory(svc.type);
                  }
                }}
                className={`p-3 md:p-4 rounded-xl border-2 text-left transition-all flex flex-col justify-between cursor-pointer ${
                  isSelected
                    ? `${svc.accentBorder} bg-slate-800/90 shadow-xl ring-2 ring-white/10`
                    : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2 md:mb-3">
                    <div className={`w-9 h-9 md:w-10 md:h-10 rounded-lg flex items-center justify-center ${svc.accentBg} ${svc.accentText}`}>
                      <Icon className="w-4 h-4 md:w-5 md:h-5" />
                    </div>
                    {isSelected && (
                      <span className="flex items-center gap-1 text-[10px] md:text-[11px] font-bold text-emerald-400 bg-emerald-500/10 px-1.5 md:px-2 py-0.5 rounded">
                        <Check className="w-3 h-3" /> <span className="hidden sm:inline">Selected</span>
                      </span>
                    )}
                  </div>
                  <h3 className="text-xs md:text-sm font-bold text-white leading-tight mb-0.5">
                    <span className="hidden md:inline">{svc.stepNumber}. </span>
                    {svc.categoryTitle}
                  </h3>
                  <div className="text-[10px] md:text-[11px] font-medium text-slate-400 mb-1 truncate">
                    {svc.serviceBadge}
                  </div>
                  <p className="hidden md:block text-xs text-slate-400 leading-snug">{svc.description}</p>
                </div>

                <div className="mt-2.5 md:mt-4 pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] gap-1.5">
                  <span className="text-slate-400 font-mono text-[10px] md:text-[11px]">
                    {svc.helplineDisplay}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPendingCallTarget({
                        number: firstCall.number,
                        serviceTitle: `${svc.categoryTitle} (${svc.serviceBadge})`,
                        description: firstCall.description,
                      });
                    }}
                    className="min-h-[34px] md:min-h-0 px-2 py-1 rounded-lg bg-red-600/20 hover:bg-red-600 text-red-200 hover:text-white border border-red-500/40 font-bold flex items-center gap-1 transition-colors cursor-pointer text-[10px] md:text-[11px]"
                  >
                    <Phone className="w-3 h-3" />
                    <span>{firstCall.shortLabel}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* STEP 2: EMERGENCY REQUEST FORM & REGISTERED SCHOOL / GPS PREVIEW */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-6 items-start">
        {/* Form Column */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-3.5 md:space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 md:pb-3 border-b border-slate-800">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white">Step 2: Send Campus SOS</h3>
              <p className="hidden md:block text-[11px] text-slate-400">
                Includes your registered school address and campus GPS coordinates
              </p>
            </div>
            <span className="text-xs font-mono bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded border border-blue-500/30 shrink-0">
              {activeCategoryConfig.categoryTitle}
            </span>
          </div>

          <form onSubmit={handleReviewSOS} className="space-y-3.5 md:space-y-4 text-xs">
            {/* Registered School Address Integration Banner (Compact accordion on < md, always open on md+) */}
            <div className="p-3 md:p-3.5 rounded-xl bg-slate-950 border border-blue-500/30 space-y-1">
              <button
                type="button"
                onClick={() => setMobileShowSchoolAddr((p) => !p)}
                className="w-full md:pointer-events-none flex items-center justify-between gap-2 text-left"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-blue-300 min-w-0">
                  <Building2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span className="truncate">{schoolDetails.schoolName}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-mono text-[10px] text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                    {schoolDetails.schoolCode}
                  </span>
                  <span className="md:hidden text-slate-400">
                    {mobileShowSchoolAddr ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </span>
                </div>
              </button>
              <div className={`${mobileShowSchoolAddr ? 'block' : 'hidden md:block'} text-[11px] text-slate-300 leading-relaxed pt-1`}>
                {schoolDetails.formattedAddress}
              </div>
            </div>

            {/* Caller Name & Incident Type */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  User Name / Caller ID *
                </label>
                <input
                  type="text"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  required
                  placeholder="e.g. Aryan Patel (Student) or Mrs. Priya Nair"
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-base md:text-xs text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Incident Classification *
                </label>
                <select
                  value={emergencyType}
                  onChange={(e) => setEmergencyType(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-base md:text-xs text-white focus:outline-none focus:border-red-500"
                >
                  {activeCategoryConfig.emergencyTypeOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                  <option value="Other Critical Emergency">Other Critical Emergency</option>
                </select>
              </div>
            </div>

            {/* Current Location + GET MY LOCATION BUTTON */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label className="text-slate-300 font-semibold">
                  Specific Building / Room Location *
                </label>
                <button
                  type="button"
                  onClick={handleGetLocation}
                  disabled={isLocatingGps}
                  className="px-2.5 py-1.5 sm:py-1 bg-blue-600/20 hover:bg-blue-600/30 disabled:opacity-60 text-blue-300 border border-blue-500/40 rounded-md font-semibold text-[11px] flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  <span>{isLocatingGps ? 'DETECTING GPS...' : 'DETECT GPS LOCATION'}</span>
                </button>
              </div>

              <input
                type="text"
                value={locationText}
                onChange={(e) => setLocationText(e.target.value)}
                required
                placeholder="e.g. Academic Block A, 1st Floor Corridor / Near Science Lab"
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-base md:text-xs text-white focus:outline-none focus:border-red-500"
              />

              {geoStatus && (
                <div className="mt-1.5 text-[11px] text-emerald-400 font-mono flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 shrink-0" />
                  <span>{geoStatus}</span>
                </div>
              )}
            </div>

            {/* Emergency Message */}
            <div>
              <label className="block text-slate-300 font-semibold mb-1">
                Emergency Message / Immediate Situation *
              </label>
              <textarea
                rows={3}
                value={emergencyMessage}
                onChange={(e) => setEmergencyMessage(e.target.value)}
                required
                placeholder="Describe the urgent situation concisely..."
                className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-base md:text-xs text-white focus:outline-none focus:border-red-500"
              />
            </div>

            {/* Additional Information */}
            <div>
              <label className="block text-slate-300 font-semibold mb-1">
                Additional Information (People count, obstacles, landmarks)
              </label>
              <input
                type="text"
                value={additionalInfo}
                onChange={(e) => setAdditionalInfo(e.target.value)}
                placeholder="e.g. 2 students near East Staircase; smoke rising from ground floor."
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-base md:text-xs text-white focus:outline-none focus:border-red-500"
              />
            </div>

            {/* REVIEW & SEND SOS REQUEST BUTTON (Opens Confirmation Interface) */}
            <div className="pt-2">
              <button
                type="submit"
                className="w-full py-3.5 bg-gradient-to-r from-red-600 via-rose-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white rounded-xl font-black text-sm tracking-wide shadow-xl shadow-red-600/30 flex items-center justify-center gap-2 border border-red-400 transition-transform active:scale-[0.99] cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>REVIEW &amp; SEND SOS REQUEST</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Geolocation & Confirmation Receipt (Collapsible Radar on < md) */}
        <div className="lg:col-span-5 space-y-3 md:space-y-4">
          {/* Emergency Confirmation Receipt (Always visible when present) */}
          {latestSubmittedSOS && (
            <div className="bg-emerald-950/40 border-2 border-emerald-500/60 rounded-xl p-4 space-y-3 shadow-xl animate-in fade-in">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  <div>
                    <h4 className="text-xs font-bold text-white">SOS Request Dispatched</h4>
                    <div className="text-[11px] font-mono text-emerald-300">
                      Tracking ID: {latestSubmittedSOS.id}
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-mono bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded border border-emerald-500/30">
                  {latestSubmittedSOS.status}
                </span>
              </div>

              <div className="space-y-1.5 text-xs text-slate-300 bg-slate-900/80 p-3 rounded-lg border border-slate-800">
                <div className="flex flex-wrap justify-between gap-1.5 min-w-0">
                  <span className="text-slate-400 shrink-0">Category:</span>
                  <span className="font-bold text-white">{latestSubmittedSOS.service}</span>
                </div>
                <div className="flex flex-wrap justify-between gap-1.5 min-w-0">
                  <span className="text-slate-400 shrink-0">School:</span>
                  <span className="text-white text-right truncate max-w-full">{latestSubmittedSOS.schoolName}</span>
                </div>
                <div className="flex flex-wrap justify-between gap-1.5 min-w-0">
                  <span className="text-slate-400 shrink-0">Location:</span>
                  <span className="text-white text-right truncate max-w-full">{latestSubmittedSOS.location}</span>
                </div>
                <div className="flex flex-wrap justify-between gap-1.5 min-w-0">
                  <span className="text-slate-400 shrink-0">Notification:</span>
                  <span className="font-semibold text-amber-300 flex items-center gap-1">
                    <BellRing className="w-3 h-3 shrink-0" />
                    <span>Sent to Chairman &amp; Marshals</span>
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* GPS Geofence Preview Card (Accordion on < md, always open on md+) */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 md:p-4 space-y-3">
            <button
              type="button"
              onClick={() => setMobileShowRadar((p) => !p)}
              className="w-full md:pointer-events-none flex items-center justify-between gap-2 pb-1 md:pb-2 md:border-b md:border-slate-800 text-left"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                <MapPin className="w-4 h-4 text-rose-500" />
                <span>GPS &amp; Registered School Geofence</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[10px] font-mono text-slate-400">
                  {coords ? `${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)}` : 'GPS Offline'}
                </span>
                <span className="md:hidden text-slate-400">
                  {mobileShowRadar ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </span>
              </div>
            </button>

            <div className={`${mobileShowRadar ? 'block' : 'hidden md:block'} space-y-3`}>
              {/* Visual Mini Map Radar */}
              <div className="relative w-full h-44 rounded-lg bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center">
                <div className="absolute w-36 h-36 rounded-full border border-blue-500/20" />
                <div className="absolute w-24 h-24 rounded-full border border-blue-500/30" />
                <div className="absolute w-12 h-12 rounded-full border border-blue-500/40" />
                <div className="absolute w-full h-[1px] bg-blue-500/15" />
                <div className="absolute h-full w-[1px] bg-blue-500/15" />

                <div className="relative z-10 flex flex-col items-center px-3 text-center">
                  <span className="w-5 h-5 rounded-full bg-red-600 border-2 border-white flex items-center justify-center text-white shadow-xl animate-pulse">
                    <MapPin className="w-3 h-3" />
                  </span>
                  <span className="mt-1.5 text-[10px] font-bold text-white bg-slate-900/95 border border-slate-700 px-2.5 py-0.5 rounded shadow max-w-[240px] truncate">
                    {schoolDetails.schoolName}
                  </span>
                  <span className="mt-1 text-[10px] text-slate-300 bg-slate-950/90 px-2 py-0.5 rounded max-w-[230px] truncate">
                    {locationText}
                  </span>
                </div>
              </div>

              <div className="text-[11px] text-slate-400 flex items-center justify-between">
                <span>{schoolDetails.cityStatePin}</span>
                <span className="text-emerald-400 font-medium">
                  {gpsAccuracyMeters ? `Accuracy: ±${gpsAccuracyMeters}m` : 'School Address Verified'}
                </span>
              </div>
            </div>
          </div>

          {/* Clear Frontend / Direct Calling Disclaimer */}
          <div className="hidden md:block p-3.5 bg-slate-900/80 border border-slate-800 rounded-xl space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Important Emergency Dispatch Notice</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Submitting an SOS logs the incident inside the campus emergency queue and notifies Chairman &amp; Floor Marshals locally (demo persistence). To reach municipal ambulances, fire, or police immediately by voice, use the <strong>Direct Emergency Calling</strong> buttons or dial <strong>112</strong>.
            </p>
          </div>
        </div>
      </div>

      {/* STEP 3: SOS TRACKING, PERMISSIONS & HISTORY TABLE */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 md:pb-3 md:border-b md:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <FileText className="w-4 h-4 text-blue-400 shrink-0" />
              <h3 className="text-sm font-bold text-white">SOS Queue &amp; History</h3>
              <span className="text-xs font-mono text-slate-400">
                ({filteredSosHistory.length})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMobileShowHistory((p) => !p)}
              className="md:hidden min-h-[36px] px-2.5 py-1 bg-slate-800 border border-slate-700 text-slate-200 rounded-lg text-[11px] font-bold flex items-center gap-1"
            >
              <span>{mobileShowHistory ? 'Hide' : 'View'}</span>
              {mobileShowHistory ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className={`${mobileShowHistory ? 'flex' : 'hidden md:flex'} flex-wrap items-center gap-2`}>
            {!isChairman && (
              <span className="text-[11px] text-slate-400 bg-slate-950 border border-slate-800 px-2.5 py-1 rounded-lg flex items-center gap-1.5">
                <Lock className="w-3 h-3 text-amber-400" />
                <span>Chairman controls status resolution</span>
              </span>
            )}
            <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-0.5 text-[11px]">
              {(['ALL', 'ACTIVE', 'RESOLVED'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setHistoryFilter(tab)}
                  className={`px-2.5 py-1.5 sm:py-1 rounded-md font-bold transition-colors cursor-pointer ${
                    historyFilter === tab
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab === 'ALL' ? 'All' : tab === 'ACTIVE' ? 'Active' : 'Resolved'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Mobile Card View */}
        <div className={`${mobileShowHistory ? 'block' : 'hidden'} md:hidden space-y-3`}>
          {filteredSosHistory.map((req) => (
            <div
              key={req.id}
              className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800 space-y-2.5 text-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono font-bold text-white">{req.id}</div>
                  <div className="text-[11px] text-slate-400">{req.timestamp}</div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 ${
                    req.status === 'Resolved'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : req.status === 'Dispatched'
                      ? 'bg-blue-500/20 text-blue-300'
                      : req.status === 'Verifying'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {req.status}
                </span>
              </div>

              <div className="space-y-1">
                <div className="font-semibold text-white">
                  {req.service} <span className="text-slate-400 font-normal">· {req.emergencyType}</span>
                </div>
                <div className="text-slate-200 font-medium">
                  {req.userName} <span className="text-[10px] font-mono text-slate-400">({req.userRole})</span>
                </div>
                <div className="text-slate-300">{req.location}</div>
                {req.schoolName && (
                  <div className="text-[11px] text-blue-300">
                    {req.schoolName} {req.schoolCode ? `(${req.schoolCode})` : ''}
                  </div>
                )}
                <p className="text-slate-300 leading-relaxed pt-1">{req.message}</p>
                {req.additionalInfo && (
                  <div className="text-[11px] text-slate-400">{req.additionalInfo}</div>
                )}
                {req.assignedUnit && (
                  <div className="text-[11px] text-emerald-400">Assigned: {req.assignedUnit}</div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-800/80">
                {isChairman ? (
                  req.status !== 'Resolved' ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={unitDrafts[req.id] || ''}
                        onChange={(e) =>
                          setUnitDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder="Assign unit (optional)"
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-base md:text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        {req.status === 'Received' && (
                          <button
                            type="button"
                            onClick={() => updateSOSStatus(req.id, 'Verifying')}
                            className="flex-1 min-h-[40px] px-3 py-2 bg-amber-600/25 hover:bg-amber-600 text-amber-200 hover:text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Verify
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            updateSOSStatus(
                              req.id,
                              'Dispatched',
                              unitDrafts[req.id]?.trim() || 'Campus Rapid Response Marshal'
                            )
                          }
                          className="flex-1 min-h-[40px] px-3 py-2 bg-blue-600/25 hover:bg-blue-600 text-blue-200 hover:text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Dispatch
                        </button>
                        <button
                          type="button"
                          onClick={() => updateSOSStatus(req.id, 'Resolved')}
                          className="flex-1 min-h-[40px] px-3 py-2 bg-emerald-600/30 hover:bg-emerald-600 text-emerald-200 hover:text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Resolve
                        </button>
                      </div>
                    </div>
                  ) : (
                    <span className="text-xs text-emerald-400 font-semibold">Closed</span>
                  )
                ) : (
                  <span className="text-xs text-slate-500">Chairman View Only</span>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px] font-mono">
                <th className="py-2.5 px-3">Req ID / Time</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Caller</th>
                <th className="py-2.5 px-3">School &amp; Location</th>
                <th className="py-2.5 px-3">Emergency Note</th>
                <th className="py-2.5 px-3">Status &amp; Unit</th>
                <th className="py-2.5 px-3 text-right">Chairman Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {filteredSosHistory.map((req) => (
                <tr key={req.id} className="hover:bg-slate-800/40 transition-colors align-top">
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="font-mono font-bold text-white">{req.id}</div>
                    <div className="text-[10px] text-slate-400">{req.timestamp}</div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="font-semibold text-white">{req.service}</div>
                    <div className="text-[10px] text-slate-400">{req.emergencyType}</div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="text-slate-200 font-medium">{req.userName}</div>
                    <div className="text-[10px] font-mono text-slate-400">{req.userRole}</div>
                  </td>
                  <td className="py-3 px-3 max-w-[230px]">
                    <div className="text-slate-200 font-medium">{req.location}</div>
                    {req.schoolName && (
                      <div className="text-[10px] text-blue-300 truncate" title={req.schoolAddress || req.schoolName}>
                        {req.schoolName} {req.schoolCode ? `(${req.schoolCode})` : ''}
                      </div>
                    )}
                    {req.latitude !== undefined && req.longitude !== undefined && (
                      <div className="text-[10px] font-mono text-slate-400">
                        {req.latitude.toFixed(4)}, {req.longitude.toFixed(4)}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3 text-slate-300 max-w-xs">
                    <p className="line-clamp-2">{req.message}</p>
                    {req.additionalInfo && (
                      <div className="text-[10px] text-slate-400 mt-0.5 truncate">{req.additionalInfo}</div>
                    )}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold inline-block ${
                        req.status === 'Resolved'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : req.status === 'Dispatched'
                          ? 'bg-blue-500/20 text-blue-300'
                          : req.status === 'Verifying'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {req.status}
                    </span>
                    {req.assignedUnit && (
                      <div className="text-[10px] text-emerald-400 mt-1">{req.assignedUnit}</div>
                    )}
                    {req.statusUpdatedAt && (
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        {req.statusUpdatedAt}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    {isChairman ? (
                      req.status !== 'Resolved' ? (
                        <div className="flex flex-col items-end gap-1.5">
                          <div className="flex items-center gap-1">
                            {req.status === 'Received' && (
                              <button
                                type="button"
                                onClick={() => updateSOSStatus(req.id, 'Verifying')}
                                className="px-2 py-1 bg-amber-600/25 hover:bg-amber-600 text-amber-200 hover:text-white rounded text-[11px] font-semibold transition-colors cursor-pointer"
                              >
                                Verify
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                updateSOSStatus(
                                  req.id,
                                  'Dispatched',
                                  unitDrafts[req.id]?.trim() || 'Campus Rapid Response Marshal'
                                )
                              }
                              className="px-2 py-1 bg-blue-600/25 hover:bg-blue-600 text-blue-200 hover:text-white rounded text-[11px] font-semibold transition-colors cursor-pointer"
                            >
                              Dispatch
                            </button>
                            <button
                              type="button"
                              onClick={() => updateSOSStatus(req.id, 'Resolved')}
                              className="px-2 py-1 bg-emerald-600/30 hover:bg-emerald-600 text-emerald-200 hover:text-white rounded text-[11px] font-semibold transition-colors cursor-pointer"
                            >
                              Resolve
                            </button>
                          </div>
                          <input
                            type="text"
                            value={unitDrafts[req.id] || ''}
                            onChange={(e) =>
                              setUnitDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                            }
                            placeholder="Assign unit (optional)"
                            className="w-36 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[10px] text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                          />
                        </div>
                      ) : (
                        <span className="text-[11px] text-emerald-400 font-semibold">Closed</span>
                      )
                    ) : (
                      <span className="text-[11px] text-slate-500">View Only</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* SOS Emergency Category Selection Popup */}
      <SosSelectionModal
        isOpen={isSelectionPopupOpen}
        selectedService={selectedService}
        onClose={() => setIsSelectionPopupOpen(false)}
        onSelectCategory={(svc, proceed) => handleSelectCategory(svc, proceed)}
        onRequestDirectCall={(target) => {
          setIsSelectionPopupOpen(false);
          setPendingCallTarget(target);
        }}
      />

      {/* SOS Dispatch Confirmation Interface Modal */}
      <SosConfirmationModal
        isOpen={isSosConfirmOpen}
        service={selectedService}
        emergencyType={emergencyType}
        userName={userName}
        userRole={userRole}
        locationText={locationText}
        coords={coords}
        gpsAccuracyMeters={gpsAccuracyMeters}
        message={emergencyMessage}
        additionalInfo={additionalInfo}
        schoolDetails={schoolDetails}
        onCancel={() => setIsSosConfirmOpen(false)}
        onConfirmSubmit={handleConfirmSubmitSOS}
        onRequestDirectCall={(target) => {
          setIsSosConfirmOpen(false);
          setPendingCallTarget(target);
        }}
      />

      {/* Direct Emergency Call Confirmation Modal (tel: links) */}
      <DirectCallConfirmModal
        target={pendingCallTarget}
        schoolDetails={schoolDetails}
        gpsLabel={
          coords
            ? `${coords.lat.toFixed(5)}° N, ${coords.lng.toFixed(5)}° E${gpsAccuracyMeters ? ` (±${gpsAccuracyMeters}m)` : ''}`
            : null
        }
        onClose={() => setPendingCallTarget(null)}
        onDialerOpened={handleDialerOpened}
      />
    </div>
  );
};
