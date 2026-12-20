'use client';

import { useEditor, EditorContent, Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import { TextStyle } from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import FontFamily from '@tiptap/extension-font-family';
import { Extension } from '@tiptap/core';
import { useEffect, useRef, useCallback } from 'react';
import InlineTextToolbar from '@/components/toolbar/InlineTextToolbar';
import { useBoardStore } from '@/store/useBoardStore';
import { useTranslation } from '@/store/useLanguageStore';

const FontSize = Extension.create({
  name: 'fontSize',
  addOptions() {
    return { types: ['textStyle'] };
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (element: HTMLElement) => element.style.fontSize?.replace(/['"]+/g, ''),
            renderHTML: (attributes: Record<string, string | null>) => {
              if (!attributes.fontSize) return {};
              return { style: `font-size: ${attributes.fontSize}` };
            },
          },
        },
      },
    ];
  },
});

export interface TextSavedStyles {
  fontFamily: string;
  fontSize: number;
  textColor: string;
  textAlign: 'left' | 'center' | 'right';
  fontStyle: string;
  textDecoration: string;
}

export interface RichTextEditorProps {
  x: number;
  y: number;
  scale: number;
  stagePos: { x: number; y: number };
  initialContent: string;
  initialRichContent?: string;
  fontFamily: string;
  fontStyle: string;
  textDecoration?: string;
  fontSize: number;
  textColor: string;
  textAlign: 'left' | 'center' | 'right';
  lineHeight: number;
  isSticky: boolean;
  stickyWidth?: number;
  stickyHeight?: number;
  textWidth?: number;
  stickyColor?: string;
  onStickyColorChange?: (color: string) => void;
  onDelete?: () => void;
  onLiveUpdate?: (text: string, richContent: string, styles: TextSavedStyles) => void;
  onSave: (text: string, richContent: string, styles: TextSavedStyles) => void;
}

interface TiptapJSONNode {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
  content?: TiptapJSONNode[];
}

function serializeTiptapToPlainText(json: TiptapJSONNode | null | undefined): string {
  if (!json || !json.content) return '';

  function processNode(node: TiptapJSONNode): string {
    if (node.type === 'text') {
      return node.text || '';
    }

    if (node.type === 'paragraph') {
      return (node.content || []).map((c) => processNode(c)).join('');
    }

    if (node.type === 'bulletList') {
      return (node.content || [])
        .map((li) => '• ' + (li.content || []).map((c) => processNode(c)).join(''))
        .join('\n');
    }

    if (node.type === 'orderedList') {
      return (node.content || [])
        .map((li, idx) => `${idx + 1}. ` + (li.content || []).map((c) => processNode(c)).join(''))
        .join('\n');
    }

    if (node.type === 'listItem') {
      return (node.content || []).map((c) => processNode(c)).join('');
    }

    if (node.type === 'heading') {
      return (node.content || []).map((c) => processNode(c)).join('');
    }

    if (node.content && Array.isArray(node.content)) {
      return node.content.map((c) => processNode(c)).join('\n');
    }

    return '';
  }

  return json.content.map((block) => processNode(block)).join('\n');
}

function buildDefaultDoc(
  plainText: string,
  fontFamily: string,
  fontSize: number,
  textColor: string,
  textAlign: 'left' | 'center' | 'right',
  fontStyle: string,
  textDecoration: string
): TiptapJSONNode {
  const marks: Array<{ type: string; attrs?: Record<string, unknown> }> = [
    {
      type: 'textStyle',
      attrs: {
        fontFamily,
        fontSize: `${fontSize}px`,
        color: textColor,
      },
    },
  ];
  if (fontStyle.includes('bold')) marks.push({ type: 'bold' });
  if (fontStyle.includes('italic')) marks.push({ type: 'italic' });
  if (textDecoration.includes('underline')) marks.push({ type: 'underline' });
  if (textDecoration.includes('line-through')) marks.push({ type: 'strike' });

  const lines = (plainText || '').split('\n');
  return {
    type: 'doc',
    content: lines.map((line) => ({
      type: 'paragraph',
      attrs: { textAlign },
      content: line ? [{ type: 'text', text: line, marks }] : [],
    })),
  };
}

