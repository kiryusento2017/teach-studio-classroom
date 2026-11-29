// 第 13 讲 · 模块一（波的叠加原理）& 模块二（绳端反射：死结与活结）
// 严格遵循 DESIGN.md：
//   1. 进幕全空白，唯一入场手势（带起点圆点与箭头的横划提示）画出绳子；
//   2. 进入演示台后无中间手势关卡锁，演示台操作与右侧渐进板书完全解耦；
//   3. 双轨物理操作：手抓波源球自由抖 + 底部极简 5 组控件（左右独立释峰/谷、教材一大一小、单波/连续、定格/标尺）。
import { TWO_PI } from './lec13_math.js';
import { squirclePath } from '../../player/squircle.js';

const C = {
  accent: '#B81D2C', deep: '#8C2A2C', soft: '#D9635C',
  ink: '#2E1519', ink2: '#5E4A47', ink3: '#97817C',
  tint: '#F5DCC4', line: '#EFC0B8', bg: '#FDF6F0',
  gold: '#C27C0E', blue: '#2563eb', green: '#15803d',
};
const FONT = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';
const L = String.raw;

// 第 1 幕：常规独立胶囊按钮（x: 148..1002）
const RX0 = 148, RX1 = 1332, RY = 468, V1 = 360, AMP_MAX1 = 138;
const S1_WAVE_BTNS = [
  { id: 'diff',   label: '一大一小', x: 148, y: 916, w: 122, h: 50 },
  { id: 'same',   label: '峰+峰',    x: 284, y: 916, w: 108, h: 50 },
  { id: 'valley', label: '谷+谷',    x: 406, y: 916, w: 108, h: 50 },
  { id: 'opp',    label: '峰+谷',    x: 528, y: 916, w: 108, h: 50 },
];
const S1_CONT_BTN  = { id: 'cont',  x: 650, y: 916, w: 112, h: 50 };
const S1_PAUSE_BTN = { id: 'pause', x: 776, y: 916, w: 118, h: 50 };
const S1_SLICE_BTN = { id: 'slice', x: 908, y: 916, w: 94,  h: 50 };

// 第 2 幕：仅 5 个底部控件组（x: 148..1088）
const BX0 = 148, XWALL = 930, BMIR_R = 1348, V2 = 340, AMP_MAX2 = 98;
const Y_SINGLE = 468, Y_FIXED = 290, Y_FREE = 670;
const B_WAVE_SEG = {
  x: 148, y: 916, h: 50,
  items: [
    { id: 'asym', label: '非对称波',       w: 132 },
    { id: 'exam', label: '考察(大峰小谷)', w: 180 },
  ],
};
const B_VIEW_BTN  = { id: 'view',    x: 480, y: 916, w: 146, h: 50 };
const B_PAUSE_BTN = { id: 'pause',   x: 642, y: 916, w: 124, h: 50 };
const B_SLOW_BTN  = { id: 'slow',    x: 782, y: 916, w: 124, h: 50 };
const B_INSP_BTN  = { id: 'inspect', x: 922, y: 916, w: 166, h: 50 };

