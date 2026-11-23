// 「机械波 · 扩展知识点」手势黑板（接入 wave.js 之后，同一画风、同一套板书与手势体验）
//   幕 0：起振方向与双向波（中间红球波源向上一拉 → 向左右对称传开 → 标出波前起振方向）
//   幕 1：四种方法判方向 · ±T/4 波形（带动法 / 同侧法 / 上下坡法 / 拖动平移画 ±T/4 虚线波）
//   幕 2：波的多解问题（上半：实线拖向右 1/4λ、向左 3/4λ、切 n=0,1,2 与 T>Δt 开关；下半：P、Q 锁死挤压空间波数 n）
import { TWO_PI, waveState, multiSolTime, multiSolSpace } from './wave_math.js';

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

// 幕 1：四法判向波形参数
const D_X0 = 120, D_X1 = 1320, D_Y0 = 460, D_AMP = 130, D_LAM = 680;
const D_PILLS = [
  { id: 'drive', label: '① 带动法', x: 180, y: 830, w: 220, h: 64 },
  { id: 'same',  label: '② 同侧法', x: 430, y: 830, w: 220, h: 64 },
  { id: 'slope', label: '③ 上下坡法', x: 680, y: 830, w: 240, h: 64 },
  { id: 'shift', label: '④ 平移法 (±T/4)', x: 950, y: 830, w: 290, h: 64 },
];

// 幕 2：多解参数（上半：时间+双向；下半：空间周期）
const M_X0 = 120, M_X1 = 1320, M_Y1 = 305, M_A1 = 88, M_LAM1 = 440;
const M_BTNS = [
  { id: 'dir_r', label: '向右 +1/4λ', x: 120, y: 446, w: 195, h: 54 },
  { id: 'dir_l', label: '向左 −3/4λ', x: 330, y: 446, w: 195, h: 54 },
  { id: 'n0',    label: 'n = 0',      x: 555, y: 446, w: 112, h: 54 },
  { id: 'n1',    label: 'n = 1',      x: 682, y: 446, w: 112, h: 54 },
  { id: 'n2',    label: 'n = 2',      x: 809, y: 446, w: 112, h: 54 },
  { id: 'limit', label: '条件: T > Δt', x: 955, y: 446, w: 230, h: 54 },
];
const S_X0 = 240, S_X1 = 1200, S_Y = 774, S_A = 74;
const S_BTNS = [
  { id: 'sn0', label: 'n = 0 (3/4λ)',  x: 240, y: 904, w: 220, h: 54 },
  { id: 'sn1', label: 'n = 1 (7/4λ)',  x: 490, y: 904, w: 220, h: 54 },
  { id: 'sn2', label: 'n = 2 (11/4λ)', x: 740, y: 904, w: 235, h: 54 },
];

