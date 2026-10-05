// 「什么是波」黑板：画面跟着老师的手走，所有操作一根手指或一支笔就能完成。
//   第一幕 一个点：点一下 → 小球；按住往下拉 → 弹簧、回复力箭头；松手 → 振动；从小球往左划 → 纸带画出振动图
//   第二幕 一排点：划一条长横线 → 一排小球（介质）；抓住最左边的球上下抖 → 波传出去；点一个球 → 它只在原地振
//   第三幕 横波和纵波：抓住波源左右抖 → 纵波（疏密相间）；再上下抖 → 横波
//   第四幕 没有介质就没有波：竖着一刀切断 → 振动过不去；横着一笔接上 → 又传过去
//   第五幕 两张图从哪来：一笔圈住整排小球 → 拍下波形图；在某个球下面竖着划一笔 → 长出这个球的振动图
// 画面 = 时间 T 的函数：小球、波源的运动按时间记下来，倒带就是把时间往回拨，擦除就是退回到那样东西画出来之前。
// 波用「延迟」模型：第 i 个球重复波源 i·d 秒之前的动作（d = 间距 / 波速）——后面的点重复前面的点，只是晚一点。
const PI = Math.PI;
const C = { accent: '#B81D2C', deep: '#8C2A2C', soft: '#D9635C', ink: '#2E1519', ink2: '#5E4A47', ink3: '#97817C', tint: '#F5DCC4', line: '#EFC0B8', bg: '#FDF6F0', gold: '#C27C0E', blue: '#2563eb' };
const FONT = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';

// 第一幕
const BX = 1360, BY = 380, CEIL = 110, BR = 46, W1 = 2 * PI / 1.6, G1 = 0;          // 小球的家、天花板、半径、角频率、阻尼（0：理想的简谐振动，振幅不衰减）
const SX0 = 140, SX1 = BX - 110, SPX = 120;                                        // 纸带左右端、纸速（像素/秒）
// 第二幕起
const RY = 760, RY5 = 300, RX0 = 200, NB = 40, GAP = 38, V = 290, DLY = GAP / V;    // 绳的高度（第五幕上移到 RY5）、左端、球数、间距、波速、相邻两球的延迟
const LX = 34;                                                                     // 纵波时小球前后偏移的上限（超过就像橡皮筋一样拉不动）
const GY1 = 600, GY2 = 890, GS = 0.72;                                              // 第五幕：波形图、振动图的中线，纵向缩放

