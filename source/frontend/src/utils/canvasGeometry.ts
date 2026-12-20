import { BoardElement } from '@/store/useBoardStore';

export const BOX_SHAPES = [
  'rectangle',
  'rounded_rectangle',
  'triangle',
  'right_triangle',
  'rhombus',
  'parallelogram',
  'trapezoid',
  'cross',
  'speech_bubble',
  'arrow_block',
  'heart',
];

export const CENTER_SHAPES = ['circle', 'star', 'hexagon', 'pentagon', 'octagon'];

export const POLYGON_LINE_SHAPES = [
  'triangle',
  'right_triangle',
  'rhombus',
  'parallelogram',
  'trapezoid',
  'cross',
  'speech_bubble',
  'arrow_block',
  'heart',
];

export const LABELABLE_SHAPES = new Set<string>([...BOX_SHAPES, ...CENTER_SHAPES]);

const CENTER_SHAPE_TYPES = new Set(CENTER_SHAPES);
const POLYLINE_TYPES = new Set(['pen', 'highlighter', 'marker', 'line', 'arrow', 'arrow_double']);

export function isLabelableShape(type: string): boolean {
  return LABELABLE_SHAPES.has(type);
}

export interface ShapeLabelBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function getShapeLabelBox(el: BoardElement): ShapeLabelBox {
  if (CENTER_SHAPE_TYPES.has(el.type)) {
    const w = Math.abs((el.width as number) || 0);
    const h = Math.abs((el.height as number) || 0);
    const radius = (el.radius as number) || Math.max(w, h) / 2 || 50;
    const factor = el.type === 'star' ? 0.95 : 1.4;
    const size = Math.max(24, radius * factor);
    return {
      x: -size / 2,
      y: -size / 2,
      width: size,
      height: size,
    };
  }

  const w = Math.max(24, Math.abs((el.width as number) || 100));
  const h = Math.max(24, Math.abs((el.height as number) || 100));
  const pad = Math.min(10, Math.min(w, h) * 0.1);

  switch (el.type) {
    case 'speech_bubble':
      return {
        x: pad,
        y: pad,
        width: Math.max(20, w - pad * 2),
        height: Math.max(20, h * 0.75 - pad * 2),
      };
    case 'triangle':
      return {
        x: w * 0.16,
        y: h * 0.28,
        width: Math.max(20, w * 0.68),
        height: Math.max(20, h * 0.64),
      };
    case 'right_triangle':
      return {
        x: w * 0.06,
        y: h * 0.34,
        width: Math.max(20, w * 0.62),
        height: Math.max(20, h * 0.58),
      };
    case 'rhombus':
      return {
        x: w * 0.18,
        y: h * 0.18,
        width: Math.max(20, w * 0.64),
        height: Math.max(20, h * 0.64),
      };
    case 'heart':
      return {
        x: w * 0.16,
        y: h * 0.16,
        width: Math.max(20, w * 0.68),
        height: Math.max(20, h * 0.62),
      };
    case 'arrow_block':
      return {
        x: w * 0.06,
        y: h * 0.28,
        width: Math.max(20, w * 0.68),
        height: Math.max(20, h * 0.44),
      };
    default:
      return {
        x: pad,
        y: pad,
        width: Math.max(20, w - pad * 2),
        height: Math.max(20, h - pad * 2),
      };
  }
}

export function getDefaultLabelColor(fillColor?: string, bgColor?: string): string {
  const effectiveBg =
    fillColor && fillColor !== 'transparent' ? fillColor : bgColor || '#ffffff';
  const hex = effectiveBg.replace('#', '');
  if (hex.length === 6) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance < 0.45 ? '#ffffff' : '#18181b';
  }
  return '#18181b';
}

export function distanceToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    return Math.hypot(px - x1, py - y1);
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return Math.hypot(px - projX, py - projY);
}

function distanceToRect(
  px: number,
  py: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): number {
  const clampedX = Math.max(rx, Math.min(px, rx + rw));
  const clampedY = Math.max(ry, Math.min(py, ry + rh));
  return Math.hypot(px - clampedX, py - clampedY);
}

