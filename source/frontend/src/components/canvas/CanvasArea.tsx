'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { Stage, Layer, Line, Rect, Circle, Text, Transformer, Arrow as KonvaArrow, Star, RegularPolygon, Group } from 'react-konva';
import Konva from 'konva';
import { v4 as uuidv4 } from 'uuid';
import { useBoardStore, BoardElement, BackgroundSettings, BoardComment, CommentReply, ViewportState } from '@/store/useBoardStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useTranslation } from '@/store/useLanguageStore';
import {
  ZoomIn, ZoomOut, Maximize2, Download, Keyboard, X, ImagePlus,
  FileJson, FileCode2, Upload, ImageDown, ChevronUp, Map as MapIcon, Magnet
} from 'lucide-react';
import RichTextEditor from '@/components/canvas/RichTextEditor';
import ShapeLabelEditor from '@/components/canvas/ShapeLabelEditor';
import CanvasImage from '@/components/canvas/CanvasImage';
import CommentOverlay from '@/components/canvas/CommentOverlay';
import Minimap from '@/components/canvas/Minimap';
import RemoteCursorsOverlay from '@/components/canvas/RemoteCursorsOverlay';
import LaserOverlayLayer from '@/components/canvas/LaserOverlayLayer';
import InlineTextToolbar from '@/components/toolbar/InlineTextToolbar';
import { processImageFile } from '@/utils/imageUtils';
import { buildTemplateElements } from '@/utils/boardTemplates';
import {
  exportStageToFullPng,
  exportBoardToJson,
  exportBoardToSvg,
  parseBoardBackupJson,
} from '@/utils/boardExport';
import {
  AlignmentGuide,
  BOX_SHAPES,
  CENTER_SHAPES,
  ElementBounds,
  POLYGON_LINE_SHAPES,
  collectErasedElementIds,
  computeSmartSnap,
  expandSelectionWithGroups,
  getDefaultLabelColor,
  getElementBounds,
  getShapeLabelBox,
  getUnionBounds,
  isLabelableShape,
  isPointInsideLabelableShape,
} from '@/utils/canvasGeometry';

function areGuidesEqual(a: AlignmentGuide[], b: AlignmentGuide[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (
      a[i].orientation !== b[i].orientation ||
      Math.abs(a[i].position - b[i].position) > 0.25 ||
      Math.abs(a[i].start - b[i].start) > 0.25 ||
      Math.abs(a[i].end - b[i].end) > 0.25
    ) {
      return false;
    }
  }
  return true;
}

function getPolygonPoints(type: string, w: number, h: number): number[] {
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
        w * 0.35, 0,
        w * 0.65, 0,
        w * 0.65, h * 0.35,
        w, h * 0.35,
        w, h * 0.65,
        w * 0.65, h * 0.65,
        w * 0.65, h,
        w * 0.35, h,
        w * 0.35, h * 0.65,
        0, h * 0.65,
        0, h * 0.35,
        w * 0.35, h * 0.35
      ];
    case 'speech_bubble':
      return [
        0, 0,
        w, 0,
        w, h * 0.75,
        w * 0.45, h * 0.75,
        w * 0.2, h,
        w * 0.25, h * 0.75,
        0, h * 0.75
      ];
    case 'arrow_block':
      return [
        0, h * 0.28,
        w * 0.6, h * 0.28,
        w * 0.6, 0,
        w, h * 0.5,
        w * 0.6, h,
        w * 0.6, h * 0.72,
        0, h * 0.72
      ];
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

interface CanvasAreaProps {
  emitElementAdded: (el: BoardElement) => void;
  emitElementUpdated: (el: BoardElement) => void;
  emitCursorMove: (x: number, y: number, color: string) => void;
  emitDeleteElement: (id: string) => void;
  emitSyncBoard: (elements: BoardElement[]) => void;
  emitBoardMetaUpdated?: (meta: { title?: string; background?: Partial<BackgroundSettings> }) => void;
  emitCommentAdded?: (comment: BoardComment) => void;
  emitCommentReplied?: (commentId: string, reply: CommentReply) => void;
  emitCommentResolved?: (commentId: string, resolved: boolean) => void;
  emitCommentDeleted?: (commentId: string) => void;
  emitLaserPointer?: (strokeId: string, color: string, points: Array<{ x: number; y: number }>) => void;
  emitViewportUpdate?: (viewport: ViewportState) => void;
}

interface TextEditorState {
  visible: boolean;
  x: number;
  y: number;
  text: string;
  elementId?: string;
  fontFamily: string;
  fontStyle: string;
  textDecoration: string;
  textAlign: 'left' | 'center' | 'right';
  strokeColor: string;
  strokeWidth: number;
  fontSize: number;
  textColor: string;
  lineHeight: number;
  richContent?: string;
}

