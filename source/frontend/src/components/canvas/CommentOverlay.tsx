'use client';

import { useState, useRef, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { BoardComment, CommentReply, useBoardStore } from '@/store/useBoardStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useTranslation } from '@/store/useLanguageStore';
import { Check, CheckCircle2, RotateCcw, Send, Trash2, X } from 'lucide-react';

const AVATAR_COLORS = [
  '#2563eb', '#dc2626', '#d97706', '#059669', '#7c3aed', '#db2777', '#0891b2', '#4f46e5',
];

function pickColor(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

interface CommentOverlayProps {
  scale: number;
  stagePos: { x: number; y: number };
  draftPosition: { x: number; y: number } | null;
  onCloseDraft: () => void;
  activeCommentId: string | null;
  onSelectComment: (id: string | null) => void;
  emitCommentAdded: (comment: BoardComment) => void;
  emitCommentReplied: (commentId: string, reply: CommentReply) => void;
  emitCommentResolved: (commentId: string, resolved: boolean) => void;
  emitCommentDeleted: (commentId: string) => void;
}

export default function CommentOverlay({
  scale,
  stagePos,
  draftPosition,
  onCloseDraft,
  activeCommentId,
  onSelectComment,
  emitCommentAdded,
  emitCommentReplied,
  emitCommentResolved,
  emitCommentDeleted,
}: CommentOverlayProps) {
  const comments = useBoardStore((state) => state.comments);
  const boardRole = useBoardStore((state) => state.boardRole);
  const addComment = useBoardStore((state) => state.addComment);
  const addCommentReply = useBoardStore((state) => state.addCommentReply);
  const toggleCommentResolved = useBoardStore((state) => state.toggleCommentResolved);
  const deleteComment = useBoardStore((state) => state.deleteComment);
  const user = useAuthStore((state) => state.user);
  const { t, locale } = useTranslation();

  const [draftText, setDraftText] = useState('');
  const [replyText, setReplyText] = useState('');
  const draftInputRef = useRef<HTMLTextAreaElement>(null);
  const replyInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (draftPosition) {
      const timer = setTimeout(() => {
        setDraftText('');
        draftInputRef.current?.focus();
      }, 20);
      return () => clearTimeout(timer);
    }
  }, [draftPosition]);

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString(locale === 'en' ? 'en-US' : 'tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  const displayAuthorName = (name: string) => {
    if (!name || name === 'Misafir' || name === 'Guest') return t.common.guest;
    return name;
  };

  const handleSubmitDraft = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!draftPosition || !draftText.trim()) return;

    const authorName = user?.username || t.common.guest;
    const newComment: BoardComment = {
      id: uuidv4(),
      x: draftPosition.x,
      y: draftPosition.y,
      authorId: user?.id || null,
      authorName,
      authorColor: pickColor(user?.username || authorName),
      text: draftText.trim(),
      resolved: false,
      createdAt: new Date().toISOString(),
      replies: [],
    };

    addComment(newComment);
    emitCommentAdded(newComment);
    setDraftText('');
    onCloseDraft();
    onSelectComment(newComment.id);
  };

  const handleSubmitReply = (e: React.FormEvent, commentId: string) => {
    e.preventDefault();
    if (!replyText.trim()) return;

    const authorName = user?.username || t.common.guest;
    const reply: CommentReply = {
      id: uuidv4(),
      authorId: user?.id || null,
      authorName,
      authorColor: pickColor(user?.username || authorName),
      text: replyText.trim(),
      createdAt: new Date().toISOString(),
    };

    addCommentReply(commentId, reply);
    emitCommentReplied(commentId, reply);
    setReplyText('');
  };

  const clampPopoverPos = (screenX: number, screenY: number, popW = 300, popH = 260) => {
    if (typeof window === 'undefined') return { left: screenX + 18, top: screenY - 12 };
    const pad = 16;
    let left = screenX + 20;
    if (left + popW > window.innerWidth - pad) {
      left = Math.max(pad, screenX - popW - 20);
    }
    let top = screenY - 16;
    if (top + popH > window.innerHeight - pad) {
      top = Math.max(76, window.innerHeight - popH - pad);
    }
    top = Math.max(76, top);
    return { left, top };
  };

  const activeComment = activeCommentId
    ? comments.find((c) => c.id === activeCommentId) || null
    : null;

  return (
    <div className="fixed inset-0 pointer-events-none z-30 overflow-hidden">
      {comments.map((comment) => {
        const screenX = comment.x * scale + stagePos.x;
        const screenY = comment.y * scale + stagePos.y;
        const isActive = activeCommentId === comment.id;
        const author = displayAuthorName(comment.authorName);
        const replyCount = comment.replies?.length || 0;

        return (
          <button
            key={comment.id}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCloseDraft();
              onSelectComment(isActive ? null : comment.id);
              setReplyText('');
            }}
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              left: `${screenX}px`,
              top: `${screenY}px`,
              transform: 'translate(-12%, -92%)',
            }}
            className={`absolute pointer-events-auto group flex items-center gap-1 transition-all cursor-pointer ${
              comment.resolved && !isActive ? 'opacity-60 hover:opacity-100' : ''
            }`}
            title={`${author}: ${comment.text}`}
          >
            <span
              className={`w-8 h-8 rounded-full rounded-bl-sm border-2 border-white text-white text-xs font-bold flex items-center justify-center shadow-lg transition-transform ${
                isActive ? 'scale-115 ring-2 ring-zinc-900' : 'group-hover:scale-110'
              }`}
              style={{
                backgroundColor: comment.resolved ? '#10b981' : comment.authorColor || '#0d9488',
              }}
            >
              {comment.resolved ? <Check size={14} strokeWidth={2.75} /> : author.slice(0, 1).toUpperCase()}
            </span>
            {replyCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-zinc-900 text-white text-[10px] font-bold shadow-sm -ml-2 -mt-5 border border-white">
                {replyCount}
              </span>
            )}
          </button>
        );
      })}

      {draftPosition && (() => {
        const sx = draftPosition.x * scale + stagePos.x;
        const sy = draftPosition.y * scale + stagePos.y;
        const pos = clampPopoverPos(sx, sy, 288, 160);

        return (
          <>
            <div
              style={{
                left: `${sx}px`,
                top: `${sy}px`,
                transform: 'translate(-12%, -92%)',
              }}
              className="absolute w-8 h-8 rounded-full rounded-bl-sm border-2 border-white bg-teal-600 text-white text-xs font-bold flex items-center justify-center shadow-lg ring-2 ring-teal-500/40"
            >
              {(user?.username || t.common.guest).slice(0, 1).toUpperCase()}
            </div>

            <form
              onSubmit={handleSubmitDraft}
              onMouseDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Escape') {
                  setDraftText('');
                  onCloseDraft();
                }
              }}
              style={{ left: `${pos.left}px`, top: `${pos.top}px` }}
              className="absolute pointer-events-auto w-72 studio-popover rounded-2xl p-3 shadow-2xl animate-in fade-in zoom-in-95 duration-150"
            >
              <textarea
                ref={draftInputRef}
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmitDraft();
                  } else if (e.key === 'Escape') {
                    setDraftText('');
                    onCloseDraft();
                  }
                }}
                rows={2}
                placeholder={t.comments.newCommentPlaceholder}
                className="w-full resize-none text-xs text-zinc-800 placeholder:text-zinc-400 bg-stone-50/80 border border-zinc-200 rounded-xl px-3 py-2 outline-none focus:border-teal-600 focus:bg-white"
              />
              <div className="flex items-center justify-end gap-1.5 mt-2">
                <button
                  type="button"
                  onClick={() => {
                    setDraftText('');
                    onCloseDraft();
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-500 hover:bg-stone-100 cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={!draftText.trim()}
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-300 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Send size={12} />
                  <span>{t.comments.postButton}</span>
                </button>
              </div>
            </form>
          </>
        );
      })()}

      {activeComment && (() => {
        const sx = activeComment.x * scale + stagePos.x;
        const sy = activeComment.y * scale + stagePos.y;
        const pos = clampPopoverPos(sx, sy, 310, 300);
        const canManageComment =
          boardRole === 'owner' ||
          boardRole === 'editor' ||
          Boolean(user?.id && activeComment.authorId === user.id);

        return (
          <div
            onMouseDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Escape') onSelectComment(null);
            }}
            style={{ left: `${pos.left}px`, top: `${pos.top}px` }}
            className="absolute pointer-events-auto w-[310px] studio-popover rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="px-3.5 py-2.5 border-b border-zinc-100 bg-stone-50/70 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-6 h-6 rounded-lg text-white text-[11px] font-bold flex items-center justify-center uppercase shrink-0"
                  style={{ backgroundColor: activeComment.authorColor || '#0d9488' }}
                >
                  {displayAuthorName(activeComment.authorName).slice(0, 1)}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-zinc-900 truncate">
                    {displayAuthorName(activeComment.authorName)}
                  </p>
                  <p className="text-[10px] text-zinc-400">{formatTime(activeComment.createdAt)}</p>
                </div>
                {activeComment.resolved && (
                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold shrink-0">
                    {t.comments.resolvedBadge}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                {canManageComment && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = !activeComment.resolved;
                      toggleCommentResolved(activeComment.id, next);
                      emitCommentResolved(activeComment.id, next);
                    }}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                      activeComment.resolved
                        ? 'text-emerald-600 hover:bg-emerald-50'
                        : 'text-zinc-500 hover:text-emerald-600 hover:bg-emerald-50'
                    }`}
                    title={activeComment.resolved ? t.comments.reopenTooltip : t.comments.resolveTooltip}
                  >
                    {activeComment.resolved ? <RotateCcw size={14} /> : <CheckCircle2 size={14} />}
                  </button>
                )}
                {canManageComment && (
                  <button
                    type="button"
                    onClick={() => {
                      deleteComment(activeComment.id);
                      emitCommentDeleted(activeComment.id);
                      onSelectComment(null);
                    }}
                    className="w-7 h-7 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors cursor-pointer"
                    title={t.comments.deleteTooltip}
                  >
                    <Trash2 size={13} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onSelectComment(null)}
                  className="w-7 h-7 rounded-lg text-zinc-400 hover:text-zinc-800 hover:bg-stone-200/60 flex items-center justify-center transition-colors cursor-pointer"
                  title={t.common.close}
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            <div className="px-3.5 py-3 text-xs text-zinc-800 leading-relaxed whitespace-pre-wrap break-words border-b border-zinc-100">
              {activeComment.text}
            </div>

            {activeComment.replies && activeComment.replies.length > 0 && (
              <div className="max-h-40 overflow-y-auto px-3.5 py-2.5 space-y-2.5 bg-stone-50/40 border-b border-zinc-100">
                {activeComment.replies.map((reply) => (
                  <div key={reply.id} className="flex items-start gap-2">
                    <span
                      className="w-5 h-5 rounded-md text-white text-[10px] font-bold flex items-center justify-center uppercase shrink-0 mt-0.5"
                      style={{ backgroundColor: reply.authorColor || '#0d9488' }}
                    >
                      {displayAuthorName(reply.authorName).slice(0, 1)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-[11px] font-bold text-zinc-800 truncate">
                          {displayAuthorName(reply.authorName)}
                        </span>
                        <span className="text-[9px] text-zinc-400 shrink-0">
                          {formatTime(reply.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-700 whitespace-pre-wrap break-words mt-0.5">
                        {reply.text}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => handleSubmitReply(e, activeComment.id)}
              className="p-2.5 flex items-center gap-1.5 bg-white"
            >
              <input
                ref={replyInputRef}
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={t.comments.replyPlaceholder}
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-stone-50 focus:bg-white border border-zinc-200 rounded-xl outline-none focus:border-teal-600 text-zinc-800 placeholder:text-zinc-400"
              />
              <button
                type="submit"
                disabled={!replyText.trim()}
                className="w-8 h-8 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-200 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                title={t.comments.replyButton}
              >
                <Send size={13} />
              </button>
            </form>
          </div>
        );
      })()}
    </div>
  );
}
