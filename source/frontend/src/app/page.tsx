'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Toolbar from '@/components/toolbar/Toolbar';
import ContextMenu from '@/components/toolbar/ContextMenu';
import BackgroundPanel from '@/components/properties/BackgroundPanel';
import AuthModal from '@/components/auth/AuthModal';
import BoardsModal from '@/components/boards/BoardsModal';
import ShareModal from '@/components/boards/ShareModal';
import TemplatesModal from '@/components/boards/TemplatesModal';
import ChatDrawer from '@/components/chat/ChatDrawer';
import LanguageSwitcher from '@/components/common/LanguageSwitcher';
import { useSocket } from '@/hooks/useSocket';
import { useBoardStore } from '@/store/useBoardStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useLanguageStore, useTranslation } from '@/store/useLanguageStore';
import {
  FolderKanban, Save, Plus, LogOut, LogIn, Check, Share2, Bell, X, Eye, MessageCircle
} from 'lucide-react';

const CanvasArea = dynamic(() => import('@/components/canvas/CanvasArea'), {
  ssr: false,
});

const AtelierLogo = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="3" y="3" width="8" height="8" rx="2.2" fill="currentColor" />
    <rect x="13" y="3" width="8" height="8" rx="4" fill="#14b8a6" />
    <rect x="3" y="13" width="8" height="8" rx="4" fill="#f59e0b" />
    <path d="M13 17L17 13L21 17L17 21L13 17Z" fill="currentColor" />
  </svg>
);

