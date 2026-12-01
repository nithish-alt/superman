import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  UserRole,
  PageId,
  CampusMarker,
  BlockedZone,
  EmergencyAlert,
  StudentRecord,
  TeacherRecord,
  SOSRequest,
  ChatMessage,
  ChatGroup,
  DisasterCategory,
  TeacherSafetyStatus,
  SchoolRecord,
  AuthUser,
  TeacherApprovalRequest,
  ChairmanRegistrationFormData,
  TeacherRegistrationFormData,
} from '../types';
import {
  updateTeacherSafetyRecord,
  resetAllTeacherStatusesToNotResponded,
} from '../services/safetyStatusService';
import {
  getLegacySchoolCodeHints,
  generateSchoolCode,
} from '../services/authService';
import {
  type AuthLifecycleStatus,
  type RosterTeacherEntry,
  type UnifiedInstitutionRecord,
  type UnifiedMemberRecord,
  subscribeToFirebaseAuthState,
  resolveAuthenticatedSession,
  signInWithEmailUnified,
  signInWithGoogleUnified,
  registerEmailAccountUnified,
  resendVerificationEmailUnified,
  reloadVerifiedFirebaseUser,
  sendPasswordResetUnified,
  signOutUnified,
  linkGoogleToCurrentUser,
  linkPasswordToCurrentUser,
  createChairmanInstitutionAtomically,
  submitTeacherJoinRequestAtomically,
  recoverExistingSchoolSessionByCode,
  subscribeChairmanTeacherRoster,
  updateTeacherMembershipStatus,
  mapFirebaseAuthError,
} from '../services/firebaseAuthService';
import { addApprovedTeacherToDefaultChannels } from '../services/messagingFirebaseService';
import type { User } from 'firebase/auth';
import {
  getSavedSOSRequests,
  saveSOSRequests,
  resolveRegisteredSchoolForSOS,
  canUpdateSOSStatus,
  canAssignSOSUnit,
} from '../services/sosService';
import { soundEngine } from '../utils/soundEngine';
import {
  DEFAULT_CAMPUS_IMAGE,
  KINGSTON_CAMPUS_IMAGE,
  KINGSTON_MARKERS,
  INITIAL_MARKERS,
  INITIAL_BLOCKED_ZONES,
  INITIAL_ALERTS,
  INITIAL_STUDENTS,
  INITIAL_TEACHERS,
  INITIAL_CHAT_GROUPS,
  INITIAL_CHAT_MESSAGES,
} from '../data/mockData';

export interface CampusOrigin {
  x: number;
  y: number;
  name: string;
}

export type AuthViewMode =
  | 'WELCOME'
  | 'CHAIRMAN_REGISTER'
  | 'TEACHER_REGISTER'
  | 'CHAIRMAN_LOGIN'
  | 'TEACHER_LOGIN';

interface AppContextType {
  // Navigation & Role
  userRole: UserRole;
  setUserRole: (role: UserRole) => void;
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  isSidebarCollapsed: boolean;
  setIsSidebarCollapsed: (collapsed: boolean) => void;
  isMobileSidebarOpen: boolean;
  setIsMobileSidebarOpen: (open: boolean) => void;

  // Unified Firebase Authentication, Membership & Onboarding
  authLoading: boolean;
  authLifecycleStatus: AuthLifecycleStatus;
  firebaseUser: User | null;
  authProviderIds: string[];
  activeInstitution: UnifiedInstitutionRecord | null;
  activeMember: UnifiedMemberRecord | null;
  chairmanRoster: RosterTeacherEntry[];
  pendingChairmanDraft: Omit<ChairmanRegistrationFormData, 'password' | 'confirmPassword' | 'otp'> | null;
  pendingTeacherDraft: Omit<TeacherRegistrationFormData, 'password' | 'confirmPassword' | 'otp'> | null;
  newlyCreatedSchool: { school: SchoolRecord; user: AuthUser } | null;
  clearNewlyCreatedSchool: () => void;
  currentUser: AuthUser | null;
  registeredSchools: SchoolRecord[];
  teacherApprovalRequests: TeacherApprovalRequest[];
  isSessionAuthenticated: boolean;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  authInitialView: AuthViewMode;
  setAuthInitialView: (view: AuthViewMode) => void;
  openAuthModal: (view?: AuthViewMode) => void;
  signInWithEmail: (email: string, password: string) => Promise<{ success: boolean; message?: string; lifecycleStatus?: AuthLifecycleStatus }>;
  signInWithGoogle: () => Promise<{ success: boolean; message?: string; lifecycleStatus?: AuthLifecycleStatus }>;
  sendPasswordReset: (email: string) => Promise<{ success: boolean; message?: string }>;
  resendVerificationEmail: () => Promise<{ success: boolean; message?: string }>;
  checkVerificationAndRefresh: () => Promise<{ verified: boolean; lifecycleStatus: AuthLifecycleStatus; message?: string }>;
  linkGoogleAccount: () => Promise<{ success: boolean; message?: string }>;
  linkPasswordAccount: (password: string) => Promise<{ success: boolean; message?: string }>;
  recoverSchoolByCode: (schoolCode: string) => Promise<{ success: boolean; message?: string }>;
  logoutUser: () => Promise<void>;
  registerChairmanSchool: (
    data: ChairmanRegistrationFormData
  ) => Promise<{ status: 'SCHOOL_CREATED' | 'EMAIL_VERIFICATION_SENT'; school?: SchoolRecord; user?: AuthUser }>;
  registerTeacherRequest: (
    data: TeacherRegistrationFormData
  ) => Promise<{ status: 'REQUEST_SUBMITTED' | 'EMAIL_VERIFICATION_SENT'; request?: TeacherApprovalRequest; user?: AuthUser }>;
  approveTeacherRequest: (requestId: string) => Promise<void>;
  rejectTeacherRequest: (requestId: string) => Promise<void>;
  revokeTeacherAccess: (requestId: string) => Promise<void>;

  // Emergency Mode & Real-time Live Drill
  emergencyStatus: 'Normal' | 'Warning' | 'Evacuation Active';
  setEmergencyStatus: (status: 'Normal' | 'Warning' | 'Evacuation Active') => void;
  activeDisasterType: DisasterCategory;
  setActiveDisasterType: (disaster: DisasterCategory) => void;
  isSirenPlaying: boolean;
  toggleSiren: () => void;
  isLiveDrillActive: boolean;
  drillElapsedSeconds: number;
  toggleLiveDrill: () => void;
  resetLiveDrill: () => void;
  speakInstruction: (text: string) => void;

