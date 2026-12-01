// 惠更斯原理 · WebGL2 电影级实时演出导演引擎（Live Motion Director v5）
// 融合工艺：
//   - pdoom-video：线性 HDR 渲染、5 级 Jimenez Bloom、暖红胶片 Halation、卡点 CA/震动、
//     outExpo 强缓动卡拍镜头、3D 立体波面与光学等高光网、确定性物理点火火花。
//   - 《概念级八转子星型发动机》：精密拉丝钛金属仪器环/导轨、清晰倍速阶梯（1/256 → 1/64 → ×32 → 实时）、
//     高对比工程仪表 HUD（顶部双层金框铭牌、CAD 追踪引线、蓝→红橙频谱、指针转速表、6 格因果监控条）。
//   - 原课件血脉与全分辨率通吃：启动/收尾像素级精准对接 board.js 左右双圆 (432,540)/(1048,540)，
//     全程全视口无白边铺满，响应式安全区自动适配 16:9 / 16:10 / 4:3 / 21:9 / 4K Retina。

import { squirclePath } from '../../player/squircle.js';
import { HuygensWebGL } from './lec13_huygens_webgl.js';

const TWO_PI = Math.PI * 2;
const FONT = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';
const MONO = '"SF Mono","JetBrains Mono","Menlo",ui-monospace,monospace';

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

