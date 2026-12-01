// 第 7 讲 · 机械振动 —— 共用黑板框架（player/board.js）的内容模块。
// 「直接状态」接法：本模块自己管换幕（next/back/seek），翻页笔、目录、粉笔、板擦、倒带都用框架现成的。
// 小蔡 11-11 定：一进某一幕，这一幕的知识点在右侧板书栏全部显示，换幕清空；题目幕整屏只放题目。
// 舞台上的振子、曲线、圆是一个持续存在的「世界」，换幕时平滑变形，不重建。
import { squirclePath } from '../../player/squircle.js';
import { SCENES } from './content.js';
import * as P from './physics.js';
import * as SND from './audio.js';

const NX = 1450, NFONT = '"Kaiti SC","STKaiti","KaiTi","楷体",serif';
const COL = { ink: '#2E1519', ink2: '#5E4A47', ink3: '#97817C', line: '#EFC0B8', x: '#2563eb', v: '#2f9e5f', f: '#B81D2C', a: '#C27C0E' };
const LAYOUT = {
  s1: { px: 740, py: 290, ang: 90, leq: 300, r: 30 },
  s2: { px: 250, py: 400, ang: 0, leq: 470, r: 34 },
  s3: { px: 740, py: 160, ang: 90, leq: 420, r: 34 },
  s4: { px: 190, py: 165, ang: 90, leq: 355, r: 30 },
  s7: { px: 250, py: 400, ang: 0, leq: 470, r: 34 },
};
LAYOUT.s5 = LAYOUT.s6 = LAYOUT.s4;
const GRAPH = { x0: 300, x1: 940, cx: 1160 };
const PX_PER_CM = 22;
const GRAPH_SCENES = ['s4', 's5', 's6'];

const k1 = t => window.katex.renderToString(t, { throwOnError: false });
const unescape = t => t.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const texInline = s => s.replace(/\\\(([\s\S]+?)\\\)/g, (_, t) => k1(unescape(t)));

