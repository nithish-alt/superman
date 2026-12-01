export type CoreDisasterId = 'Earthquake' | 'Flood' | 'Cyclone' | 'Fire';

export type ExtendedDisasterId =
  | 'Lightning'
  | 'ExtremeHeat'
  | 'Tsunami'
  | 'MedicalEmergency'
  | 'StructuralDamage'
  | 'SchoolSecurity';

export type SafetyGuideId = CoreDisasterId | ExtendedDisasterId;

export type SafetyPhase = 'BEFORE' | 'DURING' | 'AFTER';

export type GuideTier = 'CORE_EXISTING' | 'EXTENDED_OFFICIAL';

export type IllustrationId =
  | 'eq-secure-furniture'
  | 'eq-exit-map'
  | 'eq-emergency-kit'
  | 'eq-drill'
  | 'eq-drop-cover-hold'
  | 'eq-stay-inside'
  | 'eq-evacuate-field'
  | 'eq-power-aftershock'
  | 'fl-floodplain'
  | 'fl-elevate-records'
  | 'fl-drains-water'
  | 'fl-vertical-move'
  | 'fl-power-off'
  | 'fl-swift-water-danger'
  | 'fl-boiled-water'
  | 'fl-disinfect-wildlife'
  | 'cy-trim-tape'
  | 'cy-shelter-stock'
  | 'cy-interior-room'
  | 'cy-eye-warning'
  | 'cy-downed-wires'
  | 'fi-clear-corridors'
  | 'fi-alarm-call'
  | 'fi-crawl-smoke'
  | 'fi-door-heat-stairs'
  | 'fi-stop-drop-roll'
  | 'fi-assembly-no-reentry'
  | 'lt-30-30-rule'
  | 'lt-indoor-shelter'
  | 'lt-avoid-trees-water'
  | 'ht-hydration-shade'
  | 'ht-morning-schedule'
  | 'ht-heat-illness'
  | 'ts-natural-warning'
  | 'ts-high-ground'
  | 'ts-wait-all-clear'
  | 'md-first-aid-108'
  | 'md-calm-triage'
  | 'st-evacuate-clear'
  | 'st-no-entry-check'
  | 'sc-gate-verify'
  | 'sc-calm-lockdown';

export interface SafetyStep {
  id: string;
  heading: string;
  instruction: string;
  plainTip: string;
  illustrationId: IllustrationId;
  warning?: string;
  teacherAction: string;
  chairmanAction: string;
}

export interface ProvenanceInfo {
  authority: string;
  referenceDocument: string;
  verificationLabel: string;
  scopeNote: string;
}

export interface SafetyGuideDefinition {
  id: SafetyGuideId;
  tier: GuideTier;
  shortName: string;
  title: string;
  subtitle: string;
  plainOverview: string;
  iconName:
    | 'Activity'
    | 'Droplets'
    | 'Wind'
    | 'Flame'
    | 'Zap'
    | 'Sun'
    | 'Waves'
    | 'HeartPulse'
    | 'Building2'
    | 'ShieldCheck';
  accentClass: string;
  badgeClass: string;
  emergencyHelpline: string;
  heroIllustrationId: IllustrationId;
  provenance: ProvenanceInfo;
  phases: Record<SafetyPhase, SafetyStep[]>;
  dos: string[];
  donts: string[];
  checklist: string[];
  roleResponsibilities: {
    chairman: string[];
    teacher: string[];
  };
}