function toLocalPoint(
  px: number,
  py: number,
  originX: number,
  originY: number,
  rotationDeg: number,
  scaleX: number,
  scaleY: number
): { x: number; y: number } {
  let dx = px - originX;
  let dy = py - originY;
  if (rotationDeg) {
    const rad = (-rotationDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const rx = dx * cos - dy * sin;
    const ry = dx * sin + dy * cos;
    dx = rx;
    dy = ry;
  }
  return {
    x: dx / (scaleX || 1),
    y: dy / (scaleY || 1),
  };
}

export function isPointHittingElement(
  px: number,
  py: number,
  el: BoardElement,
  eraserRadius: number
): boolean {
  if (el.type === 'eraser' || el.locked) return false;

  const ox = (el.x as number) || 0;
  const oy = (el.y as number) || 0;
  const rotation = (el.rotation as number) || 0;
  const scaleX = (el.scaleX as number) || 1;
  const scaleY = (el.scaleY as number) || 1;

  if (POLYLINE_TYPES.has(el.type)) {
    const points = el.points;
    if (!points || points.length < 2) return false;

    const baseWidth = (el.strokeWidth as number) || 3;
    const effectiveWidth =
      el.type === 'highlighter'
        ? baseWidth * 3
        : el.type === 'marker'
          ? baseWidth * 2
          : baseWidth;
    const avgScale = (Math.abs(scaleX) + Math.abs(scaleY)) / 2 || 1;
    const threshold = effectiveWidth / 2 + eraserRadius / avgScale + 2;

    const local = toLocalPoint(px, py, ox, oy, rotation, scaleX, scaleY);

    if (points.length === 2) {
      return Math.hypot(local.x - points[0], local.y - points[1]) <= threshold;
    }

    for (let i = 0; i < points.length - 2; i += 2) {
      const dist = distanceToSegment(
        local.x,
        local.y,
        points[i],
        points[i + 1],
        points[i + 2],
        points[i + 3]
      );
      if (dist <= threshold) return true;
    }
    return false;
  }

  if (CENTER_SHAPE_TYPES.has(el.type)) {
    const w = Math.abs((el.width as number) || 0);
    const h = Math.abs((el.height as number) || 0);
    const radius = ((el.radius as number) || Math.max(w, h) / 2 || 40) * Math.max(Math.abs(scaleX), Math.abs(scaleY));
    const strokePad = ((el.strokeWidth as number) || 2) / 2;
    return Math.hypot(px - ox, py - oy) <= radius + eraserRadius + strokePad;
  }

  if (el.type === 'text') {
    const fontSize = (el.fontSize as number) || 16;
    const lineHeight = (el.lineHeight as number) || 1.4;
    const rawText = (el.text as string) || 'Text';
    const lines = rawText.split('\n');
    const longestLine = lines.reduce((max, line) => Math.max(max, line.length), 1);
    const width = (el.width as number) || Math.max(80, longestLine * fontSize * 0.62);
    const estimatedWrappedLines = lines.reduce(
      (acc, line) => acc + Math.max(1, Math.ceil((line.length * fontSize * 0.62) / Math.max(width, 40))),
      0
    );
    const height = Math.max(fontSize * lineHeight, estimatedWrappedLines * fontSize * lineHeight);

    const local = toLocalPoint(px, py, ox, oy, rotation, 1, 1);
    return distanceToRect(local.x, local.y, 0, 0, width, height) <= eraserRadius + 4;
  }

  if (el.type === 'sticky') {
    const width = (el.width as number) || 160;
    const height = (el.height as number) || 160;
    const local = toLocalPoint(px, py, ox, oy, rotation, 1, 1);
    return distanceToRect(local.x, local.y, 0, 0, width, height) <= eraserRadius;
  }

  // Box shapes & images
  const width = Math.abs((el.width as number) || 0);
  const height = Math.abs((el.height as number) || 0);
  if (width === 0 && height === 0) return false;
  const strokePad = ((el.strokeWidth as number) || 2) / 2;
  const local = toLocalPoint(px, py, ox, oy, rotation, scaleX, scaleY);
  const avgScale = (Math.abs(scaleX) + Math.abs(scaleY)) / 2 || 1;
  return distanceToRect(local.x, local.y, 0, 0, width, height) <= (eraserRadius + strokePad) / avgScale;
}

export interface ElementBounds {
  x: number;
  y: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
  right: number;
  bottom: number;
}

export function getElementBounds(el: BoardElement): ElementBounds | null {
  if (el.type === 'eraser') return null;

  const ox = (el.x as number) || 0;
  const oy = (el.y as number) || 0;
  const scaleX = Math.abs((el.scaleX as number) || 1);
  const scaleY = Math.abs((el.scaleY as number) || 1);

  if (POLYLINE_TYPES.has(el.type)) {
    const points = el.points;
    if (!points || points.length < 2) return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < points.length; i += 2) {
      const px = ox + points[i] * scaleX;
      const py = oy + points[i + 1] * scaleY;
      minX = Math.min(minX, px);
      maxX = Math.max(maxX, px);
      minY = Math.min(minY, py);
      maxY = Math.max(maxY, py);
    }
    const w = Math.max(4, maxX - minX);
    const h = Math.max(4, maxY - minY);
    return {
      x: minX,
      y: minY,
      width: w,
      height: h,
      cx: minX + w / 2,
      cy: minY + h / 2,
      right: minX + w,
      bottom: minY + h,
    };
  }

  if (CENTER_SHAPE_TYPES.has(el.type)) {
    const w = Math.abs((el.width as number) || 0);
    const h = Math.abs((el.height as number) || 0);
    const r = ((el.radius as number) || Math.max(w, h) / 2 || 50) * Math.max(scaleX, scaleY);
    return {
      x: ox - r,
      y: oy - r,
      width: r * 2,
      height: r * 2,
      cx: ox,
      cy: oy,
      right: ox + r,
      bottom: oy + r,
    };
  }

  if (el.type === 'text') {
    const fontSize = (el.fontSize as number) || 16;
    const lineHeight = (el.lineHeight as number) || 1.4;
    const rawText = (el.text as string) || 'Text';
    const lines = rawText.split('\n');
    const longestLine = lines.reduce((max, line) => Math.max(max, line.length), 1);
    const width = (el.width as number) || Math.max(80, longestLine * fontSize * 0.62);
    const wrapped = lines.reduce(
      (acc, line) =>
        acc + Math.max(1, Math.ceil((line.length * fontSize * 0.62) / Math.max(width, 40))),
      0
    );
    const height = Math.max(fontSize * lineHeight, wrapped * fontSize * lineHeight);
    return {
      x: ox,
      y: oy,
      width,
      height,
      cx: ox + width / 2,
      cy: oy + height / 2,
      right: ox + width,
      bottom: oy + height,
    };
  }

  const width = Math.max(10, Math.abs((el.width as number) || (el.type === 'sticky' ? 160 : 100)) * scaleX);
  const height = Math.max(10, Math.abs((el.height as number) || (el.type === 'sticky' ? 160 : 100)) * scaleY);
  return {
    x: ox,
    y: oy,
    width,
    height,
    cx: ox + width / 2,
    cy: oy + height / 2,
    right: ox + width,
    bottom: oy + height,
  };
}

