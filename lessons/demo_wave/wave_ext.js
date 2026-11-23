// 「机械波 · 扩展知识点」手势黑板（接入 wave.js 之后，同一画风、同一套板书与手势体验）
//   幕 0：起振方向与双向波（中间红球波源向上一拉 → 向左右对称传开 → 标出波前起振方向）
//   幕 1：四种方法判方向 · ±T/4 波形（带动法 / 同侧法 / 上下坡法 / 拖动平移画 ±T/4 虚线波）
//   幕 2：波的多解问题（上半：实线拖向右 1/4λ、向左 3/4λ、切 n=0,1,2 与 T>Δt 开关；下半：P、Q 锁死挤压空间波数 n）
import { TWO_PI, multiSolTime, multiSolSpace } from './wave_math.js';

const PI = Math.PI;
const C = {
  accent: '#B81D2C', deep: '#8C2A2C', soft: '#D9635C',
  ink: '#2E1519', ink2: '#5E4A47', ink3: '#97817C',
  tint: '#F5DCC4', line: '#EFC0B8', bg: '#FDF6F0',
  gold: '#C27C0E', blue: '#2563eb', green: '#15803d',
};
const FONT = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';

// 幕 0：双向波参数（与 wave.js 同一黄金比例：每波长约 18 颗球，舒展顺滑无锯齿）
const BI_OX = 740, BI_OY = 520, BI_N = 16, BI_GAP = 38, BI_V = 340, BI_DLY = BI_GAP / BI_V, BI_T = 2.0, BI_AMP = 110;

// 幕 1：两法判向波形参数（先 ① 平移法，再 ② 同侧法）
const D_X0 = 120, D_X1 = 1320, D_Y0 = 460, D_AMP = 130, D_LAM = 680;
const D_PILLS = [
  { id: 'shift', label: '① 平移法 ($\\pm\\frac{T}{4}$)', x: 380, y: 830, w: 320, h: 64 },
  { id: 'same',  label: '② 同侧法',                       x: 740, y: 830, w: 280, h: 64 },
];

// 幕 2：多解参数（黄夫人《机械波》P424 两道母题：上半例题 1 双波形图 λ=4m, Δt=0.5s；下半例题 2 双振动图 Δx=10m, T=6s）
const M_X0 = 140, M_X1 = 1220, M_Y1 = 330, M_A1 = 76, M_LAM1 = 720; // 1.5λ = 6m → 1m = 180px, λ = 4m = 720px
const M_BTNS = [
  { id: 'dir_r', label: '(1) 向右 $+\\frac{1}{4}\\lambda$', x: 120, y: 452, w: 225, h: 54 },
  { id: 'dir_l', label: '(2) 向左 $-\\frac{3}{4}\\lambda$', x: 358, y: 452, w: 225, h: 54 },
  { id: 'n0',    label: '$n = 0$',                          x: 602, y: 452, w: 108, h: 54 },
  { id: 'n1',    label: '$n = 1$',                          x: 722, y: 452, w: 108, h: 54 },
  { id: 'n2',    label: '$n = 2$',                          x: 842, y: 452, w: 108, h: 54 },
  { id: 'limit', label: '特例：$T > \\Delta t$',            x: 970, y: 452, w: 215, h: 54 },
];
const S_X0 = 760, S_X1 = 1310, S_Y = 785, S_A = 64;
const S_BTNS = [
  { id: 'sn0', label: '$n = 0\\;(\\Delta t = 4\\,\\mathrm{s})$',  x: 120, y: 906, w: 250, h: 54 },
  { id: 'sn1', label: '$n = 1\\;(\\Delta t = 10\\,\\mathrm{s})$', x: 390, y: 906, w: 260, h: 54 },
  { id: 'sn2', label: '$n = 2\\;(\\Delta t = 16\\,\\mathrm{s})$', x: 670, y: 906, w: 260, h: 54 },
];

