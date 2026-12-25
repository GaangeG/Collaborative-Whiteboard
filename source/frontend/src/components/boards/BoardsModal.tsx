'use client';

import { useState, useEffect } from 'react';
import { useAuthStore, BoardSummary } from '@/store/useAuthStore';
import { useBoardStore } from '@/store/useBoardStore';
import { useTranslation } from '@/store/useLanguageStore';
import {
  FolderKanban, Plus, Trash2, ExternalLink, X, Clock, Layers, Check, Save, Search, Users, Copy, ArrowUpDown
} from 'lucide-react';

function getBoardPreviewStyle(board: BoardSummary): React.CSSProperties {
  const bg = board.background?.bgColor || '#f8fafc';
  const pattern = board.background?.patternColor || '#cbd5e1';
  const type = board.background?.type || 'grid';

  if (type === 'grid') {
    return {
      backgroundColor: bg,
      backgroundImage: `linear-gradient(to right, ${pattern} 1px, transparent 1px), linear-gradient(to bottom, ${pattern} 1px, transparent 1px)`,
      backgroundSize: '14px 14px',
    };
  }
  if (type === 'dots') {
    return {
      backgroundColor: bg,
      backgroundImage: `radial-gradient(${pattern} 1.2px, transparent 1.2px)`,
      backgroundSize: '12px 12px',
    };
  }
  if (type === 'lines') {
    return {
      backgroundColor: bg,
      backgroundImage: `linear-gradient(to bottom, ${pattern} 1px, transparent 1px)`,
      backgroundSize: '100% 12px',
    };
  }
  return { backgroundColor: bg };
}

