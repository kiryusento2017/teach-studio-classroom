// 模块四：多普勒效应（2D 实时波前发射台 + 观察者/波源双动定量公式 + 彩蛋③「突破音障 Sonic Boom」）
import { squirclePath } from '../../player/squircle.js';
import { TWO_PI, DEG, dopplerCalc } from './lec13_math.js';

const C = {
  accent: '#B81D2C', deep: '#8C2A2C', soft: '#D9635C',
  ink: '#2E1519', ink2: '#5E4A47', ink3: '#97817C',
  tint: '#F5DCC4', line: '#EFC0B8', bg: '#FDF6F0',
  gold: '#C27C0E', blue: '#2563eb', green: '#15803d',
};
const FONT = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';

export function lec13DopplerBoard() {
  let api = null;
  let ev = [];
  const last = (type, T) => { let r = null; for (const e of ev) if (e.type === type && e.t <= T) r = e; return r; };
  const L = String.raw;

  function drawPill(ctx, x, y, w, h, label, active = false, color = C.accent) {
    ctx.save();
    squirclePath(ctx, x, y, w, h, 999);
    ctx.fillStyle = active ? color : 'rgba(255,255,255,.92)';
    ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = active ? color : C.line; ctx.stroke();
    ctx.restore();
    api.tex(ctx, label, x + w / 2, y + h * 0.63, { size: 22, weight: 700, align: 'center', color: active ? '#fff' : C.ink });
  }
  function hitRect(x, y, b) { return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; }

  // 仿真物理参数：波速 VW = 180 px/s，发射周期 T0 = 0.34 s（波长 61.2 px）
  const VW = 180, F0_DISP = 340, T0 = 0.34;
  const xL = 92, xR = 1360, yTop = 148, yBot = 770;
  const st = {
    mode: 'src',       // 'obs' | 'src' | 'both'
    vObs: 0,           // px/s，>0 靠近波源(向左)
    vSrc: 72,          // px/s，>0 向右靠近观察者
    showFormula: false,
    soundOn: false,
    boomAt: -99,
    srcX: 300,
    obsX: 1150,
    lastEmit: 0,
    rings: [],         // { x, y, t0 }
    passedCount: 0,
    lastFrontId: -1,
  };

  const BTNS = [
    { id: 'obs',     label: '观察者动（源静）',   x: 92,   y: 912, w: 214, h: 56 },
    { id: 'src',     label: '波源动（人静）',     x: 320,  y: 912, w: 204, h: 56 },
    { id: 'both',    label: '两者同动',           x: 538,  y: 912, w: 152, h: 56 },
    { id: 'formula', label: '展开定量公式',       x: 704,  y: 912, w: 196, h: 56 },
    { id: 'boom',    label: '⚡ 1.25 Mach 音爆',  x: 914,  y: 912, w: 222, h: 56 },
    { id: 'sfx',     label: '🔊 鸣笛声',          x: 1150, y: 912, w: 162, h: 56 },
  ];

  // WebAudio 鸣笛声 + 音爆音效（仅当本幕且老师手动开启或触发音爆时发声）
  const audio = { ctx: null, osc: null, gain: null };
  function ensureAC() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audio.ctx) audio.ctx = new AC();
    if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
    return audio.ctx;
  }
  function updateHornSound(fObs) {
    try {
      const want = st.soundOn && api;
      if (want && !audio.osc) {
        const ac = ensureAC(); if (!ac) return;
        audio.gain = ac.createGain(); audio.gain.gain.value = 0; audio.gain.connect(ac.destination);
        audio.osc = ac.createOscillator(); audio.osc.type = 'triangle'; audio.osc.frequency.value = 340;
        audio.osc.connect(audio.gain); audio.osc.start();
      }
      if (audio.ctx && audio.gain && audio.osc) {
        const freq = Number.isFinite(fObs) ? Math.max(150, Math.min(900, fObs)) : 520;
        audio.osc.frequency.setTargetAtTime(freq, audio.ctx.currentTime, 0.04);
        audio.gain.gain.setTargetAtTime(want ? 0.08 : 0, audio.ctx.currentTime, 0.04);
      }
    } catch {}
  }
  function playSonicBoomSfx() {
    try {
      const ac = ensureAC(); if (!ac) return;
      const now = ac.currentTime;
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(170, now);
      o.frequency.exponentialRampToValueAtTime(32, now + 0.55);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320;
      g.gain.setValueAtTime(0.28, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      o.connect(lp); lp.connect(g); g.connect(ac.destination);
      o.start(now); o.stop(now + 0.62);
    } catch {}
  }

  function pushCfg(T) {
    ev.push({ t: T, type: 'dop', mode: st.mode, vObs: st.vObs, vSrc: st.vSrc, showFormula: st.showFormula });
  }
  function applyCfg(T) {
    const e = last('dop', T);
    if (e) { st.mode = e.mode; st.vObs = e.vObs; st.vSrc = e.vSrc; st.showFormula = e.showFormula; }
  }
  function resetSim(T) {
    st.srcX = st.vSrc >= 0 ? 220 : 1200;
    st.obsX = 1140;
    st.rings = [];
    st.lastEmit = T - T0;
    st.passedCount = 0;
  }

  return {
    acts: [{
      name: '模块六：多普勒效应',
      steps: [
        { id: 'm4_src',  hint: '观察波源向右移动时，前方波纹密集（波长变短）、后方稀疏（波长变长）', auto: () => [{ at: 0, call: a => { st.mode = 'src'; st.vSrc = 75; st.vObs = 0; pushCfg(api.T); resetSim(api.T); a.done('m4_src'); } }] },
        { id: 'm4_n1',   kind: 'write', write: L`定义与区分：波源与观察者有相对运动时，接收频率 $f_{\text{观}}$ 变化；波源自身频率 $f_0$ 始终不变` },
        { id: 'm4_n2',   kind: 'write', write: L`定性规律：相对静止 $f_{\text{观}}=f_0$；靠近时 $1\,\mathrm{s}$ 通过波峰（密部）数增多 $f_{\text{观}}>f_0$；远离则 $f_{\text{观}}<f_0$` },
        { id: 'm4_n3',   kind: 'write', write: L`定量① 源静人动：波长 $\lambda$ 不变，改变相对波速 $\Rightarrow f_{\text{观}}=\frac{v_{\text{波}}\pm v_{\text{观}}}{v_{\text{波}}}f_0$` },
        { id: 'm4_n4',   kind: 'write', write: L`定量② 源动人静：波速不变，空间波长前密后疏 $\lambda'=(v_{\text{波}}\mp v_{\text{源}})T_0 \Rightarrow f_{\text{观}}=\frac{v_{\text{波}}}{v_{\text{波}}\mp v_{\text{源}}}f_0$` },
        { id: 'm4_boom', hint: '点「⚡ 1.25 Mach 音爆」：运动波源逐刻发出的惠更斯子波圆切出马赫锥包络面', auto: () => [{ at: 0, call: a => { st.mode = 'src'; st.vSrc = 225; st.vObs = 0; st.boomAt = api.T; pushCfg(api.T); resetSim(api.T); a.done('m4_boom'); } }] },
        { id: 'm4_n5',   kind: 'write', write: L`定量③ 两者同动：$f_{\text{观}}=\frac{v_{\text{波}}\pm v_{\text{观}}}{v_{\text{波}}\mp v_{\text{源}}}f_0$（超音速时各子波圆切出马赫锥包络面 $\sin\alpha=\frac{v_{\text{波}}}{v_{\text{源}}}$）` },
        { id: 'm4_n6',   kind: 'write', write: L`重难点：匀速经过 $f_{\text{观}}$ 恒高/恒低；加速靠近持续升高；圆周/曲线运动看沿连线径向分速度（垂直时 $f_{\text{观}}=f_0$）` },
        { id: 'm4_n7',   kind: 'write', write: L`三大应用：交警测速仪（反射波测车速）、医院彩超（测血流速查堵塞/结节）、宇宙红移（远离 $\Rightarrow\lambda$ 变长）` },
      ],
    }],
    mount() {},
    attach(a) { api = a; },
    sim(dt, T) {
      applyCfg(T);
      // 推进波源与观察者位置，出边界自动回环重播
      if (st.mode === 'src' || st.mode === 'both') st.srcX += st.vSrc * dt;
      if (st.mode === 'obs' || st.mode === 'both') st.obsX -= st.vObs * dt;
      if (st.srcX > xR - 70 || st.srcX < xL + 70 || st.obsX < xL + 70 || st.obsX > xR - 70) {
        resetSim(T);
      }
      while (T - st.lastEmit >= T0) {
        st.lastEmit += T0;
        st.rings.push({ x: st.srcX, y: (yTop + yBot) / 2, t0: st.lastEmit, id: Math.round(st.lastEmit / T0) });
      }
      st.rings = st.rings.filter(r => (T - r.t0) * VW < 1380);
      // 统计经过观察者的波前数
      const oy = (yTop + yBot) / 2;
      for (const r of st.rings) {
        const rad = (T - r.t0) * VW;
        const dist = Math.hypot(st.obsX - r.x, oy - r.y);
        if (rad >= dist && r.id > st.lastFrontId) {
          st.lastFrontId = r.id;
          st.passedCount++;
        }
      }
      const res = dopplerCalc(F0_DISP, VW, st.obsX > st.srcX ? st.vObs : -st.vObs, st.obsX > st.srcX ? st.vSrc : -st.vSrc);
      updateHornSound(res.fObs);
    },
    render(ctx, T) {
      applyCfg(T);
      const boxW = xR - xL, boxH = yBot - yTop, cy = (yTop + yBot) / 2;
      const res = dopplerCalc(F0_DISP, VW, st.obsX > st.srcX ? st.vObs : -st.vObs, st.obsX > st.srcX ? st.vSrc : -st.vSrc);
      const boomAge = T - st.boomAt;
      const shake = res.supersonic && boomAge >= 0 && boomAge < 0.28 ? Math.sin(T * 85) * 6 * (1 - boomAge / 0.28) : 0;

      ctx.save();
      ctx.translate(shake, shake * 0.5);
      squirclePath(ctx, xL, yTop, boxW, boxH, 36);
      ctx.fillStyle = res.supersonic ? 'rgba(255,250,242,.95)' : 'rgba(255,255,255,.88)';
      ctx.fill();
      ctx.strokeStyle = res.supersonic ? C.gold : C.line; ctx.lineWidth = res.supersonic ? 3 : 2; ctx.stroke();
      ctx.clip();

      // 绘制已发射的圆形波前
      for (const r of st.rings) {
        const rad = (T - r.t0) * VW;
        if (rad <= 0) continue;
        const alpha = Math.max(0.08, 1 - rad / 1280);
        ctx.strokeStyle = res.supersonic ? `rgba(194,124,14,${(alpha * 0.85).toFixed(2)})` : `rgba(184,29,44,${(alpha * 0.65).toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, TWO_PI); ctx.stroke();
      }

      // 超音速彩蛋③：金色马赫锥包络线 + SONIC BOOM 冲击波光环
      if (res.supersonic && res.machAngleDeg) {
        const mu = res.machAngleDeg * DEG;
        const len = 820;
        const dx = -Math.cos(mu) * len * (st.vSrc >= 0 ? 1 : -1), dy = Math.sin(mu) * len;
        ctx.strokeStyle = C.gold; ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(st.srcX + dx, cy - dy); ctx.lineTo(st.srcX, cy); ctx.lineTo(st.srcX + dx, cy + dy);
        ctx.stroke();
        if (boomAge >= 0 && boomAge < 0.9) {
          ctx.strokeStyle = `rgba(194,124,14,${1 - boomAge / 0.9})`;
          ctx.lineWidth = 8 * (1 - boomAge / 0.9);
          ctx.beginPath(); ctx.arc(st.srcX, cy, boomAge * 680, 0, TWO_PI); ctx.stroke();
        }
        api.tex(ctx, L`⚡ 马赫数 $M=${res.mach.toFixed(2)}$ · 马赫锥半角 $\sin\alpha = \frac{v_{\text{波}}}{v_{\text{源}}}$ · SONIC BOOM!`, (xL + xR) / 2, yTop + 44, { size: 23, weight: 800, align: 'center', color: C.gold });
      } else {
        api.tex(ctx, st.vSrc > 0 ? '波源向右靠近观察者：前方波长被压缩（变密），后方被拉长（变疏）' : st.vObs !== 0 ? '观察者移动：波长不变，但单位时间迎面穿过观察者的波前数改变' : '波源与观察者均静止：$f_{\\text{观}} = f_0$', (xL + xR) / 2, yTop + 44, { size: 22, weight: 700, align: 'center', color: C.ink });
      }

      // 波源与观察者小人
      ctx.fillStyle = C.accent; ctx.beginPath(); ctx.arc(st.srcX, cy, 18, 0, TWO_PI); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5; ctx.stroke();
      api.tex(ctx, '波源 S', st.srcX, cy + 44, { size: 21, weight: 800, align: 'center', color: C.accent });

      ctx.fillStyle = C.blue; ctx.beginPath(); ctx.arc(st.obsX, cy, 18, 0, TWO_PI); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5; ctx.stroke();
      api.tex(ctx, '观察者', st.obsX, cy + 44, { size: 21, weight: 800, align: 'center', color: C.blue });

      ctx.restore();

      // 下方控制与实时读数面板（y=784..892）
      const py = 786, ph = 108;
      ctx.save();
      squirclePath(ctx, xL, py, boxW, ph, 30);
      ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.fill();
      ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();

      // 速度滑块：vSrc 与 vObs
      const drawSlider = (label, val, min, max, sx0, sx1, sy, col) => {
        api.tex(ctx, label, sx0 - 12, sy + 7, { size: 19, weight: 700, align: 'right', color: C.ink });
        ctx.strokeStyle = 'rgba(94,74,71,.22)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(sx0, sy); ctx.lineTo(sx1, sy); ctx.stroke();
        const frac = (val - min) / (max - min);
        const kx = sx0 + frac * (sx1 - sx0);
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(kx, sy, 12, 0, TWO_PI); ctx.fill();
      };
      drawSlider(L`$v_{\text{源}}=${Math.round(st.vSrc)}$`, st.vSrc, -140, 240, 220, 560, py + 34, C.accent);
      drawSlider(L`$v_{\text{观}}=${Math.round(st.vObs)}$`, st.vObs, -120, 120, 220, 560, py + 76, C.blue);

      const fStr = res.supersonic ? '音爆冲击波!' : `${res.fObs.toFixed(1)}\\,\\mathrm{Hz}`;
      const fCol = res.supersonic ? C.gold : res.fObs > F0_DISP + 1 ? C.accent : res.fObs < F0_DISP - 1 ? C.blue : C.green;
      api.tex(ctx, `$f_0 = 340\\,\\mathrm{Hz}$ · $f_{\\text{观}} = ${fStr}$ · 累计接收波前：${st.passedCount}`, 610, py + 42, { size: 22, weight: 800, color: fCol });
      if (st.showFormula) {
        api.tex(ctx, L`总公式：$f_{\text{观}}=\frac{v_{\text{波}}\pm v_{\text{观}}}{v_{\text{波}}\mp v_{\text{源}}}f_0$（同速下人靠源 $\neq$ 源靠人）`, 610, py + 84, { size: 21, weight: 700, color: C.ink });
      } else {
        api.tex(ctx, '拖左侧滑块改变波源 / 观察者速度，也可点下方「展开定量公式」', 610, py + 84, { size: 19, color: C.ink3 });
      }

      drawPill(ctx, BTNS[0].x, BTNS[0].y, BTNS[0].w, BTNS[0].h, BTNS[0].label, st.mode === 'obs', C.blue);
      drawPill(ctx, BTNS[1].x, BTNS[1].y, BTNS[1].w, BTNS[1].h, BTNS[1].label, st.mode === 'src');
      drawPill(ctx, BTNS[2].x, BTNS[2].y, BTNS[2].w, BTNS[2].h, BTNS[2].label, st.mode === 'both', C.ink);
      drawPill(ctx, BTNS[3].x, BTNS[3].y, BTNS[3].w, BTNS[3].h, BTNS[3].label, st.showFormula, C.green);
      drawPill(ctx, BTNS[4].x, BTNS[4].y, BTNS[4].w, BTNS[4].h, BTNS[4].label, res.supersonic, C.gold);
      drawPill(ctx, BTNS[5].x, BTNS[5].y, BTNS[5].w, BTNS[5].h, st.soundOn ? '🔊 鸣笛：开' : '🔇 鸣笛：关', st.soundOn, C.accent);
    },
    hit(x, y) {
      if (x >= 200 && x <= 580 && Math.abs(y - 820) < 22) return 'vSrc';
      if (x >= 200 && x <= 580 && Math.abs(y - 862) < 22) return 'vObs';
      return null;
    },
    grab(h, x, y, T) { this.drag(h, x, y, T); },
    drag(h, x, y, T) {
      const frac = Math.max(0, Math.min(1, (x - 220) / (560 - 220)));
      if (h === 'vSrc') {
        const wasSup = Math.abs(st.vSrc) >= VW;
        st.vSrc = Math.round(-140 + frac * 380);
        if (!wasSup && Math.abs(st.vSrc) >= VW) { st.boomAt = T; playSonicBoomSfx(); }
      } else if (h === 'vObs') {
        st.vObs = Math.round(-120 + frac * 240);
      }
      pushCfg(T);
    },
    release() {},
    tap(x, y, T) {
      for (const b of BTNS) {
        if (!hitRect(x, y, b)) continue;
        if (b.id === 'obs') { st.mode = 'obs'; st.vSrc = 0; st.vObs = 72; resetSim(T); }
        else if (b.id === 'src') { st.mode = 'src'; st.vSrc = 75; st.vObs = 0; resetSim(T); }
        else if (b.id === 'both') { st.mode = 'both'; st.vSrc = 65; st.vObs = 55; resetSim(T); }
        else if (b.id === 'formula') { st.showFormula = !st.showFormula; }
        else if (b.id === 'boom') {
          st.mode = 'src'; st.vObs = 0; st.vSrc = 225; st.boomAt = T; resetSim(T); playSonicBoomSfx();
        } else if (b.id === 'sfx') {
          st.soundOn = !st.soundOn;
        }
        pushCfg(T); return;
      }
    },
    hideLayer() {
      st.soundOn = false;
      updateHornSound(F0_DISP);
    },
    truncate(t) {
      ev = ev.filter(e => e.t <= t);
      applyCfg(t);
      st.soundOn = false;
      updateHornSound(F0_DISP);
    },
  };
}
