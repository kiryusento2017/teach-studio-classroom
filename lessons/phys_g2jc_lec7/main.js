// 第 7 讲 · 机械振动 —— 分幕播放器
// 外面只有四个按钮（上一幕 / 下一幕 / 笔 / 橡皮擦），每幕一进来知识点全部显示；
// 舞台上的振子、曲线、圆是一个持续存在的「世界」，换幕时平滑变形，不重建。
import { SCENES } from './content.js';
import * as P from './physics.js';
import * as SND from './audio.js';
import { eraseInk } from '../../player/scratchboard.js';

const $ = s => document.querySelector(s);
const page = $('#page'), cv = $('#cv'), ctx = cv.getContext('2d'), ov = $('#ov');
const SW = 1400, SH = 1080;
const COL = { ink: '#2E1519', ink2: '#5E4A47', ink3: '#97817C', line: '#EFC0B8', x: '#2563eb', v: '#2f9e5f', f: '#B81D2C', a: '#C27C0E' };

// ---------- 缩放 ----------
let scale = 1;
function fit() {
  scale = Math.min(innerWidth / 1920, innerHeight / 1080);
  page.style.transform = `translate(${(innerWidth - 1920 * scale) / 2}px,${(innerHeight - 1080 * scale) / 2}px) scale(${scale})`;
  const dpr = devicePixelRatio || 1;
  for (const [c, w, h] of [[cv, SW, SH], [ink, 1920, 1080]]) {
    c.width = Math.round(w * scale * dpr); c.height = Math.round(h * scale * dpr);
  }
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  inkCtx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  drawInk();
}
const toPage = e => { const r = page.getBoundingClientRect(); return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale]; };

// ---------- 公式 ----------
const unescape = t => t.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const tex = s => s.replace(/\\\(([\s\S]+?)\\\)/g, (_, t) => katex.renderToString(unescape(t), { throwOnError: false }));
const k1 = t => katex.renderToString(t, { throwOnError: false });

// ---------- 舞台上的 HTML 部件 ----------
function grp(id, html) { const d = document.createElement('div'); d.id = id; d.className = 'grp'; d.innerHTML = html; ov.appendChild(d); return d; }
const G = {
  swing: grp('swing', '<img src="img/swing.jpg" alt="秋千"><div class="cap" style="position:static;margin-top:14px">秋千</div>'),
  caps: grp('caps', '<div class="cap" style="left:550px;top:716px;width:300px">竖直弹簧振子</div><div class="cap" style="left:970px;top:716px;width:300px">单摆</div>'),
  mute: grp('mute', '<button aria-pressed="false">静音</button>'),
  toggles: grp('toggles', ['x:位移', 'v:速度', 'f:弹力', 'a:加速度'].map(s => { const [k, n] = s.split(':'); return `<button data-k="${k}" aria-pressed="false">${n}</button>`; }).join('')),
  table: grp('table', `<div class="cap2">以向右为正方向</div><table><tr><th>过程</th>${P.TABLE_COLS.map(c => `<th>${c}</th>`).join('')}</tr>${P.TABLE_ROWS.map(([a, b]) => { const r = P.processRow(a, b); return `<tr><td>${a}→${b}</td>${P.TABLE_COLS.map(c => `<td class="cell">${r[c]}</td>`).join('')}</tr>`; }).join('')}</table>`),
  shutter: grp('shutter', '<button>📷 拍照</button>'),
  angles: grp('angles', `<div class="hd">一个周期 ${k1('T')} 对应 ${k1('2\\pi')}，用时 = （转过的角度 ÷ ${k1('2\\pi')}）× ${k1('T')}</div><div class="row">${P.ANGLE_BUTTONS.map(b => `<button data-key="${b.key}" aria-pressed="false"><span class="big">${k1(b.tex)}</span><span class="sm">用时 ${k1(b.time)}</span><span class="sm">${k1('x=' + b.x)}</span></button>`).join('')}<button data-key="go"><span class="big">继续</span></button></div>`),
  sliders: grp('sliders', `
    <div class="s"><span>质量 ${k1('m')}</span><input type="range" data-k="m" min="0.5" max="4" step="0.1" value="1"><span class="val" data-v="m"></span></div>
    <div class="s"><span>劲度系数 ${k1('k')}</span><input type="range" data-k="k" min="10" max="80" step="1" value="25"><span class="val" data-v="k"></span></div>
    <div class="s"><span>振幅 ${k1('A')}</span><input type="range" data-k="A" min="2" max="12" step="0.5" value="8"><span class="val" data-v="A"></span></div>
    <div class="readout" data-v="T"></div>`),
};
// 跟着物体走的公式标签
function lbl(t, color) { const d = document.createElement('div'); d.className = 'lbl'; d.style.color = color || COL.ink; d.innerHTML = k1(t); d.style.opacity = 0; ov.appendChild(d); return d; }
const L = { O: lbl('O'), A: lbl('A'), B: lbl('B'), x: lbl('x', COL.x), v: lbl('v', COL.v), f: lbl('F', COL.f), a: lbl('a', COL.a),
  gx: lbl('x'), gt: lbl('t'), gO: lbl('O') };
