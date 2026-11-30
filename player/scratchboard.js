// 随堂黑板属于播放器；任何课件引入此模块即可使用，不依赖学科或分镜。
import { bindHighFreqPointerMove, unpackPointerEvents, appendInkPoints, drawSmoothPath, drawSmoothSegment, drawSmoothTail } from './pointer_input.js';
const WIDTH = 1600, HEIGHT = 1200;
export function inkView(width, height) {
  const scale = Math.min(width / WIDTH, height / HEIGHT);
  return { scale, x: (width - WIDTH * scale) / 2, y: (height - HEIGHT * scale) / 2 };
}
const distance = (p, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};
function crosses(a, b, c, d) {
  const cross = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
}
export function eraseInk(strokes, from, to, radius) {
  return strokes.filter(stroke => !stroke.points.some((p, i, points) => {
    const q = points[Math.max(0, i - 1)];
    return crosses(p, q, from, to) || Math.min(distance(p, from, to), distance(q, from, to), distance(from, p, q), distance(to, p, q)) <= radius;
  }));
}

function mount() {
  if (window.self !== window.top || document.querySelector('classroom-scratchboard')) return;
  const host = document.createElement('classroom-scratchboard');
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483000;pointer-events:none';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<link rel="stylesheet" href="${new URL('./scratchboard.css', import.meta.url)}">
    <button class="launcher" aria-label="打开随堂黑板" title="随堂黑板（B）">随堂<br>黑板<span>B</span></button>
    <div class="shield" hidden></div>
    <section class="panel" role="dialog" aria-label="随堂黑板" aria-modal="true" hidden>
      <header><div><b>随堂黑板</b><span>本机多页板书 · 自动保存</span></div><button data-do="size">全屏</button><button data-do="close">收起 ×</button></header>
      <nav aria-label="黑板工具">
        <button data-do="pen" aria-pressed="true">粉笔</button><button data-do="eraser" aria-pressed="false" title="划过笔画，整笔擦除">整笔擦除</button>
        <button class="color" data-color="#f4f3e9" style="--chalk:#f4f3e9" aria-label="白色粉笔" aria-pressed="true"></button>
        <button class="color" data-color="#f6d576" style="--chalk:#f6d576" aria-label="黄色粉笔" aria-pressed="false"></button>
        <button class="color" data-color="#ffaaa2" style="--chalk:#ffaaa2" aria-label="红色粉笔" aria-pressed="false"></button>
        <button data-do="undo">撤销</button><button data-do="clear">清空</button>
      </nav>
      <div class="pages" aria-label="黑板页面">
        <button data-do="prev-page" aria-label="黑板上一页">←</button><select aria-label="选择黑板页面"></select><button data-do="next-page" aria-label="黑板下一页">→</button>
        <button data-do="new-page">＋ 新增页</button><button data-do="remove-page" title="只删除空白页">删除空白页</button>
      </div>
      <div class="paper"><canvas aria-label="随堂黑板书写区"></canvas></div>
      <footer><span class="status" aria-live="polite">正在读取本机板书…</span><span>B / Esc 收起</span></footer>
    </section>`;
  document.body.appendChild(host);
  const find = selector => root.querySelector(selector);
  const panel = find('.panel'), shield = find('.shield'), launcher = find('.launcher');
  const canvas = find('canvas'), ctx = canvas.getContext('2d'), storageKey = 'classroom.scratchboard.v1';
  let strokes = [], undo = [], opened = false, full = false, color = '#f4f3e9', tool = 'pen';
  let active = null, previous = null, savedFocus = null, blocked = [], view, canvasRect = null, dpr = 1;
  try { strokes = JSON.parse(sessionStorage.getItem(storageKey) || '[]'); } catch { strokes = []; }
  let pages = [{ id: 1, strokes }], pageIndex = 0, database = null, loaded = false;
  const undoPages = new Map();
  function pageControls() {
    const select = find('select');
    select.innerHTML = pages.map((page, index) => `<option value="${index}">第 ${index + 1} 页 / 共 ${pages.length} 页</option>`).join('');
    select.value = String(pageIndex); select.disabled = !loaded;
    find('[data-do="prev-page"]').disabled = !loaded || pageIndex === 0;
    find('[data-do="next-page"]').disabled = !loaded || pageIndex === pages.length - 1;
    find('[data-do="new-page"]').disabled = !loaded;
    find('[data-do="remove-page"]').disabled = !loaded || pages.length === 1 || strokes.length > 0;
  }
  function save(removeId = null) {
    if (!loaded) return;
    pages[pageIndex].strokes = strokes;
    const transaction = database.transaction('board', 'readwrite'), store = transaction.objectStore('board');
    store.put({ id: 'index', ids: pages.map(p => p.id), active: pages[pageIndex].id });
    store.put(pages[pageIndex]);
    if (removeId !== null) store.delete(removeId);
    find('.status').textContent = '正在保存…';
    transaction.oncomplete = () => { find('.status').textContent = '已保存到本机 · 关闭软件后仍保留'; };
    transaction.onabort = () => { find('.status').textContent = '板书保存失败；请保留当前页面。'; };
    pageControls();
  }
  // IndexedDB 不受会话结束影响，也避免把大量多页笔迹塞进小容量的 sessionStorage。
  const request = indexedDB.open('classroom.scratchboard', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('board', { keyPath: 'id' });
  request.onerror = () => { find('.status').textContent = '本机板书未能读取，请勿在此页覆盖原板书。'; };
  request.onblocked = () => { find('.status').textContent = '请先关闭其他旧版黑板页面，再刷新读取。'; };
  request.onsuccess = () => {
    database = request.result;
    const read = database.transaction('board').objectStore('board').getAll();
    read.onerror = () => { find('.status').textContent = '本机板书读取失败，请保留页面并重试。'; };
    read.onsuccess = () => {
      const index = read.result.find(record => record.id === 'index');
      if (index) {
        pages = index.ids.map(id => read.result.find(record => record.id === id));
        if (!pages.length || pages.some(p => !p || !Array.isArray(p.strokes))) {
          find('.status').textContent = '板书记录不完整，已停止写入以保护原记录。'; return;
        }
        pageIndex = Math.max(0, pages.findIndex(page => page.id === index.active));
        strokes = pages[pageIndex].strokes;
      }
      loaded = true; pageControls(); paint();
      find('.status').textContent = '已读取本机板书 · 自动保存';
      if (!index) save();
    };
  };
  pageControls();
  function syncStrokeCtx(strokeColor) {
    ctx.setTransform(dpr * view.scale, 0, 0, dpr * view.scale, dpr * view.x, dpr * view.y);
    ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = strokeColor;
  }
  function paint() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    canvasRect = rect;
    dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.round(rect.width * dpr), h = Math.round(rect.height * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, rect.width, rect.height);
    view = inkView(rect.width, rect.height);
    ctx.translate(view.x, view.y); ctx.scale(view.scale, view.scale);
    ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = 5;
    for (const stroke of strokes) {
      ctx.strokeStyle = stroke.color;
      drawSmoothPath(ctx, stroke.points);
    }
    find('[data-do="undo"]').disabled = !undo.length;
  }
  function checkpoint() {
    undo.push(structuredClone(strokes)); if (undo.length > 30) undo.shift();
    find('[data-do="undo"]').disabled = !undo.length;
  }
  function finish() {
    if (active !== null) {
      if (canvas.dataset.erasing !== 'true') {
        const curStroke = strokes.at(-1);
        if (curStroke && view) { syncStrokeCtx(curStroke.color); drawSmoothTail(ctx, curStroke.points); }
      }
      save();
    }
    active = null; previous = null;
  }
  function toggle(value) {
    finish(); opened = value;
    if (opened) {
      savedFocus = document.activeElement;
      blocked = [...document.body.children].filter(e => e !== host).map(e => [e, e.inert]);
      for (const [element] of blocked) element.inert = true;
    } else {
      for (const [element, inert] of blocked) element.inert = inert;
      blocked = [];
    }
    panel.hidden = shield.hidden = !opened; launcher.hidden = opened;
    document.documentElement.toggleAttribute('data-scratchboard-open', opened);
    window.dispatchEvent(new CustomEvent('classroom:blackboard', { detail: { open: opened } }));
    if (opened) { paint(); find('[data-do="close"]').focus(); } else savedFocus?.focus();
  }
  function setTool(next) {
    tool = next;
    for (const name of ['pen', 'eraser']) find(`[data-do="${name}"]`).setAttribute('aria-pressed', String(name === tool));
    canvas.style.cursor = tool === 'pen' ? 'crosshair' : 'cell';
  }
  launcher.onclick = () => toggle(true);
  find('[data-do="close"]').onclick = () => toggle(false);
  find('[data-do="size"]').onclick = () => {
    finish(); full = !full; panel.classList.toggle('full', full);
    find('[data-do="size"]').textContent = full ? '半屏' : '全屏'; paint();
  };
  for (const name of ['pen', 'eraser']) find(`[data-do="${name}"]`).onclick = () => setTool(name);
  for (const button of root.querySelectorAll('[data-color]')) button.onclick = () => {
    color = button.dataset.color; setTool('pen');
    for (const b of root.querySelectorAll('[data-color]')) b.setAttribute('aria-pressed', String(b === button));
  };
  find('[data-do="undo"]').onclick = () => { finish(); if (undo.length) strokes = undo.pop(); save(); paint(); };
  find('[data-do="clear"]').onclick = () => { finish(); if (strokes.length) { checkpoint(); strokes = []; save(); paint(); } };
  function turnPage(index) {
    if (!loaded) return;
    finish(); pages[pageIndex].strokes = strokes; undoPages.set(pages[pageIndex].id, undo);
    pageIndex = index; strokes = pages[pageIndex].strokes; undo = undoPages.get(pages[pageIndex].id) || [];
    save(); paint();
  }
  find('select').onchange = e => turnPage(Number(e.target.value));
  find('[data-do="prev-page"]').onclick = () => turnPage(Math.max(0, pageIndex - 1));
  find('[data-do="next-page"]').onclick = () => turnPage(Math.min(pages.length - 1, pageIndex + 1));
  find('[data-do="new-page"]').onclick = () => {
    if (!loaded) return;
    pages.push({ id: Math.max(...pages.map(page => page.id)) + 1, strokes: [] }); turnPage(pages.length - 1);
  };
  find('[data-do="remove-page"]').onclick = () => {
    if (!loaded || pages.length === 1 || strokes.length) return;
    const [removed] = pages.splice(pageIndex, 1);
    undoPages.delete(removed.id); pageIndex = Math.min(pageIndex, pages.length - 1);
    strokes = pages[pageIndex].strokes; undo = undoPages.get(pages[pageIndex].id) || [];
    save(removed.id); paint();
  };
  const point = e => {
    const r = canvasRect || canvas.getBoundingClientRect();
    return [(e.clientX - r.left - view.x) / view.scale, (e.clientY - r.top - view.y) / view.scale];
  };
  const handleScratchBatch = events => {
    if (!events.length) return;
    if (canvas.dataset.erasing === 'true') {
      const before = strokes.length;
      for (const ev of events) {
        const p = point(ev);
        strokes = eraseInk(strokes, previous, p, 24 / view.scale);
        previous = p;
      }
      if (strokes.length !== before) paint();
      return;
    }
    const stroke = strokes.at(-1);
    if (!stroke) return;
    const prevLen = stroke.points.length;
    for (const ev of events) {
      const p = point(ev);
      if (appendInkPoints(stroke.points, p[0], p[1], 1.0, 0)) previous = p;
    }
    if (stroke.points.length > prevLen) {
      syncStrokeCtx(stroke.color);
      drawSmoothSegment(ctx, stroke.points, prevLen);
    }
  };
  canvas.onpointerdown = e => {
    if (!loaded || active !== null) return;
    e.preventDefault(); canvas.setPointerCapture(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    canvasRect = rect;
    if (!view) paint();
    checkpoint();
    active = e.pointerId; previous = point(e);
    const eraser = tool === 'eraser' || e.button === 2 || e.button === 5 || (e.buttons & 32);
    canvas.dataset.erasing = String(!!eraser);
    if (eraser) {
      const before = strokes.length;
      strokes = eraseInk(strokes, previous, previous, 24 / view.scale);
      if (strokes.length !== before) paint();
    } else {
      const stroke = { color, points: [previous] };
      strokes.push(stroke);
      syncStrokeCtx(color);
      drawSmoothPath(ctx, stroke.points);
    }
  };
  bindHighFreqPointerMove(canvas, (events, rawEv) => {
    rawEv.preventDefault();
    handleScratchBatch(events);
  }, e => e.pointerId === active);
  canvas.onpointerup = e => {
    if (e.pointerId !== active) return;
    handleScratchBatch(unpackPointerEvents(e));
    finish();
  };
  canvas.onpointercancel = finish; canvas.onlostpointercapture = finish;
  canvas.oncontextmenu = e => e.preventDefault();
  new ResizeObserver(() => { if (opened) paint(); }).observe(find('.paper'));
  // 捕获阶段隔开翻页笔与底下课件；黑板内按钮仍保留正常键盘操作。
  window.addEventListener('keydown', e => {
    if (document.documentElement.hasAttribute('data-study-screen-open')) return;
    const typing = e.composedPath().some(el => el.matches?.('input,textarea,[contenteditable="true"]'));
    if (!typing && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'b' && !e.repeat) {
      e.preventDefault(); e.stopImmediatePropagation(); toggle(!opened); return;
    }
    if (!opened) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') { e.preventDefault(); toggle(false); }
    else if (e.key === 'Tab') {
      const buttons = [...root.querySelectorAll('.panel button:not(:disabled),.panel select:not(:disabled)')];
      const index = buttons.indexOf(root.activeElement);
      e.preventDefault(); buttons[(index + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus();
    } else if (!e.composedPath().some(el => el.tagName === 'BUTTON' || el.tagName === 'SELECT')) e.preventDefault();
  }, true);
  window.addEventListener('keyup', e => { if (opened) e.stopImmediatePropagation(); }, true);
}
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
}