export default function RichTextEditor({
  x,
  y,
  scale,
  stagePos,
  initialContent,
  initialRichContent,
  fontFamily,
  fontStyle,
  textDecoration = '',
  fontSize,
  textColor,
  textAlign,
  lineHeight,
  isSticky,
  stickyWidth = 160,
  stickyHeight = 160,
  textWidth,
  stickyColor,
  onStickyColorChange,
  onDelete,
  onLiveUpdate,
  onSave,
}: RichTextEditorProps) {
  const { t } = useTranslation();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const isSaving = useRef(false);
  const onSaveRef = useRef<() => void>(() => {});
  const onLiveUpdateRef = useRef(onLiveUpdate);

  useEffect(() => {
    onLiveUpdateRef.current = onLiveUpdate;
  }, [onLiveUpdate]);

  const latestContentRef = useRef<{ plainText: string; richContent: string; styles: TextSavedStyles }>({
    plainText: initialContent || '',
    richContent: initialRichContent || '',
    styles: {
      fontFamily,
      fontSize,
      textColor,
      textAlign,
      fontStyle,
      textDecoration,
    },
  });

  const extractEditorSnapshot = useCallback(
    (ed: Editor) => {
      const json = ed.getJSON() as TiptapJSONNode;
      const richContent = JSON.stringify(json);
      const plainText = serializeTiptapToPlainText(json) || ed.getText();

      const textStyleAttrs = ed.getAttributes('textStyle') || {};
      const updatedFontFamily = (textStyleAttrs.fontFamily as string) || latestContentRef.current.styles.fontFamily || fontFamily;

      let updatedFontSize = latestContentRef.current.styles.fontSize || fontSize;
      if (textStyleAttrs.fontSize) {
        const parsed = parseInt(String(textStyleAttrs.fontSize), 10);
        if (!isNaN(parsed) && parsed > 0) updatedFontSize = parsed;
      }

      const updatedColor = (textStyleAttrs.color as string) || latestContentRef.current.styles.textColor || textColor;

      let updatedAlign: 'left' | 'center' | 'right' = latestContentRef.current.styles.textAlign || textAlign;
      if (ed.isActive({ textAlign: 'center' })) updatedAlign = 'center';
      else if (ed.isActive({ textAlign: 'right' })) updatedAlign = 'right';
      else if (ed.isActive({ textAlign: 'left' })) updatedAlign = 'left';

      const isBold = ed.isActive('bold');
      const isItalic = ed.isActive('italic');
      let updatedFontStyle = 'normal';
      if (isBold && isItalic) updatedFontStyle = 'bold italic';
      else if (isBold) updatedFontStyle = 'bold';
      else if (isItalic) updatedFontStyle = 'italic';

      const isUnderline = ed.isActive('underline');
      const isStrike = ed.isActive('strike');
      const decParts: string[] = [];
      if (isUnderline) decParts.push('underline');
      if (isStrike) decParts.push('line-through');
      const updatedDecoration = decParts.join(' ');

      const styles: TextSavedStyles = {
        fontFamily: updatedFontFamily,
        fontSize: updatedFontSize,
        textColor: updatedColor,
        textAlign: updatedAlign,
        fontStyle: updatedFontStyle,
        textDecoration: updatedDecoration,
      };

      return { plainText, richContent, styles };
    },
    [fontFamily, fontSize, textColor, textAlign]
  );

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      TextStyle,
      FontFamily,
      FontSize,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: 'text-blue-500 underline cursor-pointer',
        },
      }),
      Placeholder.configure({
        placeholder: isSticky ? t.canvas.stickyPlaceholder : t.canvas.textPlaceholder,
      }),
    ],
    content: initialRichContent
      ? (() => {
          try {
            return JSON.parse(initialRichContent);
          } catch {
            return buildDefaultDoc(initialContent, fontFamily, fontSize, textColor, textAlign, fontStyle, textDecoration);
          }
        })()
      : buildDefaultDoc(initialContent, fontFamily, fontSize, textColor, textAlign, fontStyle, textDecoration),
    editorProps: {
      attributes: {
        class: 'outline-none w-full',
        style: `font-family: ${fontFamily}; color: ${textColor}; font-size: ${fontSize}px; line-height: ${lineHeight}; text-align: ${textAlign}; font-weight: ${fontStyle.includes('bold') ? 'bold' : 'normal'}; font-style: ${fontStyle.includes('italic') ? 'italic' : 'normal'}; text-decoration: ${textDecoration};`,
      },
      handleKeyDown: (_view, event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          onSaveRef.current();
          return true;
        }
        event.stopPropagation();
        return false;
      },
    },
    onCreate: ({ editor: ed }) => {
      let chain = ed.chain().focus('end').setFontFamily(fontFamily).setMark('textStyle', { fontSize: `${fontSize}px` }).setColor(textColor).setTextAlign(textAlign);
      if (fontStyle.includes('bold') && !ed.isActive('bold')) chain = chain.setBold();
      if (fontStyle.includes('italic') && !ed.isActive('italic')) chain = chain.setItalic();
      if (textDecoration.includes('underline') && !ed.isActive('underline')) chain = chain.setUnderline();
      if (textDecoration.includes('line-through') && !ed.isActive('strike')) chain = chain.setStrike();
      chain.run();
    },
    onTransaction: ({ editor: ed, transaction }) => {
      if (!transaction.docChanged && !transaction.storedMarksSet) return;
      try {
        const snapshot = extractEditorSnapshot(ed);
        latestContentRef.current = snapshot;
        if (onLiveUpdateRef.current) {
          onLiveUpdateRef.current(snapshot.plainText, snapshot.richContent, snapshot.styles);
        }
      } catch {
        // Ignore during fast typing
      }
    },
    autofocus: 'end',
  });

  const handleSave = useCallback(() => {
    if (isSaving.current) return;
    isSaving.current = true;

    let { plainText, richContent, styles: currentStyles } = latestContentRef.current;

    if (editor && !editor.isDestroyed) {
      try {
        const snapshot = extractEditorSnapshot(editor);
        plainText = snapshot.plainText;
        richContent = snapshot.richContent;
        currentStyles = snapshot.styles;
      } catch {
        // Fallback to latestContentRef
      }
    }

    onSave(plainText, richContent, currentStyles);
  }, [editor, extractEditorSnapshot, onSave]);

  useEffect(() => {
    onSaveRef.current = handleSave;
  }, [handleSave]);

  useEffect(() => {
    useBoardStore.getState().setIsEditingText(true);
    return () => {
      useBoardStore.getState().setIsEditingText(false);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      if (wrapperRef.current && wrapperRef.current.contains(target)) {
        return;
      }
      if (target.closest('[data-dropdown-portal]') || target.closest('[data-toolbar-portal]')) {
        return;
      }
      onSaveRef.current();
    };

    const timer = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('contextmenu', handleClickOutside);
    }, 0);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('contextmenu', handleClickOutside);
    };
  }, []);

  if (!editor) return null;

  const screenX = isSticky ? (x + 12) * scale + stagePos.x : x * scale + stagePos.x;
  const screenY = isSticky ? (y + 12) * scale + stagePos.y : y * scale + stagePos.y;

  const containerStyle = isSticky
    ? {
        position: 'absolute' as const,
        top: screenY,
        left: screenX,
        width: `${stickyWidth - 24}px`,
        height: `${stickyHeight - 24}px`,
        transformOrigin: '0 0',
        transform: `scale(${scale})`,
        zIndex: 1000,
        background: 'transparent',
      }
    : {
        position: 'absolute' as const,
        top: screenY,
        left: screenX,
        transformOrigin: '0 0',
        transform: `scale(${scale})`,
        width: textWidth ? `${textWidth}px` : 'auto',
        minWidth: '80px',
        minHeight: `${fontSize * lineHeight}px`,
        zIndex: 1000,
        background: 'transparent',
      };

  return (
    <div ref={wrapperRef} className="rich-text-editor-wrapper">
      <InlineTextToolbar
        editor={editor}
        scale={scale}
        editorY={screenY}
        editorX={screenX}
        isSticky={isSticky}
        stickyColor={stickyColor}
        onStickyColorChange={onStickyColorChange}
        onDelete={onDelete}
      />

      <div
        style={containerStyle}
        className={`rich-text-editor-container ${isSticky ? 'sticky-editor' : 'free-text-editor'}`}
        onKeyDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <EditorContent
          editor={editor}
          className="tiptap-editor-content"
          style={{
            width: '100%',
            height: isSticky ? '100%' : 'auto',
            overflow: isSticky ? 'auto' : 'visible',
            display: isSticky ? 'flex' : 'block',
            flexDirection: isSticky ? 'column' : undefined,
            justifyContent: isSticky ? 'center' : undefined,
          }}
        />
      </div>
    </div>
  );
}