function place(el, x, y, show = true) { el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; el.style.opacity = show ? 1 : 0; }

// ---------- 世界状态 ----------
const W = {
  osc: { px: 700, py: 300, ang: 90, leq: 290, r: 30, alpha: 0 }, // 当前呈现值
  tgt: { px: 700, py: 300, ang: 90, leq: 290, r: 30, alpha: 0 },
  A: 70, Atgt: null, theta: 0, thetaTgt: null, T: 1.6, running: true,
  pend: { alpha: 0, tgt: 0, t: 0 }, spring: { lw: 2.4 },
  dragging: null, showEnds: false, arrows: { x: false, v: false, f: false, a: false },
  graph: { mode: 'off', alpha: 0, tgt: 0, shots: [], shotT: 0, reveal: 0, circle: 0, circleTgt: 0 },
  frozenKey: null, flash: 0, sliders: { m: 1, k: 25, A: 8 },
};
const LAYOUT = {
  s1: { px: 700, py: 290, ang: 90, leq: 300, r: 30 },
  s2: { px: 230, py: 400, ang: 0, leq: 470, r: 34 },
  s3: { px: 700, py: 160, ang: 90, leq: 420, r: 34 },
  s4: { px: 170, py: 165, ang: 90, leq: 355, r: 30 },
  s7: { px: 230, py: 400, ang: 0, leq: 470, r: 34 },
};
LAYOUT.s5 = LAYOUT.s6 = LAYOUT.s4;
const GRAPH = { x0: 280, x1: 930, perT: 260, cx: 1150 };
const PX_PER_CM = 22;

const sgn = ang => Math.cos(ang * Math.PI / 180) - Math.sin(ang * Math.PI / 180); // 正方向：水平向右、竖直向上，转动过程中连续
function geom() {
  const o = W.osc, a = o.ang * Math.PI / 180, u = [Math.cos(a), Math.sin(a)], n = [-Math.sin(a), Math.cos(a)];
  const x = P.position(W.A, W.theta), d = o.leq + sgn(o.ang) * x;
  const b = [o.px + u[0] * d, o.py + u[1] * d];
  return { o, u, n, x, eq: [o.px + u[0] * o.leq, o.py + u[1] * o.leq], ball: b, b, d };
}

