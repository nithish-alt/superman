import React, { useEffect, useState } from 'react';
import { Loader2, MessageSquare, Radio, Users, X } from 'lucide-react';
import {
  formatMessagingErrorForUser,
  formatRelativeActivity,
  type SchoolPresenceEntry,
} from '../../types/messaging';

export interface DirectoryContactCandidate {
  uid: string;
  fullName: string;
  role: 'CHAIRMAN' | 'TEACHER';
  designation: string;
  assignedLocation?: string;
}

interface DirectChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidates: DirectoryContactCandidate[];
  presenceByUid: Record<string, SchoolPresenceEntry>;
  onSelectPeer: (peer: DirectoryContactCandidate) => Promise<void>;
}

export const DirectChatModal: React.FC<DirectChatModalProps> = ({
  isOpen,
  onClose,
  candidates,
  presenceByUid,
  onSelectPeer,
}) => {
  const [search, setSearch] = useState('');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setErrorMsg(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const filtered = candidates.filter((c) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      c.fullName.toLowerCase().includes(q) ||
      c.designation.toLowerCase().includes(q) ||
      (c.assignedLocation || '').toLowerCase().includes(q)
    );
  });

  const handlePick = async (peer: DirectoryContactCandidate) => {
    setBusyUid(peer.uid);
    setErrorMsg(null);
    try {
      await onSelectPeer(peer);
      onClose();
    } catch (err) {
      setErrorMsg(
        formatMessagingErrorForUser(
          err,
          'Unable to open direct conversation. Verify Firestore messaging rules.'
        )
      );
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#080F1F]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Start 1-to-1 Direct Conversation"
    >
      <div className="animate-modal-in bg-[#111C31] border border-white/[0.1] rounded-2xl w-full max-w-md max-h-[90dvh] flex flex-col overflow-hidden shadow-[0_24px_60px_rgba(2,6,23,0.75)]">
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/[0.08] bg-[#17243B] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#3478F6]/20 border border-[#3478F6]/45 flex items-center justify-center text-[#3478F6] shrink-0">
              <MessageSquare className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-[#F8FAFC]">Start 1-to-1 Direct Chat</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#94A3B8] hover:text-[#F8FAFC] p-2 rounded-lg hover:bg-white/[0.06] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search approved school personnel..."
            className="w-full bg-[#080F1F] border border-white/[0.12] rounded-xl px-3.5 py-2.5 text-base md:text-xs text-[#F8FAFC] placeholder-[#94A3B8]/65 focus:outline-none focus:border-[#3478F6]"
          />

          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#F04452]/15 border border-[#F04452]/50 text-xs text-red-100">
              {errorMsg}
            </div>
          )}

          <div className="max-h-72 overflow-y-auto divide-y divide-white/[0.06] border border-white/[0.08] rounded-xl bg-[#080F1F]/70">
            {filtered.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#94A3B8]">
                No approved personnel available in your school directory yet.
              </div>
            ) : (
              filtered.map((peer) => {
                const presence = presenceByUid[peer.uid];
                const isOnline = Boolean(presence?.online);
                return (
                  <button
                    key={peer.uid}
                    type="button"
                    disabled={busyUid !== null}
                    onClick={() => void handlePick(peer)}
                    className="w-full p-3 text-left hover:bg-[#17243B] flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-9 h-9 rounded-xl bg-[#17243B] border border-white/[0.1] flex items-center justify-center text-xs font-bold text-[#F8FAFC] shrink-0">
                        {(peer.fullName.trim().charAt(0) || '?').toUpperCase()}
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#080F1F] ${
                            isOnline ? 'bg-[#10B981]' : 'bg-[#94A3B8]/45'
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-[#F8FAFC] truncate">
                            {peer.fullName}
                          </span>
                          <span className="text-[10px] font-mono text-[#94A3B8]">
                            · {peer.role}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#94A3B8] truncate">
                          {peer.designation}
                          {presence
                            ? ` · ${formatRelativeActivity(presence.lastActiveAtMs, presence.online)}`
                            : ''}
                        </div>
                      </div>
                    </div>
                    {busyUid === peer.uid && (
                      <Loader2 className="w-4 h-4 text-[#3478F6] animate-spin shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface CreateGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  teachers: DirectoryContactCandidate[];
  onCreateGroup: (params: {
    title: string;
    description: string;
    participantUids: string[];
    conversationType: 'GROUP' | 'BROADCAST';
  }) => Promise<void>;
}

export const CreateGroupModal: React.FC<CreateGroupModalProps> = ({
  isOpen,
  onClose,
  teachers,
  onCreateGroup,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [conversationType, setConversationType] = useState<'GROUP' | 'BROADCAST'>('GROUP');
  const [selectedUids, setSelectedUids] = useState<string[]>(() =>
    teachers.map((t) => t.uid)
  );
  const [isCreating, setIsCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      setSelectedUids((prev) => {
        const validSet = new Set(teachers.map((t) => t.uid));
        const kept = prev.filter((id) => validSet.has(id));
        return kept.length > 0 ? kept : teachers.map((t) => t.uid);
      });
    }
  }, [isOpen, teachers]);

  if (!isOpen) return null;

  const toggleUid = (uid: string) => {
    setSelectedUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Channel title is required.');
      return;
    }
    setIsCreating(true);
    setErrorMsg(null);
    try {
      await onCreateGroup({
        title: title.trim(),
        description: description.trim() || 'Institutional safety communication channel',
        participantUids: selectedUids,
        conversationType,
      });
      setTitle('');
      setDescription('');
      onClose();
    } catch (err) {
      setErrorMsg(
        formatMessagingErrorForUser(
          err,
          'Failed to create channel. Ensure Firestore rules are deployed.'
        )
      );
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#080F1F]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Create School Channel"
    >
      <div className="animate-modal-in bg-[#111C31] border border-white/[0.1] rounded-2xl w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden shadow-[0_24px_60px_rgba(2,6,23,0.75)]">
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/[0.08] bg-[#17243B] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#7957E8]/20 border border-[#7957E8]/45 flex items-center justify-center text-[#7957E8] shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-[#F8FAFC]">Create Institutional Channel</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#94A3B8] hover:text-[#F8FAFC] p-2 rounded-lg hover:bg-white/[0.06] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setConversationType('GROUP')}
              className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                conversationType === 'GROUP'
                  ? 'bg-[#3478F6]/20 border-[#3478F6] text-[#F8FAFC]'
                  : 'bg-[#080F1F] border-white/[0.08] text-[#94A3B8]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Group Coordination</span>
            </button>
            <button
              type="button"
              onClick={() => setConversationType('BROADCAST')}
              className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                conversationType === 'BROADCAST'
                  ? 'bg-[#F04452]/20 border-[#F04452] text-[#F8FAFC]'
                  : 'bg-[#080F1F] border-white/[0.08] text-[#94A3B8]'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Emergency Broadcast</span>
            </button>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#F8FAFC]/90 mb-1.5">
              Channel Name
            </label>
            <input
              type="text"
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Science Block Floor Marshals"
              className="w-full bg-[#080F1F] border border-white/[0.12] rounded-xl px-3.5 py-2.5 text-base md:text-xs text-[#F8FAFC] placeholder-[#94A3B8]/65 focus:outline-none focus:border-[#3478F6]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#F8FAFC]/90 mb-1.5">
              Purpose / Sector Description
            </label>
            <input
              type="text"
              maxLength={300}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Lab shutoff and east staircase evacuation coordination"
              className="w-full bg-[#080F1F] border border-white/[0.12] rounded-xl px-3.5 py-2.5 text-base md:text-xs text-[#F8FAFC] placeholder-[#94A3B8]/65 focus:outline-none focus:border-[#3478F6]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold text-[#F8FAFC]/90">
                Approved Teachers Included ({selectedUids.length}/{teachers.length})
              </span>
              <button
                type="button"
                onClick={() =>
                  setSelectedUids(
                    selectedUids.length === teachers.length
                      ? []
                      : teachers.map((t) => t.uid)
                  )
                }
                className="text-[11px] font-semibold text-[#3478F6] hover:text-blue-300 cursor-pointer"
              >
                {selectedUids.length === teachers.length ? 'Clear All' : 'Select All'}
              </button>
            </div>
            <div className="max-h-40 overflow-y-auto border border-white/[0.08] rounded-xl divide-y divide-white/[0.06] bg-[#080F1F]/70">
              {teachers.length === 0 ? (
                <div className="p-4 text-center text-xs text-[#94A3B8]">
                  No approved teachers enrolled yet. Chairman-only channel will still be created.
                </div>
              ) : (
                teachers.map((t) => (
                  <label
                    key={t.uid}
                    className="flex items-center justify-between px-3.5 py-2.5 text-xs hover:bg-[#17243B] cursor-pointer transition-colors"
                  >
                    <div>
                      <div className="font-medium text-[#F8FAFC]">{t.fullName}</div>
                      <div className="text-[11px] text-[#94A3B8]">{t.designation}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={selectedUids.includes(t.uid)}
                      onChange={() => toggleUid(t.uid)}
                      className="rounded border-white/25 bg-[#111C31] text-[#3478F6]"
                    />
                  </label>
                ))
              )}
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#F04452]/15 border border-[#F04452]/50 text-xs text-red-100">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-[#17243B] border border-white/[0.1] text-xs font-semibold text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#3478F6] to-[#7957E8] hover:brightness-110 active:scale-[0.98] text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isCreating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Create Channel</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
