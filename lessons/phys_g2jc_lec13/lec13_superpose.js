// 第 13 讲 · 模块一（波的叠加原理）& 模块二（绳端反射：死结与活结）
// 严格遵循 DESIGN.md：
//   1. 进幕直接呈现完整编织绳与两端波源球，无前置手势引入锁；
//   2. 演示台操作与右侧渐进板书完全解耦；
//   3. 双轨物理操作：手抓波源球自由抖 + 底部精简控件。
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

// 第 1 幕：按功效靠颜色与位置分三组（左：一次性发波 ｜ 中：单波/连续波 ｜ 右：定格/标尺，x: 148..1332）
const RX0 = 148, RX1 = 1332, RY = 468, V1 = 360, AMP_MAX1 = 138;
const S1_WAVE_BTNS = [
  { id: 'diff',   label: '一大一小', x: 148, y: 916, w: 118, h: 50 },
  { id: 'same',   label: '峰+峰',    x: 278, y: 916, w: 100, h: 50 },
  { id: 'valley', label: '谷+谷',    x: 390, y: 916, w: 100, h: 50 },
  { id: 'opp',    label: '峰+谷',    x: 502, y: 916, w: 100, h: 50 },
];
const S1_MODE_SEG = {
  x: 656, y: 916, h: 50,
  items: [
    { id: 'single', label: '单波',   w: 88,  color: '#3B5270' },
    { id: 'cont',   label: '连续波', w: 102, color: C.blue },
  ],
};
const S1_PAUSE_BTN = { id: 'pause', x: 1094, y: 916, w: 120, h: 50 };
const S1_SLICE_BTN = { id: 'slice', x: 1228, y: 916, w: 104, h: 50 };

