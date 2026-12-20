'use client';

import { useBoardStore, BackgroundType, BackgroundSettings } from '@/store/useBoardStore';
import { useTranslation } from '@/store/useLanguageStore';
import { SlidersHorizontal, ChevronDown, Check } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';

const THEME_PRESET_KEYS = [
  { id: 'studioLight' as const, bgColor: '#f8fafc', patternColor: '#cbd5e1' },
  { id: 'pureWhite' as const, bgColor: '#ffffff', patternColor: '#e4e4e7' },
  { id: 'warmPaper' as const, bgColor: '#faf6ee', patternColor: '#e2d7c1' },
  { id: 'sage' as const, bgColor: '#f2f7f4', patternColor: '#c7ddd0' },
  { id: 'architecturalDark' as const, bgColor: '#18181b', patternColor: '#2e2e34' },
  { id: 'midnightNavy' as const, bgColor: '#0f172a', patternColor: '#1e293b' },
];

interface BackgroundPanelProps {
  emitBoardMetaUpdated?: (meta: { background?: Partial<BackgroundSettings> }) => void;
  embedded?: boolean;
}

export default function BackgroundPanel({ emitBoardMetaUpdated, embedded = false }: BackgroundPanelProps) {
  const background = useBoardStore((s) => s.background);
  const setBackground = useBoardStore((s) => s.setBackground);
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const handleUpdateBackground = (newBg: Partial<BackgroundSettings>) => {
    setBackground(newBg);
    const merged = { ...useBoardStore.getState().background, ...newBg };
    if (emitBoardMetaUpdated) {
      emitBoardMetaUpdated({ background: merged });
    }
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const bgTypes: { id: BackgroundType; label: string; preview: React.ReactNode }[] = [
    {
      id: 'plain',
      label: t.background.patterns.plain,
      preview: <div className="w-5 h-5 rounded-md border border-zinc-300/80 bg-white" />,
    },
    {
      id: 'grid',
      label: t.background.patterns.grid,
      preview: (
        <div
          className="w-5 h-5 rounded-md border border-zinc-300/80 bg-white"
          style={{
            backgroundImage:
              'linear-gradient(to right, #cbd5e1 1px, transparent 1px), linear-gradient(to bottom, #cbd5e1 1px, transparent 1px)',
            backgroundSize: '6px 6px',
          }}
        />
      ),
    },
    {
      id: 'dots',
      label: t.background.patterns.dots,
      preview: (
        <div
          className="w-5 h-5 rounded-md border border-zinc-300/80 bg-white"
          style={{
            backgroundImage: 'radial-gradient(#94a3b8 1px, transparent 1px)',
            backgroundSize: '5px 5px',
          }}
        />
      ),
    },
    {
      id: 'lines',
      label: t.background.patterns.lines,
      preview: (
        <div
          className="w-5 h-5 rounded-md border border-zinc-300/80 bg-white"
          style={{
            backgroundImage: 'linear-gradient(to bottom, #cbd5e1 1px, transparent 1px)',
            backgroundSize: '100% 5px',
          }}
        />
      ),
    },
  ];

  return (
    <div
      ref={panelRef}
      className={embedded ? 'relative select-none' : 'absolute right-4 top-4 z-50 select-none'}
    >
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={
          embedded
            ? `px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer border ${
                isOpen
                  ? 'bg-zinc-900 text-white border-zinc-900 shadow-xs'
                  : 'bg-stone-100/80 hover:bg-stone-200/70 text-zinc-700 border-transparent'
              }`
            : `studio-panel px-3.5 py-2 rounded-2xl transition-all flex items-center gap-2 text-xs font-semibold cursor-pointer ${
                isOpen ? 'ring-2 ring-zinc-900/15 text-zinc-950' : 'text-zinc-700 hover:text-zinc-950'
              }`
        }
        title={t.background.buttonTooltip}
      >
        <span
          className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0 shadow-2xs"
          style={{ backgroundColor: background.bgColor }}
        />
        <SlidersHorizontal size={13} className="hidden sm:block opacity-75" />
        <span className="hidden md:inline">{t.background.buttonLabel}</span>
        <ChevronDown
          size={12}
          className={`transition-transform duration-200 opacity-70 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-2.5 studio-popover p-4 rounded-2xl w-72 flex flex-col gap-4 z-[60] animate-in fade-in slide-in-from-top-2 duration-150">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                {t.background.studioThemes}
              </label>
              <span className="text-[10px] font-mono text-zinc-400">{background.bgColor}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {THEME_PRESET_KEYS.map((preset) => {
                const isActive =
                  background.bgColor.toLowerCase() === preset.bgColor &&
                  background.patternColor.toLowerCase() === preset.patternColor;
                const presetLabel = t.background.themes[preset.id];
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      handleUpdateBackground({
                        bgColor: preset.bgColor,
                        patternColor: preset.patternColor,
                      })
                    }
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                      isActive
                        ? 'border-zinc-900 bg-zinc-900 text-white shadow-xs'
                        : 'border-zinc-200/90 text-zinc-700 hover:border-zinc-300 hover:bg-stone-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-4 h-4 rounded-md border border-black/15 shrink-0 shadow-2xs"
                        style={{ backgroundColor: preset.bgColor }}
                      />
                      <span className="truncate text-[11px]">{presetLabel}</span>
                    </div>
                    {isActive && <Check size={12} className="shrink-0 text-teal-400" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="w-full h-px bg-zinc-100" />

          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
              {t.background.guidePattern}
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {bgTypes.map((type) => {
                const isActive = background.type === type.id;
                return (
                  <button
                    key={type.id}
                    type="button"
                    onClick={() => handleUpdateBackground({ type: type.id })}
                    className={`py-2 px-1.5 rounded-xl border transition-all flex flex-col items-center gap-1.5 cursor-pointer ${
                      isActive
                        ? 'border-zinc-900 bg-zinc-900 text-white shadow-xs'
                        : 'border-zinc-200/90 text-zinc-600 hover:border-zinc-300 hover:bg-stone-50'
                    }`}
                  >
                    {type.preview}
                    <span className="text-[10px] font-semibold">{type.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="w-full h-px bg-zinc-100" />

          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                {t.background.bgColor}
              </span>
              <label className="flex items-center gap-2 cursor-pointer p-1.5 rounded-xl border border-zinc-200 hover:border-zinc-300 bg-stone-50/70 transition-colors">
                <div className="relative w-6 h-6 rounded-lg p-0.5 bg-gradient-to-tr from-rose-500 via-amber-400 to-teal-500 shrink-0">
                  <input
                    type="color"
                    value={background.bgColor}
                    onChange={(e) => handleUpdateBackground({ bgColor: e.target.value })}
                    className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                  />
                  <div
                    className="w-full h-full rounded-[5px] border border-white"
                    style={{ backgroundColor: background.bgColor }}
                  />
                </div>
                <span className="text-[10px] font-mono font-medium text-zinc-600 uppercase truncate">
                  {background.bgColor}
                </span>
              </label>
            </div>

            {background.type !== 'plain' && (
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                  {t.background.patternColor}
                </span>
                <label className="flex items-center gap-2 cursor-pointer p-1.5 rounded-xl border border-zinc-200 hover:border-zinc-300 bg-stone-50/70 transition-colors">
                  <div className="relative w-6 h-6 rounded-lg p-0.5 bg-gradient-to-tr from-rose-500 via-amber-400 to-teal-500 shrink-0">
                    <input
                      type="color"
                      value={background.patternColor}
                      onChange={(e) => handleUpdateBackground({ patternColor: e.target.value })}
                      className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                    />
                    <div
                      className="w-full h-full rounded-[5px] border border-white"
                      style={{ backgroundColor: background.patternColor }}
                    />
                  </div>
                  <span className="text-[10px] font-mono font-medium text-zinc-600 uppercase truncate">
                    {background.patternColor}
                  </span>
                </label>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
