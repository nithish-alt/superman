import React from 'react';
import { Home, Map, PhoneCall, MessageSquare, User } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PageId } from '../../types';
import { soundEngine } from '../../utils/soundEngine';

export const MobileBottomNav: React.FC = () => {
  const { activePage, setActivePage, setIsMobileSidebarOpen, notifications, alerts } = useApp();

  const unreadNotifs = notifications.filter((n) => !n.isRead).length;
  const activeAlerts = alerts.filter((a) => a.severity === 'Critical' || a.severity === 'High').length;
  const messageBadge = unreadNotifs > 0 ? unreadNotifs : activeAlerts;

  const isMapActive = activePage === 'evacuation' || activePage === 'map-management';

  const handleNav = (pageId: PageId) => {
    soundEngine.playTick(720);
    setIsMobileSidebarOpen(false);
    setActivePage(pageId);
  };

  return (
    <nav
      aria-label="Mobile Primary Navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-slate-950/95 backdrop-blur-md border-t border-slate-800/90 shadow-[0_-8px_24px_rgba(2,6,23,0.7)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 items-center h-14 px-1">
        {/* 1. Home */}
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
            activePage === 'dashboard'
              ? 'text-blue-400'
              : 'text-slate-400 hover:text-slate-200'
          }`}
          aria-current={activePage === 'dashboard' ? 'page' : undefined}
        >
          <Home className="w-5 h-5" />
          <span className="text-[11px] font-semibold leading-none">Home</span>
        </button>

        {/* 2. Map */}
        <button
          type="button"
          onClick={() => handleNav('evacuation')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
            isMapActive
              ? 'text-emerald-400'
              : 'text-slate-400 hover:text-slate-200'
          }`}
          aria-current={isMapActive ? 'page' : undefined}
        >
          <Map className="w-5 h-5" />
          <span className="text-[11px] font-semibold leading-none">Map</span>
        </button>

        {/* 3. SOS (Prominent Emergency Action) */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playTick(880);
            setIsMobileSidebarOpen(false);
            setActivePage('sos');
          }}
          className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-transform active:scale-95 cursor-pointer"
          aria-current={activePage === 'sos' ? 'page' : undefined}
        >
          <div
            className={`w-10 h-7 rounded-full flex items-center justify-center transition-all ${
              activePage === 'sos'
                ? 'bg-red-600 text-white ring-2 ring-red-400/70 shadow-lg shadow-red-600/40'
                : 'bg-red-600/90 text-white shadow-md shadow-red-600/25'
            }`}
          >
            <PhoneCall className="w-4 h-4" />
          </div>
          <span
            className={`text-[11px] font-bold leading-none ${
              activePage === 'sos' ? 'text-red-400' : 'text-red-300'
            }`}
          >
            SOS
          </span>
        </button>

        {/* 4. Messages */}
        <button
          type="button"
          onClick={() => handleNav('messaging')}
          className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
            activePage === 'messaging'
              ? 'text-blue-400'
              : 'text-slate-400 hover:text-slate-200'
          }`}
          aria-current={activePage === 'messaging' ? 'page' : undefined}
        >
          <div className="relative">
            <MessageSquare className="w-5 h-5" />
            {messageBadge > 0 && (
              <span className="absolute -top-1 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                {messageBadge > 9 ? '9+' : messageBadge}
              </span>
            )}
          </div>
          <span className="text-[11px] font-semibold leading-none">Messages</span>
        </button>

        {/* 5. Profile */}
        <button
          type="button"
          onClick={() => handleNav('profile')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
            activePage === 'profile'
              ? 'text-blue-400'
              : 'text-slate-400 hover:text-slate-200'
          }`}
          aria-current={activePage === 'profile' ? 'page' : undefined}
        >
          <User className="w-5 h-5" />
          <span className="text-[11px] font-semibold leading-none">Profile</span>
        </button>
      </div>
    </nav>
  );
};
