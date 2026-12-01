/**
 * SURAKSHA SOS Emergency Service Module
 *
 * Scoped exclusively to the SOS Emergency feature:
 * - Four emergency categories and Indian direct emergency helplines
 * - Registered school address resolution from existing auth/school state
 * - SOS persistence and status lifecycle helpers
 * - Role-based SOS security permissions
 */

import { AuthUser, EmergencyServiceType, SOSRequest, SchoolRecord, UserRole } from '../types';

export interface DirectCallOption {
  number: string;
  label: string;
  shortLabel: string;
  description: string;
}

export interface SOSCategoryConfig {
  type: EmergencyServiceType;
  stepNumber: number;
  categoryTitle: string;
  serviceBadge: string;
  description: string;
  helplineDisplay: string;
  primaryCallOptions: DirectCallOption[];
  defaultEmergencyType: string;
  emergencyTypeOptions: string[];
  accentBg: string;
  accentBorder: string;
  accentText: string;
}

export const UNIFIED_EMERGENCY_NUMBER = '112';

export const SOS_CATEGORIES: SOSCategoryConfig[] = [
  {
    type: 'Ambulance',
    stepNumber: 1,
    categoryTitle: 'Medical Emergency',
    serviceBadge: 'Ambulance / Paramedics',
    description: 'Trauma care, sudden illness, stretcher support, emergency oxygen & hospital transport.',
    helplineDisplay: '108 / 102',
    primaryCallOptions: [
      {
        number: '108',
        label: 'Call 108 — Medical Ambulance',
        shortLabel: 'Call 108',
        description: 'National free emergency medical ambulance response',
      },
      {
        number: '102',
        label: 'Call 102 — Patient Helpline',
        shortLabel: 'Call 102',
        description: 'Regional patient & maternal ambulance dispatch',
      },
    ],
    defaultEmergencyType: 'Medical Injury / Trauma',
    emergencyTypeOptions: [
      'Medical Injury / Trauma',
      'Severe Asthma / Asphyxiation',
      'Fainting / Heatstroke',
      'Cardiac / Unconscious Student or Staff',
    ],
    accentBg: 'bg-rose-500/10',
    accentBorder: 'border-rose-500',
    accentText: 'text-rose-400',
  },
  {
    type: 'Fire and Rescue',
    stepNumber: 2,
    categoryTitle: 'Fire Emergency',
    serviceBadge: 'Fire & Rescue',
    description: 'Fire brigades, smoke extraction, electrical fires, hydraulic ladders & lab hazards.',
    helplineDisplay: '101',
    primaryCallOptions: [
      {
        number: '101',
        label: 'Call 101 — Fire Brigade',
        shortLabel: 'Call 101',
        description: 'Direct municipal fire engine & rescue dispatch',
      },
    ],
    defaultEmergencyType: 'Fire / Smoke Outbreak',
    emergencyTypeOptions: [
      'Fire / Smoke Outbreak',
      'Electrical Panel / Transformer Fire',
      'Science Lab Chemical Fire',
      'Gas Leak / Heavy Smoke',
    ],
    accentBg: 'bg-amber-500/10',
    accentBorder: 'border-amber-500',
    accentText: 'text-amber-400',
  },
  {
    type: 'Police',
    stepNumber: 3,
    categoryTitle: 'Police Emergency',
    serviceBadge: 'Police & Security',
    description: 'Campus perimeter security, intrusion alerts, crowd regulation & emergency law support.',
    helplineDisplay: '112',
    primaryCallOptions: [
      {
        number: '112',
        label: 'Call 112 — Police Emergency',
        shortLabel: 'Call 112',
        description: 'Unified emergency police dispatch & rapid patrol',
      },
    ],
    defaultEmergencyType: 'Security / Perimeter Breach',
    emergencyTypeOptions: [
      'Security / Perimeter Breach',
      'Unauthorized Campus Intrusion',
      'Gate Traffic / Crowd Control Emergency',
      'Personal Safety Threat',
    ],
    accentBg: 'bg-blue-500/10',
    accentBorder: 'border-blue-500',
    accentText: 'text-blue-400',
  },
  {
    type: 'Disaster Rescue Team',
    stepNumber: 4,
    categoryTitle: 'Disaster Rescue',
    serviceBadge: 'Disaster Rescue Team',
    description: 'NDRF / SDRF rescue battalions, trapped occupant extraction, flood & collapse response.',
    helplineDisplay: '112',
    primaryCallOptions: [
      {
        number: '112',
        label: 'Call 112 — Disaster Rescue',
        shortLabel: 'Call 112',
        description: 'Unified disaster rescue & civil emergency coordination',
      },
    ],
    defaultEmergencyType: 'Structural Damage / Trapped',
    emergencyTypeOptions: [
      'Structural Damage / Trapped',
      'Flash Flood / Water Hazard',
      'Earthquake Collapse / Fallen Debris',
      'Cyclone / Downed Powerline Blockage',
    ],
    accentBg: 'bg-emerald-500/10',
    accentBorder: 'border-emerald-500',
    accentText: 'text-emerald-400',
  },
];

