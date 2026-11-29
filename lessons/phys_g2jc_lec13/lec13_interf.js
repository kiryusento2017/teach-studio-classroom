// 第 13 讲 · 波的干涉两幕重构：
//   part = 'cond'   ：新第 4 幕「稳定干涉的条件」（1D 上下双轨质点链对照：同频稳定包络 vs 异频/相位漂移不稳）
//   part = 'pattern'：新第 5 幕「波的干涉图样与加强减弱判断」（经典 2D 双源动态同心圆波前图 + 紫红双曲线 + 定格/+T/4 + 探针声波干涉）
// 严格遵循 DESIGN.md：空白起手、唯一入场方向提示、演示台与右侧渐进板书完全解耦、常规独立胶囊、苹果三阶贝塞尔圆角。
import { TWO_PI, cond1DWave, interferenceAt } from './lec13_math.js';
import { squirclePath } from '../../player/squircle.js';

const C = {
  accent: '#B81D2C', deep: '#8C2A2C', soft: '#D9635C',
  ink: '#2E1519', ink2: '#5E4A47', ink3: '#97817C',
  tint: '#F5DCC4', line: '#EFC0B8', bg: '#FDF6F0',
  gold: '#C27C0E', blue: '#2563eb', green: '#15803d',
  hyp: '#9D2750',
};
const FONT = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';
const L = String.raw;

// 第 4 幕（1D 双轨）几何与 5 颗独立胶囊
const C_TOP = { x: 142, y: 112, w: 1226, h: 374, yc: 299, scaleY: 22.5 };
const C_BOT = { x: 142, y: 506, w: 1226, h: 374, yc: 693, scaleY: 20.5 };
const CX0 = 188, CX1 = 1326, X_MIN = -20, X_MAX = 20, N_BEADS = 81;
const COND_BTNS = [
  { id: 'play',  x: 148, y: 916, w: 128, h: 50 },
  { id: 'reset', x: 290, y: 916, w: 126, h: 50 },
  { id: 'env',   x: 430, y: 916, w: 114, h: 50 },
  { id: 'drift', x: 558, y: 916, w: 126, h: 50 },
  { id: 'slow',  x: 698, y: 916, w: 126, h: 50 },
];

// 第 5 幕（2D 经典神图）几何与 6 颗独立胶囊
const P_BOX_FULL  = { xL: 142, xR: 1368, yTop: 108, yBot: 882 };
const P_BOX_SPLIT = { xL: 142, xR: 1368, yTop: 108, yBot: 656 };
const P_PROBE_BOX = { x: 142, y: 672, w: 1226, h: 212 };
const P_SFX_BTN   = { x: 472, y: 822, w: 138, h: 42 };
const P_PERIOD = 3.2;
const PAT_BTNS = [
  { id: 'view',   x: 148, y: 916, w: 118, h: 50 },
  { id: 'lines',  x: 280, y: 916, w: 112, h: 50 },
  { id: 'probe',  x: 406, y: 916, w: 112, h: 50 },
  { id: 'inph',   x: 532, y: 916, w: 118, h: 50 },
  { id: 'pause',  x: 664, y: 916, w: 118, h: 50 },
  { id: 'stepQ',  x: 796, y: 916, w: 102, h: 50 },
];

