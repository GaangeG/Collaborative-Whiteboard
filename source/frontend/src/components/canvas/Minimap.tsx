'use client';

import { useEffect, useMemo, useRef } from 'react';
import { BackgroundSettings, BoardComment, BoardElement, useBoardStore } from '@/store/useBoardStore';
import { useTranslation } from '@/store/useLanguageStore';
import { CENTER_SHAPES, getElementBounds } from '@/utils/canvasGeometry';
import { X } from 'lucide-react';

const MAP_W = 224;
const MAP_H = 144;
const INNER_PAD = 10;

interface MinimapProps {
  elements: BoardElement[];
  comments?: BoardComment[];
  background: BackgroundSettings;
  stagePos: { x: number; y: number };
  scale: number;
  viewportWidth: number;
  viewportHeight: number;
  onNavigate: (nextStagePos: { x: number; y: number }) => void;
  onClose: () => void;
}

export default function Minimap({
  elements,
  comments: commentsProp,
  background,
  stagePos,
  scale,
  viewportWidth,
  viewportHeight,
  onNavigate,
  onClose,
}: MinimapProps) {
  const storeComments = useBoardStore((state) => state.comments);
  const comments = commentsProp ?? storeComments;
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDraggingRef = useRef(false);

  const transform = useMemo(() => {
    const viewX = -stagePos.x / scale;
    const viewY = -stagePos.y / scale;
    const viewW = viewportWidth / scale;
    const viewH = viewportHeight / scale;

    let minX = viewX;
    let minY = viewY;
    let maxX = viewX + viewW;
    let maxY = viewY + viewH;

    for (const el of elements) {
      const b = getElementBounds(el);
      if (!b) continue;
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.right);
      maxY = Math.max(maxY, b.bottom);
    }

    for (const c of comments) {
      minX = Math.min(minX, c.x - 20);
      minY = Math.min(minY, c.y - 20);
      maxX = Math.max(maxX, c.x + 20);
      maxY = Math.max(maxY, c.y + 20);
    }

    const pad = 120;
    minX -= pad;
    minY -= pad;
    maxX += pad;
    maxY += pad;

    const worldW = Math.max(200, maxX - minX);
    const worldH = Math.max(200, maxY - minY);
    const mapScale = Math.min(
      (MAP_W - INNER_PAD * 2) / worldW,
      (MAP_H - INNER_PAD * 2) / worldH
    );
    const offsetX = (MAP_W - worldW * mapScale) / 2 - minX * mapScale;
    const offsetY = (MAP_H - worldH * mapScale) / 2 - minY * mapScale;

    return { mapScale, offsetX, offsetY, viewX, viewY, viewW, viewH };
  }, [elements, comments, stagePos.x, stagePos.y, scale, viewportWidth, viewportHeight]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    canvas.width = MAP_W * dpr;
    canvas.height = MAP_H * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, MAP_W, MAP_H);

    ctx.fillStyle = background.bgColor || '#f8fafc';
    ctx.fillRect(0, 0, MAP_W, MAP_H);

    const { mapScale, offsetX, offsetY, viewX, viewY, viewW, viewH } = transform;
    const toX = (wx: number) => wx * mapScale + offsetX;
    const toY = (wy: number) => wy * mapScale + offsetY;

    for (const el of elements) {
      if (el.type === 'eraser') continue;
      const elOpacity =
        typeof el.opacity === 'number' ? Math.max(0.1, Math.min(1, el.opacity)) : 1;

      if (el.points && el.points.length >= 4) {
        const ox = (el.x as number) || 0;
        const oy = (el.y as number) || 0;
        const sx = (el.scaleX as number) || 1;
        const sy = (el.scaleY as number) || 1;
        ctx.save();
        ctx.strokeStyle = (el.strokeColor as string) || '#18181b';
        ctx.lineWidth = Math.max(1, ((el.strokeWidth as number) || 2) * mapScale);
        ctx.globalAlpha = (el.type === 'highlighter' ? 0.45 : 0.9) * elOpacity;
        if (el.strokeStyle === 'dashed') ctx.setLineDash([4, 3]);
        else if (el.strokeStyle === 'dotted') ctx.setLineDash([1.5, 2.5]);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let i = 0; i < el.points.length; i += 2) {
          const px = toX(ox + el.points[i] * sx);
          const py = toY(oy + el.points[i + 1] * sy);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
        continue;
      }

      const b = getElementBounds(el);
      if (!b) continue;

      const x = toX(b.x);
      const y = toY(b.y);
      const w = Math.max(2, b.width * mapScale);
      const h = Math.max(2, b.height * mapScale);

      ctx.save();
      ctx.globalAlpha = elOpacity;
      if (el.strokeStyle === 'dashed') ctx.setLineDash([3, 2]);
      else if (el.strokeStyle === 'dotted') ctx.setLineDash([1, 2]);
      if (CENTER_SHAPES.includes(el.type)) {
        const r = Math.max(1.5, Math.min(w, h) / 2);
        ctx.beginPath();
        ctx.arc(x + w / 2, y + h / 2, r, 0, Math.PI * 2);
        if (el.fillColor && el.fillColor !== 'transparent') {
          ctx.fillStyle = el.fillColor as string;
          ctx.fill();
        }
        ctx.strokeStyle = (el.strokeColor as string) || '#52525b';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (el.type === 'image') {
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, w, h);
      } else if (el.type === 'text') {
        ctx.fillStyle = (el.textColor as string) || '#18181b';
        ctx.globalAlpha = 0.7 * elOpacity;
        ctx.fillRect(x, y, w, Math.max(2, Math.min(h, 4)));
      } else {
        if (el.fillColor && el.fillColor !== 'transparent') {
          ctx.fillStyle = el.fillColor as string;
          ctx.fillRect(x, y, w, h);
        } else if (el.type === 'sticky') {
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(x, y, w, h);
        }
        ctx.strokeStyle = (el.strokeColor as string) || '#52525b';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, w, h);
      }
      ctx.restore();
    }

    for (const c of comments) {
      ctx.save();
      ctx.fillStyle = c.resolved ? '#10b981' : c.authorColor || '#0d9488';
      ctx.beginPath();
      ctx.arc(toX(c.x), toY(c.y), 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const vx = toX(viewX);
    const vy = toY(viewY);
    const vw = viewW * mapScale;
    const vh = viewH * mapScale;

    ctx.save();
    ctx.fillStyle = 'rgba(13, 148, 136, 0.14)';
    ctx.fillRect(vx, vy, vw, vh);
    ctx.strokeStyle = '#0d9488';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(vx, vy, vw, vh);
    ctx.restore();
  }, [elements, comments, background.bgColor, transform]);

  const navContextRef = useRef({
    transform,
    scale,
    viewportWidth,
    viewportHeight,
    onNavigate,
  });

  useEffect(() => {
    navContextRef.current = {
      transform,
      scale,
      viewportWidth,
      viewportHeight,
      onNavigate,
    };
  }, [transform, scale, viewportWidth, viewportHeight, onNavigate]);

  const navigateFromClientPoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { transform: tr, scale: s, viewportWidth: vw, viewportHeight: vh, onNavigate: nav } =
      navContextRef.current;
    const rect = canvas.getBoundingClientRect();
    const localX = Math.max(0, Math.min(MAP_W, clientX - rect.left));
    const localY = Math.max(0, Math.min(MAP_H, clientY - rect.top));
    const worldX = (localX - tr.offsetX) / tr.mapScale;
    const worldY = (localY - tr.offsetY) / tr.mapScale;
    nav({
      x: vw / 2 - worldX * s,
      y: vh / 2 - worldY * s,
    });
  };

  useEffect(() => {
    const handleMove = (e: MouseEvent) => {
      if (!isDraggingRef.current) return;
      navigateFromClientPoint(e.clientX, e.clientY);
    };
    const handleUp = () => {
      isDraggingRef.current = false;
    };
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, []);

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed bottom-20 right-5 z-40 studio-popover rounded-2xl p-2 shadow-xl animate-in fade-in slide-in-from-bottom-2 duration-150 select-none"
    >
      <div className="flex items-center justify-between px-1 pb-1.5">
        <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
          {t.canvas.minimapTitle}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="p-0.5 text-zinc-400 hover:text-zinc-800 rounded-md transition-colors cursor-pointer"
          title={t.common.close}
        >
          <X size={12} />
        </button>
      </div>
      <canvas
        ref={canvasRef}
        style={{ width: MAP_W, height: MAP_H }}
        onMouseDown={(e) => {
          e.stopPropagation();
          isDraggingRef.current = true;
          navigateFromClientPoint(e.clientX, e.clientY);
        }}
        className="rounded-xl border border-zinc-200/90 cursor-crosshair block"
      />
    </div>
  );
}