// ---------- 进入某一幕 ----------
let cur = 0, sceneId = 's0';
const groupsFor = { s1: ['swing', 'caps'], s2: ['mute', 'toggles', 'table'], s4: ['mute'], s5: [], s6: [], s7: ['sliders'] };
function enter(i) {
  cur = i; const sc = SCENES[i]; sceneId = sc.id || 'problem';
  const isStage = sc.kind === 'stage';
  $('#stage').style.opacity = isStage ? 1 : 0;
  $('#col').style.opacity = isStage ? 1 : 0;
  $('#titlecard').style.opacity = sc.kind === 'title' ? 1 : 0;
  $('#paper').style.opacity = sc.kind === 'problem' ? 1 : 0;
  $('#title').textContent = isStage ? sc.title : '';
  if (isStage) renderKnowledge(sc.knowledge);
  if (sc.kind === 'problem') renderProblem(sc);
  for (const k in G) G[k].classList.toggle('on', (groupsFor[sceneId] || []).includes(k));
  setupWorld(sceneId);
  updateGroups();
  $('#nav [data-do=prev]').disabled = i === 0;
  $('#nav [data-do=next]').disabled = i === SCENES.length - 1;
  drawInk();
}
function setupWorld(id) {
  const lay = LAYOUT[id];
  if (lay) Object.assign(W.tgt, lay, { alpha: 1 }); else W.tgt.alpha = id === 'problem' ? W.tgt.alpha : 0;
  W.pend.tgt = id === 's1' ? 1 : 0;
  W.dragging = null; SND.dragStop(); W.thetaTgt = null; W.frozenKey = null;
  const g = W.graph, graphScene = ['s4', 's5', 's6'].includes(id);
  if (id === 'problem') return;
  g.tgt = graphScene ? 1 : 0;
  if (!graphScene) { g.circleTgt = 0; }
  if ((id === 's5' || id === 's6') && g.mode !== 'live') { g.mode = 'live'; g.reveal = 1; }
  if (graphScene && g.mode === 'live') g.circleTgt = 1;
  if (id === 's1') { W.Atgt = 70; W.T = 1.6; W.running = true; W.showEnds = false; }
  if (id === 's2') { W.Atgt = 0; W.T = 2.0; W.running = true; W.showEnds = false; }
  if (id === 's3') { // 振子停在弹簧原长处（最高点），变形结束后从静止释放
    W.running = false; W.Atgt = 120; W.thetaTgt = Math.PI / 2; W.T = 1.8; W.showEnds = false;
    clearTimeout(W.releaseTimer); W.releaseTimer = setTimeout(() => { if (sceneId === 's3') { W.thetaTgt = null; W.theta = Math.PI / 2; W.A = 120; W.Atgt = null; W.running = true; } }, 1300);
  }
  if (graphScene) { W.Atgt = 150; W.T = 2.4; if (!W.running && !W.frozenKey) W.running = true; }
  if (id === 's7') { W.Atgt = W.sliders.A * PX_PER_CM; W.T = P.period(W.sliders.m, W.sliders.k); W.running = true; }
  if (graphScene) { W.running = true; markAngle(null); }
}
function updateGroups() {
  const g = W.graph, live = g.mode === 'live';
  const graphScene = ['s4', 's5', 's6'].includes(sceneId);
  G.shutter.classList.toggle('on', sceneId === 's4' && g.mode === 'off');
  G.angles.classList.toggle('on', graphScene && live && g.circle > 0.6);
  for (const b of ov.querySelectorAll('.grp')) for (const c of b.querySelectorAll('button,input')) c.closest('.grp').classList.contains('on') ? c.classList.add('on') : c.classList.remove('on');
  for (const b of ov.querySelectorAll('.grp:not(.on) button, .grp:not(.on) input, .grp:not(.on) td')) b.style.pointerEvents = 'none';
  for (const b of ov.querySelectorAll('.grp.on button, .grp.on input, .grp.on td')) b.style.pointerEvents = 'auto';
}

// ---------- 知识栏与题目（字太多时自动缩小字号，最小 20px） ----------
function shrinkToFit(box, inner, from, min) {
  let size = from; inner.style.fontSize = size + 'px';
  while (inner.scrollHeight > box.clientHeight - box.dataset.pad && size > min) { size -= 1; inner.style.fontSize = size + 'px'; }
  const over = inner.scrollHeight > box.clientHeight - box.dataset.pad;
  box.toggleAttribute('data-overflow', over);
  if (over) console.warn('放不下：', box.id, SCENES[cur].title || SCENES[cur].label);
  return size;
}
function renderKnowledge(items) {
  const kn = $('#kn'); kn.innerHTML = items.map(([h, b]) => `<div class="k"><b>${tex(h)}</b><div>${tex(b)}</div></div>`).join('');
  $('#col').dataset.pad = 90; shrinkToFit($('#col'), kn, 25, 20);
}
function renderProblem(sc) {
  $('#plabel').textContent = sc.label; $('#psrc').textContent = sc.source;
  const body = $('#pbody'); body.innerHTML = tex(sc.html);
  $('#paper').dataset.pad = 150;
  const go = () => shrinkToFit($('#paper'), body, 36, 22);
  go(); for (const im of body.querySelectorAll('img')) if (!im.complete) im.addEventListener('load', go, { once: true });
}