  // Map Management & Custom School Photo
  satelliteMapImage: string;
  setSatelliteMapImage: (imgUrl: string) => void;
  resetSatelliteMapToDefault: () => void;
  deleteCustomPhoto: () => void;
  isCustomPhotoUploaded: boolean;
  loadKingstonCampusPreset: () => void;
  loadModelCampusPreset: () => void;
  markers: CampusMarker[];
  addMarker: (marker: Omit<CampusMarker, 'id'>) => CampusMarker;
  updateMarker: (id: string, updates: Partial<CampusMarker>) => void;
  deleteMarker: (id: string) => void;
  customOrigin: CampusOrigin;
  setCustomOrigin: (origin: CampusOrigin) => void;

  // Blocked / Unsafe Zones
  blockedZones: BlockedZone[];
  addBlockedZone: (zone: Omit<BlockedZone, 'id'>) => void;
  removeBlockedZone: (id: string) => void;

  // Evacuation Selection
  evacuationTargetType: 'EXIT' | 'ASSEMBLY';
  setEvacuationTargetType: (type: 'EXIT' | 'ASSEMBLY') => void;
  selectedMarkerId: string | null;
  setSelectedMarkerId: (id: string | null) => void;

  // SOS Emergency
  sosRequests: SOSRequest[];
  submitSOSRequest: (req: Omit<SOSRequest, 'id' | 'timestamp' | 'status'>) => string;
  updateSOSStatus: (id: string, status: SOSRequest['status'], assignedUnit?: string) => void;

  // Alerts
  alerts: EmergencyAlert[];
  sendEmergencyAlert: (newAlert: Omit<EmergencyAlert, 'id' | 'timestamp' | 'status' | 'acknowledgedCount'>) => void;
  acknowledgeAlert: (alertId: string) => void;

  // Student & Teacher Tracking
  students: StudentRecord[];
  updateStudentStatus: (studentId: string, status: StudentRecord['evacuationStatus']) => void;
  teachers: TeacherRecord[];
  updateTeacherStatus: (teacherId: string, status: TeacherRecord['evacuationStatus']) => void;
  activeReportingTeacherId: string;
  setActiveReportingTeacherId: (id: string) => void;
  updateTeacherSafetyStatus: (teacherId: string, status: TeacherSafetyStatus, messageNote?: string) => void;
  resetAllTeacherSafetyStatuses: () => void;

  // Messaging
  chatGroups: ChatGroup[];
  chatMessages: ChatMessage[];
  selectedGroupId: string;
  setSelectedGroupId: (id: string) => void;
  sendChatMessage: (text: string, isAlert?: boolean, attachmentName?: string) => void;

  // Notifications & Real-Time Feed
  notifications: Array<{ id: string; title: string; message: string; timestamp: string; isRead: boolean; type: string }>;
  markNotificationAsRead: (id: string) => void;
  clearAllNotifications: () => void;

  // Quick Action Helpers
  triggerEvacuationQuickAction: (target: 'EXIT' | 'ASSEMBLY') => void;
  confirmStudentSafetyQuickAction: (studentName?: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

// Web Audio API emergency siren synthesizer
class EmergencySirenSynthesizer {
  private ctx: AudioContext | null = null;
  private osc: OscillatorNode | null = null;
  private gain: GainNode | null = null;
  private timer: number | null = null;
  private isHigh: boolean = false;

  start() {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.osc = this.ctx.createOscillator();
      this.gain = this.ctx.createGain();

      this.osc.type = 'sawtooth';
      this.osc.frequency.setValueAtTime(550, this.ctx.currentTime);
      this.gain.gain.setValueAtTime(0.08, this.ctx.currentTime);

      this.osc.connect(this.gain);
      this.gain.connect(this.ctx.destination);
      this.osc.start();

      this.timer = window.setInterval(() => {
        if (!this.osc || !this.ctx) return;
        this.isHigh = !this.isHigh;
        const targetFreq = this.isHigh ? 880 : 480;
        this.osc.frequency.exponentialRampToValueAtTime(targetFreq, this.ctx.currentTime + 0.45);
      }, 500);
    } catch {
      // AudioContext unavailable
    }
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.osc) {
      try {
        this.osc.stop();
        this.osc.disconnect();
      } catch {
        // already stopped
      }
      this.osc = null;
    }
    if (this.ctx) {
      try {
        this.ctx.close();
      } catch {
        // ignore
      }
      this.ctx = null;
    }
  }
}