export function waveExtBoard({ part = 'all' } = {}) {
  let api = null;
  let ev = [];
  // 双向波实时延迟队列（和 wave.js 同款物理引擎，手拉即传波、松手无缝衔接简谐，零顿挫）
  let biSrcS = [];
  let biSrc = { uy: 0, vy: 0, fy: 0, grab: false, motor: null };
  // 交互拖拽瞬态
  let dirDrag = { on: false, x0: 0, baseShift: 0, liveShift: 0 };
  let mulDrag = { on: false, x0: 0, baseOff: 0, liveOff: 0 };

  const last = (type, T) => { let r = null; for (const e of ev) if (e.type === type && e.t <= T) r = e; return r; };
  const has = (type, T) => !!last(type, T);
  const sampleAt = (arr, t) => {
    if (!arr.length || t < arr[0].t) return 0;
    if (t >= arr[arr.length - 1].t) return arr[arr.length - 1].uy;
    let lo = 0, hi = arr.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; arr[m].t <= t ? lo = m : hi = m; }
    const A = arr[lo], B = arr[hi], p = (t - A.t) / (B.t - A.t || 1);
    return A.uy + (B.uy - A.uy) * p;
  };
  const biU = (k, T) => sampleAt(biSrcS, T - Math.abs(k) * BI_DLY);
  const sp = (t, resp = 0.45) => { if (t <= 0) return 0; const w = TWO_PI / resp; return 1 - (1 + w * t) * Math.exp(-w * t); };
  const fade = (T, type, resp = 0.55) => { const e = last(type, T); return e ? sp(T - e.t, resp) : 0; };
  const stageOf = T => (part === 'm5' ? 2 : has('ext_s2', T) ? 2 : has('ext_s1', T) ? 1 : 0);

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

  function sim(dt, T) {
    if (biSrc.grab) {
      [biSrc.uy, biSrc.vy] = followSmooth(biSrc.uy, biSrc.vy, biSrc.fy, dt, 10, 480);
    } else if (biSrc.motor) {
      [biSrc.uy, biSrc.vy] = evalBiMotor(biSrc.motor, T);
    } else {
      [biSrc.uy, biSrc.vy] = followSmooth(biSrc.uy, biSrc.vy, 0, dt, 6, 480);
    }
    if (biSrc.grab || biSrc.motor || Math.abs(biSrc.uy) > 0.05 || Math.abs(biSrc.vy) > 0.5 || biSrcS.length) {
      biSrcS.push({ t: T, uy: biSrc.uy });
      while (biSrcS.length > 2 && biSrcS[1].t < T - 90) biSrcS.shift();
    }
  }

  // ── 命中检测 ──
  const inRect = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  function hit(x, y, T) {
    const stg = stageOf(T);
    if (stg === 0) {
      const oy = BI_OY - biU(0, T);
      if (Math.hypot(x - BI_OX, y - oy) < 80) return 'bi_src';
    }
    if (stg === 1 && y > D_Y0 - D_AMP - 70 && y < D_Y0 + D_AMP + 70 && x > D_X0 - 20 && x < D_X1 + 20) return 'dir_wave';
    if (stg === 2 && y > M_Y1 - M_A1 - 55 && y < M_Y1 + M_A1 + 55 && x > M_X0 - 20 && x < M_X1 + 20) return 'mul_wave';
    return null;
  }

  function grab(h, x, y, T) {
    if (h === 'bi_src') {
      biSrc.grab = true; biSrc.motor = null; biSrc.fy = biSrc.uy;
      if (!has('bi_start', T)) ev.push({ t: T, type: 'bi_start' });
    }
    if (h === 'dir_wave') dirDrag = { on: true, x0: x, baseShift: curDirShift(T), liveShift: curDirShift(T) };
    if (h === 'mul_wave') mulDrag = { on: true, x0: x, baseOff: curMulOff(T), liveOff: curMulOff(T) };
  }

  function drag(h, x, y) {
    if (h === 'bi_src') biSrc.fy = Math.max(-BI_AMP, Math.min(BI_AMP, BI_OY - y));
    if (h === 'dir_wave') dirDrag.liveShift = Math.max(-0.5, Math.min(0.5, dirDrag.baseShift + (x - dirDrag.x0) / D_LAM));
    if (h === 'mul_wave') mulDrag.liveOff = Math.max(-1.75, Math.min(2.25, mulDrag.baseOff + (x - mulDrag.x0) / M_LAM1));
  }

  function release(h, T) {
    if (h === 'bi_src') {
      biSrc.grab = false;
      const u0 = biSrc.uy, v0 = biSrc.vy;
      const firstMove = biSrcS.find(p => Math.abs(p.uy) > 4);
      const dir = firstMove ? (firstMove.uy >= 0 ? 1 : -1) : (u0 >= 0 ? 1 : -1);
      const A = Math.min(BI_AMP, Math.max(95, Math.abs(u0)));
      // 位置与速度 C¹ 双连续接棒 + 频率平滑滑行到 BI_T，快摇松手零顿挫
      const rec = biSrcS.filter(p => p.t > T - 4), zc = [];
      for (let k = 1; k < rec.length; k++) if ((rec[k - 1].uy > 0) !== (rec[k].uy > 0) && Math.abs(rec[k].uy - rec[k - 1].uy) > 0.3) zc.push(rec[k].t);
      const Praw = zc.length >= 2 ? 2 * (zc[zc.length - 1] - zc[0]) / (zc.length - 1) : BI_T;
      const P0 = Math.min(2.6, Math.max(0.95, Praw));
      let w0 = TWO_PI / P0;
      const room = Math.sqrt(Math.max(400, BI_AMP * BI_AMP - u0 * u0));
      if (Math.abs(v0) / w0 > room) w0 = Math.min(TWO_PI / 0.72, Math.abs(v0) / room);
      const A0 = Math.hypot(u0, v0 / w0);
      const ph = A0 > 0.5 ? Math.atan2(u0, v0 / w0) : (dir > 0 ? 0 : PI);
      const m = { t0: T, A, P: BI_T, ph, A0: A0 > 0.5 ? A0 : 0, w0 };
      biSrc.motor = m;
      ev.push({ t: T, type: 'bi_pull', dir, ...m });
      api.done('pull');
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
      if (has('bi_pull', T) && x < 1420) {
        ev.push({ t: T, type: 'bi_fronts' });
        api.done('fronts');
      } else if (!has('bi_pull', T) && Math.hypot(x - BI_OX, y - BI_OY) < 110) {
        const m = { t0: T, A: BI_AMP, P: BI_T, ph: 0, A0: 0, w0: TWO_PI / BI_T };
        biSrc.motor = m;
        if (!has('bi_start', T)) ev.push({ t: T, type: 'bi_start' });
        ev.push({ t: T, type: 'bi_pull', dir: 1, ...m });
        api.done('pull');
      }
      return;
    }
    if (stg === 1) {
      for (const b of D_PILLS) {
        if (inRect(x, y, b)) {
          ev.push({ t: T, type: 'method', m: b.id });
          if (b.id === 'drive') api.done('m_drive');
          if (b.id === 'same') api.done('m_same');
          if (b.id === 'slope') api.done('m_slope');
          if (b.id === 'shift') {
            const prev = curDirShift(T);
            const next = Math.abs(prev - 0.25) < 0.05 ? -0.25 : 0.25;
            ev.push({ t: T, type: 'dshift', from: prev, to: next });
            api.done('m_shift');
          }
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
    const dts = ls && ls0 && ls.t > ls0.t ? ls.t - ls0.t : 0;
    const lm = last('bi_pull', t);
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
    ctx.fillStyle = disabled ? C.ink3 : (active ? '#fff' : C.ink);
    ctx.font = `600 22px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(r.label, r.x + r.w / 2, r.y + r.h / 2 + 1);
    if (disabled) {
      ctx.strokeStyle = C.ink3; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(r.x + 18, r.y + r.h / 2); ctx.lineTo(r.x + r.w - 18, r.y + r.h / 2); ctx.stroke();
    }
    ctx.restore();
  }

  // ── 渲染幕 0：起振方向与双向波（与第 1 幕完全一体的 3D 高光球体 + 锯齿小弹簧 + 实时延迟传波） ──
  function renderBiWave(ctx, T) {
    const startE = last('bi_start', T) ?? last('bi_pull', T);
    const pullE = last('bi_pull', T);
    const showFronts = has('bi_fronts', T);
    const dt = startE ? Math.max(0, T - startE.t) : 0;
    const dir = pullE ? pullE.dir : 1;

    api.tex(ctx, '波源 $O$ 在中央：同时向左右两侧传播', 120, 128, { size: 30, weight: 700, color: C.ink });
    api.tex(ctx, pullE ? '所有质点刚被带动时的方向，都重复波源的起振方向' : '抓住中间红球往上拉一下再松手', 120, 174, { size: 22, color: C.ink3 });

    // 平衡位置参考线
    ctx.save();
    ctx.strokeStyle = 'rgba(151,129,124,.28)'; ctx.lineWidth = 2; ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.moveTo(BI_OX - BI_N * BI_GAP - 30, BI_OY); ctx.lineTo(BI_OX + BI_N * BI_GAP + 30, BI_OY); ctx.stroke();
    ctx.restore();

    // 中央对称轴
    if (showFronts) {
      ctx.save();
      ctx.strokeStyle = 'rgba(184,29,44,.22)'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]);
      ctx.beginPath(); ctx.moveTo(BI_OX, 250); ctx.lineTo(BI_OX, 760); ctx.stroke();
      ctx.restore();
    }

    // 计算全部 2*BI_N + 1 颗质点位置（严格由延迟队列 biU(k, T) 驱动，零顿挫）
    const pts = [];
    for (let k = -BI_N; k <= BI_N; k++) {
      pts.push({ k, x: BI_OX + k * BI_GAP, y: BI_OY - biU(k, T) });
    }

    // 锯齿小弹簧（与第 1 幕完全同款）
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(107,107,115,.75)'; ctx.lineWidth = 2;
    for (let i = 0; i + 1 < pts.length; i++) {
      zig(ctx, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
    }
    ctx.restore();

    // 波前索引（若已启动）
    const frontIdx = startE ? Math.min(BI_N, Math.round((dt * BI_V) / BI_GAP)) : -1;

    // 3D 立体金属质点球（由外向内绘制，最后画中央大红波源）
    for (const p of pts) {
      if (p.k === 0) continue;
      const isFront = showFronts && frontIdx > 0 && Math.abs(p.k) === frontIdx;
      if (isFront) drawSphere(ctx, p.x, p.y, 17, '#F2B84B', '#8A5A12');
      else drawSphere(ctx, p.x, p.y, 14, '#9FB2C2', '#3E5566');
    }
    const oPt = pts[BI_N];
    drawSphere(ctx, oPt.x, oPt.y, 22, '#E0485A', '#7A0E1A');

    api.tex(ctx, '波源 $O$', BI_OX, Math.max(oPt.y, BI_OY) + 66, { size: 24, weight: 700, color: C.accent, align: 'center' });

    // 波前标注与起振箭头
    if (startE) {
      const frontDist = Math.min(BI_N * BI_GAP, dt * BI_V);
      const lx = BI_OX - frontDist, rx = BI_OX + frontDist;
      drawArrow(ctx, BI_OX - 50, 275, BI_OX - 170, 275, C.blue, 4);
      drawArrow(ctx, BI_OX + 50, 275, BI_OX + 170, 275, C.blue, 4);
      api.tex(ctx, '向左传', BI_OX - 110, 250, { size: 21, weight: 600, color: C.blue, align: 'center' });
      api.tex(ctx, '向右传', BI_OX + 110, 250, { size: 21, weight: 600, color: C.blue, align: 'center' });

      if (showFronts && frontDist > 30) {
        const fy = BI_OY - biU(frontIdx, T);
        const ay0 = dir > 0 ? Math.min(BI_OY, fy) - 24 : Math.max(BI_OY, fy) + 24;
        const ay1 = ay0 + (dir > 0 ? -52 : 52);
        for (const fx of [lx, rx]) {
          drawArrow(ctx, fx, ay0, fx, ay1, C.accent, 5);
          api.tex(ctx, dir > 0 ? '起振 ↑' : '起振 ↓', fx, ay1 + (dir > 0 ? -18 : 28), { size: 22, weight: 700, color: C.accent, align: 'center' });
        }
      }
    }

    if (showFronts) {
      ctx.save();
      roundRect(ctx, 180, 745, 1120, 124, 18);
      ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.fill();
      ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
      api.tex(ctx, '① 所有质点的起振方向 = 波源起振方向（看波的最前沿即可秒判波源怎么起振）', 216, 788, { size: 23, weight: 600, color: C.ink });
      api.tex(ctx, '② 双向波必关于波源对称：同一个波源 $O$ 不可能既向上振又同时向下振', 216, 834, { size: 23, weight: 600, color: C.accent });
    }
  }

  // ── 渲染幕 1：四种方法判方向 + ±T/4 平移 ──
  function renderDirMethods(ctx, T) {
    const m = curMethod(T);
    const shift = curDirShift(T);

    api.tex(ctx, '判断质点振动方向：四种方法对照', 120, 120, { size: 30, weight: 700, color: C.ink });
    api.tex(ctx, '点下面四个胶囊切换方法；也可直接用手左右拖动波形画 $\\pm\\tfrac{T}{4}$ 虚线', 120, 166, { size: 22, color: C.ink3 });

    // 波传播方向总标
    drawArrow(ctx, 1110, 240, 1270, 240, C.blue, 5);
    api.tex(ctx, '波速 $v_{\\text{波}}$', 1190, 214, { size: 23, weight: 700, color: C.blue, align: 'center' });

    // 坐标轴
    drawArrow(ctx, D_X0 - 20, D_Y0, D_X1 + 30, D_Y0, C.ink3, 2.5);
    drawArrow(ctx, D_X0, D_Y0 + D_AMP + 55, D_X0, D_Y0 - D_AMP - 55, C.ink3, 2.5);
    api.tex(ctx, '$x$', D_X1 + 42, D_Y0 + 10, { size: 24, color: C.ink2 });
    api.tex(ctx, '$y$', D_X0 - 26, D_Y0 - D_AMP - 48, { size: 24, color: C.ink2 });

    const yAt = (px, sh = 0) => D_Y0 - D_AMP * Math.sin(TWO_PI * ((px - D_X0) / D_LAM - sh));

    // 上下坡法分段高亮
    if (m === 'slope') {
      for (let x = D_X0; x < D_X1 - 4; x += 6) {
        const st = waveState(x - D_X0, 0, { A: D_AMP, lambda: D_LAM, T: 2, dir: 1 });
        ctx.save();
        ctx.strokeStyle = st.slope > 0 ? 'rgba(37,99,235,.45)' : 'rgba(184,29,44,.45)';
        ctx.lineWidth = 14; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x, yAt(x)); ctx.lineTo(x + 7, yAt(x + 7)); ctx.stroke();
        ctx.restore();
      }
    }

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

    // 方法 ①：带动法（高亮左侧靠近波源的先振点 P'）
    if (m === 'drive') {
      for (const [pt, col, up] of [[ptA, C.accent, true], [ptB, C.blue, false]]) {
        const px2 = pt.x - 42, py2 = yAt(px2);
        ctx.save();
        ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.moveTo(px2, py2); ctx.lineTo(pt.x, py2); ctx.stroke();
        ctx.restore();
        drawSphere(ctx, px2, py2, 11, '#F2B84B', '#8A5A12');
        drawArrow(ctx, pt.x, pt.y, pt.x, pt.y + (up ? -72 : 72), col, 5);
        api.tex(ctx, `${pt.label}'(先振)`, px2 + (up ? 8 : -16), py2 + (up ? -28 : 34), { size: 20, weight: 600, color: C.gold, align: up ? 'center' : 'right' });
      }
      api.tex(ctx, '振动本质：后振质点重复靠近波源一侧的先振邻点（谁在前，就跟着谁走）', 180, 745, { size: 23, weight: 600, color: C.ink });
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

    // 方法 ③：上下坡法
    if (m === 'slope') {
      drawArrow(ctx, ptA.x, ptA.y, ptA.x, ptA.y - 74, C.accent, 5);
      drawArrow(ctx, ptB.x, ptB.y, ptB.x, ptB.y + 74, C.blue, 5);
      api.tex(ctx, '下坡上 ↑', ptA.x + 22, ptA.y - 54, { size: 23, weight: 700, color: C.accent });
      api.tex(ctx, '上坡下 ↓', ptB.x + 22, ptB.y + 62, { size: 23, weight: 700, color: C.blue });
      api.tex(ctx, '顺着波传播方向看：上坡段全向下，下坡段全向上（口诀：上坡下，下坡上）', 180, 745, { size: 23, weight: 600, color: C.ink });
    }

    // 方法 ④：平移法（支持手拖 ±T/4 未来/过去）
    if (m === 'shift' || Math.abs(shift) > 0.01) {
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

  // ── 渲染幕 2：波的多解问题（双向 + 时间周期 + 空间周期） ──
  function renderMultiSol(ctx, T) {
    const off = curMulOff(T);
    const dir = curMulDir(T);
    const nVal = curMulN(T);
    const lim = curLimit(T);
    const sn = curSpaceN(T);
    const snInt = curSpaceTarget(T);

    // ── 上半区：时间多解 + 双向传播 ──
    api.tex(ctx, '一、方向双向性 + 时间周期性（拖实线去重合蓝虚线）', 120, 106, { size: 27, weight: 700, color: C.ink });

    // 判断是否精准重合（off ≡ 0.25 mod 1）
    const mod1 = ((off % 1) + 1) % 1;
    const matched = Math.min(Math.abs(mod1 - 0.25), Math.abs(mod1 - 1.25)) < 0.03;

    // 轴线
    drawArrow(ctx, M_X0 - 16, M_Y1, M_X1 + 24, M_Y1, C.ink3, 2);
    const yM1 = (x, o) => M_Y1 - M_A1 * Math.sin(TWO_PI * ((x - M_X0) / M_LAM1 - o));

    // 蓝虚线（t2 时刻目标波形，右偏 1/4λ）
    ctx.save();
    ctx.strokeStyle = matched ? C.green : C.blue;
    ctx.lineWidth = matched ? 6 : 4;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    for (let x = M_X0; x <= M_X1; x += 4) {
      const y = yM1(x, 0.25);
      if (x === M_X0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    // 原始 t1 淡影（方便看出拖了多少波长）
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
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    for (let x = M_X0; x <= M_X1; x += 4) {
      const y = yM1(x, off);
      if (x === M_X0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    // 追踪波峰位移箭头（3D 高光红球）
    const pk0 = M_X0 + 0.25 * M_LAM1;
    const pkNow = Math.max(M_X0 + 20, Math.min(M_X1 - 20, pk0 + off * M_LAM1));
    drawSphere(ctx, pkNow, M_Y1 - M_A1, 12, '#E0485A', '#7A0E1A');
    if (Math.abs(pkNow - pk0) > 18) drawArrow(ctx, pk0, M_Y1 - M_A1 - 26, pkNow, M_Y1 - M_A1 - 26, C.accent, 3.5);

    // 实时通解显示
    const sol = multiSolTime(nVal, { lambda: 8, dt: 0.2, fracRight: 0.25, dir });
    const dirLbl = dir > 0 ? '向右传' : '向左传';
    const fracStr = dir > 0 ? '\\tfrac{1}{4}' : '\\tfrac{3}{4}';
    const statusStr = matched
      ? `${dirLbl}重合！$\\Delta x=(${nVal}+${fracStr})\\lambda=${sol.dx.toFixed(0)}\\,\\mathrm{m}$，$\\Delta t=(${nVal}+${fracStr})T$（设 $\\lambda=8\\,\\mathrm{m},\\Delta t=0.2\\,\\mathrm{s}\\Rightarrow v=${sol.v.toFixed(0)}\\,\\mathrm{m/s}$）`
      : `当前拖动：${off >= 0 ? '右移' : '左移'} $${Math.abs(off).toFixed(2)}\\lambda$（拖到重合或点下面按钮）`;
    api.tex(ctx, statusStr, 120, 152, { size: 22, weight: 600, color: matched ? C.green : C.ink2 });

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
    ctx.beginPath(); ctx.moveTo(120, 535); ctx.lineTo(1320, 535); ctx.stroke();
    ctx.restore();

    // ── 下半区：双质点距离 + 空间周期性（对应练 6-1 / 练 6-2） ──
    api.tex(ctx, '二、空间周期性：锁死 $P、Q$ 间距 $\\Delta x$，中间可塞进 $n$ 个完整波长', 120, 578, { size: 27, weight: 700, color: C.ink });
    const spSol = multiSolSpace(snInt, { dx: 6, T: 12, frac: 0.75 });
    api.tex(ctx, `设 $\\Delta x=6\\,\\mathrm{m}$，波向右传，$P$ 在波谷、$Q$ 向上过平衡位置 $\\Rightarrow \\Delta x=(n+\\tfrac{3}{4})\\lambda$，当前 $n=${snInt}\\Rightarrow \\lambda=${spSol.lambda.toFixed(2)}\\,\\mathrm{m}$`, 120, 622, { size: 22, weight: 600, color: C.accent });

    // P、Q 平衡线与竖向锁定位标
    drawArrow(ctx, S_X0 - 80, S_Y, S_X1 + 80, S_Y, C.ink3, 2);
    const periods = sn + 0.75;
    const lamPx = (S_X1 - S_X0) / periods;
    // y(x) = -A * sin(2π(x - S_X0)/lamPx) → 在 x=S_X0 处 y=0、斜率<0(下坡上→向右传时向上振！)；在 x=S_X1 (periods = n+0.75) 处 sin(3π/2)=-1 → 等等，要让 Q 在波谷 y=-A！
    // 核对：波沿 +x 传，P 在 x=0 向上振 → 下坡 → y(x) = -A sin(2πx/λ)；x = (n+3/4)λ 时 y = -A sin(3π/2) = +A（波峰）！
    // 若要 P 在波谷(y=-A)、Q 向上过平衡位置(恰如练 6-2!)：y(x) = -A cos(2πx/λ)：
    //   x=0 (P): y = -A（波谷）
    //   x=(n+3/4)λ (Q): y = -A cos(3π/2) = 0，斜率 = +(2πA/λ)sin(3π/2) = -2πA/λ < 0（下坡 → 向右传时 Q 向上振！）
    // 完美匹配练 6-2！
    ctx.save();
    ctx.strokeStyle = C.ink; ctx.lineWidth = 4.5; ctx.beginPath();
    for (let x = S_X0 - 40; x <= S_X1 + 40; x += 3) {
      const y = S_Y - (-S_A * Math.cos(TWO_PI * (x - S_X0) / lamPx));
      if (x === S_X0 - 40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    // P、Q 两锁定点（统一 3D 高光球体）
    const pY = S_Y + S_A, qY = S_Y;
    for (const [px, py, lbl, col, c0, c1] of [
      [S_X0, pY, 'P (波谷)', C.accent, '#E0485A', '#7A0E1A'],
      [S_X1, qY, 'Q (平衡位置 ↑)', C.blue, '#60A5FA', '#1D4ED8'],
    ]) {
      ctx.save();
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.moveTo(px, S_Y - S_A - 18); ctx.lineTo(px, S_Y + S_A + 18); ctx.stroke();
      ctx.restore();
      drawSphere(ctx, px, py, 14, c0, c1);
      api.tex(ctx, lbl, px, S_Y - S_A - 28, { size: 21, weight: 700, color: col, align: 'center' });
    }
    drawArrow(ctx, S_X1, qY, S_X1, qY - 62, C.blue, 4.5);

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
    } else if (id === 'fronts') {
      const startE = last('bi_start', T) ?? last('bi_pull', T);
      const fd = startE ? Math.min(BI_N * BI_GAP, Math.max(120, (T - startE.t) * BI_V)) : 260;
      ring(BI_OX - fd, BI_OY, 32);
      ring(BI_OX + fd, BI_OY, 32);
    } else if (id === 'm_drive') {
      box(D_PILLS[0]);
    } else if (id === 'm_same') {
      box(D_PILLS[1]);
    } else if (id === 'm_slope') {
      box(D_PILLS[2]);
    } else if (id === 'm_shift') {
      box(D_PILLS[3]);
      ghost([[D_X0 + 340, D_Y0 - 150], [D_X0 + 540, D_Y0 - 150]]);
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
    if (stId === 'm_drive' && !has('ext_s1', T)) ev.push({ t: T, type: 'ext_s1' });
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
    { id: 'pull', hint: '抓住中间红球往上拉一下再松手', note: '波源在中央，振动同时向左右对称传开', auto: () => path(q => [BI_OX, BI_OY - BI_AMP * Math.sin(q * TWO_PI * 0.75)], 1.2) },
    { id: 'fronts', hint: '在波形区点一下，标出左右波前起振方向', note: '所有质点起振方向与波源一致；双向波关于波源对称', auto: () => tapAt(BI_OX + 200, BI_OY) },
    Wr('w_init', '起振方向：介质中所有质点的起振方向都与波源相同；同介质双向波关于波源对称。'),
    { id: 'm_drive', hint: '点「① 带动法」', note: '受迫振动本质：后振质点重复先振邻点', auto: () => tapAt(D_PILLS[0].x + 90, D_PILLS[0].y + 30) },
    { id: 'm_same',  hint: '点「② 同侧法」', note: '最常用：$v_{\\text{波}}$ 与 $v_{\\text{质点}}$ 在曲线同一侧', auto: () => tapAt(D_PILLS[1].x + 90, D_PILLS[1].y + 30) },
    { id: 'm_slope', hint: '点「③ 上下坡法」', note: '沿传播方向看：上坡下，下坡上', auto: () => tapAt(D_PILLS[2].x + 90, D_PILLS[2].y + 30) },
    { id: 'm_shift', hint: '向右拖动波形（或点「④ 平移法」）', note: '顺传播方向移 $\\frac{1}{4}\\lambda$ 是未来，逆方向倒车是过去', auto: () => tapAt(D_PILLS[3].x + 120, D_PILLS[3].y + 30) },
    Wr('w_dir', '四法判向：带动法（振动本质）、平移法（传播本质，顺移未来/倒移过去）、同侧法与上下坡法（速判）。'),
  ];
  const stepsM5 = [
    { id: 'drag_right', hint: '把实线向右拖 1/4λ 重合虚线（或点「向右 +1/4λ」）', note: '向右传最小距离 1/4λ', auto: () => tapAt(M_BTNS[0].x + 80, M_BTNS[0].y + 26) },
    { id: 'drag_left',  hint: '把实线向左拖 3/4λ 重合虚线（或点「向左 −3/4λ」）', note: '未指明传播方向时必须讨论左、右双向', auto: () => tapAt(M_BTNS[1].x + 80, M_BTNS[1].y + 26) },
    { id: 'period_n',   hint: '点「n = 1」或「条件: T > Δt」体验周期多解与限制条件', note: '每多走 1 个波长波形就重合一次；限制条件用来筛掉多余的 n', auto: () => tapAt(M_BTNS[3].x + 50, M_BTNS[3].y + 26) },
    { id: 'space_n',    hint: '点下方「n = 1 (7/4λ)」看 P、Q 间塞进完整波', note: '空间周期性：已知两点间距与相位差，$\\Delta x=(n+\\text{余数})\\lambda$', auto: () => tapAt(S_BTNS[1].x + 90, S_BTNS[1].y + 26) },
    Wr('w_multi', '多解三大根因：①传播方向双向性；②时间周期性 $\\Delta t=(n+\\alpha)T$；③空间周期性 $\\Delta x=(n+\\alpha)\\lambda$。先找限制条件再定 $n$。'),
  ];
  const acts = part === 'm2'
    ? [{ name: '模块二 · 起振方向与四法判向', steps: stepsM2 }]
    : part === 'm5'
      ? [{ name: '模块五 · 波的多解问题', steps: stepsM5 }]
      : [{ name: '起振方向、四法判向与波的多解', steps: [...stepsM2, ...stepsM5] }];

  return {
    acts, sim, render, hit, grab, drag, release, tap, onStep, truncate, notesX: 1460,
    attach(x) { api = x; },
  };
}