export function lec13SuperposeBoard({ part = 'superpose' } = {}) {
  let api = null;
  let ev = [];
  const last = (type, T) => { let r = null; for (const e of ev) if (e.type === type && e.t <= T) r = e; return r; };
  const sp = (t, resp = 0.45) => { if (t <= 0) return 0; const w = TWO_PI / resp; return 1 - (1 + w * t) * Math.exp(-w * t); };
  const hitRect = (x, y, b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  const segHit = (x, y, seg) => {
    if (y < seg.y || y > seg.y + seg.h) return null;
    let cx = seg.x;
    for (const it of seg.items) {
      if (x >= cx && x <= cx + it.w) return it.id;
      cx += it.w;
    }
    return null;
  };

  // ── 通用绘图组件（第 12 讲粗编织麻绳 + 3D 立体波源球 + 分段条/胶囊） ──
  const sprites = {};
  function sphereSprite(r, c0, c1) {
    const k = `${r}|${c0}`;
    if (sprites[k]) return sprites[k];
    const cv = document.createElement('canvas'); cv.width = cv.height = r * 4;
    const g = cv.getContext('2d');
    const grd = g.createRadialGradient(r * 2 - r * 0.35, r * 2 - r * 0.4, r * 0.1, r * 2, r * 2, r);
    grd.addColorStop(0, '#fff'); grd.addColorStop(0.22, c0); grd.addColorStop(1, c1);
    g.fillStyle = grd; g.beginPath(); g.arc(r * 2, r * 2, r, 0, TWO_PI); g.fill();
    return sprites[k] = cv;
  }
  function drawSphere(ctx, x, y, r, c0, c1, alpha = 1) {
    if (alpha <= 0.01) return;
    ctx.save(); ctx.globalAlpha *= alpha;
    ctx.fillStyle = 'rgba(94,27,34,.16)';
    ctx.beginPath(); ctx.ellipse(x + 4, y + r * 0.92 + 6, r * 0.78, r * 0.22, 0, 0, TWO_PI); ctx.fill();
    ctx.drawImage(sphereSprite(r, c0, c1), x - r * 2, y - r * 2, r * 4, r * 4);
    ctx.restore();
  }
  function drawBraidedRope(ctx, pts, alpha = 1) {
    if (alpha <= 0.01 || pts.length < 2) return;
    const p = new Path2D();
    p.moveTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length - 1; k++) {
      p.quadraticCurveTo(pts[k][0], pts[k][1], (pts[k][0] + pts[k + 1][0]) / 2, (pts[k][1] + pts[k + 1][1]) / 2);
    }
    p.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.save(); ctx.translate(3, 6); ctx.strokeStyle = 'rgba(94,27,34,.15)'; ctx.lineWidth = 13; ctx.stroke(p); ctx.restore();
    ctx.strokeStyle = '#7E5A38'; ctx.lineWidth = 13; ctx.stroke(p);
    ctx.strokeStyle = '#C99C6E'; ctx.lineWidth = 9;  ctx.stroke(p);
    ctx.save(); ctx.setLineDash([3, 9]); ctx.strokeStyle = 'rgba(126,90,56,.55)'; ctx.lineWidth = 9; ctx.stroke(p); ctx.restore();
    ctx.save(); ctx.translate(0, -2.5); ctx.strokeStyle = 'rgba(245,226,200,.72)'; ctx.lineWidth = 2.2; ctx.stroke(p); ctx.restore();
    ctx.restore();
  }
  function drawPill(ctx, x, y, w, h, label, active = false, color = C.accent, fz = 19) {
    ctx.save();
    squirclePath(ctx, x, y, w, h, 999);
    ctx.fillStyle = active ? color : 'rgba(255,255,255,.92)';
    ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = active ? color : C.line; ctx.stroke();
    ctx.restore();
    api.tex(ctx, label, x + w / 2, y + h * 0.65, { size: fz, weight: 700, align: 'center', color: active ? '#fff' : C.ink });
  }
  function drawSegGroup(ctx, seg, activeIds = null, fz = 19, labels = null) {
    const isOn = id => Array.isArray(activeIds) ? activeIds.includes(id) : activeIds === id;
    const totalW = seg.items.reduce((s, it) => s + it.w, 0);
    ctx.save();
    squirclePath(ctx, seg.x, seg.y, totalW, seg.h, 999);
    ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = C.line; ctx.stroke();
    ctx.restore();
    let cx = seg.x;
    for (let i = 0; i < seg.items.length; i++) {
      const it = seg.items[i];
      const on = isOn(it.id);
      if (i > 0 && !on && !isOn(seg.items[i - 1].id)) {
        ctx.save(); ctx.strokeStyle = 'rgba(239,192,184,.75)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(cx, seg.y + 11); ctx.lineTo(cx, seg.y + seg.h - 11); ctx.stroke();
        ctx.restore();
      }
      if (on) {
        ctx.save();
        squirclePath(ctx, cx + 3, seg.y + 3, it.w - 6, seg.h - 6, 999);
        ctx.fillStyle = it.color || seg.color || C.accent; ctx.fill();
        ctx.restore();
      }
      const txt = labels?.[it.id] ?? it.label;
      api.tex(ctx, txt, cx + it.w / 2, seg.y + seg.h * 0.65, { size: fz, weight: 700, align: 'center', color: on ? '#fff' : C.ink });
      cx += it.w;
    }
  }
  function drawArrow(ctx, x0, y0, x1, y1, color, lw = 4, head = 11) {
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
    if (len < 4) return;
    const ux = dx / len, uy = dy / len, hs = Math.min(head, len * 0.45);
    ctx.save();
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - ux * hs * 0.55, y1 - uy * hs * 0.55); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - ux * hs - uy * hs * 0.52, y1 - uy * hs + ux * hs * 0.52);
    ctx.lineTo(x1 - ux * hs + uy * hs * 0.52, y1 - uy * hs - ux * hs * 0.52);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // ── 物理延迟线与临界阻尼跟手内核 ──
  function followSmooth(u, v, target, dt, kp, maxV) {
    const kv = 4 * kp, n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    for (let k = 0; k < n; k++) {
      const vDes = maxV * Math.tanh((kp * (target - u)) / maxV);
      v += kv * (vDes - v) * h;
      u += v * h;
    }
    return [u, v];
  }
  function sampleHist(hist, st) {
    if (!hist.length || st <= hist[0].st) return 0;
    if (st >= hist[hist.length - 1].st) return hist[hist.length - 1].u;
    let lo = 0, hi = hist.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; hist[m].st <= st ? lo = m : hi = m; }
    const A = hist[lo], B = hist[hi], p = (st - A.st) / (B.st - A.st || 1);
    return A.u + (B.u - A.u) * p;
  }
  function evalImpulse(imp, st) {
    const dt = st - imp.st0;
    if (dt <= 0 || dt >= imp.dur) return 0;
    if (imp.shape === 'half_sin') return imp.amp * Math.sin(Math.PI * (dt / imp.dur));
    if (imp.shape === 'full_sin') return imp.amp * Math.sin(TWO_PI * (dt / imp.dur));
    if (imp.shape === 'exam_big_small') {
      const h = imp.dur * 0.5;
      if (dt < h) return imp.amp * Math.sin(Math.PI * (dt / h));
      return -0.5 * imp.amp * Math.sin(Math.PI * ((dt - h) / h));
    }
    if (imp.shape === 'asym') {
      const tf = imp.dur * 0.28;
      if (dt < tf) return imp.amp * 0.5 * (1 - Math.cos(Math.PI * (dt / tf)));
      return imp.amp * 0.5 * (1 + Math.cos(Math.PI * ((dt - tf) / (imp.dur - tf))));
    }
    return imp.amp * 0.5 * (1 - Math.cos(TWO_PI * (dt / imp.dur)));
  }

  // ════════════════════════════════════════════════════════════════════════
  // 第 1 幕状态（真延迟线双端叠加 + 标准波峰/波谷脉冲与连续简谐波）
  // ════════════════════════════════════════════════════════════════════════
  const s1 = {
    rope: false, ropeT: 0,
    cont: false, lastWave: null, lastWaveT: -9,
    motorL: null, motorR: null,
    pause: false, sliceOn: false, sliceX: 740,
    simT: 0,
  };
  const srcL = { u: 0, v: 0, grab: false, fy: 0, peak: 0 };
  const srcR = { u: 0, v: 0, grab: false, fy: 0, peak: 0 };
  let sliceDrag = { sx0: 0, sy0: 0, moved: false };
  let histL = [], histR = [];
  let impL = [], impR = [];

  function pushS1(T) { ev.push({ t: T, type: 's1', ...s1 }); }
  function applyS1(T) {
    const e = last('s1', T);
    if (e) {
      const { t: _t, type: _tp, simT: _st, ...rest } = e;
      Object.assign(s1, rest);
    } else {
      Object.assign(s1, {
        rope: false, ropeT: 0, cont: false,
        lastWave: null, lastWaveT: -9,
        motorL: null, motorR: null,
        pause: false, sliceOn: false, sliceX: 740,
      });
    }
  }
  function injectS1(T, kind) {
    s1.pause = false;
    const st0 = s1.simT;
    if (kind === 'diff') {
      s1.motorL = null; s1.motorR = null;
      s1.lastWave = 'diff'; s1.lastWaveT = T;
      impL.push({ t: T, st0, amp: 120, dur: 0.88, shape: 'half_sin' });
      impR.push({ t: T, st0, amp: 64,  dur: 0.62, shape: 'half_sin' });
      pushS1(T);
      return;
    }
    const ampL = kind === 'valley' ? -108 : 108;
    const ampR = kind === 'same' ? 108 : -108;
    if (s1.cont) {
      const sameOn = s1.motorL && s1.lastWave === kind;
      if (sameOn) {
        s1.motorL = null; s1.motorR = null; s1.lastWave = null;
      } else {
        s1.motorL = { st0, amp: ampL, T: 1.10 };
        s1.motorR = { st0, amp: ampR, T: 1.10 };
        s1.lastWave = kind; s1.lastWaveT = T;
      }
    } else {
      s1.motorL = null; s1.motorR = null;
      s1.lastWave = kind; s1.lastWaveT = T;
      impL.push({ t: T, st0, amp: ampL, dur: 0.85, shape: 'half_sin' });
      impR.push({ t: T, st0, amp: ampR, dur: 0.85, shape: 'half_sin' });
    }
    pushS1(T);
  }
  function s1WaveAt(x, st) {
    const y1 = sampleHist(histL, st - (x - RX0) / V1);
    const y2 = sampleHist(histR, st - (RX1 - x) / V1);
    return { y1, y2, y: y1 + y2 };
  }

  function renderSuperpose(ctx, T, hint) {
    applyS1(T);
    if (s1.rope) {
      const gRope = sp(T - s1.ropeT, 0.45);
      const xEnd = RX0 + (RX1 - RX0) * Math.min(1, gRope);

      ctx.strokeStyle = 'rgba(94,74,71,.22)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(RX0, RY); ctx.lineTo(xEnd, RY); ctx.stroke();

      const st = s1.simT;
      // 仅当绳上同时存在左右两列波（或打开切片标尺）时显示分波虚线，单列波保持画面纯粹
      let hasL = false, hasR = false;
      for (let i = 0; i <= 40; i++) {
        const w = s1WaveAt(RX0 + (i / 40) * (xEnd - RX0), st);
        if (Math.abs(w.y1) > 1.5) hasL = true;
        if (Math.abs(w.y2) > 1.5) hasR = true;
      }
      if ((hasL && hasR) || s1.sliceOn) {
        const drawComp = (key, col) => {
          ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.setLineDash([10, 7]); ctx.beginPath();
          for (let i = 0; i <= 220; i++) {
            const x = RX0 + (i / 220) * (xEnd - RX0);
            const Y = RY - s1WaveAt(x, st)[key];
            i === 0 ? ctx.moveTo(x, Y) : ctx.lineTo(x, Y);
          }
          ctx.stroke(); ctx.restore();
        };
        drawComp('y1', C.blue);
        drawComp('y2', C.gold);
      }

      const ropePts = [];
      for (let i = 0; i <= 160; i++) {
        const x = RX0 + (i / 160) * (xEnd - RX0);
        ropePts.push([x, RY - s1WaveAt(x, st).y]);
      }
      drawBraidedRope(ctx, ropePts, Math.min(1, gRope * 1.4));

      drawSphere(ctx, RX0, RY - s1WaveAt(RX0, st).y, 20, '#E0485A', '#7A0E1A', Math.min(1, gRope * 2));
      drawSphere(ctx, RX1, RY - s1WaveAt(RX1, st).y, 20, '#F2B84B', '#8A5A12', Math.min(1, gRope * 2));

      // 丙图竖直切片标尺（竖划或点「标尺」呼出；拖动移动，点把手 × 收起）
      if (s1.sliceOn) {
        const sx = s1.sliceX;
        const { y1, y2, y } = s1WaveAt(sx, st);
        const Y1 = RY - y1, Y2 = RY - y2, Ys = RY - y;

        ctx.save();
        ctx.strokeStyle = 'rgba(46,21,25,.42)'; ctx.lineWidth = 2.2; ctx.setLineDash([7, 6]);
        ctx.beginPath(); ctx.moveTo(sx, 152); ctx.lineTo(sx, 726); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = C.ink; squirclePath(ctx, sx - 30, 126, 60, 26, 13); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = `700 15px ${FONT}`; ctx.textAlign = 'center';
        ctx.fillText('⇄  ×', sx, 144);

        ctx.lineWidth = 4;
        ctx.strokeStyle = C.blue;   ctx.beginPath(); ctx.moveTo(sx - 9, RY); ctx.lineTo(sx - 9, Y1); ctx.stroke();
        ctx.strokeStyle = C.gold;   ctx.beginPath(); ctx.moveTo(sx + 9, RY); ctx.lineTo(sx + 9, Y2); ctx.stroke();
        ctx.strokeStyle = C.accent; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(sx, RY); ctx.lineTo(sx, Ys); ctx.stroke();
        ctx.restore();

        drawSphere(ctx, sx, Y1, 8, '#60A5FA', C.blue);
        drawSphere(ctx, sx, Y2, 8, '#FBBF24', C.gold);
        drawSphere(ctx, sx, Ys, 10, '#F43F5E', C.accent);

        const lx = sx > 1060 ? sx - 235 : sx + 22;
        ctx.font = `700 20px ${FONT}`; ctx.textAlign = 'left';
        ctx.fillStyle = C.blue;   ctx.fillText(`y₁ = ${(y1 / 108).toFixed(2)} A`, lx, 204);
        ctx.fillStyle = C.gold;   ctx.fillText(`y₂ = ${(y2 / 108).toFixed(2)} A`, lx, 234);
        ctx.fillStyle = C.accent; ctx.fillText(`y = y₁+y₂ = ${(y / 108).toFixed(2)} A`, lx, 266);
      }

      // 常规独立胶囊按钮
      const activeWave = s1.motorL ? s1.lastWave : (T - s1.lastWaveT < 0.85 ? s1.lastWave : null);
      for (const b of S1_WAVE_BTNS) drawPill(ctx, b.x, b.y, b.w, b.h, b.label, activeWave === b.id, C.accent, 19);
      drawPill(ctx, S1_CONT_BTN.x, S1_CONT_BTN.y, S1_CONT_BTN.w, S1_CONT_BTN.h, s1.cont ? '连续波' : '单波', s1.cont, C.blue, 19);
      drawPill(ctx, S1_PAUSE_BTN.x, S1_PAUSE_BTN.y, S1_PAUSE_BTN.w, S1_PAUSE_BTN.h, s1.pause ? '▶ 继续' : '⏸ 定格', s1.pause, C.gold, 19);
      drawPill(ctx, S1_SLICE_BTN.x, S1_SLICE_BTN.y, S1_SLICE_BTN.w, S1_SLICE_BTN.h, '标尺', s1.sliceOn, C.accent, 19);
    }

    if (hint > 0) drawHint(ctx, T, Math.min(1, hint));
  }

  // ════════════════════════════════════════════════════════════════════════
  // 第 2 幕状态（死结/活结真延迟线实时镜像反射）
  // ════════════════════════════════════════════════════════════════════════
  const bState = {
    rope: false, ropeT: 0,
    view: 'fixed',       // 'fixed' | 'free' | 'dual'
    inspect: 'off',      // 'off' | 'mirror' | 'both'
    lastWave: null,
    pause: false, slow: false,
    simT: 0,
  };
  const bSrc = { u: 0, v: 0, grab: false, fy: 0, peak: 0 };
  let histB = [];
  let impB = [];

  function pushB(T) { ev.push({ t: T, type: 'bnd', ...bState }); }
  function applyB(T) {
    const e = last('bnd', T);
    if (e) {
      const { t: _t, type: _tp, simT: _st, ...rest } = e;
      Object.assign(bState, rest);
    } else {
      Object.assign(bState, {
        rope: false, ropeT: 0, view: 'fixed', inspect: 'off',
        lastWave: null, pause: false, slow: false,
      });
    }
  }
  function injectAsymB(T) {
    bState.pause = false; bState.lastWave = 'asym';
    impB.push({ t: T, st0: bState.simT, amp: 96, dur: 1.05, shape: 'asym' });
    pushB(T);
  }
  function injectExamB(T) {
    bState.pause = false; bState.lastWave = 'exam';
    impB.push({ t: T, st0: bState.simT, amp: 96, dur: 1.24, shape: 'exam_big_small' });
    pushB(T);
  }
  function bWaveAt(x, st, mode) {
    const yIn = sampleHist(histB, st - (x - BX0) / V2);
    const tauMir = ((XWALL - BX0) + (XWALL - x)) / V2;
    const rawMir = sampleHist(histB, st - tauMir);
    const yMir = mode === 'fixed' ? -rawMir : rawMir;
    return { yIn, yMir, yReal: yIn + yMir };
  }

  function drawBoundaryTrack(ctx, yc, mode, st, grow) {
    const xEnd = BX0 + (XWALL - BX0) * Math.min(1, grow);
    const showMirror = bState.inspect === 'mirror' || bState.inspect === 'both';
    const showForce  = bState.inspect === 'both';

    if (showMirror) {
      const topPad = mode === 'free' ? 216 : 124;
      const botPad = mode === 'fixed' ? 116 : 70;
      ctx.save();
      ctx.fillStyle = 'rgba(151,129,124,.08)';
      ctx.fillRect(XWALL, yc - topPad, BMIR_R - XWALL, topPad + botPad);
      ctx.strokeStyle = 'rgba(94,74,71,.22)'; ctx.lineWidth = 1.8; ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(XWALL, yc); ctx.lineTo(BMIR_R, yc); ctx.stroke();
      ctx.restore();
      api.tex(ctx, '墙后镜像区', BMIR_R - 12, yc - topPad + 28, { size: 17, weight: 600, align: 'right', color: C.ink3 });
    }

    ctx.strokeStyle = 'rgba(94,74,71,.22)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(BX0, yc); ctx.lineTo(xEnd, yc); ctx.stroke();

    if (mode === 'free') {
      const y2A = yc - 2 * 96;
      ctx.save();
      ctx.strokeStyle = 'rgba(37,99,235,.26)'; ctx.lineWidth = 1.6; ctx.setLineDash([5, 6]);
      ctx.beginPath(); ctx.moveTo(XWALL - 95, y2A); ctx.lineTo(XWALL + 14, y2A); ctx.stroke();
      ctx.restore();
      api.tex(ctx, L`$2A$`, XWALL - 102, y2A + 7, { size: 18, weight: 700, align: 'right', color: C.blue });
    }

    if (showMirror && grow > 0.85) {
      const drawSeg = (xA, xB, key, col) => {
        ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.beginPath();
        for (let i = 0; i <= 160; i++) {
          const x = xA + (i / 160) * (xB - xA);
          const Y = yc - bWaveAt(x, st, mode)[key];
          i === 0 ? ctx.moveTo(x, Y) : ctx.lineTo(x, Y);
        }
        ctx.stroke(); ctx.restore();
      };
      drawSeg(BX0, BMIR_R, 'yIn',  C.blue);
      drawSeg(BX0, BMIR_R, 'yMir', C.gold);
    }

    const pts = [];
    for (let i = 0; i <= 130; i++) {
      const x = BX0 + (i / 130) * (xEnd - BX0);
      pts.push([x, yc - bWaveAt(x, st, mode).yReal]);
    }
    drawBraidedRope(ctx, pts, Math.min(1, grow * 1.4));

    drawSphere(ctx, BX0, yc - bWaveAt(BX0, st, mode).yReal, 20, '#E0485A', '#7A0E1A', Math.min(1, grow * 2));

    if (grow > 0.72) {
      if (mode === 'fixed') {
        ctx.save();
        ctx.fillStyle = 'rgba(140,42,44,.14)'; ctx.fillRect(XWALL, yc - 96, 26, 148);
        ctx.strokeStyle = C.ink; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(XWALL, yc - 96); ctx.lineTo(XWALL, yc + 52); ctx.stroke();
        for (let yy = yc - 88; yy < yc + 48; yy += 18) {
          ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(XWALL, yy); ctx.lineTo(XWALL + 18, yy - 12); ctx.stroke();
        }
        drawSphere(ctx, XWALL, yc, 9, '#4E3A33', '#120809');
        ctx.restore();
        api.tex(ctx, '死结（固定端）', BX0 + 34, yc - 122, { size: 22, weight: 800, color: C.ink });
      } else {
        const yEnd = yc - bWaveAt(XWALL, st, 'free').yReal;
        ctx.save();
        ctx.strokeStyle = C.ink2; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(XWALL, yc - 214); ctx.lineTo(XWALL, yc + 54); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.strokeStyle = C.blue; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(XWALL, yEnd, 11, 0, TWO_PI); ctx.fill(); ctx.stroke();
        ctx.restore();
        api.tex(ctx, '活结（自由端）', BX0 + 34, yc - 122, { size: 22, weight: 800, color: C.blue });
      }
    }

    if (showForce && grow > 0.85) {
      if (mode === 'fixed') {
        const yNear = bWaveAt(XWALL - 10, st, 'fixed').yReal;
        const slope = (0 - yNear) / 10;
        if (Math.abs(slope) > 0.16) {
          const mag = Math.min(76, Math.max(36, Math.abs(slope) * 18));
          const upWall = slope < 0 ? mag : -mag;
          drawArrow(ctx, XWALL + 8, yc, XWALL + 8, yc - upWall, C.blue, 4, 10);
          drawArrow(ctx, XWALL - 14, yc, XWALL - 14, yc + upWall, C.accent, 4, 10);
          api.tex(ctx, L`$F_{\text{绳}\to\text{墙}}$`, XWALL + 22, yc - upWall * 0.75, { size: 17, weight: 700, color: C.blue });
          api.tex(ctx, L`$F_{\text{墙}\to\text{绳}}$`, XWALL - 24, yc + upWall * 0.85, { size: 17, weight: 700, align: 'right', color: C.accent });
        }
      } else {
        const yEnd = yc - bWaveAt(XWALL, st, 'free').yReal;
        api.tex(ctx, '无竖直阻力', XWALL + 20, yEnd + 34, { size: 18, weight: 700, color: C.green });
      }
    }
  }

  function renderBoundary(ctx, T, hint) {
    applyB(T);
    if (bState.rope) {
      const grow = sp(T - bState.ropeT, 0.45);
      const st = bState.simT;
      if (bState.view === 'dual') {
        drawBoundaryTrack(ctx, Y_FIXED, 'fixed', st, grow);
        drawBoundaryTrack(ctx, Y_FREE,  'free',  st, grow);
      } else {
        drawBoundaryTrack(ctx, Y_SINGLE, bState.view, st, grow);
      }

      // 精简 5 组底部控件
      drawSegGroup(ctx, B_WAVE_SEG, bState.lastWave, 18.5);
      const viewMap = { fixed: ['死结 ↻', C.ink], free: ['活结 ↻', C.blue], dual: ['双轨 ↻', C.accent] };
      const [vLbl, vCol] = viewMap[bState.view];
      drawPill(ctx, B_VIEW_BTN.x, B_VIEW_BTN.y, B_VIEW_BTN.w, B_VIEW_BTN.h, vLbl, true, vCol, 18.5);
      drawPill(ctx, B_PAUSE_BTN.x, B_PAUSE_BTN.y, B_PAUSE_BTN.w, B_PAUSE_BTN.h, bState.pause ? '▶ 继续' : '⏸ 定格', bState.pause, C.gold, 18.5);
      drawPill(ctx, B_SLOW_BTN.x, B_SLOW_BTN.y, B_SLOW_BTN.w, B_SLOW_BTN.h, '0.4× 慢放', bState.slow, C.ink2, 18.5);
      const inspMap = { off: ['透视：关', false, C.ink2], mirror: ['镜像虚波', true, C.blue], both: ['镜像 + 受力', true, C.green] };
      const [iLbl, iOn, iCol] = inspMap[bState.inspect];
      drawPill(ctx, B_INSP_BTN.x, B_INSP_BTN.y, B_INSP_BTN.w, B_INSP_BTN.h, iLbl, iOn, iCol, 18.5);
    }

    if (hint > 0) drawHint(ctx, T, Math.min(1, hint));
  }

  // ════════════════════════════════════════════════════════════════════════
  // 极简入场方向提示（仅空白画布画绳时出现；进入演示台后零红圈干扰）
  // ════════════════════════════════════════════════════════════════════════
  function drawHint(ctx, T, k) {
    const id = api.stepId;
    if (id !== 's1_rope' && id !== 'b_rope') return;
    const x0 = id === 's1_rope' ? RX0 : BX0;
    const x1 = id === 's1_rope' ? RX1 : XWALL;
    const y  = id === 's1_rope' ? RY  : Y_SINGLE;
    const pulse = 0.5 + 0.5 * Math.sin(T * 4);
    ctx.save();
    // 起点圆环 + 实心红点
    ctx.strokeStyle = `rgba(184,29,44,${0.36 * k * (0.45 + 0.55 * pulse)})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(x0, y, 16 + 7 * pulse, 0, TWO_PI); ctx.stroke();
    ctx.fillStyle = `rgba(184,29,44,${0.72 * k})`;
    ctx.beginPath(); ctx.arc(x0, y, 8, 0, TWO_PI); ctx.fill();
    // 游动虚线轨迹
    ctx.strokeStyle = `rgba(184,29,44,${0.30 * k})`;
    ctx.lineWidth = 4.5; ctx.setLineDash([12, 12]); ctx.lineDashOffset = -T * 48;
    ctx.beginPath(); ctx.moveTo(x0 + 18, y); ctx.lineTo(x1 - 18, y); ctx.stroke();
    ctx.setLineDash([]);
    // 终点实心箭头
    ctx.fillStyle = `rgba(184,29,44,${0.55 * k})`;
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x1 - 20, y - 10);
    ctx.lineTo(x1 - 20, y + 10);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // ════════════════════════════════════════════════════════════════════════
  // 物理步进、手势交互与历史截断
  // ════════════════════════════════════════════════════════════════════════
  function driveSource(src, m, imps, st, dt, T) {
    if (src.grab) {
      [src.u, src.v] = followSmooth(src.u, src.v, src.fy, dt, 10, 520);
      src.peak = Math.max(src.peak, Math.abs(src.u));
      return;
    }
    if (m) {
      const env = Math.min(1, sp(st - m.st0, 0.25));
      src.u = env * m.amp * Math.sin(TWO_PI * ((st - m.st0) / m.T));
      src.v = 0;
      return;
    }
    let impSum = 0;
    for (const imp of imps) if (imp.t <= T) impSum += evalImpulse(imp, st);
    if (Math.abs(impSum) > 0.01) {
      src.u = impSum; src.v = 0;
    } else {
      [src.u, src.v] = followSmooth(src.u, src.v, 0, dt, 7, 520);
    }
  }

  function sim(dt, T) {
    if (part === 'superpose') {
      if (!s1.rope || s1.pause) return;
      s1.simT += dt;
      const st = s1.simT;
      driveSource(srcL, s1.motorL, impL, st, dt, T);
      driveSource(srcR, s1.motorR, impR, st, dt, T);
      histL.push({ T, st, u: srcL.u });
      histR.push({ T, st, u: srcR.u });
      while (histL.length > 2 && histL[1].st < st - 14) histL.shift();
      while (histR.length > 2 && histR[1].st < st - 14) histR.shift();
      return;
    }

    if (!bState.rope || bState.pause) return;
    const rate = bState.slow ? 0.4 : 1.0;
    bState.simT += dt * rate;
    const st = bState.simT;
    driveSource(bSrc, null, impB, st, dt, T);
    histB.push({ T, st, u: bSrc.u });
    while (histB.length > 2 && histB[1].st < st - 18) histB.shift();
  }

  function hit(x, y, T) {
    if (part === 'superpose') {
      applyS1(T);
      if (!s1.rope) return null;
      if (Math.abs(x - RX0) < 88 && Math.abs(y - RY) < 210) return 'srcL';
      if (Math.abs(x - RX1) < 88 && Math.abs(y - RY) < 210) return 'srcR';
      if (s1.sliceOn && Math.abs(x - s1.sliceX) < 38 && y >= 116 && y <= 730) return 'slice';
      return null;
    }
    applyB(T);
    if (!bState.rope) return null;
    const ys = bState.view === 'dual' ? [Y_FIXED, Y_FREE] : [Y_SINGLE];
    for (const yc of ys) {
      if (Math.abs(x - BX0) < 88 && Math.abs(y - yc) < 175) return `bSrc:${yc}`;
    }
    return null;
  }

  function grab(h, x, y, T) {
    if (h === 'srcL') {
      s1.motorL = null; pushS1(T);
      srcL.grab = true; srcL.peak = 0; srcL.fy = Math.max(-AMP_MAX1, Math.min(AMP_MAX1, RY - y));
    } else if (h === 'srcR') {
      s1.motorR = null; pushS1(T);
      srcR.grab = true; srcR.peak = 0; srcR.fy = Math.max(-AMP_MAX1, Math.min(AMP_MAX1, RY - y));
    } else if (h === 'slice') {
      sliceDrag = { sx0: x, sy0: y, moved: false };
    } else if (h && h.startsWith('bSrc:')) {
      const yc = parseFloat(h.slice(5));
      bSrc.grab = true; bSrc.peak = 0;
      bSrc.fy = Math.max(-AMP_MAX2, Math.min(AMP_MAX2, yc - y));
    } else {
      drag(h, x, y, T);
    }
  }
  function drag(h, x, y, T) {
    if (h === 'srcL') srcL.fy = Math.max(-AMP_MAX1, Math.min(AMP_MAX1, RY - y));
    else if (h === 'srcR') srcR.fy = Math.max(-AMP_MAX1, Math.min(AMP_MAX1, RY - y));
    else if (h && h.startsWith('bSrc:')) {
      const yc = parseFloat(h.slice(5));
      bSrc.fy = Math.max(-AMP_MAX2, Math.min(AMP_MAX2, yc - y));
    } else if (h === 'slice') {
      if (Math.abs(x - sliceDrag.sx0) > 8) sliceDrag.moved = true;
      s1.sliceX = Math.max(RX0 + 30, Math.min(RX1 - 30, Math.round(x)));
      pushS1(T);
    }
  }
  function release(h, T) {
    if (h === 'srcL') {
      srcL.grab = false;
    } else if (h === 'srcR') {
      srcR.grab = false;
    } else if (h === 'slice') {
      // 轻点顶部把手 × 收起标尺
      if (!sliceDrag.moved && Math.abs(sliceDrag.sy0 - 139) < 30) {
        s1.sliceOn = false; pushS1(T);
      }
    } else if (h && h.startsWith('bSrc:')) {
      bSrc.grab = false;
    }
  }

  function tap(x, y, T) {
    if (part === 'superpose') {
      applyS1(T);
      if (!s1.rope) return;
      for (const b of S1_WAVE_BTNS) {
        if (hitRect(x, y, b)) { injectS1(T, b.id); return; }
      }
      if (hitRect(x, y, S1_CONT_BTN)) {
        s1.cont = !s1.cont;
        if (!s1.cont) { s1.motorL = null; s1.motorR = null; }
        pushS1(T);
        return;
      }
      if (hitRect(x, y, S1_PAUSE_BTN)) { s1.pause = !s1.pause; pushS1(T); return; }
      if (hitRect(x, y, S1_SLICE_BTN)) { s1.sliceOn = !s1.sliceOn; pushS1(T); return; }
      return;
    }

    applyB(T);
    if (!bState.rope) return;
    const ycNow = bState.view === 'dual' ? Y_FIXED : Y_SINGLE;
    if (Math.hypot(x - XWALL, y - ycNow) < 48) {
      bState.view = bState.view === 'fixed' ? 'free' : bState.view === 'free' ? 'dual' : 'fixed';
      pushB(T);
      return;
    }
    const bwid = segHit(x, y, B_WAVE_SEG);
    if (bwid) {
      if (bwid === 'asym') injectAsymB(T);
      else injectExamB(T);
      return;
    }
    if (hitRect(x, y, B_VIEW_BTN)) {
      bState.view = bState.view === 'fixed' ? 'free' : bState.view === 'free' ? 'dual' : 'fixed';
      pushB(T);
      return;
    }
    if (hitRect(x, y, B_PAUSE_BTN)) { bState.pause = !bState.pause; pushB(T); return; }
    if (hitRect(x, y, B_SLOW_BTN))  { bState.slow = !bState.slow; pushB(T); return; }
    if (hitRect(x, y, B_INSP_BTN)) {
      bState.inspect = bState.inspect === 'off' ? 'mirror' : bState.inspect === 'mirror' ? 'both' : 'off';
      pushB(T);
    }
  }

  function stroke(path, T) {
    const [x0, y0] = path[0], [x1, y1] = path[path.length - 1];
    const dx = x1 - x0, dy = y1 - y0;
    if (part === 'superpose') {
      applyS1(T);
      if (!s1.rope && Math.abs(dx) > 220 && Math.abs(dy) < 180) {
        s1.rope = true; s1.ropeT = T; pushS1(T); api.done('s1_rope'); return;
      }
      // 演示台随时支持在绳上竖划呼出/移动切片标尺
      if (s1.rope && Math.abs(dy) > 95 && Math.abs(dx) < 160) {
        s1.sliceOn = true;
        s1.sliceX = Math.max(RX0 + 40, Math.min(RX1 - 40, Math.round((x0 + x1) / 2)));
        pushS1(T);
      }
      return;
    }
    applyB(T);
    if (!bState.rope && Math.abs(dx) > 200 && Math.abs(dy) < 180) {
      bState.rope = true; bState.ropeT = T; pushB(T); api.done('b_rope');
    }
  }

  // ── 翻页笔代做 ──
  const path = (pts, dur) => {
    const n = Math.max(10, Math.round(dur * 60));
    const out = [{ at: 0, type: 'down', x: pts(0)[0], y: pts(0)[1] }];
    for (let k = 1; k <= n; k++) {
      const [x, y] = pts(k / n);
      out.push({ at: dur * (k / n), type: 'move', x, y });
    }
    const [xe, ye] = pts(1);
    out.push({ at: dur + 0.02, type: 'up', x: xe, y: ye });
    return out;
  };
  const Wr = (id, write) => ({ id, kind: 'write', write, hint: '点右侧板书区（或按 →）写下这一条' });

  const actsSuperpose = [{
    name: '模块一：波的叠加原理',
    progressiveNotes: true,
    blankNotesUntilWrite: true,
    steps: [
      { id: 's1_rope', hint: '横划一笔画出水平绳（或按 →）', auto: () => path(q => [RX0 + (RX1 - RX0) * q, RY], 0.45) },
      Wr('sp_n1', L`独立传播：几列波相遇后彼此穿过，保持各自的运动特征——各自波长 $\lambda$、频率 $f$、波速 $v$、振幅 $A$、波形及传播方向均不变，互不干扰`),
      Wr('sp_n2', L`叠加普遍性：任意多列同性质波（绳波、水波、声波、光波）在同介质相遇均可叠加，不要求同频；但一般叠加图样不稳定`),
      Wr('sp_n3', L`矢量叠加：重叠区内质点同时参与几列波的振动，合位移 $\vec{y}=\vec{y}_1+\vec{y}_2$；质点速度 $\vec{v}=\vec{v}_1+\vec{v}_2$、加速度 $\vec{a}=\vec{a}_1+\vec{a}_2$ 同样满足矢量叠加`),
      Wr('sp_n4', L`加强与减弱：波峰+波峰（$A_1+A_2$）、波谷+波谷（$-(A_1+A_2)$）均使振动加强；波峰+波谷（$|A_1-A_2|$）使振动减弱`),
      Wr('sp_n5', L`易错①（谷谷与加强点）：谷+谷合位移为负仅表方向向下，仍属加强；加强指振幅最大，质点仍在平衡位置两侧振动，并非始终停在最大位移处`),
      Wr('sp_n6', L`易错②（抵消瞬间与能量）：等大反相波完全抵消、绳拉直（$y=0$）瞬间，势能为 $0$，但质点仍有振动速度，能量并未消失`),
      Wr('sp_n7', L`解题三步法（波形平移）：①算 $\Delta x=v\Delta t$（同介质两波 $v$ 同）→ ②各自独立平移画虚线（有限长波后方平直）→ ③竖直切片求 $y_1+y_2$，用同侧法分别判 $v_1、v_2$ 再合成`),
    ],
  }];

  const actsBoundary = [{
    name: '模块二：绳端反射 · 死结与活结',
    progressiveNotes: true,
    blankNotesUntilWrite: true,
    steps: [
      { id: 'b_rope', hint: '横划一笔画出绳子与右端死结（或按 →）', auto: () => path(q => [BX0 + (XWALL - BX0) * q, Y_SINGLE], 0.45) },
      Wr('bd_n1', L`死结（固定端）：边界 $y_{\text{端}}\equiv 0$；反射波上下倒立（反相，相位突变 $\pi$ / 半波损失）+ 左右翻转（波头在前）`),
      Wr('bd_n2', L`活结（自由端）：套光滑竖杆可自由滑动（端点切线水平）；撞击瞬间端点冲至 $2A$；反射波上下正立（同相，无相位突变）+ 左右翻转（波头在前）`),
      Wr('bd_n3', L`镜像虚波叠加法：实绳波形 = 入射波 + 墙后镜像虚波的实时叠加（死结叠反相倒置虚波，活结叠同相正立虚波）`),
      Wr('bd_n4', L`受力直觉（牛三）：死结处绳拉墙向上→墙向下扯绳甩出倒立波；活结轻环无竖直束缚→冲过头达 $2A$ 回落送出正立波`),
      Wr('bd_n5', L`不变量与易错：同介质反射前后 $v、f、\lambda$ 与波形大小均不变；无论死结活结，先撞墙的波头反射后仍在最前`),
    ],
  }];

  return {
    acts: part === 'superpose' ? actsSuperpose : actsBoundary,
    mount() {},
    attach(a) { api = a; },
    sim,
    render(ctx, T, { hint } = {}) {
      if (part === 'superpose') renderSuperpose(ctx, T, hint ?? 0);
      else renderBoundary(ctx, T, hint ?? 0);
    },
    hit,
    grab,
    drag,
    release,
    tap,
    stroke,
    hideLayer() {},
    truncate(t) {
      ev = ev.filter(e => e.t <= t);
      if (part === 'superpose') {
        applyS1(t);
        histL = histL.filter(h => h.T <= t);
        histR = histR.filter(h => h.T <= t);
        impL = impL.filter(im => im.t <= t);
        impR = impR.filter(im => im.t <= t);
        if (!histL.length) { s1.simT = 0; srcL.u = srcL.v = 0; srcR.u = srcR.v = 0; }
        else { s1.simT = histL[histL.length - 1].st; srcL.u = histL[histL.length - 1].u; srcR.u = histR[histR.length - 1]?.u ?? 0; }
      } else {
        applyB(t);
        histB = histB.filter(h => h.T <= t);
        impB = impB.filter(im => im.t <= t);
        if (!histB.length) { bState.simT = 0; bSrc.u = bSrc.v = 0; }
        else { bState.simT = histB[histB.length - 1].st; bSrc.u = histB[histB.length - 1].u; }
      }
    },
  };
}