export interface AlignmentGuide {
  orientation: 'vertical' | 'horizontal';
  position: number;
  start: number;
  end: number;
}

export function getUnionBounds(elements: BoardElement[]): ElementBounds | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of elements) {
    const b = getElementBounds(el);
    if (!b) continue;
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.right);
    maxY = Math.max(maxY, b.bottom);
  }

  if (!isFinite(minX) || !isFinite(minY)) return null;
  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxY - minY);
  return {
    x: minX,
    y: minY,
    width,
    height,
    cx: minX + width / 2,
    cy: minY + height / 2,
    right: maxX,
    bottom: maxY,
  };
}

export function computeSmartSnap(params: {
  movingBounds: ElementBounds;
  otherElements?: BoardElement[];
  otherBounds?: ElementBounds[];
  threshold: number;
  snapToGrid: boolean;
  gridSize?: number;
}): { dx: number; dy: number; guides: AlignmentGuide[] } {
  const { movingBounds, otherElements, otherBounds, threshold, snapToGrid, gridSize = 20 } = params;

  const movingXs = [movingBounds.x, movingBounds.cx, movingBounds.right];
  const movingYs = [movingBounds.y, movingBounds.cy, movingBounds.bottom];

  let bestDx: number | null = null;
  let bestAbsDx = threshold + 0.001;
  let matchedXPos = 0;
  let matchedXOther: ElementBounds | null = null;

  let bestDy: number | null = null;
  let bestAbsDy = threshold + 0.001;
  let matchedYPos = 0;
  let matchedYOther: ElementBounds | null = null;

  const boundsList: ElementBounds[] = otherBounds
    ? otherBounds
    : (otherElements || [])
        .map((other) => getElementBounds(other))
        .filter((b): b is ElementBounds => b !== null);

  for (const ob of boundsList) {

    const targetXs = [ob.x, ob.cx, ob.right];
    for (const mx of movingXs) {
      for (const tx of targetXs) {
        const diff = tx - mx;
        const abs = Math.abs(diff);
        if (abs < bestAbsDx) {
          bestAbsDx = abs;
          bestDx = diff;
          matchedXPos = tx;
          matchedXOther = ob;
        }
      }
    }

    const targetYs = [ob.y, ob.cy, ob.bottom];
    for (const my of movingYs) {
      for (const ty of targetYs) {
        const diff = ty - my;
        const abs = Math.abs(diff);
        if (abs < bestAbsDy) {
          bestAbsDy = abs;
          bestDy = diff;
          matchedYPos = ty;
          matchedYOther = ob;
        }
      }
    }
  }

  let dx = 0;
  let dy = 0;
  const guides: AlignmentGuide[] = [];

  if (bestDx !== null && matchedXOther) {
    dx = bestDx;
    guides.push({
      orientation: 'vertical',
      position: matchedXPos,
      start: Math.min(movingBounds.y, matchedXOther.y) - 16,
      end: Math.max(movingBounds.bottom, matchedXOther.bottom) + 16,
    });
  } else if (snapToGrid) {
    dx = Math.round(movingBounds.x / gridSize) * gridSize - movingBounds.x;
  }

  if (bestDy !== null && matchedYOther) {
    dy = bestDy;
    guides.push({
      orientation: 'horizontal',
      position: matchedYPos,
      start: Math.min(movingBounds.x, matchedYOther.x) - 16,
      end: Math.max(movingBounds.right, matchedYOther.right) + 16,
    });
  } else if (snapToGrid) {
    dy = Math.round(movingBounds.y / gridSize) * gridSize - movingBounds.y;
  }

  return { dx, dy, guides };
}