export function lec13InterfBoard({ part = 'pattern' } = {}) {
  let api = null;
  let ev = [];
  const last = (type, T) => { let r = null; for (const e of ev) if (e.type === type && e.t <= T) r = e; return r; };
  const sp = (t, resp = 0.45) => { if (t <= 0) return 0; const w = TWO_PI / resp; return 1 - (1 + w * t) * Math.exp(-w * t); };
  const hitRect = (x, y, b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

  // ── 缓存 3D 小球贴图（质点链棕色球 & 追踪红球） ──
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

  // ════════════════════════════════════════════════════════════════════════
  // 新第 4 幕：稳定干涉的条件（1D 上下双轨质点链对照）
  // ════════════════════════════════════════════════════════════════════════
  const cState = {
    shown: false, shownT: 0,
    playing: false,
    showEnv: false,
    drift: false,
    slow: false,
    trackIdx: -1,     // 点击任一质点即可同时追踪上下两轨同一 x 坐标的振幅变化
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
      Object.assign(cState, { shown: false, shownT: 0, playing: false, showEnv: false, drift: false, slow: false, trackIdx: -1 });
    }
  }
  function sampleTop(x, st) {
    const phaseR = cState.drift ? 1.55 * st : 0;
    return cond1DWave(x, st, { lamL: 8, lamR: 8, ampL: 3, ampR: 3, v: 4, xL0: 0, xR0: 8, phaseR });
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

  function drawCondTrack(ctx, box, title, tagColor, sampleFn, envArr, yTicks, st, grow) {
    ctx.save();
    ctx.globalAlpha *= Math.min(1, grow * 1.4);
    squirclePath(ctx, box.x, box.y, box.w, box.h, 32);
    ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = C.line; ctx.stroke();

    // 坐标轴与刻度（全部使用 Canvas fillText，零 DOM 缓存开销）
    const x0px = xToPx(0);
    ctx.strokeStyle = 'rgba(46,21,25,.42)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(CX0 - 12, box.yc); ctx.lineTo(CX1 + 14, box.yc); ctx.stroke();
    // x 轴箭头
    ctx.fillStyle = 'rgba(46,21,25,.48)';
    ctx.beginPath(); ctx.moveTo(CX1 + 18, box.yc); ctx.lineTo(CX1 + 7, box.yc - 5); ctx.lineTo(CX1 + 7, box.yc + 5); ctx.closePath(); ctx.fill();
    // y 轴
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

    // 左上轨道小标签
    ctx.textAlign = 'left'; ctx.font = `700 19px ${FONT}`; ctx.fillStyle = tagColor;
    ctx.fillText(title, box.x + 26, box.y + 34);

    // 历史最大振幅包络线（一键看清“稳如葫芦串” vs “乱成厚带”）
    if (cState.showEnv) {
      let hasAny = false;
      for (let i = 0; i < N_BEADS; i++) if (envArr[i] > 0.05) { hasAny = true; break; }
      if (hasAny) {
        const drawEnvCurve = sign => {
          ctx.beginPath();
          let started = false;
          for (let i = 0; i < N_BEADS; i++) {
            if (envArr[i] <= 0.02) { started = false; continue; }
            const px = xToPx(beadX(i)), py = box.yc - sign * envArr[i] * box.scaleY;
            if (!started) { ctx.moveTo(px, py); started = true; } else ctx.lineTo(px, py);
          }
          ctx.stroke();
        };
        ctx.save();
        ctx.strokeStyle = 'rgba(184,29,44,.62)'; ctx.lineWidth = 2.4; ctx.setLineDash([8, 6]);
        drawEnvCurve(1);
        drawEnvCurve(-1);
        ctx.restore();
      }
    }

    // 绘制 81 颗立体棕色质点（复刻图 1 / 图 2 的直观颗粒感）
    const sprNormal = sphereSprite(6.5, '#B86B35', '#4E2209');
    const sprTrack  = sphereSprite(9.5, '#F43F5E', '#8C101E');
    const xLimit = CX0 + (CX1 - CX0) * Math.min(1, grow);
    for (let i = 0; i < N_BEADS; i++) {
      const xv = beadX(i);
      const px = xToPx(xv);
      if (px > xLimit) break;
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

  function renderCond(ctx, T, hint) {
    applyC(T);
    if (cState.shown) {
      const grow = sp(T - cState.shownT, 0.45);
      const topLabel = cState.drift ? '同频 · 相位差持续漂移（不恒定）' : '同频 · 相位差恒定（f₁ = f₂，λ₁ = λ₂）';
      drawCondTrack(ctx, C_TOP, topLabel, cState.drift ? C.gold : C.blue, sampleTop, envTop, [-6, -3, 3, 6], cState.simT, grow);
      drawCondTrack(ctx, C_BOT, '异频（f₁ ≠ f₂，λ₁ ≠ λ₂，同介质波速同）', C.accent, sampleBot, envBot, [-7, -4, 4, 7], cState.simT, grow);

      drawPill(ctx, COND_BTNS[0].x, COND_BTNS[0].y, COND_BTNS[0].w, COND_BTNS[0].h, cState.playing ? '⏸ 定格' : '▶ 相遇', cState.playing, C.accent, 19);
      drawPill(ctx, COND_BTNS[1].x, COND_BTNS[1].y, COND_BTNS[1].w, COND_BTNS[1].h, '重置分离', false, C.ink, 19);
      drawPill(ctx, COND_BTNS[2].x, COND_BTNS[2].y, COND_BTNS[2].w, COND_BTNS[2].h, '包络线', cState.showEnv, C.blue, 19);
      drawPill(ctx, COND_BTNS[3].x, COND_BTNS[3].y, COND_BTNS[3].w, COND_BTNS[3].h, '相位漂移', cState.drift, C.gold, 19);
      drawPill(ctx, COND_BTNS[4].x, COND_BTNS[4].y, COND_BTNS[4].w, COND_BTNS[4].h, '0.4× 慢放', cState.slow, C.ink, 19);
    }
    if (hint > 0) drawHint(ctx, T, Math.min(1, hint));
  }

  // ════════════════════════════════════════════════════════════════════════
  // 新第 5 幕：波的干涉图样与加强减弱判断（经典 2D 双源动态同心圆神图）
  // ════════════════════════════════════════════════════════════════════════
  const pState = {
    dropped: false, dropT: 0,
    view: 'wavefront',   // 'wavefront'（经典实峰虚谷同心圆）| 'ripple'（2D 实时水波涟漪场）
    showLines: false,    // 紫红实/虚双曲线（默认先关，留空间给老师带学生找交点再一键揭晓）
    probeOn: false,      // 探针 P + 底部实时波程差与 y-t 示波器（默认先关，给主图最大画幅）
    inPhase: true,
    pause: false,
    stepQCount: 0,       // 定格后按 +T/4 步进次数
    sfxOn: true,         // 遵循 DESIGN.md：探针声波强弱干涉音效默认开启（带一键静音）
    px: 755, py: 280,
    simT: 0,
  };

  // 水波场离屏缓冲（160×100 平滑放大）
  const offCv = document.createElement('canvas');
  offCv.width = 160; offCv.height = 100;
  const offCtx = offCv.getContext('2d');
  const offImg = offCtx.createImageData(160, 100);

  // 探针声波干涉 WebAudio（极柔和 330Hz 暖音，音量按合成振幅实时变化：强区响、弱区静音）
  const audio = { ctx: null, osc: null, gain: null };
  function syncAudio(ampRatio = 0) {
    try {
      const want = part === 'pattern' && pState.dropped && pState.probeOn && pState.sfxOn && api;
      if (want && !audio.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audio.ctx = new AC();
        audio.gain = audio.ctx.createGain();
        audio.gain.gain.value = 0;
        audio.gain.connect(audio.ctx.destination);
        audio.osc = audio.ctx.createOscillator();
        audio.osc.type = 'sine';
        audio.osc.frequency.value = 330;
        audio.osc.connect(audio.gain);
        audio.osc.start();
      }
      if (audio.ctx) {
        if (audio.ctx.state === 'suspended' && want) audio.ctx.resume().catch(() => {});
        const target = want ? 0.085 * Math.max(0, Math.min(1, ampRatio)) : 0;
        audio.gain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.04);
      }
    } catch {}
  }

  function pushP(T) { ev.push({ t: T, type: 'pat', ...pState }); }
  function applyP(T) {
    const e = last('pat', T);
    if (e) {
      const { t: _t, type: _tp, simT: _st, ...rest } = e;
      Object.assign(pState, rest);
    } else {
      Object.assign(pState, {
        dropped: false, dropT: 0, view: 'wavefront', showLines: false,
        probeOn: false, inPhase: true, pause: false, stepQCount: 0,
        sfxOn: true, px: 755, py: 280,
      });
    }
  }
  function getPatGeom() {
    const box = pState.probeOn ? P_BOX_SPLIT : P_BOX_FULL;
    const cx = (box.xL + box.xR) / 2;
    const cy = pState.probeOn ? 520 : 624;
    const lam = pState.probeOn ? 82 : 94;
    const dSrc = Math.round(lam * 3.18);
    return {
      box, lam, dSrc,
      s1: { x: cx - dSrc / 2, y: cy },
      s2: { x: cx + dSrc / 2, y: cy },
      cx, cy,
    };
  }

  // 两圆交点（用于实时高亮峰峰/谷谷/峰谷交点沿双曲线外滑）
  function circleIntersections(s1, r1, s2, r2) {
    const dx = s2.x - s1.x, dy = s2.y - s1.y;
    const d = Math.hypot(dx, dy);
    if (d <= 1e-3 || d > r1 + r2 || d < Math.abs(r1 - r2)) return [];
    const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
    const h2 = r1 * r1 - a * a;
    if (h2 < 0) return [];
    const h = Math.sqrt(h2);
    const xm = s1.x + (a * dx) / d, ym = s1.y + (a * dy) / d;
    const rx = (-dy * h) / d, ry = (dx * h) / d;
    return h < 0.5 ? [[xm, ym]] : [[xm + rx, ym + ry], [xm - rx, ym - ry]];
  }

  function renderPattern(ctx, T, hint) {
    applyP(T);
    if (!pState.dropped) {
      syncAudio(0);
      if (hint > 0) drawHint(ctx, T, Math.min(1, hint));
      return;
    }

    const { box, lam, dSrc, s1, s2, cx, cy } = getPatGeom();
    const boxW = box.xR - box.xL, boxH = box.yBot - box.yTop;
    const st = pState.simT;
    const phase = ((st / P_PERIOD) % 1 + 1) % 1;
    // 落源扩散波前半径：进幕后 ~2s 铺满全图，视觉自然生长
    const maxR = Math.hypot(boxW, boxH);
    const frontR = Math.min(maxR, Math.max(20, (T - pState.dropT) * (lam / P_PERIOD) * 5.2 + 96));

    ctx.save();
    squirclePath(ctx, box.xL, box.yTop, boxW, boxH, 36);
    ctx.fillStyle = 'rgba(255,255,255,.95)';
    ctx.fill();
    ctx.clip();

    if (pState.view === 'ripple') {
      // 2D 实时水波涟漪场
      const W2 = offCv.width, H2 = offCv.height;
      const data = offImg.data;
      const k = TWO_PI / lam;
      const om = TWO_PI / P_PERIOD;
      const ph2 = pState.inPhase ? 0 : Math.PI;
      for (let j = 0; j < H2; j++) {
        const wy = box.yTop + ((j + 0.5) / H2) * boxH;
        for (let i = 0; i < W2; i++) {
          const wx = box.xL + ((i + 0.5) / W2) * boxW;
          const r1 = Math.hypot(wx - s1.x, wy - s1.y);
          const r2 = Math.hypot(wx - s2.x, wy - s2.y);
          const w1 = r1 <= frontR ? Math.cos(k * r1 - om * st) : 0;
          const w2 = r2 <= frontR ? Math.cos(k * r2 - om * st + ph2) : 0;
          const v = 0.5 * (w1 + w2);
          const idx = (j * W2 + i) * 4;
          const pos = Math.max(0, v), neg = Math.max(0, -v);
          data[idx]     = Math.round(252 - neg * 62);
          data[idx + 1] = Math.round(244 - pos * 124 - neg * 22);
          data[idx + 2] = Math.round(238 - pos * 102 + neg * 18);
          data[idx + 3] = 255;
        }
      }
      offCtx.putImageData(offImg, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(offCv, box.xL, box.yTop, boxW, boxH);
    } else {
      // 经典教科书同心圆波前图（实线 = 波峰，虚线 = 波谷）
      const rings1Crest = [], rings1Trough = [], rings2Crest = [], rings2Trough = [];
      const ph2Off = pState.inPhase ? 0 : 0.5;
      const pushRings = (src, off, cArr, tArr) => {
        const p = (phase + off) % 1;
        for (let n = 0; n < 12; n++) {
          const rc = (n + p) * lam;
          if (rc > 6 && rc <= frontR) cArr.push(rc);
          const rt = (n + ((p + 0.5) % 1)) * lam;
          if (rt > 6 && rt <= frontR) tArr.push(rt);
        }
      };
      pushRings(s1, 0, rings1Crest, rings1Trough);
      pushRings(s2, ph2Off, rings2Crest, rings2Trough);

      // 先画波谷虚线，再画波峰实线
      ctx.strokeStyle = 'rgba(37,99,235,.44)'; ctx.lineWidth = 1.6; ctx.setLineDash([7, 6]);
      for (const r of rings1Trough) { ctx.beginPath(); ctx.arc(s1.x, s1.y, r, 0, TWO_PI); ctx.stroke(); }
      for (const r of rings2Trough) { ctx.beginPath(); ctx.arc(s2.x, s2.y, r, 0, TWO_PI); ctx.stroke(); }
      ctx.setLineDash([]);

      ctx.strokeStyle = 'rgba(46,21,25,.66)'; ctx.lineWidth = 2.0;
      for (const r of rings1Crest) { ctx.beginPath(); ctx.arc(s1.x, s1.y, r, 0, TWO_PI); ctx.stroke(); }
      for (const r of rings2Crest) { ctx.beginPath(); ctx.arc(s2.x, s2.y, r, 0, TWO_PI); ctx.stroke(); }

      // 实时高亮关键交点：峰×峰（红实点）、谷×谷（红空心圆）、峰×谷（淡蓝小点）
      const inBox = (x, y) => x >= box.xL + 16 && x <= box.xR - 16 && y >= box.yTop + 44 && y <= box.yBot - 16;
      // 峰×峰
      ctx.fillStyle = C.accent;
      for (const r1 of rings1Crest) for (const r2 of rings2Crest) {
        for (const [ix, iy] of circleIntersections(s1, r1, s2, r2)) {
          if (inBox(ix, iy)) { ctx.beginPath(); ctx.arc(ix, iy, 4.3, 0, TWO_PI); ctx.fill(); }
        }
      }
      // 谷×谷
      ctx.fillStyle = '#fff'; ctx.strokeStyle = C.accent; ctx.lineWidth = 2.2;
      for (const r1 of rings1Trough) for (const r2 of rings2Trough) {
        for (const [ix, iy] of circleIntersections(s1, r1, s2, r2)) {
          if (inBox(ix, iy)) { ctx.beginPath(); ctx.arc(ix, iy, 4.3, 0, TWO_PI); ctx.fill(); ctx.stroke(); }
        }
      }
      // 峰×谷
      ctx.fillStyle = 'rgba(37,99,235,.50)';
      for (const [aArr, bArr] of [[rings1Crest, rings2Trough], [rings1Trough, rings2Crest]]) {
        for (const r1 of aArr) for (const r2 of bArr) {
          for (const [ix, iy] of circleIntersections(s1, r1, s2, r2)) {
            if (inBox(ix, iy)) { ctx.beginPath(); ctx.arc(ix, iy, 3.0, 0, TWO_PI); ctx.fill(); }
          }
        }
      }

      // 左侧 λ 与 λ/2 间距微标（呼应教材图 3）
      const rSortedC = [...rings1Crest].sort((a, b) => a - b);
      if (rSortedC.length >= 3 && s1.x - rSortedC[2] > box.xL + 20) {
        const xA = s1.x - rSortedC[2], xB = s1.x - rSortedC[1], yDim = cy - 18;
        ctx.strokeStyle = C.ink2; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(xA, yDim); ctx.lineTo(xB, yDim); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(xA, yDim - 5); ctx.lineTo(xA, yDim + 5); ctx.moveTo(xB, yDim - 5); ctx.lineTo(xB, yDim + 5); ctx.stroke();
        ctx.font = `italic 700 18px "Times New Roman",serif`; ctx.fillStyle = C.ink; ctx.textAlign = 'center';
        ctx.fillText('λ', (xA + xB) / 2, yDim - 7);
      }
    }

    // 紫红双曲线族（加强区=实线，减弱区=虚线；同相/反相严格联动，无写反 bug）
    if (pState.showLines) {
      const drawHyperbola = (dr, col, dash, lw, tag) => {
        if (Math.abs(dr) >= dSrc - 6) return;
        ctx.save();
        ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.setLineDash(dash);
        let topX = cx;
        if (Math.abs(dr) < 1e-3) {
          ctx.beginPath(); ctx.moveTo(cx, box.yTop + 38); ctx.lineTo(cx, box.yBot); ctx.stroke();
          topX = cx;
        } else {
          const a = Math.abs(dr) / 2, c = dSrc / 2, b = Math.sqrt(Math.max(1, c * c - a * a));
          const sgn = dr > 0 ? 1 : -1;
          ctx.beginPath();
          let first = true;
          for (let k = 0; k <= 90; k++) {
            const yy = box.yTop + 38 + (k / 90) * (box.yBot - (box.yTop + 38));
            const dy = yy - cy;
            const xx = cx + sgn * a * Math.sqrt(1 + (dy * dy) / (b * b));
            if (first) { topX = xx; ctx.moveTo(xx, yy); first = false; } else ctx.lineTo(xx, yy);
          }
          ctx.stroke();
        }
        ctx.setLineDash([]);
        const leftSafe = box.xL + (pState.view === 'wavefront' ? 302 : 212);
        const rightSafe = box.xR - (pState.pause || pState.stepQCount > 0 ? 214 : 26);
        if (topX > leftSafe && topX < rightSafe) {
          ctx.font = `700 18px ${FONT}`; ctx.textAlign = 'center';
          ctx.fillStyle = tag === '强' ? C.hyp : C.ink3;
          ctx.fillText(tag, topX, box.yTop + 30);
        }
        ctx.restore();
      };
      for (let m = -3; m <= 3; m++) {
        const drStrong = pState.inPhase ? m * lam : (m + 0.5) * lam;
        const drWeak   = pState.inPhase ? (m + 0.5) * lam : m * lam;
        drawHyperbola(drStrong, 'rgba(157,39,80,.72)', [], 2.7, '强');
        drawHyperbola(drWeak,   'rgba(157,39,80,.42)', [9, 7], 2.0, '弱');
      }
    }

    // 两波源 S1、S2
    for (const [s, sub] of [[s1, '1'], [s2, '2']]) {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x, s.y, 13, 0, TWO_PI); ctx.fill();
      ctx.fillStyle = pState.inPhase || sub === '1' ? C.ink : C.gold;
      ctx.beginPath(); ctx.arc(s.x, s.y, 8, 0, TWO_PI); ctx.fill();
      ctx.font = `italic 700 21px "Times New Roman",serif`; ctx.fillStyle = C.ink; ctx.textAlign = 'center';
      ctx.fillText(`S${sub === '1' ? '₁' : '₂'}`, s.x, s.y + 32);
    }

    // 探针 P 及连线 r1、r2
    const pxClamped = Math.max(box.xL + 24, Math.min(box.xR - 24, pState.px));
    const pyClamped = Math.max(box.yTop + 44, Math.min(box.yBot - 24, pState.py));
    if (pState.probeOn) {
      ctx.save();
      ctx.strokeStyle = 'rgba(46,21,25,.65)'; ctx.lineWidth = 2.2; ctx.setLineDash([7, 6]);
      ctx.beginPath(); ctx.moveTo(s1.x, s1.y); ctx.lineTo(pxClamped, pyClamped); ctx.lineTo(s2.x, s2.y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = C.green; ctx.beginPath(); ctx.arc(pxClamped, pyClamped, 14, 0, TWO_PI); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.2; ctx.stroke();
      ctx.font = `700 20px ${FONT}`; ctx.fillStyle = C.green; ctx.textAlign = 'left';
      ctx.fillText('P', pxClamped + 18, pyClamped - 6);
      ctx.restore();
    }

    // 左上精简图例（不抢台词）
    ctx.save();
    squirclePath(ctx, box.xL + 16, box.yTop + 14, pState.view === 'wavefront' ? 270 : 180, 36, 999);
    ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.fill();
    ctx.strokeStyle = C.line; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.font = `600 15px ${FONT}`; ctx.textAlign = 'left'; ctx.fillStyle = C.ink2;
    if (pState.view === 'wavefront') {
      ctx.fillText(pState.inPhase ? '—— 波峰   - - 波谷 · 同相源' : '—— 波峰   - - 波谷 · 反相源', box.xL + 32, box.yTop + 37);
    } else {
      ctx.fillText(pState.inPhase ? '2D 水波场 · 同相源' : '2D 水波场 · 反相源', box.xL + 32, box.yTop + 37);
    }
    ctx.restore();

    // 右上定格/+T/4 步进指示
    if (pState.pause || pState.stepQCount > 0) {
      const qTxt = pState.stepQCount > 0 ? `定格 · 已推进 ${pState.stepQCount}/4 T` : '⏸ 已定格';
      ctx.save();
      squirclePath(ctx, box.xR - 196, box.yTop + 14, 180, 36, 999);
      ctx.fillStyle = 'rgba(194,124,14,.14)'; ctx.fill();
      ctx.strokeStyle = 'rgba(194,124,14,.45)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.font = `700 15px ${FONT}`; ctx.fillStyle = C.gold; ctx.textAlign = 'center';
      ctx.fillText(qTxt, box.xR - 106, box.yTop + 37);
      ctx.restore();
    }
    ctx.restore();

    // 外框描边
    ctx.strokeStyle = C.line; ctx.lineWidth = 2;
    squirclePath(ctx, box.xL, box.yTop, boxW, boxH, 36); ctx.stroke();

    // 底部探针 P 实时波程差 + 振动示波器 + 声波强弱音效
    if (pState.probeOn) {
      const pInfo = interferenceAt(pxClamped, pyClamped, s1, s2, lam, pState.inPhase, 1, 1);
      syncAudio(pInfo.amp / 2);

      const pb = P_PROBE_BOX;
      ctx.save();
      squirclePath(ctx, pb.x, pb.y, pb.w, pb.h, 30);
      ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fill();
      ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.stroke();

      const kindTxt = pInfo.kind === 'strengthen' ? '振动加强点（合振幅 2A）' : pInfo.kind === 'weaken' ? '振动减弱点（合振幅 ≈ 0）' : `中间状态点（合振幅 ${pInfo.amp.toFixed(2)}A）`;
      const kindCol = pInfo.kind === 'strengthen' ? C.accent : pInfo.kind === 'weaken' ? C.blue : C.ink;
      ctx.textAlign = 'left';
      ctx.font = `700 22px ${FONT}`; ctx.fillStyle = C.ink;
      ctx.fillText(`Δr = |r₁ − r₂| = ${pInfo.ratio.toFixed(2)} λ`, pb.x + 28, pb.y + 46);
      ctx.font = `700 21px ${FONT}`; ctx.fillStyle = kindCol;
      ctx.fillText(kindTxt, pb.x + 28, pb.y + 88);
      ctx.font = `500 17px ${FONT}`; ctx.fillStyle = C.ink3;
      ctx.fillText('拖动绿点 P 观察波程差、振动合成与声音强弱', pb.x + 28, pb.y + 126);

      // 探针条内音效开关（不额外占底部胶囊）
      drawPill(ctx, P_SFX_BTN.x, P_SFX_BTN.y, P_SFX_BTN.w, P_SFX_BTN.h, pState.sfxOn ? '🔊 声波：开' : '🔇 已静音', pState.sfxOn, C.gold, 16);

      // 竖直实时振子小球（置于左侧，与右侧声波按钮彻底拉开间距）
      const k = TWO_PI / lam, om = TWO_PI / P_PERIOD, ph2 = pState.inPhase ? 0 : Math.PI;
      const y1Now = Math.cos(k * pInfo.r1 - om * st);
      const y2Now = Math.cos(k * pInfo.r2 - om * st + ph2);
      const yNow = y1Now + y2Now;
      const bobX = pb.x + 56, bobYc = pb.y + 164, bobAmp = 18;
      ctx.strokeStyle = 'rgba(94,74,71,.24)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(bobX, bobYc - 2 * bobAmp); ctx.lineTo(bobX, bobYc + 2 * bobAmp); ctx.stroke();
      ctx.fillStyle = C.accent; ctx.beginPath(); ctx.arc(bobX, bobYc - yNow * bobAmp, 8.5, 0, TWO_PI); ctx.fill();
      ctx.font = `600 16px ${FONT}`; ctx.fillStyle = C.ink2; ctx.textAlign = 'left';
      ctx.fillText(`此刻 y = ${yNow.toFixed(2)} A`, bobX + 20, bobYc + 6);

      // 右侧 y(t) 实时示波器
      const gx0 = 664, gx1 = 1334, gyc = pb.y + 118, gAmp = 36;
      ctx.strokeStyle = 'rgba(94,74,71,.26)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(gx0, gyc); ctx.lineTo(gx1, gyc); ctx.stroke();
      const plotOsc = (fn, col, lw, dash = []) => {
        ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.setLineDash(dash); ctx.beginPath();
        for (let i = 0; i <= 160; i++) {
          const tau = st - (1 - i / 160) * (P_PERIOD * 1.6);
          const X = gx0 + (i / 160) * (gx1 - gx0);
          const Y = gyc - fn(tau) * gAmp;
          i === 0 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y);
        }
        ctx.stroke(); ctx.setLineDash([]);
      };
      plotOsc(tau => Math.cos(k * pInfo.r1 - om * tau), C.blue, 2.2, [7, 5]);
      plotOsc(tau => Math.cos(k * pInfo.r2 - om * tau + ph2), C.gold, 2.2, [7, 5]);
      plotOsc(tau => Math.cos(k * pInfo.r1 - om * tau) + Math.cos(k * pInfo.r2 - om * tau + ph2), C.accent, 4.0);
      ctx.fillStyle = C.accent; ctx.beginPath(); ctx.arc(gx1, gyc - yNow * gAmp, 6, 0, TWO_PI); ctx.fill();
      ctx.font = `700 17px ${FONT}`; ctx.fillStyle = C.ink; ctx.textAlign = 'left';
      ctx.fillText('P 点实时振动：y₁(蓝虚) · y₂(金虚) · y合(红实)', gx0, pb.y + 32);
      ctx.restore();
    } else {
      syncAudio(0);
    }

    // 底部 6 颗常规独立胶囊
    drawPill(ctx, PAT_BTNS[0].x, PAT_BTNS[0].y, PAT_BTNS[0].w, PAT_BTNS[0].h, pState.view === 'wavefront' ? '波前图' : '水波场', pState.view === 'ripple', C.blue, 19);
    drawPill(ctx, PAT_BTNS[1].x, PAT_BTNS[1].y, PAT_BTNS[1].w, PAT_BTNS[1].h, '强弱线', pState.showLines, C.hyp, 19);
    drawPill(ctx, PAT_BTNS[2].x, PAT_BTNS[2].y, PAT_BTNS[2].w, PAT_BTNS[2].h, '探针 P', pState.probeOn, C.green, 19);
    drawPill(ctx, PAT_BTNS[3].x, PAT_BTNS[3].y, PAT_BTNS[3].w, PAT_BTNS[3].h, pState.inPhase ? '同相源' : '反相源', !pState.inPhase, C.gold, 19);
    drawPill(ctx, PAT_BTNS[4].x, PAT_BTNS[4].y, PAT_BTNS[4].w, PAT_BTNS[4].h, pState.pause ? '▶ 继续' : '⏸ 定格', pState.pause, C.gold, 19);
    drawPill(ctx, PAT_BTNS[5].x, PAT_BTNS[5].y, PAT_BTNS[5].w, PAT_BTNS[5].h, '+T/4', false, C.accent, 19);
  }

  // ── 唯一入场方向提示（方案 1：仅空白画布时显示，进演示台后零干扰） ──
  function drawHint(ctx, T, k) {
    const id = api.stepId;
    const pulse = 0.5 + 0.5 * Math.sin(T * 4);
    if (id === 'ic_draw') {
      const x0 = 188, x1 = 1326, y = 496;
      ctx.save();
      ctx.strokeStyle = `rgba(184,29,44,${0.36 * k * (0.45 + 0.55 * pulse)})`; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(x0, y, 16 + 7 * pulse, 0, TWO_PI); ctx.stroke();
      ctx.fillStyle = `rgba(184,29,44,${0.72 * k})`; ctx.beginPath(); ctx.arc(x0, y, 8, 0, TWO_PI); ctx.fill();
      ctx.strokeStyle = `rgba(184,29,44,${0.30 * k})`; ctx.lineWidth = 4.5; ctx.setLineDash([12, 12]); ctx.lineDashOffset = -T * 48;
      ctx.beginPath(); ctx.moveTo(x0 + 18, y); ctx.lineTo(x1 - 18, y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = `rgba(184,29,44,${0.55 * k})`;
      ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x1 - 20, y - 10); ctx.lineTo(x1 - 20, y + 10); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (id === 'ip_drop') {
      const { s1, s2 } = getPatGeom();
      ctx.save();
      for (const s of [s1, s2]) {
        ctx.strokeStyle = `rgba(184,29,44,${0.36 * k * (0.45 + 0.55 * pulse)})`; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(s.x, s.y, 18 + 14 * pulse, 0, TWO_PI); ctx.stroke();
        ctx.fillStyle = `rgba(184,29,44,${0.72 * k})`; ctx.beginPath(); ctx.arc(s.x, s.y, 8, 0, TWO_PI); ctx.fill();
      }
      ctx.restore();
    }
  }

  // ── 步进与手势交互 ──
  function sim(dt) {
    if (part === 'cond') {
      if (!cState.shown || !cState.playing) return;
      cState.simT += dt * (cState.slow ? 0.4 : 1.0);
      updateEnvelopes(cState.simT);
      return;
    }
    if (!pState.dropped || pState.pause) return;
    pState.simT += dt;
  }

  function hit(x, y, T) {
    if (part === 'pattern') {
      applyP(T);
      if (pState.dropped && pState.probeOn && Math.hypot(x - pState.px, y - pState.py) < 56) return 'probe';
    }
    return null;
  }
  function grab(h, x, y, T) { drag(h, x, y, T); }
  function drag(h, x, y, T) {
    if (h === 'probe') {
      const { box } = getPatGeom();
      pState.px = Math.max(box.xL + 24, Math.min(box.xR - 24, Math.round(x)));
      pState.py = Math.max(box.yTop + 44, Math.min(box.yBot - 24, Math.round(y)));
      pushP(T);
    }
  }
  function release() {}

  function tap(x, y, T) {
    if (part === 'cond') {
      applyC(T);
      if (!cState.shown) {
        if (x >= 136 && x <= 1380 && y >= 100 && y <= 880) {
          cState.shown = true; cState.shownT = T; cState.simT = 0; clearEnv(); pushC(T); api.done('ic_draw');
        }
        return;
      }
      if (hitRect(x, y, COND_BTNS[0])) { cState.playing = !cState.playing; pushC(T); return; }
      if (hitRect(x, y, COND_BTNS[1])) { cState.simT = 0; cState.playing = false; clearEnv(); pushC(T); return; }
      if (hitRect(x, y, COND_BTNS[2])) { cState.showEnv = !cState.showEnv; pushC(T); return; }
      if (hitRect(x, y, COND_BTNS[3])) { cState.drift = !cState.drift; envTop.fill(0); pushC(T); return; }
      if (hitRect(x, y, COND_BTNS[4])) { cState.slow = !cState.slow; pushC(T); return; }
      // 点击任一轨道内靠近某质点 → 锁定/取消追踪该 x 坐标
      const inTrack = (y >= C_TOP.y && y <= C_TOP.y + C_TOP.h) || (y >= C_BOT.y && y <= C_BOT.y + C_BOT.h);
      if (inTrack && x >= CX0 - 16 && x <= CX1 + 16) {
        const idx = Math.max(0, Math.min(N_BEADS - 1, Math.round(((x - CX0) / (CX1 - CX0)) * (N_BEADS - 1))));
        cState.trackIdx = cState.trackIdx === idx ? -1 : idx;
        pushC(T);
      }
      return;
    }

    applyP(T);
    if (!pState.dropped) {
      if (x >= 136 && x <= 1380 && y >= 100 && y <= 880) {
        pState.dropped = true; pState.dropT = T; pState.simT = 0; pushP(T); api.done('ip_drop');
      }
      return;
    }
    if (pState.probeOn && hitRect(x, y, P_SFX_BTN)) {
      pState.sfxOn = !pState.sfxOn; pushP(T); return;
    }
    if (hitRect(x, y, PAT_BTNS[0])) { pState.view = pState.view === 'wavefront' ? 'ripple' : 'wavefront'; pushP(T); return; }
    if (hitRect(x, y, PAT_BTNS[1])) { pState.showLines = !pState.showLines; pushP(T); return; }
    if (hitRect(x, y, PAT_BTNS[2])) {
      pState.probeOn = !pState.probeOn;
      if (pState.probeOn && pState.py > P_BOX_SPLIT.yBot - 30) pState.py = 310;
      pushP(T); return;
    }
    if (hitRect(x, y, PAT_BTNS[3])) { pState.inPhase = !pState.inPhase; pushP(T); return; }
    if (hitRect(x, y, PAT_BTNS[4])) {
      pState.pause = !pState.pause;
      if (!pState.pause) pState.stepQCount = 0;
      pushP(T); return;
    }
    if (hitRect(x, y, PAT_BTNS[5])) {
      pState.pause = true;
      pState.simT += P_PERIOD / 4;
      pState.stepQCount += 1;
      pushP(T);
    }
  }

  function stroke(path, T) {
    if (part === 'cond') {
      applyC(T);
      const [x0, y0] = path[0], [x1, y1] = path[path.length - 1];
      if (!cState.shown && Math.abs(x1 - x0) > 200 && Math.abs(y1 - y0) < 180) {
        cState.shown = true; cState.shownT = T; cState.simT = 0; clearEnv(); pushC(T); api.done('ic_draw');
      }
    }
  }

  // ── 翻页笔代做 + 渐进解耦板书 ──
  const path = (pts, dur) => {
    const n = Math.max(10, Math.round(dur * 60));
    const out = [{ at: 0, type: 'down', x: pts(0)[0], y: pts(0)[1] }];
    for (let k = 1; k <= n; k++) { const [x, y] = pts(k / n); out.push({ at: dur * (k / n), type: 'move', x, y }); }
    const [xe, ye] = pts(1); out.push({ at: dur + 0.02, type: 'up', x: xe, y: ye });
    return out;
  };
  const tapAt = (x, y) => [{ at: 0, type: 'down', x, y }, { at: 0.06, type: 'up', x, y }];
  const Wr = (id, write) => ({ id, kind: 'write', write, hint: '点右侧板书区（或按 →）写下这一条' });

  const actsCond = [{
    name: '模块三：稳定干涉的条件',
    progressiveNotes: true,
    blankNotesUntilWrite: true,
    steps: [
      { id: 'ic_draw', hint: '横划或轻点画出上下双轨质点链（或按 →）', auto: () => path(q => [188 + 1138 * q, 496], 0.42) },
      Wr('ic_n1', L`波的干涉：频率相同、相位差恒定、振动方向相同的两列波叠加时，某些区域振动总是加强，某些区域振动总是减弱，这种现象叫波的干涉`),
      Wr('ic_n2', L`稳定干涉条件：①频率相同（同介质隐含 $\lambda$ 同）；②相位差恒定；③振动方向相同；两波振幅越接近，干涉图样越明显`),
      Wr('ic_n3', L`为何会不稳定：频率不同或相位差变化时，同一点处两波相位差随时间改变，加强点位置漂移、振幅随时间变化，无法形成稳定图样`),
      Wr('ic_n4', L`本质与普遍性：干涉是波的叠加的稳定特例；一切波在一定条件下都能干涉，干涉和衍射都是波特有的现象`),
    ],
  }];

  const actsPattern = [{
    name: '模块四：波的干涉图样与加强减弱判断',
    progressiveNotes: true,
    blankNotesUntilWrite: true,
    steps: [
      { id: 'ip_drop', hint: '轻点水面落下两波源 $S_1、S_2$（或按 →）', auto: () => tapAt(755, 500) },
      Wr('ip_n1', L`图样三特点：加强区与减弱区位置固定不变；始终加强、始终减弱；互相间隔（以 $S_1、S_2$ 为焦点的双曲线族）`),
      Wr('ip_n2', L`判法① 波程差法（$\Delta r=|r_1-r_2|$）：同相源 $\Delta r=k\lambda$ 加强、$(2k+1)\frac{\lambda}{2}$ 减弱；反相源结论相反（连线上相邻强点距 $\frac{\lambda}{2}$）`),
      Wr('ip_n3', L`判法② 图样法：峰峰/谷谷为加强点，峰谷为减弱点；平衡+平衡再推 $\frac{T}{4}$ 看重合，或看是否落在加强连线上`),
      Wr('ip_n4', L`易错① 加强点非总在波峰：加强指振幅最大（$A_1+A_2$），仍以周期 $T$ 振动；过平衡位置时 $y=0、a=0、v$ 最大`),
      Wr('ip_n5', L`易错② 减弱点非一定静止：减弱点振幅 $|A_1-A_2|$（仅 $A_1=A_2$ 时始终静止）；经 $\frac{T}{2}$ 后加强仍加强、减弱仍减弱`),
      Wr('ip_n6', L`易错③ 周期同但相位不同：各振动质点 $f、T$ 与波源相同，但不同质点相位不同；总能量守恒，只是空间重新分布`),
    ],
  }];

  return {
    acts: part === 'cond' ? actsCond : actsPattern,
    mount() {},
    attach(a) { api = a; },
    sim,
    render(ctx, T, { hint } = {}) {
      if (part === 'cond') renderCond(ctx, T, hint ?? 0);
      else renderPattern(ctx, T, hint ?? 0);
    },
    hit,
    grab,
    drag,
    release,
    tap,
    stroke,
    hideLayer() { syncAudio(0); },
    truncate(t) {
      ev = ev.filter(e => e.t <= t);
      if (part === 'cond') {
        applyC(t);
        if (!cState.shown) { cState.simT = 0; clearEnv(); }
      } else {
        applyP(t);
        if (!pState.dropped) { pState.simT = 0; syncAudio(0); }
      }
    },
  };
}
