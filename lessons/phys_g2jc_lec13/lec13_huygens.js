// 第 13 讲 · 惠更斯原理双幕：
//   part = '1d'     ：一维绳波引入（干净暖纸背景 · 真弹簧-质点耦合链 · 任意水珠可拖）
//   part = 'huygens'：模块三「惠更斯原理」（中心 O + 四圈质点 · 慢动作红峰蓝谷扩张 · 稀疏 6 点看包络 ↔ 密集瞬间抚平 · 俯视/手拨 3D + 实时横截面 · 平面波）
import { squirclePath } from '../../player/squircle.js';
import { createHuygensDirector } from './lec13_huygens_director.js';
import {
  TWO_PI,
  huygensPulseWavelet,
  huygensPulseRingNorm,
  huygensPulseRingField,
  huygensPulsePlaneNorm,
  huygensPulsePlaneField,
} from './lec13_math.js';

const C = {
  accent: '#B81D2C', deep: '#8C2A2C', soft: '#D9635C',
  ink: '#2E1519', ink2: '#5E4A47', ink3: '#97817C',
  tint: '#F5DCC4', line: '#EFC0B8', bg: '#FDF6F0',
  gold: '#C27C0E', blue: '#2563EB', green: '#15803D',
  teal: '#176B87',
  crest: '#DF3E3B',   // 波峰：暖珊瑚红
  trough: '#2563EB',  // 波谷：清澈深蓝
};
const FONT = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';
const L = String.raw;

// 惠更斯主幕底部极简控件（左/中：冷蓝灰波形与密度分段条 ｜ 右：纯白灰边观测开关，点左右波源独立振动）
const H_SHAPE_SEG = {
  x: 148, y: 916, h: 50,
  items: [
    { id: 'circle', label: '圆形水波', w: 112, color: '#3B5270' },
    { id: 'plane',  label: '水平波',   w: 96,  color: C.teal },
  ],
};
const H_DENS_SEG = {
  x: 380, y: 916, h: 50,
  items: [
    { id: 'sparse', label: '稀疏 6点', w: 112, color: C.gold },
    { id: 'dense',  label: '密集质点', w: 112, color: C.accent },
  ],
};
const H_ENV_BTN   = { id: 'env',   x: 948,  y: 916, w: 116, h: 50 };
const H_PAUSE_BTN = { id: 'pause', x: 1076, y: 916, w: 120, h: 50 };
const H_VIEW_BTN  = { id: 'view',  x: 1208, y: 916, w: 124, h: 50 };