export default function BoardsModal() {
  const {
    isBoardsModalOpen,
    setBoardsModalOpen,
    boards,
    isLoadingBoards,
    fetchBoards,
    createBoard,
    duplicateBoard,
    openBoard,
    deleteBoard,
    saveCurrentBoard,
    isSavingBoard,
  } = useAuthStore();

  const { t, dateLocale } = useTranslation();

  const currentBoardId = useBoardStore((state) => state.boardId);
  const currentBoardTitle = useBoardStore((state) => state.boardTitle);

  const [newBoardTitle, setNewBoardTitle] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'mine' | 'shared'>('all');
  const [sortBy, setSortBy] = useState<'updated' | 'title' | 'elements'>('updated');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    if (isBoardsModalOpen) {
      fetchBoards();
    }
  }, [isBoardsModalOpen, fetchBoards]);

  if (!isBoardsModalOpen) return null;

  const handleCreateNewBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);
    await saveCurrentBoard();
    const title = newBoardTitle.trim() || t.boards.newBoardNumberedTitle(boards.length + 1);
    await createBoard(title);
    setNewBoardTitle('');
    setIsCreating(false);
    setBoardsModalOpen(false);
  };

  const handleSwitchBoard = async (targetBoardId: string) => {
    if (targetBoardId === currentBoardId) {
      setBoardsModalOpen(false);
      return;
    }
    await saveCurrentBoard();
    await openBoard(targetBoardId);
  };

  const formatDate = (iso: string) => {
    if (!iso) return '-';
    try {
      return new Date(iso).toLocaleString(dateLocale, {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  const handleDuplicateBoard = async (targetBoardId: string) => {
    setDuplicatingId(targetBoardId);
    if (targetBoardId === currentBoardId) {
      await saveCurrentBoard();
    }
    await duplicateBoard(targetBoardId);
    setDuplicatingId(null);
  };

  const filteredBoards = boards
    .filter((b) => {
      if (filterTab === 'mine' && b.isOwner === false) return false;
      if (filterTab === 'shared' && b.isOwner !== false) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return (
          b.title.toLowerCase().includes(q) ||
          (b.ownerName || '').toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'title') {
        return (a.title || '').localeCompare(b.title || '', dateLocale);
      }
      if (sortBy === 'elements') {
        return (b.elementCount || 0) - (a.elementCount || 0);
      }
      return new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime();
    });

  const sharedCount = boards.filter((b) => b.isOwner === false).length;

  return (
    <div
      className="fixed inset-0 z-[2000] bg-zinc-950/50 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setBoardsModalOpen(false);
        e.stopPropagation();
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="bg-white rounded-3xl shadow-2xl border border-zinc-200/90 w-full max-w-3xl max-h-[86vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between bg-stone-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-zinc-900 text-white flex items-center justify-center shadow-sm">
              <FolderKanban size={19} className="text-teal-400" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight text-zinc-900">{t.boards.title}</h2>
              <p className="text-xs text-zinc-500">
                {t.boards.savedBoardsCount(boards.length)} • {t.boards.subtitleSuffix}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => saveCurrentBoard()}
              disabled={isSavingBoard}
              className="px-3 py-1.5 bg-teal-50 hover:bg-teal-600 hover:text-white text-teal-700 border border-teal-200/80 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
              title={t.boards.saveActiveBoardTooltip(currentBoardTitle)}
            >
              <Save size={14} />
              <span className="hidden sm:inline">
                {isSavingBoard ? t.boards.saving : t.boards.saveActiveBoard}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setBoardsModalOpen(false)}
              className="w-8 h-8 rounded-xl text-zinc-400 hover:text-zinc-800 hover:bg-zinc-200/60 flex items-center justify-center transition-colors cursor-pointer"
              title={t.common.close}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="px-6 py-4 border-b border-zinc-100 flex flex-col gap-3 bg-white">
          <form onSubmit={handleCreateNewBoard} className="flex gap-2">
            <input
              type="text"
              value={newBoardTitle}
              onChange={(e) => setNewBoardTitle(e.target.value)}
              placeholder={t.boards.newBoardPlaceholder}
              className="flex-1 px-3.5 py-2.5 text-sm bg-stone-50/80 focus:bg-white border border-zinc-200 rounded-xl outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 text-zinc-900 placeholder:text-zinc-400 transition-all"
            />
            <button
              type="submit"
              disabled={isCreating}
              className="px-4 py-2.5 bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-400 text-white text-xs font-semibold rounded-xl shadow-sm flex items-center gap-1.5 transition-all shrink-0 cursor-pointer"
            >
              <Plus size={15} className="text-teal-400" />
              <span>{isCreating ? t.boards.opening : t.boards.newBoardButton}</span>
            </button>
          </form>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
            <div className="flex items-center gap-1 bg-stone-100/90 p-1 rounded-xl self-start">
              <button
                type="button"
                onClick={() => setFilterTab('all')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  filterTab === 'all' ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                {t.boards.tabAll(boards.length)}
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('mine')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  filterTab === 'mine' ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                {t.boards.tabMine(boards.length - sharedCount)}
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('shared')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  filterTab === 'shared' ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                {t.boards.tabShared(sharedCount)}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex items-center">
                <ArrowUpDown size={12} className="absolute left-2.5 text-zinc-400 pointer-events-none" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'updated' | 'title' | 'elements')}
                  className="pl-7 pr-2.5 py-1.5 text-xs font-medium bg-stone-50 border border-zinc-200/90 rounded-xl outline-none focus:border-teal-600 focus:bg-white text-zinc-700 cursor-pointer"
                >
                  <option value="updated">{t.boards.sortUpdated}</option>
                  <option value="title">{t.boards.sortTitle}</option>
                  <option value="elements">{t.boards.sortElements}</option>
                </select>
              </div>

              <div className="relative sm:w-52 flex-1 sm:flex-initial">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.boards.searchPlaceholder}
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-stone-50 border border-zinc-200/90 rounded-xl outline-none focus:border-teal-600 focus:bg-white text-zinc-800"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 overflow-y-auto flex-1 bg-stone-50/40">
          {isLoadingBoards ? (
            <div className="py-16 text-center text-sm text-zinc-400">{t.boards.loading}</div>
          ) : filteredBoards.length === 0 ? (
            <div className="py-14 text-center flex flex-col items-center gap-2">
              <div className="w-12 h-12 rounded-2xl bg-stone-100 text-zinc-300 flex items-center justify-center">
                <FolderKanban size={24} />
              </div>
              <p className="text-sm font-semibold text-zinc-700">
                {searchQuery ? t.boards.emptySearch : t.boards.emptyList}
              </p>
              <p className="text-xs text-zinc-400 max-w-xs">
                {t.boards.emptyHint}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredBoards.map((board) => {
                const isCurrent = board.boardId === currentBoardId;
                const isConfirmingDelete = confirmDeleteId === board.boardId;
                const collabCount = board.collaborators?.length || 0;

                return (
                  <div
                    key={board.boardId}
                    className={`group rounded-2xl border overflow-hidden transition-all flex flex-col justify-between bg-white ${
                      isCurrent
                        ? 'border-zinc-900 ring-2 ring-zinc-900/10 shadow-md'
                        : 'border-zinc-200/90 hover:border-zinc-400 hover:shadow-lg'
                    }`}
                  >
                    <div
                      onClick={() => handleSwitchBoard(board.boardId)}
                      className="h-24 relative border-b border-zinc-100 cursor-pointer overflow-hidden p-3 flex flex-col justify-between"
                      style={getBoardPreviewStyle(board)}
                    >
                      <div className="flex items-center justify-between gap-1">
                        {isCurrent ? (
                          <span className="px-2 py-0.5 text-[10px] font-bold bg-zinc-900 text-white rounded-full shadow-xs flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-teal-400" />
                            {t.boards.badgeOpen}
                          </span>
                        ) : (
                          <span />
                        )}

                        {board.isOwner === false && (
                          <span className="px-2 py-0.5 text-[10px] font-bold bg-white/90 backdrop-blur-xs text-teal-800 border border-teal-200 rounded-full shadow-2xs truncate max-w-[120px]">
                            {board.ownerName}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded-lg bg-white/90 backdrop-blur-xs border border-black/5 text-[10px] font-semibold text-zinc-700 flex items-center gap-1 shadow-2xs">
                          <Layers size={10} className="text-teal-600" />
                          {t.boards.elementCount(board.elementCount)}
                        </span>

                        {collabCount > 0 && (
                          <span className="px-2 py-0.5 rounded-lg bg-white/90 backdrop-blur-xs border border-black/5 text-[10px] font-semibold text-zinc-700 flex items-center gap-1 shadow-2xs">
                            <Users size={10} className="text-zinc-500" />
                            +{collabCount}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-3.5 flex flex-col gap-3">
                      <div>
                        <h3 className="text-[13px] font-bold text-zinc-900 truncate" title={board.title}>
                          {board.title}
                        </h3>
                        <p className="text-[11px] text-zinc-400 flex items-center gap-1 mt-1">
                          <Clock size={11} />
                          {formatDate(board.updatedAt)}
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-zinc-100">
                        {isConfirmingDelete ? (
                          <div className="flex items-center justify-between w-full gap-1.5">
                            <span className="text-[11px] font-semibold text-rose-600">
                              {board.isOwner === false ? t.boards.confirmLeave : t.boards.confirmDelete}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={async () => {
                                  await deleteBoard(board.boardId);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold rounded-lg transition-colors cursor-pointer"
                              >
                                {t.common.yes}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 bg-stone-100 hover:bg-stone-200 text-zinc-600 text-[11px] font-medium rounded-lg transition-colors cursor-pointer"
                              >
                                {t.common.cancel}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleSwitchBoard(board.boardId)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                                isCurrent
                                  ? 'bg-teal-50 text-teal-700 border border-teal-200/70'
                                  : 'bg-stone-100 hover:bg-zinc-900 hover:text-white text-zinc-700'
                              }`}
                            >
                              {isCurrent ? (
                                <>
                                  <Check size={12} />
                                  <span>{t.boards.statusActive}</span>
                                </>
                              ) : (
                                <>
                                  <ExternalLink size={12} />
                                  <span>{t.boards.actionOpen}</span>
                                </>
                              )}
                            </button>

                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => handleDuplicateBoard(board.boardId)}
                                disabled={duplicatingId === board.boardId}
                                className="w-7 h-7 rounded-xl text-zinc-400 hover:text-teal-700 hover:bg-teal-50 disabled:opacity-40 flex items-center justify-center transition-colors cursor-pointer"
                                title={
                                  duplicatingId === board.boardId
                                    ? t.boards.duplicating
                                    : t.boards.duplicateTooltip
                                }
                              >
                                <Copy size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(board.boardId)}
                                className="w-7 h-7 rounded-xl text-zinc-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors cursor-pointer"
                                title={board.isOwner === false ? t.boards.leaveTooltip : t.boards.deleteTooltip}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
