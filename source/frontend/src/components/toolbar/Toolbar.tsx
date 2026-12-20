'use client';

import { useBoardStore, BoardElement, ToolType } from '@/store/useBoardStore';
import { useTranslation } from '@/store/useLanguageStore';
import {
  MousePointer2, Pencil, Square, Circle, Type, Eraser,
  Triangle, Diamond, Minus, ArrowUpRight, Highlighter,
  Star, Hexagon, Pentagon, Octagon, Heart, Plus, MessageSquare,
  ArrowBigRight, MoveHorizontal, RectangleHorizontal,
  Paintbrush, StickyNote, Undo2, Redo2, Trash2, TriangleRight, Check, X, ImagePlus, MessageSquarePlus, LayoutTemplate
} from 'lucide-react';
import { useState, useRef, useEffect } from 'react';

const COLORS = [
  '#18181b', '#52525b', '#a1a1aa', '#ffffff',
  '#ef4444', '#f97316', '#f59e0b', '#eab308',
  '#84cc16', '#22c55e', '#10b981', '#0d9488',
  '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1',
  '#8b5cf6', '#a855f7', '#d946ef', '#ec4899'
];

const FILL_PRESETS = [
  'transparent',
  '#ffffff', '#fef08a', '#fbcfe8', '#bae6fd',
  '#bbf7d0', '#fed7aa', '#e9d5ff', '#fecaca', '#18181b'
];

const WIDTHS = [2, 4, 6, 8, 12, 16];

const SHAPE_TOOLS: ToolType[] = [
  'rectangle', 'rounded_rectangle', 'circle', 'triangle', 'right_triangle',
  'rhombus', 'parallelogram', 'trapezoid', 'pentagon', 'hexagon',
  'octagon', 'star', 'heart', 'cross', 'speech_bubble',
  'arrow_block', 'line', 'arrow', 'arrow_double'
];

const LaserIcon = ({ size = 19 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 20 14 10" />
    <circle cx="17" cy="7" r="2.2" fill="currentColor" />
    <path d="M17 2v1.5" />
    <path d="M22 7h-1.5" />
    <path d="M20.5 3.5 19.4 4.6" />
    <path d="M20.5 10.5 19.4 9.4" />
    <path d="M13.5 3.5 14.6 4.6" />
  </svg>
);

const ParallelogramIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="6 4 21 4 18 20 3 20" />
  </svg>
);

const TrapezoidIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="6 4 18 4 22 20 2 20" />
  </svg>
);

interface ToolbarProps {
  emitClearBoard?: () => void;
  emitSyncBoard?: (elements: BoardElement[]) => void;
  isConnected?: boolean;
}

