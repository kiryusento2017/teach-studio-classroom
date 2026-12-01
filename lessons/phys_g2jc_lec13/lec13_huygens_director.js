// 惠更斯原理 · WebGL2 电影级实时演出导演引擎（Live Motion Director v6 · 大屏排印珍藏版）
// 工艺融合：
//   - pdoom-video：线性 HDR 渲染、5 级 Jimenez Bloom、暖红胶片 Halation、卡点 CA/震动、
//     outExpo 强缓动卡拍镜头、3D 立体波面与光学等高光网、确定性物理点火火花。
//   - 《概念级八转子星型发动机》：拉丝钛金属精密仪器环/导轨、清晰倍速阶梯、节拍频谱与模拟指针表盘。
//   - 大屏教室电影级排印：离线内嵌「得意黑 Smiley Sans」展示字体 + 本地 KaTeX 数学斜体，
//     彻底去除拥挤小框框与面向开发者的“回归课件/重置”提示词；关键词高对比超大字号悬停于暗场留白区，
//     后排学生一眼秒懂，结尾以庄重「惠更斯原理」总纲无缝融入实时互动黑板。

import { squirclePath } from '../../player/squircle.js';
import { HuygensWebGL } from './lec13_huygens_webgl.js';

const TWO_PI = Math.PI * 2;
const DISPLAY = '"SmileySansDisplay", -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
const MATH_FONT = '"KaTeX_Math", "KaTeX_Main", Georgia, "Times New Roman", serif';
const FONT = '-apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
const MONO = '"SF Mono", "JetBrains Mono", "Menlo", "Consolas", ui-monospace, monospace';

// 与原课件 lec13_huygens.js 严格一致的几何基准
const ORIG = {
  CX_L: 432,
  CX_R: 1048,
  HCY: 540,
  R1: 136,
  LAM: 76,
  SUB_MAX: 116,
  PLANE_X0: -150,
  PLANE_Y_HALF: 208,
  PLANE_SUB_MAX: 248,
  DOCK_DX: 960 - 432,       // +528：相机看 (+528,0) 时，世界 (0,0) 严格落在原课件左圆 (432,540)
  DOCK_RIGHT_X: 1048 - 432, // +616：世界 (+616,0) 严格落在原课件右圆 (1048,540)
};

// 色板（原课件红峰蓝谷暖金语义 + 高对比暗场大屏排印）
const PAL = {
  panelBg: 'rgba(10,14,22,0.84)',
  panelHot: 'rgba(18,26,40,0.92)',
  crest: '#FF645E',
  trough: '#58A6FF',
  gold: '#F7D25E',
  orangeRed: '#F26B42',
  iceBlue: '#70BFFF',
  metal: '#CFD7E3',
  metalDim: '#596577',
  borderSub: 'rgba(156,170,190,0.28)',
  textMain: '#F5F8FD',
  textSub: '#B8C4D6',
};

