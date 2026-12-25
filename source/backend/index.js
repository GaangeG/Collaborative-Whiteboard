require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const crypto = require('crypto');
const { Server } = require('socket.io');
const db = require('./config/db');

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';
const JWT_SECRET = process.env.JWT_SECRET || 'whiteboard-graduation-project-secret-key-2026';

db.initDB();

const activeUserSessions = new Map();
const activeUserSockets = new Map();
const socketPresence = new Map();

function getReqLang(req) {
  const header = String(req?.headers?.['accept-language'] || '').toLowerCase();
  return header.startsWith('en') ? 'en' : 'tr';
}

const API_MESSAGES = {
  tr: {
    registerFieldsRequired: 'Lütfen kullanıcı adı, e-posta ve şifre alanlarını doldurun.',
    usernameTooShort: 'Kullanıcı adı en az 3 karakter olmalıdır.',
    invalidEmail: 'Lütfen geçerli bir e-posta adresi girin.',
    passwordTooShort: 'Şifre en az 6 karakter olmalıdır.',
    userAlreadyExists: 'Bu kullanıcı adı veya e-posta adresi zaten kullanımda.',
    starterBoardTitle: (name) => `${name} - İlk Çalışma Tahtam`,
    registerServerError: 'Kayıt işlemi sırasında bir sunucu hatası oluştu.',
    loginFieldsRequired: 'Lütfen kullanıcı adı/e-posta ve şifrenizi girin.',
    invalidCredentials: 'Kullanıcı adı/e-posta veya şifre hatalı.',
    alreadyLoggedIn:
      'Bu hesaba şu anda başka bir cihaz veya sekmede giriş yapılmış durumda! Aynı anda birden fazla kişi aynı hesabı kullanamaz.',
    sessionKicked: 'Hesabınıza başka bir cihaz veya sekmeden giriş yapıldığı için bu oturum sonlandırıldı.',
    loginServerError: 'Giriş işlemi sırasında bir hata oluştu.',
    loggedOut: 'Çıkış yapıldı.',
    noSession: 'Oturum bulunamadı.',
    invalidSession: 'Oturum geçersiz veya süresi dolmuş.',
    sessionKickedMe: 'Hesabınıza başka bir cihaz veya sekmeden giriş yapıldığı için oturumunuz sonlandırıldı.',
    boardsLoadError: 'Panolar yüklenirken bir hata oluştu.',
    boardCreateError: 'Pano oluşturulurken bir hata oluştu.',
    joinCodeRequired: 'Lütfen geçerli bir davet kodu veya Pano ID girin.',
    joinBoardNotFound: 'Bu davet koduna ait bir pano bulunamadı.',
    joinBoardError: 'Panoya katılırken bir hata oluştu.',
    inviteIdentifierRequired: 'Lütfen davet edilecek kişinin kullanıcı adını veya e-postasını girin.',
    inviteUserNotFound: (target) => `"${target}" adına veya e-postasına sahip kayıtlı bir kullanıcı bulunamadı.`,
    inviteLoginRequired: 'Davet göndermek için giriş yapmalısınız.',
    inviteForbidden: 'Bu panoya kullanıcı davet etme yetkiniz yok.',
    inviteAlreadyOwner: 'Bu kullanıcı zaten panonun sahibi.',
    inviteAlreadyMember: (name) => `${name} zaten bu panoya davet edilmiş.`,
    inviteSuccess: (name) => `${name} panoya başarıyla davet edildi!`,
    inviteError: 'Davet gönderilirken bir hata oluştu.',
    authRequired: 'Bu işlem için giriş yapmalısınız.',
    onlyOwnerCanRemove: 'Sadece pano sahibi katılımcı çıkarabilir.',
    onlyOwnerCanChangeRole: 'Sadece pano sahibi katılımcı yetkilerini değiştirebilir.',
    invalidRole: 'Geçersiz rol seçimi. Sadece editor veya viewer seçilebilir.',
    collaboratorNotFound: 'Katılımcı bu panoda bulunamadı.',
    roleUpdated: 'Katılımcı yetkisi güncellendi.',
    roleUpdateError: 'Katılımcı yetkisi güncellenirken bir hata oluştu.',
    editForbidden: 'Bu panoyu düzenleme yetkiniz yok (Sadece Görüntüleme).',
    deleteForbidden: 'Bu panoyu silme yetkiniz yok.',
    collaboratorRemoved: 'Katılımcı panodan çıkarıldı.',
    collaboratorRemoveError: 'Katılımcı çıkarılırken hata oluştu.',
    boardFetchError: 'Pano bilgisi alınamadı.',
    boardSaveError: 'Pano kaydedilirken bir hata oluştu.',
    deleteLoginRequired: 'Bu panoyu silmek için giriş yapmalısınız.',
    leftBoard: 'Panodan ayrıldınız.',
    boardDeleted: 'Pano başarıyla silindi.',
    boardDeleteError: 'Pano silinirken bir hata oluştu.',
    boardNotFound: 'Pano bulunamadı.',
    boardDuplicateError: 'Pano kopyalanırken bir hata oluştu.',
    boardCopySuffix: 'Kopya',
    untitledBoard: 'İsimsiz Pano',
  },
  en: {
    registerFieldsRequired: 'Please fill in username, email, and password.',
    usernameTooShort: 'Username must be at least 3 characters long.',
    invalidEmail: 'Please enter a valid email address.',
    passwordTooShort: 'Password must be at least 6 characters long.',
    userAlreadyExists: 'This username or email address is already in use.',
    starterBoardTitle: (name) => `${name} - My First Whiteboard`,
    registerServerError: 'A server error occurred during registration.',
    loginFieldsRequired: 'Please enter your username/email and password.',
    invalidCredentials: 'Invalid username/email or password.',
    alreadyLoggedIn:
      'This account is currently signed in on another device or tab. Only one active session is allowed at a time.',
    sessionKicked: 'This session was ended because your account was signed in from another device or tab.',
    loginServerError: 'An error occurred during sign in.',
    loggedOut: 'Signed out.',
    noSession: 'Session not found.',
    invalidSession: 'Session is invalid or expired.',
    sessionKickedMe: 'Your session was ended because your account was signed in from another device or tab.',
    boardsLoadError: 'An error occurred while loading boards.',
    boardCreateError: 'An error occurred while creating the board.',
    joinCodeRequired: 'Please enter a valid invite code or Board ID.',
    joinBoardNotFound: 'No board was found for this invite code.',
    joinBoardError: 'An error occurred while joining the board.',
    inviteIdentifierRequired: 'Please enter the username or email of the person to invite.',
    inviteUserNotFound: (target) => `No registered user found with username or email "${target}".`,
    inviteLoginRequired: 'You must sign in to send invites.',
    inviteForbidden: 'You do not have permission to invite users to this board.',
    inviteAlreadyOwner: 'This user is already the owner of this board.',
    inviteAlreadyMember: (name) => `${name} is already invited to this board.`,
    inviteSuccess: (name) => `${name} was invited to the board!`,
    inviteError: 'An error occurred while sending the invite.',
    authRequired: 'You must sign in to perform this action.',
    onlyOwnerCanRemove: 'Only the board owner can remove collaborators.',
    onlyOwnerCanChangeRole: 'Only the board owner can change collaborator roles.',
    invalidRole: 'Invalid role. Only editor or viewer is allowed.',
    collaboratorNotFound: 'Collaborator was not found on this board.',
    roleUpdated: 'Collaborator role updated.',
    roleUpdateError: 'An error occurred while updating collaborator role.',
    editForbidden: 'You do not have permission to edit this board (View Only).',
    deleteForbidden: 'You do not have permission to delete this board.',
    collaboratorRemoved: 'Collaborator removed from board.',
    collaboratorRemoveError: 'An error occurred while removing collaborator.',
    boardFetchError: 'Could not load board details.',
    boardSaveError: 'An error occurred while saving the board.',
    deleteLoginRequired: 'You must sign in to delete this board.',
    leftBoard: 'You left the board.',
    boardDeleted: 'Board deleted successfully.',
    boardDeleteError: 'An error occurred while deleting the board.',
    boardNotFound: 'Board not found.',
    boardDuplicateError: 'An error occurred while duplicating the board.',
    boardCopySuffix: 'Copy',
    untitledBoard: 'Untitled Board',
  },
};

