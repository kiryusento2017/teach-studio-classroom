// 模块四：波的反射与折射（左右对称开放双图 · 连续波列 + 惠更斯子波圆）
// 模块五：波的衍射（无框开放舞台 · 惠更斯原理解释 + 真实 2D 连续水波 · 小孔 / 障碍物可调尺寸）
import { squirclePath } from '../../player/squircle.js';
import { TWO_PI, DEG, refractAngle, diffractionRayleighField } from './lec13_math.js';

const C = {
  accent: '#B81D2C', deep: '#8C2A2C', soft: '#D9635C',
  ink: '#2E1519', ink2: '#5E4A47', ink3: '#97817C',
  tint: '#F5DCC4', line: '#EFC0B8', bg: '#FDF6F0',
  gold: '#C27C0E', blue: '#2563eb', green: '#15803d',
};
const FONT = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';

export function lec13ReflDiffBoard({ part = 'm1' } = {}) {
  let api = null;
  let ev = [];
  const last = (type, T) => { let r = null; for (const e of ev) if (e.type === type && e.t <= T) r = e; return r; };
  const sp = (t, resp = 0.42) => { if (t <= 0) return 0; const w = TWO_PI / resp; return 1 - (1 + w * t) * Math.exp(-w * t); };
  const fade = (T, type, resp = 0.5) => { const e = last(type, T); return e ? sp(T - e.t, resp) : 0; };
  const L = String.raw;

  // ── 通用控件绘制与命中 ──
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
  function hitRect(x, y, b) { return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; }
  function segHit(x, y, seg) {
    if (y < seg.y || y > seg.y + seg.h) return null;
    let cx = seg.x;
    for (const it of seg.items) {
      if (x >= cx && x <= cx + it.w) return it.id;
      cx += it.w;
    }
    return null;
  }

  // ── 模块四状态（波的反射与折射 · 左右对称无框开放双图 · 各自独立点击播放） ──
  //   左图：连续波列传播（直观展示偏折方向 + 跨界波长 λ 变密/变疏/不变）
  //   右图：惠更斯子波圆慢放（A→B 逐点发子波圆 → B 触界后不停，新波面与后续波列继续往前传播）
  const M1_CX_L = 426, M1_CX_R = 1054, M1_OY = 524;
  const M1_PANEL_HALF_W = 276;
  const M1_BEAM_W = 136;          // 波束垂直宽度
  const M1_PRE_DIST = 160;        // 初始左端 A 距界面的距离（保证上方入射波长标尺全程在水面之上不压线）
  const M1_V_LEFT = 62;           // 左图连续波列推进速度 (px/s)
  const M1_V_PRE = 86;            // 右图阶段 1：接近界面速度 (px/s)
  const M1_V_SLOW = 24;           // 右图阶段 2：A→B 触界自动超慢放 (px/s)
  const M1_V_POST_OUT = 46;       // 右图阶段 3：脱离界面后沿新方向继续传播速度 (px/s)

  const m1State = {
    phenom: 'refract',    // 'refract' (波的折射) | 'reflect' (波的反射)
    preset: 'air2water',  // 'air2water' (空气→水，慢→快) | 'water2air' (水→空气，快→慢) | 'perp' (垂直入射)
    iDeg: 28,
    v1: 180,
    v2: 300,
    showEnv: false,       // 包络面与波线/角度默认关，老师讲到时手动点开
    paused: false,
    progL: 0,             // 左图连续波列推进量（0 = 初始静止）
    runL: false,
    progR: 0,             // 右图惠更斯三段推进量（0 = 初始静止）
    runR: false,
  };
  const M1_PHENOM_SEG = {
    x: 148, y: 916, h: 50,
    items: [
      { id: 'refract', label: '波的折射', w: 112, color: C.blue },
      { id: 'reflect', label: '波的反射', w: 112, color: C.accent },
    ],
  };
  const M1_PRESET_SEG = {
    x: 392, y: 916, h: 50,
    items: [
      { id: 'air2water', label: '空气→水', w: 108, color: '#3B5270' },
      { id: 'water2air', label: '水→空气', w: 108, color: '#176B87' },
      { id: 'perp',      label: '垂直',    w: 80,  color: C.ink2 },
    ],
  };
  const M1_ENV_BTN   = { id: 'env',   x: 1068, y: 916, w: 120, h: 50 };
  const M1_PAUSE_BTN = { id: 'pause', x: 1200, y: 916, w: 132, h: 50 };

  // ── 模块五状态（波的衍射 · 无框开放舞台 · 惠更斯原理解释 ↔ 真实 2D 连续水波 · 小孔 / 障碍物） ──
  const M2_XL = 148, M2_XR = 1332, M2_YTOP = 160, M2_YBOT = 860;
  const M2_W = M2_XR - M2_XL, M2_H = M2_YBOT - M2_YTOP, M2_CY = (M2_YTOP + M2_YBOT) / 2;
  const M2_WALL_X = 520;
  const M2_START_X = 224;
  const M2_PRE_X = M2_WALL_X - M2_START_X;
  const M2_LAM = 44; // 固定清晰波长：d∈[24,48] 时明显衍射，d∈[220,300] 时 d≈6~7λ 衍射极不明显

  const m2State = {
    view: 'huygens',   // 'huygens' (惠更斯解释) | 'wave' (连续水波)
    mode: 'slit',      // 'slit' (小孔) | 'obstacle' (障碍物)
    d: 44,             // 小孔宽度 / 障碍物尺寸 (可上下拖动红点调节，默认 d = λ 明显衍射)
    showEnv: false,    // 惠更斯包络面 / 阴影加深（默认关，手动点开）
    paused: false,
    progH: 0,          // 惠更斯视角推进量（0 = 初始静止）
    runH: false,
    progW: 0,          // 连续水波视角推进量（0 = 初始静止）
    runW: false,
  };
  const M2_VIEW_SEG = {
    x: 148, y: 916, h: 50,
    items: [
      { id: 'huygens', label: '惠更斯解释', w: 128, color: C.blue },
      { id: 'wave',    label: '连续水波',   w: 112, color: C.accent },
    ],
  };
  const M2_MODE_SEG = {
    x: 408, y: 916, h: 50,
    items: [
      { id: 'slit',     label: '小孔',   w: 84, color: '#3B5270' },
      { id: 'obstacle', label: '障碍物', w: 96, color: '#176B87' },
    ],
  };
  const M2_ENV_BTN   = { id: 'env',   x: 1052, y: 916, w: 136, h: 50 };
  const M2_PAUSE_BTN = { id: 'pause', x: 1200, y: 916, w: 132, h: 50 };

  // 2D 衍射离屏实时计算画布（216×128 与 1184×700 严格等比 1.69，保证衍射圆弧不压扁，透明羽化无硬框）
  const offCv = document.createElement('canvas');
  offCv.width = 216; offCv.height = 128;
  const offCtx = offCv.getContext('2d');
  const offImg = offCtx.createImageData(offCv.width, offCv.height);

  // 离屏柔和阴影画布（用 destination-in 双向平滑羽化，彻底消除横向条纹接缝）
  const shCv = document.createElement('canvas');
  shCv.width = M2_XR - M2_WALL_X; shCv.height = M2_H;
  const shCtx = shCv.getContext('2d');

  function applyM1State(T) {
    const p = last('m1_cfg', T);
    if (p) {
      m1State.phenom = p.phenom;
      m1State.preset = p.preset;
      m1State.iDeg = p.iDeg;
      m1State.v1 = p.v1;
      m1State.v2 = p.v2;
      m1State.showEnv = p.showEnv;
      m1State.paused = p.paused;
    } else {
      m1State.phenom = 'refract';
      m1State.preset = 'air2water';
      m1State.iDeg = 28;
      m1State.v1 = 180;
      m1State.v2 = 300;
      m1State.showEnv = false;
      m1State.paused = false;
    }
  }
  function applyM2State(T) {
    const p = last('m2_cfg', T);
    if (p) {
      m2State.view = p.view || 'huygens';
      m2State.mode = p.mode || 'slit';
      m2State.d = p.d;
      m2State.showEnv = Boolean(p.showEnv);
      m2State.paused = Boolean(p.paused);
    } else {
      m2State.view = 'huygens';
      m2State.mode = 'slit';
      m2State.d = 44;
      m2State.showEnv = false;
      m2State.paused = false;
    }
  }

  function pushM1(T) {
    ev.push({
      t: T, type: 'm1_cfg',
      phenom: m1State.phenom,
      preset: m1State.preset,
      iDeg: m1State.iDeg,
      v1: m1State.v1,
      v2: m1State.v2,
      showEnv: m1State.showEnv,
      paused: m1State.paused,
    });
  }
  function pushM2(T) {
    ev.push({
      t: T, type: 'm2_cfg',
      view: m2State.view,
      mode: m2State.mode,
      d: m2State.d,
      showEnv: m2State.showEnv,
      paused: m2State.paused,
    });
  }

  function drawBead3D(ctx, x, y, r = 9, tone = 'gold') {
    ctx.save();
    ctx.fillStyle = 'rgba(46,21,25,.15)';
    ctx.beginPath(); ctx.arc(x + 1.2, y + 2.4, r, 0, TWO_PI); ctx.fill();
    const g = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.1, x, y, r);
    if (tone === 'blue') {
      g.addColorStop(0, '#CFE4FF'); g.addColorStop(0.45, '#2563EB'); g.addColorStop(1, '#153A8A');
    } else if (tone === 'red') {
      g.addColorStop(0, '#FFD4D1'); g.addColorStop(0.45, '#DF3E3B'); g.addColorStop(1, '#8C1A1C');
    } else {
      g.addColorStop(0, '#FFE8B0'); g.addColorStop(0.45, '#E28F22'); g.addColorStop(1, '#9A5608');
    }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TWO_PI); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.78)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
  }

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // 计算左/右单图共享的严格波面几何（cx 为子图水平中心）
  function m1Geom(cx) {
    const isRefract = m1State.phenom === 'refract';
    const { iDeg, v1, v2 } = m1State;
    const ref = refractAngle(iDeg, v1, v2);
    const radI = iDeg * DEG;
    const radR = ref.rDeg * DEG;
    const cosI = Math.max(0.15, Math.cos(radI));
    const sinI = Math.sin(radI);
    const ratio = isRefract ? v2 / v1 : 1;
    const L = M1_BEAM_W / cosI;
    const x1 = cx - L * 0.5;
    const x2p = cx + L * 0.5;
    const hitSpan = iDeg < 1 ? 0 : L * sinI;
    const lam1 = isRefract ? (v1 > v2 ? 64 : 44) : 62;
    const lam2 = lam1 * ratio;
    const fadeStart = iDeg < 1 ? 182 : (isRefract ? (v1 > v2 ? 156 : 138) : 144);
    const fadeEnd = fadeStart + 116;
    const outDirX = isRefract ? Math.sin(radR) : sinI;
    const outDirY = isRefract ? Math.cos(radR) : -cosI;
    const pts = [];
    for (let k = 0; k < 6; k++) {
      const f = k / 5;
      const u = f * L;
      pts.push({ k, u, qx: x1 + u, sk: u * sinI });
    }
    return {
      cx, isRefract, iDeg, v1, v2, ref, radI, radR, cosI, sinI, ratio,
      L, x1, x2p, hitSpan, lam1, lam2, fadeStart, fadeEnd,
      inDirX: sinI, inDirY: cosI, outDirX, outDirY, pts,
    };
  }

  // 在开放子图内画柔和无框水面背景与淡出分界面
  function drawM1Backdrop(ctx, g) {
    const xL = g.cx - M1_PANEL_HALF_W;
    const xW = M1_PANEL_HALF_W * 2;
    const waterBottom = g.v2 > g.v1;
    if (g.isRefract) {
      const gradY = waterBottom
        ? ctx.createLinearGradient(0, M1_OY, 0, 864)
        : ctx.createLinearGradient(0, M1_OY, 0, 204);
      gradY.addColorStop(0, 'rgba(37,99,235,.09)');
      gradY.addColorStop(0.72, 'rgba(37,99,235,.035)');
      gradY.addColorStop(1, 'rgba(37,99,235,0)');
      ctx.fillStyle = gradY;
      if (waterBottom) ctx.fillRect(xL + 8, M1_OY, xW - 16, 340);
      else ctx.fillRect(xL + 8, 204, xW - 16, M1_OY - 204);
    }
    const lineG = ctx.createLinearGradient(xL, 0, xL + xW, 0);
    lineG.addColorStop(0, 'rgba(46,21,25,0)');
    lineG.addColorStop(0.08, 'rgba(46,21,25,.76)');
    lineG.addColorStop(0.92, 'rgba(46,21,25,.76)');
    lineG.addColorStop(1, 'rgba(46,21,25,0)');
    ctx.strokeStyle = lineG;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(xL, M1_OY); ctx.lineTo(xL + xW, M1_OY); ctx.stroke();

    // 极简介质标签（机械波：水快、空气慢，不写 m/s 数值）
    if (g.isRefract) {
      const tag1 = waterBottom ? '空气（慢）' : '水（快）';
      const tag2 = waterBottom ? '水（快）' : '空气（慢）';
      api.tex(ctx, tag1, xL + 16, M1_OY - 18, { size: 17, weight: 700, color: waterBottom ? C.ink2 : C.blue });
      api.tex(ctx, tag2, xL + 16, M1_OY + 30, { size: 17, weight: 700, color: waterBottom ? C.blue : C.ink2 });
    } else {
      api.tex(ctx, '空气', xL + 16, M1_OY - 18, { size: 17, weight: 700, color: C.ink2 });
      api.tex(ctx, '水面（反射面）', xL + 16, M1_OY + 30, { size: 17, weight: 600, color: C.ink3 });
    }
  }

  // 计算波面上某点 u∈[0,L] 在推进量 d 时的入射 / 出射坐标
  function crestPtIn(g, d, u) {
    const distLeft = (M1_PRE_DIST + u * g.sinI) - d;
    return { x: (g.x1 + u) - distLeft * g.inDirX, y: M1_OY - distLeft * g.inDirY };
  }
  function crestPtOut(g, d, u) {
    const rOut = ((d - M1_PRE_DIST) - u * g.sinI) * g.ratio;
    return { x: (g.x1 + u) + rOut * g.outDirX, y: M1_OY + rOut * g.outDirY };
  }

  // 绘制一道跨界波面（入射段 + 无缝衔接的折射/反射段），支持柔和波峰色带
  function drawWaveCrest(ctx, g, d, {
    alpha = 1,
    inColor = C.accent,
    outColor = null,
    lineW = 3.2,
    bandW = 0,
    maxOut = 235,
    drawIn = true,
    drawOut = true,
  } = {}) {
    if (d < -18 || alpha <= 0.02) return;
    const dAfter = d - M1_PRE_DIST;
    const inFade = clamp((d + 16) / 30, 0, 1);
    const sOutMid = (dAfter - 0.5 * g.L * g.sinI) * g.ratio;
    const outFade = clamp((maxOut - sOutMid) / 92, 0, 1);
    const colOut = outColor || (g.isRefract ? C.blue : '#D95B26');

    const isPerp = g.sinI < 0.01;
    const uSplit = isPerp ? (dAfter < 0 ? 0 : g.L) : clamp(dAfter / g.sinI, 0, g.L);

    // 1. 入射段（仍在上方介质）
    if (drawIn && inFade > 0.02 && (isPerp ? dAfter < 0 : uSplit < g.L - 0.5)) {
      const p0 = crestPtIn(g, d, isPerp ? 0 : uSplit);
      const p1 = crestPtIn(g, d, g.L);
      ctx.save();
      ctx.lineCap = 'round';
      if (bandW > 0) {
        ctx.globalAlpha = alpha * inFade * 0.14;
        ctx.strokeStyle = inColor;
        ctx.lineWidth = bandW;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
      ctx.globalAlpha = alpha * inFade;
      ctx.strokeStyle = inColor;
      ctx.lineWidth = lineW;
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      ctx.restore();
    }

    // 2. 出射段（折射进下方介质 / 反射弹回上方介质）
    if (drawOut && outFade > 0.02 && (isPerp ? dAfter >= 0 : uSplit > 0.5)) {
      const p0 = crestPtOut(g, d, 0);
      const p1 = crestPtOut(g, d, isPerp ? g.L : uSplit);
      ctx.save();
      ctx.lineCap = 'round';
      if (bandW > 0) {
        ctx.globalAlpha = alpha * outFade * 0.16;
        ctx.strokeStyle = colOut;
        ctx.lineWidth = bandW;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
      ctx.globalAlpha = alpha * outFade;
      ctx.strokeStyle = colOut;
      ctx.lineWidth = lineW;
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      ctx.restore();
    }
  }

  // 双箭头标尺（实时标出入射与折射/反射前后波长 λ空 / λ水 / λ'）
  function drawSpanBracket(ctx, x0, y0, x1, y1, color, label, lblOffX = 0, lblOffY = 0, align = 'center') {
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 12) return;
    const ux = dx / len, uy = dy / len;
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(x0 + ux * 6, y0 + uy * 6); ctx.lineTo(x1 - ux * 6, y1 - uy * 6); ctx.stroke();
    drawArrowHead(ctx, x0, y0, -ux, -uy, color, 8.5);
    drawArrowHead(ctx, x1, y1, ux, uy, color, 8.5);
    ctx.restore();
    api.tex(ctx, label, (x0 + x1) * 0.5 + lblOffX, (y0 + y1) * 0.5 + lblOffY, { size: 17.5, weight: 800, align, color });
  }

  function drawWavelengthBrackets(ctx, g, bestInD, bestOutD) {
    const rayCol = g.isRefract ? C.blue : '#D95B26';
    const waterBottom = g.v2 > g.v1;
    const lamInLbl = g.isRefract ? (waterBottom ? L`$\lambda_{\text{空}}$` : L`$\lambda_{\text{水}}$`) : L`$\lambda$`;
    const lamOutLbl = g.isRefract ? (waterBottom ? L`$\lambda_{\text{水}}$` : L`$\lambda_{\text{空}}$`) : L`$\lambda'=\lambda$`;
    if (bestInD !== null) {
      const q1 = crestPtIn(g, bestInD, 0);
      const q2 = crestPtIn(g, bestInD - g.lam1, 0);
      const nx = -g.inDirY * 18, ny = g.inDirX * 18;
      drawSpanBracket(ctx, q1.x + nx, q1.y + ny, q2.x + nx, q2.y + ny, C.accent, lamInLbl, -20, 4, 'right');
    }
    if (bestOutD !== null) {
      const q1 = crestPtOut(g, bestOutD, g.L);
      const q2 = crestPtOut(g, bestOutD - g.lam1, g.L);
      const nx = (g.isRefract ? g.outDirY : -g.outDirY) * 18;
      const ny = (g.isRefract ? -g.outDirX : g.outDirX) * 18;
      drawSpanBracket(ctx, q1.x + nx, q1.y + ny, q2.x + nx, q2.y + ny, rayCol, lamOutLbl, 18, 4, 'left');
    }
  }

  // ── 左图：波的连续传播（直观展示偏折方向 + 跨界波长 λ 变密/变疏/不变） ──
  function renderM1Left(ctx) {
    const g = m1Geom(M1_CX_L);
    const { progL, showEnv } = m1State;
    const titleL = g.isRefract ? '波的连续传播（偏折与波长改变）' : '波的连续传播（对称反射 · 波长不变）';
    api.tex(ctx, titleL, g.cx, 184, { size: 20, weight: 800, align: 'center', color: C.ink });

    ctx.save();
    // 软裁剪到左半开放区域（不画任何方框线）
    ctx.beginPath(); ctx.rect(144, 200, M1_PANEL_HALF_W * 2 + 8, 676); ctx.clip();

    drawM1Backdrop(ctx, g);

    // 淡入射波束边界引导线
    const pA0 = crestPtIn(g, 0, 0);
    const pB0 = crestPtIn(g, 0, g.L);
    ctx.save();
    ctx.strokeStyle = 'rgba(184,29,44,.16)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(pA0.x, pA0.y); ctx.lineTo(g.x1, M1_OY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(pB0.x, pB0.y); ctx.lineTo(g.x2p, M1_OY); ctx.stroke();
    ctx.restore();

    const maxOutL = g.isRefract ? (g.iDeg < 1 ? 248 : 232) : 226;

    if (progL <= 0.01) {
      // 初始静止态：左上放一道待出发的清晰波前 + 箭头
      drawWaveCrest(ctx, g, 0, { alpha: 1, lineW: 3.8, bandW: 13 });
      const mx = (pA0.x + pB0.x) * 0.5, my = (pA0.y + pB0.y) * 0.5;
      ctx.save();
      ctx.strokeStyle = 'rgba(184,29,44,.72)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + g.inDirX * 34, my + g.inDirY * 34); ctx.stroke();
      drawArrowHead(ctx, mx + g.inDirX * 38, my + g.inDirY * 38, g.inDirX, g.inDirY, C.accent, 10);
      ctx.restore();
      api.tex(ctx, '点左图开始传播', mx - g.inDirX * 28, my - g.inDirY * 28, { size: 17, weight: 800, align: 'center', color: C.accent });
    } else {
      // 连续波列：每前进一个 λ1 发出新一道波前，严格按相位跨界衔接！
      const mMax = Math.floor((progL + 16) / g.lam1);
      const mMin = Math.max(0, Math.floor((progL - M1_PRE_DIST - g.hitSpan - (maxOutL + 20) / g.ratio) / g.lam1));
      let bestInD = null, bestOutD = null;
      let bestInErr = 1e9, bestOutErr = 1e9;

      for (let m = mMin; m <= mMax; m++) {
        const d = progL - m * g.lam1;
        drawWaveCrest(ctx, g, d, { alpha: 0.94, lineW: 3.3, bandW: 13, maxOut: maxOutL });
        // 寻找适合挂 λ1 标尺的相邻两道入射波前（留出 24px 净空确保下端箭头不压水面线）
        const dNext = d - g.lam1;
        if (d <= M1_PRE_DIST - 24 && dNext >= 2) {
          const err = Math.abs(d - (M1_PRE_DIST - 46));
          if (err < bestInErr) { bestInErr = err; bestInD = d; }
        }
        // 寻找适合挂 λ2 标尺的相邻两道出射波前（两道都已完全进入出射区）
        const s0 = (d - M1_PRE_DIST - g.hitSpan) * g.ratio;
        const s1 = (dNext - M1_PRE_DIST - g.hitSpan) * g.ratio;
        if (s1 >= 8 && s0 <= maxOutL - 28) {
          const err = Math.abs((s0 + s1) * 0.5 - 78);
          if (err < bestOutErr) { bestOutErr = err; bestOutD = d; }
        }
      }

      // 前后波长始终实时标记出来（无需等点开包络面）
      drawWavelengthBrackets(ctx, g, bestInD, bestOutD);

      // 包络面开启时：额外叠加完整波线方向箭头
      const rayCol = g.isRefract ? C.blue : '#D95B26';
      if (showEnv) {
        const pIn0 = crestPtIn(g, 10, g.L * 0.5);
        const pIn1 = { x: g.cx, y: M1_OY };
        ctx.save();
        ctx.strokeStyle = 'rgba(184,29,44,.65)'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(pIn0.x, pIn0.y); ctx.lineTo(pIn1.x, pIn1.y); ctx.stroke();
        drawArrowHead(ctx, (pIn0.x + pIn1.x) * 0.5, (pIn0.y + pIn1.y) * 0.5, g.inDirX, g.inDirY, C.accent, 10);

        const outRayLen = 160;
        const pOutEnd = { x: g.cx + g.outDirX * outRayLen, y: M1_OY + g.outDirY * outRayLen };
        ctx.strokeStyle = rayCol; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(g.cx, M1_OY); ctx.lineTo(pOutEnd.x, pOutEnd.y); ctx.stroke();
        drawArrowHead(ctx, pOutEnd.x, pOutEnd.y, g.outDirX, g.outDirY, rayCol, 10.5);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  // ── 右图：惠更斯子波圆（A→B 逐点发子波圆 → B 触界后不停，新波面与后续波列继续往前传播） ──
  function renderM1Right(ctx) {
    const g = m1Geom(M1_CX_R);
    const { progR, showEnv } = m1State;
    const titleR = g.isRefract ? '惠更斯子波圆（为什么偏折与变波长）' : '惠更斯子波圆（为什么反射角等于入射角）';
    api.tex(ctx, titleR, g.cx, 184, { size: 20, weight: 800, align: 'center', color: C.ink });

    ctx.save();
    ctx.beginPath(); ctx.rect(772, 200, M1_PANEL_HALF_W * 2 + 8, 676); ctx.clip();

    drawM1Backdrop(ctx, g);

    const pA0 = crestPtIn(g, 0, 0);
    const pB0 = crestPtIn(g, 0, g.L);
    // 淡入射边界虚线
    ctx.save();
    ctx.strokeStyle = 'rgba(184,29,44,.18)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(pA0.x, pA0.y); ctx.lineTo(g.x1, M1_OY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(pB0.x, pB0.y); ctx.lineTo(g.x2p, M1_OY); ctx.stroke();
    ctx.restore();

    const dAfter1 = Math.max(0, progR - M1_PRE_DIST);
    const sOut = Math.max(0, (dAfter1 - g.hitSpan) * g.ratio); // B 触界之后脱离界面推进的新介质路程
    const activePts = [];
    const hitPts = [];

    for (const p of g.pts) {
      const distLeft = (M1_PRE_DIST + p.sk) - progR;
      if (distLeft > 0.5) {
        const pt = crestPtIn(g, progR, p.u);
        activePts.push({ ...p, x: pt.x, y: pt.y });
      } else {
        const rSub = Math.max(0, dAfter1 - p.sk) * g.ratio;
        const tx = p.qx + rSub * g.outDirX;
        const ty = M1_OY + rSub * g.outDirY;
        hitPts.push({ ...p, x: p.qx, y: M1_OY, rSub, tx, ty });
      }
    }

    // 1. 后续波列源源不断跟进（m = 1, 2, 3, ... 永不断流！上方红波持续到来，跨界后间距由 λ1 变成 λ2 并传远淡出）
    let bestInDR = null, bestOutDR = null;
    let bestInErrR = 1e9, bestOutErrR = 1e9;
    if (progR > 0.01) {
      const mMax = Math.floor((progR + 16) / g.lam1);
      const mMin = Math.max(1, Math.floor((progR - M1_PRE_DIST - g.hitSpan - (g.fadeEnd + 24) / g.ratio) / g.lam1));
      for (let m = mMin; m <= mMax; m++) {
        const dm = progR - m * g.lam1;
        drawWaveCrest(ctx, g, dm, {
          alpha: 0.72,
          inColor: C.accent,
          outColor: g.isRefract ? C.blue : '#D95B26',
          lineW: 2.7,
          bandW: 10,
          maxOut: g.fadeEnd,
        });
      }
      // 含首波 m=0 在内寻找最合适的相邻两道波前，实时标出前后波长
      const mScanMin = Math.max(0, mMin - 1);
      for (let m = mScanMin; m <= mMax; m++) {
        const dm = progR - m * g.lam1;
        const dmNext = dm - g.lam1;
        if (dm <= M1_PRE_DIST - 24 && dmNext >= 2) {
          const err = Math.abs(dm - (M1_PRE_DIST - 46));
          if (err < bestInErrR) { bestInErrR = err; bestInDR = dm; }
        }
        const s0 = (dm - M1_PRE_DIST - g.hitSpan) * g.ratio;
        const s1 = (dmNext - M1_PRE_DIST - g.hitSpan) * g.ratio;
        if (s1 >= 8 && s0 <= g.fadeEnd - 28) {
          const err = Math.abs((s0 + s1) * 0.5 - 78);
          if (err < bestOutErrR) { bestOutErrR = err; bestOutDR = dm; }
        }
      }
    }

    // 2. 已触界质点依次发出的惠更斯子波半圆（B 触界后点 2' 也长出圆，随后随波远去柔和淡出避免遮挡）
    const subFade = sOut <= 28 ? 1 : clamp(1 - (sOut - 28) / 96, 0, 1);
    if (hitPts.length > 0 && subFade > 0.02) {
      for (const hp of hitPts) {
        if (hp.rSub <= 2) continue;
        ctx.save();
        ctx.globalAlpha = subFade;
        if (g.isRefract) {
          ctx.fillStyle = 'rgba(37,99,235,.045)';
          ctx.beginPath(); ctx.arc(hp.qx, M1_OY, hp.rSub, 0, Math.PI); ctx.fill();
          ctx.strokeStyle = hp.k === 0 ? 'rgba(37,99,235,.88)' : 'rgba(37,99,235,.52)';
          ctx.lineWidth = hp.k === 0 ? 2.6 : 1.9;
          ctx.setLineDash(hp.k === 0 ? [9, 5] : [7, 5]);
          ctx.beginPath(); ctx.arc(hp.qx, M1_OY, hp.rSub, 0, Math.PI); ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(223,62,59,.045)';
          ctx.beginPath(); ctx.arc(hp.qx, M1_OY, hp.rSub, Math.PI, TWO_PI); ctx.fill();
          ctx.strokeStyle = hp.k === 0 ? 'rgba(223,62,59,.88)' : 'rgba(223,62,59,.52)';
          ctx.lineWidth = hp.k === 0 ? 2.6 : 1.9;
          ctx.setLineDash(hp.k === 0 ? [9, 5] : [7, 5]);
          ctx.beginPath(); ctx.arc(hp.qx, M1_OY, hp.rSub, Math.PI, TWO_PI); ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 3. 仍在上方介质推进的那截首道波面
    if (activePts.length >= 2) {
      const firstA = activePts[0], lastA = activePts[activePts.length - 1];
      ctx.save();
      ctx.strokeStyle = C.accent; ctx.lineWidth = 3.8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(firstA.x, firstA.y); ctx.lineTo(lastA.x, lastA.y); ctx.stroke();
      if (hitPts.length > 0 && g.iDeg >= 1) {
        const cxNow = g.x1 + dAfter1 / g.sinI;
        if (cxNow <= g.x2p + 2) {
          ctx.beginPath(); ctx.moveTo(firstA.x, firstA.y); ctx.lineTo(cxNow, M1_OY); ctx.stroke();
        }
      }
      const mx = (firstA.x + lastA.x) * 0.5, my = (firstA.y + lastA.y) * 0.5;
      ctx.strokeStyle = 'rgba(184,29,44,.72)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + g.inDirX * 36, my + g.inDirY * 36); ctx.stroke();
      drawArrowHead(ctx, mx + g.inDirX * 40, my + g.inDirY * 40, g.inDirX, g.inDirY, C.accent, 10);
      ctx.restore();
    } else if (activePts.length === 1 && g.iDeg >= 1) {
      const cxNow = Math.min(g.x2p, g.x1 + dAfter1 / g.sinI);
      ctx.save();
      ctx.strokeStyle = C.accent; ctx.lineWidth = 3.8;
      ctx.beginPath(); ctx.moveTo(activePts[0].x, activePts[0].y); ctx.lineTo(cxNow, M1_OY); ctx.stroke();
      ctx.restore();
    }

    // 4. 阶段 3（B 触界之后脱离界面继续往下 / 斜上方推进，直到渐渐淡出消失）
    const outCol = g.isRefract ? C.blue : '#D95B26';
    const leadFade = sOut <= g.fadeStart ? 1 : clamp((g.fadeEnd - sOut) / (g.fadeEnd - g.fadeStart), 0, 1);
    if (sOut > 1 && hitPts.length === 6 && leadFade > 0.02) {
      const f0 = hitPts[0], f5 = hitPts[5];
      ctx.save();
      ctx.globalAlpha = leadFade;
      ctx.strokeStyle = outCol; ctx.lineWidth = 3.8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(f0.tx, f0.ty); ctx.lineTo(f5.tx, f5.ty); ctx.stroke();
      const mx = (f0.tx + f5.tx) * 0.5, my = (f0.ty + f5.ty) * 0.5;
      ctx.strokeStyle = outCol; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + g.outDirX * 34, my + g.outDirY * 34); ctx.stroke();
      drawArrowHead(ctx, mx + g.outDirX * 38, my + g.outDirY * 38, g.outDirX, g.outDirY, outCol, 10);
      ctx.restore();
    }

    // 5. 手动开关「包络面」（默认关闭！绝不突然冒出；老师点开后画出金色外沿公切线、切点、法线、角度与公式）
    if (showEnv && dAfter1 > 4 && (!g.isRefract || !g.ref.tir)) {
      const r0 = dAfter1 * g.ratio;
      const t1x = g.x1 + r0 * g.outDirX;
      const t1y = M1_OY + r0 * g.outDirY;
      let envEndX, envEndY;
      if (g.iDeg < 1) {
        envEndX = g.x2p;
        envEndY = M1_OY + r0 * g.outDirY;
      } else if (dAfter1 <= g.hitSpan) {
        envEndX = Math.min(g.x2p, g.x1 + dAfter1 / g.sinI);
        envEndY = M1_OY;
      } else {
        envEndX = hitPts[5].tx;
        envEndY = hitPts[5].ty;
      }

      ctx.save();
      // 若已脱离界面走远，淡留一根点 1 在 B 触界瞬间的经典证明子波弧，方便老师回头讲三角形推导
      if (sOut > 36 && g.hitSpan > 1) {
        const rProof = g.hitSpan * g.ratio;
        ctx.strokeStyle = g.isRefract ? 'rgba(37,99,235,.32)' : 'rgba(223,62,59,.32)';
        ctx.lineWidth = 1.8; ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(g.x1, M1_OY, rProof, g.isRefract ? 0 : Math.PI, g.isRefract ? Math.PI : TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 金色外沿包络新波面与切点（随首波面一起平滑淡出）
      if (leadFade > 0.02) {
        ctx.save();
        ctx.globalAlpha = leadFade;
        ctx.strokeStyle = C.gold; ctx.lineWidth = 4.0;
        ctx.beginPath(); ctx.moveTo(t1x, t1y); ctx.lineTo(envEndX, envEndY); ctx.stroke();

        for (const hp of hitPts) {
          if (hp.rSub <= 2) continue;
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath(); ctx.arc(hp.tx, hp.ty, 5.2, 0, TWO_PI); ctx.fill();
          ctx.fillStyle = C.gold;
          ctx.beginPath(); ctx.arc(hp.tx, hp.ty, 3.3, 0, TWO_PI); ctx.fill();
        }
        ctx.restore();
      }

      // 点 1 处的新波线箭头（稳定停留在画幅安全区内）
      const rayEnd = Math.min(Math.max(r0 + 36, 120), 210);
      const rx = g.x1 + rayEnd * g.outDirX, ry = M1_OY + rayEnd * g.outDirY;
      ctx.strokeStyle = outCol; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.moveTo(g.x1, M1_OY); ctx.lineTo(rx, ry); ctx.stroke();
      drawArrowHead(ctx, rx + g.outDirX * 4, ry + g.outDirY * 4, g.outDirX, g.outDirY, outCol, 10.5);

      // 点 1 处淡法线 + 入射角 i 与折射角 r / 反射角 i'
      if (g.iDeg >= 4) {
        ctx.strokeStyle = 'rgba(94,74,71,.36)'; ctx.lineWidth = 1.6; ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.moveTo(g.x1, M1_OY - 132); ctx.lineTo(g.x1, M1_OY + 132); ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = C.accent; ctx.lineWidth = 2.0;
        ctx.beginPath(); ctx.arc(g.x1, M1_OY, 46, -Math.PI * 0.5 - g.radI, -Math.PI * 0.5); ctx.stroke();
        api.tex(ctx, L`$i=${Math.round(g.iDeg)}^\circ$`, g.x1 - 44, M1_OY - 54, { size: 17, weight: 700, align: 'right', color: C.accent });

        if (g.isRefract) {
          ctx.strokeStyle = C.blue; ctx.lineWidth = 2.0;
          ctx.beginPath(); ctx.arc(g.x1, M1_OY, 50, Math.PI * 0.5 - g.radR, Math.PI * 0.5); ctx.stroke();
          api.tex(ctx, L`$r=${g.ref.rDeg.toFixed(1)}^\circ$`, g.x1 + 42, M1_OY + 68, { size: 17, weight: 700, color: C.blue });
          api.tex(ctx, L`$\frac{\sin i}{\sin r}=\frac{v_1}{v_2}$`, g.cx + M1_PANEL_HALF_W - 10, M1_OY + 32, { size: 19, weight: 800, align: 'right', color: C.gold });
        } else {
          ctx.strokeStyle = outCol; ctx.lineWidth = 2.0;
          ctx.beginPath(); ctx.arc(g.x1, M1_OY, 52, -Math.PI * 0.5, -Math.PI * 0.5 + g.radI); ctx.stroke();
          api.tex(ctx, L`$i'=${Math.round(g.iDeg)}^\circ$`, g.x1 + 46, M1_OY - 54, { size: 17, weight: 700, color: outCol });
          api.tex(ctx, L`同介质等大圆 $\Rightarrow i'=i$`, g.cx + M1_PANEL_HALF_W - 10, M1_OY - 18, { size: 17.5, weight: 800, align: 'right', color: C.gold });
        }
      } else if (g.isRefract) {
        const cmpLbl = g.v2 > g.v1 ? L`$\lambda_{\text{水}} > \lambda_{\text{空}}$` : L`$\lambda_{\text{空}} < \lambda_{\text{水}}$`;
        api.tex(ctx, cmpLbl, g.cx + M1_PANEL_HALF_W - 10, M1_OY + 32, { size: 18, weight: 800, align: 'right', color: C.gold });
      }
      ctx.restore();
    }

    // 6. 波面质点球：空中未触界红球 + 界面已点燃子波源（阶段 3 时 6 颗波面球随之脱离界面继续前进！）
    for (const ap of activePts) {
      if (progR <= 0.01 && (ap.k === 0 || ap.k === 5)) {
        ctx.fillStyle = 'rgba(184,29,44,.14)';
        ctx.beginPath(); ctx.arc(ap.x, ap.y, 14, 0, TWO_PI); ctx.fill();
      }
      drawBead3D(ctx, ap.x, ap.y, 8.2, 'red');
    }
    const anchorFade = clamp((g.fadeEnd - sOut) / 110, 0, 1) * 0.45;
    for (const hp of hitPts) {
      // 界面子波源锚点（阶段 2 完整亮球；阶段 3 缩成轻盈淡源点并随首波远去渐隐）
      if (sOut <= 1) {
        ctx.fillStyle = g.isRefract ? 'rgba(37,99,235,.15)' : 'rgba(223,62,59,.15)';
        ctx.beginPath(); ctx.arc(hp.x, hp.y, 12.5, 0, TWO_PI); ctx.fill();
        drawBead3D(ctx, hp.x, hp.y, 8.2, g.isRefract ? 'blue' : 'gold');
      } else {
        if (anchorFade > 0.02 || showEnv) {
          ctx.save();
          ctx.globalAlpha = showEnv ? Math.max(0.35, anchorFade) : anchorFade;
          ctx.fillStyle = g.isRefract ? C.blue : C.gold;
          ctx.beginPath(); ctx.arc(hp.x, hp.y, 4.2, 0, TWO_PI); ctx.fill();
          ctx.restore();
        }
        // 脱离界面继续往下 / 斜上方传播的新波面质点球，直到渐渐淡出消失
        if (leadFade > 0.02) {
          ctx.save();
          ctx.globalAlpha = leadFade;
          drawBead3D(ctx, hp.tx, hp.ty, 8.2, g.isRefract ? 'blue' : 'gold');
          ctx.restore();
        }
      }
    }

    // 右图也实时标出前后波长 λ空 / λ水 / λ'
    if (progR > 0.01) {
      drawWavelengthBrackets(ctx, g, bestInDR, bestOutDR);
    }

    // 7. 端点标注与初始点击提示
    if (progR <= 0.01) {
      api.tex(ctx, 'A', pA0.x - 14, pA0.y + 6, { size: 18, weight: 800, align: 'right', color: C.accent });
      api.tex(ctx, 'B', pB0.x + 14, pB0.y + 4, { size: 18, weight: 800, color: C.accent });
      const mx0 = (pA0.x + pB0.x) * 0.5, my0 = (pA0.y + pB0.y) * 0.5;
      api.tex(ctx, '点右图发子波', mx0 - g.inDirX * 30, my0 - g.inDirY * 30, { size: 17, weight: 800, align: 'center', color: C.accent });
    } else if (hitPts.length > 0 && g.iDeg >= 1 && (leadFade > 0.02 || showEnv)) {
      api.tex(ctx, '1', g.x1 - 14, M1_OY + (g.isRefract ? -12 : 22), { size: 17, weight: 800, align: 'right', color: C.ink });
      if (dAfter1 >= g.hitSpan - 1) {
        api.tex(ctx, "2'", g.x2p + 12, M1_OY + (g.isRefract ? -12 : 22), { size: 17, weight: 800, color: C.ink });
      }
    }

    ctx.restore();
  }

  // ── 绘制模块四：波的反射与折射（左右对称无框开放双图，各自独立点击播放） ──
  function renderM1(ctx, T) {
    applyM1State(T);
    const { phenom, showEnv, paused } = m1State;
    const isRefract = phenom === 'refract';

    renderM1Left(ctx);
    renderM1Right(ctx);

    // 顶部极简提示（单行安静，不挡左右标题）
    const tip = paused
      ? '已定格 · 点「包络面」可叠加波长标尺、公切线与角度，或点「▶ 继续」'
      : '左图看连续波列与波长变化 · 右图看惠更斯子波圆逐步传播（点左右画面各自独立播放）';
    api.tex(ctx, tip, 1332, 128, { size: 15.5, weight: 600, align: 'right', color: C.ink3 });

    // 底部极简控件（严格按 DESIGN.md §4.2：冷蓝灰分段条 ｜ 纯白灰边开关）
    drawSegGroup(ctx, M1_PHENOM_SEG, phenom, 18.5);
    if (isRefract) drawSegGroup(ctx, M1_PRESET_SEG, m1State.preset, 18.5);
    drawTogglePill(ctx, M1_ENV_BTN.x, M1_ENV_BTN.y, M1_ENV_BTN.w, M1_ENV_BTN.h, '包络面', showEnv, C.gold, 18.5);
    drawTogglePill(ctx, M1_PAUSE_BTN.x, M1_PAUSE_BTN.y, M1_PAUSE_BTN.w, M1_PAUSE_BTN.h, paused ? '▶ 继续' : '⏸ 定格', paused, C.ink2, 18.5);
  }

  // ── 绘制模块五：波的衍射（无框开放舞台 · 惠更斯原理解释 ↔ 真实 2D 连续水波 · 小孔 / 障碍物） ──
  const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };

  // 在挡板 / 障碍物后方投射真实柔和的几何阴影（离屏双向渐变羽化，丝滑无条纹、零硬框、零文字）
  function drawM2ShadowZone(ctx, mode, d, strong = false) {
    const topY = M2_CY - d / 2, botY = M2_CY + d / 2;
    const baseA = strong ? 0.14 : 0.08;
    const midA = strong ? 0.07 : 0.038;
    const wSh = shCv.width, hSh = shCv.height;

    shCtx.clearRect(0, 0, wSh, hSh);
    shCtx.save();
    const gX = shCtx.createLinearGradient(0, 0, wSh, 0);
    gX.addColorStop(0, `rgba(46,21,25,${baseA})`);
    gX.addColorStop(0.68, `rgba(46,21,25,${midA})`);
    gX.addColorStop(1, 'rgba(46,21,25,0)');
    shCtx.fillStyle = gX;

    const topLocal = topY - M2_YTOP;
    const botLocal = botY - M2_YTOP;
    if (mode === 'slit') {
      shCtx.fillRect(0, 0, wSh, Math.max(0, topLocal));
      shCtx.fillRect(0, botLocal, wSh, Math.max(0, hSh - botLocal));
      // 上下边缘丝滑羽化淡出，零分条接缝
      shCtx.globalCompositeOperation = 'destination-in';
      const gY = shCtx.createLinearGradient(0, 0, 0, hSh);
      gY.addColorStop(0, 'rgba(0,0,0,0)');
      gY.addColorStop(0.11, 'rgba(0,0,0,1)');
      gY.addColorStop(0.89, 'rgba(0,0,0,1)');
      gY.addColorStop(1, 'rgba(0,0,0,0)');
      shCtx.fillStyle = gY;
      shCtx.fillRect(0, 0, wSh, hSh);
    } else {
      shCtx.fillRect(0, topLocal, wSh, d);
    }
    shCtx.restore();

    ctx.drawImage(shCv, M2_WALL_X, M2_YTOP);

    // 开启辅助开关时，补上极淡的几何阴影直线边界虚线（不堆文字）
    if (strong) {
      ctx.save();
      const dashG = ctx.createLinearGradient(M2_WALL_X, 0, M2_XR, 0);
      dashG.addColorStop(0, 'rgba(94,74,71,.48)');
      dashG.addColorStop(0.82, 'rgba(94,74,71,.24)');
      dashG.addColorStop(1, 'rgba(94,74,71,0)');
      ctx.strokeStyle = dashG;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 6]);
      ctx.beginPath(); ctx.moveTo(M2_WALL_X, topY); ctx.lineTo(M2_XR, topY); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(M2_WALL_X, botY); ctx.lineTo(M2_XR, botY); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  function drawM2Barrier(ctx, mode, d, showDragHint) {
    const topY = M2_CY - d / 2, botY = M2_CY + d / 2;
    ctx.save();
    if (mode === 'slit') {
      // 上挡板（顶部自然羽化淡出，绝不撞出硬边框）
      const gTop = ctx.createLinearGradient(0, M2_YTOP, 0, Math.min(topY, M2_YTOP + 76));
      gTop.addColorStop(0, 'rgba(59,34,38,0)');
      gTop.addColorStop(1, '#3B2226');
      ctx.fillStyle = gTop;
      squirclePath(ctx, M2_WALL_X - 8, M2_YTOP, 16, Math.max(8, topY - M2_YTOP), 8);
      ctx.fill();
      // 下挡板（底部自然羽化淡出）
      const gBot = ctx.createLinearGradient(0, M2_YBOT, 0, Math.max(botY, M2_YBOT - 76));
      gBot.addColorStop(0, 'rgba(59,34,38,0)');
      gBot.addColorStop(1, '#3B2226');
      ctx.fillStyle = gBot;
      squirclePath(ctx, M2_WALL_X - 8, botY, 16, Math.max(8, M2_YBOT - botY), 8);
      ctx.fill();
    } else {
      // 障碍物（居中厚实圆角立柱，上下全开放）
      ctx.fillStyle = '#3B2226';
      squirclePath(ctx, M2_WALL_X - 10, topY, 20, d, 10);
      ctx.fill();
    }

    // 上下可拖动红球手柄
    for (const hy of [topY, botY]) {
      ctx.fillStyle = 'rgba(184,29,44,.16)';
      ctx.beginPath(); ctx.arc(M2_WALL_X, hy, 16, 0, TWO_PI); ctx.fill();
      drawBead3D(ctx, M2_WALL_X, hy, 9.5, 'red');
    }

    // 左侧轻巧尺寸标尺 d（不挡右侧衍射波）
    const bx = M2_WALL_X - 24;
    ctx.strokeStyle = 'rgba(46,21,25,.55)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(bx, topY + 2); ctx.lineTo(bx, botY - 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx - 4, topY + 2); ctx.lineTo(bx + 4, topY + 2);
    ctx.moveTo(bx - 4, botY - 2); ctx.lineTo(bx + 4, botY - 2);
    ctx.stroke();
    ctx.restore();

    api.tex(ctx, L`$d=${Math.round(d)}$`, bx - 10, M2_CY + 6, { size: 17.5, weight: 800, align: 'right', color: C.ink });
    if (showDragHint) {
      api.tex(ctx, mode === 'slit' ? '↕ 拖红点调孔宽' : '↕ 拖红点调尺寸', M2_WALL_X + 20, botY + 28, { size: 16, weight: 700, color: C.accent });
    }
  }

  // 按真实衍射发散半角 thetaEff = arcsin(min(1, λ/d)) 绘制有效金色包络面（宽孔/宽障自然收直，绝不假画 90° 弯弧）
  function strokeSlitWavefront(ctx, r, yA, yB, thetaEff, color, lw, alpha) {
    if (alpha <= 0.02 || r <= 1) return;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color; ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(M2_WALL_X, yA, r, -thetaEff, 0);
    if (yB > yA + 0.5) ctx.lineTo(M2_WALL_X + r, yB);
    ctx.arc(M2_WALL_X, yB, r, 0, thetaEff);
    ctx.stroke();
    ctx.restore();
  }

  function strokeObstacleWavefront(ctx, r, topY, botY, thetaEff, color, lw, alpha) {
    if (alpha <= 0.02 || r <= 1) return;
    const xF = M2_WALL_X + r;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color; ctx.lineWidth = lw;
    // 上方直行段 + 仅按真实衍射角 thetaEff 弯入阴影的边缘弧
    ctx.beginPath();
    ctx.moveTo(xF, M2_YTOP + 18);
    ctx.lineTo(xF, topY);
    if (thetaEff > 0.03) ctx.arc(M2_WALL_X, topY, r, 0, thetaEff);
    ctx.stroke();
    // 下方直行段 + 仅按真实衍射角 thetaEff 弯入阴影的边缘弧
    ctx.beginPath();
    ctx.moveTo(xF, M2_YBOT - 18);
    ctx.lineTo(xF, botY);
    if (thetaEff > 0.03) ctx.arc(M2_WALL_X, botY, r, 0, -thetaEff, true);
    ctx.stroke();
    ctx.restore();
  }

  // 真实 2D 瑞利-索末菲（小孔）+ 精确巴比涅（障碍物）物理场渲染
  // 视觉自动曝光校准：窄孔透出总能量小，右区做物理孔径自动曝光补偿使「明显衍射」色彩饱满清晰；
  // 宽孔/宽障 (d >> λ) 时按 d/λ 提高阴影区消光门槛，让极弱残差保持干净平静，杜绝视觉误解。
  function renderM2RayleighField(ctx, prog, alphaScale = 1) {
    const { mode, d } = m2State;
    const W2 = offCv.width, H2 = offCv.height;
    const data = offImg.data;
    const scaleX = W2 / M2_W, scaleY = H2 / M2_H;
    const xWallGrid = (M2_WALL_X - M2_XL) * scaleX;
    const startXGrid = (M2_START_X - M2_XL) * scaleX;
    const cyGrid = H2 * 0.5;
    const dGrid = d * scaleY;
    const halfGrid = dGrid * 0.5;
    const lamGrid = M2_LAM * scaleX;
    const progGrid = prog * scaleX;
    const preGrid = xWallGrid - startXGrid;
    const phOff = (TWO_PI / Math.max(4, lamGrid)) * (startXGrid + progGrid);

    const dOverLam = d / M2_LAM;
    // 窄孔自动曝光增益：d = 24 (0.55λ) → ~3.8×，d >= 2.2λ → 1.0×（宽孔完全不放大！）
    const slitAutoGain = mode === 'slit' ? clamp((2.35 * M2_LAM) / Math.max(d, 16), 1.0, 3.9) : 1.0;
    // 阴影区残差消光底噪：明显衍射 (d <= λ) 仅 0.03 饱满透出；不明显衍射 (d >= 3λ) 升至 0.19 让阴影干净平静
    const shadowFloor = 0.03 + 0.16 * smoothstep(1.15, 3.2, dOverLam);

    for (let j = 0; j < H2; j++) {
      const fy = smoothstep(0, 15, j) * smoothstep(0, 15, H2 - 1 - j);
      const dyC = Math.abs(j - cyGrid);
      for (let i = 0; i < W2; i++) {
        const idx = (j * W2 + i) * 4;
        const fx = smoothstep(0, 16, i) * smoothstep(0, 22, W2 - 1 - i);
        const edgeFade = fx * fy;
        if (edgeFade <= 0.005) { data[idx + 3] = 0; continue; }

        let distArr;
        if (i <= xWallGrid) {
          distArr = i - startXGrid;
        } else if (mode === 'slit') {
          const dyEdge = Math.max(0, dyC - halfGrid);
          distArr = preGrid + Math.hypot(i - xWallGrid, dyEdge);
        } else {
          if (dyC >= halfGrid) distArr = i - startXGrid;
          else distArr = preGrid + Math.hypot(i - xWallGrid, halfGrid - dyC);
        }
        const frontMask = smoothstep(-2, 5.5, progGrid - distArr);
        if (frontMask <= 0.005) { data[idx + 3] = 0; continue; }

        const val = diffractionRayleighField(i, j, xWallGrid, cyGrid, dGrid, lamGrid, phOff, mode);
        let mag = Math.abs(val);
        const inRight = i > xWallGrid;
        if (inRight && mode === 'slit') {
          // 窄孔自动曝光补偿（仅对小孔右区做均匀标尺曝光，不改任何空间分布与相消结构！）
          mag = Math.tanh(mag * slitAutoGain * 1.15);
        }
        const inShadow = inRight && (mode === 'slit' ? dyC > halfGrid : dyC < halfGrid);
        const floor = inShadow ? shadowFloor : 0.03;
        const norm = clamp((mag - floor) / (1 - floor), 0, 1);
        const alpha = Math.round(Math.pow(norm, 0.68) * 236 * alphaScale * edgeFade * frontMask);
        if (val >= 0) {
          data[idx] = 223; data[idx + 1] = 62; data[idx + 2] = 59; // 暖珊瑚红波峰
        } else {
          data[idx] = 37; data[idx + 1] = 99; data[idx + 2] = 235; // 清澈深蓝波谷
        }
        data[idx + 3] = alpha;
      }
    }
    offCtx.putImageData(offImg, 0, 0);

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(offCv, M2_XL, M2_YTOP, M2_W, M2_H);
    ctx.restore();
  }

  function renderM2Huygens(ctx) {
    const { mode, d, showEnv, progH } = m2State;
    const topY = M2_CY - d / 2, botY = M2_CY + d / 2;
    const thetaEff = Math.asin(Math.min(1, M2_LAM / Math.max(1, d)));
    // 明显衍射时子波虚线清晰醒目，不明显衍射时阴影内构造虚线自动退淡，避免视觉误导
    const obvWeight = 1 - smoothstep(1.2, 3.2, d / M2_LAM);

    ctx.save();
    ctx.beginPath(); ctx.rect(M2_XL, M2_YTOP, M2_W, M2_H); ctx.clip();

    if (progH <= 0.01) {
      // 进幕初始静置一道竖直入射波前，干净等待老师点击演示
      const gV = ctx.createLinearGradient(0, M2_YTOP + 16, 0, M2_YBOT - 16);
      gV.addColorStop(0, 'rgba(184,29,44,0)');
      gV.addColorStop(0.12, C.accent);
      gV.addColorStop(0.88, C.accent);
      gV.addColorStop(1, 'rgba(184,29,44,0)');
      ctx.strokeStyle = gV; ctx.lineWidth = 4.0;
      ctx.beginPath(); ctx.moveTo(M2_START_X, M2_YTOP + 16); ctx.lineTo(M2_START_X, M2_YBOT - 16); ctx.stroke();
      for (const ay of [M2_CY - 140, M2_CY, M2_CY + 140]) {
        ctx.strokeStyle = 'rgba(184,29,44,.72)'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(M2_START_X, ay); ctx.lineTo(M2_START_X + 38, ay); ctx.stroke();
        drawArrowHead(ctx, M2_START_X + 42, ay, 1, 0, C.accent, 10);
      }
      api.tex(ctx, '点画面开始演示惠更斯衍射', M2_START_X + 64, M2_CY - 30, { size: 18, weight: 800, color: C.accent });
    } else {
      // 1. 底层实时真实物理运算结果（饱满清晰，与连续水波视觉判定完全一致）
      renderM2RayleighField(ctx, progH, 0.96);

      // 2. 上层惠更斯子波圆教学叠层（仅首道波前画轻盈虚线子波圆 + 亮起次波源）
      const dAfter = progH - M2_PRE_X;
      if (dAfter > 0.5) {
        const r0 = dAfter;
        const r0Fade = smoothstep(740, 500, r0);
        const arcAlpha = (0.28 + 0.58 * obvWeight) * r0Fade;

        if (mode === 'slit') {
          const nSrc = d <= 48 ? 1 : (d <= 104 ? 3 : (d <= 185 ? 5 : 7));
          const srcYs = [];
          if (nSrc === 1) {
            srcYs.push(M2_CY);
          } else {
            const y0 = topY + 8, y1 = botY - 8;
            for (let k = 0; k < nSrc; k++) srcYs.push(y0 + (k / (nSrc - 1)) * (y1 - y0));
          }
          const yA = srcYs[0], yB = srcYs[srcYs.length - 1];

          if (r0 > 2 && arcAlpha > 0.02) {
            for (let k = 0; k < nSrc; k++) {
              const sy = srcYs[k];
              const isEdge = k === 0 || k === nSrc - 1;
              ctx.save();
              ctx.globalAlpha = arcAlpha;
              ctx.strokeStyle = isEdge ? 'rgba(23,107,135,.92)' : 'rgba(23,107,135,.48)';
              ctx.lineWidth = isEdge ? 2.4 : 1.6;
              ctx.setLineDash([8, 6]);
              ctx.beginPath(); ctx.arc(M2_WALL_X, sy, r0, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
              ctx.restore();
            }
          }

          if (showEnv && r0 > 4 && r0Fade > 0.02) {
            strokeSlitWavefront(ctx, r0, yA, yB, thetaEff, C.gold, 3.8, r0Fade);
            if (thetaEff > 0.25) {
              for (const ang of [-thetaEff * 0.55, thetaEff * 0.55]) {
                const sy = ang < 0 ? yA : yB;
                const ax = M2_WALL_X + r0 * Math.cos(ang), ay = sy + r0 * Math.sin(ang);
                ctx.save();
                ctx.globalAlpha = r0Fade;
                ctx.strokeStyle = C.gold; ctx.lineWidth = 2.4;
                ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + 30 * Math.cos(ang), ay + 30 * Math.sin(ang)); ctx.stroke();
                drawArrowHead(ctx, ax + 34 * Math.cos(ang), ay + 34 * Math.sin(ang), Math.cos(ang), Math.sin(ang), C.gold, 9.5);
                ctx.restore();
              }
            }
          }

          // 点亮小孔内的惠更斯次波源质点球
          for (const sy of srcYs) {
            ctx.fillStyle = 'rgba(37,99,235,.16)';
            ctx.beginPath(); ctx.arc(M2_WALL_X, sy, 11, 0, TWO_PI); ctx.fill();
            drawBead3D(ctx, M2_WALL_X, sy, 6.5, 'blue');
          }
        } else {
          // 障碍物模式：明显衍射时绕入阴影的子波弧清晰醒目，宽障碍物时退淡与平静阴影一致
          if (r0 > 2 && arcAlpha > 0.02) {
            ctx.save();
            ctx.globalAlpha = arcAlpha;
            ctx.strokeStyle = 'rgba(23,107,135,.88)'; ctx.lineWidth = 2.3; ctx.setLineDash([8, 6]);
            ctx.beginPath(); ctx.arc(M2_WALL_X, topY, r0, 0, Math.PI * 0.5); ctx.stroke();
            ctx.beginPath(); ctx.arc(M2_WALL_X, botY, r0, -Math.PI * 0.5, 0); ctx.stroke();
            ctx.restore();
          }

          if (showEnv && r0 > 4 && r0Fade > 0.02) {
            strokeObstacleWavefront(ctx, r0, topY, botY, thetaEff, C.gold, 3.8, r0Fade);
            if (thetaEff > 0.25) {
              for (const [sy, ang] of [[topY, thetaEff * 0.55], [botY, -thetaEff * 0.55]]) {
                const ax = M2_WALL_X + r0 * Math.cos(ang), ay = sy + r0 * Math.sin(ang);
                ctx.save();
                ctx.globalAlpha = r0Fade;
                ctx.strokeStyle = C.gold; ctx.lineWidth = 2.4;
                ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + 30 * Math.cos(ang), ay + 30 * Math.sin(ang)); ctx.stroke();
                drawArrowHead(ctx, ax + 34 * Math.cos(ang), ay + 34 * Math.sin(ang), Math.cos(ang), Math.sin(ang), C.gold, 9.5);
                ctx.restore();
              }
            }
          }
        }
      }
    }

    ctx.restore();
  }

  function renderM2Wave(ctx) {
    const { progW } = m2State;

    if (progW <= 0.01) {
      // 进幕/切入安静待命：左侧静置起始波前
      const gV = ctx.createLinearGradient(0, M2_YTOP + 16, 0, M2_YBOT - 16);
      gV.addColorStop(0, 'rgba(184,29,44,0)');
      gV.addColorStop(0.12, C.accent);
      gV.addColorStop(0.88, C.accent);
      gV.addColorStop(1, 'rgba(184,29,44,0)');
      ctx.save();
      ctx.strokeStyle = gV; ctx.lineWidth = 4.0;
      ctx.beginPath(); ctx.moveTo(M2_START_X, M2_YTOP + 16); ctx.lineTo(M2_START_X, M2_YBOT - 16); ctx.stroke();
      for (const ay of [M2_CY - 140, M2_CY, M2_CY + 140]) {
        ctx.strokeStyle = 'rgba(184,29,44,.72)'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(M2_START_X, ay); ctx.lineTo(M2_START_X + 38, ay); ctx.stroke();
        drawArrowHead(ctx, M2_START_X + 42, ay, 1, 0, C.accent, 10);
      }
      ctx.restore();
      api.tex(ctx, '点画面释放连续水波（红峰 · 蓝谷）', M2_START_X + 64, M2_CY - 30, { size: 18, weight: 800, color: C.accent });
      return;
    }

    renderM2RayleighField(ctx, progW, 1.0);
  }

  function renderM2(ctx, T) {
    applyM2State(T);
    const { view, mode, d, showEnv, paused, progH, progW } = m2State;

    // 1. 顶部极简参数与衍射明显度判断（固定波长 λ = 44，仅调尺寸 d）
    const obvious = d <= M2_LAM * 1.45;
    const dimName = mode === 'slit' ? '孔宽' : '障碍物尺寸';
    api.tex(ctx, L`${dimName} $d=${Math.round(d)}$ · 波长 $\lambda=${M2_LAM}$`, M2_XL, 128, { size: 18.5, weight: 700, color: C.ink });
    const statusText = obvious
      ? (mode === 'slit' ? '✓ d ≲ λ · 明显衍射（波绕入阴影区）' : '✓ d ≲ λ · 明显衍射（波绕过障碍物汇合）')
      : 'd ≫ λ · 衍射不明显（阴影区平静 · 近似直线）';
    api.tex(ctx, statusText, M2_XR, 128, { size: 18, weight: 800, align: 'right', color: obvious ? C.green : C.ink3 });

    // 2. 底层真实柔和投射的几何阴影（浮在暖纸上、位于波与子波圆下方，不盖脏波纹）
    drawM2ShadowZone(ctx, mode, d, showEnv);

    // 3. 主开放舞台（惠更斯解释 / 连续水波）
    if (view === 'huygens') renderM2Huygens(ctx);
    else renderM2Wave(ctx);

    // 4. 无框挡板 / 障碍物 + 可上下拖动红球手柄
    const isIdle = view === 'huygens' ? progH <= 0.01 : progW <= 0.01;
    drawM2Barrier(ctx, mode, d, isIdle);

    // 5. 底部极简控件（DESIGN.md §4.2：冷蓝灰分段条 ｜ 纯白灰边开关，不加波长滑条）
    drawSegGroup(ctx, M2_VIEW_SEG, view, 18.5);
    drawSegGroup(ctx, M2_MODE_SEG, mode, 18.5);
    const envLabel = view === 'huygens' ? '包络面' : '阴影加深';
    drawTogglePill(ctx, M2_ENV_BTN.x, M2_ENV_BTN.y, M2_ENV_BTN.w, M2_ENV_BTN.h, envLabel, showEnv, C.gold, 18.5);
    drawTogglePill(ctx, M2_PAUSE_BTN.x, M2_PAUSE_BTN.y, M2_PAUSE_BTN.w, M2_PAUSE_BTN.h, paused ? '▶ 继续' : '⏸ 定格', paused, C.ink2, 18.5);
  }

  function drawArrowHead(ctx, x, y, dx, dy, color, size = 12) {
    const ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(size, 0); ctx.lineTo(-size * 0.7, -size * 0.55); ctx.lineTo(-size * 0.7, size * 0.55); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  const actsM1 = [{
    name: '模块四：波的反射与波的折射',
    steps: [
      { id: 'm1_n1', kind: 'write', write: L`反射定律：同介质等大子波圆 $\Rightarrow$ **$i'=i$**；反射前后 **$f、v、\lambda$ 均不变**` },
      { id: 'm1_n2', kind: 'write', write: L`折射定律：**$\frac{\sin i}{\sin r}=\frac{v_1}{v_2}=\frac{\lambda_1}{\lambda_2}$**；波速**越慢越偏向法线**` },
      { id: 'm1_n3', kind: 'write', write: L`偏折本质：跨界 $v_1\ne v_2$ $\Rightarrow$ 子波圆**一大一小**，包络切线偏转` },
      { id: 'm1_n4', kind: 'write', write: L`跨界铁律：**$f$ 不变**（波源定）；**$v$ 变**（介质定）；$\lambda=\frac{v}{f}$ 随 $v$ 同增同减` },
      { id: 'm1_n5', kind: 'write', write: L`必考易错：垂直入射（$i=0^\circ$）**方向不变**，但 **$v$ 与 $\lambda$ 仍变**` },
    ],
  }];

  const actsM2 = [{
    name: '模块五：波的衍射',
    steps: [
      { id: 'm2_n1', kind: 'write', write: L`定义与普遍性：波**绕过障碍物或孔缝**进入阴影区；**一切波都能衍射**（波特有）` },
      { id: 'm2_n2', kind: 'write', write: L`明显条件：孔/障尺寸 **$d \lesssim \lambda$**（与波长相差不多或更小）` },
      { id: 'm2_n3', kind: 'write', write: L`物理本质：$d\gg\lambda$ 阴影区子波**峰谷互消**（近似直线）；$d\lesssim\lambda$ 无法抵消**明显绕弯**` },
      { id: 'm2_n4', kind: 'write', write: L`物理量不变：同介质衍射前后 **$v、f、\lambda$ 均不变**` },
      { id: 'm2_n5', kind: 'write', write: L`生活实例：**隔墙有耳**（声波 $\lambda$ 长）；水波绕芦苇；5G 频率高 **$\lambda$ 短绕障弱**` },
    ],
  }];

  return {
    acts: part === 'm1' ? actsM1 : actsM2,
    mount() {},
    attach(a) { api = a; },
    sim(dt) {
      if (part === 'm1') {
        if (m1State.paused) return;
        if (m1State.runL) m1State.progL += M1_V_LEFT * dt;
        if (m1State.runR) {
          const g = m1Geom(M1_CX_R);
          let speed;
          if (m1State.progR < M1_PRE_DIST) {
            speed = M1_V_PRE;
          } else if (g.iDeg < 1) {
            const sOutNow = (m1State.progR - M1_PRE_DIST) * g.ratio;
            speed = (sOutNow < 64 ? M1_V_SLOW : M1_V_POST_OUT) / g.ratio;
          } else if (m1State.progR < M1_PRE_DIST + g.hitSpan) {
            speed = M1_V_SLOW;
          } else {
            speed = M1_V_POST_OUT / g.ratio;
          }
          m1State.progR += speed * dt;
        }
        return;
      }
      if (m2State.paused) return;
      if (m2State.view === 'huygens' && m2State.runH) {
        let speed;
        if (m2State.progH < M2_PRE_X) speed = 122;
        else if (m2State.progH < M2_PRE_X + 165) speed = 36; // 刚过孔/障自动超慢放看子波圆拐入阴影区
        else speed = 58;
        m2State.progH += speed * dt;
      } else if (m2State.view === 'wave' && m2State.runW) {
        m2State.progW += 96 * dt;
      }
    },
    render(ctx, T) {
      if (part === 'm1') renderM1(ctx, T);
      else renderM2(ctx, T);
    },
    hit(x, y, T) {
      if (part === 'm1') return null;
      applyM2State(T);
      if (Math.abs(x - M2_WALL_X) < 48 && Math.abs(Math.abs(y - M2_CY) - m2State.d / 2) < 42) return 'jaw';
      return null;
    },
    grab(h, x, y, T) {
      this.drag(h, x, y, T);
    },
    drag(h, x, y, T) {
      if (part === 'm2' && h === 'jaw') {
        m2State.d = clamp(Math.round(Math.abs(y - M2_CY) * 2), 24, 300);
        pushM2(T);
      }
    },
    release() {},
    tap(x, y, T) {
      if (part === 'm1') {
        applyM1State(T);
        const phenomId = segHit(x, y, M1_PHENOM_SEG);
        if (phenomId) {
          if (m1State.phenom !== phenomId) {
            m1State.phenom = phenomId;
            if (phenomId === 'reflect') {
              m1State.v1 = 300; m1State.v2 = 300; m1State.iDeg = 42;
            } else {
              if (m1State.preset === 'air2water') { m1State.v1 = 180; m1State.v2 = 300; m1State.iDeg = 28; }
              else if (m1State.preset === 'water2air') { m1State.v1 = 300; m1State.v2 = 180; m1State.iDeg = 42; }
              else { m1State.v1 = 180; m1State.v2 = 300; m1State.iDeg = 0; }
            }
            m1State.progL = 0; m1State.runL = false;
            m1State.progR = 0; m1State.runR = false;
            m1State.paused = false;
            pushM1(T);
          }
          return;
        }
        const presetId = m1State.phenom === 'refract' ? segHit(x, y, M1_PRESET_SEG) : null;
        if (presetId) {
          m1State.preset = presetId;
          if (presetId === 'air2water') { m1State.v1 = 180; m1State.v2 = 300; m1State.iDeg = 28; }
          else if (presetId === 'water2air') { m1State.v1 = 300; m1State.v2 = 180; m1State.iDeg = 42; }
          else if (presetId === 'perp') { m1State.v1 = 180; m1State.v2 = 300; m1State.iDeg = 0; }
          m1State.progL = 0; m1State.runL = false;
          m1State.progR = 0; m1State.runR = false;
          m1State.paused = false;
          pushM1(T);
          return;
        }
        if (hitRect(x, y, M1_ENV_BTN)) {
          m1State.showEnv = !m1State.showEnv;
          pushM1(T);
          return;
        }
        if (hitRect(x, y, M1_PAUSE_BTN)) {
          m1State.paused = !m1State.paused;
          pushM1(T);
          return;
        }
        // 点左图 / 右图各自独立触发播放或重播
        if (x >= 140 && x <= 738 && y >= 150 && y <= 880) {
          m1State.progL = 0.01;
          m1State.runL = true;
          m1State.paused = false;
          pushM1(T);
        } else if (x > 738 && x <= 1340 && y >= 150 && y <= 880) {
          m1State.progR = 0.01;
          m1State.runR = true;
          m1State.paused = false;
          pushM1(T);
        }
        return;
      } else {
        applyM2State(T);
        const viewId = segHit(x, y, M2_VIEW_SEG);
        if (viewId) {
          if (m2State.view !== viewId) {
            m2State.view = viewId;
            m2State.progH = 0; m2State.runH = false;
            m2State.progW = 0; m2State.runW = false;
            m2State.paused = false;
            pushM2(T);
          }
          return;
        }
        const modeId = segHit(x, y, M2_MODE_SEG);
        if (modeId) {
          if (m2State.mode !== modeId) {
            m2State.mode = modeId;
            m2State.progH = 0; m2State.runH = false;
            m2State.progW = 0; m2State.runW = false;
            m2State.paused = false;
            pushM2(T);
          }
          return;
        }
        if (hitRect(x, y, M2_ENV_BTN)) {
          m2State.showEnv = !m2State.showEnv;
          pushM2(T);
          return;
        }
        if (hitRect(x, y, M2_PAUSE_BTN)) {
          m2State.paused = !m2State.paused;
          pushM2(T);
          return;
        }
        // 点击开放舞台：触发当前视角从头逐步演示
        if (x >= M2_XL && x <= M2_XR && y >= M2_YTOP && y <= M2_YBOT) {
          if (m2State.view === 'huygens') {
            m2State.progH = 0.01; m2State.runH = true; m2State.paused = false;
          } else {
            m2State.progW = 0.01; m2State.runW = true; m2State.paused = false;
          }
          pushM2(T);
        }
      }
    },
    togglePause(T) {
      if (part === 'm1') {
        applyM1State(T);
        m1State.paused = !m1State.paused;
        pushM1(T);
        api?.say(m1State.paused ? '⏸ 已定格（双指继续）' : '▶ 继续');
      } else {
        applyM2State(T);
        m2State.paused = !m2State.paused;
        pushM2(T);
        api?.say(m2State.paused ? '⏸ 已定格（双指继续）' : '▶ 继续');
      }
      return true;
    },
    truncate(t) {
      ev = ev.filter(e => e.t <= t);
      if (part === 'm1') {
        applyM1State(t);
        if (t <= 0.01) {
          m1State.progL = 0; m1State.runL = false;
          m1State.progR = 0; m1State.runR = false;
        }
      } else {
        applyM2State(t);
        if (t <= 0.01) {
          m2State.progH = 0; m2State.runH = false;
          m2State.progW = 0; m2State.runW = false;
        }
      }
    },
  };
}
