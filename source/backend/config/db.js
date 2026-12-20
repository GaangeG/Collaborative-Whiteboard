const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const dns = require('dns');
const mongoose = require('mongoose');
const UserModel = require('../models/User');
const BoardModel = require('../models/Board');

try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch {}

const DATA_DIR = path.join(__dirname, '..', 'data');
const DATA_FILE = path.join(DATA_DIR, 'db.json');

const DEFAULT_BACKGROUND = {
  type: 'grid',
  bgColor: '#f8fafc',
  patternColor: '#cbd5e1',
};

const store = {
  users: [],
  boards: {},
};

let saveTimer = null;
const mongoBoardTimers = new Map();

function isMongoConnected() {
  return mongoose.connection.readyState === 1;
}

function sanitizeMongoUri(rawUri) {
  const trimmed = String(rawUri || '').trim();
  const protoMatch = trimmed.match(/^(mongodb(?:\+srv)?:\/\/)/i);
  if (!protoMatch) return trimmed;

  const proto = protoMatch[1];
  const rest = trimmed.slice(proto.length);
  const lastAtIndex = rest.lastIndexOf('@');

  let authPart = '';
  let hostAndPath = rest;

  if (lastAtIndex !== -1) {
    const rawAuth = rest.slice(0, lastAtIndex);
    hostAndPath = rest.slice(lastAtIndex + 1);
    const firstColon = rawAuth.indexOf(':');
    if (firstColon !== -1) {
      const user = rawAuth.slice(0, firstColon);
      const rawPass = rawAuth.slice(firstColon + 1);
      let safePass = rawPass;
      try {
        if (decodeURIComponent(rawPass) === rawPass) {
          safePass = encodeURIComponent(rawPass);
        }
      } catch {
        safePass = encodeURIComponent(rawPass);
      }
      authPart = `${encodeURIComponent(decodeURIComponent(user))}:${safePass}@`;
    } else {
      authPart = `${rawAuth}@`;
    }
  }

  const slashIndex = hostAndPath.indexOf('/');
  if (slashIndex === -1) {
    hostAndPath = `${hostAndPath}/whiteboard_db?retryWrites=true&w=majority`;
  } else {
    const afterSlash = hostAndPath.slice(slashIndex + 1);
    if (!afterSlash || afterSlash.startsWith('?')) {
      hostAndPath = `${hostAndPath.slice(0, slashIndex)}/whiteboard_db${afterSlash}`;
    }
  }

  return `${proto}${authPart}${hostAndPath}`;
}

function translateMongoError(msg = '') {
  const lower = String(msg).toLowerCase();
  if (lower.includes('bad auth') || lower.includes('authentication failed')) {
    return 'MongoDB şifresi veya kullanıcı adı hatalı! backend/.env dosyasındaki şifreyi MongoDB Atlas -> Database Access kısmından kontrol edin.';
  }
  if (
    lower.includes('whitelist') ||
    lower.includes('could not connect to any servers') ||
    lower.includes('timed out') ||
    lower.includes('ssl')
  ) {
    return 'MongoDB Atlas sunucusuna erişilemedi! MongoDB Atlas -> Network Access menüsünden "Allow Access from Anywhere (0.0.0.0/0)" iznini eklediğinizden emin olun.';
  }
  if (lower.includes('enotfound') || lower.includes('querysrv')) {
    return 'Cluster adresi bulunamadı! İnternet bağlantınızı ve backend/.env içindeki cluster adresini kontrol edin.';
  }
  return msg;
}

function initDB() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        store.users = Array.isArray(parsed.users) ? parsed.users : [];
        store.boards = parsed.boards && typeof parsed.boards === 'object' ? parsed.boards : {};
      }
    } else {
      saveDbNow();
    }
  } catch (err) {
    console.error('Yerel veri yedeği okunamadı, yeni depo başlatılıyor:', err.message);
  }
  return store;
}