function loadActiveSessionsFromDb() {
  db.getUsers().forEach((u) => {
    if (u.id && u.activeSessionId) {
      activeUserSessions.set(u.id, u.activeSessionId);
    }
  });
}

loadActiveSessionsFromDb();
db.connectMongoDB().then((res) => {
  if (res && res.ok) {
    loadActiveSessionsFromDb();
  }
});

const AVATAR_COLORS = [
  '#2563eb', '#dc2626', '#d97706', '#059669', '#7c3aed', '#db2777', '#0891b2', '#4f46e5',
];
function pickColorForUser(str = '') {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

const io = new Server(server, {
  maxHttpBufferSize: 10 * 1024 * 1024,
  cors: {
    origin: FRONTEND_URL,
    methods: ['GET', 'POST'],
  },
});

function broadcastRoomUsers(boardId) {
  if (!boardId) return;
  const usersInRoom = [];
  const seenUsers = new Set();

  socketPresence.forEach((info, sId) => {
    if (info.boardId === boardId) {
      const key = info.userId || sId;
      if (!seenUsers.has(key)) {
        seenUsers.add(key);
        usersInRoom.push({
          socketId: sId,
          userId: info.userId || null,
          username: info.username || 'Misafir',
          color: info.color || '#2563eb',
        });
      }
    }
  });

  io.to(boardId).emit('room-users', usersInRoom);
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, originalHash] = storedHash.split(':');
  const hashBuffer = crypto.scryptSync(password, salt, 64);
  const originalBuffer = Buffer.from(originalHash, 'hex');
  if (hashBuffer.length !== originalBuffer.length) return false;
  return crypto.timingSafeEqual(hashBuffer, originalBuffer);
}