// ---------- 绘制 ----------
function arrow(x1, y1, x2, y2, color, w = 5, head = 16) {
  const len = Math.hypot(x2 - x1, y2 - y1); if (len < 3) return;
  const ux = (x2 - x1) / len, uy = (y2 - y1) / len, h = Math.min(head, len * 0.6);
  ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - ux * h * 0.8, y2 - uy * h * 0.8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - ux * h - uy * h * 0.55, y2 - uy * h + ux * h * 0.55);
  ctx.lineTo(x2 - ux * h + uy * h * 0.55, y2 - uy * h - ux * h * 0.55); ctx.closePath(); ctx.fill();
}
function ball(x, y, r, alpha = 1) {
  ctx.globalAlpha = alpha;
  const gr = ctx.createRadialGradient(x - r * .35, y - r * .35, r * .1, x, y, r);
  gr.addColorStop(0, '#7a6662'); gr.addColorStop(1, COL.ink);
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
}
function support(x, y, u, n, len = 130) { // 墙或天花板：垂直于弹簧方向的一道线 + 斜线
  ctx.strokeStyle = COL.ink2; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x - n[0] * len / 2, y - n[1] * len / 2); ctx.lineTo(x + n[0] * len / 2, y + n[1] * len / 2); ctx.stroke();
  ctx.lineWidth = 2;
  for (let s = -len / 2 + 8; s < len / 2; s += 16) {
    const bx = x + n[0] * s, by = y + n[1] * s;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - u[0] * 14 - n[0] * 10, by - u[1] * 14 - n[1] * 10); ctx.stroke();
  }
}
function spring(x0, y0, x1, y1, n, lw) {
  const len = Math.hypot(x1 - x0, y1 - y0), u = [(x1 - x0) / len, (y1 - y0) / len], coils = Math.max(7, Math.min(13, Math.round(len / 24))), amp = 18, lead = 18;
  ctx.strokeStyle = COL.ink2; ctx.lineWidth = lw; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + u[0] * lead, y0 + u[1] * lead);
  const body = len - 2 * lead;
  for (let i = 1; i <= coils * 2; i++) {
    const t = lead + body * (i - 0.5) / (coils * 2), s = i % 2 ? amp : -amp;
    ctx.lineTo(x0 + u[0] * t + n[0] * s, y0 + u[1] * t + n[1] * s);
  }
  ctx.lineTo(x1 - u[0] * lead, y1 - u[1] * lead); ctx.lineTo(x1, y1); ctx.stroke();
}
function dashed(x0, y0, x1, y1, color = COL.ink3, w = 2) {
  ctx.save(); ctx.setLineDash([8, 8]); ctx.strokeStyle = color; ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.restore();
}

function drawOscillator() {
  const { o, u, n, x, eq, ball: b } = geom();
  if (o.alpha < 0.01) return;
  ctx.globalAlpha = o.alpha;
  const horiz = Math.cos(o.ang * Math.PI / 180) ** 2;
  if (horiz > 0.05) { // 光滑水平面
    ctx.globalAlpha = o.alpha * horiz; ctx.strokeStyle = COL.ink2; ctx.lineWidth = 3;
    const fy = o.r + 2;
    ctx.beginPath(); ctx.moveTo(o.px + n[0] * fy, o.py + n[1] * fy); ctx.lineTo(o.px + u[0] * (o.leq + 360) + n[0] * fy, o.py + u[1] * (o.leq + 360) + n[1] * fy); ctx.stroke();
    ctx.globalAlpha = o.alpha;
  }
  support(o.px, o.py, u, n);
  spring(o.px, o.py, b[0] - u[0] * o.r, b[1] - u[1] * o.r, n, W.spring.lw);
  ball(b[0], b[1], o.r, o.alpha);
  ctx.globalAlpha = 1;
  return { u, n, x, eq, b };
}

