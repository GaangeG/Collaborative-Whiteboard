'use client';

import { Editor } from '@tiptap/react';
import { useState, useCallback, useEffect, useRef } from 'react';
import { BoardElement } from '@/store/useBoardStore';
import { useTranslation } from '@/store/useLanguageStore';
import {
  Bold, Italic, Underline, Strikethrough, AlignLeft, AlignCenter, AlignRight,
  List, ListOrdered, Link as LinkIcon, Palette, Highlighter, Type,
  ChevronDown, X, Trash2, BringToFront, SendToBack, Lock
} from 'lucide-react';

const FONTS = [
  'Arial', 'Helvetica', 'Times New Roman', 'Georgia', 'Verdana',
  'Trebuchet MS', 'Courier New', 'Inter', 'Roboto', 'Open Sans',
  'Lato', 'Montserrat', 'Poppins', 'Nunito', 'Playfair Display'
];

const FONT_SIZES = [
  '8px', '10px', '12px', '14px', '16px', '18px', '20px', '24px',
  '28px', '32px', '36px', '48px', '64px', '72px', '96px'
];

const TEXT_COLORS = [
  '#000000', '#374151', '#6b7280', '#9ca3af', '#ffffff',
  '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16',
  '#22c55e', '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9',
  '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef',
  '#ec4899', '#f43f5e'
];

const HIGHLIGHT_COLORS = [
  'transparent',
  '#fef08a', '#fde68a', '#fed7aa', '#fecaca',
  '#fbcfe8', '#e9d5ff', '#bfdbfe', '#bae6fd',
  '#bbf7d0', '#d9f99d'
];

const STICKY_COLORS = [
  '#fef08a',
  '#fbcfe8',
  '#bae6fd',
  '#bbf7d0',
  '#fed7aa',
  '#e9d5ff',
  '#ffffff',
];

export interface InlineTextToolbarProps {
  editor?: Editor | null;
  element?: BoardElement | null;
  scale: number;
  editorY: number;
  editorX: number;
  isSticky?: boolean;
  stickyColor?: string;
  onStickyColorChange?: (color: string) => void;
  onDelete?: () => void;
  onBringToFront?: () => void;
  onSendToBack?: () => void;
  onToggleLock?: () => void;
  onUpdateElement?: (props: Partial<BoardElement>) => void;
}

