/**
 * SURAKSHA Safety Status Service (Frontend Architecture)
 * 
 * Provides centralized business logic for Chairman's Live Safety Status Dashboard
 * and Teacher Messaging quick-response interaction.
 * 
 * Architecture Note for Future Backend Integration:
 * When connecting a real backend (e.g., Node.js / Express / REST / WebSocket / Firebase):
 * - Replace local state mutation helpers with API endpoints (e.g. POST /api/safety/status)
 * - Keep identical function signatures so UI components require zero rewrites.
 */

import { TeacherRecord, TeacherSafetyStatus } from '../types';

export interface SafetyStatusCounts {
  safeCount: number;
  needHelpCount: number;
  notRespondedCount: number;
  totalTeachers: number;
  safePercentage: number;
}

/**
 * Calculates current counts of SAFE, NEED HELP, and NOT RESPONDED teachers
 */
export function calculateSafetyStatusCounts(teachers: TeacherRecord[]): SafetyStatusCounts {
  let safeCount = 0;
  let needHelpCount = 0;
  let notRespondedCount = 0;

  teachers.forEach((t) => {
    const status = t.safetyStatus || 'NOT RESPONDED';
    if (status === 'SAFE') {
      safeCount++;
    } else if (status === 'NEED HELP') {
      needHelpCount++;
    } else {
      notRespondedCount++;
    }
  });

  const totalTeachers = teachers.length;
  const safePercentage = totalTeachers > 0 ? Math.round((safeCount / totalTeachers) * 100) : 0;

  return {
    safeCount,
    needHelpCount,
    notRespondedCount,
    totalTeachers,
    safePercentage,
  };
}

/**
 * Updates an individual teacher's safety status
 * - Clicking REACHED THE PLACE -> 'SAFE'
 * - Clicking NEED HELP -> 'NEED HELP'
 */
export function updateTeacherSafetyRecord(
  teachers: TeacherRecord[],
  teacherId: string,
  newStatus: TeacherSafetyStatus,
  customLocation?: string
): {
  updatedTeachers: TeacherRecord[];
  updatedTeacher: TeacherRecord | undefined;
} {
  const now = new Date();
  const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  let updatedTeacher: TeacherRecord | undefined;

  const updatedTeachers = teachers.map((teacher) => {
    if (teacher.id === teacherId) {
      const updated: TeacherRecord = {
        ...teacher,
        safetyStatus: newStatus,
        responseTime: timeString,
        lastReport: 'Just now',
        currentLocation: customLocation || teacher.currentLocation,
        // Sync evacuation status if SAFE or NEED HELP
        evacuationStatus:
          newStatus === 'SAFE'
            ? 'Reached Assembly Point'
            : newStatus === 'NEED HELP'
            ? 'Needs Assistance'
            : teacher.evacuationStatus,
      };
      updatedTeacher = updated;
      return updated;
    }
    return teacher;
  });

  return { updatedTeachers, updatedTeacher };
}

/**
 * Resets all teacher safety statuses to NOT RESPONDED for emergency drills/simulations
 */
export function resetAllTeacherStatusesToNotResponded(teachers: TeacherRecord[]): TeacherRecord[] {
  return teachers.map((teacher) => ({
    ...teacher,
    safetyStatus: 'NOT RESPONDED' as TeacherSafetyStatus,
    responseTime: 'Awaiting response',
    lastReport: 'Drill Reset',
  }));
}

/**
 * Demonstrates an initial seed of realistic demo teachers with coordinates and assigned locations
 */
