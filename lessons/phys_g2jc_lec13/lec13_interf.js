// 第 13 讲 · 波的干涉两幕：
//   part = 'cond'   ：模块三「稳定干涉的条件」（1D 上下双轨质点链对照，进幕直出）
//   part = 'pattern'：模块四「波的干涉图样」（无框四周羽化 · 经典俯视标明波峰/波谷/加强/减弱 · 手指直接拨动 3D 立体与横截面视角）
import { TWO_PI, cond1DWave } from './lec13_math.js';
import { squirclePath } from '../../player/squircle.js';

const C = {
  accent: '#B81D2C', deep: '#8C2A2C', soft: '#D9635C',
  ink: '#2E1519', ink2: '#5E4A47', ink3: '#97817C',
  tint: '#F5DCC4', line: '#EFC0B8', bg: '#FDF6F0',
  gold: '#C27C0E', blue: '#2563eb', green: '#15803d',
};
const FONT = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';
const L = String.raw;

// ── 第 4 幕（1D 稳定干涉条件对照）几何与按钮 ──
const C_TOP = { x: 142, y: 112, w: 1226, h: 374, yc: 299, scaleY: 22.5 };
const C_BOT = { x: 142, y: 506, w: 1226, h: 374, yc: 693, scaleY: 20.5 };
const CX0 = 188, CX1 = 1326, X_MIN = -20, X_MAX = 20, N_BEADS = 81;
const COND_BTNS = [
  { id: 'reset', x: 148,  y: 916, w: 126, h: 50 },
  { id: 'slow',  x: 1056, y: 916, w: 132, h: 50 },
  { id: 'play',  x: 1200, y: 916, w: 132, h: 50 },
];

// ── 第 5 幕（无框羽化干涉图 + 手拨 3D 剖面）几何与极简 3 颗按钮 ──
const STAGE_CX = 760, STAGE_CY = 496;
const FIELD_RX = 540, FIELD_RY = 345; // 羽化椭圆半轴（严格落在 x: 136..1380, y: 96..888 内）
const LAM = 96;                        // 波长（世界逻辑单位）
const SRC_HALF_D = 128;                // 双波源半距 d/2 ≈ 1.33λ → d ≈ 2.67λ，出 5 条强线 + 6 条弱线，最经典清晰
const P_PERIOD = 3.0;                  // 振动周期（秒）
const AMP_3D = 38;                     // 单波 3D 柔和振幅（加强处 ±2A = ±76，温润丝滑水波不尖刺）
const PAT_BTNS = [
  { id: 'mode3d', x: 148, y: 916, w: 156, h: 50 },
  { id: 'lines',  x: 318, y: 916, w: 124, h: 50 },
  { id: 'pause',  x: 456, y: 916, w: 124, h: 50 },
  { id: 'screen', x: 594, y: 916, w: 136, h: 50 },
];
const SCREEN_HALF_W = 470;             // 强度接收屏半宽（平行于 S1-S2，类比双缝干涉光屏）
const SCREEN_Y_MIN = -305;             // 屏距上限（拉远，条纹变宽）
const SCREEN_Y_MAX = -130;             // 屏距下限（拉近，条纹变密）

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

