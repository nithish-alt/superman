import React from 'react';
import type { IllustrationId } from '../../data/disasterSafetyGuidesData';

interface SafetyIllustrationProps {
  illustrationId: IllustrationId;
  compact?: boolean;
  caption?: string;
}

const getCaption = (id: IllustrationId): string => {
  const captions: Record<IllustrationId, string> = {
    'eq-secure-furniture': 'Anchor tall lab cupboards & racks safely to wall',
    'eq-exit-map': 'Follow open exit path away from power lines',
    'eq-emergency-kit': 'Classroom kit: First Aid, Whistle, Torch, Radio',
    'eq-drill': 'Practice Drop, Cover & Hold On twice every term',
    'eq-drop-cover-hold': 'DROP low · COVER head/neck under desk · HOLD ON',
    'eq-stay-inside': 'Stay away from glass windows & lifts during shaking',
    'eq-evacuate-field': 'Single-file walk to open field & roll call',
    'eq-power-aftershock': 'Avoid damaged cables & await structural clearance',
    'fl-floodplain': 'Know low ground-floor vs safe upper-floor zones',
    'fl-elevate-records': 'Store records, servers & power units upstairs',
    'fl-drains-water': 'Clear drains pre-monsoon & stock safe drinking water',
    'fl-vertical-move': 'Move students upstairs to 2nd/3rd floor safely',
    'fl-power-off': 'Isolate main power breaker before water reaches outlets',
    'fl-swift-water-danger': '15 cm of moving water can sweep people off feet',
    'fl-boiled-water': 'Use only boiled or purified water after floods',
    'fl-disinfect-wildlife': 'Inspect rooms for snakes & disinfect before entry',
    'cy-trim-tape': 'Trim weak tree branches & protect window glass',
    'cy-shelter-stock': '72-hour rations, batteries & unplugged equipment',
    'cy-interior-room': 'Shelter inside windowless interior concrete hall',
    'cy-eye-warning': 'Eye calm is temporary — remain indoors until all-clear',
    'cy-downed-wires': 'Stay 10m+ away from fallen trees & live wires',
    'fi-clear-corridors': 'Keep fire exits unlocked & stairs 100% clear',
    'fi-alarm-call': 'Pull nearest fire alarm & dial 101 / 112 right away',
    'fi-crawl-smoke': 'Crawl low 30–60 cm from floor under rising smoke',
    'fi-door-heat-stairs': 'Test door with back of hand · Use stairs, never lift',
    'fi-stop-drop-roll': 'Clothes on fire: STOP · DROP · ROLL',
    'fi-assembly-no-reentry': 'Assemble outside · Roll call · NEVER re-enter',
    'lt-30-30-rule': '30-30 Rule: Thunder < 30s = Go inside · Wait 30 min',
    'lt-indoor-shelter': 'Shelter inside enclosed concrete building',
    'lt-avoid-trees-water': 'Stay off fields & away from isolated trees/water',
    'ht-hydration-shade': 'Drink clean water hourly & stay in cool shade',
    'ht-morning-schedule': 'Hold outdoor assemblies/PT early before noon',
    'ht-heat-illness': 'Spot dizziness early · Cool in shade · Call 108',
    'ts-natural-warning': 'Strong tremor or receding sea = Immediate warning',
    'ts-high-ground': 'Move uphill & inland on foot right away',
    'ts-wait-all-clear': 'Expect multiple waves · Wait for official clearance',
    'md-first-aid-108': 'Check scene safety · Call 108 & First Aid Team',
    'md-calm-triage': 'Keep crowd back · Do not move suspected spine trauma',
    'st-evacuate-clear': 'Evacuate calmly & stand twice building height away',
    'st-no-entry-check': 'Bar entry to cracked rooms until engineer clearance',
    'sc-gate-verify': 'Verify visitor ID at single monitored campus gate',
    'sc-calm-lockdown': 'Bolt classroom door · Stay quiet out of window view',
  };
  return captions[id];
};

