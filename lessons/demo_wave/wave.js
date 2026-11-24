// 「机械波 · 知识点」黑板：寒假稍学过的学生，知识点快速过 + 攻克「波形图与振动图」。画面跟着老师的手走，一根手指或一支笔即可。
//   1 波是怎么形成的：划线 → 一排小球；抓左端上下抖 → 波传出去；点一个球 → 它只在原地振
//   2 形成条件：竖着一刀切断 → 传不过去；横着一笔接上 → 又传过去
//   3 横波与纵波：左右抖 → 纵波（疏密）；上下抖 → 横波
//   4 波速、频率、波长：声音从空气进入水中（曲线是图像，不是声音的样子）；点两处看每秒振几次；拧旋钮换音调
//   5 波形图与振动图：两张一样的图 → 一笔圈住绳子拍下波形图 → 在一点下面竖划长出振动图（从这里起绳子是光滑的）
//   6 两张图是同一个东西：圈住绳子开始连拍 → 照片一张张从绳上落下、往下流；点一行 → 那一刻的波形图；
//     点绳上一点 → 每张照片上这一点连成一竖列，放平就是它的振动图；点波峰 → 斜纹的斜度 = 波速；按住画面不放 = 定格
//   7 判断振动方向：在留下来的波形图上点一点 → 问号；把波形沿传播方向推一下 → 揭晓
// 每一幕结束，老师点右侧板书区，结论一字一字写出来（引擎负责）。
// 画面 = 时间 T 的函数：运动按时间记下来，倒带就是把时间往回拨，擦除就是退回到那样东西画出来之前。
// 波用「延迟」模型：位置 x 处重复波源 x/v 秒之前的动作——后面的点重复前面的点，只是晚一点。
const PI = Math.PI;
const C = { accent: '#B81D2C', deep: '#8C2A2C', soft: '#D9635C', ink: '#2E1519', ink2: '#5E4A47', ink3: '#97817C', tint: '#F5DCC4', line: '#EFC0B8', bg: '#FDF6F0', gold: '#C27C0E', blue: '#2563eb' };
const FONT = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';

// 绳（动画区宽 40~1410，右侧是板书区）
const RX0 = 100, NB = 34, GAP = 38, V = 360, DLY = GAP / V;          // 左端、质点数、间距、波速、相邻两点的延迟（每波长约 17~20 颗球，保证顺滑无锯齿）
const RY = 560, RYE = 230;                                          // 前三幕绳的高度；第五幕起上移
const LX = 34;                                                      // 纵波时质点前后偏移的上限（橡皮筋）
const XR = RX0 + (NB - 1) * GAP;                                    // 绳的右端
const CEIL_Y = 230;                                                 // 透视等效竖直弹簧的顶梁高度
// 声音（第四幕）
const SB = 640, SX0 = 150, SX1 = 1400, SYC = 560, SA = 70, VA = 110, VW = 484;   // 水面位置、曲线左右端、中线、振幅、空气 / 水中速度（像素/秒，按 340 : 1500）
// 第五幕的两张图
const GY1 = 500, GY2 = 790, GS = 0.6;
// 4 帧静止 T/4 胶片对比（方案 A：不滚动、不眼花，按 t = 0, T/4, T/2, 3T/4 定格 4 张大图）
const FY0 = 336, FH = 88, FS = 0.27;                                                // 第 1 帧中心高度、行距、帧内纵向缩放（顶部留足空隙不挡绳）
const PVB = { x0: 115, x1: 705, y: 890 }, PW = { x0: 810, x1: 1380, y: 890 };       // 底部两张大图：振动图（左）、波形图（右）