function drawS2Overlays(g) { // 水平振子：O、A、B 标记与四种箭头
  const on = sceneId === 's2' && W.osc.alpha > 0.9;
  const { n, eq, b } = g, r = W.osc.r, base = eq[1] + r;
  if (on) {
    ctx.strokeStyle = COL.ink3; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(eq[0], base - 6); ctx.lineTo(eq[0], base + 16); ctx.stroke();
  }
  place(L.O, eq[0], base + 44, on);
  const ends = on && W.showEnds && W.A > 8 && !W.dragging;
  if (ends) for (const s of [-1, 1]) dashed(eq[0] + s * W.A, base - 2 * r - 10, eq[0] + s * W.A, base + 16);
  place(L.A, eq[0] - W.A, base + 44, ends); place(L.B, eq[0] + W.A, base + 44, ends);
  const omega = 2 * Math.PI / W.T, x = P.position(W.A, W.theta);
  const v = W.dragging ? 0 : P.velocity(W.A, omega, W.theta), acc = -omega * omega * x;
  const rows = { x: base + 82, f: b[1] - r - 30, a: b[1] - r - 72, v: b[1] - r - 114 };
  const show = k => on && W.arrows[k];
  if (show('x')) arrow(eq[0], rows.x, eq[0] + x, rows.x, COL.x);
  place(L.x, eq[0] + x + Math.sign(x || 1) * 24, rows.x, show('x') && Math.abs(x) > 6);
  if (show('v')) arrow(b[0], rows.v, b[0] + v * 0.25, rows.v, COL.v);
  place(L.v, b[0] + v * 0.25 + Math.sign(v || 1) * 24, rows.v, show('v') && Math.abs(v * 0.25) > 6);
  if (show('f')) arrow(b[0], rows.f, b[0] - x * 0.8, rows.f, COL.f);
  place(L.f, b[0] - x * 0.8 - Math.sign(x || 1) * 26, rows.f, show('f') && Math.abs(x) > 8);
  if (show('a')) arrow(b[0], rows.a, b[0] + acc * 0.08, rows.a, COL.a);
  place(L.a, b[0] + acc * 0.08 + Math.sign(acc || 1) * 24, rows.a, show('a') && Math.abs(acc * 0.08) > 6);
}

function drawPendulum(dt) {
  const p = W.pend; if (p.alpha < 0.01) return;
  p.t += dt;
  const px = 1120, py = 290, len = 380, th = 0.3 * Math.sin(2 * Math.PI * p.t / 2.0);
  ctx.globalAlpha = p.alpha;
  support(px, py, [0, 1], [1, 0], 110);
  dashed(px, py, px, py + len + 40, COL.line);
  const bx = px + len * Math.sin(th), by = py + len * Math.cos(th);
  ctx.strokeStyle = COL.ink2; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(bx, by); ctx.stroke();
  ball(bx, by, 28, p.alpha); ctx.globalAlpha = 1;
}