const sirenSynth = new EmergencySirenSynthesizer();

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [authLifecycleStatus, setAuthLifecycleStatus] = useState<AuthLifecycleStatus>('LOADING');
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authProviderIds, setAuthProviderIds] = useState<string[]>([]);
  const [activeInstitution, setActiveInstitution] = useState<UnifiedInstitutionRecord | null>(null);
  const [activeMember, setActiveMember] = useState<UnifiedMemberRecord | null>(null);
  const [chairmanRoster, setChairmanRoster] = useState<RosterTeacherEntry[]>([]);
  const [pendingChairmanDraft, setPendingChairmanDraft] = useState<
    Omit<ChairmanRegistrationFormData, 'password' | 'confirmPassword' | 'otp'> | null
  >(null);
  const [pendingTeacherDraft, setPendingTeacherDraft] = useState<
    Omit<TeacherRegistrationFormData, 'password' | 'confirmPassword' | 'otp'> | null
  >(null);
  const [newlyCreatedSchool, setNewlyCreatedSchool] = useState<{
    school: SchoolRecord;
    user: AuthUser;
  } | null>(null);

  const [isSessionAuthenticated, setIsSessionAuthenticated] = useState<boolean>(false);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [registeredSchools, setRegisteredSchools] = useState<SchoolRecord[]>([]);
  const [teacherApprovalRequests, setTeacherApprovalRequests] = useState<TeacherApprovalRequest[]>([]);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authInitialView, setAuthInitialView] = useState<AuthViewMode>('WELCOME');

  const [userRoleState, setUserRoleState] = useState<UserRole>('TEACHER');
  const userRole = userRoleState;
  // Server-enforced RBAC: client components cannot escalate or override Firebase-derived role
  const setUserRole = (_role: UserRole) => {
    // Intentionally locked to authoritative Firestore member role
  };

  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  const [emergencyStatus, setEmergencyStatus] = useState<'Normal' | 'Warning' | 'Evacuation Active'>('Warning');
  const [activeDisasterType, setActiveDisasterType] = useState<DisasterCategory>('Cyclone');
  const [isSirenPlaying, setIsSirenPlaying] = useState<boolean>(false);

  // Real-time live drill mode & elapsed timer
  const [isLiveDrillActive, setIsLiveDrillActive] = useState<boolean>(false);
  const [drillElapsedSeconds, setDrillElapsedSeconds] = useState<number>(0);

  // Initialize satellite map from localStorage if available, defaulting to standard school campus
  const [satelliteMapImage, setSatelliteMapImageState] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('suraksha_custom_satellite_map');
      return saved || DEFAULT_CAMPUS_IMAGE;
    } catch {
      return DEFAULT_CAMPUS_IMAGE;
    }
  });

  const [markers, setMarkersState] = useState<CampusMarker[]>(() => {
    try {
      const saved = localStorage.getItem('suraksha_custom_markers');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      return INITIAL_MARKERS;
    } catch {
      return INITIAL_MARKERS;
    }
  });

  const [customOrigin, setCustomOriginState] = useState<CampusOrigin>(() => {
    try {
      const saved = localStorage.getItem('suraksha_custom_origin');
      if (saved) return JSON.parse(saved);
      return { x: 48, y: 28, name: 'Main Academic Block (Room 102)' };
    } catch {
      return { x: 48, y: 28, name: 'Main Academic Block (Room 102)' };
    }
  });

  const setSatelliteMapImage = (imgUrl: string) => {
    if (userRole === 'TEACHER') return;
    setSatelliteMapImageState(imgUrl);
    try {
      localStorage.setItem('suraksha_custom_satellite_map', imgUrl);
    } catch {
      // LocalStorage quota safety
    }
  };

  const setCustomOrigin = (origin: CampusOrigin) => {
    setCustomOriginState(origin);
    try {
      localStorage.setItem('suraksha_custom_origin', JSON.stringify(origin));
    } catch {
      // ignore
    }
  };

  const loadModelCampusPreset = () => {
    if (userRole === 'TEACHER') return;
    setSatelliteMapImageState(DEFAULT_CAMPUS_IMAGE);
    setMarkersState(INITIAL_MARKERS);
    setCustomOriginState({ x: 48, y: 28, name: 'Main Academic Block (Room 102)' });
    setSelectedMarkerIdState('marker-gate-1');
    setEvacuationTargetTypeState('EXIT');
    try {
      localStorage.setItem('suraksha_custom_satellite_map', DEFAULT_CAMPUS_IMAGE);
      localStorage.setItem('suraksha_custom_markers', JSON.stringify(INITIAL_MARKERS));
      localStorage.setItem('suraksha_custom_origin', JSON.stringify({ x: 48, y: 28, name: 'Main Academic Block (Room 102)' }));
    } catch {
      // ignore
    }
    speakInstruction('Loaded School Campus Cadastre with walking directions.');
  };

  const loadKingstonCampusPreset = () => {
    loadModelCampusPreset();
  };

  const resetSatelliteMapToDefault = () => {
    loadModelCampusPreset();
  };

  const isCustomPhotoUploaded = Boolean(
    satelliteMapImage &&
      (satelliteMapImage.startsWith('data:') || satelliteMapImage !== DEFAULT_CAMPUS_IMAGE)
  );

  const deleteCustomPhoto = () => {
    if (userRole === 'TEACHER') return;
    try {
      localStorage.removeItem('suraksha_custom_satellite_map');
    } catch {
      // ignore
    }
    loadModelCampusPreset();
    speakInstruction('Uploaded custom photo deleted. Restored standard campus satellite map.');
  };

  const [blockedZones, setBlockedZones] = useState<BlockedZone[]>(INITIAL_BLOCKED_ZONES);
  const [evacuationTargetType, setEvacuationTargetTypeState] = useState<'EXIT' | 'ASSEMBLY'>('EXIT');
  const [selectedMarkerId, setSelectedMarkerIdState] = useState<string | null>('marker-gate-E');

  const setEvacuationTargetType = (type: 'EXIT' | 'ASSEMBLY') => {
    if (userRole === 'TEACHER') return;
    setEvacuationTargetTypeState(type);
  };

  const setSelectedMarkerId = (id: string | null) => {
    if (userRole === 'TEACHER') return;
    setSelectedMarkerIdState(id);
  };

  const [sosRequests, setSosRequests] = useState<SOSRequest[]>(() => getSavedSOSRequests());

  useEffect(() => {
    saveSOSRequests(sosRequests);
  }, [sosRequests]);

  const [alerts, setAlerts] = useState<EmergencyAlert[]>(INITIAL_ALERTS);
  const [students, setStudents] = useState<StudentRecord[]>(INITIAL_STUDENTS);
  const [teachers, setTeachers] = useState<TeacherRecord[]>(INITIAL_TEACHERS);
  const [activeReportingTeacherId, setActiveReportingTeacherId] = useState<string>('TCH-001');

  const [chatGroups] = useState<ChatGroup[]>(INITIAL_CHAT_GROUPS);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(INITIAL_CHAT_MESSAGES);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('grp-all-safety');

  const [notifications, setNotifications] = useState<
    Array<{ id: string; title: string; message: string; timestamp: string; isRead: boolean; type: string }>
  >([
    {
      id: 'notif-1',
      title: 'Cyclone Preparedness Activated',
      message: 'IMD Coastal Warning: High winds anticipated within 18 hours. Review drill routes.',
      timestamp: '10 mins ago',
      isRead: false,
      type: 'warning',
    },
    {
      id: 'notif-2',
      title: 'New SOS Request Logged',
      message: 'Medical first-aid assistance requested near Block B.',
      timestamp: '15 mins ago',
      isRead: false,
      type: 'sos',
    },
    {
      id: 'notif-3',
      title: 'Gate 4 Marked Congested',
      message: 'Municipal drainage work outside Gate 4. Route traffic via Gate 1 & 2.',
      timestamp: '45 mins ago',
      isRead: true,
      type: 'info',
    },
  ]);

  // Clean up siren if unmounted
  useEffect(() => {
    return () => {
      sirenSynth.stop();
    };
  }, []);

  // Save markers whenever updated
  const setMarkers = (action: React.SetStateAction<CampusMarker[]>) => {
    setMarkersState((prev) => {
      const next = typeof action === 'function' ? action(prev) : action;
      try {
        localStorage.setItem('suraksha_custom_markers', JSON.stringify(next));
      } catch {
        // quota
      }
      return next;
    });
  };

  // Real-time live drill ticker
  useEffect(() => {
    if (!isLiveDrillActive) return;

    const timer = window.setInterval(() => {
      setDrillElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [isLiveDrillActive]);

  // Real-time drill simulated events (headcount updates periodically)
  useEffect(() => {
    if (!isLiveDrillActive || drillElapsedSeconds === 0) return;

    // Every 7 seconds during drill, transition a student or update headcount
    if (drillElapsedSeconds % 7 === 0) {
      setStudents((prev) => {
        const inTransit = prev.find(
          (s) => s.evacuationStatus === 'Moving to Assembly Point' || s.evacuationStatus === 'Moving to Exit'
        );
        if (inTransit) {
          const nextStatus =
            inTransit.evacuationStatus === 'Moving to Exit'
              ? 'Reached Exit'
              : 'Reached Assembly Point';
          return prev.map((s) =>
            s.id === inTransit.id ? { ...s, evacuationStatus: nextStatus, lastUpdated: 'Just now' } : s
          );
        }
        return prev;
      });

      // Inject simulated real-time alert toast
      const msgs = [
        'Floor Marshal Nair verified Block A corridor clear.',
        'Junior Wing Sections 9A and 9B checked in at Assembly Ground Alpha.',
        'Gate 1 pedestrian corridor clear for emergency vehicle egress.',
        'Science Laboratory gas shutoff valves verified isolated.',
      ];
      const randomMsg = msgs[Math.floor(Math.random() * msgs.length)];
      setNotifications((prev) => [
        {
          id: `drill-feed-${Date.now()}`,
          title: `LIVE DRILL TICKER (${Math.floor(drillElapsedSeconds / 60)}m ${drillElapsedSeconds % 60}s)`,
          message: randomMsg,
          timestamp: 'Just now',
          isRead: false,
          type: 'info',
        },
        ...prev.slice(0, 15),
      ]);
    }
  }, [isLiveDrillActive, drillElapsedSeconds]);

  const toggleLiveDrill = () => {
    if (isLiveDrillActive) {
      setIsLiveDrillActive(false);
      sirenSynth.stop();
      setIsSirenPlaying(false);
    } else {
      setIsLiveDrillActive(true);
      setEmergencyStatus('Evacuation Active');
      // speak voice prompt
      speakInstruction('Evacuation drill activated. Follow designated exit or assembly routes calmly.');
    }
  };

  const resetLiveDrill = () => {
    setIsLiveDrillActive(false);
    setDrillElapsedSeconds(0);
    sirenSynth.stop();
    setIsSirenPlaying(false);
    setTeachers((prev) => resetAllTeacherStatusesToNotResponded(prev));
  };

  // Text to speech real-time voice instruction
  const speakInstruction = (text: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        window.speechSynthesis.speak(utterance);
      } catch {
        // speech synthesis blocked
      }
    }
  };

  const toggleSiren = () => {
    if (isSirenPlaying) {
      sirenSynth.stop();
      setIsSirenPlaying(false);
    } else {
      sirenSynth.start();
      setIsSirenPlaying(true);
    }
  };


  const addMarker = (marker: Omit<CampusMarker, 'id'>): CampusMarker => {
    const id = `marker-${Date.now()}`;
    const newMarker: CampusMarker = { ...marker, id };
    if (userRole === 'TEACHER') return newMarker;
    setMarkers((prev) => [...prev, newMarker]);
    return newMarker;
  };

  const updateMarker = (id: string, updates: Partial<CampusMarker>) => {
    if (userRole === 'TEACHER') return;
    setMarkers((prev) => prev.map((m) => (m.id === id ? { ...m, ...updates } : m)));
  };

  const deleteMarker = (id: string) => {
    if (userRole === 'TEACHER') return;
    setMarkers((prev) => prev.filter((m) => m.id !== id));
    if (selectedMarkerId === id) {
      setSelectedMarkerIdState(null);
    }
  };

  const addBlockedZone = (zone: Omit<BlockedZone, 'id'>) => {
    if (userRole === 'TEACHER') return;
    const id = `bz-${Date.now()}`;
    setBlockedZones((prev) => [...prev, { ...zone, id }]);
  };

  const removeBlockedZone = (id: string) => {
    if (userRole === 'TEACHER') return;
    setBlockedZones((prev) => prev.filter((z) => z.id !== id));
  };

  const submitSOSRequest = (req: Omit<SOSRequest, 'id' | 'timestamp' | 'status'>): string => {
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const id = `SOS-2026-${randomSuffix}`;
    const resolvedSchool = resolveRegisteredSchoolForSOS(currentUser, registeredSchools);

    const newSOS: SOSRequest = {
      ...req,
      id,
      schoolName: req.schoolName || resolvedSchool.schoolName,
      schoolCode: req.schoolCode || resolvedSchool.schoolCode,
      schoolAddress: req.schoolAddress || resolvedSchool.formattedAddress,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      status: 'Received',
      statusUpdatedAt: 'Just now',
    };
    setSosRequests((prev) => [newSOS, ...prev]);

    const newNotif = {
      id: `notif-${Date.now()}`,
      title: `EMERGENCY SOS: ${req.service.toUpperCase()}`,
      message: `${req.userName} requested ${req.service} at ${req.location} (${newSOS.schoolName}).`,
      timestamp: 'Just now',
      isRead: false,
      type: 'sos',
    };
    setNotifications((prev) => [newNotif, ...prev]);

    speakInstruction(`SOS emergency alert logged for ${req.service} at ${req.location}.`);

    return id;
  };

  const updateSOSStatus = (id: string, status: SOSRequest['status'], assignedUnit?: string) => {
    if (!canUpdateSOSStatus(userRole)) return;
    const updatedBy = currentUser?.fullName || 'Chairman Command';
    const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    setSosRequests((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status,
              statusUpdatedAt: timeLabel,
              statusUpdatedBy: updatedBy,
              assignedUnit:
                assignedUnit && canAssignSOSUnit(userRole) ? assignedUnit : r.assignedUnit,
            }
          : r
      )
    );

    setNotifications((prev) => [
      {
        id: `notif-sos-upd-${Date.now()}`,
        title: `SOS ${id} UPDATED: ${status.toUpperCase()}`,
        message: `Updated by ${updatedBy}${assignedUnit ? ` · Unit: ${assignedUnit}` : ''}.`,
        timestamp: 'Just now',
        isRead: false,
        type: 'sos',
      },
      ...prev,
    ]);
  };

  const sendEmergencyAlert = (
    newAlert: Omit<EmergencyAlert, 'id' | 'timestamp' | 'status' | 'acknowledgedCount'>
  ) => {
    const id = `ALT-2026-0${alerts.length + 1}`;
    const created: EmergencyAlert = {
      ...newAlert,
      id,
      timestamp: 'Just now',
      status: 'Delivered (demo)',
      acknowledgedCount: 1,
    };
    setAlerts((prev) => [created, ...prev]);
    setEmergencyStatus('Evacuation Active');
    setActiveDisasterType(newAlert.disasterType);

    const newNotif = {
      id: `notif-alert-${Date.now()}`,
      title: `${newAlert.severity.toUpperCase()} ALERT: ${newAlert.title}`,
      message: newAlert.message,
      timestamp: 'Just now',
      isRead: false,
      type: 'alert',
    };
    setNotifications((prev) => [newNotif, ...prev]);

    speakInstruction(`Attention all personnel. ${newAlert.title}. ${newAlert.message}`);
  };

  const acknowledgeAlert = (alertId: string) => {
    setAlerts((prev) =>
      prev.map((a) =>
        a.id === alertId
          ? {
              ...a,
              status: 'Acknowledged',
              acknowledgedCount: Math.min(a.acknowledgedCount + 1, a.totalRecipients),
            }
          : a
      )
    );
  };

  const updateStudentStatus = (studentId: string, status: StudentRecord['evacuationStatus']) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === studentId ? { ...s, evacuationStatus: status, lastUpdated: 'Just now' } : s))
    );
  };

  const updateTeacherStatus = (teacherId: string, status: TeacherRecord['evacuationStatus']) => {
    setTeachers((prev) =>
      prev.map((t) => (t.id === teacherId ? { ...t, evacuationStatus: status, lastReport: 'Just now' } : t))
    );
  };

  const updateTeacherSafetyStatus = (
    teacherId: string,
    status: TeacherSafetyStatus,
    messageNote?: string
  ) => {
    const { updatedTeachers, updatedTeacher } = updateTeacherSafetyRecord(teachers, teacherId, status);
    setTeachers(updatedTeachers);

    if (updatedTeacher) {
      const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      if (status === 'NEED HELP') {
        soundEngine.playTick(400);
        speakInstruction(`Alert: ${updatedTeacher.name} reported NEED HELP at ${updatedTeacher.assignedLocation || updatedTeacher.currentLocation}!`);
      } else if (status === 'SAFE') {
        soundEngine.playSuccessChord();
        speakInstruction(`${updatedTeacher.name} reported REACHED THE PLACE safely.`);
      }

      const statusIcon = status === 'SAFE' ? '✅' : status === 'NEED HELP' ? '🚨' : '⏳';
      const statusText =
        status === 'SAFE'
          ? `${statusIcon} [LIVE SAFETY UPDATE] ${updatedTeacher.name}: REACHED THE PLACE safely at ${updatedTeacher.currentLocation || 'Assigned Safe Zone'}. ${messageNote || ''}`
          : `${statusIcon} [URGENT SAFETY ALERT] ${updatedTeacher.name}: NEED HELP at ${updatedTeacher.assignedLocation || updatedTeacher.currentLocation}! ${messageNote || 'Immediate assistance requested.'}`;

      const safetyMsg: ChatMessage = {
        id: `msg-safety-${Date.now()}`,
        groupId: selectedGroupId || 'grp-all-safety',
        senderId: updatedTeacher.id,
        senderName: `${updatedTeacher.name} (${updatedTeacher.emergencyRole})`,
        senderRole: 'TEACHER',
        text: statusText,
        timestamp: nowStr,
        isEmergencyAlert: status === 'NEED HELP',
      };
      setChatMessages((prev) => [...prev, safetyMsg]);
    }
  };

  const resetAllTeacherSafetyStatuses = () => {
    setTeachers((prev) => resetAllTeacherStatusesToNotResponded(prev));
    soundEngine.playConfirm();
    speakInstruction('All teacher safety statuses reset to NOT RESPONDED for emergency simulation.');
  };

  const sendChatMessage = (text: string, isAlert = false, attachmentName?: string) => {
    if (!text.trim()) return;

    const senderName = currentUser?.fullName
      ? `${currentUser.fullName} (${userRole === 'CHAIRMAN' ? 'Chairman' : 'Teacher'})`
      : userRole === 'CHAIRMAN'
      ? 'Chairman Command'
      : 'Faculty Member';
    const senderId = currentUser?.id || firebaseUser?.uid || 'usr-authenticated';

    const newMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      groupId: selectedGroupId,
      senderId,
      senderName,
      senderRole: userRole,
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isEmergencyAlert: isAlert,
      attachmentName,
    };

    setChatMessages((prev) => [...prev, newMsg]);
  };

  const markNotificationAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
  };

  const clearAllNotifications = () => {
    setNotifications([]);
  };

  const triggerEvacuationQuickAction = (target: 'EXIT' | 'ASSEMBLY') => {
    if (userRole === 'TEACHER') {
      setActivePage('evacuation');
      return;
    }
    setEvacuationTargetTypeState(target);
    const matched = markers.find((m) => m.type === (target === 'EXIT' ? 'EXIT_GATE' : 'ASSEMBLY_POINT'));
    if (matched) {
      setSelectedMarkerIdState(matched.id);
    }
    setActivePage('evacuation');
  };

  const confirmStudentSafetyQuickAction = (studentName = 'Aryan Patel') => {
    const student = students.find((s) => s.name.includes(studentName));
    if (student) {
      updateStudentStatus(student.id, 'Reached Assembly Point');
    }
    const newNotif = {
      id: `notif-${Date.now()}`,
      title: 'Safety Check-In Confirmed',
      message: `${studentName} has checked in as Safe at Assembly Ground Alpha.`,
      timestamp: 'Just now',
      isRead: false,
      type: 'safe',
    };
    setNotifications((prev) => [newNotif, ...prev]);
  };

  const applyResolvedSession = (resolved: Awaited<ReturnType<typeof resolveAuthenticatedSession>>) => {
    setFirebaseUser(resolved.firebaseUser);
    setAuthProviderIds(resolved.providerIds);
    setActiveInstitution(resolved.institution);
    setActiveMember(resolved.member);
    setCurrentUser(resolved.authUser);
    setRegisteredSchools(resolved.schoolRecord ? [resolved.schoolRecord] : []);

    if (resolved.lifecycleStatus === 'APPROVED' && resolved.member) {
      setUserRoleState(resolved.member.role);
      setIsSessionAuthenticated(true);
      setIsAuthModalOpen(false);
    } else {
      setUserRoleState(resolved.member?.role || 'TEACHER');
      setIsSessionAuthenticated(false);
    }
    setAuthLifecycleStatus(resolved.lifecycleStatus);
    setAuthLoading(false);
  };

  // Unified Firebase Auth state observer (restores session cleanly across page reloads)
  useEffect(() => {
    let isMounted = true;
    const unsub = subscribeToFirebaseAuthState((user) => {
      if (!isMounted) return;
      if (!user) {
        setFirebaseUser(null);
        setAuthProviderIds([]);
        setActiveInstitution(null);
        setActiveMember(null);
        setCurrentUser(null);
        setRegisteredSchools([]);
        setChairmanRoster([]);
        setTeacherApprovalRequests([]);
        setIsSessionAuthenticated(false);
        setUserRoleState('TEACHER');
        setAuthLifecycleStatus('UNAUTHENTICATED');
        setAuthLoading(false);
        return;
      }

      setAuthLoading(true);
      void resolveAuthenticatedSession(user, getLegacySchoolCodeHints())
        .then((resolved) => {
          if (!isMounted) return;
          applyResolvedSession(resolved);
        })
        .catch(() => {
          if (!isMounted) return;
          setFirebaseUser(user);
          setAuthLifecycleStatus(user.emailVerified ? 'NEEDS_ONBOARDING' : 'EMAIL_UNVERIFIED');
          setIsSessionAuthenticated(false);
          setAuthLoading(false);
        });
    });

    return () => {
      isMounted = false;
      unsub();
    };
  }, []);

  // Live Firestore Teacher Roster & Approval Queue for verified Chairman
  useEffect(() => {
    if (
      authLifecycleStatus !== 'APPROVED' ||
      !firebaseUser ||
      !activeInstitution ||
      activeMember?.role !== 'CHAIRMAN' ||
      activeInstitution.chairmanUid !== firebaseUser.uid
    ) {
      setChairmanRoster([]);
      setTeacherApprovalRequests([]);
      return;
    }

    const unsub = subscribeChairmanTeacherRoster(
      activeInstitution.schoolCode,
      firebaseUser.uid,
      (roster) => {
        setChairmanRoster(roster);
        const mappedRequests: TeacherApprovalRequest[] = roster.map((t) => ({
          id: t.uid,
          fullName: t.fullName,
          email: t.email || 'Verified Firebase User',
          mobile: t.mobile || '—',
          schoolCode: t.schoolCode,
          schoolName: t.schoolName,
          submittedAt: new Date(t.joinedAtMs).toLocaleDateString(undefined, {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }),
          status:
            t.status === 'APPROVED'
              ? 'APPROVED'
              : t.status === 'PENDING'
              ? 'PENDING'
              : 'REJECTED',
          assignedLocation: t.assignedLocation,
          subject: t.subject || t.designation,
        }));
        setTeacherApprovalRequests(mappedRequests);
      },
      () => {
        // Subscription error handled cleanly without breaking workspace
      }
    );

    return () => unsub();
  }, [authLifecycleStatus, firebaseUser, activeInstitution, activeMember?.role]);

  const clearNewlyCreatedSchool = () => {
    setNewlyCreatedSchool(null);
  };

  const openAuthModal = (view: AuthViewMode = 'WELCOME') => {
    setAuthInitialView(view);
    setIsAuthModalOpen(true);
    soundEngine.playTick();
  };

  const signInWithEmail = async (email: string, password: string) => {
    try {
      const user = await signInWithEmailUnified(email, password);
      const resolved = await resolveAuthenticatedSession(user, getLegacySchoolCodeHints());
      applyResolvedSession(resolved);
      if (resolved.lifecycleStatus === 'APPROVED' && resolved.authUser) {
        soundEngine.playConfirm();
        setActivePage('dashboard');
        speakInstruction(`Welcome, ${resolved.authUser.fullName}. Signed in as ${resolved.member?.role}.`);
      }
      return { success: true, lifecycleStatus: resolved.lifecycleStatus };
    } catch (error) {
      return { success: false, message: mapFirebaseAuthError(error) };
    }
  };

  const signInWithGoogle = async () => {
    try {
      const user = await signInWithGoogleUnified();
      const resolved = await resolveAuthenticatedSession(user, getLegacySchoolCodeHints());
      applyResolvedSession(resolved);
      if (resolved.lifecycleStatus === 'APPROVED' && resolved.authUser) {
        soundEngine.playConfirm();
        setActivePage('dashboard');
        speakInstruction(`Welcome, ${resolved.authUser.fullName}. Signed in as ${resolved.member?.role}.`);
      }
      return { success: true, lifecycleStatus: resolved.lifecycleStatus };
    } catch (error) {
      return { success: false, message: mapFirebaseAuthError(error) };
    }
  };

  const sendPasswordReset = async (email: string) => {
    try {
      await sendPasswordResetUnified(email);
      return {
        success: true,
        message: `Password reset email sent to ${email.trim()}. Check your inbox and spam folder.`,
      };
    } catch (error) {
      return { success: false, message: mapFirebaseAuthError(error) };
    }
  };

  const resendVerificationEmail = async () => {
    try {
      await resendVerificationEmailUnified();
      return {
        success: true,
        message: 'Verification email sent. Open your inbox and click the Firebase verification link.',
      };
    } catch (error) {
      return { success: false, message: mapFirebaseAuthError(error) };
    }
  };

  const finalizePendingDraftIfVerified = async () => {
    if (pendingChairmanDraft) {
      const newSchoolCode = generateSchoolCode(pendingChairmanDraft.schoolName, pendingChairmanDraft.district);
      const resolved = await createChairmanInstitutionAtomically({
        schoolCode: newSchoolCode,
        fullName: pendingChairmanDraft.fullName,
        mobile: pendingChairmanDraft.mobile,
        schoolName: pendingChairmanDraft.schoolName,
        schoolType: pendingChairmanDraft.schoolType,
        chairmanDesignation: pendingChairmanDraft.chairmanDesignation,
        state: pendingChairmanDraft.state,
        district: pendingChairmanDraft.district,
        city: pendingChairmanDraft.city,
        fullAddress: pendingChairmanDraft.fullAddress,
        pinCode: pendingChairmanDraft.pinCode,
      });
      setPendingChairmanDraft(null);
      if (resolved.schoolRecord && resolved.authUser) {
        setNewlyCreatedSchool({ school: resolved.schoolRecord, user: resolved.authUser });
      }
      applyResolvedSession(resolved);
      return resolved;
    }

    if (pendingTeacherDraft) {
      const resolved = await submitTeacherJoinRequestAtomically({
        schoolCode: pendingTeacherDraft.schoolCode,
        fullName: pendingTeacherDraft.fullName,
        mobile: pendingTeacherDraft.mobile,
        subject: pendingTeacherDraft.subject,
        assignedLocation: pendingTeacherDraft.assignedLocation,
      });
      setPendingTeacherDraft(null);
      applyResolvedSession(resolved);
      return resolved;
    }

    return null;
  };

  const checkVerificationAndRefresh = async () => {
    try {
      const refreshedUser = await reloadVerifiedFirebaseUser();
      if (!refreshedUser) {
        setAuthLifecycleStatus('UNAUTHENTICATED');
        return {
          verified: false,
          lifecycleStatus: 'UNAUTHENTICATED' as AuthLifecycleStatus,
          message: 'No signed-in Firebase user found. Please sign in again.',
        };
      }

      if (!refreshedUser.emailVerified) {
        setAuthLifecycleStatus('EMAIL_UNVERIFIED');
        return {
          verified: false,
          lifecycleStatus: 'EMAIL_UNVERIFIED' as AuthLifecycleStatus,
          message:
            'Your email is still unverified. Click the verification link in your email, then try again.',
        };
      }

      // If an onboarding draft was waiting for email verification, commit it atomically now
      const finalized = await finalizePendingDraftIfVerified();
      if (finalized) {
        return { verified: true, lifecycleStatus: finalized.lifecycleStatus };
      }

      const resolved = await resolveAuthenticatedSession(refreshedUser, getLegacySchoolCodeHints());
      applyResolvedSession(resolved);
      return { verified: true, lifecycleStatus: resolved.lifecycleStatus };
    } catch (error) {
      return {
        verified: false,
        lifecycleStatus: authLifecycleStatus,
        message: mapFirebaseAuthError(error),
      };
    }
  };

  const linkGoogleAccount = async () => {
    try {
      const updated = await linkGoogleToCurrentUser();
      setFirebaseUser(updated);
      setAuthProviderIds(updated.providerData.map((p) => p.providerId).filter(Boolean));
      return { success: true, message: 'Google Sign-In successfully linked to your SURAKSHA account.' };
    } catch (error) {
      return { success: false, message: mapFirebaseAuthError(error) };
    }
  };

  const linkPasswordAccount = async (password: string) => {
    try {
      const updated = await linkPasswordToCurrentUser(password);
      setFirebaseUser(updated);
      setAuthProviderIds(updated.providerData.map((p) => p.providerId).filter(Boolean));
      return { success: true, message: 'Email & Password sign-in linked to your SURAKSHA account.' };
    } catch (error) {
      return { success: false, message: mapFirebaseAuthError(error) };
    }
  };

  const recoverSchoolByCode = async (schoolCode: string) => {
    try {
      const resolved = await recoverExistingSchoolSessionByCode(schoolCode);
      applyResolvedSession(resolved);
      if (resolved.lifecycleStatus === 'APPROVED') {
        setActivePage('dashboard');
      }
      return { success: true };
    } catch (error) {
      return { success: false, message: mapFirebaseAuthError(error) };
    }
  };

  const logoutUser = async () => {
    soundEngine.playTick();
    setPendingChairmanDraft(null);
    setPendingTeacherDraft(null);
    setNewlyCreatedSchool(null);
    await signOutUnified();
    setIsAuthModalOpen(false);
    speakInstruction('Signed out. Returning to SURAKSHA login page.');
  };

  const registerChairmanSchool = async (data: ChairmanRegistrationFormData) => {
    const draft = {
      fullName: data.fullName,
      email: data.email,
      mobile: data.mobile,
      schoolName: data.schoolName,
      schoolType: data.schoolType,
      chairmanDesignation: data.chairmanDesignation,
      state: data.state,
      district: data.district,
      city: data.city,
      fullAddress: data.fullAddress,
      pinCode: data.pinCode,
    };

    // Reuse currently verified Google/Firebase user if matching email or explicitly signed in
    let current = await reloadVerifiedFirebaseUser();
    if (!current) {
      current = await registerEmailAccountUnified({
        email: data.email,
        password: data.password,
        fullName: data.fullName,
      });
    }

    if (!current.emailVerified) {
      setPendingChairmanDraft(draft);
      setPendingTeacherDraft(null);
      setFirebaseUser(current);
      setAuthLifecycleStatus('EMAIL_UNVERIFIED');
      setIsAuthModalOpen(false);
      return { status: 'EMAIL_VERIFICATION_SENT' as const };
    }

    // Verified Firebase user -> create institution atomically in Firestore
    const newSchoolCode = generateSchoolCode(data.schoolName, data.district);
    const resolved = await createChairmanInstitutionAtomically({
      schoolCode: newSchoolCode,
      ...draft,
    });
    setPendingChairmanDraft(null);
    applyResolvedSession(resolved);
    soundEngine.playSuccessChord();

    if (resolved.schoolRecord && resolved.authUser) {
      setNewlyCreatedSchool({ school: resolved.schoolRecord, user: resolved.authUser });
      setNotifications((prev) => [
        {
          id: `notif-reg-${Date.now()}`,
          title: 'School Registered Successfully',
          message: `${resolved.schoolRecord!.name} registered with unique code ${resolved.schoolRecord!.code}. Share this code with your teachers.`,
          timestamp: 'Just now',
          isRead: false,
          type: 'REGISTRATION',
        },
        ...prev,
      ]);
      return {
        status: 'SCHOOL_CREATED' as const,
        school: resolved.schoolRecord,
        user: resolved.authUser,
      };
    }

    return { status: 'SCHOOL_CREATED' as const };
  };

  const registerTeacherRequest = async (data: TeacherRegistrationFormData) => {
    const draft = {
      fullName: data.fullName,
      email: data.email,
      mobile: data.mobile,
      schoolCode: data.schoolCode.trim().toUpperCase(),
      subject: data.subject,
      assignedLocation: data.assignedLocation,
    };

    let current = await reloadVerifiedFirebaseUser();
    if (!current) {
      current = await registerEmailAccountUnified({
        email: data.email,
        password: data.password,
        fullName: data.fullName,
      });
    }

    if (!current.emailVerified) {
      setPendingTeacherDraft(draft);
      setPendingChairmanDraft(null);
      setFirebaseUser(current);
      setAuthLifecycleStatus('EMAIL_UNVERIFIED');
      setIsAuthModalOpen(false);
      return { status: 'EMAIL_VERIFICATION_SENT' as const };
    }

    const resolved = await submitTeacherJoinRequestAtomically(draft);
    setPendingTeacherDraft(null);
    applyResolvedSession(resolved);
    soundEngine.playConfirm();

    const reqObj: TeacherApprovalRequest = {
      id: resolved.firebaseUser?.uid || `REQ-TCH-${Date.now()}`,
      fullName: draft.fullName.trim(),
      email: resolved.authUser?.email || draft.email.trim(),
      mobile: draft.mobile.trim(),
      schoolCode: resolved.member?.schoolCode || draft.schoolCode,
      schoolName: resolved.member?.schoolName || 'Registered Institution',
      submittedAt: 'Just now',
      status: 'PENDING',
      assignedLocation: draft.assignedLocation,
      subject: draft.subject,
    };

    return {
      status: 'REQUEST_SUBMITTED' as const,
      request: reqObj,
      user: resolved.authUser || undefined,
    };
  };

  const approveTeacherRequest = async (requestId: string) => {
    if (!activeInstitution || activeMember?.role !== 'CHAIRMAN') return;
    soundEngine.playSuccessChord();
    await updateTeacherMembershipStatus(activeInstitution.schoolCode, requestId, 'APPROVED');
    void addApprovedTeacherToDefaultChannels(activeInstitution.schoolCode, requestId);
    const matched = chairmanRoster.find((r) => r.uid === requestId);
    if (matched) {
      speakInstruction(`Teacher registration for ${matched.fullName} approved.`);
    }
  };

  const rejectTeacherRequest = async (requestId: string) => {
    if (!activeInstitution || activeMember?.role !== 'CHAIRMAN') return;
    soundEngine.playTick();
    await updateTeacherMembershipStatus(activeInstitution.schoolCode, requestId, 'REJECTED');
  };

  const revokeTeacherAccess = async (requestId: string) => {
    if (!activeInstitution || activeMember?.role !== 'CHAIRMAN') return;
    soundEngine.playTick();
    await updateTeacherMembershipStatus(activeInstitution.schoolCode, requestId, 'REVOKED');
  };

  return (
    <AppContext.Provider
      value={{
        userRole,
        setUserRole,
        activePage,
        setActivePage,
        isSidebarCollapsed,
        setIsSidebarCollapsed,
        isMobileSidebarOpen,
        setIsMobileSidebarOpen,
        authLoading,
        authLifecycleStatus,
        firebaseUser,
        authProviderIds,
        activeInstitution,
        activeMember,
        chairmanRoster,
        pendingChairmanDraft,
        pendingTeacherDraft,
        newlyCreatedSchool,
        clearNewlyCreatedSchool,
        currentUser,
        isSessionAuthenticated,
        registeredSchools,
        teacherApprovalRequests,
        isAuthModalOpen,
        setIsAuthModalOpen,
        authInitialView,
        setAuthInitialView,
        openAuthModal,
        signInWithEmail,
        signInWithGoogle,
        sendPasswordReset,
        resendVerificationEmail,
        checkVerificationAndRefresh,
        linkGoogleAccount,
        linkPasswordAccount,
        recoverSchoolByCode,
        logoutUser,
        registerChairmanSchool,
        registerTeacherRequest,
        approveTeacherRequest,
        rejectTeacherRequest,
        revokeTeacherAccess,
        emergencyStatus,
        setEmergencyStatus,
        activeDisasterType,
        setActiveDisasterType,
        isSirenPlaying,
        toggleSiren,
        isLiveDrillActive,
        drillElapsedSeconds,
        toggleLiveDrill,
        resetLiveDrill,
        speakInstruction,
        satelliteMapImage,
        setSatelliteMapImage,
        resetSatelliteMapToDefault,
        deleteCustomPhoto,
        isCustomPhotoUploaded,
        loadKingstonCampusPreset,
        loadModelCampusPreset,
        markers,
        addMarker,
        updateMarker,
        deleteMarker,
        customOrigin,
        setCustomOrigin,
        blockedZones,
        addBlockedZone,
        removeBlockedZone,
        evacuationTargetType,
        setEvacuationTargetType,
        selectedMarkerId,
        setSelectedMarkerId,
        sosRequests,
        submitSOSRequest,
        updateSOSStatus,
        alerts,
        sendEmergencyAlert,
        acknowledgeAlert,
        students,
        updateStudentStatus,
        teachers,
        updateTeacherStatus,
        activeReportingTeacherId,
        setActiveReportingTeacherId,
        updateTeacherSafetyStatus,
        resetAllTeacherSafetyStatuses,
        chatGroups,
        chatMessages,
        selectedGroupId,
        setSelectedGroupId,
        sendChatMessage,
        notifications,
        markNotificationAsRead,
        clearAllNotifications,
        triggerEvacuationQuickAction,
        confirmStudentSafetyQuickAction,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
