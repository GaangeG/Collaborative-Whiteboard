import Konva from 'konva';
import { BackgroundSettings, BackgroundType, BoardElement } from '@/store/useBoardStore';
import {
  POLYGON_LINE_SHAPES,
  getDefaultLabelColor,
  getShapeLabelBox,
  getUnionBounds,
} from '@/utils/canvasGeometry';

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
  fallbackFilename: string,
  targetIds?: string[]
): Promise<void> {
  return new Promise((resolve) => {
    const layer = stage.getLayers()[0];
    if (!layer) {
      resolve();
      return;
    }

    const targetSet =
      targetIds && targetIds.length > 0 ? new Set(targetIds) : null;

    const visibleIds = new Set(
      elements
        .filter((el) => el.type !== 'eraser' && (!targetSet || targetSet.has(el.id)))
        .map((el) => el.id)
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

    const hiddenNodes: Konva.Node[] = [];
    if (targetSet) {
      layer.getChildren().forEach((child) => {
        const nodeId = child.id();
        if (!nodeId || !targetSet.has(nodeId)) {
          if (child.visible()) {
            child.visible(false);
            hiddenNodes.push(child);
          }
        }
      });
    }

    let stageDataUri = '';
    try {
      stage.position({ x: -exportX, y: -exportY });
      stage.scale({ x: 1, y: 1 });
      stage.batchDraw();

      stageDataUri = stage.toDataURL({
        x: 0,
        y: 0,
        width: exportW,
        height: exportH,
        pixelRatio,
      });
    } finally {
      hiddenNodes.forEach((node) => node.visible(true));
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

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getSvgPolygonPoints(type: string, w: number, h: number): number[] {
  switch (type) {
    case 'triangle':
      return [w / 2, 0, w, h, 0, h];
    case 'right_triangle':
      return [0, 0, 0, h, w, h];
    case 'rhombus':
      return [w / 2, 0, w, h / 2, w / 2, h, 0, h / 2];
    case 'parallelogram':
      return [w * 0.22, 0, w, 0, w * 0.78, h, 0, h];
    case 'trapezoid':
      return [w * 0.2, 0, w * 0.8, 0, w, h, 0, h];
    case 'cross':
      return [
        w * 0.35, 0, w * 0.65, 0, w * 0.65, h * 0.35, w, h * 0.35,
        w, h * 0.65, w * 0.65, h * 0.65, w * 0.65, h, w * 0.35, h,
        w * 0.35, h * 0.65, 0, h * 0.65, 0, h * 0.35, w * 0.35, h * 0.35,
      ];
    case 'speech_bubble':
      return [0, 0, w, 0, w, h * 0.75, w * 0.45, h * 0.75, w * 0.2, h, w * 0.25, h * 0.75, 0, h * 0.75];
    case 'arrow_block':
      return [0, h * 0.28, w * 0.6, h * 0.28, w * 0.6, 0, w, h * 0.5, w * 0.6, h, w * 0.6, h * 0.72, 0, h * 0.72];
    case 'heart': {
      const pts: number[] = [];
      const steps = 40;
      for (let i = 0; i < steps; i++) {
        const t = (i / steps) * Math.PI * 2;
        const rawX = 16 * Math.pow(Math.sin(t), 3);
        const rawY = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        pts.push(((rawX + 16) / 32) * w, ((rawY + 12) / 29) * h);
      }
      return pts;
    }
    default:
      return [0, 0, w, 0, w, h, 0, h];
  }
}

function formatPointsPair(pts: number[]): string {
  const out: string[] = [];
  for (let i = 0; i < pts.length - 1; i += 2) {
    out.push(`${pts[i].toFixed(2)},${pts[i + 1].toFixed(2)}`);
  }
  return out.join(' ');
}

function getSvgDashAttr(el: BoardElement): string {
  const sw = Math.max(2, (el.strokeWidth as number) || 3);
  if (el.strokeStyle === 'dashed') return ` stroke-dasharray="${(sw * 3).toFixed(1)} ${(sw * 2.2).toFixed(1)}"`;
  if (el.strokeStyle === 'dotted') return ` stroke-dasharray="${Math.max(1, sw * 0.5).toFixed(1)} ${(sw * 2.2).toFixed(1)}"`;
  return '';
}

function renderSvgLabel(el: BoardElement, bgColor: string): string {
  const label = ((el.label as string) || '').trim();
  if (!label) return '';
  const box = getShapeLabelBox(el);
  const color = (el.labelColor as string) || getDefaultLabelColor(el.fillColor as string | undefined, bgColor);
  const fontSize = (el.labelFontSize as number) || 16;
  const lines = label.split('\n');
  const cx = box.x + box.width / 2;
  const startY = box.y + box.height / 2 - ((lines.length - 1) * fontSize * 1.2) / 2;
  const tspans = lines
    .map(
      (line, idx) =>
        `<tspan x="${cx.toFixed(1)}" y="${(startY + idx * fontSize * 1.2).toFixed(1)}">${escapeXml(line)}</tspan>`
    )
    .join('');
  return `<text fill="${escapeXml(color)}" font-family="Arial, sans-serif" font-size="${fontSize}" font-weight="600" text-anchor="middle" dominant-baseline="central">${tspans}</text>`;
}

export function exportBoardToSvg(params: {
  title: string;
  background: BackgroundSettings;
  elements: BoardElement[];
  fallbackFilename: string;
}): void {
  const visible = params.elements.filter((el) => el.type !== 'eraser');
  const bounds = getUnionBounds(visible);
  const minX = bounds ? bounds.x - EXPORT_PADDING : 0;
  const minY = bounds ? bounds.y - EXPORT_PADDING : 0;
  const width = bounds ? Math.max(200, bounds.width + EXPORT_PADDING * 2) : 1200;
  const height = bounds ? Math.max(200, bounds.height + EXPORT_PADDING * 2) : 800;

  const bg = params.background;
  const bgColor = bg.bgColor || '#f8fafc';
  const patColor = bg.patternColor || '#cbd5e1';

  const defs: string[] = [];
  if (bg.type === 'grid') {
    defs.push(
      `<pattern id="bg-pattern" width="${GRID_STEP}" height="${GRID_STEP}" patternUnits="userSpaceOnUse"><path d="M ${GRID_STEP} 0 L 0 0 0 ${GRID_STEP}" fill="none" stroke="${escapeXml(patColor)}" stroke-width="0.8"/></pattern>`
    );
  } else if (bg.type === 'dots') {
    defs.push(
      `<pattern id="bg-pattern" width="${GRID_STEP}" height="${GRID_STEP}" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="${escapeXml(patColor)}"/></pattern>`
    );
  } else if (bg.type === 'lines') {
    defs.push(
      `<pattern id="bg-pattern" width="${GRID_STEP}" height="${GRID_STEP}" patternUnits="userSpaceOnUse"><line x1="0" y1="${GRID_STEP}" x2="${GRID_STEP}" y2="${GRID_STEP}" stroke="${escapeXml(patColor)}" stroke-width="0.8"/></pattern>`
    );
  }

  const arrowColors = new Map<string, string>();
  const ensureArrowMarker = (color: string): string => {
    const existing = arrowColors.get(color);
    if (existing) return existing;
    const id = `arrow-${arrowColors.size}`;
    arrowColors.set(color, id);
    defs.push(
      `<marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="${escapeXml(color)}"/></marker>`
    );
    return id;
  };

  const bodyNodes: string[] = [];

  for (const el of visible) {
    const x = (el.x as number) || 0;
    const y = (el.y as number) || 0;
    const rot = (el.rotation as number) || 0;
    const sx = (el.scaleX as number) || 1;
    const sy = (el.scaleY as number) || 1;
    const opacity = typeof el.opacity === 'number' ? Math.max(0.1, Math.min(1, el.opacity)) : 1;
    const stroke = (el.strokeColor as string) || '#18181b';
    const sw = (el.strokeWidth as number) || 3;
    const fill = el.fillColor && el.fillColor !== 'transparent' ? (el.fillColor as string) : 'none';
    const dash = getSvgDashAttr(el);

    const groupTransform = `translate(${x.toFixed(2)} ${y.toFixed(2)})${rot ? ` rotate(${rot.toFixed(2)})` : ''}`;

    if (el.type === 'pen' || el.type === 'highlighter' || el.type === 'marker') {
      const pts = el.points as number[] | undefined;
      if (!pts || pts.length < 4) continue;
      const baseOp = el.type === 'highlighter' ? 0.4 : el.type === 'marker' ? 0.8 : 1;
      const effSw = el.type === 'highlighter' ? sw * 3 : el.type === 'marker' ? sw * 2 : sw;
      const cap = el.type === 'marker' ? 'square' : 'round';
      const join = el.type === 'marker' ? 'miter' : 'round';
      const polyTransform = `${groupTransform}${sx !== 1 || sy !== 1 ? ` scale(${sx.toFixed(3)} ${sy.toFixed(3)})` : ''}`;
      bodyNodes.push(
        `<polyline transform="${polyTransform}" points="${formatPointsPair(pts)}" fill="none" stroke="${escapeXml(stroke)}" stroke-width="${effSw}" stroke-linecap="${cap}" stroke-linejoin="${join}" opacity="${(baseOp * opacity).toFixed(2)}"${dash}/>`
      );
      continue;
    }

    if (el.type === 'line' || el.type === 'arrow' || el.type === 'arrow_double') {
      const pts = el.points as number[] | undefined;
      if (!pts || pts.length < 4) continue;
      const markerId = el.type === 'arrow' || el.type === 'arrow_double' ? ensureArrowMarker(stroke) : '';
      const markerEnd = markerId ? ` marker-end="url(#${markerId})"` : '';
      const markerStart = el.type === 'arrow_double' && markerId ? ` marker-start="url(#${markerId})"` : '';
      const polyTransform = `${groupTransform}${sx !== 1 || sy !== 1 ? ` scale(${sx.toFixed(3)} ${sy.toFixed(3)})` : ''}`;
      bodyNodes.push(
        `<polyline transform="${polyTransform}" points="${formatPointsPair(pts)}" fill="none" stroke="${escapeXml(stroke)}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity.toFixed(2)}"${dash}${markerStart}${markerEnd}/>`
      );
      continue;
    }

    if (el.type === 'rectangle' || el.type === 'rounded_rectangle') {
      const w = Math.abs((el.width as number) || 0);
      const h = Math.abs((el.height as number) || 0);
      const rx = el.type === 'rounded_rectangle' ? 16 : 0;
      bodyNodes.push(
        `<g transform="${groupTransform}" opacity="${opacity.toFixed(2)}"><rect x="0" y="0" width="${w.toFixed(2)}" height="${h.toFixed(2)}" rx="${rx}" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="${sw}"${dash}/>${renderSvgLabel(el, bgColor)}</g>`
      );
      continue;
    }

    if (el.type === 'circle') {
      const r = Math.abs((el.radius as number) || 0);
      bodyNodes.push(
        `<g transform="${groupTransform}" opacity="${opacity.toFixed(2)}"><circle cx="0" cy="0" r="${r.toFixed(2)}" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="${sw}"${dash}/>${renderSvgLabel(el, bgColor)}</g>`
      );
      continue;
    }

    if (el.type === 'star') {
      const outerR = Math.abs((el.radius as number) || 0);
      const innerR = outerR / 2;
      const pts: number[] = [];
      for (let i = 0; i < 10; i++) {
        const angle = (i * Math.PI) / 5 - Math.PI / 2;
        const r = i % 2 === 0 ? outerR : innerR;
        pts.push(Math.cos(angle) * r, Math.sin(angle) * r);
      }
      bodyNodes.push(
        `<g transform="${groupTransform}" opacity="${opacity.toFixed(2)}"><polygon points="${formatPointsPair(pts)}" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="${sw}" stroke-linejoin="round"${dash}/>${renderSvgLabel(el, bgColor)}</g>`
      );
      continue;
    }

    if (el.type === 'hexagon' || el.type === 'pentagon' || el.type === 'octagon') {
      const sides = el.type === 'octagon' ? 8 : el.type === 'hexagon' ? 6 : 5;
      const r = Math.abs((el.radius as number) || 0);
      const pts: number[] = [];
      for (let i = 0; i < sides; i++) {
        const angle = (i * 2 * Math.PI) / sides - Math.PI / 2;
        pts.push(Math.cos(angle) * r, Math.sin(angle) * r);
      }
      bodyNodes.push(
        `<g transform="${groupTransform}" opacity="${opacity.toFixed(2)}"><polygon points="${formatPointsPair(pts)}" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="${sw}" stroke-linejoin="round"${dash}/>${renderSvgLabel(el, bgColor)}</g>`
      );
      continue;
    }

    if (POLYGON_LINE_SHAPES.includes(el.type)) {
      const w = Math.abs((el.width as number) || 0);
      const h = Math.abs((el.height as number) || 0);
      const pts = getSvgPolygonPoints(el.type, w, h);
      bodyNodes.push(
        `<g transform="${groupTransform}" opacity="${opacity.toFixed(2)}"><polygon points="${formatPointsPair(pts)}" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="${sw}" stroke-linejoin="round"${dash}/>${renderSvgLabel(el, bgColor)}</g>`
      );
      continue;
    }

    if (el.type === 'sticky') {
      const w = Math.abs((el.width as number) || 160);
      const h = Math.abs((el.height as number) || 160);
      const noteFill = (el.fillColor as string) || '#fef08a';
      const noteText = (el.text as string) || '';
      const fontSize = (el.fontSize as number) || 16;
      const textColor = (el.textColor as string) || '#1f2937';
      const lines = noteText.split('\n');
      const startY = h / 2 - ((lines.length - 1) * fontSize * 1.3) / 2;
      const tspans = lines
        .map(
          (line, idx) =>
            `<tspan x="${(w / 2).toFixed(1)}" y="${(startY + idx * fontSize * 1.3).toFixed(1)}">${escapeXml(line)}</tspan>`
        )
        .join('');
      bodyNodes.push(
        `<g transform="${groupTransform}" opacity="${opacity.toFixed(2)}"><rect x="0" y="0" width="${w.toFixed(2)}" height="${h.toFixed(2)}" rx="8" fill="${escapeXml(noteFill)}" stroke="rgba(0,0,0,0.12)" stroke-width="1"/><text fill="${escapeXml(textColor)}" font-family="${escapeXml((el.fontFamily as string) || 'Arial')}, sans-serif" font-size="${fontSize}" text-anchor="middle" dominant-baseline="central">${tspans}</text></g>`
      );
      continue;
    }

    if (el.type === 'text') {
      const txt = (el.text as string) || '';
      const fontSize = (el.fontSize as number) || 16;
      const lineHeight = (el.lineHeight as number) || 1.4;
      const textColor = (el.textColor as string) || stroke;
      const fontStyle = (el.fontStyle as string) || 'normal';
      const isBold = fontStyle.includes('bold');
      const isItalic = fontStyle.includes('italic');
      const lines = txt.split('\n');
      const tspans = lines
        .map(
          (line, idx) =>
            `<tspan x="0" y="${(fontSize + idx * fontSize * lineHeight).toFixed(1)}">${escapeXml(line)}</tspan>`
        )
        .join('');
      bodyNodes.push(
        `<g transform="${groupTransform}" opacity="${opacity.toFixed(2)}"><text fill="${escapeXml(textColor)}" font-family="${escapeXml((el.fontFamily as string) || 'Arial')}, sans-serif" font-size="${fontSize}" font-weight="${isBold ? 'bold' : 'normal'}" font-style="${isItalic ? 'italic' : 'normal'}">${tspans}</text></g>`
      );
      continue;
    }

    if (el.type === 'image' && typeof el.src === 'string' && el.src) {
      const w = Math.abs((el.width as number) || 240);
      const h = Math.abs((el.height as number) || 180);
      bodyNodes.push(
        `<g transform="${groupTransform}" opacity="${opacity.toFixed(2)}"><image href="${escapeXml(el.src)}" x="0" y="0" width="${w.toFixed(2)}" height="${h.toFixed(2)}" preserveAspectRatio="none"/></g>`
      );
    }
  }

  const svg = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX.toFixed(1)} ${minY.toFixed(1)} ${width.toFixed(1)} ${height.toFixed(1)}" width="${Math.round(width)}" height="${Math.round(height)}">`,
    defs.length > 0 ? `<defs>${defs.join('')}</defs>` : '',
    `<rect x="${minX.toFixed(1)}" y="${minY.toFixed(1)}" width="${width.toFixed(1)}" height="${height.toFixed(1)}" fill="${escapeXml(bgColor)}"/>`,
    bg.type !== 'plain'
      ? `<rect x="${minX.toFixed(1)}" y="${minY.toFixed(1)}" width="${width.toFixed(1)}" height="${height.toFixed(1)}" fill="url(#bg-pattern)"/>`
      : '',
    ...bodyNodes,
    `</svg>`,
  ]
    .filter(Boolean)
    .join('\n');

  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = `${sanitizeFilename(params.title, params.fallbackFilename)}-${Date.now()}.svg`;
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