export function getSOSCategoryConfig(service: EmergencyServiceType): SOSCategoryConfig {
  return SOS_CATEGORIES.find((c) => c.type === service) || SOS_CATEGORIES[0];
}

export interface ResolvedSchoolDetails {
  schoolId: string;
  schoolCode: string;
  schoolName: string;
  formattedAddress: string;
  cityStatePin: string;
  chairmanName: string;
}

export function resolveRegisteredSchoolForSOS(
  currentUser: AuthUser | null,
  registeredSchools: SchoolRecord[]
): ResolvedSchoolDetails {
  const matched =
    registeredSchools.find(
      (s) =>
        (currentUser?.schoolId && s.id === currentUser.schoolId) ||
        (currentUser?.schoolCode && s.code.toUpperCase() === currentUser.schoolCode.toUpperCase())
    ) || registeredSchools[0];

  if (!matched) {
    return {
      schoolId: currentUser?.schoolId || 'SCH-MPS-002',
      schoolCode: currentUser?.schoolCode || 'MPS-DEL-1102',
      schoolName: currentUser?.schoolName || 'Model Public Senior Secondary School',
      formattedAddress: 'Plot 14, Institutional Area, Safdarjung Enclave, New Delhi, Delhi (NCT) - 110029',
      cityStatePin: 'New Delhi, Delhi (NCT) · PIN 110029',
      chairmanName: 'School Incident Commander',
    };
  }

  return {
    schoolId: matched.id,
    schoolCode: matched.code,
    schoolName: matched.name,
    formattedAddress: `${matched.fullAddress}, ${matched.city}, ${matched.district}, ${matched.state} - ${matched.pinCode}`,
    cityStatePin: `${matched.city}, ${matched.district}, ${matched.state} · PIN ${matched.pinCode}`,
    chairmanName: matched.chairmanName,
  };
}

/**
 * SOS Role-Based Security Permissions
 */
export function canSubmitSOSRequest(role: UserRole): boolean {
  return role === 'CHAIRMAN' || role === 'TEACHER' || role === 'STUDENT';
}

export function canUpdateSOSStatus(role: UserRole): boolean {
  return role === 'CHAIRMAN';
}

export function canAssignSOSUnit(role: UserRole): boolean {
  return role === 'CHAIRMAN';
}

const SOS_STORAGE_KEY = 'suraksha_sos_requests_v1';

export const INITIAL_SOS_REQUESTS: SOSRequest[] = [
  {
    id: 'SOS-2026-8812',
    userName: 'Aryan Patel (Class 11)',
    userRole: 'STUDENT',
    service: 'Ambulance',
    emergencyType: 'Medical Injury / Trauma',
    location: 'Block B Ground Floor near water cooler',
    schoolName: 'Model Public Senior Secondary School',
    schoolCode: 'MPS-DEL-1102',
    schoolAddress: 'Plot 14, Institutional Area, Safdarjung Enclave, New Delhi, South Delhi, Delhi (NCT) - 110029',
    latitude: 28.5647,
    longitude: 77.1949,
    gpsAccuracyMeters: 8,
    message: 'Student feeling dizzy during stair descent. Need first aid kit and stretcher evaluation.',
    timestamp: '15 mins ago',
    status: 'Escalated to Control Room (Demo)',
    statusUpdatedAt: '10 mins ago',
    statusUpdatedBy: 'Dr. Ramesh Sharma (Chairman)',
    assignedUnit: 'Campus Medical Van Unit 1',
  },
];

export function getSavedSOSRequests(): SOSRequest[] {
  try {
    const raw = localStorage.getItem(SOS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SOSRequest[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.error('Failed reading SOS requests from storage', e);
  }
  return INITIAL_SOS_REQUESTS;
}

export function saveSOSRequests(requests: SOSRequest[]) {
  try {
    localStorage.setItem(SOS_STORAGE_KEY, JSON.stringify(requests));
  } catch (e) {
    console.error('Failed saving SOS requests to storage', e);
  }
}
