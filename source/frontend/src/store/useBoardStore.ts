import { create } from 'zustand';
import { getCurrentTranslation } from '@/store/useLanguageStore';
import type { TemplateId } from '@/utils/boardTemplates';

export interface BoardElement {
  id: string;
  type: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  radius?: number;
  points?: number[];
  strokeColor?: string;
  strokeWidth?: number;
  strokeStyle?: 'solid' | 'dashed' | 'dotted';
  opacity?: number;
  fillColor?: string;
  fillOpacity?: number;
  text?: string;
  scaleX?: number;
  scaleY?: number;
  rotation?: number;
  fontFamily?: string;
  fontStyle?: string;
  fontSize?: number;
  textAlign?: 'left' | 'center' | 'right';
  backgroundColor?: string;
  textDecoration?: string;
  textColor?: string;
  lineHeight?: number;
  letterSpacing?: number;
  richContent?: string;
  label?: string;
  labelColor?: string;
  labelFontSize?: number;
  src?: string;
  naturalWidth?: number;
  naturalHeight?: number;
  locked?: boolean;
  groupId?: string;
  [key: string]: unknown;
}

export type Tool =
  | 'select'
  | 'pen'
  | 'highlighter'
  | 'eraser'
  | 'rectangle'
  | 'rounded_rectangle'
  | 'circle'
  | 'triangle'
  | 'right_triangle'
  | 'rhombus'
  | 'parallelogram'
  | 'trapezoid'
  | 'arrow'
  | 'arrow_double'
  | 'arrow_block'
  | 'line'
  | 'text'
  | 'sticky'
  | 'marker'
  | 'star'
  | 'hexagon'
  | 'pentagon'
  | 'octagon'
  | 'cross'
  | 'speech_bubble'
  | 'heart'
  | 'comment'
  | 'laser';
export type ToolType = Tool;
export type BackgroundType = 'plain' | 'grid' | 'dots' | 'lines';
export type BoardRole = 'owner' | 'editor' | 'viewer';

export interface LaserPoint {
  x: number;
  y: number;
  t: number;
}

export interface LaserStroke {
  id: string;
  color: string;
  points: LaserPoint[];
}

export interface ViewportState {
  x: number;
  y: number;
  scale: number;
  centerX: number;
  centerY: number;
}

export interface CommentReply {
  id: string;
  authorId: string | null;
  authorName: string;
  authorColor: string;
  text: string;
  createdAt: string;
}

export interface BoardComment {
  id: string;
  x: number;
  y: number;
  authorId: string | null;
  authorName: string;
  authorColor: string;
  text: string;
  resolved: boolean;
  createdAt: string;
  replies: CommentReply[];
}

export interface ChatMessage {
  id: string;
  authorId: string | null;
  authorName: string;
  authorColor: string;
  text: string;
  createdAt: string;
}

export interface BackgroundSettings {
  type: BackgroundType;
  bgColor: string;
  patternColor: string;
}

interface BoardState {
  boardId: string;
  setBoardId: (id: string) => void;

  boardTitle: string;
  setBoardTitle: (title: string) => void;

  boardRole: BoardRole;
  setBoardRole: (role: BoardRole) => void;

  activeTool: ToolType;
  setActiveTool: (tool: ToolType) => void;

  background: BackgroundSettings;
  setBackground: (bg: Partial<BackgroundSettings>) => void;

  strokeColor: string;
  setStrokeColor: (color: string) => void;

  fillColor: string;
  setFillColor: (color: string) => void;

  strokeWidth: number;
  setStrokeWidth: (width: number) => void;

  fontFamily: string;
  setFontFamily: (font: string) => void;

  fontStyle: string;
  setFontStyle: (style: string) => void;

  fontSize: number;
  setFontSize: (size: number) => void;

  textColor: string;
  setTextColor: (color: string) => void;

  lineHeight: number;

  isEditingText: boolean;
  setIsEditingText: (val: boolean) => void;

  elements: BoardElement[];
  setElements: (elements: BoardElement[]) => void;

  selectedElementIds: string[];
  setSelectedElementIds: (ids: string[]) => void;
  updateElement: (id: string, newProps: Partial<BoardElement>) => void;
  deleteElements: (ids: string[], recordHistory?: boolean) => void;

  past: BoardElement[][];
  future: BoardElement[][];
  saveHistory: () => void;
  undo: () => BoardElement[] | null;
  redo: () => BoardElement[] | null;

  clipboard: BoardElement[];
  setClipboard: (elements: BoardElement[]) => void;
  paste: (idGenerator: () => string) => BoardElement[] | null;
  duplicateElements: (ids: string[], idGenerator: () => string) => BoardElement[] | null;

