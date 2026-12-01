import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Command,
  DoorOpen,
  MapPin,
  Flame,
  Volume2,
  VolumeX,
  Play,
  RotateCcw,
  FileDown,
  ShieldAlert,
  UserCheck,
  Radio,
  ArrowRight,
  Sparkles,
  Map,
  X,
  Keyboard,
  Compass,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEngine';
import { PageId, UserRole } from '../../types';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ isOpen, onClose }) => {
  const {
    setActivePage,
    toggleLiveDrill,
    isLiveDrillActive,
    toggleSiren,
    isSirenPlaying,
    loadKingstonCampusPreset,
    loadModelCampusPreset,
    speakInstruction,
    confirmStudentSafetyQuickAction,
    triggerEvacuationQuickAction,
  } = useApp();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      soundEngine.playConfirm();
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [isOpen]);

  const items = [
    // Direct Actions
    {
      id: 'voice-english',
      title: 'Broadcast Emergency Alert in English',
      subtitle: 'Standard NDMA evacuation instruction',
      category: 'Voice Broadcast',
      icon: Radio,
      iconColor: 'text-blue-400 bg-blue-500/20',
      action: () => {
        speakInstruction('Attention all personnel. Initiate immediate evacuation through designated green pathways to the open assembly ground.');
        onClose();
      },
    },
    {
      id: 'evac-gate',
      title: 'Auto-Route to Nearest Exit Gate',
      subtitle: 'Compute Google Maps walking directions to perimeter egress',
      category: 'Evacuation',
      icon: DoorOpen,
      iconColor: 'text-red-400 bg-red-500/20',
      action: () => {
        triggerEvacuationQuickAction('EXIT');
        onClose();
      },
    },
    {
      id: 'evac-ap',
      title: 'Auto-Route to Safe Assembly Point',
      subtitle: 'Compute Google Maps walking directions to sports ground Alpha',
      category: 'Evacuation',
      icon: MapPin,
      iconColor: 'text-emerald-400 bg-emerald-500/20',
      action: () => {
        triggerEvacuationQuickAction('ASSEMBLY');
        onClose();
      },
    },

    {
      id: 'preset-model',
      title: 'Load 40-Acre Model School Campus',
      subtitle: 'Standardized quadrangle school facility with 4 exit portals',
      category: 'Map Preset',
      icon: Map,
      iconColor: 'text-indigo-400 bg-indigo-500/20',
      action: () => {
        loadModelCampusPreset();
        onClose();
      },
    },
    // Navigation pages
    {
      id: 'page-map',
      title: 'Go to School Map Management',
      subtitle: 'Upload custom school photo, click to drop exit & assembly points',
      category: 'Navigation',
      icon: Map,
      iconColor: 'text-blue-400 bg-blue-500/20',
      action: () => {
        setActivePage('map-management');
        onClose();
      },
    },
    {
      id: 'page-evac',
      title: 'Go to Automatic Evacuation Route Finder',
      subtitle: 'Google Maps walking navigation, ETA badge, alternative routes',
      category: 'Navigation',
      icon: Compass,
      iconColor: 'text-emerald-400 bg-emerald-500/20',
      action: () => {
        setActivePage('evacuation');
        onClose();
      },
    },
    {
      id: 'page-sos',
      title: 'Go to Emergency SOS & First Aid Dispatch',
      subtitle: 'Medical, fire, police, and security emergency coordination',
      category: 'Navigation',
      icon: ShieldAlert,
      iconColor: 'text-red-400 bg-red-500/20',
      action: () => {
        setActivePage('sos');
        onClose();
      },
    },
    {
      id: 'page-teacher-tracking',
      title: 'Go to Floor Marshals & Teacher Tracking',
      subtitle: 'Real-time teacher check-in and muster monitoring',
      category: 'Navigation',
      icon: UserCheck,
      iconColor: 'text-indigo-400 bg-indigo-500/20',
      action: () => {
        setActivePage('teacher-tracking');
        onClose();
      },
    },
  ];

  const filtered = items.filter(
    (item) =>
      item.title.toLowerCase().includes(query.toLowerCase()) ||
      item.subtitle.toLowerCase().includes(query.toLowerCase()) ||
      item.category.toLowerCase().includes(query.toLowerCase())
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % filtered.length);
      soundEngine.playTick(600);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
      soundEngine.playTick(650);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[selectedIndex]) {
        soundEngine.playConfirm();
        filtered[selectedIndex].action();
      }
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-start justify-center pt-10 sm:pt-24 p-3 sm:p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden text-white flex flex-col max-h-[82dvh] sm:max-h-[75vh] animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="p-3.5 sm:p-4 border-b border-slate-800 flex items-center gap-2.5 sm:gap-3 bg-slate-950/60 shrink-0">
          <Search className="w-5 h-5 text-blue-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
              soundEngine.playTick(900);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search commands, evacuation routes, presets..."
            className="w-full bg-transparent text-base text-white placeholder-slate-400 focus:outline-none min-w-0"
          />
          {query && (
            <button
              onClick={() => {
                setQuery('');
                soundEngine.playTick(700);
              }}
              className="p-1.5 text-slate-400 hover:text-white rounded cursor-pointer"
              aria-label="Clear search query"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="sm:hidden p-2 min-h-[40px] min-w-[40px] text-slate-400 hover:text-white bg-slate-800/80 rounded-lg flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Close command palette"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="hidden sm:flex items-center gap-1 text-[10px] font-mono text-slate-400 bg-slate-800 px-2 py-0.5 rounded border border-slate-700 shrink-0">
            <span>ESC to close</span>
          </div>
        </div>

        {/* Results List */}
        <div className="overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              No actions found for "{query}". Try "drill", "siren", "evacuation", or "gate".
            </div>
          ) : (
            filtered.map((item, index) => {
              const isSelected = index === selectedIndex;
              const Icon = item.icon;

              return (
                <div
                  key={item.id}
                  onClick={() => {
                    soundEngine.playConfirm();
                    item.action();
                  }}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={`p-3 rounded-xl flex items-center justify-between cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-blue-600/20 border border-blue-500/50 shadow-sm'
                      : 'hover:bg-slate-800/60 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${item.iconColor}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="text-left min-w-0">
                      <div className="text-xs font-bold text-white flex flex-wrap items-center gap-1.5">
                        <span>{item.title}</span>
                        <span className="text-[9px] font-mono uppercase tracking-wider text-slate-400 bg-slate-800/80 px-1.5 py-0.5 rounded border border-slate-700">
                          {item.category}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 line-clamp-1">{item.subtitle}</div>
                    </div>
                  </div>

                  <ArrowRight
                    className={`w-4 h-4 text-slate-400 transition-transform shrink-0 ${
                      isSelected ? 'text-blue-400 translate-x-1' : 'opacity-0'
                    }`}
                  />
                </div>
              );
            })
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="hidden sm:flex p-3 bg-slate-950/80 border-t border-slate-800 text-[11px] text-slate-400 items-center justify-between shrink-0">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-700 rounded text-[9px] font-mono">↑↓</kbd>
              <span>to navigate</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-700 rounded text-[9px] font-mono">↵</kbd>
              <span>to select</span>
            </span>
          </div>
          <span className="text-blue-400 font-semibold flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            <span>Instant Tactical Dispatch</span>
          </span>
        </div>
      </div>
    </div>
  );
};
