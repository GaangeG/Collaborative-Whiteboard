import { useCallback, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  useBoardStore,
  BoardElement,
  BackgroundSettings,
  BoardRole,
  BoardComment,
  CommentReply,
  ChatMessage,
  ViewportState,
} from '@/store/useBoardStore';
import { useAuthStore, CollaboratorInfo } from '@/store/useAuthStore';
import { getCurrentTranslation } from '@/store/useLanguageStore';

const SOCKET_SERVER_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

let globalSocket: Socket | null = null;
let connectionCount = 0;

interface LoadBoardPayload {
  elements?: BoardElement[];
  comments?: BoardComment[];
  chatMessages?: ChatMessage[];
  title?: string;
  background?: Partial<BackgroundSettings>;
  collaborators?: CollaboratorInfo[];
  ownerId?: string | null;
  ownerName?: string;
  userRole?: BoardRole;
}

export const useSocket = (boardId: string) => {
  const [isConnected, setIsConnected] = useState(() => Boolean(globalSocket?.connected));
  const token = useAuthStore((state) => state.token);

  useEffect(() => {
    if (!globalSocket) {
      globalSocket = io(SOCKET_SERVER_URL, {
        transports: ['websocket'],
      });
    }

    const socketInstance = globalSocket;
    connectionCount++;

    const onConnect = () => {
      const currentToken = useAuthStore.getState().token;
      const currentBoardId = useBoardStore.getState().boardId;
      setIsConnected(true);
      useBoardStore.getState().setMySocketId(socketInstance.id || null);
      socketInstance.emit('join-board', { boardId: currentBoardId, token: currentToken });
    };

    const onDisconnect = () => {
      setIsConnected(false);
      useBoardStore.getState().setMySocketId(null);
      useBoardStore.getState().setFollowingSocketId(null);
    };

    if (socketInstance.connected) {
      onConnect();
    }

    socketInstance.on('connect', onConnect);
    socketInstance.on('disconnect', onDisconnect);

    socketInstance.on('session-kicked', (data: { code?: string; message?: string }) => {
      const t = getCurrentTranslation();
      useAuthStore
        .getState()
        .logout(
          data?.code === 'SESSION_KICKED'
            ? t.errors.sessionKicked
            : data?.message || t.errors.sessionKicked
        );
    });

    socketInstance.on(
      'room-users',
      (users: Array<{ socketId: string; userId: string | null; username: string; color: string }>) => {
        if (Array.isArray(users)) {
          useBoardStore.getState().setRoomUsers(users);
        }
      }
    );

    socketInstance.on(
      'board-invited',
      (data: { boardId: string; boardTitle: string; invitedBy: string }) => {
        useAuthStore.getState().setIncomingInvite(data);
        useAuthStore.getState().fetchBoards();
      }
    );

    socketInstance.on('board-deleted', async (data: { boardId: string; deletedBy?: string | null }) => {
      const currentUserId = useAuthStore.getState().user?.id;
      if (data?.deletedBy && currentUserId && data.deletedBy === currentUserId) {
        return;
      }
      const activeId = useBoardStore.getState().boardId;
      const updatedList = await useAuthStore.getState().fetchBoards();
      if (data?.boardId && data.boardId === activeId) {
        if (updatedList.length > 0) {
          await useAuthStore.getState().openBoard(updatedList[0].boardId);
        } else {
          await useAuthStore
            .getState()
            .createBoard(getCurrentTranslation().header.newBoardDefaultTitle);
        }
      }
    });

    socketInstance.on('load-board', (payload: BoardElement[] | LoadBoardPayload) => {
      if (Array.isArray(payload)) {
        useBoardStore.getState().setElements(payload);
      } else if (payload && typeof payload === 'object') {
        if (Array.isArray(payload.elements)) {
          useBoardStore.getState().setElements(payload.elements);
        }
        if (Array.isArray(payload.comments)) {
          useBoardStore.getState().setComments(payload.comments);
        }
        if (Array.isArray(payload.chatMessages)) {
          useBoardStore.getState().setChatMessages(payload.chatMessages);
        }
        if (payload.title) {
          useBoardStore.getState().setBoardTitle(payload.title);
        }
        if (payload.background) {
          useBoardStore.getState().setBackground(payload.background);
        }
        if (Array.isArray(payload.collaborators)) {
          useAuthStore.getState().setActiveBoardCollaborators(
            payload.collaborators,
            payload.ownerName,
            payload.ownerId
          );
        }
        if (payload.userRole) {
          useBoardStore.getState().setBoardRole(payload.userRole);
        }
      }
    });

    socketInstance.on(
      'collaborators-updated',
      (data: { boardId?: string; collaborators?: CollaboratorInfo[]; ownerId?: string | null; ownerName?: string }) => {
        if (data?.boardId && data.boardId !== useBoardStore.getState().boardId) return;
        if (Array.isArray(data?.collaborators)) {
          useAuthStore.getState().setActiveBoardCollaborators(
            data.collaborators,
            data.ownerName,
            data.ownerId
          );
          const currentUserId = useAuthStore.getState().user?.id;
          if (currentUserId && data.ownerId && data.ownerId !== currentUserId) {
            const me = data.collaborators.find((c) => c.userId === currentUserId);
            if (me) {
              useBoardStore.getState().setBoardRole(me.role === 'viewer' ? 'viewer' : 'editor');
            }
          }
        }
      }
    );

    socketInstance.on('role-updated', (data: { boardId?: string; role?: BoardRole }) => {
      if (data?.boardId && data.boardId !== useBoardStore.getState().boardId) return;
      if (data?.role === 'owner' || data?.role === 'editor' || data?.role === 'viewer') {
        useBoardStore.getState().setBoardRole(data.role);
      }
    });

    socketInstance.on('permission-denied', (data: { code?: string; boardId?: string }) => {
      if (data?.boardId && data.boardId !== useBoardStore.getState().boardId) return;
      if (data?.code === 'VIEW_ONLY') {
        useBoardStore.getState().setBoardRole('viewer');
      }
    });

    socketInstance.on('element-added', (newElement: BoardElement) => {
      const currentElements = useBoardStore.getState().elements;
      if (!currentElements.some(el => el.id === newElement.id)) {
        useBoardStore.getState().setElements([...currentElements, newElement]);
      }
    });

    socketInstance.on('element-updated', (updatedElement: BoardElement) => {
      useBoardStore.getState().updateElement(updatedElement.id, updatedElement);
    });

    socketInstance.on('board-meta-updated', (meta: { title?: string; background?: Partial<BackgroundSettings> }) => {
      if (meta.title !== undefined) {
        useBoardStore.getState().setBoardTitle(meta.title);
      }
      if (meta.background !== undefined) {
        useBoardStore.getState().setBackground(meta.background);
      }
    });

    socketInstance.on('cursor-move', (data: { socketId: string; x: number; y: number; color: string; username?: string }) => {
      if (socketInstance.id !== data.socketId) {
        useBoardStore.getState().updateCursor(data.socketId, data.x, data.y, data.color, data.username);
      }
    });

    socketInstance.on('user-disconnected', (socketId: string) => {
      useBoardStore.getState().removeCursor(socketId);
      useBoardStore.getState().removeRemoteViewport(socketId);
    });

    socketInstance.on(
      'laser-pointer',
      (data: { strokeId?: string; color?: string; points?: Array<{ x: number; y: number }> }) => {
        if (data?.strokeId && Array.isArray(data.points) && data.points.length > 0) {
          useBoardStore
            .getState()
            .appendLaserPoints(data.strokeId, data.color || '#ef4444', data.points);
        }
      }
    );

    socketInstance.on(
      'viewport-update',
      (data: { socketId?: string; viewport?: ViewportState }) => {
        if (data?.socketId && data.socketId !== socketInstance.id && data.viewport) {
          useBoardStore.getState().updateRemoteViewport(data.socketId, data.viewport);
        }
      }
    );

    socketInstance.on('sync-board', (elements: BoardElement[]) => {
      useBoardStore.getState().setElements(elements);
    });

    socketInstance.on('delete-element', (elementId: string) => {
      useBoardStore.getState().deleteElements([elementId], false);
    });

    socketInstance.on('clear-board', () => {
      useBoardStore.getState().setSelectedElementIds([]);
      useBoardStore.getState().setElements([]);
    });

    socketInstance.on('comment-added', (comment: BoardComment) => {
      if (comment && comment.id) {
        useBoardStore.getState().addComment(comment);
      }
    });

    socketInstance.on('comment-replied', (data: { commentId: string; reply: CommentReply }) => {
      if (data?.commentId && data?.reply) {
        useBoardStore.getState().addCommentReply(data.commentId, data.reply);
      }
    });

    socketInstance.on('comment-resolved', (data: { commentId: string; resolved: boolean }) => {
      if (data?.commentId) {
        useBoardStore.getState().toggleCommentResolved(data.commentId, Boolean(data.resolved));
      }
    });

    socketInstance.on('comment-deleted', (data: { commentId: string }) => {
      if (data?.commentId) {
        useBoardStore.getState().deleteComment(data.commentId);
      }
    });

    socketInstance.on('chat-message', (message: ChatMessage) => {
      if (message && message.id) {
        const state = useBoardStore.getState();
        state.addChatMessage(message);
        if (!state.isChatOpen) {
          state.incrementUnreadChat();
        }
      }
    });

    return () => {
      socketInstance.off('connect', onConnect);
      socketInstance.off('disconnect', onDisconnect);
      socketInstance.off('session-kicked');
      socketInstance.off('room-users');
      socketInstance.off('board-invited');
      socketInstance.off('board-deleted');
      socketInstance.off('load-board');
      socketInstance.off('collaborators-updated');
      socketInstance.off('role-updated');
      socketInstance.off('permission-denied');
      socketInstance.off('element-added');
      socketInstance.off('element-updated');
      socketInstance.off('board-meta-updated');
      socketInstance.off('cursor-move');
      socketInstance.off('user-disconnected');
      socketInstance.off('laser-pointer');
      socketInstance.off('viewport-update');
      socketInstance.off('clear-board');
      socketInstance.off('sync-board');
      socketInstance.off('delete-element');
      socketInstance.off('comment-added');
      socketInstance.off('comment-replied');
      socketInstance.off('comment-resolved');
      socketInstance.off('comment-deleted');
      socketInstance.off('chat-message');

      connectionCount--;
      if (connectionCount === 0) {
        socketInstance.disconnect();
        globalSocket = null;
      }
    };
  }, []);

  useEffect(() => {
    if (globalSocket && globalSocket.connected && boardId) {
      const currentToken = useAuthStore.getState().token;
      globalSocket.emit('join-board', { boardId, token: currentToken });
    }
  }, [boardId]);

  useEffect(() => {
    if (globalSocket && globalSocket.connected) {
      globalSocket.emit('authenticate-socket', { token, boardId });
    }
  }, [token, boardId]);

  const emitElementAdded = useCallback(
    (element: BoardElement) => {
      if (globalSocket) globalSocket.emit('element-added', { boardId, element });
    },
    [boardId]
  );

  const emitElementUpdated = useCallback(
    (element: BoardElement) => {
      if (globalSocket) globalSocket.emit('element-updated', { boardId, element });
    },
    [boardId]
  );

  const emitCursorMove = useCallback(
    (x: number, y: number, color: string) => {
      const username = useAuthStore.getState().user?.username || getCurrentTranslation().common.guest;
      if (globalSocket) globalSocket.emit('cursor-move', { boardId, cursorData: { x, y, color, username } });
    },
    [boardId]
  );

  const emitClearBoard = useCallback(() => {
    if (globalSocket) globalSocket.emit('clear-board', boardId);
  }, [boardId]);

  const emitDeleteElement = useCallback(
    (elementId: string) => {
      if (globalSocket) globalSocket.emit('delete-element', { boardId, elementId });
    },
    [boardId]
  );

  const emitSyncBoard = useCallback(
    (elements: BoardElement[]) => {
      if (globalSocket) globalSocket.emit('sync-board', { boardId, elements });
    },
    [boardId]
  );

  const emitBoardMetaUpdated = useCallback(
    (meta: { title?: string; background?: Partial<BackgroundSettings> }) => {
      if (globalSocket) globalSocket.emit('board-meta-updated', { boardId, ...meta });
    },
    [boardId]
  );

  const emitCommentAdded = useCallback(
    (comment: BoardComment) => {
      if (globalSocket) globalSocket.emit('comment-added', { boardId, comment });
    },
    [boardId]
  );

  const emitCommentReplied = useCallback(
    (commentId: string, reply: CommentReply) => {
      if (globalSocket) globalSocket.emit('comment-replied', { boardId, commentId, reply });
    },
    [boardId]
  );

  const emitCommentResolved = useCallback(
    (commentId: string, resolved: boolean) => {
      if (globalSocket) globalSocket.emit('comment-resolved', { boardId, commentId, resolved });
    },
    [boardId]
  );

  const emitCommentDeleted = useCallback(
    (commentId: string) => {
      if (globalSocket) globalSocket.emit('comment-deleted', { boardId, commentId });
    },
    [boardId]
  );

  const emitChatMessage = useCallback(
    (message: ChatMessage) => {
      if (globalSocket) globalSocket.emit('chat-message', { boardId, message });
    },
    [boardId]
  );

  const emitLaserPointer = useCallback(
    (strokeId: string, color: string, points: Array<{ x: number; y: number }>) => {
      if (globalSocket && points.length > 0) {
        globalSocket.emit('laser-pointer', { boardId, strokeId, color, points });
      }
    },
    [boardId]
  );

  const emitViewportUpdate = useCallback(
    (viewport: ViewportState) => {
      if (globalSocket) {
        globalSocket.emit('viewport-update', { boardId, viewport });
      }
    },
    [boardId]
  );

  const emitRequestViewport = useCallback((targetSocketId: string) => {
    if (globalSocket) {
      globalSocket.emit('request-viewport', { targetSocketId });
    }
  }, []);

  return {
    isConnected,
    emitElementAdded,
    emitElementUpdated,
    emitCursorMove,
    emitClearBoard,
    emitDeleteElement,
    emitSyncBoard,
    emitBoardMetaUpdated,
    emitCommentAdded,
    emitCommentReplied,
    emitCommentResolved,
    emitCommentDeleted,
    emitChatMessage,
    emitLaserPointer,
    emitViewportUpdate,
    emitRequestViewport,
  };
};
