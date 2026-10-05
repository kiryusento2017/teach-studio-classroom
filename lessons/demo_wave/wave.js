// 「机械波 · 知识点」黑板：寒假稍学过的学生，知识点快速过 + 攻克「波形图与振动图」。画面跟着老师的手走，一根手指或一支笔即可。
//   1 波是怎么形成的：划线 → 一排小球；抓左端上下抖 → 波传出去；点一个球 → 它只在原地振
//   2 形成条件：竖着一刀切断 → 传不过去；横着一笔接上 → 又传过去
//   3 横波与纵波：左右抖 → 纵波（疏密）；上下抖 → 横波
//   4 波速、频率、波长：声音从空气进入水中（曲线是图像，不是声音的样子）；点两处看每秒振几次；拧旋钮换音调
//   5 波形图与振动图：两张一样的图 → 一笔圈住绳子拍下波形图 → 在一点下面竖划长出振动图（从这里起绳子是光滑的）
//   6 两张图是同一个东西：把波形图往后推 → 按时间叠成时空曲面；拖两把「刀」切出两张图；点波峰看山脊 = 波速
//   7 判断振动方向：在波形图上点一点 → 问号；把波形沿传播方向推一下 → 揭晓
// 每一幕结束，老师点右侧板书区，结论一字一字写出来（引擎负责）。
// 画面 = 时间 T 的函数：运动按时间记下来，倒带就是把时间往回拨，擦除就是退回到那样东西画出来之前。
// 波用「延迟」模型：位置 x 处重复波源 x/v 秒之前的动作——后面的点重复前面的点，只是晚一点。
const PI = Math.PI;
const C = { accent: '#B81D2C', deep: '#8C2A2C', soft: '#D9635C', ink: '#2E1519', ink2: '#5E4A47', ink3: '#97817C', tint: '#F5DCC4', line: '#EFC0B8', bg: '#FDF6F0', gold: '#C27C0E', blue: '#2563eb' };
const FONT = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';

// 绳（动画区宽 40~1410，右侧是板书区）
const RX0 = 100, NB = 34, GAP = 38, V = 290, DLY = GAP / V;          // 左端、质点数、间距、波速、相邻两点的延迟
const RY = 560, RYE = 230;                                          // 前三幕绳的高度；第五幕起上移
const LX = 34;                                                      // 纵波时质点前后偏移的上限（橡皮筋）
const XR = RX0 + (NB - 1) * GAP;                                    // 绳的右端
// 声音（第四幕）
const SB = 640, SX0 = 150, SX1 = 1400, SYC = 560, SA = 70, VA = 110, VW = 484;   // 水面位置、曲线左右端、中线、振幅、空气 / 水中速度（像素/秒，按 340 : 1500）
// 第五幕的两张图
const GY1 = 500, GY2 = 790, GS = 0.6;
// 时空曲面（第六幕）
const KS = 24, DT = 0.2, FX0 = 120, FW = 680, FY0 = 740, DX = 17, DY = -12, SS = 0.45;   // 片数、相邻两片的时间差、正面左端、宽、基线、每片往后的偏移、纵向缩放
const PW = { x0: 100, x1: 820, y: 935 }, PV = { x0: 900, x1: 1400, y: 935 };              // 曲面下方两块小图

