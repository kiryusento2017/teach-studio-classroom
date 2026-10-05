// 「什么是波」黑板（先做一小段验证路子）：
//   第一幕 一个点：点一下 → 出现小球；按住往下拉 → 长出弹簧和回复力箭头；松手 → 振动；从小球往左划 → 纸带画出振动图
//   第二幕 一排点：划一条长横线 → 变成一排小球（介质）；抓住最左边的球上下抖 → 波传出去（松手后按你的节奏继续振）
// 画面 = 时间 T 的函数：小球、波源的运动都按时间记下来，倒带就是把时间往回拨，擦除就是退回到那样东西画出来之前。
// 波用「延迟」模型：第 i 个球重复波源 i·d 秒之前的动作（d = 间距 / 波速），正好就是「后面的点重复前面的点，只是晚一点」。
const PI = Math.PI;
const C = { accent: '#B81D2C', deep: '#8C2A2C', soft: '#D9635C', ink: '#2E1519', ink2: '#5E4A47', ink3: '#97817C', tint: '#F5DCC4', line: '#EFC0B8', bg: '#FDF6F0', gold: '#C27C0E', blue: '#2563eb' };
const FONT = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';

// 第一幕
const BX = 1360, BY = 380, CEIL = 110, BR = 46, W1 = 2 * PI / 1.6, G1 = 0.035;      // 小球的家、天花板、半径、角频率、阻尼
const SX0 = 140, SX1 = BX - 110, SPX = 120;                                        // 纸带左右端、纸速（像素/秒）
// 第二幕
const RY = 760, RX0 = 200, NB = 40, GAP = 38, V = 290, DLY = GAP / V;               // 绳的高度、左端、球数、间距、波速、相邻两球的延迟