function signToken(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(
    JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30 })
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${signature}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, signature] = parts;
  const expectedSig = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${body}`)
    .digest('base64url');
  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
    if (payload.id && payload.sessionId) {
      const currentActiveSession = activeUserSessions.get(payload.id);
      if (currentActiveSession && currentActiveSession !== payload.sessionId) {
        return { kicked: true, id: payload.id };
      }
    }
    return payload;
  } catch {
    return null;
  }
}

function getAuthUser(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7);
  const verified = verifyToken(token);
  if (!verified || verified.kicked) return null;
  return verified;
}

function getUserBoardRole(board, userId) {
  if (!board) return 'owner';
  if (!board.ownerId) return 'owner';
  if (userId && board.ownerId === userId) return 'owner';
  if (userId && Array.isArray(board.collaboratorsDetails)) {
    const collab = board.collaboratorsDetails.find((c) => c.userId === userId);
    if (collab) {
      return collab.role === 'viewer' ? 'viewer' : 'editor';
    }
  }
  return 'viewer';
}

function canEditBoard(board, userId) {
  const role = getUserBoardRole(board, userId);
  return role === 'owner' || role === 'editor';
}

function getSocketUserId(socket) {
  return socketPresence.get(socket.id)?.userId || null;
}

app.use(
  cors({
    origin: FRONTEND_URL,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  })
);
app.use(express.json({ limit: '10mb' }));

app.post('/api/auth/register', (req, res) => {
  const m = API_MESSAGES[getReqLang(req)];
  try {
    const { username, email, password } = req.body || {};

    if (!username || !email || !password) {
      return res.status(400).json({ message: m.registerFieldsRequired });
    }

    const cleanUsername = String(username).trim();
    const cleanEmail = String(email).trim().toLowerCase();

    if (cleanUsername.length < 3) {
      return res.status(400).json({ message: m.usernameTooShort });
    }
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      return res.status(400).json({ message: m.invalidEmail });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: m.passwordTooShort });
    }

    if (db.findUserByIdentifier(cleanEmail) || db.findUserByIdentifier(cleanUsername)) {
      return res.status(409).json({ message: m.userAlreadyExists });
    }

    const hashedPassword = hashPassword(String(password));
    const sessionId = crypto.randomUUID();

    const newUser = db.createUser({
      username: cleanUsername,
      email: cleanEmail,
      passwordHash: hashedPassword,
      activeSessionId: sessionId,
    });

    const userSummary = {
      id: newUser.id,
      username: newUser.username,
      email: newUser.email,
    };

    activeUserSessions.set(userSummary.id, sessionId);

    const starterBoard = db.createBoard({
      title: m.starterBoardTitle(userSummary.username),
      ownerUser: userSummary,
    });

    const token = signToken({ ...userSummary, sessionId });
    return res.status(201).json({
      user: userSummary,
      token,
      initialBoard: starterBoard,
    });
  } catch (error) {
    console.error('Register hatası:', error);
    return res.status(500).json({ message: m.registerServerError });
  }
});

app.post('/api/auth/login', (req, res) => {
  const m = API_MESSAGES[getReqLang(req)];
  try {
    const { identifier, password, forceLogin } = req.body || {};
    if (!identifier || !password) {
      return res.status(400).json({ message: m.loginFieldsRequired });
    }

    const dbUser = db.findUserByIdentifier(identifier);
    if (!dbUser || !verifyPassword(String(password), dbUser.password)) {
      return res.status(401).json({ message: m.invalidCredentials });
    }

    const foundUser = {
      id: dbUser.id,
      username: dbUser.username,
      email: dbUser.email,
    };

    const existingSocketId = activeUserSockets.get(foundUser.id);
    const isSocketCurrentlyConnected = existingSocketId && io.sockets.sockets.has(existingSocketId);
    const hasActiveSession = activeUserSessions.has(foundUser.id) && isSocketCurrentlyConnected;

    if (hasActiveSession && !forceLogin) {
      return res.status(409).json({
        code: 'ALREADY_LOGGED_IN',
        message: m.alreadyLoggedIn,
      });
    }

    if (existingSocketId && io.sockets.sockets.has(existingSocketId)) {
      io.to(existingSocketId).emit('session-kicked', {
        code: 'SESSION_KICKED',
        message: m.sessionKicked,
      });
      activeUserSockets.delete(foundUser.id);
    }

    const newSessionId = crypto.randomUUID();
    activeUserSessions.set(foundUser.id, newSessionId);
    db.updateUserSession(foundUser.id, newSessionId);

    const token = signToken({ ...foundUser, sessionId: newSessionId });
    return res.json({ user: foundUser, token });
  } catch (error) {
    console.error('Login hatası:', error);
    return res.status(500).json({ message: m.loginServerError });
  }
});

app.post('/api/auth/logout', (req, res) => {
  const m = API_MESSAGES[getReqLang(req)];
  const user = getAuthUser(req);
  if (user && user.id) {
    activeUserSessions.delete(user.id);
    activeUserSockets.delete(user.id);
    db.updateUserSession(user.id, null);
  }
  return res.json({ message: m.loggedOut });
});

app.get('/api/auth/me', (req, res) => {
  const m = API_MESSAGES[getReqLang(req)];
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: m.noSession });
  }
  const verified = verifyToken(authHeader.slice(7));
  if (!verified) {
    return res.status(401).json({ message: m.invalidSession });
  }
  if (verified.kicked) {
    return res.status(401).json({
      code: 'SESSION_KICKED',
      message: m.sessionKickedMe,
    });
  }
  return res.json({
    user: {
      id: verified.id,
      username: verified.username,
      email: verified.email,
    },
  });
});

app.get('/api/users/search', (req, res) => {
  try {
    const authUser = getAuthUser(req);
    const q = String(req.query.q || '');
    const users = db.searchUsers(q, authUser ? authUser.id : null);
    return res.json({ users });
  } catch {
    return res.json({ users: [] });
  }
});

app.get('/api/boards', (req, res) => {
  const m = API_MESSAGES[getReqLang(req)];
  try {
    const authUser = getAuthUser(req);
    const userId = authUser ? authUser.id : null;

    const allBoards = db.getAllBoards();
    const filtered = userId
      ? allBoards.filter(
          (b) =>
            b.ownerId === userId ||
            (Array.isArray(b.collaboratorsDetails) &&
              b.collaboratorsDetails.some((c) => c.userId === userId))
        )
      : allBoards.filter((b) => !b.ownerId);

    const summaryList = filtered
      .sort((a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime())
      .map((b) => ({
        boardId: b.boardId,
        title: b.title || m.untitledBoard,
        ownerId: b.ownerId,
        ownerName: b.ownerName || 'Kullanıcı',
        isOwner: userId ? b.ownerId === userId : true,
        role: getUserBoardRole(b, userId),
        collaborators: Array.isArray(b.collaboratorsDetails) ? b.collaboratorsDetails : [],
        background: b.background || { type: 'grid', bgColor: '#f8fafc', patternColor: '#cbd5e1' },
        elementCount: Array.isArray(b.elements) ? b.elements.filter((el) => el.type !== 'eraser').length : 0,
        createdAt: b.createdAt,
        updatedAt: b.updatedAt,
      }));

    return res.json({ boards: summaryList });
  } catch (error) {
    console.error('Panoları listeleme hatası:', error);
    return res.status(500).json({ message: m.boardsLoadError });
  }
});

app.post('/api/boards', (req, res) => {
  const m = API_MESSAGES[getReqLang(req)];
  try {
    const authUser = getAuthUser(req);
    const { title, background, elements } = req.body || {};

    const newBoard = db.createBoard({
      title,
      ownerUser: authUser,
      background,
      elements,
    });

    return res.status(201).json({ board: newBoard });
  } catch (error) {
    console.error('Pano oluşturma hatası:', error);
    return res.status(500).json({ message: m.boardCreateError });
  }
});

app.post('/api/boards/:boardId/duplicate', (req, res) => {
  const m = API_MESSAGES[getReqLang(req)];
  try {
    const authUser = getAuthUser(req);
    const { boardId } = req.params;
    const source = db.getBoardById(boardId);
    if (!source) {
      return res.status(404).json({ message: m.boardNotFound });
    }

    if (source.ownerId) {
      if (!authUser) {
        return res.status(401).json({ message: m.authRequired });
      }
      const isMember =
        source.ownerId === authUser.id ||
        (Array.isArray(source.collaboratorsDetails) &&
          source.collaboratorsDetails.some((c) => c.userId === authUser.id));
      if (!isMember) {
        return res.status(403).json({ message: m.editForbidden });
      }
    }

    const groupIdMap = new Map();
    const clonedElements = (Array.isArray(source.elements) ? source.elements : []).map((el) => {
      let nextGroupId;
      if (el.groupId) {
        if (!groupIdMap.has(el.groupId)) {
          groupIdMap.set(el.groupId, crypto.randomUUID());
        }
        nextGroupId = groupIdMap.get(el.groupId);
      }
      return {
        ...el,
        points: Array.isArray(el.points) ? [...el.points] : undefined,
        id: crypto.randomUUID(),
        groupId: nextGroupId,
      };
    });

    const baseTitle = (source.title || m.untitledBoard).trim();
    const duplicated = db.createBoard({
      title: `${baseTitle} (${m.boardCopySuffix})`.slice(0, 120),
      ownerUser: authUser,
      background: source.background ? { ...source.background } : undefined,
      elements: clonedElements,
    });
    db.saveDbNow();

    return res.status(201).json({ board: duplicated });
  } catch (error) {
    console.error('Pano kopyalama hatası:', error);
    return res.status(500).json({ message: m.boardDuplicateError });
  }
});

app.post('/api/boards/join-by-code', (req, res) => {
  const m = API_MESSAGES[getReqLang(req)];
  try {
    const authUser = getAuthUser(req);
    const { boardCode } = req.body || {};
    if (!boardCode || !String(boardCode).trim()) {
      return res.status(400).json({ message: m.joinCodeRequired });
    }

    const matchedBoard = db.findBoardByInviteCode(boardCode);
    if (!matchedBoard) {
      return res.status(404).json({ message: m.joinBoardNotFound });
    }

    if (authUser && matchedBoard.ownerId !== authUser.id) {
      if (!Array.isArray(matchedBoard.collaboratorsDetails)) {
        matchedBoard.collaboratorsDetails = [];
      }
      const alreadyCollab = matchedBoard.collaboratorsDetails.some((c) => c.userId === authUser.id);
      if (!alreadyCollab) {
        matchedBoard.collaboratorsDetails.push({
          userId: authUser.id,
          username: authUser.username,
          email: authUser.email,
          role: 'editor',
          addedAt: new Date().toISOString(),
        });
        db.saveBoard(matchedBoard);
        db.saveDbNow();
      }
    }

    return res.json({
      board: matchedBoard,
      userRole: getUserBoardRole(matchedBoard, authUser ? authUser.id : null),
    });
  } catch (error) {
    console.error('Kod ile katılma hatası:', error);
    return res.status(500).json({ message: m.joinBoardError });
  }
});

app.post('/api/boards/:boardId/invite', (req, res) => {
  const m = API_MESSAGES[getReqLang(req)];
  try {
    const authUser = getAuthUser(req);
    const { boardId } = req.params;
    const { identifier, role } = req.body || {};

    if (!identifier || !String(identifier).trim()) {
      return res.status(400).json({ message: m.inviteIdentifierRequired });
    }

    const cleanTarget = String(identifier).trim();
    const targetUser = db.findUserByIdentifier(cleanTarget);

    if (!targetUser) {
      return res.status(404).json({
        message: m.inviteUserNotFound(cleanTarget),
      });
    }

    const board = db.getOrCreateBoard(boardId, authUser);

    if (board.ownerId) {
      if (!authUser) {
        return res.status(401).json({ message: m.inviteLoginRequired });
      }
      if (!canEditBoard(board, authUser.id)) {
        return res.status(403).json({ message: m.inviteForbidden });
      }
    }

    if (board.ownerId === targetUser.id || (authUser && authUser.id === targetUser.id)) {
      return res.status(400).json({ message: m.inviteAlreadyOwner });
    }

    if (!Array.isArray(board.collaboratorsDetails)) {
      board.collaboratorsDetails = [];
    }

    if (board.collaboratorsDetails.some((c) => c.userId === targetUser.id)) {
      return res.status(409).json({ message: m.inviteAlreadyMember(targetUser.username) });
    }

    const normalizedRole = role === 'viewer' ? 'viewer' : 'editor';

    const newCollab = {
      userId: targetUser.id,
      username: targetUser.username,
      email: targetUser.email,
      role: normalizedRole,
      addedAt: new Date().toISOString(),
    };

    board.collaboratorsDetails.push(newCollab);
    db.saveBoard(board);
    db.saveDbNow();

    io.to(board.boardId).emit('collaborators-updated', {
      boardId: board.boardId,
      collaborators: board.collaboratorsDetails,
      ownerId: board.ownerId,
      ownerName: board.ownerName,
    });

    const invitedSocketId = activeUserSockets.get(targetUser.id);
    if (invitedSocketId && io.sockets.sockets.has(invitedSocketId)) {
      io.to(invitedSocketId).emit('board-invited', {
        boardId: board.boardId,
        boardTitle: board.title,
        invitedBy: authUser ? authUser.username : board.ownerName || 'Bir kullanıcı',
      });
    }

    return res.json({
      message: m.inviteSuccess(targetUser.username),
      collaborator: newCollab,
      collaborators: board.collaboratorsDetails,
    });
  } catch (error) {
    console.error('Davet hatası:', error);
    return res.status(500).json({ message: m.inviteError });
  }
});

app.put('/api/boards/:boardId/collaborators/:targetUserId/role', (req, res) => {
  const m = API_MESSAGES[getReqLang(req)];
  try {
    const authUser = getAuthUser(req);
    const { boardId, targetUserId } = req.params;
    const { role } = req.body || {};

    if (role !== 'editor' && role !== 'viewer') {
      return res.status(400).json({ message: m.invalidRole });
    }

    const board = db.getOrCreateBoard(boardId);
    if (board.ownerId) {
      if (!authUser) {
        return res.status(401).json({ message: m.authRequired });
      }
      if (board.ownerId !== authUser.id) {
        return res.status(403).json({ message: m.onlyOwnerCanChangeRole });
      }
    }

    const collab = (board.collaboratorsDetails || []).find((c) => c.userId === targetUserId);
    if (!collab) {
      return res.status(404).json({ message: m.collaboratorNotFound });
    }

    collab.role = role;
    db.saveBoard(board);
    db.saveDbNow();

    io.to(boardId).emit('collaborators-updated', {
      boardId,
      collaborators: board.collaboratorsDetails,
      ownerId: board.ownerId,
      ownerName: board.ownerName,
    });

    const targetSocketId = activeUserSockets.get(targetUserId);
    if (targetSocketId && io.sockets.sockets.has(targetSocketId)) {
      io.to(targetSocketId).emit('role-updated', {
        boardId,
        role,
      });
    }

    return res.json({
      message: m.roleUpdated,
      collaborator: collab,
      collaborators: board.collaboratorsDetails,
    });
  } catch (error) {
    console.error('Rol güncelleme hatası:', error);
    return res.status(500).json({ message: m.roleUpdateError });
  }
});

app.delete('/api/boards/:boardId/collaborators/:targetUserId', (req, res) => {
  const m = API_MESSAGES[getReqLang(req)];
  try {
    const authUser = getAuthUser(req);
    const { boardId, targetUserId } = req.params;
    const board = db.getOrCreateBoard(boardId);

    if (board.ownerId) {
      if (!authUser) {
        return res.status(401).json({ message: m.authRequired });
      }
      if (board.ownerId !== authUser.id && authUser.id !== targetUserId) {
        return res.status(403).json({ message: m.onlyOwnerCanRemove });
      }
    }

    board.collaboratorsDetails = (board.collaboratorsDetails || []).filter(
      (c) => c.userId !== targetUserId
    );
    db.saveBoard(board);
    db.saveDbNow();

    io.to(boardId).emit('collaborators-updated', {
      boardId,
      collaborators: board.collaboratorsDetails,
      ownerId: board.ownerId,
      ownerName: board.ownerName,
    });

    const removedSocketId = activeUserSockets.get(targetUserId);
    if (removedSocketId && io.sockets.sockets.has(removedSocketId)) {
      io.to(removedSocketId).emit('board-deleted', {
        boardId,
        deletedBy: authUser ? authUser.id : null,
      });
    }

    return res.json({
      message: m.collaboratorRemoved,
      collaborators: board.collaboratorsDetails,
    });
  } catch {
    return res.status(500).json({ message: m.collaboratorRemoveError });
  }
});

app.get('/api/boards/:boardId', (req, res) => {
  const m = API_MESSAGES[getReqLang(req)];
  try {
    const authUser = getAuthUser(req);
    const { boardId } = req.params;
    const board = db.getOrCreateBoard(boardId, authUser);
    return res.json({
      board,
      userRole: getUserBoardRole(board, authUser ? authUser.id : null),
    });
  } catch {
    return res.status(500).json({ message: m.boardFetchError });
  }
});

app.put('/api/boards/:boardId', (req, res) => {
  const m = API_MESSAGES[getReqLang(req)];
  try {
    const authUser = getAuthUser(req);
    const { boardId } = req.params;
    const { title, elements, background } = req.body || {};

    const existing = db.getOrCreateBoard(boardId, authUser);
    if (existing.ownerId && !canEditBoard(existing, authUser ? authUser.id : null)) {
      return res.status(403).json({ message: m.editForbidden });
    }

    existing.title = title !== undefined ? String(title).trim() || m.untitledBoard : existing.title;
    if (Array.isArray(elements)) existing.elements = elements;
    if (background !== undefined) existing.background = background;
    if (!existing.ownerId && authUser) existing.ownerId = authUser.id;
    if ((existing.ownerName === 'Misafir' || existing.ownerName === 'Guest') && authUser) {
      existing.ownerName = authUser.username;
    }

    db.saveBoard(existing);
    db.saveDbNow();

    if (title !== undefined || background !== undefined) {
      io.to(boardId).emit('board-meta-updated', {
        title: existing.title,
        background: existing.background,
      });
    }

    return res.json({ board: existing });
  } catch (error) {
    console.error('Pano kaydetme hatası:', error);
    return res.status(500).json({ message: m.boardSaveError });
  }
});

app.delete('/api/boards/:boardId', (req, res) => {
  const m = API_MESSAGES[getReqLang(req)];
  try {
    const authUser = getAuthUser(req);
    const { boardId } = req.params;
    const existing = db.getBoardById(boardId);

    if (existing && existing.ownerId && !authUser) {
      return res.status(401).json({ message: m.deleteLoginRequired });
    }

    if (authUser && existing && existing.ownerId && existing.ownerId !== authUser.id) {
      const isCollab = (existing.collaboratorsDetails || []).some((c) => c.userId === authUser.id);
      if (!isCollab) {
        return res.status(403).json({ message: m.deleteForbidden });
      }
      existing.collaboratorsDetails = (existing.collaboratorsDetails || []).filter(
        (c) => c.userId !== authUser.id
      );
      db.saveBoard(existing);
      db.saveDbNow();
      io.to(boardId).emit('collaborators-updated', {
        boardId,
        collaborators: existing.collaboratorsDetails,
        ownerId: existing.ownerId,
        ownerName: existing.ownerName,
      });
      return res.json({ message: m.leftBoard, boardId });
    }

    db.deleteBoard(boardId);
    io.to(boardId).emit('board-deleted', {
      boardId,
      deletedBy: authUser ? authUser.id : null,
    });

    return res.json({ message: m.boardDeleted, boardId });
  } catch {
    return res.status(500).json({ message: m.boardDeleteError });
  }
});

io.on('connection', (socket) => {
  socket.on('authenticate-socket', ({ token, boardId }) => {
    if (!token) {
      const current = socketPresence.get(socket.id) || {};
      if (current.userId && activeUserSockets.get(current.userId) === socket.id) {
        activeUserSockets.delete(current.userId);
      }
      const targetBoard = boardId || current.boardId;
      socketPresence.set(socket.id, {
        ...current,
        userId: null,
        username: 'Misafir',
        boardId: targetBoard,
        color: pickColorForUser(socket.id),
      });
      if (targetBoard) {
        broadcastRoomUsers(targetBoard);
        const board = db.getBoardById(targetBoard);
        if (board) {
          socket.emit('role-updated', {
            boardId: targetBoard,
            role: getUserBoardRole(board, null),
          });
        }
      }
      return;
    }

    const verified = verifyToken(token);
    if (!verified || verified.kicked) {
      socket.emit('session-kicked', {
        code: 'SESSION_KICKED',
        message: 'Hesabınıza başka bir cihaz veya sekmeden giriş yapıldığı için oturumunuz sonlandırıldı.',
      });
      return;
    }

    const prevSocketId = activeUserSockets.get(verified.id);
    if (prevSocketId && prevSocketId !== socket.id && io.sockets.sockets.has(prevSocketId)) {
      io.to(prevSocketId).emit('session-kicked', {
        code: 'SESSION_KICKED',
        message: 'Bu hesaba başka bir pencere veya cihazdan bağlanıldığı için oturumunuz sonlandırıldı.',
      });
    }

    activeUserSockets.set(verified.id, socket.id);
    const current = socketPresence.get(socket.id) || {};
    const targetBoard = boardId || current.boardId;

    socketPresence.set(socket.id, {
      ...current,
      userId: verified.id,
      username: verified.username,
      sessionId: verified.sessionId,
      boardId: targetBoard,
      color: pickColorForUser(verified.username),
    });

    if (targetBoard) {
      broadcastRoomUsers(targetBoard);
      const board = db.getBoardById(targetBoard);
      if (board) {
        socket.emit('role-updated', {
          boardId: targetBoard,
          role: getUserBoardRole(board, verified.id),
        });
      }
    }
  });

  socket.on('join-board', (payload) => {
    const boardId = typeof payload === 'string' ? payload : payload?.boardId;
    const token = typeof payload === 'object' ? payload?.token : null;
    if (!boardId) return;

    const prevInfo = socketPresence.get(socket.id);
    const oldBoardId = prevInfo?.boardId;

    socket.rooms.forEach((room) => {
      if (room !== socket.id && room !== boardId) {
        socket.leave(room);
      }
    });

    socket.join(boardId);

    let userInfo = prevInfo || {
      userId: null,
      username: 'Misafir',
      color: pickColorForUser(socket.id),
    };

    if (token) {
      const verified = verifyToken(token);
      if (verified && !verified.kicked) {
        const prevSocketId = activeUserSockets.get(verified.id);
        if (prevSocketId && prevSocketId !== socket.id && io.sockets.sockets.has(prevSocketId)) {
          io.to(prevSocketId).emit('session-kicked', {
            code: 'SESSION_KICKED',
            message: 'Bu hesaba başka bir pencere veya cihazdan bağlanıldığı için oturumunuz sonlandırıldı.',
          });
        }
        activeUserSockets.set(verified.id, socket.id);
        userInfo = {
          userId: verified.id,
          username: verified.username,
          sessionId: verified.sessionId,
          color: pickColorForUser(verified.username),
        };
      } else if (verified && verified.kicked) {
        socket.emit('session-kicked', {
          code: 'SESSION_KICKED',
          message: 'Hesabınıza başka bir cihaz veya sekmeden giriş yapıldığı için oturumunuz sonlandırıldı.',
        });
      }
    }

    socketPresence.set(socket.id, {
      ...userInfo,
      boardId,
      viewport: oldBoardId === boardId ? prevInfo?.viewport : undefined,
    });

    if (oldBoardId && oldBoardId !== boardId) {
      broadcastRoomUsers(oldBoardId);
      io.to(oldBoardId).emit('user-disconnected', socket.id);
    }
    broadcastRoomUsers(boardId);

    const board = db.getOrCreateBoard(boardId);
    socket.emit('load-board', {
      elements: board.elements || [],
      comments: board.comments || [],
      chatMessages: board.chatMessages || [],
      title: board.title || 'Proje Çalışma Tahtası',
      background: board.background || { type: 'grid', bgColor: '#f8fafc', patternColor: '#cbd5e1' },
      collaborators: board.collaboratorsDetails || [],
      ownerId: board.ownerId,
      ownerName: board.ownerName,
      userRole: getUserBoardRole(board, userInfo.userId),
    });
  });

  socket.on('element-added', ({ boardId, element }) => {
    if (!boardId || !element) return;
    const board = db.getOrCreateBoard(boardId);
    if (!canEditBoard(board, getSocketUserId(socket))) {
      socket.emit('permission-denied', { code: 'VIEW_ONLY', boardId });
      return;
    }
    socket.to(boardId).emit('element-added', element);

    if (!board.elements.some((el) => el.id === element.id)) {
      board.elements.push(element);
      db.saveBoard(board);
    }
  });

  socket.on('element-updated', ({ boardId, element }) => {
    if (!boardId || !element) return;
    const board = db.getOrCreateBoard(boardId);
    if (!canEditBoard(board, getSocketUserId(socket))) {
      socket.emit('permission-denied', { code: 'VIEW_ONLY', boardId });
      return;
    }
    socket.to(boardId).emit('element-updated', element);

    board.elements = board.elements.map((el) => (el.id === element.id ? element : el));
    db.saveBoard(board);
  });

  socket.on('delete-element', ({ boardId, elementId }) => {
    if (!boardId || !elementId) return;
    const board = db.getOrCreateBoard(boardId);
    if (!canEditBoard(board, getSocketUserId(socket))) {
      socket.emit('permission-denied', { code: 'VIEW_ONLY', boardId });
      return;
    }
    socket.to(boardId).emit('delete-element', elementId);

    board.elements = board.elements.filter((el) => el.id !== elementId);
    db.saveBoard(board);
  });

  socket.on('sync-board', ({ boardId, elements }) => {
    if (!boardId) return;
    const board = db.getOrCreateBoard(boardId);
    if (!canEditBoard(board, getSocketUserId(socket))) {
      socket.emit('permission-denied', { code: 'VIEW_ONLY', boardId });
      return;
    }
    socket.to(boardId).emit('sync-board', elements);

    board.elements = Array.isArray(elements) ? elements : [];
    db.saveBoard(board);
  });

  socket.on('board-meta-updated', ({ boardId, title, background }) => {
    if (!boardId) return;
    const board = db.getOrCreateBoard(boardId);
    if (!canEditBoard(board, getSocketUserId(socket))) {
      socket.emit('permission-denied', { code: 'VIEW_ONLY', boardId });
      return;
    }

    const sanitizedMeta = {};
    if (typeof title === 'string') {
      const trimmedTitle = title.trim().slice(0, 120);
      if (trimmedTitle) {
        board.title = trimmedTitle;
        sanitizedMeta.title = trimmedTitle;
      }
    }
    if (background && typeof background === 'object') {
      const allowedTypes = new Set(['plain', 'grid', 'dots', 'lines']);
      const nextBg = {
        ...(board.background || { type: 'grid', bgColor: '#f8fafc', patternColor: '#cbd5e1' }),
      };
      if (typeof background.type === 'string' && allowedTypes.has(background.type)) {
        nextBg.type = background.type;
      }
      if (typeof background.bgColor === 'string' && background.bgColor.trim()) {
        nextBg.bgColor = background.bgColor.trim().slice(0, 32);
      }
      if (typeof background.patternColor === 'string' && background.patternColor.trim()) {
        nextBg.patternColor = background.patternColor.trim().slice(0, 32);
      }
      board.background = nextBg;
      sanitizedMeta.background = nextBg;
    }

    if (Object.keys(sanitizedMeta).length === 0) return;
    socket.to(boardId).emit('board-meta-updated', sanitizedMeta);
    db.saveBoard(board);
  });

  socket.on('cursor-move', ({ boardId, cursorData }) => {
    if (!boardId || !cursorData || typeof cursorData !== 'object') return;
    const x = Number(cursorData.x);
    const y = Number(cursorData.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    socket.to(boardId).emit('cursor-move', {
      socketId: socket.id,
      x,
      y,
      color: typeof cursorData.color === 'string' ? cursorData.color.slice(0, 32) : '#2563eb',
      username: typeof cursorData.username === 'string' ? cursorData.username.slice(0, 60) : undefined,
    });
  });

  socket.on('laser-pointer', ({ boardId, strokeId, color, points }) => {
    if (!boardId || !strokeId || !Array.isArray(points) || points.length === 0) return;
    socket.to(boardId).emit('laser-pointer', {
      socketId: socket.id,
      strokeId: String(strokeId),
      color: typeof color === 'string' ? color : '#ef4444',
      points: points.slice(0, 60),
    });
  });

  socket.on('viewport-update', ({ boardId, viewport }) => {
    if (!boardId || !viewport || typeof viewport !== 'object') return;
    const current = socketPresence.get(socket.id);
    if (current) {
      current.viewport = {
        x: Number(viewport.x) || 0,
        y: Number(viewport.y) || 0,
        scale: Number(viewport.scale) || 1,
        centerX: Number(viewport.centerX) || 0,
        centerY: Number(viewport.centerY) || 0,
      };
    }
    socket.to(boardId).emit('viewport-update', {
      socketId: socket.id,
      viewport: current ? current.viewport : viewport,
    });
  });

  socket.on('request-viewport', ({ targetSocketId }) => {
    if (!targetSocketId) return;
    const requesterInfo = socketPresence.get(socket.id);
    const targetInfo = socketPresence.get(targetSocketId);
    if (
      targetInfo &&
      targetInfo.viewport &&
      requesterInfo?.boardId &&
      targetInfo.boardId === requesterInfo.boardId
    ) {
      socket.emit('viewport-update', {
        socketId: targetSocketId,
        viewport: targetInfo.viewport,
      });
    }
  });

  socket.on('clear-board', (boardId) => {
    if (!boardId) return;
    const board = db.getOrCreateBoard(boardId);
    if (!canEditBoard(board, getSocketUserId(socket))) {
      socket.emit('permission-denied', { code: 'VIEW_ONLY', boardId });
      return;
    }
    socket.to(boardId).emit('clear-board');

    board.elements = [];
    db.saveBoard(board);
  });

  socket.on('comment-added', ({ boardId, comment }) => {
    if (!boardId || !comment || typeof comment.text !== 'string' || !comment.text.trim()) return;
    const board = db.getOrCreateBoard(boardId);
    const presence = socketPresence.get(socket.id) || {};
    const cleanComment = {
      id: String(comment.id || crypto.randomUUID()),
      x: Number(comment.x) || 0,
      y: Number(comment.y) || 0,
      authorId: presence.userId || comment.authorId || null,
      authorName: comment.authorName || presence.username || 'Misafir',
      authorColor: comment.authorColor || presence.color || '#0d9488',
      text: comment.text.trim().slice(0, 1000),
      resolved: false,
      createdAt: comment.createdAt || new Date().toISOString(),
      replies: Array.isArray(comment.replies) ? comment.replies : [],
    };
    if (!board.comments.some((c) => c.id === cleanComment.id)) {
      board.comments.push(cleanComment);
      db.saveBoard(board);
    }
    socket.to(boardId).emit('comment-added', cleanComment);
  });

  socket.on('comment-replied', ({ boardId, commentId, reply }) => {
    if (!boardId || !commentId || !reply || typeof reply.text !== 'string' || !reply.text.trim()) return;
    const board = db.getOrCreateBoard(boardId);
    const target = board.comments.find((c) => c.id === commentId);
    if (!target) return;
    const presence = socketPresence.get(socket.id) || {};
    const cleanReply = {
      id: String(reply.id || crypto.randomUUID()),
      authorId: presence.userId || reply.authorId || null,
      authorName: reply.authorName || presence.username || 'Misafir',
      authorColor: reply.authorColor || presence.color || '#0d9488',
      text: reply.text.trim().slice(0, 1000),
      createdAt: reply.createdAt || new Date().toISOString(),
    };
    if (!Array.isArray(target.replies)) target.replies = [];
    if (!target.replies.some((r) => r.id === cleanReply.id)) {
      target.replies.push(cleanReply);
      db.saveBoard(board);
    }
    socket.to(boardId).emit('comment-replied', { commentId, reply: cleanReply });
  });

  socket.on('comment-resolved', ({ boardId, commentId, resolved }) => {
    if (!boardId || !commentId) return;
    const board = db.getOrCreateBoard(boardId);
    const target = board.comments.find((c) => c.id === commentId);
    if (!target) return;
    const uid = getSocketUserId(socket);
    if (!canEditBoard(board, uid) && (!uid || target.authorId !== uid)) {
      return;
    }
    target.resolved = Boolean(resolved);
    db.saveBoard(board);
    socket.to(boardId).emit('comment-resolved', { commentId, resolved: target.resolved });
  });

  socket.on('comment-deleted', ({ boardId, commentId }) => {
    if (!boardId || !commentId) return;
    const board = db.getOrCreateBoard(boardId);
    const target = board.comments.find((c) => c.id === commentId);
    if (!target) return;
    const uid = getSocketUserId(socket);
    if (!canEditBoard(board, uid) && (!uid || target.authorId !== uid)) {
      return;
    }
    board.comments = board.comments.filter((c) => c.id !== commentId);
    db.saveBoard(board);
    socket.to(boardId).emit('comment-deleted', { commentId });
  });

  socket.on('chat-message', ({ boardId, message }) => {
    if (!boardId || !message || typeof message.text !== 'string' || !message.text.trim()) return;
    const board = db.getOrCreateBoard(boardId);
    const presence = socketPresence.get(socket.id) || {};
    const cleanMessage = {
      id: String(message.id || crypto.randomUUID()),
      authorId: presence.userId || message.authorId || null,
      authorName: message.authorName || presence.username || 'Misafir',
      authorColor: message.authorColor || presence.color || '#0d9488',
      text: message.text.trim().slice(0, 1000),
      createdAt: message.createdAt || new Date().toISOString(),
    };
    if (!board.chatMessages.some((m) => m.id === cleanMessage.id)) {
      board.chatMessages.push(cleanMessage);
      if (board.chatMessages.length > 200) {
        board.chatMessages = board.chatMessages.slice(-200);
      }
      db.saveBoard(board);
    }
    socket.to(boardId).emit('chat-message', cleanMessage);
  });

  socket.on('disconnect', () => {
    const info = socketPresence.get(socket.id);
    if (info) {
      if (info.userId && activeUserSockets.get(info.userId) === socket.id) {
        activeUserSockets.delete(info.userId);
      }
      const bId = info.boardId;
      socketPresence.delete(socket.id);
      if (bId) {
        broadcastRoomUsers(bId);
        io.to(bId).emit('user-disconnected', socket.id);
      }
    }
  });
});

process.on('SIGINT', async () => {
  await db.closeDB();
  process.exit(0);
});
process.on('SIGTERM', async () => {
  await db.closeDB();
  process.exit(0);
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    database: db.isMongoConnected() ? 'mongodb' : 'local',
    usersCount: db.getUsers().length,
    boardsCount: db.getAllBoards().length,
    activeConnections: io.engine.clientsCount,
    uptimeSeconds: Math.floor(process.uptime()),
  });
});

app.get('/', (req, res) => {
  res.send('Atelier Board API Çalışıyor...');
});

server.listen(PORT, () => {
  console.log(`Sunucu ${PORT} portunda çalışıyor...`);
});