export function lec7Board() {
  let api = null, cur = 0, sceneId = 's0', layer = null, notesEl = null, paper = null;
  const swing = new Image(); swing.src = 'img/swing.jpg';
  const W = {
    osc: { px: 740, py: 290, ang: 90, leq: 300, r: 30, alpha: 0 }, tgt: { px: 740, py: 290, ang: 90, leq: 300, r: 30, alpha: 0 },
    A: 70, Atgt: null, theta: 0, thetaTgt: null, T: 1.6, running: true, lw: 2.4,
    pend: { alpha: 0, tgt: 0, t: 0 }, swing: 0, swingTgt: 0,
    dragging: null, showEnds: false, arrows: { x: false, v: false, f: false, a: false },
    graph: { mode: 'off', alpha: 0, tgt: 0, shots: [], shotT: 0, reveal: 0, circle: 0, circleTgt: 0 },
    flash: 0, sliders: { m: 1, k: 25, A: 8 }, releaseAt: null, phi: 0, angPanel: false, lap: 0, // lap：图上画两个周期，点在第几个周期（0 / 1）
  };

  // ---------- 本幕内的倒带：每个老师动作之前存一份状态，倒带只在这一幕里撤回，不跨幕 ----------
  let history = [];
  function snapshot() {
    return {
      A: W.A, theta: W.theta, running: W.running, showEnds: W.showEnds, T: W.T, arrows: { ...W.arrows }, sliders: { ...W.sliders },
      graph: { mode: W.graph.mode, shots: W.graph.shots.map(s => ({ ...s })), reveal: W.graph.reveal, circleTgt: W.graph.circleTgt, circle: W.graph.circle, shotT: W.graph.shotT, theta0: W.graph.theta0 },
      frozen: [...G.angles.querySelectorAll('button[aria-pressed=true]')].map(b => b.dataset.key)[0] || null, phi: W.phi, angPanel: W.angPanel, lap: W.lap,
      cells: [...G.table.querySelectorAll('td.cell')].map(td => td.classList.contains('open')),
    };
  }
  const record = () => { history.push(snapshot()); if (history.length > 200) history.shift(); };
  function restore(st) {
    Object.assign(W, { A: st.A, theta: st.theta, running: st.running, showEnds: st.showEnds, T: st.T, Atgt: null, thetaTgt: null, dragging: null });
    Object.assign(W.arrows, st.arrows); Object.assign(W.sliders, st.sliders); Object.assign(W.graph, st.graph);
    for (const b of G.toggles.querySelectorAll('button')) b.setAttribute('aria-pressed', W.arrows[b.dataset.k]);
    G.table.querySelectorAll('td.cell').forEach((td, i) => td.classList.toggle('open', st.cells[i]));
    for (const inp of G.sliders.querySelectorAll('input')) inp.value = W.sliders[inp.dataset.k];
    W.phi = st.phi; W.angPanel = st.angPanel; W.lap = st.lap;
    syncSliders(); markAngle(st.frozen); syncCtrl(); groups();
  }
  function undo() {
    if (!history.length) { api.say('已在本幕开头'); return; }
    restore(history.pop()); api.say('倒带');
  }

  // ---------- 舞台上的 HTML 部件（放在一个按 1920×1080 排版、随框架缩放的层里） ----------
  const G = {};
  function grp(id, style, html) { const d = document.createElement('div'); d.className = 'l7-grp'; d.id = 'l7-' + id; d.style.cssText = style; d.innerHTML = html; layer.appendChild(d); G[id] = d; return d; }
  function buildLayer(stage) {
    layer = document.createElement('div'); layer.className = 'l7-layer'; stage.appendChild(layer);
    grp('mute', 'left:1250px;top:110px', '<button>静音</button>');
    grp('toggles', 'left:760px;top:110px;display:flex;gap:10px', ['x:位移', 'v:速度', 'f:弹力', 'a:加速度'].map(s => { const [k, n] = s.split(':'); return `<button data-k="${k}" aria-pressed="false">${n}</button>`; }).join(''));
    grp('table', 'left:110px;top:600px;width:1290px', `<div class="cap2">以向右为正方向</div><table><tr><th>过程</th>${P.TABLE_COLS.map(c => `<th>${c}</th>`).join('')}</tr>${P.TABLE_ROWS.map(([a, b]) => { const r = P.processRow(a, b); return `<tr><td>${a}→${b}</td>${P.TABLE_COLS.map(c => `<td class="cell">${r[c]}</td>`).join('')}</tr>`; }).join('')}</table>`);
    grp('shutter', 'left:300px;top:790px', '<button class="big">📷 拍照</button>');
    grp('single', 'left:300px;top:790px', '<button class="big">显示图像</button>');
    grp('release', 'left:668px;top:820px', '<button class="big">从原长释放</button>');
    const PHIS = [['0', 0, '0'], ['pi2', Math.PI / 2, '\\tfrac{\\pi}{2}'], ['pi', Math.PI, '\\pi'], ['p32', 3 * Math.PI / 2, '\\tfrac{3\\pi}{2}']];
    grp('ctrl', 'left:300px;top:800px;display:flex;gap:10px;align-items:center', `<button data-k="play">暂停</button><span class="full sep">初相 ${k1('\\varphi')}</span>${PHIS.map(([key, v, t]) => `<button class="full phi" data-phi="${key}" data-v="${v}" aria-pressed="${key === '0'}">${k1(t)}</button>`).join('')}<button class="full" data-k="ang" aria-pressed="false">角度 ▾</button>`);
    grp('angles', 'left:300px;top:880px;width:1100px', `<div class="row">${P.ANGLE_BUTTONS.map(b => `<button data-key="${b.key}" aria-pressed="false"><span class="big">${k1(b.tex)}</span><span class="sm">用时 ${k1(b.time)}</span><span class="sm">${k1('x=' + b.x)}</span></button>`).join('')}</div>`);
    grp('sliders', 'left:110px;top:600px;width:1290px', `
      <div class="s"><span>质量 ${k1('m')}</span><input type="range" data-k="m" min="0.5" max="4" step="0.1" value="1"><span class="val" data-v="m"></span></div>
      <div class="s"><span>劲度系数 ${k1('k')}</span><input type="range" data-k="k" min="10" max="80" step="1" value="25"><span class="val" data-v="k"></span></div>
      <div class="s"><span>振幅 ${k1('A')}</span><input type="range" data-k="A" min="2" max="12" step="0.5" value="8"><span class="val" data-v="A"></span></div>
      <div class="readout" data-v="T"></div>`);
    paper = document.createElement('article'); paper.className = 'l7-paper'; paper.innerHTML = '<div class="lab"><b></b></div><div class="pbody"></div>'; layer.appendChild(paper);
    notesEl = document.createElement('div'); notesEl.className = 'bd-notes'; notesEl.style.width = (1845 - NX) + 'px'; notesEl.style.fontFamily = NFONT; stage.appendChild(notesEl); // 宽度右边留出共用「随堂黑板」入口

    G.toggles.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; record(); const k = b.dataset.k; W.arrows[k] = !W.arrows[k]; b.setAttribute('aria-pressed', W.arrows[k]); });
    G.table.addEventListener('click', e => { const td = e.target.closest('td.cell'); if (td) { record(); td.classList.toggle('open'); } });
    G.mute.addEventListener('click', () => { SND.setMuted(!SND.isMuted()); const b = G.mute.querySelector('button'); b.setAttribute('aria-pressed', SND.isMuted()); b.textContent = SND.isMuted() ? '已静音' : '静音'; });
    G.shutter.addEventListener('click', () => { const g = W.graph; if (g.mode !== 'off') return; record(); g.mode = 'shots'; g.shots = []; g.shotT = W.T / 16; W.running = true; groups(); });
    G.release.addEventListener('click', () => { record(); W.running = false; W.Atgt = 120; W.thetaTgt = Math.PI / 2; W.releaseAt = 0.8; }); // 回到原长（最高点）停一下，再从静止释放
    G.single.addEventListener('click', () => { const g = W.graph; if (g.mode !== 'strip') return; record(); g.mode = 'live'; g.reveal = 0; g.circleTgt = 0; W.running = true; groups(); }); // 照片收起，换成两个周期的干净图像
    G.ctrl.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; record();
      if (b.dataset.k === 'play') { W.running = !W.running; if (W.running) markAngle(null); }
      else if (b.dataset.k === 'ang') { W.angPanel = !W.angPanel; }
      else if (b.dataset.phi) { W.phi = +b.dataset.v; W.theta = W.phi; W.lap = 0; markAngle(null); } // 换初相：从 t = 0 重新开始
      syncCtrl(); groups();
    });
    G.angles.addEventListener('click', e => { // 从平衡位置出发（φ = 0）转过这个角度，停住
      const b = e.target.closest('button'); if (!b) return; record();
      const btn = P.ANGLE_BUTTONS.find(x => x.key === b.dataset.key);
      W.phi = 0; W.lap = 0; W.running = false; W.theta = btn.angle >= 2 * Math.PI ? 2 * Math.PI - 1e-4 : btn.angle; markAngle(btn.key); syncCtrl();
    });
    let sliderRec = 0;
    G.sliders.addEventListener('pointerdown', () => { record(); sliderRec = performance.now(); });
    G.sliders.addEventListener('input', () => { if (performance.now() - sliderRec > 1500) { record(); } sliderRec = performance.now(); syncSliders(); });
    syncSliders();
  }
  function markAngle(key) { for (const b of G.angles.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.key === key); }
  function syncCtrl() {
    G.ctrl.querySelector('[data-k=play]').textContent = W.running ? '暂停' : '播放';
    for (const b of G.ctrl.querySelectorAll('.phi')) b.setAttribute('aria-pressed', Math.abs(+b.dataset.v - W.phi) < 1e-9);
    G.ctrl.querySelector('[data-k=ang]').setAttribute('aria-pressed', W.angPanel);
  }
  function syncSliders() {
    const s = W.sliders;
    for (const inp of G.sliders.querySelectorAll('input')) s[inp.dataset.k] = +inp.value;
    const T = P.period(s.m, s.k);
    G.sliders.querySelector('[data-v=m]').textContent = s.m.toFixed(1) + ' kg';
    G.sliders.querySelector('[data-v=k]').textContent = s.k + ' N/m';
    G.sliders.querySelector('[data-v=A]').textContent = s.A.toFixed(1) + ' cm';
    G.sliders.querySelector('[data-v=T]').innerHTML = k1(`T=2\\pi\\sqrt{\\dfrac{m}{k}}=${T.toFixed(2)}\\ \\text{s}`);
    if (sceneId === 's7') { W.T = T; W.Atgt = s.A * PX_PER_CM; }
  }
  function groups() {
    const g = W.graph, show = {
      mute: ['s2', 's4'].includes(sceneId), toggles: sceneId === 's2', table: sceneId === 's2', sliders: sceneId === 's7',
      shutter: sceneId === 's4' && g.mode === 'off',
      single: sceneId === 's4' && g.mode === 'strip' && g.reveal >= 1,
      release: sceneId === 's3',
      ctrl: GRAPH_SCENES.includes(sceneId) && g.mode === 'live' && g.reveal >= 1,
      angles: sceneId === 's4' && g.mode === 'live' && g.reveal >= 1 && W.angPanel,
    };
    G.ctrl.dataset.full = sceneId === 's4'; // 镜 5、镜 6 只留暂停 / 播放
    for (const k in G) G[k].classList.toggle('on', !!show[k]);
  }

  // ---------- 板书栏：框架同一套样式，一进幕全部写好 ----------
  function showNotes(items) {
    notesEl.innerHTML = (items || []).map(([h, b], i) => {
      const body = b.replace(/\\\(([\s\S]+?)\\\)/g, (_, t) => '$' + t + '$');
      const html = api.texHTML(body.replace(/<br>/g, '\u0001')).replace(/\u0001/g, '<br>');
      return `<div class="bd-note-line">${String.fromCharCode(0x2460 + i)} <span class="l7-nh">${api.texHTML(h.replace(/\\\(([\s\S]+?)\\\)/g, (_, t) => '$' + t + '$'))}</span>：${html}</div>`;
    }).join('');
  }

  // ---------- 换幕 ----------
  function go(k) {
    cur = Math.max(0, Math.min(SCENES.length - 1, k)); history = [];
    const sc = SCENES[cur];
    sceneId = sc.kind === 'problem' ? 'problem' : sc.id;
    showNotes(sc.kind === 'stage' ? sc.knowledge : []);
    paper.classList.toggle('on', sc.kind === 'problem');
    if (sc.kind === 'problem') renderProblem(sc);
    setupWorld(sceneId);
    groups();
    api.sync(cur, 0);
  }
  function setupWorld(id) {
    const lay = LAYOUT[id];
    if (lay) Object.assign(W.tgt, lay, { alpha: 1 }); else W.tgt.alpha = 0;
    W.pend.tgt = id === 's1' ? 1 : 0; W.swingTgt = id === 's1' ? 1 : 0;
    W.dragging = null; SND.dragStop(); W.thetaTgt = null; W.releaseAt = null; markAngle(null); W.angPanel = false;
    if (id === 'problem' || id === 's0') return;
    const g = W.graph, graphScene = GRAPH_SCENES.includes(id);
    g.tgt = graphScene ? 1 : 0;
    if (!graphScene) g.circleTgt = 0;
    if ((id === 's5' || id === 's6') && g.mode !== 'live') { g.mode = 'live'; g.reveal = 1; }
    if (graphScene && g.mode === 'live') g.circleTgt = id === 's5' ? 0 : 1; // 读图那一幕不要圆
    if (id === 's1') { W.Atgt = 70; W.T = 1.6; W.running = true; W.showEnds = false; }
    if (id === 's2') { W.Atgt = 0; W.T = 2.0; W.running = true; W.showEnds = false; }
    if (id === 's3') { W.running = false; W.Atgt = 120; W.thetaTgt = Math.PI / 2; W.T = 1.8; W.showEnds = false; } // 停在原长处，等老师按「从原长释放」
    if (graphScene) { W.Atgt = 150; W.T = 2.4; W.running = true; if (G.ctrl) syncCtrl(); }
    if (id === 's7') { W.Atgt = W.sliders.A * PX_PER_CM; W.T = P.period(W.sliders.m, W.sliders.k); W.running = true; }
  }
  function renderProblem(sc) {
    paper.querySelector('.lab b').textContent = sc.label;
    const body = paper.querySelector('.pbody'); body.innerHTML = texInline(sc.html.replace(/\s+([B-D]．)/g, '<br>$1')); // 讲义里同一行的几个选项，显示时各占一行
    const fit = () => {
      let size = 36; body.style.fontSize = size + 'px';
      while (body.scrollHeight > paper.clientHeight - 150 && size > 22) body.style.fontSize = --size + 'px';
      paper.toggleAttribute('data-overflow', body.scrollHeight > paper.clientHeight - 150);
    };
    fit(); for (const im of body.querySelectorAll('img')) if (!im.complete) im.addEventListener('load', fit, { once: true });
  }

  // ---------- 几何与绘制 ----------
  const sgn = ang => Math.cos(ang * Math.PI / 180) - Math.sin(ang * Math.PI / 180); // 正方向：水平向右、竖直向上
  function geom() {
    const o = W.osc, a = o.ang * Math.PI / 180, u = [Math.cos(a), Math.sin(a)], n = [-Math.sin(a), Math.cos(a)];
    const x = P.position(W.A, W.theta), d = o.leq + sgn(o.ang) * x;
    return { o, u, n, x, eq: [o.px + u[0] * o.leq, o.py + u[1] * o.leq], b: [o.px + u[0] * d, o.py + u[1] * d] };
  }
  function arrow(c, x1, y1, x2, y2, color, w = 5, head = 16) {
    const len = Math.hypot(x2 - x1, y2 - y1); if (len < 3) return;
    const ux = (x2 - x1) / len, uy = (y2 - y1) / len, h = Math.min(head, len * 0.6);
    c.strokeStyle = c.fillStyle = color; c.lineWidth = w; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2 - ux * h * 0.8, y2 - uy * h * 0.8); c.stroke();
    c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - ux * h - uy * h * 0.55, y2 - uy * h + ux * h * 0.55);
    c.lineTo(x2 - ux * h + uy * h * 0.55, y2 - uy * h - ux * h * 0.55); c.closePath(); c.fill();
  }
  function ball(c, x, y, r, alpha = 1) {
    const save = c.globalAlpha; c.globalAlpha = save * alpha;
    const gr = c.createRadialGradient(x - r * .35, y - r * .35, r * .1, x, y, r);
    gr.addColorStop(0, '#7a6662'); gr.addColorStop(1, COL.ink);
    c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.globalAlpha = save;
  }
  function support(c, x, y, u, n, len = 130) {
    c.strokeStyle = COL.ink2; c.lineWidth = 4;
    c.beginPath(); c.moveTo(x - n[0] * len / 2, y - n[1] * len / 2); c.lineTo(x + n[0] * len / 2, y + n[1] * len / 2); c.stroke();
    c.lineWidth = 2;
    for (let s = -len / 2 + 8; s < len / 2; s += 16) {
      const bx = x + n[0] * s, by = y + n[1] * s;
      c.beginPath(); c.moveTo(bx, by); c.lineTo(bx - u[0] * 14 - n[0] * 10, by - u[1] * 14 - n[1] * 10); c.stroke();
    }
  }
  function spring(c, x0, y0, x1, y1, n, lw) {
    const len = Math.hypot(x1 - x0, y1 - y0), u = [(x1 - x0) / len, (y1 - y0) / len];
    const coils = Math.max(7, Math.min(13, Math.round(len / 24))), amp = 18, lead = 18, body = len - 2 * lead;
    c.strokeStyle = COL.ink2; c.lineWidth = lw; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + u[0] * lead, y0 + u[1] * lead);
    for (let i = 1; i <= coils * 2; i++) {
      const t = lead + body * (i - 0.5) / (coils * 2), s = i % 2 ? amp : -amp;
      c.lineTo(x0 + u[0] * t + n[0] * s, y0 + u[1] * t + n[1] * s);
    }
    c.lineTo(x1 - u[0] * lead, y1 - u[1] * lead); c.lineTo(x1, y1); c.stroke();
  }
  function dashed(c, x0, y0, x1, y1, color = COL.ink3, w = 2) {
    c.save(); c.setLineDash([8, 8]); c.strokeStyle = color; c.lineWidth = w;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.restore();
  }
  const L = (c, s, x, y, color = COL.ink, size = 28) => api.tex(c, '$' + s + '$', x, y + size * 0.35, { size, color, align: 'center' });

  function drawOscillator(c) {
    const g = geom(), { o, u, n, b } = g;
    if (o.alpha < 0.01) return g;
    c.save(); c.globalAlpha = o.alpha;
    const horiz = Math.cos(o.ang * Math.PI / 180) ** 2;
    if (horiz > 0.05) {
      c.globalAlpha = o.alpha * horiz; c.strokeStyle = COL.ink2; c.lineWidth = 3;
      const fy = o.r + 2;
      c.beginPath(); c.moveTo(o.px + n[0] * fy, o.py + n[1] * fy); c.lineTo(o.px + u[0] * (o.leq + 360) + n[0] * fy, o.py + u[1] * (o.leq + 360) + n[1] * fy); c.stroke();
      c.globalAlpha = o.alpha;
    }
    support(c, o.px, o.py, u, n);
    spring(c, o.px, o.py, b[0] - u[0] * o.r, b[1] - u[1] * o.r, n, W.lw);
    ball(c, b[0], b[1], o.r);
    c.restore();
    return g;
  }
  function drawS2(c, g) { // 水平振子：O、A、B 标记与四种箭头
    if (sceneId !== 's2' || W.osc.alpha < 0.9) return;
    const { eq, b } = g, r = W.osc.r, base = eq[1] + r;
    c.strokeStyle = COL.ink3; c.lineWidth = 2; c.beginPath(); c.moveTo(eq[0], base - 6); c.lineTo(eq[0], base + 16); c.stroke();
    L(c, 'O', eq[0], base + 44);
    if (W.showEnds && W.A > 8 && !W.dragging) {
      for (const s of [-1, 1]) dashed(c, eq[0] + s * W.A, base - 2 * r - 10, eq[0] + s * W.A, base + 16);
      L(c, 'A', eq[0] - W.A, base + 44); L(c, 'B', eq[0] + W.A, base + 44);
    }
    const omega = 2 * Math.PI / W.T, x = P.position(W.A, W.theta);
    const v = W.dragging ? 0 : P.velocity(W.A, omega, W.theta), acc = -omega * omega * x;
    const rows = { x: base + 82, f: b[1] - r - 30, a: b[1] - r - 72, v: b[1] - r - 114 };
    if (W.arrows.x) { arrow(c, eq[0], rows.x, eq[0] + x, rows.x, COL.x); if (Math.abs(x) > 6) L(c, 'x', eq[0] + x + Math.sign(x) * 24, rows.x, COL.x); }
    if (W.arrows.v) { arrow(c, b[0], rows.v, b[0] + v * 0.25, rows.v, COL.v); if (Math.abs(v * 0.25) > 6) L(c, 'v', b[0] + v * 0.25 + Math.sign(v) * 24, rows.v, COL.v); }
    if (W.arrows.f) { arrow(c, b[0], rows.f, b[0] - x * 0.8, rows.f, COL.f); if (Math.abs(x) > 8) L(c, 'F', b[0] - x * 0.8 - Math.sign(x) * 26, rows.f, COL.f); }
    if (W.arrows.a) { arrow(c, b[0], rows.a, b[0] + acc * 0.08, rows.a, COL.a); if (Math.abs(acc * 0.08) > 6) L(c, 'a', b[0] + acc * 0.08 + Math.sign(acc) * 24, rows.a, COL.a); }
  }
  function drawS1Extras(c) {
    if (W.swing > 0.01 && swing.complete && swing.naturalWidth) {
      c.save(); c.globalAlpha = W.swing; squirclePath(c, 110, 400, 390, 260, 20); c.clip(); c.drawImage(swing, 0, 40, 960, 640, 110, 400, 390, 260); c.restore();
    }
    const p = W.pend; if (p.alpha < 0.01) return;
    const qx = 1170, qy = 290, len = 360, th = 0.3 * Math.sin(2 * Math.PI * p.t / 2.0);
    c.save(); c.globalAlpha = p.alpha;
    support(c, qx, qy, [0, 1], [1, 0], 110);
    dashed(c, qx, qy, qx, qy + len + 40, COL.line);
    const bx = qx + len * Math.sin(th), by = qy + len * Math.cos(th);
    c.strokeStyle = COL.ink2; c.lineWidth = 2.5; c.beginPath(); c.moveTo(qx, qy); c.lineTo(bx, by); c.stroke();
    ball(c, bx, by, 28);
    c.restore();
    if (sceneId === 's1') for (const [s, x] of [['秋千', 305], ['竖直弹簧振子', 740], ['单摆', 1170]]) api.tex(c, s, x, 740, { size: 26, color: COL.ink2, align: 'center' });

  }
  function drawOAB(c) { // 镜 3 竖直弹簧振子：标出 O（平衡位置）、B（最高点，即弹簧原长处）、A（最低点）；镜 1 不标（小蔡定）
    if (sceneId !== 's3' || W.osc.alpha < 0.9 || W.A < 8 || W.releaseAt != null) return;
    const { eq } = geom(), x0 = W.osc.px + W.osc.r + 14;
    for (const [name, y] of [['B', eq[1] - W.A], ['O', eq[1]], ['A', eq[1] + W.A]]) { dashed(c, x0, y, x0 + 46, y, COL.ink3, 1.5); L(c, name, x0 + 70, y); }
  }
  const graphY = (eqY, theta) => eqY - P.position(W.A, theta);
  function drawGraph(c, geo, dt) {
    const g = W.graph; if (g.alpha < 0.01) return;
    const eqY = geo.eq[1], { x0, x1, cx } = GRAPH;
    c.save(); c.globalAlpha = g.alpha;
    arrow(c, x0, eqY, x1 + 30, eqY, COL.ink2, 2.5, 14); arrow(c, x0, eqY + 190, x0, eqY - 200, COL.ink2, 2.5, 14);
    L(c, 't', x1 + 34, eqY - 26); L(c, 'x', x0 - 26, eqY - 200); L(c, 'O', x0 - 22, eqY + 24);
    dashed(c, x0, eqY - W.A, x1, eqY - W.A, COL.line, 1.5); dashed(c, x0, eqY + W.A, x1, eqY + W.A, COL.line, 1.5);
    if (g.mode === 'shots') for (const s of g.shots) ball(c, s.x, s.y, 10, 0.6);
    if (g.mode === 'strip') {
      if (g.reveal < 1) g.reveal = Math.min(1, g.reveal + dt / 1.6);
      const step = (x1 - x0) / 32, xEnd = x0 + (x1 - x0) * g.reveal; // 相邻两张照片相隔 T/16，对应 2π/16
      c.strokeStyle = COL.ink; c.lineWidth = 3; c.beginPath();
      for (let x = x0; x <= xEnd; x += 2) { const y = eqY - P.position(W.A, g.theta0 + (x - x0) / step * (2 * Math.PI / 16)); x === x0 ? c.moveTo(x, y) : c.lineTo(x, y); }
      c.stroke();
      for (const s of g.shots) ball(c, s.x, s.y, 10, 0.75);
    }
    if (g.mode === 'live') { // 单个周期：横轴 0～T 固定，点沿曲线走，走完从头来
      if (g.reveal < 1) g.reveal = Math.min(1, g.reveal + dt / 0.9);
      const T = W.T, w = 2 * Math.PI / T, phi = W.phi, tx = t => x0 + (x1 - x0) * t / (2 * T); // 横轴 0～2T，和拍照一致
      const tNow = W.lap * T + ((((W.theta - phi) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / w;
      for (let k = 1; k <= 4; k++) {
        const x = tx(k * T / 2); c.strokeStyle = COL.ink2; c.lineWidth = 2; c.beginPath(); c.moveTo(x, eqY - 7); c.lineTo(x, eqY + 7); c.stroke();
      }
      const xEnd = x0 + (x1 - x0) * g.reveal;
      c.strokeStyle = COL.ink; c.lineWidth = 3.5; c.beginPath();
      for (let x = x0; x <= xEnd; x += 2) { const y = eqY - P.position(W.A, w * (x - x0) / (x1 - x0) * 2 * T + phi); x === x0 ? c.moveTo(x, y) : c.lineTo(x, y); }
      c.stroke();
      // 刻度字自己找空地：依次试 正下方、左下、右下、正上方，选第一个不被曲线穿过的位置（不再垫底色遮曲线）
      const curveY = x => eqY - P.position(W.A, w * (x - x0) / (x1 - x0) * 2 * T + phi);
      const clear = (cx, cy) => { for (let xx = cx - 22; xx <= cx + 22; xx += 4) { const yy = curveY(xx); if (yy > cy - 26 && yy < cy + 26) return false; } return true; };
      for (let k = 1; k <= 4; k++) {
        const x = tx(k * T / 2), spots = [[x, eqY + 36], [x - 30, eqY + 36], [x + 30, eqY + 36], [x, eqY - 36], [x - 30, eqY - 36], [x + 30, eqY - 36]];
        const [lx, ly] = spots.find(([sx, sy]) => sx <= x1 + 30 && clear(sx, sy)) || spots[0];
        L(c, ['\\tfrac{T}{2}', 'T', '\\tfrac{3T}{2}', '2T'][k - 1], lx, ly - 2, COL.ink2, 24);
      }
      if (g.reveal < 1) for (const s of g.shots) ball(c, s.x, s.y, 10, 0.4 * (1 - g.reveal));
      if (g.reveal >= 1 && g.circleTgt === 0 && (sceneId === 's4' || sceneId === 's6')) g.circleTgt = 1;
      const yNow = graphY(eqY, W.theta), xNow = tx(tNow);
      if (!W.running) dashed(c, xNow, yNow, xNow, eqY, COL.ink3, 1.5); // 停住时竖一条虚线到 t 轴，方便读时刻
      c.fillStyle = COL.ink; c.beginPath(); c.arc(xNow, yNow, 8, 0, Math.PI * 2); c.fill();
      if (g.circle > 0.01) {
        c.globalAlpha = g.alpha * g.circle;
        const A = W.A, px = cx + A * Math.cos(W.theta), py = eqY - A * Math.sin(W.theta);
        c.strokeStyle = COL.ink2; c.lineWidth = 2.5; c.beginPath(); c.arc(cx, eqY, A, 0, Math.PI * 2); c.stroke();
        dashed(c, cx - A - 20, eqY, cx + A + 20, eqY, COL.line, 1.5);
        if (phi) { dashed(c, cx, eqY, cx + A * Math.cos(phi), eqY - A * Math.sin(phi), COL.ink3, 1.5); L(c, '\\varphi', cx + 58 * Math.cos(phi / 2), eqY - 58 * Math.sin(phi / 2), COL.ink3, 24); }
        c.strokeStyle = COL.ink3; c.lineWidth = 2; c.beginPath(); c.moveTo(cx, eqY); c.lineTo(px, py); c.stroke();
        c.beginPath(); c.arc(cx, eqY, 34, 0, -(((W.theta % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)), true); c.stroke();
        c.fillStyle = COL.ink; c.beginPath(); c.arc(cx, eqY, 5, 0, Math.PI * 2); c.fill();
        dashed(c, geo.b[0] + W.osc.r + 6, yNow, Math.max(px, xNow), yNow, COL.ink3, 2);
        ball(c, px, py, 14);
      } else dashed(c, geo.b[0] + W.osc.r + 6, yNow, xNow, yNow, COL.ink3, 2);
    }
    c.restore();
  }
  function stepShots(dt) { // 镜 4：每隔 T/16 拍一张，排满 2.5 个周期后连成曲线
    const g = W.graph; if (g.mode !== 'shots') return;
    g.shotT += dt;
    const every = W.T / 16, total = 32; // 每周期 16 张，拍满两个周期
    while (g.shotT >= every && g.shots.length <= total) {
      g.shotT -= every;
      const k = g.shots.length, eqY = geom().eq[1];
      if (k === 0) g.theta0 = W.theta;
      g.shots.push({ x: GRAPH.x0 + (GRAPH.x1 - GRAPH.x0) * k / total, y: graphY(eqY, W.theta) });
      W.flash = 1; SND.shutter();
      if (k === total) { g.mode = 'strip'; g.reveal = 0; groups(); } // 照片按时间排开，接着用曲线串起来
    }
  }
  function drawNotesFrame(c) {
    const has = notesEl.children.length > 0;
    notesEl.style.display = has ? '' : 'none';
    if (!has) return;
    c.save();
    c.strokeStyle = 'rgba(184,29,44,.18)'; c.lineWidth = 2; c.beginPath(); c.moveTo(NX - 24, 70); c.lineTo(NX - 24, 1030); c.stroke();
    c.font = `600 22px ${NFONT}`; c.fillStyle = 'rgba(151,129,124,.9)'; c.fillText('板书', NX, 100);
    c.restore();
    const { ox, oy, scale } = api.view();
    notesEl.style.transform = `translate(${ox + NX * scale}px,${oy + 122 * scale}px) scale(${scale})`;
    notesEl.style.fontSize = '28px';
    const avail = 1000 - 150 - 60;
    if (notesEl.offsetHeight > avail) notesEl.style.fontSize = (28 * Math.max(0.62, avail / notesEl.offsetHeight)).toFixed(2) + 'px';
    notesEl.toggleAttribute('data-overflow', notesEl.offsetHeight > avail + 1);
  }

  const ease = (cur, tgt, dt, tau = 0.2) => cur + (tgt - cur) * (1 - Math.exp(-dt / tau));
  let lastDt = 0;
  return {
    acts: SCENES.map(s => ({ name: s.title || s.label, steps: [{ id: 'next', hint: '下一幕', auto: () => [{ at: 0, call: () => go(cur + 1) }] }] })),
    notes: false,
    mount({ stage }) { buildLayer(stage); },
    attach(a) {
      api = a;
      const start = +(new URLSearchParams(location.search).get('scene') || 0);
      go(start);
      window.__lec7 = { W, go, SCENES, get cur() { return cur; } };
    },
    back() { undo(); },
    seek(k) { go(k); },
    restart() { go(cur); },
    truncate() {},
    // 镜 2：拖动振子
    hit(x, y) {
      if (sceneId !== 's2' || api.chalkOn) return null;
      const { b, o } = geom();
      return Math.hypot(x - b[0], y - b[1]) <= o.r + 40 ? { kind: 'ball' } : null;
    },
    grab(h, x, y) {
      record();
      const { u, o } = geom(), along = (x - o.px) * u[0] + (y - o.py) * u[1];
      W.dragging = { off: along - (o.leq + P.position(W.A, W.theta)), lastX: P.position(W.A, W.theta), lastT: performance.now() };
      W.Atgt = null; W.running = false; W.showEnds = false;
    },
    drag(h, x, y) {
      const d = W.dragging; if (!d) return;
      const { u, o } = geom();
      const xx = Math.max(-300, Math.min(300, (x - o.px) * u[0] + (y - o.py) * u[1] - o.leq - d.off));
      W.A = Math.abs(xx); W.theta = xx >= 0 ? Math.PI / 2 : 3 * Math.PI / 2;
      const now = performance.now(), speed = Math.abs(xx - d.lastX) / Math.max(1, now - d.lastT) / 0.8;
      d.lastX = xx; d.lastT = now; SND.dragTone(Math.abs(xx) / 300, speed);
    },
    release(h, T, cancelled = false) {
      if (!W.dragging) return;
      const r = P.releaseFromRest(P.position(W.A, W.theta));
      W.A = r.A; W.theta = r.theta; W.dragging = null;
      if (!cancelled) W.running = true;
      W.showEnds = true;
      SND.dragStop(); if (!cancelled && r.A > 4) SND.thump();
    },
    togglePause() {
      const sc = SCENES[cur];
      if (!sc || sc.kind !== 'stage') return false;
      record();
      W.running = !W.running;
      if (W.running) markAngle(null);
      syncCtrl();
      groups();
      api?.say(W.running ? '▶ 继续' : '⏸ 已定格（双指继续）');
      return true;
    },
    sim(dt) {
      lastDt = dt;
      const o = W.osc, t = W.tgt;
      for (const k of ['px', 'py', 'ang', 'leq', 'r', 'alpha']) o[k] = ease(o[k], t[k], dt, k === 'alpha' ? 0.15 : 0.22);
      if (W.Atgt != null) { W.A = ease(W.A, W.Atgt, dt, 0.35); if (Math.abs(W.A - W.Atgt) < 0.2) { W.A = W.Atgt; W.Atgt = null; } }
      if (W.thetaTgt != null) { const d = ((W.thetaTgt - W.theta) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI; W.theta += d * (1 - Math.exp(-dt / 0.25)); }
      if (W.releaseAt != null && (W.releaseAt -= dt) <= 0) { W.releaseAt = null; W.thetaTgt = null; W.theta = Math.PI / 2; W.A = 120; W.Atgt = null; W.running = true; }
      if (W.running && !W.dragging) {
        const u = th => (((th - W.phi) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), u0 = u(W.theta);
        W.theta = P.advance(W.theta, 2 * Math.PI / W.T, dt);
        if (u(W.theta) < u0) W.lap ^= 1; // 走完一个周期，换到另一个周期
      }
      W.pend.alpha = ease(W.pend.alpha, W.pend.tgt, dt, 0.15); W.pend.t += dt; W.swing = ease(W.swing, W.swingTgt, dt, 0.15);
      const g = W.graph; g.alpha = ease(g.alpha, g.tgt, dt, 0.15); g.circle = ease(g.circle, g.circleTgt, dt, 0.2);
      if (sceneId === 's7') { const s = W.sliders; W.lw = 1.6 + s.k / 22; W.tgt.r = 22 + 12 * Math.cbrt(s.m); } else W.lw = 2.4;
      stepShots(dt);
      if (GRAPH_SCENES.includes(sceneId)) groups();
    },
    render(c) {
      const { ox, oy, scale } = api.view();
      layer.style.transform = `translate(${ox}px,${oy}px) scale(${scale})`;
      drawNotesFrame(c);
      const sc = SCENES[cur];
      if (sc.kind === 'title') {
        api.tex(c, '机械振动', 960, 520, { size: 150, color: COL.ink, weight: 600, align: 'center', font: '"Songti SC","Source Han Serif SC",serif' });
        api.tex(c, '高二精创 · 第 11 讲', 960, 640, { size: 30, color: COL.ink3, align: 'center' });
        return;
      }
      if (sc.kind === 'problem') return;
      drawS1Extras(c);
      const geo = drawOscillator(c);
      drawOAB(c);
      drawS2(c, geo);
      drawGraph(c, geo, lastDt);
      if (W.flash > 0.01) { c.fillStyle = `rgba(255,255,255,${W.flash * 0.7})`; c.fillRect(0, 0, 1426, 1080); W.flash *= Math.exp(-lastDt / 0.06); }
    },
  };
}