export default function CanvasArea({
  emitElementAdded,
  emitElementUpdated,
  emitCursorMove,
  emitDeleteElement,
  emitSyncBoard,
  emitBoardMetaUpdated,
  emitCommentAdded,
  emitCommentReplied,
  emitCommentResolved,
  emitCommentDeleted,
  emitLaserPointer,
  emitViewportUpdate,
}: CanvasAreaProps) {
  const background = useBoardStore((s) => s.background);
  const boardRole = useBoardStore((s) => s.boardRole);
  const activeTool = useBoardStore((s) => s.activeTool);
  const strokeColor = useBoardStore((s) => s.strokeColor);
  const strokeWidth = useBoardStore((s) => s.strokeWidth);
  const elements = useBoardStore((s) => s.elements);
  const setElements = useBoardStore((s) => s.setElements);
  const selectedElementIds = useBoardStore((s) => s.selectedElementIds);
  const setSelectedElementIds = useBoardStore((s) => s.setSelectedElementIds);
  const followingSocketId = useBoardStore((s) => s.followingSocketId);
  const followedViewport = useBoardStore((s) =>
    s.followingSocketId ? s.remoteViewports[s.followingSocketId] : undefined
  );
  const pendingTemplateId = useBoardStore((s) => s.pendingTemplateId);
  const clearPendingTemplate = useBoardStore((s) => s.clearPendingTemplate);
  const snapToGrid = useBoardStore((s) => s.snapToGrid);
  const toggleSnapToGrid = useBoardStore((s) => s.toggleSnapToGrid);
  const { t, locale } = useTranslation();
  const isReadOnly = boardRole === 'viewer';
  const canDragElements = !isReadOnly && activeTool === 'select';

  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [stagePos, setStagePos] = useState({ x: 0, y: 0 });
  const [scale, setScale] = useState(1);
  const [isGrabbing, setIsGrabbing] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showZoomMenu, setShowZoomMenu] = useState(false);
  const [showMinimap, setShowMinimap] = useState(false);

  const stageRef = useRef<Konva.Stage>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const zoomMenuRef = useRef<HTMLDivElement>(null);
  const stagePosRef = useRef(stagePos);
  const scaleRef = useRef(scale);
  const dragCounterRef = useRef(0);
  const isLasering = useRef(false);
  const activeLaserStrokeId = useRef<string | null>(null);
  const laserPendingChunk = useRef<Array<{ x: number; y: number }>>([]);
  const lastLaserEmit = useRef(0);
  const isApplyingFollow = useRef(false);
  const lastViewportEmit = useRef(0);
  const [isDragOver, setIsDragOver] = useState(false);
  const [canvasNotice, setCanvasNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    stagePosRef.current = stagePos;
  }, [stagePos]);

  useEffect(() => {
    scaleRef.current = scale;
  }, [scale]);

  useEffect(() => {
    if (isApplyingFollow.current || dimensions.width === 0) return;
    const now = Date.now();
    const emitNow = () => {
      lastViewportEmit.current = Date.now();
      const s = scaleRef.current || 1;
      const p = stagePosRef.current;
      emitViewportUpdate?.({
        x: p.x,
        y: p.y,
        scale: s,
        centerX: (window.innerWidth / 2 - p.x) / s,
        centerY: (window.innerHeight / 2 - p.y) / s,
      });
    };
    const elapsed = now - lastViewportEmit.current;
    if (elapsed >= 60) {
      emitNow();
      return;
    }
    const timer = setTimeout(emitNow, 60 - elapsed);
    return () => clearTimeout(timer);
  }, [stagePos, scale, dimensions.width, emitViewportUpdate]);

  useEffect(() => {
    if (!followingSocketId || !followedViewport) return;
    isApplyingFollow.current = true;
    const nextScale = Math.max(0.1, Math.min(10, followedViewport.scale || 1));
    const nextPos = {
      x: window.innerWidth / 2 - followedViewport.centerX * nextScale,
      y: window.innerHeight / 2 - followedViewport.centerY * nextScale,
    };
    const rafApply = requestAnimationFrame(() => {
      setScale(nextScale);
      setStagePos(nextPos);
      requestAnimationFrame(() => {
        isApplyingFollow.current = false;
      });
    });
    return () => cancelAnimationFrame(rafApply);
  }, [followingSocketId, followedViewport]);

  const showCanvasNotice = useCallback((message: string) => {
    setCanvasNotice(message);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setCanvasNotice(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!showExportMenu && !showZoomMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (showExportMenu && exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
      if (showZoomMenu && zoomMenuRef.current && !zoomMenuRef.current.contains(e.target as Node)) {
        setShowZoomMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showExportMenu, showZoomMenu]);

  const insertImageFiles = useCallback(
    async (files: File[], dropClientPos?: { x: number; y: number }) => {
      if (useBoardStore.getState().boardRole === 'viewer') return;
      const imageFiles = files.filter((f) => f.type.startsWith('image/'));
      if (imageFiles.length === 0) return;

      const curScale = scaleRef.current || 1;
      const curStagePos = stagePosRef.current;
      const anchorX = dropClientPos
        ? (dropClientPos.x - curStagePos.x) / curScale
        : (window.innerWidth / 2 - curStagePos.x) / curScale;
      const anchorY = dropClientPos
        ? (dropClientPos.y - curStagePos.y) / curScale
        : (window.innerHeight / 2 - curStagePos.y) / curScale;

      const created: BoardElement[] = [];
      let hadError = false;

      for (let i = 0; i < imageFiles.length; i++) {
        try {
          const processed = await processImageFile(imageFiles[i]);
          const offset = i * 24;
          created.push({
            id: uuidv4(),
            type: 'image',
            src: processed.src,
            x: anchorX - processed.width / 2 + offset,
            y: anchorY - processed.height / 2 + offset,
            width: processed.width,
            height: processed.height,
            naturalWidth: processed.naturalWidth,
            naturalHeight: processed.naturalHeight,
            scaleX: 1,
            scaleY: 1,
            rotation: 0,
          });
        } catch {
          hadError = true;
        }
      }

      if (created.length > 0) {
        const state = useBoardStore.getState();
        state.saveHistory();
        state.setElements([...state.elements, ...created]);
        state.setSelectedElementIds(created.map((c) => c.id));
        state.setActiveTool('select');
        created.forEach((el) => emitElementAdded(el));
      }

      if (hadError) {
        showCanvasNotice(t.canvas.imageUploadError);
      }
    },
    [emitElementAdded, showCanvasNotice, t.canvas.imageUploadError]
  );

  const isDrawing = useRef(false);
  const drawStartPos = useRef({ x: 0, y: 0 });
  const draftElementRef = useRef<BoardElement | null>(null);
  const [draftElement, setDraftElement] = useState<BoardElement | null>(null);
  const drawRafRef = useRef<number | null>(null);
  const isErasing = useRef(false);
  const lastErasePos = useRef<{ x: number; y: number } | null>(null);
  const pendingEraseIdsRef = useRef<Set<string>>(new Set());
  const [pendingEraseIds, setPendingEraseIds] = useState<string[]>([]);
  const [eraserTrail, setEraserTrail] = useState<number[]>([]);
  const eraserCursorRef = useRef<HTMLDivElement>(null);
  const isPanning = useRef(false);
  const lastPanPos = useRef({ x: 0, y: 0 });
  const panDeltaRef = useRef({ dx: 0, dy: 0 });
  const panRafRef = useRef<number | null>(null);
  const lastCursorEmit = useRef(0);
  const isSpacePressed = useRef(false);
  const [textEditor, setTextEditor] = useState<TextEditorState>({
    visible: false, x: 0, y: 0, text: '', fontFamily: 'Arial', fontStyle: 'normal', textDecoration: '', textAlign: 'left', strokeColor: '#000000', strokeWidth: 3, fontSize: 16, textColor: '#000000', lineHeight: 1.4
  });
  const [editingShapeLabelId, setEditingShapeLabelId] = useState<string | null>(null);
  const [commentDraftPos, setCommentDraftPos] = useState<{ x: number; y: number } | null>(null);
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);

  const [selectionBox, setSelectionBox] = useState({
    visible: false, startX: 0, startY: 0, endX: 0, endY: 0
  });
  const dragStartPositions = useRef<{ [key: string]: { x: number, y: number } }>({});
  const dragStartBounds = useRef<ElementBounds | null>(null);
  const dragOtherBoundsRef = useRef<ElementBounds[]>([]);
  const dragSelectedNodesRef = useRef<Map<string, Konva.Node>>(new Map());
  const lastGuidesRef = useRef<AlignmentGuide[]>([]);
  const [alignmentGuides, setAlignmentGuides] = useState<AlignmentGuide[]>([]);

  const commitDraftElement = useCallback(() => {
    if (!isDrawing.current) return;
    isDrawing.current = false;
    if (drawRafRef.current !== null) {
      cancelAnimationFrame(drawRafRef.current);
      drawRafRef.current = null;
    }

    let finalEl = draftElementRef.current;
    draftElementRef.current = null;
    setDraftElement(null);

    if (finalEl) {
      if (
        (finalEl.type === 'pen' || finalEl.type === 'highlighter' || finalEl.type === 'marker') &&
        finalEl.points &&
        finalEl.points.length === 2
      ) {
        finalEl = {
          ...finalEl,
          points: [
            finalEl.points[0],
            finalEl.points[1],
            finalEl.points[0] + 0.1,
            finalEl.points[1] + 0.1,
          ],
        };
      } else if (
        BOX_SHAPES.includes(finalEl.type) &&
        (finalEl.width || 0) < 5 &&
        (finalEl.height || 0) < 5
      ) {
        finalEl = { ...finalEl, width: 100, height: 100 };
      } else if (CENTER_SHAPES.includes(finalEl.type) && (finalEl.radius || 0) < 5) {
        finalEl = { ...finalEl, radius: 50, width: 100, height: 100 };
      } else if (
        (finalEl.type === 'line' || finalEl.type === 'arrow' || finalEl.type === 'arrow_double') &&
        finalEl.points &&
        Math.hypot(finalEl.points[2] - finalEl.points[0], finalEl.points[3] - finalEl.points[1]) < 5
      ) {
        finalEl = {
          ...finalEl,
          points: [
            finalEl.points[0],
            finalEl.points[1],
            finalEl.points[0] + 100,
            finalEl.points[1],
          ],
        };
      }

      const state = useBoardStore.getState();
      state.saveHistory();
      state.setElements([...state.elements, finalEl]);
      emitElementAdded(finalEl);

      if (
        finalEl.type !== 'pen' &&
        finalEl.type !== 'highlighter' &&
        finalEl.type !== 'eraser' &&
        finalEl.type !== 'marker'
      ) {
        state.setActiveTool('select');
      }
    }
  }, [emitElementAdded]);

  useEffect(() => {
    return () => {
      if (drawRafRef.current !== null) cancelAnimationFrame(drawRafRef.current);
      if (panRafRef.current !== null) cancelAnimationFrame(panRafRef.current);
    };
  }, []);

  const openEditorForElement = useCallback((el: BoardElement) => {
    const isSticky = el.type === 'sticky';
    setTextEditor({
      visible: true,
      x: el.x as number,
      y: el.y as number,
      text: (el.text as string) || '',
      richContent: el.richContent as string | undefined,
      elementId: el.id,
      fontFamily: (el.fontFamily as string) || 'Arial',
      fontStyle: (el.fontStyle as string) || 'normal',
      textDecoration: (el.textDecoration as string) || '',
      textAlign: (el.textAlign as 'left' | 'center' | 'right') || (isSticky ? 'center' : 'left'),
      strokeColor: (el.strokeColor as string) || (isSticky ? '#1f2937' : '#000000'),
      strokeWidth: (el.strokeWidth as number) || 2,
      fontSize: (el.fontSize as number) || 16,
      textColor: (el.textColor as string) || (el.strokeColor as string) || (isSticky ? '#1f2937' : '#000000'),
      lineHeight: (el.lineHeight as number) || 1.4,
    });
  }, []);

  const fitElementsToScreen = useCallback((targetElements: BoardElement[]) => {
    const visibleElements = targetElements.filter(el => el.type !== 'eraser');
    const bounds = getUnionBounds(visibleElements);
    if (!bounds) {
      setScale(1);
      setStagePos({ x: 0, y: 0 });
      return;
    }

    const padding = 100;
    const contentW = Math.max(100, bounds.width) + padding * 2;
    const contentH = Math.max(100, bounds.height) + padding * 2;
    const scaleX = window.innerWidth / contentW;
    const scaleY = window.innerHeight / contentH;
    const newScale = Math.max(0.2, Math.min(scaleX, scaleY, 1.2));

    setScale(newScale);
    setStagePos({
      x: (window.innerWidth - (bounds.x + bounds.right) * newScale) / 2,
      y: (window.innerHeight - (bounds.y + bounds.bottom) * newScale) / 2
    });
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      if (
        activeEl?.tagName === 'INPUT' ||
        activeEl?.tagName === 'TEXTAREA' ||
        activeEl?.isContentEditable ||
        useBoardStore.getState().isEditingText
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        isSpacePressed.current = true;
        setIsGrabbing(true);
      }

      if (e.ctrlKey || e.metaKey) {
        if (e.key === '0') {
          e.preventDefault();
          useBoardStore.getState().setFollowingSocketId(null);
          setScale(1);
          setStagePos({ x: 0, y: 0 });
          return;
        }
        if (e.key === '=' || e.key === '+') {
          e.preventDefault();
          useBoardStore.getState().setFollowingSocketId(null);
          setScale((s) => Math.min(10, Number((s * 1.15).toFixed(2))));
          return;
        }
        if (e.key === '-') {
          e.preventDefault();
          useBoardStore.getState().setFollowingSocketId(null);
          setScale((s) => Math.max(0.1, Number((s / 1.15).toFixed(2))));
          return;
        }
      }

      if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.code === 'Digit1') {
          e.preventDefault();
          const state = useBoardStore.getState();
          state.setFollowingSocketId(null);
          fitElementsToScreen(state.elements);
          return;
        }
        if (e.code === 'Digit2') {
          const state = useBoardStore.getState();
          if (state.selectedElementIds.length > 0) {
            e.preventDefault();
            const selectedSet = new Set(state.selectedElementIds);
            const selectedEls = state.elements.filter((el) => selectedSet.has(el.id));
            if (selectedEls.length > 0) {
              state.setFollowingSocketId(null);
              fitElementsToScreen(selectedEls);
            }
            return;
          }
        }
      }

      if (useBoardStore.getState().boardRole === 'viewer') {
        return;
      }

      if (e.key === 'Enter') {
        const state = useBoardStore.getState();
        if (state.selectedElementIds && state.selectedElementIds.length === 1 && !state.isEditingText) {
          const el = state.elements.find(item => item.id === state.selectedElementIds[0]);
          if (el && el.locked) return;
          if (el && (el.type === 'text' || el.type === 'sticky')) {
            e.preventDefault();
            openEditorForElement(el);
            return;
          }
          if (el && isLabelableShape(el.type)) {
            e.preventDefault();
            setEditingShapeLabelId(el.id);
            return;
          }
        }
      }

      if (e.key === 'Escape') {
        const state = useBoardStore.getState();
        if (state.selectedElementIds && state.selectedElementIds.length > 0) {
          state.setSelectedElementIds([]);
        }
        if (state.activeTool !== 'select') {
          state.setActiveTool('select');
        }
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        const state = useBoardStore.getState();
        if (state.selectedElementIds && state.selectedElementIds.length > 0) {
          e.preventDefault();
          const idsToDelete = state.selectedElementIds.filter(
            (id) => !state.elements.find((item) => item.id === id)?.locked
          );
          if (idsToDelete.length > 0) {
            state.deleteElements(idsToDelete);
            idsToDelete.forEach(id => emitDeleteElement(id));
          }
        }
      }

      if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const state = useBoardStore.getState();
        if (state.selectedElementIds && state.selectedElementIds.length > 0) {
          const unlocked = state.elements.filter(
            (el) => state.selectedElementIds.includes(el.id) && !el.locked
          );
          if (unlocked.length > 0) {
            e.preventDefault();
            const step = e.shiftKey ? 10 : 1;
            const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
            const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
            state.saveHistory();
            unlocked.forEach((el) => {
              const nextX = ((el.x as number) || 0) + dx;
              const nextY = ((el.y as number) || 0) + dy;
              state.updateElement(el.id, { x: nextX, y: nextY });
              emitElementUpdated({ ...el, x: nextX, y: nextY });
            });
          }
        }
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === 'v' || e.key === 'V') useBoardStore.getState().setActiveTool('select');
        else if (e.key === 't' || e.key === 'T') useBoardStore.getState().setActiveTool('text');
        else if (e.key === 'n' || e.key === 'N') useBoardStore.getState().setActiveTool('sticky');
        else if (e.key === 'p' || e.key === 'P') useBoardStore.getState().setActiveTool('pen');
        else if (e.key === 'e' || e.key === 'E') useBoardStore.getState().setActiveTool('eraser');
        else if (e.key === 'i' || e.key === 'I') imageInputRef.current?.click();
        else if (e.key === 'c' || e.key === 'C') useBoardStore.getState().setActiveTool('comment');
        else if (e.key === 'l' || e.key === 'L') useBoardStore.getState().setActiveTool('laser');
      }

      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'a' || e.key === 'A') {
          e.preventDefault();
          const state = useBoardStore.getState();
          const allSelectableIds = state.elements
            .filter((el) => el.type !== 'eraser')
            .map((el) => el.id);
          state.setSelectedElementIds(allSelectableIds);
          state.setActiveTool('select');
        }
        else if (e.key === 's' || e.key === 'S') {
          e.preventDefault();
          useAuthStore.getState().saveCurrentBoard();
        }
        else if (e.key === 'd' || e.key === 'D') {
          const state = useBoardStore.getState();
          if (state.selectedElementIds && state.selectedElementIds.length > 0) {
            e.preventDefault();
            const duplicated = state.duplicateElements(state.selectedElementIds, () => uuidv4());
            if (duplicated) {
              duplicated.forEach((el) => emitElementAdded(el));
            }
          }
        }
        else if (e.key === 'g' || e.key === 'G') {
          const state = useBoardStore.getState();
          if (state.selectedElementIds && state.selectedElementIds.length > 0) {
            e.preventDefault();
            if (e.shiftKey) {
              const updated = state.ungroupElements(state.selectedElementIds);
              if (updated) emitSyncBoard(updated);
            } else if (state.selectedElementIds.length >= 2) {
              const updated = state.groupElements(state.selectedElementIds, uuidv4());
              if (updated) emitSyncBoard(updated);
            }
          }
        }
        else if (e.key === 'z' || e.key === 'Z') {
          e.preventDefault();
          if (e.shiftKey) {
            const redone = useBoardStore.getState().redo();
            if (redone) emitSyncBoard(redone);
          } else {
            const undone = useBoardStore.getState().undo();
            if (undone) emitSyncBoard(undone);
          }
        }
        else if (e.key === 'y' || e.key === 'Y') {
          e.preventDefault();
          const redone = useBoardStore.getState().redo();
          if (redone) emitSyncBoard(redone);
        }
        else if (e.code === 'BracketRight' || e.code === 'BracketLeft') {
          const state = useBoardStore.getState();
          if (state.selectedElementIds && state.selectedElementIds.length > 0) {
            e.preventDefault();
            const prevElements = state.elements;
            if (e.code === 'BracketRight') {
              if (e.shiftKey) state.bringToFront(state.selectedElementIds);
              else state.bringForward(state.selectedElementIds);
            } else {
              if (e.shiftKey) state.sendToBack(state.selectedElementIds);
              else state.sendBackward(state.selectedElementIds);
            }
            const nextElements = useBoardStore.getState().elements;
            if (nextElements !== prevElements) {
              emitSyncBoard(nextElements);
            }
          }
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        isSpacePressed.current = false;
        isPanning.current = false;
        setIsGrabbing(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [emitDeleteElement, emitSyncBoard, emitElementAdded, emitElementUpdated, openEditorForElement, fitElementsToScreen]);

  useEffect(() => {
    const isTextInputFocused = () => {
      const activeEl = document.activeElement as HTMLElement | null;
      return (
        activeEl?.tagName === 'INPUT' ||
        activeEl?.tagName === 'TEXTAREA' ||
        activeEl?.isContentEditable ||
        useBoardStore.getState().isEditingText
      );
    };

    const handleCopy = (e: ClipboardEvent) => {
      if (isTextInputFocused() || useBoardStore.getState().boardRole === 'viewer') return;
      const state = useBoardStore.getState();
      if (state.selectedElementIds && state.selectedElementIds.length > 0) {
        const selected = state.elements.filter((el) =>
          state.selectedElementIds.includes(el.id)
        );
        if (selected.length > 0) {
          e.preventDefault();
          state.setClipboard(selected);
          e.clipboardData?.setData('application/x-atelier-board', '1');
        }
      }
    };

    const handlePaste = (e: ClipboardEvent) => {
      if (isTextInputFocused() || useBoardStore.getState().boardRole === 'viewer') return;
      const clipboardData = e.clipboardData;
      const hasInternalMarker = Boolean(
        clipboardData?.types?.includes('application/x-atelier-board')
      );

      const pastedImageFiles: File[] = [];
      if (clipboardData?.items) {
        for (let i = 0; i < clipboardData.items.length; i++) {
          const item = clipboardData.items[i];
          if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) pastedImageFiles.push(file);
          }
        }
      }
      if (pastedImageFiles.length === 0 && clipboardData?.files) {
        for (let i = 0; i < clipboardData.files.length; i++) {
          const file = clipboardData.files[i];
          if (file.type.startsWith('image/')) {
            pastedImageFiles.push(file);
          }
        }
      }

      if (!hasInternalMarker && pastedImageFiles.length > 0) {
        e.preventDefault();
        void insertImageFiles(pastedImageFiles);
        return;
      }

      const state = useBoardStore.getState();
      if (state.clipboard && state.clipboard.length > 0) {
        e.preventDefault();
        const pastedElements = state.paste(() => uuidv4());
        if (pastedElements) {
          pastedElements.forEach((el) => emitElementAdded(el));
        }
      }
    };

    window.addEventListener('copy', handleCopy);
    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('copy', handleCopy);
      window.removeEventListener('paste', handlePaste);
    };
  }, [emitElementAdded, insertImageFiles]);

  useEffect(() => {
    const updateSize = () => {
      setDimensions({ width: window.innerWidth, height: window.innerHeight });
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  useEffect(() => {
    if (activeTool !== 'eraser') {
      isErasing.current = false;
      lastErasePos.current = null;
      pendingEraseIdsRef.current.clear();
    }
  }, [activeTool]);

  useEffect(() => {
    const handleWindowMouseUp = () => {
      if (isDrawing.current) {
        commitDraftElement();
      }
      if (isPanning.current) {
        isPanning.current = false;
        setIsGrabbing(false);
      }
      if (isLasering.current) {
        isLasering.current = false;
        if (activeLaserStrokeId.current && laserPendingChunk.current.length > 0) {
          emitLaserPointer?.(activeLaserStrokeId.current, '#ef4444', laserPendingChunk.current);
          laserPendingChunk.current = [];
        }
        activeLaserStrokeId.current = null;
      }
      if (!isErasing.current) return;
      isErasing.current = false;
      lastErasePos.current = null;
      setEraserTrail([]);
      const idsToErase = Array.from(pendingEraseIdsRef.current);
      pendingEraseIdsRef.current.clear();
      setPendingEraseIds([]);
      if (idsToErase.length > 0) {
        useBoardStore.getState().deleteElements(idsToErase);
        idsToErase.forEach((id) => emitDeleteElement(id));
      }
    };
    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => window.removeEventListener('mouseup', handleWindowMouseUp);
  }, [commitDraftElement, emitDeleteElement, emitLaserPointer]);

  const selectedLockSignature = selectedElementIds
    .map((id) => `${id}:${elements.find((el) => el.id === id)?.locked ? 1 : 0}`)
    .join(',');

  useEffect(() => {
    if (!transformerRef.current || !stageRef.current) return;

    const currentEls = useBoardStore.getState().elements;
    const hasLockedSelected = selectedElementIds.some(
      (id) => currentEls.find((el) => el.id === id)?.locked
    );

    if (!textEditor.visible && !editingShapeLabelId && !hasLockedSelected && selectedElementIds && selectedElementIds.length > 0) {
      const selectedNodes = selectedElementIds
        .map(id => stageRef.current?.findOne('#' + id))
        .filter((node): node is Konva.Node => node !== undefined);

      transformerRef.current.nodes(selectedNodes);
      transformerRef.current.getLayer()?.batchDraw();
    } else {
      transformerRef.current.nodes([]);
      transformerRef.current.getLayer()?.batchDraw();
    }
  }, [selectedElementIds, selectedLockSignature, activeTool, textEditor.visible, editingShapeLabelId]);

  const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    if (useBoardStore.getState().followingSocketId) {
      useBoardStore.getState().setFollowingSocketId(null);
    }
    const stage = stageRef.current;
    if (!stage) return;

    const scaleBy = 1.1;
    const oldScale = stage.scaleX();
    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    const mousePointTo = {
      x: (pointer.x - stage.x()) / oldScale,
      y: (pointer.y - stage.y()) / oldScale,
    };

    const newScale = e.evt.deltaY < 0 ? oldScale * scaleBy : oldScale / scaleBy;
    if (newScale < 0.1 || newScale > 10) return;

    setScale(newScale);
    setStagePos({
      x: pointer.x - mousePointTo.x * newScale,
      y: pointer.y - mousePointTo.y * newScale,
    });
  };

  const handleMouseDown = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (isReadOnly) {
      isPanning.current = true;
      setIsGrabbing(true);
      const clientX = (e.evt as MouseEvent).clientX || (e.evt as unknown as TouchEvent).touches?.[0]?.clientX || 0;
      const clientY = (e.evt as MouseEvent).clientY || (e.evt as unknown as TouchEvent).touches?.[0]?.clientY || 0;
      lastPanPos.current = { x: clientX, y: clientY };
      return;
    }

    if (textEditor.visible || useBoardStore.getState().isEditingText) {
      useBoardStore.getState().setSelectedElementIds([]);
      if (
        activeTool !== 'select' &&
        activeTool !== 'pen' &&
        activeTool !== 'highlighter' &&
        activeTool !== 'marker' &&
        activeTool !== 'eraser' &&
        activeTool !== 'laser'
      ) {
        useBoardStore.getState().setActiveTool('select');
      }
      return;
    }

    if (('button' in e.evt && (e.evt.button === 2 || e.evt.button === 1)) || isSpacePressed.current) {
      if ('button' in e.evt && e.evt.button === 1) {
        e.evt.preventDefault();
      }

      if ('button' in e.evt && e.evt.button === 2) {
        useBoardStore.getState().setSelectedElementIds([]);
        if (
          activeTool !== 'select' &&
          activeTool !== 'pen' &&
          activeTool !== 'highlighter' &&
          activeTool !== 'marker' &&
          activeTool !== 'eraser' &&
          activeTool !== 'laser'
        ) {
          useBoardStore.getState().setActiveTool('select');
        }
      }

      isPanning.current = true;
      setIsGrabbing(true);
      const clientX = (e.evt as MouseEvent).clientX || (e.evt as unknown as TouchEvent).touches?.[0]?.clientX;
      const clientY = (e.evt as MouseEvent).clientY || (e.evt as unknown as TouchEvent).touches?.[0]?.clientY;
      lastPanPos.current = { x: clientX, y: clientY };
      return;
    }

    if (activeTool === 'select') {
      if (commentDraftPos) setCommentDraftPos(null);
      if (activeCommentId) setActiveCommentId(null);
      const clickedOnEmpty = e.target === e.target.getStage();
      if (clickedOnEmpty) {
        setSelectedElementIds([]);

        const stage = stageRef.current;
        const pointer = stage?.getPointerPosition();
        if (stage && pointer) {
          const x = (pointer.x - stage.x()) / scale;
          const y = (pointer.y - stage.y()) / scale;
          setSelectionBox({ visible: true, startX: x, startY: y, endX: x, endY: y });
        }
      }
      return;
    }

    if (activeTool === 'comment') {
      e.evt.preventDefault();
      const stage = stageRef.current;
      const pointer = stage?.getPointerPosition();
      if (stage && pointer) {
        const cx = (pointer.x - stage.x()) / scale;
        const cy = (pointer.y - stage.y()) / scale;
        setActiveCommentId(null);
        setCommentDraftPos({ x: cx, y: cy });
        useBoardStore.getState().setActiveTool('select');
      }
      return;
    }

    if (activeTool === 'text') {
      e.evt.preventDefault();

      const stage = stageRef.current;
      const pointer = stage?.getPointerPosition();
      if (stage && pointer) {
        const x = (pointer.x - stage.x()) / scale;
        const y = (pointer.y - stage.y()) / scale;

        const newTextId = uuidv4();
        const currentFontSize = useBoardStore.getState().fontSize || 16;
        const currentFontFamily = useBoardStore.getState().fontFamily || 'Arial';
        const currentTextColor = useBoardStore.getState().textColor || '#000000';

        useBoardStore.getState().saveHistory();
        const newTextElement: BoardElement = {
          id: newTextId,
          type: 'text',
          text: '',
          richContent: '',
          x,
          y,
          width: 200,
          strokeColor: currentTextColor,
          strokeWidth: 2,
          fontSize: currentFontSize,
          textColor: currentTextColor,
          fontFamily: currentFontFamily,
          fontStyle: 'normal',
          textDecoration: '',
          textAlign: 'left',
          lineHeight: 1.4,
          scaleX: 1,
          scaleY: 1,
          rotation: 0
        };

        const currentElements = useBoardStore.getState().elements;
        useBoardStore.getState().setElements([...currentElements, newTextElement]);
        emitElementAdded(newTextElement);
        useBoardStore.getState().setSelectedElementIds([newTextId]);
        useBoardStore.getState().setActiveTool('select');

        openEditorForElement(newTextElement);
      }
      return;
    }

    if (activeTool === 'sticky') {
      e.evt.preventDefault();

      const stage = stageRef.current;
      const pointer = stage?.getPointerPosition();
      if (stage && pointer) {
        const x = (pointer.x - stage.x()) / scale;
        const y = (pointer.y - stage.y()) / scale;

        useBoardStore.getState().saveHistory();
        const newSticky: BoardElement = {
          id: uuidv4(),
          type: 'sticky',
          x: x - 80,
          y: y - 80,
          width: 160,
          height: 160,
          fillColor: '#fef08a',
          strokeColor: '#ca8a04',
          strokeWidth: 1,
          text: '',
          fontFamily: 'Arial',
          fontStyle: 'normal',
          textDecoration: '',
          textAlign: 'center',
          fontSize: 16,
          textColor: '#1f2937',
          lineHeight: 1.4,
          scaleX: 1,
          scaleY: 1,
          rotation: 0
        };

        const nextElements = [...elements, newSticky];
        setElements(nextElements);
        emitElementAdded(newSticky);
        setSelectedElementIds([newSticky.id]);
        useBoardStore.getState().setActiveTool('select');

        openEditorForElement(newSticky);
      }
      return;
    }

    const stage = stageRef.current;
    const pointer = stage?.getPointerPosition();
    if (!stage || !pointer) return;

    const x = (pointer.x - stage.x()) / scale;
    const y = (pointer.y - stage.y()) / scale;

    if (activeTool === 'laser') {
      isLasering.current = true;
      const strokeId = uuidv4();
      activeLaserStrokeId.current = strokeId;
      laserPendingChunk.current = [{ x, y }];
      lastLaserEmit.current = Date.now();
      useBoardStore.getState().appendLaserPoints(strokeId, '#ef4444', [{ x, y }]);
      emitLaserPointer?.(strokeId, '#ef4444', [{ x, y }]);
      laserPendingChunk.current = [];
      return;
    }

    if (activeTool === 'eraser') {
      isErasing.current = true;
      lastErasePos.current = { x, y };
      pendingEraseIdsRef.current.clear();
      setSelectedElementIds([]);
      if (eraserCursorRef.current) {
        eraserCursorRef.current.style.opacity = '1';
        eraserCursorRef.current.style.transform = `translate3d(${pointer.x}px, ${pointer.y}px, 0) translate(-50%, -50%)`;
      }
      setEraserTrail([x, y]);

      const eraserRadius = Math.max(8, strokeWidth * 1.6) / scale;
      const hitIds = collectErasedElementIds(
        useBoardStore.getState().elements,
        { x, y },
        { x, y },
        eraserRadius,
        pendingEraseIdsRef.current
      );
      setPendingEraseIds(hitIds.length > 0 ? Array.from(pendingEraseIdsRef.current) : []);
      return;
    }

    isDrawing.current = true;
    drawStartPos.current = { x, y };
    setSelectedElementIds([]);

    const currentFill = useBoardStore.getState().fillColor;
    const newElement: BoardElement = {
      id: uuidv4(),
      type: activeTool,
      strokeColor,
      strokeWidth,
      fillColor: currentFill !== 'transparent' ? currentFill : undefined,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      ...(activeTool === 'pen' || activeTool === 'highlighter' || activeTool === 'marker'
        ? { x: 0, y: 0, points: [x, y] }
        : activeTool === 'line' || activeTool === 'arrow' || activeTool === 'arrow_double'
          ? { x: 0, y: 0, points: [x, y, x, y] }
          : { x, y, width: 0, height: 0, radius: 0 })
    };

    draftElementRef.current = newElement;
    setDraftElement(newElement);
  };

  const handleMouseMove = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    const stage = stageRef.current;
    const pointer = stage?.getPointerPosition();

    if (stage && pointer) {
      const currentX = (pointer.x - stage.x()) / scale;
      const currentY = (pointer.y - stage.y()) / scale;

      if (activeTool === 'eraser' && eraserCursorRef.current) {
        eraserCursorRef.current.style.opacity = isGrabbing ? '0' : '1';
        eraserCursorRef.current.style.transform = `translate3d(${pointer.x}px, ${pointer.y}px, 0) translate(-50%, -50%)`;
      }

      const now = Date.now();
      if (now - lastCursorEmit.current > 35) {
        emitCursorMove(currentX, currentY, strokeColor);
        lastCursorEmit.current = now;
      }
    }

    if (isPanning.current) {
      if (useBoardStore.getState().followingSocketId) {
        useBoardStore.getState().setFollowingSocketId(null);
      }
      const clientX = (e.evt as MouseEvent).clientX || (e.evt as unknown as TouchEvent).touches?.[0]?.clientX;
      const clientY = (e.evt as MouseEvent).clientY || (e.evt as unknown as TouchEvent).touches?.[0]?.clientY;

      const dx = clientX - lastPanPos.current.x;
      const dy = clientY - lastPanPos.current.y;
      lastPanPos.current = { x: clientX, y: clientY };

      panDeltaRef.current.dx += dx;
      panDeltaRef.current.dy += dy;
      if (panRafRef.current === null) {
        panRafRef.current = requestAnimationFrame(() => {
          panRafRef.current = null;
          const { dx: accX, dy: accY } = panDeltaRef.current;
          panDeltaRef.current.dx = 0;
          panDeltaRef.current.dy = 0;
          if (accX !== 0 || accY !== 0) {
            setStagePos((prev) => ({ x: prev.x + accX, y: prev.y + accY }));
          }
        });
      }
      return;
    }

    if (isLasering.current && activeTool === 'laser' && stage && pointer && activeLaserStrokeId.current) {
      const currentX = (pointer.x - stage.x()) / scale;
      const currentY = (pointer.y - stage.y()) / scale;
      useBoardStore
        .getState()
        .appendLaserPoints(activeLaserStrokeId.current, '#ef4444', [{ x: currentX, y: currentY }]);
      laserPendingChunk.current.push({ x: currentX, y: currentY });

      const now = Date.now();
      if (now - lastLaserEmit.current >= 28 && laserPendingChunk.current.length > 0) {
        emitLaserPointer?.(activeLaserStrokeId.current, '#ef4444', laserPendingChunk.current);
        laserPendingChunk.current = [];
        lastLaserEmit.current = now;
      }
      return;
    }

    if (isErasing.current && activeTool === 'eraser' && stage && pointer) {
      const currentX = (pointer.x - stage.x()) / scale;
      const currentY = (pointer.y - stage.y()) / scale;
      const from = lastErasePos.current || { x: currentX, y: currentY };
      const eraserRadius = Math.max(8, strokeWidth * 1.6) / scale;

      const newlyHit = collectErasedElementIds(
        useBoardStore.getState().elements,
        from,
        { x: currentX, y: currentY },
        eraserRadius,
        pendingEraseIdsRef.current
      );
      if (newlyHit.length > 0) {
        setPendingEraseIds(Array.from(pendingEraseIdsRef.current));
      }

      setEraserTrail((prev) => {
        const next = [...prev, currentX, currentY];
        return next.length > 28 ? next.slice(next.length - 28) : next;
      });
      lastErasePos.current = { x: currentX, y: currentY };
      return;
    }

    if (activeTool === 'select' && selectionBox.visible) {
      const stage = stageRef.current;
      const pointer = stage?.getPointerPosition();
      if (stage && pointer) {
        setSelectionBox({
          ...selectionBox,
          endX: (pointer.x - stage.x()) / scale,
          endY: (pointer.y - stage.y()) / scale
        });
      }
      return;
    }

    if (!isDrawing.current || !stage || !pointer || !draftElementRef.current) return;

    const currentX = (pointer.x - stage.x()) / scale;
    const currentY = (pointer.y - stage.y()) / scale;
    const draft = draftElementRef.current;
    const isShift = Boolean((e.evt as MouseEvent | undefined)?.shiftKey);

    if (activeTool === 'pen' || activeTool === 'highlighter' || activeTool === 'marker') {
      const points = draft.points as number[];
      const lastX = points[points.length - 2];
      const lastY = points[points.length - 1];
      const minStep = 2.5 / Math.max(0.25, scale);
      if (Math.hypot(currentX - lastX, currentY - lastY) < minStep) {
        return;
      }
      draft.points = [...points, currentX, currentY];
    } else if (activeTool === 'line' || activeTool === 'arrow' || activeTool === 'arrow_double') {
      const points = draft.points as number[];
      let endX = currentX;
      let endY = currentY;
      if (isShift) {
        const dx = currentX - points[0];
        const dy = currentY - points[1];
        const dist = Math.hypot(dx, dy);
        if (dist > 0) {
          const snappedAngle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
          endX = points[0] + Math.cos(snappedAngle) * dist;
          endY = points[1] + Math.sin(snappedAngle) * dist;
        }
      }
      draft.points = [points[0], points[1], endX, endY];
    } else if (BOX_SHAPES.includes(activeTool)) {
      const startX = drawStartPos.current.x;
      const startY = drawStartPos.current.y;
      const dx = currentX - startX;
      const dy = currentY - startY;
      if (isShift) {
        const size = Math.max(Math.abs(dx), Math.abs(dy));
        draft.x = dx < 0 ? startX - size : startX;
        draft.y = dy < 0 ? startY - size : startY;
        draft.width = size;
        draft.height = size;
      } else {
        draft.x = Math.min(startX, currentX);
        draft.y = Math.min(startY, currentY);
        draft.width = Math.abs(dx);
        draft.height = Math.abs(dy);
      }
    } else if (
      activeTool === 'star' || activeTool === 'hexagon' || activeTool === 'pentagon' || activeTool === 'octagon'
    ) {
      const startX = drawStartPos.current.x;
      const startY = drawStartPos.current.y;
      const w = Math.abs(currentX - startX);
      const h = Math.abs(currentY - startY);
      draft.x = (startX + currentX) / 2;
      draft.y = (startY + currentY) / 2;
      draft.width = w;
      draft.height = h;
      draft.radius = Math.max(w, h) / 2;
    } else if (activeTool === 'circle') {
      const startX = drawStartPos.current.x;
      const startY = drawStartPos.current.y;
      draft.radius = Math.hypot(currentX - startX, currentY - startY);
    }

    if (drawRafRef.current === null) {
      drawRafRef.current = requestAnimationFrame(() => {
        drawRafRef.current = null;
        if (draftElementRef.current) {
          setDraftElement({ ...draftElementRef.current });
        }
      });
    }
  };

  const handleMouseUp = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (isLasering.current) {
      isLasering.current = false;
      if (activeLaserStrokeId.current && laserPendingChunk.current.length > 0) {
        emitLaserPointer?.(activeLaserStrokeId.current, '#ef4444', laserPendingChunk.current);
        laserPendingChunk.current = [];
      }
      activeLaserStrokeId.current = null;
      return;
    }

    if (isErasing.current) {
      isErasing.current = false;
      lastErasePos.current = null;
      setEraserTrail([]);
      const idsToErase = Array.from(pendingEraseIdsRef.current);
      pendingEraseIdsRef.current.clear();
      setPendingEraseIds([]);
      if (idsToErase.length > 0) {
        useBoardStore.getState().deleteElements(idsToErase);
        idsToErase.forEach((id) => emitDeleteElement(id));
      }
      return;
    }

    if (selectionBox.visible) {
      setSelectionBox({ ...selectionBox, visible: false });

      const boxRect = {
        x: Math.min(selectionBox.startX, selectionBox.endX),
        y: Math.min(selectionBox.startY, selectionBox.endY),
        width: Math.abs(selectionBox.endX - selectionBox.startX),
        height: Math.abs(selectionBox.endY - selectionBox.startY)
      };

      if (boxRect.width > 5 && boxRect.height > 5) {
        const intersectedIds = elements.filter(el => {
          const b = getElementBounds(el);
          if (!b) return false;
          return !(
            boxRect.x > b.right ||
            boxRect.x + boxRect.width < b.x ||
            boxRect.y > b.bottom ||
            boxRect.y + boxRect.height < b.y
          );
        }).map(el => el.id);

        if (intersectedIds.length > 0) {
          setSelectedElementIds(expandSelectionWithGroups(intersectedIds, elements));
        }
      }
    }

    if (isDrawing.current) {
      commitDraftElement();
    }

    if (isPanning.current && (isReadOnly || ('button' in e.evt && (e.evt.button === 2 || e.evt.button === 1)) || !('button' in e.evt))) {
      isPanning.current = false;
      setIsGrabbing(false);
    }
  };

  const getBackgroundStyle = () => {
    const { type, bgColor, patternColor } = background;
    let backgroundImage = 'none';
    const patternSize = 20 * scale;
    if (type === 'grid') {
      backgroundImage = `linear-gradient(to right, ${patternColor} 1px, transparent 1px), linear-gradient(to bottom, ${patternColor} 1px, transparent 1px)`;
    } else if (type === 'dots') {
      backgroundImage = `radial-gradient(${patternColor} 1px, transparent 1px)`;
    } else if (type === 'lines') {
      backgroundImage = `linear-gradient(to bottom, ${patternColor} 1px, transparent 1px)`;
    }
    return {
      backgroundColor: bgColor,
      backgroundImage,
      backgroundSize: `${patternSize}px ${patternSize}px`,
      backgroundPosition: `${stagePos.x}px ${stagePos.y}px`,
    };
  };

  const handleDragStart = (e: Konva.KonvaEventObject<DragEvent>) => {
    isDrawing.current = false;
    const state = useBoardStore.getState();
    const id = e.target.id();
    const targetEl = state.elements.find((el) => el.id === id);
    if (targetEl?.locked) {
      e.target.stopDrag();
      return;
    }

    const currentSelected = state.selectedElementIds;
    if (!currentSelected.includes(id)) {
      state.setSelectedElementIds(expandSelectionWithGroups([id], state.elements));
    }

    const activeSelection = useBoardStore.getState().selectedElementIds;
    if (activeSelection.some((selId) => state.elements.find((el) => el.id === selId)?.locked)) {
      e.target.stopDrag();
      return;
    }

    setIsInteracting(true);

    const stage = stageRef.current;
    if (stage) {
      dragStartPositions.current = {};
      dragSelectedNodesRef.current.clear();
      activeSelection.forEach(selId => {
        const node = stage.findOne('#' + selId);
        if (node) {
          dragStartPositions.current[selId] = { x: node.x(), y: node.y() };
          dragSelectedNodesRef.current.set(selId, node);
        }
      });
      const selectedSet = new Set(activeSelection);
      const selectedEls = state.elements.filter((el) => selectedSet.has(el.id));
      dragStartBounds.current = getUnionBounds(selectedEls);
      dragOtherBoundsRef.current = state.elements
        .filter((el) => !selectedSet.has(el.id))
        .map((el) => getElementBounds(el))
        .filter((b): b is ElementBounds => b !== null);
      lastGuidesRef.current = [];
    }
  };

  const handleDragMoveEvent = (e: Konva.KonvaEventObject<DragEvent>) => {
    const id = e.target.id();
    const state = useBoardStore.getState();
    const currentSelected = state.selectedElementIds;
    if (!currentSelected.includes(id)) return;
    const startPos = dragStartPositions.current[id];
    if (!startPos) return;

    const lockAxis = Boolean((e.evt as MouseEvent | undefined)?.shiftKey);
    let rawDeltaX = e.target.x() - startPos.x;
    let rawDeltaY = e.target.y() - startPos.y;
    const lockHorizontal = Math.abs(rawDeltaX) >= Math.abs(rawDeltaY);
    if (lockAxis) {
      if (lockHorizontal) {
        rawDeltaY = 0;
      } else {
        rawDeltaX = 0;
      }
    }
    let finalDeltaX = rawDeltaX;
    let finalDeltaY = rawDeltaY;

    const bypassSnap = Boolean((e.evt as MouseEvent | undefined)?.altKey);
    if (!bypassSnap && dragStartBounds.current) {
      const b = dragStartBounds.current;
      const proposed: ElementBounds = {
        x: b.x + rawDeltaX,
        y: b.y + rawDeltaY,
        width: b.width,
        height: b.height,
        cx: b.cx + rawDeltaX,
        cy: b.cy + rawDeltaY,
        right: b.right + rawDeltaX,
        bottom: b.bottom + rawDeltaY,
      };
      const snap = computeSmartSnap({
        movingBounds: proposed,
        otherBounds: dragOtherBoundsRef.current,
        threshold: 6 / (scaleRef.current || 1),
        snapToGrid: state.snapToGrid,
        gridSize: 20,
      });
      if (lockAxis) {
        if (lockHorizontal) {
          finalDeltaX += snap.dx;
        } else {
          finalDeltaY += snap.dy;
        }
      } else {
        finalDeltaX += snap.dx;
        finalDeltaY += snap.dy;
      }
      const nextGuides = lockAxis
        ? snap.guides.filter((g) =>
            lockHorizontal ? g.orientation === 'vertical' : g.orientation === 'horizontal'
          )
        : snap.guides;
      if (!areGuidesEqual(lastGuidesRef.current, nextGuides)) {
        lastGuidesRef.current = nextGuides;
        setAlignmentGuides(nextGuides);
      }
    } else if (lastGuidesRef.current.length > 0) {
      lastGuidesRef.current = [];
      setAlignmentGuides([]);
    }

    e.target.x(startPos.x + finalDeltaX);
    e.target.y(startPos.y + finalDeltaY);

    currentSelected.forEach(selId => {
      if (selId !== id) {
        const node = dragSelectedNodesRef.current.get(selId);
        const nStart = dragStartPositions.current[selId];
        if (node && nStart) {
          node.x(nStart.x + finalDeltaX);
          node.y(nStart.y + finalDeltaY);
        }
      }
    });
  };

  const handleDragEnd = (e: Konva.KonvaEventObject<DragEvent>, id: string) => {
    setIsInteracting(false);
    if (lastGuidesRef.current.length > 0) {
      lastGuidesRef.current = [];
      setAlignmentGuides([]);
    }
    dragStartBounds.current = null;
    dragOtherBoundsRef.current = [];
    dragSelectedNodesRef.current.clear();

    const startPos = dragStartPositions.current[id];
    if (!startPos) {
      dragStartPositions.current = {};
      return;
    }

    const deltaX = e.target.x() - startPos.x;
    const deltaY = e.target.y() - startPos.y;
    const savedStarts = { ...dragStartPositions.current };
    dragStartPositions.current = {};

    if (deltaX === 0 && deltaY === 0) return;

    const currentSelected = useBoardStore.getState().selectedElementIds;
    useBoardStore.getState().saveHistory();

    if (currentSelected.includes(id)) {
      currentSelected.forEach(selId => {
        const nStart = savedStarts[selId];
        if (nStart) {
          const newX = nStart.x + deltaX;
          const newY = nStart.y + deltaY;
          useBoardStore.getState().updateElement(selId, { x: newX, y: newY });
          const el = useBoardStore.getState().elements.find(e => e.id === selId);
          if (el) emitElementUpdated(el);
        }
      });
    } else {
      useBoardStore.getState().updateElement(id, {
        x: e.target.x(),
        y: e.target.y(),
      });

      const element = useBoardStore.getState().elements.find(el => el.id === id);
      if (element) {
        emitElementUpdated(element);
      }
    }
  };

  const handleElementClick = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>, id: string) => {
    if (isReadOnly) return;
    if ('button' in e.evt && e.evt.button !== 0) return;
    if (textEditor.visible || useBoardStore.getState().isEditingText) return;
    if (activeTool !== 'select') return;

    const targetGroupIds = expandSelectionWithGroups([id], elements);
    const isShiftPressed = e.evt.shiftKey;
    if (isShiftPressed) {
      const allAlreadySelected = targetGroupIds.every((gid) => selectedElementIds.includes(gid));
      if (allAlreadySelected) {
        setSelectedElementIds(selectedElementIds.filter((i) => !targetGroupIds.includes(i)));
      } else {
        setSelectedElementIds(Array.from(new Set([...selectedElementIds, ...targetGroupIds])));
      }
    } else {
      if (selectedElementIds.length === 1 && selectedElementIds[0] === id) {
        const el = elements.find(item => item.id === id);
        if (el && !el.locked && (el.type === 'text' || el.type === 'sticky')) {
          openEditorForElement(el);
          return;
        }
      }
      setSelectedElementIds(targetGroupIds);
    }
  };

  const handleStageDblClick = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (isReadOnly || activeTool !== 'select') return;
    const target = e.target;
    const id = target.id() || target.getParent()?.id();
    if (id) {
      const el = elements.find(item => item.id === id);
      if (el?.locked) return;
      if (el && (el.type === 'text' || el.type === 'sticky')) {
        openEditorForElement(el);
        return;
      }
      if (el && isLabelableShape(el.type)) {
        setSelectedElementIds([el.id]);
        setEditingShapeLabelId(el.id);
        return;
      }
    }

    const stage = stageRef.current;
    const pointer = stage?.getPointerPosition();
    if (stage && pointer) {
      const cx = (pointer.x - stage.x()) / scale;
      const cy = (pointer.y - stage.y()) / scale;
      for (let i = elements.length - 1; i >= 0; i--) {
        const candidate = elements[i];
        if (!candidate.locked && isPointInsideLabelableShape(cx, cy, candidate)) {
          setSelectedElementIds([candidate.id]);
          setEditingShapeLabelId(candidate.id);
          return;
        }
      }
    }
  };

  const syncShapeLabelNode = (groupNode: Konva.Group, updatedEl: BoardElement) => {
    const labelNode = groupNode.findOne('.shape-label') as Konva.Text | null;
    if (labelNode) {
      const box = getShapeLabelBox(updatedEl);
      labelNode.setAttrs({
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
      });
    }
  };

  const handleTransformStart = () => {
    setIsInteracting(true);
    useBoardStore.getState().saveHistory();
  };

  const handleTransform = (e: Konva.KonvaEventObject<Event>, id: string) => {
    const node = e.target;
    const element = useBoardStore.getState().elements.find(el => el.id === id);
    if (!element) return;

    if (element.type === 'text') {
      const textNode = node as Konva.Text;
      const currentScaleX = textNode.scaleX();
      const currentWidth = textNode.width();
      const newWidth = Math.max(30, currentWidth * currentScaleX);

      textNode.setAttrs({
        width: newWidth,
        scaleX: 1,
        scaleY: 1,
      });
      return;
    }

    if (element.type === 'sticky') {
      const groupNode = node as Konva.Group;
      const sx = groupNode.scaleX();
      const sy = groupNode.scaleY();
      const rect = groupNode.findOne('Rect') as Konva.Rect;
      const text = groupNode.findOne('Text') as Konva.Text;
      const currentW = rect ? rect.width() : ((element.width as number) || 160);
      const currentH = rect ? rect.height() : ((element.height as number) || 160);
      const newW = Math.max(80, currentW * sx);
      const newH = Math.max(80, currentH * sy);

      groupNode.scaleX(1);
      groupNode.scaleY(1);

      if (rect) {
        rect.width(newW);
        rect.height(newH);
      }
      if (text) {
        text.width(newW - 24);
        text.height(newH - 24);
      }
      return;
    }

    if (element.type === 'image') {
      const imgNode = node as Konva.Image;
      const newW = Math.max(20, imgNode.width() * Math.abs(imgNode.scaleX()));
      const newH = Math.max(20, imgNode.height() * Math.abs(imgNode.scaleY()));
      imgNode.width(newW);
      imgNode.height(newH);
      imgNode.scaleX(1);
      imgNode.scaleY(1);
      return;
    }

    if (element.type === 'rectangle' || element.type === 'rounded_rectangle') {
      const groupNode = node as Konva.Group;
      const rectNode = groupNode.findOne('.shape-body') as Konva.Rect | null;
      const sx = Math.abs(groupNode.scaleX());
      const sy = Math.abs(groupNode.scaleY());
      const baseW = rectNode ? rectNode.width() : Math.abs((element.width as number) || 100);
      const baseH = rectNode ? rectNode.height() : Math.abs((element.height as number) || 100);
      const newW = Math.max(10, baseW * sx);
      const newH = Math.max(10, baseH * sy);
      groupNode.scaleX(1);
      groupNode.scaleY(1);
      if (rectNode) {
        rectNode.width(newW);
        rectNode.height(newH);
      }
      syncShapeLabelNode(groupNode, { ...element, width: newW, height: newH });
      return;
    }

    if (element.type === 'circle') {
      const groupNode = node as Konva.Group;
      const circleNode = groupNode.findOne('.shape-body') as Konva.Circle | null;
      const sx = groupNode.scaleX();
      const sy = groupNode.scaleY();
      const factor = Math.abs(sx - 1) >= Math.abs(sy - 1) ? Math.abs(sx) : Math.abs(sy);
      const baseR = circleNode ? circleNode.radius() : ((element.radius as number) || 50);
      const newRadius = Math.max(10, baseR * factor);
      groupNode.scaleX(1);
      groupNode.scaleY(1);
      if (circleNode) {
        circleNode.radius(newRadius);
      }
      syncShapeLabelNode(groupNode, { ...element, radius: newRadius });
      return;
    }

    if (element.type === 'star') {
      const groupNode = node as Konva.Group;
      const starNode = groupNode.findOne('.shape-body') as Konva.Star | null;
      const sx = groupNode.scaleX();
      const sy = groupNode.scaleY();
      const factor = Math.abs(sx - 1) >= Math.abs(sy - 1) ? Math.abs(sx) : Math.abs(sy);
      const baseR = starNode ? starNode.outerRadius() : ((element.radius as number) || 50);
      const newOuter = Math.max(10, baseR * factor);
      groupNode.scaleX(1);
      groupNode.scaleY(1);
      if (starNode) {
        starNode.outerRadius(newOuter);
        starNode.innerRadius(newOuter / 2);
      }
      syncShapeLabelNode(groupNode, { ...element, radius: newOuter });
      return;
    }

    if (element.type === 'hexagon' || element.type === 'pentagon' || element.type === 'octagon') {
      const groupNode = node as Konva.Group;
      const polyNode = groupNode.findOne('.shape-body') as Konva.RegularPolygon | null;
      const sx = groupNode.scaleX();
      const sy = groupNode.scaleY();
      const factor = Math.abs(sx - 1) >= Math.abs(sy - 1) ? Math.abs(sx) : Math.abs(sy);
      const baseR = polyNode ? polyNode.radius() : ((element.radius as number) || 50);
      const newRadius = Math.max(10, baseR * factor);
      groupNode.scaleX(1);
      groupNode.scaleY(1);
      if (polyNode) {
        polyNode.radius(newRadius);
      }
      syncShapeLabelNode(groupNode, { ...element, radius: newRadius });
      return;
    }

    if (POLYGON_LINE_SHAPES.includes(element.type)) {
      const groupNode = node as Konva.Group;
      const lineNode = groupNode.findOne('.shape-body') as Konva.Line | null;
      const baseW = (groupNode.getAttr('_liveW') as number | undefined) ?? Math.abs((element.width as number) || 100);
      const baseH = (groupNode.getAttr('_liveH') as number | undefined) ?? Math.abs((element.height as number) || 100);
      const newW = Math.max(10, baseW * Math.abs(groupNode.scaleX()));
      const newH = Math.max(10, baseH * Math.abs(groupNode.scaleY()));
      groupNode.scaleX(1);
      groupNode.scaleY(1);
      groupNode.setAttr('_liveW', newW);
      groupNode.setAttr('_liveH', newH);
      if (lineNode) {
        lineNode.points(getPolygonPoints(element.type, newW, newH));
      }
      syncShapeLabelNode(groupNode, { ...element, width: newW, height: newH });
      return;
    }
  };

  const handleTransformEnd = (e: Konva.KonvaEventObject<Event>, id: string) => {
    setIsInteracting(false);
    const node = e.target;
    const element = useBoardStore.getState().elements.find(el => el.id === id);
    if (!element) return;

    if (element.type === 'text') {
      const textNode = node as Konva.Text;
      const currentScaleX = textNode.scaleX();
      const currentWidth = textNode.width();
      const newWidth = Math.max(30, currentWidth * currentScaleX);

      textNode.setAttrs({
        width: newWidth,
        scaleX: 1,
        scaleY: 1,
      });

      const newProps = {
        x: textNode.x(),
        y: textNode.y(),
        width: newWidth,
        scaleX: 1,
        scaleY: 1,
        rotation: textNode.rotation(),
      };
      useBoardStore.getState().updateElement(id, newProps);
      emitElementUpdated({ ...element, ...newProps });
      return;
    }

    if (element.type === 'sticky') {
      const groupNode = node as Konva.Group;
      const rect = groupNode.findOne('Rect') as Konva.Rect;
      const text = groupNode.findOne('Text') as Konva.Text;
      const currentW = rect ? rect.width() : ((element.width as number) || 160);
      const currentH = rect ? rect.height() : ((element.height as number) || 160);
      const newW = Math.max(80, currentW * groupNode.scaleX());
      const newH = Math.max(80, currentH * groupNode.scaleY());

      groupNode.scaleX(1);
      groupNode.scaleY(1);

      if (rect) { rect.width(newW); rect.height(newH); }
      if (text) { text.width(newW - 24); text.height(newH - 24); }

      const newProps = {
        x: groupNode.x(),
        y: groupNode.y(),
        width: newW,
        height: newH,
        scaleX: 1,
        scaleY: 1,
        rotation: groupNode.rotation(),
      };
      useBoardStore.getState().updateElement(id, newProps);
      emitElementUpdated({ ...element, ...newProps });
      return;
    }

    if (element.type === 'image') {
      const imgNode = node as Konva.Image;
      const newW = Math.max(20, imgNode.width() * Math.abs(imgNode.scaleX()));
      const newH = Math.max(20, imgNode.height() * Math.abs(imgNode.scaleY()));
      imgNode.width(newW);
      imgNode.height(newH);
      imgNode.scaleX(1);
      imgNode.scaleY(1);
      const newProps = {
        x: imgNode.x(),
        y: imgNode.y(),
        width: newW,
        height: newH,
        scaleX: 1,
        scaleY: 1,
        rotation: imgNode.rotation(),
      };
      useBoardStore.getState().updateElement(id, newProps);
      emitElementUpdated({ ...element, ...newProps });
      return;
    }

    if (element.type === 'rectangle' || element.type === 'rounded_rectangle') {
      const groupNode = node as Konva.Group;
      const rectNode = groupNode.findOne('.shape-body') as Konva.Rect | null;
      const baseW = rectNode ? rectNode.width() : Math.abs((element.width as number) || 100);
      const baseH = rectNode ? rectNode.height() : Math.abs((element.height as number) || 100);
      const newW = Math.max(10, baseW * Math.abs(groupNode.scaleX()));
      const newH = Math.max(10, baseH * Math.abs(groupNode.scaleY()));
      groupNode.scaleX(1);
      groupNode.scaleY(1);
      if (rectNode) {
        rectNode.width(newW);
        rectNode.height(newH);
      }
      const newProps = {
        x: groupNode.x(),
        y: groupNode.y(),
        width: newW,
        height: newH,
        scaleX: 1,
        scaleY: 1,
        rotation: groupNode.rotation(),
      };
      syncShapeLabelNode(groupNode, { ...element, ...newProps });
      useBoardStore.getState().updateElement(id, newProps);
      emitElementUpdated({ ...element, ...newProps });
      return;
    }

    if (element.type === 'circle') {
      const groupNode = node as Konva.Group;
      const circleNode = groupNode.findOne('.shape-body') as Konva.Circle | null;
      const sx = groupNode.scaleX();
      const sy = groupNode.scaleY();
      const factor = Math.abs(sx - 1) >= Math.abs(sy - 1) ? Math.abs(sx) : Math.abs(sy);
      const baseR = circleNode ? circleNode.radius() : ((element.radius as number) || 50);
      const newRadius = Math.max(10, baseR * factor);
      groupNode.scaleX(1);
      groupNode.scaleY(1);
      if (circleNode) {
        circleNode.radius(newRadius);
      }
      const newProps = {
        x: groupNode.x(),
        y: groupNode.y(),
        radius: newRadius,
        scaleX: 1,
        scaleY: 1,
        rotation: groupNode.rotation(),
      };
      syncShapeLabelNode(groupNode, { ...element, ...newProps });
      useBoardStore.getState().updateElement(id, newProps);
      emitElementUpdated({ ...element, ...newProps });
      return;
    }

    if (element.type === 'star') {
      const groupNode = node as Konva.Group;
      const starNode = groupNode.findOne('.shape-body') as Konva.Star | null;
      const sx = groupNode.scaleX();
      const sy = groupNode.scaleY();
      const factor = Math.abs(sx - 1) >= Math.abs(sy - 1) ? Math.abs(sx) : Math.abs(sy);
      const baseR = starNode ? starNode.outerRadius() : ((element.radius as number) || 50);
      const newRadius = Math.max(10, baseR * factor);
      groupNode.scaleX(1);
      groupNode.scaleY(1);
      if (starNode) {
        starNode.outerRadius(newRadius);
        starNode.innerRadius(newRadius / 2);
      }
      const newProps = {
        x: groupNode.x(),
        y: groupNode.y(),
        radius: newRadius,
        width: newRadius * 2,
        height: newRadius * 2,
        scaleX: 1,
        scaleY: 1,
        rotation: groupNode.rotation(),
      };
      syncShapeLabelNode(groupNode, { ...element, ...newProps });
      useBoardStore.getState().updateElement(id, newProps);
      emitElementUpdated({ ...element, ...newProps });
      return;
    }

    if (element.type === 'hexagon' || element.type === 'pentagon' || element.type === 'octagon') {
      const groupNode = node as Konva.Group;
      const polyNode = groupNode.findOne('.shape-body') as Konva.RegularPolygon | null;
      const sx = groupNode.scaleX();
      const sy = groupNode.scaleY();
      const factor = Math.abs(sx - 1) >= Math.abs(sy - 1) ? Math.abs(sx) : Math.abs(sy);
      const baseR = polyNode ? polyNode.radius() : ((element.radius as number) || 50);
      const newRadius = Math.max(10, baseR * factor);
      groupNode.scaleX(1);
      groupNode.scaleY(1);
      if (polyNode) {
        polyNode.radius(newRadius);
      }
      const newProps = {
        x: groupNode.x(),
        y: groupNode.y(),
        radius: newRadius,
        width: newRadius * 2,
        height: newRadius * 2,
        scaleX: 1,
        scaleY: 1,
        rotation: groupNode.rotation(),
      };
      syncShapeLabelNode(groupNode, { ...element, ...newProps });
      useBoardStore.getState().updateElement(id, newProps);
      emitElementUpdated({ ...element, ...newProps });
      return;
    }

    if (POLYGON_LINE_SHAPES.includes(element.type)) {
      const groupNode = node as Konva.Group;
      const lineNode = groupNode.findOne('.shape-body') as Konva.Line | null;
      const baseW = (groupNode.getAttr('_liveW') as number | undefined) ?? Math.abs((element.width as number) || 100);
      const baseH = (groupNode.getAttr('_liveH') as number | undefined) ?? Math.abs((element.height as number) || 100);
      const newW = Math.max(10, baseW * Math.abs(groupNode.scaleX()));
      const newH = Math.max(10, baseH * Math.abs(groupNode.scaleY()));
      groupNode.scaleX(1);
      groupNode.scaleY(1);
      groupNode.setAttr('_liveW', undefined);
      groupNode.setAttr('_liveH', undefined);
      if (lineNode) {
        lineNode.points(getPolygonPoints(element.type, newW, newH));
      }
      const newProps = {
        x: groupNode.x(),
        y: groupNode.y(),
        width: newW,
        height: newH,
        scaleX: 1,
        scaleY: 1,
        rotation: groupNode.rotation(),
      };
      syncShapeLabelNode(groupNode, { ...element, ...newProps });
      useBoardStore.getState().updateElement(id, newProps);
      emitElementUpdated({ ...element, ...newProps });
      return;
    }

    const newProps = {
      x: node.x(),
      y: node.y(),
      scaleX: node.scaleX(),
      scaleY: node.scaleY(),
      rotation: node.rotation(),
    };
    useBoardStore.getState().updateElement(id, newProps);
    emitElementUpdated({ ...element, ...newProps });
  };

  const handleExportPNG = () => {
    const stage = stageRef.current;
    if (!stage) return;
    setShowExportMenu(false);
    const state = useBoardStore.getState();
    const currentSelected = state.selectedElementIds;
    setSelectedElementIds([]);

    setTimeout(() => {
      void exportStageToFullPng(
        stage,
        useBoardStore.getState().elements,
        useBoardStore.getState().background,
        useBoardStore.getState().boardTitle,
        t.canvas.exportFilenamePrefix
      ).finally(() => {
        setSelectedElementIds(currentSelected);
      });
    }, 60);
  };

  const handleExportSelectionPNG = () => {
    const stage = stageRef.current;
    if (!stage) return;
    const state = useBoardStore.getState();
    const currentSelected = [...state.selectedElementIds];
    if (currentSelected.length === 0) return;
    setShowExportMenu(false);
    setSelectedElementIds([]);

    setTimeout(() => {
      void exportStageToFullPng(
        stage,
        useBoardStore.getState().elements,
        useBoardStore.getState().background,
        `${useBoardStore.getState().boardTitle}-selection`,
        t.canvas.exportFilenamePrefix,
        currentSelected
      ).finally(() => {
        setSelectedElementIds(currentSelected);
      });
    }, 60);
  };

  const handleExportSVG = () => {
    setShowExportMenu(false);
    const state = useBoardStore.getState();
    exportBoardToSvg({
      title: state.boardTitle,
      background: state.background,
      elements: state.elements,
      fallbackFilename: t.canvas.exportFilenamePrefix,
    });
    showCanvasNotice(t.canvas.exportSvgSuccess);
  };

  const applyZoomPreset = (nextScale: number) => {
    useBoardStore.getState().setFollowingSocketId(null);
    const clamped = Math.max(0.1, Math.min(10, nextScale));
    const curScale = scaleRef.current || 1;
    const curPos = stagePosRef.current;
    const centerX = dimensions.width / 2;
    const centerY = dimensions.height / 2;
    const worldCenterX = (centerX - curPos.x) / curScale;
    const worldCenterY = (centerY - curPos.y) / curScale;
    setScale(clamped);
    setStagePos({
      x: centerX - worldCenterX * clamped,
      y: centerY - worldCenterY * clamped,
    });
    setShowZoomMenu(false);
  };

  const handleExportJSON = () => {
    setShowExportMenu(false);
    const state = useBoardStore.getState();
    exportBoardToJson({
      title: state.boardTitle,
      background: state.background,
      elements: state.elements,
      fallbackFilename: t.canvas.exportFilenamePrefix,
    });
    showCanvasNotice(t.canvas.exportJsonSuccess);
  };

  const handleImportJSONFile = async (file: File) => {
    setShowExportMenu(false);
    if (useBoardStore.getState().boardRole === 'viewer') return;
    try {
      const rawText = await file.text();
      const parsed = parseBoardBackupJson(rawText, () => uuidv4());
      const state = useBoardStore.getState();

      state.saveHistory();
      state.setSelectedElementIds([]);
      state.setElements(parsed.elements);
      emitSyncBoard(parsed.elements);

      const metaUpdates: { title?: string; background?: Partial<BackgroundSettings> } = {};
      if (parsed.background) {
        state.setBackground(parsed.background);
        metaUpdates.background = { ...state.background, ...parsed.background };
      }
      if (parsed.title) {
        state.setBoardTitle(parsed.title);
        metaUpdates.title = parsed.title;
      }
      if (emitBoardMetaUpdated && Object.keys(metaUpdates).length > 0) {
        emitBoardMetaUpdated(metaUpdates);
      }

      showCanvasNotice(t.canvas.importJsonSuccess(parsed.elements.length));
      setTimeout(() => {
        fitElementsToScreen(parsed.elements);
      }, 40);
    } catch {
      showCanvasNotice(t.canvas.importJsonError);
    }
  };

  useEffect(() => {
    if (!pendingTemplateId) return;
    const state = useBoardStore.getState();
    clearPendingTemplate();
    if (state.boardRole === 'viewer') return;

    const curScale = scaleRef.current || 1;
    const curPos = stagePosRef.current;
    const centerX = (window.innerWidth / 2 - curPos.x) / curScale;
    const centerY = (window.innerHeight / 2 - curPos.y) / curScale;

    const generated = buildTemplateElements(
      pendingTemplateId,
      centerX,
      centerY,
      locale,
      () => uuidv4()
    );
    if (generated.length === 0) return;

    state.saveHistory();
    state.setFollowingSocketId(null);
    const nextElements = [...state.elements, ...generated];
    state.setElements(nextElements);
    state.setSelectedElementIds([]);
    state.setActiveTool('select');
    emitSyncBoard(nextElements);

    const templateTitle = t.templates.items[pendingTemplateId].title;
    showCanvasNotice(t.templates.insertedNotice(templateTitle));
    const timer = setTimeout(() => {
      fitElementsToScreen(generated);
    }, 30);
    return () => clearTimeout(timer);
  }, [pendingTemplateId, clearPendingTemplate, locale, emitSyncBoard, showCanvasNotice, fitElementsToScreen, t]);

  const handleFitToScreen = () => {
    fitElementsToScreen(elements);
  };

  if (dimensions.width === 0) return null;

  return (
    <div
      className="w-screen h-screen overflow-hidden absolute inset-0 z-0"
      style={getBackgroundStyle()}
      onMouseLeave={() => {
        if (eraserCursorRef.current) {
          eraserCursorRef.current.style.opacity = '0';
        }
      }}
      onDragEnter={(e) => {
        if (!isReadOnly && Array.from(e.dataTransfer.types).includes('Files')) {
          e.preventDefault();
          dragCounterRef.current += 1;
          setIsDragOver(true);
        }
      }}
      onDragOver={(e) => {
        if (!isReadOnly && Array.from(e.dataTransfer.types).includes('Files')) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }
      }}
      onDragLeave={(e) => {
        if (!isReadOnly && Array.from(e.dataTransfer.types).includes('Files')) {
          e.preventDefault();
          dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
          if (dragCounterRef.current === 0) {
            setIsDragOver(false);
          }
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        dragCounterRef.current = 0;
        setIsDragOver(false);
        if (isReadOnly) return;
        const droppedFiles = Array.from(e.dataTransfer.files || []);
        if (droppedFiles.length > 0) {
          void insertImageFiles(droppedFiles, { x: e.clientX, y: e.clientY });
        }
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        useBoardStore.getState().setSelectedElementIds([]);
        if (
          activeTool !== 'select' &&
          activeTool !== 'pen' &&
          activeTool !== 'highlighter' &&
          activeTool !== 'marker' &&
          activeTool !== 'eraser' &&
          activeTool !== 'laser'
        ) {
          useBoardStore.getState().setActiveTool('select');
        }
      }}
    >
      <Stage
        ref={stageRef}
        width={dimensions.width}
        height={dimensions.height}
        x={stagePos.x}
        y={stagePos.y}
        scaleX={scale}
        scaleY={scale}
        draggable={false}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onTouchStart={handleMouseDown}
        onTouchMove={handleMouseMove}
        onTouchEnd={handleMouseUp}
        onDblClick={handleStageDblClick}
        className={
          isGrabbing
            ? 'cursor-grabbing'
            : isReadOnly
              ? 'cursor-grab'
              : activeTool === 'eraser'
                ? 'cursor-none'
                : activeTool === 'select'
                  ? 'cursor-default'
                  : 'cursor-crosshair'
        }
      >
        <Layer>
          {elements.map((el) => {
            const eraseDimFactor =
              activeTool === 'eraser' && pendingEraseIds.includes(el.id) ? 0.25 : 1;
            const customOpacity =
              typeof el.opacity === 'number' ? Math.max(0.1, Math.min(1, el.opacity)) : 1;
            const effectiveOpacity = customOpacity * eraseDimFactor;
            const sw = Math.max(2, (el.strokeWidth as number) || 3);
            const strokeDash =
              el.strokeStyle === 'dashed'
                ? [sw * 3, sw * 2.2]
                : el.strokeStyle === 'dotted'
                  ? [Math.max(1, sw * 0.5), sw * 2.2]
                  : undefined;

            if (el.type === 'pen' || el.type === 'highlighter' || el.type === 'eraser' || el.type === 'marker') {
              const baseOpacity = el.type === 'highlighter' ? 0.4 : el.type === 'marker' ? 0.8 : 1;
              return (
                <Line
                  key={el.id}
                  id={el.id}
                  points={el.points as number[]}
                  stroke={el.type === 'eraser' ? '#ffffff' : (el.strokeColor as string)}
                  strokeWidth={
                    el.type === 'highlighter' ? (el.strokeWidth as number) * 3 :
                      el.type === 'marker' ? (el.strokeWidth as number) * 2 :
                        (el.strokeWidth as number)
                  }
                  dash={el.type === 'eraser' ? undefined : strokeDash}
                  tension={el.type === 'marker' ? 0 : 0.5}
                  lineCap={el.type === 'marker' ? "square" : "round"}
                  lineJoin={el.type === 'marker' ? "miter" : "round"}
                  perfectDrawEnabled={false}
                  opacity={baseOpacity * effectiveOpacity}
                  globalCompositeOperation={
                    el.type === 'eraser' ? 'destination-out' : 'source-over'
                  }
                  listening={el.type !== 'eraser'}
                  draggable={canDragElements && !el.locked && el.type !== 'eraser'}
                  onDragStart={handleDragStart}
                  onDragMove={handleDragMoveEvent}
                  onDragEnd={(e) => handleDragEnd(e, el.id)}
                  onClick={(e) => handleElementClick(e, el.id)}
                  onTap={(e) => handleElementClick(e, el.id)}
                  onTransformStart={handleTransformStart}
                  onTransformEnd={(e) => handleTransformEnd(e, el.id)}
                  scaleX={el.scaleX || 1}
                  scaleY={el.scaleY || 1}
                  rotation={el.rotation || 0}
                  x={el.x || 0}
                  y={el.y || 0}
                />
              );
            }
            if (el.type === 'line' || el.type === 'arrow' || el.type === 'arrow_double') {
              const isArrow = el.type === 'arrow' || el.type === 'arrow_double';
              const Comp = isArrow ? KonvaArrow : Line;
              return (
                <Comp
                  key={el.id}
                  id={el.id}
                  points={el.points as number[]}
                  stroke={el.strokeColor as string}
                  strokeWidth={el.strokeWidth as number}
                  fill={isArrow ? (el.strokeColor as string) : undefined}
                  pointerLength={isArrow ? (el.strokeWidth as number) * 3 : undefined}
                  pointerWidth={isArrow ? (el.strokeWidth as number) * 3 : undefined}
                  pointerAtBeginning={el.type === 'arrow_double' ? true : undefined}
                  dash={strokeDash}
                  lineCap="round"
                  lineJoin="round"
                  opacity={effectiveOpacity}
                  draggable={canDragElements && !el.locked}
                  onDragStart={handleDragStart}
                  onDragMove={handleDragMoveEvent}
                  onDragEnd={(e) => handleDragEnd(e, el.id)}
                  onClick={(e) => handleElementClick(e, el.id)}
                  onTap={(e) => handleElementClick(e, el.id)}
                  onTransformStart={handleTransformStart}
                  onTransformEnd={(e) => handleTransformEnd(e, el.id)}
                  scaleX={el.scaleX || 1}
                  scaleY={el.scaleY || 1}
                  rotation={el.rotation || 0}
                  x={el.x || 0}
                  y={el.y || 0}
                />
              );
            }
            if (el.type === 'rectangle' || el.type === 'rounded_rectangle') {
              const labelBox = getShapeLabelBox(el);
              const labelText = (el.label as string) || '';
              const labelColor =
                (el.labelColor as string) ||
                getDefaultLabelColor(el.fillColor as string | undefined, background.bgColor);
              const labelFontSize = (el.labelFontSize as number) || 16;

              return (
                <Group
                  key={el.id}
                  id={el.id}
                  x={el.x as number}
                  y={el.y as number}
                  opacity={effectiveOpacity}
                  draggable={canDragElements && !el.locked}
                  onDragStart={handleDragStart}
                  onDragMove={handleDragMoveEvent}
                  onDragEnd={(e) => handleDragEnd(e, el.id)}
                  onClick={(e) => handleElementClick(e, el.id)}
                  onTap={(e) => handleElementClick(e, el.id)}
                  scaleX={1}
                  scaleY={1}
                  rotation={el.rotation || 0}
                  onTransformStart={handleTransformStart}
                  onTransform={(e) => handleTransform(e, el.id)}
                  onTransformEnd={(e) => handleTransformEnd(e, el.id)}
                  onDblClick={() => {
                    if (isReadOnly || el.locked || activeTool !== 'select') return;
                    setSelectedElementIds([el.id]);
                    setEditingShapeLabelId(el.id);
                  }}
                  onDblTap={() => {
                    if (isReadOnly || el.locked || activeTool !== 'select') return;
                    setSelectedElementIds([el.id]);
                    setEditingShapeLabelId(el.id);
                  }}
                >
                  <Rect
                    name="shape-body"
                    x={0}
                    y={0}
                    width={el.width as number}
                    height={el.height as number}
                    cornerRadius={el.type === 'rounded_rectangle' ? 16 : 0}
                    stroke={el.strokeColor as string}
                    strokeWidth={el.strokeWidth as number}
                    dash={strokeDash}
                    hitStrokeWidth={Math.max(12, ((el.strokeWidth as number) || 2) + 8)}
                    fill={el.fillColor && el.fillColor !== 'transparent' ? (el.fillColor as string) : undefined}
                  />
                  {labelText && (
                    <Text
                      name="shape-label"
                      x={labelBox.x}
                      y={labelBox.y}
                      width={labelBox.width}
                      height={labelBox.height}
                      text={labelText}
                      fontSize={labelFontSize}
                      fontFamily="Arial"
                      fill={labelColor}
                      align="center"
                      verticalAlign="middle"
                      wrap="word"
                      lineHeight={1.3}
                      ellipsis={true}
                      opacity={editingShapeLabelId === el.id ? 0 : 1}
                    />
                  )}
                </Group>
              );
            }
            if (el.type === 'circle') {
              const labelBox = getShapeLabelBox(el);
              const labelText = (el.label as string) || '';
              const labelColor =
                (el.labelColor as string) ||
                getDefaultLabelColor(el.fillColor as string | undefined, background.bgColor);
              const labelFontSize = (el.labelFontSize as number) || 16;

              return (
                <Group
                  key={el.id}
                  id={el.id}
                  x={el.x as number}
                  y={el.y as number}
                  opacity={effectiveOpacity}
                  draggable={canDragElements && !el.locked}
                  onDragStart={handleDragStart}
                  onDragMove={handleDragMoveEvent}
                  onDragEnd={(e) => handleDragEnd(e, el.id)}
                  onClick={(e) => handleElementClick(e, el.id)}
                  onTap={(e) => handleElementClick(e, el.id)}
                  scaleX={1}
                  scaleY={1}
                  rotation={el.rotation || 0}
                  onTransformStart={handleTransformStart}
                  onTransform={(e) => handleTransform(e, el.id)}
                  onTransformEnd={(e) => handleTransformEnd(e, el.id)}
                  onDblClick={() => {
                    if (isReadOnly || el.locked || activeTool !== 'select') return;
                    setSelectedElementIds([el.id]);
                    setEditingShapeLabelId(el.id);
                  }}
                  onDblTap={() => {
                    if (isReadOnly || el.locked || activeTool !== 'select') return;
                    setSelectedElementIds([el.id]);
                    setEditingShapeLabelId(el.id);
                  }}
                >
                  <Circle
                    name="shape-body"
                    x={0}
                    y={0}
                    radius={el.radius as number}
                    stroke={el.strokeColor as string}
                    strokeWidth={el.strokeWidth as number}
                    dash={strokeDash}
                    hitStrokeWidth={Math.max(12, ((el.strokeWidth as number) || 2) + 8)}
                    fill={el.fillColor && el.fillColor !== 'transparent' ? (el.fillColor as string) : undefined}
                  />
                  {labelText && (
                    <Text
                      name="shape-label"
                      x={labelBox.x}
                      y={labelBox.y}
                      width={labelBox.width}
                      height={labelBox.height}
                      text={labelText}
                      fontSize={labelFontSize}
                      fontFamily="Arial"
                      fill={labelColor}
                      align="center"
                      verticalAlign="middle"
                      wrap="word"
                      lineHeight={1.3}
                      ellipsis={true}
                      opacity={editingShapeLabelId === el.id ? 0 : 1}
                    />
                  )}
                </Group>
              );
            }
            if (el.type === 'star' || el.type === 'hexagon' || el.type === 'pentagon' || el.type === 'octagon') {
              const w = Math.abs(el.width as number || 0);
              const h = Math.abs(el.height as number || 0);
              const radius = (el.radius as number) || Math.max(w, h) / 2;

              const isStar = el.type === 'star';
              const sides = el.type === 'octagon' ? 8 : el.type === 'hexagon' ? 6 : el.type === 'pentagon' ? 5 : undefined;
              const labelBox = getShapeLabelBox(el);
              const labelText = (el.label as string) || '';
              const labelColor =
                (el.labelColor as string) ||
                getDefaultLabelColor(el.fillColor as string | undefined, background.bgColor);
              const labelFontSize = (el.labelFontSize as number) || 16;

              return (
                <Group
                  key={el.id}
                  id={el.id}
                  x={el.x as number}
                  y={el.y as number}
                  opacity={effectiveOpacity}
                  draggable={canDragElements && !el.locked}
                  onDragStart={handleDragStart}
                  onDragMove={handleDragMoveEvent}
                  onDragEnd={(e) => handleDragEnd(e, el.id)}
                  onClick={(e) => handleElementClick(e, el.id)}
                  onTap={(e) => handleElementClick(e, el.id)}
                  scaleX={1}
                  scaleY={1}
                  rotation={el.rotation || 0}
                  onTransformStart={handleTransformStart}
                  onTransform={(e) => handleTransform(e, el.id)}
                  onTransformEnd={(e) => handleTransformEnd(e, el.id)}
                  onDblClick={() => {
                    if (isReadOnly || el.locked || activeTool !== 'select') return;
                    setSelectedElementIds([el.id]);
                    setEditingShapeLabelId(el.id);
                  }}
                  onDblTap={() => {
                    if (isReadOnly || el.locked || activeTool !== 'select') return;
                    setSelectedElementIds([el.id]);
                    setEditingShapeLabelId(el.id);
                  }}
                >
                  {isStar ? (
                    <Star
                      name="shape-body"
                      x={0}
                      y={0}
                      numPoints={5}
                      innerRadius={radius / 2}
                      outerRadius={radius}
                      stroke={el.strokeColor as string}
                      strokeWidth={el.strokeWidth as number}
                      dash={strokeDash}
                      hitStrokeWidth={Math.max(12, ((el.strokeWidth as number) || 2) + 8)}
                      fill={el.fillColor && el.fillColor !== 'transparent' ? (el.fillColor as string) : undefined}
                    />
                  ) : (
                    <RegularPolygon
                      name="shape-body"
                      x={0}
                      y={0}
                      sides={sides as number}
                      radius={radius}
                      stroke={el.strokeColor as string}
                      strokeWidth={el.strokeWidth as number}
                      dash={strokeDash}
                      hitStrokeWidth={Math.max(12, ((el.strokeWidth as number) || 2) + 8)}
                      fill={el.fillColor && el.fillColor !== 'transparent' ? (el.fillColor as string) : undefined}
                    />
                  )}
                  {labelText && (
                    <Text
                      name="shape-label"
                      x={labelBox.x}
                      y={labelBox.y}
                      width={labelBox.width}
                      height={labelBox.height}
                      text={labelText}
                      fontSize={labelFontSize}
                      fontFamily="Arial"
                      fill={labelColor}
                      align="center"
                      verticalAlign="middle"
                      wrap="word"
                      lineHeight={1.3}
                      ellipsis={true}
                      opacity={editingShapeLabelId === el.id ? 0 : 1}
                    />
                  )}
                </Group>
              );
            }
            if (POLYGON_LINE_SHAPES.includes(el.type)) {
              const w = Math.abs(el.width as number || 0);
              const h = Math.abs(el.height as number || 0);
              const points = getPolygonPoints(el.type, w, h);
              const labelBox = getShapeLabelBox(el);
              const labelText = (el.label as string) || '';
              const labelColor =
                (el.labelColor as string) ||
                getDefaultLabelColor(el.fillColor as string | undefined, background.bgColor);
              const labelFontSize = (el.labelFontSize as number) || 16;

              return (
                <Group
                  key={el.id}
                  id={el.id}
                  x={el.x as number}
                  y={el.y as number}
                  opacity={effectiveOpacity}
                  draggable={canDragElements && !el.locked}
                  onDragStart={handleDragStart}
                  onDragMove={handleDragMoveEvent}
                  onDragEnd={(e) => handleDragEnd(e, el.id)}
                  onClick={(e) => handleElementClick(e, el.id)}
                  onTap={(e) => handleElementClick(e, el.id)}
                  scaleX={1}
                  scaleY={1}
                  rotation={el.rotation || 0}
                  onTransformStart={handleTransformStart}
                  onTransform={(e) => handleTransform(e, el.id)}
                  onTransformEnd={(e) => handleTransformEnd(e, el.id)}
                  onDblClick={() => {
                    if (isReadOnly || el.locked || activeTool !== 'select') return;
                    setSelectedElementIds([el.id]);
                    setEditingShapeLabelId(el.id);
                  }}
                  onDblTap={() => {
                    if (isReadOnly || el.locked || activeTool !== 'select') return;
                    setSelectedElementIds([el.id]);
                    setEditingShapeLabelId(el.id);
                  }}
                >
                  <Line
                    name="shape-body"
                    x={0}
                    y={0}
                    points={points}
                    closed={true}
                    stroke={el.strokeColor as string}
                    strokeWidth={el.strokeWidth as number}
                    dash={strokeDash}
                    hitStrokeWidth={Math.max(12, ((el.strokeWidth as number) || 2) + 8)}
                    fill={el.fillColor && el.fillColor !== 'transparent' ? (el.fillColor as string) : undefined}
                    lineJoin="round"
                  />
                  {labelText && (
                    <Text
                      name="shape-label"
                      x={labelBox.x}
                      y={labelBox.y}
                      width={labelBox.width}
                      height={labelBox.height}
                      text={labelText}
                      fontSize={labelFontSize}
                      fontFamily="Arial"
                      fill={labelColor}
                      align="center"
                      verticalAlign="middle"
                      wrap="word"
                      lineHeight={1.3}
                      ellipsis={true}
                      opacity={editingShapeLabelId === el.id ? 0 : 1}
                    />
                  )}
                </Group>
              );
            }
            if (el.type === 'sticky') {
              const w = (el.width as number) || 160;
              const h = (el.height as number) || 160;
              const isEditingThis = textEditor.visible && textEditor.elementId === el.id;

              return (
                <Group
                  key={el.id}
                  id={el.id}
                  x={el.x as number}
                  y={el.y as number}
                  opacity={effectiveOpacity}
                  draggable={canDragElements && !el.locked}
                  onDragStart={handleDragStart}
                  onDragMove={handleDragMoveEvent}
                  onDragEnd={(e) => handleDragEnd(e, el.id)}
                  onClick={(e) => handleElementClick(e, el.id)}
                  onTap={(e) => handleElementClick(e, el.id)}
                  scaleX={1}
                  scaleY={1}
                  rotation={el.rotation || 0}
                  onTransformStart={handleTransformStart}
                  onTransform={(e) => handleTransform(e, el.id)}
                  onTransformEnd={(e) => handleTransformEnd(e, el.id)}
                  onDblClick={() => {
                    if (isReadOnly || el.locked || activeTool !== 'select') return;
                    openEditorForElement(el);
                  }}
                  onDblTap={() => {
                    if (isReadOnly || el.locked || activeTool !== 'select') return;
                    openEditorForElement(el);
                  }}
                >
                  <Rect
                    width={w}
                    height={h}
                    fill={(el.fillColor as string) || '#fef08a'}
                    stroke={(el.strokeColor as string) || '#ca8a04'}
                    strokeWidth={1}
                    cornerRadius={8}
                    shadowColor="rgba(0, 0, 0, 0.15)"
                    shadowBlur={10}
                    shadowOffset={{ x: 2, y: 4 }}
                    shadowOpacity={0.5}
                  />
                  <Text
                    text={(el.text as string) || (isEditingThis ? '' : t.canvas.stickyPlaceholder)}
                    width={w - 24}
                    height={h - 24}
                    x={12}
                    y={12}
                    align={(el.textAlign as 'left' | 'center' | 'right') || 'center'}
                    verticalAlign="middle"
                    fontSize={(el.fontSize as number) || 16}
                    fontFamily={(el.fontFamily as string) || 'Arial'}
                    fontStyle={(el.fontStyle as string) || 'normal'}
                    textDecoration={(el.textDecoration as string) || ''}
                    fill={(el.text as string) ? ((el.textColor as string) || '#1f2937') : '#9ca3af'}
                    wrap="word"
                    lineHeight={(el.lineHeight as number) || 1.4}
                    opacity={isEditingThis ? 0 : 1}
                  />
                </Group>
              );
            }
            if (el.type === 'image') {
              return (
                <CanvasImage
                  key={el.id}
                  element={el}
                  opacity={effectiveOpacity}
                  draggable={canDragElements && !el.locked}
                  onDragStart={handleDragStart}
                  onDragMove={handleDragMoveEvent}
                  onDragEnd={(e) => handleDragEnd(e, el.id)}
                  onClick={(e) => handleElementClick(e, el.id)}
                  onTransformStart={handleTransformStart}
                  onTransform={(e) => handleTransform(e, el.id)}
                  onTransformEnd={(e) => handleTransformEnd(e, el.id)}
                />
              );
            }
            if (el.type === 'text') {
              const elFontSize = (el.fontSize as number) || ((el.strokeWidth as number) * 6 + 12);
              return (
                <Text
                  key={el.id}
                  id={el.id}
                  x={el.x as number}
                  y={el.y as number}
                  text={(el.text as string) || t.canvas.textPlaceholderShort}
                  fontSize={elFontSize}
                  width={el.width as number | undefined}
                  wrap="word"
                  fill={(el.textColor as string) || (el.strokeColor as string) || '#000000'}
                  fontFamily={(el.fontFamily as string) || 'Arial'}
                  fontStyle={(el.fontStyle as string) || 'normal'}
                  textDecoration={(el.textDecoration as string) || ''}
                  align={el.textAlign || 'left'}
                  lineHeight={(el.lineHeight as number) || 1.4}
                  letterSpacing={(el.letterSpacing as number) || 0}
                  scaleX={1}
                  scaleY={1}
                  opacity={(textEditor.visible && textEditor.elementId === el.id ? 0 : 1) * effectiveOpacity}
                  name="text-element"
                  draggable={canDragElements && !el.locked}
                  onDragStart={handleDragStart}
                  onDragMove={handleDragMoveEvent}
                  onDragEnd={(e) => handleDragEnd(e, el.id)}
                  onClick={(e) => handleElementClick(e, el.id)}
                  onTap={(e) => handleElementClick(e, el.id)}
                  onTransformStart={handleTransformStart}
                  onTransform={(e) => handleTransform(e, el.id)}
                  onTransformEnd={(e) => handleTransformEnd(e, el.id)}
                  onDblClick={() => {
                    if (isReadOnly || el.locked || activeTool !== 'select') return;
                    openEditorForElement(el);
                  }}
                  onDblTap={() => {
                    if (isReadOnly || el.locked || activeTool !== 'select') return;
                    openEditorForElement(el);
                  }}
                />
              );
            }
            return null;
          })}

          {!isReadOnly &&
            selectedElementIds.map((selId) => {
              const selEl = elements.find((e) => e.id === selId);
              if (!selEl?.locked) return null;
              const bounds = getElementBounds(selEl);
              if (!bounds) return null;
              return (
                <Rect
                  key={`lock-outline-${selId}`}
                  x={bounds.x - 4 / scale}
                  y={bounds.y - 4 / scale}
                  width={bounds.width + 8 / scale}
                  height={bounds.height + 8 / scale}
                  stroke="#f59e0b"
                  strokeWidth={1.5 / scale}
                  dash={[6 / scale, 4 / scale]}
                  cornerRadius={4 / scale}
                  listening={false}
                />
              );
            })}

          {!isReadOnly && selectedElementIds && selectedElementIds.length > 0 && (
            <Transformer
              ref={transformerRef}
              enabledAnchors={
                selectedElementIds.length === 1 && elements.find(e => e.id === selectedElementIds[0])?.type === 'text'
                  ? ['middle-left', 'middle-right']
                  : selectedElementIds.length === 1 &&
                      ['sticky', 'image'].includes(
                        elements.find(e => e.id === selectedElementIds[0])?.type || ''
                      )
                    ? ['top-left', 'top-right', 'bottom-left', 'bottom-right']
                    : undefined
              }
              keepRatio={
                selectedElementIds.length === 1 &&
                ['sticky', 'image'].includes(
                  elements.find(e => e.id === selectedElementIds[0])?.type || ''
                )
              }
              rotateEnabled={!(selectedElementIds.length === 1 && elements.find(e => e.id === selectedElementIds[0])?.type === 'sticky')}
              rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]}
              rotationSnapTolerance={4}
              boundBoxFunc={(oldBox, newBox) => {
                if (newBox.width < 10 || newBox.height < 10) return oldBox;
                return newBox;
              }}
              onTransformStart={handleTransformStart}
            />
          )}
        </Layer>

        <Layer listening={false}>
          {selectionBox.visible && (
            <Rect
              x={Math.min(selectionBox.startX, selectionBox.endX)}
              y={Math.min(selectionBox.startY, selectionBox.endY)}
              width={Math.abs(selectionBox.endX - selectionBox.startX)}
              height={Math.abs(selectionBox.endY - selectionBox.startY)}
              fill="rgba(59, 130, 246, 0.2)"
              stroke="#3b82f6"
              strokeWidth={1 / scale}
              perfectDrawEnabled={false}
              listening={false}
            />
          )}

          {draftElement && (() => {
            const el = draftElement;
            if (el.type === 'pen' || el.type === 'highlighter' || el.type === 'marker') {
              return (
                <Line
                  points={el.points as number[]}
                  stroke={el.strokeColor as string}
                  strokeWidth={
                    el.type === 'highlighter'
                      ? (el.strokeWidth as number) * 3
                      : el.type === 'marker'
                        ? (el.strokeWidth as number) * 2
                        : (el.strokeWidth as number)
                  }
                  tension={el.type === 'marker' ? 0 : 0.5}
                  lineCap={el.type === 'marker' ? 'square' : 'round'}
                  lineJoin={el.type === 'marker' ? 'miter' : 'round'}
                  opacity={el.type === 'highlighter' ? 0.4 : el.type === 'marker' ? 0.8 : 1}
                  perfectDrawEnabled={false}
                  listening={false}
                />
              );
            }
            if (el.type === 'line' || el.type === 'arrow' || el.type === 'arrow_double') {
              const isArrow = el.type === 'arrow' || el.type === 'arrow_double';
              const Comp = isArrow ? KonvaArrow : Line;
              return (
                <Comp
                  points={el.points as number[]}
                  stroke={el.strokeColor as string}
                  strokeWidth={el.strokeWidth as number}
                  fill={isArrow ? (el.strokeColor as string) : undefined}
                  pointerLength={isArrow ? (el.strokeWidth as number) * 3 : undefined}
                  pointerWidth={isArrow ? (el.strokeWidth as number) * 3 : undefined}
                  pointerAtBeginning={el.type === 'arrow_double' ? true : undefined}
                  lineCap="round"
                  lineJoin="round"
                  perfectDrawEnabled={false}
                  listening={false}
                />
              );
            }
            if (el.type === 'rectangle' || el.type === 'rounded_rectangle') {
              return (
                <Rect
                  x={el.x as number}
                  y={el.y as number}
                  width={el.width as number}
                  height={el.height as number}
                  cornerRadius={el.type === 'rounded_rectangle' ? 16 : 0}
                  stroke={el.strokeColor as string}
                  strokeWidth={el.strokeWidth as number}
                  fill={el.fillColor && el.fillColor !== 'transparent' ? (el.fillColor as string) : undefined}
                  perfectDrawEnabled={false}
                  listening={false}
                />
              );
            }
            if (el.type === 'circle') {
              return (
                <Circle
                  x={el.x as number}
                  y={el.y as number}
                  radius={el.radius as number}
                  stroke={el.strokeColor as string}
                  strokeWidth={el.strokeWidth as number}
                  fill={el.fillColor && el.fillColor !== 'transparent' ? (el.fillColor as string) : undefined}
                  perfectDrawEnabled={false}
                  listening={false}
                />
              );
            }
            if (el.type === 'star') {
              const r = (el.radius as number) || 0;
              return (
                <Star
                  x={el.x as number}
                  y={el.y as number}
                  numPoints={5}
                  innerRadius={r / 2}
                  outerRadius={r}
                  stroke={el.strokeColor as string}
                  strokeWidth={el.strokeWidth as number}
                  fill={el.fillColor && el.fillColor !== 'transparent' ? (el.fillColor as string) : undefined}
                  perfectDrawEnabled={false}
                  listening={false}
                />
              );
            }
            if (el.type === 'hexagon' || el.type === 'pentagon' || el.type === 'octagon') {
              const sides = el.type === 'octagon' ? 8 : el.type === 'hexagon' ? 6 : 5;
              return (
                <RegularPolygon
                  x={el.x as number}
                  y={el.y as number}
                  sides={sides}
                  radius={(el.radius as number) || 0}
                  stroke={el.strokeColor as string}
                  strokeWidth={el.strokeWidth as number}
                  fill={el.fillColor && el.fillColor !== 'transparent' ? (el.fillColor as string) : undefined}
                  perfectDrawEnabled={false}
                  listening={false}
                />
              );
            }
            if (POLYGON_LINE_SHAPES.includes(el.type)) {
              const pts = getPolygonPoints(el.type, Math.abs((el.width as number) || 0), Math.abs((el.height as number) || 0));
              return (
                <Line
                  x={el.x as number}
                  y={el.y as number}
                  points={pts}
                  closed={true}
                  stroke={el.strokeColor as string}
                  strokeWidth={el.strokeWidth as number}
                  fill={el.fillColor && el.fillColor !== 'transparent' ? (el.fillColor as string) : undefined}
                  lineJoin="round"
                  perfectDrawEnabled={false}
                  listening={false}
                />
              );
            }
            return null;
          })()}

          {alignmentGuides.map((guide, idx) => (
            <Line
              key={`align-guide-${idx}`}
              points={
                guide.orientation === 'vertical'
                  ? [guide.position, guide.start, guide.position, guide.end]
                  : [guide.start, guide.position, guide.end, guide.position]
              }
              stroke="#f43f5e"
              strokeWidth={1.25 / scale}
              dash={[5 / scale, 4 / scale]}
              perfectDrawEnabled={false}
              listening={false}
            />
          ))}

          {activeTool === 'eraser' && eraserTrail.length >= 4 && (
            <Line
              points={eraserTrail}
              stroke="rgba(244, 63, 94, 0.35)"
              strokeWidth={(Math.max(8, strokeWidth * 1.6) * 2) / scale}
              lineCap="round"
              lineJoin="round"
              tension={0.4}
              perfectDrawEnabled={false}
              listening={false}
            />
          )}
        </Layer>

        <LaserOverlayLayer scale={scale} />
      </Stage>

      {activeTool === 'eraser' && (
        <div
          ref={eraserCursorRef}
          className={`fixed top-0 left-0 pointer-events-none z-50 rounded-full border-2 border-rose-500/80 bg-rose-500/10 will-change-transform opacity-0 ${
            isGrabbing ? 'hidden' : ''
          }`}
          style={{
            width: Math.max(8, strokeWidth * 1.6) * 2,
            height: Math.max(8, strokeWidth * 1.6) * 2,
          }}
        />
      )}

      <CommentOverlay
        scale={scale}
        stagePos={stagePos}
        draftPosition={isReadOnly ? null : commentDraftPos}
        onCloseDraft={() => setCommentDraftPos(null)}
        activeCommentId={activeCommentId}
        onSelectComment={(id) => setActiveCommentId(id)}
        emitCommentAdded={(comment) => emitCommentAdded?.(comment)}
        emitCommentReplied={(commentId, reply) => emitCommentReplied?.(commentId, reply)}
        emitCommentResolved={(commentId, resolved) => emitCommentResolved?.(commentId, resolved)}
        emitCommentDeleted={(commentId) => emitCommentDeleted?.(commentId)}
      />

      <RemoteCursorsOverlay stagePos={stagePos} scale={scale} />

      {!isReadOnly && !textEditor.visible && !isInteracting && selectedElementIds && selectedElementIds.length === 1 && (() => {
        const selId = selectedElementIds[0];
        const selEl = elements.find(el => el.id === selId);
        if (!selEl || selEl.locked || (selEl.type !== 'text' && selEl.type !== 'sticky')) return null;

        const isSticky = selEl.type === 'sticky';
        const screenX = isSticky ? (selEl.x as number + 12) * scale + stagePos.x : (selEl.x as number) * scale + stagePos.x;
        const screenY = isSticky ? (selEl.y as number + 12) * scale + stagePos.y : (selEl.y as number) * scale + stagePos.y;

        return (
          <InlineTextToolbar
            element={selEl}
            scale={scale}
            editorX={screenX}
            editorY={screenY}
            isSticky={isSticky}
            stickyColor={(selEl.fillColor as string) || '#fef08a'}
            onStickyColorChange={(col) => {
              useBoardStore.getState().saveHistory();
              useBoardStore.getState().updateElement(selId, { fillColor: col });
              const updated = useBoardStore.getState().elements.find(e => e.id === selId);
              if (updated) emitElementUpdated(updated);
            }}
            onBringToFront={() => {
              useBoardStore.getState().bringToFront([selId]);
              emitSyncBoard(useBoardStore.getState().elements);
            }}
            onSendToBack={() => {
              useBoardStore.getState().sendToBack([selId]);
              emitSyncBoard(useBoardStore.getState().elements);
            }}
            onToggleLock={() => {
              const updated = useBoardStore.getState().toggleLockElements([selId]);
              if (updated.length > 0) emitSyncBoard(updated);
            }}
            onDelete={() => {
              useBoardStore.getState().deleteElements([selId]);
              emitDeleteElement(selId);
            }}
            onUpdateElement={(props) => {
              useBoardStore.getState().saveHistory();
              useBoardStore.getState().updateElement(selId, { ...props, richContent: '' });
              const updated = useBoardStore.getState().elements.find(e => e.id === selId);
              if (updated) emitElementUpdated(updated);
            }}
          />
        );
      })()}

      {!isReadOnly && textEditor.visible && (() => {
        const isEditingSticky = Boolean(
          textEditor.elementId &&
          elements.find(el => el.id === textEditor.elementId)?.type === 'sticky'
        );
        const currentTextEl = textEditor.elementId ? elements.find(el => el.id === textEditor.elementId) : null;
        const stickyEl = isEditingSticky ? currentTextEl : null;

        return (
          <RichTextEditor
            key={textEditor.elementId || 'rich-text-editor'}
            x={textEditor.x}
            y={textEditor.y}
            scale={scale}
            stagePos={stagePos}
            initialContent={textEditor.text}
            initialRichContent={textEditor.richContent}
            fontFamily={textEditor.fontFamily}
            fontStyle={textEditor.fontStyle}
            textDecoration={textEditor.textDecoration}
            fontSize={textEditor.fontSize}
            textColor={textEditor.textColor}
            textAlign={textEditor.textAlign}
            lineHeight={textEditor.lineHeight}
            isSticky={isEditingSticky}
            stickyWidth={(stickyEl?.width as number) || 160}
            stickyHeight={(stickyEl?.height as number) || 160}
            textWidth={currentTextEl?.width as number | undefined}
            stickyColor={(stickyEl?.fillColor as string) || '#fef08a'}
            onStickyColorChange={(color) => {
              if (textEditor.elementId) {
                useBoardStore.getState().saveHistory();
                useBoardStore.getState().updateElement(textEditor.elementId, { fillColor: color });
                const updated = useBoardStore.getState().elements.find(el => el.id === textEditor.elementId);
                if (updated) emitElementUpdated(updated);
              }
            }}
            onDelete={() => {
              if (textEditor.elementId) {
                useBoardStore.getState().deleteElements([textEditor.elementId]);
                emitDeleteElement(textEditor.elementId);
              }
              setTextEditor(prev => ({ ...prev, visible: false }));
            }}
            onLiveUpdate={(plainText, richContent, styles) => {
              if (!textEditor.elementId) return;
              useBoardStore.getState().updateElement(textEditor.elementId, {
                text: plainText,
                richContent,
                fontFamily: styles.fontFamily,
                fontStyle: styles.fontStyle,
                textDecoration: styles.textDecoration,
                textAlign: styles.textAlign,
                fontSize: styles.fontSize,
                textColor: styles.textColor,
                strokeColor: styles.textColor,
              });
            }}
            onSave={(plainText, richContent, styles) => {
              const trimmed = plainText.trim();
              const currentElements = useBoardStore.getState().elements;
              const currentEl = textEditor.elementId
                ? currentElements.find(el => el.id === textEditor.elementId)
                : null;

              if (trimmed === '') {
                if (currentEl && currentEl.type === 'sticky') {
                  useBoardStore.getState().updateElement(textEditor.elementId!, { text: '', richContent: '' });
                  const updated = useBoardStore.getState().elements.find(el => el.id === textEditor.elementId);
                  if (updated) emitElementUpdated(updated);
                } else if (textEditor.elementId) {
                  useBoardStore.getState().deleteElements([textEditor.elementId]);
                  emitDeleteElement(textEditor.elementId);
                }
              } else {
                useBoardStore.getState().saveHistory();
                useBoardStore.getState().setFontFamily(styles.fontFamily);
                useBoardStore.getState().setFontSize(styles.fontSize);
                useBoardStore.getState().setTextColor(styles.textColor);

                if (textEditor.elementId) {
                  const newProps = {
                    text: plainText,
                    richContent,
                    fontFamily: styles.fontFamily,
                    fontStyle: styles.fontStyle,
                    textDecoration: styles.textDecoration,
                    textAlign: styles.textAlign,
                    fontSize: styles.fontSize,
                    textColor: styles.textColor,
                    strokeColor: styles.textColor,
                    lineHeight: textEditor.lineHeight || 1.4
                  };
                  useBoardStore.getState().updateElement(textEditor.elementId, newProps);
                  const updated = useBoardStore.getState().elements.find(el => el.id === textEditor.elementId);
                  if (updated) emitElementUpdated(updated);
                }
              }
              setTextEditor(prev => ({ ...prev, visible: false }));
              useBoardStore.getState().setActiveTool('select');
            }}
          />
        );
      })()}

      {!isReadOnly && editingShapeLabelId && (() => {
        const shapeEl = elements.find((el) => el.id === editingShapeLabelId);
        if (!shapeEl || !isLabelableShape(shapeEl.type)) return null;

        return (
          <ShapeLabelEditor
            key={shapeEl.id}
            element={shapeEl}
            scale={scale}
            stagePos={stagePos}
            bgColor={background.bgColor}
            onSave={(label, labelColor, labelFontSize) => {
              const currentEl = useBoardStore
                .getState()
                .elements.find((el) => el.id === shapeEl.id);
              if (currentEl) {
                const prevLabel = (currentEl.label as string) || '';
                const changed =
                  label !== prevLabel ||
                  (label && currentEl.labelColor !== labelColor) ||
                  (label && currentEl.labelFontSize !== labelFontSize);
                if (changed) {
                  useBoardStore.getState().saveHistory();
                  const updates: Partial<BoardElement> = {
                    label,
                    labelColor,
                    labelFontSize,
                  };
                  useBoardStore.getState().updateElement(shapeEl.id, updates);
                  const updated = useBoardStore
                    .getState()
                    .elements.find((el) => el.id === shapeEl.id);
                  if (updated) emitElementUpdated(updated);
                }
              }
              setEditingShapeLabelId(null);
            }}
          />
        );
      })()}

      <input
        id="atelier-image-upload-input"
        ref={imageInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const selectedFiles = Array.from(e.target.files || []);
          if (selectedFiles.length > 0) {
            void insertImageFiles(selectedFiles);
          }
          e.target.value = '';
        }}
      />

      <input
        ref={jsonInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const selectedFile = e.target.files?.[0];
          if (selectedFile) {
            void handleImportJSONFile(selectedFile);
          }
          e.target.value = '';
        }}
      />

      {isDragOver && (
        <div className="fixed inset-0 z-[1500] pointer-events-none bg-teal-600/10 backdrop-blur-[2px] flex items-center justify-center p-6">
          <div className="studio-panel rounded-3xl px-8 py-6 border-2 border-dashed border-teal-500 flex flex-col items-center gap-2 text-center shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-teal-500/15 text-teal-600 flex items-center justify-center">
              <ImagePlus size={24} />
            </div>
            <p className="text-sm font-bold text-zinc-900">{t.canvas.dropImageTitle}</p>
            <p className="text-xs text-zinc-500">{t.canvas.dropImageSubtitle}</p>
          </div>
        </div>
      )}

      {canvasNotice && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[1600] bg-zinc-900/95 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl border border-zinc-700 animate-in fade-in slide-in-from-bottom-2">
          {canvasNotice}
        </div>
      )}

      {showMinimap && (
        <Minimap
          elements={elements}
          background={background}
          stagePos={stagePos}
          scale={scale}
          viewportWidth={dimensions.width}
          viewportHeight={dimensions.height}
          onNavigate={(nextPos) => {
            useBoardStore.getState().setFollowingSocketId(null);
            setStagePos(nextPos);
          }}
          onClose={() => setShowMinimap(false)}
        />
      )}

      <div className="absolute bottom-5 right-5 z-40 studio-panel px-2 py-1.5 rounded-2xl flex items-center gap-1 select-none">
        {showShortcuts && (
          <div className="absolute bottom-full right-0 mb-2.5 studio-popover p-4 rounded-2xl w-68 animate-in fade-in slide-in-from-bottom-2 duration-150">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                {t.canvas.shortcutsTitle}
              </span>
              <button
                type="button"
                onClick={() => setShowShortcuts(false)}
                className="p-1 text-zinc-400 hover:text-zinc-800 rounded-lg transition-colors cursor-pointer"
                title={t.common.close}
              >
                <X size={13} />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              {[
                { label: t.canvas.shortcuts.selectTool, key: 'V' },
                { label: t.canvas.shortcuts.stickyNote, key: 'N' },
                { label: t.canvas.shortcuts.textBox, key: 'T' },
                { label: t.canvas.shortcuts.insertImage, key: 'I' },
                { label: t.canvas.shortcuts.commentPin, key: 'C' },
                { label: t.canvas.shortcuts.laserPointer, key: 'L' },
                { label: t.canvas.shortcuts.panCanvas, key: t.canvas.shortcuts.panCanvasKey },
                { label: t.canvas.shortcuts.undoRedo, key: 'Ctrl + Z / Y' },
                { label: t.canvas.shortcuts.saveBoard, key: 'Ctrl + S' },
                { label: t.canvas.shortcuts.copyPaste, key: 'Ctrl + C / V' },
                { label: t.canvas.shortcuts.selectAll, key: 'Ctrl + A' },
                { label: t.canvas.shortcuts.nudgeElements, key: t.canvas.shortcuts.nudgeElementsKey },
                { label: t.canvas.shortcuts.groupUngroup, key: 'Ctrl + G' },
                { label: t.canvas.shortcuts.deleteSelected, key: 'Delete' },
                { label: t.canvas.shortcuts.zoom, key: t.canvas.shortcuts.zoomKey },
                { label: t.canvas.shortcuts.resetZoom, key: 'Ctrl + 0' },
                { label: t.canvas.shortcuts.fitView, key: t.canvas.shortcuts.fitViewKey },
                { label: t.canvas.shortcuts.constrainDraw, key: t.canvas.shortcuts.constrainDrawKey },
                { label: t.canvas.shortcuts.layerOrder, key: 'Ctrl + [ / ]' },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-2">
                  <span className="text-zinc-600">{item.label}</span>
                  <kbd className="px-1.5 py-0.5 text-[10px] font-mono font-semibold bg-stone-100 border border-zinc-200 rounded-md text-zinc-700 shrink-0">
                    {item.key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        )}

        <div ref={exportMenuRef} className="relative">
          {showExportMenu && (
            <div className="absolute bottom-full left-0 mb-2.5 studio-popover p-1.5 rounded-2xl w-60 animate-in fade-in slide-in-from-bottom-2 duration-150">
              <button
                type="button"
                onClick={handleExportPNG}
                className="w-full px-2.5 py-2 rounded-xl hover:bg-teal-50/80 text-left flex items-start gap-2.5 transition-colors cursor-pointer group"
              >
                <span className="w-7 h-7 rounded-lg bg-teal-50 text-teal-600 group-hover:bg-teal-600 group-hover:text-white flex items-center justify-center shrink-0 transition-colors mt-0.5">
                  <ImageDown size={14} />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-zinc-800">{t.canvas.exportPngFullTitle}</span>
                  <span className="block text-[10px] text-zinc-500 leading-tight mt-0.5">{t.canvas.exportPngFullDesc}</span>
                </span>
              </button>

              {selectedElementIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportSelectionPNG}
                  className="w-full px-2.5 py-2 rounded-xl hover:bg-indigo-50/80 text-left flex items-start gap-2.5 transition-colors cursor-pointer group mt-0.5"
                >
                  <span className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white flex items-center justify-center shrink-0 transition-colors mt-0.5">
                    <ImageDown size={14} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-zinc-800">
                      {t.canvas.exportPngSelectionTitle}
                    </span>
                    <span className="block text-[10px] text-zinc-500 leading-tight mt-0.5">
                      {t.canvas.exportPngSelectionDesc(selectedElementIds.length)}
                    </span>
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={handleExportSVG}
                className="w-full px-2.5 py-2 rounded-xl hover:bg-emerald-50/80 text-left flex items-start gap-2.5 transition-colors cursor-pointer group mt-0.5"
              >
                <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white flex items-center justify-center shrink-0 transition-colors mt-0.5">
                  <FileCode2 size={14} />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-zinc-800">{t.canvas.exportSvgTitle}</span>
                  <span className="block text-[10px] text-zinc-500 leading-tight mt-0.5">{t.canvas.exportSvgDesc}</span>
                </span>
              </button>

              <button
                type="button"
                onClick={handleExportJSON}
                className="w-full px-2.5 py-2 rounded-xl hover:bg-stone-100/90 text-left flex items-start gap-2.5 transition-colors cursor-pointer group mt-0.5"
              >
                <span className="w-7 h-7 rounded-lg bg-stone-100 text-zinc-700 group-hover:bg-zinc-900 group-hover:text-white flex items-center justify-center shrink-0 transition-colors mt-0.5">
                  <FileJson size={14} />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-zinc-800">{t.canvas.exportJsonTitle}</span>
                  <span className="block text-[10px] text-zinc-500 leading-tight mt-0.5">{t.canvas.exportJsonDesc}</span>
                </span>
              </button>

              {!isReadOnly && (
                <>
                  <div className="h-px bg-zinc-200/80 my-1.5 mx-2" />

                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      jsonInputRef.current?.click();
                    }}
                    className="w-full px-2.5 py-2 rounded-xl hover:bg-amber-50/80 text-left flex items-start gap-2.5 transition-colors cursor-pointer group"
                  >
                    <span className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 group-hover:bg-amber-500 group-hover:text-white flex items-center justify-center shrink-0 transition-colors mt-0.5">
                      <Upload size={14} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold text-zinc-800">{t.canvas.importJsonTitle}</span>
                      <span className="block text-[10px] text-zinc-500 leading-tight mt-0.5">{t.canvas.importJsonDesc}</span>
                    </span>
                  </button>
                </>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setShowExportMenu((prev) => !prev);
              setShowShortcuts(false);
              setShowZoomMenu(false);
            }}
            className={`px-2.5 py-1.5 rounded-xl transition-colors flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
              showExportMenu
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'text-zinc-700 hover:text-teal-700 hover:bg-teal-50'
            }`}
            title={t.canvas.exportMenuTooltip}
          >
            <Download size={14} />
            <span className="hidden sm:inline">{t.canvas.exportButton}</span>
            <ChevronUp size={12} className={`transition-transform ${showExportMenu ? 'rotate-180' : ''}`} />
          </button>
        </div>

        <div className="w-px h-5 bg-zinc-200/90 mx-0.5" />

        <button
          type="button"
          onClick={() => {
            useBoardStore.getState().setFollowingSocketId(null);
            setScale(s => Math.max(0.1, Number((s / 1.15).toFixed(2))));
          }}
          className="w-8 h-8 flex items-center justify-center text-zinc-700 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
          title={t.canvas.zoomOutTooltip}
        >
          <ZoomOut size={15} />
        </button>

        <div ref={zoomMenuRef} className="relative">
          {showZoomMenu && (
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 studio-popover p-1.5 rounded-2xl w-44 animate-in fade-in slide-in-from-bottom-2 duration-150">
              <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest px-2.5 pt-1 pb-1.5">
                {t.canvas.zoomPresetsTitle}
              </p>
              <div className="grid grid-cols-3 gap-1 px-1 pb-1.5">
                {[0.25, 0.5, 0.75, 1, 1.5, 2].map((preset) => {
                  const isActive = Math.abs(scale - preset) < 0.03;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => applyZoomPreset(preset)}
                      className={`py-1.5 rounded-xl text-[11px] font-mono font-semibold transition-all cursor-pointer ${
                        isActive
                          ? 'bg-zinc-900 text-white shadow-xs'
                          : 'bg-stone-50 hover:bg-stone-200/80 text-zinc-700'
                      }`}
                    >
                      {t.canvas.formatZoomPercent(Math.round(preset * 100))}
                    </button>
                  );
                })}
              </div>

              <div className="h-px bg-zinc-200/80 my-1 mx-1.5" />

              <button
                type="button"
                onClick={() => {
                  useBoardStore.getState().setFollowingSocketId(null);
                  handleFitToScreen();
                  setShowZoomMenu(false);
                }}
                className="w-full px-2.5 py-1.5 rounded-xl hover:bg-stone-100 text-zinc-700 text-xs font-medium flex items-center justify-between transition-colors cursor-pointer"
              >
                <span className="truncate">{t.canvas.zoomFitAll}</span>
                <kbd className="text-[9px] font-mono text-zinc-400 shrink-0">⇧+1</kbd>
              </button>

              {selectedElementIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const state = useBoardStore.getState();
                    const selSet = new Set(state.selectedElementIds);
                    const selEls = state.elements.filter((el) => selSet.has(el.id));
                    if (selEls.length > 0) {
                      state.setFollowingSocketId(null);
                      fitElementsToScreen(selEls);
                    }
                    setShowZoomMenu(false);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-xl hover:bg-stone-100 text-zinc-700 text-xs font-medium flex items-center justify-between transition-colors cursor-pointer"
                >
                  <span className="truncate">{t.canvas.zoomFitSelection}</span>
                  <kbd className="text-[9px] font-mono text-zinc-400 shrink-0">⇧+2</kbd>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  useBoardStore.getState().setFollowingSocketId(null);
                  setScale(1);
                  setStagePos({ x: 0, y: 0 });
                  setShowZoomMenu(false);
                }}
                className="w-full px-2.5 py-1.5 rounded-xl hover:bg-teal-50 text-teal-700 text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer"
              >
                <span>{t.canvas.formatZoomPercent(100)}</span>
                <kbd className="text-[9px] font-mono text-teal-600/80 shrink-0">Ctrl+0</kbd>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setShowZoomMenu((prev) => !prev);
              setShowExportMenu(false);
              setShowShortcuts(false);
            }}
            className={`px-2 py-1 text-xs font-bold font-mono rounded-xl transition-colors min-w-[48px] text-center cursor-pointer ${
              showZoomMenu
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'text-zinc-800 hover:bg-stone-100'
            }`}
            title={t.canvas.zoomPresetsTitle}
          >
            {t.canvas.formatZoomPercent(Math.round(scale * 100))}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            useBoardStore.getState().setFollowingSocketId(null);
            setScale(s => Math.min(10, Number((s * 1.15).toFixed(2))));
          }}
          className="w-8 h-8 flex items-center justify-center text-zinc-700 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
          title={t.canvas.zoomInTooltip}
        >
          <ZoomIn size={15} />
        </button>

        <div className="w-px h-5 bg-zinc-200/90 mx-0.5" />

        <button
          type="button"
          onClick={() => {
            useBoardStore.getState().setFollowingSocketId(null);
            handleFitToScreen();
          }}
          className="w-8 h-8 flex items-center justify-center text-zinc-700 hover:text-zinc-950 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
          title={t.canvas.fitToScreenTooltip}
        >
          <Maximize2 size={15} />
        </button>

        {!isReadOnly && (
          <button
            type="button"
            onClick={toggleSnapToGrid}
            className={`w-8 h-8 flex items-center justify-center rounded-xl transition-all cursor-pointer ${
              snapToGrid
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-zinc-500 hover:text-zinc-900 hover:bg-stone-100'
            }`}
            title={snapToGrid ? t.canvas.snapToGridOnTooltip : t.canvas.snapToGridOffTooltip}
          >
            <Magnet size={15} />
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setShowMinimap((prev) => !prev);
            setShowShortcuts(false);
            setShowExportMenu(false);
            setShowZoomMenu(false);
          }}
          className={`w-8 h-8 flex items-center justify-center rounded-xl transition-all cursor-pointer ${showMinimap
              ? 'bg-zinc-900 text-white shadow-xs'
              : 'text-zinc-500 hover:text-zinc-900 hover:bg-stone-100'
            }`}
          title={t.canvas.minimapTooltip}
        >
          <MapIcon size={15} />
        </button>

        <button
          type="button"
          onClick={() => {
            setShowShortcuts((prev) => !prev);
            setShowExportMenu(false);
            setShowZoomMenu(false);
            setShowMinimap(false);
          }}
          className={`w-8 h-8 flex items-center justify-center rounded-xl transition-all cursor-pointer ${showShortcuts
              ? 'bg-zinc-900 text-white shadow-xs'
              : 'text-zinc-500 hover:text-zinc-900 hover:bg-stone-100'
            }`}
          title={t.canvas.shortcutsTooltip}
        >
          <Keyboard size={15} />
        </button>
      </div>
    </div>
  );
}