export function getInitialDemoTeachersWithSafety(): TeacherRecord[] {
  return [
    {
      id: 'TCH-001',
      name: 'Mrs. Priya Nair',
      employeeId: 'EMP-FAC-402',
      subject: 'Senior Physics & Floor Marshal Block A',
      assignedGroup: 'Class 11 (Science Sections A & B)',
      studentCount: 68,
      assignedLocation: 'Academic Block A - 2nd Floor West Wing',
      currentLocation: 'Assembly Ground Alpha (Main Oval)',
      gpsLocation: '12.9234° N, 79.1354° E [Demo GPS]',
      x: 51,
      y: 45,
      safetyStatus: 'SAFE',
      responseTime: '10:41 AM',
      evacuationStatus: 'Reached Assembly Point',
      assemblyPointStatus: '66/68 Confirmed Safe, 2 In Transit',
      phone: '+91 98450 12345',
      emergencyRole: 'Head Floor Evacuation Marshal',
      lastReport: '1 min ago',
    },
    {
      id: 'TCH-002',
      name: 'Mr. Rajesh Malhotra',
      employeeId: 'EMP-FAC-318',
      subject: 'Physical Education & Safety Officer',
      assignedGroup: 'Class 10 (Sections A, B & C)',
      studentCount: 95,
      assignedLocation: 'South Sports Corridor & Field Bleachers',
      currentLocation: 'Boulevard Route between Academic Block and Gate 1',
      gpsLocation: '12.9221° N, 79.1362° E [Demo GPS]',
      x: 48,
      y: 65,
      safetyStatus: 'NOT RESPONDED',
      responseTime: 'Awaiting response',
      evacuationStatus: 'Moving to Exit',
      assemblyPointStatus: 'Guiding 95 students to Main Gate 1 for perimeter release',
      phone: '+91 98110 56789',
      emergencyRole: 'Perimeter Gate Traffic Coordinator',
      lastReport: '3 mins ago',
    },
    {
      id: 'TCH-003',
      name: 'Dr. Sunita Rao',
      employeeId: 'EMP-FAC-209',
      subject: 'Biology & Health Coordinator',
      assignedGroup: 'Class 12 (Commerce & Arts Sections)',
      studentCount: 82,
      assignedLocation: 'Life Sciences Wing & Medical Outpost',
      currentLocation: 'Assembly Point Beta (East Tennis Courts)',
      gpsLocation: '12.9248° N, 79.1380° E [Demo GPS]',
      x: 75,
      y: 26,
      safetyStatus: 'SAFE',
      responseTime: '10:38 AM',
      evacuationStatus: 'Reached Assembly Point',
      assemblyPointStatus: 'All 82 Present & Checked In',
      phone: '+91 99001 23456',
      emergencyRole: 'Medical Triage Point Lead',
      lastReport: '4 mins ago',
    },
    {
      id: 'TCH-004',
      name: 'Mr. Amit Sen',
      employeeId: 'EMP-FAC-512',
      subject: 'Mathematics & Junior Wing Head',
      assignedGroup: 'Class 9 (Sections A & B)',
      studentCount: 72,
      assignedLocation: 'Block B Stairwell & Junior Classroom Wing',
      currentLocation: 'Block B Stairwell Concourse (Stuck on stairs)',
      gpsLocation: '12.9215° N, 79.1340° E [Demo GPS]',
      x: 60,
      y: 25,
      safetyStatus: 'NEED HELP',
      responseTime: '10:44 AM',
      evacuationStatus: 'Needs Assistance',
      assemblyPointStatus: 'Assisting student Tanvi Deshmukh (sprain) down to assembly ground',
      phone: '+91 98310 98765',
      emergencyRole: 'Junior Wing Sweep & Search Lead',
      lastReport: 'Just now',
    },
    {
      id: 'TCH-005',
      name: 'Mrs. Kavita Joshi',
      employeeId: 'EMP-FAC-190',
      subject: 'Chemistry & Lab Safety Officer',
      assignedGroup: 'Class 10 (Section D) & Chemistry Labs',
      studentCount: 35,
      assignedLocation: 'Chemistry Laboratories Complex Ground Floor',
      currentLocation: 'Ground Alpha North Wing Corridor',
      gpsLocation: '12.9229° N, 79.1348° E [Demo GPS]',
      x: 46,
      y: 39,
      safetyStatus: 'NOT RESPONDED',
      responseTime: 'Awaiting response',
      evacuationStatus: 'Leading Students',
      assemblyPointStatus: 'All lab gas burners and chemical valves shut down. Moving to oval.',
      phone: '+91 97120 34567',
      emergencyRole: 'Hazardous Materials & Gas Isolation Lead',
      lastReport: '6 mins ago',
    },
    {
      id: 'TCH-006',
      name: 'Mr. Vikram Rathore',
      employeeId: 'EMP-FAC-288',
      subject: 'Computer Science & Server Room Lead',
      assignedGroup: 'IT Labs & Multimedia Center',
      studentCount: 42,
      assignedLocation: 'Technology Wing 1st Floor',
      currentLocation: 'Central Quadrangle Elevated Walkway',
      gpsLocation: '12.9238° N, 79.1350° E [Demo GPS]',
      x: 38,
      y: 49,
      safetyStatus: 'NOT RESPONDED',
      responseTime: 'Awaiting response',
      evacuationStatus: 'Moving to Assembly Point',
      assemblyPointStatus: 'Power isolation complete. Escorting IT students.',
      phone: '+91 98230 77889',
      emergencyRole: 'IT Systems & Communications Marshal',
      lastReport: '5 mins ago',
    },
  ];
}