export function lec13InterfBoard({ part = 'pattern' } = {}) {
  let api = null;
  let ev = [];
  const last = (type, T) => { let r = null; for (const e of ev) if (e.type === type && e.t <= T) r = e; return r; };
  const hitRect = (x, y, b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

  // ── 立体小球缓存贴图 ──
  const sprites = {};
  function sphereSprite(r, c0, c1) {
    const k = `${r}|${c0}`;
    if (sprites[k]) return sprites[k];
    const cv = document.createElement('canvas'); cv.width = cv.height = r * 4;
    const g = cv.getContext('2d');
    const grd = g.createRadialGradient(r * 2 - r * 0.32, r * 2 - r * 0.36, r * 0.1, r * 2, r * 2, r);
    grd.addColorStop(0, '#fff'); grd.addColorStop(0.24, c0); grd.addColorStop(1, c1);
    g.fillStyle = grd; g.beginPath(); g.arc(r * 2, r * 2, r, 0, TWO_PI); g.fill();
    return sprites[k] = cv;
  }

  function drawPill(ctx, x, y, w, h, label, active = false, color = C.accent, fz = 19) {
    ctx.save();
    squirclePath(ctx, x, y, w, h, 999);
    ctx.fillStyle = active ? color : 'rgba(255,255,255,.94)';
    ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = active ? color : C.line; ctx.stroke();
    ctx.restore();
    api.tex(ctx, label, x + w / 2, y + h * 0.65, { size: fz, weight: 700, align: 'center', color: active ? '#fff' : C.ink });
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
  function drawActionPill(ctx, b, label, fz = 18.5) {
    ctx.save();
    squirclePath(ctx, b.x, b.y, b.w, b.h, 999);
    ctx.fillStyle = '#FCECE7'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#E4A39A'; ctx.stroke();
    ctx.restore();
    drawBtnLabel(ctx, label, b.x + b.w / 2, b.y + b.h / 2, fz, C.deep);
  }
  function drawTogglePill(ctx, b, label, active = false, color = C.accent, fz = 18.5) {
    ctx.save();
    squirclePath(ctx, b.x, b.y, b.w, b.h, 999);
    ctx.fillStyle = active ? color : 'rgba(255,255,255,.92)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = active ? color : '#CEC5C0'; ctx.stroke();
    ctx.restore();
    drawBtnLabel(ctx, label, b.x + b.w / 2, b.y + b.h / 2, fz, active ? '#fff' : C.ink2);
  }

  // ════════════════════════════════════════════════════════════════════════
  // 第 4 幕：稳定干涉的条件（1D 无框开放上下双轨对照 · 进幕静止待点相遇）
  // ════════════════════════════════════════════════════════════════════════
  const cState = {
    playing: false,
    slow: false,
    trackIdx: -1,
    simT: 0,
  };
  const envTop = new Float32Array(N_BEADS);
  const envBot = new Float32Array(N_BEADS);
  const beadX = i => X_MIN + (i / (N_BEADS - 1)) * (X_MAX - X_MIN);
  const xToPx = x => CX0 + ((x - X_MIN) / (X_MAX - X_MIN)) * (CX1 - CX0);

  function clearEnv() { envTop.fill(0); envBot.fill(0); }
  function pushC(T) { ev.push({ t: T, type: 'cond', ...cState }); }
  function applyC(T) {
    const e = last('cond', T);
    if (e) {
      const { t: _t, type: _tp, simT: _st, ...rest } = e;
      Object.assign(cState, rest);
    } else {
      Object.assign(cState, { playing: false, slow: false, trackIdx: -1 });
    }
  }
  function sampleTop(x, st) {
    return cond1DWave(x, st, { lamL: 8, lamR: 8, ampL: 3, ampR: 3, v: 4, xL0: 0, xR0: 8, phaseR: 0 });
  }
  function sampleBot(x, st) {
    return cond1DWave(x, st, { lamL: 10, lamR: 8, ampL: 4, ampR: 3, v: 4, xL0: 0, xR0: 8, phaseR: 0 });
  }
  function updateEnvelopes(st) {
    for (let i = 0; i < N_BEADS; i++) {
      const xv = beadX(i);
      const wt = sampleTop(xv, st);
      if (wt.overlap) envTop[i] = Math.max(envTop[i], Math.abs(wt.y));
      const wb = sampleBot(xv, st);
      if (wb.overlap) envBot[i] = Math.max(envBot[i], Math.abs(wb.y));
    }
  }

  function drawCondTrack(ctx, box, title, tagColor, sampleFn, envArr, yTicks, st) {
    ctx.save();

    const x0px = xToPx(0);
    ctx.strokeStyle = 'rgba(46,21,25,.42)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(CX0 - 12, box.yc); ctx.lineTo(CX1 + 14, box.yc); ctx.stroke();
    ctx.fillStyle = 'rgba(46,21,25,.48)';
    ctx.beginPath(); ctx.moveTo(CX1 + 18, box.yc); ctx.lineTo(CX1 + 7, box.yc - 5); ctx.lineTo(CX1 + 7, box.yc + 5); ctx.closePath(); ctx.fill();

    const yTopAxis = box.y + 34, yBotAxis = box.y + box.h - 28;
    ctx.beginPath(); ctx.moveTo(x0px, yBotAxis); ctx.lineTo(x0px, yTopAxis); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x0px, yTopAxis - 6); ctx.lineTo(x0px - 5, yTopAxis + 5); ctx.lineTo(x0px + 5, yTopAxis + 5); ctx.closePath(); ctx.fill();

    ctx.font = `600 13px ${FONT}`; ctx.fillStyle = C.ink3; ctx.textAlign = 'center';
    for (let xv = -16; xv <= 16; xv += 4) {
      if (xv === 0) continue;
      const px = xToPx(xv);
      ctx.strokeStyle = 'rgba(46,21,25,.26)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(px, box.yc - 4); ctx.lineTo(px, box.yc + 4); ctx.stroke();
      ctx.fillText(String(xv), px, box.yc + 18);
    }
    ctx.textAlign = 'right';
    for (const yv of yTicks) {
      const py = box.yc - yv * box.scaleY;
      ctx.strokeStyle = 'rgba(46,21,25,.26)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x0px - 4, py); ctx.lineTo(x0px + 4, py); ctx.stroke();
      ctx.fillText(String(yv), x0px - 8, py + 4);
    }

    ctx.textAlign = 'left'; ctx.font = `700 19px ${FONT}`; ctx.fillStyle = tagColor;
    ctx.fillText(title, box.x + 12, box.y + 34);

    const sprNormal = sphereSprite(6.5, '#B86B35', '#4E2209');
    const sprTrack  = sphereSprite(9.5, '#F43F5E', '#8C101E');
    for (let i = 0; i < N_BEADS; i++) {
      const xv = beadX(i);
      const px = xToPx(xv);
      const w = sampleFn(xv, st);
      const py = box.yc - w.y * box.scaleY;
      if (i === cState.trackIdx) {
        const envV = envArr[i];
        if (envV > 0.05) {
          ctx.save();
          ctx.strokeStyle = 'rgba(184,29,44,.32)'; ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(px, box.yc - envV * box.scaleY);
          ctx.lineTo(px, box.yc + envV * box.scaleY);
          ctx.stroke();
          ctx.restore();
        }
        ctx.drawImage(sprTrack, px - 19, py - 19, 38, 38);
        ctx.font = `700 16px ${FONT}`; ctx.fillStyle = C.accent; ctx.textAlign = 'left';
        const lx = px > CX1 - 190 ? px - 175 : px + 14;
        ctx.fillText(`x=${xv.toFixed(1)}  y=${w.y.toFixed(1)}`, lx, box.y + 34);
      } else {
        ctx.drawImage(sprNormal, px - 13, py - 13, 26, 26);
      }
    }
    ctx.restore();
  }

  function renderCond(ctx, T) {
    applyC(T);
    drawCondTrack(ctx, C_TOP, '同频 · 相位差恒定（f₁ = f₂，λ₁ = λ₂）', C.blue, sampleTop, envTop, [-6, -3, 3, 6], cState.simT);

    // 上下双轨间极淡自然渐变分隔线（无硬边框）
    ctx.save();
    const divG = ctx.createLinearGradient(148, 0, 1332, 0);
    divG.addColorStop(0, 'rgba(94,74,71,0)');
    divG.addColorStop(0.1, 'rgba(94,74,71,.16)');
    divG.addColorStop(0.9, 'rgba(94,74,71,.16)');
    divG.addColorStop(1, 'rgba(94,74,71,0)');
    ctx.strokeStyle = divG; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(148, 496); ctx.lineTo(1332, 496); ctx.stroke();
    ctx.restore();

    drawCondTrack(ctx, C_BOT, '异频（f₁ ≠ f₂，λ₁ ≠ λ₂，同介质波速同）', C.accent, sampleBot, envBot, [-7, -4, 4, 7], cState.simT);

    drawActionPill(ctx, COND_BTNS[0], '重置分离');
    drawTogglePill(ctx, COND_BTNS[1], '0.4× 慢放', cState.slow, C.ink2);
    drawTogglePill(ctx, COND_BTNS[2], cState.playing ? '⏸ 定格' : '▶ 相遇', cState.playing, C.accent);
  }

  // ════════════════════════════════════════════════════════════════════════
  // 第 5 幕：极简无框羽化干涉图 + 手拨 3D 立体波面与横截面
  // ════════════════════════════════════════════════════════════════════════
  const pState = {
    pitch: 90,          // 俯仰角：90°=正俯视经典图，22°=3D横截面，10°=极限侧视
    targetPitch: 90,
    yaw: 0,             // 水平旋转角（-65°..65°）
    targetYaw: 0,
    showLines: false,   // 强弱双曲线（默认先亮交点，一键展开整条加强/减弱线）
    showScreen: false,  // 水波强度接收屏（类比光的双缝干涉明暗条纹光屏）
    screenY: -268,      // 接收屏世界 Y 坐标（支持上下拖动实时改变屏距 L）
    pause: false,
    simT: 0,
    hasTilted: false,
  };
  let dragCam = null;
  let dragScreen = null;

  function pushP(T) {
    ev.push({
      t: T, type: 'pat',
      targetPitch: pState.targetPitch,
      targetYaw: pState.targetYaw,
      showLines: pState.showLines,
      showScreen: pState.showScreen,
      screenY: pState.screenY,
      pause: pState.pause,
      hasTilted: pState.hasTilted,
    });
  }
  function applyP(T) {
    const e = last('pat', T);
    if (e) {
      pState.targetPitch = e.targetPitch;
      pState.targetYaw = e.targetYaw;
      pState.showLines = e.showLines;
      pState.showScreen = Boolean(e.showScreen);
      if (!dragScreen) pState.screenY = e.screenY ?? -268;
      pState.pause = e.pause;
      pState.hasTilted = e.hasTilted;
    } else {
      pState.targetPitch = 90;
      pState.targetYaw = 0;
      pState.showLines = false;
      pState.showScreen = false;
      if (!dragScreen) pState.screenY = -268;
      pState.pause = false;
      pState.hasTilted = false;
    }
  }

  // ── 离屏羽化画布（供 2D 经典俯视图四周平滑淡入暖纸底） ──
  const WF_W = 1140, WF_H = 740;
  let wfCv = null, wfCtx = null, maskCv = null;
  function ensureWfCanvas() {
    if (wfCv) return;
    wfCv = document.createElement('canvas'); wfCv.width = WF_W; wfCv.height = WF_H;
    wfCtx = wfCv.getContext('2d');
    maskCv = document.createElement('canvas'); maskCv.width = WF_W; maskCv.height = WF_H;
    const mg = maskCv.getContext('2d');
    mg.save();
    mg.translate(WF_W / 2, WF_H / 2);
    mg.scale(1, WF_H / WF_W);
    const R = WF_W / 2;
    const grd = mg.createRadialGradient(0, 0, R * 0.54, 0, 0, R * 0.99);
    grd.addColorStop(0,    'rgba(0,0,0,1)');
    grd.addColorStop(0.55, 'rgba(0,0,0,0.92)');
    grd.addColorStop(0.82, 'rgba(0,0,0,0.36)');
    grd.addColorStop(1,    'rgba(0,0,0,0)');
    mg.fillStyle = grd;
    mg.beginPath(); mg.arc(0, 0, R, 0, TWO_PI); mg.fill();
    mg.restore();
  }

  // ── 3D 透视投影（右手法则：X 向右，Y 向屏幕下方/前倾，Z 垂直波面向上） ──
  const FOCAL = 1480;
  function makeProjector(pitchDeg, yawDeg) {
    const pRad = (pitchDeg * Math.PI) / 180;
    const yRad = (yawDeg * Math.PI) / 180;
    const sp = Math.sin(pRad), cp = Math.cos(pRad);
    const sy = Math.sin(yRad), cy = Math.cos(yRad);
    const scaleBase = 1.0 - 0.08 * (1 - sp); // 倾斜时微缩防左右角超界
    return (wx, wy, wz = 0) => {
      // 先绕 Z 轴水平旋转 yaw
      const rx = wx * cy - wy * sy;
      const ry = wx * sy + wy * cy;
      // 再绕 X 轴俯仰：pitch=90° 时 screenY = ry, depth = -wz
      const screenY0 = ry * sp - wz * cp;
      const camZ = ry * cp + wz * sp; // camZ > 0 靠近观众，camZ < 0 远离观众
      const persp = FOCAL / (FOCAL - camZ);
      const sx = STAGE_CX + rx * scaleBase * persp;
      const sy2 = STAGE_CY + screenY0 * scaleBase * persp;
      return { sx, sy: sy2, depth: camZ, persp };
    };
  }

  // ── 径向羽化权重（保证 3D 波面与 2D 交点边缘平滑消隐） ──
  function radialFade(wx, wy) {
    const rn = Math.hypot(wx / (FIELD_RX * 0.96), wy / (FIELD_RY * 0.96));
    return 1 - smoothstep(0.56, 1.0, rn);
  }

  // ── 物理场高度：同相双源余弦叠加（波峰=cos=+1，波谷=cos=-1） ──
  function waveZ(wx, wy, phaseRad) {
    const r1 = Math.hypot(wx + SRC_HALF_D, wy);
    const r2 = Math.hypot(wx - SRC_HALF_D, wy);
    const k = TWO_PI / LAM;
    const a1 = 1 / Math.sqrt(1 + r1 / 420);
    const a2 = 1 / Math.sqrt(1 + r2 / 420);
    const z1 = a1 * Math.cos(k * r1 - phaseRad);
    const z2 = a2 * Math.cos(k * r2 - phaseRad);
    return (z1 + z2) * AMP_3D;
  }

  // ── 求解双圆交点（精确得到实-实波峰加强、虚-虚波谷加强、实-虚减弱交点） ──
  function circleIntersections(r1, r2) {
    const d = SRC_HALF_D * 2;
    if (r1 + r2 <= d + 1 || Math.abs(r1 - r2) >= d - 1) return [];
    const x = (r1 * r1 - r2 * r2) / (2 * d);
    const h2 = r1 * r1 - (x + SRC_HALF_D) * (x + SRC_HALF_D);
    if (h2 < 0) return [];
    const h = Math.sqrt(h2);
    return h < 2 ? [[x, 0]] : [[x, h], [x, -h]];
  }

  // ── 绘制双曲线（加强 = λ/2 偶数倍朱红实线，减弱 = λ/2 奇数倍青蓝虚线），支持 2D 离屏或 3D 基底投影 ──
  // 严格双曲线方程：|r₁ - r₂| = 2a = |halfK|·(λ/2) ⇒ a = |halfK|·(λ/4)
  function drawHyperbolas(g, projFn, alpha) {
    if (alpha <= 0.01) return;
    const c = SRC_HALF_D;
    const maxHalfK = Math.floor((2 * c) / (LAM / 2));
    g.save();
    g.globalAlpha *= alpha;
    const drawCurve = (halfK, isConstructive) => {
      const a = Math.abs(halfK) * (LAM / 4);
      if (a >= c - 2) return;
      g.strokeStyle = isConstructive ? 'rgba(184,29,44,0.86)' : 'rgba(37,99,235,0.80)';
      g.lineWidth = isConstructive ? 3.0 : 2.5;
      g.setLineDash(isConstructive ? [] : [9, 6]);
      if (a < 1) {
        // 中垂线 x = 0（Δr = 0，λ/2 的 0 偶数倍加强线）
        g.beginPath();
        for (let wy = -FIELD_RY; wy <= FIELD_RY; wy += 12) {
          const p = projFn(0, wy, 0);
          wy === -FIELD_RY ? g.moveTo(p.sx, p.sy) : g.lineTo(p.sx, p.sy);
        }
        g.stroke();
        return;
      }
      const b = Math.sqrt(c * c - a * a);
      const sgn = halfK > 0 ? 1 : -1;
      g.beginPath();
      let started = false;
      for (let t = -2.8; t <= 2.8; t += 0.04) {
        const wx = sgn * a * Math.cosh(t);
        const wy = b * Math.sinh(t);
        if (Math.hypot(wx / FIELD_RX, wy / FIELD_RY) > 1.04) { started = false; continue; }
        const p = projFn(wx, wy, 0);
        if (!started) { g.moveTo(p.sx, p.sy); started = true; } else g.lineTo(p.sx, p.sy);
      }
      g.stroke();
    };
    for (let m = -maxHalfK; m <= maxHalfK; m++) {
      if (m % 2 === 0) drawCurve(m, true);
    }
    for (let m = -maxHalfK; m <= maxHalfK; m++) {
      if (Math.abs(m) % 2 === 1) drawCurve(m, false);
    }
    g.setLineDash([]);
    g.restore();
  }

  // ── 渲染经典 2D 俯视图（带四周羽化 + 清晰标明波峰/波谷/加强/减弱） ──
  function renderTopDown(ctx, phaseCycles, alpha) {
    if (alpha <= 0.01) return;
    ensureWfCanvas();
    const g = wfCtx;
    g.clearRect(0, 0, WF_W, WF_H);
    const ox = WF_W / 2, oy = WF_H / 2;
    const toLocal = (wx, wy) => ({ sx: ox + wx, sy: oy + wy });

    // 1. 两列相干同心圆（实线 = 波峰，虚线 = 波谷）
    const maxR = Math.hypot(FIELD_RX + SRC_HALF_D, FIELD_RY) + LAM;
    const peaks = [], troughs = [];
    for (let n = 0; n < 10; n++) {
      const rp = (n + phaseCycles) * LAM;
      const rt = (n + phaseCycles + 0.5) * LAM;
      if (rp > 6 && rp < maxR) peaks.push(rp);
      if (rt > 6 && rt < maxR) troughs.push(rt);
    }

    const drawSourceRings = sx => {
      // 虚线波谷
      g.save();
      g.strokeStyle = pState.showLines ? 'rgba(94,74,71,0.34)' : 'rgba(94,74,71,0.48)';
      g.lineWidth = 1.9;
      g.setLineDash([8, 7]);
      for (const r of troughs) {
        g.beginPath(); g.arc(ox + sx, oy, r, 0, TWO_PI); g.stroke();
      }
      g.setLineDash([]);
      // 实线波峰
      g.strokeStyle = pState.showLines ? 'rgba(46,21,25,0.52)' : 'rgba(46,21,25,0.78)';
      g.lineWidth = 2.4;
      for (const r of peaks) {
        g.beginPath(); g.arc(ox + sx, oy, r, 0, TWO_PI); g.stroke();
      }
      g.restore();
    };
    drawSourceRings(-SRC_HALF_D);
    drawSourceRings(+SRC_HALF_D);

    // 2. 若开启强弱线，在同心圆之上、交点之下画出醒目的双曲线族（加强实线 + 减弱虚线）
    if (pState.showLines) {
      drawHyperbolas(g, (wx, wy) => toLocal(wx, wy), 0.96);
    }

    // 3. 标出加强点（峰+峰实心朱红点、谷+谷空心朱红环）与减弱点（峰+谷青蓝 ×）
    // 峰+峰（实心红点）
    for (const r1 of peaks) {
      for (const r2 of peaks) {
        for (const [wx, wy] of circleIntersections(r1, r2)) {
          if (Math.hypot(wx / FIELD_RX, wy / FIELD_RY) > 0.96) continue;
          g.save();
          g.fillStyle = C.accent;
          g.beginPath(); g.arc(ox + wx, oy + wy, 6.2, 0, TWO_PI); g.fill();
          g.strokeStyle = '#FDF6F0'; g.lineWidth = 1.8; g.stroke();
          g.restore();
        }
      }
    }
    // 谷+谷（空心红环，白底红边）
    for (const r1 of troughs) {
      for (const r2 of troughs) {
        for (const [wx, wy] of circleIntersections(r1, r2)) {
          if (Math.hypot(wx / FIELD_RX, wy / FIELD_RY) > 0.96) continue;
          g.save();
          g.fillStyle = '#FDF6F0';
          g.strokeStyle = C.accent; g.lineWidth = 2.6;
          g.beginPath(); g.arc(ox + wx, oy + wy, 5.8, 0, TWO_PI); g.fill(); g.stroke();
          g.restore();
        }
      }
    }
    // 峰+谷（青蓝 ×）
    const drawCross = (px, py) => {
      const s = 4.6;
      g.beginPath();
      g.moveTo(px - s, py - s); g.lineTo(px + s, py + s);
      g.moveTo(px + s, py - s); g.lineTo(px - s, py + s);
      g.stroke();
    };
    g.save();
    g.strokeStyle = C.blue; g.lineWidth = 2.4; g.lineCap = 'round';
    for (const r1 of peaks) {
      for (const r2 of troughs) {
        for (const [wx, wy] of circleIntersections(r1, r2)) {
          if (Math.hypot(wx / FIELD_RX, wy / FIELD_RY) > 0.96) continue;
          drawCross(ox + wx, oy + wy);
        }
      }
    }
    for (const r1 of troughs) {
      for (const r2 of peaks) {
        for (const [wx, wy] of circleIntersections(r1, r2)) {
          if (Math.hypot(wx / FIELD_RX, wy / FIELD_RY) > 0.96) continue;
          drawCross(ox + wx, oy + wy);
        }
      }
    }
    g.restore();

    // 4. 波源 S1 / S2（带暖纸白光晕描边，任何波前经过都不压字）
    for (const [sx, lbl] of [[-SRC_HALF_D, 'S₁'], [SRC_HALF_D, 'S₂']]) {
      const spr = sphereSprite(11, '#E0485A', '#7A0E1A');
      g.drawImage(spr, ox + sx - 22, oy - 22, 44, 44);
      g.save();
      g.font = `800 18px ${FONT}`; g.textAlign = 'center';
      g.lineWidth = 4.5; g.strokeStyle = 'rgba(253,246,240,0.92)'; g.lineJoin = 'round';
      g.strokeText(lbl, ox + sx, oy + 30);
      g.fillStyle = C.ink;
      g.fillText(lbl, ox + sx, oy + 30);
      g.restore();
    }

    // 5. 四周椭圆径向羽化遮罩（自然融入暖纸底，无硬框）
    g.save();
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(maskCv, 0, 0);
    g.restore();

    // 合成到主画布
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.drawImage(wfCv, STAGE_CX - WF_W / 2, STAGE_CY - WF_H / 2);
    ctx.restore();

    // 6. 极简外围标注（开启强弱线且未开强度屏时，精准落在各双曲线分支上方标注「加强 / 减弱」）
    if (pState.showLines && !pState.showScreen && alpha > 0.35) {
      const haloText = (txt, tx, ty, col) => {
        ctx.lineWidth = 4.5; ctx.strokeStyle = 'rgba(253,246,240,0.95)'; ctx.lineJoin = 'round';
        ctx.strokeText(txt, tx, ty);
        ctx.fillStyle = col;
        ctx.fillText(txt, tx, ty);
      };
      const c = SRC_HALF_D;
      const hypX = (halfK, wy) => {
        const a = Math.abs(halfK) * (LAM / 4);
        if (a < 0.5) return 0;
        const b = Math.sqrt(c * c - a * a);
        return Math.sign(halfK) * a * Math.sqrt(1 + (wy * wy) / (b * b));
      };
      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.font = `700 15.5px ${FONT}`; ctx.textAlign = 'center';
      haloText('加强', STAGE_CX, STAGE_CY - 296, C.accent);
      haloText('减弱', STAGE_CX + hypX(-1, -280), STAGE_CY - 280, C.blue);
      haloText('减弱', STAGE_CX + hypX(+1, -280), STAGE_CY - 280, C.blue);
      haloText('加强', STAGE_CX + hypX(-2, -264), STAGE_CY - 264, C.accent);
      haloText('加强', STAGE_CX + hypX(+2, -264), STAGE_CY - 264, C.accent);
      haloText('减弱', STAGE_CX + hypX(-3, -242), STAGE_CY - 242, C.blue);
      haloText('减弱', STAGE_CX + hypX(+3, -242), STAGE_CY - 242, C.blue);
      haloText('加强', STAGE_CX + hypX(-4, -214), STAGE_CY - 214, C.accent);
      haloText('加强', STAGE_CX + hypX(+4, -214), STAGE_CY - 214, C.accent);
      ctx.restore();
    }
  }

  // ── 水波强度接收屏（风格 A · 暖纸朱红学术同源风：精确波程差 I(x) ∝ cos²(πΔr/λ)） ──
  function screenIntensity(wx, wy) {
    const r1 = Math.hypot(wx + SRC_HALF_D, wy);
    const r2 = Math.hypot(wx - SRC_HALF_D, wy);
    const dr = Math.abs(r1 - r2);
    const c = Math.cos((Math.PI * dr) / LAM);
    const env = 0.78 + 0.22 / (1 + (wx * wx) / (560 * 560));
    return c * c * env;
  }
  function fringeRGB(v, alpha = 1) {
    const t = Math.pow(clamp(v, 0, 1), 0.9);
    // 暖米白 (#FAF5F0) → 柔和珊瑚粉 (#E28A88) → 课件原生朱红 (#B81D2C) → 深绯红 (#981523)
    let r, g, b;
    if (t < 0.45) {
      const u = t / 0.45;
      r = Math.round(250 - u * 22);
      g = Math.round(245 - u * 102);
      b = Math.round(240 - u * 102);
    } else {
      const u = (t - 0.45) / 0.55;
      r = Math.round(228 - u * 66);
      g = Math.round(143 - u * 124);
      b = Math.round(138 - u * 103);
    }
    return alpha >= 0.999 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
  }
  function screenOrderX(halfK, wy) {
    const c = SRC_HALF_D;
    const a = Math.abs(halfK) * (LAM / 4);
    if (a < 0.5) return 0;
    if (a >= c - 2) return null;
    const b = Math.sqrt(c * c - a * a);
    return Math.sign(halfK) * a * Math.sqrt(1 + (wy * wy) / (b * b));
  }

  function drawIntensityScreen2D(ctx, alpha) {
    if (!pState.showScreen || alpha <= 0.01) return;
    const wy = pState.screenY;
    const sy = STAGE_CY + wy;
    const x0 = STAGE_CX - SCREEN_HALF_W;
    const w = SCREEN_HALF_W * 2;
    const frameH = 34;
    const pad = 3;
    const curveH = 48;
    const N = 220;

    ctx.save();
    ctx.globalAlpha *= alpha;

    // 1. 通透无底罩的强度分布曲线 I(x)（紧贴屏顶，完全融入暖纸画布）
    const baseY = sy - 7;
    ctx.save();
    ctx.strokeStyle = 'rgba(151,129,124,0.34)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(x0 + 4, baseY); ctx.lineTo(x0 + w - 4, baseY); ctx.stroke();
    ctx.setLineDash([]);

    const pts = [];
    for (let i = 0; i <= N; i++) {
      const wx = -SCREEN_HALF_W + (i / N) * w;
      const I = screenIntensity(wx, wy);
      pts.push([STAGE_CX + wx, baseY - I * curveH]);
    }
    const fg = ctx.createLinearGradient(0, baseY - curveH, 0, baseY);
    fg.addColorStop(0, 'rgba(184,29,44,0.22)');
    fg.addColorStop(1, 'rgba(184,29,44,0.01)');
    ctx.beginPath();
    ctx.moveTo(x0, baseY);
    for (const [px, py] of pts) ctx.lineTo(px, py);
    ctx.lineTo(x0 + w, baseY);
    ctx.closePath();
    ctx.fillStyle = fg;
    ctx.fill();

    ctx.strokeStyle = C.accent;
    ctx.lineWidth = 2.3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.stroke();

    // 级次标注（带暖纸细描边，轻盈清晰）
    ctx.font = `700 13.5px ${FONT}`;
    ctx.textAlign = 'center';
    for (const k of [-2, -1, 0, 1, 2]) {
      const wx = screenOrderX(k * 2, wy);
      if (wx == null || Math.abs(wx) > SCREEN_HALF_W - 24) continue;
      const px = STAGE_CX + wx;
      const py = baseY - screenIntensity(wx, wy) * curveH;
      ctx.fillStyle = C.accent;
      ctx.beginPath(); ctx.arc(px, py, 3.2, 0, TWO_PI); ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(253,246,240,0.96)'; ctx.lineJoin = 'round';
      const lbl = k === 0 ? 'k=0 中央最强' : `k=${k > 0 ? '+' : ''}${k}`;
      ctx.strokeText(lbl, px, py - 8);
      ctx.fillText(lbl, px, py - 8);
    }
    ctx.restore();

    // 2. 与底部按钮同款的柔白细边暖纸屏框 + 内部朱红浓淡条纹带
    ctx.save();
    ctx.shadowColor = 'rgba(94,27,34,0.09)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    squirclePath(ctx, x0, sy, w, frameH, 12);
    ctx.fill();
    ctx.restore();

    ctx.save();
    squirclePath(ctx, x0 + pad, sy + pad, w - pad * 2, frameH - pad * 2, 9);
    ctx.clip();
    const innerX0 = x0 + pad, innerW = w - pad * 2, innerH = frameH - pad * 2;
    const segW = innerW / N + 0.8;
    for (let i = 0; i < N; i++) {
      const wx = -SCREEN_HALF_W + ((i + 0.5) / N) * w;
      ctx.fillStyle = fringeRGB(screenIntensity(wx, wy));
      ctx.fillRect(innerX0 + (i / N) * innerW, sy + pad, segW, innerH);
    }
    ctx.restore();

    // 纤细暖粉灰外框（与课件胶囊同源）
    ctx.strokeStyle = dragScreen ? C.accent : '#DFB8B0';
    ctx.lineWidth = dragScreen ? 2.2 : 1.7;
    squirclePath(ctx, x0, sy, w, frameH, 12);
    ctx.stroke();

    // 开启「强弱线」时在屏底缘标出红加强/蓝减弱精准对应点
    if (pState.showLines) {
      for (let m = -5; m <= 5; m++) {
        const wx = screenOrderX(m, wy);
        if (wx == null || Math.abs(wx) > SCREEN_HALF_W - 8) continue;
        const px = STAGE_CX + wx;
        const isBright = m % 2 === 0;
        ctx.fillStyle = isBright ? C.accent : C.blue;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(px, sy + frameH, isBright ? 4.4 : 3.6, 0, TWO_PI); ctx.fill(); ctx.stroke();
      }
    }

    // 左右轻巧提示与实时屏距读数
    ctx.font = `600 13.5px ${FONT}`;
    ctx.textBaseline = 'middle';
    const lLam = (Math.abs(wy) / LAM).toFixed(1);
    const pill = (tx, align, txt, col) => {
      ctx.textAlign = align;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(253,246,240,0.95)'; ctx.lineJoin = 'round';
      ctx.strokeText(txt, tx, sy + frameH / 2);
      ctx.fillStyle = col;
      ctx.fillText(txt, tx, sy + frameH / 2);
    };
    pill(x0 - 12, 'right', '↕ 拖屏距', C.ink2);
    pill(x0 + w + 12, 'left', `L = ${lLam}λ`, C.deep);

    ctx.restore();
  }

  function drawIntensityScreen3D(ctx, phaseRad, proj, alpha) {
    if (!pState.showScreen || alpha <= 0.01) return;
    const wy = pState.screenY;
    const zBot = -46, zTop = 94;
    const N = 136;
    const w = SCREEN_HALF_W * 2;

    ctx.save();
    ctx.globalAlpha *= alpha;

    // 1. 暖纸柔光立体接收屏（与 3D 暖红/青蓝水波完全同源，无突兀黑块）
    for (let i = 0; i < N; i++) {
      const wx0 = -SCREEN_HALF_W + (i / N) * w;
      const wx1 = -SCREEN_HALF_W + ((i + 1) / N) * w;
      const wxM = (wx0 + wx1) * 0.5;
      const p00 = proj(wx0, wy, zBot);
      const p10 = proj(wx1, wy, zBot);
      const p11 = proj(wx1, wy, zTop);
      const p01 = proj(wx0, wy, zTop);
      ctx.fillStyle = fringeRGB(screenIntensity(wxM, wy), 0.88);
      ctx.beginPath();
      ctx.moveTo(p00.sx, p00.sy);
      ctx.lineTo(p10.sx, p10.sy);
      ctx.lineTo(p11.sx, p11.sy);
      ctx.lineTo(p01.sx, p01.sy);
      ctx.closePath();
      ctx.fill();
    }

    // 纤细暖灰玻璃边框
    const cBL = proj(-SCREEN_HALF_W, wy, zBot);
    const cBR = proj(SCREEN_HALF_W, wy, zBot);
    const cTR = proj(SCREEN_HALF_W, wy, zTop);
    const cTL = proj(-SCREEN_HALF_W, wy, zTop);
    ctx.strokeStyle = 'rgba(160,118,112,0.72)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(cBL.sx, cBL.sy); ctx.lineTo(cBR.sx, cBR.sy);
    ctx.lineTo(cTR.sx, cTR.sy); ctx.lineTo(cTL.sx, cTL.sy);
    ctx.closePath();
    ctx.stroke();

    // 2. 屏面水波实时拍打轮廓线（带暖白细边，加强浓红处大幅起伏、减弱浅白处稳稳不动）
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const wx = -SCREEN_HALF_W + (i / N) * w;
      const wz = waveZ(wx, wy, phaseRad) * Math.max(0.35, radialFade(wx, wy));
      const p = proj(wx, wy, wz);
      i === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy);
    }
    ctx.strokeStyle = 'rgba(255,252,248,0.92)';
    ctx.lineWidth = 4.2;
    ctx.stroke();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 1.9;
    ctx.stroke();

    // 3. 屏顶立体强度曲线 I(x)
    ctx.strokeStyle = C.accent;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const wx = -SCREEN_HALF_W + (i / N) * w;
      const I = screenIntensity(wx, wy);
      const p = proj(wx, wy, zTop + 8 + I * 50);
      i === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy);
    }
    ctx.stroke();

    // 屏顶标示
    const pTopC = proj(0, wy, zTop + 70);
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(253,246,240,0.96)'; ctx.lineJoin = 'round';
    const title3d = `水波强度屏（L = ${(Math.abs(wy) / LAM).toFixed(1)}λ · 类比双缝干涉光屏）`;
    ctx.strokeText(title3d, pTopC.sx, pTopC.sy);
    ctx.fillStyle = C.deep;
    ctx.fillText(title3d, pTopC.sx, pTopC.sy);

    ctx.restore();
  }

  // ── 渲染可手拨 3D 立体波面与真横截面剖面（高密丝滑网格 + 前缘切开 + 暖纸羽化） ──
  const NX3 = 68, NY3 = 44;
  const gridPts = Array.from({ length: NY3 + 1 }, () => new Array(NX3 + 1));

  function render3DSurface(ctx, phaseRad, proj, alpha, pitchDeg) {
    if (alpha <= 0.01) return;
    const cutAlpha = smoothstep(74, 44, pitchDeg);
    const yCut = 152;
    const xMin = -FIELD_RX * 0.92, xMax = FIELD_RX * 0.92;
    const yMin = pState.showScreen ? pState.screenY : (-FIELD_RY * 0.88);
    // 进入横截面视角时，平滑把前缘裁切到 yCut，像切开一片真实水波横断面，无前景遮挡！
    const yMax = FIELD_RY * 0.88 + (yCut - FIELD_RY * 0.88) * cutAlpha;
    const dx = (xMax - xMin) / NX3;
    const dy = (yMax - yMin) / NY3;

    // 0. 若开启强度屏，先在波面后沿绘制真实竖立的 3D 光学接收屏（严格在所有水波网格后方，零遮挡穿模）
    if (pState.showScreen) {
      drawIntensityScreen3D(ctx, phaseRad, proj, alpha);
    }

    // 1. 计算 3D 波面顶点与投影坐标
    for (let j = 0; j <= NY3; j++) {
      const wy = yMin + j * dy;
      for (let i = 0; i <= NX3; i++) {
        const wx = xMin + i * dx;
        const fade = radialFade(wx, wy);
        const wz = fade > 0.005 ? waveZ(wx, wy, phaseRad) * fade : 0;
        const p = proj(wx, wy, wz);
        gridPts[j][i] = { wx, wy, wz, fade, sx: p.sx, sy: p.sy, depth: p.depth };
      }
    }

    // 2. 基底 z=0 上的强弱双曲线（与立体波腹/波节精准对应）
    if (pState.showLines) {
      drawHyperbolas(ctx, (wx, wy) => proj(wx, wy, 0), alpha * 0.58);
    }

    // 3. 收集并按深度从远到近排序（画家算法）
    const quads = [];
    for (let j = 0; j < NY3; j++) {
      for (let i = 0; i < NX3; i++) {
        const a = gridPts[j][i], b = gridPts[j][i + 1], c = gridPts[j + 1][i + 1], d = gridPts[j + 1][i];
        const fAvg = (a.fade + b.fade + c.fade + d.fade) * 0.25;
        if (fAvg < 0.03) continue;
        const zAvg = (a.wz + b.wz + c.wz + d.wz) * 0.25;
        const depth = (a.depth + b.depth + c.depth + d.depth) * 0.25;
        const dzdx = (b.wz - a.wz) / dx;
        const dzdy = (d.wz - a.wz) / dy;
        const shade = clamp(0.84 - dzdx * 0.24 - dzdy * 0.18, 0.52, 1.12);
        quads.push({ a, b, c, d, fAvg, zAvg, depth, shade });
      }
    }
    quads.sort((p, q) => p.depth - q.depth);

    ctx.save();
    ctx.globalAlpha *= alpha;

    // 4. 绘制羽化丝滑 3D 水波曲面（波峰暖珊瑚红隆起，波谷清透靛蓝凹陷，零面暖纸柔和）
    for (const q of quads) {
      const zn = clamp(q.zAvg / (AMP_3D * 1.55), -1, 1);
      let r, g, b;
      if (zn >= 0) {
        const t = Math.pow(zn, 0.82);
        r = Math.round((253 - t * 62) * q.shade);
        g = Math.round((246 - t * 184) * q.shade);
        b = Math.round((238 - t * 172) * q.shade);
      } else {
        const t = Math.pow(-zn, 0.82);
        r = Math.round((253 - t * 195) * q.shade);
        g = Math.round((246 - t * 128) * q.shade);
        b = Math.round((238 + t * 12) * q.shade);
      }
      r = clamp(r, 0, 255); g = clamp(g, 0, 255); b = clamp(b, 0, 255);
      const cellA = clamp(q.fAvg * (0.26 + 0.58 * Math.abs(zn)), 0.04, 0.84);

      ctx.beginPath();
      ctx.moveTo(q.a.sx, q.a.sy);
      ctx.lineTo(q.b.sx, q.b.sy);
      ctx.lineTo(q.c.sx, q.c.sy);
      ctx.lineTo(q.d.sx, q.d.sy);
      ctx.closePath();
      ctx.fillStyle = `rgba(${r},${g},${b},${cellA.toFixed(3)})`;
      ctx.fill();

      ctx.strokeStyle = `rgba(94,74,71,${(q.fAvg * 0.065).toFixed(3)})`;
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }

    // 5. 波源 S1 / S2 立体标记
    for (const [sx, lbl] of [[-SRC_HALF_D, 'S₁'], [SRC_HALF_D, 'S₂']]) {
      const zs = waveZ(sx, 0, phaseRad) * radialFade(sx, 0);
      const p0 = proj(sx, 0, 0);
      const ps = proj(sx, 0, zs);
      ctx.strokeStyle = 'rgba(184,29,44,0.32)'; ctx.lineWidth = 1.8; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(p0.sx, p0.sy); ctx.lineTo(ps.sx, ps.sy); ctx.stroke();
      ctx.setLineDash([]);
      const spr = sphereSprite(8.5, '#E0485A', '#7A0E1A');
      ctx.drawImage(spr, ps.sx - 17, ps.sy - 17, 34, 34);
      ctx.font = `800 16px ${FONT}`; ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(253,246,240,0.92)'; ctx.lineJoin = 'round';
      ctx.strokeText(lbl, p0.sx, p0.sy + 24);
      ctx.fillStyle = C.ink;
      ctx.fillText(lbl, p0.sx, p0.sy + 24);
    }

    // 6. 前缘真横截面剖析带（干净切开，红球加强起伏 vs 蓝圈减弱不动零遮挡！）
    if (cutAlpha > 0.02) {
      const cutSteps = 140;
      const xA = -FIELD_RX * 0.78, xB = FIELD_RX * 0.78;
      const topPts = [], basePts = [];
      for (let i = 0; i <= cutSteps; i++) {
        const wx = xA + (i / cutSteps) * (xB - xA);
        const f = radialFade(wx, yCut);
        const wz = waveZ(wx, yCut, phaseRad) * f;
        topPts.push(proj(wx, yCut, wz));
        basePts.push(proj(wx, yCut, 0));
      }

      ctx.save();
      ctx.globalAlpha *= cutAlpha;

      // 半透明横截面水柱填充
      ctx.beginPath();
      ctx.moveTo(basePts[0].sx, basePts[0].sy);
      for (const p of topPts) ctx.lineTo(p.sx, p.sy);
      for (let i = basePts.length - 1; i >= 0; i--) ctx.lineTo(basePts[i].sx, basePts[i].sy);
      ctx.closePath();
      ctx.fillStyle = 'rgba(184,29,44,0.13)';
      ctx.fill();

      // 水平零基准虚线
      ctx.strokeStyle = 'rgba(46,21,25,0.45)'; ctx.lineWidth = 1.8; ctx.setLineDash([7, 6]);
      ctx.beginPath();
      basePts.forEach((p, i) => i === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy));
      ctx.stroke();
      ctx.setLineDash([]);

      // 粗实横截面波形轮廓
      ctx.strokeStyle = C.accent; ctx.lineWidth = 3.8; ctx.lineJoin = 'round';
      ctx.beginPath();
      topPts.forEach((p, i) => i === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy));
      ctx.stroke();

      const c = SRC_HALF_D;
      const findCutX = halfK => {
        const a = Math.abs(halfK) * (LAM / 4);
        if (a < 0.5) return 0;
        if (a >= c - 2) return null;
        const b = Math.sqrt(c * c - a * a);
        const wx = Math.sign(halfK) * a * Math.sqrt(1 + (yCut * yCut) / (b * b));
        return Math.abs(wx) <= FIELD_RX * 0.68 ? wx : null;
      };
      const callout = (txt, ax, ay, lx, ly, col) => {
        ctx.save();
        ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.globalAlpha *= 0.72;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(lx, ly); ctx.stroke();
        ctx.restore();
        ctx.font = `700 16px ${FONT}`; ctx.textAlign = 'center';
        ctx.lineWidth = 4.5; ctx.strokeStyle = 'rgba(253,246,240,0.95)'; ctx.lineJoin = 'round';
        ctx.strokeText(txt, lx, ly + (ly < ay ? -7 : 18));
        ctx.fillStyle = col;
        ctx.fillText(txt, lx, ly + (ly < ay ? -7 : 18));
      };

      // 加强点：朱红震动球 + 上下振幅包络短柱
      const sprAmp = sphereSprite(7.5, '#F43F5E', '#8C101E');
      for (const hk of [-2, 0, 2]) {
        const wx = findCutX(hk);
        if (wx == null) continue;
        const f = radialFade(wx, yCut);
        const wz = waveZ(wx, yCut, phaseRad) * f;
        const ampMax = (1 / Math.sqrt(1 + Math.hypot(wx + c, yCut) / 420) + 1 / Math.sqrt(1 + Math.hypot(wx - c, yCut) / 420)) * AMP_3D * f;
        const pTop = proj(wx, yCut, ampMax);
        const pBot = proj(wx, yCut, -ampMax);
        const pNow = proj(wx, yCut, wz);
        ctx.strokeStyle = 'rgba(184,29,44,0.36)'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(pTop.sx, pTop.sy); ctx.lineTo(pBot.sx, pBot.sy); ctx.stroke();
        ctx.drawImage(sprAmp, pNow.sx - 15, pNow.sy - 15, 30, 30);
        if (hk === 0) {
          // 清晰引到下侧空白处（横截面下方绝对干净无遮挡）
          callout('振动加强（上下剧烈起伏）', pBot.sx, pBot.sy + 6, pBot.sx - 85, pBot.sy + 54, C.accent);
        }
      }
      // 减弱点：青蓝零位钉死点
      for (const hk of [-3, -1, 1, 3]) {
        const wx = findCutX(hk);
        if (wx == null) continue;
        const pZero = proj(wx, yCut, 0);
        ctx.fillStyle = '#fff'; ctx.strokeStyle = C.blue; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(pZero.sx, pZero.sy, 6.5, 0, TWO_PI); ctx.fill(); ctx.stroke();
        if (hk === 1) {
          callout('振动减弱（始终贴平不动）', pZero.sx, pZero.sy + 10, pZero.sx + 92, pZero.sy + 96, C.blue);
        }
      }

      ctx.restore();
    }

    ctx.restore();
  }

  // ── 顶部极简图例（无框浮在暖纸底上，只标明波峰/波谷/加强/减弱） ──
  function drawMinimalLegend(ctx, t3d) {
    ctx.save();
    const y = 114;
    let x = 152;
    ctx.font = `600 16px ${FONT}`;
    ctx.textAlign = 'left';

    if (t3d < 0.65) {
      const a = 1 - smoothstep(0.25, 0.65, t3d);
      ctx.globalAlpha = a;
      // 实线波峰
      ctx.strokeStyle = C.ink; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 26, y - 5); ctx.stroke();
      ctx.fillStyle = C.ink; ctx.fillText('波峰', x + 32, y);
      x += 82;
      // 虚线波谷
      ctx.strokeStyle = 'rgba(94,74,71,0.65)'; ctx.lineWidth = 2.2; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 26, y - 5); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = C.ink2; ctx.fillText('波谷', x + 32, y);
      x += 86;
      // 加强（峰+峰 / 谷+谷）
      ctx.fillStyle = C.accent; ctx.beginPath(); ctx.arc(x + 6, y - 5, 5.2, 0, TWO_PI); ctx.fill();
      ctx.fillStyle = '#FDF6F0'; ctx.strokeStyle = C.accent; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(x + 22, y - 5, 5, 0, TWO_PI); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C.accent; ctx.fillText('振动加强（峰+峰 / 谷+谷）', x + 34, y);
      x += 238;
      // 减弱（峰+谷）
      ctx.strokeStyle = C.blue; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + 2, y - 9); ctx.lineTo(x + 10, y - 1);
      ctx.moveTo(x + 10, y - 9); ctx.lineTo(x + 2, y - 1);
      ctx.stroke();
      ctx.fillStyle = C.blue; ctx.fillText('振动减弱（峰+谷）', x + 18, y);
    } else {
      const a = smoothstep(0.45, 0.85, t3d);
      ctx.globalAlpha = a;
      ctx.fillStyle = C.accent; ctx.beginPath(); ctx.arc(x + 6, y - 5, 5.5, 0, TWO_PI); ctx.fill();
      ctx.fillText('暖红隆起：波峰 / 振动加强', x + 18, y);
      x += 242;
      ctx.fillStyle = C.blue; ctx.beginPath(); ctx.arc(x + 6, y - 5, 5.5, 0, TWO_PI); ctx.fill();
      ctx.fillText('青蓝凹陷：波谷　○ 零位不动：振动减弱', x + 18, y);
    }

    // 右上角极淡手势提示（不干扰视线）
    ctx.globalAlpha = pState.hasTilted ? 0.35 : 0.62;
    ctx.fillStyle = C.ink3;
    ctx.font = `600 15px ${FONT}`;
    ctx.textAlign = 'right';
    const degTxt = pState.pitch > 86 ? '俯视 · 上下拖可拨动 3D 横截面' : `3D 视角 ${Math.round(pState.pitch)}° · 可继续拨动`;
    ctx.fillText(degTxt, 1364, y);
    ctx.restore();
  }

  function renderPattern(ctx, T) {
    applyP(T);
    const phaseCycles = ((pState.simT / P_PERIOD) % 1 + 1) % 1;
    const phaseRad = phaseCycles * TWO_PI;

    // 从正俯视(90°)到 3D 立体视角(<62°)平滑交叉淡入淡出
    const t3d = smoothstep(87, 60, pState.pitch);
    const a2d = 1 - t3d;

    if (a2d > 0.01) {
      renderTopDown(ctx, phaseCycles, a2d);
      drawIntensityScreen2D(ctx, a2d);
    }
    if (t3d > 0.01) {
      const proj = makeProjector(pState.pitch, pState.yaw);
      render3DSurface(ctx, phaseRad, proj, t3d, pState.pitch);
    }

    drawMinimalLegend(ctx, t3d);

    // 底部 4 颗清爽胶囊（含双缝光屏类比「强度屏」）
    const is3d = pState.targetPitch < 70;
    drawPill(ctx, PAT_BTNS[0].x, PAT_BTNS[0].y, PAT_BTNS[0].w, PAT_BTNS[0].h, is3d ? '切回俯视' : '3D 横截面', is3d, C.accent, 19);
    drawPill(ctx, PAT_BTNS[1].x, PAT_BTNS[1].y, PAT_BTNS[1].w, PAT_BTNS[1].h, '强弱线', pState.showLines, C.blue, 19);
    drawPill(ctx, PAT_BTNS[2].x, PAT_BTNS[2].y, PAT_BTNS[2].w, PAT_BTNS[2].h, pState.pause ? '▶ 继续' : '⏸ 定格', pState.pause, C.gold, 19);
    drawPill(ctx, PAT_BTNS[3].x, PAT_BTNS[3].y, PAT_BTNS[3].w, PAT_BTNS[3].h, '强度屏', pState.showScreen, C.deep, 19);
  }

  // ════════════════════════════════════════════════════════════════════════
  // 物理步进、交互（手拨 3D 旋转 + 点击按钮）与历史截断
  // ════════════════════════════════════════════════════════════════════════
  function sim(dt) {
    if (part === 'cond') {
      if (!cState.playing) return;
      const rate = cState.slow ? 0.4 : 1.0;
      cState.simT += dt * rate;
      updateEnvelopes(cState.simT);
      return;
    }
    // 相机平滑跟随目标角（手拖时紧跟，点击一键切视角时丝滑缓动）
    const kCam = dragCam ? 1 : Math.min(1, dt * 8.5);
    pState.pitch += (pState.targetPitch - pState.pitch) * kCam;
    pState.yaw   += (pState.targetYaw   - pState.yaw)   * kCam;
    if (!pState.pause) pState.simT += dt;
  }

  function hit(x, y, T) {
    if (part !== 'pattern') return null;
    applyP(T);
    // 避开顶栏、底部 4 颗按钮区与右侧板书区
    if (y >= 900 || y < 85 || x > 1390 || x < 120) return null;
    // 俯视且开启强度屏时，按住屏条纹带可直接上下拖动调节屏距 L
    if (pState.showScreen && pState.pitch > 84) {
      const sy = STAGE_CY + pState.screenY;
      if (x >= STAGE_CX - SCREEN_HALF_W - 36 && x <= STAGE_CX + SCREEN_HALF_W + 36 && y >= sy - 22 && y <= sy + 52) {
        return 'screenY';
      }
    }
    return 'cam3d';
  }
  function grab(h, x, y) {
    if (h === 'screenY') {
      dragScreen = { offsetY: (STAGE_CY + pState.screenY) - y };
      return;
    }
    if (h !== 'cam3d') return;
    dragCam = {
      x0: x, y0: y,
      pitch0: pState.pitch,
      yaw0: pState.yaw,
      moved: false,
    };
  }
  function drag(h, x, y) {
    if (h === 'screenY' && dragScreen) {
      pState.screenY = clamp((y + dragScreen.offsetY) - STAGE_CY, SCREEN_Y_MIN, SCREEN_Y_MAX);
      return;
    }
    if (h !== 'cam3d' || !dragCam) return;
    const dx = x - dragCam.x0, dy = y - dragCam.y0;
    if (Math.hypot(dx, dy) > 6) dragCam.moved = true;
    // 向上推（dy < 0）或向下拉都可以直觉倾斜：向下拨拉平看横截面（dy > 0 → pitch 减小），向上推回正俯视
    pState.targetPitch = clamp(dragCam.pitch0 - dy * 0.24, 12, 90);
    pState.pitch = pState.targetPitch;
    // 倾斜离开正俯视后允许左右微调旋转方位角
    if (pState.pitch < 85) {
      pState.targetYaw = clamp(dragCam.yaw0 + dx * 0.18, -62, 62);
      pState.yaw = pState.targetYaw;
    } else {
      pState.targetYaw = 0;
      pState.yaw = 0;
    }
    if (pState.pitch < 84) pState.hasTilted = true;
  }
  function release(h, T, cancelled = false) {
    if (h === 'screenY') {
      const was = Boolean(dragScreen);
      dragScreen = null;
      if (was && !cancelled) pushP(T);
      return;
    }
    if (h !== 'cam3d' || !dragCam) return;
    const wasMoved = dragCam.moved;
    dragCam = null;
    if (wasMoved && !cancelled) {
      // 接近正俯视（>84°）自动磁吸回正 90°，手感更利落
      if (pState.targetPitch > 84) { pState.targetPitch = 90; pState.targetYaw = 0; }
      pushP(T);
    }
  }

  function tap(x, y, T) {
    if (part === 'cond') {
      applyC(T);
      if (hitRect(x, y, COND_BTNS[0])) { cState.simT = 0; cState.playing = false; clearEnv(); pushC(T); return; }
      if (hitRect(x, y, COND_BTNS[1])) { cState.slow = !cState.slow; pushC(T); return; }
      if (hitRect(x, y, COND_BTNS[2])) { cState.playing = !cState.playing; pushC(T); return; }

      if (x >= CX0 - 16 && x <= CX1 + 16 && ((y >= C_TOP.y && y <= C_TOP.y + C_TOP.h) || (y >= C_BOT.y && y <= C_BOT.y + C_BOT.h))) {
        const xv = X_MIN + ((x - CX0) / (CX1 - CX0)) * (X_MAX - X_MIN);
        const idx = Math.max(0, Math.min(N_BEADS - 1, Math.round(((xv - X_MIN) / (X_MAX - X_MIN)) * (N_BEADS - 1))));
        cState.trackIdx = cState.trackIdx === idx ? -1 : idx;
        pushC(T);
      }
      return;
    }

    applyP(T);
    if (hitRect(x, y, PAT_BTNS[0])) {
      if (pState.targetPitch < 70) {
        pState.targetPitch = 90; pState.targetYaw = 0;
      } else {
        pState.targetPitch = 22; pState.targetYaw = 0; pState.hasTilted = true;
      }
      pushP(T); return;
    }
    if (hitRect(x, y, PAT_BTNS[1])) { pState.showLines = !pState.showLines; pushP(T); return; }
    if (hitRect(x, y, PAT_BTNS[2])) { pState.pause = !pState.pause; pushP(T); return; }
    if (hitRect(x, y, PAT_BTNS[3])) { pState.showScreen = !pState.showScreen; pushP(T); return; }
  }

  const Wr = (id, write) => ({ id, kind: 'write', write, hint: '点右侧板书区（或按 →）写下这一条' });

  const actsCond = [{
    name: '模块六：稳定干涉的条件',
    steps: [
      Wr('ic_n1', L`叠加 vs 干涉：任意波都能叠加；满足相干条件才有**稳定强弱图样**`),
      Wr('ic_n2', L`相干三条件：**①频率相同**（$f_1=f_2$）　**②相位差恒定**　**③振动方向相同**`),
      Wr('ic_n3', L`同频 vs 异频：同频 $\Rightarrow$ 强弱点**位置固定**；异频 $\Rightarrow$ 波形**持续漂移**`),
      Wr('ic_n4', L`易错辨析：**不要求振幅相等**（$A_1\ne A_2$ 也能干涉，减弱点 $A=|A_1-A_2|$）`),
    ],
  }];

  const actsPattern = [{
    name: '模块七：波的干涉图样',
    steps: [
      Wr('ip_n1', L`图样判点：**峰+峰 / 谷+谷**加强（$A_1+A_2$）；**峰+谷**减弱（$|A_1-A_2|$）`),
      Wr('ip_n2', L`双曲线分布：强弱区构成**固定双曲线族**、相间分布（连线上相邻强弱距 **$\lambda/4$**）`),
      Wr('ip_n3', L`同相波源：$\Delta r=|r_1-r_2|$ 为 **$\frac{\lambda}{2}$ 偶数倍**（$2k\cdot\frac{\lambda}{2}$）加强；**奇数倍**减弱`),
      Wr('ip_n4', L`反相波源：规律倒置——**$\frac{\lambda}{2}$ 奇数倍**加强；**偶数倍**减弱（中垂线减弱）`),
      Wr('ip_n5', L`易错与能量：加强点**仍在上下振动**（非恒在波峰）；干涉是**能量重分布**，总能量守恒`),
    ],
  }];

  return {
    acts: part === 'cond' ? actsCond : actsPattern,
    mount() {},
    attach(a) { api = a; },
    sim,
    render(ctx, T) {
      if (part === 'cond') renderCond(ctx, T);
      else renderPattern(ctx, T);
    },
    hit,
    grab,
    drag,
    release,
    tap,
    togglePause(T) {
      if (part === 'cond') {
        applyC(T);
        cState.playing = !cState.playing;
        pushC(T);
        api?.say(cState.playing ? '▶ 继续' : '⏸ 已定格（双指继续）');
      } else {
        applyP(T);
        pState.pause = !pState.pause;
        pushP(T);
        api?.say(pState.pause ? '⏸ 已定格（双指继续）' : '▶ 继续');
      }
      return true;
    },
    hideLayer() {},
    truncate(t) {
      ev = ev.filter(e => e.t <= t);
      if (part === 'cond') {
        applyC(t);
        if (t <= 0.01) { cState.simT = 0; clearEnv(); }
      } else {
        applyP(t);
        if (t <= 0.01) { pState.simT = 0; pState.pitch = 90; pState.yaw = 0; }
      }
    },
  };
}