async function connectMongoDB() {
  const rawUri = (process.env.MONGO_URI || '').trim();

  if (
    !rawUri ||
    rawUri.includes('<SIFRENIZ>') ||
    rawUri.includes('<db_password>') ||
    rawUri.includes('<password>') ||
    rawUri.includes('<kullanici_adiniz>') ||
    rawUri.includes('<sifreniz>')
  ) {
    const message =
      'MONGO_URI is not configured in backend/.env. Using local JSON fallback (backend/data/db.json).';
    console.log(message);
    return { ok: false, message };
  }

  try {
    const cleanUri = sanitizeMongoUri(rawUri);
    const conn = await mongoose.connect(cleanUri, {
      serverSelectionTimeoutMS: 8000,
    });

    await syncWithMongoDB();

    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
    console.log(`Synced records: ${store.users.length} users, ${Object.keys(store.boards).length} boards`);

    return {
      ok: true,
      host: conn.connection.host,
      dbName: conn.connection.name,
    };
  } catch (error) {
    const friendly = translateMongoError(error.message);
    console.error(`MongoDB connection error: ${friendly}`);
    console.log('Falling back to local storage (backend/data/db.json).');
    return { ok: false, message: friendly };
  }
}

async function syncWithMongoDB() {
  if (!isMongoConnected()) return;

  try {
    const remoteUsers = await UserModel.find({}).lean();
    for (const ru of remoteUsers) {
      const uid = ru.id || String(ru._id);
      const exists = store.users.some(
        (u) => u.id === uid || u.email.toLowerCase() === String(ru.email).toLowerCase()
      );
      if (!exists) {
        store.users.push({
          id: uid,
          username: ru.username,
          email: String(ru.email).toLowerCase(),
          password: ru.password,
          activeSessionId: ru.activeSessionId || null,
          createdAt: ru.createdAt || new Date().toISOString(),
        });
      }
    }

    for (const u of store.users) {
      if (!u.id || !u.email) continue;
      await UserModel.findOneAndUpdate(
        { $or: [{ id: u.id }, { email: u.email.toLowerCase() }] },
        {
          $set: {
            id: u.id,
            username: u.username,
            email: u.email.toLowerCase(),
            password: u.password,
            activeSessionId: u.activeSessionId || null,
            createdAt: u.createdAt || new Date().toISOString(),
          },
        },
        { upsert: true }
      );
    }

    const remoteBoards = await BoardModel.find({}).lean();
    for (const rb of remoteBoards) {
      if (!rb.boardId) continue;
      const localBoard = store.boards[rb.boardId];
      const remoteTime = new Date(rb.updatedAt || 0).getTime();
      const localTime = localBoard ? new Date(localBoard.updatedAt || 0).getTime() : -1;

      if (!localBoard || remoteTime >= localTime) {
        store.boards[rb.boardId] = {
          boardId: rb.boardId,
          title: rb.title || 'İsimsiz Pano',
          ownerId: rb.ownerId || null,
          ownerName: rb.ownerName || 'Kullanıcı',
          collaboratorsDetails: Array.isArray(rb.collaboratorsDetails) ? rb.collaboratorsDetails : [],
          background: rb.background || { ...DEFAULT_BACKGROUND },
          elements: Array.isArray(rb.elements) ? rb.elements : [],
          comments: Array.isArray(rb.comments) ? rb.comments : [],
          chatMessages: Array.isArray(rb.chatMessages) ? rb.chatMessages : [],
          createdAt: rb.createdAt || new Date().toISOString(),
          updatedAt: rb.updatedAt || new Date().toISOString(),
        };
      }
    }

    for (const b of Object.values(store.boards)) {
      if (!b || !b.boardId) continue;
      await BoardModel.findOneAndUpdate(
        { boardId: b.boardId },
        { $set: b },
        { upsert: true }
      );
    }

    saveLocalFileNow();
  } catch (err) {
    console.error('MongoDB senkronizasyon hatası:', err.message);
  }
}