function graphY(eqY, theta) { return eqY - P.position(W.A, theta); }
function drawGraph(geo, dt) {
  const g = W.graph; if (g.alpha < 0.01) { for (const k of ['gx', 'gt', 'gO']) place(L[k], 0, 0, false); return; }
  const eqY = geo.eq[1], { x0, x1, perT, cx } = GRAPH;
  ctx.globalAlpha = g.alpha;
  // 坐标轴
  ctx.strokeStyle = COL.ink2; ctx.lineWidth = 2.5;
  arrow(x0, eqY, x1 + 30, eqY, COL.ink2, 2.5, 14); arrow(x0, eqY + 190, x0, eqY - 200, COL.ink2, 2.5, 14);
  place(L.gt, x1 + 30, eqY + 30, true); place(L.gx, x0 - 26, eqY - 200, true); place(L.gO, x0 - 22, eqY + 24, true);
  dashed(x0, eqY - W.A, x1, eqY - W.A, COL.line, 1.5); dashed(x0, eqY + W.A, x1, eqY + W.A, COL.line, 1.5);
  const dTheta = 2 * Math.PI / perT;
  if (g.mode === 'shots') {
    for (const s of g.shots) ball(s.x, s.y, 10, g.alpha * 0.6);
    ctx.globalAlpha = g.alpha;
  }
  if (g.mode === 'live') {
    if (g.reveal < 1) g.reveal = Math.min(1, g.reveal + dt / 0.9);
    const xEnd = x0 + (x1 - x0) * g.reveal;
    ctx.strokeStyle = COL.ink; ctx.lineWidth = 3.5; ctx.beginPath();
    for (let x = x0; x <= xEnd; x += 2) {
      const y = graphY(eqY, W.theta - (x1 - x) * dTheta);
      x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    if (g.reveal < 1) for (const s of g.shots) ball(s.x, s.y, 12, 0.4 * (1 - g.reveal));
    if (g.reveal >= 1 && g.circleTgt === 0 && ['s4', 's5', 's6'].includes(sceneId)) g.circleTgt = 1;
    const yNow = graphY(eqY, W.theta);
    ctx.fillStyle = COL.ink; ctx.beginPath(); ctx.arc(x1, yNow, 7, 0, Math.PI * 2); ctx.fill();
    // 圆
    if (g.circle > 0.01) {
      ctx.globalAlpha = g.alpha * g.circle;
      const cy = eqY, A = W.A, px = cx + A * Math.cos(W.theta), py = cy - A * Math.sin(W.theta);
      ctx.strokeStyle = COL.ink2; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(cx, cy, A, 0, Math.PI * 2); ctx.stroke();
      dashed(cx - A - 20, cy, cx + A + 20, cy, COL.line, 1.5);
      ctx.strokeStyle = COL.ink3; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px, py); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, 34, 0, -(((W.theta % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)), true); ctx.stroke();
      ctx.fillStyle = COL.ink; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
      dashed(geo.b[0] + W.osc.r + 6, yNow, px, py, COL.ink3, 2);
      ball(px, py, 14, g.alpha * g.circle);
    } else dashed(geo.b[0] + W.osc.r + 6, yNow, x1, yNow, COL.ink3, 2);
  }
  ctx.globalAlpha = 1;
}

function stepShots(dt) { // 镜 4：每隔 T/16 拍一张，排满 2.5 个周期后连成曲线
  const g = W.graph; if (g.mode !== 'shots') return;
  g.shotT += dt;
  const every = W.T / 16, total = 40; // 每个周期 16 张，正好对上曲线每周期 GRAPH.perT 像素
  while (g.shotT >= every && g.shots.length <= total) {
    g.shotT -= every;
    const k = g.shots.length, eqY = geom().eq[1];
    g.shots.push({ x: GRAPH.x0 + (GRAPH.x1 - GRAPH.x0) * k / total, y: graphY(eqY, W.theta) });
    W.flash = 1; SND.shutter();
    if (k === total) { g.mode = 'live'; g.reveal = 0; updateGroups(); }
  }
}

