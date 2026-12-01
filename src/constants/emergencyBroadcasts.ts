export type EmergencyBroadcastCategory = 'FIRE' | 'FLOOD' | 'EARTHQUAKE' | 'CYCLONE';

export interface EmergencyBroadcastTemplate {
  category: EmergencyBroadcastCategory;
  buttonLabel: string;
  shortDescription: string;
  officialTitle: string;
  officialMessage: string;
  priority: 'CRITICAL';
  accentColor: 'red' | 'blue' | 'amber' | 'cyan';
}

export const EMERGENCY_BROADCAST_TEMPLATES: Record<
  EmergencyBroadcastCategory,
  EmergencyBroadcastTemplate
> = {
  FIRE: {
    category: 'FIRE',
    buttonLabel: 'FIRE EMERGENCY',
    shortDescription: 'Immediate campus evacuation & assembly attendance protocol',
    officialTitle: 'FIRE EMERGENCY – IMMEDIATE EVACUATION',
    officialMessage:
      'An emergency fire incident has been reported on campus. All teachers are instructed to initiate immediate evacuation of students through designated safe exit routes. Proceed to the assigned assembly point and ensure student attendance. Do not use elevators. Follow established fire safety protocols.',
    priority: 'CRITICAL',
    accentColor: 'red',
  },
  FLOOD: {
    category: 'FLOOD',
    buttonLabel: 'FLOOD EMERGENCY',
    shortDescription: 'Relocate students from low-lying & waterlogged campus zones',
    officialTitle: 'FLOOD WARNING – EMERGENCY SAFETY MEASURES',
    officialMessage:
      'A flood-related emergency warning has been issued for the campus. All teachers must move students away from low-lying and waterlogged areas to designated safe locations. Avoid flooded pathways and electrical installations. Maintain student supervision and follow the campus emergency response procedures.',
    priority: 'CRITICAL',
    accentColor: 'blue',
  },
  EARTHQUAKE: {
    category: 'EARTHQUAKE',
    buttonLabel: 'EARTHQUAKE EMERGENCY',
    shortDescription: 'Activate Drop, Cover & Hold On followed by safe egress',
    officialTitle: 'EARTHQUAKE ALERT – SAFETY RESPONSE ACTIVATED',
    officialMessage:
      'An earthquake emergency has been reported. All teachers must immediately instruct students to follow Drop, Cover and Hold On procedures during ground movement. Once shaking has stopped and evacuation is safe, guide students through designated emergency exits to the assembly point. Ensure student accountability.',
    priority: 'CRITICAL',
    accentColor: 'amber',
  },
  CYCLONE: {
    category: 'CYCLONE',
    buttonLabel: 'CYCLONE EMERGENCY',
    shortDescription: 'Secure indoor sheltering away from windows & exposed zones',
    officialTitle: 'CYCLONE WARNING – PRECAUTIONARY ACTION REQUIRED',
    officialMessage:
      'A cyclone-related weather warning has been issued. All teachers are instructed to keep students inside designated secure areas, away from windows, doors and exposed structures. Avoid unnecessary outdoor movement and maintain continuous student supervision. Follow official weather advisories and further instructions from campus administration.',
    priority: 'CRITICAL',
    accentColor: 'cyan',
  },
};

export const EMERGENCY_CATEGORY_ORDER: EmergencyBroadcastCategory[] = [
  'FIRE',
  'FLOOD',
  'EARTHQUAKE',
  'CYCLONE',
];

// Volumetric bounds synchronized verbatim with firebase-blueprint.json
export const BLUEPRINT_LIMITS = {
  SCHOOL_CODE_PATTERN: /^[A-Z0-9-]+$/,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  SCHOOL_CODE_MAX: 32,
  SCHOOL_NAME_MAX: 140,
  FULL_NAME_MAX: 100,
  DESIGNATION_MAX: 120,
  SENDER_NAME_MAX: 120,
  TITLE_MAX: 160,
  MESSAGE_MAX: 1200,
  EMAIL_MAX: 160,
  RECIPIENTS_MAX: 250,
} as const;