export function expandSelectionWithGroups(
  ids: string[],
  elements: BoardElement[]
): string[] {
  const result = new Set<string>(ids);
  const groupIds = new Set<string>();
  for (const el of elements) {
    if (result.has(el.id) && el.groupId) {
      groupIds.add(el.groupId);
    }
  }
  if (groupIds.size > 0) {
    for (const el of elements) {
      if (el.groupId && groupIds.has(el.groupId)) {
        result.add(el.id);
      }
    }
  }
  return Array.from(result);
}

export function isPointInsideLabelableShape(
  px: number,
  py: number,
  el: BoardElement
): boolean {
  if (!isLabelableShape(el.type)) return false;
  const ox = (el.x as number) || 0;
  const oy = (el.y as number) || 0;
  const rotation = (el.rotation as number) || 0;
  const scaleX = (el.scaleX as number) || 1;
  const scaleY = (el.scaleY as number) || 1;

  if (CENTER_SHAPE_TYPES.has(el.type)) {
    const w = Math.abs((el.width as number) || 0);
    const h = Math.abs((el.height as number) || 0);
    const radius =
      ((el.radius as number) || Math.max(w, h) / 2 || 50) *
      Math.max(Math.abs(scaleX), Math.abs(scaleY));
    return Math.hypot(px - ox, py - oy) <= radius;
  }

  const w = Math.abs((el.width as number) || 0);
  const h = Math.abs((el.height as number) || 0);
  if (w === 0 || h === 0) return false;
  const local = toLocalPoint(px, py, ox, oy, rotation, scaleX, scaleY);
  return local.x >= 0 && local.x <= w && local.y >= 0 && local.y <= h;
}