export default function Toolbar({ emitClearBoard, emitSyncBoard, isConnected = true }: ToolbarProps) {
  const boardRole = useBoardStore((s) => s.boardRole);
  const activeTool = useBoardStore((s) => s.activeTool);
  const setActiveTool = useBoardStore((s) => s.setActiveTool);
  const strokeColor = useBoardStore((s) => s.strokeColor);
  const setStrokeColor = useBoardStore((s) => s.setStrokeColor);
  const fillColor = useBoardStore((s) => s.fillColor);
  const setFillColor = useBoardStore((s) => s.setFillColor);
  const strokeWidth = useBoardStore((s) => s.strokeWidth);
  const setStrokeWidth = useBoardStore((s) => s.setStrokeWidth);
  const past = useBoardStore((s) => s.past);
  const future = useBoardStore((s) => s.future);
  const undo = useBoardStore((s) => s.undo);
  const redo = useBoardStore((s) => s.redo);
  const elements = useBoardStore((s) => s.elements);
  const setElements = useBoardStore((s) => s.setElements);
  const setSelectedElementIds = useBoardStore((s) => s.setSelectedElementIds);
  const saveHistory = useBoardStore((s) => s.saveHistory);
  const setTemplatesModalOpen = useBoardStore((s) => s.setTemplatesModalOpen);
  const { t } = useTranslation();
  const isReadOnly = boardRole === 'viewer';

  const [openFlyout, setOpenFlyout] = useState<'pen' | 'shapes' | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const toolbarRef = useRef<HTMLDivElement>(null);

  const visibleElementCount = elements.filter((el) => el.type !== 'eraser').length;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setOpenFlyout(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isPenGroupActive = ['pen', 'highlighter', 'eraser', 'marker'].includes(activeTool);
  const isShapesGroupActive = SHAPE_TOOLS.includes(activeTool);

  const PenIcon =
    activeTool === 'highlighter' ? Highlighter :
    activeTool === 'marker' ? Paintbrush :
    activeTool === 'eraser' ? Eraser : Pencil;

  const renderActiveShapeIcon = () => {
    switch (activeTool) {
      case 'rounded_rectangle': return <RectangleHorizontal size={19} />;
      case 'circle': return <Circle size={19} />;
      case 'triangle': return <Triangle size={19} />;
      case 'right_triangle': return <TriangleRight size={19} />;
      case 'rhombus': return <Diamond size={19} />;
      case 'parallelogram': return <ParallelogramIcon size={19} />;
      case 'trapezoid': return <TrapezoidIcon size={19} />;
      case 'line': return <Minus size={19} />;
      case 'arrow': return <ArrowUpRight size={19} />;
      case 'arrow_double': return <MoveHorizontal size={19} />;
      case 'arrow_block': return <ArrowBigRight size={19} />;
      case 'star': return <Star size={19} />;
      case 'hexagon': return <Hexagon size={19} />;
      case 'pentagon': return <Pentagon size={19} />;
      case 'octagon': return <Octagon size={19} />;
      case 'heart': return <Heart size={19} />;
      case 'cross': return <Plus size={19} />;
      case 'speech_bubble': return <MessageSquare size={19} />;
      default: return <Square size={19} />;
    }
  };

  const basicShapes: { id: ToolType; label: string; icon: React.ReactNode }[] = [
    { id: 'rectangle', label: t.toolbar.shapes.rectangle, icon: <Square size={17} /> },
    { id: 'rounded_rectangle', label: t.toolbar.shapes.rounded_rectangle, icon: <RectangleHorizontal size={17} /> },
    { id: 'circle', label: t.toolbar.shapes.circle, icon: <Circle size={17} /> },
    { id: 'triangle', label: t.toolbar.shapes.triangle, icon: <Triangle size={17} /> },
    { id: 'right_triangle', label: t.toolbar.shapes.right_triangle, icon: <TriangleRight size={17} /> },
    { id: 'rhombus', label: t.toolbar.shapes.rhombus, icon: <Diamond size={17} /> },
  ];

  const specialShapes: { id: ToolType; label: string; icon: React.ReactNode }[] = [
    { id: 'parallelogram', label: t.toolbar.shapes.parallelogram, icon: <ParallelogramIcon size={17} /> },
    { id: 'trapezoid', label: t.toolbar.shapes.trapezoid, icon: <TrapezoidIcon size={17} /> },
    { id: 'pentagon', label: t.toolbar.shapes.pentagon, icon: <Pentagon size={17} /> },
    { id: 'hexagon', label: t.toolbar.shapes.hexagon, icon: <Hexagon size={17} /> },
    { id: 'octagon', label: t.toolbar.shapes.octagon, icon: <Octagon size={17} /> },
    { id: 'star', label: t.toolbar.shapes.star, icon: <Star size={17} /> },
    { id: 'heart', label: t.toolbar.shapes.heart, icon: <Heart size={17} /> },
    { id: 'cross', label: t.toolbar.shapes.cross, icon: <Plus size={17} /> },
    { id: 'speech_bubble', label: t.toolbar.shapes.speech_bubble, icon: <MessageSquare size={17} /> },
    { id: 'arrow_block', label: t.toolbar.shapes.arrow_block, icon: <ArrowBigRight size={17} /> },
  ];

  const connectorShapes: { id: ToolType; label: string; shortLabel: string; icon: React.ReactNode }[] = [
    { id: 'line', label: t.toolbar.shapes.line, shortLabel: t.toolbar.shapes.lineShort, icon: <Minus size={17} /> },
    { id: 'arrow', label: t.toolbar.shapes.arrow, shortLabel: t.toolbar.shapes.arrowShort, icon: <ArrowUpRight size={17} /> },
    { id: 'arrow_double', label: t.toolbar.shapes.arrow_double, shortLabel: t.toolbar.shapes.arrowDoubleShort, icon: <MoveHorizontal size={17} /> },
  ];

  const penTools: { id: ToolType; label: string; icon: React.ReactNode }[] = [
    { id: 'pen', label: t.toolbar.penTools.pen, icon: <Pencil size={16} /> },
    { id: 'marker', label: t.toolbar.penTools.marker, icon: <Paintbrush size={16} /> },
    { id: 'highlighter', label: t.toolbar.penTools.highlighter, icon: <Highlighter size={16} /> },
    { id: 'eraser', label: t.toolbar.penTools.eraser, icon: <Eraser size={16} /> },
  ];

  if (isReadOnly) {
    return (
      <div className="absolute bottom-5 left-5 z-40 studio-panel px-2.5 py-1.5 rounded-2xl flex items-center gap-1">
        <div
          className="flex items-center gap-1.5 px-1.5 text-[11px] font-medium text-zinc-500"
          title={isConnected ? t.toolbar.syncActiveTooltip : t.toolbar.syncWaitingTooltip}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              isConnected ? 'bg-teal-500 shadow-[0_0_8px_rgba(20,184,166,0.6)]' : 'bg-amber-400'
            }`}
          />
          <span className="font-mono font-semibold text-zinc-700">{visibleElementCount}</span>
          <span className="text-zinc-400">{t.toolbar.itemUnit}</span>
        </div>
      </div>
    );
  }

  return (
    <>
      <aside
        ref={toolbarRef}
        className="absolute left-4 top-1/2 -translate-y-1/2 studio-panel p-1.5 rounded-2xl flex flex-col gap-1 z-50"
      >
        <button
          type="button"
          onClick={() => { setActiveTool('select'); setOpenFlyout(null); }}
          className={`group relative w-11 h-11 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
            activeTool === 'select'
              ? 'bg-zinc-900 text-white shadow-md'
              : 'text-zinc-600 hover:bg-stone-100 hover:text-zinc-950'
          }`}
          title={t.toolbar.selectTooltip}
        >
          <MousePointer2 size={19} />
          <span className={`absolute bottom-1 right-1 text-[8px] font-mono font-bold ${
            activeTool === 'select' ? 'text-zinc-400' : 'text-zinc-400/70'
          }`}>
            V
          </span>
        </button>

        <div className="w-7 h-px bg-zinc-200/80 mx-auto my-0.5" />

        <button
          type="button"
          onClick={() => { setActiveTool('sticky'); setOpenFlyout(null); }}
          className={`group relative w-11 h-11 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
            activeTool === 'sticky'
              ? 'bg-amber-500 text-white shadow-md shadow-amber-500/25'
              : 'text-zinc-600 hover:bg-amber-50 hover:text-amber-700'
          }`}
          title={t.toolbar.stickyTooltip}
        >
          <StickyNote size={19} />
          <span className={`absolute bottom-1 right-1 text-[8px] font-mono font-bold ${
            activeTool === 'sticky' ? 'text-amber-100' : 'text-zinc-400/70'
          }`}>
            N
          </span>
        </button>

        <button
          type="button"
          onClick={() => { setActiveTool('text'); setOpenFlyout(null); }}
          className={`group relative w-11 h-11 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
            activeTool === 'text'
              ? 'bg-zinc-900 text-white shadow-md'
              : 'text-zinc-600 hover:bg-stone-100 hover:text-zinc-950'
          }`}
          title={t.toolbar.textTooltip}
        >
          <Type size={19} />
          <span className={`absolute bottom-1 right-1 text-[8px] font-mono font-bold ${
            activeTool === 'text' ? 'text-zinc-400' : 'text-zinc-400/70'
          }`}>
            T
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setOpenFlyout(null);
            const input = document.getElementById('atelier-image-upload-input') as HTMLInputElement | null;
            input?.click();
          }}
          className="group relative w-11 h-11 rounded-xl flex items-center justify-center transition-all cursor-pointer text-zinc-600 hover:bg-teal-50 hover:text-teal-700"
          title={t.toolbar.imageTooltip}
        >
          <ImagePlus size={19} />
          <span className="absolute bottom-1 right-1 text-[8px] font-mono font-bold text-zinc-400/70">
            I
          </span>
        </button>

        <button
          type="button"
          onClick={() => { setActiveTool('comment'); setOpenFlyout(null); }}
          className={`group relative w-11 h-11 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
            activeTool === 'comment'
              ? 'bg-teal-600 text-white shadow-md shadow-teal-600/25'
              : 'text-zinc-600 hover:bg-teal-50 hover:text-teal-700'
          }`}
          title={t.toolbar.commentTooltip}
        >
          <MessageSquarePlus size={19} />
          <span className={`absolute bottom-1 right-1 text-[8px] font-mono font-bold ${
            activeTool === 'comment' ? 'text-teal-100' : 'text-zinc-400/70'
          }`}>
            C
          </span>
        </button>

        <button
          type="button"
          onClick={() => { setActiveTool('laser'); setOpenFlyout(null); }}
          className={`group relative w-11 h-11 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
            activeTool === 'laser'
              ? 'bg-rose-600 text-white shadow-md shadow-rose-600/30'
              : 'text-zinc-600 hover:bg-rose-50 hover:text-rose-600'
          }`}
          title={t.toolbar.laserTooltip}
        >
          <LaserIcon size={19} />
          <span className={`absolute bottom-1 right-1 text-[8px] font-mono font-bold ${
            activeTool === 'laser' ? 'text-rose-100' : 'text-zinc-400/70'
          }`}>
            L
          </span>
        </button>

        <div className="w-7 h-px bg-zinc-200/80 mx-auto my-0.5" />

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              if (openFlyout === 'pen') {
                setOpenFlyout(null);
              } else {
                setOpenFlyout('pen');
                if (!isPenGroupActive) setActiveTool('pen');
              }
            }}
            className={`relative w-11 h-11 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
              isPenGroupActive
                ? 'bg-zinc-900 text-white shadow-md'
                : 'text-zinc-600 hover:bg-stone-100 hover:text-zinc-950'
            }`}
            title={t.toolbar.drawingToolsTooltip}
          >
            <PenIcon size={19} />
            {activeTool !== 'eraser' && (
              <span
                className="absolute bottom-1.5 right-1.5 w-2.5 h-2.5 rounded-full border-[1.5px] border-white shadow-2xs"
                style={{ backgroundColor: strokeColor }}
              />
            )}
          </button>

          {openFlyout === 'pen' && (
            <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 studio-popover p-4 rounded-2xl w-[284px] flex flex-col gap-3.5 animate-in fade-in slide-in-from-left-2 duration-150">
              <div className="grid grid-cols-4 bg-stone-100/90 p-1 rounded-xl gap-1">
                {penTools.map((pt) => {
                  const active = activeTool === pt.id;
                  return (
                    <button
                      key={pt.id}
                      type="button"
                      onClick={() => setActiveTool(pt.id)}
                      className={`py-2 px-1 rounded-lg flex flex-col items-center gap-1 transition-all cursor-pointer ${
                        active
                          ? 'bg-zinc-900 text-white shadow-xs'
                          : 'hover:bg-white/80 text-zinc-600'
                      }`}
                      title={pt.label}
                    >
                      {pt.icon}
                      <span className="text-[9px] font-semibold tracking-tight">{pt.label}</span>
                    </button>
                  );
                })}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                    {activeTool === 'eraser' ? t.toolbar.eraserSize : t.toolbar.strokeWidth}
                  </h3>
                  <span className="text-[10px] font-mono font-semibold text-zinc-500">{strokeWidth}px</span>
                </div>

                <div className="h-8 rounded-xl bg-stone-50 border border-zinc-200/70 flex items-center justify-center px-4 mb-2.5">
                  <div
                    className="w-full rounded-full transition-all duration-150"
                    style={{
                      height: Math.min(14, Math.max(2, strokeWidth)),
                      backgroundColor: activeTool === 'eraser' ? '#a1a1aa' : strokeColor,
                      opacity: activeTool === 'highlighter' ? 0.45 : 1,
                    }}
                  />
                </div>

                <div className="grid grid-cols-6 gap-1">
                  {WIDTHS.map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setStrokeWidth(w)}
                      className={`h-8 flex items-center justify-center rounded-xl transition-all cursor-pointer ${
                        strokeWidth === w
                          ? 'bg-zinc-900 text-white shadow-xs'
                          : 'bg-stone-100/70 text-zinc-700 hover:bg-stone-200/70'
                      }`}
                      title={`${w}px`}
                    >
                      <div
                        className="bg-current rounded-full"
                        style={{ width: Math.min(12, w / 2 + 2), height: Math.min(12, w / 2 + 2) }}
                      />
                    </button>
                  ))}
                </div>
              </div>

              {activeTool !== 'eraser' && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">{t.toolbar.inkColor}</h3>
                    <label className="flex items-center gap-1.5 cursor-pointer group" title={t.toolbar.pickCustomColor}>
                      <span className="text-[10px] font-mono text-zinc-400 uppercase group-hover:text-zinc-700">
                        {strokeColor}
                      </span>
                      <div className="relative w-5 h-5 rounded-full p-0.5 bg-gradient-to-tr from-rose-500 via-amber-400 to-teal-500 hover:scale-110 transition-transform">
                        <input
                          type="color"
                          value={strokeColor}
                          onChange={(e) => setStrokeColor(e.target.value)}
                          className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                        />
                        <div className="w-full h-full rounded-full border border-white" style={{ backgroundColor: strokeColor }} />
                      </div>
                    </label>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setStrokeColor(color)}
                        className={`w-7 h-7 rounded-full border transition-transform cursor-pointer mx-auto ${
                          strokeColor.toLowerCase() === color
                            ? 'scale-115 shadow-sm ring-2 ring-zinc-900 ring-offset-2 border-white'
                            : 'border-zinc-200 hover:scale-110'
                        }`}
                        style={{ backgroundColor: color }}
                        title={color}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              if (openFlyout === 'shapes') {
                setOpenFlyout(null);
              } else {
                setOpenFlyout('shapes');
                if (!isShapesGroupActive) setActiveTool('rectangle');
              }
            }}
            className={`relative w-11 h-11 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
              isShapesGroupActive
                ? 'bg-zinc-900 text-white shadow-md'
                : 'text-zinc-600 hover:bg-stone-100 hover:text-zinc-950'
            }`}
            title={t.toolbar.shapesTooltip}
          >
            {renderActiveShapeIcon()}
            <span
              className="absolute bottom-1.5 right-1.5 w-2.5 h-2.5 rounded-xs border-[1.5px] border-white shadow-2xs"
              style={{
                backgroundColor: fillColor === 'transparent' ? strokeColor : fillColor,
              }}
            />
          </button>

          {openFlyout === 'shapes' && (
            <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 studio-popover p-4 rounded-2xl w-[288px] flex flex-col gap-3 max-h-[84vh] overflow-y-auto animate-in fade-in slide-in-from-left-2 duration-150">
              <div>
                <h3 className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1.5">
                  {t.toolbar.basicShapesTitle}
                </h3>
                <div className="grid grid-cols-6 gap-1">
                  {basicShapes.map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => setActiveTool(btn.id)}
                      className={`h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                        activeTool === btn.id
                          ? 'bg-zinc-900 text-white shadow-xs'
                          : 'bg-stone-50 hover:bg-stone-100 text-zinc-700'
                      }`}
                      title={btn.label}
                    >
                      {btn.icon}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1.5">
                  {t.toolbar.specialShapesTitle}
                </h3>
                <div className="grid grid-cols-5 gap-1">
                  {specialShapes.map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => setActiveTool(btn.id)}
                      className={`h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                        activeTool === btn.id
                          ? 'bg-zinc-900 text-white shadow-xs'
                          : 'bg-stone-50 hover:bg-stone-100 text-zinc-700'
                      }`}
                      title={btn.label}
                    >
                      {btn.icon}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1.5">
                  {t.toolbar.connectorsTitle}
                </h3>
                <div className="grid grid-cols-3 gap-1.5">
                  {connectorShapes.map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => setActiveTool(btn.id)}
                      className={`py-2 px-2 rounded-xl flex items-center justify-center gap-1.5 text-[11px] font-medium transition-all cursor-pointer ${
                        activeTool === btn.id
                          ? 'bg-zinc-900 text-white shadow-xs'
                          : 'bg-stone-50 hover:bg-stone-100 text-zinc-700'
                      }`}
                      title={btn.label}
                    >
                      {btn.icon}
                      <span className="truncate">{btn.shortLabel}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="w-full h-px bg-zinc-100" />

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <h3 className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">{t.toolbar.lineWidthTitle}</h3>
                  <span className="text-[10px] font-mono text-zinc-500">{strokeWidth}px</span>
                </div>
                <div className="grid grid-cols-6 gap-1">
                  {WIDTHS.map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setStrokeWidth(w)}
                      className={`h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer ${
                        strokeWidth === w
                          ? 'bg-zinc-900 text-white shadow-xs'
                          : 'bg-stone-100/70 text-zinc-700 hover:bg-stone-200/70'
                      }`}
                    >
                      <div className="bg-current rounded-full" style={{ width: Math.min(11, w / 2 + 2), height: Math.min(11, w / 2 + 2) }} />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <h3 className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">{t.toolbar.strokeColorTitle}</h3>
                  <label className="flex items-center gap-1.5 cursor-pointer" title={t.toolbar.pickCustomStrokeColor}>
                    <span className="text-[10px] font-mono text-zinc-400 uppercase">{strokeColor}</span>
                    <div className="relative w-5 h-5 rounded-full p-0.5 bg-gradient-to-tr from-rose-500 via-amber-400 to-teal-500 hover:scale-110 transition-transform">
                      <input
                        type="color"
                        value={strokeColor}
                        onChange={(e) => setStrokeColor(e.target.value)}
                        className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                      />
                      <div className="w-full h-full rounded-full border border-white" style={{ backgroundColor: strokeColor }} />
                    </div>
                  </label>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setStrokeColor(color)}
                      className={`w-6 h-6 rounded-full border transition-transform cursor-pointer mx-auto ${
                        strokeColor.toLowerCase() === color
                          ? 'scale-115 shadow-sm ring-2 ring-zinc-900 ring-offset-1 border-white'
                          : 'border-zinc-200 hover:scale-110'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>

              <div className="w-full h-px bg-zinc-100" />

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <h3 className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">{t.toolbar.fillColorTitle}</h3>
                  <label className="flex items-center gap-1.5 cursor-pointer" title={t.toolbar.pickCustomFillColor}>
                    <span className="text-[10px] font-mono text-zinc-400 uppercase">
                      {fillColor === 'transparent' ? t.common.transparent : fillColor}
                    </span>
                    <div className="relative w-5 h-5 rounded-md p-0.5 bg-gradient-to-tr from-rose-500 via-amber-400 to-teal-500 hover:scale-110 transition-transform">
                      <input
                        type="color"
                        value={fillColor === 'transparent' ? '#ffffff' : fillColor}
                        onChange={(e) => setFillColor(e.target.value)}
                        className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                      />
                      <div
                        className="w-full h-full rounded-[4px] border border-white"
                        style={{ backgroundColor: fillColor === 'transparent' ? '#ffffff' : fillColor }}
                      />
                    </div>
                  </label>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {FILL_PRESETS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setFillColor(color)}
                      className={`w-6 h-6 rounded-md border transition-transform relative flex items-center justify-center cursor-pointer mx-auto ${
                        fillColor.toLowerCase() === color
                          ? 'scale-115 shadow-sm ring-2 ring-zinc-900 ring-offset-1 border-white'
                          : 'border-zinc-200 hover:scale-110'
                      }`}
                      style={{ backgroundColor: color === 'transparent' ? '#ffffff' : color }}
                      title={color === 'transparent' ? t.common.noFillTransparent : color}
                    >
                      {color === 'transparent' && (
                        <div className="w-full h-0.5 bg-rose-500 rotate-45" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="w-7 h-px bg-zinc-200/80 mx-auto my-0.5" />

        <button
          type="button"
          onClick={() => {
            setOpenFlyout(null);
            setTemplatesModalOpen(true);
          }}
          className="group relative w-11 h-11 rounded-xl flex items-center justify-center transition-all cursor-pointer text-zinc-600 hover:bg-teal-50 hover:text-teal-700"
          title={t.toolbar.templatesTooltip}
        >
          <LayoutTemplate size={19} />
        </button>
      </aside>

      <div className="absolute bottom-5 left-5 z-40 studio-panel px-2 py-1.5 rounded-2xl flex items-center gap-1">
        <button
          type="button"
          onClick={() => {
            const undone = undo();
            if (undone && emitSyncBoard) emitSyncBoard(undone);
          }}
          disabled={past.length === 0}
          className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all ${
            past.length === 0
              ? 'text-zinc-300 cursor-not-allowed'
              : 'text-zinc-700 hover:bg-stone-100 hover:text-zinc-950 cursor-pointer'
          }`}
          title={t.toolbar.undoTooltip}
        >
          <Undo2 size={16} />
        </button>

        <button
          type="button"
          onClick={() => {
            const redone = redo();
            if (redone && emitSyncBoard) emitSyncBoard(redone);
          }}
          disabled={future.length === 0}
          className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all ${
            future.length === 0
              ? 'text-zinc-300 cursor-not-allowed'
              : 'text-zinc-700 hover:bg-stone-100 hover:text-zinc-950 cursor-pointer'
          }`}
          title={t.toolbar.redoTooltip}
        >
          <Redo2 size={16} />
        </button>

        <div className="w-px h-5 bg-zinc-200/90 mx-0.5" />

        {confirmClear ? (
          <div className="flex items-center gap-1 pl-1 animate-in fade-in duration-150">
            <span className="text-[11px] font-semibold text-rose-600 pr-1">{t.toolbar.confirmClearQuestion}</span>
            <button
              type="button"
              onClick={() => {
                if (elements.length > 0) {
                  saveHistory();
                  setSelectedElementIds([]);
                  setElements([]);
                  if (emitClearBoard) emitClearBoard();
                }
                setConfirmClear(false);
              }}
              className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Check size={12} />
              <span>{t.common.yes}</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="p-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-zinc-600 cursor-pointer transition-colors"
              title={t.common.cancel}
            >
              <X size={13} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (elements.length === 0) return;
              setConfirmClear(true);
            }}
            disabled={elements.length === 0}
            className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all ${
              elements.length === 0
                ? 'text-zinc-300 cursor-not-allowed'
                : 'text-zinc-600 hover:text-rose-600 hover:bg-rose-50 cursor-pointer'
            }`}
            title={t.toolbar.clearBoardTooltip}
          >
            <Trash2 size={16} />
          </button>
        )}

        <div className="w-px h-5 bg-zinc-200/90 mx-0.5 hidden sm:block" />

        <div
          className="hidden sm:flex items-center gap-1.5 px-2 text-[11px] font-medium text-zinc-500"
          title={isConnected ? t.toolbar.syncActiveTooltip : t.toolbar.syncWaitingTooltip}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              isConnected ? 'bg-teal-500 shadow-[0_0_8px_rgba(20,184,166,0.6)]' : 'bg-amber-400'
            }`}
          />
          <span className="font-mono font-semibold text-zinc-700">{visibleElementCount}</span>
          <span className="text-zinc-400">{t.toolbar.itemUnit}</span>
        </div>
      </div>
    </>
  );
}
