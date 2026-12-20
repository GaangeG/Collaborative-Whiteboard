const { spawn, exec } = require('child_process');
const path = require('path');

const BACKEND_DIR = path.join(__dirname, 'backend');
const FRONTEND_DIR = path.join(__dirname, 'frontend');

const CYAN = '\x1b[36m';
const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const RESET = '\x1b[0m';

let browserOpened = false;

const backend = spawn('node', ['index.js'], {
  cwd: BACKEND_DIR,
  shell: true,
  env: process.env,
});

backend.stdout.on('data', (chunk) => {
  chunk.toString().trim().split('\n').forEach((line) => {
    if (line) console.log(`${CYAN}[backend]${RESET}  ${line}`);
  });
});

backend.stderr.on('data', (chunk) => {
  const line = chunk.toString().trim();
  if (line) console.error(`${RED}[backend]${RESET}  ${line}`);
});

const frontend = spawn('npm', ['run', 'dev'], {
  cwd: FRONTEND_DIR,
  shell: true,
  env: process.env,
});

frontend.stdout.on('data', (chunk) => {
  const text = chunk.toString();
  text.trim().split('\n').forEach((line) => {
    if (line) console.log(`${GREEN}[frontend]${RESET} ${line}`);
  });

  if (!browserOpened && (text.includes('Ready in') || text.includes('localhost:3000'))) {
    browserOpened = true;
    exec(process.platform === 'win32' ? 'start http://localhost:3000' : 'open http://localhost:3000');
  }
});

frontend.stderr.on('data', (chunk) => {
  const line = chunk.toString().trim();
  if (line) console.error(`${RED}[frontend]${RESET} ${line}`);
});

const kill = (pid) => {
  if (!pid) return;
  if (process.platform === 'win32') {
    exec(`taskkill /pid ${pid} /T /F`, () => {});
  } else {
    try {
      process.kill(-pid, 'SIGKILL');
    } catch {}
  }
};

const shutdown = () => {
  kill(backend.pid);
  kill(frontend.pid);
  setTimeout(() => process.exit(0), 300);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