export default function Home() {
  const boardId = useBoardStore((state) => state.boardId);
  const boardTitle = useBoardStore((state) => state.boardTitle);
  const boardRole = useBoardStore((state) => state.boardRole);
  const setBoardTitle = useBoardStore((state) => state.setBoardTitle);
  const roomUsers = useBoardStore((state) => state.roomUsers);
  const mySocketId = useBoardStore((state) => state.mySocketId);
  const followingSocketId = useBoardStore((state) => state.followingSocketId);
  const setFollowingSocketId = useBoardStore((state) => state.setFollowingSocketId);
  const isChatOpen = useBoardStore((state) => state.isChatOpen);
  const setChatOpen = useBoardStore((state) => state.setChatOpen);
  const unreadChatCount = useBoardStore((state) => state.unreadChatCount);
  const isReadOnly = boardRole === 'viewer';

  const {
    user,
    isSavingBoard,
    incomingInvite,
    setIncomingInvite,
    setAuthModalOpen,
    setBoardsModalOpen,
    setShareModalOpen,
    saveCurrentBoard,
    createBoard,
    openBoard,
    logout,
  } = useAuthStore();

  const { t } = useTranslation();
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    useLanguageStore.getState().hydrateLocale();
    useAuthStore.getState().restoreSession();
  }, []);

  const {
    isConnected,
    emitElementAdded,
    emitElementUpdated,
    emitCursorMove,
    emitClearBoard,
    emitDeleteElement,
    emitSyncBoard,
    emitBoardMetaUpdated,
    emitCommentAdded,
    emitCommentReplied,
    emitCommentResolved,
    emitCommentDeleted,
    emitChatMessage,
    emitLaserPointer,
    emitViewportUpdate,
    emitRequestViewport,
  } = useSocket(boardId);

  const handleManualSave = async () => {
    const ok = await saveCurrentBoard();
    if (ok) {
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2000);
    }
  };

  const handleQuickNewBoard = async () => {
    await saveCurrentBoard();
    await createBoard(t.header.newBoardDefaultTitle);
  };

  const formatRoomUsername = (ru: { userId: string | null; username: string }) => {
    if (!ru.userId && (!ru.username || ru.username === 'Misafir' || ru.username === 'Guest')) {
      return t.common.guest;
    }
    return ru.username || t.common.guest;
  };

  const followedUser = followingSocketId
    ? roomUsers.find((ru) => ru.socketId === followingSocketId) || null
    : null;

  const handleToggleFollowUser = (targetSocketId: string) => {
    if (!targetSocketId || targetSocketId === mySocketId) return;
    if (followingSocketId === targetSocketId) {
      setFollowingSocketId(null);
    } else {
      setFollowingSocketId(targetSocketId);
      emitRequestViewport(targetSocketId);
    }
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden select-none">
      {followedUser && (
        <>
          <div
            className="fixed inset-0 pointer-events-none z-40 transition-colors"
            style={{
              boxShadow: `inset 0 0 0 3px ${followedUser.color || '#0d9488'}`,
            }}
          />
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-zinc-950/92 backdrop-blur-xl text-white pl-2 pr-2.5 py-1.5 rounded-full shadow-2xl border border-zinc-800 flex items-center gap-2.5 animate-in fade-in slide-in-from-top-2 duration-150">
            <span
              className="w-6 h-6 rounded-full text-white text-[11px] font-bold flex items-center justify-center uppercase shrink-0"
              style={{ backgroundColor: followedUser.color || '#0d9488' }}
            >
              {formatRoomUsername(followedUser).slice(0, 1)}
            </span>
            <span className="text-xs font-semibold tracking-tight">
              {t.header.followingBanner(formatRoomUsername(followedUser))}
            </span>
            <button
              type="button"
              onClick={() => setFollowingSocketId(null)}
              className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-[11px] font-semibold transition-colors cursor-pointer"
            >
              {t.header.stopFollowingButton}
            </button>
          </div>
        </>
      )}
      <header className="absolute left-4 top-4 z-50 studio-panel px-2 py-1.5 rounded-2xl flex items-center gap-1.5 max-w-[calc(50vw-80px)]">
        <button
          type="button"
          onClick={() => setBoardsModalOpen(true)}
          className="group flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-xl hover:bg-stone-100/90 transition-all shrink-0 cursor-pointer"
          title={t.header.boardsTooltip}
        >
          <span className="w-7 h-7 rounded-lg bg-zinc-900 text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
            <AtelierLogo />
          </span>
          <span className="hidden sm:flex items-center gap-1 text-xs font-bold tracking-tight text-zinc-800">
            <FolderKanban size={13} className="text-teal-600" />
            <span>{t.header.boardsButton}</span>
          </span>
        </button>

        <button
          type="button"
          onClick={handleQuickNewBoard}
          className="w-7 h-7 rounded-xl bg-stone-100/90 hover:bg-zinc-900 hover:text-white text-zinc-600 flex items-center justify-center transition-all shrink-0 cursor-pointer"
          title={t.header.newBoardTooltip}
        >
          <Plus size={15} />
        </button>

        <div className="w-px h-5 bg-zinc-200/90 mx-0.5 shrink-0" />

        <input
          type="text"
          value={boardTitle}
          readOnly={isReadOnly}
          onChange={(e) => {
            if (isReadOnly) return;
            setBoardTitle(e.target.value);
            emitBoardMetaUpdated({ title: e.target.value });
          }}
          onBlur={() => {
            if (isReadOnly) return;
            saveCurrentBoard(boardTitle);
          }}
          className={`font-semibold text-zinc-800 text-[13px] tracking-tight bg-transparent border border-transparent rounded-xl px-2.5 py-1 outline-none transition-all w-28 sm:w-40 md:w-48 truncate ${
            isReadOnly
              ? 'cursor-default text-zinc-700'
              : 'hover:border-zinc-200/90 hover:bg-stone-50/70 focus:border-teal-600/50 focus:bg-white'
          }`}
          title={isReadOnly ? t.header.viewOnlyTooltip : t.header.boardTitleTooltip}
        />

        {isReadOnly ? (
          <div
            className="px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200/90 text-amber-800 text-xs font-semibold flex items-center gap-1.5 shrink-0"
            title={t.header.viewOnlyTooltip}
          >
            <Eye size={13} />
            <span className="hidden sm:inline">{t.header.viewOnlyBadge}</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleManualSave}
            disabled={isSavingBoard}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shrink-0 cursor-pointer ${
              justSaved
                ? 'bg-teal-50 text-teal-700 border border-teal-200/90'
                : 'bg-stone-100/90 hover:bg-teal-600 hover:text-white text-zinc-700 border border-transparent'
            }`}
            title={t.header.saveTooltip}
          >
            {justSaved ? (
              <>
                <Check size={13} />
                <span className="hidden md:inline">{t.header.saved}</span>
              </>
            ) : (
              <>
                <Save size={13} />
                <span className="hidden md:inline">
                  {isSavingBoard ? t.header.saving : t.header.save}
                </span>
              </>
            )}
          </button>
        )}
      </header>

      <div className="absolute right-4 top-4 z-50 studio-panel px-2 py-1.5 rounded-2xl flex items-center gap-1.5">
        {roomUsers.length > 0 && (
          <div
            className="hidden sm:flex items-center -space-x-1.5 shrink-0 pl-1 pr-0.5"
            title={t.header.activeUsersTooltip}
          >
            {roomUsers.slice(0, 4).map((ru) => {
              const displayName = formatRoomUsername(ru);
              const isSelf = Boolean(mySocketId && ru.socketId === mySocketId);
              const isFollowingThis = followingSocketId === ru.socketId;
              return (
                <button
                  key={ru.socketId}
                  type="button"
                  onClick={() => handleToggleFollowUser(ru.socketId)}
                  disabled={isSelf}
                  className={`w-7 h-7 rounded-full border-2 border-white text-white text-[11px] font-bold flex items-center justify-center uppercase shadow-xs relative transition-transform ${
                    isSelf
                      ? 'cursor-default ring-1 ring-black/5'
                      : isFollowingThis
                        ? 'cursor-pointer scale-110 ring-2 ring-zinc-900 z-10'
                        : 'cursor-pointer hover:scale-110 hover:z-10 ring-1 ring-black/5'
                  }`}
                  style={{ backgroundColor: ru.color || '#0d9488' }}
                  title={
                    isSelf
                      ? `${displayName} (${t.header.youLabel})`
                      : isFollowingThis
                        ? t.header.stopFollowingTooltip(displayName)
                        : t.header.followUserTooltip(displayName)
                  }
                >
                  {displayName.slice(0, 1)}
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                      isFollowingThis ? 'bg-amber-400 animate-pulse' : 'bg-emerald-500'
                    }`}
                  />
                </button>
              );
            })}
            {roomUsers.length > 4 && (
              <div className="w-7 h-7 rounded-full border-2 border-white bg-zinc-200 text-zinc-700 text-[10px] font-bold flex items-center justify-center">
                +{roomUsers.length - 4}
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => setChatOpen(!isChatOpen)}
          className={`relative w-8 h-8 rounded-xl flex items-center justify-center transition-all shrink-0 cursor-pointer ${
            isChatOpen
              ? 'bg-zinc-900 text-teal-400 shadow-xs'
              : 'bg-stone-100/80 hover:bg-stone-200/70 text-zinc-700'
          }`}
          title={t.header.chatTooltip}
        >
          <MessageCircle size={15} />
          {unreadChatCount > 0 && !isChatOpen && (
            <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center shadow-xs border border-white">
              {unreadChatCount > 9 ? '9+' : unreadChatCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setShareModalOpen(true)}
          className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all shrink-0 cursor-pointer"
          title={t.header.inviteTooltip}
        >
          <Share2 size={13} className="text-teal-400" />
          <span>{t.header.inviteButton}</span>
        </button>

        {!isReadOnly && (
          <BackgroundPanel embedded emitBoardMetaUpdated={emitBoardMetaUpdated} />
        )}

        <LanguageSwitcher />

        <div className="w-px h-5 bg-zinc-200/90 mx-0.5 shrink-0" />

        {user ? (
          <div className="flex items-center gap-1 shrink-0">
            <div
              className="flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-xl bg-stone-100/90 text-zinc-800 text-xs font-semibold"
              title={`${user.username} (${user.email})`}
            >
              <span className="w-5 h-5 rounded-lg bg-teal-600 text-white text-[10px] font-bold flex items-center justify-center uppercase">
                {user.username.slice(0, 1)}
              </span>
              <span className="max-w-[84px] truncate hidden md:inline">{user.username}</span>
            </div>
            <button
              type="button"
              onClick={() => logout()}
              className="w-7 h-7 rounded-xl text-zinc-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors cursor-pointer"
              title={t.header.logoutTooltip}
            >
              <LogOut size={14} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-2.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer shadow-xs"
          >
            <LogIn size={13} />
            <span>{t.header.loginButton}</span>
          </button>
        )}
      </div>

      {incomingInvite && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[1900] bg-zinc-950/95 backdrop-blur-xl text-white px-4 py-3 rounded-2xl shadow-2xl border border-zinc-800 flex items-center gap-3.5 animate-in slide-in-from-bottom-4 fade-in">
          <div className="w-9 h-9 rounded-xl bg-teal-500/20 border border-teal-500/30 text-teal-400 flex items-center justify-center shrink-0">
            <Bell size={16} />
          </div>
          <div className="text-xs">
            <p className="font-medium text-zinc-300">
              <span className="text-teal-400 font-bold">{incomingInvite.invitedBy}</span> {t.header.inviteToastPrefix}
            </p>
            <p className="text-white font-bold mt-0.5">&ldquo;{incomingInvite.boardTitle}&rdquo;</p>
          </div>
          <button
            type="button"
            onClick={async () => {
              const targetId = incomingInvite.boardId;
              setIncomingInvite(null);
              await saveCurrentBoard();
              await openBoard(targetId);
            }}
            className="px-3.5 py-1.5 bg-teal-500 hover:bg-teal-400 text-zinc-950 text-xs font-bold rounded-xl transition-colors cursor-pointer shrink-0"
          >
            {t.header.inviteToastAction}
          </button>
          <button
            type="button"
            onClick={() => setIncomingInvite(null)}
            className="p-1 text-zinc-500 hover:text-white transition-colors cursor-pointer"
            title={t.common.close}
          >
            <X size={15} />
          </button>
        </div>
      )}

      <Toolbar
        emitClearBoard={emitClearBoard}
        emitSyncBoard={emitSyncBoard}
        isConnected={isConnected}
      />

      <ContextMenu
        emitDeleteElement={emitDeleteElement}
        emitElementUpdated={emitElementUpdated}
        emitElementAdded={emitElementAdded}
        emitSyncBoard={emitSyncBoard}
      />

      <CanvasArea
        key={boardId}
        emitElementAdded={emitElementAdded}
        emitElementUpdated={emitElementUpdated}
        emitCursorMove={emitCursorMove}
        emitDeleteElement={emitDeleteElement}
        emitSyncBoard={emitSyncBoard}
        emitBoardMetaUpdated={emitBoardMetaUpdated}
        emitCommentAdded={emitCommentAdded}
        emitCommentReplied={emitCommentReplied}
        emitCommentResolved={emitCommentResolved}
        emitCommentDeleted={emitCommentDeleted}
        emitLaserPointer={emitLaserPointer}
        emitViewportUpdate={emitViewportUpdate}
      />

      <ChatDrawer emitChatMessage={emitChatMessage} />

      <AuthModal />
      <BoardsModal />
      <ShareModal />
      <TemplatesModal />
    </main>
  );
}
