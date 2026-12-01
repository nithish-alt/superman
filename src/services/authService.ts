/**
 * SURAKSHA Field Validation & Legacy Hint Utilities
 *
 * Authentication, sessions, roles, and institutional records are now governed
 * exclusively by Firebase Authentication and Cloud Firestore (`firebaseAuthService.ts`).
 *
 * Legacy localStorage entries (if present from pre-upgrade usage) are NEVER trusted
 * for login, roles, or passwords, and are not deleted silently.
 */

import { SchoolRecord } from '../types';

const LEGACY_SCHOOLS_KEY = 'suraksha_registered_schools_v1';

/**
 * Returns non-authoritative School Code lookup candidates from legacy local data (if any)
 * strictly to assist pre-upgrade Firebase Chairman accounts in finding their existing
 * Firestore school document on first sign-in. Firestore rules remain the sole authority.
 */
export function getLegacySchoolCodeHints(): string[] {
  const hints = ['MPS-DEL-1102', 'DPS-BLR-4912'];
  try {
    const raw = localStorage.getItem(LEGACY_SCHOOLS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Array<{ code?: string }>;
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item?.code && typeof item.code === 'string') {
            hints.push(item.code.trim().toUpperCase());
          }
        }
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return Array.from(new Set(hints));
}

/**
 * Generates an institutional unique School Code that the Chairman shares with teachers
 * Example format: "MPS-DEL-7821"
 */
export function generateSchoolCode(schoolName: string, district?: string): string {
  const words = schoolName
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .split(/\s+/)
    .filter(Boolean);

  let acronym = '';
  if (words.length >= 2) {
    acronym = words
      .slice(0, 3)
      .map((w) => w[0].toUpperCase())
      .join('');
  } else if (words[0]) {
    acronym = words[0].slice(0, 3).toUpperCase();
  } else {
    acronym = 'SCH';
  }

  const distTag = (district || 'SUR')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 3)
    .toUpperCase() || 'SUR';
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);

  return `${acronym}-${distTag}-${randomSuffix}`;
}

// Field Validators
export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validatePhone(phone: string): boolean {
  const cleaned = phone.replace(/[^\d]/g, '');
  return cleaned.length >= 10 && cleaned.length <= 13;
}

export function validatePinCode(pin: string): boolean {
  return /^\d{6}$/.test(pin.trim());
}

export function validatePassword(password: string): { isValid: boolean; message?: string } {
  if (password.length < 6) {
    return { isValid: false, message: 'Password must be at least 6 characters long' };
  }
  return { isValid: true };
}

export function findSchoolByCode(code: string, schools: SchoolRecord[]): SchoolRecord | undefined {
  const normalized = code.trim().toUpperCase();
  return schools.find((s) => s.code.toUpperCase() === normalized);
}