function saveLocalFileNow() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.error('Yerel yedek diske yazılamadı:', err.message);
  }
}

function pushBoardToMongoNow(board) {
  if (!isMongoConnected() || !board || !board.boardId) return Promise.resolve();
  const existingTimer = mongoBoardTimers.get(board.boardId);
  if (existingTimer) {
    clearTimeout(existingTimer);
    mongoBoardTimers.delete(board.boardId);
  }
  return BoardModel.findOneAndUpdate(
    { boardId: board.boardId },
    { $set: board },
    { upsert: true }
  ).catch((err) => {
    console.error('MongoDB pano kayıt uyarısı:', err.message);
  });
}

function schedulePushBoardToMongo(board) {
  if (!isMongoConnected() || !board || !board.boardId) return;
  const existingTimer = mongoBoardTimers.get(board.boardId);
  if (existingTimer) clearTimeout(existingTimer);

  const timer = setTimeout(() => {
    mongoBoardTimers.delete(board.boardId);
    const latest = store.boards[board.boardId];
    if (!latest) return;
    BoardModel.findOneAndUpdate(
      { boardId: latest.boardId },
      { $set: latest },
      { upsert: true }
    ).catch((err) => {
      console.error('MongoDB pano güncelleme uyarısı:', err.message);
    });
  }, 400);

  mongoBoardTimers.set(board.boardId, timer);
}

function saveDbNow() {
  saveLocalFileNow();
  const pendingWrites = [];
  if (isMongoConnected()) {
    for (const [boardId, timer] of mongoBoardTimers.entries()) {
      clearTimeout(timer);
      mongoBoardTimers.delete(boardId);
      const board = store.boards[boardId];
      if (board) pendingWrites.push(pushBoardToMongoNow(board));
    }
  }
  return Promise.all(pendingWrites);
}

function scheduleSaveDb() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveLocalFileNow();
  }, 200);
}

async function closeDB() {
  await saveDbNow();
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect().catch(() => {});
  }
}

function getUsers() {
  return store.users;
}

function findUserById(userId) {
  if (!userId) return null;
  return store.users.find((u) => u.id === userId) || null;
}

function findUserByIdentifier(identifier) {
  if (!identifier) return null;
  const clean = String(identifier).trim().toLowerCase();
  return (
    store.users.find(
      (u) => u.email.toLowerCase() === clean || u.username.toLowerCase() === clean
    ) || null
  );
}

function createUser({ username, email, passwordHash, activeSessionId }) {
  const newUser = {
    id: crypto.randomUUID(),
    username: String(username).trim(),
    email: String(email).trim().toLowerCase(),
    password: passwordHash,
    activeSessionId: activeSessionId || null,
    createdAt: new Date().toISOString(),
  };
  store.users.push(newUser);
  saveLocalFileNow();

  if (isMongoConnected()) {
    UserModel.findOneAndUpdate(
      { id: newUser.id },
      { $set: newUser },
      { upsert: true }
    ).catch((err) => {
      console.error('MongoDB kullanıcı kayıt uyarısı:', err.message);
    });
  }

  return newUser;
}

function updateUserSession(userId, sessionId) {
  const user = findUserById(userId);
  if (user) {
    user.activeSessionId = sessionId || null;
    saveLocalFileNow();

    if (isMongoConnected()) {
      UserModel.findOneAndUpdate(
        { id: user.id },
        { $set: { activeSessionId: user.activeSessionId } }
      ).catch((err) => {
        console.error('MongoDB oturum güncelleme uyarısı:', err.message);
      });
    }
  }
  return user;
}

