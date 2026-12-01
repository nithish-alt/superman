import React, { useMemo, useState } from 'react';
import {
  Flame,
  HeartPulse,
  Layers,
  Loader2,
  MessageSquare,
  Plus,
  Radio,
  Search,
  Shield,
  ShieldAlert,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  formatChatTimestamp,
  inferChannelCategory,
  type ChannelCategory,
  type SchoolConversation,
  type SchoolPresenceEntry,
} from '../../types/messaging';

export type ConversationFilterTab = 'ALL' | 'DIRECT' | 'GROUP' | 'BROADCAST' | 'UNREAD';

interface ConversationSidebarProps {
  conversations: SchoolConversation[];
  conversationsLoaded: boolean;
  selectedConversationId: string | null;
  unreadCountByConvId: Record<string, number>;
  currentUid: string;
  currentRole: 'CHAIRMAN' | 'TEACHER';
  currentName: string;
  presenceByUid: Record<string, SchoolPresenceEntry>;
  knownNamesByUid: Record<string, { fullName: string; role: string }>;
  rulesBlocked: boolean;
  isInitializingChannels: boolean;
  hasMissingDefaultChannels: boolean;
  onSelectConversation: (conversationId: string) => void;
  onOpenDirectModal: () => void;
  onOpenCreateGroupModal: () => void;
  onInitializeDefaultChannels: () => void;
}

export function resolveConversationDisplay(
  conv: SchoolConversation,
  currentUid: string,
  presenceByUid: Record<string, SchoolPresenceEntry>,
  knownNamesByUid: Record<string, { fullName: string; role: string }>
): { title: string; subtitle: string; peerOnline?: boolean; peerLastActiveMs?: number } {
  if (conv.conversationType !== 'DIRECT') {
    return {
      title: conv.title,
      subtitle: conv.description || `${conv.participantUids.length} members`,
    };
  }
  const peerUid = conv.participantUids.find((id) => id !== currentUid);
  if (!peerUid) {
    return { title: conv.title, subtitle: 'Direct 1-to-1 channel' };
  }
  const presence = presenceByUid[peerUid];
  const directoryEntry = knownNamesByUid[peerUid];
  const resolvedName =
    presence?.fullName || directoryEntry?.fullName || conv.title || 'School Personnel';
  const resolvedRole = presence?.role || directoryEntry?.role || 'MEMBER';

  return {
    title: resolvedName,
    subtitle: `${resolvedRole} · Direct Message`,
    peerOnline: presence ? presence.online : undefined,
    peerLastActiveMs: presence?.lastActiveAtMs,
  };
}

function getCategoryMeta(cat: ChannelCategory): {
  label: string;
  icon: React.ReactNode;
  boxClass: string;
} {
  switch (cat) {
    case 'COMMAND':
      return {
        label: 'COMMAND',
        icon: <ShieldAlert className="w-4 h-4" />,
        boxClass: 'bg-[#F04452]/16 border-[#F04452]/40 text-[#F04452]',
      };
    case 'ALL_STAFF':
      return {
        label: 'ALL STAFF',
        icon: <Users className="w-4 h-4" />,
        boxClass: 'bg-[#3478F6]/16 border-[#3478F6]/40 text-[#3478F6]',
      };
    case 'CLASS_GROUP':
      return {
        label: 'CLASS EVAC',
        icon: <Layers className="w-4 h-4" />,
        boxClass: 'bg-[#7957E8]/18 border-[#7957E8]/45 text-[#7957E8]',
      };
    case 'FLOOR_MARSHALS':
      return {
        label: 'MARSHALS',
        icon: <Flame className="w-4 h-4" />,
        boxClass: 'bg-[#F59E0B]/16 border-[#F59E0B]/40 text-[#F59E0B]',
      };
    case 'MEDICAL':
      return {
        label: 'MEDICAL',
        icon: <HeartPulse className="w-4 h-4" />,
        boxClass: 'bg-[#10B981]/16 border-[#10B981]/40 text-[#10B981]',
      };
    case 'SECURITY':
      return {
        label: 'SECURITY',
        icon: <Shield className="w-4 h-4" />,
        boxClass: 'bg-[#3478F6]/16 border-[#3478F6]/40 text-[#3478F6]',
      };
    case 'BROADCAST':
      return {
        label: 'BROADCAST',
        icon: <Radio className="w-4 h-4" />,
        boxClass: 'bg-[#F04452]/18 border-[#F04452]/45 text-[#F04452]',
      };
    default:
      return {
        label: 'DIRECT',
        icon: <MessageSquare className="w-4 h-4" />,
        boxClass: 'bg-[#17243B] border-white/[0.1] text-[#F8FAFC]',
      };
  }
}

