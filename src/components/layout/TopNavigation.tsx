import React, { useState } from 'react';
import {
  ShieldAlert,
  Bell,
  Volume2,
  ChevronDown,
  PhoneCall,
  Menu,
  Radio,
  LogOut,
  User,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEngine';

export const TopNavigation: React.FC = () => {
  const {
    userRole,
    currentUser,
    activeInstitution,
    logoutUser,
    setActivePage,
    notifications,
    markNotificationAsRead,
    clearAllNotifications,
    isSidebarCollapsed,
    setIsSidebarCollapsed,
    isMobileSidebarOpen,
    setIsMobileSidebarOpen,
    speakInstruction,
  } = useApp();

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isVoiceDropdownOpen, setIsVoiceDropdownOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const roleLabels: Record<string, { title: string; badgeColor: string }> = {
    CHAIRMAN: { title: 'Chairman / Administrator', badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
    TEACHER: { title: 'Faculty / Floor Marshal', badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30' },
    STUDENT: { title: 'Student', badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
  };

  return (
    <header className="h-12 md:h-16 bg-slate-900/95 border-b border-slate-800 backdrop-blur sticky top-0 z-30 px-2 sm:px-3 lg:px-6 flex items-center justify-between gap-2 sm:gap-3">
      {/* Left: Mobile Drawer Toggle & Brand */}
      <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
        <button
          onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
          className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors shrink-0"
          aria-label="Open More Tools Menu"
          title="Open More Tools Menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          className="hidden md:inline-flex p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors shrink-0"
          title="Toggle Sidebar"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          onClick={() => {
            setIsMobileSidebarOpen(false);
            setActivePage('dashboard');
          }}
          className="flex items-center gap-2 sm:gap-2.5 text-left group min-w-0"
        >
          <div className="w-8 h-8 md:w-9 md:h-9 rounded-lg bg-red-600 flex items-center justify-center text-white shadow-lg shadow-red-600/30 group-hover:bg-red-500 transition-colors shrink-0">
            <ShieldAlert className="w-4 h-4 md:w-5 md:h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <span className="font-bold text-white text-sm sm:text-base tracking-tight truncate">SURAKSHA</span>
              <span className="hidden sm:inline-block text-[10px] sm:text-[11px] font-semibold bg-blue-500/20 text-blue-300 px-1.5 py-0.5 rounded border border-blue-500/30 shrink-0">
                CAMPUS
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-medium hidden md:block truncate max-w-xs">
              Disaster Preparedness & Evacuation Management
            </p>
          </div>
        </button>
      </div>

      {/* Center/Right Actions */}
      <div className="flex items-center gap-1 sm:gap-3 shrink-0">
        {/* NDMA English Voice Broadcast Station */}
        <div className="relative">
          <button
            onClick={() => {
              soundEngine.playTick();
              setIsNotifOpen(false);
              setIsUserMenuOpen(false);
              setIsVoiceDropdownOpen(!isVoiceDropdownOpen);
            }}
            className="flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] md:min-w-0 md:min-h-0 px-2 md:px-2.5 py-1.5 bg-slate-800/90 hover:bg-slate-800 border border-slate-700 rounded-lg text-xs font-semibold text-sky-300 transition-colors"
            title="Broadcast NDMA Emergency Voice Alert (English)"
            aria-label="Voice Alert"
          >
            <Radio className="w-4 h-4 md:w-3.5 md:h-3.5 text-sky-400 animate-pulse" />
            <span className="hidden lg:inline">Voice Alert</span>
            <ChevronDown className="w-3 h-3 text-slate-400 hidden sm:inline" />
          </button>

          {isVoiceDropdownOpen && (
            <div className="fixed inset-x-3 top-[3.35rem] md:inset-x-auto md:top-auto md:absolute md:right-0 md:mt-2 md:w-72 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95">
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 px-2 py-1">
                NDMA Emergency Audio Broadcast
              </div>
              <button
                onClick={() => {
                  speakInstruction('Attention all personnel. Initiate immediate evacuation through designated green pathways to the open assembly ground.');
                  soundEngine.playConfirm();
                  setIsVoiceDropdownOpen(false);
                }}
                className="w-full text-left p-2.5 sm:p-2 rounded-lg text-xs text-slate-200 hover:bg-slate-800 transition-colors flex items-center justify-between min-h-[44px]"
              >
                <div>
                  <span className="font-bold text-white">English Broadcast</span>
                  <p className="text-[10px] text-slate-400">Standard NDMA evacuation instruction</p>
                </div>
                <Volume2 className="w-4 h-4 text-sky-400 shrink-0" />
              </button>
            </div>
          )}
        </div>

        {/* Quick SOS Trigger Button (Desktop >= md; Mobile uses dedicated Bottom Nav SOS tab) */}
        <button
          onClick={() => {
            setIsNotifOpen(false);
            setIsUserMenuOpen(false);
            setIsVoiceDropdownOpen(false);
            setActivePage('sos');
          }}
          className="hidden md:flex px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold items-center gap-1.5 shadow-md shadow-red-600/30 transition-transform active:scale-95"
          title="Open Emergency SOS Interface"
        >
          <PhoneCall className="w-3.5 h-3.5 animate-bounce" />
          <span>SOS</span>
        </button>

        {/* Notifications Popover */}
        <div className="relative">
          <button
            onClick={() => {
              setIsVoiceDropdownOpen(false);
              setIsUserMenuOpen(false);
              setIsNotifOpen(!isNotifOpen);
            }}
            className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg relative transition-colors"
            title="Notifications"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 sm:top-1 sm:right-1 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-pulse">
                {unreadCount}
              </span>
            )}
          </button>

          {isNotifOpen && (
            <div className="fixed inset-x-3 top-[3.35rem] sm:inset-x-auto sm:top-auto sm:absolute sm:right-0 sm:mt-2 sm:w-96 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl z-50 overflow-hidden">
              <div className="p-3 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-white">Alerts & Live Feed</span>
                  <span className="text-xs font-mono bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded">
                    {notifications.length}
                  </span>
                </div>
                {notifications.length > 0 && (
                  <button
                    onClick={clearAllNotifications}
                    className="text-xs text-slate-400 hover:text-slate-200 transition-colors py-1 px-2"
                  >
                    Clear all
                  </button>
                )}
              </div>

              <div className="max-h-[60dvh] sm:max-h-72 overflow-y-auto divide-y divide-slate-800/60 p-1">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    No active alerts or notifications
                  </div>
                ) : (
                  notifications.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => markNotificationAsRead(item.id)}
                      className={`p-3 rounded-lg cursor-pointer transition-colors ${
                        item.isRead ? 'opacity-70 hover:bg-slate-800/40' : 'bg-slate-800/60 hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-white">{item.title}</span>
                        <span className="text-[10px] text-slate-400 font-mono shrink-0">{item.timestamp}</span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1 line-clamp-2">{item.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile & Verified Account Menu */}
        <div className="relative">
          <button
            onClick={() => {
              setIsVoiceDropdownOpen(false);
              setIsNotifOpen(false);
              setIsUserMenuOpen(!isUserMenuOpen);
            }}
            className="min-h-[44px] sm:min-h-0 flex items-center gap-2 px-2 sm:px-2.5 py-1.5 bg-slate-800 hover:bg-slate-750 border border-slate-700 rounded-lg text-left transition-all cursor-pointer"
            title="Verified Account & School Code"
          >
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs border shrink-0 ${
                userRole === 'CHAIRMAN'
                  ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                  : 'bg-blue-600/30 border-blue-400/40 text-blue-300'
              }`}
            >
              {currentUser ? currentUser.fullName[0] : userRole[0]}
            </div>
            <div className="hidden xl:block text-left">
              <div className="text-xs font-semibold text-white leading-tight">
                {currentUser?.fullName || 'Verified User'}
              </div>
              <div className="text-[10px] text-slate-400 flex items-center gap-1">
                <span>{roleLabels[userRole]?.title}</span>
                {currentUser?.schoolCode && (
                  <span className="font-mono text-blue-400">· {currentUser.schoolCode}</span>
                )}
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 ml-1 hidden sm:block" />
          </button>

          {isUserMenuOpen && (
            <div className="fixed inset-x-3 top-[3.35rem] sm:inset-x-auto sm:top-auto sm:absolute sm:right-0 sm:mt-2 sm:w-72 max-w-[calc(100vw-1.5rem)] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-2 z-50 space-y-1 animate-in fade-in zoom-in-95">
              <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800 space-y-1 mb-1">
                <div className="text-xs font-bold text-white truncate">
                  {currentUser?.fullName || 'Authenticated User'}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {activeInstitution?.schoolName || currentUser?.schoolName}
                </div>
                {currentUser?.schoolCode && (
                  <div className="flex items-center justify-between pt-1.5 mt-1 border-t border-slate-800 text-[11px] gap-2">
                    <span className="text-slate-400">School Code:</span>
                    <span className="font-mono font-bold text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                      {currentUser.schoolCode}
                    </span>
                  </div>
                )}
              </div>

              <button
                onClick={() => {
                  setIsUserMenuOpen(false);
                  setActivePage('profile');
                }}
                className="w-full min-h-[44px] sm:min-h-0 text-left px-3 py-2 rounded-lg text-xs font-semibold text-slate-200 hover:bg-slate-800 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <User className="w-4 h-4 text-blue-400 shrink-0" />
                <span>Account Profile & Linked Providers</span>
              </button>

              <div className="pt-1 mt-1 border-t border-slate-800">
                <button
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    void logoutUser();
                  }}
                  className="w-full min-h-[44px] sm:min-h-0 text-left px-3 py-2 rounded-lg text-xs font-bold text-red-400 hover:bg-red-950/50 flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>Sign Out to Login Page</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