export default function InlineTextToolbar({
  editor,
  element,
  scale,
  editorY,
  editorX,
  isSticky,
  stickyColor,
  onStickyColorChange,
  onDelete,
  onBringToFront,
  onSendToBack,
  onToggleLock,
  onUpdateElement,
}: InlineTextToolbarProps) {
  const { t } = useTranslation();
  const [showStickyColorPicker, setShowStickyColorPicker] = useState(false);
  const [showFontDropdown, setShowFontDropdown] = useState(false);
  const [showSizeDropdown, setShowSizeDropdown] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showHighlightPicker, setShowHighlightPicker] = useState(false);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [, setEditorTick] = useState(0);

  const toolbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!editor) return;
    const handleTransaction = () => {
      setEditorTick((t) => t + 1);
    };
    editor.on('transaction', handleTransaction);
    return () => {
      editor.off('transaction', handleTransaction);
    };
  }, [editor]);

  const closeAllDropdowns = useCallback(() => {
    setShowStickyColorPicker(false);
    setShowFontDropdown(false);
    setShowSizeDropdown(false);
    setShowColorPicker(false);
    setShowHighlightPicker(false);
    setShowLinkInput(false);
  }, []);

  const toolbarWidth = isSticky ? 540 : 480;
  const toolbarHeight = 44;
  const padding = 12;

  let top = editorY - toolbarHeight - 8;
  if (top < padding) {
    const offsetBelow = isSticky
      ? (((element?.height as number) || 160) * scale) + 12
      : 52 * Math.max(1, scale);
    top = editorY + offsetBelow;
  }

  let left = editorX;
  if (typeof window !== 'undefined') {
    if (left + toolbarWidth > window.innerWidth - padding) {
      left = Math.max(padding, window.innerWidth - toolbarWidth - padding);
    }
  }
  if (left < padding) left = padding;

  const currentFontFamily = editor
    ? (editor.getAttributes('textStyle').fontFamily || (element?.fontFamily as string) || 'Arial')
    : ((element?.fontFamily as string) || 'Arial');

  const currentFontSize = editor
    ? (editor.getAttributes('textStyle').fontSize || `${(element?.fontSize as number) || 16}px`)
    : `${(element?.fontSize as number) || 16}px`;

  const currentColor = editor
    ? (editor.getAttributes('textStyle').color || (element?.textColor as string) || '#000000')
    : ((element?.textColor as string) || (element?.strokeColor as string) || '#000000');

  const isBold = editor
    ? editor.isActive('bold')
    : Boolean(((element?.fontStyle as string) || '').includes('bold'));

  const isItalic = editor
    ? editor.isActive('italic')
    : Boolean(((element?.fontStyle as string) || '').includes('italic'));

  const isUnderline = editor
    ? editor.isActive('underline')
    : Boolean(((element?.textDecoration as string) || '').includes('underline'));

  const isStrike = editor
    ? editor.isActive('strike')
    : Boolean(((element?.textDecoration as string) || '').includes('line-through'));

  const currentAlign = editor
    ? (editor.isActive({ textAlign: 'center' }) ? 'center' : editor.isActive({ textAlign: 'right' }) ? 'right' : 'left')
    : ((element?.textAlign as 'left' | 'center' | 'right') || (isSticky ? 'center' : 'left'));

  const handleSetFont = (font: string) => {
    if (editor) {
      const { from, to, empty } = editor.state.selection;
      if (empty && !editor.isEmpty) {
        editor.chain().focus().selectAll().setFontFamily(font).setTextSelection({ from, to }).setFontFamily(font).run();
      } else {
        editor.chain().focus().setFontFamily(font).run();
      }
    } else if (onUpdateElement) {
      onUpdateElement({ fontFamily: font });
    }
    setShowFontDropdown(false);
  };

  const handleSetSize = (size: string) => {
    if (editor) {
      const { from, to, empty } = editor.state.selection;
      if (empty && !editor.isEmpty) {
        editor.chain().focus().selectAll().setMark('textStyle', { fontSize: size }).setTextSelection({ from, to }).setMark('textStyle', { fontSize: size }).run();
      } else {
        editor.chain().focus().setMark('textStyle', { fontSize: size }).run();
      }
    } else if (onUpdateElement) {
      const parsed = parseInt(size, 10);
      if (!isNaN(parsed)) onUpdateElement({ fontSize: parsed });
    }
    setShowSizeDropdown(false);
  };

  const handleToggleBold = () => {
    if (editor) {
      const { from, to, empty } = editor.state.selection;
      if (empty && !editor.isEmpty) {
        editor.chain().focus().selectAll().toggleBold().setTextSelection({ from, to }).run();
      } else {
        editor.chain().focus().toggleBold().run();
      }
    } else if (onUpdateElement && element) {
      const current = (element.fontStyle as string) || 'normal';
      let next = 'normal';
      if (current.includes('bold')) {
        next = current.replace('bold', '').trim() || 'normal';
      } else {
        next = current === 'normal' ? 'bold' : `bold ${current}`;
      }
      onUpdateElement({ fontStyle: next });
    }
  };

  const handleToggleItalic = () => {
    if (editor) {
      const { from, to, empty } = editor.state.selection;
      if (empty && !editor.isEmpty) {
        editor.chain().focus().selectAll().toggleItalic().setTextSelection({ from, to }).run();
      } else {
        editor.chain().focus().toggleItalic().run();
      }
    } else if (onUpdateElement && element) {
      const current = (element.fontStyle as string) || 'normal';
      let next = 'normal';
      if (current.includes('italic')) {
        next = current.replace('italic', '').trim() || 'normal';
      } else {
        next = current === 'normal' ? 'italic' : `${current} italic`;
      }
      onUpdateElement({ fontStyle: next });
    }
  };

  const handleToggleUnderline = () => {
    if (editor) {
      const { from, to, empty } = editor.state.selection;
      if (empty && !editor.isEmpty) {
        editor.chain().focus().selectAll().toggleUnderline().setTextSelection({ from, to }).run();
      } else {
        editor.chain().focus().toggleUnderline().run();
      }
    } else if (onUpdateElement && element) {
      const current = (element.textDecoration as string) || '';
      const hasUnderline = current.includes('underline');
      const hasStrike = current.includes('line-through');
      const parts: string[] = [];
      if (!hasUnderline) parts.push('underline');
      if (hasStrike) parts.push('line-through');
      onUpdateElement({ textDecoration: parts.join(' ') });
    }
  };

  const handleToggleStrike = () => {
    if (editor) {
      const { from, to, empty } = editor.state.selection;
      if (empty && !editor.isEmpty) {
        editor.chain().focus().selectAll().toggleStrike().setTextSelection({ from, to }).run();
      } else {
        editor.chain().focus().toggleStrike().run();
      }
    } else if (onUpdateElement && element) {
      const current = (element.textDecoration as string) || '';
      const hasUnderline = current.includes('underline');
      const hasStrike = current.includes('line-through');
      const parts: string[] = [];
      if (hasUnderline) parts.push('underline');
      if (!hasStrike) parts.push('line-through');
      onUpdateElement({ textDecoration: parts.join(' ') });
    }
  };

  const handleSetColor = (color: string, closePicker = true) => {
    if (editor) {
      const { from, to, empty } = editor.state.selection;
      if (empty && !editor.isEmpty) {
        editor.chain().focus().selectAll().setColor(color).setTextSelection({ from, to }).setColor(color).run();
      } else {
        editor.chain().focus().setColor(color).run();
      }
    } else if (onUpdateElement) {
      onUpdateElement({ textColor: color, strokeColor: color });
    }
    if (closePicker) setShowColorPicker(false);
  };

  const handleSetAlign = (align: 'left' | 'center' | 'right') => {
    if (editor) {
      const { from, to, empty } = editor.state.selection;
      if (empty && !editor.isEmpty) {
        editor.chain().focus().selectAll().setTextAlign(align).setTextSelection({ from, to }).run();
      } else {
        editor.chain().focus().setTextAlign(align).run();
      }
    } else if (onUpdateElement) {
      onUpdateElement({ textAlign: align });
    }
  };

  const handleSetLink = useCallback(() => {
    if (!editor) return;
    if (linkUrl.trim() === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
    } else {
      const url = linkUrl.startsWith('http') ? linkUrl : `https://${linkUrl}`;
      editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
    }
    setShowLinkInput(false);
    setLinkUrl('');
  }, [editor, linkUrl]);

  return (
    <div
      ref={toolbarRef}
      style={{
        position: 'absolute',
        top,
        left,
        zIndex: 1100,
      }}
      className="inline-text-toolbar studio-popover px-2.5 py-1.5 rounded-2xl flex items-center gap-0.5 animate-in slide-in-from-top-2 fade-in duration-150 select-none"
      onMouseDown={(e) => {
        e.stopPropagation();
      }}
    >
      {isSticky && onStickyColorChange && (
        <>
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const next = !showStickyColorPicker;
                closeAllDropdowns();
                setShowStickyColorPicker(next);
              }}
              className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-medium transition-colors ${showStickyColorPicker ? 'bg-blue-50 text-blue-700' : 'text-gray-700 hover:bg-gray-100'
                }`}
              title={t.textToolbar.noteColor}
            >
              <span
                className="w-4 h-4 rounded-md border border-black/15 shadow-2xs shrink-0"
                style={{ backgroundColor: stickyColor || '#fef08a' }}
              />
              <span>{t.textToolbar.note}</span>
              <ChevronDown size={10} />
            </button>

            {showStickyColorPicker && (
              <div
                className="absolute top-full left-0 mt-1.5 bg-white rounded-xl shadow-2xl border border-gray-200 p-2.5 z-50 w-44"
                onMouseDown={(e) => e.stopPropagation()}
              >
                <p className="text-[10px] font-bold text-gray-400 uppercase mb-1.5">{t.textToolbar.noteColor}</p>
                <div className="grid grid-cols-4 gap-1.5">
                  {STICKY_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        onStickyColorChange(c);
                        setShowStickyColorPicker(false);
                      }}
                      className={`w-6 h-6 rounded-lg transition-transform hover:scale-110 border border-black/10 shadow-2xs ${stickyColor === c ? 'ring-2 ring-blue-500 scale-110 ring-offset-1' : ''
                        }`}
                      style={{ backgroundColor: c }}
                      title={c}
                    />
                  ))}
                </div>
                <div className="mt-2 pt-2 border-t border-gray-100 flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-gray-500">{t.common.customColor}:</span>
                  <label
                    className="flex items-center gap-1.5 cursor-pointer"
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <span className="text-[10px] font-mono text-gray-400 uppercase">{stickyColor || '#fef08a'}</span>
                    <div className="relative w-5 h-5 rounded-md p-0.5 bg-gradient-to-tr from-red-500 via-green-500 to-blue-500 hover:scale-110 transition-transform">
                      <input
                        type="color"
                        value={stickyColor || '#fef08a'}
                        onChange={(e) => onStickyColorChange(e.target.value)}
                        className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                      />
                      <div className="w-full h-full rounded-xs border border-white" style={{ backgroundColor: stickyColor || '#fef08a' }} />
                    </div>
                  </label>
                </div>
              </div>
            )}
          </div>
          <div className="w-px h-5 bg-gray-200 mx-0.5" />
        </>
      )}

      <div className="relative">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            const next = !showFontDropdown;
            closeAllDropdowns();
            setShowFontDropdown(next);
          }}
          className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors min-w-[90px] truncate"
          title={t.textToolbar.fontFamily}
        >
          <Type size={12} />
          <span className="truncate max-w-[70px]">{currentFontFamily}</span>
          <ChevronDown size={10} />
        </button>
        {showFontDropdown && (
          <div
            className="absolute top-full left-0 mt-1 bg-white rounded-xl shadow-2xl border border-gray-200 py-1 w-48 max-h-56 overflow-y-auto z-50"
            onMouseDown={(e) => e.stopPropagation()}
          >
            {FONTS.map(font => (
              <button
                key={font}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleSetFont(font)}
                className={`w-full text-left px-3 py-1.5 text-sm hover:bg-blue-50 transition-colors ${currentFontFamily === font ? 'bg-blue-50 text-blue-600 font-semibold' : 'text-gray-700'
                  }`}
                style={{ fontFamily: font }}
              >
                {font}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="w-px h-5 bg-gray-200 mx-0.5" />

      <div className="relative">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            const next = !showSizeDropdown;
            closeAllDropdowns();
            setShowSizeDropdown(next);
          }}
          className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors min-w-[48px]"
          title={t.textToolbar.fontSize}
        >
          <span>{currentFontSize.replace('px', '')}</span>
          <ChevronDown size={10} />
        </button>
        {showSizeDropdown && (
          <div
            className="absolute top-full left-0 mt-1 bg-white rounded-xl shadow-2xl border border-gray-200 py-1 w-20 max-h-56 overflow-y-auto z-50"
            onMouseDown={(e) => e.stopPropagation()}
          >
            {FONT_SIZES.map(size => (
              <button
                key={size}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleSetSize(size)}
                className={`w-full text-center px-2 py-1.5 text-sm hover:bg-blue-50 transition-colors ${currentFontSize === size ? 'bg-blue-50 text-blue-600 font-semibold' : 'text-gray-700'
                  }`}
              >
                {size.replace('px', '')}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="w-px h-5 bg-gray-200 mx-0.5" />

      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={handleToggleBold}
        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${isBold ? 'bg-zinc-900 text-white font-bold shadow-2xs' : 'text-zinc-600 hover:bg-stone-100'
          }`}
        title={t.textToolbar.bold}
      >
        <Bold size={14} />
      </button>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={handleToggleItalic}
        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${isItalic ? 'bg-zinc-900 text-white shadow-2xs' : 'text-zinc-600 hover:bg-stone-100'
          }`}
        title={t.textToolbar.italic}
      >
        <Italic size={14} />
      </button>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={handleToggleUnderline}
        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${isUnderline ? 'bg-zinc-900 text-white shadow-2xs' : 'text-zinc-600 hover:bg-stone-100'
          }`}
        title={t.textToolbar.underline}
      >
        <Underline size={14} />
      </button>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={handleToggleStrike}
        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${isStrike ? 'bg-zinc-900 text-white shadow-2xs' : 'text-zinc-600 hover:bg-stone-100'
          }`}
        title={t.textToolbar.strikethrough}
      >
        <Strikethrough size={14} />
      </button>

      <div className="w-px h-5 bg-gray-200 mx-0.5" />

      <div className="relative">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            const next = !showColorPicker;
            closeAllDropdowns();
            setShowColorPicker(next);
          }}
          className="p-1.5 rounded-lg transition-colors text-gray-600 hover:bg-gray-100 relative"
          title={t.textToolbar.textColor}
        >
          <Palette size={14} />
          <div
            className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-3 h-0.5 rounded-full"
            style={{ backgroundColor: currentColor }}
          />
        </button>
        {showColorPicker && (
          <div
            className="absolute top-full left-1/2 -translate-x-1/2 mt-1 bg-white rounded-xl shadow-2xl border border-gray-200 p-2.5 z-50 w-[180px]"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <p className="text-[10px] font-bold text-gray-400 uppercase mb-1.5">{t.textToolbar.textColor}</p>
            <div className="grid grid-cols-6 gap-1.5">
              {TEXT_COLORS.map(color => (
                <button
                  key={color}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSetColor(color)}
                  className={`w-5 h-5 rounded-full border transition-transform hover:scale-125 ${currentColor === color ? 'ring-2 ring-blue-500 ring-offset-1 scale-110' : 'border-gray-200'
                    }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
            <div className="mt-2 pt-2 border-t border-gray-100 flex items-center justify-between">
              <span className="text-[10px] font-semibold text-gray-500">{t.common.customColor}:</span>
              <label className="flex items-center gap-1.5 cursor-pointer" onMouseDown={(e) => e.stopPropagation()}>
                <span className="text-[10px] font-mono text-gray-400 uppercase">{currentColor}</span>
                <div className="relative w-5 h-5 rounded-full p-0.5 bg-gradient-to-tr from-red-500 via-green-500 to-blue-500 hover:scale-110 transition-transform">
                  <input
                    type="color"
                    value={currentColor}
                    onChange={(e) => handleSetColor(e.target.value, false)}
                    className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                  />
                  <div className="w-full h-full rounded-full border border-white" style={{ backgroundColor: currentColor }} />
                </div>
              </label>
            </div>
          </div>
        )}
      </div>

      {editor && (
        <div className="relative">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const next = !showHighlightPicker;
              closeAllDropdowns();
              setShowHighlightPicker(next);
            }}
            className={`p-1.5 rounded-lg transition-colors ${editor.isActive('highlight') ? 'bg-yellow-100 text-yellow-700' : 'text-gray-600 hover:bg-gray-100'
              }`}
            title={t.textToolbar.highlightColor}
          >
            <Highlighter size={14} />
          </button>
          {showHighlightPicker && (
            <div
              className="absolute top-full left-1/2 -translate-x-1/2 mt-1 bg-white rounded-xl shadow-2xl border border-gray-200 p-2.5 z-50 w-[180px]"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <p className="text-[10px] font-bold text-gray-400 uppercase mb-1.5">{t.textToolbar.highlightColor}</p>
              <div className="grid grid-cols-6 gap-1.5">
                {HIGHLIGHT_COLORS.map(color => (
                  <button
                    key={color}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      if (color === 'transparent') {
                        editor.chain().focus().unsetHighlight().run();
                      } else {
                        editor.chain().focus().toggleHighlight({ color }).run();
                      }
                      setShowHighlightPicker(false);
                    }}
                    className={`w-5 h-5 rounded-md border transition-transform hover:scale-125 relative flex items-center justify-center ${color === 'transparent' ? 'border-gray-300' : 'border-gray-200'
                      }`}
                    style={{ backgroundColor: color === 'transparent' ? '#ffffff' : color }}
                  >
                    {color === 'transparent' && (
                      <div className="w-full h-0.5 bg-red-500 rotate-45" />
                    )}
                  </button>
                ))}
              </div>
              <div className="mt-2 pt-2 border-t border-gray-100 flex items-center justify-between">
                <span className="text-[10px] font-semibold text-gray-500">{t.textToolbar.customHighlight}</span>
                <label className="flex items-center gap-1.5 cursor-pointer" onMouseDown={(e) => e.stopPropagation()}>
                  <div className="relative w-5 h-5 rounded-md p-0.5 bg-gradient-to-tr from-red-500 via-green-500 to-blue-500 hover:scale-110 transition-transform">
                    <input
                      type="color"
                      defaultValue="#fef08a"
                      onChange={(e) => {
                        editor.chain().focus().setHighlight({ color: e.target.value }).run();
                      }}
                      className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                    />
                    <div className="w-full h-full rounded-xs border border-white bg-yellow-200" />
                  </div>
                </label>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="w-px h-5 bg-gray-200 mx-0.5" />

      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => handleSetAlign('left')}
        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${currentAlign === 'left' ? 'bg-zinc-900 text-white shadow-2xs' : 'text-zinc-600 hover:bg-stone-100'
          }`}
        title={t.textToolbar.alignLeft}
      >
        <AlignLeft size={14} />
      </button>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => handleSetAlign('center')}
        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${currentAlign === 'center' ? 'bg-zinc-900 text-white shadow-2xs' : 'text-zinc-600 hover:bg-stone-100'
          }`}
        title={t.textToolbar.alignCenter}
      >
        <AlignCenter size={14} />
      </button>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => handleSetAlign('right')}
        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${currentAlign === 'right' ? 'bg-zinc-900 text-white shadow-2xs' : 'text-zinc-600 hover:bg-stone-100'
          }`}
        title={t.textToolbar.alignRight}
      >
        <AlignRight size={14} />
      </button>

      {editor && (
        <>
          <div className="w-px h-5 bg-gray-200 mx-0.5" />
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            className={`p-1.5 rounded-lg transition-colors ${editor.isActive('bulletList') ? 'bg-blue-100 text-blue-700' : 'text-gray-600 hover:bg-gray-100'
              }`}
            title={t.textToolbar.bulletList}
          >
            <List size={14} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            className={`p-1.5 rounded-lg transition-colors ${editor.isActive('orderedList') ? 'bg-blue-100 text-blue-700' : 'text-gray-600 hover:bg-gray-100'
              }`}
            title={t.textToolbar.orderedList}
          >
            <ListOrdered size={14} />
          </button>
        </>
      )}

      {editor && (
        <>
          <div className="w-px h-5 bg-gray-200 mx-0.5" />
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const next = !showLinkInput;
                closeAllDropdowns();
                if (editor.isActive('link')) {
                  editor.chain().focus().unsetLink().run();
                } else {
                  setShowLinkInput(next);
                  const previousUrl = editor.getAttributes('link').href || '';
                  setLinkUrl(previousUrl);
                }
              }}
              className={`p-1.5 rounded-lg transition-colors ${editor.isActive('link') ? 'bg-blue-100 text-blue-700' : 'text-gray-600 hover:bg-gray-100'
                }`}
              title={t.textToolbar.addLink}
            >
              <LinkIcon size={14} />
            </button>
            {showLinkInput && (
              <div
                className="absolute top-full right-0 mt-1 bg-white rounded-xl shadow-2xl border border-gray-200 p-2.5 z-50 flex items-center gap-1.5 w-64"
                onMouseDown={(e) => e.stopPropagation()}
              >
                <input
                  type="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 text-xs border border-gray-200 rounded-lg px-2 py-1.5 outline-none focus:ring-2 focus:ring-blue-500"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSetLink();
                    e.stopPropagation();
                  }}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleSetLink}
                  className="px-2.5 py-1.5 bg-blue-500 text-white text-xs font-semibold rounded-lg hover:bg-blue-600 transition-colors"
                >
                  {t.textToolbar.addLinkButton}
                </button>
                <button
                  type="button"
                  onClick={() => { setShowLinkInput(false); setLinkUrl(''); }}
                  className="p-1 text-gray-400 hover:text-gray-600"
                >
                  <X size={12} />
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {(onBringToFront || onSendToBack || onToggleLock) && (
        <>
          <div className="w-px h-5 bg-gray-200 mx-0.5" />
          {onBringToFront && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onBringToFront}
              className="p-1.5 rounded-lg text-gray-600 hover:text-blue-600 hover:bg-blue-50 transition-colors"
              title={t.textToolbar.bringToFront}
            >
              <BringToFront size={14} />
            </button>
          )}
          {onSendToBack && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onSendToBack}
              className="p-1.5 rounded-lg text-gray-600 hover:text-blue-600 hover:bg-blue-50 transition-colors"
              title={t.textToolbar.sendToBack}
            >
              <SendToBack size={14} />
            </button>
          )}
          {onToggleLock && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onToggleLock}
              className="p-1.5 rounded-lg text-gray-600 hover:text-amber-600 hover:bg-amber-50 transition-colors"
              title={t.textToolbar.lockTooltip}
            >
              <Lock size={14} />
            </button>
          )}
        </>
      )}

      {onDelete && (
        <>
          <div className="w-px h-5 bg-gray-200 mx-0.5" />
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onDelete}
            className="p-1.5 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors"
            title={t.textToolbar.deleteTooltip}
          >
            <Trash2 size={14} />
          </button>
        </>
      )}
    </div>
  );
}