// HUD 色板（克制工业暗室 + 原课件红峰蓝谷暖金语义）
const PAL = {
  panelBg: 'rgba(10,14,22,0.86)',
  panelSoft: 'rgba(13,18,28,0.78)',
  panelHot: 'rgba(18,26,40,0.92)',
  crest: '#E84D4A',
  trough: '#428BFF',
  gold: '#F5CF58',
  orangeRed: '#EE623B',
  iceBlue: '#62B4FA',
  metal: '#CFD7E3',
  metalDim: '#596577',
  borderSub: 'rgba(156,170,190,0.30)',
  textMain: '#F4F7FC',
  textSub: '#9BA8BA',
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
const easeOutQuint = u => 1 - Math.pow(1 - clamp(u), 5);
const easeInOutCubic = u => {
  const x = clamp(u);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const easeInOutQuart = u => {
  const x = clamp(u);
  return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
};
const pulse = (t, t0, decay = 0.14) => (t >= t0 ? Math.exp(-(t - t0) / Math.max(1e-3, decay)) : 0);
const noise1 = (x, seed = 1) => {
  const s = Math.sin(x * 1.73 + seed * 31.7) * 0.6 + Math.sin(x * 3.17 - seed * 17.3) * 0.4;
  return s;
};

// 二进制嵌套圆环子波源序（前 6 颗 = 原课件 6 颗，后续 6→12→24→48 在间隙无缝插入，原 6 颗永不跳位！）
function buildDyadicCircleSources() {
  const pts = [];
  // 0..5: 0°, 60°, 120°, 180°, 240°, 300°
  for (let i = 0; i < 6; i++) pts.push((i * TWO_PI) / 6);
  // 6..11: 中点 30°, 90°...
  for (let i = 0; i < 6; i++) pts.push(((i + 0.5) * TWO_PI) / 6);
  // 12..23: 四分点 15°, 45°...
  for (let i = 0; i < 12; i++) pts.push(((i + 0.5) * TWO_PI) / 12);
  // 24..47: 八分点 7.5°, 22.5°...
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
  for (let i = 0; i < 6; i++) fracs.push(i / 5);            // 0..5 (6 颗)
  for (let i = 0; i < 5; i++) fracs.push((i + 0.5) / 5);    // 6..10 (11 颗)
  for (let i = 0; i < 10; i++) fracs.push((i + 0.5) / 10);  // 11..20 (21 颗)
  for (let i = 0; i < 20; i++) fracs.push((i + 0.5) / 20);  // 21..40 (41 颗)
  return fracs.map(f => ({
    x: ORIG.PLANE_X0,
    y: lerp(ORIG.PLANE_Y_HALF, -ORIG.PLANE_Y_HALF, f), // 0 在最上，2 在中上部（方便特写）
    nx: 1,
    ny: 0,
    frac: f,
  }));
}

const CIRCLE_SOURCES = buildDyadicCircleSources();
const PLANE_SOURCES = buildDyadicPlaneSources();

// 与 GLSL 完全一致的脉冲子波（供精确归一化与 3D 网格计算）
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

// ── 导演主工厂函数 ────────────────────────────────────────────────────────────
export function createHuygensDirector({ getHostApi, snapshotState, restoreState }) {
  let hostApi = null;
  let audioData = null;
  let audioEl = null;
  let audioLoading = null;

  let active = false;
  let externalClock = false;
  let currentT = 0;
  let lastNow = 0;
  let savedSnap = null;
  let abortAnim = null;

  // 双分层全视口画布：底层 WebGL2 HDR 光学暗室 + 顶层绝对锐利 2D 工程 HUD
  let glCanvas = null;
  let hudCanvas = null;
  let hudCtx = null;
  let glEngine = null;
  let exitBtn = null;
  let domFadedEls = [];

  // 缓存当前视口参数
  let lastVw = 0, lastVh = 0, lastDpr = 0;

  async function ensureAssetsLoaded() {
    if (audioData) return audioData;
    if (!audioLoading) {
      const base = new URL('.', import.meta.url);
      const jsonUrl = new URL('./data/huygens_audio.json', base).href;
      const mp3Url = new URL('./media/huygens_bgm.mp3', base).href;
      audioLoading = fetch(jsonUrl)
        .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
        .then(j => {
          audioData = new HuygensAudioData(j);
          audioEl = new Audio(mp3Url);
          audioEl.preload = 'auto';
          audioEl.crossOrigin = 'anonymous';
          return audioData;
        })
        .catch(err => {
          audioLoading = null;
          throw err;
        });
    }
    return audioLoading;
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
      exitBtn.textContent = '✕ 返回课件';
      // 精准避开右上角 desktop_controls「退出程序」按钮 (right:16px, top:16px)
      exitBtn.style.cssText = [
        'position:fixed;right:146px;top:20px;z-index:65;display:none;',
        'padding:9px 18px;border-radius:999px;border:1.5px solid rgba(245,207,88,0.55);',
        'background:rgba(10,14,22,0.84);color:#F4F7FC;font:700 14px ' + FONT + ';',
        'cursor:pointer;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);',
        'box-shadow:0 4px 16px rgba(0,0,0,0.38);transition:opacity 0.15s ease;',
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

  // ── 完整 43.43s 导演时间线与相机/物理编排（纯函数 f(t)，seekTo 100% 确定） ──
  function computeState(t, vw, vh) {
    const dur = audioData ? audioData.duration : 43.43;
    const a = audioData ? audioData.sample(t) : { rms: 0, loudness: 0, low: 0, mid: 0, high: 0, kick: 0, snare: 0, beat: 0, downbeat: 0, beatPhase: 0 };

    // 1) 原课件 board.js 比例 & 全分辨率响应式安全区基准比例
    const boardScale = Math.min(vw / 1920, vh / 1080);
    const uiScale = clamp(Math.min(vw / 1920, vh / 1080), 0.56, 1.35);
    const topPad = 122 * uiScale;
    const botPad = 192 * uiScale;
    const safeW = Math.max(240, vw - 84 * uiScale);
    const safeH = Math.max(220, vh - topPad - botPad);
    // 让直径 ~580 世界单位的核心波场在 16:9 / 16:10 / 4:3 / 21:9 下都恰到好处地居中顶满安全区！
    const heroScale = Math.min(safeW / 980, safeH / 610);

    // 2) 关键音频卡点（来自 huygens_audio.json）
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

    // 3) 暗室转场与原课件衔接透明曲线（前 0.72s 锁定双圆原位丝滑进暗室，彻底杜绝重影！）
    const introIn = smoothstep(0.0, 0.70, t);
    const outroOut = 1 - smoothstep(39.4, 42.95, t);
    const darkroomAlpha = introIn * outroOut;
    const nativeUiAlpha = Math.max(1 - smoothstep(0.0, 0.56, t), smoothstep(39.9, 43.05, t));
    const hudAlpha = smoothstep(0.75, 1.25, t) * (1 - smoothstep(38.9, 40.3, t));
    const skipNativeCanvas = darkroomAlpha >= 0.995;

    // 如果处于中止平滑退出动画
    let exitMul = 1;
    if (abortAnim) {
      exitMul = 1 - easeOutCubic(abortAnim.p);
    }

    const effDark = darkroomAlpha * exitMul;
    const effHud = hudAlpha * exitMul;
    const effNative = lerp(1, nativeUiAlpha, exitMul);

    // 4) 相机默认参数（永不停顿：持续推轨/偏航/呼吸 + 卡拍 outExpo 强切换 + 重拍 FOV 冲击）
    let targetX = 0, targetY = 0, targetZ = 0;
    let pxPerUnit = heroScale;
    let pitchDeg = 0, yawDeg = 0, rollRad = 0;
    let fov = 34;

    // 5) 物理状态默认值
    let mode = 0;                 // 0=圆波, 1=平面波
    let primaryFront = 0, primaryAmp = 0;
    let subFront = 0, subAmp = 0;
    let srcFloat = 6;             // 当前激活子波源数量（连续值）
    let singleFocus = 0;          // 0=全部子波源, 1=仅聚焦单颗（微距教学）
    let singleIdx = 0;            // 被聚焦单子波源索引
    let chainMix = 0, chainPhase = 0, chainStart = ORIG.R1, chainFront = 900;
    let envGlow = 0, envLockProg = 0;
    let height3D = 0;
    let ringAlpha = 0, hubAlpha = 0, railAlpha = 0;
    let ringWake = 0, railWake = 0;
    let dockMix = 0;
    let gridAlpha = 1.0;
    let causticBoost = 0;
    let cancelScan = 0;
    let raysProg = 0;
    let wireframeAlpha = 0;
    let tensionProg = 0;

    // HUD 文案与仪表默认态
    let speedLabel = '▶ 实时 1.0×';
    let speedTone = 'blue';
    let mainTitle = '第一遍 · 圆形水波';
    let subTitle = '波源 O 发出水波，先撞醒第 1 圈质点';
    let freqText = '子波源：6 颗  ·  波速 v 恒定';
    let phaseBadge = '01 波源发波 · 撞醒第 1 圈';
    let phaseTone = 'blue';
    let gaugeNorm = 0.22;
    let gaugeNum = '1.0×';
    let gaugeUnit = 'TIME';
    let redlineMode = false;
    let mechIdx = 0;
    let callouts = [];

    // ── 各幕精准编排 ──────────────────────────────────────────────────────────
    if (t < T_SINGLE) {
      // 【1.1 0.00–2.602s】0.00–0.70s 像素级锁死原课件双圆无痕进入暗室 → 0.72–1.55s 丝滑推进聚焦左圆 → 中心 O 发波撞醒第 1 圈
      const dockU = easeInOutCubic(remap(t, 0.72, 1.62));
      dockMix = 1 - smoothstep(0.72, 1.45, t);
      // 0..0.72s 严格看 (+528, 0) & pxPerUnit=boardScale，与原课件双圆 0 像素重影重合！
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

      // 撞醒后 6 颗质点立刻开始萌发微小圆子波，无缝引出下一幕微距！
      if (t >= T_WAKE - 0.04) {
        const wakeU = remap(t, T_WAKE - 0.04, T_SINGLE);
        subFront = lerp(6, 28 + 0.25 * ORIG.LAM, easeOutCubic(wakeU));
        subAmp = smoothstep(T_WAKE - 0.04, T_WAKE + 0.20, t);
        srcFloat = 6;
      }

      speedLabel = t < T_WAKE ? '▶ 正常 1.0×' : '⚡ 撞醒第 1 圈';
      speedTone = t < T_WAKE ? 'blue' : 'gold';
      mainTitle = '第一遍 · 圆形水波';
      subTitle = t < T_WAKE
        ? '波源 O 向外传波，即将撞醒第 1 圈质点'
        : '波前抵达第 1 圈：每颗被撞醒的质点立刻成为新波源';
      freqText = t < T_WAKE ? '中心波源 O 脉动 · 传波半径 r → R₁' : '第 1 圈 6 颗质点全部被撞醒 · 点火发子波';
      phaseBadge = '01 圆形波 · 撞醒第 1 圈';
      phaseTone = t < T_WAKE ? 'blue' : 'gold';
      gaugeNorm = lerp(0.18, 0.42, waveU);
      gaugeNum = t < T_WAKE ? '1.0×' : 'HIT!';
      gaugeUnit = 'WAKE';
      mechIdx = 0;

      if (t > 1.25) {
        callouts.push({
          wx: 0, wy: 0, wz: 12,
          dx: -160, dy: -120,
          label: '中心波源 O',
          sub: t < T_WAKE ? '发出主波脉冲' : '能量传抵第 1 圈',
          tone: 'gold',
          alpha: smoothstep(1.25, 1.65, t),
        });
      }
      if (t > T_WAKE - 0.15) {
        callouts.push({
          wx: ORIG.R1, wy: 0, wz: 10,
          dx: 120, dy: -92,
          label: '1 号质点被撞醒',
          sub: '立刻向外发射子波',
          tone: 'crest',
          alpha: smoothstep(T_WAKE - 0.15, T_WAKE + 0.18, t),
        });
      }
    } else if (t < T_SPARSE) {
      // 【1.2 2.602–5.936s】outExpo 急推微距 + 1/256 超慢放：锁死 1 号质点发射圆形子波 r = vΔt
      const lt = t - T_SINGLE;
      const span = T_SPARSE - T_SINGLE;
      const p = clamp(lt / span);
      const snap = easeOutExpo(remap(lt, 0, 0.52));

      // 镜头急推聚焦 1 号质点 (136, 0) 及其向右扩张的子波圆 (136 → 252)
      const driftX = lerp(152, 186, p);
      targetX = lerp(0, driftX, snap);
      targetY = lerp(-10, 6 * Math.sin(p * Math.PI), snap);
      pxPerUnit = heroScale * lerp(1.18, lerp(2.05, 2.38, p), snap);
      pitchDeg = lerp(7.5, lerp(4.0, 14.0, p), snap);
      yawDeg = lerp(-4.5, lerp(2.0, -8.0, p), snap);
      rollRad = lerp(0, -0.028 * Math.sin(p * Math.PI), snap);

      ringAlpha = 0.92;
      hubAlpha = 0.65;
      ringWake = 0.95;

      const rSub = lerp(24, ORIG.SUB_MAX, easeOutCubic(p));
      subFront = rSub + 0.25 * ORIG.LAM;
      subAmp = 1.0;
      srcFloat = 6;
      singleFocus = smoothstep(0.0, 0.26, lt) * (1 - smoothstep(span - 0.35, span, lt));
      singleIdx = 0;

      speedLabel = '‖ 超慢放 1/256';
      speedTone = 'blue';
      mainTitle = '单子波源 · 发出圆波 r = vΔt';
      subTitle = '聚焦 1 号质点：被撞醒的每一点都独自向外发圆形子波';
      const rMm = (rSub * 0.53).toFixed(1);
      freqText = `1 号子波半径 r = vΔt = ${rMm} mm  ·  单点特写`;
      phaseBadge = '02 微距慢放 · 单点发圆子波';
      phaseTone = 'gold';
      gaugeNorm = 0.08 + 0.14 * p;
      gaugeNum = '1/256';
      gaugeUnit = 'SLOW';
      mechIdx = 1;

      callouts.push({
        wx: ORIG.R1, wy: 0, wz: 12,
        dx: -135, dy: -118,
        label: '1 号质点（子波源）',
        sub: '被撞醒后独立发圆波',
        tone: 'gold',
        alpha: smoothstep(0.20, 0.55, lt),
      });
      callouts.push({
        wx: ORIG.R1 + rSub * 0.72, wy: rSub * 0.69, wz: 8,
        dx: 112, dy: -96,
        label: `r = vΔt ≈ ${rMm} mm`,
        sub: '红波峰在前 · 蓝波谷在后',
        tone: 'crest',
        alpha: smoothstep(0.55, 0.95, lt),
      });
    } else if (t < T_DROP) {
      // 【1.3 5.936–7.62s】outExpo 拉全景看稀疏 6 点凹凸花边 + 6.99–7.35s 音频静音屏息蓄力！
      const lt = t - T_SPARSE;
      const pull = easeOutExpo(remap(lt, 0, 0.55));
      const inSilence = t >= T_SIL0 && t <= T_SIL1 + 0.18;
      const silU = remap(t, T_SIL0, T_DROP);

      targetX = lerp(186, 0, pull);
      targetY = 0;
      const zoomBase = lerp(2.38, 1.05, pull);
      const silCreep = 1.0 + 0.11 * smoothstep(T_SIL0, T_DROP, t);
      pxPerUnit = heroScale * zoomBase * silCreep;
      pitchDeg = lerp(14, 18 + 4 * silU, pull);
      yawDeg = lerp(-8, 6 * smoothstep(0, 1.6, lt), pull);

      ringAlpha = 1.0;
      hubAlpha = 0.85;
      ringWake = 0.9;
      singleFocus = 0;
      srcFloat = 6;
      // 静音段冻结在 116px 清晰展示 6 瓣凹凸花边！
      const rSub = lerp(96, ORIG.SUB_MAX, smoothstep(0, 0.85, lt));
      subFront = rSub + 0.25 * ORIG.LAM;
      subAmp = 1.0;
      tensionProg = smoothstep(T_SIL0 - 0.08, T_DROP, t);

      speedLabel = inSilence ? '‖ 悬念定格 · 准备加密' : '‖ 慢放 1/64';
      speedTone = inSilence ? 'gold' : 'blue';
      mainTitle = inSilence ? '如果波面上密布无数质点？' : '稀疏 6 点 · 外沿凹凸花边';
      subTitle = inSilence
        ? '6 个点还凹凸不平 —— 马上实时加密子波源！'
        : '只有 6 颗子波源时，外沿呈 6 瓣凹凸花边、内部波纹交错杂乱';
      freqText = inSilence ? '稀疏 6 点定格观测  ·  即将触发密集叠加' : '子波源：6 颗（稀疏） ·  外沿不平滑、内部杂乱';
      phaseBadge = inSilence ? '03 悬念蓄力 · 加密倒计时' : '03 稀疏 6 点 · 凹凸不平';
      phaseTone = inSilence ? 'orange' : 'blue';
      gaugeNorm = inSilence ? 0.35 + 0.35 * silU : 0.24;
      gaugeNum = inSilence ? 'HOLD' : '6 PTS';
      gaugeUnit = inSilence ? 'READY' : 'SPARSE';
      mechIdx = 2;

      callouts.push({
        wx: (ORIG.R1 + rSub) * Math.cos(Math.PI / 6),
        wy: (ORIG.R1 + rSub) * Math.sin(Math.PI / 6),
        wz: 6,
        dx: 135, dy: -96,
        label: '外沿呈 6 瓣凹凸花边',
        sub: '子波源太少，连不成光滑圆',
        tone: 'crest',
        alpha: smoothstep(0.18, 0.42, lt),
      });
      callouts.push({
        wx: -ORIG.R1 * 0.45,
        wy: -ORIG.R1 * 0.42,
        wz: 6,
        dx: -175, dy: 112,
        label: '内部交错波纹杂乱',
        sub: '红峰与蓝谷尚未完全抵消',
        tone: 'trough',
        alpha: smoothstep(0.26, 0.50, lt),
      });
    } else if (t < T_ENV_C) {
      // 【1.4 7.62–12.12s】DROP 爆发！GPU 实时加密 6 → 12 → 24 → 48，亲眼看内部真物理相消抚平！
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

      // 卡拍阶梯+丝滑加密：6 → 12 → 24 → 48（GPU 真实物理叠加抚平内部！）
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
      speedLabel = p < 0.5 ? '▶ 实时加密 ×16' : '▶ 密集相消 ×48';
      speedTone = 'gold';
      mainTitle = '密集质点 · 内部峰谷相消抚平';
      subTitle = '子波源不断加密：内部红峰+蓝谷真实相消归平，外沿汇聚成圆';
      freqText = `实时子波源：${nShow} 颗  ·  内部相消抚平度 ${flatPct}%`;
      phaseBadge = '04 实时加密 · 内部相消抚平';
      phaseTone = 'gold';
      gaugeNorm = lerp(0.45, 0.78, p);
      gaugeNum = `${nShow} PTS`;
      gaugeUnit = 'DENSE';
      redlineMode = p > 0.65;
      mechIdx = 3;

      callouts.push({
        wx: -62, wy: -32, wz: 4,
        dx: -195, dy: 112,
        label: '内部：峰 + 谷相消抚平',
        sub: `红峰遇蓝谷真实抵消（抚平 ${flatPct}%）`,
        tone: 'trough',
        alpha: smoothstep(0.55, 1.05, lt),
      });
      callouts.push({
        wx: (ORIG.R1 + rSub) * Math.cos(0.42),
        wy: (ORIG.R1 + rSub) * Math.sin(0.42),
        wz: 14,
        dx: 145, dy: -102,
        label: '外沿：峰 + 峰对齐拉圆',
        sub: '同相叠加增强，凹凸消失',
        tone: 'gold',
        alpha: smoothstep(0.95, 1.50, lt),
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

      speedLabel = '▶ 包络锁定 · 360°';
      speedTone = 'gold';
      mainTitle = '公切包络面 = 下一时刻新波面';
      subTitle = '所有子波外沿的公共切面锁死新波面，波线处处垂直于波面';
      freqText = '外沿相长包络：R₂ = R₁ + vΔt  ·  波线 ⊥ 波面';
      phaseBadge = '05 包络锁定 · 新波面诞生';
      phaseTone = 'gold';
      gaugeNorm = lerp(0.74, 0.86, p);
      gaugeNum = 'LOCK';
      gaugeUnit = 'ENVELOPE';
      redlineMode = true;
      mechIdx = 4;

      callouts.push({
        wx: ORIG.R1 + ORIG.SUB_MAX, wy: 0, wz: 16,
        dx: 138, dy: -86,
        label: '公共切面 = 新波面',
        sub: '半径 R₂ = R₁ + vΔt',
        tone: 'gold',
        alpha: smoothstep(0.35, 0.85, lt),
      });
      if (raysProg > 0.2) {
        callouts.push({
          wx: -(ORIG.R1 + ORIG.SUB_MAX + 46) * 0.72,
          wy: (ORIG.R1 + ORIG.SUB_MAX + 46) * 0.69,
          wz: 12,
          dx: -165, dy: -98,
          label: '波线 ⊥ 波面',
          sub: '沿径向垂直向外传播',
          tone: 'crest',
          alpha: smoothstep(1.05, 1.35, lt),
        });
      }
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

      // 原静止包络无缝交棒给高速链式推进波列
      const handoff = smoothstep(0.0, 0.75, lt);
      subAmp = 1 - handoff;
      subFront = ORIG.SUB_MAX + 0.25 * ORIG.LAM;
      srcFloat = 48;
      envLockProg = 1 - handoff;

      chainMix = handoff * (1 - smoothstep(span - 0.5, span, lt));
      chainStart = 24;
      // 紧卡音乐节拍的持续向外奔涌相位
      chainPhase = ORIG.R1 + ORIG.SUB_MAX + lt * 165;
      chainFront = Math.min(920, ORIG.R1 + ORIG.SUB_MAX + 60 + lt * 260);
      causticBoost = 0.85 + 0.35 * a.kick;

      const waveNo = Math.min(8, 2 + Math.floor(lt * 1.15));
      speedLabel = '▶ 实时高速 · 3D 剖视';
      speedTone = 'gold';
      mainTitle = '链式推进 · 圆形水波立体外扩';
      subTitle = '新波面每一点继续发子波，波峰与波谷一浪接一浪向外传播';
      freqText = `3D 立体波面起伏  ·  第 ${waveNo} 圈链式接力推进`;
      phaseBadge = '06 链式推进 · 3D 圆形波';
      phaseTone = 'orange';
      gaugeNorm = clamp(0.80 + 0.14 * Math.sin(lt * 2.4) + 0.06 * a.kick, 0.72, 0.98);
      gaugeNum = 'REAL';
      gaugeUnit = '3D LIVE';
      redlineMode = true;
      mechIdx = 5;

      callouts.push({
        wx: 260, wy: 45, wz: 34,
        dx: 130, dy: -115,
        label: '新波面继续作子波源',
        sub: '一圈推一圈，形成连续圆形波',
        tone: 'gold',
        alpha: smoothstep(0.75, 1.35, lt) * (1 - smoothstep(span - 0.8, span - 0.2, lt)),
      });
    } else if (t < T_P_SINGLE) {
      // 【2.1 20.95–22.862s】彻底切换第二遍：水平平面波直线波源轨道登场！
      const lt = t - T_PLANE;
      const span = T_P_SINGLE - T_PLANE;
      const p = clamp(lt / span);
      const whip = easeOutExpo(remap(lt, 0, 0.65));

      mode = 1;
      targetX = lerp(0, -40, whip);
      targetY = lerp(-18, 0, whip);
      pxPerUnit = heroScale * lerp(0.94, lerp(1.08, 1.18, p), whip);
      pitchDeg = lerp(46, 10, whip);
      yawDeg = lerp(20, 0, whip);
      rollRad = 0;

      height3D = lerp(28, 8, whip);
      ringAlpha = 0;
      hubAlpha = 0;
      railAlpha = smoothstep(0.08, 0.55, lt);
      railWake = smoothstep(0.35, 1.10, lt);

      // 直线波源列上的 6 颗水珠刚被唤醒，冒出细微起始圆子波
      srcFloat = 6;
      subFront = lerp(6, 26 + 0.25 * ORIG.LAM, smoothstep(0.45, span, lt));
      subAmp = smoothstep(0.42, 0.95, lt);

      speedLabel = '▶ 切换形态 · 水平波';
      speedTone = 'gold';
      mainTitle = '第二遍 · 水平平面波';
      subTitle = '换成一条竖直波面，看惠更斯原理如何推出直线波面';
      freqText = '平面波直线波源列：6 颗质点同步起振';
      phaseBadge = '01 水平波 · 直线波面起振';
      phaseTone = 'blue';
      gaugeNorm = 0.34 + 0.14 * p;
      gaugeNum = 'PLANE';
      gaugeUnit = 'ACT II';
      mechIdx = 0;

      callouts.push({
        wx: ORIG.PLANE_X0, wy: 84, wz: 12,
        dx: -150, dy: -96,
        label: '直线波面（母波源列）',
        sub: '整条直线上的质点同相振动',
        tone: 'gold',
        alpha: smoothstep(0.45, 0.95, lt),
      });
    } else if (t < T_P_DENSE) {
      // 【2.2 22.862–25.72s】outExpo 急推微距 + 1/128 慢放：证明「直线波面上的点发的仍是圆波」！
      const lt = t - T_P_SINGLE;
      const span = T_P_DENSE - T_P_SINGLE;
      const p = clamp(lt / span);
      const snap = easeOutExpo(remap(lt, 0, 0.48));

      mode = 1;
      const focusBead = PLANE_SOURCES[2]; // 偏上中间水珠 (-150, +41.6)
      targetX = lerp(-40, lerp(focusBead.x + 28, focusBead.x + 74, p), snap);
      targetY = lerp(0, focusBead.y, snap);
      pxPerUnit = heroScale * lerp(1.18, lerp(2.05, 2.32, p), snap);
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
      speedLabel = '‖ 慢放 1/128';
      speedTone = 'blue';
      mainTitle = '关键洞察 · 发的仍是圆形子波';
      subTitle = '别被“直线波”骗了！直线波面上的每一点，发出的依然是圆波';
      freqText = `直线单点子波半径 r = vΔt = ${rMm} mm  ·  仍是圆波！`;
      phaseBadge = '02 平面波微距 · 单点发圆波';
      phaseTone = 'gold';
      gaugeNorm = 0.12 + 0.14 * p;
      gaugeNum = '1/128';
      gaugeUnit = 'MACRO';
      mechIdx = 1;

      callouts.push({
        wx: focusBead.x, wy: focusBead.y, wz: 12,
        dx: -155, dy: -98,
        label: '直线波面上的 1 个点',
        sub: '只管向四周发圆子波',
        tone: 'gold',
        alpha: smoothstep(0.22, 0.58, lt),
      });
      callouts.push({
        wx: focusBead.x + rSub * 0.82, wy: focusBead.y + rSub * 0.57, wz: 8,
        dx: 124, dy: -88,
        label: `仍是圆形子波 r = ${rMm} mm`,
        sub: '红峰在外 · 蓝谷在内',
        tone: 'crest',
        alpha: smoothstep(0.45, 0.88, lt),
      });
    } else if (t < T_P_ENV) {
      // 【2.3 25.72–27.62s】拉全景先瞥一眼 6 点波浪花边，随即 GPU 实时加密 6→11→21→41 物理拉直！
      const lt = t - T_P_DENSE;
      const span = T_P_ENV - T_P_DENSE;
      const p = clamp(lt / span);
      const pull = easeOutExpo(remap(lt, 0, 0.45));

      mode = 1;
      targetX = lerp(-76, 18, pull);
      targetY = lerp(PLANE_SOURCES[2].y, 0, pull);
      pxPerUnit = heroScale * lerp(2.32, lerp(1.02, 1.08, p), pull);
      pitchDeg = lerp(13, 22, pull);
      yawDeg = lerp(5, -6 * p, pull);

      railAlpha = 1.0;
      railWake = 1.0;
      height3D = lerp(6, 20, p);

      // 前 0.45s 保留 6 颗看清波浪起伏，随后骤然加密至 41 颗，GPU 物理级抹平斜波、拉直右沿！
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
      speedLabel = densU <= 0 ? '‖ 稀疏 6 点对比' : '▶ 实时加密 ×41';
      speedTone = densU <= 0 ? 'blue' : 'gold';
      mainTitle = densU <= 0 ? '6 颗圆波叠加 · 右沿仍呈波浪' : '密集圆波叠加 · 右沿自动拉直';
      subTitle = densU <= 0
        ? '只用 6 个圆波，右侧外沿还是波浪状'
        : '子波源加密后，内部斜波峰谷相消归平，右侧外沿拉成笔直直线！';
      freqText = `直线波源加密：${nShow} 颗圆子波叠加  ·  右沿拉直中`;
      phaseBadge = densU <= 0 ? '03 稀疏 6 点 · 波浪外沿' : '04 加密拉直 · 斜波相消';
      phaseTone = densU <= 0 ? 'blue' : 'gold';
      gaugeNorm = lerp(0.32, 0.76, p);
      gaugeNum = `${nShow} PTS`;
      gaugeUnit = 'ALIGN';
      redlineMode = p > 0.6;
      mechIdx = densU <= 0 ? 2 : 3;

      callouts.push({
        wx: ORIG.PLANE_X0 + 68, wy: -64, wz: 4,
        dx: -165, dy: 112,
        label: '内部斜向波纹相消',
        sub: '红峰叠蓝谷，后方归于平静',
        tone: 'trough',
        alpha: smoothstep(0.55, 1.05, lt),
      });
      callouts.push({
        wx: ORIG.PLANE_X0 + rSub, wy: 72, wz: 12,
        dx: 138, dy: -92,
        label: densU <= 0 ? '6 颗时呈波浪边' : '外沿自动拉成直线',
        sub: '圆波最右侧波峰同相相长',
        tone: 'gold',
        alpha: smoothstep(0.30, 0.72, lt),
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

      speedLabel = '▶ 直线包络锁定';
      speedTone = 'gold';
      mainTitle = '公切直线 = 新平面波面';
      subTitle = '所有圆子波共切同一条竖直线，波线处处垂直于新波面';
      freqText = '直线公切包络锁定  ·  波线 ⊥ 波面（平行向右）';
      phaseBadge = '05 直线包络 · 波线 ⊥ 波面';
      phaseTone = 'gold';
      gaugeNorm = lerp(0.76, 0.88, p);
      gaugeNum = '90° ⊥';
      gaugeUnit = 'LOCKED';
      redlineMode = true;
      mechIdx = 4;

      callouts.push({
        wx: ORIG.PLANE_X0 + rSub, wy: -102, wz: 16,
        dx: 138, dy: 96,
        label: '公共切线 = 新平面波面',
        sub: '前进距离 Δx = vΔt',
        tone: 'gold',
        alpha: smoothstep(0.30, 0.80, lt),
      });
      if (raysProg > 0.2) {
        callouts.push({
          wx: ORIG.PLANE_X0 + rSub + 78, wy: 84, wz: 14,
          dx: 128, dy: -96,
          label: '波线 ⊥ 波面',
          sub: '平面波沿直线平稳前进',
          tone: 'crest',
          alpha: smoothstep(1.15, 1.65, lt),
        });
      }
    } else if (t < T_OUTRO) {
      // 【2.5 30.954–36.188s】全片高潮：真 3D 斜切平面波大洋 + 地板油高速链式奔涌！
      const lt = t - T_CLIMAX;
      const span = T_OUTRO - T_CLIMAX;
      const p = clamp(lt / span);
      const dive = easeOutExpo(remap(lt, 0, 1.05));

      mode = 1;
      // 镜头锁定在直线波列中心偏右 (+235)，让左侧金属轨道直出、整屏满溢滚滚 3D 平面波！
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

      speedLabel = '▶ 地板油 · 3D 平面波';
      speedTone = 'gold';
      mainTitle = '平面波链式推进 · 实时全速';
      subTitle = '新直线波面继续发圆子波、继续外切拉直，平面波稳步前行';
      freqText = `3D 平面波全速推进  ·  相长波脊持续奔涌`;
      phaseBadge = '06 地板油推进 · 3D 平面波';
      phaseTone = 'orange';
      gaugeNorm = clamp(0.86 + 0.10 * Math.sin(lt * 3.1) + 0.08 * a.kick, 0.82, 1.0);
      gaugeNum = 'MAX';
      gaugeUnit = '3D FULL';
      redlineMode = true;
      mechIdx = 5;

      callouts.push({
        wx: 185, wy: 55, wz: 38,
        dx: 122, dy: -118,
        label: '每列直线波面继续发圆波',
        sub: '包络面层层接力，平稳前行',
        tone: 'gold',
        alpha: smoothstep(0.65, 1.25, lt) * (1 - smoothstep(span - 0.9, span - 0.2, lt)),
      });
    } else {
      // 【3.0 36.188–43.43s】丝滑减速回正 → 像素级停靠原课件左右双圆 → 暗室无痕褪回暖纸！
      const lt = t - T_OUTRO;
      const levelU = easeInOutQuart(remap(t, T_OUTRO, 39.65));
      mode = 0;

      // 从高潮 3D 视角丝滑飞回原课件双圆精准停靠位 target=(+528, 0), pxPerUnit=boardScale！
      targetX = lerp(275, ORIG.DOCK_DX, levelU);
      targetY = lerp(-10, 0, levelU);
      pxPerUnit = lerp(heroScale * 0.98, boardScale, levelU);
      pitchDeg = lerp(48, 0, easeOutCubic(remap(t, T_OUTRO, 38.85)));
      yawDeg = lerp(18, 0, easeOutCubic(remap(t, T_OUTRO, 38.85)));
      rollRad = 0;

      height3D = lerp(40, 0, easeOutCubic(remap(t, T_OUTRO, 38.2)));
      railAlpha = 1 - smoothstep(T_OUTRO, T_OUTRO + 0.9, t);
      ringAlpha = smoothstep(T_OUTRO + 0.5, T_OUTRO + 1.6, t) * (1 - smoothstep(39.2, 41.2, t));
      hubAlpha = ringAlpha;
      ringWake = 0.45 * (1 - smoothstep(38.0, 40.5, t));
      dockMix = smoothstep(37.4, 39.6, t);
      gridAlpha = 1 - smoothstep(38.8, 41.0, t);

      speedLabel = '▶ 平滑归位';
      speedTone = 'blue';
      mainTitle = '回归原课件';
      subTitle = '惠更斯原理：波面每点发子波，包络即新波面';
      freqText = '演示完成 · 无痕恢复原课件自由交互';
      phaseBadge = '收束归位 · 完整闭环';
      phaseTone = 'gold';
      gaugeNorm = lerp(0.86, 0.0, smoothstep(T_OUTRO, 39.4, t));
      gaugeNum = 'DONE';
      gaugeUnit = 'RESET';
      mechIdx = 5;
    }

    // 节拍冲击 FOV 呼吸与卡点震动（pdoom-video spacetime.ts 精髓，克制有质感）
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
      events: { T_WAKE, T_SINGLE, T_DROP, T_ENV_C, T_P_SINGLE, T_P_DENSE, T_P_ENV, T_CLIMAX },
      hud: {
        speedLabel, speedTone, mainTitle, subTitle, freqText,
        phaseBadge, phaseTone, gaugeNorm, gaugeNum, gaugeUnit,
        redlineMode, mechIdx, callouts,
      },
      post,
    };
  }

  // ── 同步 GPU 物理状态、3D 机械、质点珠、3D 光学网格、激光与确定性火花 ──────────
  function renderWebGL(st) {
    if (!glEngine || !glEngine.ok || st.darkroomAlpha <= 0.002) return;
    const { t, a, camera, physics, events, post } = st;

    // 1) 更新精密 3D 相机
    glEngine.setCamera(camera);

    // 2) 组装 48 颗子波源位置与连续权重（二进制嵌套，前 6 颗永不跳动！）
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

    // 3) 精密机械圆环 / 直线轨道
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

    // 4) 3D 光学质点珠（含波前起伏 Z 坐标 + 唤醒点火强发光！）
    glEngine.clearBeads();
    const wakeFlash = pulse(t, events.T_WAKE, 0.34);
    const dropFlash = pulse(t, events.T_DROP, 0.36);

    if (physics.mode === 0) {
      // 中心波源金珠 O（精确匹配原课件 r=14）
      const oHot = 0.35 + 0.55 * a.beat + 1.15 * pulse(t, 0.62, 0.35);
      const oZ = 7 + (physics.height3D > 2 ? Math.sin(t * 7.5) * 6 : 0);
      glEngine.addBead(0, 0, oZ, 14.5, 1.0, oHot, Math.max(physics.ringAlpha, physics.dockMix), 0.7);

      // 第 1 圈子波源水珠（前 6 颗大珠 r=10.5，新增加密珠从 r=5.2 轻盈点亮）
      const beadDrawN = Math.min(48, Math.ceil(physics.srcFloat));
      for (let i = 0; i < beadDrawN; i++) {
        const s = CIRCLE_SOURCES[i];
        const wt = clamp(physics.srcFloat - i, 0, 1);
        if (wt <= 0.01) continue;
        const isOrig6 = i < 6;
        const isFocus = physics.singleFocus > 0.05 && i === physics.singleIdx;
        const dimOther = physics.singleFocus > 0.05 && i !== physics.singleIdx ? (1 - 0.72 * physics.singleFocus) : 1;
        const r = isOrig6 ? lerp(10.5, 13.5, isFocus ? physics.singleFocus : 0) : lerp(2.5, 5.2, wt);
        const birthHot = !isOrig6 ? (1 - wt) * 2.2 : 0;
        const hot = (isFocus ? 1.45 + 0.45 * a.beat : 0) + (isOrig6 ? wakeFlash * 1.85 : 0) + dropFlash * 0.9 + birthHot;
        const goldMix = isFocus ? 0.65 * physics.singleFocus : (!isOrig6 ? 0.35 : 0.0);
        const bz = 6.5 + (physics.height3D > 2 ? 4 * Math.sin(t * 6.0 + i * 0.5) : 0);
        glEngine.addBead(s.x, s.y, bz, r, goldMix, hot, dimOther * wt, isFocus ? 1.0 : 0.25);
      }

      // 起手/收尾停靠原课件时，同步渲染右图 (+616, 0) 的 1 金 + 6 蓝珠实现双圆像素级对接！
      if (physics.dockMix > 0.01) {
        const da = physics.dockMix;
        glEngine.addBead(ORIG.DOCK_RIGHT_X, 0, 6.5, 14, 1.0, 0.2, da, 0.3);
        for (let i = 0; i < 6; i++) {
          const s = CIRCLE_SOURCES[i];
          glEngine.addBead(ORIG.DOCK_RIGHT_X + s.x, s.y, 6.5, 10.5, 0.0, 0.05, da, 0.2);
        }
      }
    } else {
      // 平面波竖直轨道上的子波源水珠
      const beadDrawN = Math.min(41, Math.ceil(physics.srcFloat));
      for (let i = 0; i < beadDrawN; i++) {
        const s = PLANE_SOURCES[i];
        const wt = clamp(physics.srcFloat - i, 0, 1);
        if (wt <= 0.01) continue;
        const isOrig6 = i < 6;
        const isFocus = physics.singleFocus > 0.05 && i === physics.singleIdx;
        const dimOther = physics.singleFocus > 0.05 && i !== physics.singleIdx ? (1 - 0.72 * physics.singleFocus) : 1;
        const r = isOrig6 ? lerp(10.5, 13.5, isFocus ? physics.singleFocus : 0) : lerp(2.6, 5.2, wt);
        const birthHot = !isOrig6 ? (1 - wt) * 2.1 : 0;
        const hot = (isFocus ? 1.45 + 0.45 * a.beat : 0) + birthHot + 0.22 * a.beat;
        const goldMix = isFocus ? 0.65 * physics.singleFocus : (!isOrig6 ? 0.32 : 0.0);
        glEngine.addBead(s.x, s.y, 7.0, r, goldMix, hot, dimOther * wt, isFocus ? 1.0 : 0.25);
      }
    }

    // 5) 3D HDR 激光几何、3D 光学网格、包络扫描、波线箭头与确定性点火火花（pdoom LineBatch）
    const L = glEngine.lines3D;
    L.clear();

    // 5a) 静音蓄力张力收缩环 (6.99–7.62s)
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

    // 5b) 微距单点激光游标卡尺 r = vΔt
    if (physics.singleFocus > 0.25) {
      const rSub = Math.max(0, physics.subFront - 0.25 * ORIG.LAM);
      const fAlpha = smoothstep(0.25, 0.55, physics.singleFocus);
      const s = sources[physics.singleIdx];
      const ex = s.x + rSub, ey = s.y;
      const zc = 11;
      // 主卡尺线
      L.seg(s.x, s.y, zc, ex, ey, zc, 2.2, 2.6, 1.8, 0.45, 0.92 * fAlpha);
      // 端点垂直刻度钩
      L.seg(ex, ey - 10, zc, ex, ey + 10, zc, 2.0, 3.0, 2.2, 0.8, 0.95 * fAlpha);
      // 末端微火花头
      L.sparkHead3(ex, ey, zc, t, 0.62, 0.85 * fAlpha);
      // 单点微距的光学圆弧微高亮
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

    // 5c) 熔金包络面激光焊封扫描（圆波 360° / 平面波竖直公切线）+ sparkHead 焊枪火花！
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
        // 焊枪火花头在扫描前沿奔跑
        if (physics.envLockProg < 0.995) {
          const ha = physics.envLockProg * TWO_PI;
          const hx = Math.cos(ha) * Renv, hy = Math.sin(ha) * Renv;
          L.sparkHead3(hx, hy, 13, t, 1.15, 1.45);
          L.sparkBurst3(hx, hy, 13, (t * 8) % 0.28, {
            count: 10, life: 0.30, speed: 120, intensity: 1.2, seed: Math.floor(t * 24),
            dirAngle: ha + Math.PI * 0.5, spread: 1.1, width: 1.6,
          });
        }
        // 6 条 r = vΔt 切点半径线
        for (let i = 0; i < 6; i++) {
          const a = CIRCLE_SOURCES[i].angle;
          const pDone = clamp((physics.envLockProg * 6 - i), 0, 1);
          if (pDone <= 0.02) continue;
          const x0 = ORIG.R1 * Math.cos(a), y0 = ORIG.R1 * Math.sin(a);
          const x1 = (ORIG.R1 + rSub * pDone) * Math.cos(a), y1 = (ORIG.R1 + rSub * pDone) * Math.sin(a);
          L.seg(x0, y0, 10, x1, y1, 10, 1.6, 2.2, 1.55, 0.45, 0.65);
        }
      } else {
        // 平面波竖直公切线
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

    // 5d) 垂直波线箭头（波线 ⊥ 波面）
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
          // 箭头两翼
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
          // 垂直符号 ⊥（在波面交点处）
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

    // 5e) pdoom-video spacetime.ts 风格真 3D 光学起伏网格线（高潮 3D 斜切段赋予极致立体纵深！）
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

    // 5f) 确定性物理作用点火花（绝无背景乱飘粒子！）
    // 撞醒第 1 圈 6 颗质点瞬间爆出方向性微火花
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
    // 1 号单子波源微距点火火花
    if (t >= events.T_SINGLE && t < events.T_SINGLE + 0.55) {
      L.sparkBurst3(ORIG.R1, 0, 12, t - events.T_SINGLE, {
        count: 14, life: 0.48, speed: 120, intensity: 1.3, seed: 88, width: 1.8,
      });
    }
    // Drop 加密瞬间：圆环 12 点同步电弧焊接火花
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
    // 平面波直线加密电弧火花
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

    // 6) 执行 HDR 场景 + 5 级 Bloom + Halation + CA + Shoulder + Film Grain 输出！
    glEngine.renderFrame(post);
  }

  // ── 顶层全分辨率响应式 2D 工程 HUD（独立非 Bloom 层，文字刀锋般锐利！） ────────
  function renderHud(st) {
    if (!hudCtx || !hudCanvas) return;
    const { vw, vh, uiScale: u, hudAlpha, hud, a, t } = st;
    const dpr = lastDpr || 1;
    hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    hudCtx.clearRect(0, 0, vw, vh);
    if (hudAlpha <= 0.008) return;

    const ctx = hudCtx;
    ctx.save();
    ctx.globalAlpha = hudAlpha;

    const padX = Math.round(22 * u);
    const topY = Math.round(18 * u);

    // 1) 世界坐标实时追踪 CAD 标注引线（自动避让上下 HUD 安全区，绝不截断！）
    const safeTop = 114 * u;
    const safeBot = vh - 196 * u;
    const safeLeft = 18 * u;
    const safeRight = vw - 18 * u;
    for (const co of hud.callouts) {
      if (!co || co.alpha <= 0.02 || !glEngine) continue;
      const proj = glEngine.projectWorld(co.wx, co.wy, co.wz || 0);
      if (!proj) continue;
      const px = proj.x, py = proj.y;
      if (px < -60 || px > vw + 60 || py < -60 || py > vh + 60) continue;

      const accentCol = co.tone === 'gold' ? PAL.gold : co.tone === 'crest' ? PAL.crest : PAL.trough;
      ctx.save();
      ctx.globalAlpha = hudAlpha * co.alpha;

      const fMain = Math.max(12, Math.round(15 * u));
      const fSub = Math.max(10.5, Math.round(12 * u));
      ctx.font = `700 ${fMain}px ${FONT}`;
      const w1 = ctx.measureText(co.label).width;
      ctx.font = `500 ${fSub}px ${FONT}`;
      const w2 = co.sub ? ctx.measureText(co.sub).width : 0;
      const bw = Math.max(w1, w2) + 24 * u;
      const bh = (co.sub ? 44 : 28) * u;

      let bx = px + co.dx * u - bw * 0.5;
      let by = py + co.dy * u - bh * 0.5;
      bx = clamp(bx, safeLeft, safeRight - bw);
      by = clamp(by, safeTop, safeBot - bh);

      const anchorX = bx + bw * 0.5;
      const anchorY = by + bh * 0.5;
      const elbowX = anchorX > px ? bx : bx + bw;

      // 引线与激光瞄准点
      ctx.strokeStyle = accentCol;
      ctx.lineWidth = Math.max(1.2, 1.5 * u);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(elbowX, anchorY);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(px, py, 3.2 * u, 0, TWO_PI); ctx.fill();
      ctx.strokeStyle = accentCol;
      ctx.lineWidth = 1.6 * u;
      ctx.beginPath(); ctx.arc(px, py, 6.2 * u, 0, TWO_PI); ctx.stroke();

      // 深色半透明铭牌
      squirclePath(ctx, bx, by, bw, bh, 8 * u);
      ctx.fillStyle = 'rgba(8,12,20,0.88)';
      ctx.fill();
      ctx.lineWidth = 1.3 * u;
      ctx.strokeStyle = accentCol;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${fMain}px ${FONT}`;
      ctx.fillStyle = PAL.textMain;
      ctx.fillText(co.label, bx + 12 * u, co.sub ? by + 15 * u : by + bh * 0.5);
      if (co.sub) {
        ctx.font = `500 ${fSub}px ${FONT}`;
        ctx.fillStyle = accentCol;
        ctx.fillText(co.sub, bx + 12 * u, by + 32 * u);
      }
      ctx.restore();
    }

    // 2) 左上角倍速标牌 + 红峰蓝谷金包络极简图例（复刻《八转子》左上角）
    const spFont = Math.max(12.5, Math.round(15.5 * u));
    ctx.font = `700 ${spFont}px ${FONT}`;
    const spW = Math.max(128 * u, ctx.measureText(hud.speedLabel).width + 30 * u);
    const spH = 34 * u;
    squirclePath(ctx, padX, topY, spW, spH, 9 * u);
    ctx.fillStyle = PAL.panelBg;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = hud.speedTone === 'gold' ? PAL.gold : PAL.iceBlue;
    ctx.stroke();
    ctx.fillStyle = hud.speedTone === 'gold' ? PAL.gold : PAL.iceBlue;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hud.speedLabel, padX + spW * 0.5, topY + spH * 0.5 + 0.5);

    const legY = topY + spH + 18 * u;
    const legF = Math.max(11, Math.round(13 * u));
    ctx.font = `600 ${legF}px ${FONT}`;
    ctx.textAlign = 'left';
    const legs = [
      { col: PAL.crest, txt: '波峰' },
      { col: PAL.trough, txt: '波谷' },
      { col: PAL.gold, txt: '包络面' },
    ];
    let lx = padX + 4 * u;
    for (const lg of legs) {
      ctx.fillStyle = lg.col;
      ctx.beginPath(); ctx.arc(lx + 4 * u, legY, 4 * u, 0, TWO_PI); ctx.fill();
      ctx.fillStyle = PAL.textSub;
      ctx.fillText(lg.txt, lx + 13 * u, legY + 0.5);
      lx += ctx.measureText(lg.txt).width + 26 * u;
    }

    // 3) 顶部居中双层金框主标题 + 因果副标题（严格避让左右按钮）
    const mFont = Math.max(18, Math.round(28 * u));
    ctx.font = `800 ${mFont}px ${FONT}`;
    const maxTitleW = Math.max(220, vw - 560 * u);
    const mW = Math.min(maxTitleW, Math.max(240 * u, ctx.measureText(hud.mainTitle).width + 48 * u));
    const mH = 44 * u;
    const mX = (vw - mW) * 0.5;
    squirclePath(ctx, mX, topY - 2 * u, mW, mH, 10 * u);
    ctx.fillStyle = PAL.panelBg;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = PAL.gold;
    ctx.stroke();
    ctx.fillStyle = PAL.gold;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hud.mainTitle, vw * 0.5, topY - 2 * u + mH * 0.5 + 1, mW - 20 * u);

    const sFont = Math.max(12, Math.round(16 * u));
    ctx.font = `600 ${sFont}px ${FONT}`;
    const sMaxW = Math.max(260, vw - 120 * u);
    const sW = Math.min(sMaxW, Math.max(260 * u, ctx.measureText(hud.subTitle).width + 38 * u));
    const sH = 31 * u;
    const sX = (vw - sW) * 0.5;
    const sY = topY + mH + 6 * u;
    squirclePath(ctx, sX, sY, sW, sH, 8 * u);
    ctx.fillStyle = PAL.panelSoft;
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = PAL.borderSub;
    ctx.stroke();
    ctx.fillStyle = PAL.textMain;
    ctx.fillText(hud.subTitle, vw * 0.5, sY + sH * 0.5 + 0.5, sW - 18 * u);

    // 4) 底部响应式精密工程仪表底座（通吃 4:3 / 16:10 / 16:9 / 21:9！）
    const baseW = Math.min(vw - padX * 2, 1300 * u);
    const baseX = (vw - baseW) * 0.5;
    const cellH = 50 * u;
    const cellY = vh - cellH - 18 * u;

    // 4a) 底部 6 格因果链状态条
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
    const cNameF = Math.max(11, Math.round(14 * u));
    const cSubF = Math.max(9.5, Math.round(11.5 * u));

    cells.forEach((c, idx) => {
      const cx0 = baseX + idx * (cellW + gap);
      const isCur = idx === hud.mechIdx;
      const passed = idx < hud.mechIdx;
      squirclePath(ctx, cx0, cellY, cellW, cellH, 8 * u);
      ctx.fillStyle = isCur ? PAL.panelHot : PAL.panelBg;
      ctx.fill();
      ctx.lineWidth = isCur ? 1.6 : 1.0;
      ctx.strokeStyle = isCur ? c.col : 'rgba(156,170,190,0.22)';
      ctx.stroke();

      ctx.fillStyle = (isCur || passed) ? c.col : PAL.metalDim;
      ctx.beginPath(); ctx.arc(cx0 + 13 * u, cellY + 16 * u, 3.4 * u, 0, TWO_PI); ctx.fill();

      ctx.font = `700 ${cNameF}px ${FONT}`;
      ctx.fillStyle = (isCur || passed) ? PAL.textMain : PAL.textSub;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${c.id} ${c.name}`, cx0 + 22 * u, cellY + 16 * u, cellW - 28 * u);

      ctx.font = `600 ${cSubF}px ${FONT}`;
      ctx.fillStyle = isCur ? c.col : PAL.textSub;
      ctx.fillText(c.sub, cx0 + 11 * u, cellY + 34 * u, cellW - 18 * u);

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

    // 4b) 左下：暗玻衬底（确保高潮炽亮波面上文字依然刀锋般清晰）+ 物理读数 + 蓝→红橙节拍频谱条 + 阶段标牌
    const deckBot = cellY - 12 * u;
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
    ctx.strokeStyle = 'rgba(156,170,190,0.18)';
    ctx.stroke();

    const pbFont = Math.max(11.5, Math.round(14 * u));
    ctx.font = `700 ${pbFont}px ${FONT}`;
    const pbW = ctx.measureText(hud.phaseBadge).width + 26 * u;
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
      const bh = (5 + energy * 25) * u;
      ctx.fillStyle = (hud.redlineMode && frac > 0.68) ? PAL.orangeRed : '#4A9BE8';
      squirclePath(ctx, baseX + i * barStep, barBaseY - bh, barW, bh, 2.5 * u);
      ctx.fill();
    }

    const freqF = Math.max(12, Math.round(15 * u));
    ctx.font = `600 ${freqF}px ${MONO}`;
    ctx.fillStyle = PAL.textMain;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(hud.freqText, baseX, barBaseY - 35 * u, barMaxW);

    // 4c) 右下：精密圆形模拟指针表盘（带金属表圈与红线区刻度）
    const gr = Math.max(36, 52 * u);
    const gx = baseX + baseW - gr - 10 * u;
    const gy = deckBot - gr - 2 * u;

    ctx.fillStyle = 'rgba(9,13,20,0.92)';
    ctx.beginPath(); ctx.arc(gx, gy, gr, 0, TWO_PI); ctx.fill();
    ctx.strokeStyle = 'rgba(165,180,200,0.42)';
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

    ctx.font = `800 ${Math.max(12, Math.round(15.5 * u))}px ${MONO}`;
    ctx.fillStyle = PAL.textMain;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hud.gaugeNum, gx, gy + 18 * u);
    ctx.font = `600 ${Math.max(8.5, Math.round(9.5 * u))}px ${MONO}`;
    ctx.fillStyle = PAL.textSub;
    ctx.fillText(hud.gaugeUnit, gx, gy + 32 * u);

    ctx.restore();
  }

  // ── 生命周期控制：mount / start / tick / seekTo / stopImmediate / smoothExit ──
  function showLayers(visible) {
    const disp = visible ? 'block' : 'none';
    if (glCanvas) glCanvas.style.display = disp;
    if (hudCanvas) hudCanvas.style.display = disp;
    if (exitBtn) exitBtn.style.display = visible && !externalClock ? 'block' : 'none';
  }

  function stopImmediate() {
    if (!active && !abortAnim) return;
    active = false;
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
    // 释放 GPU 显存并销毁 WebGL 画布，保证回到原课件零开销、二次重播拿到全新干净上下文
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
    abortAnim = { p: 0, dur: 0.42 };
    if (exitBtn) exitBtn.style.pointerEvents = 'none';
  }

  async function start({ external = false } = {}) {
    if (active) return;
    try {
      await ensureAssetsLoaded();
    } catch (err) {
      console.error('[HuygensDirector] failed to load audio/data:', err);
      return;
    }
    savedSnap = snapshotState();
    ensureLayers();
    collectDomChrome();
    syncViewport();

    active = true;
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
      exitBtn.style.opacity = (0.86 * st.hudAlpha).toFixed(3);
      exitBtn.style.pointerEvents = st.hudAlpha > 0.2 ? 'auto' : 'none';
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

  // 静默确定性时钟接口（供无头录制 1080p60 MP4 与多分辨率自动化核验）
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
    renderOverlay();
    return st;
  }

  function mount(api) {
    hostApi = api;
    window.__huygensDirector = {
      start: () => start({ external: false }),
      stop: stopImmediate,
      requestSmoothExit,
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
    tick,
    getFrameState,
    renderOverlay,
    get active() { return active; },
    get notesAlpha() {
      if (!active || !audioData) return 1;
      const vw = Math.max(320, window.innerWidth || 1920);
      const vh = Math.max(240, window.innerHeight || 1080);
      return computeState(currentT, vw, vh).nativeUiAlpha;
    },
  };
}