export function waveBoard() {
  let api = null;
  // ── 记录（倒带靠它）──
  let ev = [];                     // { t, type, ... }：ball / spring / strip / rope / motor / stopMotor
  let ballS = [];                  // { t, y, v }：小球偏离平衡位置的位移（向下为正）
  let srcS = [];                   // { t, u }：波源偏离平衡位置的位移（向上为正）
  // ── 当前的「活」状态（随时可从记录恢复）──
  let ball = { y: 0, v: 0, grab: false, fy: 0, maxPull: 0 };
  let src = { u: 0, grab: false, fu: 0, motor: null };
  const last = (type, T) => { let r = null; for (const e of ev) if (e.type === type && e.t <= T) r = e; return r; };
  const has = (type, T) => !!last(type, T);
  const sampleAt = (arr, t, key) => {                      // 二分 + 线性插值
    if (!arr.length || t < arr[0].t) return 0;
    if (t >= arr[arr.length - 1].t) return arr[arr.length - 1][key];
    let lo = 0, hi = arr.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; arr[m].t <= t ? lo = m : hi = m; }
    const A = arr[lo], B = arr[hi], p = (t - A.t) / (B.t - A.t || 1);
    return A[key] + (B[key] - A[key]) * p;
  };
  const ballY = T => sampleAt(ballS, T, 'y');
  const srcU = t => sampleAt(srcS, t, 'u');
  const beadU = (i, T) => srcU(T - i * DLY);

  // ── 出场弹簧（苹果式，临界阻尼）──
  const sp = (t, resp = 0.45) => { if (t <= 0) return 0; const w = 2 * PI / resp; return 1 - (1 + w * t) * Math.exp(-w * t); };

  // ── 物理推进 ──
  function sim(dt, T) {
    if (has('ball', T)) {
      if (ball.grab) { const ny = ball.fy; ball.v = (ny - ball.y) / Math.max(dt, 1e-3); ball.y = ny; }
      else for (let k = 0; k < 4; k++) { const h = dt / 4; ball.v += (-W1 * W1 * ball.y - 2 * G1 * W1 * ball.v) * h; ball.y += ball.v * h; }
      ballS.push({ t: T, y: ball.y, v: ball.v });
    }
    if (has('rope', T)) {
      if (src.grab) src.u = src.fu;
      else if (src.motor) { const m = src.motor; src.u = m.A * Math.sin(2 * PI * (T - m.t0) / m.P + m.ph); }
      else src.u *= Math.exp(-dt / 0.15);
      srcS.push({ t: T, u: src.u });
    }
    trimOld(T);
  }
  function trimOld(T) {                                    // 只留最近 60 s 的记录，够倒带用
    while (ballS.length > 2 && ballS[1].t < T - 60) ballS.shift();
    while (srcS.length > 2 && srcS[1].t < T - 60) srcS.shift();
  }
  // 松手后估计老师刚才抖的节奏（两次以上过零），按这个节奏继续振；只抖一下就是一个单脉冲
  function motorFrom(T) {
    const rec = srcS.filter(p => p.t > T - 6);              // 看最近 6 s：老师抖得慢也认
    const zc = [];
    for (let k = 1; k < rec.length; k++) if ((rec[k - 1].u > 0) !== (rec[k].u > 0) && Math.abs(rec[k].u - rec[k - 1].u) > 0.5) zc.push(rec[k].t);
    if (zc.length < 3) return null;
    const ints = zc.slice(1).map((t, k) => t - zc[k]).slice(-4);
    const P = Math.min(3, Math.max(0.35, 2 * ints.reduce((p, q) => p + q, 0) / ints.length));
    const A = Math.min(150, Math.max(30, Math.max(...rec.filter(p => p.t > T - P).map(p => Math.abs(p.u)))));
    const u = src.u, du = rec.length > 1 ? rec[rec.length - 1].u - rec[rec.length - 2].u : 0;
    let ph = Math.asin(Math.max(-1, Math.min(1, u / A)));
    if (du < 0) ph = PI - ph;
    return { t0: T, A, P, ph };
  }

  // ── 手势 ──
  function hit(x, y, T, a) {
    if (has('ball', T) && Math.hypot(x - BX, y - (BY + ball.y)) < BR + 40) return 'ball';
    if (has('rope', T) && Math.hypot(x - RX0, y - (RY - src.u)) < 70) return 'src';
    return null;
  }
  function grab(h, x, y, T) {
    if (h === 'ball') { ball.grab = true; ball.gx = x; ball.gy = y; ball.fy = clampB(y - BY); if (!has('spring', T)) ev.push({ t: T, type: 'spring' }); }
    if (h === 'src') { src.grab = true; src.motor = null; src.fu = clampU(RY - y); ev.push({ t: T, type: 'stopMotor' }); }
  }
  const clampB = v => Math.max(-150, Math.min(170, v));
  const clampU = v => Math.max(-150, Math.min(150, v));
  function drag(h, x, y, T) {
    if (h === 'ball') {
      // 老师从小球上直接往左划（而不是往下拉）：当成「拉出纸带」，小球照常振
      if (api.act === 0 && api.step === 2 && !has('strip', T) && x - ball.gx < -160 && Math.abs(y - ball.gy) < 90) { ball.grab = false; ball.maxPull = 0; ev.push({ t: T, type: 'strip' }); api.done('strip'); return 'drop'; }
      if (!ball.grab) return;
      ball.fy = clampB(y - BY); ball.maxPull = Math.max(ball.maxPull, Math.abs(ball.fy));
    }
    if (h === 'src') src.fu = clampU(RY - y);
  }
  function release(h, T) {
    if (h === 'ball') { if (ball.grab && ball.maxPull > 50) api.done('pull'); ball.grab = false; ball.maxPull = 0; }
    if (h === 'src') {
      src.grab = false;
      const m = motorFrom(T);
      if (m) { src.motor = m; ev.push({ t: T, type: 'motor', ...m }); api.done('shake'); }
    }
  }
  function tap(x, y, T, a, s) {
    if (a === 0 && s === 0 && !has('ball', T)) { ev.push({ t: T, type: 'ball', x, y }); ballS = [{ t: T, y: 0, v: 0 }]; ball = { y: 0, v: 0, grab: false, fy: 0, maxPull: 0 }; api.done('tap'); }
  }
  function stroke(path, T, a, s) {
    const [x0, y0] = path[0], [x1, y1] = path[path.length - 1];
    const dx = x1 - x0, dy = y1 - y0;
    // 第一幕：从小球附近往左划 → 纸带
    if (a === 0 && s === 2 && !has('strip', T) && x0 < BX + 20 && Math.hypot(x0 - BX, y0 - (BY + ball.y)) < 280 && dx < -220 && Math.abs(dy) < 200) {
      ev.push({ t: T, type: 'strip' }); api.done('strip'); return;
    }
    // 第二幕：一条长横线 → 一排小球
    if (a === 1 && s === 0 && !has('rope', T) && Math.abs(dx) > 520 && Math.abs(dy) < 160) {
      const ys = path.map(p => p[1]), ym = ys.reduce((p, q) => p + q, 0) / ys.length;
      ev.push({ t: T, type: 'rope', y0: ym, xa: Math.min(x0, x1), xb: Math.max(x0, x1) });
      srcS = [{ t: T, u: 0 }]; src = { u: 0, grab: false, fu: 0, motor: null };
      api.done('rope');
    }
  }
  // 擦除：只擦当前这一幕画出来的东西；返回那样东西出现的时刻，引擎退回到它出现之前
  function erase(path, T, a) {
    const near = (x, y, r) => path.some(([px, py]) => Math.hypot(px - x, py - y) < r);
    const pick = [];
    if (a === 0) {
      const sE = last('strip', T); if (sE && path.some(([px, py]) => px < SX1 && px > SX0 && Math.abs(py - BY) < 200)) pick.push(sE.t);
      const bE = last('ball', T); if (bE && near(BX, BY + ballY(T), 120)) pick.push(bE.t);
    }
    if (a === 1) { const rE = last('rope', T); if (rE && path.some(([px, py]) => Math.abs(py - RY) < 120 && px > RX0 - 40 && px < RX0 + NB * GAP)) pick.push(rE.t); }
    return pick.length ? Math.min(...pick) : null;
  }
  // 倒带后：把「活」状态从记录里恢复
  function truncate(t) {
    ev = ev.filter(e => e.t <= t);
    ballS = ballS.filter(p => p.t <= t); srcS = srcS.filter(p => p.t <= t);
    const lb = ballS[ballS.length - 1]; ball = { y: lb?.y ?? 0, v: lb?.v ?? 0, grab: false, fy: 0, maxPull: 0 };
    const ls = srcS[srcS.length - 1];
    const lm = last('motor', t), lst = last('stopMotor', t);
    src = { u: ls?.u ?? 0, grab: false, fu: 0, motor: lm && (!lst || lst.t < lm.t) ? { t0: lm.t0, A: lm.A, P: lm.P, ph: lm.ph } : null };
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
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.fillText(s, x, y); ctx.restore();
  }

  function render(ctx, T, { hint, a, s }) {
    // 黑板底：暖白 + 很淡的点阵
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, 1920, 1080);
    ctx.fillStyle = 'rgba(184,29,44,.07)';
    for (let x = 40; x < 1920; x += 48) for (let y = 40; y < 1080; y += 48) ctx.fillRect(x, y, 2, 2);

    // ── 第一幕 ──
    const bE = last('ball', T);
    if (bE) {
      const age = T - bE.t, k = sp(age, 0.5);
      const bx = bE.x + (BX - bE.x) * sp(age - 0.15, 0.6), by0 = bE.y + (BY - bE.y) * sp(age - 0.15, 0.6);
      const yb = ballY(T), y = by0 + yb;
      const spE = last('spring', T);
      const dim = a >= 1 ? 0.45 : 1;                                   // 第二幕时让位
      ctx.save(); ctx.globalAlpha = dim;
      if (spE) {
        const g = sp(T - spE.t, 0.5);
        ctx.fillStyle = '#C9AFA3'; ctx.fillRect(BX - 160 * g, CEIL - 14, 320 * g, 14);
        ctx.strokeStyle = '#C9AFA3'; ctx.lineWidth = 3;
        for (let x = BX - 150 * g; x < BX + 150 * g; x += 26) { ctx.beginPath(); ctx.moveTo(x, CEIL - 14); ctx.lineTo(x + 16, CEIL - 32); ctx.stroke(); }
        ctx.strokeStyle = '#6b6b73'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
        const yTop = CEIL + (y - BR - CEIL) * (1 - g) * 0;
        coil(ctx, BX, CEIL, CEIL + (y - BR - CEIL) * g, 12, 26);
        void yTop;
        // 平衡位置虚线 + 回复力
        ctx.setLineDash([8, 10]); ctx.strokeStyle = C.ink3; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(BX - 150, BY); ctx.lineTo(BX + 150, BY); ctx.stroke(); ctx.setLineDash([]);
        text(ctx, '平衡位置', BX + 158, BY + 34, { size: 24, color: C.ink3 });
        const fl = -yb * 0.95;
        if (Math.abs(fl) > 8) { arrow(ctx, BX + BR + 34, y, BX + BR + 34, y + fl, C.accent, 9, 26); text(ctx, '回复力', BX + BR + 52, y + fl / 2 + 10, { size: 26, color: C.accent, weight: 700, alpha: Math.min(1, Math.abs(fl) / 40) }); }
      }
      drawSphere(ctx, bx, y, BR, '#E8A23A', '#8A5A12', Math.min(1, age * 4), 0.86 + 0.14 * k);
      // 纸带：笔在小球左边，纸往左走，所以越往左越早，横轴就是时间
      const stE = last('strip', T);
      if (stE) {
        const g = sp(T - stE.t, 0.6), xL = SX1 - (SX1 - SX0) * g;
        ctx.fillStyle = '#fff'; ctx.strokeStyle = C.tint; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(xL, BY - 210, SX1 - xL, 420, 18); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = C.ink; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(xL + 20, BY); ctx.lineTo(SX1 - 10, BY); ctx.stroke();
        text(ctx, '← 时间 t 越往左越早', xL + 24, BY + 196, { size: 22, color: C.ink3, alpha: g });
        text(ctx, '振动图', xL + 24, BY - 172, { size: 32, color: C.ink, weight: 700, alpha: g });
        text(ctx, '一个点，所有时刻', xL + 140, BY - 172, { size: 24, color: C.ink3, alpha: g });
        // 曲线：纸上 τ 时刻画下的点，现在在 SX1 − (T−τ)·纸速
        ctx.save(); ctx.beginPath(); ctx.rect(xL, BY - 210, SX1 - xL, 420); ctx.clip();
        ctx.strokeStyle = C.accent; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.beginPath();
        let first = true;
        for (let x = SX1; x >= xL; x -= 4) { const tau = T - (SX1 - x) / SPX; if (tau < stE.t) break; const yy = BY + ballY(tau); first ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); first = false; }
        ctx.stroke(); ctx.restore();
        // 笔：从小球连到纸带右端
        ctx.strokeStyle = C.ink3; ctx.lineWidth = 2; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.moveTo(SX1, y); ctx.lineTo(bx - BR, y); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = C.accent; ctx.beginPath(); ctx.arc(SX1, y, 8, 0, 2 * PI); ctx.fill();
      }
      ctx.restore();
    }

    // ── 第二幕 ──
    const rE = last('rope', T);
    if (rE) {
      const age = T - rE.t;
      // 小球沿着老师划的线依次冒出来，再整齐落到绳的位置
      const settle = sp(age - 0.5, 0.6);
      ctx.save(); ctx.lineCap = 'round';
      const pts = [];
      for (let i = 0; i < NB; i++) {
        const app = sp(age - i * 0.012, 0.35);
        const xd = rE.xa + (rE.xb - rE.xa) * i / (NB - 1), x = xd + (RX0 + i * GAP - xd) * settle;
        const y = rE.y0 + (RY - rE.y0) * settle - beadU(i, T);
        pts.push([x, y, app]);
      }
      // 相邻小球之间的细弹簧
      ctx.strokeStyle = 'rgba(107,107,115,.75)'; ctx.lineWidth = 2;
      for (let i = 0; i + 1 < NB; i++) { const [x0, y0, a0] = pts[i], [x1, y1, a1] = pts[i + 1]; if (a1 < 0.5) continue; zig(ctx, x0, y0, x1, y1); }
      for (let i = NB - 1; i >= 0; i--) {
        const [x, y, app] = pts[i];
        if (i === 0) drawSphere(ctx, x, y, 22, '#E0485A', '#7A0E1A', app, 0.8 + 0.2 * app);
        else drawSphere(ctx, x, y, 14, '#9FB2C2', '#3E5566', app, 0.8 + 0.2 * app);
      }
      text(ctx, '波源', RX0 - 20, RY + 70 + Math.max(0, -beadU(0, T)), { size: 26, color: C.accent, weight: 700, alpha: settle });
      // 波已经传出去以后：在最前面标一下
      if (has('motor', T) || srcS.some(p => Math.abs(p.u) > 20)) text(ctx, '振动一个接一个传下去 → 这就是波', 1740, 1010, { size: 30, color: C.ink, weight: 600, align: 'right', alpha: Math.min(1, (T - (last('motor', T)?.t ?? T)) * 1.5) });
      ctx.restore();
    }

    // ── 停顿提示：下一步要操作的对象轻轻亮一下 ──
    if (hint > 0) drawHint(ctx, T, a, s, Math.min(1, hint));
  }
  function zig(ctx, x0, y0, x1, y1) {
    const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy, ny = ux, n = 5, lead = 15;
    ctx.beginPath(); ctx.moveTo(x0 + ux * lead, y0 + uy * lead);
    for (let k = 1; k <= n; k++) { const q = lead + (L - 2 * lead) * (k - 0.5) / n, s = k % 2 ? 5 : -5; ctx.lineTo(x0 + ux * q + nx * s, y0 + uy * q + ny * s); }
    ctx.lineTo(x1 - ux * lead, y1 - uy * lead); ctx.stroke();
  }
  function drawHint(ctx, T, a, s, k) {
    const pulse = 0.5 + 0.5 * Math.sin(T * 4), ring = (x, y, r) => { ctx.save(); ctx.strokeStyle = `rgba(184,29,44,${0.35 * k * (0.4 + 0.6 * pulse)})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, r + 10 * pulse, 0, 2 * PI); ctx.stroke(); ctx.restore(); };
    const ghost = (pts) => { ctx.save(); ctx.strokeStyle = `rgba(184,29,44,${0.22 * k})`; ctx.lineWidth = 5; ctx.setLineDash([10, 12]); ctx.lineDashOffset = -T * 40; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); ctx.restore(); };
    const id = api ? `${a}:${s}` : '';
    if (id === '0:0') ring(BX, BY, 40);
    if (id === '0:1') { ring(BX, BY + ballY(T), BR + 8); ghost([[BX, BY + 70], [BX, BY + 170]]); }
    if (id === '0:2') ghost([[BX - 120, BY], [SX0 + 200, BY]]);
    if (id === '1:0') ghost([[RX0, RY], [RX0 + NB * GAP - 40, RY]]);
    if (id === '1:1') { ring(RX0, RY - src.u, 30); ghost([[RX0 - 60, RY - 90], [RX0 - 60, RY + 90]]); }
  }

  // ── 翻页笔代做：和手指一样的路径 ──
  const tapAt = (x, y) => [{ at: 0, type: 'down', x, y }, { at: 0.08, type: 'up', x, y }];
  const path = (pts, dur, t0 = 0) => { const n = Math.max(8, Math.round(dur * 60)), out = [{ at: t0, type: 'down', x: pts(0)[0], y: pts(0)[1] }];
    for (let k = 1; k <= n; k++) { const [x, y] = pts(k / n); out.push({ at: t0 + dur * k / n, type: 'move', x, y }); }
    const [xe, ye] = pts(1); out.push({ at: t0 + dur + 0.02, type: 'up', x: xe, y: ye }); return out; };
  const acts = [
    { name: '一个点：什么是振动', steps: [
      { id: 'tap', hint: '在黑板右边点一下', note: '「先看最简单的：一个小球。」',
        auto: () => tapAt(BX, BY) },
      { id: 'pull', hint: '按住小球往下拉，再松手', note: '拉得越远，红箭头（回复力）越长，永远指回平衡位置。松手它就自己来回振。',
        auto: () => path(q => [BX, BY + 150 * Math.sin(q * PI / 2)], 0.9) },
      { id: 'strip', hint: '从小球往左划一条横线', note: '纸带匀速往左走，小球在上面画出「位移随时间」——振动图。',
        auto: () => path(q => [BX - 130 - 700 * q, BY + 6], 0.6) },
    ] },
    { name: '一排点：什么是波', steps: [
      { id: 'rope', hint: '在下面从左到右划一条长横线', note: '「把很多小球一个挨一个连起来——这就是介质。」',
        auto: () => path(q => [RX0 + (NB - 1) * GAP * q, RY + 10 * Math.sin(q * 6)], 0.8) },
      { id: 'shake', hint: '抓住最左边的红球，上下抖几下再松手', note: '抖一下，一个波峰跑过去；一直抖，就是一列波。松手后它按你的节奏继续振。',
        auto: () => path(q => [RX0, RY - 110 * Math.sin(q * 2 * PI * 2.5)], 2.5) },
    ] },
  ];

  return {
    acts, sim, render, hit, grab, drag, release, tap, stroke, erase, truncate,
    attach(x) { api = x; },
    debug: () => ({ n: srcS.length, maxU: Math.max(0, ...srcS.slice(-400).map(p => Math.abs(p.u))), motor: !!src.motor, grab: src.grab }),
  };
}