export function lec13HuygensBoard({ part = 'huygens' } = {}) {
  let api = null;
  let ev = [];
  const last = (type, T) => { let r = null; for (const e of ev) if (e.type === type && e.t <= T) r = e; return r; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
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

  // ── 统一按钮绘制（DESIGN.md §4.2：全胶囊、纯靠颜色与位置区分、Canvas measureText 像素级光学居中） ──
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
  function drawSegGroup(ctx, seg, activeId, fz = 18.5) {
    const totalW = seg.items.reduce((s, it) => s + it.w, 0);
    ctx.save();
    squirclePath(ctx, seg.x, seg.y, totalW, seg.h, 999);
    ctx.fillStyle = '#EAF0F7'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#C5D4E8'; ctx.stroke();
    ctx.restore();
    let cx = seg.x;
    for (const it of seg.items) {
      const on = activeId === it.id;
      if (on) {
        ctx.save();
        squirclePath(ctx, cx + 3.5, seg.y + 3.5, it.w - 7, seg.h - 7, 999);
        ctx.fillStyle = it.color || C.blue; ctx.fill();
        ctx.restore();
      }
      drawBtnLabel(ctx, it.label, cx + it.w / 2, seg.y + seg.h / 2, fz, on ? '#fff' : '#3B5270');
      cx += it.w;
    }
  }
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

  // ── 通用 3D 水珠、弹簧与竖直箭头 ──
  function drawBead3D(ctx, x, y, r = 10, tone = 'blue', alpha = 1) {
    if (alpha <= 0.02 || r <= 0.5) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.fillStyle = 'rgba(46,21,25,.15)';
    ctx.beginPath(); ctx.arc(x + 1.2, y + 2.5, r, 0, TWO_PI); ctx.fill();
    const g = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.1, x, y, r);
    if (tone === 'gold') {
      g.addColorStop(0, '#FFE8B0'); g.addColorStop(0.45, '#E28F22'); g.addColorStop(1, '#9A5608');
    } else if (tone === 'crest') {
      g.addColorStop(0, '#FFD4D1'); g.addColorStop(0.42, '#DF3E3B'); g.addColorStop(1, '#8C1A1C');
    } else if (tone === 'trough') {
      g.addColorStop(0, '#CFE4FF'); g.addColorStop(0.42, '#2563EB'); g.addColorStop(1, '#153A8A');
    } else {
      g.addColorStop(0, '#D4EEF7'); g.addColorStop(0.45, '#4A8FA8'); g.addColorStop(1, '#1E5166');
    }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TWO_PI); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.72)';
    ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
  }

  function drawSpring(ctx, x1, y1, x2, y2, coils = 5, amp = 7, color = C.teal, lw = 2.2) {
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 6) return;
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    const pad = Math.min(12, len * 0.16);
    ctx.lineTo(x1 + ux * pad, y1 + uy * pad);
    const span = len - 2 * pad;
    const steps = coils * 2;
    for (let i = 1; i < steps; i++) {
      const f = i / steps;
      const side = i % 2 === 1 ? 1 : -1;
      ctx.lineTo(x1 + ux * (pad + span * f) + nx * amp * side, y1 + uy * (pad + span * f) + ny * amp * side);
    }
    ctx.lineTo(x2 - ux * pad, y2 - uy * pad);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  function drawArrowV(ctx, x, y, dy, color) {
    if (Math.abs(dy) < 8) return;
    ctx.save();
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + dy); ctx.stroke();
    const s = dy > 0 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(x, y + dy + s * 4);
    ctx.lineTo(x - 6, y + dy - s * 6);
    ctx.lineTo(x + 6, y + dy - s * 6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // ════════════════════════════════════════════════════════════════════════
  // 幕 A：part === '1d'（干净暖纸背景 · 真弹簧-质点耦合链 · 任意水珠可拖）
  // ════════════════════════════════════════════════════════════════════════
  const D1 = {
    yc: 515, n: 15, nSim: 30, x0: 210, stepX: 76,
    A: 98, aMax: 138, omega: 3.6, kSpr: 14.5,
  };
  const D1_KIDX = 2 * Math.asin(D1.omega / (2 * Math.sqrt(D1.kSpr)));
  const d1 = {
    u: new Float64Array(D1.nSim),
    v: new Float64Array(D1.nSim),
    auto: true,
    paused: false,
    phase: 0,
    grabIdx: -1,
    grabStartX: 0,
    grabStartY: 0,
    grabMoved: false,
    targetU: 0,
  };
  function seed1DAuto(phase = 0) {
    d1.phase = phase;
    for (let i = 0; i < D1.nSim; i++) {
      const ph = phase - D1_KIDX * i;
      const tail = i >= D1.n ? Math.exp(-0.22 * (i - D1.n + 1)) : 1;
      d1.u[i] = D1.A * Math.sin(ph) * tail;
      d1.v[i] = D1.A * D1.omega * Math.cos(ph) * tail;
    }
  }
  seed1DAuto(0);

  function step1D(dt) {
    if (d1.paused) return;
    const sub = 10;
    const h = Math.min(0.05, Math.max(0, dt)) / sub;
    if (h <= 0) return;
    const { u, v } = d1;
    const { n, nSim, kSpr, omega, A } = D1;
    const acc = new Float64Array(nSim);
    for (let s = 0; s < sub; s++) {
      if (d1.auto && d1.grabIdx !== 0) {
        d1.phase += omega * h;
        u[0] = A * Math.sin(d1.phase);
        v[0] = A * omega * Math.cos(d1.phase);
      }
      if (d1.grabIdx >= 0 && d1.grabMoved) {
        const gi = d1.grabIdx;
        const prev = u[gi];
        u[gi] += (d1.targetU - u[gi]) * Math.min(1, 28 * h);
        v[gi] = clamp((u[gi] - prev) / h, -720, 720);
      }
      for (let i = 0; i < nSim; i++) {
        if (i === d1.grabIdx && d1.grabMoved) { acc[i] = 0; continue; }
        if (i === 0 && d1.auto) { acc[i] = 0; continue; }
        if (i === 0) {
          acc[0] = kSpr * (u[1] - u[0]) - 2.2 * v[0] - 4.2 * u[0];
        } else if (i === nSim - 1) {
          acc[i] = kSpr * (u[i - 1] - u[i]) - 3.2 * v[i] - 4.0 * u[i];
        } else {
          const tailF = i >= n ? (i - n + 1) / (nSim - n) : 0;
          const damp = 0.04 + 2.8 * tailF * tailF;
          acc[i] = kSpr * (u[i - 1] - 2 * u[i] + u[i + 1]) - damp * v[i];
        }
      }
      for (let i = 0; i < nSim; i++) {
        if ((i === d1.grabIdx && d1.grabMoved) || (i === 0 && d1.auto)) continue;
        v[i] += acc[i] * h;
        u[i] += v[i] * h;
      }
    }
  }

  function render1D(ctx) {
    const { yc, n, x0, stepX, A } = D1;

    // 水平平衡参考线（直接铺在暖纸底上，无多余白框）
    ctx.strokeStyle = 'rgba(94,74,71,.22)'; ctx.lineWidth = 2; ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.moveTo(x0 - 44, yc); ctx.lineTo(x0 + (n - 1) * stepX + 44, yc); ctx.stroke();
    ctx.setLineDash([]);

    const pts = [];
    for (let i = 0; i < n; i++) {
      const bx = x0 + i * stepX;
      const y = yc - d1.u[i];
      const vy = -d1.v[i];
      pts.push({ x: bx, y, vy });
      ctx.strokeStyle = 'rgba(23,107,135,.15)'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 5]);
      ctx.beginPath(); ctx.moveTo(bx, yc - A - 22); ctx.lineTo(bx, yc + A + 22); ctx.stroke();
      ctx.setLineDash([]);
    }

    for (let i = 0; i < n - 1; i++) {
      const p = pts[i], q = pts[i + 1];
      const slope = Math.abs(q.y - p.y) / stepX;
      const pull = clamp((slope - 0.24) / 0.85, 0, 1);
      const col = pull > 0.32 ? C.gold : 'rgba(23,107,135,.68)';
      drawSpring(ctx, p.x, p.y, q.x, q.y, 5, 7 + pull * 3, col, 2.3 + pull * 1.4);
    }

    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const nearGrab = d1.grabIdx >= 0 && Math.abs(i - d1.grabIdx) <= 1;
      if (i === 0 || i % 3 === 1 || nearGrab) {
        drawArrowV(ctx, p.x, p.y + (p.vy > 0 ? 19 : -19), clamp(p.vy * 0.14, -44, 44), i === 0 ? C.accent : C.gold);
      }
      if (i === d1.grabIdx) {
        ctx.save();
        ctx.fillStyle = i === 0 ? 'rgba(184,29,44,.14)' : 'rgba(23,107,135,.16)';
        ctx.beginPath(); ctx.arc(p.x, p.y, 28, 0, TWO_PI); ctx.fill();
        ctx.strokeStyle = i === 0 ? 'rgba(184,29,44,.5)' : 'rgba(23,107,135,.5)';
        ctx.lineWidth = 2; ctx.stroke();
        ctx.restore();
      }
      drawBead3D(ctx, p.x, p.y, i === 0 ? 16 : 13, i === 0 ? 'gold' : 'blue');
    }

    api.tex(ctx, d1.auto ? '波源水珠' : '波源水珠（已停）', x0, yc + A + 62, { size: 19, weight: 800, align: 'center', color: C.accent });

    if (d1.paused) {
      ctx.save();
      ctx.fillStyle = 'rgba(194,124,14,.14)';
      squirclePath(ctx, 148, 126, 220, 38, 999); ctx.fill();
      ctx.strokeStyle = 'rgba(194,124,14,.42)'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.restore();
      drawBtnLabel(ctx, '⏸ 已定格 · 点空白继续', 258, 145, 17, C.gold);
    }

    api.tex(ctx, '拖任意水珠看弹簧只拉左右两个邻居 · 点金色波源启停 · 点空白定格', 740, 932, { size: 19, weight: 600, align: 'center', color: C.ink3 });
  }

  // ════════════════════════════════════════════════════════════════════════
  // 幕 B：part === 'huygens'（模块三 · 惠更斯原理 · 左右严格等大超级双图，各自点 O 独立播放）
  //   · 左右两图几何尺寸 100% 像素级统一：R1 = 136，子波波峰半径 rSub ∈ [0, 116]，外沿包络圆严格等大 = 252px（直径 504px）
  //   · 稀疏 6 点：6 颗质点看清子波与包络成型；密集质点：瞬间加入大量质点，内部互相抚平还原真实物理水波
  // ════════════════════════════════════════════════════════════════════════
  const CX_L = 432, CX_R = 1048, HCY = 540; // 左右超级大图水平对称居中，间距 616px
  const R1 = 136;                           // 第 1 圈半径（左右完全一致）
  const SUB_PEAK_MAX = 116;                 // 子波波峰最大半径（左右包络圆最终严格等大 = 136 + 116 = 252）
  const R_MAX = 278;                        // 水面羽化最大半径
  const LAM = 76;                           // 脉冲波长（前 38px 红峰 + 后 38px 蓝谷）
  const V_P1 = 72;                          // 阶段 1：O 传到第 1 圈速度 (px/s, ~1.89s)
  const V_SUB = 18;                         // 阶段 2：第 1 圈发子波「超慢放」速度 (px/s, ~6.44s)
  const T_HIT1 = R1 / V_P1;
  const T_END = T_HIT1 + SUB_PEAK_MAX / V_SUB;
  const AMP_3D = 50;

  // 水平波（平面波）几何参数（左右严格等大，在各自 CX_L / CX_R 居中）
  const PLANE_X0 = -132;                    // 母波源列相对图中心 x
  const PLANE_Y_HALF = 196;                 // 母波源列半高（总高 392px）
  const PLANE_PEAK_MAX = 256;               // 波峰向右推进最大距离（-132 → +124）
  const V_PLANE = 34;                       // 水平波超慢放速度 (px/s, ~7.5s)
  const T_END_PLANE = PLANE_PEAK_MAX / V_PLANE;

  const hSt = {
    shape: 'circle',     // 'circle' (圆形水波) | 'plane' (水平波)
    density: 'sparse',   // 'sparse' (6点) | 'dense' (密集质点 · 真实水波)
    showEnv: false,      // 包络面辅助线默认关闭，由老师手动点「包络面」开关显示
    paused: false,
    pitch: 90,
    targetPitch: 90,
    waveTL: 0,
    runL: false,
    waveTR: 0,
    runR: false,
  };
  let drag3d = null;
  let holdO = null;            // 长按左右任一中心金珠 O（0.52s 金环蓄力）无痕触发沉浸演示
  let directorChromeAlpha = 1; // 演出期间同步淡出原画布冗余文字，归位时恢复为 1
  const director = part === 'huygens' ? createHuygensDirector({
    getHostApi: () => api,
    snapshotState: () => ({ ...hSt }),
    restoreState: (snap) => { Object.assign(hSt, snap); drag3d = null; holdO = null; directorChromeAlpha = 1; },
  }) : null;

  function pushH(T) {
    ev.push({
      t: T, type: 'huy',
      shape: hSt.shape,
      density: hSt.density,
      showEnv: hSt.showEnv,
      paused: hSt.paused,
      targetPitch: hSt.targetPitch,
    });
  }
  function applyH(T) {
    const e = last('huy', T);
    if (e) {
      hSt.shape = e.shape || 'circle';
      hSt.density = e.density;
      hSt.showEnv = Boolean(e.showEnv);
      hSt.paused = e.paused;
      hSt.targetPitch = e.targetPitch;
    } else {
      hSt.shape = 'circle';
      hSt.density = 'sparse';
      hSt.showEnv = false;
      hSt.paused = false;
      hSt.targetPitch = 90;
    }
  }
  function triggerLeft(T) {
    hSt.waveTL = 0.01;
    hSt.runL = true;
    hSt.paused = false;
    pushH(T);
  }
  function triggerRight(T) {
    hSt.waveTR = 0.01;
    hSt.runR = true;
    hSt.paused = false;
    pushH(T);
  }

  // 统一标定为波峰半径 rPeak0 / rSub，保证左右两图圆圈与包络尺寸 100% 像素级相等！
  function waveRadii(wt) {
    if (wt <= 0) return { rPeak0: 0, rSub: 0, dFront0: 0, subFront: 0 };
    if (hSt.shape === 'plane') {
      const rSub = Math.min(PLANE_PEAK_MAX, V_PLANE * wt);
      return { rPeak0: 0, rSub, dFront0: 0, subFront: rSub + 0.25 * LAM };
    }
    if (wt <= T_HIT1) {
      const rPeak0 = V_P1 * wt;
      return { rPeak0, rSub: 0, dFront0: rPeak0 + 0.25 * LAM, subFront: 0 };
    }
    const rSub = Math.min(SUB_PEAK_MAX, V_SUB * (wt - T_HIT1));
    return {
      rPeak0: R1,
      rSub,
      dFront0: R1 + rSub + 0.25 * LAM,
      subFront: rSub + 0.25 * LAM,
    };
  }

  function makeEvalZ(wt) {
    const { dFront0, rSub, subFront } = waveRadii(wt);
    if (hSt.shape === 'plane') {
      if (rSub <= 0) return () => 0;
      const nSrc = hSt.density === 'dense' ? 48 : 6;
      const preNorm = huygensPulsePlaneNorm(-PLANE_Y_HALF, PLANE_Y_HALF, subFront, nSrc, LAM);
      return (wx, wy) => clamp(huygensPulsePlaneField(wx, wy, PLANE_X0, -PLANE_Y_HALF, PLANE_Y_HALF, subFront, nSrc, LAM, preNorm), -1.2, 1.2);
    }
    if (dFront0 <= 0) return () => 0;
    const nSrc = hSt.density === 'dense' ? 72 : 6;
    const preNorm = rSub > 0 ? huygensPulseRingNorm(R1, subFront, nSrc, LAM) : 1;
    const blend = smoothstep(0, 16, rSub);
    return (wx, wy) => {
      const r = Math.hypot(wx, wy);
      let zCenter = 0;
      const u0 = (dFront0 - r) / LAM;
      if (u0 > 0 && u0 < 1) {
        const atten = 1 / Math.sqrt(1 + r / (LAM * 1.1));
        const outerFade = r > R1 ? (1 - blend) : 1;
        zCenter = huygensPulseWavelet(u0) * atten * outerFade;
      }
      const zSub = rSub > 0 ? huygensPulseRingField(wx, wy, 0, 0, R1, subFront, nSrc, LAM, preNorm) * blend : 0;
      const z = r <= R1 ? zCenter * (1 - blend * 0.72) + zSub : zCenter + zSub;
      return clamp(z, -1.2, 1.2);
    };
  }

  function makeProj(cx, cy, pitchDeg) {
    const rad = (pitchDeg * Math.PI) / 180;
    const sinP = Math.sin(rad);
    const cosP = Math.cos(rad);
    return (wx, wy, wz = 0) => {
      const persp = 1 / (1 - (wy * cosP) / 1900);
      return {
        x: cx + wx * persp,
        y: cy + (wy * sinP - wz * cosP) * persp,
        s: persp,
      };
    };
  }

  function zToColorRGB(z, fade = 1, strength = 0.62) {
    const pos = Math.max(0, Math.min(1, z * strength)) * fade;
    const neg = Math.max(0, Math.min(1, -z * strength)) * fade;
    const r = Math.round(253 + (223 - 253) * pos + (37 - 253) * neg);
    const g = Math.round(246 + (62 - 246) * pos + (99 - 246) * neg);
    const b = Math.round(240 + (59 - 240) * pos + (235 - 240) * neg);
    return [r, g, b];
  }

  const OW = 160, OH = 160;
  const offCv = document.createElement('canvas');
  offCv.width = OW; offCv.height = OH;
  const offCtx = offCv.getContext('2d');
  const offImg = offCtx.createImageData(OW, OH);
  const WORLD_R = 294;

  function fieldFade(wx, wy) {
    if (hSt.shape === 'plane') {
      const fx = 1 - smoothstep(218, 272, Math.abs(wx));
      const fy = 1 - smoothstep(200, 250, Math.abs(wy));
      return fx * fy;
    }
    return 1 - smoothstep(R_MAX - 24, R_MAX + 14, Math.hypot(wx, wy));
  }

  function renderTopDownField(ctx, evalZ, alpha) {
    if (alpha <= 0.01) return;
    const data = offImg.data;
    const str = hSt.density === 'dense' ? 0.76 : 0.54;
    for (let j = 0; j < OH; j++) {
      const wy = ((j + 0.5) / OH * 2 - 1) * WORLD_R;
      for (let i = 0; i < OW; i++) {
        const wx = ((i + 0.5) / OW * 2 - 1) * WORLD_R;
        const fade = fieldFade(wx, wy);
        const z = fade > 0.005 ? evalZ(wx, wy) : 0;
        const [rC, gC, bC] = zToColorRGB(z, fade, str);
        const p4 = (j * OW + i) * 4;
        data[p4] = rC; data[p4 + 1] = gC; data[p4 + 2] = bC;
        data[p4 + 3] = Math.round(255 * fade);
      }
    }
    offCtx.putImageData(offImg, 0, 0);
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(offCv, CX_L - WORLD_R, HCY - WORLD_R, WORLD_R * 2, WORLD_R * 2);
    ctx.restore();
  }

  function render3DSurface(ctx, evalZ, proj, alpha) {
    if (alpha <= 0.01) return;
    const N = 50;
    const span = 286;
    const grid = new Array((N + 1) * (N + 1));
    for (let j = 0; j <= N; j++) {
      const wy = ((j / N) * 2 - 1) * span;
      for (let i = 0; i <= N; i++) {
        const wx = ((i / N) * 2 - 1) * span;
        const fade = fieldFade(wx, wy);
        const z = fade > 0.01 ? evalZ(wx, wy) : 0;
        const p = proj(wx, wy, z * AMP_3D * fade);
        grid[j * (N + 1) + i] = { x: p.x, y: p.y, z, fade };
      }
    }
    ctx.save();
    ctx.globalAlpha *= alpha;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const g00 = grid[j * (N + 1) + i];
        const g10 = grid[j * (N + 1) + i + 1];
        const g11 = grid[(j + 1) * (N + 1) + i + 1];
        const g01 = grid[(j + 1) * (N + 1) + i];
        const fade = 0.25 * (g00.fade + g10.fade + g11.fade + g01.fade);
        if (fade < 0.03) continue;
        const zAvg = 0.25 * (g00.z + g10.z + g11.z + g01.z);
        const dzx = (g10.z - g00.z) * 0.55;
        const dzy = (g01.z - g00.z) * 0.55;
        const shade = clamp(1 - dzx * 0.28 + dzy * 0.34, 0.78, 1.18);
        const [r0, g0, b0] = zToColorRGB(zAvg, fade, 0.85);
        ctx.beginPath();
        ctx.moveTo(g00.x, g00.y); ctx.lineTo(g10.x, g10.y);
        ctx.lineTo(g11.x, g11.y); ctx.lineTo(g01.x, g01.y);
        ctx.closePath();
        ctx.fillStyle = `rgba(${clamp(Math.round(r0 * shade), 0, 255)},${clamp(Math.round(g0 * shade), 0, 255)},${clamp(Math.round(b0 * shade), 0, 255)},${(fade * 0.94).toFixed(3)})`;
        ctx.fill();
        if (fade > 0.22 && (i % 2 === 0 || j % 2 === 0)) {
          ctx.strokeStyle = `rgba(94,74,71,${(fade * 0.065).toFixed(3)})`;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  function strokeProjectedCircle(ctx, proj, cx, cy, r, zOffset, style, lw, dash = [], segs = 72) {
    if (r <= 2) return;
    ctx.save();
    ctx.strokeStyle = style;
    ctx.lineWidth = lw;
    if (dash.length) ctx.setLineDash(dash);
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const a = (TWO_PI * i) / segs;
      const p = proj(cx + r * Math.cos(a), cy + r * Math.sin(a), zOffset);
      i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function strokeFadedForwardArc(ctx, proj, cx, cy, r, aCenter, halfSpan, rgbStr, baseAlpha, lw, dash = [10, 7]) {
    if (r <= 2) return;
    const chunks = 12;
    const subSegs = 4;
    ctx.save();
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    if (dash.length) ctx.setLineDash(dash);
    for (let c = 0; c < chunks; c++) {
      const t0 = -1 + (2 * c) / chunks;
      const t1 = -1 + (2 * (c + 1)) / chunks;
      const tm = 0.5 * (t0 + t1);
      const wFade = Math.pow(Math.max(0, Math.cos(tm * Math.PI * 0.5)), 0.85);
      const a = baseAlpha * wFade;
      if (a < 0.04) continue;
      ctx.strokeStyle = `rgba(${rgbStr},${a.toFixed(3)})`;
      ctx.beginPath();
      for (let k = 0; k <= subSegs; k++) {
        const ang = aCenter + (t0 + ((t1 - t0) * k) / subSegs) * halfSpan;
        const p = proj(cx + r * Math.cos(ang), cy + r * Math.sin(ang), 0);
        k === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // ── 左图：真实水波与子波叠加（圆形水波 / 水平波，稀疏 6 点 ↔ 密集质点，支持手拨 3D） ──
  function renderLeftWave(ctx, evalZ) {
    const proj = makeProj(CX_L, HCY, hSt.pitch);
    const t3d = smoothstep(86, 60, hSt.pitch);
    const a2d = 1 - t3d;
    const { rPeak0, rSub } = waveRadii(hSt.waveTL);
    const isDense = hSt.density === 'dense';
    const isPlane = hSt.shape === 'plane';
    const zTone = z => z > 0.16 ? 'crest' : z < -0.16 ? 'trough' : 'blue';

    const titleL = isPlane
      ? (isDense ? '密集质点 · 真实水平波（内部互相抚平）' : '水平波与子波叠加（稀疏 6 点）')
      : (isDense ? '密集质点 · 真实水波（内部互相抚平）' : '真实水波与子波叠加（稀疏 6 点）');
    api.tex(ctx, titleL, CX_L, 224, { size: 20, weight: 800, align: 'center', color: C.ink });

    if (a2d > 0.01) renderTopDownField(ctx, evalZ, a2d);
    if (t3d > 0.01) render3DSurface(ctx, evalZ, proj, t3d);

    if (isPlane) {
      // 母波源竖线参考
      const pTop = proj(PLANE_X0, -PLANE_Y_HALF - 16, 0);
      const pBot = proj(PLANE_X0, PLANE_Y_HALF + 16, 0);
      ctx.save();
      ctx.strokeStyle = rSub > 0 ? 'rgba(194,124,14,.36)' : 'rgba(94,74,71,.24)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(pTop.x, pTop.y); ctx.lineTo(pBot.x, pBot.y); ctx.stroke();
      ctx.restore();

      // 稀疏 6 点画 6 段朝右渐隐红峰虚线弧；包络面仅在老师手动打开「包络面」开关时绘制（稀疏/密集统一）
      if (rSub > 2 && !isDense) {
        const halfSpan = (75 * Math.PI) / 180;
        for (let m = 0; m < 6; m++) {
          const sy = -PLANE_Y_HALF + (m / 5) * (2 * PLANE_Y_HALF);
          strokeFadedForwardArc(ctx, proj, PLANE_X0, sy, rSub, 0, halfSpan, '223,62,59', 0.86, 2.6, [10, 7]);
        }
      }
      if (rSub > 0.5 && hSt.showEnv) {
        const envX = PLANE_X0 + rSub;
        const zEnv = evalZ(envX, 0) * AMP_3D;
        const eT = proj(envX, -PLANE_Y_HALF, zEnv);
        const eB = proj(envX, PLANE_Y_HALF, zEnv);
        ctx.save();
        ctx.strokeStyle = 'rgba(194,124,14,.92)';
        ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.moveTo(eT.x, eT.y); ctx.lineTo(eB.x, eB.y); ctx.stroke();
        if (!isDense) {
          for (let m = 0; m < 6; m++) {
            const sy = -PLANE_Y_HALF + (m / 5) * (2 * PLANE_Y_HALF);
            const pt = proj(envX, sy, zEnv);
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath(); ctx.arc(pt.x, pt.y, 6.0 * pt.s, 0, TWO_PI); ctx.fill();
            ctx.fillStyle = C.gold;
            ctx.beginPath(); ctx.arc(pt.x, pt.y, 3.8 * pt.s, 0, TWO_PI); ctx.fill();
          }
        }
        ctx.restore();
      }

      // 水平波质点：稀疏画 6 颗立体波源球；密集画 48 颗母源微粒 + 4 列密集水面点阵
      if (isDense) {
        const cols = [-68, -4, 60, 124];
        for (const wx of cols) {
          for (let m = 0; m < 36; m++) {
            const wy = -PLANE_Y_HALF + (m / 35) * (2 * PLANE_Y_HALF);
            const z = evalZ(wx, wy);
            const p = proj(wx, wy, z * AMP_3D);
            ctx.fillStyle = z > 0.2 ? 'rgba(223,62,59,.88)' : z < -0.2 ? 'rgba(37,99,235,.85)' : 'rgba(94,74,71,.26)';
            ctx.beginPath(); ctx.arc(p.x, p.y, (2.2 + Math.abs(z) * 2.0) * p.s, 0, TWO_PI); ctx.fill();
          }
        }
        for (let m = 0; m < 48; m++) {
          const wy = -PLANE_Y_HALF + (m / 47) * (2 * PLANE_Y_HALF);
          const z = evalZ(PLANE_X0, wy);
          const p = proj(PLANE_X0, wy, z * AMP_3D);
          ctx.fillStyle = Math.abs(z) > 0.22 ? (z > 0 ? C.crest : C.trough) : 'rgba(194,124,14,.85)';
          ctx.beginPath(); ctx.arc(p.x, p.y, 3.1 * p.s, 0, TWO_PI); ctx.fill();
        }
      } else {
        for (let m = 0; m < 6; m++) {
          const wy = -PLANE_Y_HALF + (m / 5) * (2 * PLANE_Y_HALF);
          const z = evalZ(PLANE_X0, wy);
          const p0 = proj(PLANE_X0, wy, 0);
          const p = proj(PLANE_X0, wy, z * AMP_3D);
          if (t3d > 0.12 && Math.abs(p.y - p0.y) > 2) {
            ctx.save();
            ctx.strokeStyle = z >= 0 ? 'rgba(223,62,59,.55)' : 'rgba(37,99,235,.55)';
            ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p.x, p.y); ctx.stroke();
            ctx.restore();
          }
          ctx.fillStyle = hSt.waveTL <= 0 ? 'rgba(184,29,44,.14)' : 'rgba(194,124,14,.15)';
          ctx.beginPath(); ctx.arc(p.x, p.y, 16 * p.s, 0, TWO_PI); ctx.fill();
          drawBead3D(ctx, p.x, p.y, 11 * p.s, Math.abs(z) > 0.16 ? zTone(z) : 'gold');
        }
      }
      if (hSt.waveTL <= 0) {
        const pMid = proj(PLANE_X0, -PLANE_Y_HALF - 34, 0);
        api.tex(ctx, '点波源列振动', pMid.x, pMid.y, { size: 16.5, weight: 700, align: 'center', color: C.accent });
      }
      return;
    }

    strokeProjectedCircle(ctx, proj, 0, 0, R1, 0, rSub > 0 ? 'rgba(194,124,14,.30)' : 'rgba(94,74,71,.18)', 1.6, [5, 6]);

    // 阶段 1：中心 O 传向第 1 圈的波峰红虚线圆（与右图 rPeak0 半径 100% 同步）
    if (rPeak0 > 3 && rSub < LAM * 0.7) {
      const fade1 = 1 - smoothstep(0, LAM * 0.65, rSub);
      strokeProjectedCircle(ctx, proj, 0, 0, rPeak0, 0, `rgba(223,62,59,${(0.86 * fade1).toFixed(3)})`, 2.8, [11, 7]);
    }

    // 阶段 2：稀疏 6 点画 6 段前向渐隐红峰弧；包络面仅在老师手动打开「包络面」开关时绘制（稀疏/密集统一）
    if (rSub > 2 && !isDense) {
      const halfSpan = (75 * Math.PI) / 180;
      for (let m = 0; m < 6; m++) {
        const a = (TWO_PI * m) / 6;
        const sx = R1 * Math.cos(a), sy = R1 * Math.sin(a);
        strokeFadedForwardArc(ctx, proj, sx, sy, rSub, a, halfSpan, '223,62,59', 0.86, 2.6, [10, 7]);
      }
    }
    if (rSub > 0.5 && hSt.showEnv) {
      const envR = R1 + rSub;
      const zEnv = evalZ(envR, 0) * AMP_3D;
      strokeProjectedCircle(ctx, proj, 0, 0, envR, zEnv, 'rgba(194,124,14,.92)', 3.4, [], 88);
      if (!isDense) {
        for (let m = 0; m < 6; m++) {
          const a = (TWO_PI * m) / 6;
          const pt = proj(envR * Math.cos(a), envR * Math.sin(a), zEnv);
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath(); ctx.arc(pt.x, pt.y, 6.0 * pt.s, 0, TWO_PI); ctx.fill();
          ctx.fillStyle = C.gold;
          ctx.beginPath(); ctx.arc(pt.x, pt.y, 3.8 * pt.s, 0, TWO_PI); ctx.fill();
        }
      }
    }

    // 质点绘制：稀疏态画 1+6 颗立体水珠；密集态铺开成堆真实水分子质点（第 1 圈 72 颗 + 整池多圈密集微点）
    if (isDense) {
      const rings = [
        { r: 68,  n: 24, src: false },
        { r: R1,  n: 72, src: true  },
        { r: 194, n: 68, src: false },
        { r: 252, n: 84, src: false },
      ];
      for (const rg of rings) {
        for (let m = 0; m < rg.n; m++) {
          const a = (TWO_PI * m) / rg.n;
          const wx = rg.r * Math.cos(a), wy = rg.r * Math.sin(a);
          const z = evalZ(wx, wy);
          const p = proj(wx, wy, z * AMP_3D);
          if (rg.src) {
            ctx.fillStyle = Math.abs(z) > 0.22 ? (z > 0 ? C.crest : C.trough) : 'rgba(194,124,14,.82)';
            ctx.beginPath(); ctx.arc(p.x, p.y, 3.1 * p.s, 0, TWO_PI); ctx.fill();
          } else {
            ctx.fillStyle = z > 0.2 ? 'rgba(223,62,59,.88)' : z < -0.2 ? 'rgba(37,99,235,.85)' : 'rgba(94,74,71,.28)';
            ctx.beginPath(); ctx.arc(p.x, p.y, (2.3 + Math.abs(z) * 2.1) * p.s, 0, TWO_PI); ctx.fill();
          }
        }
      }
      const zO = evalZ(0, 0);
      const pO = proj(0, 0, zO * AMP_3D);
      ctx.fillStyle = hSt.waveTL <= 0 ? 'rgba(184,29,44,.16)' : 'rgba(184,29,44,.09)';
      ctx.beginPath(); ctx.arc(pO.x, pO.y, (hSt.waveTL <= 0 ? 25 : 18) * pO.s, 0, TWO_PI); ctx.fill();
      drawBead3D(ctx, pO.x, pO.y, 12.5 * pO.s, Math.abs(zO) > 0.16 ? zTone(zO) : 'gold');
      api.tex(ctx, 'O', pO.x + 19, pO.y + 15, { size: 19, weight: 800, color: C.accent });
      if (hSt.waveTL <= 0) {
        api.tex(ctx, '点 O 振动', pO.x, pO.y - 28, { size: 16.5, weight: 700, align: 'center', color: C.accent });
      }
    } else {
      const beads = [{ wx: 0, wy: 0, isCenter: true }];
      for (let m = 0; m < 6; m++) {
        const a = (TWO_PI * m) / 6;
        beads.push({ wx: R1 * Math.cos(a), wy: R1 * Math.sin(a), isCenter: false });
      }
      beads.sort((a, b) => a.wy - b.wy);
      for (const bd of beads) {
        const z = evalZ(bd.wx, bd.wy);
        const p0 = proj(bd.wx, bd.wy, 0);
        const p = proj(bd.wx, bd.wy, z * AMP_3D);
        if (t3d > 0.12 && Math.abs(p.y - p0.y) > 2) {
          ctx.save();
          ctx.strokeStyle = z >= 0 ? 'rgba(223,62,59,.55)' : 'rgba(37,99,235,.55)';
          ctx.lineWidth = bd.isCenter ? 2.8 : 2.2;
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p.x, p.y); ctx.stroke();
          ctx.restore();
        }
        if (bd.isCenter) {
          ctx.fillStyle = hSt.waveTL <= 0 ? 'rgba(184,29,44,.16)' : 'rgba(184,29,44,.09)';
          ctx.beginPath(); ctx.arc(p.x, p.y, (hSt.waveTL <= 0 ? 25 : 19) * p.s, 0, TWO_PI); ctx.fill();
          drawBead3D(ctx, p.x, p.y, 13 * p.s, Math.abs(z) > 0.16 ? zTone(z) : 'gold');
          api.tex(ctx, 'O', p.x + 19, p.y + 15, { size: 19, weight: 800, color: C.accent });
          if (hSt.waveTL <= 0) {
            api.tex(ctx, '点 O 振动', p.x, p.y - 28, { size: 16.5, weight: 700, align: 'center', color: C.accent });
          }
        } else {
          if (rSub > 0) {
            ctx.fillStyle = 'rgba(194,124,14,.16)';
            ctx.beginPath(); ctx.arc(p.x, p.y, 16 * p.s, 0, TWO_PI); ctx.fill();
          }
          const tone = rSub > 0 && Math.abs(z) < 0.16 ? 'gold' : zTone(z);
          drawBead3D(ctx, p.x, p.y, 11 * p.s, tone);
        }
      }
    }
  }

  // ── 右图：纯几何波面图（圆形水波 / 水平波，与左图严格 100% 等大，独立点波源播放） ──
  function renderRightGeom(ctx) {
    const cx = CX_R, cy = HCY;
    const { rPeak0, rSub } = waveRadii(hSt.waveTR);
    const isDense = hSt.density === 'dense';
    const isPlane = hSt.shape === 'plane';

    const titleR = isPlane
      ? (isDense ? '纯几何水平波（密集子波 → 平直波前）' : '纯几何水平波（波传到了哪里）')
      : (isDense ? '纯几何波面（密集子波 → 光滑包络）' : '纯几何波面（波传到了哪里）');
    api.tex(ctx, titleR, cx, 224, { size: 20, weight: 800, align: 'center', color: C.ink });

    ctx.save();
    if (isPlane) {
      const x0 = cx + PLANE_X0;
      // 母波源竖线
      ctx.strokeStyle = rSub > 0 ? 'rgba(23,107,135,.40)' : 'rgba(94,74,71,.24)';
      ctx.lineWidth = 1.9;
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(x0, cy - PLANE_Y_HALF - 16); ctx.lineTo(x0, cy + PLANE_Y_HALF + 16); ctx.stroke();
      ctx.setLineDash([]);

      if (rSub > 0.5) {
        const nGeom = isDense ? 48 : 6;
        if (rSub > 2) {
          for (let m = 0; m < nGeom; m++) {
            const sy = cy - PLANE_Y_HALF + (m / (nGeom - 1)) * (2 * PLANE_Y_HALF);
            ctx.strokeStyle = isDense ? 'rgba(23,107,135,.07)' : 'rgba(23,107,135,.16)';
            ctx.lineWidth = isDense ? 1.1 : 1.5;
            ctx.beginPath(); ctx.arc(x0, sy, rSub, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
            ctx.strokeStyle = isDense ? 'rgba(23,107,135,.34)' : 'rgba(23,107,135,.72)';
            ctx.lineWidth = isDense ? 1.4 : 2.3;
            ctx.beginPath(); ctx.arc(x0, sy, rSub, -1.12, 1.12); ctx.stroke();
          }
        }
        // 包络面仅在老师手动点开「包络面」开关时绘制（稀疏与密集统一）
        if (hSt.showEnv) {
          const envX = x0 + rSub;
          ctx.strokeStyle = C.gold;
          ctx.lineWidth = 3.4;
          ctx.beginPath(); ctx.moveTo(envX, cy - PLANE_Y_HALF); ctx.lineTo(envX, cy + PLANE_Y_HALF); ctx.stroke();
          if (!isDense) {
            for (let m = 0; m < 6; m++) {
              const ty = cy - PLANE_Y_HALF + (m / 5) * (2 * PLANE_Y_HALF);
              ctx.fillStyle = '#FFFFFF';
              ctx.beginPath(); ctx.arc(envX, ty, 6.0, 0, TWO_PI); ctx.fill();
              ctx.fillStyle = C.gold;
              ctx.beginPath(); ctx.arc(envX, ty, 3.8, 0, TWO_PI); ctx.fill();
            }
          }
          if (rSub > 28) {
            api.tex(ctx, '波传到这里', envX + 14, cy - PLANE_Y_HALF + 20, { size: 17.5, weight: 800, color: C.gold });
          }
        }
      }

      // 母列质点（稀疏 6 颗 vs 密集 48 颗）
      if (isDense) {
        for (let m = 0; m < 48; m++) {
          const py = cy - PLANE_Y_HALF + (m / 47) * (2 * PLANE_Y_HALF);
          ctx.fillStyle = rSub > 0 ? C.gold : C.teal;
          ctx.beginPath(); ctx.arc(x0, py, 3.2, 0, TWO_PI); ctx.fill();
        }
      } else {
        for (let m = 0; m < 6; m++) {
          const py = cy - PLANE_Y_HALF + (m / 5) * (2 * PLANE_Y_HALF);
          ctx.fillStyle = hSt.waveTR <= 0 ? 'rgba(23,107,135,.15)' : 'rgba(194,124,14,.16)';
          ctx.beginPath(); ctx.arc(x0, py, 15, 0, TWO_PI); ctx.fill();
          drawBead3D(ctx, x0, py, 10, rSub > 0 ? 'gold' : 'blue');
        }
      }
      if (hSt.waveTR <= 0) {
        api.tex(ctx, '点波源列振动', x0, cy - PLANE_Y_HALF - 34, { size: 16.5, weight: 700, align: 'center', color: C.teal });
      }
      ctx.restore();
      return;
    }

    ctx.strokeStyle = rSub > 0 ? 'rgba(194,124,14,.40)' : 'rgba(94,74,71,.22)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.arc(cx, cy, R1, 0, TWO_PI); ctx.stroke();
    ctx.setLineDash([]);

    // 阶段 1：单纯圆圈从 O 扩到第 1 圈（半径严格等于左图 rPeak0）
    if (rPeak0 > 2 && rSub <= 0) {
      ctx.strokeStyle = C.teal;
      ctx.lineWidth = 3.0;
      ctx.beginPath(); ctx.arc(cx, cy, rPeak0, 0, TWO_PI); ctx.stroke();
    }

    // 阶段 2（超慢放）：稀疏 6 点画 6 个单纯子波圆 + 从 R1 无缝连续外推金色包络圆；
    //                  密集质点画 48 个密集细子波圆，靠圆弧外沿自身天然重叠浮现光滑包络，零人工金圈！
    if (rSub > 0.5) {
      ctx.strokeStyle = 'rgba(23,107,135,.30)';
      ctx.lineWidth = 1.9;
      ctx.beginPath(); ctx.arc(cx, cy, R1, 0, TWO_PI); ctx.stroke();

      const nGeom = isDense ? 48 : 6;
      if (rSub > 2) {
        for (let m = 0; m < nGeom; m++) {
          const a = (TWO_PI * m) / nGeom;
          const sx = cx + R1 * Math.cos(a), sy = cy + R1 * Math.sin(a);
          ctx.strokeStyle = isDense ? 'rgba(23,107,135,.08)' : 'rgba(23,107,135,.16)';
          ctx.lineWidth = isDense ? 1.1 : 1.5;
          ctx.beginPath(); ctx.arc(sx, sy, rSub, 0, TWO_PI); ctx.stroke();
          ctx.strokeStyle = isDense ? 'rgba(23,107,135,.34)' : 'rgba(23,107,135,.72)';
          ctx.lineWidth = isDense ? 1.4 : 2.3;
          ctx.beginPath(); ctx.arc(sx, sy, rSub, a - 1.12, a + 1.12); ctx.stroke();
        }
      }

      // 包络面仅在老师手动点开「包络面」开关时绘制（稀疏与密集统一）
      if (hSt.showEnv) {
        const envR = R1 + rSub;
        ctx.strokeStyle = C.gold;
        ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.arc(cx, cy, envR, 0, TWO_PI); ctx.stroke();
        if (!isDense) {
          for (let m = 0; m < 6; m++) {
            const a = (TWO_PI * m) / 6;
            const tx = cx + envR * Math.cos(a), ty = cy + envR * Math.sin(a);
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath(); ctx.arc(tx, ty, 6.0, 0, TWO_PI); ctx.fill();
            ctx.fillStyle = C.gold;
            ctx.beginPath(); ctx.arc(tx, ty, 3.8, 0, TWO_PI); ctx.fill();
          }
        }
        if (rSub > 26) {
          const lpX = cx + envR * Math.cos(-Math.PI * 0.24);
          const lpY = cy + envR * Math.sin(-Math.PI * 0.24);
          api.tex(ctx, '波传到这里', lpX + 12, lpY - 4, { size: 17.5, weight: 800, color: C.gold });
        }
      }
    }

    // 第 1 圈质点（稀疏 6 颗 vs 密集 48 颗）
    if (isDense) {
      for (let m = 0; m < 48; m++) {
        const a = (TWO_PI * m) / 48;
        const px = cx + R1 * Math.cos(a), py = cy + R1 * Math.sin(a);
        ctx.fillStyle = rSub > 0 ? C.gold : C.teal;
        ctx.beginPath(); ctx.arc(px, py, 3.2, 0, TWO_PI); ctx.fill();
      }
    } else {
      for (let m = 0; m < 6; m++) {
        const a = (TWO_PI * m) / 6;
        const px = cx + R1 * Math.cos(a), py = cy + R1 * Math.sin(a);
        if (rSub > 0) {
          ctx.fillStyle = 'rgba(194,124,14,.16)';
          ctx.beginPath(); ctx.arc(px, py, 15, 0, TWO_PI); ctx.fill();
        }
        drawBead3D(ctx, px, py, 10, rSub > 0 ? 'gold' : 'blue');
      }
    }

    // 右图中心 O
    ctx.fillStyle = hSt.waveTR <= 0 ? 'rgba(23,107,135,.16)' : 'rgba(23,107,135,.09)';
    ctx.beginPath(); ctx.arc(cx, cy, hSt.waveTR <= 0 ? 25 : 18, 0, TWO_PI); ctx.fill();
    drawBead3D(ctx, cx, cy, 12.5, hSt.waveTR > 0 && rSub <= 0 ? 'crest' : 'gold');
    api.tex(ctx, 'O', cx + 19, cy + 15, { size: 19, weight: 800, color: C.teal });
    if (hSt.waveTR <= 0) {
      api.tex(ctx, '点 O 振动', cx, cy - 28, { size: 16.5, weight: 700, align: 'center', color: C.teal });
    }
    ctx.restore();
  }

  function renderLegend(ctx) {
    ctx.save();
    const y = 132;
    const isDense = hSt.density === 'dense';
    ctx.strokeStyle = C.crest; ctx.lineWidth = 3; ctx.setLineDash(isDense ? [] : [8, 5]);
    ctx.beginPath(); ctx.moveTo(148, y - 5); ctx.lineTo(182, y - 5); ctx.stroke();
    ctx.setLineDash([]);
    api.tex(ctx, '波峰', 192, y + 2, { size: 17.5, weight: 700, color: C.crest });

    ctx.fillStyle = 'rgba(37,99,235,.72)';
    ctx.beginPath(); ctx.arc(258, y - 5, 6.5, 0, TWO_PI); ctx.fill();
    api.tex(ctx, '波谷', 272, y + 2, { size: 17.5, weight: 700, color: C.trough });

    if (hSt.showEnv) {
      ctx.strokeStyle = C.gold; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(334, y - 5); ctx.lineTo(368, y - 5); ctx.stroke();
      api.tex(ctx, '外沿包络面', 378, y + 2, { size: 17.5, weight: 700, color: C.gold });
    }

    const statusTxt = hSt.paused
      ? '已定格 · 可切密集质点对比或拨 3D'
      : (hSt.shape === 'plane' ? '轻点波源列播放 · 长按波源沉浸演示 · 上下拖左图拨 3D' : '轻点 O 播放 · 长按 O 沉浸演示 · 上下拖左图拨 3D');
    api.tex(ctx, statusTxt, 1332, y + 2, { size: 16.5, weight: 600, align: 'right', color: C.ink3 });
    ctx.restore();
  }

  function drawHoldChargeRing(ctx) {
    if (!holdO || holdO.moved || holdO.t <= 0.08) return;
    const p = clamp((holdO.t - 0.08) / 0.44, 0, 1);
    const { cx, cy } = holdO;
    const r = 34 + (1 - p) * 6;
    ctx.save();
    // 柔暖金蓄力光晕
    const aura = ctx.createRadialGradient(cx, cy, 10, cx, cy, r + 16);
    aura.addColorStop(0, `rgba(226,143,34,${(0.08 + 0.20 * p).toFixed(3)})`);
    aura.addColorStop(1, 'rgba(226,143,34,0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(cx, cy, r + 16, 0, TWO_PI); ctx.fill();

    // 细底轨
    ctx.strokeStyle = 'rgba(194,124,14,0.22)';
    ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TWO_PI); ctx.stroke();

    // 蓄力进度金弧
    const a0 = -Math.PI * 0.5;
    const a1 = a0 + TWO_PI * p;
    ctx.strokeStyle = '#D9820F';
    ctx.lineWidth = 4.4;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.stroke();

    // 弧头高光珠点
    const tx = cx + Math.cos(a1) * r;
    const ty = cy + Math.sin(a1) * r;
    ctx.fillStyle = '#FFF6D6';
    ctx.beginPath(); ctx.arc(tx, ty, 3.8, 0, TWO_PI); ctx.fill();
    ctx.restore();
  }

  function drawNativeControls(ctx) {
    drawSegGroup(ctx, H_SHAPE_SEG, hSt.shape, 18.5);
    drawSegGroup(ctx, H_DENS_SEG, hSt.density, 18.5);
    drawTogglePill(ctx, H_ENV_BTN.x, H_ENV_BTN.y, H_ENV_BTN.w, H_ENV_BTN.h, '包络面', hSt.showEnv, C.gold, 18.5);
    drawTogglePill(ctx, H_PAUSE_BTN.x, H_PAUSE_BTN.y, H_PAUSE_BTN.w, H_PAUSE_BTN.h, hSt.paused ? '▶ 继续' : '⏸ 定格', hSt.paused, C.ink2, 18.5);
    const is3d = hSt.targetPitch < 70;
    drawTogglePill(ctx, H_VIEW_BTN.x, H_VIEW_BTN.y, H_VIEW_BTN.w, H_VIEW_BTN.h, is3d ? '切回俯视' : '3D 视角', is3d, C.blue, 18.5);
  }

  function renderHuygens(ctx, T) {
    if (director?.active) {
      const st = director.getFrameState();
      if (st) {
        directorChromeAlpha = st.nativeUiAlpha;
        // 暗室全覆盖期间跳过底层重型像素循环，零负担保 60fps；仅首尾破壁/退潮瞬间渲染原课件双图实现 100% 无缝闭环
        if (!st.skipNativeCanvas) {
          const evalZ = makeEvalZ(hSt.waveTL);
          renderLeftWave(ctx, evalZ);
          renderRightGeom(ctx);
          if (st.nativeUiAlpha > 0.01) {
            ctx.save();
            ctx.globalAlpha *= st.nativeUiAlpha;
            renderLegend(ctx);
            ctx.translate(0, (1 - st.nativeUiAlpha) * 32);
            drawNativeControls(ctx);
            ctx.restore();
          }
        }
        director.renderOverlay(st);
        return;
      }
    }

    directorChromeAlpha = 1;
    applyH(T);
    const evalZ = makeEvalZ(hSt.waveTL);
    renderLeftWave(ctx, evalZ);
    renderRightGeom(ctx);
    drawHoldChargeRing(ctx);
    renderLegend(ctx);
    drawNativeControls(ctx);
  }

  // ── 幕配置与板书（无裸露 Markdown 符号，采用规范高中物理术语） ──
  const acts1D = [{
    name: '模块三（引入）：一维绳波',
    steps: [
      { id: 'h1d_n1', kind: 'write', write: L`传递本质：质点只**原地上下振动**，绝不随波迁移` },
      { id: 'h1d_n2', kind: 'write', write: L`一维接力：每个质点靠弹力拉动**左右两个邻居**依次振动` },
      { id: 'h1d_n3', kind: 'write', write: L`升维思考：铺成二维水面，中心振动会同时拉动**周围一整圈邻居**` },
    ],
  }];

  const actsHuygens = [{
    name: '模块三：惠更斯原理',
    steps: [
      { id: 'huy_n1', kind: 'write', write: L`惠更斯原理：波面上**每一点**都是新子波源；子波的**包络面**即新波面` },
      { id: 'huy_n2', kind: 'write', write: L`密集抚平：外沿同相**峰+峰加强**成新波面；内部**峰+谷相消**抚平` },
      { id: 'huy_n3', kind: 'write', write: L`波面与波线：圆形波、平面波同理；**波线始终垂直于波面**` },
      { id: 'huy_n4', kind: 'write', write: L`核心用途：直接用子波圆推导**反射、折射与衍射**` },
    ],
  }];

  return {
    acts: part === '1d' ? acts1D : actsHuygens,
    mount(host) { director?.mount(host); },
    hideLayer() { holdO = null; director?.stop(); },
    notesFade() { return director ? director.notesAlpha : 1; },
    attach(a) {
      if (part === 'huygens') {
        api = Object.create(a);
        api.tex = (c, str, x, y, opts = {}) => {
          const effA = (opts.alpha ?? 1) * directorChromeAlpha;
          if (effA <= 0.01) return;
          a.tex(c, str, x, y, { ...opts, alpha: effA });
        };
      } else {
        api = a;
      }
    },
    sim(dt) {
      if (part === '1d') {
        step1D(dt);
        return;
      }
      if (director?.active) {
        director.tick();
        return;
      }
      if (holdO && !holdO.moved && !holdO.fired) {
        holdO.t += dt;
        if (holdO.t >= 0.52) {
          holdO.fired = true;
          holdO = null;
          director?.start();
          return;
        }
      }
      if (!drag3d) {
        hSt.pitch += (hSt.targetPitch - hSt.pitch) * Math.min(1, dt * 10);
        if (Math.abs(hSt.targetPitch - hSt.pitch) < 0.15) hSt.pitch = hSt.targetPitch;
      }
      if (!hSt.paused) {
        const tMax = hSt.shape === 'plane' ? T_END_PLANE : T_END;
        if (hSt.runL) {
          hSt.waveTL += dt;
          if (hSt.waveTL >= tMax) { hSt.waveTL = tMax; hSt.runL = false; }
        }
        if (hSt.runR) {
          hSt.waveTR += dt;
          if (hSt.waveTR >= tMax) { hSt.waveTR = tMax; hSt.runR = false; }
        }
      }
    },
    render(ctx, T) {
      if (part === '1d') render1D(ctx);
      else renderHuygens(ctx, T);
    },
    hit(x, y, T) {
      if (part === '1d') {
        let best = -1, bestD = 44;
        for (let i = 0; i < D1.n; i++) {
          const bx = D1.x0 + i * D1.stepX;
          const by = D1.yc - d1.u[i];
          const dist = Math.hypot(x - bx, y - by);
          if (dist < bestD) { bestD = dist; best = i; }
        }
        return best >= 0 ? `bead:${best}` : null;
      }
      if (director?.active) return null;
      applyH(T);
      // 命中左右任一中心金珠 O（或平面波波源列）：轻点照常单步演示，按住 0.52s 蓄力金环满圈即无痕起飞！
      if (hSt.shape === 'circle') {
        if (Math.hypot(x - CX_L, y - HCY) < 62) return 'holdO:L';
        if (Math.hypot(x - CX_R, y - HCY) < 62) return 'holdO:R';
      } else {
        if (Math.abs(x - (CX_L + PLANE_X0)) < 68 && Math.abs(y - HCY) <= PLANE_Y_HALF + 36) return 'holdO:L';
        if (Math.abs(x - (CX_R + PLANE_X0)) < 68 && Math.abs(y - HCY) <= PLANE_Y_HALF + 36) return 'holdO:R';
      }
      // 左图其余区域支持上下拖拨 3D 视角
      if (y >= 200 && y <= 840 && x >= 140 && x <= 740) return 'stage3d';
      return null;
    },
    grab(h, x, y) {
      if (h && h.startsWith('bead:')) {
        const idx = parseInt(h.slice(5), 10);
        d1.grabIdx = idx;
        d1.grabStartX = x;
        d1.grabStartY = y;
        d1.grabMoved = false;
        d1.targetU = clamp(D1.yc - y, -D1.aMax, D1.aMax);
        return;
      }
      if (h === 'holdO:L' || h === 'holdO:R') {
        const side = h.endsWith(':L') ? 'L' : 'R';
        const cx = side === 'L'
          ? (hSt.shape === 'plane' ? CX_L + PLANE_X0 : CX_L)
          : (hSt.shape === 'plane' ? CX_R + PLANE_X0 : CX_R);
        const cy = hSt.shape === 'plane' ? clamp(y, HCY - PLANE_Y_HALF, HCY + PLANE_Y_HALF) : HCY;
        holdO = { side, cx, cy, x0: x, y0: y, pitch0: hSt.pitch, t: 0, moved: false, fired: false };
        return;
      }
      if (h === 'stage3d') {
        drag3d = { x0: x, y0: y, pitch0: hSt.pitch, moved: false };
      }
    },
    drag(h, x, y) {
      if (h && h.startsWith('bead:')) {
        if (Math.hypot(x - d1.grabStartX, y - d1.grabStartY) > 8) d1.grabMoved = true;
        if (d1.grabMoved) {
          d1.auto = false;
          d1.paused = false;
          d1.targetU = clamp(D1.yc - y, -D1.aMax, D1.aMax);
        }
        return;
      }
      if ((h === 'holdO:L' || h === 'holdO:R') && holdO) {
        const dy = y - holdO.y0;
        if (Math.hypot(x - holdO.x0, dy) > 16) holdO.moved = true;
        if (holdO.moved && holdO.side === 'L') {
          hSt.pitch = clamp(holdO.pitch0 - dy * 0.24, 30, 90);
          hSt.targetPitch = hSt.pitch;
        }
        return;
      }
      if (h === 'stage3d' && drag3d) {
        const dy = y - drag3d.y0;
        if (Math.hypot(x - drag3d.x0, dy) > 8) drag3d.moved = true;
        if (drag3d.moved) {
          hSt.pitch = clamp(drag3d.pitch0 - dy * 0.24, 30, 90);
          hSt.targetPitch = hSt.pitch;
        }
      }
    },
    release(h, T, cancelled = false) {
      if (h && h.startsWith('bead:')) {
        const wasMoved = d1.grabMoved;
        const idx = d1.grabIdx;
        d1.grabIdx = -1;
        d1.grabMoved = false;
        if (!cancelled && !wasMoved && idx === 0) {
          d1.auto = !d1.auto;
          d1.paused = false;
          if (d1.auto) {
            const s = clamp(d1.u[0] / D1.A, -1, 1);
            d1.phase = Math.asin(s);
            if (d1.v[0] < 0) d1.phase = Math.PI - d1.phase;
          }
        }
        return;
      }
      if (h === 'holdO:L' || h === 'holdO:R') {
        const ho = holdO;
        holdO = null;
        if (cancelled || !ho || ho.fired) return;
        if (ho.moved) {
          if (ho.side === 'L') pushH(T);
        } else if (ho.side === 'L') {
          triggerLeft(T);
        } else {
          triggerRight(T);
        }
        return;
      }
      if (h === 'stage3d' && drag3d) {
        const wasMoved = drag3d.moved;
        const x0 = drag3d.x0, y0 = drag3d.y0;
        drag3d = null;
        if (cancelled) return;
        if (wasMoved) {
          pushH(T);
        } else if (hSt.shape === 'circle' && Math.hypot(x0 - CX_L, y0 - HCY) < 62) {
          triggerLeft(T);
        } else if (hSt.shape === 'plane' && Math.abs(x0 - (CX_L + PLANE_X0)) < 68 && Math.abs(y0 - HCY) <= PLANE_Y_HALF + 36) {
          triggerLeft(T);
        }
      }
    },
    tap(x, y, T) {
      if (part === '1d') {
        if (x >= 140 && x <= 1350 && y >= 110 && y <= 880) {
          for (let i = 0; i < D1.n; i++) {
            if (Math.hypot(x - (D1.x0 + i * D1.stepX), y - (D1.yc - d1.u[i])) < 44) return;
          }
          d1.paused = !d1.paused;
        }
        return;
      }
      if (director?.active) return;
      applyH(T);
      const shapeId = segHit(x, y, H_SHAPE_SEG);
      if (shapeId) {
        if (hSt.shape !== shapeId) {
          hSt.shape = shapeId;
          hSt.waveTL = 0; hSt.runL = false;
          hSt.waveTR = 0; hSt.runR = false;
          hSt.paused = false;
          pushH(T);
        }
        return;
      }
      const densId = segHit(x, y, H_DENS_SEG);
      if (densId) {
        if (hSt.density !== densId) {
          hSt.density = densId;
          hSt.waveTL = 0; hSt.runL = false;
          hSt.waveTR = 0; hSt.runR = false;
          hSt.paused = false;
          pushH(T);
        }
        return;
      }
      if (hitRect(x, y, H_ENV_BTN)) {
        hSt.showEnv = !hSt.showEnv;
        pushH(T);
        return;
      }
      if (hitRect(x, y, H_PAUSE_BTN)) {
        hSt.paused = !hSt.paused;
        pushH(T);
        return;
      }
      if (hitRect(x, y, H_VIEW_BTN)) {
        hSt.targetPitch = hSt.targetPitch < 70 ? 90 : 38;
        pushH(T);
        return;
      }
      // 点击右图波源（圆心 O 或水平波源列）独立触发右图纯几何播放
      if (hSt.shape === 'circle' && Math.hypot(x - CX_R, y - HCY) < 62) {
        triggerRight(T);
      } else if (hSt.shape === 'plane' && Math.abs(x - (CX_R + PLANE_X0)) < 68 && Math.abs(y - HCY) <= PLANE_Y_HALF + 36) {
        triggerRight(T);
      }
    },
    togglePause(T) {
      if (part === '1d') {
        d1.paused = !d1.paused;
        api?.say(d1.paused ? '⏸ 已定格（双指继续）' : '▶ 继续');
        return true;
      }
      if (director?.active) {
        director.togglePause();
        return true;
      }
      applyH(T);
      hSt.paused = !hSt.paused;
      pushH(T);
      api?.say(hSt.paused ? '⏸ 已定格（双指继续）' : '▶ 继续');
      return true;
    },
    truncate(t) {
      ev = ev.filter(e => e.t <= t);
      if (part === '1d') {
        if (t <= 0.01) {
          d1.auto = true;
          d1.paused = false;
          d1.grabIdx = -1;
          d1.grabMoved = false;
          seed1DAuto(0);
        }
        return;
      }
      if (director?.active) director.stop();
      holdO = null;
      applyH(t);
      if (t <= 0.01) {
        hSt.pitch = hSt.targetPitch;
        hSt.waveTL = 0; hSt.runL = false;
        hSt.waveTR = 0; hSt.runR = false;
        drag3d = null;
      }
    },
  };
}