export const SafetyIllustration: React.FC<SafetyIllustrationProps> = ({
  illustrationId,
  compact = false,
  caption,
}) => {
  const displayCaption = caption || getCaption(illustrationId);

  const renderGraphic = () => {
    switch (illustrationId) {
      case 'eq-drop-cover-hold':
      case 'eq-drill':
        return (
          <svg viewBox="0 0 320 150" className="w-full h-full" aria-hidden="true">
            <rect width="320" height="150" rx="10" fill="#081224" />
            {/* Floor */}
            <line x1="20" y1="126" x2="300" y2="126" stroke="#334155" strokeWidth="3" />
            {/* Desk */}
            <rect x="92" y="64" width="136" height="10" rx="3" fill="#38bdf8" />
            <rect x="102" y="74" width="8" height="52" rx="2" fill="#0284c7" />
            <rect x="210" y="74" width="8" height="52" rx="2" fill="#0284c7" />
            {/* Sheltering person under desk */}
            <circle cx="152" cy="96" r="10" fill="#fbbf24" />
            <path d="M144 90 Q152 82 162 88" stroke="#fef3c7" strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d="M148 106 L176 106 L186 122 L152 122 Z" fill="#10b981" />
            <path d="M144 102 L114 90" stroke="#34d399" strokeWidth="5" strokeLinecap="round" />
            {/* Seismic arrows */}
            <path d="M40 50 L54 44 L48 56 L62 50" stroke="#f59e0b" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <path d="M258 50 L272 44 L266 56 L280 50" stroke="#f59e0b" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            {/* Badges */}
            <rect x="26" y="16" width="80" height="22" rx="6" fill="#0f2942" stroke="#38bdf8" strokeWidth="1" />
            <text x="66" y="31" textAnchor="middle" fill="#e0f2fe" fontSize="10" fontWeight="700">1. DROP</text>
            <rect x="120" y="16" width="80" height="22" rx="6" fill="#0f2942" stroke="#10b981" strokeWidth="1" />
            <text x="160" y="31" textAnchor="middle" fill="#d1fae5" fontSize="10" fontWeight="700">2. COVER</text>
            <rect x="214" y="16" width="80" height="22" rx="6" fill="#0f2942" stroke="#f59e0b" strokeWidth="1" />
            <text x="254" y="31" textAnchor="middle" fill="#fef3c7" fontSize="10" fontWeight="700">3. HOLD ON</text>
          </svg>
        );

      case 'eq-stay-inside':
      case 'st-no-entry-check':
        return (
          <svg viewBox="0 0 320 150" className="w-full h-full" aria-hidden="true">
            <rect width="320" height="150" rx="10" fill="#081224" />
            {/* Cracked glass / lift door warning */}
            <rect x="44" y="26" width="90" height="96" rx="6" fill="#0f172a" stroke="#64748b" strokeWidth="2" />
            <path d="M62 36 L88 74 L74 92 L106 116" stroke="#38bdf8" strokeWidth="2" fill="none" />
            <circle cx="89" cy="74" r="26" fill="none" stroke="#ef4444" strokeWidth="5" />
            <line x1="70" y1="55" x2="108" y2="93" stroke="#ef4444" strokeWidth="5" />
            {/* Safe indoor side */}
            <rect x="178" y="32" width="102" height="86" rx="8" fill="#052e2b" stroke="#10b981" strokeWidth="2" />
            <circle cx="229" cy="64" r="14" fill="#10b981" />
            <path d="M222 64 L227 69 L237 58" stroke="#022c22" strokeWidth="3" fill="none" strokeLinecap="round" />
            <text x="229" y="96" textAnchor="middle" fill="#a7f3d0" fontSize="10" fontWeight="700">INTERIOR WALL</text>
            <text x="229" y="109" textAnchor="middle" fill="#6ee7b7" fontSize="9">STAY CLEAR OF GLASS</text>
          </svg>
        );

      case 'eq-secure-furniture':
      case 'eq-emergency-kit':
      case 'eq-exit-map':
      case 'eq-evacuate-field':
      case 'eq-power-aftershock':
        return (
          <svg viewBox="0 0 320 150" className="w-full h-full" aria-hidden="true">
            <rect width="320" height="150" rx="10" fill="#081224" />
            {/* Building block left */}
            <rect x="26" y="34" width="84" height="92" rx="6" fill="#1e293b" stroke="#475569" strokeWidth="2" />
            <rect x="42" y="48" width="18" height="18" rx="2" fill="#334155" />
            <rect x="74" y="48" width="18" height="18" rx="2" fill="#334155" />
            <rect x="56" y="88" width="24" height="38" rx="3" fill="#0ea5e9" />
            {/* Arrow */}
            <path d="M122 86 L176 86" stroke="#10b981" strokeWidth="5" strokeLinecap="round" />
            <path d="M164 76 L178 86 L164 96" stroke="#10b981" strokeWidth="5" fill="none" strokeLinecap="round" />
            {/* Open ground safe circle */}
            <ellipse cx="242" cy="114" rx="54" ry="18" fill="#064e3b" stroke="#10b981" strokeWidth="2" />
            <circle cx="228" cy="84" r="7" fill="#a7f3d0" />
            <rect x="223" y="92" width="10" height="18" rx="3" fill="#34d399" />
            <circle cx="252" cy="84" r="7" fill="#a7f3d0" />
            <rect x="247" y="92" width="10" height="18" rx="3" fill="#34d399" />
            <text x="242" y="38" textAnchor="middle" fill="#6ee7b7" fontSize="11" fontWeight="700">OPEN ASSEMBLY</text>
            <text x="242" y="52" textAnchor="middle" fill="#94a3b8" fontSize="9">NO OVERHEAD WIRES</text>
          </svg>
        );

      case 'fl-vertical-move':
      case 'fl-floodplain':
      case 'fl-elevate-records':
        return (
          <svg viewBox="0 0 320 150" className="w-full h-full" aria-hidden="true">
            <rect width="320" height="150" rx="10" fill="#081224" />
            {/* Multi-story school */}
            <rect x="50" y="22" width="140" height="106" rx="6" fill="#1e293b" stroke="#64748b" strokeWidth="2" />
            <line x1="50" y1="58" x2="190" y2="58" stroke="#475569" strokeWidth="2" />
            <line x1="50" y1="92" x2="190" y2="92" stroke="#475569" strokeWidth="2" />
            {/* Safe upper floor highlight */}
            <rect x="56" y="27" width="128" height="27" rx="4" fill="#064e3b" stroke="#10b981" strokeWidth="1.5" />
            <text x="120" y="44" textAnchor="middle" fill="#a7f3d0" fontSize="10" fontWeight="700">2ND / 3RD FLOOR SAFE</text>
            {/* Rising floodwater */}
            <path d="M16 112 Q45 104 75 112 T135 112 T195 112 T255 112 T304 112 L304 142 L16 142 Z" fill="#1d4ed8" fillOpacity="0.55" />
            {/* Upward evacuation arrow */}
            <path d="M244 102 L244 40" stroke="#10b981" strokeWidth="6" strokeLinecap="round" />
            <path d="M230 54 L244 38 L258 54" stroke="#10b981" strokeWidth="6" fill="none" strokeLinecap="round" />
            <text x="244" y="26" textAnchor="middle" fill="#34d399" fontSize="10" fontWeight="700">MOVE UP</text>
          </svg>
        );

      case 'fl-power-off':
      case 'fl-swift-water-danger':
      case 'fl-drains-water':
      case 'fl-boiled-water':
      case 'fl-disinfect-wildlife':
        return (
          <svg viewBox="0 0 320 150" className="w-full h-full" aria-hidden="true">
            <rect width="320" height="150" rx="10" fill="#081224" />
            {/* Left: Main breaker OFF */}
            <rect x="30" y="28" width="96" height="94" rx="8" fill="#1e293b" stroke="#f59e0b" strokeWidth="2" />
            <text x="78" y="48" textAnchor="middle" fill="#fde68a" fontSize="10" fontWeight="700">MAIN BREAKER</text>
            <rect x="64" y="58" width="28" height="36" rx="4" fill="#0f172a" stroke="#64748b" />
            <rect x="68" y="76" width="20" height="14" rx="2" fill="#ef4444" />
            <text x="78" y="110" textAnchor="middle" fill="#fca5a5" fontSize="10" fontWeight="700">SWITCH OFF</text>
            {/* Right: No walking in floodwater */}
            <rect x="160" y="28" width="130" height="94" rx="8" fill="#172554" fillOpacity="0.6" stroke="#3b82f6" strokeWidth="1.5" />
            <path d="M170 96 Q190 88 210 96 T250 96 T282 96" stroke="#60a5fa" strokeWidth="3" fill="none" />
            <circle cx="225" cy="70" r="24" fill="none" stroke="#ef4444" strokeWidth="4" />
            <line x1="208" y1="53" x2="242" y2="87" stroke="#ef4444" strokeWidth="4" />
            <text x="225" y="114" textAnchor="middle" fill="#bfdbfe" fontSize="9.5" fontWeight="700">DO NOT WADE (15cm)</text>
          </svg>
        );

      case 'cy-interior-room':
      case 'cy-trim-tape':
      case 'cy-shelter-stock':
        return (
          <svg viewBox="0 0 320 150" className="w-full h-full" aria-hidden="true">
            <rect width="320" height="150" rx="10" fill="#081224" />
            {/* Wind gusts outside */}
            <path d="M18 46 Q46 38 66 46" stroke="#f43f5e" strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d="M14 68 Q44 60 66 68" stroke="#fb7185" strokeWidth="3" fill="none" strokeLinecap="round" />
            {/* Concrete shell + Windowless inner core */}
            <rect x="82" y="22" width="176" height="106" rx="8" fill="#1e293b" stroke="#94a3b8" strokeWidth="2.5" />
            <rect x="114" y="42" width="112" height="68" rx="6" fill="#064e3b" stroke="#10b981" strokeWidth="2" />
            <text x="170" y="70" textAnchor="middle" fill="#a7f3d0" fontSize="10.5" fontWeight="700">WINDOWLESS</text>
            <text x="170" y="86" textAnchor="middle" fill="#6ee7b7" fontSize="10" fontWeight="700">INTERIOR HALL</text>
            <text x="284" y="80" textAnchor="middle" fill="#fda4af" fontSize="9.5" fontWeight="700">STORM</text>
          </svg>
        );

      case 'cy-eye-warning':
      case 'cy-downed-wires':
        return (
          <svg viewBox="0 0 320 150" className="w-full h-full" aria-hidden="true">
            <rect width="320" height="150" rx="10" fill="#081224" />
            <circle cx="96" cy="74" r="40" fill="none" stroke="#fb7185" strokeWidth="5" strokeDasharray="10 6" />
            <circle cx="96" cy="74" r="14" fill="#0f172a" stroke="#fbbf24" strokeWidth="2.5" />
            <text x="96" y="132" textAnchor="middle" fill="#fecdd3" fontSize="9.5" fontWeight="700">EYE = TEMP CALM</text>
            <rect x="166" y="34" width="128" height="82" rx="8" fill="#450a0a" stroke="#ef4444" strokeWidth="2" />
            <text x="230" y="64" textAnchor="middle" fill="#fecaca" fontSize="11" fontWeight="700">STAY INDOORS</text>
            <text x="230" y="82" textAnchor="middle" fill="#fca5a5" fontSize="9.5">Wait for Official IMD</text>
            <text x="230" y="96" textAnchor="middle" fill="#fca5a5" fontSize="9.5">&amp; District All-Clear</text>
          </svg>
        );

      case 'fi-crawl-smoke':
        return (
          <svg viewBox="0 0 320 150" className="w-full h-full" aria-hidden="true">
            <rect width="320" height="150" rx="10" fill="#081224" />
            {/* Dense rising smoke top */}
            <path d="M18 32 Q60 18 100 34 T180 30 T260 36 L302 32 L302 68 L18 68 Z" fill="#475569" fillOpacity="0.65" />
            <text x="160" y="48" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="700">TOXIC SMOKE RISES HIGH</text>
            {/* Clean air zone 30-60cm */}
            <rect x="18" y="94" width="284" height="32" rx="4" fill="#052e2b" fillOpacity="0.7" />
            <line x1="18" y1="126" x2="302" y2="126" stroke="#334155" strokeWidth="3" />
            <circle cx="98" cy="108" r="8" fill="#34d399" />
            <path d="M108 112 L152 114 L172 122" stroke="#10b981" strokeWidth="6" fill="none" strokeLinecap="round" />
            {/* EXIT door */}
            <rect x="242" y="76" width="44" height="50" rx="3" fill="#065f46" stroke="#34d399" strokeWidth="2" />
            <text x="264" y="102" textAnchor="middle" fill="#ecfdf5" fontSize="10" fontWeight="800">EXIT</text>
            <text x="128" y="88" textAnchor="middle" fill="#6ee7b7" fontSize="9.5" fontWeight="700">CRAWL LOW (30–60 cm CLEAN AIR)</text>
          </svg>
        );

      case 'fi-stop-drop-roll':
        return (
          <svg viewBox="0 0 320 150" className="w-full h-full" aria-hidden="true">
            <rect width="320" height="150" rx="10" fill="#081224" />
            <rect x="22" y="22" width="84" height="84" rx="8" fill="#1e293b" stroke="#ef4444" strokeWidth="2" />
            <text x="64" y="58" textAnchor="middle" fill="#fca5a5" fontSize="12" fontWeight="800">1. STOP</text>
            <text x="64" y="76" textAnchor="middle" fill="#cbd5e1" fontSize="9.5">Do Not Run</text>
            <rect x="118" y="22" width="84" height="84" rx="8" fill="#1e293b" stroke="#f59e0b" strokeWidth="2" />
            <text x="160" y="58" textAnchor="middle" fill="#fde68a" fontSize="12" fontWeight="800">2. DROP</text>
            <text x="160" y="76" textAnchor="middle" fill="#cbd5e1" fontSize="9.5">Cover Face</text>
            <rect x="214" y="22" width="84" height="84" rx="8" fill="#052e2b" stroke="#10b981" strokeWidth="2" />
            <text x="256" y="58" textAnchor="middle" fill="#6ee7b7" fontSize="12" fontWeight="800">3. ROLL</text>
            <text x="256" y="76" textAnchor="middle" fill="#cbd5e1" fontSize="9.5">Smother Flames</text>
            <text x="160" y="130" textAnchor="middle" fill="#94a3b8" fontSize="10">Cover eyes and mouth with both hands while rolling</text>
          </svg>
        );

      case 'fi-clear-corridors':
      case 'fi-alarm-call':
      case 'fi-door-heat-stairs':
      case 'fi-assembly-no-reentry':
        return (
          <svg viewBox="0 0 320 150" className="w-full h-full" aria-hidden="true">
            <rect width="320" height="150" rx="10" fill="#081224" />
            {/* Left alarm / stairs */}
            <rect x="28" y="26" width="120" height="96" rx="8" fill="#064e3b" stroke="#10b981" strokeWidth="2" />
            <text x="88" y="58" textAnchor="middle" fill="#ecfdf5" fontSize="12" fontWeight="800">FIRE STAIRS</text>
            <text x="88" y="76" textAnchor="middle" fill="#a7f3d0" fontSize="9.5">Test Doors · Clear Exit</text>
            <text x="88" y="96" textAnchor="middle" fill="#6ee7b7" fontSize="10" fontWeight="700">ALARM + DIAL 101</text>
            {/* Right lift X */}
            <rect x="172" y="26" width="120" height="96" rx="8" fill="#450a0a" stroke="#ef4444" strokeWidth="2" />
            <text x="232" y="58" textAnchor="middle" fill="#fecaca" fontSize="12" fontWeight="800">NO LIFTS</text>
            <text x="232" y="76" textAnchor="middle" fill="#fca5a5" fontSize="9.5">Never Re-Enter</text>
            <text x="232" y="96" textAnchor="middle" fill="#fca5a5" fontSize="9.5">Leave Bags Behind</text>
          </svg>
        );

      case 'lt-30-30-rule':
      case 'lt-indoor-shelter':
      case 'lt-avoid-trees-water':
        return (
          <svg viewBox="0 0 320 150" className="w-full h-full" aria-hidden="true">
            <rect width="320" height="150" rx="10" fill="#081224" />
            {/* Lightning bolt */}
            <path d="M72 24 L54 64 L72 64 L58 102 L94 54 L74 54 Z" fill="#facc15" />
            <text x="72" y="124" textAnchor="middle" fill="#fef08a" fontSize="10" fontWeight="700">30-30 RULE</text>
            {/* Enclosed concrete building safe */}
            <rect x="136" y="34" width="154" height="82" rx="8" fill="#064e3b" stroke="#10b981" strokeWidth="2" />
            <text x="213" y="64" textAnchor="middle" fill="#ecfdf5" fontSize="11" fontWeight="700">ENCLOSED BUILDING</text>
            <text x="213" y="82" textAnchor="middle" fill="#a7f3d0" fontSize="9.5">Go inside at thunder &lt; 30s</text>
            <text x="213" y="98" textAnchor="middle" fill="#6ee7b7" fontSize="9.5">Wait 30m after last thunder</text>
          </svg>
        );

      case 'ht-hydration-shade':
      case 'ht-morning-schedule':
      case 'ht-heat-illness':
        return (
          <svg viewBox="0 0 320 150" className="w-full h-full" aria-hidden="true">
            <rect width="320" height="150" rx="10" fill="#081224" />
            <circle cx="64" cy="54" r="24" fill="#f97316" fillOpacity="0.85" />
            <text x="64" y="102" textAnchor="middle" fill="#fdba74" fontSize="10" fontWeight="700">AVOID 12–3 PM</text>
            <rect x="128" y="28" width="166" height="92" rx="8" fill="#0c2a4d" stroke="#38bdf8" strokeWidth="2" />
            <text x="211" y="56" textAnchor="middle" fill="#e0f2fe" fontSize="11.5" fontWeight="700">SHADE + WATER SIPS</text>
            <text x="211" y="76" textAnchor="middle" fill="#bae6fd" fontSize="9.5">Morning PT · Cotton Clothes</text>
            <text x="211" y="96" textAnchor="middle" fill="#a7f3d0" fontSize="9.5">Dizzy? Cool Room + 108</text>
          </svg>
        );

      case 'ts-natural-warning':
      case 'ts-high-ground':
      case 'ts-wait-all-clear':
        return (
          <svg viewBox="0 0 320 150" className="w-full h-full" aria-hidden="true">
            <rect width="320" height="150" rx="10" fill="#081224" />
            <path d="M16 116 Q52 90 88 116 T152 116 L152 138 L16 138 Z" fill="#0284c7" fillOpacity="0.6" />
            <path d="M138 128 L224 44 L304 44 L304 128 Z" fill="#065f46" stroke="#10b981" strokeWidth="2" />
            <path d="M142 96 L204 38" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" />
            <path d="M192 38 L206 36 L204 50" stroke="#fbbf24" strokeWidth="4" fill="none" strokeLinecap="round" />
            <text x="242" y="78" textAnchor="middle" fill="#ecfdf5" fontSize="11" fontWeight="700">HIGH GROUND</text>
            <text x="242" y="94" textAnchor="middle" fill="#a7f3d0" fontSize="9">Wait Official All-Clear</text>
          </svg>
        );

      case 'md-first-aid-108':
      case 'md-calm-triage':
        return (
          <svg viewBox="0 0 320 150" className="w-full h-full" aria-hidden="true">
            <rect width="320" height="150" rx="10" fill="#081224" />
            <rect x="34" y="34" width="76" height="76" rx="10" fill="#064e3b" stroke="#10b981" strokeWidth="2" />
            <rect x="65" y="48" width="14" height="48" rx="3" fill="#ecfdf5" />
            <rect x="48" y="65" width="48" height="14" rx="3" fill="#ecfdf5" />
            <rect x="132" y="34" width="156" height="76" rx="10" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
            <text x="210" y="62" textAnchor="middle" fill="#e0f2fe" fontSize="12" fontWeight="800">CALL 108 / 112</text>
            <text x="210" y="80" textAnchor="middle" fill="#94a3b8" fontSize="9.5">Keep Crowd Clear · Fresh Air</text>
            <text x="210" y="96" textAnchor="middle" fill="#6ee7b7" fontSize="9.5">Alert School First Aid Team</text>
          </svg>
        );

      case 'st-evacuate-clear':
        return (
          <svg viewBox="0 0 320 150" className="w-full h-full" aria-hidden="true">
            <rect width="320" height="150" rx="10" fill="#081224" />
            <rect x="28" y="30" width="74" height="92" rx="4" fill="#1e293b" stroke="#f59e0b" strokeWidth="2" />
            <path d="M52 40 L68 68 L58 84 L74 106" stroke="#ef4444" strokeWidth="2.5" fill="none" />
            <path d="M116 86 L184 86" stroke="#10b981" strokeWidth="5" strokeLinecap="round" />
            <path d="M172 76 L186 86 L172 96" stroke="#10b981" strokeWidth="5" fill="none" strokeLinecap="round" />
            <rect x="198" y="42" width="96" height="72" rx="8" fill="#064e3b" stroke="#10b981" strokeWidth="2" />
            <text x="246" y="72" textAnchor="middle" fill="#ecfdf5" fontSize="10.5" fontWeight="700">SAFE DISTANCE</text>
            <text x="246" y="89" textAnchor="middle" fill="#a7f3d0" fontSize="9">Bar Re-entry</text>
          </svg>
        );

      case 'sc-gate-verify':
      case 'sc-calm-lockdown':
        return (
          <svg viewBox="0 0 320 150" className="w-full h-full" aria-hidden="true">
            <rect width="320" height="150" rx="10" fill="#081224" />
            <rect x="34" y="28" width="112" height="92" rx="8" fill="#1e1b4b" stroke="#818cf8" strokeWidth="2" />
            <text x="90" y="64" textAnchor="middle" fill="#e0e7ff" fontSize="11" fontWeight="800">GATE ID CHECK</text>
            <text x="90" y="84" textAnchor="middle" fill="#c7d2fe" fontSize="9.5">Staff Badges &amp; Logs</text>
            <rect x="170" y="28" width="116" height="92" rx="8" fill="#052e2b" stroke="#10b981" strokeWidth="2" />
            <text x="228" y="64" textAnchor="middle" fill="#ecfdf5" fontSize="11" fontWeight="800">BOLT &amp; QUIET</text>
            <text x="228" y="84" textAnchor="middle" fill="#a7f3d0" fontSize="9.5">Dial 112 · Wait Clear</text>
          </svg>
        );
    }
  };

  return (
    <figure className="w-full rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
      <div className={compact ? 'h-28 w-full' : 'h-36 sm:h-44 w-full'}>{renderGraphic()}</div>
      {!compact && (
        <figcaption className="px-3 py-2 text-[11px] font-medium text-slate-300 bg-slate-900/90 border-t border-slate-800 text-center">
          {displayCaption}
        </figcaption>
      )}
    </figure>
  );
};