// 第 2 幕：按功效靠颜色与位置分三组（左：一次性发波 ｜ 中：死结/活结/双轨 ｜ 右：定格/慢放/透视，x: 148..1332）
const BX0 = 148, XWALL = 930, BMIR_R = 1348, V2 = 340, AMP_MAX2 = 98;
const Y_SINGLE = 468, Y_FIXED = 290, Y_FREE = 670;
const B_WAVE_BTNS = [
  { id: 'asym', label: '非对称波',       x: 148, y: 916, w: 126, h: 50 },
  { id: 'exam', label: '考察(大峰小谷)', x: 286, y: 916, w: 176, h: 50 },
];
const B_VIEW_SEG = {
  x: 516, y: 916, h: 50,
  items: [
    { id: 'fixed', label: '死结', w: 82, color: '#3B5270' },
    { id: 'free',  label: '活结', w: 82, color: C.blue },
    { id: 'dual',  label: '双轨', w: 82, color: C.accent },
  ],
};
const B_PAUSE_BTN = { id: 'pause',   x: 902,  y: 916, w: 120, h: 50 };
const B_SLOW_BTN  = { id: 'slow',    x: 1034, y: 916, w: 124, h: 50 };
const B_INSP_BTN  = { id: 'inspect', x: 1170, y: 916, w: 162, h: 50 };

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
  function drawBtnLabel(ctx, text, cx, cy, fz, color) {
    ctx.save();
    ctx.font = `700 ${fz}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const m = ctx.measureText(text);
    const by = (m.actualBoundingBoxAscent !== undefined && m.actualBoundingBoxDescent !== undefined)
      ? cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
      : cy + fz * 0.35;
    ctx.fillText(text, cx, by);
    ctx.restore();
  }
  // ① 一次性发波胶囊：浅暖红底 + 柔红边，点按触发瞬间实心红回弹
  function drawActionBtn(ctx, x, y, w, h, label, active = false, color = C.accent, fz = 18.5) {
    ctx.save();
    squirclePath(ctx, x, y, w, h, 999);
    ctx.fillStyle = active ? color : '#FCECE7';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = active ? color : '#E4A39A';
    ctx.stroke();
    ctx.restore();
    drawBtnLabel(ctx, label, x + w / 2, y + h / 2, fz, active ? '#fff' : C.deep);
  }
  // ② 多状态模式分段条：清冷蓝灰槽底，选中项实心高亮
  function drawSegGroup(ctx, seg, activeIds = null, fz = 18.5, labels = null) {
    const isOn = id => Array.isArray(activeIds) ? activeIds.includes(id) : activeIds === id;
    const totalW = seg.items.reduce((s, it) => s + it.w, 0);
    ctx.save();
    squirclePath(ctx, seg.x, seg.y, totalW, seg.h, 999);
    ctx.fillStyle = '#EAF0F7'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#C5D4E8'; ctx.stroke();
    ctx.restore();
    let cx = seg.x;
    for (let i = 0; i < seg.items.length; i++) {
      const it = seg.items[i];
      const on = isOn(it.id);
      if (on) {
        ctx.save();
        squirclePath(ctx, cx + 3.5, seg.y + 3.5, it.w - 7, seg.h - 7, 999);
        ctx.fillStyle = it.color || seg.color || C.blue; ctx.fill();
        ctx.restore();
      }
      const txt = labels?.[it.id] ?? it.label;
      drawBtnLabel(ctx, txt, cx + it.w / 2, seg.y + seg.h / 2, fz, on ? '#fff' : '#3B5270');
      cx += it.w;
    }
  }
  // ③ 播放 / 观测辅助开关胶囊：纯洁白底 + 中性灰边，开启时亮语义色
  function drawTogglePill(ctx, x, y, w, h, label, active = false, color = C.gold, fz = 18.5) {
    ctx.save();
    squirclePath(ctx, x, y, w, h, 999);
    ctx.fillStyle = active ? color : 'rgba(255,255,255,.92)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = active ? color : '#CEC5C0';
    ctx.stroke();
    ctx.restore();
    drawBtnLabel(ctx, label, x + w / 2, y + h / 2, fz, active ? '#fff' : C.ink2);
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
        cont: false,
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

  function renderSuperpose(ctx, T) {
    applyS1(T);
    const xEnd = RX1;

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
    drawBraidedRope(ctx, ropePts, 1);

    drawSphere(ctx, RX0, RY - s1WaveAt(RX0, st).y, 20, '#E0485A', '#7A0E1A', 1);
    drawSphere(ctx, RX1, RY - s1WaveAt(RX1, st).y, 20, '#F2B84B', '#8A5A12', 1);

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

    // 按功效分三组：左暖红发波 ｜ 中蓝灰模式分段条 ｜ 右中性开关
    const activeWave = s1.motorL ? s1.lastWave : (T - s1.lastWaveT < 0.55 ? s1.lastWave : null);
    for (const b of S1_WAVE_BTNS) drawActionBtn(ctx, b.x, b.y, b.w, b.h, b.label, activeWave === b.id, C.accent, 18.5);
    drawSegGroup(ctx, S1_MODE_SEG, s1.cont ? 'cont' : 'single', 18.5);
    drawTogglePill(ctx, S1_PAUSE_BTN.x, S1_PAUSE_BTN.y, S1_PAUSE_BTN.w, S1_PAUSE_BTN.h, s1.pause ? '▶ 继续' : '⏸ 定格', s1.pause, C.gold, 18.5);
    drawTogglePill(ctx, S1_SLICE_BTN.x, S1_SLICE_BTN.y, S1_SLICE_BTN.w, S1_SLICE_BTN.h, '标尺', s1.sliceOn, C.green, 18.5);
  }

  // ════════════════════════════════════════════════════════════════════════
  // 第 2 幕状态（死结/活结真延迟线实时镜像反射）
  // ════════════════════════════════════════════════════════════════════════
  const bState = {
    view: 'fixed',       // 'fixed' | 'free' | 'dual'
    inspect: 'off',      // 'off' | 'mirror' | 'both'
    lastWave: null, lastWaveT: -9,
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
        view: 'fixed', inspect: 'off',
        lastWave: null, lastWaveT: -9, pause: false, slow: false,
      });
    }
  }
  function injectAsymB(T) {
    bState.pause = false; bState.lastWave = 'asym'; bState.lastWaveT = T;
    impB.push({ t: T, st0: bState.simT, amp: 96, dur: 1.05, shape: 'asym' });
    pushB(T);
  }
  function injectExamB(T) {
    bState.pause = false; bState.lastWave = 'exam'; bState.lastWaveT = T;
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

  function renderBoundary(ctx, T) {
    applyB(T);
    const st = bState.simT;
    if (bState.view === 'dual') {
      drawBoundaryTrack(ctx, Y_FIXED, 'fixed', st, 1);
      drawBoundaryTrack(ctx, Y_FREE,  'free',  st, 1);
    } else {
      drawBoundaryTrack(ctx, Y_SINGLE, bState.view, st, 1);
    }

    // 按功效分三组：左暖红发波 ｜ 中蓝灰模式分段条 ｜ 右中性开关
    const activeBWave = T - bState.lastWaveT < 0.55 ? bState.lastWave : null;
    for (const b of B_WAVE_BTNS) drawActionBtn(ctx, b.x, b.y, b.w, b.h, b.label, activeBWave === b.id, C.accent, 18.5);
    drawSegGroup(ctx, B_VIEW_SEG, bState.view, 18.5);
    drawTogglePill(ctx, B_PAUSE_BTN.x, B_PAUSE_BTN.y, B_PAUSE_BTN.w, B_PAUSE_BTN.h, bState.pause ? '▶ 继续' : '⏸ 定格', bState.pause, C.gold, 18.5);
    drawTogglePill(ctx, B_SLOW_BTN.x, B_SLOW_BTN.y, B_SLOW_BTN.w, B_SLOW_BTN.h, '0.4× 慢放', bState.slow, C.ink2, 18.5);
    const inspMap = { off: ['透视：关', false, C.ink2], mirror: ['镜像虚波', true, C.blue], both: ['镜像 + 受力', true, C.green] };
    const [iLbl, iOn, iCol] = inspMap[bState.inspect];
    drawTogglePill(ctx, B_INSP_BTN.x, B_INSP_BTN.y, B_INSP_BTN.w, B_INSP_BTN.h, iLbl, iOn, iCol, 18.5);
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
      if (s1.pause) return;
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

    if (bState.pause) return;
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
      if (Math.abs(x - RX0) < 88 && Math.abs(y - RY) < 210) return 'srcL';
      if (Math.abs(x - RX1) < 88 && Math.abs(y - RY) < 210) return 'srcR';
      if (s1.sliceOn && Math.abs(x - s1.sliceX) < 38 && y >= 116 && y <= 730) return 'slice';
      return null;
    }
    applyB(T);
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
      for (const b of S1_WAVE_BTNS) {
        if (hitRect(x, y, b)) { injectS1(T, b.id); return; }
      }
      const modeId = segHit(x, y, S1_MODE_SEG);
      if (modeId) {
        const nextCont = modeId === 'cont';
        if (s1.cont !== nextCont) {
          s1.cont = nextCont;
          if (!s1.cont) { s1.motorL = null; s1.motorR = null; }
          pushS1(T);
        }
        return;
      }
      if (hitRect(x, y, S1_PAUSE_BTN)) { s1.pause = !s1.pause; pushS1(T); return; }
      if (hitRect(x, y, S1_SLICE_BTN)) { s1.sliceOn = !s1.sliceOn; pushS1(T); return; }
      return;
    }

    applyB(T);
    const ycNow = bState.view === 'dual' ? Y_FIXED : Y_SINGLE;
    if (Math.hypot(x - XWALL, y - ycNow) < 48) {
      bState.view = bState.view === 'fixed' ? 'free' : bState.view === 'free' ? 'dual' : 'fixed';
      pushB(T);
      return;
    }
    for (const b of B_WAVE_BTNS) {
      if (hitRect(x, y, b)) {
        if (b.id === 'asym') injectAsymB(T);
        else injectExamB(T);
        return;
      }
    }
    const viewId = segHit(x, y, B_VIEW_SEG);
    if (viewId) {
      if (bState.view !== viewId) { bState.view = viewId; pushB(T); }
      return;
    }
    if (hitRect(x, y, B_PAUSE_BTN)) { bState.pause = !bState.pause; pushB(T); return; }
    if (hitRect(x, y, B_SLOW_BTN))  { bState.slow = !bState.slow; pushB(T); return; }
    if (hitRect(x, y, B_INSP_BTN)) {
      bState.inspect = bState.inspect === 'off' ? 'mirror' : bState.inspect === 'mirror' ? 'both' : 'off';
      pushB(T);
    }
  }

  function stroke(pathPts, T) {
    if (part !== 'superpose') return;
    applyS1(T);
    const [x0, y0] = pathPts[0], [x1, y1] = pathPts[pathPts.length - 1];
    const dx = x1 - x0, dy = y1 - y0;
    // 演示台随时支持在绳上竖划呼出/移动切片标尺
    if (Math.abs(dy) > 95 && Math.abs(dx) < 160) {
      s1.sliceOn = true;
      s1.sliceX = Math.max(RX0 + 40, Math.min(RX1 - 40, Math.round((x0 + x1) / 2)));
      pushS1(T);
    }
  }

  const Wr = (id, write) => ({ id, kind: 'write', write, hint: '点右侧板书区（或按 →）写下这一条' });

  const actsSuperpose = [{
    name: '模块一：波的叠加原理',
    steps: [
      Wr('sp_n1', L`独立传播：相遇后彼此穿过**互不干扰**，各自 $\lambda、f、v、A$ 与波形**均不变**`),
      Wr('sp_n2', L`矢量叠加：重叠区合位移 **$\vec{y}=\vec{y}_1+\vec{y}_2$**（$\vec{v}、\vec{a}$ 同样矢量相加）`),
      Wr('sp_n3', L`强弱判定：**峰+峰 / 谷+谷**均加强（$A_1+A_2$）；**峰+谷**减弱（$|A_1-A_2|$）`),
      Wr('sp_n4', L`两大易错：加强指**振幅最大**（非恒在波峰）；抵消拉直瞬间 $y=0$ 但**速度不为零**`),
      Wr('sp_n5', L`解题三步：算 **$\Delta x=v\Delta t$** → 各自平移画虚线 → 竖直切片相加`),
    ],
  }];

  const actsBoundary = [{
    name: '模块二：绳端反射 · 死结与活结',
    steps: [
      Wr('bd_n1', L`死结（固定端）：$y_{\text{端}}\equiv 0$，反射波**上下倒立（反相）** + 左右翻转`),
      Wr('bd_n2', L`活结（自由端）：端点冲至 **$2A$**，反射波**上下正立（同相）** + 左右翻转`),
      Wr('bd_n3', L`镜像叠加法：实波 = 入射波 + **墙后镜像虚波**；先撞墙的**波头仍在最前**`),
      Wr('bd_n4', L`物理量不变：同介质反射前后 **$v、f、\lambda$** 与波形大小均不变`),
    ],
  }];

  return {
    acts: part === 'superpose' ? actsSuperpose : actsBoundary,
    mount() {},
    attach(a) { api = a; },
    sim,
    render(ctx, T) {
      if (part === 'superpose') renderSuperpose(ctx, T);
      else renderBoundary(ctx, T);
    },
    hit,
    grab,
    drag,
    release,
    tap,
    stroke,
    togglePause(T) {
      if (part === 'superpose') {
        applyS1(T);
        s1.pause = !s1.pause;
        pushS1(T);
        api?.say(s1.pause ? '⏸ 已定格（双指继续）' : '▶ 继续');
      } else {
        applyB(T);
        bState.pause = !bState.pause;
        pushB(T);
        api?.say(bState.pause ? '⏸ 已定格（双指继续）' : '▶ 继续');
      }
      return true;
    },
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