export const SAFETY_GUIDES: SafetyGuideDefinition[] = [
  // =========================================================================
  // CORE EXISTING GUIDES (4 ORIGINAL CAMPUS MODULES — INSTRUCTIONS PRESERVED)
  // =========================================================================
  {
    id: 'Earthquake',
    tier: 'CORE_EXISTING',
    shortName: 'Earthquake Safety',
    title: 'Earthquake Safety Guide',
    subtitle: 'Seismic Hazards & Tremor Protection (Drop, Cover, and Hold On)',
    plainOverview:
      'Protect students inside classrooms by dropping low under sturdy desks during shaking, then walking out calmly to open grounds once tremors stop.',
    iconName: 'Activity',
    accentClass: 'text-amber-400 bg-amber-500/10 border-amber-500/30',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    emergencyHelpline: '112 (National Emergency) · 108 (Ambulance)',
    heroIllustrationId: 'eq-drop-cover-hold',
    provenance: {
      authority: 'NDMA (National Disaster Management Authority, India)',
      referenceDocument: 'NDMA National School Safety Policy Guidelines (2016) & Earthquake Do’s/Don’ts',
      verificationLabel: 'Official Public Guideline Reference · Local SDMC Review Recommended',
      scopeNote:
        'Preserves all existing SURAKSHA Earthquake steps. Assembly points follow your campus School Disaster Management Plan.',
    },
    phases: {
      BEFORE: [
        {
          id: 'eq-b1',
          heading: 'Anchor Heavy Cupboards & Equipment',
          instruction: 'Secure heavy laboratory cupboards, book racks, and projectors to structural walls.',
          plainTip: 'Tall furniture tips easily during tremors and blocks classroom doors.',
          illustrationId: 'eq-secure-furniture',
          teacherAction: 'Report loose fans, shelves, or wall-mounted boards in your classroom.',
          chairmanAction: 'Schedule periodic wall-anchoring checks for labs, libraries, and classrooms.',
        },
        {
          id: 'eq-b2',
          heading: 'Know Exits & Open Assembly Areas',
          instruction: 'Memorize campus emergency exits and locate open assembly zones without overhead power cables.',
          plainTip: 'Every teacher and student should know two ways out of every building.',
          illustrationId: 'eq-exit-map',
          teacherAction: 'Walk your class along the primary and alternate exit routes before drills.',
          chairmanAction: 'Maintain clear signage and keep open assembly zones free from hanging cables.',
        },
        {
          id: 'eq-b3',
          heading: 'Keep a Classroom Emergency Kit Ready',
          instruction: 'Keep a classroom emergency kit with first-aid bandages, whistles, battery torches, and a battery radio.',
          plainTip: 'Whistles help trapped people signal without losing their voice.',
          illustrationId: 'eq-emergency-kit',
          teacherAction: 'Keep the classroom kit and class attendance register near the teacher desk.',
          chairmanAction: 'Ensure every floor and block has stocked first-aid kits, torches, and megaphones.',
        },
        {
          id: 'eq-b4',
          heading: 'Practice Drop, Cover, and Hold On Twice a Term',
          instruction: 'Practice the "Drop, Cover, and Hold On" drill twice every academic term.',
          plainTip: 'Calm repetition builds fast, panic-free habits for young students.',
          illustrationId: 'eq-drill',
          teacherAction: 'Conduct calm 5-minute classroom practice drills as scheduled.',
          chairmanAction: 'Calendar at least two school-wide mock drills per academic term.',
        },
      ],
      DURING: [
        {
          id: 'eq-d1',
          heading: 'DROP Down Immediately',
          instruction: 'DROP down onto your hands and knees immediately to prevent being knocked over.',
          plainTip: 'Staying low prevents falls when the floor shakes suddenly.',
          illustrationId: 'eq-drop-cover-hold',
          teacherAction: 'Call out "Drop, Cover, Hold On!" loudly and calmly to the class.',
          chairmanAction: 'Ensure classroom layouts allow students room to kneel near desks.',
        },
        {
          id: 'eq-d2',
          heading: 'COVER Head & Neck Under Sturdy Shelter',
          instruction:
            'COVER your head and neck under a sturdy desk or table. If no desk is near, crouch against an interior wall.',
          plainTip: 'Shield the head and neck with both arms away from windows and falling lights.',
          illustrationId: 'eq-drop-cover-hold',
          warning: 'Stay clear of exterior glass panes, chalkboards, and heavy ceiling fixtures.',
          teacherAction: 'Check that students stay tucked away from windows.',
          chairmanAction: 'Verify desks and classroom seating keep students away from full-height glass.',
        },
        {
          id: 'eq-d3',
          heading: 'HOLD ON Until Shaking Stops',
          instruction: 'HOLD ON to your shelter until violent shaking ceases. Protect your eyes from shattering glass.',
          plainTip: 'Desks can slide across the floor—hold a desk leg firmly with one hand.',
          illustrationId: 'eq-drop-cover-hold',
          teacherAction: 'Keep students calm and ask them to hold shelter until shaking stops completely.',
          chairmanAction: 'Coordinate campus siren or PA announcement once initial shaking subsides.',
        },
        {
          id: 'eq-d4',
          heading: 'Do NOT Run Outside During Shaking',
          instruction:
            'DO NOT run outside while shaking is occurring — falling masonry and glass cause 80% of injuries.',
          plainTip: 'Doorways and building exteriors drop bricks and shattered glass during active tremors.',
          illustrationId: 'eq-stay-inside',
          warning: 'Running outdoors mid-tremor puts students directly under falling facade debris.',
          teacherAction: 'Hold classroom doors safely and prevent students from bolting out mid-quake.',
          chairmanAction: 'Reinforce non-panic indoor shelter rules during staff briefings.',
        },
        {
          id: 'eq-d5',
          heading: 'Avoid Elevators & Crowded Stairwells',
          instruction: 'DO NOT use elevators or enter crowded stairwells during tremors.',
          plainTip: 'Power can fail inside lifts and crowded stairs cause dangerous stampedes.',
          illustrationId: 'eq-stay-inside',
          warning: 'Wait until shaking stops before guiding single-file movement on stairs.',
          teacherAction: 'Keep the class inside until tremors end and stairs are safe to walk.',
          chairmanAction: 'Ensure lift access doors display "Do Not Use During Earthquake/Fire" signs.',
        },
      ],
      AFTER: [
        {
          id: 'eq-a1',
          heading: 'Evacuate Single File to Open Ground',
          instruction: 'Evacuate in single file to designated outdoor sports grounds (Assembly Ground Alpha).',
          plainTip: 'Walk briskly without pushing, protecting heads with bags or books near exits.',
          illustrationId: 'eq-evacuate-field',
          teacherAction: 'Lead your line outdoors holding the class attendance register.',
          chairmanAction: 'Confirm assembly gates are unlocked and ground marshals are in position.',
        },
        {
          id: 'eq-a2',
          heading: 'Check Injuries & Conduct Roll Call',
          instruction: 'Check classmates for injuries and report any missing peers to your teacher immediately.',
          plainTip: 'Account for every child immediately using the class roster.',
          illustrationId: 'eq-evacuate-field',
          teacherAction: 'Complete student headcount and update campus safety status once settled.',
          chairmanAction: 'Consolidate attendance from all classes and dispatch First Aid team or dial 108/112.',
        },
        {
          id: 'eq-a3',
          heading: 'Stay Clear of Wires & Broken Gas Pipes',
          instruction: 'Do not touch exposed electrical cables, fallen transformers, or broken gas pipes.',
          plainTip: 'Damaged lab gas lines or wires may still be active or leaking after a tremor.',
          illustrationId: 'eq-power-aftershock',
          warning: 'Never strike matches, use lighters, or flip damaged electrical switches.',
          teacherAction: 'Keep students well outside cordoned areas and lab blocks.',
          chairmanAction: 'Shut off main power/gas supply safely and notify utility/fire authorities (101/112).',
        },
        {
          id: 'eq-a4',
          heading: 'Expect Aftershocks & Wait for Clearance',
          instruction: 'Expect aftershocks. Stay in open fields until structural safety engineers declare buildings safe.',
          plainTip: 'Aftershocks can collapse walls that were already cracked by the main quake.',
          illustrationId: 'eq-power-aftershock',
          teacherAction: 'Keep students seated together in the open field and away from walls.',
          chairmanAction: 'Do not reopen classrooms until qualified structural inspection clears the building.',
        },
      ],
    },
    dos: [
      'Drop under a heavy timber desk or bench',
      'Cover the back of your neck with both arms',
      'Turn off Bunsen burners & gas mains if in science labs',
      'Listen quietly to floor marshal instructions',
    ],
    donts: [
      'Do NOT panic, scream, or shove friends',
      'Do NOT stand near exterior glass windows or decorative facades',
      'Do NOT light matches or candles (gas leak risk)',
      'Do NOT rush toward stairways while tremors continue',
    ],
    checklist: [
      'Sturdy classroom desks positioned away from full-height glass',
      'Working whistle in student emergency pouches',
      'Battery-operated megaphone with floor marshal',
      'Class attendance muster register held by teacher',
    ],
    roleResponsibilities: {
      chairman: [
        'Form the School Disaster Management Committee (SDMC) and calendar two termly drills.',
        'Inspect non-structural hazards (tall shelves, fans, lab gas mains) before each term.',
        'Arrange structural inspection before allowing re-entry after any strong tremor.',
      ],
      teacher: [
        'Lead "Drop, Cover, and Hold On" calmly inside your classroom during shaking.',
        'Carry the class attendance register during post-tremor single-file evacuation.',
        'Report missing or injured students immediately at the open assembly ground.',
      ],
    },
  },

  {
    id: 'Flood',
    tier: 'CORE_EXISTING',
    shortName: 'Monsoon Flood',
    title: 'Monsoon Flood & Flash Flood Safety Guide',
    subtitle: 'Heavy Rainfall, Urban Inundation & Rising River Protocol',
    plainOverview:
      'Keep students dry and upstairs during rising floodwater, turn off power before inundation, and never cross moving water or flooded roads.',
    iconName: 'Droplets',
    accentClass: 'text-blue-400 bg-blue-500/10 border-blue-500/30',
    badgeClass: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    emergencyHelpline: '112 (Emergency) · 1070 / 1077 (Disaster Helpline)',
    heroIllustrationId: 'fl-vertical-move',
    provenance: {
      authority: 'NDMA & IMD (India Meteorological Department)',
      referenceDocument: 'NDMA Flood Safety Do’s/Don’ts & National School Safety Policy Guidelines (2016)',
      verificationLabel: 'Official Public Guideline Reference · Local SDMC Review Recommended',
      scopeNote:
        'Preserves all existing SURAKSHA Flood steps. Follow District Collector and IMD monsoon closure orders immediately.',
    },
    phases: {
      BEFORE: [
        {
          id: 'fl-b1',
          heading: 'Assess Campus Floodplain Risk',
          instruction: 'Identify whether your school or college campus lies in a low-lying river floodplain or coastal bowl.',
          plainTip: 'Knowing low points helps you plan which ground-floor rooms flood first.',
          illustrationId: 'fl-floodplain',
          teacherAction: 'Know which higher-floor rooms are designated for your class if rain surges.',
          chairmanAction: 'Map campus low-lying zones and prepare early-dismissal transport plans.',
        },
        {
          id: 'fl-b2',
          heading: 'Elevate Records, Generators & IT Systems',
          instruction:
            'Store important academic certificates, electrical generators, and IT server racks on the first or second floor.',
          plainTip: 'Elevating utilities protects equipment and prevents ground-floor electrical hazards.',
          illustrationId: 'fl-elevate-records',
          teacherAction: 'Keep student files and classroom electronics on upper shelves.',
          chairmanAction: 'Relocate critical servers, power backups, and school records above flood level.',
        },
        {
          id: 'fl-b3',
          heading: 'Clear Drains & Culverts Before June',
          instruction: 'Clean perimeter stormwater drains and culverts before the monsoon onset in June.',
          plainTip: 'Unblocked drains prevent sudden knee-deep courtyard waterlogging.',
          illustrationId: 'fl-drains-water',
          teacherAction: 'Report blocked courtyard gratings or leaking ground-floor roofs.',
          chairmanAction: 'Ensure pre-monsoon desilting and drain cleaning across the campus perimeter.',
        },
        {
          id: 'fl-b4',
          heading: 'Stock Safe Water & Purification Tablets',
          instruction: 'Keep emergency bottled drinking water and chlorine purification tablets stocked.',
          plainTip: 'Tap water lines often become contaminated when floodwaters rise.',
          illustrationId: 'fl-drains-water',
          teacherAction: 'Remind students to carry full reusable water bottles during heavy rain alerts.',
          chairmanAction: 'Maintain dry elevated reserves of sealed water and purification tablets.',
        },
      ],
      DURING: [
        {
          id: 'fl-d1',
          heading: 'Move Classes Upward to Higher Floors',
          instruction:
            'Move students upward to the second or third floor of solid multi-story academic blocks (vertical evacuation).',
          plainTip: 'Going upstairs inside a strong concrete building is safer than wading out into floods.',
          illustrationId: 'fl-vertical-move',
          teacherAction: 'Escort students calmly up interior stairs to safe upper classrooms and count heads.',
          chairmanAction: 'Coordinate parent communication and monitor IMD/District alerts before dismissal.',
        },
        {
          id: 'fl-d2',
          heading: 'Shut Off Main Electrical Breakers Early',
          instruction: 'Turn off main electricity breakers at the main distribution panel before water reaches outlets.',
          plainTip: 'Floodwater conducts electricity from submerged sockets and wiring.',
          illustrationId: 'fl-power-off',
          warning: 'Never wade into water to reach a live electrical panel—cut power early while dry.',
          teacherAction: 'Unplug classroom projectors and keep students away from wet switches.',
          chairmanAction: 'Have trained maintenance staff isolate ground-floor power breakers before inundation.',
        },
        {
          id: 'fl-d3',
          heading: 'Never Walk or Swim in Moving Water',
          instruction:
            'Never walk, wade, or swim through moving floodwaters — just 15 cm of swift water can sweep an adult off their feet.',
          plainTip: 'Even ankle-deep fast water hides strong currents and washed-out pavement.',
          illustrationId: 'fl-swift-water-danger',
          warning: '15 cm (6 inches) of moving water can knock people down; 60 cm can float school vehicles.',
          teacherAction: 'Strictly prohibit students from stepping into flooded courtyards or roads.',
          chairmanAction: 'Halt bus departures if approach roads or underpasses are waterlogged.',
        },
        {
          id: 'fl-d4',
          heading: 'Avoid Manholes, Sumped Roads & Junction Boxes',
          instruction: 'Stay away from flooded manholes, electrical junction boxes, and street drainage sumps.',
          plainTip: 'Open drains and electrified street poles are invisible under murky floodwater.',
          illustrationId: 'fl-swift-water-danger',
          warning: 'Murky water hides open manholes, sharp debris, and live submerged cables.',
          teacherAction: 'Keep students indoors on upper floors until safe pickup is confirmed.',
          chairmanAction: 'Mark/barricade ground-floor hazard points and coordinate with local municipal teams.',
        },
      ],
      AFTER: [
        {
          id: 'fl-a1',
          heading: 'Use Only Boiled or Purified Water',
          instruction: 'Drink only boiled or purified water to prevent cholera, typhoid, and waterborne illnesses.',
          plainTip: 'Floodwater contaminates groundwater and school overhead/underground tanks.',
          illustrationId: 'fl-boiled-water',
          teacherAction: 'Ensure students drink only verified clean/bottled water when classes resume.',
          chairmanAction: 'Test and chlorinate school water tanks before reopening taps.',
        },
        {
          id: 'fl-a2',
          heading: 'Discard Flood-Soaked Food Items',
          instruction: 'Do not eat flood-submerged food or cafeteria snacks.',
          plainTip: 'Even sealed-looking packets can be contaminated by muddy floodwater.',
          illustrationId: 'fl-boiled-water',
          teacherAction: 'Check student lunchboxes or canteen items if stored near ground level.',
          chairmanAction: 'Inspect canteen kitchens and safely dispose of compromised stock.',
        },
        {
          id: 'fl-a3',
          heading: 'Watch for Snakes, Rodents & Insects',
          instruction: 'Be alert for snakes, rodents, and insects seeking dry refuge inside classrooms.',
          plainTip: 'Displaced reptiles often hide in ground-floor cupboards, shoes, and corners.',
          illustrationId: 'fl-disinfect-wildlife',
          warning: 'Inspect desks, storage rooms, and toilets carefully before children enter.',
          teacherAction: 'Do a visual classroom safety check before seating returning students.',
          chairmanAction: 'Engage trained wildlife/pest clearance if water entered ground classrooms.',
        },
        {
          id: 'fl-a4',
          heading: 'Disinfect Buildings Before Reopening',
          instruction: 'Allow school buildings to be disinfected with bleaching powder before resuming classes.',
          plainTip: 'Mud and stagnant moisture carry skin and stomach infections.',
          illustrationId: 'fl-disinfect-wildlife',
          teacherAction: 'Verify classrooms smell clean, are dry, and have working electricity safely checked.',
          chairmanAction: 'Complete electrical safety checks and bleaching-powder sanitization prior to reopening.',
        },
      ],
    },
    dos: [
      'Move to higher floors with dry food & water bottles',
      'Switch off the main electric circuit breakers',
      'Keep mobile phones charged with power banks',
      'Follow official IMD & District Collector directives',
    ],
    donts: [
      'Do NOT step into murky stagnant water (snake & leptospirosis risk)',
      'Do NOT drive school buses or two-wheelers through flooded underpasses',
      'Do NOT touch electrical appliances standing on wet floors',
      'Do NOT spread unverified social media flood rumours',
    ],
    checklist: [
      'Drinking water purification tablets (Halazone/Chlorine)',
      'Inflatable buoyancy life-vests in sports storeroom',
      'Terrace solar emergency lamp charged',
      'High-elevation dry storage for student medical records',
    ],
    roleResponsibilities: {
      chairman: [
        'Monitor IMD rain warnings and District Collector school-closure orders.',
        'Clean campus drains pre-monsoon and isolate main power safely during inundation.',
        'Delay school bus movement until roads and underpasses are verified clear.',
      ],
      teacher: [
        'Guide students vertically to upper floors calmly and take attendance.',
        'Prevent any student from entering flooded courtyards or touching wet electrical points.',
        'Wait for official school/parent pickup clearance before releasing children.',
      ],
    },
  },

  {
    id: 'Cyclone',
    tier: 'CORE_EXISTING',
    shortName: 'Tropical Cyclone',
    title: 'Tropical Cyclone & Severe Storm Guide',
    subtitle: 'High Wind Velocity, Storm Surge & Structural Shelter Protocol',
    plainOverview:
      'Prepare trees and windows ahead of cyclone warnings, shelter students inside windowless core rooms, and stay indoors even during the deceptive calm eye.',
    iconName: 'Wind',
    accentClass: 'text-rose-400 bg-rose-500/10 border-rose-500/30',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    emergencyHelpline: '112 (Emergency) · 1070 / 1077 (Relief Control Room)',
    heroIllustrationId: 'cy-interior-room',
    provenance: {
      authority: 'NDMA & IMD Cyclone Warning Division',
      referenceDocument: 'NDMA Cyclone Do’s/Don’ts & School Safety Policy Guidelines (2016)',
      verificationLabel: 'Official Public Guideline Reference · Local SDMC Review Recommended',
      scopeNote:
        'Preserves all existing SURAKSHA Cyclone directives. Coastal campuses should suspend classes ahead of District/IMD landfall advisories.',
    },
    phases: {
      BEFORE: [
        {
          id: 'cy-b1',
          heading: 'Trim Weak Branches & Fasten Roofs',
          instruction: 'Inspect and trim weak tree branches, loose roof tiles, and exterior billboards on campus.',
          plainTip: 'Loose tin sheets and signboards become dangerous flying debris in cyclonic winds.',
          illustrationId: 'cy-trim-tape',
          teacherAction: 'Report cracked glass panes, loose sheds, or overhanging branches near classrooms.',
          chairmanAction: 'Schedule pre-cyclone pruning and secure rooftop water tanks, boards, and sheds.',
        },
        {
          id: 'cy-b2',
          heading: 'Protect Large Glass Windows',
          instruction: 'Install safety film or tape large window panes with masking tape in an X-pattern.',
          plainTip: 'Protective film or shutters help stop large glass shards from flying inward.',
          illustrationId: 'cy-trim-tape',
          teacherAction: 'Keep student desks away from large glass corridors during storm watches.',
          chairmanAction: 'Install storm shutters or shatter-resistant film on exposed windward windows.',
        },
        {
          id: 'cy-b3',
          heading: 'Stock 72-Hour Emergency Shelter Supplies',
          instruction: 'Stock 72 hours of non-perishable food, batteries, medical kits, and blankets in the campus shelter.',
          plainTip: 'Cyclones often cut power, roads, and supply lines for 2–3 days.',
          illustrationId: 'cy-shelter-stock',
          teacherAction: 'Keep classroom rosters, torches, and student medical/allergy notes ready.',
          chairmanAction: 'Maintain emergency rations, blankets, portable radios, and battery lanterns.',
        },
        {
          id: 'cy-b4',
          heading: 'Identify Strongest Windowless Interior Shelter',
          instruction: 'Identify the safest interior room (windowless auditorium core, reinforced library hall).',
          plainTip: 'Interior concrete corridors without windows protect best against wind and flying debris.',
          illustrationId: 'cy-interior-room',
          teacherAction: 'Know which reinforced interior room your class moves to if sheltered on campus.',
          chairmanAction: 'Designate and label structural shelter halls ahead of cyclone season.',
        },
      ],
      DURING: [
        {
          id: 'cy-d1',
          heading: 'Shelter Inside Windowless Core Rooms',
          instruction: 'Stay indoors inside interior rooms away from glass windows and tin roofs.',
          plainTip: 'Keep students seated away from doors, skylights, and lightweight roof halls.',
          illustrationId: 'cy-interior-room',
          teacherAction: 'Keep students together in the designated windowless room and monitor calm.',
          chairmanAction: 'Keep all classes in concrete core blocks; avoid tin-roofed assembly sheds.',
        },
        {
          id: 'cy-d2',
          heading: 'Close & Fasten Exterior Doors & Shutters',
          instruction: 'Close all exterior doors and windows securely. Fasten storm shutters.',
          plainTip: 'If wind enters through one broken window, pressure can lift weak roofs.',
          illustrationId: 'cy-interior-room',
          teacherAction: 'Check that classroom latches and bolts are fastened before moving to interior corridor.',
          chairmanAction: 'Ensure campus security locks external gates and shutters before peak gusts.',
        },
        {
          id: 'cy-d3',
          heading: 'Beware the Deceptive Eye of the Cyclone',
          instruction:
            'Beware of the "Eye of the Cyclone" — a deceptive period of calm. Winds will suddenly reverse and surge violently.',
          plainTip: 'Clear skies for 15–30 minutes do NOT mean the storm is over; the second wall hits from the opposite side.',
          illustrationId: 'cy-eye-warning',
          warning: 'Never let students step outdoors during sudden mid-storm calm!',
          teacherAction: 'Keep every student inside until official all-clear is announced by school leadership.',
          chairmanAction: 'Track official IMD radio/bulletins before allowing any outdoor movement.',
        },
        {
          id: 'cy-d4',
          heading: 'Disconnect Computers & Lab Equipment',
          instruction: 'Disconnect all computers, lab equipment, and television antennas.',
          plainTip: 'Power surges and lightning strikes during cyclones damage equipment and spark fires.',
          illustrationId: 'cy-shelter-stock',
          teacherAction: 'Switch off and unplug classroom smartboards and lab sockets early.',
          chairmanAction: 'Shut down non-essential electrical wings and rooftop antennas ahead of landfall.',
        },
      ],
      AFTER: [
        {
          id: 'cy-a1',
          heading: 'Wait for Official IMD / District All-Clear',
          instruction:
            'Remain inside until the local district administration or IMD announces the cyclone has passed completely.',
          plainTip: 'Squalls, loose roofs, and flooded roads remain dangerous immediately after landfall.',
          illustrationId: 'cy-eye-warning',
          teacherAction: 'Keep students seated indoors and maintain attendance checks.',
          chairmanAction: 'Coordinate safe release or hostel care only after District Administration clearance.',
        },
        {
          id: 'cy-a2',
          heading: 'Watch Out for Snapped Live Wires',
          instruction: 'Beware of snapped live electric wires dangling from uprooted banyan or neem trees.',
          plainTip: 'Fallen branches often hide energized power lines across wet lawns.',
          illustrationId: 'cy-downed-wires',
          warning: 'Assume EVERY fallen wire is live. Keep at least 10 metres away.',
          teacherAction: 'Block doorway exits leading toward downed trees or puddles with wires.',
          chairmanAction: 'Keep power off, tape off fallen wire zones, and call the electricity board.',
        },
        {
          id: 'cy-a3',
          heading: 'Report Structural Cracks & Gas Odors',
          instruction: 'Report structural wall cracks, fallen roofs, or gas odors to the Chairman.',
          plainTip: 'High winds and water seepage can weaken boundary walls and lab gas pipes.',
          illustrationId: 'cy-downed-wires',
          teacherAction: 'Immediately flag damp walls, ceiling sag, or odd odors before entering rooms.',
          chairmanAction: 'Log damages and restrict access to weakened campus blocks until inspected.',
        },
        {
          id: 'cy-a4',
          heading: 'Clear Campus Pathways Safely (Adults Only)',
          instruction: 'Assist sanitation teams in removing debris from campus pathways.',
          plainTip: 'Wear closed footwear and gloves when adult teams clear shattered glass or branches.',
          illustrationId: 'cy-downed-wires',
          teacherAction: 'Keep students away from cleanup zones containing broken glass or metal sheets.',
          chairmanAction: 'Deploy equipped adult maintenance crews after power lines are confirmed dead.',
        },
      ],
    },
    dos: [
      'Huddle in interior corridors or windowless rooms',
      'Keep emergency battery radio tuned to Akashvani (AIR)',
      'Anchor loose outdoor benches and sports equipment',
      'Wear closed sports shoes to protect feet from glass shards',
    ],
    donts: [
      'Do NOT go outdoors during the eye of the cyclone calm',
      'Do NOT stand under tall trees or electric poles',
      'Do NOT touch fallen wires or damp masonry walls',
      'Do NOT venture near the seashore to watch high tidal waves',
    ],
    checklist: [
      'Heavy-duty battery lanterns and spare torches',
      'AM/FM portable battery radio for IMD storm alerts',
      'Heavy plastic tarpaulins and nylon ropes',
      'Emergency student emergency contact registry',
    ],
    roleResponsibilities: {
      chairman: [
        'Act early on IMD cyclone alerts—close campus in advance when landfall warnings are issued.',
        'Trim weak trees, anchor loose sports gear, and ready reinforced interior rooms.',
        'Keep students sheltered until official District Administration clearance is received.',
      ],
      teacher: [
        'Unplug classroom equipment and guide students quietly to interior windowless corridors.',
        'Keep students indoors during the calm eye of the storm.',
        'Ensure closed shoes are worn and keep children away from downed wires afterward.',
      ],
    },
  },

  {
    id: 'Fire',
    tier: 'CORE_EXISTING',
    shortName: 'Campus Fire',
    title: 'Campus Fire & Electrical Hazard Guide',
    subtitle: 'Smoke Egress, Fire Extinguishers (PASS Method) & Safe Evacuation',
    plainOverview:
      'Keep every exit unlocked and clear, raise the alarm immediately, crawl low under smoke using stairs—never lifts—and leave belongings behind.',
    iconName: 'Flame',
    accentClass: 'text-red-400 bg-red-500/10 border-red-500/30',
    badgeClass: 'bg-red-500/15 text-red-300 border-red-500/30',
    emergencyHelpline: '101 (Fire Service) · 112 (Emergency)',
    heroIllustrationId: 'fi-crawl-smoke',
    provenance: {
      authority: 'NDMA & State Fire Services Guidelines',
      referenceDocument: 'NDMA Fire Safety Do’s/Don’ts & School Safety Policy Guidelines (2016)',
      verificationLabel: 'Official Public Guideline Reference · Local Fire NOC Inspection Recommended',
      scopeNote:
        'Preserves all existing SURAKSHA Fire steps. Prioritizes immediate alarm, rapid evacuation, calling 101/112, and personal safety over active firefighting.',
    },
    phases: {
      BEFORE: [
        {
          id: 'fi-b1',
          heading: 'Keep Corridors & Fire Exits 100% Clear',
          instruction:
            'Ensure all campus corridors, staircases, and fire exits remain 100% free of bicycles or unused desks.',
          plainTip: 'Even one stacked bench in a narrow stairwell can cause a fatal bottleneck in smoke.',
          illustrationId: 'fi-clear-corridors',
          teacherAction: 'Keep classroom doorways unobstructed and report corridor storage immediately.',
          chairmanAction: 'Audit daily that all fire exits are unlocked during school hours and clear of clutter.',
        },
        {
          id: 'fi-b2',
          heading: 'Inspect Extinguisher Pressure Gauges Monthly',
          instruction:
            'Check fire extinguishers (ABC Dry Chemical Powder & CO2) every month for green pressure gauge reading.',
          plainTip: 'Expired or depressurized cylinders fail when needed by trained staff.',
          illustrationId: 'fi-clear-corridors',
          teacherAction: 'Notice extinguisher locations near your wing and report damaged seals.',
          chairmanAction: 'Maintain valid annual fire inspection tags and monthly pressure-gauge logs.',
        },
        {
          id: 'fi-b3',
          heading: 'Conduct PASS Awareness & Evacuation Drills',
          instruction: 'Train all high school students and teachers in the P-A-S-S technique (Pull, Aim, Squeeze, Sweep).',
          plainTip: 'Always prioritize raising the alarm and evacuating students first—call 101 immediately.',
          illustrationId: 'fi-clear-corridors',
          warning: 'Never delay student evacuation or risk lives trying to fight a spreading or smoky fire.',
          teacherAction: 'Focus on leading students rapidly to the assembly ground and calling emergency services.',
          chairmanAction: 'Arrange certified fire-department demonstrations for designated adult marshals.',
        },
        {
          id: 'fi-b4',
          heading: 'Install Smoke Alarms & Illuminated EXIT Signs',
          instruction: 'Install smoke alarms and illuminated photoluminescent EXIT signs along all paths.',
          plainTip: 'Glow-in-the-dark exit signs guide people even when power fails and corridors fill with smoke.',
          illustrationId: 'fi-clear-corridors',
          teacherAction: 'Point out illuminated EXIT signs to every new batch of students.',
          chairmanAction: 'Test smoke detectors, emergency hooters, and exit signage batteries regularly.',
        },
      ],
      DURING: [
        {
          id: 'fi-d1',
          heading: 'Sound the Fire Alarm Immediately',
          instruction: 'Sound the nearest manual fire alarm pull station immediately.',
          plainTip: 'Every second counts—alert the entire building and dial 101 / 112 right away.',
          illustrationId: 'fi-alarm-call',
          teacherAction: 'Pull the nearest alarm or shout "FIRE!" clearly and start immediate evacuation.',
          chairmanAction: 'Trigger campus-wide evacuation siren and ensure Fire Service (101) is called.',
        },
        {
          id: 'fi-d2',
          heading: 'CRAWL LOW Under Thick Smoke',
          instruction: 'CRAWL LOW under smoke — clean, breathable air is always within 30 to 60 cm of the floor.',
          plainTip: 'Toxic smoke and heat rise to the ceiling; cover nose/mouth with a damp cloth if available.',
          illustrationId: 'fi-crawl-smoke',
          warning: 'Smoke inhalation is far more dangerous than flames—stay low near the floor.',
          teacherAction: 'Guide students low along the wall toward the nearest clear fire exit.',
          chairmanAction: 'Keep corridor floor-level photoluminescent arrows visible and unblocked.',
        },
        {
          id: 'fi-d3',
          heading: 'Feel Closed Doors Before Opening',
          instruction:
            'Feel doors with the back of your hand before opening. If hot, DO NOT OPEN; use secondary window or exit.',
          plainTip: 'Touching with the back of the hand prevents your palm muscles from spasming onto hot metal.',
          illustrationId: 'fi-door-heat-stairs',
          warning: 'Opening a hot door can let a sudden blast of flame and superheated smoke rush in.',
          teacherAction: 'Test corridor/stair doors before leading students through; switch to alternate exit if warm.',
          chairmanAction: 'Ensure every classroom/wing has an unobstructed secondary egress route.',
        },
        {
          id: 'fi-d4',
          heading: 'Never Use Elevators — Take Fire Stairs',
          instruction: 'Never enter an elevator. Walk briskly down the fire staircase to the ground.',
          plainTip: 'Elevators can stop mid-shaft or open directly onto the fire floor.',
          illustrationId: 'fi-door-heat-stairs',
          teacherAction: 'Count students at the door, walk briskly down stairs single-file, and close doors behind you.',
          chairmanAction: 'Ensure stairwell fire doors close properly to slow smoke spread.',
        },
        {
          id: 'fi-d5',
          heading: 'Clothes on Fire: STOP, DROP, AND ROLL',
          instruction: 'If clothes catch fire: STOP, DROP, AND ROLL to smother the flames.',
          plainTip: 'Running feeds oxygen to flames; rolling tightly on the ground cuts off air.',
          illustrationId: 'fi-stop-drop-roll',
          warning: 'Cover your face with both hands while rolling back and forth until flames go out.',
          teacherAction: 'Assist using a fire blanket/coat if safe and cool burned skin with clean running water.',
          chairmanAction: 'Ensure fire blankets are kept in science labs and kitchens.',
        },
      ],
      AFTER: [
        {
          id: 'fi-a1',
          heading: 'Assemble Immediately for Headcount',
          instruction: 'Assemble immediately at Assembly Ground Alpha for headcount roll call.',
          plainTip: 'Stand well upwind and away from building walls and fire-truck lanes.',
          illustrationId: 'fi-assembly-no-reentry',
          teacherAction: 'Take immediate roll call within 3 minutes and report missing students right away.',
          chairmanAction: 'Verify gate access is clear for incoming Fire Brigade vehicles.',
        },
        {
          id: 'fi-a2',
          heading: 'NEVER Re-Enter a Burning Building',
          instruction: 'NEVER re-enter a burning building to retrieve bags, books, or phones.',
          plainTip: 'Smoke and collapsing ceilings can trap anyone going back inside within seconds.',
          illustrationId: 'fi-assembly-no-reentry',
          warning: 'Life is irreplaceable—bags and phones can always be replaced.',
          teacherAction: 'Station a staff member near entrances to stop panicked students from going back.',
          chairmanAction: 'Hand over campus building map and missing-person info immediately to Fire Officer.',
        },
        {
          id: 'fi-a3',
          heading: 'Brief the Fire Brigade Officer Immediately',
          instruction: 'Inform the fire brigade officer immediately if any student is trapped or unaccounted for.',
          plainTip: 'Give the exact room number, floor, and last known location so trained firefighters can act.',
          illustrationId: 'fi-assembly-no-reentry',
          teacherAction: 'Provide exact missing-student names and last classroom floor to the coordinator.',
          chairmanAction: 'Meet the arriving Fire Officer at the main gate with headcount summary and floor layout.',
        },
        {
          id: 'fi-a4',
          heading: 'Cool Minor Burns with Clean Running Water',
          instruction: 'Cool minor burns with clean cold running water for 15 minutes. Do not apply ghee or butter.',
          plainTip: 'Grease, oil, toothpaste, or butter traps heat inside the skin and increases infection.',
          illustrationId: 'fi-assembly-no-reentry',
          teacherAction: 'Escort anyone with smoke inhalation or burns straight to First Aid / Ambulance (108).',
          chairmanAction: 'Arrange immediate medical transport for any burn or smoke-exposed person.',
        },
      ],
    },
    dos: [
      'Crawl low under smoke with a damp cloth over nose',
      'Follow illuminated EXIT signboards calmly',
      'Assemble on the open athletics ground',
      'Report headcount to the class teacher within 3 minutes',
    ],
    donts: [
      'Do NOT use elevators under any circumstances',
      'Do NOT run back inside for school bags or wallets',
      'Do NOT lock exit doors during school hours',
      'Do NOT open doors that feel warm to touch',
    ],
    checklist: [
      'Fire extinguishers mounted at 1.2m height with valid inspection tags',
      'Sand buckets and fire blankets in Chemistry laboratories',
      'Functional fire hose reels with tested water pressure',
      'Emergency siren audible across all classrooms and hostels',
    ],
    roleResponsibilities: {
      chairman: [
        'Keep all fire exits unlocked during school hours and corridors clear of furniture.',
        'Maintain valid fire safety compliance, working sirens, and clear driveway access for fire engines.',
        'Brief arriving Fire Service officers (101) with exact floor plans and missing headcounts.',
      ],
      teacher: [
        'Raise alarm immediately, test door temperature, and evacuate via stairs—never lifts.',
        'Leave bags behind, crawl low if smoky, and take 3-minute headcount at the assembly ground.',
        'Never permit students to re-enter until the Fire Brigade gives official clearance.',
      ],
    },
  },

  // =========================================================================
  // EXTENDED OFFICIAL SCHOOL EMERGENCY GUIDES (CLEARLY DISTINGUISHED TIER)
  // =========================================================================
  {
    id: 'Lightning',
    tier: 'EXTENDED_OFFICIAL',
    shortName: 'Lightning Safety',
    title: 'Lightning & Thunderstorm Safety Guide',
    subtitle: 'NDMA & IMD 30-30 Rule for Playgrounds, Bus Stops & Classrooms',
    plainOverview:
      'Bring all students off open playgrounds as soon as thunder is heard using the 30-30 rule, and shelter inside enclosed concrete buildings.',
    iconName: 'Zap',
    accentClass: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30',
    badgeClass: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/30',
    emergencyHelpline: '112 (Emergency) · 108 (Ambulance)',
    heroIllustrationId: 'lt-30-30-rule',
    provenance: {
      authority: 'NDMA & IMD (India Meteorological Department)',
      referenceDocument: 'NDMA Lightning Safety Do’s/Don’ts & IMD Damini / 30-30 Rule Advisory',
      verificationLabel: 'Official Public Guideline Reference · Local SDMC Review Recommended',
      scopeNote:
        'Extended official module added alongside the 4 core guides. Always halt PT/sports immediately when thunder is audible.',
    },
    phases: {
      BEFORE: [
        {
          id: 'lt-b1',
          heading: 'Follow the Official 30-30 Rule for Outdoor Sports',
          instruction:
            'If thunder follows lightning within 30 seconds, move all students indoors immediately; wait 30 minutes after the last thunderclap before resuming outdoor activities.',
          plainTip: 'If you can hear thunder, lightning is already close enough to strike the playground.',
          illustrationId: 'lt-30-30-rule',
          teacherAction: 'Check sky conditions and pause outdoor PT/games at the first rumble of thunder.',
          chairmanAction: 'Authorize coaches and teachers to cancel playground periods immediately on thunderstorm alerts.',
        },
        {
          id: 'lt-b2',
          heading: 'Install & Inspect Lightning Arresters on Tall Blocks',
          instruction:
            'Ensure main school buildings and hostels are equipped with properly grounded lightning protection systems.',
          plainTip: 'Lightning arresters safely channel electrical strikes into the ground.',
          illustrationId: 'lt-indoor-shelter',
          teacherAction: 'Report detached earthing strips or rooftop wiring issues to campus maintenance.',
          chairmanAction: 'Have certified electricians test lightning arrester grounding annually before monsoon.',
        },
      ],
      DURING: [
        {
          id: 'lt-d1',
          heading: 'Move Inside an Enclosed Substantial Building',
          instruction:
            'Move students quickly inside a fully enclosed concrete building or hard-topped school bus with windows rolled up.',
          plainTip: 'Open tin-roofed sports gazebos and boundary walls do NOT protect against lightning.',
          illustrationId: 'lt-indoor-shelter',
          teacherAction: 'Clear playgrounds, swimming pools, and terraces in under 2 minutes when thunder begins.',
          chairmanAction: 'Keep classroom blocks open as immediate shelters during morning/afternoon storms.',
        },
        {
          id: 'lt-d2',
          heading: 'Stay Away from Isolated Trees, Water & Metal',
          instruction:
            'Never shelter under isolated tall trees, near open fields, metal fences, water puddles, or flagpoles.',
          plainTip: 'Trees attract lightning strikes and send deadly current through the ground and trunks.',
          illustrationId: 'lt-avoid-trees-water',
          warning: 'Rubber-soled sports shoes do NOT insulate against lightning.',
          teacherAction: 'Keep students away from classroom metal window grilles, taps, and corded electrical gear.',
          chairmanAction: 'Halt outdoor maintenance work and keep students away from wet sports grounds.',
        },
      ],
      AFTER: [
        {
          id: 'lt-a1',
          heading: 'Wait 30 Minutes After Final Thunder',
          instruction:
            'Keep students indoors for at least 30 minutes after the last thunderclap, as strikes can occur as storms move away.',
          plainTip: 'Blue sky overhead does not guarantee safety if distant storm clouds remain active.',
          illustrationId: 'lt-30-30-rule',
          teacherAction: 'Continue indoor classroom activities until school leadership gives outdoor clearance.',
          chairmanAction: 'Wait 30 minutes past last thunder before reopening playgrounds or outdoor queues.',
        },
        {
          id: 'lt-a2',
          heading: 'Call 108/112 Immediately for Any Lightning Strike Injury',
          instruction:
            'If anyone is struck, call 108/112 immediately—victims carry no residual electrical charge and are safe to touch for first aid.',
          plainTip: 'Trained staff can begin basic first aid right away while emergency medical help is on the way.',
          illustrationId: 'md-first-aid-108',
          teacherAction: 'Send for the school First Aid team immediately and keep other students calm and indoors.',
          chairmanAction: 'Dispatch ambulance (108/112) and notify parents immediately.',
        },
      ],
    },
    dos: [
      'Apply the 30-30 rule for every playground and sports period',
      'Shelter inside substantial enclosed concrete buildings',
      'Stay away from plumbing pipes, wet taps, and wired appliances',
      'Monitor official IMD/Damini alerts during pre-monsoon and monsoon months',
    ],
    donts: [
      'Do NOT shelter under isolated tall trees or open metal sheds',
      'Do NOT assume rubber sports shoes prevent lightning injury',
      'Do NOT remain in open grounds, metal bleachers, or pools during thunder',
      'Do NOT use wired phones or touch plugged-in computers during peak lightning',
    ],
    checklist: [
      'Whistle carried by PT/sports teachers to recall playground classes fast',
      'Verified earthing & lightning arrester inspection on tall academic blocks',
      'First-aid room notified when local IMD thunderstorm warning is active',
    ],
    roleResponsibilities: {
      chairman: [
        'Maintain building lightning arresters and establish playground halt authority for PE teachers.',
        'Coordinate safe indoor waiting zones during severe afternoon storms at dismissal.',
      ],
      teacher: [
        'Evacuate sports fields at the first sound of thunder using the 30-30 rule.',
        'Keep students away from metal railings, taps, and windows indoors.',
      ],
    },
  },

  {
    id: 'ExtremeHeat',
    tier: 'EXTENDED_OFFICIAL',
    shortName: 'Heat Wave SOP',
    title: 'Extreme Heat & Heat Wave School Guide',
    subtitle: 'NDMA & Ministry of Education School Heat Wave Preparedness SOP',
    plainOverview:
      'Shift physical activities to cool morning hours, provide clean water breaks every hour, and recognize heat exhaustion warning signs early.',
    iconName: 'Sun',
    accentClass: 'text-orange-400 bg-orange-500/10 border-orange-500/30',
    badgeClass: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    emergencyHelpline: '108 (Ambulance) · 112 (Emergency)',
    heroIllustrationId: 'ht-hydration-shade',
    provenance: {
      authority: 'NDMA & Ministry of Education (Government of India)',
      referenceDocument: 'NDMA Heat Wave Guidelines & MoE School Heat Wave Advisory SOPs',
      verificationLabel: 'Official Public Guideline Reference · Local SDMC Review Recommended',
      scopeNote:
        'Extended official module added alongside the 4 core guides. Always comply with state education department summer timing revisions.',
    },
    phases: {
      BEFORE: [
        {
          id: 'ht-b1',
          heading: 'Adjust Timings & Shorten Outdoor Assemblies',
          instruction:
            'Schedule school timings early in the morning during heat wave advisories and conduct assemblies indoors or in shaded areas.',
          plainTip: 'Direct midday sun between 12:00 PM and 3:00 PM poses the highest heat-stroke risk.',
          illustrationId: 'ht-morning-schedule',
          teacherAction: 'Move outdoor classes or warm-ups into shaded halls whenever temperatures spike.',
          chairmanAction: 'Implement early-morning hours, cool-roof shading, and functional fans across classrooms.',
        },
        {
          id: 'ht-b2',
          heading: 'Set Up Multiple Cool Drinking Water Stations',
          instruction:
            'Install accessible, shaded drinking water stations across every floor and stock ORS packets in the sick bay.',
          plainTip: 'Children often forget to drink water unless prompted between periods.',
          illustrationId: 'ht-hydration-shade',
          teacherAction: 'Build short "water-sip breaks" into the class timetable during hot months.',
          chairmanAction: 'Ensure water coolers are clean, shaded, and stocked with ORS/first-aid supplies.',
        },
      ],
      DURING: [
        {
          id: 'ht-d1',
          heading: 'Cancel Midday Sports & Keep Bus Rides Cool',
          instruction:
            'Avoid outdoor exposure between 12:00 PM and 3:00 PM; ensure school buses are not overcrowded and carry drinking water.',
          plainTip: 'Light-colored, loose cotton clothing, caps, or umbrellas reduce heat absorption.',
          illustrationId: 'ht-hydration-shade',
          teacherAction: 'Keep students indoors during afternoon breaks and verify everyone drinks water.',
          chairmanAction: 'Check bus ventilation, drinking water flasks, and first-aid kits before afternoon routes.',
        },
        {
          id: 'ht-d2',
          heading: 'Spot Heat Exhaustion & Heat Stroke Symptoms Fast',
          instruction:
            'Watch for dizziness, headache, nausea, heavy sweating, confusion, or hot dry skin—move affected students to cool shade immediately.',
          plainTip: 'Heat stroke is a medical emergency; fast cooling and calling 108 saves lives.',
          illustrationId: 'ht-heat-illness',
          warning: 'Never leave a sleeping or unwell child unattended inside a parked school bus.',
          teacherAction: 'Escort dizzy students to a cool room, loosen tight collars/ties, cool with wet cloths, and alert nurse.',
          chairmanAction: 'Ensure bus drivers physically sweep every bus row after every drop-off.',
        },
      ],
      AFTER: [
        {
          id: 'ht-a1',
          heading: 'Rest, Rehydrate & Follow Medical Advice',
          instruction:
            'Notify parents promptly for any heat-related illness, allow full rest in shade, and seek medical evaluation for persistent symptoms.',
          plainTip: 'Do not give fluids if a student is unconscious or confused—keep airway safe and call 108.',
          illustrationId: 'ht-heat-illness',
          teacherAction: 'Monitor recovering students closely and avoid resuming vigorous PT the same day.',
          chairmanAction: 'Review classroom ventilation and afternoon transport schedules after any heat incident.',
        },
      ],
    },
    dos: [
      'Schedule outdoor assemblies and PT before 9:30 AM in hot weather',
      'Prompt students to take regular water sips even when not thirsty',
      'Allow loose light-colored cotton uniforms, caps, or umbrellas outdoors',
      'Equip every school bus with drinking water and a bus-sweep check',
    ],
    donts: [
      'Do NOT conduct sunny outdoor sports or punishment standing between 12 PM and 3 PM',
      'Do NOT overcrowd unventilated buses or leave any student in a parked vehicle',
      'Do NOT give caffeinated or heavily sugared drinks for dehydration',
      'Do NOT ignore dizziness, muscle cramps, or sudden confusion in hot weather',
    ],
    checklist: [
      'Shaded drinking water stations working on every floor',
      'ORS packets, cool packs, and clean damp towels in medical room',
      'Classroom fans, window curtains/blinds, and cross-ventilation checked',
    ],
    roleResponsibilities: {
      chairman: [
        'Revise timetables/assemblies per District heat wave advisories and verify classroom fans.',
        'Mandate end-of-trip school bus seat checks and drinking water onboard.',
      ],
      teacher: [
        'Schedule hourly hydration breaks and move PE/activities into shaded rooms.',
        'Recognize early dizziness or flushed skin and move students to cool shade immediately.',
      ],
    },
  },

  {
    id: 'Tsunami',
    tier: 'EXTENDED_OFFICIAL',
    shortName: 'Tsunami Safety',
    title: 'Coastal Tsunami & Sea Surge Guide',
    subtitle: 'NDMA & INCOIS Coastal School Early Evacuation Protocol',
    plainOverview:
      'For coastal schools: treat strong earthquakes or sudden receding seawater as natural warnings—move immediately inland to higher ground and wait for official INCOIS/District clearance.',
    iconName: 'Waves',
    accentClass: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    emergencyHelpline: '112 (Emergency) · 1070 / 1077 (State/District Emergency)',
    heroIllustrationId: 'ts-high-ground',
    provenance: {
      authority: 'NDMA & INCOIS (Indian National Centre for Ocean Information Services)',
      referenceDocument: 'NDMA Tsunami Guidelines & INCOIS Coastal Tsunami Preparedness Do’s/Don’ts',
      verificationLabel: 'Official Public Guideline Reference · Local SDMC Review Recommended',
      scopeNote:
        'Extended official module added alongside the 4 core guides, relevant to coastal schools and coastal excursions.',
    },
    phases: {
      BEFORE: [
        {
          id: 'ts-b1',
          heading: 'Learn Both Natural Warnings & Map High Ground',
          instruction:
            'Know the natural signs—a strong coastal earthquake or sudden unusual sea water recession—and identify elevated evacuation routes inland.',
          plainTip: 'You may not have time to wait for a siren if an earthquake happens right offshore.',
          illustrationId: 'ts-natural-warning',
          teacherAction: 'Know the inland high-ground route if your school or field trip is near the coast.',
          chairmanAction: 'Mark inland elevation assembly routes in the SDMP for coastal campuses.',
        },
      ],
      DURING: [
        {
          id: 'ts-d1',
          heading: 'Move Immediately to Higher Ground or Inland',
          instruction:
            'Evacuate coastal lowlands immediately on foot toward designated higher ground or inland hills without waiting to collect belongings.',
          plainTip: 'Tsunami waves travel faster than vehicles on jammed coastal roads—move uphill on foot.',
          illustrationId: 'ts-high-ground',
          warning: 'Never go toward the beach to watch receding water or incoming waves.',
          teacherAction: 'Lead single-file evacuation uphill immediately with the class attendance sheet.',
          chairmanAction: 'Sound coastal evacuation protocol and relay INCOIS/District warning updates.',
        },
      ],
      AFTER: [
        {
          id: 'ts-a1',
          heading: 'Wait for Official All-Clear — Expect Multiple Waves',
          instruction:
            'Stay on high ground until official INCOIS or district administration clearance, as destructive tsunami wave trains can continue for hours.',
          plainTip: 'The first wave is often NOT the largest; later surges can arrive hours apart.',
          illustrationId: 'ts-wait-all-clear',
          teacherAction: 'Keep students safely on high ground and use boiled/sealed water only.',
          chairmanAction: 'Confirm structural safety and official all-clear before anyone returns downhill.',
        },
      ],
    },
    dos: [
      'Evacuate uphill or inland immediately after strong coastal shaking or receding tides',
      'Leave school bags behind and carry the class attendance register',
      'Stay away from coastal creeks, estuaries, and beaches until official clearance',
    ],
    donts: [
      'Do NOT go down to the shoreline to watch exposed seabed or waves',
      'Do NOT return after the first wave passes—multiple surges follow for hours',
      'Do NOT enter flooded or damaged buildings or drink unverified water',
    ],
    checklist: [
      'Elevated inland evacuation route posted in coastal campuses',
      'Emergency battery radio and district emergency numbers saved',
      'Student emergency go-bag with water bottles and class roster',
    ],
    roleResponsibilities: {
      chairman: [
        'Establish pre-planned inland high-ground routes for coastal campuses or beach trips.',
        'Monitor INCOIS/DDMA official advisories before authorizing downhill return.',
      ],
      teacher: [
        'Act immediately on natural warnings (strong coastal tremor or sea withdrawal).',
        'Keep students together on elevated ground until official all-clear.',
      ],
    },
  },

  {
    id: 'MedicalEmergency',
    tier: 'EXTENDED_OFFICIAL',
    shortName: 'Medical Emergency',
    title: 'School Medical Emergency & First Aid Guide',
    subtitle: 'NDMA School Safety Policy First-Aid & Emergency Medical Referral Protocol',
    plainOverview:
      'Keep the patient calm and safe, summon the school First Aid Team and Ambulance (108/112) immediately, and avoid unsafe untrained interventions.',
    iconName: 'HeartPulse',
    accentClass: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    emergencyHelpline: '108 (Ambulance) · 112 (Emergency) · Nearest Partner Hospital',
    heroIllustrationId: 'md-first-aid-108',
    provenance: {
      authority: 'NDMA National School Safety Policy Guidelines (2016)',
      referenceDocument: 'NDMA School Safety Policy (First Aid Team, Hospital Linkages & Trauma Kits)',
      verificationLabel: 'Official Public Guideline Reference · Certified First-Aid Training Recommended',
      scopeNote:
        'Extended official reference covering school response coordination and ambulance referral—not a substitute for certified medical care.',
    },
    phases: {
      BEFORE: [
        {
          id: 'md-b1',
          heading: 'Maintain First-Aid Kits, Sick Bay & Hospital Links',
          instruction:
            'Keep unexpired first-aid kits on every floor, maintain student allergy/medical records, and display emergency numbers for 108 and the nearest hospital.',
          plainTip: 'Quick access to student asthma, allergy, or epilepsy notes saves critical minutes.',
          illustrationId: 'md-first-aid-108',
          teacherAction: 'Know which students in your class have known allergies or medical plans.',
          chairmanAction: 'Stock sick-bay kits, stretcher, and formal tie-ups with nearby hospitals.',
        },
      ],
      DURING: [
        {
          id: 'md-d1',
          heading: 'Ensure Scene Safety & Call 108 / School Nurse Immediately',
          instruction:
            'Check the area is safe from electricity or traffic, summon the school nurse/First Aid Team immediately, and dial 108/112 for serious injury, chest pain, breathing trouble, or unconsciousness.',
          plainTip: 'Assign one adult to stay with the student and another to meet the ambulance at the gate.',
          illustrationId: 'md-first-aid-108',
          warning: 'Do not move a student with suspected neck, back, or head trauma unless in immediate danger.',
          teacherAction: 'Stay calmly beside the student, clear crowding classmates away, and call for medical help.',
          chairmanAction: 'Dispatch ambulance (108), clear the main driveway, and notify parents promptly.',
        },
        {
          id: 'md-d2',
          heading: 'Keep Crowd Back & Provide Trained Basic Care Only',
          instruction:
            'Keep onlookers clear for fresh air, apply clean direct pressure only to visible minor bleeding with gloves, and let trained personnel handle CPR or trauma stabilization.',
          plainTip: 'Crowding causes panic and blocks airflow; calm reassurance reduces shock.',
          illustrationId: 'md-calm-triage',
          teacherAction: 'Assign a fellow teacher to escort the rest of the class calmly to another room.',
          chairmanAction: 'Maintain an emergency escort teacher and share student medical card with paramedics.',
        },
      ],
      AFTER: [
        {
          id: 'md-a1',
          heading: 'Document Incident & Restock Emergency Supplies',
          instruction:
            'Record time, symptoms, and actions given to paramedics, notify family members, and replenish used first-aid supplies.',
          plainTip: 'Clear timeline notes help hospital doctors treat the student faster.',
          illustrationId: 'md-calm-triage',
          teacherAction: 'Provide incident details accurately to the school medical officer and principal.',
          chairmanAction: 'Follow up with hospital/family and restock medical kits the same day.',
        },
      ],
    },
    dos: [
      'Call 108 / 112 and the school First Aid Team immediately for severe emergencies',
      'Keep classmates clear so the patient has space and fresh air',
      'Use disposable gloves when tending to bleeding wounds',
      'Keep ambulance access gates unobstructed at all times',
    ],
    donts: [
      'Do NOT crowd around an injured or fainted student',
      'Do NOT move a person with suspected spinal, neck, or severe head injury unless in immediate danger',
      'Do NOT force water or food into an unconscious or vomiting person',
      'Do NOT administer unprescribed medicines to students',
    ],
    checklist: [
      'Unexpired bandages, antiseptic, gloves, and stretcher checked monthly',
      'Student medical allergy/chronic condition register accessible to sick bay',
      '108, 112, and nearest partner hospital phone numbers posted by every phone',
    ],
    roleResponsibilities: {
      chairman: [
        'Arrange annual certified First Aid / CPR training for teachers and First Aid Task Force staff.',
        'Maintain hospital linkage, sick bay equipment, and parent emergency contact consent records.',
      ],
      teacher: [
        'Clear bystanders, summon medical help immediately, and avoid unsafe movement of injured students.',
        'Keep the rest of the class calm and away from the emergency site.',
      ],
    },
  },

  {
    id: 'StructuralDamage',
    tier: 'EXTENDED_OFFICIAL',
    shortName: 'Structural Damage',
    title: 'Building & Structural Damage Safety Guide',
    subtitle: 'NDMA National School Safety Policy Structural & Non-Structural Hazard Protocol',
    plainOverview:
      'If plaster falls, wide wall cracks appear, or abnormal creaking occurs, evacuate classrooms smoothly to open ground and bar re-entry until inspected.',
    iconName: 'Building2',
    accentClass: 'text-slate-300 bg-slate-500/10 border-slate-500/30',
    badgeClass: 'bg-slate-500/15 text-slate-200 border-slate-500/30',
    emergencyHelpline: '112 (Emergency) · 101 (Fire & Rescue)',
    heroIllustrationId: 'st-evacuate-clear',
    provenance: {
      authority: 'NDMA National School Safety Policy Guidelines (2016)',
      referenceDocument: 'NDMA School Safety Policy (Structural Audits, BIS/NBC Standards & Unsafe Building Closure)',
      verificationLabel: 'Official Public Guideline Reference · Structural Engineer Inspection Required',
      scopeNote:
        'Extended official module added alongside the 4 core guides. No class may operate inside visibly dilapidated structures.',
    },
    phases: {
      BEFORE: [
        {
          id: 'st-b1',
          heading: 'Inspect Cracks, Ceiling Plaster & Stairways',
          instruction:
            'Conduct regular structural and non-structural school safety audits, repairing deep cracks, spalling concrete, leaking slabs, and loose railings immediately.',
          plainTip: 'Water seepage into roof beams rusts steel reinforcement silently over monsoons.',
          illustrationId: 'st-no-entry-check',
          teacherAction: 'Report new wall cracks, bulging ceilings, or jammed doors the same day.',
          chairmanAction: 'Commission qualified civil/structural audits and prohibit use of unsafe rooms.',
        },
      ],
      DURING: [
        {
          id: 'st-d1',
          heading: 'Evacuate Calmly & Stay Clear of Building Walls',
          instruction:
            'At any sound of cracking masonry, falling ceiling plaster, or tilting walls, evacuate students quietly without pushing and assemble well outside the building shadow.',
          plainTip: 'Stand at least twice the building height away from damaged walls or overhangs.',
          illustrationId: 'st-evacuate-clear',
          warning: 'Never wait to pack school bags if ceiling plaster or beams are visibly cracking.',
          teacherAction: 'Guide students calmly via the safest unblocked stairway to open ground.',
          chairmanAction: 'Shut off main electricity/gas lines if safe and cordon off the affected block.',
        },
      ],
      AFTER: [
        {
          id: 'st-a1',
          heading: 'Lock Down Damaged Wing Until Engineer Clearance',
          instruction:
            'Seal off damaged classrooms completely, perform full student headcount, call 101/112 if anyone is trapped, and forbid entry until certified engineers approve safety.',
          plainTip: 'Cosmetic paint patches never fix deep structural damage.',
          illustrationId: 'st-no-entry-check',
          teacherAction: 'Account for every student and keep classes well outside barrier tape.',
          chairmanAction: 'Post clear "Do Not Enter" barriers and arrange certified municipal/PWD inspection.',
        },
      ],
    },
    dos: [
      'Evacuate immediately if ceiling plaster falls or deep structural cracks widen',
      'Assemble well clear of exterior walls, balconies, and compound walls',
      'Report damp roof leaks, loose parapets, and rusted beams early',
    ],
    donts: [
      'Do NOT run classes in visibly dilapidated or cordoned-off rooms',
      'Do NOT return inside a damaged structure to retrieve belongings',
      'Do NOT crowd under overhanging balconies or staircases',
    ],
    checklist: [
      'Annual structural & non-structural safety audit completed',
      'Barrier tape and clear "Do Not Enter" signage stored with maintenance',
      'Corridors and emergency staircases free of cracks or obstructions',
    ],
    roleResponsibilities: {
      chairman: [
        'Prohibit classes in unsafe structures and ensure buildings meet BIS/NBC safety norms.',
        'Arrange professional structural clearance after earthquakes, floods, or wall damage.',
      ],
      teacher: [
        'Evacuate students calmly at the first sign of ceiling/wall distress.',
        'Enforce strict "no re-entry" outside cordoned areas.',
      ],
    },
  },

  {
    id: 'SchoolSecurity',
    tier: 'EXTENDED_OFFICIAL',
    shortName: 'School Security',
    title: 'Campus Access & Child Security Guide',
    subtitle: 'NCPCR Manual on Safety and Security of Children in Schools',
    plainOverview:
      'Control campus gates with visitor sign-in and ID checks, verify all staff/transport personnel, and calmly secure classrooms if an unverified intruder alert occurs.',
    iconName: 'ShieldCheck',
    accentClass: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/30',
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    emergencyHelpline: '112 (Police / Emergency) · 1098 (Childline India)',
    heroIllustrationId: 'sc-gate-verify',
    provenance: {
      authority: 'NCPCR & Ministry of Education (Government of India)',
      referenceDocument: 'NCPCR Manual on Safety and Security of Children in Schools',
      verificationLabel: 'Official Public Guideline Reference · School Safety Committee Review Recommended',
      scopeNote:
        'Extended official module added alongside the 4 core guides, covering campus gate control, transport safety, and calm classroom lock-in.',
    },
    phases: {
      BEFORE: [
        {
          id: 'sc-b1',
          heading: 'Enforce Visitor Gate Check & Staff Verification',
          instruction:
            'Require visitor photo ID registration and escort badges at a single monitored main gate, and maintain police verification for all school, transport, and support staff.',
          plainTip: 'Controlled entry stops unauthorized adults from wandering into academic corridors.',
          illustrationId: 'sc-gate-verify',
          teacherAction: 'Politely redirect unbadged visitors to the main reception office and wear staff ID.',
          chairmanAction: 'Maintain perimeter boundaries, CCTV monitoring, visitor logs, and police verification.',
        },
      ],
      DURING: [
        {
          id: 'sc-d1',
          heading: 'Follow Principal Lock-In Alert Calmly & Quietly',
          instruction:
            'If school leadership issues a security lock-in alert, close and bolt classroom doors, close blinds/curtains, keep students seated quietly out of sight of windows, and silence phones.',
          plainTip: 'Teachers never confront intruders directly—lock doors, protect students, and notify 112.',
          illustrationId: 'sc-calm-lockdown',
          warning: 'Do not open a locked classroom door until verified by the Principal or Police.',
          teacherAction: 'Account for students inside the room, keep voices silent, and wait for official clearance.',
          chairmanAction: 'Contact Police (112) immediately, lock perimeter gates, and coordinate official clearance.',
        },
      ],
      AFTER: [
        {
          id: 'sc-a1',
          heading: 'Verified Release & Counseling Support',
          instruction:
            'Unlock classrooms only after police/Principal confirmation, verify parent IDs before dismissal, and offer calm reassurance and counseling support.',
          plainTip: 'Keep rumours off messaging groups; share only verified official school updates with families.',
          illustrationId: 'sc-gate-verify',
          teacherAction: 'Release young students strictly to verified authorized guardians only.',
          chairmanAction: 'Debrief with the School Safety Committee and provide parent/student support.',
        },
      ],
    },
    dos: [
      'Keep visitor entry restricted to a single monitored gate with ID verification',
      'Wear visible school staff ID badges at all times on campus',
      'Verify authorized guardians before releasing younger students at dismissal',
      'Contact 112 (Emergency) or 1098 (Childline) for urgent child protection issues',
    ],
    donts: [
      'Do NOT allow unescorted visitors near classrooms, hostels, or toilets',
      'Do NOT open classroom doors during a lock-in until verified clearance',
      'Do NOT leave perimeter gates unmanned during arrival or dismissal hours',
    ],
    checklist: [
      'Visitor register & ID badge system active at main campus gate',
      'Police verification records on file for drivers, conductors, and support staff',
      'Classroom interior door bolts & communication channel tested',
    ],
    roleResponsibilities: {
      chairman: [
        'Oversee mandatory staff/driver background verification, CCTV, and perimeter gate logs.',
        'Lead coordination with local Police (112) and authorized guardian release.',
      ],
      teacher: [
        'Ensure classroom attendance accuracy, ID compliance, and quiet classroom lock-in if instructed.',
        'Release students strictly to verified parents or guardians.',
      ],
    },
  },
];
