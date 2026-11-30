// 课堂局域网服务：给大屏和学生手机发页面，收学生的作答，写诊断记录。
// 只用 Node 内置模块 + qrcode。路径一律从本文件位置推导（工作台铁则 9 细则 2）。
import http from 'node:http';
import os from 'node:os';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, normalize, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RECORDS = process.env.CLASSROOM_RECORDS || join(ROOT, 'userdata', 'records');   // 打包后程序目录只读，由外壳指到系统的数据目录
const PORT = Number(process.env.CLASSROOM_PORT || 8765);
let activePort = PORT;

// Windows 下 path.normalize 会生成反斜杠（lessons\demo_wave\index.html），统一转正斜杠后再判定注入，
// 避免 Windows 便携版/安装版漏注随堂黑板（scratchboard.js）和退出按钮（desktop_controls.js）。
export function toPosixRel(rel) {
  return String(rel).replaceAll('\\', '/').replace(/^\/+/, '');
}

// electron-builder 打包的 Windows 便携版运行时会自动注入 PORTABLE_EXECUTABLE_DIR / PORTABLE_EXECUTABLE_FILE，
// 便携版屏蔽随堂黑板，仅 Mac / Windows 安装版与开发模式注入随堂黑板。
export function isPortableEnv(env = process.env) {
  return Boolean(env?.PORTABLE_EXECUTABLE_DIR || env?.PORTABLE_EXECUTABLE_FILE);
}

export function injectLessonHtml(rel, html, { disableScratchboard = isPortableEnv() } = {}) {
  const relPosix = toPosixRel(rel);
  let out = html;
  if (relPosix.startsWith('lessons/') && !disableScratchboard) {
    out = out.replace(/<\/body>/i, '<script type="module" src="/player/scratchboard.js"></script></body>');
  }
  if (relPosix.startsWith('lessons/') || relPosix === 'player/index.html') {
    out = out.replace(/<\/body>/i, '<script type="module" src="/player/desktop_controls.js"></script></body>');
  }
  return out;
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg',
};

// 学生端要连的地址：取第一块非回环的 IPv4 网卡
function lanAddress() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const n of list ?? []) if (n.family === 'IPv4' && !n.internal) return n.address;
  }
  return '127.0.0.1';
}

// 每一轮作答：sid（手机本地随机号，不含姓名）→ 值；同一部手机重交会覆盖
const rounds = new Map();
function roundOf(id) {
  if (!rounds.has(id)) rounds.set(id, { open: true, answers: new Map(), startedAt: new Date().toISOString() });
  return rounds.get(id);
}

async function saveRecord(id, r) {
  await mkdir(RECORDS, { recursive: true });
  const day = r.startedAt.slice(0, 10).replaceAll('-', '');
  const file = join(RECORDS, `${day}_${id}.json`);
  const body = { round: id, startedAt: r.startedAt, open: r.open, count: r.answers.size,
    values: [...r.answers.values()] };
  await writeFile(file, JSON.stringify(body, null, 2));
}

const json = (res, code, obj) => {
  res.writeHead(code, { 'content-type': TYPES['.json'], 'cache-control': 'no-store' });
  res.end(JSON.stringify(obj));
};

async function readBody(req) {
  let s = '';
  for await (const c of req) { s += c; if (s.length > 10_000) throw new Error('body too large'); }
  return JSON.parse(s || '{}');
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  try {
    if (p === '/api/info') return json(res, 200, { lan: `http://${lanAddress()}:${activePort}` });

    if (p === '/api/qr') {
      const target = `http://${lanAddress()}:${activePort}${url.searchParams.get('path') || '/'}`;
      const svg = await QRCode.toString(target, { type: 'svg', margin: 1, color: { dark: '#111111', light: '#ffffff' } });
      res.writeHead(200, { 'content-type': TYPES['.svg'], 'cache-control': 'no-store' });
      return res.end(svg);
    }

    const m = p.match(/^\/api\/rounds\/([\w-]+)(\/(close|reset))?$/);
    if (m) {
      const r = roundOf(m[1]);
      if (req.method === 'GET') return json(res, 200, { open: r.open, count: r.answers.size, values: [...r.answers.values()] });
      if (m[3] === 'close') { r.open = false; await saveRecord(m[1], r); return json(res, 200, { ok: true }); }
      if (m[3] === 'reset') { rounds.delete(m[1]); return json(res, 200, { ok: true }); }
      if (req.method === 'POST') {
        if (!r.open) return json(res, 409, { error: '已截止' });
        const { sid, value } = await readBody(req);
        if (typeof sid !== 'string' || sid.length > 64 || value === undefined) return json(res, 400, { error: '格式不对' });
        r.answers.set(sid, value);
        await saveRecord(m[1], r);
        return json(res, 200, { ok: true, count: r.answers.size });
      }
    }

    // 静态文件：只发播放器、课件包、作答页三个目录
    let rel = normalize(decodeURIComponent(p)).replace(/^[/\\]+/, '');
    if (rel === '' || rel === '.') rel = 'player/index.html';
    const relPosix = toPosixRel(rel);
    if (!/^(player|lessons|answer_page)\//.test(relPosix)) return json(res, 403, { error: 'forbidden' });
    const file = join(ROOT, relPosix);
    let data = await readFile(file);
    // 所有课件共用随堂黑板，包括独立 HTML；嵌套场景由顶层课件提供入口。
    if (extname(file).toLowerCase() === '.html') {
      data = injectLessonHtml(relPosix, data.toString('utf8'));
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(data);
  } catch (e) {
    if (e.code === 'ENOENT') return json(res, 404, { error: 'not found' });
    console.error(e);
    json(res, 500, { error: String(e.message || e) });
  }
});

// 优先监听 8765；若电脑上已有旧版进程占用 8765，自动回落到空闲端口避免串连到旧版。
export const ready = process.env.CLASSROOM_NO_LISTEN === '1'
  ? Promise.resolve(0)
  : new Promise((resolve, reject) => {
      const onListen = () => {
        const addr = server.address();
        activePort = typeof addr === 'object' && addr ? addr.port : PORT;
        console.log(`课堂服务已启动：大屏 http://localhost:${activePort}/  学生端 http://${lanAddress()}:${activePort}/`);
        resolve(activePort);
      };
      server.once('error', err => {
        if (err.code === 'EADDRINUSE' && PORT !== 0) {
          server.listen(0, '0.0.0.0', onListen);
        } else {
          reject(err);
        }
      });
      server.listen(PORT, '0.0.0.0', onListen);
    });