export const ConversationSidebar: React.FC<ConversationSidebarProps> = ({
  conversations,
  conversationsLoaded,
  selectedConversationId,
  unreadCountByConvId,
  currentUid,
  currentRole,
  currentName,
  presenceByUid,
  knownNamesByUid,
  rulesBlocked,
  isInitializingChannels,
  hasMissingDefaultChannels,
  onSelectConversation,
  onOpenDirectModal,
  onOpenCreateGroupModal,
  onInitializeDefaultChannels,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTab, setFilterTab] = useState<ConversationFilterTab>('ALL');

  const filteredConversations = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return conversations.filter((conv) => {
      if (filterTab === 'DIRECT' && conv.conversationType !== 'DIRECT') return false;
      if (filterTab === 'GROUP' && conv.conversationType !== 'GROUP') return false;
      if (filterTab === 'BROADCAST' && conv.conversationType !== 'BROADCAST') return false;
      if (filterTab === 'UNREAD' && (unreadCountByConvId[conv.conversationId] || 0) === 0) {
        return false;
      }

      if (!q) return true;
      const resolved = resolveConversationDisplay(
        conv,
        currentUid,
        presenceByUid,
        knownNamesByUid
      );
      const cat = inferChannelCategory(conv);
      return (
        resolved.title.toLowerCase().includes(q) ||
        resolved.subtitle.toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q) ||
        (conv.lastMessageText || '').toLowerCase().includes(q)
      );
    });
  }, [
    conversations,
    filterTab,
    searchTerm,
    unreadCountByConvId,
    currentUid,
    presenceByUid,
    knownNamesByUid,
  ]);

  const unreadMessagesTotal = useMemo(
    () =>
      conversations.reduce(
        (sum, c) => sum + (unreadCountByConvId[c.conversationId] || 0),
        0
      ),
    [conversations, unreadCountByConvId]
  );

  return (
    <div className="flex flex-col h-full bg-[#0C1528] border-r border-white/[0.07]">
      {/* Top Action Controls */}
      <div className="p-3.5 border-b border-white/[0.07] bg-[#111C31]/80 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={rulesBlocked}
            onClick={onOpenDirectModal}
            className="flex-1 px-3 py-2 min-h-[44px] sm:min-h-0 rounded-xl bg-[#17243B] hover:bg-[#1E2E4A] active:scale-[0.98] disabled:opacity-40 border border-white/[0.09] text-xs font-semibold text-[#F8FAFC] flex items-center justify-center gap-1.5 cursor-pointer transition-all"
          >
            <UserPlus className="w-3.5 h-3.5 text-[#3478F6]" />
            <span>Direct Chat</span>
          </button>

          {currentRole === 'CHAIRMAN' && (
            <button
              type="button"
              disabled={rulesBlocked}
              onClick={onOpenCreateGroupModal}
              className="flex-1 px-3 py-2 min-h-[44px] sm:min-h-0 rounded-xl bg-gradient-to-r from-[#3478F6] to-[#7957E8] hover:brightness-110 active:scale-[0.98] disabled:opacity-40 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-[0_4px_14px_rgba(52,120,246,0.28)]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Channel</span>
            </button>
          )}
        </div>

        {currentRole === 'CHAIRMAN' && hasMissingDefaultChannels && !rulesBlocked && (
          <button
            type="button"
            disabled={isInitializingChannels}
            onClick={onInitializeDefaultChannels}
            className="w-full px-3 py-2 rounded-xl bg-[#17243B] hover:bg-[#3478F6]/15 active:scale-[0.99] border border-[#3478F6]/35 text-[11px] font-semibold text-[#3478F6] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-all"
          >
            {isInitializingChannels ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>Initialize All 7 Emergency Channels</span>
          </button>
        )}

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-3 md:top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search channels, teams, direct chats..."
            className="w-full bg-[#080F1F] border border-white/[0.1] rounded-xl pl-8 pr-3 py-2 text-base md:text-xs text-[#F8FAFC] placeholder-[#94A3B8]/70 focus:outline-none focus:border-[#3478F6] transition-colors"
          />
        </div>

        {/* Category Segmented Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {(
            [
              { id: 'ALL', label: 'All' },
              { id: 'DIRECT', label: 'Direct' },
              { id: 'GROUP', label: 'Teams' },
              { id: 'BROADCAST', label: 'Broadcasts' },
              {
                id: 'UNREAD',
                label: unreadMessagesTotal > 0 ? `Unread (${unreadMessagesTotal})` : 'Unread',
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={`px-2.5 py-1.5 min-h-[36px] sm:min-h-0 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-all cursor-pointer ${
                filterTab === tab.id
                  ? 'bg-[#3478F6] text-white shadow-sm'
                  : 'bg-[#17243B]/70 text-[#94A3B8] hover:text-[#F8FAFC] border border-white/[0.06]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Conversation List / Loading Skeleton */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
        {!conversationsLoaded && !rulesBlocked ? (
          <div className="space-y-2 p-1" aria-label="Loading school channels">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-[#111C31] border border-white/[0.05] flex items-start gap-3 animate-pulse"
              >
                <div className="w-9 h-9 rounded-xl bg-[#17243B] shrink-0" />
                <div className="flex-1 space-y-2 py-0.5">
                  <div className="h-3 w-2/3 bg-[#17243B] rounded" />
                  <div className="h-2.5 w-4/5 bg-[#17243B]/75 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : conversations.length === 0 ? (
          <div className="p-6 text-center space-y-3">
            <div className="w-11 h-11 rounded-xl bg-[#17243B] border border-white/[0.08] flex items-center justify-center text-[#94A3B8] mx-auto">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#F8FAFC]">No active channels yet</p>
              <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                {currentRole === 'CHAIRMAN'
                  ? 'Initialize the 7 emergency response channels or open a direct chat.'
                  : 'Your Chairman can initialize the school response channels, or start a Direct Chat.'}
              </p>
            </div>
            {currentRole === 'CHAIRMAN' && !rulesBlocked && (
              <button
                type="button"
                disabled={isInitializingChannels}
                onClick={onInitializeDefaultChannels}
                className="px-3.5 py-2 rounded-xl bg-[#3478F6] hover:bg-blue-500 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-all"
              >
                {isInitializingChannels ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>Initialize 7 Default Channels</span>
              </button>
            )}
          </div>
        ) : filteredConversations.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#94A3B8]">
            No conversations match your filter.
          </div>
        ) : (
          filteredConversations.map((conv) => {
            const isSelected = conv.conversationId === selectedConversationId;
            const unreadCount = unreadCountByConvId[conv.conversationId] || 0;
            const resolved = resolveConversationDisplay(
              conv,
              currentUid,
              presenceByUid,
              knownNamesByUid
            );
            const category = inferChannelCategory(conv);
            const catMeta = getCategoryMeta(category);

            return (
              <button
                key={conv.conversationId}
                type="button"
                onClick={() => onSelectConversation(conv.conversationId)}
                className={`w-full p-3 rounded-xl border text-left transition-all duration-150 active:scale-[0.99] flex items-start gap-3 cursor-pointer ${
                  isSelected
                    ? 'bg-gradient-to-r from-[#3478F6]/20 via-[#17243B] to-[#7957E8]/12 border-[#3478F6]/60 shadow-[0_6px_18px_rgba(52,120,246,0.14)]'
                    : 'bg-[#111C31]/70 border-white/[0.04] hover:bg-[#17243B] hover:border-white/[0.1]'
                }`}
              >
                <div className="relative shrink-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center border text-xs font-bold ${catMeta.boxClass}`}
                  >
                    {conv.conversationType === 'DIRECT'
                      ? resolved.title.charAt(0).toUpperCase()
                      : catMeta.icon}
                  </div>
                  {conv.conversationType === 'DIRECT' && resolved.peerOnline !== undefined && (
                    <span
                      title={resolved.peerOnline ? 'Online now' : 'Offline'}
                      className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#0C1528] ${
                        resolved.peerOnline ? 'bg-[#10B981]' : 'bg-[#94A3B8]/50'
                      }`}
                    />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#F8FAFC] truncate">
                      {resolved.title}
                    </span>
                    <span className="text-[10px] font-mono text-[#94A3B8] tabular-nums shrink-0">
                      {formatChatTimestamp(conv.lastMessageAtMs)}
                    </span>
                  </div>

                  <div className="text-[10px] font-mono text-[#94A3B8] truncate mt-0.5">
                    {catMeta.label} · {resolved.subtitle}
                  </div>

                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] truncate ${
                        conv.lastMessagePriority === 'CRITICAL'
                          ? 'text-[#F04452] font-semibold'
                          : unreadCount > 0
                          ? 'text-[#F8FAFC] font-semibold'
                          : 'text-[#94A3B8]'
                      }`}
                    >
                      {conv.lastMessageText || 'No messages transmitted yet'}
                    </span>

                    {unreadCount > 0 && (
                      <span
                        aria-label={`${unreadCount} unread messages`}
                        className="animate-unread-pulse min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#3478F6] text-white text-[10px] font-bold font-mono tabular-nums inline-flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(52,120,246,0.4)]"
                      >
                        {unreadCount > 24 ? '24+' : unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Authenticated Sender Footer */}
      <div className="px-3.5 py-2.5 bg-[#111C31]/90 border-t border-white/[0.07] flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              rulesBlocked ? 'bg-[#F59E0B]' : 'bg-[#10B981]'
            }`}
          />
          <span className="font-semibold text-[#F8FAFC] truncate">{currentName}</span>
        </div>
        <span className="text-[10px] font-mono text-[#94A3B8] shrink-0">
          {currentRole}
        </span>
      </div>
    </div>
  );
};
