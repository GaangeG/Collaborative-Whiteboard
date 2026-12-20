'use client';

import { useState, useRef, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { ChatMessage, useBoardStore } from '@/store/useBoardStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useTranslation } from '@/store/useLanguageStore';
import { MessageCircle, Send, X } from 'lucide-react';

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

interface ChatDrawerProps {
  emitChatMessage: (message: ChatMessage) => void;
}

export default function ChatDrawer({ emitChatMessage }: ChatDrawerProps) {
  const isChatOpen = useBoardStore((state) => state.isChatOpen);
  const setChatOpen = useBoardStore((state) => state.setChatOpen);
  const chatMessages = useBoardStore((state) => state.chatMessages);
  const addChatMessage = useBoardStore((state) => state.addChatMessage);
  const roomUsers = useBoardStore((state) => state.roomUsers);
  const user = useAuthStore((state) => state.user);
  const { t, locale } = useTranslation();

  const [inputText, setInputText] = useState('');
  const listEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isChatOpen) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isChatOpen, chatMessages.length]);

  if (!isChatOpen) return null;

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

  const displayAuthor = (name: string) => {
    if (!name || name === 'Misafir' || name === 'Guest') return t.common.guest;
    return name;
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) return;

    const authorName = user?.username || t.common.guest;
    const message: ChatMessage = {
      id: uuidv4(),
      authorId: user?.id || null,
      authorName,
      authorColor: pickColor(user?.username || authorName),
      text: trimmed,
      createdAt: new Date().toISOString(),
    };

    addChatMessage(message);
    emitChatMessage(message);
    setInputText('');
  };

  return (
    <aside
      onMouseDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') setChatOpen(false);
      }}
      className="fixed right-4 top-20 bottom-20 w-80 sm:w-[340px] z-50 studio-panel rounded-3xl flex flex-col overflow-hidden shadow-2xl animate-in slide-in-from-right-4 fade-in duration-150"
    >
      <div className="px-4 py-3 border-b border-zinc-200/80 bg-stone-50/80 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-zinc-900 text-teal-400 flex items-center justify-center shrink-0">
            <MessageCircle size={16} />
          </span>
          <div className="min-w-0">
            <h2 className="text-xs font-bold text-zinc-900 tracking-tight truncate">
              {t.chat.title}
            </h2>
            <p className="text-[10px] font-medium text-teal-700 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
              <span>{t.chat.onlineBadge(Math.max(1, roomUsers.length))}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setChatOpen(false)}
          className="w-7 h-7 rounded-xl text-zinc-400 hover:text-zinc-800 hover:bg-stone-200/70 flex items-center justify-center transition-colors cursor-pointer"
          title={t.common.close}
        >
          <X size={15} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3 bg-white/60">
        {chatMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 py-8">
            <div className="w-11 h-11 rounded-2xl bg-stone-100 text-zinc-400 flex items-center justify-center mb-2.5">
              <MessageCircle size={20} />
            </div>
            <p className="text-xs font-bold text-zinc-700">{t.chat.emptyTitle}</p>
            <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">{t.chat.emptyHint}</p>
          </div>
        ) : (
          chatMessages.map((msg) => {
            const isMine = Boolean(
              (user?.id && msg.authorId && msg.authorId === user.id) ||
                (!user?.id && !msg.authorId && msg.authorName === t.common.guest)
            );
            const author = displayAuthor(msg.authorName);

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div className={`flex items-center gap-1.5 mb-1 ${isMine ? 'flex-row-reverse' : ''}`}>
                  <span
                    className="w-4 h-4 rounded-md text-white text-[9px] font-bold flex items-center justify-center uppercase"
                    style={{ backgroundColor: msg.authorColor || '#0d9488' }}
                  >
                    {author.slice(0, 1)}
                  </span>
                  <span className="text-[10px] font-semibold text-zinc-600">{author}</span>
                  <span className="text-[9px] text-zinc-400">{formatTime(msg.createdAt)}</span>
                </div>
                <div
                  className={`max-w-[85%] px-3 py-2 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap break-words shadow-2xs ${
                    isMine
                      ? 'bg-zinc-900 text-white rounded-tr-sm'
                      : 'bg-stone-100 text-zinc-800 border border-zinc-200/70 rounded-tl-sm'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            );
          })
        )}
        <div ref={listEndRef} />
      </div>

      <form
        onSubmit={handleSend}
        className="p-3 border-t border-zinc-200/80 bg-white/90 flex items-center gap-2"
      >
        <input
          ref={inputRef}
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={t.chat.placeholder}
          className="flex-1 min-w-0 px-3 py-2 text-xs bg-stone-50 focus:bg-white border border-zinc-200 rounded-xl outline-none focus:border-teal-600 text-zinc-800 placeholder:text-zinc-400"
        />
        <button
          type="submit"
          disabled={!inputText.trim()}
          className="w-9 h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-200 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          title={t.chat.sendTooltip}
        >
          <Send size={14} />
        </button>
      </form>
    </aside>
  );
}