// ── 确定性数学与 pdoom-video 强缓动库 ─────────────────────────────────────────
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const remap = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
const smoothstep = (a, b, x) => {
  const t = remap(x, a, b);
  return t * t * (3 - 2 * t);
};
const easeOutExpo = u => {
  const x = clamp(u);
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
};
const easeOutCubic = u => 1 - Math.pow(1 - clamp(u), 3);
const easeInOutCubic = u => {
  const x = clamp(u);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const easeInOutQuart = u => {
  const x = clamp(u);
  return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
};
const pulse = (t, t0, decay = 0.14) => (t >= t0 ? Math.exp(-(t - t0) / Math.max(1e-3, decay)) : 0);
const noise1 = (x, seed = 1) =>
  Math.sin(x * 1.73 + seed * 31.7) * 0.6 + Math.sin(x * 3.17 - seed * 17.3) * 0.4;

// 二进制嵌套圆环子波源序（前 6 颗 = 原课件 6 颗，后续 6→12→24→48 在间隙无缝插入，原 6 颗永不跳位！）
function buildDyadicCircleSources() {
  const pts = [];
  for (let i = 0; i < 6; i++) pts.push((i * TWO_PI) / 6);
  for (let i = 0; i < 6; i++) pts.push(((i + 0.5) * TWO_PI) / 6);
  for (let i = 0; i < 12; i++) pts.push(((i + 0.5) * TWO_PI) / 12);
  for (let i = 0; i < 24; i++) pts.push(((i + 0.5) * TWO_PI) / 24);
  return pts.map(a => ({
    x: ORIG.R1 * Math.cos(a),
    y: ORIG.R1 * Math.sin(a),
    nx: Math.cos(a),
    ny: Math.sin(a),
    angle: a,
  }));
}

// 二进制嵌套竖直平面波子波源序（前 6 颗 = 原竖排 6 颗，后续 6→11→21→41 精准插空！）
function buildDyadicPlaneSources() {
  const fracs = [];
  for (let i = 0; i < 6; i++) fracs.push(i / 5);
  for (let i = 0; i < 5; i++) fracs.push((i + 0.5) / 5);
  for (let i = 0; i < 10; i++) fracs.push((i + 0.5) / 10);
  for (let i = 0; i < 20; i++) fracs.push((i + 0.5) / 20);
  return fracs.map(f => ({
    x: ORIG.PLANE_X0,
    y: lerp(ORIG.PLANE_Y_HALF, -ORIG.PLANE_Y_HALF, f),
    nx: 1,
    ny: 0,
    frac: f,
  }));
}

const CIRCLE_SOURCES = buildDyadicCircleSources();
const PLANE_SOURCES = buildDyadicPlaneSources();

function huygensWaveletJS(u) {
  if (u <= 0 || u >= 1) return 0;
  const env = Math.sin(Math.PI * u);
  return env > 1e-4 ? Math.sin(TWO_PI * u) * Math.pow(env, 0.68) : 0;
}

function computeSubNorm(mode, subFront, sources, weights, count, focusIdx = -1, singleFocus = 0) {
  if (subFront <= 0.5 || count <= 0) return 1;
  const lam = ORIG.LAM;
  const invLam = 1 / lam;
  const r0 = lam * 0.92;
  const rPeak = Math.max(0, subFront - 0.25 * lam);
  let rx, ry;
  if (mode === 0) {
    const a = focusIdx >= 0 ? sources[focusIdx].angle : 0;
    rx = (ORIG.R1 + rPeak) * Math.cos(a);
    ry = (ORIG.R1 + rPeak) * Math.sin(a);
  } else {
    rx = ORIG.PLANE_X0 + rPeak;
    ry = focusIdx >= 0 ? sources[focusIdx].y : 0;
  }
  let sum = 0;
  for (let i = 0; i < count; i++) {
    const wt = weights[i];
    if (wt <= 0.001) continue;
    const s = sources[i];
    const dx = rx - s.x, dy = ry - s.y;
    const d = Math.hypot(dx, dy);
    const u = (subFront - d) * invLam;
    if (u <= 0 || u >= 1) continue;
    const cosT = d > 1e-3 ? (dx * s.nx + dy * s.ny) / d : 1;
    const halfCos = Math.max(0.5 * (1 + cosT), 0);
    const physObliq = halfCos * Math.sqrt(Math.max(halfCos, 1e-4));
    const macroObliq = 0.24 + 0.76 * halfCos;
    const obliq = lerp(physObliq, macroObliq, singleFocus);
    const att = 1 / Math.sqrt(1 + d / r0);
    sum += wt * obliq * huygensWaveletJS(u) * att;
  }
  return 1 / Math.max(0.24, Math.abs(sum));
}

// ── 音频节拍采样器 ────────────────────────────────────────────────────────────
class HuygensAudioData {
  constructor(json) {
    this.duration = json.duration;
    this.bpm = json.bpm;
    this.beatPeriod = json.beat_period || (60 / json.bpm);
    this.fps = json.fps || 100;
    this.beats = json.beats || [];
    this.downbeats = json.downbeats || [];
    this.kicks = (json.onsets && json.onsets.kick) || [];
    this.snares = (json.onsets && json.onsets.snare) || [];
    this.cues = json.cues || {};
    this.rms = json.envelopes?.rms || [];
    this.loudness = json.envelopes?.loudness || [];
    this.low = json.envelopes?.low || [];
    this.mid = json.envelopes?.mid || [];
    this.high = json.envelopes?.high || [];
  }

  _arrAt(arr, t) {
    if (!arr.length) return 0;
    const fi = clamp(t * this.fps, 0, arr.length - 1);
    const i0 = Math.floor(fi);
    const i1 = Math.min(arr.length - 1, i0 + 1);
    return lerp(arr[i0], arr[i1], fi - i0);
  }

  _lastOnset(list, t) {
    let lo = 0, hi = list.length - 1, ans = -999;
    while (lo <= hi) {
      const m = (lo + hi) >> 1;
      if (list[m] <= t) { ans = list[m]; lo = m + 1; }
      else hi = m - 1;
    }
    return ans;
  }

  sample(t) {
    const lastKick = this._lastOnset(this.kicks, t);
    const lastSnare = this._lastOnset(this.snares, t);
    const lastBeat = this._lastOnset(this.beats, t);
    const lastDown = this._lastOnset(this.downbeats, t);
    return {
      rms: this._arrAt(this.rms, t),
      loudness: this._arrAt(this.loudness, t),
      low: this._arrAt(this.low, t),
      mid: this._arrAt(this.mid, t),
      high: this._arrAt(this.high, t),
      kick: pulse(t, lastKick, 0.11),
      snare: pulse(t, lastSnare, 0.09),
      beat: pulse(t, lastBeat, 0.14),
      downbeat: pulse(t, lastDown, 0.18),
      beatPhase: clamp((t - lastBeat) / Math.max(0.1, this.beatPeriod), 0, 1),
    };
  }
}

// ── 电影大屏排印辅助绘制函数（零小框框，纯金属渐变字 + 关键词高亮 + 激光引线） ──
function makeDisplayGradient(ctx, yTop, yBot, tone = 'gold') {
  const g = ctx.createLinearGradient(0, yTop, 0, yBot);
  if (tone === 'crest') {
    g.addColorStop(0, '#FFF8F6');
    g.addColorStop(0.55, '#FF9E94');
    g.addColorStop(1, '#F2554C');
  } else if (tone === 'trough') {
    g.addColorStop(0, '#F5FBFF');
    g.addColorStop(0.52, '#8FD0FF');
    g.addColorStop(1, '#4794FF');
  } else {
    g.addColorStop(0, '#FFFDF6');
    g.addColorStop(0.52, '#FAE07E');
    g.addColorStop(1, '#DFAA2E');
  }
  return g;
}

function drawRichCenteredLine(ctx, segments, cx, y, sizePx, maxW) {
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  // 先测量每段精确宽度，超宽时自动等比微缩保证 4:3 也永不溢边
  const measured = segments.map(seg => {
    const [text, tone = 'main'] = seg;
    const isMath = tone === 'math';
    const isStrong = tone !== 'main';
    const fontStr = isMath
      ? `italic 700 ${Math.round(sizePx * 1.12)}px ${MATH_FONT}`
      : isStrong
        ? `700 ${Math.round(sizePx * 1.08)}px ${DISPLAY}`
        : `600 ${Math.round(sizePx)}px ${FONT}`;
    ctx.font = fontStr;
    return { text, tone, fontStr, w: ctx.measureText(text).width };
  });
  const totalW = measured.reduce((s, m) => s + m.w, 0);
  const scaleX = totalW > maxW ? (maxW / totalW) : 1;

  ctx.translate(cx, y);
  ctx.scale(scaleX, scaleX);
  let x = -totalW * 0.5;

  // 柔和深底晕衬，确保任何炽亮波面上字迹都如刀刻般清晰
  ctx.shadowColor = 'rgba(4,7,14,0.95)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 2;

  for (const m of measured) {
    ctx.font = m.fontStr;
    ctx.fillStyle = m.tone === 'gold' || m.tone === 'math'
      ? PAL.gold
      : m.tone === 'crest'
        ? PAL.crest
        : m.tone === 'trough'
          ? PAL.trough
          : '#E8EFFA';
    ctx.fillText(m.text, x, 0);
    x += m.w;
  }
  ctx.restore();
}

// ── 导演主工厂函数 ────────────────────────────────────────────────────────────
export function createHuygensDirector({ getHostApi, snapshotState, restoreState }) {
  let hostApi = null;
  let audioData = null;
  let audioEl = null;
  let assetsLoading = null;

  let active = false;
  let paused = false;
  let externalClock = false;
  let currentT = 0;
  let lastNow = 0;
  let savedSnap = null;
  let abortAnim = null;

  let glCanvas = null;
  let hudCanvas = null;
  let hudCtx = null;
  let glEngine = null;
  let exitBtn = null;
  let domFadedEls = [];

  let lastVw = 0, lastVh = 0, lastDpr = 0;

  async function ensureAssetsLoaded() {
    if (audioData) return audioData;
    if (!assetsLoading) {
      const base = new URL('.', import.meta.url);
      const jsonUrl = new URL('./data/huygens_audio.json', base).href;
      const mp3Url = new URL('./media/huygens_bgm.mp3', base).href;
      const fontUrl = new URL('./fonts/SmileySans-Huygens.woff2', base).href;

      const fontPromise = (async () => {
        try {
          if (typeof FontFace !== 'undefined') {
            const ff = new FontFace('SmileySansDisplay', `url("${fontUrl}") format("woff2")`, {
              style: 'normal',
              weight: '400 900',
            });
            const loaded = await ff.load();
            document.fonts.add(loaded);
          }
          if (document.fonts && document.fonts.load) {
            await Promise.allSettled([
              document.fonts.load('italic 700 40px KaTeX_Math'),
              document.fonts.load('700 40px KaTeX_Main'),
            ]);
          }
        } catch (e) {
          console.warn('[HuygensDirector] display font fallback:', e);
        }
      })();

      assetsLoading = Promise.all([
        fetch(jsonUrl).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }),
        fontPromise,
      ])
        .then(([j]) => {
          audioData = new HuygensAudioData(j);
          audioEl = new Audio(mp3Url);
          audioEl.preload = 'auto';
          audioEl.crossOrigin = 'anonymous';
          return audioData;
        })
        .catch(err => {
          assetsLoading = null;
          throw err;
        });
    }
    return assetsLoading;
  }

  function ensureLayers() {
    const parent = (hostApi && (hostApi.stage || hostApi.root)) || document.body;
    if (!glCanvas) {
      glCanvas = document.createElement('canvas');
      glCanvas.className = 'huy-dir-webgl';
      glCanvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:60;pointer-events:none;display:none;';
      parent.appendChild(glCanvas);
    }
    if (!hudCanvas) {
      hudCanvas = document.createElement('canvas');
      hudCanvas.className = 'huy-dir-hud';
      hudCanvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:61;pointer-events:none;display:none;';
      parent.appendChild(hudCanvas);
      hudCtx = hudCanvas.getContext('2d');
    }
    if (!glEngine) {
      glEngine = new HuygensWebGL(glCanvas);
    }
    if (!exitBtn) {
      exitBtn = document.createElement('button');
      exitBtn.type = 'button';
      exitBtn.className = 'huy-dir-exit';
      exitBtn.textContent = '✕ 结束演示';
      // 避开右上角 desktop_controls「退出程序」按钮 (right:16px, top:16px)
      exitBtn.style.cssText = [
        'position:fixed;right:146px;top:20px;z-index:65;display:none;',
        'padding:8px 16px;border-radius:999px;border:1px solid rgba(247,210,94,0.42);',
        'background:rgba(10,14,22,0.72);color:rgba(244,247,252,0.88);font:600 13.5px ' + FONT + ';',
        'cursor:pointer;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);',
        'transition:opacity 0.15s ease;',
      ].join('');
      exitBtn.addEventListener('pointerdown', e => { e.stopPropagation(); });
      exitBtn.addEventListener('click', e => {
        e.stopPropagation();
        requestSmoothExit();
      });
      parent.appendChild(exitBtn);
    }
  }

  function syncViewport() {
    const vw = Math.max(320, window.innerWidth || 1920);
    const vh = Math.max(240, window.innerHeight || 1080);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (vw !== lastVw || vh !== lastVh || dpr !== lastDpr) {
      lastVw = vw; lastVh = vh; lastDpr = dpr;
      if (glEngine) glEngine.resize(vw, vh, dpr);
      if (hudCanvas) {
        hudCanvas.width = Math.round(vw * dpr);
        hudCanvas.height = Math.round(vh * dpr);
      }
    }
    return { vw, vh, dpr };
  }

  function collectDomChrome() {
    const root = document;
    const sels = ['.bd-bar', '.bd-dock', '.bd-colors.on', '.bd-math'];
    const found = [];
    for (const s of sels) {
      root.querySelectorAll(s).forEach(el => {
        found.push({
          el,
          origOpacity: el.style.opacity,
          origPointer: el.style.pointerEvents,
        });
      });
    }
    domFadedEls = found;
  }

  function applyDomChoreography(nativeUiAlpha) {
    for (const item of domFadedEls) {
      item.el.style.opacity = nativeUiAlpha.toFixed(3);
      item.el.style.pointerEvents = nativeUiAlpha > 0.35 ? item.origPointer : 'none';
    }
  }

  function restoreDomChrome() {
    for (const item of domFadedEls) {
      item.el.style.opacity = item.origOpacity;
      item.el.style.pointerEvents = item.origPointer;
    }
    domFadedEls = [];
  }

  // ── 完整 43.43s 导演时间线与相机/物理/排印编排（纯函数 f(t)） ─────────────────
  function computeState(t, vw, vh) {
    const dur = audioData ? audioData.duration : 43.43;
    const a = audioData ? audioData.sample(t) : { rms: 0, loudness: 0, low: 0, mid: 0, high: 0, kick: 0, snare: 0, beat: 0, downbeat: 0, beatPhase: 0 };

    const boardScale = Math.min(vw / 1920, vh / 1080);
    const uiScale = clamp(Math.min(vw / 1920, vh / 1080), 0.56, 1.35);
    const topPad = 158 * uiScale;
    const botPad = 190 * uiScale;
    const safeW = Math.max(240, vw - 120 * uiScale);
    const safeH = Math.max(220, vh - topPad - botPad);
    const heroScale = Math.min(safeW / 1080, safeH / 630);

    // 音频精确卡点
    const T_WAKE = 2.125;
    const T_SINGLE = 2.602;
    const T_SPARSE = 5.936;
    const T_SIL0 = 6.99;
    const T_SIL1 = 7.35;
    const T_DROP = 7.62;
    const T_ENV_C = 12.12;
    const T_CHAIN_C = 15.243;
    const T_PLANE = 20.95;
    const T_P_SINGLE = 22.862;
    const T_P_DENSE = 25.72;
    const T_P_ENV = 27.62;
    const T_CLIMAX = 30.954;
    const T_OUTRO = 36.188;

    // 暗室与原生界面无痕融合曲线
    const introIn = smoothstep(0.0, 0.70, t);
    const outroOut = 1 - smoothstep(39.4, 42.95, t);
    const darkroomAlpha = introIn * outroOut;
    const nativeUiAlpha = Math.max(1 - smoothstep(0.0, 0.56, t), smoothstep(39.9, 43.05, t));
    // 常规演出仪表在 36.2s 优雅退场，把舞台让给庄重的「惠更斯原理」大字总纲！
    const deckAlpha = smoothstep(0.75, 1.25, t) * (1 - smoothstep(T_OUTRO, T_OUTRO + 1.05, t));
    const hudAlpha = smoothstep(0.75, 1.25, t) * (1 - smoothstep(39.4, 41.2, t));
    const skipNativeCanvas = darkroomAlpha >= 0.995;

    let exitMul = 1;
    if (abortAnim) exitMul = 1 - easeOutCubic(abortAnim.p);

    const effDark = darkroomAlpha * exitMul;
    const effHud = hudAlpha * exitMul;
    const effDeck = deckAlpha * exitMul;
    const effNative = lerp(1, nativeUiAlpha, exitMul);

    // 相机默认值
    let targetX = 0, targetY = 0, targetZ = 0;
    let pxPerUnit = heroScale;
    let pitchDeg = 0, yawDeg = 0, rollRad = 0;
    let fov = 34;

    // 物理场默认值
    let mode = 0;
    let primaryFront = 0, primaryAmp = 0;
    let subFront = 0, subAmp = 0;
    let srcFloat = 6;
    let singleFocus = 0, singleIdx = 0;
    let chainMix = 0, chainPhase = 0, chainStart = ORIG.R1, chainFront = 900;
    let envGlow = 0, envLockProg = 0;
    let height3D = 0;
    let ringAlpha = 0, hubAlpha = 0, railAlpha = 0;
    let ringWake = 0, railWake = 0;
    let dockMix = 0, gridAlpha = 1.0;
    let causticBoost = 0, cancelScan = 0;
    let raysProg = 0, wireframeAlpha = 0, tensionProg = 0;

    // 大屏排印与仪表数据（零面向开发者的系统词！）
    let kicker = '01  ·  圆 形 水 波';
    let mainTitle = '波源发波 · 撞醒第 1 圈';
    let titleTone = 'gold';
    let titleIn = 1;
    let subSegs = [['中心波源 O 发出水波，撞醒', 'main'], ['第 1 圈质点', 'gold']];
    let speedLabel = '1.0×  正常波速';
    let speedTone = 'blue';
    let freqText = '中心波源 O 起振 · 波前向外推进';
    let phaseBadge = '01 圆形水波 · 撞醒第 1 圈';
    let phaseTone = 'blue';
    let gaugeNorm = 0.22;
    let gaugeNum = '1.0×';
    let gaugeUnit = '波速';
    let redlineMode = false;
    let mechIdx = 0;
    let callouts = [];
    let finaleAlpha = 0;

    if (t < T_SINGLE) {
      // 【1.1 0.00–2.602s】锁死原课件双圆无重影起飞 → 中心 O 发波撞醒第 1 圈
      const dockU = easeInOutCubic(remap(t, 0.72, 1.62));
      dockMix = 1 - smoothstep(0.72, 1.45, t);
      targetX = lerp(ORIG.DOCK_DX, 0, dockU);
      targetY = lerp(0, -8 * Math.sin(t * 0.6), dockU);
      const pushIn = lerp(1.0, 1.18, easeOutCubic(remap(t, 1.25, T_SINGLE)));
      pxPerUnit = lerp(boardScale, heroScale * pushIn, dockU);
      pitchDeg = lerp(0, 7.5, smoothstep(1.15, T_SINGLE, t));
      yawDeg = lerp(0, -4.5, smoothstep(1.15, T_SINGLE, t));

      ringAlpha = smoothstep(0.18, 0.75, t);
      hubAlpha = smoothstep(0.18, 0.75, t);
      const waveU = remap(t, 0.82, T_WAKE);
      primaryFront = lerp(14, ORIG.R1 + 0.25 * ORIG.LAM, easeOutCubic(waveU));
      primaryAmp = smoothstep(0.75, 1.02, t) * (1 - smoothstep(T_WAKE + 0.15, T_SINGLE, t));
      ringWake = smoothstep(T_WAKE - 0.08, T_WAKE + 0.18, t);

      if (t >= T_WAKE - 0.04) {
        const wakeU = remap(t, T_WAKE - 0.04, T_SINGLE);
        subFront = lerp(6, 28 + 0.25 * ORIG.LAM, easeOutCubic(wakeU));
        subAmp = smoothstep(T_WAKE - 0.04, T_WAKE + 0.20, t);
        srcFloat = 6;
      }

      kicker = '01  ·  圆 形 水 波';
      mainTitle = t < T_WAKE ? '波源 O 向外传波' : '撞醒第 1 圈 · 成为新波源';
      titleTone = t < T_WAKE ? 'gold' : 'crest';
      titleIn = easeOutExpo(remap(t, t < T_WAKE ? 0.78 : T_WAKE, (t < T_WAKE ? 0.78 : T_WAKE) + 0.42));
      subSegs = t < T_WAKE
        ? [['中心波源 ', 'main'], ['O', 'math'], [' 振动发波，能量传向', 'main'], ['第 1 圈质点', 'gold']]
        : [['波前抵达第 1 圈：', 'main'], ['每颗被撞醒的质点', 'gold'], ['立刻成为', 'main'], ['新子波源', 'crest']];
      speedLabel = t < T_WAKE ? '1.0×  正常波速' : '⚡  撞醒第 1 圈';
      speedTone = t < T_WAKE ? 'blue' : 'gold';
      freqText = t < T_WAKE ? '波源 O 脉冲外扩  ·  r → R₁' : '第 1 圈 6 颗质点全员被撞醒 · 点火发子波';
      phaseBadge = '01 圆形水波 · 撞醒质点';
      phaseTone = t < T_WAKE ? 'blue' : 'gold';
      gaugeNorm = lerp(0.18, 0.44, waveU);
      gaugeNum = t < T_WAKE ? '1.0×' : 'R₁';
      gaugeUnit = t < T_WAKE ? '波速' : '撞醒';
      mechIdx = 0;

      if (t > 1.20) {
        callouts.push({
          wx: 0, wy: 0, wz: 12,
          side: 'left', yFrac: 0.44,
          hero: '中心波源 O',
          sub: t < T_WAKE ? '发出主波脉冲' : '能量传抵第 1 圈',
          tone: 'gold',
          alpha: smoothstep(1.20, 1.50, t),
          pop: easeOutExpo(remap(t, 1.20, 1.58)),
        });
      }
      if (t > T_WAKE - 0.10) {
        callouts.push({
          wx: ORIG.R1, wy: 0, wz: 10,
          side: 'right', yFrac: 0.44,
          hero: '撞醒 1 号质点',
          sub: '立刻向外发射子波',
          tone: 'crest',
          alpha: smoothstep(T_WAKE - 0.10, T_WAKE + 0.16, t),
          pop: easeOutExpo(remap(t, T_WAKE - 0.10, T_WAKE + 0.28)),
        });
      }
    } else if (t < T_SPARSE) {
      // 【1.2 2.602–5.936s】急推微距 + 1/256 超慢放：锁死 1 号质点发圆波 r = vΔt
      const lt = t - T_SINGLE;
      const span = T_SPARSE - T_SINGLE;
      const p = clamp(lt / span);
      const snap = easeOutExpo(remap(lt, 0, 0.52));

      targetX = lerp(0, lerp(152, 186, p), snap);
      targetY = lerp(-8, 6 * Math.sin(p * Math.PI), snap);
      pxPerUnit = heroScale * lerp(1.18, lerp(2.02, 2.34, p), snap);
      pitchDeg = lerp(7.5, lerp(4.0, 14.0, p), snap);
      yawDeg = lerp(-4.5, lerp(2.0, -8.0, p), snap);
      rollRad = lerp(0, -0.025 * Math.sin(p * Math.PI), snap);

      ringAlpha = 0.92;
      hubAlpha = 0.65;
      ringWake = 0.95;

      const rSub = lerp(24, ORIG.SUB_MAX, easeOutCubic(p));
      subFront = rSub + 0.25 * ORIG.LAM;
      subAmp = 1.0;
      srcFloat = 6;
      singleFocus = smoothstep(0.0, 0.26, lt) * (1 - smoothstep(span - 0.35, span, lt));
      singleIdx = 0;

      const rMm = (rSub * 0.53).toFixed(1);
      kicker = '01  ·  圆 形 水 波  ·  单 点 微 距';
      mainTitle = '每一点都是新子波源';
      titleTone = 'gold';
      titleIn = easeOutExpo(remap(lt, 0, 0.45));
      subSegs = [
        ['聚焦 1 号质点：独立向外发出', 'main'],
        ['圆形子波  ', 'crest'],
        ['r = vΔt', 'math'],
        ['（红峰在前 · 蓝谷在后）', 'main'],
      ];
      speedLabel = '1/256×  超慢放';
      speedTone = 'blue';
      freqText = `1 号子波半径  r = vΔt = ${rMm} mm`;
      phaseBadge = '02 单子波源 · 发出圆子波';
      phaseTone = 'gold';
      gaugeNorm = 0.08 + 0.14 * p;
      gaugeNum = '1/256';
      gaugeUnit = '超慢放';
      mechIdx = 1;

      callouts.push({
        wx: ORIG.R1, wy: 0, wz: 12,
        side: 'left', yFrac: 0.42,
        hero: '单点发圆波',
        sub: '1 号质点独立向四周传波',
        tone: 'gold',
        alpha: smoothstep(0.15, 0.42, lt),
        pop: easeOutExpo(remap(lt, 0.15, 0.55)),
      });
      callouts.push({
        wx: ORIG.R1 + rSub * 0.72, wy: rSub * 0.69, wz: 8,
        side: 'right', yFrac: 0.42,
        hero: 'r = vΔt',
        heroMath: true,
        sub: `子波半径 ${rMm} mm · 红峰蓝谷`,
        tone: 'crest',
        alpha: smoothstep(0.42, 0.72, lt),
        pop: easeOutExpo(remap(lt, 0.42, 0.85)),
      });
    } else if (t < T_DROP) {
      // 【1.3 5.936–7.62s】拉全景看稀疏 6 点凹凸花边 + 6.99–7.35s 静音悬念蓄力
      const lt = t - T_SPARSE;
      const pull = easeOutExpo(remap(lt, 0, 0.55));
      const inSilence = t >= T_SIL0 && t <= T_SIL1 + 0.18;
      const silU = remap(t, T_SIL0, T_DROP);

      targetX = lerp(186, 0, pull);
      targetY = 0;
      const zoomBase = lerp(2.34, 1.04, pull);
      const silCreep = 1.0 + 0.11 * smoothstep(T_SIL0, T_DROP, t);
      pxPerUnit = heroScale * zoomBase * silCreep;
      pitchDeg = lerp(14, 18 + 4 * silU, pull);
      yawDeg = lerp(-8, 6 * smoothstep(0, 1.6, lt), pull);

      ringAlpha = 1.0;
      hubAlpha = 0.85;
      ringWake = 0.9;
      singleFocus = 0;
      srcFloat = 6;
      const rSub = lerp(96, ORIG.SUB_MAX, smoothstep(0, 0.85, lt));
      subFront = rSub + 0.25 * ORIG.LAM;
      subAmp = 1.0;
      tensionProg = smoothstep(T_SIL0 - 0.08, T_DROP, t);

      kicker = '01  ·  圆 形 水 波  ·  稀 疏 对 比';
      mainTitle = inSilence ? '如果波面密布无数质点？' : '稀疏 6 点 · 外沿凹凸不平';
      titleTone = inSilence ? 'gold' : 'crest';
      titleIn = easeOutExpo(remap(lt, 0, 0.42));
      subSegs = inSilence
        ? [['6 个点还凹凸不平 —— 马上看', 'main'], ['实时加密叠加', 'gold'], ['会发生什么！', 'main']]
        : [['仅取 ', 'main'], ['6 颗', 'gold'], [' 子波源：外沿呈 ', 'main'], ['6 瓣凹凸花边', 'crest'], [' · 内部波纹', 'main'], ['交错杂乱', 'trough']];
      speedLabel = inSilence ? '‖  悬念定格' : '1/64×  慢放';
      speedTone = inSilence ? 'gold' : 'blue';
      freqText = inSilence ? '稀疏 6 点定格  ·  即将触发密集叠加' : '子波源：6 颗（稀疏）  ·  外沿未平滑、内部未抵消';
      phaseBadge = inSilence ? '03 悬念定格 · 准备加密' : '03 稀疏 6 点 · 凹凸花边';
      phaseTone = inSilence ? 'orange' : 'blue';
      gaugeNorm = inSilence ? 0.35 + 0.35 * silU : 0.24;
      gaugeNum = 'N = 6';
      gaugeUnit = inSilence ? '蓄力' : '稀疏';
      mechIdx = 2;

      callouts.push({
        wx: -ORIG.R1 * 0.48, wy: -ORIG.R1 * 0.38, wz: 6,
        side: 'left', yFrac: 0.56,
        hero: '内部交错杂乱',
        sub: '红峰与蓝谷尚未完全抵消',
        tone: 'trough',
        alpha: smoothstep(0.18, 0.42, lt),
        pop: easeOutExpo(remap(lt, 0.18, 0.55)),
      });
      callouts.push({
        wx: (ORIG.R1 + rSub) * Math.cos(Math.PI / 6),
        wy: (ORIG.R1 + rSub) * Math.sin(Math.PI / 6),
        wz: 6,
        side: 'right', yFrac: 0.40,
        hero: '6 瓣凹凸花边',
        sub: '子波源太少，连不成光滑圆',
        tone: 'crest',
        alpha: smoothstep(0.15, 0.38, lt),
        pop: easeOutExpo(remap(lt, 0.15, 0.52)),
      });
    } else if (t < T_ENV_C) {
      // 【1.4 7.62–12.12s】DROP 爆发！GPU 实时加密 6 → 12 → 24 → 48，内部真实相消抚平！
      const lt = t - T_DROP;
      const span = T_ENV_C - T_DROP;
      const p = clamp(lt / span);
      const dropSnap = easeOutExpo(remap(lt, 0, 0.48));

      targetX = 0;
      targetY = 0;
      pxPerUnit = heroScale * lerp(1.16, lerp(1.00, 1.07, p), dropSnap);
      pitchDeg = lerp(22, lerp(26, 20, p), dropSnap);
      yawDeg = lerp(6, 20 * p - 6, dropSnap);
      rollRad = -0.025 * Math.sin(p * Math.PI);

      ringAlpha = 1.0;
      hubAlpha = 0.85;
      ringWake = 1.0;
      height3D = lerp(0, 18, smoothstep(0, 1.2, lt));

      if (p < 0.22) srcFloat = lerp(6, 12, easeOutExpo(p / 0.22));
      else if (p < 0.50) srcFloat = lerp(12, 24, easeOutExpo((p - 0.22) / 0.28));
      else srcFloat = lerp(24, 48, easeOutCubic((p - 0.50) / 0.50));

      const rSub = ORIG.SUB_MAX;
      subFront = rSub + 0.25 * ORIG.LAM;
      subAmp = 1.0;
      envGlow = smoothstep(0.28, 0.95, p);
      cancelScan = smoothstep(0.32, 0.72, p) * (1 - smoothstep(0.88, 1.0, p));
      causticBoost = 0.35 + 0.55 * p;

      const nShow = Math.round(srcFloat);
      const flatPct = Math.round(lerp(18, 99, smoothstep(0.08, 0.85, p)));
      kicker = '01  ·  圆 形 水 波  ·  密 集 叠 加';
      mainTitle = '内部相消抚平 · 外沿加强成圆';
      titleTone = 'gold';
      titleIn = easeOutExpo(remap(lt, 0, 0.45));
      subSegs = [
        ['内部 ', 'main'],
        ['红峰 + 蓝谷 相消抚平', 'trough'],
        ['  ·  外沿 ', 'main'],
        ['峰 + 峰 同相加强', 'gold'],
        ['，凹凸消失', 'main'],
      ];
      speedLabel = `×${nShow}  实时加密`;
      speedTone = 'gold';
      freqText = `实时子波源：${nShow} 颗  ·  内部相消抚平度 ${flatPct}%`;
      phaseBadge = '04 密集叠加 · 内部相消抚平';
      phaseTone = 'gold';
      gaugeNorm = lerp(0.45, 0.78, p);
      gaugeNum = `N=${nShow}`;
      gaugeUnit = '子波源';
      redlineMode = p > 0.65;
      mechIdx = 3;

      callouts.push({
        wx: -62, wy: -32, wz: 4,
        side: 'left', yFrac: 0.54,
        hero: '峰 + 谷 相消',
        sub: `内部归于平静（抚平 ${flatPct}%）`,
        tone: 'trough',
        alpha: smoothstep(0.35, 0.68, lt),
        pop: easeOutExpo(remap(lt, 0.35, 0.80)),
      });
      callouts.push({
        wx: (ORIG.R1 + rSub) * Math.cos(0.38),
        wy: (ORIG.R1 + rSub) * Math.sin(0.38),
        wz: 14,
        side: 'right', yFrac: 0.42,
        hero: '峰 + 峰 加强',
        sub: '外沿自动汇聚成光滑新圆',
        tone: 'gold',
        alpha: smoothstep(0.55, 0.88, lt),
        pop: easeOutExpo(remap(lt, 0.55, 1.02)),
      });
    } else if (t < T_CHAIN_C) {
      // 【1.5 12.12–15.243s】熔金包络 360° 激光焊死 + 垂直波线射出！
      const lt = t - T_ENV_C;
      const span = T_CHAIN_C - T_ENV_C;
      const p = clamp(lt / span);
      const snap = easeOutExpo(remap(lt, 0, 0.42));

      targetX = 0;
      targetY = 0;
      pxPerUnit = heroScale * lerp(1.07, lerp(1.02, 1.10, p), snap);
      pitchDeg = lerp(20, lerp(15, 22, p), snap);
      yawDeg = lerp(14, -10 * p + 8, snap);

      ringAlpha = 1.0;
      hubAlpha = 0.85;
      ringWake = 1.0;
      height3D = lerp(18, 24, p);
      srcFloat = 48;
      subFront = ORIG.SUB_MAX + 0.25 * ORIG.LAM;
      subAmp = 1.0;
      envGlow = 1.0;
      envLockProg = easeOutCubic(remap(lt, 0.0, 1.25));
      raysProg = easeOutCubic(remap(lt, 1.05, 2.35));
      causticBoost = 1.0;

      kicker = '01  ·  圆 形 水 波  ·  核 心 定 律';
      mainTitle = '公共包络面 = 新波面';
      titleTone = 'gold';
      titleIn = easeOutExpo(remap(lt, 0, 0.42));
      subSegs = [
        ['所有子波的', 'main'],
        ['公共外切面', 'gold'],
        ['即下一时刻新波面  ·  ', 'main'],
        ['波线 ⊥ 波面', 'crest'],
      ];
      speedLabel = '360°  包络锁定';
      speedTone = 'gold';
      freqText = '新波面半径  R₂ = R₁ + vΔt  ·  波线沿径向垂直外扩';
      phaseBadge = '05 包络锁定 · 新波面诞生';
      phaseTone = 'gold';
      gaugeNorm = lerp(0.74, 0.86, p);
      gaugeNum = '90° ⊥';
      gaugeUnit = '包络锁';
      redlineMode = true;
      mechIdx = 4;

      if (raysProg > 0.15) {
        callouts.push({
          wx: -(ORIG.R1 + ORIG.SUB_MAX + 46) * 0.72,
          wy: (ORIG.R1 + ORIG.SUB_MAX + 46) * 0.69,
          wz: 12,
          side: 'left', yFrac: 0.38,
          hero: '波线 ⊥ 波面',
          sub: '沿径向垂直向外传播',
          tone: 'crest',
          alpha: smoothstep(1.00, 1.28, lt),
          pop: easeOutExpo(remap(lt, 1.00, 1.42)),
        });
      }
      callouts.push({
        wx: ORIG.R1 + ORIG.SUB_MAX, wy: 0, wz: 16,
        side: 'right', yFrac: 0.48,
        hero: 'R₂ = R₁ + vΔt',
        heroMath: true,
        sub: '公共外切面 = 新波面',
        tone: 'gold',
        alpha: smoothstep(0.22, 0.52, lt),
        pop: easeOutExpo(remap(lt, 0.22, 0.65)),
      });
    } else if (t < T_PLANE) {
      // 【1.6 15.243–20.95s】真 3D 立体斜切剖视 + 高速链式圆形水波奔涌！
      const lt = t - T_CHAIN_C;
      const span = T_PLANE - T_CHAIN_C;
      const p = clamp(lt / span);
      const dive = easeOutExpo(remap(lt, 0, 1.15));

      targetX = 0;
      targetY = lerp(0, -18, dive);
      pxPerUnit = heroScale * lerp(1.10, lerp(0.86, 0.96, p), dive);
      pitchDeg = lerp(22, 46 - 4 * Math.sin(p * Math.PI), dive);
      yawDeg = lerp(-2, 34 * p - 14, dive);
      rollRad = 0.03 * Math.sin(p * Math.PI);

      ringAlpha = 0.92;
      hubAlpha = 0.95;
      ringWake = 0.85 + 0.15 * a.beat;
      height3D = lerp(20, 34, dive);
      wireframeAlpha = smoothstep(0.15, 0.95, lt) * (1 - smoothstep(span - 0.55, span, lt));

      const handoff = smoothstep(0.0, 0.75, lt);
      subAmp = 1 - handoff;
      subFront = ORIG.SUB_MAX + 0.25 * ORIG.LAM;
      srcFloat = 48;
      envLockProg = 1 - handoff;

      chainMix = handoff * (1 - smoothstep(span - 0.5, span, lt));
      chainStart = 24;
      chainPhase = ORIG.R1 + ORIG.SUB_MAX + lt * 165;
      chainFront = Math.min(920, ORIG.R1 + ORIG.SUB_MAX + 60 + lt * 260);
      causticBoost = 0.85 + 0.35 * a.kick;

      const waveNo = Math.min(8, 2 + Math.floor(lt * 1.15));
      kicker = '01  ·  圆 形 水 波  ·  3D 链 式 传 播';
      mainTitle = '一浪推一浪 · 连续外扩';
      titleTone = 'gold';
      titleIn = easeOutExpo(remap(lt, 0, 0.50));
      subSegs = [
        ['新波面每一点', 'main'],
        ['继续发射子波', 'gold'],
        ['，圆形水波层层接力向外传播', 'main'],
      ];
      speedLabel = '3D  实时传播';
      speedTone = 'gold';
      freqText = `3D 立体波面起伏  ·  第 ${waveNo} 圈链式接力外扩`;
      phaseBadge = '06 链式推进 · 3D 圆形波';
      phaseTone = 'orange';
      gaugeNorm = clamp(0.80 + 0.14 * Math.sin(lt * 2.4) + 0.06 * a.kick, 0.72, 0.98);
      gaugeNum = '3D';
      gaugeUnit = '实时';
      redlineMode = true;
      mechIdx = 5;

      callouts.push({
        wx: 250, wy: 45, wz: 28,
        side: 'right', yFrac: 0.38,
        hero: '链式接力外扩',
        sub: '新波面每点再作子波源',
        tone: 'gold',
        alpha: smoothstep(0.65, 1.05, lt) * (1 - smoothstep(span - 0.8, span - 0.2, lt)),
        pop: easeOutExpo(remap(lt, 0.65, 1.18)),
      });
    } else if (t < T_P_SINGLE) {
      // 【2.1 20.95–22.862s】第二遍：水平平面波直线波源轨道登场！
      const lt = t - T_PLANE;
      const span = T_P_SINGLE - T_PLANE;
      const p = clamp(lt / span);
      const whip = easeOutExpo(remap(lt, 0, 0.65));

      mode = 1;
      targetX = lerp(0, -40, whip);
      targetY = lerp(-18, 0, whip);
      pxPerUnit = heroScale * lerp(0.96, lerp(1.08, 1.18, p), whip);
      pitchDeg = lerp(46, 10, whip);
      yawDeg = lerp(20, 0, whip);
      rollRad = 0;

      height3D = lerp(24, 8, whip);
      ringAlpha = 0;
      hubAlpha = 0;
      railAlpha = smoothstep(0.08, 0.55, lt);
      railWake = smoothstep(0.35, 1.10, lt);

      srcFloat = 6;
      subFront = lerp(6, 26 + 0.25 * ORIG.LAM, smoothstep(0.45, span, lt));
      subAmp = smoothstep(0.42, 0.95, lt);

      kicker = '02  ·  水 平 平 面 波';
      mainTitle = '换成直线波面会怎样？';
      titleTone = 'trough';
      titleIn = easeOutExpo(remap(lt, 0, 0.48));
      subSegs = [
        ['竖排直线波面', 'gold'],
        ['同相起振，用同样原理推出', 'main'],
        ['水平平面波', 'trough'],
      ];
      speedLabel = '切换  ·  水平波';
      speedTone = 'gold';
      freqText = '直线波源列：6 颗质点同步起振';
      phaseBadge = '01 水平波 · 直线波面起振';
      phaseTone = 'blue';
      gaugeNorm = 0.34 + 0.14 * p;
      gaugeNum = 'N = 6';
      gaugeUnit = '直线列';
      mechIdx = 0;

      callouts.push({
        wx: ORIG.PLANE_X0, wy: 84, wz: 12,
        side: 'left', yFrac: 0.42,
        hero: '直线波面',
        sub: '整条直线上质点同相起振',
        tone: 'gold',
        alpha: smoothstep(0.35, 0.70, lt),
        pop: easeOutExpo(remap(lt, 0.35, 0.85)),
      });
    } else if (t < T_P_DENSE) {
      // 【2.2 22.862–25.72s】急推微距 + 1/128 慢放：证明「直线波面上的点发的仍是圆波」！
      const lt = t - T_P_SINGLE;
      const span = T_P_DENSE - T_P_SINGLE;
      const p = clamp(lt / span);
      const snap = easeOutExpo(remap(lt, 0, 0.48));

      mode = 1;
      const focusBead = PLANE_SOURCES[2];
      targetX = lerp(-40, lerp(focusBead.x + 28, focusBead.x + 74, p), snap);
      targetY = lerp(0, focusBead.y, snap);
      pxPerUnit = heroScale * lerp(1.18, lerp(2.02, 2.28, p), snap);
      pitchDeg = lerp(10, lerp(5, 13, p), snap);
      yawDeg = lerp(0, lerp(-3, 5, p), snap);

      railAlpha = 0.95;
      railWake = 1.0;
      srcFloat = 6;
      singleFocus = smoothstep(0.0, 0.25, lt) * (1 - smoothstep(span - 0.32, span, lt));
      singleIdx = 2;

      const rSub = lerp(24, 134, easeOutCubic(p));
      subFront = rSub + 0.25 * ORIG.LAM;
      subAmp = 1.0;

      const rMm = (rSub * 0.53).toFixed(1);
      kicker = '02  ·  水 平 平 面 波  ·  关 键 洞 察';
      mainTitle = '发的依然是圆形子波！';
      titleTone = 'crest';
      titleIn = easeOutExpo(remap(lt, 0, 0.45));
      subSegs = [
        ['直线波面上的', 'main'],
        ['每一点', 'gold'],
        ['，向四周发出的依然是', 'main'],
        ['圆形子波  ', 'crest'],
        ['r = vΔt', 'math'],
      ];
      speedLabel = '1/128×  微距慢放';
      speedTone = 'blue';
      freqText = `直线单点子波半径  r = vΔt = ${rMm} mm`;
      phaseBadge = '02 平面波微距 · 单点发圆波';
      phaseTone = 'gold';
      gaugeNorm = 0.12 + 0.14 * p;
      gaugeNum = '1/128';
      gaugeUnit = '慢放';
      mechIdx = 1;

      callouts.push({
        wx: focusBead.x, wy: focusBead.y, wz: 12,
        side: 'left', yFrac: 0.42,
        hero: '仍是圆波！',
        sub: '直线上的单点只管发圆子波',
        tone: 'gold',
        alpha: smoothstep(0.16, 0.44, lt),
        pop: easeOutExpo(remap(lt, 0.16, 0.58)),
      });
      callouts.push({
        wx: focusBead.x + rSub * 0.82, wy: focusBead.y + rSub * 0.57, wz: 8,
        side: 'right', yFrac: 0.42,
        hero: 'r = vΔt',
        heroMath: true,
        sub: `圆子波半径 ${rMm} mm`,
        tone: 'crest',
        alpha: smoothstep(0.38, 0.68, lt),
        pop: easeOutExpo(remap(lt, 0.38, 0.82)),
      });
    } else if (t < T_P_ENV) {
      // 【2.3 25.72–27.62s】拉全景先看 6 点波浪花边，随即 GPU 加密 6→41 物理拉直！
      const lt = t - T_P_DENSE;
      const span = T_P_ENV - T_P_DENSE;
      const p = clamp(lt / span);
      const pull = easeOutExpo(remap(lt, 0, 0.45));

      mode = 1;
      targetX = lerp(-76, 18, pull);
      targetY = lerp(PLANE_SOURCES[2].y, 0, pull);
      pxPerUnit = heroScale * lerp(2.28, lerp(1.02, 1.08, p), pull);
      pitchDeg = lerp(13, 22, pull);
      yawDeg = lerp(5, -6 * p, pull);

      railAlpha = 1.0;
      railWake = 1.0;
      height3D = lerp(6, 20, p);

      const densU = remap(lt, 0.42, span);
      if (densU <= 0) srcFloat = 6;
      else if (densU < 0.35) srcFloat = lerp(6, 16, easeOutExpo(densU / 0.35));
      else srcFloat = lerp(16, 41, easeOutCubic((densU - 0.35) / 0.65));

      const rSub = lerp(134, 186, easeOutCubic(p));
      subFront = rSub + 0.25 * ORIG.LAM;
      subAmp = 1.0;
      envGlow = smoothstep(0.32, 0.95, p);
      cancelScan = smoothstep(0.35, 0.80, p);
      causticBoost = 0.45 + 0.45 * p;

      const nShow = Math.round(srcFloat);
      kicker = '02  ·  水 平 平 面 波  ·  密 集 拉 直';
      mainTitle = densU <= 0 ? '6 个圆波 · 右沿仍是波浪' : '斜波相消 · 右沿自动拉直';
      titleTone = 'gold';
      titleIn = easeOutExpo(remap(lt, 0, 0.40));
      subSegs = densU <= 0
        ? [['仅 6 颗圆波叠加，右侧外沿还是', 'main'], ['波浪状', 'crest']]
        : [['密集圆波叠加：', 'main'], ['斜向波纹相消归平', 'trough'], [' · 右沿自动', 'main'], ['拉成笔直直线', 'gold']];
      speedLabel = densU <= 0 ? '稀疏 6 点' : `×${nShow}  实时拉直`;
      speedTone = densU <= 0 ? 'blue' : 'gold';
      freqText = `直线波源加密：${nShow} 颗圆子波相干叠加`;
      phaseBadge = densU <= 0 ? '03 稀疏 6 点 · 波浪外沿' : '04 密集叠加 · 右沿拉直';
      phaseTone = densU <= 0 ? 'blue' : 'gold';
      gaugeNorm = lerp(0.32, 0.76, p);
      gaugeNum = `N=${nShow}`;
      gaugeUnit = '子波源';
      redlineMode = p > 0.6;
      mechIdx = densU <= 0 ? 2 : 3;

      callouts.push({
        wx: ORIG.PLANE_X0 + 68, wy: -64, wz: 4,
        side: 'left', yFrac: 0.56,
        hero: '斜波相消',
        sub: '红峰叠蓝谷，后方归于平静',
        tone: 'trough',
        alpha: smoothstep(0.45, 0.78, lt),
        pop: easeOutExpo(remap(lt, 0.45, 0.92)),
      });
      callouts.push({
        wx: ORIG.PLANE_X0 + rSub, wy: 72, wz: 12,
        side: 'right', yFrac: 0.42,
        hero: densU <= 0 ? '波浪外沿' : '自动拉直',
        sub: '圆波最右端波峰同相加强',
        tone: 'gold',
        alpha: smoothstep(0.22, 0.52, lt),
        pop: easeOutExpo(remap(lt, 0.22, 0.65)),
      });
    } else if (t < T_CLIMAX) {
      // 【2.4 27.62–30.954s】竖直熔金公切线激光焊死 + 5 根垂直波线箭头向右击发！
      const lt = t - T_P_ENV;
      const span = T_CLIMAX - T_P_ENV;
      const p = clamp(lt / span);
      const snap = easeOutExpo(remap(lt, 0, 0.45));

      mode = 1;
      targetX = lerp(18, 36, snap);
      targetY = 0;
      pxPerUnit = heroScale * lerp(1.08, lerp(1.00, 1.08, p), snap);
      pitchDeg = lerp(22, lerp(18, 28, p), snap);
      yawDeg = lerp(-6, -16 * p + 4, snap);

      railAlpha = 1.0;
      railWake = 1.0;
      height3D = lerp(20, 26, p);
      srcFloat = 41;
      const rSub = lerp(186, 212, easeOutCubic(p));
      subFront = rSub + 0.25 * ORIG.LAM;
      subAmp = 1.0;
      envGlow = 1.0;
      envLockProg = easeOutCubic(remap(lt, 0.0, 1.15));
      raysProg = easeOutCubic(remap(lt, 0.95, 2.30));
      causticBoost = 1.0;

      kicker = '02  ·  水 平 平 面 波  ·  核 心 定 律';
      mainTitle = '公切直线 = 新平面波面';
      titleTone = 'gold';
      titleIn = easeOutExpo(remap(lt, 0, 0.42));
      subSegs = [
        ['所有圆子波共切', 'main'],
        ['同一条竖直线', 'gold'],
        ['  ·  ', 'main'],
        ['波线 ⊥ 波面', 'crest'],
        ['（平行向右）', 'main'],
      ];
      speedLabel = '90° ⊥  直线包络';
      speedTone = 'gold';
      freqText = '推进距离  Δx = vΔt  ·  波线处处垂直于平面波面';
      phaseBadge = '05 直线包络 · 波线 ⊥ 波面';
      phaseTone = 'gold';
      gaugeNorm = lerp(0.76, 0.88, p);
      gaugeNum = '90° ⊥';
      gaugeUnit = '垂直';
      redlineMode = true;
      mechIdx = 4;

      callouts.push({
        wx: ORIG.PLANE_X0 + rSub, wy: -108, wz: 16,
        side: 'right', yFrac: 0.60,
        hero: 'Δx = vΔt',
        heroMath: true,
        sub: '公切直线 = 新平面波面',
        tone: 'gold',
        alpha: smoothstep(0.22, 0.52, lt),
        pop: easeOutExpo(remap(lt, 0.22, 0.68)),
      });
      if (raysProg > 0.15) {
        callouts.push({
          wx: ORIG.PLANE_X0 + rSub + 82, wy: 84, wz: 14,
          side: 'right', yFrac: 0.36,
          hero: '波线 ⊥ 波面',
          sub: '平面波平行向右稳步推进',
          tone: 'crest',
          alpha: smoothstep(0.95, 1.25, lt),
          pop: easeOutExpo(remap(lt, 0.95, 1.40)),
        });
      }
    } else if (t < T_OUTRO) {
      // 【2.5 30.954–36.188s】全片高潮：真 3D 斜切平面波大洋 + 高速链式奔涌！
      const lt = t - T_CLIMAX;
      const span = T_OUTRO - T_CLIMAX;
      const p = clamp(lt / span);
      const dive = easeOutExpo(remap(lt, 0, 1.05));

      mode = 1;
      targetX = lerp(36, lerp(210, 275, p), dive);
      targetY = lerp(0, -10, dive);
      pxPerUnit = heroScale * lerp(1.08, lerp(0.92, 1.02, p), dive);
      pitchDeg = lerp(28, 48 - 3 * Math.sin(p * Math.PI), dive);
      yawDeg = lerp(-12, 30 * p - 16, dive);
      rollRad = -0.028 * Math.sin(p * Math.PI);

      railAlpha = 0.98;
      railWake = 0.9 + 0.1 * a.kick;
      height3D = lerp(22, 38, dive);
      wireframeAlpha = smoothstep(0.12, 0.85, lt) * (1 - smoothstep(span - 0.6, span, lt));

      const handoff = smoothstep(0.0, 0.65, lt);
      subAmp = 1 - handoff;
      subFront = 212 + 0.25 * ORIG.LAM;
      srcFloat = 41;
      envLockProg = 1 - handoff;

      chainMix = handoff * (1 - smoothstep(span - 0.55, span, lt));
      chainPhase = 212 + lt * 195;
      chainFront = Math.min(1350, 320 + lt * 360);
      causticBoost = 0.90 + 0.35 * a.kick;

      kicker = '02  ·  水 平 平 面 波  ·  3D 全 速 推 进';
      mainTitle = '层层外切 · 稳步前行';
      titleTone = 'gold';
      titleIn = easeOutExpo(remap(lt, 0, 0.48));
      subSegs = [
        ['每列新直线波面', 'main'],
        ['继续发圆子波、继续外切拉直', 'gold'],
        ['，平面波匀速向前推进', 'main'],
      ];
      speedLabel = '3D  全速推进';
      speedTone = 'gold';
      freqText = '3D 平面波全速推进  ·  相长波脊持续奔涌';
      phaseBadge = '06 链式推进 · 3D 平面波';
      phaseTone = 'orange';
      gaugeNorm = clamp(0.86 + 0.10 * Math.sin(lt * 3.1) + 0.08 * a.kick, 0.82, 1.0);
      gaugeNum = 'v 恒定';
      gaugeUnit = '全速';
      redlineMode = true;
      mechIdx = 5;

      callouts.push({
        wx: 205, wy: 55, wz: 34,
        side: 'right', yFrac: 0.38,
        hero: '层层外切拉直',
        sub: '每列直线波面继续发圆波',
        tone: 'gold',
        alpha: smoothstep(0.55, 0.92, lt) * (1 - smoothstep(span - 0.8, span - 0.2, lt)),
        pop: easeOutExpo(remap(lt, 0.55, 1.08)),
      });
    } else {
      // 【3.0 36.188–43.43s】庄重「惠更斯原理」总纲大字谢幕 → 静默融入实时互动黑板（绝不出现“回归课件”等词！）
      const levelU = easeInOutQuart(remap(t, T_OUTRO, 39.65));
      mode = 0;

      targetX = lerp(275, ORIG.DOCK_DX, levelU);
      targetY = lerp(-10, 0, levelU);
      pxPerUnit = lerp(heroScale * 0.98, boardScale, levelU);
      pitchDeg = lerp(48, 0, easeOutCubic(remap(t, T_OUTRO, 38.85)));
      yawDeg = lerp(18, 0, easeOutCubic(remap(t, T_OUTRO, 38.85)));
      rollRad = 0;

      height3D = lerp(34, 0, easeOutCubic(remap(t, T_OUTRO, 38.2)));
      railAlpha = 1 - smoothstep(T_OUTRO, T_OUTRO + 0.9, t);
      ringAlpha = smoothstep(T_OUTRO + 0.4, T_OUTRO + 1.4, t) * (1 - smoothstep(39.2, 41.2, t));
      hubAlpha = ringAlpha;
      ringWake = 0.45 * (1 - smoothstep(38.0, 40.5, t));
      dockMix = smoothstep(36.9, 38.1, t);
      gridAlpha = 1 - smoothstep(38.8, 41.0, t);

      // 庄重物理总纲（36.5s 优雅浮现，39.3–40.9s 随暗室自然淡出直交互动黑板）
      finaleAlpha = smoothstep(T_OUTRO + 0.35, T_OUTRO + 1.15, t) * (1 - smoothstep(39.3, 40.9, t));
      mechIdx = 5;
    }

    // 节拍冲击 FOV 呼吸与卡点震动
    const dropHit = pulse(t, T_DROP, 0.14);
    const envHit1 = pulse(t, T_ENV_C, 0.12);
    const envHit2 = pulse(t, T_P_ENV, 0.12);
    const climaxHit = pulse(t, T_CLIMAX, 0.14);
    const wakeHit = pulse(t, T_WAKE, 0.10);
    const energyStage = (t >= T_DROP && t < T_OUTRO) ? 1 : 0.25;
    fov -= (1.35 * a.kick * energyStage + 2.4 * dropHit + 1.8 * climaxHit);

    const shakeMag = (11 * dropHit + 8 * climaxHit + 6 * envHit1 + 6 * envHit2 + 4 * wakeHit + 2.2 * a.kick * energyStage) * effDark;
    const shakeX = shakeMag * noise1(t * 43, 1);
    const shakeY = shakeMag * noise1(t * 47, 2);

    const post = {
      exposure: 1.04 + 0.05 * a.kick * energyStage,
      bloom: 0.34 + 0.14 * causticBoost + 0.12 * dropHit + 0.10 * climaxHit,
      bloomThreshold: 0.90,
      bloomKnee: 0.42,
      bloomRadius: 0.62,
      halation: 0.20 + 0.11 * causticBoost + 0.10 * dropHit,
      ca: (0.68 + 3.2 * dropHit + 2.2 * climaxHit + 1.6 * envHit1 + 1.6 * envHit2 + 0.7 * a.kick * energyStage) * effDark,
      grain: 0.030,
      vignette: 0.34,
      flash: 0.055 * dropHit + 0.040 * climaxHit + 0.030 * envHit1 + 0.030 * envHit2,
      time: t,
      zoom: 1.0 + 0.012 * dropHit + 0.010 * climaxHit,
      opacity: effDark,
      shakeX,
      shakeY,
    };

    return {
      t, dur, a, vw, vh, uiScale, boardScale, heroScale,
      darkroomAlpha: effDark,
      hudAlpha: effHud,
      deckAlpha: effDeck,
      nativeUiAlpha: effNative,
      skipNativeCanvas: skipNativeCanvas && !abortAnim,
      camera: { targetX, targetY, targetZ, pxPerUnit, pitchDeg, yawDeg, rollRad, fov },
      physics: {
        mode, primaryFront, primaryAmp, subFront, subAmp, srcFloat,
        singleFocus, singleIdx, chainMix, chainPhase, chainStart, chainFront,
        envGlow, envLockProg, height3D, ringAlpha, hubAlpha, railAlpha,
        ringWake, railWake, dockMix, gridAlpha, causticBoost, cancelScan,
        raysProg, wireframeAlpha, tensionProg,
      },
      events: { T_WAKE, T_SINGLE, T_DROP, T_ENV_C, T_P_SINGLE, T_P_DENSE, T_P_ENV, T_CLIMAX, T_OUTRO },
      hud: {
        kicker, mainTitle, titleTone, titleIn, subSegs,
        speedLabel, speedTone, freqText,
        phaseBadge, phaseTone, gaugeNorm, gaugeNum, gaugeUnit,
        redlineMode, mechIdx, callouts, finaleAlpha: finaleAlpha * exitMul,
      },
      post,
    };
  }

  // ── 同步 GPU 物理状态、3D 机械、质点珠、3D 光学网格、激光与确定性火花 ──────────
  function renderWebGL(st) {
    if (!glEngine || !glEngine.ok || st.darkroomAlpha <= 0.002) return;
    const { t, a, camera, physics, events, post } = st;

    glEngine.setCamera(camera);

    const sources = physics.mode === 0 ? CIRCLE_SOURCES : PLANE_SOURCES;
    const u = glEngine.tankMat.uniforms;
    const posArr = u.uSrcPos.value;
    const wtArr = u.uSrcWt.value;
    const activeMax = Math.min(sources.length, Math.ceil(physics.srcFloat));

    for (let i = 0; i < 48; i++) {
      if (i < sources.length) {
        const s = sources[i];
        posArr[i].set(s.x, s.y, s.nx, s.ny);
        let wt = clamp(physics.srcFloat - i, 0, 1);
        if (physics.singleFocus > 0.001) {
          wt *= (i === physics.singleIdx) ? 1.0 : (1.0 - physics.singleFocus);
        }
        wtArr[i] = wt;
      } else {
        wtArr[i] = 0;
      }
    }

    const subNorm = computeSubNorm(
      physics.mode,
      physics.subFront,
      sources,
      wtArr,
      activeMax,
      physics.singleFocus > 0.5 ? physics.singleIdx : -1,
      physics.singleFocus
    );

    u.uMode.value = physics.mode;
    u.uLam.value = ORIG.LAM;
    u.uPrimaryFront.value = physics.primaryFront;
    u.uPrimaryAmp.value = physics.primaryAmp;
    u.uSubFront.value = physics.subFront;
    u.uSubAmp.value = physics.subAmp;
    u.uSubNorm.value = subNorm;
    u.uSrcCount.value = activeMax;
    u.uChainMix.value = physics.chainMix;
    u.uChainPhase.value = physics.chainPhase;
    u.uChainStart.value = physics.chainStart;
    u.uChainFront.value = physics.chainFront;
    u.uEnvGlow.value = physics.envGlow;
    u.uSingleFocus.value = physics.singleFocus;
    u.uTime.value = t;
    u.uHeight3D.value = physics.height3D;
    u.uKick.value = a.kick;
    u.uGridAlpha.value = physics.gridAlpha;
    u.uDockMix.value = physics.dockMix;
    u.uPlaneActive.value = physics.mode === 1 ? 1.0 : 0.0;
    u.uCausticBoost.value = physics.causticBoost;
    u.uCancelScan.value = physics.cancelScan;

    glEngine.ringMesh.visible = physics.ringAlpha > 0.005;
    glEngine.ringMat.uniforms.uAlpha.value = physics.ringAlpha;
    glEngine.ringMat.uniforms.uWakeEnergy.value = physics.ringWake;
    glEngine.ringMat.uniforms.uPulseAngle.value = physics.envLockProg > 0.01 ? (physics.envLockProg * TWO_PI) : -99.0;

    glEngine.hubMesh.visible = physics.hubAlpha > 0.005;
    glEngine.hubMat.uniforms.uAlpha.value = physics.hubAlpha;
    glEngine.hubMat.uniforms.uWakeEnergy.value = 0.72 + 0.28 * a.beat;

    glEngine.railMesh.visible = physics.railAlpha > 0.005;
    glEngine.railMat.uniforms.uAlpha.value = physics.railAlpha;
    glEngine.railMat.uniforms.uWakeEnergy.value = physics.railWake;

    glEngine.clearBeads();
    const wakeFlash = pulse(t, events.T_WAKE, 0.34);
    const dropFlash = pulse(t, events.T_DROP, 0.36);

    // 新增质点（i >= 6）的确定性诞生发光脉冲：亮起约 0.65s 后平滑回落回原样
    const invOutExpo = y => -Math.log2(Math.max(1e-4, 1 - clamp(y, 0, 0.999))) / 10;
    const invOutCubic = y => 1 - Math.cbrt(Math.max(0, 1 - clamp(y, 0, 1)));
    const spawnPulse = (age, life) => {
      if (age <= 0 || age >= life) return 0;
      const attack = smoothstep(0, 0.08, age);
      const release = Math.pow(1 - remap(age, 0.08, life), 2.1);
      return attack * release;
    };

    if (physics.mode === 0) {
      const oHot = 0.35 + 0.55 * a.beat + 1.15 * pulse(t, 0.82, 0.35);
      const oZ = 7 + (physics.height3D > 2 ? Math.sin(t * 7.5) * 6 : 0);
      glEngine.addBead(0, 0, oZ, 14.5, 1.0, oHot, Math.max(physics.ringAlpha, physics.dockMix), 0.7);

      const cSpan = Math.max(0.01, events.T_ENV_C - events.T_DROP);
      const beadDrawN = Math.min(48, Math.ceil(physics.srcFloat));
      for (let i = 0; i < beadDrawN; i++) {
        const s = CIRCLE_SOURCES[i];
        const wt = clamp(physics.srcFloat - i, 0, 1);
        if (wt <= 0.01) continue;
        const isOrig6 = i < 6;
        const isFocus = physics.singleFocus > 0.05 && i === physics.singleIdx;
        const dimOther = physics.singleFocus > 0.05 && i !== physics.singleIdx ? (1 - 0.72 * physics.singleFocus) : 1;
        let spawnGlow = 0;
        if (!isOrig6 && t >= events.T_DROP) {
          const pBirth = i < 12
            ? invOutExpo((i - 6) / 6) * 0.22
            : i < 24
              ? 0.22 + invOutExpo((i - 12) / 12) * 0.28
              : 0.50 + invOutCubic((i - 24) / 24) * 0.50;
          spawnGlow = spawnPulse(t - (events.T_DROP + pBirth * cSpan), 0.68);
        }
        const r = isOrig6
          ? lerp(10.5, 13.5, isFocus ? physics.singleFocus : 0)
          : lerp(3.2, 5.4, wt) + 2.2 * spawnGlow;
        const hot = (isFocus ? 1.45 + 0.45 * a.beat : 0) + (isOrig6 ? wakeFlash * 1.85 : 0) + dropFlash * 0.9 + spawnGlow * 1.25;
        const goldMix = isFocus ? 0.65 * physics.singleFocus : (!isOrig6 ? lerp(0.28, 0.88, spawnGlow) : 0.0);
        const rimRing = isFocus ? 1.0 : (!isOrig6 ? lerp(0.25, 0.95, spawnGlow) : 0.25);
        const bz = 6.5 + (physics.height3D > 2 ? 4 * Math.sin(t * 6.0 + i * 0.5) : 0);
        glEngine.addBead(s.x, s.y, bz, r, goldMix, hot, dimOther * smoothstep(0, 0.35, wt), rimRing);
      }

      if (physics.dockMix > 0.01) {
        const da = physics.dockMix;
        glEngine.addBead(ORIG.DOCK_RIGHT_X, 0, 6.5, 14, 1.0, 0.2, da, 0.3);
        for (let i = 0; i < 6; i++) {
          const s = CIRCLE_SOURCES[i];
          glEngine.addBead(ORIG.DOCK_RIGHT_X + s.x, s.y, 6.5, 10.5, 0.0, 0.05, da, 0.2);
        }
      }
    } else {
      const pStart = events.T_P_DENSE + 0.42;
      const pSpan = Math.max(0.01, events.T_P_ENV - pStart);
      const beadDrawN = Math.min(41, Math.ceil(physics.srcFloat));
      for (let i = 0; i < beadDrawN; i++) {
        const s = PLANE_SOURCES[i];
        const wt = clamp(physics.srcFloat - i, 0, 1);
        if (wt <= 0.01) continue;
        const isOrig6 = i < 6;
        const isFocus = physics.singleFocus > 0.05 && i === physics.singleIdx;
        const dimOther = physics.singleFocus > 0.05 && i !== physics.singleIdx ? (1 - 0.72 * physics.singleFocus) : 1;
        let spawnGlow = 0;
        if (!isOrig6 && t >= pStart) {
          const uBirth = i < 16
            ? invOutExpo((i - 6) / 10) * 0.35
            : 0.35 + invOutCubic((i - 16) / 25) * 0.65;
          spawnGlow = spawnPulse(t - (pStart + uBirth * pSpan), 0.55);
        }
        const r = isOrig6
          ? lerp(10.5, 13.5, isFocus ? physics.singleFocus : 0)
          : lerp(3.2, 5.4, wt) + 2.2 * spawnGlow;
        const hot = (isFocus ? 1.45 + 0.45 * a.beat : 0) + spawnGlow * 1.25 + 0.22 * a.beat;
        const goldMix = isFocus ? 0.65 * physics.singleFocus : (!isOrig6 ? lerp(0.28, 0.88, spawnGlow) : 0.0);
        const rimRing = isFocus ? 1.0 : (!isOrig6 ? lerp(0.25, 0.95, spawnGlow) : 0.25);
        glEngine.addBead(s.x, s.y, 7.0, r, goldMix, hot, dimOther * smoothstep(0, 0.35, wt), rimRing);
      }
    }

    const L = glEngine.lines3D;
    L.clear();

    if (physics.tensionProg > 0.01 && physics.mode === 0) {
      const tr = lerp(ORIG.R1 + ORIG.SUB_MAX + 54, ORIG.R1 + ORIG.SUB_MAX + 3, easeOutCubic(physics.tensionProg));
      const N = 96;
      const I = 1.6 * physics.tensionProg;
      for (let i = 0; i < N; i++) {
        const a0 = (i / N) * TWO_PI, a1 = ((i + 1) / N) * TWO_PI;
        L.seg(
          Math.cos(a0) * tr, Math.sin(a0) * tr, 8,
          Math.cos(a1) * tr, Math.sin(a1) * tr, 8,
          1.8, 2.2 * I, 1.45 * I, 0.35 * I, 0.75 * physics.tensionProg
        );
      }
    }

    if (physics.singleFocus > 0.25) {
      const rSub = Math.max(0, physics.subFront - 0.25 * ORIG.LAM);
      const fAlpha = smoothstep(0.25, 0.55, physics.singleFocus);
      const s = sources[physics.singleIdx];
      const ex = s.x + rSub, ey = s.y;
      const zc = 11;
      L.seg(s.x, s.y, zc, ex, ey, zc, 2.2, 2.6, 1.8, 0.45, 0.92 * fAlpha);
      L.seg(ex, ey - 10, zc, ex, ey + 10, zc, 2.0, 3.0, 2.2, 0.8, 0.95 * fAlpha);
      L.sparkHead3(ex, ey, zc, t, 0.62, 0.85 * fAlpha);
      const segs = 96;
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * TWO_PI, a1 = ((i + 1) / segs) * TWO_PI;
        L.seg(
          s.x + Math.cos(a0) * rSub, s.y + Math.sin(a0) * rSub, 7,
          s.x + Math.cos(a1) * rSub, s.y + Math.sin(a1) * rSub, 7,
          1.4, 2.0, 0.55, 0.38, 0.48 * fAlpha
        );
      }
    }

    if (physics.envLockProg > 0.005) {
      const rSub = Math.max(0, physics.subFront - 0.25 * ORIG.LAM);
      if (physics.mode === 0) {
        const Renv = ORIG.R1 + rSub;
        const totalSegs = 128;
        const drawSegs = Math.max(1, Math.floor(totalSegs * physics.envLockProg));
        for (let i = 0; i < drawSegs; i++) {
          const a0 = (i / totalSegs) * TWO_PI;
          const a1 = ((i + 1) / totalSegs) * TWO_PI;
          L.seg(
            Math.cos(a0) * Renv, Math.sin(a0) * Renv, 12,
            Math.cos(a1) * Renv, Math.sin(a1) * Renv, 12,
            3.2, 2.8, 1.85, 0.42, 0.95
          );
        }
        if (physics.envLockProg < 0.995) {
          const ha = physics.envLockProg * TWO_PI;
          const hx = Math.cos(ha) * Renv, hy = Math.sin(ha) * Renv;
          L.sparkHead3(hx, hy, 13, t, 1.15, 1.45);
          L.sparkBurst3(hx, hy, 13, (t * 8) % 0.28, {
            count: 10, life: 0.30, speed: 120, intensity: 1.2, seed: Math.floor(t * 24),
            dirAngle: ha + Math.PI * 0.5, spread: 1.1, width: 1.6,
          });
        }
        for (let i = 0; i < 6; i++) {
          const a = CIRCLE_SOURCES[i].angle;
          const pDone = clamp((physics.envLockProg * 6 - i), 0, 1);
          if (pDone <= 0.02) continue;
          const x0 = ORIG.R1 * Math.cos(a), y0 = ORIG.R1 * Math.sin(a);
          const x1 = (ORIG.R1 + rSub * pDone) * Math.cos(a), y1 = (ORIG.R1 + rSub * pDone) * Math.sin(a);
          L.seg(x0, y0, 10, x1, y1, 10, 1.6, 2.2, 1.55, 0.45, 0.65);
        }
      } else {
        const xEnv = ORIG.PLANE_X0 + rSub;
        const yTop = ORIG.PLANE_Y_HALF + 28;
        const yBot = -ORIG.PLANE_Y_HALF - 28;
        const yCur = lerp(yTop, yBot, physics.envLockProg);
        L.seg(xEnv, yTop, 12, xEnv, yCur, 12, 3.4, 2.85, 1.9, 0.44, 0.96);
        if (physics.envLockProg < 0.995) {
          L.sparkHead3(xEnv, yCur, 13, t, 1.15, 1.45);
          L.sparkBurst3(xEnv, yCur, 13, (t * 8) % 0.28, {
            count: 10, life: 0.30, speed: 120, intensity: 1.2, seed: Math.floor(t * 24) + 50,
            dirAngle: Math.PI * 0.5, spread: 1.2, width: 1.6,
          });
        }
      }
    }

    if (physics.raysProg > 0.01) {
      const rSub = Math.max(0, physics.subFront - 0.25 * ORIG.LAM);
      if (physics.mode === 0) {
        const Renv = ORIG.R1 + rSub;
        for (let i = 0; i < 12; i++) {
          const a = (i * TWO_PI) / 12;
          const ca = Math.cos(a), sa = Math.sin(a);
          const r0 = Renv + 12;
          const r1 = r0 + 82 * physics.raysProg;
          L.seg(ca * r0, sa * r0, 12, ca * r1, sa * r1, 12, 2.2, 2.4, 0.62, 0.32, 0.90 * physics.raysProg);
          const head = 13 * physics.raysProg;
          const aL = a + 2.65, aR = a - 2.65;
          L.seg(ca * r1, sa * r1, 12, ca * r1 + Math.cos(aL) * head, sa * r1 + Math.sin(aL) * head, 12, 2.0, 2.8, 1.2, 0.45, 0.92 * physics.raysProg);
          L.seg(ca * r1, sa * r1, 12, ca * r1 + Math.cos(aR) * head, sa * r1 + Math.sin(aR) * head, 12, 2.0, 2.8, 1.2, 0.45, 0.92 * physics.raysProg);
        }
      } else {
        const xEnv = ORIG.PLANE_X0 + rSub;
        for (let i = 0; i < 5; i++) {
          const y = lerp(-ORIG.PLANE_Y_HALF + 28, ORIG.PLANE_Y_HALF - 28, i / 4);
          const x0 = ORIG.PLANE_X0 + 18;
          const x1 = xEnv + 115 * physics.raysProg;
          L.seg(x0, y, 12, x1, y, 12, 2.2, 2.4, 0.65, 0.34, 0.88 * physics.raysProg);
          if (physics.raysProg > 0.35) {
            const sq = 11;
            L.seg(xEnv, y + sq, 12, xEnv + sq, y + sq, 12, 1.4, 2.6, 1.9, 0.55, 0.85 * physics.raysProg);
            L.seg(xEnv + sq, y + sq, 12, xEnv + sq, y, 12, 1.4, 2.6, 1.9, 0.55, 0.85 * physics.raysProg);
          }
          const head = 14 * physics.raysProg;
          L.seg(x1, y, 12, x1 - head, y + head * 0.55, 12, 2.0, 2.8, 1.25, 0.48, 0.92 * physics.raysProg);
          L.seg(x1, y, 12, x1 - head, y - head * 0.55, 12, 2.0, 2.8, 1.25, 0.48, 0.92 * physics.raysProg);
        }
      }
    }

    if (physics.wireframeAlpha > 0.01 && physics.height3D > 6) {
      const wa = physics.wireframeAlpha;
      const k = TWO_PI / (ORIG.LAM * 1.12);
      const H3 = physics.height3D;
      const evalChainZ = (x, y) => {
        if (physics.mode === 0) {
          const r = Math.hypot(x, y);
          const gIn = smoothstep(physics.chainStart - 22, physics.chainStart + 16, r);
          const gOut = 1 - smoothstep(physics.chainFront - 28, physics.chainFront + 32, r);
          const far = 1 - smoothstep(420, 960, r);
          const att = 1 / Math.sqrt(1 + Math.max(0, r - ORIG.R1) / 260);
          return Math.cos(k * (r - physics.chainPhase)) * gIn * gOut * far * att * H3 * physics.chainMix + 1.8;
        }
        const dx = x - ORIG.PLANE_X0;
        const gIn = smoothstep(-24, 18, dx);
        const gOut = 1 - smoothstep(physics.chainFront - 36, physics.chainFront + 42, dx);
        const side = 1 - smoothstep(ORIG.PLANE_Y_HALF + 40, ORIG.PLANE_Y_HALF + 290, Math.abs(y));
        const far = 1 - smoothstep(680, 1280, dx);
        return Math.cos(k * (dx - physics.chainPhase)) * gIn * gOut * side * far * H3 * physics.chainMix + 1.8;
      };

      const spanX = 640, spanY = 480;
      const nLines = 15, segs = 38;
      for (let li = 0; li < nLines; li++) {
        const v = lerp(-spanY, spanY, li / (nLines - 1));
        for (let s = 0; s < segs; s++) {
          const x0 = lerp(-spanX, spanX, s / segs);
          const x1 = lerp(-spanX, spanX, (s + 1) / segs);
          const z0 = evalChainZ(x0, v), z1 = evalChainZ(x1, v);
          const crestBoost = clamp((z0 + z1) / (2 * H3), 0, 1);
          const fade = (1 - smoothstep(480, 740, Math.hypot(x0, v))) * wa;
          if (fade <= 0.01) continue;
          const rC = lerp(0.24, 2.2, crestBoost);
          const gC = lerp(0.42, 1.35, crestBoost);
          const bC = lerp(0.75, 0.35, crestBoost);
          L.seg(x0, v, z0, x1, v, z1, 1.05 + 0.9 * crestBoost, rC, gC, bC, (0.16 + 0.34 * crestBoost) * fade);
        }
      }
      for (let li = 0; li < nLines; li++) {
        const uX = lerp(-spanX, spanX, li / (nLines - 1));
        for (let s = 0; s < segs; s++) {
          const y0 = lerp(-spanY, spanY, s / segs);
          const y1 = lerp(-spanY, spanY, (s + 1) / segs);
          const z0 = evalChainZ(uX, y0), z1 = evalChainZ(uX, y1);
          const crestBoost = clamp((z0 + z1) / (2 * H3), 0, 1);
          const fade = (1 - smoothstep(480, 740, Math.hypot(uX, y0))) * wa;
          if (fade <= 0.01) continue;
          const rC = lerp(0.24, 2.2, crestBoost);
          const gC = lerp(0.42, 1.35, crestBoost);
          const bC = lerp(0.75, 0.35, crestBoost);
          L.seg(uX, y0, z0, uX, y1, z1, 1.05 + 0.9 * crestBoost, rC, gC, bC, (0.16 + 0.34 * crestBoost) * fade);
        }
      }
    }

    if (t >= events.T_WAKE && t < events.T_WAKE + 0.65) {
      const age = t - events.T_WAKE;
      for (let i = 0; i < 6; i++) {
        const s = CIRCLE_SOURCES[i];
        L.sparkBurst3(s.x, s.y, 10, age, {
          count: 10, life: 0.52, speed: 135, intensity: 1.35, seed: 10 + i * 7,
          dirAngle: s.angle, spread: 1.5, width: 1.9,
        });
      }
    }
    if (t >= events.T_SINGLE && t < events.T_SINGLE + 0.55) {
      L.sparkBurst3(ORIG.R1, 0, 12, t - events.T_SINGLE, {
        count: 14, life: 0.48, speed: 120, intensity: 1.3, seed: 88, width: 1.8,
      });
    }
    if (t >= events.T_DROP && t < events.T_DROP + 0.72) {
      const age = t - events.T_DROP;
      for (let i = 0; i < 12; i++) {
        const a = (i * TWO_PI) / 12;
        L.sparkBurst3(ORIG.R1 * Math.cos(a), ORIG.R1 * Math.sin(a), 12, age, {
          count: 8, life: 0.58, speed: 175, intensity: 1.55, seed: 120 + i * 11,
          dirAngle: a, spread: 1.3, width: 2.1,
        });
      }
    }
    if (t >= events.T_P_DENSE + 0.42 && t < events.T_P_DENSE + 1.05) {
      const age = t - (events.T_P_DENSE + 0.42);
      for (let i = 0; i < 6; i++) {
        const s = PLANE_SOURCES[i];
        L.sparkBurst3(s.x, s.y, 12, age, {
          count: 9, life: 0.52, speed: 165, intensity: 1.45, seed: 240 + i * 13,
          dirAngle: 0, spread: 1.35, width: 2.0,
        });
      }
    }

    glEngine.renderFrame(post);
  }

  // ── 顶层大屏电影级排印与工程仪表层（独立非 Bloom 层，刀锋般锐利，后排秒懂！） ──
  function renderHud(st) {
    if (!hudCtx || !hudCanvas) return;
    const { vw, vh, uiScale: u, hudAlpha, deckAlpha, hud, a, t } = st;
    const dpr = lastDpr || 1;
    hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    hudCtx.clearRect(0, 0, vw, vh);
    if (hudAlpha <= 0.008 && hud.finaleAlpha <= 0.008) return;

    const ctx = hudCtx;
    const padX = Math.round(28 * u);
    const topY = Math.round(22 * u);

    // ── A. 常规演出排印（36.2s 进入庄重总纲谢幕时优雅退场） ──────────────────
    if (deckAlpha > 0.008) {
      ctx.save();
      ctx.globalAlpha = deckAlpha;

      // 1) 无框超大字号空间物理标注（落在左右宽敞暗场留白区 + 激光折线精准瞄准物理点！）
      const marginX = Math.max(24 * u, vw * 0.042);
      const rightSafeEdge = vw - Math.max(76 * u, vw * 0.052); // 避让右侧「随堂黑板」把手
      for (const co of hud.callouts) {
        if (!co || co.alpha <= 0.02 || !glEngine) continue;
        const proj = glEngine.projectWorld(co.wx, co.wy, co.wz || 0);
        if (!proj) continue;
        const px = proj.x, py = proj.y;
        if (px < -80 || px > vw + 80 || py < -80 || py > vh + 80) continue;

        const accentCol = co.tone === 'gold' ? PAL.gold : co.tone === 'crest' ? PAL.crest : PAL.trough;
        const isLeft = co.side === 'left';
        const popY = (1 - (co.pop ?? 1)) * 16 * u;

        ctx.save();
        ctx.globalAlpha = deckAlpha * co.alpha;

        const heroPx = Math.max(24, Math.round((co.heroMath ? 46 : 40) * u));
        const subPx = Math.max(14, Math.round(19.5 * u));
        const heroFont = co.heroMath
          ? `italic 700 ${heroPx}px ${MATH_FONT}`
          : `700 ${heroPx}px ${DISPLAY}`;

        ctx.font = heroFont;
        const hw = ctx.measureText(co.hero).width;
        ctx.font = `600 ${subPx}px ${FONT}`;
        const sw = co.sub ? ctx.measureText(co.sub).width : 0;
        const narrow = (vw / Math.max(1, vh)) < 1.48;
        const blockW = Math.min(vw * (narrow ? 0.23 : 0.28), Math.max(hw, sw, 140 * u));

        const anchorY = clamp(vh * (co.yFrac ?? 0.45), 175 * u, vh - 235 * u) + popY;
        const ruleY = anchorY + 12 * u;
        const textX = isLeft ? marginX : rightSafeEdge;
        const lineStartX = isLeft ? (marginX + blockW + 8 * u) : (rightSafeEdge - blockW - 8 * u);

        // 1a) 激光折线 + 双环靶点（纤细优雅，不抢大字风头）
        ctx.save();
        ctx.strokeStyle = accentCol;
        ctx.globalAlpha *= 0.85;
        ctx.lineWidth = Math.max(1.3, 1.7 * u);
        const elbowX = isLeft
          ? Math.min(px - 18 * u, lineStartX + 32 * u)
          : Math.max(px + 18 * u, lineStartX - 32 * u);
        ctx.beginPath();
        ctx.moveTo(lineStartX, ruleY);
        if ((isLeft && elbowX > lineStartX) || (!isLeft && elbowX < lineStartX)) {
          ctx.lineTo(elbowX, ruleY);
        }
        ctx.lineTo(px, py);
        ctx.stroke();

        // 激光瞄准靶点
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(px, py, 3.6 * u, 0, TWO_PI); ctx.fill();
        ctx.strokeStyle = accentCol;
        ctx.lineWidth = 1.8 * u;
        ctx.beginPath(); ctx.arc(px, py, 7.6 * u, 0, TWO_PI); ctx.stroke();
        ctx.restore();

        // 1b) 大字金属渐变主词（无框！柔深阴影托底确保任何亮度下清晰锐利）
        ctx.save();
        ctx.textAlign = isLeft ? 'left' : 'right';
        ctx.textBaseline = 'alphabetic';
        ctx.font = heroFont;
        ctx.shadowColor = 'rgba(4,7,14,0.96)';
        ctx.shadowBlur = 20 * u;
        ctx.shadowOffsetY = 3 * u;
        ctx.fillStyle = makeDisplayGradient(ctx, anchorY - heroPx, anchorY + 4 * u, co.tone);
        ctx.fillText(co.hero, textX, anchorY, blockW);
        ctx.restore();

        // 1c) 渐隐发光底线（代替呆板方框！）
        const barX0 = isLeft ? textX : (textX - blockW);
        const barX1 = isLeft ? (textX + blockW) : textX;
        const barG = ctx.createLinearGradient(barX0, 0, barX1, 0);
        if (isLeft) {
          barG.addColorStop(0, accentCol);
          barG.addColorStop(0.75, accentCol);
          barG.addColorStop(1, 'rgba(255,255,255,0)');
        } else {
          barG.addColorStop(0, 'rgba(255,255,255,0)');
          barG.addColorStop(0.25, accentCol);
          barG.addColorStop(1, accentCol);
        }
        ctx.fillStyle = barG;
        ctx.fillRect(barX0, ruleY - 1.3 * u, blockW, 2.6 * u);

        // 1d) 高对比副说明（20px 净亮白，后排轻松可读）
        if (co.sub) {
          ctx.save();
          ctx.textAlign = isLeft ? 'left' : 'right';
          ctx.textBaseline = 'top';
          ctx.font = `600 ${subPx}px ${FONT}`;
          ctx.shadowColor = 'rgba(4,7,14,0.95)';
          ctx.shadowBlur = 14 * u;
          ctx.fillStyle = '#E6EEF9';
          ctx.fillText(co.sub, textX, ruleY + 9 * u, blockW);
          ctx.restore();
        }
        ctx.restore();
      }

      // 2) 左上角极简电影级倍速标（去死板方框，采用斜体得意黑 + 细发光底线 + 清晰图例）
      const spFont = Math.max(16, Math.round(22 * u));
      ctx.save();
      ctx.font = `700 ${spFont}px ${DISPLAY}`;
      const spText = paused ? '‖  已定格 · 双指继续' : hud.speedLabel;
      const spCol = (paused || hud.speedTone === 'gold') ? PAL.gold : PAL.iceBlue;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.shadowColor = 'rgba(4,7,14,0.9)';
      ctx.shadowBlur = 12 * u;
      ctx.fillStyle = spCol;
      ctx.fillText(spText, padX, topY + 2 * u);
      const spW = ctx.measureText(spText).width;
      ctx.shadowBlur = 0;
      const spRule = ctx.createLinearGradient(padX, 0, padX + spW + 24 * u, 0);
      spRule.addColorStop(0, spCol);
      spRule.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = spRule;
      ctx.fillRect(padX, topY + spFont + 8 * u, spW + 24 * u, 2 * u);

      const legY = topY + spFont + 24 * u;
      const legF = Math.max(12.5, Math.round(14.5 * u));
      ctx.font = `600 ${legF}px ${FONT}`;
      ctx.textBaseline = 'middle';
      const legs = [
        { col: PAL.crest, txt: '波峰' },
        { col: PAL.trough, txt: '波谷' },
        { col: PAL.gold, txt: '包络面' },
      ];
      let lx = padX;
      for (const lg of legs) {
        ctx.fillStyle = lg.col;
        ctx.beginPath(); ctx.arc(lx + 4.5 * u, legY, 4.5 * u, 0, TWO_PI); ctx.fill();
        ctx.fillStyle = '#CFD9E8';
        ctx.fillText(lg.txt, lx + 14 * u, legY + 0.5);
        lx += ctx.measureText(lg.txt).width + 28 * u;
      }
      ctx.restore();

      // 3) 顶部居中电影级无框超大主标题 + 关键词高亮核心物理结论（宽敞呼吸间距）
      const titlePopY = (1 - (hud.titleIn ?? 1)) * 14 * u;
      const kickerY = topY + 2 * u + titlePopY * 0.35;
      const heroSize = Math.max(28, Math.round(48 * u));
      const heroY = topY + 54 * u + titlePopY;
      const divY = heroY + heroSize * 0.52 + 10 * u;
      const subY = divY + 23 * u;

      ctx.save();
      // 3a) 章节轻标
      const kF = Math.max(11.5, Math.round(14 * u));
      ctx.font = `700 ${kF}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(247,210,94,0.82)';
      ctx.fillText(hud.kicker, vw * 0.5, kickerY);

      // 3b) 50px 得意黑金属渐变主标题（无框，高对比大气！）
      const maxTitleW = Math.max(280, vw - 520 * u);
      ctx.font = `700 ${heroSize}px ${DISPLAY}`;
      ctx.shadowColor = 'rgba(4,7,14,0.95)';
      ctx.shadowBlur = 22 * u;
      ctx.shadowOffsetY = 4 * u;
      ctx.fillStyle = makeDisplayGradient(ctx, heroY - heroSize * 0.5, heroY + heroSize * 0.5, hud.titleTone);
      ctx.fillText(hud.mainTitle, vw * 0.5, heroY, maxTitleW);
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // 3c) 中心金钻渐变装饰细线
      const lineHalf = Math.min(180 * u, vw * 0.16);
      const dg = ctx.createLinearGradient(vw * 0.5 - lineHalf, 0, vw * 0.5 + lineHalf, 0);
      dg.addColorStop(0, 'rgba(247,210,94,0)');
      dg.addColorStop(0.5, 'rgba(247,210,94,0.88)');
      dg.addColorStop(1, 'rgba(247,210,94,0)');
      ctx.fillStyle = dg;
      ctx.fillRect(vw * 0.5 - lineHalf, divY - 0.8 * u, lineHalf * 2, 1.6 * u);
      ctx.fillStyle = PAL.gold;
      ctx.beginPath();
      ctx.moveTo(vw * 0.5, divY - 4 * u);
      ctx.lineTo(vw * 0.5 + 4.5 * u, divY);
      ctx.lineTo(vw * 0.5, divY + 4 * u);
      ctx.lineTo(vw * 0.5 - 4.5 * u, divY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 3d) 23px 关键词彩色高亮物理核心句
      const subF = Math.max(15, Math.round(22.5 * u));
      drawRichCenteredLine(ctx, hud.subSegs, vw * 0.5, subY, subF, vw - 120 * u);

      // 4) 底部响应式精密工程仪表底座（纯物理读数，零英文开发词！）
      const baseW = Math.min(vw - padX * 2, 1300 * u);
      const baseX = (vw - baseW) * 0.5;
      const cellH = 54 * u;
      const cellY = vh - cellH - 16 * u;

      const cells = [
        { id: '1', name: '波源传波', sub: '撞醒波面质点', col: PAL.crest },
        { id: '2', name: '单子波源', sub: '发圆波 r=vΔt', col: PAL.gold },
        { id: '3', name: '稀疏 6 点', sub: '外沿凹凸花边', col: PAL.iceBlue },
        { id: '4', name: '加密抚平', sub: '峰+谷相消抚平', col: PAL.trough },
        { id: '5', name: '包络波面', sub: '峰+峰外切加强', col: PAL.gold },
        { id: '6', name: '链式推进', sub: '3D 一浪推一浪', col: PAL.orangeRed },
      ];
      const gap = Math.max(6, Math.round(9 * u));
      const cellW = (baseW - gap * (cells.length - 1)) / cells.length;
      const cNameF = Math.max(12.5, Math.round(16.5 * u));
      const cSubF = Math.max(10.5, Math.round(12.5 * u));

      cells.forEach((c, idx) => {
        const cx0 = baseX + idx * (cellW + gap);
        const isCur = idx === hud.mechIdx;
        const passed = idx < hud.mechIdx;
        squirclePath(ctx, cx0, cellY, cellW, cellH, 8 * u);
        ctx.fillStyle = isCur ? PAL.panelHot : PAL.panelBg;
        ctx.fill();
        ctx.lineWidth = isCur ? 1.6 : 1.0;
        ctx.strokeStyle = isCur ? c.col : 'rgba(156,170,190,0.20)';
        ctx.stroke();

        ctx.fillStyle = (isCur || passed) ? c.col : PAL.metalDim;
        ctx.beginPath(); ctx.arc(cx0 + 13 * u, cellY + 17 * u, 3.6 * u, 0, TWO_PI); ctx.fill();

        ctx.font = `700 ${cNameF}px ${DISPLAY}`;
        ctx.fillStyle = (isCur || passed) ? PAL.textMain : PAL.textSub;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${c.id} ${c.name}`, cx0 + 23 * u, cellY + 17 * u, cellW - 28 * u);

        ctx.font = `600 ${cSubF}px ${FONT}`;
        ctx.fillStyle = isCur ? c.col : PAL.textSub;
        ctx.fillText(c.sub, cx0 + 11 * u, cellY + 37 * u, cellW - 18 * u);

        const barY = cellY + cellH - 4.5 * u;
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(cx0 + 10 * u, barY, cellW - 20 * u, 2.2 * u);
        if (passed || isCur) {
          const fw = passed
            ? (cellW - 20 * u)
            : (cellW - 20 * u) * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 5.2)));
          ctx.fillStyle = c.col;
          ctx.fillRect(cx0 + 10 * u, barY, fw, 2.2 * u);
        }
      });

      // 左下：暗玻衬底 + 物理读数 + 蓝→红橙节拍频谱条 + 阶段标牌
      const deckBot = cellY - 11 * u;
      const pbH = 28 * u;
      const pbY = deckBot - pbH;
      const barBaseY = pbY - 9 * u;
      const barMaxW = Math.min(baseW - 165 * u, 500 * u);

      const scrimX = baseX - 12 * u;
      const scrimY = barBaseY - 56 * u;
      const scrimW = barMaxW + 24 * u;
      const scrimH = deckBot - scrimY + 8 * u;
      squirclePath(ctx, scrimX, scrimY, scrimW, scrimH, 10 * u);
      ctx.fillStyle = 'rgba(7,10,17,0.74)';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(156,170,190,0.16)';
      ctx.stroke();

      const pbFont = Math.max(12, Math.round(14.5 * u));
      ctx.font = `700 ${pbFont}px ${FONT}`;
      const pbW = ctx.measureText(hud.phaseBadge).width + 24 * u;
      squirclePath(ctx, baseX, pbY, pbW, pbH, 7 * u);
      ctx.fillStyle = PAL.panelBg;
      ctx.fill();
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = hud.phaseTone === 'orange' ? PAL.orangeRed : hud.phaseTone === 'gold' ? PAL.gold : PAL.borderSub;
      ctx.stroke();
      ctx.fillStyle = hud.phaseTone === 'orange' ? PAL.orangeRed : hud.phaseTone === 'gold' ? PAL.gold : PAL.textMain;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(hud.phaseBadge, baseX + pbW * 0.5, pbY + pbH * 0.5 + 0.5);

      const nBars = Math.max(18, Math.min(34, Math.floor(barMaxW / (14 * u))));
      const barStep = barMaxW / nBars;
      const barW = Math.max(4.5, barStep * 0.56);
      for (let i = 0; i < nBars; i++) {
        const frac = i / Math.max(1, nBars - 1);
        const wave = 0.5 + 0.5 * Math.sin(t * 9.2 + i * 0.58);
        const energy = clamp((a.low * (1 - frac * 0.48) + a.mid * 0.55 + a.high * frac * 0.65) * (0.38 + 0.62 * wave) + a.kick * 0.45, 0.08, 1);
        const bh = (5 + energy * 24) * u;
        ctx.fillStyle = (hud.redlineMode && frac > 0.68) ? PAL.orangeRed : '#4A9BE8';
        squirclePath(ctx, baseX + i * barStep, barBaseY - bh, barW, bh, 2.5 * u);
        ctx.fill();
      }

      const freqF = Math.max(12.5, Math.round(15.5 * u));
      ctx.font = `600 ${freqF}px ${MONO}`;
      ctx.fillStyle = PAL.textMain;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(hud.freqText, baseX, barBaseY - 34 * u, barMaxW);

      // 右下：精密模拟指针表盘（全中文物理单位，零英文开发词！）
      const gr = Math.max(36, 52 * u);
      const gx = baseX + baseW - gr - 10 * u;
      const gy = deckBot - gr - 2 * u;

      ctx.fillStyle = 'rgba(9,13,20,0.90)';
      ctx.beginPath(); ctx.arc(gx, gy, gr, 0, TWO_PI); ctx.fill();
      ctx.strokeStyle = 'rgba(165,180,200,0.40)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      const aMin = Math.PI * 0.78, aMax = Math.PI * 2.22;
      for (let k = 0; k <= 10; k++) {
        const ang = lerp(aMin, aMax, k / 10);
        ctx.strokeStyle = k >= 8 ? PAL.orangeRed : PAL.metal;
        ctx.lineWidth = (k % 2 === 0 ? 2.1 : 1.1) * u;
        ctx.beginPath();
        ctx.moveTo(gx + (gr - 10 * u) * Math.cos(ang), gy + (gr - 10 * u) * Math.sin(ang));
        ctx.lineTo(gx + (gr - 3 * u) * Math.cos(ang), gy + (gr - 3 * u) * Math.sin(ang));
        ctx.stroke();
      }
      const needleAng = lerp(aMin, aMax, clamp(hud.gaugeNorm, 0, 1));
      ctx.strokeStyle = hud.gaugeNorm > 0.78 ? PAL.orangeRed : PAL.gold;
      ctx.lineWidth = Math.max(2.0, 2.5 * u);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + (gr - 13 * u) * Math.cos(needleAng), gy + (gr - 13 * u) * Math.sin(needleAng));
      ctx.stroke();
      ctx.fillStyle = PAL.metal;
      ctx.beginPath(); ctx.arc(gx, gy, 3.8 * u, 0, TWO_PI); ctx.fill();

      ctx.font = `700 ${Math.max(13, Math.round(17.5 * u))}px ${DISPLAY}`;
      ctx.fillStyle = PAL.textMain;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(hud.gaugeNum, gx, gy + 17 * u);
      ctx.font = `600 ${Math.max(10, Math.round(11.5 * u))}px ${FONT}`;
      ctx.fillStyle = PAL.textSub;
      ctx.fillText(hud.gaugeUnit, gx, gy + 33 * u);

      ctx.restore();
    }

    // ── B. 结尾庄重「惠更斯原理」大字总纲谢幕（纯面向学生，零“回归课件”等系统提示！） ──
    if (hud.finaleAlpha > 0.008) {
      ctx.save();
      ctx.globalAlpha = hud.finaleAlpha;
      const cx = vw * 0.5;
      const topCenterY = vh * 0.175;
      const bigSize = Math.max(42, Math.round(74 * u));

      // 轻盈英文物理副标（宽敞留白，绝不压大字顶缘）
      ctx.font = `600 ${Math.max(12, Math.round(15 * u))}px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(247,210,94,0.82)';
      ctx.fillText('H U Y G E N S    P R I N C I P L E', cx, topCenterY - bigSize * 0.90);

      // 74px 得意黑金属鎏金大字「惠 更 斯 原 理」
      ctx.font = `700 ${bigSize}px ${DISPLAY}`;
      ctx.shadowColor = 'rgba(4,7,14,0.95)';
      ctx.shadowBlur = 28 * u;
      ctx.shadowOffsetY = 5 * u;
      ctx.fillStyle = makeDisplayGradient(ctx, topCenterY - bigSize * 0.5, topCenterY + bigSize * 0.5, 'gold');
      ctx.fillText('惠 更 斯 原 理', cx, topCenterY);
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // 居中金色菱钻细线
      const rY = topCenterY + bigSize * 0.56;
      const rHalf = Math.min(260 * u, vw * 0.28);
      const rg = ctx.createLinearGradient(cx - rHalf, 0, cx + rHalf, 0);
      rg.addColorStop(0, 'rgba(247,210,94,0)');
      rg.addColorStop(0.5, 'rgba(247,210,94,0.92)');
      rg.addColorStop(1, 'rgba(247,210,94,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(cx - rHalf, rY - 1 * u, rHalf * 2, 2 * u);
      ctx.fillStyle = PAL.gold;
      ctx.beginPath();
      ctx.moveTo(cx, rY - 5 * u);
      ctx.lineTo(cx + 5.5 * u, rY);
      ctx.lineTo(cx, rY + 5 * u);
      ctx.lineTo(cx - 5.5 * u, rY);
      ctx.closePath();
      ctx.fill();

      // 底部庄重两句总纲（避开屏幕正中正在平滑就位的双圆，落在下半空域 y = 84% vh！）
      const lawSize = Math.max(20, Math.round(31 * u));
      drawRichCenteredLine(
        ctx,
        [
          ['波面', 'main'],
          ['每一点', 'gold'],
          ['都是新子波源   ·   子波的', 'main'],
          ['公共包络面', 'gold'],
          ['即下一时刻', 'main'],
          ['新波面', 'crest'],
        ],
        cx,
        vh * 0.84,
        lawSize,
        vw - 96 * u
      );
      ctx.restore();
    }
  }

  // ── 生命周期控制 ────────────────────────────────────────────────────────────
  function showLayers(visible) {
    const disp = visible ? 'block' : 'none';
    if (glCanvas) glCanvas.style.display = disp;
    if (hudCanvas) hudCanvas.style.display = disp;
    if (exitBtn) exitBtn.style.display = visible && !externalClock ? 'block' : 'none';
  }

  function stopImmediate() {
    if (!active && !abortAnim) return;
    active = false;
    paused = false;
    externalClock = false;
    abortAnim = null;
    currentT = 0;

    if (audioEl) {
      try { audioEl.pause(); audioEl.currentTime = 0; } catch {}
    }
    showLayers(false);
    if (hudCtx && hudCanvas) {
      hudCtx.setTransform(1, 0, 0, 1, 0, 0);
      hudCtx.clearRect(0, 0, hudCanvas.width, hudCanvas.height);
    }
    restoreDomChrome();
    if (savedSnap) {
      restoreState(savedSnap);
      savedSnap = null;
    }
    if (glEngine) {
      glEngine.dispose();
      glEngine = null;
      lastVw = 0; lastVh = 0; lastDpr = 0;
    }
    if (glCanvas) {
      glCanvas.remove();
      glCanvas = null;
    }
  }

  function requestSmoothExit() {
    if (!active || abortAnim) return;
    paused = false;
    abortAnim = { p: 0, dur: 0.42 };
    if (exitBtn) exitBtn.style.pointerEvents = 'none';
  }

  function togglePause() {
    if (!active || abortAnim || externalClock) return false;
    paused = !paused;
    lastNow = performance.now();
    if (audioEl) {
      if (paused) {
        try { audioEl.pause(); } catch {}
      } else {
        try {
          if (Number.isFinite(currentT)) audioEl.currentTime = currentT;
          audioEl.play().catch(() => {});
        } catch {}
      }
    }
    return paused;
  }

  async function start({ external = false } = {}) {
    if (active) return;
    try {
      await ensureAssetsLoaded();
    } catch (err) {
      console.error('[HuygensDirector] failed to load assets:', err);
      return;
    }
    savedSnap = snapshotState();
    ensureLayers();
    collectDomChrome();
    syncViewport();

    active = true;
    paused = false;
    externalClock = Boolean(external);
    abortAnim = null;
    currentT = 0;
    lastNow = performance.now();
    showLayers(true);

    if (!externalClock && audioEl) {
      try {
        audioEl.currentTime = 0;
        audioEl.volume = 1;
        await audioEl.play();
      } catch (err) {
        console.warn('[HuygensDirector] audio autoplay blocked, running on visual clock:', err);
      }
    }
  }

  function tick(dt) {
    if (!active || !audioData) return;
    const now = performance.now();
    const realDt = Math.min(0.1, Math.max(0, dt || ((now - lastNow) / 1000)));
    lastNow = now;

    if (abortAnim) {
      abortAnim.p += realDt / abortAnim.dur;
      if (audioEl && !audioEl.paused) {
        audioEl.volume = clamp(1 - abortAnim.p, 0, 1);
      }
      if (abortAnim.p >= 1) {
        stopImmediate();
      }
      return;
    }

    if (paused) return;

    if (!externalClock) {
      if (audioEl && !audioEl.paused && Number.isFinite(audioEl.currentTime)) {
        currentT = audioEl.currentTime;
      } else {
        currentT += realDt;
      }
      if (currentT >= audioData.duration) {
        stopImmediate();
      }
    }
  }

  function getFrameState() {
    if (!active || !audioData) return null;
    const { vw, vh } = syncViewport();
    const st = computeState(currentT, vw, vh);
    applyDomChoreography(st.nativeUiAlpha);
    if (exitBtn && !externalClock && !abortAnim) {
      exitBtn.style.opacity = (0.78 * st.deckAlpha).toFixed(3);
      exitBtn.style.pointerEvents = st.deckAlpha > 0.2 ? 'auto' : 'none';
    }
    return st;
  }

  function renderOverlay(stArg) {
    if (!active || !audioData) return;
    const { vw, vh } = syncViewport();
    const st = stArg || computeState(currentT, vw, vh);
    renderWebGL(st);
    renderHud(st);
  }

  async function seekTo(t) {
    if (!active) {
      await start({ external: true });
    }
    externalClock = true;
    if (exitBtn) exitBtn.style.display = 'none';
    if (audioEl && !audioEl.paused) {
      try { audioEl.pause(); } catch {}
    }
    const dur = audioData ? audioData.duration : 43.43;
    currentT = clamp(t, 0, dur);
    const st = getFrameState();
    renderOverlay(st);
    return st;
  }

  function mount(api) {
    hostApi = api;
    window.__huygensDirector = {
      start: () => start({ external: false }),
      stop: stopImmediate,
      requestSmoothExit,
      togglePause,
      isPaused: () => paused,
      seekTo,
      getState: () => (active && audioData ? computeState(currentT, window.innerWidth, window.innerHeight) : null),
      getDuration: () => (audioData ? audioData.duration : 43.43),
      getAudioData: () => audioData,
      isActive: () => active,
    };
  }

  return {
    mount,
    start: () => start({ external: false }),
    stop: stopImmediate,
    requestSmoothExit,
    togglePause,
    tick,
    getFrameState,
    renderOverlay,
    get active() { return active; },
    get paused() { return paused; },
    get notesAlpha() {
      if (!active || !audioData) return 1;
      const vw = Math.max(320, window.innerWidth || 1920);
      const vh = Math.max(240, window.innerHeight || 1080);
      return computeState(currentT, vw, vh).nativeUiAlpha;
    },
  };
}
