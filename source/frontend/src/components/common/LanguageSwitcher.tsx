'use client';

import { useState, useRef, useEffect } from 'react';
import { Globe, ChevronDown, Check } from 'lucide-react';
import { SUPPORTED_LOCALES } from '@/i18n';
import { useTranslation } from '@/store/useLanguageStore';

interface LanguageSwitcherProps {
  align?: 'left' | 'right';
  compact?: boolean;
}

export default function LanguageSwitcher({
  align = 'right',
  compact = false,
}: LanguageSwitcherProps) {
  const { locale, setLocale, t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeOption =
    SUPPORTED_LOCALES.find((opt) => opt.code === locale) || SUPPORTED_LOCALES[0];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative select-none shrink-0">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={
          compact
            ? `h-8 px-2.5 rounded-xl text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer border ${
                isOpen
                  ? 'bg-zinc-900 text-white border-zinc-900 shadow-xs'
                  : 'bg-white/85 hover:bg-white text-zinc-600 hover:text-zinc-900 border-zinc-200/80'
              }`
            : `px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer border ${
                isOpen
                  ? 'bg-zinc-900 text-white border-zinc-900 shadow-xs'
                  : 'bg-stone-100/80 hover:bg-stone-200/70 text-zinc-700 border-transparent'
              }`
        }
        title={t.common.selectLanguage}
        aria-label={t.common.selectLanguage}
        aria-expanded={isOpen}
      >
        <Globe size={compact ? 13 : 13} className="opacity-80 shrink-0" />
        <span className="font-mono tracking-tight">{activeOption.shortLabel}</span>
        <ChevronDown
          size={11}
          className={`transition-transform duration-200 opacity-70 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {isOpen && (
        <div
          className={`absolute top-full mt-2 studio-popover p-1.5 rounded-2xl w-36 flex flex-col gap-0.5 z-[70] animate-in fade-in slide-in-from-top-1 duration-150 ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          <span className="px-2.5 pt-1 pb-1.5 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
            {t.common.languageLabel}
          </span>
          {SUPPORTED_LOCALES.map((opt) => {
            const isActive = opt.code === locale;
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => {
                  setLocale(opt.code);
                  setIsOpen(false);
                }}
                className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-zinc-900 text-white shadow-xs'
                    : 'text-zinc-700 hover:bg-stone-100 hover:text-zinc-950'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md ${
                      isActive ? 'bg-white/15 text-teal-300' : 'bg-stone-100 text-zinc-500'
                    }`}
                  >
                    {opt.shortLabel}
                  </span>
                  <span>{opt.nativeName}</span>
                </div>
                {isActive && <Check size={12} className="text-teal-400 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