export function collectErasedElementIds(
  elements: BoardElement[],
  from: { x: number; y: number },
  to: { x: number; y: number },
  eraserRadius: number,
  alreadyMarked: Set<string>
): string[] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  const stepSize = Math.max(4, eraserRadius * 0.5);
  const steps = Math.min(40, Math.max(1, Math.ceil(dist / stepSize)));

  const newlyHit: string[] = [];

  for (let s = 0; s <= steps; s++) {
    const t = steps === 0 ? 1 : s / steps;
    const px = from.x + dx * t;
    const py = from.y + dy * t;

    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      if (alreadyMarked.has(el.id)) continue;
      if (isPointHittingElement(px, py, el, eraserRadius)) {
        alreadyMarked.add(el.id);
        newlyHit.push(el.id);
      }
    }
  }

  return newlyHit;
}

export type AlignDirection = 'left' | 'center-x' | 'right' | 'top' | 'center-y' | 'bottom';
export type DistributeAxis = 'horizontal' | 'vertical';

export function computeAlignedPositions(
  elements: BoardElement[],
  direction: AlignDirection
): Record<string, { x: number; y: number }> {
  const candidates = elements
    .filter((el) => !el.locked && el.type !== 'eraser')
    .map((el) => ({ el, bounds: getElementBounds(el) }))
    .filter((item): item is { el: BoardElement; bounds: ElementBounds } => item.bounds !== null);

  if (candidates.length < 2) return {};

  const union = getUnionBounds(candidates.map((c) => c.el));
  if (!union) return {};

  const updates: Record<string, { x: number; y: number }> = {};

  for (const { el, bounds } of candidates) {
    let dx = 0;
    let dy = 0;

    switch (direction) {
      case 'left':
        dx = union.x - bounds.x;
        break;
      case 'center-x':
        dx = union.cx - bounds.cx;
        break;
      case 'right':
        dx = union.right - bounds.right;
        break;
      case 'top':
        dy = union.y - bounds.y;
        break;
      case 'center-y':
        dy = union.cy - bounds.cy;
        break;
      case 'bottom':
        dy = union.bottom - bounds.bottom;
        break;
    }

    if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) {
      updates[el.id] = {
        x: ((el.x as number) || 0) + dx,
        y: ((el.y as number) || 0) + dy,
      };
    }
  }

  return updates;
}

export function computeDistributedPositions(
  elements: BoardElement[],
  axis: DistributeAxis
): Record<string, { x: number; y: number }> {
  const candidates = elements
    .filter((el) => !el.locked && el.type !== 'eraser')
    .map((el) => ({ el, bounds: getElementBounds(el) }))
    .filter((item): item is { el: BoardElement; bounds: ElementBounds } => item.bounds !== null);

  if (candidates.length < 3) return {};

  const sorted = [...candidates].sort((a, b) =>
    axis === 'horizontal' ? a.bounds.cx - b.bounds.cx : a.bounds.cy - b.bounds.cy
  );

  const first = sorted[0].bounds;
  const last = sorted[sorted.length - 1].bounds;

  const totalSpan =
    axis === 'horizontal' ? last.right - first.x : last.bottom - first.y;
  const totalSize = sorted.reduce(
    (sum, item) => sum + (axis === 'horizontal' ? item.bounds.width : item.bounds.height),
    0
  );
  const gap = (totalSpan - totalSize) / (sorted.length - 1);

  const updates: Record<string, { x: number; y: number }> = {};
  let cursor =
    axis === 'horizontal' ? first.x + first.width + gap : first.y + first.height + gap;

  for (let i = 1; i < sorted.length - 1; i++) {
    const { el, bounds } = sorted[i];
    const dx = axis === 'horizontal' ? cursor - bounds.x : 0;
    const dy = axis === 'vertical' ? cursor - bounds.y : 0;

    if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) {
      updates[el.id] = {
        x: ((el.x as number) || 0) + dx,
        y: ((el.y as number) || 0) + dy,
      };
    }

    cursor += (axis === 'horizontal' ? bounds.width : bounds.height) + gap;
  }

  return updates;
}