// ---------- 主循环 ----------
let last = performance.now();
const ease = (cur, tgt, dt, tau = 0.2) => cur + (tgt - cur) * (1 - Math.exp(-dt / tau));
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const o = W.osc, t = W.tgt;
  for (const k of ['px', 'py', 'ang', 'leq', 'r', 'alpha']) o[k] = ease(o[k], t[k], dt, k === 'alpha' ? 0.15 : 0.22);
  if (W.Atgt != null) { W.A = ease(W.A, W.Atgt, dt, 0.35); if (Math.abs(W.A - W.Atgt) < 0.2) { W.A = W.Atgt; W.Atgt = null; } }
  if (W.thetaTgt != null) { let d = ((W.thetaTgt - W.theta) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI; W.theta += d * (1 - Math.exp(-dt / 0.25)); }
  if (W.running && !W.dragging) W.theta = P.advance(W.theta, 2 * Math.PI / W.T, dt);
  W.pend.alpha = ease(W.pend.alpha, W.pend.tgt, dt, 0.15);
  const g = W.graph; g.alpha = ease(g.alpha, g.tgt, dt, 0.15); g.circle = ease(g.circle, g.circleTgt, dt, 0.2);
  if (sceneId === 's7') { const s = W.sliders; W.spring.lw = 1.6 + s.k / 22; W.tgt.r = 22 + 12 * Math.cbrt(s.m); } else { W.spring.lw = 2.4; }
  stepShots(dt);
  if (G.angles.classList.contains('on') !== (['s4', 's5', 's6'].includes(sceneId) && g.mode === 'live' && g.circle > 0.6)) updateGroups();

  ctx.clearRect(0, 0, SW, SH);
  if (SCENES[cur].kind === 'stage') {
    drawPendulum(dt);
    const geo = drawOscillator() || geom();
    drawS2Overlays(geo);
    drawGraph(geo, dt);
    if (W.flash > 0.01) { ctx.fillStyle = `rgba(255,255,255,${W.flash * 0.7})`; ctx.fillRect(0, 0, SW, SH); W.flash *= Math.exp(-dt / 0.06); }
  } else for (const k in L) L[k].style.opacity = 0;
  requestAnimationFrame(frame);
}

// ---------- 交互：镜 2 拖动振子 ----------
cv.addEventListener('pointerdown', e => {
  if (sceneId !== 's2' || tool) return;
  const [px, py] = toPage(e), { b, u, o } = geom();
  if (Math.hypot(px - b[0], py - b[1]) > o.r + 40) return;
  cv.setPointerCapture(e.pointerId);
  const along = (px - o.px) * u[0] + (py - o.py) * u[1];
  W.dragging = { id: e.pointerId, off: along - (o.leq + P.position(W.A, W.theta)), lastX: P.position(W.A, W.theta), lastT: performance.now() };
  W.Atgt = null; W.running = false; W.showEnds = false;
});
cv.addEventListener('pointermove', e => {
  const d = W.dragging; if (!d || e.pointerId !== d.id) return;
  const [px, py] = toPage(e), { u, o } = geom();
  const x = Math.max(-300, Math.min(300, (px - o.px) * u[0] + (py - o.py) * u[1] - o.leq - d.off));
  W.A = Math.abs(x); W.theta = x >= 0 ? Math.PI / 2 : 3 * Math.PI / 2;
  const now = performance.now(), speed = Math.abs(x - d.lastX) / Math.max(1, now - d.lastT) / 0.8;
  d.lastX = x; d.lastT = now;
  SND.dragTone(Math.abs(x) / 300, speed);
});
function release(e) {
  const d = W.dragging; if (!d || e.pointerId !== d.id) return;
  const r = P.releaseFromRest(P.position(W.A, W.theta));
  W.A = r.A; W.theta = r.theta; W.dragging = null; W.running = true; W.showEnds = true;
  SND.dragStop(); if (r.A > 4) SND.thump();
}
cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', release);

