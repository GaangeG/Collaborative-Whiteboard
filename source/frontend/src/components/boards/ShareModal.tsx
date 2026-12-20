'use client';

import { useState, useEffect } from 'react';
import { useAuthStore, API_BASE_URL, AuthUser } from '@/store/useAuthStore';
import { useBoardStore } from '@/store/useBoardStore';
import { useTranslation } from '@/store/useLanguageStore';
import {
  Share2, UserPlus, Link2, Copy, Check, X, Users, Trash2, KeyRound, ArrowRight, Eye
} from 'lucide-react';

export default function ShareModal() {
  const {
    user,
    token,
    isShareModalOpen,
    setShareModalOpen,
    activeBoardCollaborators,
    activeBoardOwnerId,
    activeBoardOwnerName,
    inviteUserToBoard,
    updateCollaboratorRole,
    removeCollaboratorFromBoard,
    joinBoardByCode,
  } = useAuthStore();

  const { t } = useTranslation();

  const boardId = useBoardStore((state) => state.boardId);
  const boardTitle = useBoardStore((state) => state.boardTitle);
  const boardRole = useBoardStore((state) => state.boardRole);
  const roomUsers = useBoardStore((state) => state.roomUsers);

  const [inviteInput, setInviteInput] = useState('');
  const [inviteRole, setInviteRole] = useState<'editor' | 'viewer'>('editor');
  const [updatingRoleUserId, setUpdatingRoleUserId] = useState<string | null>(null);
  const [suggestedUsers, setSuggestedUsers] = useState<AuthUser[]>([]);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [joinFeedback, setJoinFeedback] = useState<string | null>(null);
  const [isInviting, setIsInviting] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (!isShareModalOpen) return;
    let isCancelled = false;

    const loadUsers = async () => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/api/users/search?q=${encodeURIComponent(inviteInput.trim())}`,
          {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          }
        );
        if (!res.ok || isCancelled) return;
        const data = await res.json();
        if (!isCancelled && Array.isArray(data.users)) {
          setSuggestedUsers(data.users);
        }
      } catch {
      }
    };

    const timer = setTimeout(loadUsers, 150);
    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [isShareModalOpen, inviteInput, token]);

  if (!isShareModalOpen) return null;

  const shortInviteCode = boardId.slice(0, 8);
  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?board=${encodeURIComponent(boardId)}`
      : `http://localhost:3000/?board=${boardId}`;

  const displayOwnerName =
    !activeBoardOwnerName || activeBoardOwnerName === 'Kullanıcı' || activeBoardOwnerName === 'User'
      ? t.share.boardOwnerFallback
      : activeBoardOwnerName === 'Misafir' || activeBoardOwnerName === 'Guest'
      ? t.common.guest
      : activeBoardOwnerName;

  const isCurrentUserOwner =
    boardRole === 'owner' ||
    Boolean(user && activeBoardOwnerId && user.id === activeBoardOwnerId);
  const canInvite = boardRole === 'owner' || boardRole === 'editor';

  const handleInviteUser = async (targetIdentifier: string) => {
    if (!targetIdentifier.trim() || !canInvite) return;
    setFeedback(null);
    setIsInviting(true);
    const res = await inviteUserToBoard(targetIdentifier.trim(), inviteRole);
    setIsInviting(false);
    if (res.ok) {
      setFeedback({ type: 'ok', text: res.message });
      setInviteInput('');
    } else {
      setFeedback({ type: 'err', text: res.message });
    }
  };

  const handleChangeCollaboratorRole = async (targetUserId: string, nextRole: 'editor' | 'viewer') => {
    setFeedback(null);
    setUpdatingRoleUserId(targetUserId);
    const res = await updateCollaboratorRole(targetUserId, nextRole);
    setUpdatingRoleUserId(null);
    if (res.ok) {
      setFeedback({ type: 'ok', text: res.message || t.share.roleUpdated });
    } else {
      setFeedback({ type: 'err', text: res.message || t.share.roleUpdateFailed });
    }
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleInviteUser(inviteInput);
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCodeInput.trim()) return;
    setJoinFeedback(null);
    setIsJoining(true);
    const res = await joinBoardByCode(joinCodeInput.trim());
    setIsJoining(false);
    if (!res.ok) {
      setJoinFeedback(res.message || t.share.joinFailed);
    } else {
      setJoinCodeInput('');
    }
  };

  const handleCopyLink = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleCopyCode = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(shortInviteCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const uninvitedSuggestions = suggestedUsers.filter(
    (u) => !activeBoardCollaborators.some((c) => c.userId === u.id || c.username === u.username)
  );

  const isUserOnlineInRoom = (userId: string, username: string) =>
    roomUsers.some((ru) => ru.userId === userId || ru.username === username);

  return (
    <div
      className="fixed inset-0 z-[2000] bg-zinc-950/50 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setShareModalOpen(false);
        e.stopPropagation();
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="bg-white rounded-3xl shadow-2xl border border-zinc-200/90 w-full max-w-lg max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-100 bg-stone-50/70 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-zinc-900 text-white flex items-center justify-center shadow-sm">
              <Share2 size={18} className="text-teal-400" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight text-zinc-900 truncate max-w-[290px]">
                {t.share.modalTitle(boardTitle)}
              </h2>
              <p className="text-xs text-zinc-500">
                {t.share.subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShareModalOpen(false)}
            className="w-8 h-8 rounded-xl text-zinc-400 hover:text-zinc-800 hover:bg-zinc-200/60 flex items-center justify-center transition-colors cursor-pointer"
            title={t.common.close}
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex flex-col gap-5">
          {canInvite ? (
            <div>
              <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2">
                {t.share.inviteSectionLabel}
              </label>
              <form onSubmit={handleInviteSubmit} className="flex gap-2">
                <input
                  type="text"
                  value={inviteInput}
                  onChange={(e) => setInviteInput(e.target.value)}
                  placeholder={t.share.invitePlaceholder}
                  className="flex-1 min-w-0 px-3.5 py-2.5 text-sm bg-stone-50/80 focus:bg-white border border-zinc-200 rounded-xl outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 text-zinc-900 placeholder:text-zinc-400 transition-all"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value === 'viewer' ? 'viewer' : 'editor')}
                  className="px-2.5 py-2.5 text-xs font-semibold bg-stone-50 border border-zinc-200 rounded-xl outline-none focus:border-teal-600 text-zinc-700 cursor-pointer shrink-0"
                >
                  <option value="editor">{t.share.roleEditor}</option>
                  <option value="viewer">{t.share.roleViewer}</option>
                </select>
                <button
                  type="submit"
                  disabled={isInviting || !inviteInput.trim()}
                  className="px-4 py-2.5 bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-300 text-white text-xs font-semibold rounded-xl shadow-sm flex items-center gap-1.5 transition-all shrink-0 cursor-pointer"
                >
                  <UserPlus size={14} className="text-teal-400" />
                  <span>{isInviting ? t.share.sending : t.share.inviteButton}</span>
                </button>
              </form>

              {uninvitedSuggestions.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mr-1">
                    {t.share.suggestedLabel}
                  </span>
                  {uninvitedSuggestions.slice(0, 5).map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => handleInviteUser(u.username)}
                      disabled={isInviting}
                      className="px-2.5 py-1 bg-teal-50 hover:bg-teal-600 hover:text-white text-teal-800 border border-teal-200/70 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer"
                      title={t.share.inviteEmailTooltip(u.email)}
                    >
                      <UserPlus size={11} />
                      <span>{u.username}</span>
                    </button>
                  ))}
                </div>
              )}

              {feedback && (
                <div
                  className={`mt-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium border ${feedback.type === 'ok'
                      ? 'bg-teal-50 border-teal-200 text-teal-800'
                      : 'bg-rose-50 border-rose-200 text-rose-700'
                    }`}
                >
                  {feedback.text}
                </div>
              )}
            </div>
          ) : (
            <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-800 text-xs font-medium flex items-center gap-2">
              <Eye size={14} className="shrink-0" />
              <span>{t.share.viewOnlyNotice}</span>
            </div>
          )}

          <div className="bg-stone-50/90 rounded-2xl p-3.5 border border-zinc-200/80 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Link2 size={14} className="text-zinc-400 shrink-0" />
                <span className="text-xs text-zinc-600 truncate font-mono">{shareUrl}</span>
              </div>
              <button
                type="button"
                onClick={handleCopyLink}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-all cursor-pointer border ${copiedLink
                    ? 'bg-teal-50 text-teal-700 border-teal-200'
                    : 'bg-white border-zinc-200 hover:border-zinc-300 text-zinc-700'
                  }`}
              >
                {copiedLink ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedLink ? t.share.copied : t.share.copyLink}</span>
              </button>
            </div>

            <div className="w-full h-px bg-zinc-200/70" />

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound size={14} className="text-zinc-400 shrink-0" />
                <span className="text-xs text-zinc-500">{t.share.inviteCodeLabel}</span>
                <span className="px-2.5 py-0.5 bg-white border border-zinc-200 rounded-lg font-mono text-xs font-bold text-zinc-900 tracking-wider">
                  {shortInviteCode}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-all cursor-pointer border ${copiedCode
                    ? 'bg-teal-50 text-teal-700 border-teal-200'
                    : 'bg-white border-zinc-200 hover:border-zinc-300 text-zinc-700'
                  }`}
              >
                {copiedCode ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedCode ? t.share.copied : t.share.copyCode}</span>
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
                <Users size={13} />
                <span>{t.share.accessSectionLabel}</span>
              </label>
              <span className="text-[11px] font-semibold text-teal-700 bg-teal-50 border border-teal-200/70 px-2.5 py-0.5 rounded-full flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                {t.share.onlineCount(roomUsers.length)}
              </span>
            </div>

            <div className="border border-zinc-200/90 rounded-2xl divide-y divide-zinc-100 max-h-44 overflow-y-auto bg-white">
              <div className="px-3.5 py-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-zinc-900 text-white text-xs font-bold flex items-center justify-center uppercase relative">
                    {displayOwnerName.slice(0, 1)}
                    {isUserOnlineInRoom('', activeBoardOwnerName) && (
                      <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-teal-500 border-2 border-white" />
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-zinc-900">{displayOwnerName}</p>
                    <p className="text-[10px] text-zinc-400">{t.share.boardManager}</p>
                  </div>
                </div>
                <span className="text-[10px] font-bold bg-stone-100 text-zinc-700 px-2.5 py-0.5 rounded-full">
                  {t.share.roleOwner}
                </span>
              </div>

              {activeBoardCollaborators.map((collab) => {
                const online = isUserOnlineInRoom(collab.userId, collab.username);
                return (
                  <div key={collab.userId} className="px-3.5 py-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-teal-600 text-white text-xs font-bold flex items-center justify-center uppercase shrink-0 relative">
                        {collab.username.slice(0, 1)}
                        {online && (
                          <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-white" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-zinc-900 truncate">{collab.username}</p>
                        <p className="text-[10px] text-zinc-400 truncate">{collab.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {isCurrentUserOwner ? (
                        <select
                          value={collab.role === 'viewer' ? 'viewer' : 'editor'}
                          disabled={updatingRoleUserId === collab.userId}
                          onChange={(e) =>
                            handleChangeCollaboratorRole(
                              collab.userId,
                              e.target.value === 'viewer' ? 'viewer' : 'editor'
                            )
                          }
                          className="text-[11px] font-semibold bg-stone-100 hover:bg-stone-200/80 border border-zinc-200/80 text-zinc-700 px-2 py-1 rounded-lg outline-none focus:border-teal-600 cursor-pointer disabled:opacity-60"
                        >
                          <option value="editor">{t.share.roleEditor}</option>
                          <option value="viewer">{t.share.roleViewer}</option>
                        </select>
                      ) : (
                        <span
                          className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full ${
                            collab.role === 'viewer'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200/70'
                              : 'bg-stone-100 text-zinc-600'
                          }`}
                        >
                          {collab.role === 'viewer' ? t.share.roleViewer : t.share.roleEditor}
                        </span>
                      )}
                      {isCurrentUserOwner && (
                        <button
                          type="button"
                          onClick={() => removeCollaboratorFromBoard(collab.userId)}
                          className="w-7 h-7 text-zinc-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg flex items-center justify-center transition-colors cursor-pointer"
                          title={t.share.removeAccessTooltip}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-zinc-100">
            <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2">
              {t.share.joinSectionLabel}
            </label>
            <form onSubmit={handleJoinByCode} className="flex gap-2">
              <input
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value)}
                placeholder={t.share.joinPlaceholder}
                className="flex-1 px-3.5 py-2 text-sm bg-stone-50/80 focus:bg-white border border-zinc-200 rounded-xl outline-none focus:border-teal-600 text-zinc-900 font-mono"
              />
              <button
                type="submit"
                disabled={isJoining || !joinCodeInput.trim()}
                className="px-4 py-2 bg-teal-600 hover:bg-teal-700 disabled:bg-zinc-300 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-all shrink-0 cursor-pointer"
              >
                <span>{isJoining ? t.share.joining : t.share.joinButton}</span>
                <ArrowRight size={14} />
              </button>
            </form>
            {joinFeedback && (
              <p className="mt-1.5 text-xs text-rose-600 font-medium">{joinFeedback}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