  bringToFront: (ids: string[]) => void;
  sendToBack: (ids: string[]) => void;
  bringForward: (ids: string[]) => void;
  sendBackward: (ids: string[]) => void;
  toggleLockElements: (ids: string[]) => BoardElement[];
  groupElements: (ids: string[], newGroupId: string) => BoardElement[] | null;
  ungroupElements: (ids: string[]) => BoardElement[] | null;

  cursors: Record<string, { x: number; y: number; color: string; username?: string }>;
  updateCursor: (socketId: string, x: number, y: number, color: string, username?: string) => void;
  removeCursor: (socketId: string) => void;

  roomUsers: Array<{ socketId: string; userId: string | null; username: string; color: string }>;
  setRoomUsers: (users: Array<{ socketId: string; userId: string | null; username: string; color: string }>) => void;

  mySocketId: string | null;
  setMySocketId: (socketId: string | null) => void;
  followingSocketId: string | null;
  setFollowingSocketId: (socketId: string | null) => void;
  remoteViewports: Record<string, ViewportState>;
  updateRemoteViewport: (socketId: string, viewport: ViewportState) => void;
  removeRemoteViewport: (socketId: string) => void;

  laserStrokes: LaserStroke[];
  appendLaserPoints: (strokeId: string, color: string, points: Array<{ x: number; y: number }>) => void;
  pruneLaserStrokes: (now: number, maxAgeMs: number) => void;

  comments: BoardComment[];
  setComments: (comments: BoardComment[]) => void;
  addComment: (comment: BoardComment) => void;
  addCommentReply: (commentId: string, reply: CommentReply) => void;
  toggleCommentResolved: (commentId: string, resolved: boolean) => void;
  deleteComment: (commentId: string) => void;

  chatMessages: ChatMessage[];
  setChatMessages: (messages: ChatMessage[]) => void;
  addChatMessage: (message: ChatMessage) => void;
  isChatOpen: boolean;
  setChatOpen: (open: boolean) => void;
  unreadChatCount: number;
  incrementUnreadChat: () => void;
  clearUnreadChat: () => void;

  isTemplatesModalOpen: boolean;
  setTemplatesModalOpen: (open: boolean) => void;
  pendingTemplateId: TemplateId | null;
  requestInsertTemplate: (id: TemplateId) => void;
  clearPendingTemplate: () => void;

  snapToGrid: boolean;
  toggleSnapToGrid: () => void;

  loadBoardData: (data: {
    boardId: string;
    title: string;
    elements: BoardElement[];
    background?: Partial<BackgroundSettings>;
    role?: BoardRole;
    comments?: BoardComment[];
    chatMessages?: ChatMessage[];
  }) => void;
}