// ---------- 舞台控件 ----------
G.toggles.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k; W.arrows[k] = !W.arrows[k]; b.setAttribute('aria-pressed', W.arrows[k]); });
G.table.addEventListener('click', e => { const td = e.target.closest('td.cell'); if (td) td.classList.toggle('open'); });
G.mute.addEventListener('click', () => { SND.setMuted(!SND.isMuted()); G.mute.querySelector('button').setAttribute('aria-pressed', SND.isMuted()); G.mute.querySelector('button').textContent = SND.isMuted() ? '已静音' : '静音'; });
G.shutter.addEventListener('click', () => { const g = W.graph; if (g.mode !== 'off') return; g.mode = 'shots'; g.shots = []; g.shotT = W.T / 16; W.running = true; updateGroups(); });
function markAngle(key) { W.frozenKey = key; for (const b of G.angles.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.key === key && key !== 'go'); }
G.angles.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.key === 'go') { markAngle(null); W.running = true; return; }
  const btn = P.ANGLE_BUTTONS.find(x => x.key === b.dataset.key);
  W.running = false; W.theta = btn.angle % (2 * Math.PI); markAngle(btn.key);
});
function syncSliders() {
  const s = W.sliders;
  for (const inp of G.sliders.querySelectorAll('input')) s[inp.dataset.k] = +inp.value;
  const T = P.period(s.m, s.k);
  G.sliders.querySelector('[data-v=m]').textContent = s.m.toFixed(1) + ' kg';
  G.sliders.querySelector('[data-v=k]').textContent = s.k + ' N/m';
  G.sliders.querySelector('[data-v=A]').textContent = s.A.toFixed(1) + ' cm';
  G.sliders.querySelector('[data-v=T]').innerHTML = k1(`T=2\\pi\\sqrt{\\dfrac{m}{k}}=${T.toFixed(2)}\\ \\text{s}`);
  if (sceneId === 's7') { // 改周期时保持相位连续
    W.T = T; W.Atgt = s.A * PX_PER_CM;
  }
}
G.sliders.addEventListener('input', syncSliders);

// ---------- 笔与橡皮擦 ----------
const ink = $('#ink'), inkCtx = ink.getContext('2d'), strokes = new Map();
let tool = null, inkLast = null;
const myStrokes = () => { if (!strokes.has(cur)) strokes.set(cur, []); return strokes.get(cur); };
function drawInk() {
  if (!inkCtx) return;
  inkCtx.clearRect(0, 0, 1920, 1080);
  for (const s of strokes.get(cur) || []) {
    inkCtx.strokeStyle = s.color; inkCtx.lineWidth = s.width; inkCtx.lineCap = inkCtx.lineJoin = 'round';
    inkCtx.beginPath(); s.points.forEach(([x, y], i) => i ? inkCtx.lineTo(x, y) : inkCtx.moveTo(x, y)); inkCtx.stroke();
  }
}
function setTool(t) {
  tool = tool === t ? null : t;
  for (const k of ['pen', 'eraser']) $(`#nav [data-do=${k}]`).setAttribute('aria-pressed', tool === k);
  ink.classList.toggle('active', !!tool);
}
ink.addEventListener('pointerdown', e => {
  if (!tool) return; ink.setPointerCapture(e.pointerId); const p = toPage(e); inkLast = p;
  if (tool === 'pen') myStrokes().push({ color: COL.f, width: 5, points: [p] });
});
ink.addEventListener('pointermove', e => {
  if (!tool || !inkLast) return; const p = toPage(e);
  if (tool === 'pen') { myStrokes().at(-1).points.push(p); }
  else strokes.set(cur, eraseInk(myStrokes(), inkLast, p, 26));
  inkLast = p; drawInk();
});
for (const ev of ['pointerup', 'pointercancel']) ink.addEventListener(ev, () => { inkLast = null; });

// ---------- 翻幕 ----------
function go(d) { const i = Math.max(0, Math.min(SCENES.length - 1, cur + d)); if (i !== cur) enter(i); }
$('#nav').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  ({ prev: () => go(-1), next: () => go(1), pen: () => setTool('pen'), eraser: () => setTool('eraser') })[b.dataset.do]?.();
});
addEventListener('keydown', e => {
  if (['ArrowRight', 'PageDown'].includes(e.key)) { e.preventDefault(); go(1); }
  else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); go(-1); }
  else if (e.key === 'Escape' && tool) setTool(tool);
});

addEventListener('resize', fit);
fit(); syncSliders();
const start = +(new URLSearchParams(location.search).get('scene') || 0);
enter(Math.min(SCENES.length - 1, Math.max(0, start)));
requestAnimationFrame(frame);
window.__lec7 = { W, go, enter, SCENES, get cur() { return cur; } };
window.ready = true;