export function waveBoard() {
  let api = null;
  let ev = [];                     // { t, type, ... }
  let srcS = [];                   // { t, ux, uy }：绳左端（波源）的位移，uy 向上为正
  let phS = [];                    // { t, ph, f }：喇叭的相位与频率
  let src = { ux: 0, uy: 0, grab: false, axis: null, gx: 0, gy: 0, fx: 0, fy: 0, motor: null };
  let snd = { on: false, f: 1.0, ph: 0, grabKnob: false, ky: 0, f0: 1.0 };
  let knife = { kt: KS - 1, kx: 20, drag: null, start: 0 };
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
  const ropeY = T => RY + (RYE - RY) * fade(T, 'act5', 0.9);
  const gapShift = (i, T) => {
    const cE = last('cut', T); if (!cE || i < cE.c) return 0;
    const jE = last('join', T), open = sp(T - cE.t, 0.35), close = jE && jE.t > cE.t ? sp(T - jE.t, 0.35) : 0;
    return 40 * open * (1 - close);
  };
  const beadXY = (i, T) => { const [ux, uy] = beadU(i, T); return [RX0 + i * GAP + gapShift(i, T) + ux, ropeY(T) - uy]; };
  const xOf = i => RX0 + i * GAP;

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

  // ── 物理推进 ──
  function sim(dt, T) {
    sound(has('spk', T) && api?.act === 3 && dt < 0.1, snd.f);
    if (has('rope', T)) {
      if (src.grab) { src.ux = src.fx; src.uy = src.fy; }
      else if (src.motor) { const m = src.motor, u = m.A * Math.sin(2 * PI * (T - m.t0) / m.P + m.ph); src.ux = m.axis === 'x' ? u : 0; src.uy = m.axis === 'y' ? u : 0; }
      else { const k = Math.exp(-dt / 0.15); src.ux *= k; src.uy *= k; }
      srcS.push({ t: T, ux: src.ux, uy: src.uy });
    }
    if (has('spk', T)) { snd.ph += 2 * PI * snd.f * dt; phS.push({ t: T, ph: snd.ph, f: snd.f }); }
    while (srcS.length > 2 && srcS[1].t < T - 120) srcS.shift();
    while (phS.length > 2 && phS[1].t < T - 120) phS.shift();
  }
  function motorFrom(T, axis) {
    const key = axis === 'x' ? 'ux' : 'uy', rec = srcS.filter(p => p.t > T - 6), zc = [];
    for (let k = 1; k < rec.length; k++) if ((rec[k - 1][key] > 0) !== (rec[k][key] > 0) && Math.abs(rec[k][key] - rec[k - 1][key]) > 0.3) zc.push(rec[k].t);
    if (zc.length < 3) return null;
    const ints = zc.slice(1).map((t, k) => t - zc[k]).slice(-4);
    const P = Math.min(3, Math.max(0.35, 2 * ints.reduce((p, q) => p + q, 0) / ints.length));
    const A = Math.min(axis === 'x' ? LX : 150, Math.max(axis === 'x' ? 14 : 30, Math.max(...rec.filter(p => p.t > T - P).map(p => Math.abs(p[key])))));
    const u = src[key], du = rec.length > 1 ? rec[rec.length - 1][key] - rec[rec.length - 2][key] : 0;
    let ph = Math.asin(Math.max(-1, Math.min(1, u / A))); if (du < 0) ph = PI - ph;
    return { t0: T, A, P, ph, axis };
  }

  // ── 时空曲面：在 stack 那一刻冻结的最近 KS 张「照片」──
  const sheetT = (k, T) => { const e = last('stack', T); return e ? e.t - (KS - 1 - k) * DT : 0; };
  const SXp = (i, k) => FX0 + (i / (NB - 1)) * FW + k * DX;
  const SYp = (y, k) => FY0 + k * DY - y * SS;
  const sheetY = (i, k, T) => beadU(i, sheetT(k, T))[1];

  // ── 手势 ──
  const panelBox = { x0: 80, x1: XR + 60, y0: GY1 - 110, y1: GY1 + 110 };
  function hit(x, y, T, a) {
    if (has('rope', T) && a !== 3 && a < 5) { const [sx, sy] = beadXY(0, T); if (Math.hypot(x - sx, y - sy) < 70) return 'src'; }
    if (a === 3 && has('spk', T) && Math.hypot(x - 300, y - 900) < 70) return 'knob';
    if (a >= 5 && has('stack', T)) {
      if (Math.hypot(x - (FX0 - 40 + knife.kt * DX), y - (FY0 + 30 + knife.kt * DY)) < 55) return 'kt';
      if (Math.hypot(x - SXp(knife.kx, 0), y - (FY0 + 60)) < 55) return 'kx';
    }
    return null;
  }
  const rubber = (d, lim) => lim * Math.tanh(d / lim);
  function grab(h, x, y, T) {
    if (h === 'src') { Object.assign(src, { grab: true, axis: null, gx: x, gy: y, fx: src.ux, fy: src.uy, motor: null }); ev.push({ t: T, type: 'stopMotor' }); }
    if (h === 'knob') { snd.grabKnob = true; snd.ky = y; snd.f0 = snd.f; }
    if (h === 'kt' || h === 'kx') { knife.drag = h; knife.start = h === 'kt' ? knife.kt : knife.kx; }
  }
  function drag(h, x, y, T) {
    if (h === 'src') {
      const dx = x - src.gx, dy = y - src.gy;
      if (!src.axis && Math.hypot(dx, dy) > 22) src.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (src.axis === 'y') { src.fy = Math.max(-150, Math.min(150, ropeY(T) - y)); src.fx = 0; }
      if (src.axis === 'x') { src.fx = rubber(x - RX0, LX); src.fy = 0; }
    }
    if (h === 'knob') snd.f = Math.max(0.5, Math.min(1.8, snd.f0 - (y - snd.ky) / 220));
    if (h === 'kt') { const p = ((x - (FX0 - 40)) * DX + (y - (FY0 + 30)) * DY) / (DX * DX + DY * DY); knife.kt = Math.max(0, Math.min(KS - 1, Math.round(p))); }
    if (h === 'kx') knife.kx = Math.max(1, Math.min(NB - 1, Math.round((x - FX0) / FW * (NB - 1))));
  }
  function release(h, T) {
    if (h === 'src') {
      src.grab = false;
      const m = src.axis ? motorFrom(T, src.axis) : null;
      if (m) { src.motor = m; ev.push({ t: T, type: 'motor', ...m }); if (m.axis === 'y') { api.done('shake'); api.done('trans'); } else api.done('long'); }
    }
    if (h === 'knob') { snd.grabKnob = false; ev.push({ t: T, type: 'knob', f: snd.f }); if (Math.abs(snd.f - 1.0) > 0.25) api.done('knob'); }
    if (h === 'kt' || h === 'kx') {
      const v = h === 'kt' ? knife.kt : knife.kx;
      ev.push({ t: T, type: h, v });
      if (Math.abs(v - knife.start) >= 3) api.done(h === 'kt' ? 'knifeT' : 'knifeX');
      knife.drag = null;
    }
  }
  function tap(x, y, T) {
    const st = api.stepId;
    if (st === 'pick') {
      let best = -1, bd = 1e9;
      for (let i = 2; i < NB; i++) { const [bx, by] = beadXY(i, T), d = Math.hypot(bx - x, by - y); if (d < bd) { bd = d; best = i; } }
      if (bd < 70) { ev.push({ t: T, type: 'pick', i: best }); api.done('pick'); }
    }
    if (st === 'speaker' && Math.hypot(x - 95, y - SYC) < 90) { ev.push({ t: T, type: 'spk' }); snd.on = true; api.done('speaker'); }
    if (st === 'probes' && x > SX0 + 30 && x < SX1 - 10 && Math.abs(y - SYC) < 140) {
      const side = x < SB ? 'air' : 'water';
      if (!ev.some(e => e.type === 'probe' && e.side === side)) ev.push({ t: T, type: 'probe', side, x });
      if (ev.some(e => e.type === 'probe' && e.side === 'air') && ev.some(e => e.type === 'probe' && e.side === 'water')) api.done('probes');
    }
    if (st === 'conflict' && x < 1400) { ev.push({ t: T, type: 'conflict' }); api.done('conflict'); }
    if (st === 'ridge' && x < 1400) {
      let bk = 0, bi = 0, bd = 1e9;
      for (let k = 0; k < KS; k++) for (let i = 0; i < NB; i += 0.5) { const d = Math.hypot(SXp(i, k) - x, SYp(sheetY(i, k, T), k) - y); if (d < bd) { bd = d; bk = k; bi = i; } }
      if (bd < 90) { ev.push({ t: T, type: 'ridge', k: bk, i: refineCrest(bi, bk, T) }); api.done('ridge'); }
    }
    if (st === 'ask' && x > PW.x0 && x < PW.x1 && Math.abs(y - PW.y) < 90) {
      const i = Math.max(2, Math.min(NB - 3, Math.round((x - PW.x0) / (PW.x1 - PW.x0) * (NB - 1))));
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
      srcS = [{ t: T, ux: 0, uy: 0 }]; src = { ux: 0, uy: 0, grab: false, axis: null, gx: 0, gy: 0, fx: 0, fy: 0, motor: null };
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
    if (st === 'snap' && maxX - minX > (XR - RX0) * 0.7 && minY < ry - 60 && maxY > ry + 60 && Math.hypot(dx, dy) < 380) {
      ev.push({ t: T, type: 'snap' }); api.flash(); api.done('snap'); return;
    }
    if (st === 'vg' && dy > 120 && Math.abs(dx) < 120 && y0 > ry + 30) {
      const i = Math.round((x0 - RX0) / GAP);
      if (i >= 6 && i < NB) { ev.push({ t: T, type: 'vg', i }); api.done('vg'); }
      return;
    }
    // 把波形图往后（右上方）推 → 叠成时空曲面
    if (st === 'stack' && x0 > panelBox.x0 && x0 < panelBox.x1 && y0 > panelBox.y0 - 40 && y0 < panelBox.y1 + 40 && dy < -70) {
      ev.push({ t: T, type: 'stack' }); knife.kt = KS - 1; knife.kx = last('vg', T)?.i ?? 20; api.done('stack'); return;
    }
    // 判断方向：把波形图沿传播方向（往右）推一下
    if (st === 'shift' && x0 > PW.x0 - 40 && x0 < PW.x1 + 40 && Math.abs(y0 - PW.y) < 110) {
      if (dx > 30) { ev.push({ t: T, type: 'shift', ok: true }); api.done('shift'); }
      else if (dx < -30) ev.push({ t: T, type: 'shift', ok: false });
    }
  }
  function onStep(a, s, T, fromTruncate) {
    if (fromTruncate) return;
    if (a === 3 && s === 0 && !has('act4', T)) ev.push({ t: T, type: 'act4' });
    if (a === 4 && s === 0 && !has('act5', T)) {
      ev.push({ t: T, type: 'act5' });
      if (!src.motor) { const m = { t0: T, A: 95, P: 1.3, ph: 0, axis: 'y' }; src.motor = m; ev.push({ t: T, type: 'motor', ...m }); }   // 绳子回来时波源接着振
    }
  }
  function erase(path, T, a) {
    const near = (x, y, r) => path.some(([px, py]) => Math.hypot(px - x, py - y) < r);
    const ry = ropeY(T), onRope = path.some(([px, py]) => Math.abs(py - ry) < 120 && px > RX0 - 40 && px < XR + 40);
    const pick = [], e = type => last(type, T);
    if (a === 0 && e('rope') && onRope) pick.push(e('rope').t);
    if (a === 1 && e('cut') && onRope) pick.push(e('cut').t);
    if (a === 3) ev.filter(q => q.type === 'probe' && q.t <= T && near(q.x, SYC, 120)).forEach(q => pick.push(q.t));
    if (a === 4) { if (e('snap') && path.some(([, py]) => Math.abs(py - GY1) < 130)) pick.push(e('snap').t); if (e('vg') && path.some(([, py]) => Math.abs(py - GY2) < 130)) pick.push(e('vg').t); }
    if (a === 5 && e('stack') && path.some(([px, py]) => px < 1300 && py > 300 && py < 800)) pick.push(e('stack').t);
    return pick.length ? Math.min(...pick) : null;
  }
  function truncate(t) {
    ev = ev.filter(e => e.t <= t);
    srcS = srcS.filter(p => p.t <= t); phS = phS.filter(p => p.t <= t);
    const ls = srcS[srcS.length - 1], lm = last('motor', t), lst = last('stopMotor', t);
    src = { ux: ls?.ux ?? 0, uy: ls?.uy ?? 0, grab: false, axis: null, gx: 0, gy: 0, fx: 0, fy: 0, motor: lm && (!lst || lst.t < lm.t) ? { t0: lm.t0, A: lm.A, P: lm.P, ph: lm.ph, axis: lm.axis } : null };
    const lp = phS[phS.length - 1];
    snd = { on: has('spk', t), f: last('knob', t)?.f ?? 1.0, ph: lp?.ph ?? 0, grabKnob: false, ky: 0, f0: 1.0 };
    knife = { kt: last('kt', t)?.v ?? KS - 1, kx: last('kx', t)?.v ?? last('vg', t)?.i ?? 20, drag: null, start: 0 };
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
    ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = color; ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.fillText(s, x, y); ctx.restore();
  }
  function zig(ctx, x0, y0, x1, y1) {
    const L = Math.hypot(x1 - x0, y1 - y0); if (L < 2) return;
    const ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy, ny = ux, n = 5, lead = Math.min(15, L * 0.3);
    ctx.beginPath(); ctx.moveTo(x0 + ux * lead, y0 + uy * lead);
    for (let k = 1; k <= n; k++) { const q = lead + (L - 2 * lead) * (k - 0.5) / n, s = k % 2 ? 5 : -5; ctx.lineTo(x0 + ux * q + nx * s, y0 + uy * q + ny * s); }
    ctx.lineTo(x1 - ux * lead, y1 - uy * lead); ctx.stroke();
  }
  const card = (ctx, x, y, w, h, alpha = 1) => { if (alpha <= 0.01) return; ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.strokeStyle = C.tint; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill(); ctx.stroke(); ctx.restore(); };
  function curvePath(ctx, f, x0, x1, step = 3) { ctx.beginPath(); for (let x = x0; x <= x1; x += step) { const y = f(x); x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } }

  function render(ctx, T, { hint, a }) {
    const k4 = fade(T, 'act4', 0.6), k5 = fade(T, 'act5', 0.7), k6 = fade(T, 'stack', 0.7);
    const ropeAlpha = (1 - k4 * (1 - k5)) * (1 - k6);                 // 第四幕（声音）时绳子让开，第五幕回来，第六幕（曲面）淡出
    if (has('rope', T) && ropeAlpha > 0.01) { ctx.save(); ctx.globalAlpha = ropeAlpha; drawRope(ctx, T, a, k5); ctx.restore(); }
    if (k4 > 0.01 && k5 < 0.99) { ctx.save(); ctx.globalAlpha = k4 * (1 - k5); drawSound(ctx, T); ctx.restore(); }
    if (a >= 4 && k6 < 0.99) { ctx.save(); ctx.globalAlpha = 1 - k6; drawGraphs(ctx, T); ctx.restore(); }
    if (k6 > 0.01) drawSurface(ctx, T, a, k6);
    if (hint > 0) drawHint(ctx, T, Math.min(1, hint));
  }

  // 绳：前三幕是一排小球连着细弹簧；第五幕起换成光滑的绳子
  function drawRope(ctx, T, a, k5) {
    const rE = last('rope', T), age = T - rE.t, settle = sp(age - 0.5, 0.6);
    const pE = last('pick', T), vE = last('vg', T), cE = last('cut', T), jE = last('join', T);
    const sel = a >= 4 && vE ? vE.i : pE && a === 0 ? pE.i : -1;
    const place = f => { const [bx, by] = beadXY(f, T), xd = rE.xa + (rE.xb - rE.xa) * f / (NB - 1); return [xd + (bx - xd) * settle, rE.y0 + (by - rE.y0) * settle]; };
    const pts = []; for (let i = 0; i < NB; i++) pts.push([...place(i), sp(age - i * 0.012, 0.35)]);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (k5 < 0.99 && srcS.some(p => Math.abs(p.ux) > 4)) for (let i = 0; i + 1 < NB; i++) {           // 纵波的疏密
      if (cE && i + 1 === cE.c) continue;
      const d = pts[i + 1][0] - pts[i][0] - (gapShift(i + 1, T) - gapShift(i, T)), c = Math.max(-1, Math.min(1, (GAP - d) / 16));
      if (Math.abs(c) < 0.08) continue;
      ctx.fillStyle = c > 0 ? `rgba(184,29,44,${0.22 * c * (1 - k5)})` : `rgba(37,99,235,${0.10 * -c * (1 - k5)})`;
      ctx.fillRect(pts[i][0], ropeY(T) - 46, d, 92);
    }
    const apart = cE && (!(jE && jE.t > cE.t) || sp(T - jE.t, 0.35) < 0.7);
    if (sel > 0) {                                                     // 被点中的点：它这几秒走过的范围
      let lo = 1e9, hi = -1e9, xm = 0;
      for (let q = 0; q < 60; q++) { const [bx, by] = beadXY(sel, T - q * 0.05); lo = Math.min(lo, by); hi = Math.max(hi, by); xm += bx / 60; }
      ctx.strokeStyle = 'rgba(194,124,14,.5)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(xm, lo); ctx.lineTo(xm, hi); ctx.stroke();
    }
    if (k5 < 0.99) {                                                   // 小球 + 弹簧
      ctx.save(); ctx.globalAlpha *= 1 - k5;
      ctx.strokeStyle = 'rgba(107,107,115,.75)'; ctx.lineWidth = 2;
      for (let i = 0; i + 1 < NB; i++) { if (pts[i + 1][2] < 0.5 || (apart && i + 1 === cE.c)) continue; zig(ctx, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]); }
      for (let i = NB - 1; i >= 1; i--) { const [x, y, app] = pts[i]; i === sel ? drawSphere(ctx, x, y, 19, '#F2B84B', '#8A5A12', app) : drawSphere(ctx, x, y, 14, '#9FB2C2', '#3E5566', app, 0.8 + 0.2 * app); }
      ctx.restore();
    }
    if (k5 > 0.01) {                                                   // 光滑的绳子
      ctx.save(); ctx.globalAlpha *= k5;
      const q = []; for (let f = 0; f <= NB - 1 + 1e-9; f += 0.25) q.push(place(f));
      const p = new Path2D(); p.moveTo(q[0][0], q[0][1]);
      for (let k = 1; k < q.length - 1; k++) p.quadraticCurveTo(q[k][0], q[k][1], (q[k][0] + q[k + 1][0]) / 2, (q[k][1] + q[k + 1][1]) / 2);
      p.lineTo(q[q.length - 1][0], q[q.length - 1][1]);
      ctx.save(); ctx.translate(4, 7); ctx.strokeStyle = 'rgba(94,27,34,.16)'; ctx.lineWidth = 14; ctx.stroke(p); ctx.restore();
      ctx.strokeStyle = '#7E5A38'; ctx.lineWidth = 14; ctx.stroke(p);
      ctx.strokeStyle = '#C99C6E'; ctx.lineWidth = 10; ctx.stroke(p);
      ctx.save(); ctx.setLineDash([3, 9]); ctx.strokeStyle = 'rgba(126,90,56,.55)'; ctx.lineWidth = 10; ctx.stroke(p); ctx.restore();
      ctx.save(); ctx.translate(0, -3); ctx.strokeStyle = 'rgba(245,226,200,.75)'; ctx.lineWidth = 2.5; ctx.stroke(p); ctx.restore();
      if (sel > 0) drawSphere(ctx, pts[sel][0], pts[sel][1], 15, '#F2B84B', '#8A5A12', 1);
      ctx.restore();
    }
    drawSphere(ctx, pts[0][0], pts[0][1], 22, '#E0485A', '#7A0E1A', Math.min(1, age * 4));
    text(ctx, '波源', pts[0][0] - 18, Math.max(pts[0][1], ropeY(T)) + 66, { size: 24, color: C.accent, weight: 700, alpha: settle });
    // 当幕的小标注（结论都写在板书区）
    if (pE && a === 0) {
      const px = xOf(pE.i), g = sp(T - pE.t, 0.5), y0 = ropeY(T) - 200;
      text(ctx, '这一点只在原地上下振，不跟着波往前走', Math.min(Math.max(px, 380), 1080), y0, { size: 28, color: C.gold, weight: 700, align: 'center', alpha: g });
      arrow(ctx, px - 120, y0 + 38, px + 150, y0 + 38, C.ink3, 4, 16); text(ctx, '波往前跑', px + 160, y0 + 46, { size: 24, color: C.ink3, alpha: g });
    }
    if (cE && a === 1) {
      const gx = RX0 + (cE.c - 0.5) * GAP + 20, ry = ropeY(T), age2 = T - cE.t;
      if (age2 < 0.6) { ctx.strokeStyle = `rgba(184,29,44,${1 - age2 / 0.6})`; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(gx - 20, ry - 140); ctx.lineTo(gx + 20, ry + 140); ctx.stroke(); }
      const joined = jE && jE.t > cE.t;
      text(ctx, joined ? '接上：振动又传过去了' : '断开：后面收不到振动', gx, ry - 190, { size: 28, color: joined ? C.ink : C.accent, weight: 700, align: 'center', alpha: sp(T - (joined ? jE.t : cE.t) - 0.4, 0.5) });
    }
    if (a === 2) {
      const mE = last('motor', T);
      if (mE && mE.t > (last('w2', T)?.t ?? 0)) text(ctx, mE.axis === 'x' ? '纵波：质点左右振，一段密、一段疏' : '横波：质点上下振，有凸有凹', 740, ropeY(T) - 200, { size: 28, color: C.ink, weight: 700, align: 'center', alpha: sp(T - mE.t - 0.3, 0.5) });
    }
  }

  // 声音从空气传入水中
  function drawSound(ctx, T) {
    ctx.fillStyle = 'rgba(232,240,246,.9)'; ctx.fillRect(SX0 - 10, 330, SB - SX0 + 10, 460);
    ctx.fillStyle = 'rgba(191,219,236,.75)'; ctx.fillRect(SB, 330, SX1 - SB, 460);
    ctx.strokeStyle = '#6E9BB8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(SB, 320); ctx.lineTo(SB, 800); ctx.stroke();
    text(ctx, '空气', SX0 + 6, 372, { size: 30, color: C.ink, weight: 700 }); text(ctx, '约 340 m/s', SX0 + 80, 372, { size: 24, color: C.ink2 });
    text(ctx, '水', SB + 20, 372, { size: 30, color: '#1E4E6E', weight: 700 }); text(ctx, '约 1500 m/s', SB + 60, 372, { size: 24, color: '#1E4E6E' });
    text(ctx, '（演示时按比例放慢）', SX1 - 10, 372, { size: 20, color: C.ink3, align: 'right' });
    ctx.fillStyle = '#5E4A47'; ctx.beginPath(); ctx.moveTo(60, SYC - 22); ctx.lineTo(84, SYC - 22); ctx.lineTo(122, SYC - 56); ctx.lineTo(122, SYC + 56); ctx.lineTo(84, SYC + 22); ctx.lineTo(60, SYC + 22); ctx.closePath(); ctx.fill();
    const on = last('spk', T);
    if (on) for (let r = 0; r < 3; r++) { const ph = ((T - on.t) * snd.f + r / 3) % 1; ctx.strokeStyle = `rgba(184,29,44,${0.5 * (1 - ph)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(122, SYC, 20 + ph * 30, -0.6, 0.6); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(46,21,25,.25)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(SX0, SYC); ctx.lineTo(SX1, SYC); ctx.stroke();
    ctx.strokeStyle = C.accent; ctx.lineWidth = 5; curvePath(ctx, x => SYC - soundY(x, T), SX0, SX1, 2); ctx.stroke();
    if (on) text(ctx, '红线是图像：表示质点偏离平衡位置的位移，不是声音的样子', (SX0 + SX1) / 2, 770, { size: 22, color: C.ink3, align: 'center' });
    const crest = (xa, xb) => { const c = []; let p2 = soundY(xa - 2, T), p1 = soundY(xa, T); for (let x = xa + 2; x < xb; x += 2) { const y = soundY(x, T); if (p1 > p2 && p1 >= y && p1 > SA * 0.6) c.push(x - 2); p2 = p1; p1 = y; } return c; };
    const lam = (c, col, lab) => { if (c.length < 2) return; const [p, q] = c.slice(-2), y = SYC - SA - 26; arrow(ctx, p, y, q, y, col, 3, 12); arrow(ctx, q, y, p, y, col, 3, 12); text(ctx, lab, (p + q) / 2, y - 12, { size: 26, color: col, weight: 700, align: 'center' }); };
    lam(crest(SX0 + 40, SB - 10), C.ink, 'λ空气'); lam(crest(SB + 10, SX1 - 10), '#1E4E6E', 'λ水');
    for (const pr of ev.filter(e => e.type === 'probe' && e.t <= T)) {
      const y = SYC - soundY(pr.x, T), f = soundF(pr.x, T), g = sp(T - pr.t, 0.4);
      drawSphere(ctx, pr.x, y, 13, '#F2B84B', '#8A5A12', g);
      card(ctx, pr.x - 110, 640, 220, 70, g);
      text(ctx, f ? `每秒振 ${f.toFixed(1)} 次` : '还没振起来', pr.x, 686, { size: 26, color: C.ink, weight: 700, align: 'center', alpha: g });
      ctx.setLineDash([4, 6]); ctx.strokeStyle = 'rgba(194,124,14,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(pr.x, y + 14); ctx.lineTo(pr.x, 640); ctx.stroke(); ctx.setLineDash([]);
    }
    if (on) {
      const ang = (snd.f - 1.0) / 1.3 * 2.4;
      ctx.fillStyle = '#fff'; ctx.strokeStyle = C.ink3; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(300, 900, 46, 0, 2 * PI); ctx.fill(); ctx.stroke();
      arrow(ctx, 300, 900, 300 + 36 * Math.sin(ang), 900 - 36 * Math.cos(ang), C.accent, 5, 14);
      text(ctx, `音调　每秒 ${snd.f.toFixed(1)} 次`, 366, 910, { size: 26, color: C.ink, weight: 600 });
      text(ctx, '上下拖动旋钮换音调', 366, 944, { size: 20, color: C.ink3 });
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
          text(ctx, axl, x0 + 574, 760, { size: 30, color: C.accent, weight: 700 }); text(ctx, 'y', x0 + 72, 622, { size: 26, color: C.ink });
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
      arrow(ctx, 90, GY1, XR + 50, GY1, C.ink, 2.5, 14); text(ctx, '位置 x', XR + 50, GY1 + 36, { size: 24, color: C.ink, align: 'right' });
      ctx.strokeStyle = C.accent; ctx.lineWidth = 5; ctx.beginPath();
      for (let f = 0; f <= NB - 1; f += 0.25) { const [bx, by] = beadXY(f, sn.t), yg = GY1 - beadU(f, sn.t)[1] * GS, yy = by + (yg - by) * g; f ? ctx.lineTo(bx, yy) : ctx.moveTo(bx, yy); }
      ctx.stroke();
      if (vE) { const yy = GY1 - beadU(vE.i, sn.t)[1] * GS; ctx.fillStyle = C.gold; ctx.beginPath(); ctx.arc(xOf(vE.i), yy, 9, 0, 2 * PI); ctx.fill(); }
      ctx.restore();
    }
    if (vE) {
      const g = sp(T - vE.t, 0.7), xp = xOf(vE.i);
      card(ctx, 70, GY2 - 110, XR - 70 + 60, 220, g);
      ctx.save(); ctx.globalAlpha *= g;
      text(ctx, '振动图', 96, GY2 - 74, { size: 30, color: C.ink, weight: 700 }); text(ctx, '一个点（金色那个），所有时刻', 206, GY2 - 74, { size: 22, color: C.ink3 });
      arrow(ctx, 90, GY2, XR + 50, GY2, C.ink, 2.5, 14); text(ctx, '时间 t', XR + 50, GY2 + 36, { size: 24, color: C.ink, align: 'right' });
      const span = 8, x0 = 100, x1 = XR + 20, grow = Math.min(1, (T - vE.t) / 0.8);
      ctx.save(); ctx.beginPath(); ctx.rect(x0, GY2 - 110, x1 - x0, 220); ctx.clip();
      ctx.strokeStyle = C.gold; ctx.lineWidth = 5; ctx.beginPath();
      for (let q = 0; q <= 300; q++) { const tt = T - span * (1 - q / 300), x = x1 - (x1 - x0) * (1 - q / 300) * grow, y = GY2 - beadU(vE.i, tt)[1] * GS; q ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke(); ctx.restore();
      const yNow = GY2 - beadU(vE.i, T)[1] * GS;
      ctx.fillStyle = C.gold; ctx.beginPath(); ctx.arc(x1, yNow, 9, 0, 2 * PI); ctx.fill();
      text(ctx, '最新一刻 →', x1 - 14, GY2 + 96, { size: 20, color: C.gold, align: 'right' });
      ctx.setLineDash([5, 7]); ctx.strokeStyle = 'rgba(194,124,14,.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(xp, ropeY(T) - beadU(vE.i, T)[1] + 18); ctx.lineTo(xp, GY1 - 110); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    }
  }

  // 第六、七幕：时空曲面 + 两把刀 + 下方两张小图
  function drawSurface(ctx, T, a, k6) {
    const sE = last('stack', T), age = T - sE.t;
    ctx.save(); ctx.globalAlpha = k6;
    const ax = (x0, y0, x1, y1, lab, lx, ly) => { arrow(ctx, x0, y0, x1, y1, C.ink, 2.5, 14); text(ctx, lab, lx, ly, { size: 24, color: C.ink, weight: 600 }); };
    ax(FX0, FY0 + 30, FX0 + FW + 60, FY0 + 30, '位置 x', FX0 + FW + 70, FY0 + 40);
    ax(FX0 - 40, FY0 + 30, FX0 - 40 + (KS + 2) * DX, FY0 + 30 + (KS + 2) * DY, '时间 t', FX0 - 40 + (KS + 2.5) * DX, FY0 + 30 + (KS + 2.5) * DY);
    ax(FX0 - 40, FY0 + 30, FX0 - 40, FY0 - 150, '位移 y', FX0 - 60, FY0 - 162);
    const shown = Math.min(KS, Math.floor(age / 0.05) + 1), full = shown >= KS;
    const id = api.stepId, kt = knife.kt, kx = knife.kx;
    const showT = has('kt', T) || id === 'knifeT' || a >= 6, showX = has('kx', T) || id === 'knifeX' || a >= 6;
    for (let k = KS - 1; k >= 0; k--) {                                 // 一片片照片，后面的先画
      if (KS - 1 - k >= shown) continue;
      const pts = []; for (let i = 0; i <= NB - 1; i += 0.5) pts.push([SXp(i, k), SYp(sheetY(i, k, T), k)]);
      ctx.beginPath(); pts.forEach(([x, y], q) => q ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.lineTo(SXp(NB - 1, k), FY0 + k * DY + 70 * SS); ctx.lineTo(SXp(0, k), FY0 + k * DY + 70 * SS); ctx.closePath();
      ctx.fillStyle = 'rgba(255,250,245,.85)'; ctx.fill();
      ctx.beginPath(); pts.forEach(([x, y], q) => q ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      const isT = showT && full && k === kt;
      ctx.strokeStyle = isT ? C.accent : `rgba(46,21,25,${0.25 + 0.4 * k / KS})`; ctx.lineWidth = isT ? 5 : 1.6; ctx.stroke();
    }
    if (showX && full) {                                               // 位置刀：同一个位置穿过所有照片的那条线
      ctx.strokeStyle = C.gold; ctx.lineWidth = 5; ctx.beginPath();
      for (let k = 0; k < KS; k++) { const x = SXp(kx, k), y = SYp(sheetY(kx, k, T), k); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
    }
    const ridge = last('ridge', T);
    if (ridge) {                                                       // 山脊：跟住一个波峰往后走
      const g = sp(T - ridge.t, 0.5), pts = [];
      let i = ridge.i;
      for (let k = ridge.k; k < KS; k++) { if (k > ridge.k) i = refineCrest(i + V * DT / GAP, k, T); if (i > NB - 1.2) break; pts.push([SXp(i, k), SYp(sheetY(i, k, T), k)]); }
      i = ridge.i;
      for (let k = ridge.k - 1; k >= 0; k--) { i = refineCrest(i - V * DT / GAP, k, T); if (i < 0.2) break; pts.unshift([SXp(i, k), SYp(sheetY(i, k, T), k)]); }
      ctx.save(); ctx.globalAlpha *= g; ctx.strokeStyle = '#2f9e5f'; ctx.lineWidth = 7; ctx.beginPath(); pts.forEach(([x, y], q) => q ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); ctx.restore();
      text(ctx, '波峰随时间往前挪：每过 Δt 前进 Δx，v = Δx / Δt', 700, 330, { size: 26, color: '#2f9e5f', weight: 700, align: 'center', alpha: g });
    }
    if (full) {
      knob(ctx, FX0 - 40 + kt * DX, FY0 + 30 + kt * DY, C.accent, '时刻', showT ? 1 : 0.5);
      knob(ctx, SXp(kx, 0), FY0 + 60, C.gold, '位置', showX ? 1 : 0.5);
    }
    // 下方两张小图：时刻刀切出的波形图、位置刀切出的振动图
    const pg = sp(age - KS * 0.05 - 0.2, 0.6);
    if (pg > 0.01) {
      card(ctx, PW.x0 - 30, PW.y - 95, PW.x1 - PW.x0 + 60, 180, pg); card(ctx, PV.x0 - 30, PV.y - 95, PV.x1 - PV.x0 + 40, 180, pg);
      ctx.save(); ctx.globalAlpha *= pg;
      text(ctx, '波形图 · 时刻刀切下（t 定住）', PW.x0, PW.y - 60, { size: 22, color: C.accent, weight: 700 });
      text(ctx, '振动图 · 位置刀切下（x 定住）', PV.x0, PV.y - 60, { size: 22, color: C.gold, weight: 700 });
      ctx.strokeStyle = 'rgba(46,21,25,.4)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(PW.x0, PW.y); ctx.lineTo(PW.x1, PW.y); ctx.moveTo(PV.x0, PV.y); ctx.lineTo(PV.x1, PV.y); ctx.stroke();
      text(ctx, 'x', PW.x1 + 6, PW.y + 8, { size: 22, color: C.ink }); text(ctx, 't', PV.x1 + 6, PV.y + 8, { size: 22, color: C.ink });
      const wy = i => PW.y - sheetY(i, kt, T) * 0.5, wx = i => PW.x0 + (PW.x1 - PW.x0) * i / (NB - 1);
      const shE = last('shift', T), sh = shE && shE.ok ? sp(T - shE.t, 0.4) * (PW.x1 - PW.x0) / (NB - 1) * 1.2 : 0;
      if (sh > 0) { ctx.setLineDash([8, 8]); ctx.strokeStyle = 'rgba(184,29,44,.45)'; ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i <= NB - 1; i += 0.25) { const x = wx(i) + sh; if (x > PW.x1) break; i ? ctx.lineTo(x, wy(i)) : ctx.moveTo(x, wy(i)); } ctx.stroke(); ctx.setLineDash([]); }
      ctx.strokeStyle = C.accent; ctx.lineWidth = 4; ctx.beginPath(); for (let i = 0; i <= NB - 1; i += 0.25) i ? ctx.lineTo(wx(i), wy(i)) : ctx.moveTo(wx(i), wy(i)); ctx.stroke();
      ctx.strokeStyle = C.gold; ctx.lineWidth = 4; ctx.beginPath(); for (let k = 0; k < KS; k++) { const x = PV.x0 + (PV.x1 - PV.x0) * k / (KS - 1), y = PV.y - sheetY(kx, k, T) * 0.5; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
      const askE = last('ask', T);
      if (askE) {                                                      // 第七幕：问号与揭晓
        const i = askE.i, x = wx(i), y = wy(i);
        ctx.fillStyle = C.blue; ctx.beginPath(); ctx.arc(x, y, 9, 0, 2 * PI); ctx.fill();
        if (!(shE && shE.ok && shE.t >= askE.t)) text(ctx, '?', x + 14, y - 14, { size: 34, color: C.blue, weight: 800 });
        else {                                                         // 往右推一点：这一点新的高度 = 左边邻居现在的高度
          const up = sheetY(i - 0.5, kt, T) > sheetY(i, kt, T);
          arrow(ctx, x + 22, y, x + 22, y + (up ? -50 : 50), C.blue, 5, 16);
          text(ctx, up ? '向上振' : '向下振', x + 34, y + (up ? -36 : 52), { size: 24, color: C.blue, weight: 700 });
        }
        if (shE && !shE.ok && shE.t >= askE.t) text(ctx, '要沿传播方向（往右）推', PW.x0 + 10, PW.y + 76, { size: 22, color: C.accent, weight: 600, alpha: Math.max(0, 1 - (T - shE.t) / 2.5) });
      }
      ctx.restore();
    }
    ctx.restore();
  }
  function refineCrest(i, k, T) {                                     // 在 i 附近找这一片上的波峰
    let best = i, by = -1e9;
    for (let d = -1.2; d <= 1.2; d += 0.1) { const j = i + d; if (j < 0 || j > NB - 1) continue; const y = sheetY(j, k, T); if (y > by) { by = y; best = j; } }
    return best;
  }
  function knob(ctx, x, y, col, lab, alpha) {
    ctx.save(); ctx.globalAlpha *= alpha;
    ctx.fillStyle = '#fff'; ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, 20, 0, 2 * PI); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 7, 0, 2 * PI); ctx.fill();
    text(ctx, lab, x, y + 46, { size: 20, color: col, weight: 700, align: 'center' });
    ctx.restore();
  }

  function drawHint(ctx, T, k) {
    const pulse = 0.5 + 0.5 * Math.sin(T * 4);
    const ring = (x, y, r) => { ctx.save(); ctx.strokeStyle = `rgba(184,29,44,${0.35 * k * (0.4 + 0.6 * pulse)})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, r + 10 * pulse, 0, 2 * PI); ctx.stroke(); ctx.restore(); };
    const ghost = pts => { ctx.save(); ctx.strokeStyle = `rgba(184,29,44,${0.22 * k})`; ctx.lineWidth = 5; ctx.setLineDash([10, 12]); ctx.lineDashOffset = -T * 40; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); ctx.restore(); };
    const id = api.stepId, ry = ropeY(T), [sx, sy] = has('rope', T) ? beadXY(0, T) : [RX0, RY];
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
    if (id === 'stack') ghost([[500, GY1 + 40], [720, GY1 - 160]]);
    if (id === 'knifeT') ring(FX0 - 40 + knife.kt * DX, FY0 + 30 + knife.kt * DY, 28);
    if (id === 'knifeX') ring(SXp(knife.kx, 0), FY0 + 60, 28);
    if (id === 'ridge') ring(SXp(12, 10), SYp(60, 10), 30);
    if (id === 'ask') ring(PW.x0 + (PW.x1 - PW.x0) * 0.42, PW.y, 26);
    if (id === 'shift') ghost([[PW.x0 + 200, PW.y + 60], [PW.x0 + 320, PW.y + 60]]);
  }

  // ── 翻页笔代做：和手指一样的路径 ──
  const tapAt = (x, y) => [{ at: 0, type: 'down', x, y }, { at: 0.08, type: 'up', x, y }];
  const path = (pts, dur, t0 = 0) => { const n = Math.max(8, Math.round(dur * 60)), out = [{ at: t0, type: 'down', x: pts(0)[0], y: pts(0)[1] }];
    for (let k = 1; k <= n; k++) { const [x, y] = pts(k / n); out.push({ at: t0 + dur * k / n, type: 'move', x, y }); }
    const [xe, ye] = pts(1); out.push({ at: t0 + dur + 0.02, type: 'up', x: xe, y: ye }); return out; };
  const shakeY = T => { const [sx, sy] = beadXY(0, T), ry = ropeY(T); return path(q => [sx, q === 0 ? sy : ry - 110 * Math.sin(q * 2 * PI * 2.5)], 2.5); };
  const shakeX = T => { const [sx, sy] = beadXY(0, T); return path(q => [q === 0 ? sx : RX0 + 30 * Math.sin(q * 2 * PI * 3), sy], 2.6); };
  const Wr = (id, write, note = '') => ({ id, kind: 'write', write, hint: '在右边板书区点一下，写下这一条', note });
  const acts = [
    { name: '波是怎么形成的', steps: [
      { id: 'rope', hint: '从左到右划一条长横线', note: '「一排小球，用小弹簧连着——这就是介质。」', auto: () => path(q => [RX0 + (XR - RX0) * q, RY + 10 * Math.sin(q * 6)], 0.8) },
      { id: 'shake', hint: '抓住最左边的红球，上下抖几下再松手', note: '一个带一个，振动传了出去。松手后它按你的节奏继续振。', auto: (c, T) => shakeY(T) },
      { id: 'pick', hint: '点绳上随便一个球', note: '「它跟着波往前跑了吗？」——没有，只在原地上下振。', auto: (c, T) => { const [x, y] = beadXY(14, T + 0.05); return tapAt(x, y); } },
      Wr('w1', '机械波：振动在介质中的传播。各质点只在平衡位置附近振动，不随波迁移。'),
    ] },
    { name: '形成条件', steps: [
      { id: 'cut', hint: '竖着一刀，把它从中间切断', note: '「没有介质会怎样？」', auto: (c, T) => { const x = xOf(18), ry = ropeY(T); return path(q => [x + 20 * q, ry - 160 + 320 * q], 0.35); } },
      { id: 'join', hint: '横着一笔跨过断口，把它接上', note: '接上以后，振动又传过去了。', auto: (c, T) => { const cc = last('cut', T)?.c ?? 18, gx = RX0 + (cc - 0.5) * GAP + 20, ry = ropeY(T); return path(q => [gx - 70 + 140 * q, ry + 4], 0.35); } },
      Wr('w2', '形成条件：波源 + 介质。机械波不能在真空中传播。'),
    ] },
    { name: '横波与纵波', steps: [
      { id: 'long', hint: '抓住红球，左右抖', note: '振动方向和传播方向在一条线上：纵波。', auto: (c, T) => shakeX(T) },
      { id: 'trans', hint: '再抓住红球，上下抖', note: '振动方向和传播方向垂直：横波。', auto: (c, T) => shakeY(T) },
      Wr('w3', '横波：振动方向 ⊥ 传播方向；纵波：振动方向 ∥ 传播方向（声波是纵波）。'),
    ] },
    { name: '波速、频率、波长', steps: [
      { id: 'speaker', hint: '点左边的喇叭，让它发声', note: '「声音从空气传进水里，会发生什么？」红线是图像，不是声音的样子。', auto: () => tapAt(95, SYC) },
      { id: 'probes', hint: '在空气里点一处，再在水里点一处', note: '两处各显示「每秒振几次」——一样多。', auto: () => [...tapAt(420, SYC), ...tapAt(1050, SYC).map(q => ({ ...q, at: q.at + 0.6 }))] },
      { id: 'knob', hint: '按住下面的旋钮往上拖，换个音调', note: '空气里的数先变，等新的声音传到水里，水里的数也变成一样——频率由喇叭决定。两边速度不变，λ 跟着变。', auto: () => path(q => [300, 900 - 120 * q], 0.8) },
      Wr('w4', 'v = λf。波速由介质决定；频率由波源决定，进入新介质频率不变，波长随之改变。'),
    ] },
    { name: '波形图与振动图', steps: [
      { id: 'conflict', hint: '在黑板上点一下', note: '「这两张图，是一回事吗？」——先让学生说。', auto: () => tapAt(740, 640) },
      { id: 'snap', hint: '一笔圈住整根绳子（拍照）', note: '「咔」——这一瞬间所有点的位置。', auto: (c, T) => { const ry = ropeY(T); return path(q => [730 + 700 * Math.cos(2 * PI * q + PI), ry + 200 * Math.sin(2 * PI * q + PI)], 1.0); } },
      Wr('w5', '波形图：同一时刻、所有质点；横轴是位置 x，读 λ、A。'),
      { id: 'vg', hint: '在绳上某一点正下方，往下竖着划一笔', note: '跟住这一个点，记下它每一刻的位置。', auto: (c, T) => { const x = xOf(24), ry = ropeY(T); return path(q => [x, ry + 190 + 140 * q], 0.4); } },
      Wr('w6', '振动图：一个质点、所有时刻；横轴是时间 t，读 T、A。'),
    ] },
    { name: '两张图是同一个东西', steps: [
      { id: 'stack', hint: '按住波形图，往右上方推', note: '每隔一小段时间拍一张，按时间往后叠起来。', auto: () => path(q => [500 + 220 * q, GY1 + 20 - 200 * q], 0.6) },
      { id: 'knifeT', hint: '拖红色把手（时刻），沿时间轴前后移', note: '定住一个时刻切下去 → 那一刻的波形图。', auto: () => { const x0 = FX0 - 40 + (KS - 1) * DX, y0 = FY0 + 30 + (KS - 1) * DY; return path(q => [x0 - 12 * DX * q, y0 - 12 * DY * q], 1.0); } },
      { id: 'knifeX', hint: '拖金色把手（位置），左右移', note: '定住一个位置切下去 → 那一点的振动图。', auto: () => { const x0 = SXp(knife.kx, 0); return path(q => [x0 - 260 * q, FY0 + 60], 1.0); } },
      Wr('w7', '两张图是同一列波沿两个方向“切”下来的：定住时刻 → 波形图；定住位置 → 振动图。'),
      { id: 'ridge', hint: '点曲面上的一个波峰', note: '波峰随时间往前挪，挪得多快，就是波速。', auto: (c, T) => { let bi = 12, by = -1e9; for (let i = 8; i < 18; i += 0.5) { const y = sheetY(i, 10, T); if (y > by) { by = y; bi = i; } } return tapAt(SXp(bi, 10), SYp(by, 10)); } },
      Wr('w8', 'v = λ / T：λ 从波形图读，T 从振动图读。'),
    ] },
    { name: '判断振动方向', steps: [
      { id: 'ask', hint: '在下方波形图上点一个点', note: '「这一点此刻往哪振？」——先让学生猜。', auto: () => tapAt(PW.x0 + (PW.x1 - PW.x0) * 0.42, PW.y) },
      { id: 'shift', hint: '把波形图往右（沿传播方向）推一下', note: '微平移法：推一点，看这一点新的高度比原来高还是低。', auto: () => path(q => [PW.x0 + 200 + 120 * q, PW.y + 40], 0.4) },
      Wr('w9', '判断振动方向：带动法（学靠近波源的邻居）；微平移法（把波形沿传播方向推一点）。'),
    ] },
  ];

  return {
    acts, sim, render, hit, grab, drag, release, tap, stroke, erase, truncate, onStep, notesX: 1460,
    attach(x) { api = x; },
    beadPos: i => beadXY(i, api.T), gapX: () => { const c = last('cut', api.T)?.c ?? 18; return RX0 + (c - 0.5) * GAP + 20; },
  };
}