function searchUsers(query = '', excludeUserId = null) {
  const q = String(query || '').trim().toLowerCase();
  return store.users
    .filter((u) => {
      if (excludeUserId && u.id === excludeUserId) return false;
      if (!q) return true;
      return (
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    })
    .slice(0, 8)
    .map((u) => ({
      id: u.id,
      username: u.username,
      email: u.email,
    }));
}

function getAllBoards() {
  return Object.values(store.boards);
}

function getBoardById(boardId) {
  if (!boardId) return null;
  return store.boards[boardId] || null;
}

function getOrCreateBoard(boardId, ownerUser = null) {
  if (store.boards[boardId]) {
    if (!Array.isArray(store.boards[boardId].collaboratorsDetails)) {
      store.boards[boardId].collaboratorsDetails = [];
    }
    if (!Array.isArray(store.boards[boardId].comments)) {
      store.boards[boardId].comments = [];
    }
    if (!Array.isArray(store.boards[boardId].chatMessages)) {
      store.boards[boardId].chatMessages = [];
    }
    return store.boards[boardId];
  }

  const now = new Date().toISOString();
  const newBoard = {
    boardId,
    title: 'Proje Çalışma Tahtası',
    ownerId: ownerUser ? ownerUser.id : null,
    ownerName: ownerUser ? ownerUser.username : 'Misafir',
    collaboratorsDetails: [],
    background: { ...DEFAULT_BACKGROUND },
    elements: [],
    comments: [],
    chatMessages: [],
    createdAt: now,
    updatedAt: now,
  };

  store.boards[boardId] = newBoard;
  scheduleSaveDb();
  schedulePushBoardToMongo(newBoard);
  return newBoard;
}

function createBoard({ title, ownerUser, background, elements }) {
  const boardId = crypto.randomUUID();
  const now = new Date().toISOString();
  const newBoard = {
    boardId,
    title: (title && String(title).trim()) || 'Yeni Çalışma Tahtası',
    ownerId: ownerUser ? ownerUser.id : null,
    ownerName: ownerUser ? ownerUser.username : 'Misafir',
    collaboratorsDetails: [],
    background: background || { ...DEFAULT_BACKGROUND },
    elements: Array.isArray(elements) ? elements : [],
    comments: [],
    chatMessages: [],
    createdAt: now,
    updatedAt: now,
  };

  store.boards[boardId] = newBoard;
  saveLocalFileNow();
  pushBoardToMongoNow(newBoard);
  return newBoard;
}

function saveBoard(board) {
  if (!board || !board.boardId) return null;
  board.updatedAt = new Date().toISOString();
  store.boards[board.boardId] = board;
  scheduleSaveDb();
  schedulePushBoardToMongo(board);
  return board;
}

function deleteBoard(boardId) {
  if (!boardId || !store.boards[boardId]) return false;
  delete store.boards[boardId];

  const existingTimer = mongoBoardTimers.get(boardId);
  if (existingTimer) {
    clearTimeout(existingTimer);
    mongoBoardTimers.delete(boardId);
  }

  saveLocalFileNow();

  if (isMongoConnected()) {
    BoardModel.deleteOne({ boardId }).catch((err) => {
      console.error('MongoDB pano silme uyarısı:', err.message);
    });
  }

  return true;
}

function findBoardByInviteCode(boardCode) {
  if (!boardCode) return null;
  const cleanCode = String(boardCode).trim().toLowerCase();
  return (
    Object.values(store.boards).find(
      (b) =>
        b.boardId.toLowerCase() === cleanCode ||
        b.boardId.toLowerCase().startsWith(cleanCode)
    ) || null
  );
}

module.exports = {
  DATA_FILE,
  initDB,
  connectMongoDB,
  isMongoConnected,
  closeDB,
  saveDbNow,
  scheduleSaveDb,
  getUsers,
  findUserById,
  findUserByIdentifier,
  createUser,
  updateUserSession,
  searchUsers,
  getAllBoards,
  getBoardById,
  getOrCreateBoard,
  createBoard,
  saveBoard,
  deleteBoard,
  findBoardByInviteCode,
};
