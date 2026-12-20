'use client';

import { useEffect, useRef, useState } from 'react';
import { BoardElement, useBoardStore } from '@/store/useBoardStore';
import { useTranslation } from '@/store/useLanguageStore';
import { getDefaultLabelColor, getShapeLabelBox } from '@/utils/canvasGeometry';

interface ShapeLabelEditorProps {
  element: BoardElement;
  scale: number;
  stagePos: { x: number; y: number };
  bgColor: string;
  onSave: (label: string, labelColor: string, labelFontSize: number) => void;
}

export default function ShapeLabelEditor({
  element,
  scale,
  stagePos,
  bgColor,
  onSave,
}: ShapeLabelEditorProps) {
  const { t } = useTranslation();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const savedRef = useRef(false);

  const labelColor =
    (element.labelColor as string) ||
    getDefaultLabelColor(element.fillColor as string | undefined, bgColor);
  const labelFontSize = (element.labelFontSize as number) || 16;

  const [value, setValue] = useState<string>((element.label as string) || '');
  const valueRef = useRef(value);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(() => {
    useBoardStore.getState().setIsEditingText(true);
    const ta = textareaRef.current;
    if (ta) {
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }
    return () => {
      useBoardStore.getState().setIsEditingText(false);
    };
  }, []);

  const commit = () => {
    if (savedRef.current) return;
    savedRef.current = true;
    onSave(valueRef.current.trim(), labelColor, labelFontSize);
  };

  const box = getShapeLabelBox(element);
  const localCenterX = box.x + box.width / 2;
  const localCenterY = box.y + box.height / 2;
  const rotation = (element.rotation as number) || 0;
  const rad = (rotation * Math.PI) / 180;
  const worldCenterX =
    ((element.x as number) || 0) +
    localCenterX * Math.cos(rad) -
    localCenterY * Math.sin(rad);
  const worldCenterY =
    ((element.y as number) || 0) +
    localCenterX * Math.sin(rad) +
    localCenterY * Math.cos(rad);

  const screenX = worldCenterX * scale + stagePos.x;
  const screenY = worldCenterY * scale + stagePos.y;
  const screenW = Math.max(72, box.width * scale);
  const screenH = Math.max(36, box.height * scale);
  const scaledFontSize = Math.max(10, labelFontSize * scale);

  const lineCount = Math.max(1, value.split('\n').length);
  const estimatedRowsHeight = Math.min(screenH, lineCount * scaledFontSize * 1.35 + 8);

  return (
    <div
      className="fixed z-[1200] flex items-center justify-center pointer-events-auto rounded-lg ring-1 ring-teal-500/70 bg-transparent"
      style={{
        left: `${screenX}px`,
        top: `${screenY}px`,
        width: `${screenW}px`,
        height: `${screenH}px`,
        transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
      }}
      onMouseDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
            e.preventDefault();
            commit();
          }
        }}
        placeholder={t.canvas.shapeLabelPlaceholder}
        style={{
          color: labelColor,
          fontSize: `${scaledFontSize}px`,
          lineHeight: 1.3,
          fontFamily: 'Arial, sans-serif',
          height: `${Math.max(scaledFontSize * 1.45, estimatedRowsHeight)}px`,
          maxHeight: `${screenH}px`,
        }}
        className="w-full resize-none overflow-hidden bg-transparent text-center outline-none px-1 placeholder:text-zinc-400/70"
      />
    </div>
  );
}