export function waveExtBoard({ part = 'all' } = {}) {
  let api = null;
  let ev = [];
  // 双向波实时延迟队列（带 JOJO「砸瓦鲁多」慢动作时间轴 biTau：慢放时波长不变，逐颗亮起起振箭头）
  let biSrcS = [];
  let biSrc = { uy: 0, vy: 0, fy: 0, grab: false, motor: null };
  let biTau = 0, lastTickIdx = 0;

  // ── JOJO「砸瓦鲁多 (The World)」音效引擎：优先播放 media/za_warudo.mp3，同时内置合成重低音时停 + 慢速钟表滴答 + 时间恢复音效 ──
  const zwAudio = { el: null, ok: false, ctx: null };
  try {
    const a = new Audio('media/za_warudo.mp3');
    a.preload = 'auto';
    a.addEventListener('canplaythrough', () => { zwAudio.ok = true; });
    a.addEventListener('error', () => { zwAudio.ok = false; });
    zwAudio.el = a;
  } catch {}
  function ensureAudioCtx() {
    if (!zwAudio.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) zwAudio.ctx = new AC();
    }
    if (zwAudio.ctx && zwAudio.ctx.state === 'suspended') zwAudio.ctx.resume().catch(() => {});
    return zwAudio.ctx;
  }
  function playZaWarudo(kind, idx = 1) {
    try {
      // 严锁门禁：唯有当前正处于本模块第 0 阶段（双向波）时才允许发声，跳幕/快进一律静音
      if (!api || api.act !== 0 || stageOf(api.T) !== 0) return;
      if (kind === 'stop' && zwAudio.ok && zwAudio.el) {
        zwAudio.el.currentTime = 0;
        zwAudio.el.volume = 0.85;
        zwAudio.el.play().catch(() => {});
      }
      const ac = ensureAudioCtx();
      if (!ac) return;
      const now = ac.currentTime;
      if (kind === 'stop') {
        // 1) 标志性重低音骤降（Dubstep Sub-Bass Drop 150Hz -> 24Hz）
        const osc = ac.createOscillator(), g = ac.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(155, now);
        osc.frequency.exponentialRampToValueAtTime(24, now + 0.82);
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(520, now);
        lp.frequency.exponentialRampToValueAtTime(65, now + 0.85);
        g.gain.setValueAtTime(0.28, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
        osc.connect(lp); lp.connect(g); g.connect(ac.destination);
        osc.start(now); osc.stop(now + 0.95);
        // 2) 金属齿轮减速颤音（FM metallic clock warp）
        for (let k = 0; k < 5; k++) {
          const t0 = now + k * 0.11;
          const o2 = ac.createOscillator(), g2 = ac.createGain();
          o2.type = 'triangle';
          o2.frequency.setValueAtTime(680 - k * 105, t0);
          o2.frequency.exponentialRampToValueAtTime(140 - k * 18, t0 + 0.10);
          g2.gain.setValueAtTime(0.14 * (1 - k * 0.15), t0);
          g2.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
          o2.connect(g2); g2.connect(ac.destination);
          o2.start(t0); o2.stop(t0 + 0.12);
        }
      } else if (kind === 'tick') {
        // 慢动作每传到下一对质点：低沉怀表滴答声
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine';
        const f0 = idx % 2 === 0 ? 520 : 440;
        o.frequency.setValueAtTime(f0, now);
        o.frequency.exponentialRampToValueAtTime(180, now + 0.045);
        g.gain.setValueAtTime(0.09, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        o.connect(g); g.connect(ac.destination);
        o.start(now); o.stop(now + 0.06);
      } else if (kind === 'resume') {
        // 波传到两端：「时间开始流动」上扬恢复音效
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(160, now);
        o.frequency.exponentialRampToValueAtTime(660, now + 0.38);
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
        o.connect(g); g.connect(ac.destination);
        o.start(now); o.stop(now + 0.45);
      }
    } catch {}
  }
  // 交互拖拽瞬态
  let dirDrag = { on: false, x0: 0, baseShift: 0, liveShift: 0 };
  let mulDrag = { on: false, x0: 0, baseOff: 0, liveOff: 0 };

  const last = (type, T) => { let r = null; for (const e of ev) if (e.type === type && e.t <= T) r = e; return r; };
  const has = (type, T) => !!last(type, T);
  const sampleTau = (arr, tau) => {
    if (!arr.length || tau < arr[0].tau) return 0;
    if (tau >= arr[arr.length - 1].tau) return arr[arr.length - 1].uy;
    let lo = 0, hi = arr.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; arr[m].tau <= tau ? lo = m : hi = m; }
    const A = arr[lo], B = arr[hi], p = (tau - A.tau) / (B.tau - A.tau || 1);
    return A.uy + (B.uy - A.uy) * p;
  };
  const biU = k => sampleTau(biSrcS, biTau - Math.abs(k) * BI_DLY);
  const sp = (t, resp = 0.45) => { if (t <= 0) return 0; const w = TWO_PI / resp; return 1 - (1 + w * t) * Math.exp(-w * t); };
  const fade = (T, type, resp = 0.55) => { const e = last(type, T); return e ? sp(T - e.t, resp) : 0; };
  const stageOf = T => (part === 'm5' ? 2 : has('ext_s2', T) ? 2 : has('ext_s1', T) ? 1 : 0);
  // 慢动作时间流速：拉起波源后降为 0.35× 慢动作，波传到左右两端（k = ±16）后平滑恢复 1.0×
  function curTimeScale(T) {
    const pullE = last('bi_pull', T);
    if (!pullE || stageOf(T) !== 0) return 1.0;
    const resE = last('bi_resume', T);
    if (resE) return 0.35 + 0.65 * sp(T - resE.t, 0.55);
    const enterK = sp(T - pullE.t, 0.18);
    return 1.0 - 0.65 * enterK;
  }

  // ── 幕 1 状态：当前方法 + 平移量（单位：波长） ──
  const curMethod = T => last('method', T)?.m ?? null;
  function curDirShift(T) {
    if (dirDrag.on) return dirDrag.liveShift;
    const e = last('dshift', T);
    if (!e) return 0;
    const k = sp(T - e.t, 0.42);
    return e.from + (e.to - e.from) * k;
  }

  // ── 幕 2 状态：实线偏移（单位：波长，正=向右，负=向左）、条件开关、空间 n ──
  function curMulOff(T) {
    if (mulDrag.on) return mulDrag.liveOff;
    const e = last('moff', T);
    if (!e) return 0;
    const k = sp(T - e.t, 0.5);
    return e.from + (e.to - e.from) * k;
  }
  const curMulDir = T => last('moff', T)?.dir ?? 1;
  const curMulN = T => last('moff', T)?.n ?? 0;
  const curLimit = T => last('mlimit', T)?.on ?? false;
  function curSpaceN(T) {
    const e = last('spacen', T);
    if (!e) return 0;
    const k = sp(T - e.t, 0.45);
    return e.from + (e.to - e.from) * k;
  }
  const curSpaceTarget = T => last('spacen', T)?.to ?? 0;

  function followSmooth(u, v, target, dt, kp, maxV) {
    const kv = 4 * kp, n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    for (let k = 0; k < n; k++) {
      const vDes = maxV * Math.tanh((kp * (target - u)) / maxV);
      v += kv * (vDes - v) * h;
      u += v * h;
    }
    return [u, v];
  }
  function evalBiMotor(m, T) {
    const dt = Math.max(0, T - m.t0), w1 = TWO_PI / m.P, w0 = m.w0 ?? w1, tauW = 0.65;
    const eW = Math.exp(-dt / tauW), w = w1 + (w0 - w1) * eW;
    const ph = m.ph + w1 * dt + (w0 - w1) * tauW * (1 - eW);
    const A0 = m.A0 ?? m.A, respA = 0.9, a = TWO_PI / respA;
    const kA = sp(dt, respA), dkA = dt > 0 ? a * a * dt * Math.exp(-a * dt) : 0;
    const A = A0 + (m.A - A0) * kA, dA = (m.A - A0) * dkA;
    const s = Math.sin(ph), c = Math.cos(ph);
    return [A * s, dA * s + A * w * c];
  }

  function triggerBiWave(T, dir, playSfx = true) {
    biSrc.grab = false;
    const u0 = biSrc.uy;
    const A = BI_AMP;
    const A0 = Math.max(20, Math.min(BI_AMP, Math.abs(u0)));
    const ph = dir > 0 ? Math.asin(Math.max(0, Math.min(0.95, u0 / A))) : PI - Math.asin(Math.max(-0.95, Math.min(0, u0 / A)));
    const m = { t0: biTau, A, P: BI_T, ph, A0, w0: TWO_PI / BI_T };
    biSrc.motor = m;
    lastTickIdx = 0;
    if (!has('bi_start', T)) ev.push({ t: T, tau: biTau, type: 'bi_start' });
    ev.push({ t: T, tau: biTau, type: 'bi_pull', dir, ...m });
    ev.push({ t: T, tau: biTau, type: 'bi_fronts' });
    if (playSfx) playZaWarudo('stop');
    api.done('pull');
  }

  function sim(dt, T) {
    // 一旦离开双向波阶段或切到其他幕，立即静音停止音频
    if ((!api || api.act !== 0 || stageOf(T) !== 0) && zwAudio.el && !zwAudio.el.paused) {
      try { zwAudio.el.pause(); zwAudio.el.currentTime = 0; } catch {}
    }
    const ts = curTimeScale(T);
    const dTau = dt * ts;
    biTau += dTau;
    if (biSrc.grab) {
      [biSrc.uy, biSrc.vy] = followSmooth(biSrc.uy, biSrc.vy, biSrc.fy, dTau, 12, 520);
    } else if (biSrc.motor) {
      [biSrc.uy, biSrc.vy] = evalBiMotor(biSrc.motor, biTau);
    } else {
      [biSrc.uy, biSrc.vy] = followSmooth(biSrc.uy, biSrc.vy, 0, dTau, 6, 480);
    }
    if (biSrc.grab || biSrc.motor || Math.abs(biSrc.uy) > 0.05 || Math.abs(biSrc.vy) > 0.5 || biSrcS.length) {
      biSrcS.push({ t: T, tau: biTau, uy: biSrc.uy });
      while (biSrcS.length > 2 && biSrcS[1].t < T - 120) biSrcS.shift();
    }
    // 慢动作逐颗推进与到端恢复检测
    const pullE = last('bi_pull', T);
    if (pullE && stageOf(T) === 0) {
      const fIdx = Math.min(BI_N, Math.floor(((biTau - pullE.tau) * BI_V) / BI_GAP));
      if (fIdx > lastTickIdx && fIdx <= BI_N) {
        lastTickIdx = fIdx;
        if (dt < 0.08 && !has('bi_resume', T)) playZaWarudo('tick', fIdx);
      }
      if ((biTau - pullE.tau) * BI_V >= BI_N * BI_GAP && !has('bi_resume', T)) {
        ev.push({ t: T, tau: biTau, type: 'bi_resume' });
        if (dt < 0.08) playZaWarudo('resume');
      }
    }
  }

  // ── 命中检测 ──
  const inRect = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  function hit(x, y, T) {
    const stg = stageOf(T);
    if (stg === 0) {
      const oy = BI_OY - biU(0);
      if (Math.hypot(x - BI_OX, y - oy) < 85) return 'bi_src';
    }
    if (stg === 1 && y > D_Y0 - D_AMP - 70 && y < D_Y0 + D_AMP + 70 && x > D_X0 - 20 && x < D_X1 + 20) return 'dir_wave';
    if (stg === 2 && y > M_Y1 - M_A1 - 55 && y < M_Y1 + M_A1 + 55 && x > M_X0 - 20 && x < M_X1 + 20) return 'mul_wave';
    return null;
  }

  function grab(h, x, y, T) {
    if (h === 'bi_src') {
      biSrc.grab = true; biSrc.motor = null; biSrc.fy = biSrc.uy;
    }
    if (h === 'dir_wave') dirDrag = { on: true, x0: x, baseShift: curDirShift(T), liveShift: curDirShift(T) };
    if (h === 'mul_wave') mulDrag = { on: true, x0: x, baseOff: curMulOff(T), liveOff: curMulOff(T) };
  }

  function drag(h, x, y, T) {
    if (h === 'bi_src') {
      biSrc.fy = Math.max(-BI_AMP, Math.min(BI_AMP, BI_OY - y));
      // 向上一拉超过阈值立刻触发「砸瓦鲁多」慢动作传波，无需等松手再点第二次
      if (!has('bi_pull', T) && Math.abs(biSrc.fy) > 32) {
        triggerBiWave(T, biSrc.fy >= 0 ? 1 : -1, true);
      }
    }
    if (h === 'dir_wave') dirDrag.liveShift = Math.max(-0.5, Math.min(0.5, dirDrag.baseShift + (x - dirDrag.x0) / D_LAM));
    if (h === 'mul_wave') mulDrag.liveOff = Math.max(-1.75, Math.min(2.25, mulDrag.baseOff + (x - mulDrag.x0) / M_LAM1));
  }

  function release(h, T) {
    if (h === 'bi_src') {
      // 唯有主动拉动红球超过位移阈值才触发，单纯误触点击不触发
      if (!has('bi_pull', T) && Math.abs(biSrc.fy) > 18) {
        const dir = biSrc.fy >= 0 ? 1 : -1;
        triggerBiWave(T, dir, true);
      } else {
        biSrc.grab = false;
      }
    }
    if (h === 'dir_wave') {
      let target = dirDrag.liveShift;
      if (Math.abs(target - 0.25) < 0.12) target = 0.25;
      else if (Math.abs(target + 0.25) < 0.12) target = -0.25;
      else if (Math.abs(target) < 0.06) target = 0;
      const from = dirDrag.liveShift;
      dirDrag.on = false;
      ev.push({ t: T, type: 'method', m: 'shift' });
      ev.push({ t: T, type: 'dshift', from, to: target });
      if (Math.abs(target) >= 0.12) api.done('m_shift');
    }
    if (h === 'mul_wave') {
      const raw = mulDrag.liveOff;
      mulDrag.on = false;
      // 吸附到最近的重合位置：n + 0.25 (右传) 或 -(n + 0.75) (左传)
      const candidates = [
        { to: 0.25, dir: 1, n: 0 }, { to: 1.25, dir: 1, n: 1 }, { to: 2.25, dir: 1, n: 2 },
        { to: -0.75, dir: -1, n: 0 }, { to: -1.75, dir: -1, n: 1 },
      ];
      let best = { to: raw, dir: raw >= 0 ? 1 : -1, n: 0 }, bd = 0.22;
      for (const c of candidates) {
        if (curLimit(T) && c.n > 0) continue;
        const d = Math.abs(raw - c.to);
        if (d < bd) { bd = d; best = c; }
      }
      ev.push({ t: T, type: 'moff', from: raw, to: best.to, dir: best.dir, n: best.n });
      if (best.dir > 0 && Math.abs(best.to - 0.25) < 0.05) api.done('drag_right');
      if (best.dir < 0 && Math.abs(best.to + 0.75) < 0.05) api.done('drag_left');
      if (best.n >= 1) api.done('period_n');
    }
  }

  function tap(x, y, T) {
    const stg = stageOf(T);
    if (stg === 0) {
      if (has('bi_resume', T) && inRect(x, y, { x: 1120, y: 115, w: 240, h: 48 })) {
        // 支持老师点击右上「重放慢动作」按钮再演一次砸瓦鲁多
        biSrcS = []; biTau = 0; lastTickIdx = 0;
        ev = ev.filter(e => !['bi_start', 'bi_pull', 'bi_fronts', 'bi_resume'].includes(e.type));
        biSrc = { uy: 0, vy: 0, fy: 0, grab: false, motor: null };
        triggerBiWave(T, 1, true);
      }
      return;
    }
    if (stg === 1) {
      for (const b of D_PILLS) {
        if (inRect(x, y, b)) {
          ev.push({ t: T, type: 'method', m: b.id });
          if (b.id === 'shift') {
            const prev = curDirShift(T);
            const next = Math.abs(prev - 0.25) < 0.05 ? -0.25 : 0.25;
            ev.push({ t: T, type: 'dshift', from: prev, to: next });
            api.done('m_shift');
          }
          if (b.id === 'same') api.done('m_same');
          return;
        }
      }
      return;
    }
    if (stg === 2) {
      for (const b of M_BTNS) {
        if (inRect(x, y, b)) {
          const from = curMulOff(T);
          const dir = curMulDir(T);
          const n = curMulN(T);
          const lim = curLimit(T);
          if (b.id === 'dir_r') {
            const useN = lim ? 0 : n;
            ev.push({ t: T, type: 'moff', from, to: useN + 0.25, dir: 1, n: useN });
            api.done('drag_right');
          } else if (b.id === 'dir_l') {
            const useN = lim ? 0 : Math.min(1, n);
            ev.push({ t: T, type: 'moff', from, to: -(useN + 0.75), dir: -1, n: useN });
            api.done('drag_left');
          } else if (b.id === 'n0' || b.id === 'n1' || b.id === 'n2') {
            const nn = Number(b.id[1]);
            if (lim && nn > 0) { api.say('条件 T > Δt 已排除 n ≥ 1'); return; }
            const to = dir > 0 ? (nn + 0.25) : -(Math.min(1, nn) + 0.75);
            ev.push({ t: T, type: 'moff', from, to, dir, n: nn });
            if (nn >= 1) api.done('period_n');
          } else if (b.id === 'limit') {
            const nextLim = !lim;
            ev.push({ t: T, type: 'mlimit', on: nextLim });
            if (nextLim && n > 0) {
              const to = dir > 0 ? 0.25 : -0.75;
              ev.push({ t: T, type: 'moff', from, to, dir, n: 0 });
            }
            api.done('period_n');
          }
          return;
        }
      }
      for (const b of S_BTNS) {
        if (inRect(x, y, b)) {
          const nn = Number(b.id[2]);
          ev.push({ t: T, type: 'spacen', from: curSpaceN(T), to: nn });
          if (nn >= 1) api.done('space_n');
          return;
        }
      }
    }
  }

  function truncate(t) {
    ev = ev.filter(e => e.t <= t);
    biSrcS = biSrcS.filter(p => p.t <= t);
    const ls = biSrcS[biSrcS.length - 1], ls0 = biSrcS[biSrcS.length - 2];
    const dts = ls && ls0 && ls.tau > ls0.tau ? ls.tau - ls0.tau : 0;
    const lm = last('bi_pull', t);
    biTau = ls ? ls.tau : (lm ? lm.tau : 0);
    lastTickIdx = lm ? Math.min(BI_N, Math.floor(((biTau - lm.tau) * BI_V) / BI_GAP)) : 0;
    biSrc = {
      uy: ls?.uy ?? 0,
      vy: dts ? (ls.uy - ls0.uy) / dts : 0,
      fy: ls?.uy ?? 0,
      grab: false,
      motor: lm ? { t0: lm.t0, A: lm.A, P: lm.P, ph: lm.ph, A0: lm.A0, w0: lm.w0 } : null,
    };
  }

  // ── 通用绘图辅助（与 wave.js 完全统一的 3D 球体高光贴图 + 投影 + 锯齿弹簧） ──
  const sprites = {};
  function sphere(r, c0, c1) {
    const k = `${r}|${c0}|${c1}`;
    if (sprites[k]) return sprites[k];
    const cv = document.createElement('canvas'); cv.width = cv.height = r * 4;
    const g = cv.getContext('2d');
    const grd = g.createRadialGradient(r * 2 - r * 0.35, r * 2 - r * 0.4, r * 0.1, r * 2, r * 2, r);
    grd.addColorStop(0, '#fff'); grd.addColorStop(0.22, c0); grd.addColorStop(1, c1);
    g.fillStyle = grd; g.beginPath(); g.arc(r * 2, r * 2, r, 0, TWO_PI); g.fill();
    return sprites[k] = cv;
  }
  function drawSphere(ctx, x, y, r, c0, c1, alpha = 1, scale = 1) {
    if (alpha <= 0.01) return;
    ctx.save(); ctx.globalAlpha *= alpha;
    ctx.fillStyle = 'rgba(94,27,34,.18)';
    ctx.beginPath(); ctx.ellipse(x + 5, y + r * 0.95 * scale + 7, r * 0.8 * scale, r * 0.22 * scale, 0, 0, TWO_PI); ctx.fill();
    const s = sphere(r, c0, c1);
    ctx.drawImage(s, x - r * 2 * scale, y - r * 2 * scale, r * 4 * scale, r * 4 * scale);
    ctx.restore();
  }
  function zig(ctx, x0, y0, x1, y1) {
    const L = Math.hypot(x1 - x0, y1 - y0); if (L < 2) return;
    const ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy, ny = ux, n = 5, lead = Math.min(14, L * 0.3);
    ctx.beginPath(); ctx.moveTo(x0 + ux * lead, y0 + uy * lead);
    for (let k = 1; k <= n; k++) {
      const q = lead + (L - 2 * lead) * (k - 0.5) / n, s = k % 2 ? 5 : -5;
      ctx.lineTo(x0 + ux * q + nx * s, y0 + uy * q + ny * s);
    }
    ctx.lineTo(x1 - ux * lead, y1 - uy * lead); ctx.stroke();
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function drawArrow(ctx, x1, y1, x2, y2, color, lw = 4, dashed = false) {
    const ang = Math.atan2(y2 - y1, x2 - x1), hl = 15;
    ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round';
    if (dashed) ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - hl * Math.cos(ang - 0.42), y2 - hl * Math.sin(ang - 0.42));
    ctx.lineTo(x2 - hl * Math.cos(ang + 0.42), y2 - hl * Math.sin(ang + 0.42));
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function drawPill(ctx, r, active, disabled = false) {
    ctx.save();
    roundRect(ctx, r.x, r.y, r.w, r.h, r.h / 2);
    ctx.fillStyle = disabled ? 'rgba(151,129,124,.12)' : (active ? C.accent : '#fff');
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = disabled ? 'rgba(151,129,124,.25)' : (active ? C.accent : C.line);
    ctx.stroke();
    const col = disabled ? C.ink3 : (active ? '#fff' : C.ink);
    api.tex(ctx, r.label, r.x + r.w / 2, r.y + r.h / 2 + 7, { size: 22, weight: 600, color: col, align: 'center' });
    if (disabled) {
      ctx.strokeStyle = C.ink3; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(r.x + 18, r.y + r.h / 2); ctx.lineTo(r.x + r.w - 18, r.y + r.h / 2); ctx.stroke();
    }
    ctx.restore();
  }

  // ── 渲染幕 0：起振方向与双向波（JOJO「砸瓦鲁多」慢动作特效 + 逐颗质点弹出起振 ↑ + 传到两端恢复正常） ──
  function renderBiWave(ctx, T) {
    const pullE = last('bi_pull', T);
    const resE = last('bi_resume', T);
    const dTau = pullE ? Math.max(0, biTau - pullE.tau) : 0;
    const dir = pullE ? pullE.dir : 1;
    const slowAge = pullE ? Math.max(0, T - pullE.t) : -1;
    const resAge = resE ? Math.max(0, T - resE.t) : -1;
    const slowK = pullE ? (resE ? Math.max(0, 1 - sp(resAge, 0.55)) : sp(slowAge, 0.18)) : 0;

    // 1. JOJO「The World」时间减速暗角冷紫滤镜 + 背后的金色时停齿轮刻度盘 + 漫画拟声字「ゴゴゴゴ」
    if (slowK > 0.01) {
      ctx.save();
      const grd = ctx.createRadialGradient(BI_OX, BI_OY, 120, BI_OX, BI_OY, 980);
      grd.addColorStop(0, `rgba(253,246,240,0)`);
      grd.addColorStop(0.55, `rgba(68,28,110,${0.09 * slowK})`);
      grd.addColorStop(1, `rgba(24,10,48,${0.26 * slowK})`);
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, 1440, 1080);

      // 中央波源背后的金色时停表盘圆环
      ctx.translate(BI_OX, BI_OY);
      ctx.strokeStyle = `rgba(194,124,14,${0.22 * slowK})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 210, 0, TWO_PI); ctx.stroke();
      ctx.setLineDash([4, 10]);
      ctx.beginPath(); ctx.arc(0, 0, 236, 0, TWO_PI); ctx.stroke();
      ctx.setLineDash([]);
      for (let h = 0; h < 12; h++) {
        const ang = (h / 12) * TWO_PI - PI / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * 196, Math.sin(ang) * 196);
        ctx.lineTo(Math.cos(ang) * 214, Math.sin(ang) * 214);
        ctx.stroke();
      }
      // 缓慢转动的时停秒针
      const handAng = -PI / 2 + dTau * TWO_PI * 0.5;
      ctx.strokeStyle = `rgba(184,29,44,${0.32 * slowK})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(handAng) * 185, Math.sin(handAng) * 185); ctx.stroke();
      ctx.restore();

      // 漫画拟声字「ゴゴゴゴ」
      ctx.save();
      ctx.font = `900 42px ${FONT}`;
      ctx.fillStyle = `rgba(88,28,135,${0.20 * slowK})`;
      const floatY = Math.sin(T * 5) * 6;
      ctx.fillText('ゴ ゴ ゴ', 110, 275 + floatY);
      ctx.fillText('ゴ ゴ ゴ', 1150, 275 - floatY);
      ctx.restore();
    }

    api.tex(ctx, '波源 $O$ 在中央：同时向左右两侧传播', 120, 128, { size: 30, weight: 700, color: C.ink });
    api.tex(
      ctx,
      !pullE
        ? '抓住中间红球向上一拉 → 触发「砸瓦鲁多」慢动作，看后面每一颗质点怎么起振'
        : slowK > 0.2
          ? '⏱ 慢动作 0.35×：仔细看波前每传到一颗新质点，它被带动的第一下全都向上（↑）！'
          : '✓ 波已传到两端，时间恢复正常：所有质点的起振方向都等于波源起振方向',
      120, 174, { size: 22, color: slowK > 0.2 ? '#6B21A8' : C.ink3, weight: slowK > 0.2 ? 700 : 500 }
    );

    // 顶部时停状态徽章 / 重放慢动作按钮
    if (pullE && slowK > 0.05) {
      ctx.save();
      roundRect(ctx, 450, 200, 580, 48, 24);
      ctx.fillStyle = `rgba(59,7,100,${0.88 * slowK})`; ctx.fill();
      ctx.strokeStyle = `rgba(242,184,75,${0.9 * slowK})`; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#FEF08A'; ctx.font = `800 21px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`⏱ THE WORLD · 时间减速 0.35×（已传到第 ±${Math.min(BI_N, Math.floor((dTau * BI_V) / BI_GAP))} 号质点）`, 740, 224);
      ctx.restore();
    } else if (resE) {
      drawPill(ctx, { x: 1120, y: 115, w: 240, h: 48, label: '↺ 重放慢动作' }, false);
    }

    // 平衡位置参考线与中央对称轴
    ctx.save();
    ctx.strokeStyle = 'rgba(151,129,124,.28)'; ctx.lineWidth = 2; ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.moveTo(BI_OX - BI_N * BI_GAP - 30, BI_OY); ctx.lineTo(BI_OX + BI_N * BI_GAP + 30, BI_OY); ctx.stroke();
    if (pullE) {
      ctx.strokeStyle = 'rgba(184,29,44,.22)'; ctx.setLineDash([6, 8]);
      ctx.beginPath(); ctx.moveTo(BI_OX, 255); ctx.lineTo(BI_OX, 735); ctx.stroke();
    }
    ctx.restore();

    // 计算全部 2*BI_N + 1 颗质点位置（由慢动作时钟 biTau 驱动，波长恒定 18 颗球零锯齿）
    const pts = [];
    for (let k = -BI_N; k <= BI_N; k++) {
      pts.push({ k, x: BI_OX + k * BI_GAP, y: BI_OY - biU(k) });
    }

    // 锯齿小弹簧
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(107,107,115,.75)'; ctx.lineWidth = 2;
    for (let i = 0; i + 1 < pts.length; i++) {
      zig(ctx, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
    }
    ctx.restore();

    // 波前推进到的质点编号
    const frontFloat = pullE ? (dTau * BI_V) / BI_GAP : -1;
    const frontIdx = pullE ? Math.min(BI_N, Math.floor(frontFloat)) : -1;

    // 3D 立体金属质点球 + 后面每一颗被带动的质点直接显示向上（或向下）起振箭头！
    for (const p of pts) {
      if (p.k === 0) continue;
      const ak = Math.abs(p.k);
      const ageK = pullE ? frontFloat - ak : -1;
      const isFront = pullE && frontIdx > 0 && ak === frontIdx && ageK < 1.85;
      const flashAlpha = ageK >= 0 && ageK < 1.85 ? (isFront ? 1 : Math.max(0, (1.85 - ageK) / 1.1)) : 0;
      if (isFront) {
        // 当前刚起振的波前质点：金色脉冲光环 + 大号 3D 金球
        const pulse = 0.5 + 0.5 * Math.sin(T * 12);
        ctx.save();
        ctx.strokeStyle = 'rgba(242,184,75,.78)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(p.x, p.y, 24 + 6 * pulse, 0, TWO_PI); ctx.stroke();
        ctx.restore();
        drawSphere(ctx, p.x, p.y, 18, '#F2B84B', '#8A5A12');
      } else {
        drawSphere(ctx, p.x, p.y, 14, '#9FB2C2', '#3E5566');
      }

      // 起振方向箭头仅在质点「刚被带动起振的一瞬间」闪现，起振完立刻淡出消失
      if (flashAlpha > 0.02) {
        const pop = isFront ? 1 : Math.min(1, 0.6 + ageK * 0.5);
        const ay0 = dir > 0 ? p.y - 22 : p.y + 22;
        const len = isFront ? 54 : 34;
        const ay1 = ay0 + (dir > 0 ? -len * pop : len * pop);
        ctx.save(); ctx.globalAlpha *= flashAlpha;
        drawArrow(ctx, p.x, ay0, p.x, ay1, C.accent, isFront ? 5 : 3.5);
        if (isFront) {
          api.tex(ctx, dir > 0 ? '起振 ↑' : '起振 ↓', p.x, ay1 + (dir > 0 ? -18 : 26), { size: 22, weight: 800, color: C.accent, align: 'center', alpha: flashAlpha });
        }
        ctx.restore();
      }
    }

    const oPt = pts[BI_N];
    drawSphere(ctx, oPt.x, oPt.y, 22, '#E0485A', '#7A0E1A');
    api.tex(ctx, '波源 $O$', BI_OX, Math.max(oPt.y, BI_OY) + 66, { size: 24, weight: 700, color: C.accent, align: 'center' });

    // 左右传播方向总箭头（与上方 THE WORLD 徽章拉开 22px 间距，零重叠）
    if (pullE) {
      drawArrow(ctx, BI_OX - 50, 292, BI_OX - 170, 292, C.blue, 4);
      drawArrow(ctx, BI_OX + 50, 292, BI_OX + 170, 292, C.blue, 4);
      api.tex(ctx, slowK > 0.2 ? '向左慢放传波' : '向左传', BI_OX - 110, 268, { size: 20, weight: 600, color: C.blue, align: 'center' });
      api.tex(ctx, slowK > 0.2 ? '向右慢放传波' : '向右传', BI_OX + 110, 268, { size: 20, weight: 600, color: C.blue, align: 'center' });
    }

    // 2. JOJO 标志性反色球形冲击波（触发瞬间爆开 + 传到两端瞬间回缩）
    if (slowAge >= 0 && slowAge < 0.85) {
      const p = slowAge / 0.85, r = sp(slowAge, 0.75) * 950;
      ctx.save();
      ctx.globalCompositeOperation = 'difference';
      ctx.strokeStyle = `rgba(220,240,120,${(1 - p) * 0.85})`;
      ctx.lineWidth = 56 * (1 - p * 0.7);
      ctx.beginPath(); ctx.arc(BI_OX, oPt.y, r, 0, TWO_PI); ctx.stroke();
      ctx.restore();
    }
    if (resAge >= 0 && resAge < 0.65) {
      const p = resAge / 0.65, r = (1 - p) * 680;
      ctx.save();
      ctx.strokeStyle = `rgba(21,128,61,${(1 - p) * 0.65})`;
      ctx.lineWidth = 18 * (1 - p);
      ctx.beginPath(); ctx.arc(BI_OX, BI_OY, r, 0, TWO_PI); ctx.stroke();
      ctx.restore();
    }

    // 底部核心规律总结卡（拉起后即刻伴随浮现）
    if (pullE) {
      const cardAlpha = sp(slowAge - 0.25, 0.6);
      ctx.save(); ctx.globalAlpha *= cardAlpha;
      roundRect(ctx, 180, 745, 1120, 124, 18);
      ctx.fillStyle = 'rgba(255,255,255,.90)'; ctx.fill();
      ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
      api.tex(ctx, '① 所有质点的起振方向 = 波源起振方向（慢动作下每一颗刚动的第一下全都标着 ↑）', 216, 788, { size: 23, weight: 600, color: C.ink, alpha: cardAlpha });
      api.tex(ctx, '② 双向波必关于波源对称：同一个波源 $O$ 不可能既向上振又同时向下振', 216, 834, { size: 23, weight: 600, color: C.accent, alpha: cardAlpha });
    }
  }

  // ── 渲染幕 1：先平移法（±T/4）看本质，再同侧法速判 ──
  function renderDirMethods(ctx, T) {
    const m = curMethod(T);
    const shift = curDirShift(T);

    api.tex(ctx, '判断质点振动方向：先平移法看本质，再同侧法速判', 120, 120, { size: 30, weight: 700, color: C.ink });
    api.tex(ctx, '直接用手左右拖动波形画 $\\pm\\tfrac{T}{4}$ 虚线（平移法），再点「② 同侧法」对照', 120, 166, { size: 22, color: C.ink3 });

    // 波传播方向总标
    drawArrow(ctx, 1110, 240, 1270, 240, C.blue, 5);
    api.tex(ctx, '波速 $v_{\\text{波}}$', 1190, 214, { size: 23, weight: 700, color: C.blue, align: 'center' });

    // 坐标轴
    drawArrow(ctx, D_X0 - 20, D_Y0, D_X1 + 30, D_Y0, C.ink3, 2.5);
    drawArrow(ctx, D_X0, D_Y0 + D_AMP + 55, D_X0, D_Y0 - D_AMP - 55, C.ink3, 2.5);
    api.tex(ctx, '$x$', D_X1 + 42, D_Y0 + 10, { size: 24, color: C.ink2 });
    api.tex(ctx, '$y$', D_X0 - 26, D_Y0 - D_AMP - 48, { size: 24, color: C.ink2 });

    const yAt = (px, sh = 0) => D_Y0 - D_AMP * Math.sin(TWO_PI * ((px - D_X0) / D_LAM - sh));

    // 实线波形（t 时刻）
    ctx.save();
    ctx.strokeStyle = C.ink; ctx.lineWidth = 4.5; ctx.beginPath();
    for (let x = D_X0; x <= D_X1; x += 4) {
      const y = yAt(x, 0);
      if (x === D_X0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    // 典型点：A 在下坡 (0.40λ), B 在上坡 (0.90λ), C 在波峰 (0.25λ)
    const ptA = { x: D_X0 + 0.40 * D_LAM, label: 'A' };
    const ptB = { x: D_X0 + 0.90 * D_LAM, label: 'B' };
    const ptC = { x: D_X0 + 0.25 * D_LAM, label: 'C' };
    ptA.y = yAt(ptA.x); ptB.y = yAt(ptB.x); ptC.y = yAt(ptC.x);

    // 方法 ①：平移法（支持手拖 ±T/4 未来/过去）
    if (m === 'shift' || dirDrag.on) {
      ctx.save();
      ctx.strokeStyle = C.gold; ctx.lineWidth = 4; ctx.setLineDash([12, 8]); ctx.beginPath();
      for (let x = D_X0; x <= D_X1; x += 4) {
        const y = yAt(x, shift);
        if (x === D_X0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
      const yA2 = yAt(ptA.x, shift), yB2 = yAt(ptB.x, shift);
      if (Math.abs(yA2 - ptA.y) > 8) drawArrow(ctx, ptA.x, ptA.y, ptA.x, yA2, C.accent, 4);
      if (Math.abs(yB2 - ptB.y) > 8) drawArrow(ctx, ptB.x, ptB.y, ptB.x, yB2, C.blue, 4);
      const fracTxt = shift > 0.03 ? `向右平移 ${shift.toFixed(2)}\\lambda \\;(\\text{未来 } +${shift.toFixed(2)}T)`
        : shift < -0.03 ? `向左倒移 ${Math.abs(shift).toFixed(2)}\\lambda \\;(\\text{过去 } -${Math.abs(shift).toFixed(2)}T)`
        : '左右拖动波形，观察未来（右移）与过去（倒车左移）';
      api.tex(ctx, shift === 0 ? fracTxt : `传播本质：$${fracTxt}$`, 180, 745, { size: 23, weight: 600, color: C.gold });
    }

    // 方法 ②：同侧法（凤栾于飞主推）
    if (m === 'same') {
      // A（下坡）：右 + 上 都在曲线右上方同侧；B（上坡）：右 + 下 都在曲线右下方同侧
      drawArrow(ctx, ptA.x, ptA.y, ptA.x + 76, ptA.y, C.blue, 4, true);
      drawArrow(ctx, ptA.x, ptA.y, ptA.x, ptA.y - 76, C.accent, 5);
      drawArrow(ctx, ptB.x, ptB.y, ptB.x + 76, ptB.y, C.blue, 4, true);
      drawArrow(ctx, ptB.x, ptB.y, ptB.x, ptB.y + 76, C.accent, 5);
      // 波峰 C 特例
      drawArrow(ctx, ptC.x, ptC.y, ptC.x, ptC.y + 58, C.gold, 4);
      api.tex(ctx, '波峰特例：只能向下回平衡位置', ptC.x - 16, ptC.y - 52, { size: 20, weight: 600, color: C.gold, align: 'center' });
      api.tex(ctx, '同侧法：虚线 $v_{\\text{波}}$ 只是标注桥梁（质点不水平移动），与 $v_{\\text{质点}}$ 必在曲线同一侧', 180, 745, { size: 23, weight: 600, color: C.ink });
    }

    // 绘制 A、B、C 三质点（统一使用 3D 高光球体）
    for (const [pt, col, c0, c1] of [
      [ptA, C.accent, '#E0485A', '#7A0E1A'],
      [ptB, C.blue,   '#60A5FA', '#1D4ED8'],
      [ptC, C.gold,   '#F2B84B', '#8A5A12'],
    ]) {
      drawSphere(ctx, pt.x, pt.y, 13, c0, c1);
      api.tex(ctx, `$${pt.label}$`, pt.x - 28, pt.y - 12, { size: 24, weight: 700, color: col });
    }

    for (const r of D_PILLS) drawPill(ctx, r, m === r.id);
  }

  // ── 渲染幕 2：波的多解问题（黄夫人《机械波》P424 两道经典母题实战黑板） ──
  function renderMultiSol(ctx, T) {
    const off = curMulOff(T);
    const dir = curMulDir(T);
    const nVal = curMulN(T);
    const lim = curLimit(T);
    const sn = curSpaceN(T);
    const snInt = curSpaceTarget(T);

    // ════════════════════════════════════════════════════════════════════
    // 上半区：例题 1（给双波形图 y-x → 平移图像找 Δx₀ + nλ）
    // ════════════════════════════════════════════════════════════════════
    ctx.save();
    ctx.fillStyle = 'rgba(245,220,196,.48)';
    ctx.strokeStyle = C.line; ctx.lineWidth = 2;
    roundRect(ctx, 108, 72, 1280, 122, 16);
    ctx.fill(); ctx.stroke();
    ctx.restore();

    api.tex(ctx, '例题 1（双波形图 $\\to$ 平移找 $\\Delta x$）：实线为 $t=0$ 波形，虚线为 $t=0.5\\,\\mathrm{s}$ 波形（固定值：$\\lambda=4\\,\\mathrm{m},\\ \\Delta t=0.5\\,\\mathrm{s}$）', 128, 108, { size: 22, weight: 700, color: C.ink });
    api.tex(ctx, '(1) 沿 $+x$ 向右传求波速 $v$？   (2) 沿 $-x$ 向左传求波速 $v$？   (3) 若方向未知、已知 $v=14\\,\\mathrm{m/s}$，求传播方向？', 128, 144, { size: 20, weight: 600, color: C.ink2 });

    // 判断是否精准重合（off ≡ 0.25 mod 1）
    const mod1 = ((off % 1) + 1) % 1;
    const matched = Math.min(Math.abs(mod1 - 0.25), Math.abs(mod1 - 1.25)) < 0.03;

    // 实时解题演算（λ = 4m, Δt = 0.5s）
    const sol1 = multiSolTime(nVal, { lambda: 4, dt: 0.5, fracRight: 0.25, dir });
    const isHit14 = matched && dir < 0 && nVal === 1; // 向左传 n=1 时 v = 8×1+6 = 14 m/s！
    let statusStr;
    if (matched) {
      if (dir > 0) {
        statusStr = `解 (1) 向右传：$\\Delta x=4n+1=${sol1.dx.toFixed(0)}\\,\\mathrm{m}\\Rightarrow v_{\\text{右}}=\\frac{4n+1}{0.5}=(8n+2)\\,\\mathrm{m/s}$；$n=${nVal}\\Rightarrow v=${sol1.v.toFixed(0)}\\,\\mathrm{m/s}$`;
      } else {
        const hit3 = isHit14 ? ' $\\longrightarrow$ 命中 (3) 沿 $-x$ 负方向！' : '';
        statusStr = `解 (2) 向左传：$\\Delta x=4n+3=${sol1.dx.toFixed(0)}\\,\\mathrm{m}\\Rightarrow v_{\\text{左}}=\\frac{4n+3}{0.5}=(8n+6)\\,\\mathrm{m/s}$；$n=${nVal}\\Rightarrow v=${sol1.v.toFixed(0)}\\,\\mathrm{m/s}$${hit3}`;
      }
    } else {
      statusStr = `动手平移：当前${off >= 0 ? '向右' : '向左'}拖了 $${(Math.abs(off) * 4).toFixed(1)}\\,\\mathrm{m}\\;(${Math.abs(off).toFixed(2)}\\lambda)$ —— 拖到与蓝虚线重合或点下方按钮求解`;
    }
    api.tex(ctx, statusStr, 128, 180, { size: 20, weight: 700, color: isHit14 ? C.accent : matched ? C.green : C.gold });

    // 坐标轴与 0 ~ 6 m 刻度（1m = 180px，λ = 4m = 720px）
    drawArrow(ctx, M_X0 - 16, M_Y1, M_X1 + 36, M_Y1, C.ink3, 2);
    drawArrow(ctx, M_X0, M_Y1 + M_A1 + 26, M_X0, M_Y1 - M_A1 - 28, C.ink3, 2);
    api.tex(ctx, '$y/\\mathrm{cm}$', M_X0 + 12, M_Y1 - M_A1 - 14, { size: 18, weight: 600, color: C.ink3 });
    api.tex(ctx, '$x/\\mathrm{m}$', M_X1 + 42, M_Y1 + 6, { size: 18, weight: 600, color: C.ink3 });
    for (let xm = 0; xm <= 6; xm++) {
      const px = M_X0 + xm * (M_LAM1 / 4);
      ctx.save();
      ctx.strokeStyle = C.ink3; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px, M_Y1 - 6); ctx.lineTo(px, M_Y1 + 6); ctx.stroke();
      ctx.restore();
      api.tex(ctx, `$${xm}$`, px, M_Y1 + 26, { size: 18, weight: 600, color: C.ink2, align: 'center' });
    }

    const yM1 = (x, o) => M_Y1 - M_A1 * Math.sin(TWO_PI * ((x - M_X0) / M_LAM1 - o));

    // 蓝虚线（t = 0.5 s 目标波形，右偏 1m = 1/4λ）
    ctx.save();
    ctx.strokeStyle = matched ? C.green : C.blue;
    ctx.lineWidth = matched ? 5.5 : 3.8;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    for (let x = M_X0; x <= M_X1; x += 4) {
      const y = yM1(x, 0.25);
      if (x === M_X0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    // 原始 t = 0 淡影
    if (Math.abs(off) > 0.03) {
      ctx.save();
      ctx.strokeStyle = 'rgba(46,21,25,.18)'; ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let x = M_X0; x <= M_X1; x += 4) {
        const y = yM1(x, 0);
        if (x === M_X0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 实线（可拖）
    ctx.save();
    ctx.strokeStyle = matched ? C.green : C.ink;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    for (let x = M_X0; x <= M_X1; x += 4) {
      const y = yM1(x, off);
      if (x === M_X0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    // 追踪波峰位移箭头（向右传看 x=1m 波峰右移 1m→2m；向左传看 x=5m 波峰左移 3m→2m，完全落在轴中央且不压 y/cm）
    const useLeftPeak = off < -0.03;
    const pk0 = M_X0 + (useLeftPeak ? 1.25 : 0.25) * M_LAM1;
    const visOff = useLeftPeak ? Math.max(-0.75, ((off % 1) - 1) % 1) : Math.min(1.0, off);
    const pkNow = Math.max(M_X0 + 36, Math.min(M_X1 - 16, pk0 + visOff * M_LAM1));
    drawSphere(ctx, pkNow, M_Y1 - M_A1, 11, '#E0485A', '#7A0E1A');
    if (Math.abs(pkNow - pk0) > 16) {
      drawSphere(ctx, pk0, M_Y1 - M_A1, 7, 'rgba(184,29,44,.45)', 'rgba(122,14,26,.45)');
      drawArrow(ctx, pk0, M_Y1 - M_A1 - 20, pkNow, M_Y1 - M_A1 - 20, C.accent, 3.2);
      const lbl = nVal > 0
        ? `$\\Delta x=${nVal}\\lambda+${useLeftPeak ? 3 : 1}=${sol1.dx.toFixed(0)}\\,\\mathrm{m}$`
        : `$\\Delta x_0=${useLeftPeak ? 3 : 1}\\,\\mathrm{m}\\;(\\frac{${useLeftPeak ? 3 : 1}}{4}\\lambda)$`;
      api.tex(ctx, lbl, (pk0 + pkNow) / 2, M_Y1 - M_A1 - 28, { size: 19, weight: 700, color: C.accent, align: 'center' });
    }

    for (const b of M_BTNS) {
      const active = (b.id === 'dir_r' && dir > 0 && matched)
        || (b.id === 'dir_l' && dir < 0 && matched)
        || (b.id === `n${nVal}` && matched)
        || (b.id === 'limit' && lim);
      const disabled = lim && (b.id === 'n1' || b.id === 'n2');
      drawPill(ctx, b, active, disabled);
    }

    // 分隔线
    ctx.save();
    ctx.strokeStyle = C.line; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(108, 526); ctx.lineTo(1388, 526); ctx.stroke();
    ctx.restore();

    // ════════════════════════════════════════════════════════════════════
    // 下半区：例题 2（给双振动图 y-t → 平移图像找 Δt₀ + nT ↔ 空间塞 n 个波长）
    // ════════════════════════════════════════════════════════════════════
    ctx.save();
    ctx.fillStyle = 'rgba(245,220,196,.48)';
    ctx.strokeStyle = C.line; ctx.lineWidth = 2;
    roundRect(ctx, 108, 540, 1280, 114, 16);
    ctx.fill(); ctx.stroke();
    ctx.restore();

    api.tex(ctx, '例题 2（双振动图 $\\to$ 平移找 $\\Delta t$）：$P、Q$ 相距 $\\Delta x=10\\,\\mathrm{m}$，波先传到 $P$，传到 $Q$ 时开始计时，振动图如下（固定值：$T=6\\,\\mathrm{s}$）', 128, 576, { size: 21, weight: 700, color: C.ink });
    const spSol = multiSolSpace(snInt, { dx: 10, T: 6, frac: 2 / 3 });
    api.tex(ctx, `解：$\\Delta t_0=4\\,\\mathrm{s}\\;(\\frac{2}{3}T)\\Rightarrow \\Delta t=(6n+4)\\,\\mathrm{s}\\Rightarrow v=\\frac{\\Delta x}{\\Delta t}=\\frac{10}{6n+4}=\\frac{5}{3n+2}\\,\\mathrm{m/s}$；当前 $n=${snInt}\\Rightarrow \\Delta t=${spSol.dt.toFixed(0)}\\,\\mathrm{s},\\ v=${spSol.v.toFixed(2)}\\,\\mathrm{m/s},\\ \\lambda=${spSol.lambda.toFixed(2)}\\,\\mathrm{m}$`, 128, 616, { size: 20, weight: 700, color: C.accent });

    // ── 左图：黄夫人原题 P（实线）、Q（虚线）双振动图像 y-t（0 ~ 9s，T = 6s） ──
    const VX0 = 140, VX1 = 620, VY = 788, VA = 62;
    const tToX = t => VX0 + (t / 9) * (VX1 - VX0);
    drawArrow(ctx, VX0 - 12, VY, VX1 + 26, VY, C.ink3, 2);
    drawArrow(ctx, VX0, VY + VA + 22, VX0, VY - VA - 32, C.ink3, 2);
    api.tex(ctx, '① 振动图平移找 $\\Delta t_0=4\\,\\mathrm{s}$', VX0 + 14, VY - VA - 40, { size: 20, weight: 700, color: C.ink });
    api.tex(ctx, '$t/\\mathrm{s}$', VX1 + 32, VY + 6, { size: 18, weight: 600, color: C.ink3 });
    for (let ts = 0; ts <= 9; ts++) {
      const tx = tToX(ts);
      ctx.save();
      ctx.strokeStyle = C.ink3; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(tx, VY - 5); ctx.lineTo(tx, VY + 5); ctx.stroke();
      ctx.restore();
      if (ts > 0) api.tex(ctx, `$${ts}$`, tx, VY + 24, { size: 16, weight: 600, color: C.ink2, align: 'center' });
    }
    // P 实线：y_P(t) = A sin(2π(t - 4)/6)（t=4s 时向上过平衡位置，与 Q 在 t=0 状态相同）
    ctx.save();
    ctx.strokeStyle = C.accent; ctx.lineWidth = 3.8;
    ctx.beginPath();
    for (let px = VX0; px <= VX1; px += 3) {
      const t = ((px - VX0) / (VX1 - VX0)) * 9;
      const y = VY - VA * Math.sin(TWO_PI * (t - 4) / 6);
      if (px === VX0) ctx.moveTo(px, y); else ctx.lineTo(px, y);
    }
    ctx.stroke();
    ctx.restore();
    // Q 虚线：y_Q(t) = A sin(2π t / 6)（t=0 刚向上起振）
    ctx.save();
    ctx.strokeStyle = C.blue; ctx.lineWidth = 3.5; ctx.setLineDash([9, 6]);
    ctx.beginPath();
    for (let px = VX0; px <= VX1; px += 3) {
      const t = ((px - VX0) / (VX1 - VX0)) * 9;
      const y = VY - VA * Math.sin(TWO_PI * t / 6);
      if (px === VX0) ctx.moveTo(px, y); else ctx.lineTo(px, y);
    }
    ctx.stroke();
    ctx.restore();
    // 标注 Q(t=0) 向右平移 Δt0 = 4s 到 P(t=4s)
    const xQ0 = tToX(0), xP4 = tToX(4);
    drawSphere(ctx, xQ0, VY, 8, '#60A5FA', '#1D4ED8');
    drawSphere(ctx, xP4, VY, 8, '#E0485A', '#7A0E1A');
    drawArrow(ctx, xQ0 + 6, VY - 22, xP4 - 6, VY - 22, C.gold, 3);
    api.tex(ctx, '$\\Delta t_0=4\\,\\mathrm{s}=\\frac{2}{3}T$', (xQ0 + xP4) / 2 + 12, VY - 30, { size: 17, weight: 700, color: C.gold, align: 'center' });
    api.tex(ctx, '$P$ (实线)', tToX(5.5), VY - VA - 8, { size: 17, weight: 700, color: C.accent, align: 'center' });
    api.tex(ctx, '$Q$ (虚线)', tToX(1.5), VY - VA - 8, { size: 17, weight: 700, color: C.blue, align: 'center' });

    // ── 右图：对应空间波形（锁死 PQ = 10 m，中间塞入 n + 2/3 个波长） ──
    drawArrow(ctx, S_X0 - 35, S_Y, S_X1 + 45, S_Y, C.ink3, 2);
    api.tex(ctx, `② 空间等价：$PQ=10\\,\\mathrm{m}=(${snInt}+\\frac{2}{3})\\lambda$`, S_X0 + 10, S_Y - S_A - 32, { size: 20, weight: 700, color: C.ink });
    const periods = sn + 2 / 3;
    const lamPx = (S_X1 - S_X0) / periods;
    // t=0 时 Q(x=S_X1) 刚向上起振（下坡），故 y(x) = -S_A * sin(2π(x - S_X1)/lamPx)
    ctx.save();
    ctx.strokeStyle = C.ink; ctx.lineWidth = 4; ctx.beginPath();
    for (let x = S_X0 - 20; x <= S_X1 + 20; x += 3) {
      const y = S_Y - (-S_A * Math.sin(TWO_PI * (x - S_X1) / lamPx));
      if (x === S_X0 - 20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    const pY = S_Y - (-S_A * Math.sin(TWO_PI * (S_X0 - S_X1) / lamPx)), qY = S_Y;
    for (const [px, py, lbl, col, c0, c1] of [
      [S_X0, pY, '$P\\;(x=0)$', C.accent, '#E0485A', '#7A0E1A'],
      [S_X1, qY, '$Q\\;(10\\,\\mathrm{m},\\text{起振}\\uparrow)$', C.blue, '#60A5FA', '#1D4ED8'],
    ]) {
      ctx.save();
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.moveTo(px, S_Y - S_A - 14); ctx.lineTo(px, S_Y + S_A + 14); ctx.stroke();
      ctx.restore();
      drawSphere(ctx, px, py, 12, c0, c1);
      api.tex(ctx, lbl, px, S_Y + S_A + 34, { size: 18, weight: 700, color: col, align: 'center' });
    }
    drawArrow(ctx, S_X1, qY, S_X1, qY - 52, C.blue, 4);

    for (const b of S_BTNS) drawPill(ctx, b, Number(b.id[2]) === snInt);
  }

  // ── 红虚线 / 脉动光环手势引导（和 wave.js 同款视觉语言） ──
  function drawHint(ctx, T, k) {
    const id = api?.stepId;
    if (!id) return;
    const pulse = 0.5 + 0.5 * Math.sin(T * 4);
    const ring = (x, y, r) => {
      ctx.save();
      ctx.strokeStyle = `rgba(184,29,44,${(0.45 + 0.4 * pulse) * k})`;
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -T * 36;
      ctx.beginPath(); ctx.arc(x, y, r + 8 * pulse, 0, TWO_PI); ctx.stroke();
      ctx.restore();
    };
    const ghost = pts => {
      ctx.save();
      ctx.strokeStyle = `rgba(184,29,44,${(0.45 + 0.35 * pulse) * k})`;
      ctx.lineWidth = 5;
      ctx.setLineDash([10, 10]);
      ctx.lineDashOffset = -T * 42;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
      ctx.restore();
    };
    const box = r => {
      ctx.save();
      ctx.strokeStyle = `rgba(184,29,44,${(0.5 + 0.4 * pulse) * k})`;
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -T * 38;
      roundRect(ctx, r.x - 6, r.y - 6, r.w + 12, r.h + 12, (r.h + 12) / 2);
      ctx.stroke();
      ctx.restore();
    };

    if (id === 'pull') {
      ring(BI_OX, BI_OY, 34);
      ghost([[BI_OX, BI_OY - 18], [BI_OX, BI_OY - 125]]);
    } else if (id === 'm_shift') {
      box(D_PILLS[0]);
      ghost([[D_X0 + 340, D_Y0 - 150], [D_X0 + 540, D_Y0 - 150]]);
    } else if (id === 'm_same') {
      box(D_PILLS[1]);
    } else if (id === 'drag_right') {
      box(M_BTNS[0]);
      ghost([[M_X0 + 240, M_Y1 - 108], [M_X0 + 400, M_Y1 - 108]]);
    } else if (id === 'drag_left') {
      box(M_BTNS[1]);
      ghost([[M_X0 + 420, M_Y1 - 108], [M_X0 + 230, M_Y1 - 108]]);
    } else if (id === 'period_n') {
      box(M_BTNS[3]);
    } else if (id === 'space_n') {
      box(S_BTNS[1]);
    }
  }

  function onStep(a, s, T, fromTruncate) {
    if (fromTruncate || a !== 0) return;
    const stId = acts[0]?.steps[s]?.id;
    if (stId === 'm_shift' && !has('ext_s1', T)) ev.push({ t: T, type: 'ext_s1' });
    if (stId === 'drag_right' && part !== 'm5' && !has('ext_s2', T)) ev.push({ t: T, type: 'ext_s2' });
  }

  function render(ctx, T, { hint }) {
    if (part === 'm5') {
      renderMultiSol(ctx, T);
      if (hint > 0) drawHint(ctx, T, Math.min(1, hint));
      return;
    }
    const k1 = fade(T, 'ext_s1', 0.55), k2 = part === 'm2' ? 0 : fade(T, 'ext_s2', 0.55);
    const a0 = 1 - k1, a1 = k1 * (1 - k2), a2 = k2;
    if (a0 > 0.01) { ctx.save(); ctx.globalAlpha *= a0; renderBiWave(ctx, T); ctx.restore(); }
    if (a1 > 0.01) { ctx.save(); ctx.globalAlpha *= a1; renderDirMethods(ctx, T); ctx.restore(); }
    if (a2 > 0.01) { ctx.save(); ctx.globalAlpha *= a2; renderMultiSol(ctx, T); ctx.restore(); }
    if (hint > 0) drawHint(ctx, T, Math.min(1, hint));
  }

  // ── 翻页笔自动代做 ──
  const tapAt = (x, y) => [{ at: 0, type: 'down', x, y }, { at: 0.08, type: 'up', x, y }];
  const path = (pts, dur) => {
    const n = Math.max(8, Math.round(dur * 60)), out = [{ at: 0, type: 'down', x: pts(0)[0], y: pts(0)[1] }];
    for (let k = 1; k <= n; k++) { const [x, y] = pts(k / n); out.push({ at: dur * k / n, type: 'move', x, y }); }
    const [xe, ye] = pts(1); out.push({ at: dur + 0.02, type: 'up', x: xe, y: ye }); return out;
  };
  const Wr = (id, write, note = '') => ({ id, kind: 'write', write, hint: '点右侧板书区写下结论', note });

  const stepsM2 = [
    { id: 'pull', hint: '抓住中间红球向上一拉（触发「砸瓦鲁多」慢动作逐颗看起振 ↑）', note: '波源在中央，慢动作下每一颗质点刚被带动的第一下都向上（与波源一致）', auto: () => [{ at: 0.02, call: () => triggerBiWave(api.T, 1, false) }] },
    Wr('w_init', '起振方向：介质中所有质点的起振方向都与波源相同；同介质双向波关于波源对称。'),
    { id: 'm_shift', hint: '向右拖动波形（或点「① 平移法」）', note: '先看传播本质：顺传播方向移 $\\frac{1}{4}\\lambda$ 是未来，逆方向倒车是过去', auto: () => tapAt(D_PILLS[0].x + 140, D_PILLS[0].y + 30) },
    { id: 'm_same',  hint: '点「② 同侧法」', note: '做题速判：$v_{\\text{波}}$ 与 $v_{\\text{质点}}$ 在曲线同一侧', auto: () => tapAt(D_PILLS[1].x + 120, D_PILLS[1].y + 30) },
    Wr('w_dir', '判振动方向：①平移法（传播本质，顺移未来/倒移过去）；②同侧法（速判：$v_{\\text{波}}$ 与 $v_{\\text{质点}}$ 在曲线同侧）。'),
  ];
  const stepsM5 = [
    { id: 'drag_right', hint: '例题 1(1)：把实线向右拖 1m (+1/4λ) 重合虚线（或点「(1) 向右 +1/4λ」）', note: '例题1(1) 向右传：平移 $\\Delta x_0=1\\,\\mathrm{m}=\\frac{1}{4}\\lambda\\Rightarrow v_{\\text{右}}=(8n+2)\\,\\mathrm{m/s}$', auto: () => tapAt(M_BTNS[0].x + 80, M_BTNS[0].y + 26) },
    { id: 'drag_left',  hint: '例题 1(2)：把实线向左拖 3m (−3/4λ) 重合虚线（或点「(2) 向左 −3/4λ」）', note: '例题1(2) 向左传：平移 $\\Delta x_0=3\\,\\mathrm{m}=\\frac{3}{4}\\lambda\\Rightarrow v_{\\text{左}}=(8n+6)\\,\\mathrm{m/s}$', auto: () => tapAt(M_BTNS[1].x + 80, M_BTNS[1].y + 26) },
    { id: 'period_n',   hint: '例题 1(3)：点「n = 1」验证向左传 n=1 时 v = 14 m/s（或点「特例: T > Δt」）', note: '例题1(3) 当向左传且 $n=1$ 时 $v=8\\times1+6=14\\,\\mathrm{m/s}$，故波沿 $x$ 轴负方向传', auto: () => tapAt(M_BTNS[3].x + 50, M_BTNS[3].y + 26) },
    { id: 'space_n',    hint: '例题 2：点下方「n = 1 (Δt = 10s)」看振动图时间多解与 PQ 间塞波长', note: '例题2 振动图平移 $\\Delta t_0=4\\,\\mathrm{s}=\\frac{2}{3}T\\Rightarrow \\Delta t=6n+4\\,\\mathrm{s},\\ v=\\frac{5}{3n+2}\\,\\mathrm{m/s}$', auto: () => tapAt(S_BTNS[1].x + 90, S_BTNS[1].y + 26) },
    Wr('w_multi', '多解三步法：①先写 $v=\\frac{\\Delta x}{\\Delta t}=\\frac{\\lambda}{T}$ 代入固定值；②波形图平移找 $\\Delta x_0$，振动图平移找 $\\Delta t_0$；③加周期性 $+n\\lambda$ 或 $+nT$ 代入公式。'),
  ];
  const acts = part === 'm2'
    ? [{ name: '模块二 · 起振方向与判向（平移法·同侧法）', steps: stepsM2 }]
    : part === 'm5'
      ? [{ name: '模块五 · 波的多解问题', steps: stepsM5 }]
      : [{ name: '起振方向、判向与波的多解', steps: [...stepsM2, ...stepsM5] }];

  return {
    acts, sim, render, hit, grab, drag, release, tap, onStep, truncate, notesX: 1460,
    attach(x) { api = x; },
  };
}