export const useBoardStore = create<BoardState>((set) => ({
  boardId: 'default-board',
  setBoardId: (id) => set({ boardId: id }),

  boardTitle: 'Proje Çalışma Tahtası',
  setBoardTitle: (title) => set({ boardTitle: title }),

  boardRole: 'owner',
  setBoardRole: (role) =>
    set((state) => ({
      boardRole: role,
      ...(role === 'viewer'
        ? { activeTool: 'select', selectedElementIds: [], isEditingText: false }
        : { activeTool: state.activeTool }),
    })),

  activeTool: 'select',
  setActiveTool: (tool) => set({ activeTool: tool }),

  background: {
    type: 'grid',
    bgColor: '#f8fafc',
    patternColor: '#cbd5e1',
  },
  setBackground: (bg) => set((state) => ({
    background: { ...state.background, ...bg }
  })),

  strokeColor: '#000000',
  setStrokeColor: (color) => set({ strokeColor: color }),

  fillColor: 'transparent',
  setFillColor: (color) => set({ fillColor: color }),

  strokeWidth: 3,
  setStrokeWidth: (width) => set({ strokeWidth: width }),

  fontFamily: 'Arial',
  setFontFamily: (font) => set({ fontFamily: font }),

  fontStyle: 'normal',
  setFontStyle: (style) => set({ fontStyle: style }),

  fontSize: 16,
  setFontSize: (size) => set({ fontSize: size }),

  textColor: '#000000',
  setTextColor: (color) => set({ textColor: color }),

  lineHeight: 1.4,

  isEditingText: false,
  setIsEditingText: (val) => set({ isEditingText: val }),

  elements: [],
  setElements: (elements) => set({ elements }),

  selectedElementIds: [],
  setSelectedElementIds: (ids) => set({ selectedElementIds: ids }),

  updateElement: (id, newProps) => set((state) => ({
    elements: state.elements.map(el =>
      el.id === id ? { ...el, ...newProps } : el
    )
  })),

  deleteElements: (ids, recordHistory = true) => set((state) => {
    const newElements = state.elements.filter(el => !ids.includes(el.id));
    return {
      past: recordHistory ? [...state.past.slice(-59), state.elements] : state.past,
      future: recordHistory ? [] : state.future,
      elements: newElements,
      selectedElementIds: state.selectedElementIds.filter(id => !ids.includes(id))
    };
  }),

  past: [],
  future: [],
  saveHistory: () => set((state) => ({
    past: [...state.past.slice(-59), state.elements],
    future: []
  })),
  undo: () => {
    let result: BoardElement[] | null = null;
    set((state) => {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      const newPast = state.past.slice(0, state.past.length - 1);
      result = previous;
      return {
        past: newPast,
        future: [state.elements, ...state.future],
        elements: previous,
        selectedElementIds: [],
      };
    });
    return result;
  },
  redo: () => {
    let result: BoardElement[] | null = null;
    set((state) => {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      const newFuture = state.future.slice(1);
      result = next;
      return {
        past: [...state.past.slice(-59), state.elements],
        future: newFuture,
        elements: next,
        selectedElementIds: state.selectedElementIds.filter((id) =>
          next.some((el) => el.id === id)
        ),
      };
    });
    return result;
  },

  clipboard: [],
  setClipboard: (elements) =>
    set({
      clipboard: elements.map((el) => ({
        ...el,
        points: el.points ? [...el.points] : undefined,
      })),
    }),
  paste: (idGenerator) => {
    let pastedClones: BoardElement[] | null = null;
    set((state) => {
      if (!state.clipboard || state.clipboard.length === 0) return state;
      const groupIdMap = new Map<string, string>();
      const newClones = state.clipboard.map((el) => {
        let nextGroupId: string | undefined = undefined;
        if (el.groupId) {
          if (!groupIdMap.has(el.groupId)) {
            groupIdMap.set(el.groupId, idGenerator());
          }
          nextGroupId = groupIdMap.get(el.groupId);
        }
        return {
          ...el,
          points: el.points ? [...el.points] : undefined,
          id: idGenerator(),
          locked: false,
          groupId: nextGroupId,
          x: ((el.x as number) || 0) + 24,
          y: ((el.y as number) || 0) + 24,
        };
      });
      pastedClones = newClones;
      return {
        past: [...state.past.slice(-59), state.elements],
        future: [],
        elements: [...state.elements, ...newClones],
        selectedElementIds: newClones.map((c) => c.id),
        clipboard: newClones,
      };
    });
    return pastedClones;
  },
  duplicateElements: (ids, idGenerator) => {
    let duplicated: BoardElement[] | null = null;
    set((state) => {
      const targets = state.elements.filter((el) => ids.includes(el.id));
      if (targets.length === 0) return state;
      const groupIdMap = new Map<string, string>();
      const newClones = targets.map((el) => {
        let nextGroupId: string | undefined = undefined;
        if (el.groupId) {
          if (!groupIdMap.has(el.groupId)) {
            groupIdMap.set(el.groupId, idGenerator());
          }
          nextGroupId = groupIdMap.get(el.groupId);
        }
        return {
          ...el,
          points: el.points ? [...el.points] : undefined,
          id: idGenerator(),
          locked: false,
          groupId: nextGroupId,
          x: ((el.x as number) || 0) + 24,
          y: ((el.y as number) || 0) + 24,
        };
      });
      duplicated = newClones;
      return {
        past: [...state.past.slice(-59), state.elements],
        future: [],
        elements: [...state.elements, ...newClones],
        selectedElementIds: newClones.map((c) => c.id),
      };
    });
    return duplicated;
  },

  bringToFront: (ids) => set((state) => {
    const idSet = new Set(ids);
    const elsToMove = state.elements.filter(e => idSet.has(e.id));
    if (elsToMove.length === 0) return state;
    const others = state.elements.filter(e => !idSet.has(e.id));
    const newElements = [...others, ...elsToMove];
    const unchanged = newElements.every((el, idx) => el.id === state.elements[idx]?.id);
    if (unchanged) return state;
    return {
      past: [...state.past.slice(-59), state.elements],
      future: [],
      elements: newElements
    };
  }),

  sendToBack: (ids) => set((state) => {
    const idSet = new Set(ids);
    const elsToMove = state.elements.filter(e => idSet.has(e.id));
    if (elsToMove.length === 0) return state;
    const others = state.elements.filter(e => !idSet.has(e.id));
    const newElements = [...elsToMove, ...others];
    const unchanged = newElements.every((el, idx) => el.id === state.elements[idx]?.id);
    if (unchanged) return state;
    return {
      past: [...state.past.slice(-59), state.elements],
      future: [],
      elements: newElements
    };
  }),

  bringForward: (ids) => set((state) => {
    const idSet = new Set(ids);
    const next = [...state.elements];
    let changed = false;
    for (let i = next.length - 2; i >= 0; i--) {
      if (idSet.has(next[i].id) && !idSet.has(next[i + 1].id)) {
        const tmp = next[i];
        next[i] = next[i + 1];
        next[i + 1] = tmp;
        changed = true;
      }
    }
    if (!changed) return state;
    return {
      past: [...state.past.slice(-59), state.elements],
      future: [],
      elements: next,
    };
  }),

  sendBackward: (ids) => set((state) => {
    const idSet = new Set(ids);
    const next = [...state.elements];
    let changed = false;
    for (let i = 1; i < next.length; i++) {
      if (idSet.has(next[i].id) && !idSet.has(next[i - 1].id)) {
        const tmp = next[i];
        next[i] = next[i - 1];
        next[i - 1] = tmp;
        changed = true;
      }
    }
    if (!changed) return state;
    return {
      past: [...state.past.slice(-59), state.elements],
      future: [],
      elements: next,
    };
  }),

  toggleLockElements: (ids) => {
    let updatedList: BoardElement[] = [];
    set((state) => {
      const targets = state.elements.filter((el) => ids.includes(el.id));
      if (targets.length === 0) return state;
      const shouldUnlock = targets.every((el) => Boolean(el.locked));
      const nextLocked = !shouldUnlock;
      const nextElements = state.elements.map((el) =>
        ids.includes(el.id) ? { ...el, locked: nextLocked } : el
      );
      updatedList = nextElements;
      return {
        past: [...state.past.slice(-59), state.elements],
        future: [],
        elements: nextElements,
      };
    });
    return updatedList;
  },

  groupElements: (ids, newGroupId) => {
    let updatedList: BoardElement[] | null = null;
    set((state) => {
      const uniqueIds = Array.from(new Set(ids));
      if (uniqueIds.length < 2) return state;
      const targets = state.elements.filter((el) => uniqueIds.includes(el.id));
      if (targets.length < 2) return state;
      const nextElements = state.elements.map((el) =>
        uniqueIds.includes(el.id) ? { ...el, groupId: newGroupId } : el
      );
      updatedList = nextElements;
      return {
        past: [...state.past.slice(-59), state.elements],
        future: [],
        elements: nextElements,
        selectedElementIds: uniqueIds,
      };
    });
    return updatedList;
  },

  ungroupElements: (ids) => {
    let updatedList: BoardElement[] | null = null;
    set((state) => {
      const groupIds = new Set<string>();
      state.elements.forEach((el) => {
        if (ids.includes(el.id) && el.groupId) {
          groupIds.add(el.groupId);
        }
      });
      if (groupIds.size === 0) return state;
      const nextElements = state.elements.map((el) =>
        el.groupId && groupIds.has(el.groupId) ? { ...el, groupId: undefined } : el
      );
      updatedList = nextElements;
      return {
        past: [...state.past.slice(-59), state.elements],
        future: [],
        elements: nextElements,
      };
    });
    return updatedList;
  },

  cursors: {},
  updateCursor: (socketId, x, y, color, username) => set((state) => ({
    cursors: {
      ...state.cursors,
      [socketId]: { x, y, color, username }
    }
  })),
  removeCursor: (socketId) => set((state) => {
    const newCursors = { ...state.cursors };
    delete newCursors[socketId];
    return { cursors: newCursors };
  }),

  roomUsers: [],
  setRoomUsers: (users) =>
    set((state) => ({
      roomUsers: users,
      followingSocketId:
        state.followingSocketId && !users.some((u) => u.socketId === state.followingSocketId)
          ? null
          : state.followingSocketId,
    })),

  mySocketId: null,
  setMySocketId: (socketId) => set({ mySocketId: socketId }),
  followingSocketId: null,
  setFollowingSocketId: (socketId) => set({ followingSocketId: socketId }),
  remoteViewports: {},
  updateRemoteViewport: (socketId, viewport) =>
    set((state) => ({
      remoteViewports: {
        ...state.remoteViewports,
        [socketId]: viewport,
      },
    })),
  removeRemoteViewport: (socketId) =>
    set((state) => {
      const next = { ...state.remoteViewports };
      delete next[socketId];
      return {
        remoteViewports: next,
        followingSocketId:
          state.followingSocketId === socketId ? null : state.followingSocketId,
      };
    }),

  laserStrokes: [],
  appendLaserPoints: (strokeId, color, points) =>
    set((state) => {
      if (!points || points.length === 0) return state;
      const now = Date.now();
      const stamped: LaserPoint[] = points.map((pt) => ({ x: pt.x, y: pt.y, t: now }));
      const idx = state.laserStrokes.findIndex((s) => s.id === strokeId);
      if (idx === -1) {
        return {
          laserStrokes: [...state.laserStrokes, { id: strokeId, color, points: stamped }],
        };
      }
      const updated = [...state.laserStrokes];
      updated[idx] = {
        ...updated[idx],
        points: [...updated[idx].points, ...stamped].slice(-120),
      };
      return { laserStrokes: updated };
    }),
  pruneLaserStrokes: (now, maxAgeMs) =>
    set((state) => {
      if (state.laserStrokes.length === 0) return state;
      const next: LaserStroke[] = [];
      let changed = false;
      for (const stroke of state.laserStrokes) {
        const fresh = stroke.points.filter((pt) => now - pt.t < maxAgeMs);
        if (fresh.length !== stroke.points.length) changed = true;
        if (fresh.length > 0) {
          next.push(fresh.length === stroke.points.length ? stroke : { ...stroke, points: fresh });
        }
      }
      return changed ? { laserStrokes: next } : state;
    }),

  comments: [],
  setComments: (comments) => set({ comments: Array.isArray(comments) ? comments : [] }),
  addComment: (comment) =>
    set((state) =>
      state.comments.some((c) => c.id === comment.id)
        ? state
        : { comments: [...state.comments, comment] }
    ),
  addCommentReply: (commentId, reply) =>
    set((state) => ({
      comments: state.comments.map((c) => {
        if (c.id !== commentId) return c;
        const replies = Array.isArray(c.replies) ? c.replies : [];
        if (replies.some((r) => r.id === reply.id)) return c;
        return { ...c, replies: [...replies, reply] };
      }),
    })),
  toggleCommentResolved: (commentId, resolved) =>
    set((state) => ({
      comments: state.comments.map((c) =>
        c.id === commentId ? { ...c, resolved } : c
      ),
    })),
  deleteComment: (commentId) =>
    set((state) => ({
      comments: state.comments.filter((c) => c.id !== commentId),
    })),

  chatMessages: [],
  setChatMessages: (messages) => set({ chatMessages: Array.isArray(messages) ? messages : [] }),
  addChatMessage: (message) =>
    set((state) =>
      state.chatMessages.some((m) => m.id === message.id)
        ? state
        : { chatMessages: [...state.chatMessages.slice(-199), message] }
    ),
  isChatOpen: false,
  setChatOpen: (open) =>
    set((state) => ({
      isChatOpen: open,
      unreadChatCount: open ? 0 : state.unreadChatCount,
    })),
  unreadChatCount: 0,
  incrementUnreadChat: () =>
    set((state) => ({ unreadChatCount: state.unreadChatCount + 1 })),
  clearUnreadChat: () => set({ unreadChatCount: 0 }),

  isTemplatesModalOpen: false,
  setTemplatesModalOpen: (open) => set({ isTemplatesModalOpen: open }),
  pendingTemplateId: null,
  requestInsertTemplate: (id) => set({ pendingTemplateId: id }),
  clearPendingTemplate: () => set({ pendingTemplateId: null }),

  snapToGrid: false,
  toggleSnapToGrid: () => set((state) => ({ snapToGrid: !state.snapToGrid })),

  loadBoardData: ({ boardId, title, elements, background, role, comments, chatMessages }) => set((state) => ({
    boardId,
    boardTitle: title || getCurrentTranslation().boards.defaultProjectBoard,
    boardRole: role || 'owner',
    activeTool: role === 'viewer' ? 'select' : state.activeTool,
    elements: Array.isArray(elements) ? elements : [],
    comments: Array.isArray(comments) ? comments : [],
    chatMessages: Array.isArray(chatMessages) ? chatMessages : [],
    unreadChatCount: 0,
    background: background ? { ...state.background, ...background } : state.background,
    selectedElementIds: [],
    cursors: {},
    roomUsers: [],
    followingSocketId: null,
    remoteViewports: {},
    laserStrokes: [],
    past: [],
    future: [],
    isEditingText: false,
  })),
}));
