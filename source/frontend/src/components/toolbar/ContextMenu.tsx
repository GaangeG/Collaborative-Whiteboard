'use client';

import { useBoardStore, BoardElement } from '@/store/useBoardStore';
import { useTranslation } from '@/store/useLanguageStore';
import {
  AlignDirection,
  DistributeAxis,
  computeAlignedPositions,
  computeDistributedPositions,
  isLabelableShape,
  getDefaultLabelColor,
} from '@/utils/canvasGeometry';
import {
  Trash2, BringToFront, SendToBack, Copy, ChevronDown, Type, Lock, Unlock,
  Group, Ungroup, SlidersHorizontal, RotateCw, Layers, ArrowUp, ArrowDown
} from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';

const STROKE_COLORS = [
  '#18181b', '#52525b', '#71717a', '#a1a1aa', '#ffffff',
  '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16',
  '#22c55e', '#10b981', '#0d9488', '#06b6d4', '#0ea5e9',
  '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#ec4899'
];

const FILL_COLORS = [
  'transparent',
  '#ffffff', '#fef08a', '#fde68a', '#fed7aa', '#fecaca',
  '#fbcfe8', '#e9d5ff', '#ddd6fe', '#bfdbfe', '#bae6fd',
  '#99f6e4', '#bbf7d0', '#d9f99d', '#e2e8f0', '#cbd5e1',
  '#ef4444', '#0d9488', '#3b82f6', '#18181b'
];

const WIDTHS = [2, 4, 6, 8, 12];
const LABEL_FONT_SIZES = [12, 14, 16, 20, 24, 32];

interface ContextMenuProps {
  emitDeleteElement: (id: string) => void;
  emitElementUpdated: (el: BoardElement) => void;
  emitElementAdded?: (el: BoardElement) => void;
  emitSyncBoard: (elements: BoardElement[]) => void;
}

