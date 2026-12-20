import Konva from 'konva';
import { BackgroundSettings, BackgroundType, BoardElement } from '@/store/useBoardStore';

const VALID_BG_TYPES: BackgroundType[] = ['plain', 'grid', 'dots', 'lines'];
const GRID_STEP = 20;
const EXPORT_PADDING = 48;
const MAX_EXPORT_PIXELS = 4096;

export interface BoardBackupFile {
  app: 'atelier-board';
  version: number;
  exportedAt: string;
  title: string;
  background: BackgroundSettings;
  elements: BoardElement[];
}

export interface ParsedBoardBackup {
  title?: string;
  background?: Partial<BackgroundSettings>;
  elements: BoardElement[];
}

export function sanitizeFilename(raw: string, fallback: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1F]+/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 64);
  return cleaned || fallback;
}

function drawBackgroundPattern(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  worldOriginX: number,
  worldOriginY: number,
  pixelRatio: number,
  background: BackgroundSettings
): void {
  ctx.fillStyle = background.bgColor || '#f8fafc';
  ctx.fillRect(0, 0, canvasW, canvasH);

  if (background.type === 'plain') return;

  const step = GRID_STEP * pixelRatio;
  if (step < 4) return;

  const offsetX = (((-worldOriginX % GRID_STEP) + GRID_STEP) % GRID_STEP) * pixelRatio;
  const offsetY = (((-worldOriginY % GRID_STEP) + GRID_STEP) % GRID_STEP) * pixelRatio;
  const patternColor = background.patternColor || '#cbd5e1';

  ctx.save();
  if (background.type === 'grid' || background.type === 'lines') {
    ctx.strokeStyle = patternColor;
    ctx.lineWidth = Math.max(1, pixelRatio * 0.75);
    ctx.beginPath();

    if (background.type === 'grid') {
      for (let x = offsetX; x <= canvasW; x += step) {
        const px = Math.round(x) + 0.5;
        ctx.moveTo(px, 0);
        ctx.lineTo(px, canvasH);
      }
    }

    for (let y = offsetY; y <= canvasH; y += step) {
      const py = Math.round(y) + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(canvasW, py);
    }

    ctx.stroke();
  } else if (background.type === 'dots') {
    ctx.fillStyle = patternColor;
    const dotRadius = Math.max(1, pixelRatio * 0.9);
    for (let x = offsetX; x <= canvasW; x += step) {
      for (let y = offsetY; y <= canvasH; y += step) {
        ctx.beginPath();
        ctx.arc(x, y, dotRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

export function exportStageToFullPng(
  stage: Konva.Stage,
  elements: BoardElement[],
  background: BackgroundSettings,
  filenameBase: string,
  fallbackFilename: string
): Promise<void> {
  return new Promise((resolve) => {
    const layer = stage.getLayers()[0];
    if (!layer) {
      resolve();
      return;
    }

    const visibleIds = new Set(
      elements.filter((el) => el.type !== 'eraser').map((el) => el.id)
    );

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    if (visibleIds.size > 0) {
      layer.getChildren().forEach((child) => {
        const nodeId = child.id();
        if (!nodeId || !visibleIds.has(nodeId)) return;
        const rect = child.getClientRect({ relativeTo: layer });
        if (!isFinite(rect.x) || !isFinite(rect.y)) return;
        if (rect.width === 0 && rect.height === 0) return;
        minX = Math.min(minX, rect.x);
        minY = Math.min(minY, rect.y);
        maxX = Math.max(maxX, rect.x + rect.width);
        maxY = Math.max(maxY, rect.y + rect.height);
      });
    }

    const prevPos = stage.position();
    const prevScale = { x: stage.scaleX(), y: stage.scaleY() };

    let exportX: number;
    let exportY: number;
    let exportW: number;
    let exportH: number;

    if (isFinite(minX) && isFinite(minY) && isFinite(maxX) && isFinite(maxY)) {
      exportX = minX - EXPORT_PADDING;
      exportY = minY - EXPORT_PADDING;
      exportW = Math.max(120, maxX - minX + EXPORT_PADDING * 2);
      exportH = Math.max(120, maxY - minY + EXPORT_PADDING * 2);
    } else {
      const curScale = prevScale.x || 1;
      exportX = -prevPos.x / curScale;
      exportY = -prevPos.y / curScale;
      exportW = Math.max(120, stage.width() / curScale);
      exportH = Math.max(120, stage.height() / curScale);
    }

    const maxSide = Math.max(exportW, exportH);
    const pixelRatio = Math.min(2, Math.max(0.5, MAX_EXPORT_PIXELS / maxSide));

    stage.position({ x: -exportX, y: -exportY });
    stage.scale({ x: 1, y: 1 });
    stage.batchDraw();

    let stageDataUri = '';
    try {
      stageDataUri = stage.toDataURL({
        x: 0,
        y: 0,
        width: exportW,
        height: exportH,
        pixelRatio,
      });
    } finally {
      stage.position(prevPos);
      stage.scale(prevScale);
      stage.batchDraw();
    }

    if (!stageDataUri) {
      resolve();
      return;
    }

    const img = new window.Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        drawBackgroundPattern(
          ctx,
          canvas.width,
          canvas.height,
          exportX,
          exportY,
          pixelRatio,
          background
        );
        ctx.drawImage(img, 0, 0);

        const finalDataUri = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.download = `${sanitizeFilename(filenameBase, fallbackFilename)}-${Date.now()}.png`;
        link.href = finalDataUri;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
      resolve();
    };
    img.onerror = () => resolve();
    img.src = stageDataUri;
  });
}

export function exportBoardToJson(params: {
  title: string;
  background: BackgroundSettings;
  elements: BoardElement[];
  fallbackFilename: string;
}): void {
  const payload: BoardBackupFile = {
    app: 'atelier-board',
    version: 1,
    exportedAt: new Date().toISOString(),
    title: params.title,
    background: params.background,
    elements: params.elements,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = `${sanitizeFilename(params.title, params.fallbackFilename)}-${Date.now()}.json`;
  link.href = url;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function parseBoardBackupJson(
  rawText: string,
  idGenerator: () => string
): ParsedBoardBackup {
  const parsed: unknown = JSON.parse(rawText);

  let rawElements: unknown[];
  let title: string | undefined;
  let background: Partial<BackgroundSettings> | undefined;

  if (Array.isArray(parsed)) {
    rawElements = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (!Array.isArray(obj.elements)) {
      throw new Error('Missing elements array');
    }
    rawElements = obj.elements;

    if (typeof obj.title === 'string' && obj.title.trim()) {
      title = obj.title.trim();
    }

    if (obj.background && typeof obj.background === 'object') {
      const bg = obj.background as Record<string, unknown>;
      const nextBg: Partial<BackgroundSettings> = {};
      if (typeof bg.type === 'string' && VALID_BG_TYPES.includes(bg.type as BackgroundType)) {
        nextBg.type = bg.type as BackgroundType;
      }
      if (typeof bg.bgColor === 'string' && bg.bgColor.trim()) {
        nextBg.bgColor = bg.bgColor.trim();
      }
      if (typeof bg.patternColor === 'string' && bg.patternColor.trim()) {
        nextBg.patternColor = bg.patternColor.trim();
      }
      if (Object.keys(nextBg).length > 0) {
        background = nextBg;
      }
    }
  } else {
    throw new Error('Invalid JSON backup structure');
  }

  const seenIds = new Set<string>();
  const elements: BoardElement[] = [];

  for (const item of rawElements) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    if (typeof record.type !== 'string' || !record.type.trim()) continue;
    let id = typeof record.id === 'string' && record.id.trim() ? record.id.trim() : idGenerator();
    if (seenIds.has(id)) {
      id = idGenerator();
    }
    seenIds.add(id);
    elements.push({
      ...record,
      id,
      type: record.type,
    });
  }

  return { title, background, elements };
}