export function waveBoard() {
  let api = null;
  // ── 记录（倒带靠它）──
  let ev = [];                     // { t, type, ... }
  let ballS = [];                  // { t, y, v }：小球偏离平衡位置的位移（向下为正）
  let srcS = [];                   // { t, ux, uy }：波源的位移（uy 向上为正，ux 向右为正）
  // ── 「活」状态（随时可从记录恢复）──
  let ball = { y: 0, v: 0, grab: false, fy: 0, maxPull: 0 };
  let src = { ux: 0, uy: 0, grab: false, axis: null, gx: 0, gy: 0, fx: 0, fy: 0, motor: null };
  const last = (type, T) => { let r = null; for (const e of ev) if (e.type === type && e.t <= T) r = e; return r; };
  const has = (type, T) => !!last(type, T);
  const sampleAt = (arr, t, key) => {
    if (!arr.length || t < arr[0].t) return 0;
    if (t >= arr[arr.length - 1].t) return arr[arr.length - 1][key];
    let lo = 0, hi = arr.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; arr[m].t <= t ? lo = m : hi = m; }
    const A = arr[lo], B = arr[hi], p = (t - A.t) / (B.t - A.t || 1);
    return A[key] + (B[key] - A[key]) * p;
  };
  const ballY = T => sampleAt(ballS, T, 'y');
  const sp = (t, resp = 0.45) => { if (t <= 0) return 0; const w = 2 * PI / resp; return 1 - (1 + w * t) * Math.exp(-w * t); };

  // 第 i 个球在 T 时刻的位移：重复波源 i·d 秒前的动作；断开期间，过不了断口的振动传不到后面
  function beadU(i, T) {
    const tau = T - i * DLY;
    const cE = last('cut', T);
    if (cE && i >= cE.c) {
      const jE = last('join', T);
      const arrive = tau + cE.c * DLY;                                   // 这段振动到达断口的时刻
      if (arrive > cE.t && !(jE && jE.t > cE.t && arrive >= jE.t)) return [0, 0];
    }
    return [sampleAt(srcS, tau, 'ux'), sampleAt(srcS, tau, 'uy')];
  }
  const ropeY = T => { const e = last('act5', T); return e ? RY + (RY5 - RY) * sp(T - e.t, 0.9) : RY; };
  const gapShift = (i, T) => {                                            // 断口：后半截往右让开 40 像素，接上时再合拢
    const cE = last('cut', T); if (!cE || i < cE.c) return 0;
    const jE = last('join', T);
    const open = sp(T - cE.t, 0.35), close = jE && jE.t > cE.t ? sp(T - jE.t, 0.35) : 0;
    return 40 * open * (1 - close);
  };
  const beadXY = (i, T) => { const [ux, uy] = beadU(i, T); return [RX0 + i * GAP + gapShift(i, T) + ux, ropeY(T) - uy]; };

  // ── 物理推进 ──
  function sim(dt, T) {
    if (has('ball', T)) {
      if (ball.grab) { const ny = ball.fy; ball.v = (ny - ball.y) / Math.max(dt, 1e-3); ball.y = ny; }
      else for (let k = 0; k < 4; k++) { const h = dt / 4; ball.v += (-W1 * W1 * ball.y - 2 * G1 * W1 * ball.v) * h; ball.y += ball.v * h; }
      ballS.push({ t: T, y: ball.y, v: ball.v });
    }
    if (has('rope', T)) {
      if (src.grab) { src.ux = src.fx; src.uy = src.fy; }
      else if (src.motor) { const m = src.motor, u = m.A * Math.sin(2 * PI * (T - m.t0) / m.P + m.ph); src.ux = m.axis === 'x' ? u : 0; src.uy = m.axis === 'y' ? u : 0; }
      else { const k = Math.exp(-dt / 0.15); src.ux *= k; src.uy *= k; }
      srcS.push({ t: T, ux: src.ux, uy: src.uy });
    }
    while (ballS.length > 2 && ballS[1].t < T - 90) ballS.shift();
    while (srcS.length > 2 && srcS[1].t < T - 90) srcS.shift();
  }
  // 松手后估计老师刚才抖的节奏（看最近 6 s 的过零），按这个节奏继续振；只抖一下就是一个单脉冲
  function motorFrom(T, axis) {
    const key = axis === 'x' ? 'ux' : 'uy';
    const rec = srcS.filter(p => p.t > T - 6);
    const zc = [];
    for (let k = 1; k < rec.length; k++) if ((rec[k - 1][key] > 0) !== (rec[k][key] > 0) && Math.abs(rec[k][key] - rec[k - 1][key]) > 0.3) zc.push(rec[k].t);
    if (zc.length < 3) return null;
    const ints = zc.slice(1).map((t, k) => t - zc[k]).slice(-4);
    const P = Math.min(3, Math.max(0.35, 2 * ints.reduce((p, q) => p + q, 0) / ints.length));
    const lim = axis === 'x' ? LX : 150;
    const A = Math.min(lim, Math.max(axis === 'x' ? 14 : 30, Math.max(...rec.filter(p => p.t > T - P).map(p => Math.abs(p[key])))));
    const u = src[key], du = rec.length > 1 ? rec[rec.length - 1][key] - rec[rec.length - 2][key] : 0;
    let ph = Math.asin(Math.max(-1, Math.min(1, u / A)));
    if (du < 0) ph = PI - ph;
    return { t0: T, A, P, ph, axis };
  }

  // ── 手势 ──
  function hit(x, y, T) {
    if (has('ball', T) && !has('act5', T) && Math.hypot(x - BX, y - (BY + ball.y)) < BR + 40) return 'ball';
    if (has('rope', T)) { const [sx, sy] = beadXY(0, T); if (Math.hypot(x - sx, y - sy) < 70) return 'src'; }
    return null;
  }
  const clampB = v => Math.max(-150, Math.min(170, v));
  const rubber = (d, lim) => lim * Math.tanh(d / lim);
  function grab(h, x, y, T) {
    if (h === 'ball') { ball.grab = true; ball.gx = x; ball.gy = y; ball.fy = clampB(y - BY); if (!has('spring', T)) ev.push({ t: T, type: 'spring' }); }
    if (h === 'src') { Object.assign(src, { grab: true, axis: null, gx: x, gy: y, fx: src.ux, fy: src.uy, motor: null }); ev.push({ t: T, type: 'stopMotor' }); }
  }
  function drag(h, x, y, T) {
    if (h === 'ball') {
      // 老师从小球上直接往左划（而不是往下拉）：当成「拉出纸带」，小球照常振
      if (api.act === 0 && api.step === 2 && !has('strip', T) && x - ball.gx < -160 && Math.abs(y - ball.gy) < 90) { ball.grab = false; ball.maxPull = 0; ev.push({ t: T, type: 'strip' }); api.done('strip'); return; }
      if (!ball.grab) return;
      ball.fy = clampB(y - BY); ball.maxPull = Math.max(ball.maxPull, Math.abs(ball.fy));
    }
    if (h === 'src') {
      const dx = x - src.gx, dy = y - src.gy;
      if (!src.axis && Math.hypot(dx, dy) > 22) src.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';   // 先看手往哪个方向抖
      if (src.axis === 'y') { src.fy = Math.max(-150, Math.min(150, ropeY(T) - y)); src.fx = 0; }
      if (src.axis === 'x') { src.fx = rubber(x - RX0, LX); src.fy = 0; }
    }
  }
  function release(h, T) {
    if (h === 'ball') { if (ball.grab && ball.maxPull > 50) api.done('pull'); ball.grab = false; ball.maxPull = 0; }
    if (h === 'src') {
      src.grab = false;
      const m = src.axis ? motorFrom(T, src.axis) : null;
      if (m) {
        src.motor = m; ev.push({ t: T, type: 'motor', ...m });
        if (m.axis === 'y') { api.done('shake'); api.done('trans'); }
        if (m.axis === 'x') api.done('long');
      }
    }
  }
  function tap(x, y, T, a, s) {
    if (a === 0 && s === 0 && !has('ball', T)) { ev.push({ t: T, type: 'ball', x, y }); ballS = [{ t: T, y: 0, v: 0 }]; ball = { y: 0, v: 0, grab: false, fy: 0, maxPull: 0 }; api.done('tap'); return; }
    if (a === 1 && s === 2) {                                           // 点一个球：离手指最近的那个（波源除外）
      let best = -1, bd = 1e9;
      for (let i = 2; i < NB; i++) { const [bx, by] = beadXY(i, T), d = Math.hypot(bx - x, by - y); if (d < bd) { bd = d; best = i; } }
      if (bd < 70) { ev.push({ t: T, type: 'pick', i: best }); api.done('pick'); }
    }
  }
  const ropeSpan = T => [RX0 - 30, RX0 + (NB - 1) * GAP + 70];
  function stroke(path, T, a, s) {
    const [x0, y0] = path[0], [x1, y1] = path[path.length - 1];
    const dx = x1 - x0, dy = y1 - y0;
    const xs = path.map(p => p[0]), ys = path.map(p => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const ry = ropeY(T);
    // 第一幕：从小球附近往左划 → 纸带
    if (a === 0 && s === 2 && !has('strip', T) && x0 < BX + 20 && Math.hypot(x0 - BX, y0 - (BY + ball.y)) < 280 && dx < -220 && Math.abs(dy) < 200) {
      ev.push({ t: T, type: 'strip' }); api.done('strip'); return;
    }
    // 第二幕：一条长横线 → 一排小球
    if (a === 1 && s === 0 && !has('rope', T) && Math.abs(dx) > 520 && Math.abs(dy) < 160) {
      const ym = ys.reduce((p, q) => p + q, 0) / ys.length;
      ev.push({ t: T, type: 'rope', y0: ym, xa: Math.min(x0, x1), xb: Math.max(x0, x1) });
      srcS = [{ t: T, ux: 0, uy: 0 }]; src = { ux: 0, uy: 0, grab: false, axis: null, gx: 0, gy: 0, fx: 0, fy: 0, motor: null };
      api.done('rope'); return;
    }
    // 第四幕：竖着一刀穿过绳子 → 断开
    if (a === 3 && s === 0 && minY < ry - 90 && maxY > ry + 90 && maxX - minX < 220) {
      const xm = (minX + maxX) / 2, c = Math.round((xm - RX0) / GAP + 0.5);
      if (c >= 6 && c <= NB - 4) { ev.push({ t: T, type: 'cut', c }); api.done('cut'); }
      return;
    }
    // 第四幕：横着一笔跨过断口 → 接上
    if (a === 3 && s === 1) {
      const cE = last('cut', T);
      if (cE) { const gx = RX0 + (cE.c - 0.5) * GAP + 20;
        if (minX < gx - 15 && maxX > gx + 15 && Math.abs(dx) > 50 && Math.abs((minY + maxY) / 2 - ry) < 120) { ev.push({ t: T, type: 'join' }); api.done('join'); } }
      return;
    }
    // 第五幕：一笔圈住整排小球 → 拍下波形图
    const [rx0, rx1] = ropeSpan(T);
    if (a === 4 && s === 0 && maxX - minX > (rx1 - rx0) * 0.7 && minY < ry - 60 && maxY > ry + 60 && Math.hypot(dx, dy) < 380) {
      ev.push({ t: T, type: 'snap' }); api.flash(); api.done('snap'); return;
    }
    // 第五幕：在某个球下面竖着往下划 → 这个球的振动图
    if (a === 4 && s === 1 && dy > 150 && Math.abs(dx) < 120 && y0 > ry + 30) {
      const i = Math.round((x0 - RX0) / GAP);
      if (i >= 8 && i < NB) { ev.push({ t: T, type: 'vg', i }); api.done('vg'); }
    }
  }
  function onStep(a, s, T, fromTruncate) {
    if (a === 4 && !fromTruncate && !has('act5', T)) ev.push({ t: T, type: 'act5' });
  }
  // 擦除：只擦当前这一幕画出来的东西；返回那样东西出现的时刻，引擎退回到它出现之前
  function erase(path, T, a) {
    const near = (x, y, r) => path.some(([px, py]) => Math.hypot(px - x, py - y) < r);
    const ry = ropeY(T), onRope = path.some(([px, py]) => Math.abs(py - ry) < 120 && px > RX0 - 40 && px < RX0 + NB * GAP);
    const pick = [], e = type => last(type, T);
    if (a === 0) {
      if (e('strip') && path.some(([px, py]) => px < SX1 && px > SX0 && Math.abs(py - BY) < 200)) pick.push(e('strip').t);
      if (e('ball') && near(BX, BY + ballY(T), 120)) pick.push(e('ball').t);
    }
    if (a === 1 && e('rope') && onRope) pick.push(e('rope').t);
    if (a === 3 && e('cut') && onRope) pick.push(e('cut').t);
    if (a === 4) {
      if (e('snap') && path.some(([, py]) => Math.abs(py - GY1) < 130)) pick.push(e('snap').t);
      if (e('vg') && path.some(([, py]) => Math.abs(py - GY2) < 130)) pick.push(e('vg').t);
    }
    return pick.length ? Math.min(...pick) : null;
  }
  // 倒带后：把「活」状态从记录里恢复
  function truncate(t) {
    ev = ev.filter(e => e.t <= t);
    ballS = ballS.filter(p => p.t <= t); srcS = srcS.filter(p => p.t <= t);
    const lb = ballS[ballS.length - 1]; ball = { y: lb?.y ?? 0, v: lb?.v ?? 0, grab: false, fy: 0, maxPull: 0 };
    const ls = srcS[srcS.length - 1];
    const lm = last('motor', t), lst = last('stopMotor', t);
    src = { ux: ls?.ux ?? 0, uy: ls?.uy ?? 0, grab: false, axis: null, gx: 0, gy: 0, fx: 0, fy: 0,
      motor: lm && (!lst || lst.t < lm.t) ? { t0: lm.t0, A: lm.A, P: lm.P, ph: lm.ph, axis: lm.axis } : null };
  }

  // ── 画 ──
  const sprites = {};
  function sphere(r, c0, c1) {
    const k = `${r}|${c0}`; if (sprites[k]) return sprites[k];
    const cv = document.createElement('canvas'); cv.width = cv.height = r * 4; const g = cv.getContext('2d');
    const grd = g.createRadialGradient(r * 2 - r * 0.35, r * 2 - r * 0.4, r * 0.1, r * 2, r * 2, r);
    grd.addColorStop(0, '#fff'); grd.addColorStop(0.22, c0); grd.addColorStop(1, c1);
    g.fillStyle = grd; g.beginPath(); g.arc(r * 2, r * 2, r, 0, 2 * PI); g.fill();
    return sprites[k] = cv;
  }
  function drawSphere(ctx, x, y, r, c0, c1, alpha = 1, scale = 1) {
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(94,27,34,.18)'; ctx.beginPath(); ctx.ellipse(x + 6, y + r * 0.95 * scale + 8, r * 0.8 * scale, r * 0.22 * scale, 0, 0, 2 * PI); ctx.fill();
    const s = sphere(r, c0, c1); ctx.drawImage(s, x - r * 2 * scale, y - r * 2 * scale, r * 4 * scale, r * 4 * scale); ctx.restore();
  }
  function coil(ctx, x, y0, y1, n, amp) {
    ctx.beginPath(); ctx.moveTo(x, y0); const lead = 16, body = y1 - y0 - 2 * lead;
    ctx.lineTo(x, y0 + lead);
    for (let i = 0; i <= n * 14; i++) { const q = i / (n * 14); ctx.lineTo(x + Math.sin(q * n * 2 * PI) * amp, y0 + lead + body * q); }
    ctx.lineTo(x, y1); ctx.stroke();
  }
  function arrow(ctx, x0, y0, x1, y1, col, w = 8, head = 24) {
    const L = Math.hypot(x1 - x0, y1 - y0); if (L < 6) return;
    const ux = (x1 - x0) / L, uy = (y1 - y0) / L, hl = Math.min(head, L * 0.6);
    ctx.save(); ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - ux * hl * 0.8, y1 - uy * hl * 0.8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - ux * hl - uy * hl * 0.55, y1 - uy * hl + ux * hl * 0.55); ctx.lineTo(x1 - ux * hl + uy * hl * 0.55, y1 - uy * hl - ux * hl * 0.55); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function text(ctx, s, x, y, { size = 30, color = C.ink2, weight = 500, align = 'left', alpha = 1 } = {}) {
    if (alpha <= 0.01) return;
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.fillText(s, x, y); ctx.restore();
  }
  function zig(ctx, x0, y0, x1, y1) {
    const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy, ny = ux, n = 5, lead = Math.min(15, L * 0.3);
    ctx.beginPath(); ctx.moveTo(x0 + ux * lead, y0 + uy * lead);
    for (let k = 1; k <= n; k++) { const q = lead + (L - 2 * lead) * (k - 0.5) / n, s = k % 2 ? 5 : -5; ctx.lineTo(x0 + ux * q + nx * s, y0 + uy * q + ny * s); }
    ctx.lineTo(x1 - ux * lead, y1 - uy * lead); ctx.stroke();
  }
  // 这一幕的「一句话」：放在右下角
  const caption = (ctx, s, alpha) => text(ctx, s, 1740, 1010, { size: 30, color: C.ink, weight: 600, align: 'right', alpha });

  function render(ctx, T, { hint, a, s }) {
    const a5E = last('act5', T), k5 = a5E ? sp(T - a5E.t, 0.7) : 0;

    // ── 第一幕 ──
    const bE = last('ball', T);
    if (bE && k5 < 0.99) {
      const age = T - bE.t, k = sp(age, 0.5);
      const bx = bE.x + (BX - bE.x) * sp(age - 0.15, 0.6), by0 = bE.y + (BY - bE.y) * sp(age - 0.15, 0.6);
      const yb = ballY(T), y = by0 + yb;
      const spE = last('spring', T);
      ctx.save(); ctx.globalAlpha = (a >= 1 ? 0.45 : 1) * (1 - k5);            // 第二幕起让位，第五幕淡出
      if (spE) {
        const g = sp(T - spE.t, 0.5);
        ctx.fillStyle = '#C9AFA3'; ctx.fillRect(BX - 160 * g, CEIL - 14, 320 * g, 14);
        ctx.strokeStyle = '#C9AFA3'; ctx.lineWidth = 3;
        for (let x = BX - 150 * g; x < BX + 150 * g; x += 26) { ctx.beginPath(); ctx.moveTo(x, CEIL - 14); ctx.lineTo(x + 16, CEIL - 32); ctx.stroke(); }
        ctx.strokeStyle = '#6b6b73'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
        coil(ctx, BX, CEIL, CEIL + (y - BR - CEIL) * g, 12, 26);
        ctx.setLineDash([8, 10]); ctx.strokeStyle = C.ink3; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(BX - 150, BY); ctx.lineTo(BX + 186, BY); ctx.stroke(); ctx.setLineDash([]);
        text(ctx, '平衡位置', BX + 196, BY + 8, { size: 24, color: C.ink3 });
        const fl = -yb * 0.95;
        if (Math.abs(fl) > 8) { arrow(ctx, BX + BR + 34, y, BX + BR + 34, y + fl, C.accent, 9, 26); text(ctx, '回复力', BX + BR + 52, y + fl / 2 + 10, { size: 26, color: C.accent, weight: 700, alpha: Math.max(0, Math.min(1, (Math.abs(fl) - 30) / 30)) }); }
      }
      drawSphere(ctx, bx, y, BR, '#E8A23A', '#8A5A12', Math.min(1, age * 4), 0.86 + 0.14 * k);
      const stE = last('strip', T);
      if (stE) {
        const g = sp(T - stE.t, 0.6), xL = SX1 - (SX1 - SX0) * g;
        ctx.fillStyle = '#fff'; ctx.strokeStyle = C.tint; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(xL, BY - 210, SX1 - xL, 420, 18); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = C.ink; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(xL + 20, BY); ctx.lineTo(SX1 - 10, BY); ctx.stroke();
        text(ctx, '← 时间 t 越往左越早', xL + 24, BY + 196, { size: 22, color: C.ink3, alpha: g });
        text(ctx, '振动图', xL + 24, BY - 172, { size: 32, color: C.ink, weight: 700, alpha: g });
        text(ctx, '一个点，所有时刻', xL + 140, BY - 172, { size: 24, color: C.ink3, alpha: g });
        ctx.save(); ctx.beginPath(); ctx.rect(xL, BY - 210, SX1 - xL, 420); ctx.clip();
        ctx.strokeStyle = C.accent; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.beginPath();
        let first = true;
        for (let x = SX1; x >= xL; x -= 4) { const tau = T - (SX1 - x) / SPX; if (tau < stE.t) break; const yy = BY + ballY(tau); first ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); first = false; }
        ctx.stroke(); ctx.restore();
        ctx.strokeStyle = C.ink3; ctx.lineWidth = 2; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.moveTo(SX1, y); ctx.lineTo(bx - BR, y); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = C.accent; ctx.beginPath(); ctx.arc(SX1, y, 8, 0, 2 * PI); ctx.fill();
      }
      ctx.restore();
    }

    // ── 绳（第二幕起）──
    const rE = last('rope', T);
    if (rE) {
      const age = T - rE.t, settle = sp(age - 0.5, 0.6);
      const pE = last('pick', T), vE = last('vg', T), cE = last('cut', T), jE = last('join', T);
      const sel = vE ? vE.i : pE && a === 1 ? pE.i : -1;
      ctx.save(); ctx.lineCap = 'round';
      const pts = [];
      for (let i = 0; i < NB; i++) {
        const app = sp(age - i * 0.012, 0.35);
        const [bx, by] = beadXY(i, T);
        const xd = rE.xa + (rE.xb - rE.xa) * i / (NB - 1);
        pts.push([xd + (bx - xd) * settle, rE.y0 + (by - rE.y0) * settle, app]);
      }
      // 纵波的疏密：相邻两球挨得近的地方涂深一点
      const longOn = srcS.some(p => Math.abs(p.ux) > 4);
      if (longOn) for (let i = 0; i + 1 < NB; i++) {
        if (cE && i + 1 === cE.c) continue;                                  // 断口不是「疏」，不涂
        const d = pts[i + 1][0] - pts[i][0] - (gapShift(i + 1, T) - gapShift(i, T)), c = Math.max(-1, Math.min(1, (GAP - d) / 16));
        if (Math.abs(c) < 0.08) continue;
        ctx.fillStyle = c > 0 ? `rgba(184,29,44,${0.22 * c})` : `rgba(37,99,235,${0.10 * -c})`;
        ctx.fillRect(pts[i][0], ropeY(T) - 46, d, 92);
      }
      // 相邻小球之间的细弹簧（断口处不画）
      ctx.strokeStyle = 'rgba(107,107,115,.75)'; ctx.lineWidth = 2;
      const cutOpen = cE && !(jE && jE.t > cE.t);
      for (let i = 0; i + 1 < NB; i++) {
        if (pts[i + 1][2] < 0.5) continue;
        if (cE && i + 1 === cE.c && (cutOpen || sp(T - jE.t, 0.35) < 0.7)) continue;
        zig(ctx, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      }
      // 被点中的球：画出它这几秒走过的范围（一条竖线）
      if (sel > 0) {
        let lo = 1e9, hi = -1e9, lx = 1e9, hx = -1e9;
        for (let q = 0; q < 60; q++) { const [bx, by] = beadXY(sel, T - q * 0.05); lo = Math.min(lo, by); hi = Math.max(hi, by); lx = Math.min(lx, bx); hx = Math.max(hx, bx); }
        ctx.strokeStyle = 'rgba(194,124,14,.55)'; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.moveTo((lx + hx) / 2, lo); ctx.lineTo((lx + hx) / 2, hi); ctx.stroke();
      }
      for (let i = NB - 1; i >= 0; i--) {
        const [x, y, app] = pts[i];
        if (i === 0) drawSphere(ctx, x, y, 22, '#E0485A', '#7A0E1A', app, 0.8 + 0.2 * app);
        else if (i === sel) drawSphere(ctx, x, y, 19, '#F2B84B', '#8A5A12', app);
        else drawSphere(ctx, x, y, 14, '#9FB2C2', '#3E5566', app, 0.8 + 0.2 * app);
      }
      const [sx, sy] = beadXY(0, T);
      text(ctx, '波源', sx - 20, Math.max(sy, ropeY(T)) + 70, { size: 26, color: C.accent, weight: 700, alpha: settle * (1 - k5 * 0.6) });
      // 第二幕：点中的球
      if (pE && a === 1) {
        const [px, py] = beadXY(pE.i, T), g = sp(T - pE.t, 0.5);
        text(ctx, '它只在原地上下振，不跟着波往前走', px, ropeY(T) - 190, { size: 28, color: C.gold, weight: 700, align: 'center', alpha: g });
        arrow(ctx, px - 120, ropeY(T) - 150, px + 160, ropeY(T) - 150, C.ink3, 4, 16);
        text(ctx, '波往前跑', px + 170, ropeY(T) - 142, { size: 24, color: C.ink3, alpha: g });
        void py;
      }
      // 每一幕的一句话
      const mE = last('motor', T);
      if (a === 1 && mE) caption(ctx, '振动一个接一个传下去 → 这就是波', Math.min(1, (T - mE.t) * 1.5));
      if (a === 2 || (a === 3 && !cE)) {
        if (mE && mE.axis === 'x') caption(ctx, '纵波：振动方向和传播方向在一条线上，疏密相间', Math.min(1, (T - mE.t) * 1.5));
        else if (mE && mE.axis === 'y' && last('motor', T) && ev.some(e => e.type === 'motor' && e.axis === 'x' && e.t <= T)) caption(ctx, '横波：振动方向和传播方向垂直，凸凹起伏', Math.min(1, (T - mE.t) * 1.5));
      }
      if (cE) {
        const gx = RX0 + (cE.c - 0.5) * GAP + 20, ry = ropeY(T);
        const cutAge = T - cE.t, joined = jE && jE.t > cE.t;
        if (cutAge < 0.6) { ctx.strokeStyle = `rgba(184,29,44,${1 - cutAge / 0.6})`; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(gx - 20, ry - 140); ctx.lineTo(gx + 20, ry + 140); ctx.stroke(); }
        if (!joined && a === 3) caption(ctx, '断开了：后面的球收不到振动——没有介质，波传不过去', sp(cutAge - 0.8, 0.5));
        if (joined && a === 3) caption(ctx, '接上了：振动又一个接一个传过去', sp(T - jE.t - 0.3, 0.5));
      }
      ctx.restore();
    }

    // ── 第五幕：两张图 ──
    const snE = last('snap', T);
    if (snE) {
      const g = sp(T - snE.t, 0.7), drop = 1 - g;
      const ry = ropeY(snE.t);
      ctx.save();
      ctx.fillStyle = `rgba(255,255,255,${0.9 * g})`; ctx.strokeStyle = C.tint; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(140, GY1 - 150, 1680, 270, 20); ctx.fill(); ctx.globalAlpha = g; ctx.stroke(); ctx.globalAlpha = 1;
      text(ctx, '波形图', 170, GY1 - 112, { size: 32, color: C.ink, weight: 700, alpha: g });
      text(ctx, '同一时刻，所有点', 290, GY1 - 112, { size: 24, color: C.ink3, alpha: g });
      ctx.strokeStyle = C.ink; ctx.lineWidth = 2.5; ctx.globalAlpha = g;
      arrow(ctx, 180, GY1, 1790, GY1, C.ink, 2.5, 14);
      text(ctx, '位置 x', 1790, GY1 + 40, { size: 26, color: C.ink, align: 'right', alpha: g });
      ctx.globalAlpha = 1;
      // 拍下来的那一刻：每个球的位置，从绳上落下来
      ctx.strokeStyle = C.accent; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.beginPath();
      const ptsG = [];
      for (let i = 0; i < NB; i++) {
        const [bx, by] = beadXY(i, snE.t), [, uy] = beadU(i, snE.t);
        const yg = GY1 - uy * GS, yy = by + (yg - by) * (1 - drop);
        ptsG.push([bx, yy]); i ? ctx.lineTo(bx, yy) : ctx.moveTo(bx, yy);
      }
      ctx.stroke();
      const vE = last('vg', T);
      for (const [i, [x, y]] of ptsG.entries()) { ctx.fillStyle = vE && i === vE.i ? C.gold : C.accent; ctx.beginPath(); ctx.arc(x, y, vE && i === vE.i ? 10 : 4.5, 0, 2 * PI); ctx.fill(); }
      void ry;
      ctx.restore();
    }
    const vE = last('vg', T);
    if (vE) {
      const g = sp(T - vE.t, 0.7), [bx] = beadXY(vE.i, T), xp = RX0 + vE.i * GAP, x0 = 180;
      ctx.save();
      ctx.fillStyle = `rgba(255,255,255,${0.9 * g})`; ctx.strokeStyle = C.tint; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(140, GY2 - 140, xp - 100 + 60, 250, 20); ctx.fill(); ctx.globalAlpha = g; ctx.stroke(); ctx.globalAlpha = 1;
      text(ctx, '振动图', 170, GY2 - 102, { size: 32, color: C.ink, weight: 700, alpha: g });
      text(ctx, `一个点（金色那个球），所有时刻`, 290, GY2 - 102, { size: 24, color: C.ink3, alpha: g });
      ctx.globalAlpha = g; arrow(ctx, xp + 20, GY2, x0, GY2, C.ink, 2.5, 14); ctx.globalAlpha = 1;
      text(ctx, '← 时间 t 越往左越早', x0 + 8, GY2 + 98, { size: 22, color: C.ink3, alpha: g });
      // 笔就在这个球正下方：最新的点在右端，越往左越早
      const pxs = 150, span = (xp - x0) / pxs;
      ctx.save(); ctx.beginPath(); ctx.rect(x0, GY2 - 140, (xp - x0) * g + 1, 260); ctx.clip();
      ctx.strokeStyle = C.gold; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.beginPath();
      for (let q = 0; q <= 240; q++) { const tt = T - span * q / 240, x = xp - (T - tt) * pxs, [, uy] = beadU(vE.i, tt); q ? ctx.lineTo(x, GY2 - uy * GS) : ctx.moveTo(x, GY2 - uy * GS); }
      ctx.stroke(); ctx.restore();
      const [, uyNow] = beadU(vE.i, T);
      ctx.setLineDash([5, 7]); ctx.strokeStyle = 'rgba(194,124,14,.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(bx, ropeY(T) - uyNow + 20); ctx.lineTo(xp, GY2 - uyNow * GS); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = C.gold; ctx.beginPath(); ctx.arc(xp, GY2 - uyNow * GS, 10, 0, 2 * PI); ctx.fill();
      ctx.restore();
    }
    if (a === 4 && snE && vE) caption(ctx, '波形图：横轴是位置；振动图：横轴是时间', sp(T - vE.t - 1, 0.6));

    if (hint > 0) drawHint(ctx, T, a, s, Math.min(1, hint));
  }
  function drawHint(ctx, T, a, s, k) {
    const pulse = 0.5 + 0.5 * Math.sin(T * 4), ring = (x, y, r) => { ctx.save(); ctx.strokeStyle = `rgba(184,29,44,${0.35 * k * (0.4 + 0.6 * pulse)})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, r + 10 * pulse, 0, 2 * PI); ctx.stroke(); ctx.restore(); };
    const ghost = (pts) => { ctx.save(); ctx.strokeStyle = `rgba(184,29,44,${0.22 * k})`; ctx.lineWidth = 5; ctx.setLineDash([10, 12]); ctx.lineDashOffset = -T * 40; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); ctx.restore(); };
    const id = `${a}:${s}`, ry = ropeY(T), [sx, sy] = has('rope', T) ? beadXY(0, T) : [RX0, RY];
    if (id === '0:0') ring(BX, BY, 40);
    if (id === '0:1') { ring(BX, BY + ballY(T), BR + 8); ghost([[BX, BY + 70], [BX, BY + 170]]); }
    if (id === '0:2') ghost([[BX - 120, BY], [SX0 + 200, BY]]);
    if (id === '1:0') ghost([[RX0, RY], [RX0 + NB * GAP - 40, RY]]);
    if (id === '1:1' || id === '2:1') { ring(sx, sy, 30); ghost([[RX0 - 60, ry - 90], [RX0 - 60, ry + 90]]); }
    if (id === '1:2') { const [bx, by] = beadXY(14, T); ring(bx, by, 22); }
    if (id === '2:0') { ring(sx, sy, 30); ghost([[RX0 - 70, ry + 70], [RX0 + 70, ry + 70]]); }
    if (id === '3:0') ghost([[RX0 + 20 * GAP, ry - 150], [RX0 + 20 * GAP + 20, ry + 150]]);
    if (id === '3:1') { const c = last('cut', T)?.c ?? 20, gx = RX0 + (c - 0.5) * GAP + 20; ghost([[gx - 60, ry], [gx + 60, ry]]); }
    if (id === '4:0') { ctx.save(); ctx.strokeStyle = `rgba(184,29,44,${0.22 * k})`; ctx.lineWidth = 5; ctx.setLineDash([10, 12]); ctx.lineDashOffset = -T * 40; ctx.beginPath(); ctx.ellipse(960, ry, 860, 190, 0, 0, 2 * PI); ctx.stroke(); ctx.restore(); }
    if (id === '4:1') { const x = RX0 + 26 * GAP; ghost([[x, ry + 200], [x, ry + 420]]); }
  }

  // ── 翻页笔代做：和手指一样的路径 ──
  const tapAt = (x, y) => [{ at: 0, type: 'down', x, y }, { at: 0.08, type: 'up', x, y }];
  const path = (pts, dur, t0 = 0) => { const n = Math.max(8, Math.round(dur * 60)), out = [{ at: t0, type: 'down', x: pts(0)[0], y: pts(0)[1] }];
    for (let k = 1; k <= n; k++) { const [x, y] = pts(k / n); out.push({ at: t0 + dur * k / n, type: 'move', x, y }); }
    const [xe, ye] = pts(1); out.push({ at: t0 + dur + 0.02, type: 'up', x: xe, y: ye }); return out; };
  const shakeY = T => { const [sx, sy] = beadXY(0, T), ry = ropeY(T); return path(q => [sx, q === 0 ? sy : ry - 110 * Math.sin(q * 2 * PI * 2.5)], 2.5); };
  const shakeX = T => { const [sx, sy] = beadXY(0, T); return path(q => [q === 0 ? sx : RX0 + 30 * Math.sin(q * 2 * PI * 3), sy], 2.6); };
  const acts = [
    { name: '一个点：什么是振动', steps: [
      { id: 'tap', hint: '在黑板右边点一下', note: '「先看最简单的：一个小球。」', auto: () => tapAt(BX, BY) },
      { id: 'pull', hint: '按住小球往下拉，再松手', note: '拉得越远，红箭头（回复力）越长，永远指回平衡位置。松手它就自己来回振。',
        auto: () => path(q => [BX, BY + 150 * Math.sin(q * PI / 2)], 0.9) },
      { id: 'strip', hint: '从小球往左划一条横线', note: '纸带匀速往左走，小球在上面画出「位移随时间」——振动图。',
        auto: () => path(q => [BX - 130 - 700 * q, BY + 6], 0.6) },
    ] },
    { name: '一排点：什么是波', steps: [
      { id: 'rope', hint: '在下面从左到右划一条长横线', note: '「把很多小球一个挨一个连起来——这就是介质。」',
        auto: () => path(q => [RX0 + (NB - 1) * GAP * q, RY + 10 * Math.sin(q * 6)], 0.8) },
      { id: 'shake', hint: '抓住最左边的红球，上下抖几下再松手', note: '抖一下，一个波峰跑过去；一直抖，就是一列波。松手后它按你的节奏继续振。', auto: (c, T) => shakeY(T) },
      { id: 'pick', hint: '点绳上随便一个球', note: '「盯住这一个球：它跟着波往前跑了吗？」——没有，只在原地上下振。传出去的是振动。',
        auto: (c, T) => { const [x, y] = beadXY(14, T + 0.05); return tapAt(x, y); } },
    ] },
    { name: '横波和纵波', steps: [
      { id: 'long', hint: '抓住红球，改成左右抖', note: '振动方向和传播方向在一条线上：纵波，一段密一段疏（声波就是这样）。', auto: (c, T) => shakeX(T) },
      { id: 'trans', hint: '再抓住红球，上下抖', note: '振动方向和传播方向垂直：横波，有凸有凹。', auto: (c, T) => shakeY(T) },
    ] },
    { name: '没有介质，就没有波', steps: [
      { id: 'cut', hint: '竖着一刀，把绳子从中间切断', note: '「把介质断开，会怎样？」——断口后面的球收不到振动。',
        auto: (c, T) => { const x = RX0 + 20 * GAP, ry = ropeY(T); return path(q => [x + 20 * q, ry - 160 + 320 * q], 0.35); } },
      { id: 'join', hint: '横着一笔跨过断口，把它接上', note: '接上以后，振动又一个接一个传过去。',
        auto: (c, T) => { const cc = last('cut', T)?.c ?? 20, gx = RX0 + (cc - 0.5) * GAP + 20, ry = ropeY(T); return path(q => [gx - 70 + 140 * q, ry + 4], 0.35); } },
    ] },
    { name: '两张图从哪来', steps: [
      { id: 'snap', hint: '一笔圈住整排小球（拍照）', note: '「咔」——这一瞬间所有球的位置，就是波形图，横轴是位置。',
        auto: (c, T) => { const ry = ropeY(T); return path(q => [960 + 860 * Math.cos(2 * PI * q + PI), ry + 200 * Math.sin(2 * PI * q + PI)], 1.0); } },
      { id: 'vg', hint: '在某个球的正下方，往下竖着划一笔', note: '跟住这一个球，记下它每一刻的位置——振动图，横轴是时间。',
        auto: (c, T) => { const x = RX0 + 26 * GAP, ry = ropeY(T); return path(q => [x, ry + 200 + 220 * q], 0.4); } },
    ] },
  ];

  return {
    acts, sim, render, hit, grab, drag, release, tap, stroke, erase, truncate, onStep,
    attach(x) { api = x; },
    debug: () => ({ n: srcS.length, motor: src.motor && src.motor.axis, grab: src.grab }),
    beadPos: i => beadXY(i, api.T), gapX: () => { const c = last('cut', api.T)?.c ?? 20; return RX0 + (c - 0.5) * GAP + 20; },
  };
}