export default function ContextMenu({
  emitDeleteElement,
  emitElementUpdated,
  emitElementAdded,
  emitSyncBoard
}: ContextMenuProps) {
  const selectedElementIds = useBoardStore((s) => s.selectedElementIds);
  const elements = useBoardStore((s) => s.elements);
  const deleteElements = useBoardStore((s) => s.deleteElements);
  const updateElement = useBoardStore((s) => s.updateElement);
  const bringToFront = useBoardStore((s) => s.bringToFront);
  const sendToBack = useBoardStore((s) => s.sendToBack);
  const bringForward = useBoardStore((s) => s.bringForward);
  const sendBackward = useBoardStore((s) => s.sendBackward);
  const toggleLockElements = useBoardStore((s) => s.toggleLockElements);
  const groupElements = useBoardStore((s) => s.groupElements);
  const ungroupElements = useBoardStore((s) => s.ungroupElements);
  const isEditingText = useBoardStore((s) => s.isEditingText);
  const background = useBoardStore((s) => s.background);
  const boardRole = useBoardStore((s) => s.boardRole);

  const { t } = useTranslation();
  const [openDropdown, setOpenDropdown] = useState<'stroke' | 'fill' | 'label' | 'style' | 'align' | 'layers' | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (boardRole === 'viewer') return null;
  if (isEditingText) return null;
  if (!selectedElementIds || selectedElementIds.length === 0) return null;

  const selectedElements = elements.filter(el => selectedElementIds.includes(el.id));
  if (selectedElements.length === 0) return null;

  const firstElement = selectedElements[0];
  const allLocked = selectedElements.every((el) => Boolean(el.locked));
  const hasGrouped = selectedElements.some((el) => Boolean(el.groupId));
  const distinctGroups = new Set(selectedElements.map((el) => el.groupId).filter(Boolean));
  const allInSameGroup =
    selectedElements.length >= 2 &&
    selectedElements.every((el) => Boolean(el.groupId)) &&
    distinctGroups.size === 1;
  const canGroup = selectedElements.length >= 2 && !allInSameGroup;
  const unlockedSelected = selectedElements.filter((el) => !el.locked);
  const canAlign = unlockedSelected.length >= 2;
  const canDistribute = unlockedSelected.length >= 3;

  if (
    selectedElements.length === 1 &&
    (firstElement.type === 'text' || firstElement.type === 'sticky') &&
    !firstElement.locked
  ) {
    return null;
  }

  const isShape = selectedElements.some((el) => isLabelableShape(el.type));
  const hasStyleControls = selectedElements.some(
    (el) => el.type !== 'image' && el.type !== 'text' && el.type !== 'sticky'
  );

  const currentStrokeColor = (firstElement.strokeColor as string) || '#18181b';
  const currentFillColor = (firstElement.fillColor as string) || 'transparent';
  const currentStrokeWidth = (firstElement.strokeWidth as number) || 3;
  const currentStrokeStyle =
    (firstElement.strokeStyle as 'solid' | 'dashed' | 'dotted' | undefined) || 'solid';
  const currentOpacity =
    typeof firstElement.opacity === 'number'
      ? Math.max(0.1, Math.min(1, firstElement.opacity))
      : 1;
  const currentLabelColor =
    (firstElement.labelColor as string) ||
    getDefaultLabelColor(firstElement.fillColor as string | undefined, background.bgColor);
  const currentLabelFontSize = (firstElement.labelFontSize as number) || 16;

  const applyColorChange = (color: string, withHistory = true) => {
    if (withHistory) useBoardStore.getState().saveHistory();
    selectedElementIds.forEach(id => {
      const el = elements.find(e => e.id === id);
      if (!el || el.locked) return;
      const updates = { strokeColor: color };
      updateElement(id, updates);
      emitElementUpdated({ ...el, ...updates });
    });
  };

  const applyFillColorChange = (color: string, withHistory = true) => {
    if (withHistory) useBoardStore.getState().saveHistory();
    selectedElementIds.forEach(id => {
      const el = elements.find(e => e.id === id);
      if (!el || el.locked) return;
      updateElement(id, { fillColor: color });
      emitElementUpdated({ ...el, fillColor: color });
    });
  };

  const handleWidthChange = (width: number) => {
    useBoardStore.getState().saveHistory();
    selectedElementIds.forEach(id => {
      const el = elements.find(e => e.id === id);
      if (!el || el.locked) return;
      updateElement(id, { strokeWidth: width });
      emitElementUpdated({ ...el, strokeWidth: width });
    });
  };

  const applyLabelColorChange = (color: string, withHistory = true) => {
    if (withHistory) useBoardStore.getState().saveHistory();
    selectedElementIds.forEach(id => {
      const el = elements.find(e => e.id === id);
      if (!el || el.locked || !isLabelableShape(el.type)) return;
      updateElement(id, { labelColor: color });
      emitElementUpdated({ ...el, labelColor: color });
    });
  };

  const applyLabelSizeChange = (size: number) => {
    useBoardStore.getState().saveHistory();
    selectedElementIds.forEach(id => {
      const el = elements.find(e => e.id === id);
      if (!el || el.locked || !isLabelableShape(el.type)) return;
      updateElement(id, { labelFontSize: size });
      emitElementUpdated({ ...el, labelFontSize: size });
    });
  };

  const applyStrokeStyleChange = (style: 'solid' | 'dashed' | 'dotted') => {
    useBoardStore.getState().saveHistory();
    selectedElementIds.forEach((id) => {
      const el = elements.find((e) => e.id === id);
      if (!el || el.locked || el.type === 'image' || el.type === 'text' || el.type === 'sticky') return;
      updateElement(id, { strokeStyle: style });
      emitElementUpdated({ ...el, strokeStyle: style });
    });
  };

  const applyOpacityChange = (nextOpacity: number, withHistory = false) => {
    const clamped = Math.max(0.1, Math.min(1, Number(nextOpacity.toFixed(2))));
    if (withHistory) useBoardStore.getState().saveHistory();
    selectedElementIds.forEach((id) => {
      const el = elements.find((e) => e.id === id);
      if (!el || el.locked) return;
      updateElement(id, { opacity: clamped });
      emitElementUpdated({ ...el, opacity: clamped });
    });
  };

  const handleDuplicate = () => {
    const duplicated = useBoardStore.getState().duplicateElements(selectedElementIds, () => uuidv4());
    if (duplicated) {
      if (emitElementAdded) {
        duplicated.forEach((clone) => emitElementAdded(clone));
      } else {
        emitSyncBoard(useBoardStore.getState().elements);
      }
    }
  };

  const handleDelete = () => {
    const unlockedIds = selectedElements.filter((el) => !el.locked).map((el) => el.id);
    if (unlockedIds.length === 0) return;
    deleteElements(unlockedIds);
    unlockedIds.forEach(id => emitDeleteElement(id));
  };

  const handleBringToFront = () => {
    bringToFront(selectedElementIds);
    emitSyncBoard(useBoardStore.getState().elements);
    setOpenDropdown(null);
  };

  const handleBringForward = () => {
    bringForward(selectedElementIds);
    emitSyncBoard(useBoardStore.getState().elements);
  };

  const handleSendBackward = () => {
    sendBackward(selectedElementIds);
    emitSyncBoard(useBoardStore.getState().elements);
  };

  const handleSendToBack = () => {
    sendToBack(selectedElementIds);
    emitSyncBoard(useBoardStore.getState().elements);
    setOpenDropdown(null);
  };

  const canRotate = unlockedSelected.some((el) => el.type !== 'sticky');

  const handleRotate90 = () => {
    const targets = unlockedSelected.filter((el) => el.type !== 'sticky');
    if (targets.length === 0) return;
    const state = useBoardStore.getState();
    state.saveHistory();
    const targetIds = new Set(targets.map((el) => el.id));
    const nextElements = state.elements.map((el) =>
      targetIds.has(el.id) ? { ...el, rotation: (((el.rotation as number) || 0) + 90) % 360 } : el
    );
    state.setElements(nextElements);
    emitSyncBoard(nextElements);
  };

  const handleToggleLock = () => {
    const updated = toggleLockElements(selectedElementIds);
    if (updated.length > 0) {
      emitSyncBoard(updated);
    }
  };

  const handleGroup = () => {
    const updated = groupElements(selectedElementIds, uuidv4());
    if (updated) {
      emitSyncBoard(updated);
    }
  };

  const handleUngroup = () => {
    const updated = ungroupElements(selectedElementIds);
    if (updated) {
      emitSyncBoard(updated);
    }
  };

  const applyPositionMap = (updates: Record<string, { x: number; y: number }>) => {
    const keys = Object.keys(updates);
    if (keys.length === 0) return;
    const state = useBoardStore.getState();
    state.saveHistory();
    const nextElements = state.elements.map((el) =>
      updates[el.id] ? { ...el, x: updates[el.id].x, y: updates[el.id].y } : el
    );
    state.setElements(nextElements);
    emitSyncBoard(nextElements);
  };

  const handleAlign = (direction: AlignDirection) => {
    const updates = computeAlignedPositions(unlockedSelected, direction);
    applyPositionMap(updates);
  };

  const handleDistribute = (axis: DistributeAxis) => {
    const updates = computeDistributedPositions(unlockedSelected, axis);
    applyPositionMap(updates);
  };

  if (allLocked) {
    return (
      <div
        ref={menuRef}
        className="absolute top-4 left-1/2 -translate-x-1/2 studio-panel px-2.5 py-1.5 rounded-2xl flex items-center gap-1.5 z-50 animate-in slide-in-from-top-3 fade-in duration-150 select-none"
      >
        <span className="px-2 py-1 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-800 text-xs font-semibold flex items-center gap-1.5">
          <Lock size={12} />
          <span>{t.contextMenu.lockedBadge}</span>
        </span>
        <button
          type="button"
          onClick={handleToggleLock}
          className="px-2.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          title={t.contextMenu.unlockTooltip}
        >
          <Unlock size={13} />
          <span>{t.contextMenu.unlockTooltip}</span>
        </button>
      </div>
    );
  }

  return (
    <div
      ref={menuRef}
      className="absolute top-4 left-1/2 -translate-x-1/2 studio-panel px-2.5 py-1.5 rounded-2xl flex items-center gap-1 z-50 animate-in slide-in-from-top-3 fade-in duration-150 select-none"
    >
      {selectedElementIds.length > 1 && (
        <>
          <span className="px-2 py-1 rounded-xl bg-teal-50 border border-teal-200/80 text-teal-800 text-[11px] font-bold whitespace-nowrap">
            {t.contextMenu.selectionCount(selectedElementIds.length)}
          </span>
          <div className="w-px h-5 bg-zinc-200/90 mx-0.5" />
        </>
      )}

      {hasStyleControls && (
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpenDropdown(openDropdown === 'stroke' ? null : 'stroke')}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            openDropdown === 'stroke'
              ? 'bg-zinc-900 text-white shadow-xs'
              : 'text-zinc-700 hover:bg-stone-100'
          }`}
          title={t.contextMenu.strokeColor}
        >
          <span
            className="w-3.5 h-3.5 rounded-full border border-black/20 shadow-2xs shrink-0"
            style={{ backgroundColor: currentStrokeColor }}
          />
          <span>{t.contextMenu.stroke}</span>
          <ChevronDown size={11} className="opacity-65" />
        </button>

        {openDropdown === 'stroke' && (
          <div className="absolute top-full left-0 mt-2.5 studio-popover rounded-2xl p-3.5 w-56 z-50 animate-in fade-in slide-in-from-top-1">
            <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2.5">{t.contextMenu.strokeColor}</p>
            <div className="grid grid-cols-5 gap-2">
              {STROKE_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => {
                    applyColorChange(color, true);
                    setOpenDropdown(null);
                  }}
                  className={`w-6 h-6 rounded-full border transition-transform hover:scale-115 cursor-pointer mx-auto ${
                    currentStrokeColor.toLowerCase() === color
                      ? 'ring-2 ring-zinc-900 ring-offset-1 scale-110 border-white'
                      : 'border-zinc-200'
                  }`}
                  style={{ backgroundColor: color }}
                  title={color}
                />
              ))}
            </div>
            <div className="mt-3 pt-2.5 border-t border-zinc-100 flex items-center justify-between">
              <span className="text-[11px] font-medium text-zinc-600">{t.common.customColor}</span>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <span className="text-[10px] font-mono text-zinc-400 uppercase">{currentStrokeColor}</span>
                <div className="relative w-6 h-6 rounded-full p-0.5 bg-gradient-to-tr from-rose-500 via-amber-400 to-teal-500 hover:scale-110 transition-transform">
                  <input
                    type="color"
                    value={currentStrokeColor}
                    onMouseDown={() => useBoardStore.getState().saveHistory()}
                    onChange={(e) => applyColorChange(e.target.value, false)}
                    className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                  />
                  <div className="w-full h-full rounded-full border border-white" style={{ backgroundColor: currentStrokeColor }} />
                </div>
              </label>
            </div>
          </div>
        )}
      </div>
      )}

      {isShape && (
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenDropdown(openDropdown === 'fill' ? null : 'fill')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              openDropdown === 'fill'
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'text-zinc-700 hover:bg-stone-100'
            }`}
            title={t.contextMenu.fillColor}
          >
            <span
              className="w-3.5 h-3.5 rounded-sm border border-black/20 shadow-2xs shrink-0 relative flex items-center justify-center overflow-hidden"
              style={{ backgroundColor: currentFillColor === 'transparent' ? '#ffffff' : currentFillColor }}
            >
              {currentFillColor === 'transparent' && (
                <span className="w-full h-0.5 bg-rose-500 rotate-45 block" />
              )}
            </span>
            <span>{t.contextMenu.fill}</span>
            <ChevronDown size={11} className="opacity-65" />
          </button>

          {openDropdown === 'fill' && (
            <div className="absolute top-full left-0 mt-2.5 studio-popover rounded-2xl p-3.5 w-56 z-50 animate-in fade-in slide-in-from-top-1">
              <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2.5">{t.contextMenu.fillColor}</p>
              <div className="grid grid-cols-5 gap-2">
                {FILL_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => {
                      applyFillColorChange(color, true);
                      setOpenDropdown(null);
                    }}
                    className={`w-6 h-6 rounded-md border transition-transform hover:scale-115 relative flex items-center justify-center overflow-hidden cursor-pointer mx-auto ${
                      currentFillColor.toLowerCase() === color
                        ? 'ring-2 ring-zinc-900 ring-offset-1 scale-110 border-white'
                        : 'border-zinc-200'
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
              <div className="mt-3 pt-2.5 border-t border-zinc-100 flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-600">{t.contextMenu.customFill}</span>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <span className="text-[10px] font-mono text-zinc-400 uppercase">
                    {currentFillColor === 'transparent' ? t.common.transparent : currentFillColor}
                  </span>
                  <div className="relative w-6 h-6 rounded-md p-0.5 bg-gradient-to-tr from-rose-500 via-amber-400 to-teal-500 hover:scale-110 transition-transform">
                    <input
                      type="color"
                      value={currentFillColor === 'transparent' ? '#ffffff' : currentFillColor}
                      onMouseDown={() => useBoardStore.getState().saveHistory()}
                      onChange={(e) => applyFillColorChange(e.target.value, false)}
                      className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                    />
                    <div
                      className="w-full h-full rounded-[4px] border border-white"
                      style={{ backgroundColor: currentFillColor === 'transparent' ? '#ffffff' : currentFillColor }}
                    />
                  </div>
                </label>
              </div>
            </div>
          )}
        </div>
      )}

      {isShape && (
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenDropdown(openDropdown === 'label' ? null : 'label')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              openDropdown === 'label'
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'text-zinc-700 hover:bg-stone-100'
            }`}
            title={t.contextMenu.label}
          >
            <Type size={13} />
            <span>{t.contextMenu.label}</span>
            <ChevronDown size={11} className="opacity-65" />
          </button>

          {openDropdown === 'label' && (
            <div className="absolute top-full left-0 mt-2.5 studio-popover rounded-2xl p-3.5 w-56 z-50 animate-in fade-in slide-in-from-top-1">
              <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2">
                {t.contextMenu.labelSize}
              </p>
              <div className="grid grid-cols-6 gap-1 mb-3">
                {LABEL_FONT_SIZES.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => applyLabelSizeChange(sz)}
                    className={`h-7 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                      currentLabelFontSize === sz
                        ? 'bg-zinc-900 text-white shadow-xs'
                        : 'bg-stone-100/80 text-zinc-700 hover:bg-stone-200/80'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>

              <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2">
                {t.contextMenu.labelColor}
              </p>
              <div className="grid grid-cols-5 gap-2">
                {STROKE_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => {
                      applyLabelColorChange(color, true);
                      setOpenDropdown(null);
                    }}
                    className={`w-6 h-6 rounded-full border transition-transform hover:scale-115 cursor-pointer mx-auto ${
                      currentLabelColor.toLowerCase() === color
                        ? 'ring-2 ring-zinc-900 ring-offset-1 scale-110 border-white'
                        : 'border-zinc-200'
                    }`}
                    style={{ backgroundColor: color }}
                    title={color}
                  />
                ))}
              </div>
              <div className="mt-3 pt-2.5 border-t border-zinc-100 flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-600">{t.common.customColor}</span>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <span className="text-[10px] font-mono text-zinc-400 uppercase">{currentLabelColor}</span>
                  <div className="relative w-6 h-6 rounded-full p-0.5 bg-gradient-to-tr from-rose-500 via-amber-400 to-teal-500 hover:scale-110 transition-transform">
                    <input
                      type="color"
                      value={currentLabelColor}
                      onMouseDown={() => useBoardStore.getState().saveHistory()}
                      onChange={(e) => applyLabelColorChange(e.target.value, false)}
                      className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                    />
                    <div className="w-full h-full rounded-full border border-white" style={{ backgroundColor: currentLabelColor }} />
                  </div>
                </label>
              </div>
            </div>
          )}
        </div>
      )}

      {hasStyleControls && (
      <>
      <div className="w-px h-5 bg-zinc-200/90 mx-0.5" />

      <div className="flex items-center gap-0.5">
        {WIDTHS.map((w) => (
          <button
            key={w}
            type="button"
            onClick={() => handleWidthChange(w)}
            className={`w-7 h-7 flex items-center justify-center rounded-xl transition-all cursor-pointer ${
              currentStrokeWidth === w
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'text-zinc-600 hover:bg-stone-100'
            }`}
            title={t.contextMenu.thicknessTooltip(w)}
          >
            <div className="bg-current rounded-full" style={{ width: w / 2 + 2, height: w / 2 + 2 }} />
          </button>
        ))}
      </div>

      <div className="w-px h-5 bg-zinc-200/90 mx-0.5" />
      </>
      )}

      <div className="relative">
        <button
          type="button"
          onClick={() => setOpenDropdown(openDropdown === 'style' ? null : 'style')}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            openDropdown === 'style'
              ? 'bg-zinc-900 text-white shadow-xs'
              : 'text-zinc-700 hover:bg-stone-100'
          }`}
          title={t.contextMenu.style}
        >
          <SlidersHorizontal size={13} />
          <span className="hidden sm:inline">{t.contextMenu.style}</span>
          <ChevronDown size={11} className="opacity-65" />
        </button>

        {openDropdown === 'style' && (
          <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2.5 studio-popover rounded-2xl p-3.5 w-60 z-50 animate-in fade-in slide-in-from-top-1 flex flex-col gap-3">
            {hasStyleControls && (
              <div>
                <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2">
                  {t.contextMenu.strokeStyleLabel}
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { id: 'solid', label: t.contextMenu.strokeSolid, dash: undefined },
                    { id: 'dashed', label: t.contextMenu.strokeDashed, dash: '5 4' },
                    { id: 'dotted', label: t.contextMenu.strokeDotted, dash: '1.5 3.5' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => applyStrokeStyleChange(opt.id)}
                      className={`py-2 px-1.5 rounded-xl border text-[10px] font-semibold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                        currentStrokeStyle === opt.id
                          ? 'bg-zinc-900 text-white border-zinc-900 shadow-xs'
                          : 'bg-stone-50 text-zinc-700 border-zinc-200/80 hover:bg-stone-100'
                      }`}
                    >
                      <svg width="28" height="4" viewBox="0 0 28 4" fill="none" aria-hidden="true">
                        <line
                          x1="2"
                          y1="2"
                          x2="26"
                          y2="2"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeDasharray={opt.dash}
                        />
                      </svg>
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                  {t.contextMenu.opacityLabel}
                </p>
                <span className="text-[11px] font-mono font-semibold text-zinc-700">
                  {Math.round(currentOpacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                value={Math.round(currentOpacity * 100)}
                onMouseDown={() => useBoardStore.getState().saveHistory()}
                onChange={(e) => applyOpacityChange(Number(e.target.value) / 100, false)}
                className="w-full accent-teal-600 cursor-pointer h-1.5 rounded-lg bg-stone-200"
              />
            </div>
          </div>
        )}
      </div>

      {canAlign && (
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenDropdown(openDropdown === 'align' ? null : 'align')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              openDropdown === 'align'
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'text-zinc-700 hover:bg-stone-100'
            }`}
            title={t.contextMenu.align}
          >
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="2.5" y1="2" x2="2.5" y2="14" />
              <rect x="5" y="3.5" width="8.5" height="3.2" rx="1" />
              <rect x="5" y="9.3" width="5.5" height="3.2" rx="1" />
            </svg>
            <span className="hidden sm:inline">{t.contextMenu.align}</span>
            <ChevronDown size={11} className="opacity-65" />
          </button>

          {openDropdown === 'align' && (
            <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2.5 studio-popover rounded-2xl p-3.5 w-56 z-50 animate-in fade-in slide-in-from-top-1 flex flex-col gap-3">
              <div>
                <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2">
                  {t.contextMenu.alignSectionLabel}
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAlign('left')}
                    className="h-9 rounded-xl bg-stone-50 hover:bg-zinc-900 hover:text-white text-zinc-700 border border-zinc-200/80 flex items-center justify-center transition-all cursor-pointer"
                    title={t.contextMenu.alignLeft}
                  >
                    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="2.5" y1="2" x2="2.5" y2="14" />
                      <rect x="5" y="3.5" width="8.5" height="3" rx="0.8" />
                      <rect x="5" y="9.5" width="5.5" height="3" rx="0.8" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAlign('center-x')}
                    className="h-9 rounded-xl bg-stone-50 hover:bg-zinc-900 hover:text-white text-zinc-700 border border-zinc-200/80 flex items-center justify-center transition-all cursor-pointer"
                    title={t.contextMenu.alignCenterX}
                  >
                    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="8" y1="2" x2="8" y2="14" />
                      <rect x="3" y="3.5" width="10" height="3" rx="0.8" />
                      <rect x="4.8" y="9.5" width="6.4" height="3" rx="0.8" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAlign('right')}
                    className="h-9 rounded-xl bg-stone-50 hover:bg-zinc-900 hover:text-white text-zinc-700 border border-zinc-200/80 flex items-center justify-center transition-all cursor-pointer"
                    title={t.contextMenu.alignRight}
                  >
                    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="13.5" y1="2" x2="13.5" y2="14" />
                      <rect x="2.5" y="3.5" width="8.5" height="3" rx="0.8" />
                      <rect x="5.5" y="9.5" width="5.5" height="3" rx="0.8" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAlign('top')}
                    className="h-9 rounded-xl bg-stone-50 hover:bg-zinc-900 hover:text-white text-zinc-700 border border-zinc-200/80 flex items-center justify-center transition-all cursor-pointer"
                    title={t.contextMenu.alignTop}
                  >
                    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="2" y1="2.5" x2="14" y2="2.5" />
                      <rect x="3.5" y="5" width="3" height="8.5" rx="0.8" />
                      <rect x="9.5" y="5" width="3" height="5.5" rx="0.8" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAlign('center-y')}
                    className="h-9 rounded-xl bg-stone-50 hover:bg-zinc-900 hover:text-white text-zinc-700 border border-zinc-200/80 flex items-center justify-center transition-all cursor-pointer"
                    title={t.contextMenu.alignCenterY}
                  >
                    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="2" y1="8" x2="14" y2="8" />
                      <rect x="3.5" y="3" width="3" height="10" rx="0.8" />
                      <rect x="9.5" y="4.8" width="3" height="6.4" rx="0.8" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAlign('bottom')}
                    className="h-9 rounded-xl bg-stone-50 hover:bg-zinc-900 hover:text-white text-zinc-700 border border-zinc-200/80 flex items-center justify-center transition-all cursor-pointer"
                    title={t.contextMenu.alignBottom}
                  >
                    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="2" y1="13.5" x2="14" y2="13.5" />
                      <rect x="3.5" y="2.5" width="3" height="8.5" rx="0.8" />
                      <rect x="9.5" y="5.5" width="3" height="5.5" rx="0.8" />
                    </svg>
                  </button>
                </div>
              </div>

              {canDistribute && (
                <div className="pt-2.5 border-t border-zinc-100">
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2">
                    {t.contextMenu.distributeSectionLabel}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDistribute('horizontal')}
                      className="py-2 px-2 rounded-xl bg-stone-50 hover:bg-zinc-900 hover:text-white text-zinc-700 border border-zinc-200/80 text-[10px] font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                      title={t.contextMenu.distributeHorizontal}
                    >
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="2" y1="2" x2="2" y2="14" />
                        <line x1="14" y1="2" x2="14" y2="14" />
                        <rect x="6" y="4" width="4" height="8" rx="0.8" />
                      </svg>
                      <span className="truncate">{t.contextMenu.distributeHorizontalShort}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDistribute('vertical')}
                      className="py-2 px-2 rounded-xl bg-stone-50 hover:bg-zinc-900 hover:text-white text-zinc-700 border border-zinc-200/80 text-[10px] font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                      title={t.contextMenu.distributeVertical}
                    >
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="2" y1="2" x2="14" y2="2" />
                        <line x1="2" y1="14" x2="14" y2="14" />
                        <rect x="4" y="6" width="8" height="4" rx="0.8" />
                      </svg>
                      <span className="truncate">{t.contextMenu.distributeVerticalShort}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="w-px h-5 bg-zinc-200/90 mx-0.5" />

      <div className="flex items-center gap-0.5">
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenDropdown(openDropdown === 'layers' ? null : 'layers')}
            className={`w-7 h-7 flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
              openDropdown === 'layers'
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'text-zinc-600 hover:text-zinc-950 hover:bg-stone-100'
            }`}
            title={t.contextMenu.layersTooltip}
          >
            <Layers size={15} />
          </button>

          {openDropdown === 'layers' && (
            <div className="absolute top-full right-0 mt-2.5 studio-popover p-1.5 rounded-2xl w-52 animate-in fade-in slide-in-from-top-2 duration-150 z-50">
              <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest px-2.5 pt-1 pb-1.5">
                {t.contextMenu.layersTitle}
              </p>
              <button
                type="button"
                onClick={handleBringToFront}
                className="w-full px-2.5 py-1.5 rounded-xl hover:bg-stone-100 text-zinc-700 text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <BringToFront size={13} />
                  <span>{t.contextMenu.bringToFront}</span>
                </span>
                <kbd className="text-[9px] font-mono text-zinc-400">Ctrl+⇧+]</kbd>
              </button>
              <button
                type="button"
                onClick={handleBringForward}
                className="w-full px-2.5 py-1.5 rounded-xl hover:bg-stone-100 text-zinc-700 text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <ArrowUp size={13} />
                  <span>{t.contextMenu.bringForward}</span>
                </span>
                <kbd className="text-[9px] font-mono text-zinc-400">Ctrl+]</kbd>
              </button>
              <button
                type="button"
                onClick={handleSendBackward}
                className="w-full px-2.5 py-1.5 rounded-xl hover:bg-stone-100 text-zinc-700 text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <ArrowDown size={13} />
                  <span>{t.contextMenu.sendBackward}</span>
                </span>
                <kbd className="text-[9px] font-mono text-zinc-400">Ctrl+[</kbd>
              </button>
              <button
                type="button"
                onClick={handleSendToBack}
                className="w-full px-2.5 py-1.5 rounded-xl hover:bg-stone-100 text-zinc-700 text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <SendToBack size={13} />
                  <span>{t.contextMenu.sendToBack}</span>
                </span>
                <kbd className="text-[9px] font-mono text-zinc-400">Ctrl+⇧+[</kbd>
              </button>
            </div>
          )}
        </div>

        {canRotate && (
          <button
            type="button"
            onClick={handleRotate90}
            className="w-7 h-7 flex items-center justify-center text-zinc-600 hover:text-zinc-950 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
            title={t.contextMenu.rotate90Tooltip}
          >
            <RotateCw size={14} />
          </button>
        )}
        <button
          type="button"
          onClick={handleDuplicate}
          className="w-7 h-7 flex items-center justify-center text-zinc-600 hover:text-teal-700 hover:bg-teal-50 rounded-xl transition-colors cursor-pointer"
          title={t.contextMenu.duplicateTooltip}
        >
          <Copy size={15} />
        </button>
        {canGroup && (
          <button
            type="button"
            onClick={handleGroup}
            className="w-7 h-7 flex items-center justify-center text-zinc-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-xl transition-colors cursor-pointer"
            title={t.contextMenu.groupTooltip}
          >
            <Group size={15} />
          </button>
        )}
        {hasGrouped && (
          <button
            type="button"
            onClick={handleUngroup}
            className="w-7 h-7 flex items-center justify-center text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-xl transition-colors cursor-pointer"
            title={t.contextMenu.ungroupTooltip}
          >
            <Ungroup size={15} />
          </button>
        )}
        <button
          type="button"
          onClick={handleToggleLock}
          className="w-7 h-7 flex items-center justify-center text-zinc-600 hover:text-amber-700 hover:bg-amber-50 rounded-xl transition-colors cursor-pointer"
          title={t.contextMenu.lockTooltip}
        >
          <Lock size={14} />
        </button>
      </div>

      <div className="w-px h-5 bg-zinc-200/90 mx-0.5" />

      <button
        type="button"
        onClick={handleDelete}
        className="w-7 h-7 flex items-center justify-center text-zinc-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
        title={t.contextMenu.deleteTooltip}
      >
        <Trash2 size={15} />
      </button>
    </div>
  );
}