export function waveBoard({ part = 'all' } = {}) {
  let api = null;
  let ev = [];                     // { t, type, ... }
  let srcS = [];                   // { t, ux, uy }：绳左端（波源）的位移，uy 向上为正
  let phS = [];                    // { t, ph, f }：喇叭的相位与频率
  let src = { ux: 0, uy: 0, vx: 0, vy: 0, grab: false, axis: null, gx: 0, gy: 0, fx: 0, fy: 0, motor: null };
  let snd = { on: false, f: 1.0, ph: 0, grabKnob: false, ky: 0, f0: 1.0 };
  const hasIntro = part === 'm1' || part === 'all';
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
  const sp = (t, resp = 0.45) => { if (t <= 0) return 0; const w = 2 * PI / resp; return 1 - (1 + w * t) * Math.exp(-w * t); };
  const fade = (T, type, resp = 0.6) => { const e = last(type, T); return e ? sp(T - e.t, resp) : 0; };

  // ── 绳 ──
  function beadU(i, T) {                                            // 第 i 点（可以是小数）在 T 时刻的位移 [ux, uy]
    const tau = T - i * DLY;
    const cE = last('cut', T);
    if (cE && i >= cE.c) {
      const jE = last('join', T), arrive = tau + cE.c * DLY;
      if (arrive > cE.t && !(jE && jE.t > cE.t && arrive >= jE.t)) return [0, 0];
    }
    return [sampleAt(srcS, tau, 'ux'), sampleAt(srcS, tau, 'uy')];
  }
  const ropeY = T => {
    const base = part === 'm4' ? RYE : RY + (RYE - RY) * fade(T, 'act5', 0.9);
    return base + (178 - RYE) * fade(T, 'act6', 0.6);
  };
  const gapShift = (i, T) => {
    const cE = last('cut', T); if (!cE || i < cE.c) return 0;
    const jE = last('join', T), open = sp(T - cE.t, 0.35), close = jE && jE.t > cE.t ? sp(T - jE.t, 0.35) : 0;
    return 40 * open * (1 - close);
  };
  const beadXY = (i, T) => { const [ux, uy] = beadU(i, T); return [RX0 + i * GAP + gapShift(i, T) + ux, ropeY(T) - uy]; };
  const xOf = i => RX0 + i * GAP;
  function freezeWave(tn) {
    const arr = [];
    let peak = 0;
    for (let k = 0; k <= (NB - 1) * 4; k++) {
      const u = beadU(k / 4, tn)[1];
      arr.push(u);
      if (Math.abs(u) > peak) peak = Math.abs(u);
    }
    if (peak < 8 && src.motor && src.motor.axis === 'y') {
      for (let k = 0; k <= (NB - 1) * 4; k++) arr[k] = evalMotor(src.motor, tn - (k / 4) * DLY)[0];
    }
    return arr;
  }
  const frozenU = (arr, f) => {
    const idx = Math.max(0, Math.min(arr.length - 1, f * 4));
    const i0 = Math.floor(idx), i1 = Math.min(arr.length - 1, i0 + 1);
    return arr[i0] + (arr[i1] - arr[i0]) * (idx - i0);
  };

  // ── 声音：位置 x 处重复喇叭 τ(x) 秒前的振动；进水以后跑得快 ──
  const tauS = x => x <= SB ? (x - SX0) / VA : (SB - SX0) / VA + (x - SB) / VW;
  function soundY(x, T) {
    const on = last('spk', T); if (!on) return 0;
    const t = T - tauS(x); if (t < on.t) return 0;
    const ramp = Math.min(1, (t - on.t) / 0.4);
    return SA * ramp * Math.sin(sampleAt(phS, t, 'ph'));
  }
  const soundF = (x, T) => { const on = last('spk', T), t = T - tauS(x); return on && t >= on.t ? sampleAt(phS, t, 'f') : 0; };

  // ── 真正发出的声音：media/mambo.mp3（老师提供）存在就放它，拧旋钮 = 变速变调；不存在就用一个电子音 ──
  const audio = { el: null, ok: null, ctx: null, osc: null, gain: null };
  try { const a = new Audio('media/mambo.mp3'); a.loop = true; a.preservesPitch = false; a.addEventListener('canplaythrough', () => audio.ok = true); a.addEventListener('error', () => audio.ok = false); audio.el = a; } catch { audio.ok = false; }
  function sound(on, f) {
    try {
      if (audio.ok) { const a = audio.el; a.playbackRate = Math.max(0.5, Math.min(2, f)); if (on && a.paused) a.play().catch(() => {}); if (!on && !a.paused) a.pause(); return; }
      if (on && !audio.ctx) { audio.ctx = new AudioContext(); audio.gain = audio.ctx.createGain(); audio.gain.gain.value = 0.08; audio.gain.connect(audio.ctx.destination);
        audio.osc = audio.ctx.createOscillator(); audio.osc.type = 'triangle'; audio.osc.connect(audio.gain); audio.osc.start(); }
      if (audio.ctx) { audio.osc.frequency.setTargetAtTime(330 * f, audio.ctx.currentTime, 0.05); audio.gain.gain.setTargetAtTime(on ? 0.08 : 0, audio.ctx.currentTime, 0.05); }
    } catch {}
  }

  // ── 透视展开整排等效弹簧时的极轻和声呼吸（其余步骤静音，不加点击音效） ──
  let sfxCtx = null;
  function playRevealChime() {
    try {
      if (!hasIntro || !api || api.act !== 0 || has('act4', api.T)) return;
      if (!sfxCtx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) sfxCtx = new AC(); }
      if (!sfxCtx) return;
      if (sfxCtx.state === 'suspended') sfxCtx.resume().catch(() => {});
      const c = sfxCtx, now = c.currentTime;
      for (const freq of [261.6, 392.0, 523.3]) {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(0.032, now + 0.12);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
        o.connect(g).connect(c.destination); o.start(now); o.stop(now + 0.96);
      }
    } catch {}
  }

  // ── 物理推进：二阶临界阻尼跟手（带柔和速度上限）+ 松手 C¹ 位置/速度双连续解析接棒 ──
  function followSmooth(u, v, target, dt, kp, maxV) {
    const kv = 4 * kp, n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    for (let k = 0; k < n; k++) {
      const vDes = maxV * Math.tanh((kp * (target - u)) / maxV);
      v += kv * (vDes - v) * h;
      u += v * h;
    }
    return [u, v];
  }
  function evalMotor(m, T) {
    const dt = Math.max(0, T - m.t0), w1 = 2 * PI / m.P, w0 = m.w0 ?? w1, tauW = 0.65;
    const eW = Math.exp(-dt / tauW), w = w1 + (w0 - w1) * eW;
    const ph = m.ph + w1 * dt + (w0 - w1) * tauW * (1 - eW);
    const A0 = m.A0 ?? m.A, respA = 0.9, a = 2 * PI / respA;
    const kA = sp(dt, respA), dkA = dt > 0 ? a * a * dt * Math.exp(-a * dt) : 0;
    const A = A0 + (m.A - A0) * kA, dA = (m.A - A0) * dkA;
    const s = Math.sin(ph), c = Math.cos(ph);
    return [A * s, dA * s + A * w * c];
  }
  function sim(dt, T) {
    sound(has('spk', T) && api?.act === 0 && has('act4', T) && !has('act5', T) && dt < 0.1, snd.f);
    if (has('rope', T)) {
      if (src.grab) {
        if (src.axis === 'y') { [src.uy, src.vy] = followSmooth(src.uy, src.vy, src.fy, dt, 10, 500); [src.ux, src.vx] = followSmooth(src.ux, src.vx, 0, dt, 6, 170); }
        else if (src.axis === 'x') { [src.ux, src.vx] = followSmooth(src.ux, src.vx, src.fx, dt, 10, 170); [src.uy, src.vy] = followSmooth(src.uy, src.vy, 0, dt, 6, 500); }
        else { [src.ux, src.vx] = followSmooth(src.ux, src.vx, src.fx, dt, 10, 170); [src.uy, src.vy] = followSmooth(src.uy, src.vy, src.fy, dt, 10, 500); }
      } else if (src.motor) {
        const m = src.motor, [u, v] = evalMotor(m, T);
        if (m.axis === 'x') { src.ux = u; src.vx = v; [src.uy, src.vy] = followSmooth(src.uy, src.vy, 0, dt, 6, 500); }
        else { src.uy = u; src.vy = v; [src.ux, src.vx] = followSmooth(src.ux, src.vx, 0, dt, 6, 170); }
      } else {
        [src.ux, src.vx] = followSmooth(src.ux, src.vx, 0, dt, 6, 170);
        [src.uy, src.vy] = followSmooth(src.uy, src.vy, 0, dt, 6, 500);
      }
      srcS.push({ t: T, ux: src.ux, uy: src.uy });
    }
    if (has('spk', T)) { snd.ph += 2 * PI * snd.f * dt; phS.push({ t: T, ph: snd.ph, f: snd.f }); }
    while (srcS.length > 2 && srcS[1].t < T - 120) srcS.shift();
    while (phS.length > 2 && phS[1].t < T - 120) phS.shift();
  }
  function motorFrom(T, axis) {
    const key = axis === 'x' ? 'ux' : 'uy', vkey = axis === 'x' ? 'vx' : 'vy';
    const rec = srcS.filter(p => p.t > T - 6), zc = [];
    for (let k = 1; k < rec.length; k++) if ((rec[k - 1][key] > 0) !== (rec[k][key] > 0) && Math.abs(rec[k][key] - rec[k - 1][key]) > 0.3) zc.push(rec[k].t);
    if (zc.length < 3) return null;
    const ints = zc.slice(1).map((t, k) => t - zc[k]).slice(-4);
    const Praw = 2 * ints.reduce((p, q) => p + q, 0) / ints.length;
    const P = Math.min(2.6, Math.max(1.75, Praw));
    const u0 = src[key], v0 = src[vkey];
    const Amax = axis === 'x' ? LX : 150;
    const peak = Math.max(...rec.filter(p => p.t > T - Math.max(P, 2.2)).map(p => Math.abs(p[key])));
    const A = Math.min(Amax, Math.max(axis === 'x' ? 18 : 90, peak, Math.abs(u0)));
    // 以当前手速周期起步，且反推 w0 保证 A0 不越界，随后 0.9s 平滑滑行到黄金周期 P
    const P0 = Math.min(2.6, Math.max(0.95, Praw));
    let w0 = 2 * PI / P0;
    const room = Math.sqrt(Math.max(axis === 'x' ? 36 : 400, Amax * Amax - u0 * u0));
    if (Math.abs(v0) / w0 > room) w0 = Math.min(2 * PI / 0.72, Math.abs(v0) / room);
    const A0 = Math.hypot(u0, v0 / w0);
    const ph = A0 > 0.5 ? Math.atan2(u0, v0 / w0) : 0;
    return { t0: T, A, P, ph, axis, A0: A0 > 0.5 ? A0 : 0, w0 };
  }

  // ── 4 帧静止 T/4 胶片（方案 A）：定格 t = 0, T/4, T/2, 3T/4 四张清晰波形 ──
  const filmE = T => last('film', T);
  const frameY = k => FY0 + k * FH;
  function makeFilmSnap(T) {
    const m = src.motor && src.motor.axis === 'y' ? src.motor : { t0: T, A: 95, P: 1.9, ph: 0, axis: 'y' };
    const P = m.P || 1.9, A = Math.min(110, Math.max(85, m.A || 95));
    // 对齐当前绳波相位，使第 0 帧恰好等于拍照瞬间绳子的波形，随后 3 帧严格右移 λ/4、λ/2、3λ/4
    const dt = Math.max(0, T - m.t0), w1 = 2 * PI / P, w0 = m.w0 ?? w1, tauW = 0.65;
    const ph0 = m.ph + w1 * dt + (w0 - w1) * tauW * (1 - Math.exp(-dt / tauW));
    const lamB = (V * P) / GAP;
    return { t: T, type: 'film', A, P, ph0, lamB };
  }
  // 第 i 颗质点在相对时刻 fracT（单位：周期 T，0 / 0.25 / 0.5 / 0.75）处的位移
  const filmU = (fe, i, fracT) => fe.A * Math.sin(fe.ph0 + 2 * PI * (fracT - i / fe.lamB));
  // 在第 0 帧找一个在 0 ~ 3T/4 全程都能完整留在绳子内的波峰位置
  function findFilmCrest(fe, nearF = 7) {
    let best = -1, bd = 1e9;
    const maxF = NB - 1.5 - 0.75 * fe.lamB;
    for (let n = -3; n <= 6; n++) {
      const f = fe.lamB * ((fe.ph0 - PI / 2) / (2 * PI) + n);
      if (f >= 1.0 && f <= maxF && Math.abs(f - nearF) < bd) { bd = Math.abs(f - nearF); best = f; }
    }
    if (best < 0) {
      // 兜底：取 [1, maxF] 中位移最高处
      let hi = -1e9;
      for (let f = 1; f <= Math.max(2, maxF); f += 0.1) { const u = filmU(fe, f, 0); if (u > hi) { hi = u; best = f; } }
    }
    return best;
  }
  // 在右下角留存波形图上找一个靠近平衡位置（半山腰斜坡最陡处）的点，避免落到波谷/波峰底部
  function findAskIdx(T, nearI = 14) {
    const fe = filmE(T), rowE = last('row', T);
    if (!fe || !rowE) return nearI;
    const u = i => filmU(fe, i, rowE.k * 0.25);
    let best = nearI, bestScore = -1e9;
    for (let i = 5; i <= NB - 6; i++) {
      const val = Math.abs(u(i)), slope = Math.abs(u(i - 0.5) - u(i + 0.5));
      const score = slope * 3 - Math.abs(val - 0.22 * fe.A) * 1.5 - Math.abs(i - nearI) * 2.2;
      if (score > bestScore) { bestScore = score; best = i; }
    }
    return best;
  }

  // ── 手势 ──
  function hit(x, y, T) {
    const inSound = has('act4', T) && !has('act5', T);
    if (has('rope', T) && !has('act4', T) && !has('act5', T) && !has('act6', T)) { const [sx, sy] = beadXY(0, T);
      // 要抖波源的那几步：小球振动经过的整条竖带都算抓到；剪/接绳只认小球本身；进入声音/双图/胶片段后不再允许抓波源，避免圈绳拍照误停波源
      const strip = ['shake', 'long', 'trans'].includes(api.stepId) && Math.abs(x - sx) < 90 && Math.abs(y - ropeY(T)) < 220;
      if (strip || Math.hypot(x - sx, y - sy) < 70) return 'src'; }
    if (inSound && has('spk', T) && Math.hypot(x - 300, y - 900) < 70) return 'knob';
    return null;
  }
  const rubber = (d, lim) => lim * Math.tanh(d / lim);
  function grab(h, x, y, T) {
    if (h === 'src') { Object.assign(src, { grab: true, axis: api.stepId === 'shake' ? 'y' : null, gx: x, gy: y, fx: src.ux, fy: src.uy, motor: null }); ev.push({ t: T, type: 'stopMotor' }); }
    if (h === 'knob') { snd.grabKnob = true; snd.ky = y; snd.f0 = snd.f; }
  }
  function drag(h, x, y, T) {
    if (h === 'src') {
      const dx = x - src.gx, dy = y - src.gy;
      if (!src.axis && Math.hypot(dx, dy) > 22) src.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (src.axis === 'y') src.fy = Math.max(-150, Math.min(150, ropeY(T) - y));
      if (src.axis === 'x') src.fx = rubber(x - RX0, LX);
    }
    if (h === 'knob') snd.f = Math.max(0.5, Math.min(1.8, snd.f0 - (y - snd.ky) / 220));
  }
  function release(h, T) {
    if (h === 'src') {
      src.grab = false;
      const m = src.axis ? motorFrom(T, src.axis) : null;
      if (m) { src.motor = m; ev.push({ t: T, type: 'motor', ...m }); if (m.axis === 'y') { api.done('shake'); api.done('trans'); } else api.done('long'); }
    }
    if (h === 'knob') { snd.grabKnob = false; ev.push({ t: T, type: 'knob', f: snd.f }); if (Math.abs(snd.f - 1.0) > 0.25) api.done('knob'); }
  }
  function tap(x, y, T) {
    const st = api.stepId;
    if (st === 'model' && x < 1420) { ev.push({ t: T, type: 'model' }); api.done('model'); return; }
    if (st === 'spring_one' && x < 1420) { ev.push({ t: T, type: 'spring_one' }); api.done('spring_one'); return; }
    if (st === 'spring_all' && x < 1420) { ev.push({ t: T, type: 'spring_all' }); playRevealChime(); api.done('spring_all'); return; }
    if (st === 'pick') {
      // 珠子在上下动，只看左右位置：点在绳子振动范围内，就选左右最近的那颗
      if (Math.abs(y - ropeY(T)) < 220 && x > RX0 + 40 && x < XR + 40) { const i = Math.max(2, Math.min(NB - 1, Math.round((x - RX0) / GAP))); ev.push({ t: T, type: 'pick', i }); api.done('pick'); }
    }
    if (st === 'speaker' && Math.hypot(x - 95, y - SYC) < 90) { ev.push({ t: T, type: 'spk' }); snd.on = true; api.done('speaker'); }
    if (st === 'probes' && x > SX0 + 30 && x < SX1 - 10 && Math.abs(y - SYC) < 140) {
      const side = x < SB ? 'air' : 'water';
      if (!ev.some(e => e.type === 'probe' && e.side === side)) ev.push({ t: T, type: 'probe', side, x });
      if (ev.some(e => e.type === 'probe' && e.side === 'air') && ev.some(e => e.type === 'probe' && e.side === 'water')) api.done('probes');
    }
    if (st === 'conflict' && x < 1400) { ev.push({ t: T, type: 'conflict' }); api.done('conflict'); }
    if (st === 'film' && x < 1420) { ev.push(makeFilmSnap(T)); api.flash(); api.done('film'); return; }
    if (st === 'row' && filmE(T) && x > 60 && x < 1430 && y > FY0 - FH * 0.6 && y < frameY(3) + FH * 0.6) {
      const k = Math.max(0, Math.min(3, Math.round((y - FY0) / FH)));
      ev.push({ t: T, type: 'row', k }); api.done('row'); return;
    }
    if (st === 'col' && filmE(T) && x > RX0 + 30 && x < XR + 20 && y > 90 && y < frameY(3) + FH * 0.6) {
      const i = Math.max(2, Math.min(NB - 2, Math.round((x - RX0) / GAP)));
      ev.push({ t: T, type: 'col', i }); api.done('col'); return;
    }
    if (st === 'ridge' && filmE(T) && x > 60 && x < 1430 && y > FY0 - FH * 0.6 && y < frameY(3) + FH * 0.6) {
      const fe = filmE(T), f0 = (x - RX0) / GAP;
      const bi = findFilmCrest(fe, f0);
      ev.push({ t: T, type: 'ridge', i: bi }); api.done('ridge'); return;
    }
    if (st === 'ask' && x > PW.x0 - 20 && x < PW.x1 + 20 && Math.abs(y - PW.y) < 110 && last('row', T)) {
      const rawI = Math.max(4, Math.min(NB - 5, Math.round((x - PW.x0) / (PW.x1 - PW.x0) * (NB - 1))));
      const fe = filmE(T), rowE = last('row', T);
      const tooFlat = fe && rowE && Math.abs(filmU(fe, rawI, rowE.k * 0.25)) > 0.58 * fe.A;
      const i = tooFlat ? findAskIdx(T, rawI) : rawI;
      ev.push({ t: T, type: 'ask', i }); api.done('ask');
    }
  }
  function stroke(path, T) {
    const st = api.stepId;
    const [x0, y0] = path[0], [x1, y1] = path[path.length - 1], dx = x1 - x0, dy = y1 - y0;
    const xs = path.map(p => p[0]), ys = path.map(p => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const ry = ropeY(T);
    if (st === 'rope' && Math.abs(dx) > 480 && Math.abs(dy) < 160) {
      const ym = ys.reduce((p, q) => p + q, 0) / ys.length;
      ev.push({ t: T, type: 'rope', y0: ym, xa: Math.min(x0, x1), xb: Math.max(x0, x1) });
      srcS = [{ t: T, ux: 0, uy: 0 }]; src = { ux: 0, uy: 0, vx: 0, vy: 0, grab: false, axis: null, gx: 0, gy: 0, fx: 0, fy: 0, motor: null };
      api.done('rope'); return;
    }
    if (st === 'cut' && minY < ry - 90 && maxY > ry + 90 && maxX - minX < 220) {
      const c = Math.round(((minX + maxX) / 2 - RX0) / GAP + 0.5);
      if (c >= 6 && c <= NB - 4) { ev.push({ t: T, type: 'cut', c }); api.done('cut'); }
      return;
    }
    if (st === 'join') {
      const cE = last('cut', T);
      if (cE) { const gx = RX0 + (cE.c - 0.5) * GAP + 20; if (minX < gx - 15 && maxX > gx + 15 && Math.abs(dx) > 50 && Math.abs((minY + maxY) / 2 - ry) < 120) { ev.push({ t: T, type: 'join' }); api.done('join'); } }
      return;
    }
    if (st === 'snap' && maxX - minX > (XR - RX0) * 0.7 && Math.hypot(dx, dy) < 380) {
      const ry0 = ropeY(Math.max(0, T - 1.0));
      if ((minY < ry - 45 && maxY > ry + 45) || (minY < ry0 - 45 && maxY > ry0 + 45)) {
        ev.push({ t: T, type: 'snap', wave: freezeWave(T) }); api.flash(); api.done('snap'); return;
      }
    }
    if (st === 'vg' && dy > 120 && Math.abs(dx) < 120 && y0 > ry + 30) {
      const i = Math.round((x0 - RX0) / GAP);
      if (i >= 6 && i < NB) { ev.push({ t: T, type: 'vg', i }); api.done('vg'); }
      return;
    }
    // 4 帧静止 T/4 胶片：圈住绳子或点一下画面均可拍下
    if (st === 'film' && maxX - minX > (XR - RX0) * 0.5 && minY < ry - 40 && maxY > ry + 40) {
      ev.push(makeFilmSnap(T)); api.flash(); api.done('film'); return;
    }
    // 判断方向：把波形图沿传播方向（往右）推一下
    if (st === 'shift' && x0 > PW.x0 - 40 && x0 < PW.x1 + 40 && Math.abs(y0 - PW.y) < 110) {
      if (dx > 30) { ev.push({ t: T, type: 'shift', ok: true }); api.done('shift'); }
      else if (dx < -30) ev.push({ t: T, type: 'shift', ok: false });
    }
  }
  function seedM1(T) {
    if (!hasIntro) return;
    if (!has('rope', T)) {
      ev.push({ t: T, type: 'rope', y0: RY, xa: RX0, xb: XR, fromIntro: true });
      if (!srcS.length) srcS = [{ t: T, ux: 0, uy: 0 }];
    }
  }
  function seedM4(T) {
    if (part !== 'm4') return;
    if (!has('rope', T)) ev.push({ t: T, type: 'rope', y0: RYE, xa: RX0, xb: XR });
    if (!has('act5', T)) ev.push({ t: T, type: 'act5' });
    if (!src.motor || src.motor.axis !== 'y') {
      const m = { t0: T - 10, A: 95, P: 1.9, ph: 0, axis: 'y' };
      src.motor = m;
      ev.push({ t: T, type: 'motor', ...m });
      srcS = [];
      for (let q = -10; q <= 0.001; q += 1 / 60) {
        const tt = T + q;
        srcS.push({ t: tt, ux: 0, uy: evalMotor(m, tt)[0] });
      }
      const [u, v] = evalMotor(m, T);
      src.uy = u; src.vy = v;
    }
  }
  function onStep(a, s, T, fromTruncate) {
    if (fromTruncate || a !== 0) return;
    const stId = acts[0]?.steps[s]?.id;
    if (part === 'm3' && !has('act4', T)) ev.push({ t: T, type: 'act4' });
    if (part === 'm4') seedM4(T);
    if (stId === 'cut' && has('spring_one', T) && !has('hide_springs', T)) ev.push({ t: T, type: 'hide_springs' });
    if (stId === 'long' && !has('stage_type', T)) ev.push({ t: T, type: 'stage_type' });
    if (stId === 'speaker' && !has('act4', T)) ev.push({ t: T, type: 'act4' });
    if (stId === 'conflict' && !has('act5', T)) {
      ev.push({ t: T, type: 'act5' });
      if (!src.motor || src.motor.axis !== 'y') { const m = { t0: T, A: 95, P: 1.9, ph: 0, axis: 'y' }; src.motor = m; ev.push({ t: T, type: 'motor', ...m }); }   // 绳子回来时确保横波在振
    }
    if (stId === 'film' && !has('act6', T)) ev.push({ t: T, type: 'act6' });
  }
  function truncate(t) {
    ev = ev.filter(e => e.t <= t);
    srcS = srcS.filter(p => p.t <= t); phS = phS.filter(p => p.t <= t);
    const ls = srcS[srcS.length - 1], ls0 = srcS[srcS.length - 2], lm = last('motor', t), lst = last('stopMotor', t);
    const dts = ls && ls0 && ls.t > ls0.t ? ls.t - ls0.t : 0;
    src = { ux: ls?.ux ?? 0, uy: ls?.uy ?? 0, vx: dts ? (ls.ux - ls0.ux) / dts : 0, vy: dts ? (ls.uy - ls0.uy) / dts : 0, grab: false, axis: null, gx: 0, gy: 0, fx: 0, fy: 0, motor: lm && (!lst || lst.t < lm.t) ? { t0: lm.t0, A: lm.A, P: lm.P, ph: lm.ph, axis: lm.axis, A0: lm.A0, w0: lm.w0 } : null };
    const lp = phS[phS.length - 1];
    snd = { on: has('spk', t), f: last('knob', t)?.f ?? 1.0, ph: lp?.ph ?? 0, grabKnob: false, ky: 0, f0: 1.0 };
    if (hasIntro && !has('rope', t)) seedM1(t);
    if (part === 'm3' && !has('act4', t)) ev.push({ t, type: 'act4' });
    if (part === 'm4' && !has('rope', t)) seedM4(t);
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
    if (alpha <= 0.01) return;
    ctx.save(); ctx.globalAlpha *= alpha;
    ctx.fillStyle = 'rgba(94,27,34,.18)'; ctx.beginPath(); ctx.ellipse(x + 6, y + r * 0.95 * scale + 8, r * 0.8 * scale, r * 0.22 * scale, 0, 0, 2 * PI); ctx.fill();
    const s = sphere(r, c0, c1); ctx.drawImage(s, x - r * 2 * scale, y - r * 2 * scale, r * 4 * scale, r * 4 * scale); ctx.restore();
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
    api.tex(ctx, s, x, y, { size, color, weight, align, alpha, font: FONT });     // 交给引擎的公式层：$…$ 里是 LaTeX
  }
  function zig(ctx, x0, y0, x1, y1) {
    const L = Math.hypot(x1 - x0, y1 - y0); if (L < 2) return;
    const ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy, ny = ux, n = 5, lead = Math.min(15, L * 0.3);
    ctx.beginPath(); ctx.moveTo(x0 + ux * lead, y0 + uy * lead);
    for (let k = 1; k <= n; k++) { const q = lead + (L - 2 * lead) * (k - 0.5) / n, s = k % 2 ? 5 : -5; ctx.lineTo(x0 + ux * q + nx * s, y0 + uy * q + ny * s); }
    ctx.lineTo(x1 - ux * lead, y1 - uy * lead); ctx.stroke();
  }
  const card = (ctx, x, y, w, h, alpha = 1) => { if (alpha <= 0.01) return; ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.strokeStyle = C.tint; ctx.lineWidth = 2; ctx.shadowColor = 'rgba(46,21,25,.08)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6; ctx.beginPath(); ctx.roundRect(x, y, w, h, 20); ctx.fill(); ctx.shadowColor = 'transparent'; ctx.stroke(); ctx.restore(); };   // 和例题同一种卡片材质
  function curvePath(ctx, f, x0, x1, step = 3) { ctx.beginPath(); for (let x = x0; x <= x1; x += step) { const y = f(x); x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } }

  function drawBeam(ctx, x0, x1, y, alpha, col = C.ink2) {
    if (alpha <= 0.01) return;
    ctx.save(); ctx.globalAlpha *= alpha; ctx.strokeStyle = col; ctx.lineCap = 'round';
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
    ctx.lineWidth = 1.5;
    for (let x = x0 + 8; x <= x1 - 4; x += 18) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 9, y - 12); ctx.stroke(); }
    ctx.restore();
  }
  function vSpring(ctx, x, y0, y1, amp, coils, lw) {
    const L = y1 - y0; if (L < 12) return;
    const lead = Math.min(16, L * 0.16), body = L - 2 * lead;
    ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y0 + lead);
    for (let k = 1; k <= coils * 2; k++) {
      const y = y0 + lead + body * (k - 0.5) / (coils * 2), s = k % 2 ? amp : -amp;
      ctx.lineTo(x + s, y);
    }
    ctx.lineTo(x, y1 - lead); ctx.lineTo(x, y1); ctx.stroke();
  }
  function drawXraySprings(ctx, T, sel) {
    const s1E = last('spring_one', T), sAllE = last('spring_all', T), hideE = last('hide_springs', T);
    if (!s1E || sel <= 0) return;
    const vis = sp(T - s1E.t, 0.5) * (hideE ? Math.max(0, 1 - sp(T - hideE.t, 0.6)) : 1);
    if (vis <= 0.01) return;
    const allK = sAllE ? sp(T - sAllE.t, 0.55) : 0, px = xOf(sel);
    const beamL = (px - 44) + ((RX0 - 30) - (px - 44)) * allK;
    const beamR = (px + 44) + ((XR + 30) - (px + 44)) * allK;
    drawBeam(ctx, beamL, beamR, CEIL_Y, vis * (0.72 - 0.16 * allK), allK > 0.5 ? C.ink3 : C.gold);
    if (sAllE) {
      const allAge = T - sAllE.t;
      ctx.save(); ctx.strokeStyle = 'rgba(94,74,71,.30)';
      for (let i = 0; i < NB; i++) {
        if (i === sel) continue;
        const app = sp(allAge - Math.abs(i - sel) * 0.018, 0.35) * vis;
        if (app <= 0.01) continue;
        const [bx, by] = beadXY(i, T), r = i === 0 ? 22 : 14;
        ctx.save(); ctx.globalAlpha *= app; vSpring(ctx, bx, CEIL_Y, by - r, 6.5, 11, 1.4); ctx.restore();
      }
      ctx.restore();
    }
    const [gx, gy] = beadXY(sel, T);
    ctx.save(); ctx.globalAlpha *= vis; ctx.strokeStyle = 'rgba(194,124,14,.85)';
    vSpring(ctx, gx, CEIL_Y, gy - 19, 10 - 2.5 * allK, 10, 2.2);
    ctx.restore();
    if (allK < 0.99) text(ctx, '这一颗质点：等效于竖直弹簧振子', Math.min(Math.max(px, 340), 1120), CEIL_Y - 30, { size: 25, color: C.gold, weight: 700, align: 'center', alpha: vis * (1 - allK) });
    if (allK > 0.01) text(ctx, '每个质点都在原地做简谐振动，只是后面的比前面晚了一拍', 740, CEIL_Y - 30, { size: 26, color: C.ink, weight: 700, align: 'center', alpha: vis * allK });
  }

  function render(ctx, T, { hint, a }) {
    const k4 = part === 'm3' ? 1 : fade(T, 'act4', 0.6), k5 = part === 'm4' ? 1 : fade(T, 'act5', 0.7), k6 = fade(T, 'act6', 0.6);
    const ropeAlpha = part === 'm3' ? 0 : (part === 'm4' ? 1 : 1 - k4 * (1 - k5));
    if (has('rope', T) && ropeAlpha > 0.01) { ctx.save(); ctx.globalAlpha = ropeAlpha; drawRope(ctx, T, a, k5); ctx.restore(); }
    if (k4 > 0.01 && k5 < 0.99 && part !== 'm4') { ctx.save(); ctx.globalAlpha = k4 * (1 - k5); drawSound(ctx, T); ctx.restore(); }
    if (has('act5', T) && k6 < 0.99) { ctx.save(); ctx.globalAlpha = k5 * (1 - k6); drawGraphs(ctx, T); ctx.restore(); }
    if (api.held) text(ctx, '⏸ 定格中（松手继续）', 740, 120, { size: 26, color: C.accent, weight: 700, align: 'center' });
    if (k6 > 0.01) drawFilm(ctx, T, a, k6);
    if (hint > 0) drawHint(ctx, T, Math.min(1, hint));
  }

  // 绳：前段是一排小球连着细弹簧；进入双图段起换成光滑的绳子
  function drawRope(ctx, T, a, k5) {
    const rE = last('rope', T), age = T - rE.t, settle = (part === 'm4' || rE.fromIntro) ? 1 : sp(age - 0.5, 0.6), k6 = fade(T, 'act6', 0.6);
    const pE = last('pick', T), vE = last('vg', T), cE = last('cut', T), jE = last('join', T), stE = last('stage_type', T), colE = last('col', T);
    const inIntro = !has('act4', T) && part !== 'm4';
    const sel = has('act6', T) ? (colE ? colE.i : -1) : (has('act5', T) && vE ? vE.i : pE && inIntro && !cE && !stE ? pE.i : -1);
    // 胶片段把顶部实绳半幅归一限制在 <=56px，确保波谷绝不碰到下方第 1 张胶片框
    const ampCap = Math.min(0.6, 56 / Math.max(56, src.motor?.A || 95));
    const ampMul = 1 - (1 - ampCap) * k6;
    const place = f => { const [bx, by] = beadXY(f, T), ry = ropeY(T), by2 = ry + (by - ry) * ampMul, xd = rE.xa + (rE.xb - rE.xa) * f / (NB - 1); return [xd + (bx - xd) * settle, rE.y0 + (by2 - rE.y0) * settle]; };
    const pts = []; for (let i = 0; i < NB; i++) pts.push([...place(i), rE.fromIntro ? 1 : sp(age - i * 0.012, 0.35)]);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (k5 < 0.99 && srcS.some(p => Math.abs(p.ux) > 4)) for (let i = 0; i + 1 < NB; i++) {           // 纵波的疏密
      if (cE && i + 1 === cE.c) continue;
      const d = pts[i + 1][0] - pts[i][0] - (gapShift(i + 1, T) - gapShift(i, T)), c = Math.max(-1, Math.min(1, (GAP - d) / 16));
      if (Math.abs(c) < 0.08) continue;
      ctx.fillStyle = c > 0 ? `rgba(184,29,44,${0.22 * c * (1 - k5)})` : `rgba(37,99,235,${0.10 * -c * (1 - k5)})`;
      ctx.fillRect(pts[i][0], ropeY(T) - 46, d, 92);
    }
    const apart = cE && (!(jE && jE.t > cE.t) || sp(T - jE.t, 0.35) < 0.7);
    if (sel > 0 && !has('act6', T)) {                                  // 被点中的点：它这几秒走过的范围（胶片段改由竖虚线串起 4 帧）
      let lo = 1e9, hi = -1e9, xm = 0;
      for (let q = 0; q < 60; q++) { const [bx, by] = beadXY(sel, T - q * 0.05); lo = Math.min(lo, by); hi = Math.max(hi, by); xm += bx / 60; }
      ctx.strokeStyle = 'rgba(194,124,14,.5)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(xm, lo); ctx.lineTo(xm, hi); ctx.stroke();
    }
    const modelK = (hasIntro && inIntro) ? fade(T, 'model', 0.65) : 1;
    const realRopeK = Math.max(k5, 1 - modelK);
    const beadsK = (1 - k5) * modelK;
    if (inIntro && hasIntro) drawXraySprings(ctx, T, sel);
    if (beadsK > 0.01) {                                               // 小球 + 弹簧
      ctx.save(); ctx.globalAlpha *= beadsK;
      ctx.strokeStyle = 'rgba(107,107,115,.75)'; ctx.lineWidth = 2;
      for (let i = 0; i + 1 < NB; i++) { if (pts[i + 1][2] < 0.5 || (apart && i + 1 === cE.c)) continue; zig(ctx, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]); }
      for (let i = NB - 1; i >= 1; i--) { const [x, y, app] = pts[i]; i === sel ? drawSphere(ctx, x, y, 19, '#F2B84B', '#8A5A12', app) : drawSphere(ctx, x, y, 14, '#9FB2C2', '#3E5566', app, 0.8 + 0.2 * app); }
      ctx.restore();
    }
    if (realRopeK > 0.01) {                                            // 光滑的绳子
      ctx.save(); ctx.globalAlpha *= realRopeK;
      const q = []; for (let f = 0; f <= NB - 1 + 1e-9; f += 0.25) q.push(place(f));
      const p = new Path2D(); p.moveTo(q[0][0], q[0][1]);
      for (let k = 1; k < q.length - 1; k++) p.quadraticCurveTo(q[k][0], q[k][1], (q[k][0] + q[k + 1][0]) / 2, (q[k][1] + q[k + 1][1]) / 2);
      p.lineTo(q[q.length - 1][0], q[q.length - 1][1]);
      ctx.save(); ctx.translate(4, 7); ctx.strokeStyle = 'rgba(94,27,34,.16)'; ctx.lineWidth = 14; ctx.stroke(p); ctx.restore();
      ctx.strokeStyle = '#7E5A38'; ctx.lineWidth = 14; ctx.stroke(p);
      ctx.strokeStyle = '#C99C6E'; ctx.lineWidth = 10; ctx.stroke(p);
      ctx.save(); ctx.setLineDash([3, 9]); ctx.strokeStyle = 'rgba(126,90,56,.55)'; ctx.lineWidth = 10; ctx.stroke(p); ctx.restore();
      ctx.save(); ctx.translate(0, -3); ctx.strokeStyle = 'rgba(245,226,200,.75)'; ctx.lineWidth = 2.5; ctx.stroke(p); ctx.restore();
      if (sel > 0 && k5 > 0.01) drawSphere(ctx, pts[sel][0], pts[sel][1], 15, '#F2B84B', '#8A5A12', k5);
      ctx.restore();
    }
    drawSphere(ctx, pts[0][0], pts[0][1], 22, '#E0485A', '#7A0E1A', rE.fromIntro ? 1 : Math.min(1, age * 4));
    text(ctx, '波源', pts[0][0] - 18, Math.max(pts[0][1], ropeY(T)) + 66, { size: 24, color: C.accent, weight: 700, alpha: (rE.fromIntro ? modelK : settle) * (1 - k5) });
    // 当幕的小标注（同幕内进入下一阶段自动撤掉旧标注，绝不压线重叠）
    if (pE && inIntro && !cE && !stE) {
      const px = xOf(pE.i), s1K = fade(T, 'spring_one', 0.45), g = sp(T - pE.t, 0.5) * (1 - s1K), y0 = ropeY(T) - 200;
      if (g > 0.01) {
        text(ctx, '这一点只在原地上下振，不跟着波往前走', Math.min(Math.max(px, 380), 1080), y0, { size: 28, color: C.gold, weight: 700, align: 'center', alpha: g });
        arrow(ctx, px - 120, y0 + 38, px + 150, y0 + 38, C.ink3, 4, 16); text(ctx, '波往前跑', px + 160, y0 + 46, { size: 24, color: C.ink3, alpha: g });
      }
    }
    if (cE && inIntro && !stE) {
      const gx = RX0 + (cE.c - 0.5) * GAP + 20, ry = ropeY(T), age2 = T - cE.t;
      if (age2 < 0.6) { ctx.strokeStyle = `rgba(184,29,44,${1 - age2 / 0.6})`; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(gx - 20, ry - 140); ctx.lineTo(gx + 20, ry + 140); ctx.stroke(); }
      const joined = jE && jE.t > cE.t;
      text(ctx, joined ? '接上：振动又传过去了' : '断开：后面收不到振动', gx, ry - 190, { size: 28, color: joined ? C.ink : C.accent, weight: 700, align: 'center', alpha: sp(T - (joined ? jE.t : cE.t) - 0.4, 0.5) });
    }
    if (inIntro && stE) {
      const mE = last('motor', T);
      if (mE && mE.t > stE.t) text(ctx, mE.axis === 'x' ? '纵波：质点左右振，一段密、一段疏' : '横波：质点上下振，有凸有凹', 740, ropeY(T) - 200, { size: 28, color: C.ink, weight: 700, align: 'center', alpha: sp(T - mE.t - 0.3, 0.5) });
    }
  }

  // 声音从空气传入水中
  function drawSound(ctx, T) {
    ctx.save(); ctx.beginPath(); ctx.roundRect(SX0 - 10, 330, SX1 - SX0 + 20, 460, 26); ctx.shadowColor = 'rgba(46,21,25,.08)'; ctx.shadowBlur = 28; ctx.shadowOffsetY = 8; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.clip();
    ctx.fillStyle = 'rgba(214,232,244,.9)'; ctx.fillRect(SB, 330, SX1 - SB + 20, 460); ctx.restore();
    ctx.strokeStyle = 'rgba(110,155,184,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(SB, 330); ctx.lineTo(SB, 790); ctx.stroke();
    text(ctx, '空气', SX0 + 20, 380, { size: 32, color: C.ink, weight: 800 }); text(ctx, '约 $340\\,\\mathrm{m/s}$', SX0 + 96, 380, { size: 26, color: C.ink2 });
    text(ctx, '水', SB + 24, 380, { size: 32, color: '#1E4E6E', weight: 800 }); text(ctx, '约 $1500\\,\\mathrm{m/s}$', SB + 68, 380, { size: 26, color: '#1E4E6E' });
    text(ctx, '演示时按比例放慢', SX1 - 20, 380, { size: 22, color: C.ink3, align: 'right' });
    ctx.fillStyle = '#5E4A47'; ctx.beginPath(); ctx.moveTo(60, SYC - 22); ctx.lineTo(84, SYC - 22); ctx.lineTo(122, SYC - 56); ctx.lineTo(122, SYC + 56); ctx.lineTo(84, SYC + 22); ctx.lineTo(60, SYC + 22); ctx.closePath(); ctx.fill();
    const on = last('spk', T);
    if (on) for (let r = 0; r < 3; r++) { const ph = ((T - on.t) * snd.f + r / 3) % 1; ctx.strokeStyle = `rgba(184,29,44,${0.5 * (1 - ph)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(122, SYC, 20 + ph * 30, -0.6, 0.6); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(46,21,25,.25)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(SX0, SYC); ctx.lineTo(SX1, SYC); ctx.stroke();
    ctx.strokeStyle = C.accent; ctx.lineWidth = 5; curvePath(ctx, x => SYC - soundY(x, T), SX0, SX1, 2); ctx.stroke();
    if (on) text(ctx, '红线是图像：表示质点偏离平衡位置的位移，不是声音的样子', (SX0 + SX1) / 2, 770, { size: 22, color: C.ink3, align: 'center' });
    const crest = (xa, xb) => { const c = []; let p2 = soundY(xa - 2, T), p1 = soundY(xa, T); for (let x = xa + 2; x < xb; x += 2) { const y = soundY(x, T); if (p1 > p2 && p1 >= y && p1 > SA * 0.6) c.push(x - 2); p2 = p1; p1 = y; } return c; };
    const lam = (c, col, lab) => { if (c.length < 2) return; const [p, q] = c.slice(-2), y = SYC - SA - 26; arrow(ctx, p, y, q, y, col, 3, 12); arrow(ctx, q, y, p, y, col, 3, 12); text(ctx, lab, (p + q) / 2, y - 12, { size: 26, color: col, weight: 700, align: 'center' }); };
    lam(crest(SX0 + 40, SB - 10), C.ink, '$\\lambda_{\\text{空气}}$'); lam(crest(SB + 10, SX1 - 10), '#1E4E6E', '$\\lambda_{\\text{水}}$');
    for (const pr of ev.filter(e => e.type === 'probe' && e.t <= T)) {
      const y = SYC - soundY(pr.x, T), f = soundF(pr.x, T), g = sp(T - pr.t, 0.4);
      drawSphere(ctx, pr.x, y, 13, '#F2B84B', '#8A5A12', g);
      card(ctx, pr.x - 110, 640, 220, 70, g);
      text(ctx, f ? `每秒振 $${f.toFixed(1)}$ 次` : '还没振起来', pr.x, 686, { size: 26, color: C.ink, weight: 700, align: 'center', alpha: g });
      ctx.setLineDash([4, 6]); ctx.strokeStyle = 'rgba(194,124,14,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(pr.x, y + 14); ctx.lineTo(pr.x, 640); ctx.stroke(); ctx.setLineDash([]);
    }
    if (on) {
      const ang = (snd.f - 1.0) / 1.3 * 2.4;
      card(ctx, 230, 840, 470, 120);
      ctx.fillStyle = '#fff'; ctx.strokeStyle = C.ink3; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(300, 900, 46, 0, 2 * PI); ctx.fill(); ctx.stroke();
      arrow(ctx, 300, 900, 300 + 36 * Math.sin(ang), 900 - 36 * Math.cos(ang), C.accent, 5, 14);
      text(ctx, `音调　每秒 $${snd.f.toFixed(1)}$ 次`, 366, 910, { size: 26, color: C.ink, weight: 600 });
      text(ctx, '上下拖动旋钮换音调', 366, 944, { size: 22, color: C.ink3 });
    }
  }

  // 第五幕：两张一样的图（制造冲突）、波形图、振动图
  function drawGraphs(ctx, T) {
    const cf = last('conflict', T), sn = last('snap', T), vE = last('vg', T);
    if (cf) {
      const g = sp(T - cf.t, 0.6) * (1 - (sn ? sp(T - sn.t, 0.5) : 0));
      if (g > 0.01) {
        text(ctx, '这两张图，说的是一回事吗？', 740, 520, { size: 40, color: C.ink, weight: 700, align: 'center', alpha: g });
        for (const [x0, lab, axl] of [[110, '图 1', 'x'], [770, '图 2', 't']]) {
          card(ctx, x0, 560, 600, 300, g);
          ctx.save(); ctx.globalAlpha *= g;
          text(ctx, lab, x0 + 24, 600, { size: 28, color: C.ink, weight: 700 });
          arrow(ctx, x0 + 40, 730, x0 + 570, 730, C.ink, 2.5, 14); arrow(ctx, x0 + 60, 840, x0 + 60, 610, C.ink, 2.5, 14);
          text(ctx, `$${axl}$`, x0 + 574, 760, { size: 30, color: C.accent, weight: 700 }); text(ctx, '$y$', x0 + 72, 622, { size: 26, color: C.ink });
          ctx.strokeStyle = C.accent; ctx.lineWidth = 5; curvePath(ctx, x => 730 - 80 * Math.sin((x - x0 - 60) / 500 * 4 * PI), x0 + 60, x0 + 560); ctx.stroke();
          ctx.restore();
        }
      }
    }
    if (sn) {
      const g = sp(T - sn.t, 0.7);
      card(ctx, 70, GY1 - 110, XR - 70 + 60, 220, g);
      ctx.save(); ctx.globalAlpha *= g;
      text(ctx, '波形图', 96, GY1 - 74, { size: 30, color: C.ink, weight: 700 }); text(ctx, '同一时刻，所有点', 206, GY1 - 74, { size: 22, color: C.ink3 });
      arrow(ctx, 90, GY1, XR + 50, GY1, C.ink, 2.5, 14); text(ctx, '位置 $x$', XR + 50, GY1 + 36, { size: 24, color: C.ink, align: 'right' });
      const snapU = f => (sn.wave ? frozenU(sn.wave, f) : beadU(f, sn.t)[1]);
      ctx.strokeStyle = C.accent; ctx.lineWidth = 5; ctx.beginPath();
      for (let f = 0; f <= NB - 1; f += 0.25) { const bx = xOf(f), by = ropeY(sn.t) - snapU(f), yg = GY1 - snapU(f) * GS, yy = by + (yg - by) * g; f ? ctx.lineTo(bx, yy) : ctx.moveTo(bx, yy); }
      ctx.stroke();
      if (vE) { const yy = GY1 - snapU(vE.i) * GS; ctx.fillStyle = C.gold; ctx.beginPath(); ctx.arc(xOf(vE.i), yy, 9, 0, 2 * PI); ctx.fill(); }
      ctx.restore();
    }
    if (vE) {
      const g = sp(T - vE.t, 0.7), xp = xOf(vE.i);
      card(ctx, 70, GY2 - 110, XR - 70 + 60, 220, g);
      ctx.save(); ctx.globalAlpha *= g;
      text(ctx, '振动图', 96, GY2 - 74, { size: 30, color: C.ink, weight: 700 }); text(ctx, '一个点（金色那个），所有时刻', 206, GY2 - 74, { size: 22, color: C.ink3 });
      arrow(ctx, 90, GY2, XR + 50, GY2, C.ink, 2.5, 14); text(ctx, '时间 $t$', XR + 50, GY2 + 36, { size: 24, color: C.ink, align: 'right' });
      const x0 = 100, pxPerSec = (XR + 20 - x0) / 8, span = Math.max(0.5, (xp - x0) / pxPerSec), grow = Math.min(1, (T - vE.t) / 0.8);
      ctx.save(); ctx.beginPath(); ctx.rect(x0, GY2 - 110, xp - x0 + 2, 220); ctx.clip();
      ctx.strokeStyle = C.gold; ctx.lineWidth = 5; ctx.beginPath();
      for (let q = 0; q <= 300; q++) { const u = 1 - q / 300, tt = T - span * u, x = xp - (xp - x0) * u * grow, y = GY2 - beadU(vE.i, tt)[1] * GS; q ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke(); ctx.restore();
      const yNow = GY2 - beadU(vE.i, T)[1] * GS;
      if (xp > XR - 140) text(ctx, '最新一刻 →', xp - 16, GY2 + 96, { size: 22, color: C.gold, align: 'right' });
      else text(ctx, '← 最新一刻', xp + 16, GY2 + 96, { size: 22, color: C.gold, align: 'left' });
      // 金虚线从顶部金球一路穿透中间「波形图」（穿过金点）直达底部「振动图」最新一刻金球
      ctx.setLineDash([6, 7]); ctx.strokeStyle = 'rgba(194,124,14,.68)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(xp, ropeY(T) - beadU(vE.i, T)[1] + 18); ctx.lineTo(xp, GY2 + 104); ctx.stroke(); ctx.setLineDash([]);
      if (sn) {
        const snapU = f => (sn.wave ? frozenU(sn.wave, f) : beadU(f, sn.t)[1]);
        const yy = GY1 - snapU(vE.i) * GS;
        drawSphere(ctx, xp, yy, 10, '#F2B84B', '#8A5A12', g);
      }
      drawSphere(ctx, xp, yNow, 10, '#F2B84B', '#8A5A12', g);
      ctx.restore();
    }
  }

  // 方案 A：4 帧静止 T/4 胶片分步对比（不滚动、不眼花，按绳子真实周期 T/4 依次剥落）
  function drawFilm(ctx, T, a, k6) {
    ctx.save(); ctx.globalAlpha = k6;
    const fe = filmE(T), rowE = last('row', T), colE = last('col', T), rdE = last('ridge', T);
    const TIME_LABELS = ['$t=0$', '$t=\\frac{T}{4}$', '$t=\\frac{T}{2}$', '$t=\\frac{3T}{4}$'];
    if (!fe) {
      card(ctx, 210, 420, 1060, 170, k6);
      text(ctx, '把波形图和振动图合在一起看：按每隔 $\\frac{T}{4}$ 拍 4 张定格照片', 740, 495, { size: 30, color: C.ink, weight: 700, align: 'center' });
      text(ctx, '点一下画面（或圈住绳子），按真实周期每隔 $\\frac{T}{4}$ 依次定格四张静态波形', 740, 548, { size: 22, color: C.ink3, align: 'center' });
      ctx.restore();
      return;
    }

    // 4 张静态胶片卡（按绳子真实周期 fe.P/4 约每 0.48s 依次从实绳上平滑剥落，从容清晰）
    const stepT = (fe.P || 1.9) * 0.25;
    for (let k = 0; k < 4; k++) {
      const g = sp(T - fe.t - k * stepT, 0.65);
      if (g <= 0.01) continue;
      const cy = ropeY(T) + (frameY(k) - ropeY(T)) * g;
      const sc = 0.6 + (FS - 0.6) * g;
      const isRow = rowE && rowE.k === k;
      ctx.save(); ctx.globalAlpha *= Math.min(1, g * 1.4);
      ctx.fillStyle = isRow ? 'rgba(184,29,44,.07)' : 'rgba(255,255,255,.88)';
      ctx.strokeStyle = isRow ? C.accent : 'rgba(239,192,184,.9)';
      ctx.lineWidth = isRow ? 2.5 : 1.5;
      ctx.beginPath(); ctx.roundRect(80, cy - 38, 1344, 76, 14); ctx.fill(); ctx.stroke();
      // 平衡位置参考虚线
      ctx.strokeStyle = 'rgba(151,129,124,.25)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(RX0, cy); ctx.lineTo(XR - 8, cy); ctx.stroke(); ctx.setLineDash([]);
      // 静止波形线
      ctx.strokeStyle = isRow ? C.accent : '#8E6A4A'; ctx.lineWidth = isRow ? 4 : 3; ctx.beginPath();
      for (let f = 0; f <= NB - 1; f += 0.25) {
        const x = xOf(f), y = cy - filmU(fe, f, k * 0.25) * sc;
        f ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
      // 右侧时刻标牌（完整落在卡片右边距内，绝不压框）
      text(ctx, TIME_LABELS[k], 1412, cy + 7, { size: 20, color: isRow ? C.accent : C.ink2, weight: isRow ? 700 : 600, align: 'right' });
      ctx.restore();
    }

    // 选中的一行提示（横着读 → 波形图）
    if (rowE && !colE && !rdE) {
      const g = sp(T - rowE.t, 0.5);
      text(ctx, `横着看这一张（${TIME_LABELS[rowE.k]}）：同一时刻所有质点 → 右下角波形图`, 740, frameY(3) + 74, { size: 24, color: C.accent, weight: 700, align: 'center', alpha: g });
    }

    // 竖着盯死同一个质点（金线 + 4 颗金点 + 序号 → 放平到左下角振动图）
    if (colE) {
      const g = sp(T - colE.t, 0.55), x = xOf(colE.i);
      ctx.save(); ctx.globalAlpha *= g;
      ctx.setLineDash([5, 6]); ctx.strokeStyle = 'rgba(194,124,14,.65)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x, ropeY(T) + 28); ctx.lineTo(x, frameY(3) + 46); ctx.stroke(); ctx.setLineDash([]);
      for (let k = 0; k < 4; k++) {
        const y = frameY(k) - filmU(fe, colE.i, k * 0.25) * FS;
        drawSphere(ctx, x, y, 10, '#F2B84B', '#8A5A12', g);
      }
      ctx.restore();
      if (!rdE) text(ctx, '竖着盯住同一个金点：把这 4 个时刻的高度放平到时间轴 → 左下角振动图', 740, frameY(3) + 74, { size: 23, color: C.gold, weight: 700, align: 'center', alpha: g });
    }

    // 波峰每过 T/4 右移 λ/4 → 直观导出 v = λ/T
    if (rdE) {
      const g = sp(T - rdE.t, 0.55);
      ctx.save(); ctx.globalAlpha *= g;
      for (let k = 0; k < 4; k++) {
        const fk = rdE.i + k * 0.25 * fe.lamB;
        const xk = xOf(fk), yk = frameY(k) - filmU(fe, fk, k * 0.25) * FS;
        if (k < 3) {
          const xn = xOf(rdE.i + (k + 1) * 0.25 * fe.lamB), yn = frameY(k + 1) - filmU(fe, rdE.i + (k + 1) * 0.25 * fe.lamB, (k + 1) * 0.25) * FS;
          ctx.strokeStyle = 'rgba(184,29,44,.45)'; ctx.lineWidth = 3; ctx.setLineDash([6, 6]);
          ctx.beginPath(); ctx.moveTo(xk, yk); ctx.lineTo(xn, yn); ctx.stroke(); ctx.setLineDash([]);
          arrow(ctx, xk + 12, yk + 22, xn - 8, yk + 22, C.accent, 3, 10);
          text(ctx, '$+\\frac{\\lambda}{4}$', (xk + xn) / 2, yk + 46, { size: 18, color: C.accent, weight: 700, align: 'center', alpha: g });
        }
        drawSphere(ctx, xk, yk, 11, '#E0485A', '#7A0E1A', g);
      }
      ctx.restore();
      text(ctx, '每过 $\\frac{T}{4}$，同一波峰右移 $\\frac{\\lambda}{4}$ → 经过 $T$ 走完一个 $\\lambda$，所以 $v=\\frac{\\lambda}{T}$', 740, frameY(3) + 78, { size: 24, color: C.ink, weight: 700, align: 'center', alpha: g });
    }

    // 底部两张大图：左边振动图（4 颗金点按 0, T/4, T/2, 3T/4 放平），右边波形图（选中行留存 + 微平移判向）
    if (colE) {
      const g = sp(T - colE.t - 0.2, 0.65);
      card(ctx, 80, 748, 665, 260, g);
      ctx.save(); ctx.globalAlpha *= g;
      text(ctx, '振动图（4 个金点放平到时间轴）', 106, 786, { size: 23, color: C.gold, weight: 700 });
      arrow(ctx, PVB.x0 - 10, PVB.y, PVB.x1 + 14, PVB.y, 'rgba(46,21,25,.45)', 2, 11);
      text(ctx, '$t$', PVB.x1 + 20, PVB.y + 8, { size: 22, color: C.ink });
      const tickLabs = ['0', '\\frac{T}{4}', '\\frac{T}{2}', '\\frac{3T}{4}', 'T'];
      for (let k = 0; k <= 4; k++) {
        const tx = PVB.x0 + (PVB.x1 - PVB.x0) * (k / 4);
        ctx.strokeStyle = 'rgba(46,21,25,.2)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(tx, PVB.y - 6); ctx.lineTo(tx, PVB.y + 6); ctx.stroke();
        text(ctx, `$${tickLabs[k]}$`, tx, PVB.y + 88, { size: 19, color: C.ink3, align: 'center' });
      }
      ctx.strokeStyle = C.gold; ctx.lineWidth = 4; ctx.beginPath();
      for (let q = 0; q <= 160; q++) {
        const ft = q / 160, x = PVB.x0 + (PVB.x1 - PVB.x0) * ft, y = PVB.y - filmU(fe, colE.i, ft) * 0.56;
        q ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
      for (let k = 0; k < 4; k++) {
        const tx = PVB.x0 + (PVB.x1 - PVB.x0) * (k / 4), ty = PVB.y - filmU(fe, colE.i, k * 0.25) * 0.56;
        drawSphere(ctx, tx, ty, 9, '#F2B84B', '#8A5A12', g);
      }
      ctx.restore();
    }
    if (rowE) {
      const rowU = i => filmU(fe, i, rowE.k * 0.25);
      const g = sp(T - rowE.t - 0.2, 0.65), wx = i => PW.x0 + (PW.x1 - PW.x0) * i / (NB - 1), wy = i => PW.y - rowU(i) * 0.56;
      card(ctx, 770, 748, 650, 260, g);
      ctx.save(); ctx.globalAlpha *= g;
      text(ctx, `波形图（定格 ${TIME_LABELS[rowE.k]} 留存）`, 796, 786, { size: 23, color: C.accent, weight: 700 });
      arrow(ctx, PW.x0 - 10, PW.y, PW.x1 + 14, PW.y, 'rgba(46,21,25,.45)', 2, 11);
      text(ctx, '$x$', PW.x1 + 20, PW.y + 8, { size: 22, color: C.ink });
      const shE = last('shift', T), sh = shE && shE.ok ? sp(T - shE.t, 0.4) * (PW.x1 - PW.x0) / (NB - 1) * 1.3 : 0;
      if (sh > 0) { ctx.setLineDash([8, 8]); ctx.strokeStyle = 'rgba(184,29,44,.45)'; ctx.lineWidth = 3.5; ctx.beginPath(); for (let i = 0; i <= NB - 1; i += 0.25) { const x = wx(i) + sh; if (x > PW.x1) break; i ? ctx.lineTo(x, wy(i)) : ctx.moveTo(x, wy(i)); } ctx.stroke(); ctx.setLineDash([]); }
      ctx.strokeStyle = C.accent; ctx.lineWidth = 4; ctx.beginPath(); for (let i = 0; i <= NB - 1; i += 0.25) i ? ctx.lineTo(wx(i), wy(i)) : ctx.moveTo(wx(i), wy(i)); ctx.stroke();
      const askE = last('ask', T);
      if (askE) {
        const i = askE.i, x = wx(i), y = wy(i);
        drawSphere(ctx, x, y, 10, '#60A5FA', '#1D4ED8', g);
        if (!(shE && shE.ok && shE.t >= askE.t)) text(ctx, '?', x + 14, y - 14, { size: 32, color: C.blue, weight: 800 });
        else {
          const up = rowU(i - 0.5) > rowU(i);
          arrow(ctx, x + 22, y, x + 22, y + (up ? -38 : 38), C.blue, 5, 13);
          text(ctx, up ? '向上振' : '向下振', x + 36, y + (up ? -14 : 36), { size: 23, color: C.blue, weight: 700 });
        }
        if (shE && !shE.ok && shE.t >= askE.t) text(ctx, '要沿传播方向（往右）推', PW.x0 + 10, PW.y + 82, { size: 22, color: C.accent, weight: 600, alpha: Math.max(0, 1 - (T - shE.t) / 2.5) });
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawHint(ctx, T, k) {
    const pulse = 0.5 + 0.5 * Math.sin(T * 4);
    const ring = (x, y, r) => { ctx.save(); ctx.strokeStyle = `rgba(184,29,44,${0.35 * k * (0.4 + 0.6 * pulse)})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, r + 10 * pulse, 0, 2 * PI); ctx.stroke(); ctx.restore(); };
    const ghost = pts => { ctx.save(); ctx.strokeStyle = `rgba(184,29,44,${0.22 * k})`; ctx.lineWidth = 5; ctx.setLineDash([10, 12]); ctx.lineDashOffset = -T * 40; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); ctx.restore(); };
    const id = api.stepId, ry = ropeY(T), [sx, sy] = has('rope', T) ? beadXY(0, T) : [RX0, RY];
    if (id === 'model' || id === 'spring_one' || id === 'spring_all') ring(740, 350, 44);
    if (id === 'rope') ghost([[RX0, RY], [XR, RY]]);
    if (id === 'shake' || id === 'trans') { ring(sx, sy, 30); ghost([[RX0 - 60, ry - 90], [RX0 - 60, ry + 90]]); }
    if (id === 'pick') { const [bx, by] = beadXY(14, T); ring(bx, by, 22); }
    if (id === 'cut') ghost([[xOf(18), ry - 150], [xOf(18) + 20, ry + 150]]);
    if (id === 'join') { const c = last('cut', T)?.c ?? 18, gx = RX0 + (c - 0.5) * GAP + 20; ghost([[gx - 60, ry], [gx + 60, ry]]); }
    if (id === 'long') { ring(sx, sy, 30); ghost([[RX0 - 70, ry + 70], [RX0 + 70, ry + 70]]); }
    if (id === 'speaker') ring(95, SYC, 50);
    if (id === 'probes') { ring(420, SYC, 26); ring(1050, SYC, 26); }
    if (id === 'knob') { ring(300, 900, 50); ghost([[240, 960], [240, 860]]); }
    if (id === 'conflict') ring(740, 640, 60);
    if (id === 'snap') { ctx.save(); ctx.strokeStyle = `rgba(184,29,44,${0.22 * k})`; ctx.lineWidth = 5; ctx.setLineDash([10, 12]); ctx.lineDashOffset = -T * 40; ctx.beginPath(); ctx.ellipse(730, ry, 700, 190, 0, 0, 2 * PI); ctx.stroke(); ctx.restore(); }
    if (id === 'vg') ghost([[xOf(24), ry + 190], [xOf(24), ry + 330]]);
    if (id === 'film') ring(740, 505, 55);
    if (id === 'row') ring(740, frameY(0), 32);
    if (id === 'col') ring(xOf(18), frameY(1), 28);
    if (id === 'ridge') { const fe = filmE(T), bx = fe ? xOf(findFilmCrest(fe, 7)) : xOf(7); ring(bx, frameY(0) - 24, 28); }
    if (id === 'ask') {
      const ai = findAskIdx(T, 14), fe = filmE(T), rowE = last('row', T);
      const wx = PW.x0 + (PW.x1 - PW.x0) * ai / (NB - 1);
      const wy = fe && rowE ? PW.y - filmU(fe, ai, rowE.k * 0.25) * 0.56 : PW.y;
      ring(wx, wy, 26);
    }
    if (id === 'shift') ghost([[PW.x0 + 200, PW.y + 66], [PW.x0 + 340, PW.y + 66]]);
  }

  // ── 翻页笔代做：和手指一样的路径 ──
  const tapAt = (x, y) => [{ at: 0, type: 'down', x, y }, { at: 0.08, type: 'up', x, y }];
  const path = (pts, dur, t0 = 0) => { const n = Math.max(8, Math.round(dur * 60)), out = [{ at: t0, type: 'down', x: pts(0)[0], y: pts(0)[1] }];
    for (let k = 1; k <= n; k++) { const [x, y] = pts(k / n); out.push({ at: t0 + dur * k / n, type: 'move', x, y }); }
    const [xe, ye] = pts(1); out.push({ at: t0 + dur + 0.02, type: 'up', x: xe, y: ye }); return out; };
  const shakeY = T => { const [sx, sy] = beadXY(0, T), ry = ropeY(T); return path(q => [sx, q === 0 ? sy : ry - 110 * Math.sin(q * 2 * PI * 1.75)], 3.2); };
  const shakeX = T => { const [sx, sy] = beadXY(0, T); return path(q => [q === 0 ? sx : RX0 + 30 * Math.sin(q * 2 * PI * 1.75), sy], 3.2); };
  const Wr = (id, write, note = '') => ({ id, kind: 'write', write, hint: '在右边板书区点一下，写下这一条', note });
  const stepsM1 = [
    { id: 'shake', hint: '抓住最左边的红球，上下抖几下再松手', note: '抖动绳端，振动沿着绳子传了出去，形成一列波。', auto: (c, T) => shakeY(T) },
    { id: 'model', hint: '在黑板上点一下，把绳子抽象成一排小球', note: '把连续的绳子建模为一排靠弹力连着的小球（质点）。', auto: () => tapAt(740, 420) },
    { id: 'pick', hint: '点绳上随便一个球', note: '「它跟着波往前跑了吗？」——没有，只在原地上下振。', auto: (c, T) => { const [x, y] = beadXY(14, T + 0.05); return tapAt(x, y); } },
    { id: 'spring_one', hint: '在黑板上点一下，透视看这颗金球的运动本质', note: '原地上下往复振动——这一个质点等效于上节课的竖直弹簧振子。', auto: () => tapAt(740, 350) },
    { id: 'spring_all', hint: '再点一下黑板，透视展开整排等效竖直弹簧', note: '整条绳上每一个质点都在原地做简谐振动，只是后面的比前面晚了一拍！', auto: () => tapAt(740, 350) },
    Wr('w1', '机械波：振动在介质中的传播，传递能量与信息。各质点只在平衡位置附近振动，不随波迁移。'),
    { id: 'cut', hint: '竖着一刀，把它从中间切断', note: '「没有介质会怎样？」', auto: (c, T) => { const x = xOf(18), ry = ropeY(T); return path(q => [x + 20 * q, ry - 160 + 320 * q], 0.35); } },
    { id: 'join', hint: '横着一笔跨过断口，把它接上', note: '接上以后，振动又传过去了。', auto: (c, T) => { const cc = last('cut', T)?.c ?? 18, gx = RX0 + (cc - 0.5) * GAP + 20, ry = ropeY(T); return path(q => [gx - 70 + 140 * q, ry + 4], 0.35); } },
    Wr('w2', '形成条件：波源 + 介质（真空不传声）；波源停振时，已发出的波不会立即停止传播。'),
    { id: 'long', hint: '抓住红球，左右抖', note: '振动方向和传播方向在一条线上：纵波。', auto: (c, T) => shakeX(T) },
    { id: 'trans', hint: '再抓住红球，上下抖', note: '振动方向和传播方向垂直：横波。', auto: (c, T) => shakeY(T) },
    Wr('w3', '横波（峰/谷）：振向 $\\perp$ 传向；纵波（密/疏，如声波）：振向 $\\parallel$ 传向；相邻峰/密间距 $=\\lambda$。'),
  ];
  const stepsM3 = [
    { id: 'speaker', hint: '点左边的喇叭，让它发声', note: '「声音从空气传进水里，会发生什么？」红线是图像，不是声音的样子。', auto: () => tapAt(95, SYC) },
    { id: 'probes', hint: '在空气里点一处，再在水里点一处', note: '两处各显示「每秒振几次」——一样多。', auto: () => [...tapAt(420, SYC), ...tapAt(1050, SYC).map(q => ({ ...q, at: q.at + 0.6 }))] },
    { id: 'knob', hint: '按住下面的旋钮往上拖，换个音调', note: '空气里的数先变，等新的声音传到水里，水里的数也变成一样——频率由喇叭决定。两边速度不变，$\\lambda$ 跟着变。', auto: () => path(q => [300, 900 - 120 * q], 0.8) },
    Wr('w4', '$v=\\lambda f$。波速由介质决定；频率由波源决定，进入新介质频率不变，波长随之改变。'),
  ];
  const stepsM4 = [
    { id: 'conflict', hint: '在黑板上点一下', note: '「这两张图，是一回事吗？」——先让学生说。', auto: () => tapAt(740, 640) },
    { id: 'snap', hint: '一笔圈住整根绳子（拍照）', note: '「咔」——这一瞬间所有点的位置。', auto: () => path(q => [730 + 700 * Math.cos(2 * PI * q + PI), RYE + 190 * Math.sin(2 * PI * q + PI)], 1.0) },
    Wr('w5', '波形图：同一时刻、所有质点（简谐波等振幅）；横轴位置 $x$，读 $\\lambda$、$A$。'),
    { id: 'vg', hint: '在绳上某一点正下方，往下竖着划一笔', note: '跟住这一个点，记下它每一刻的位置。', auto: (c, T) => { const x = xOf(24), ry = ropeY(T); return path(q => [x, ry + 190 + 140 * q], 0.4); } },
    Wr('w6', '振动图：一个质点、所有时刻；横轴是时间 $t$，读 $T$、$A$。'),
    { id: 'film', hint: '点一下画面，按每隔 T/4 拍下 4 张定格照片', note: '按 0、T/4、T/2、3T/4 定格 4 张静态波形，不滚动、不眼花。', auto: () => tapAt(740, 505) },
    { id: 'row', hint: '点第 1 张（或任意一张）定格照片', note: '横着看一整张：同一时刻所有点的位置 → 留作右下角的波形图。', auto: () => tapAt(740, frameY(0)) },
    { id: 'col', hint: '在 4 张照片的同一列上点一个质点', note: '竖着看同一个金点在 4 个时刻的高度，放平到时间轴 → 左下角的振动图。', auto: () => tapAt(xOf(18), frameY(1)) },
    Wr('w7', '两张图是同一列波「读」出来的：横着读（同一时刻）→ 波形图；竖着读（同一个点）→ 振动图。'),
    { id: 'ridge', hint: '点第 1 张照片上的波峰，看它每过 T/4 往右走多远', note: '每过 T/4 波峰右移 λ/4，走完 1 个周期 T 恰好移动 1 个波长 λ → v = λ/T。', auto: (c, T) => {
        const fe = filmE(T), bx = fe ? xOf(findFilmCrest(fe, 7)) : xOf(7);
        return tapAt(bx, frameY(0)); } },
    Wr('w8', '$v=\\lambda/T$：$\\lambda$ 从波形图读，$T$ 从振动图读。'),
    { id: 'ask', hint: '在右下角的波形图斜坡上点一个点', note: '「这一点此刻往哪振？」——先让学生猜。', auto: (c, T) => { const ai = findAskIdx(T, 14); return tapAt(PW.x0 + (PW.x1 - PW.x0) * ai / (NB - 1), PW.y); } },
    { id: 'shift', hint: '把波形图往右（沿传播方向）推一下', note: '微平移法：推一点，看这一点新的高度比原来高还是低。', auto: () => path(q => [PW.x0 + 200 + 120 * q, PW.y + 40], 0.4) },
    Wr('w9', '判断振动方向：①平移法（把波形沿传播方向推一点）；②同侧法（$v_{\\text{波}}$ 与 $v_{\\text{质点}}$ 在曲线同侧）。'),
  ];
  const acts = part === 'm1'
    ? [{ name: '模块一 · 机械波的形成、条件与横纵波', steps: stepsM1 }]
    : part === 'm3'
      ? [{ name: '模块三 · 波速、频率与波长（v = λf）', steps: stepsM3 }]
      : part === 'm4'
        ? [{ name: '模块四 · 波形图与振动图（4 帧 T/4 胶片）', steps: stepsM4 }]
        : [{ name: '机械波核心原理（一镜到底）', steps: [...stepsM1, ...stepsM3, ...stepsM4] }];

  return {
    acts, sim, render, hit, grab, drag, release, tap, stroke, truncate, onStep, notesX: 1460,
    attach(x) { api = x; seedM1(0); },
    beadPos: i => beadXY(i, api.T), gapX: () => { const c = last('cut', api.T)?.c ?? 18; return RX0 + (c - 0.5) * GAP + 20; },
  };
}
