import { create } from 'zustand';
import { useBoardStore, BoardElement, BackgroundSettings, BoardRole, BoardComment, ChatMessage } from '@/store/useBoardStore';
import { getCurrentLocale, getCurrentTranslation } from '@/store/useLanguageStore';

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

function buildApiHeaders(token?: string | null, withJson = false): Record<string, string> {
  const headers: Record<string, string> = {
    'Accept-Language': getCurrentLocale(),
  };
  if (withJson) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export interface AuthUser {
  id: string;
  username: string;
  email: string;
}

export interface CollaboratorInfo {
  userId: string;
  username: string;
  email: string;
  role: string;
  addedAt: string;
}

export interface BoardSummary {
  boardId: string;
  title: string;
  ownerId: string | null;
  ownerName: string;
  isOwner?: boolean;
  collaborators?: CollaboratorInfo[];
  background: BackgroundSettings;
  elementCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface IncomingInvite {
  boardId: string;
  boardTitle: string;
  invitedBy: string;
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  isAuthModalOpen: boolean;
  isBoardsModalOpen: boolean;
  isShareModalOpen: boolean;
  sessionKickReason: string | null;
  incomingInvite: IncomingInvite | null;

  boards: BoardSummary[];
  activeBoardCollaborators: CollaboratorInfo[];
  activeBoardOwnerId: string | null;
  activeBoardOwnerName: string;
  isLoadingBoards: boolean;
  isSavingBoard: boolean;

  setAuthModalOpen: (open: boolean) => void;
  setBoardsModalOpen: (open: boolean) => void;
  setShareModalOpen: (open: boolean) => void;
  setSessionKickReason: (reason: string | null) => void;
  setIncomingInvite: (invite: IncomingInvite | null) => void;
  setActiveBoardCollaborators: (collabs: CollaboratorInfo[], ownerName?: string, ownerId?: string | null) => void;

  restoreSession: () => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<{ ok: boolean; message?: string }>;
  login: (identifier: string, password: string, forceLogin?: boolean) => Promise<{ ok: boolean; code?: string; message?: string }>;
  logout: (kickReason?: string) => void;

  fetchBoards: () => Promise<BoardSummary[]>;
  createBoard: (title?: string) => Promise<BoardSummary | null>;
  duplicateBoard: (boardId: string) => Promise<BoardSummary | null>;
  openBoard: (boardId: string) => Promise<boolean>;
  saveCurrentBoard: (customTitle?: string) => Promise<boolean>;
  deleteBoard: (boardId: string) => Promise<boolean>;

  inviteUserToBoard: (identifier: string, role?: 'editor' | 'viewer') => Promise<{ ok: boolean; message: string }>;
  updateCollaboratorRole: (targetUserId: string, role: 'editor' | 'viewer') => Promise<{ ok: boolean; message?: string }>;
  removeCollaboratorFromBoard: (targetUserId: string) => Promise<boolean>;
  joinBoardByCode: (boardCode: string) => Promise<{ ok: boolean; message?: string }>;
}

const STORAGE_KEY = 'whiteboard_auth_session_v1';
const ACTIVE_BOARD_KEY = 'whiteboard_active_board_id_v1';

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  isAuthModalOpen: false,
  isBoardsModalOpen: false,
  isShareModalOpen: false,
  sessionKickReason: null,
  incomingInvite: null,

  boards: [],
  activeBoardCollaborators: [],
  activeBoardOwnerId: null,
  activeBoardOwnerName: 'Kullanıcı',
  isLoadingBoards: false,
  isSavingBoard: false,

  setAuthModalOpen: (open) => set({ isAuthModalOpen: open }),
  setBoardsModalOpen: (open) => set({ isBoardsModalOpen: open }),
  setShareModalOpen: (open) => set({ isShareModalOpen: open }),
  setSessionKickReason: (reason) => set({ sessionKickReason: reason }),
  setIncomingInvite: (invite) => set({ incomingInvite: invite }),
  setActiveBoardCollaborators: (collabs, ownerName, ownerId) =>
    set((state) => ({
      activeBoardCollaborators: collabs,
      activeBoardOwnerName: ownerName !== undefined ? ownerName : state.activeBoardOwnerName,
      activeBoardOwnerId: ownerId !== undefined ? ownerId : state.activeBoardOwnerId,
    })),

  restoreSession: async () => {
    if (typeof window === 'undefined') return;
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const invitedBoardParam = urlParams.get('board');
      const savedActiveBoard = invitedBoardParam || localStorage.getItem(ACTIVE_BOARD_KEY);

      if (savedActiveBoard) {
        useBoardStore.getState().setBoardId(savedActiveBoard);
      }

      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        set({ isAuthModalOpen: true });
        return;
      }

      const parsed = JSON.parse(raw) as { user?: AuthUser; token?: string };
      if (!parsed?.token || !parsed?.user) {
        localStorage.removeItem(STORAGE_KEY);
        set({ isAuthModalOpen: true });
        return;
      }

      set({ user: parsed.user, token: parsed.token, isAuthModalOpen: false });

      const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
        headers: buildApiHeaders(parsed.token),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        localStorage.removeItem(STORAGE_KEY);
        set({
          user: null,
          token: null,
          isAuthModalOpen: true,
          sessionKickReason:
            errData.code === 'SESSION_KICKED'
              ? errData.message || getCurrentTranslation().errors.sessionKicked
              : null,
        });
        return;
      }

      if (invitedBoardParam) {
        await get().joinBoardByCode(invitedBoardParam);
        window.history.replaceState({}, '', window.location.pathname);
        return;
      }

      const boards = await get().fetchBoards();
      if (!savedActiveBoard && boards.length > 0) {
        await get().openBoard(boards[0].boardId);
      } else if (savedActiveBoard) {
        await get().openBoard(savedActiveBoard);
      }
    } catch {
      return;
    }
  },

  register: async (username, email, password) => {
    const t = getCurrentTranslation();
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
        method: 'POST',
        headers: buildApiHeaders(null, true),
        body: JSON.stringify({ username, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, message: data.message || t.auth.registerFailed };
      }

      localStorage.setItem(STORAGE_KEY, JSON.stringify({ user: data.user, token: data.token }));
      set({
        user: data.user,
        token: data.token,
        isAuthModalOpen: false,
        sessionKickReason: null,
      });

      if (data.initialBoard) {
        localStorage.setItem(ACTIVE_BOARD_KEY, data.initialBoard.boardId);
        useBoardStore.getState().loadBoardData({
          boardId: data.initialBoard.boardId,
          title: data.initialBoard.title,
          elements: data.initialBoard.elements || [],
          background: data.initialBoard.background,
          role: 'owner',
        });
        set({
          activeBoardCollaborators: [],
          activeBoardOwnerId: data.user.id,
          activeBoardOwnerName: data.user.username,
        });
      }

      await get().fetchBoards();
      return { ok: true };
    } catch {
      return { ok: false, message: t.errors.serverConnectionFailed };
    }
  },

  login: async (identifier, password, forceLogin = false) => {
    const t = getCurrentTranslation();
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: buildApiHeaders(null, true),
        body: JSON.stringify({ identifier, password, forceLogin }),
      });
      const data = await res.json();
      if (!res.ok) {
        return {
          ok: false,
          code: data.code,
          message:
            data.message ||
            (data.code === 'ALREADY_LOGGED_IN' ? t.errors.alreadyLoggedIn : t.auth.loginFailed),
        };
      }

      localStorage.setItem(STORAGE_KEY, JSON.stringify({ user: data.user, token: data.token }));
      set({
        user: data.user,
        token: data.token,
        isAuthModalOpen: false,
        sessionKickReason: null,
      });

      const boards = await get().fetchBoards();
      if (boards.length > 0) {
        await get().openBoard(boards[0].boardId);
      } else {
        await get().createBoard(t.boards.userBoardTitle(data.user.username));
      }

      return { ok: true };
    } catch {
      return { ok: false, message: t.errors.serverConnectionFailed };
    }
  },

  logout: (kickReason) => {
    const currentToken = get().token;
    if (currentToken && !kickReason) {
      fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: 'POST',
        headers: buildApiHeaders(currentToken),
      }).catch(() => {});
    }

    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(ACTIVE_BOARD_KEY);
    }
    set({
      user: null,
      token: null,
      boards: [],
      isBoardsModalOpen: false,
      isShareModalOpen: false,
      isAuthModalOpen: true,
      sessionKickReason: kickReason || null,
    });
  },

  fetchBoards: async () => {
    const { token, user } = get();
    set({ isLoadingBoards: true });
    try {
      const query = user ? `?userId=${encodeURIComponent(user.id)}` : '';
      const res = await fetch(`${API_BASE_URL}/api/boards${query}`, {
        headers: buildApiHeaders(token),
      });
      if (!res.ok) {
        set({ isLoadingBoards: false });
        return [];
      }
      const data = await res.json();
      const list: BoardSummary[] = Array.isArray(data.boards) ? data.boards : [];
      set({ boards: list, isLoadingBoards: false });
      return list;
    } catch {
      set({ isLoadingBoards: false });
      return [];
    }
  },

  createBoard: async (title) => {
    const { token, user } = get();
    const t = getCurrentTranslation();
    try {
      const res = await fetch(`${API_BASE_URL}/api/boards`, {
        method: 'POST',
        headers: buildApiHeaders(token, true),
        body: JSON.stringify({
          title: title || t.header.newBoardDefaultTitle,
          background: {
            type: 'grid',
            bgColor: '#f8fafc',
            patternColor: '#cbd5e1',
          },
          elements: [],
        }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      const created = data.board;
      if (created) {
        if (typeof window !== 'undefined') {
          localStorage.setItem(ACTIVE_BOARD_KEY, created.boardId);
        }
        useBoardStore.getState().loadBoardData({
          boardId: created.boardId,
          title: created.title,
          elements: created.elements || [],
          background: created.background,
          role: 'owner',
        });
        set({
          activeBoardCollaborators: [],
          activeBoardOwnerId: user?.id || created.ownerId || null,
          activeBoardOwnerName: user?.username || created.ownerName || t.common.user,
        });
        await get().fetchBoards();
        return created;
      }
      return null;
    } catch {
      return null;
    }
  },

  duplicateBoard: async (boardId) => {
    const { token } = get();
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/boards/${encodeURIComponent(boardId)}/duplicate`,
        {
          method: 'POST',
          headers: buildApiHeaders(token, true),
        }
      );
      if (!res.ok) return null;
      const data = await res.json();
      await get().fetchBoards();
      return (data.board as BoardSummary) || null;
    } catch {
      return null;
    }
  },

  openBoard: async (boardId) => {
    const { token } = get();
    const t = getCurrentTranslation();
    try {
      const res = await fetch(`${API_BASE_URL}/api/boards/${encodeURIComponent(boardId)}`, {
        headers: buildApiHeaders(token),
      });
      if (!res.ok) return false;
      const data = await res.json();
      const board = data.board;
      if (!board) return false;

      if (typeof window !== 'undefined') {
        localStorage.setItem(ACTIVE_BOARD_KEY, board.boardId);
      }

      const roleFromServer: BoardRole =
        data.userRole === 'viewer' || data.userRole === 'editor' || data.userRole === 'owner'
          ? data.userRole
          : 'owner';

      useBoardStore.getState().loadBoardData({
        boardId: board.boardId,
        title: board.title || t.boards.untitledBoard,
        elements: (board.elements as BoardElement[]) || [],
        background: board.background,
        role: roleFromServer,
        comments: Array.isArray(board.comments) ? (board.comments as BoardComment[]) : [],
        chatMessages: Array.isArray(board.chatMessages) ? (board.chatMessages as ChatMessage[]) : [],
      });

      set({
        isBoardsModalOpen: false,
        activeBoardCollaborators: Array.isArray(board.collaboratorsDetails) ? board.collaboratorsDetails : [],
        activeBoardOwnerId: board.ownerId || null,
        activeBoardOwnerName: board.ownerName || t.common.user,
      });
      return true;
    } catch {
      return false;
    }
  },

  saveCurrentBoard: async (customTitle) => {
    const { token } = get();
    const state = useBoardStore.getState();
    if (state.boardRole === 'viewer') return false;
    const targetBoardId = state.boardId || 'default-board';
    const titleToSave = customTitle !== undefined ? customTitle : state.boardTitle;

    set({ isSavingBoard: true });
    try {
      const res = await fetch(`${API_BASE_URL}/api/boards/${encodeURIComponent(targetBoardId)}`, {
        method: 'PUT',
        headers: buildApiHeaders(token, true),
        body: JSON.stringify({
          title: titleToSave,
          elements: state.elements,
          background: state.background,
        }),
      });
      if (!res.ok) {
        set({ isSavingBoard: false });
        return false;
      }
      set({ isSavingBoard: false });
      await get().fetchBoards();
      return true;
    } catch {
      set({ isSavingBoard: false });
      return false;
    }
  },

  deleteBoard: async (boardId) => {
    const { token } = get();
    const t = getCurrentTranslation();
    try {
      const res = await fetch(`${API_BASE_URL}/api/boards/${encodeURIComponent(boardId)}`, {
        method: 'DELETE',
        headers: buildApiHeaders(token),
      });
      if (!res.ok) return false;

      const updatedBoards = await get().fetchBoards();
      const currentBoardId = useBoardStore.getState().boardId;

      if (currentBoardId === boardId) {
        if (updatedBoards.length > 0) {
          await get().openBoard(updatedBoards[0].boardId);
        } else {
          await get().createBoard(t.header.newBoardDefaultTitle);
        }
      }
      return true;
    } catch {
      return false;
    }
  },

  inviteUserToBoard: async (identifier, role = 'editor') => {
    const { token } = get();
    const t = getCurrentTranslation();
    const currentBoardId = useBoardStore.getState().boardId;
    try {
      await get().saveCurrentBoard();

      const res = await fetch(`${API_BASE_URL}/api/boards/${encodeURIComponent(currentBoardId)}/invite`, {
        method: 'POST',
        headers: buildApiHeaders(token, true),
        body: JSON.stringify({ identifier, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, message: data.message || t.errors.inviteFailed };
      }

      if (Array.isArray(data.collaborators)) {
        set({ activeBoardCollaborators: data.collaborators });
      }
      await get().fetchBoards();
      return { ok: true, message: data.message || t.errors.inviteSuccessFallback };
    } catch {
      return { ok: false, message: t.errors.serverConnectionShort };
    }
  },

  updateCollaboratorRole: async (targetUserId, role) => {
    const { token } = get();
    const t = getCurrentTranslation();
    const currentBoardId = useBoardStore.getState().boardId;
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/boards/${encodeURIComponent(currentBoardId)}/collaborators/${encodeURIComponent(targetUserId)}/role`,
        {
          method: 'PUT',
          headers: buildApiHeaders(token, true),
          body: JSON.stringify({ role }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, message: data.message || t.share.roleUpdateFailed };
      }
      if (Array.isArray(data.collaborators)) {
        set({ activeBoardCollaborators: data.collaborators });
      }
      await get().fetchBoards();
      return { ok: true, message: data.message || t.share.roleUpdated };
    } catch {
      return { ok: false, message: t.errors.serverConnectionShort };
    }
  },

  removeCollaboratorFromBoard: async (targetUserId) => {
    const { token } = get();
    const currentBoardId = useBoardStore.getState().boardId;
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/boards/${encodeURIComponent(currentBoardId)}/collaborators/${encodeURIComponent(targetUserId)}`,
        {
          method: 'DELETE',
          headers: buildApiHeaders(token),
        }
      );
      if (!res.ok) return false;
      const data = await res.json();
      if (Array.isArray(data.collaborators)) {
        set({ activeBoardCollaborators: data.collaborators });
      }
      await get().fetchBoards();
      return true;
    } catch {
      return false;
    }
  },

  joinBoardByCode: async (boardCode) => {
    const { token } = get();
    const t = getCurrentTranslation();
    try {
      await get().saveCurrentBoard();
      const res = await fetch(`${API_BASE_URL}/api/boards/join-by-code`, {
        method: 'POST',
        headers: buildApiHeaders(token, true),
        body: JSON.stringify({ boardCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, message: data.message || t.errors.joinBoardFailed };
      }

      const board = data.board;
      if (board) {
        if (typeof window !== 'undefined') {
          localStorage.setItem(ACTIVE_BOARD_KEY, board.boardId);
        }
        const joinedRole: BoardRole =
          data.userRole === 'viewer' || data.userRole === 'editor' || data.userRole === 'owner'
            ? data.userRole
            : 'editor';
        useBoardStore.getState().loadBoardData({
          boardId: board.boardId,
          title: board.title || t.boards.sharedBoardFallback,
          elements: (board.elements as BoardElement[]) || [],
          background: board.background,
          role: joinedRole,
          comments: Array.isArray(board.comments) ? (board.comments as BoardComment[]) : [],
          chatMessages: Array.isArray(board.chatMessages) ? (board.chatMessages as ChatMessage[]) : [],
        });
        set({
          isBoardsModalOpen: false,
          isShareModalOpen: false,
          activeBoardCollaborators: Array.isArray(board.collaboratorsDetails) ? board.collaboratorsDetails : [],
          activeBoardOwnerId: board.ownerId || null,
          activeBoardOwnerName: board.ownerName || t.common.user,
        });
        await get().fetchBoards();
        return { ok: true };
      }
      return { ok: false, message: t.errors.boardNotFound };
    } catch {
      return { ok: false, message: t.errors.serverConnectionShort };
    }
  },
}));
