// 模块八：多普勒效应（无框开放舞台 · 四步递进：都静止 → 人动源静 → 源动人静 → 超音速马赫锥）
import { squirclePath } from '../../player/squircle.js';
import { TWO_PI, dopplerCalc } from './lec13_math.js';

const C = {
  accent: '#B81D2C', deep: '#8C2A2C', soft: '#D9635C',
  ink: '#2E1519', ink2: '#5E4A47', ink3: '#97817C',
  tint: '#F5DCC4', line: '#EFC0B8', bg: '#FDF6F0',
  gold: '#C27C0E', blue: '#2563EB', green: '#15803D', teal: '#176B87',
};
const FONT = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';
const L = String.raw;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };

export function lec13DopplerBoard() {
  let api = null;
  let ev = [];
  const last = (type, T) => { let r = null; for (const e of ev) if (e.type === type && e.t <= T) r = e; return r; };

  // ── 统一苹果胶囊控件（DESIGN.md §4.2：全胶囊、纯颜色区分、Canvas measureText 像素级光学居中） ──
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

  function drawBead3D(ctx, x, y, r = 13, tone = 'red') {
    ctx.save();
    ctx.fillStyle = 'rgba(46,21,25,.16)';
    ctx.beginPath(); ctx.arc(x + 1.5, y + 3, r, 0, TWO_PI); ctx.fill();
    const g = ctx.createRadialGradient(x - r * 0.32, y - r * 0.34, r * 0.1, x, y, r);
    if (tone === 'blue') {
      g.addColorStop(0, '#CFE4FF'); g.addColorStop(0.45, '#2563EB'); g.addColorStop(1, '#153A8A');
    } else if (tone === 'gold') {
      g.addColorStop(0, '#FFE8B0'); g.addColorStop(0.45, '#E28F22'); g.addColorStop(1, '#9A5608');
    } else {
      g.addColorStop(0, '#FFD4D1'); g.addColorStop(0.42, '#DF3E3B'); g.addColorStop(1, '#8C1A1C');
    }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TWO_PI); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.restore();
  }

  function drawArrowHead(ctx, x, y, dx, dy, color, size = 9) {
    const ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(size, 0); ctx.lineTo(-size * 0.7, -size * 0.55); ctx.lineTo(-size * 0.7, size * 0.55); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawSpanBracket(ctx, x0, y0, x1, y1, color, label, lblOffY = -16) {
    if (Math.abs(x1 - x0) < 12) return;
    const dir = x1 > x0 ? 1 : -1;
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(x0 + dir * 6, y0); ctx.lineTo(x1 - dir * 6, y1); ctx.stroke();
    drawArrowHead(ctx, x0, y0, -dir, 0, color, 8);
    drawArrowHead(ctx, x1, y1, dir, 0, color, 8);
    ctx.restore();
    api.tex(ctx, label, (x0 + x1) * 0.5, y0 + lblOffY, { size: 17.5, weight: 800, align: 'center', color });
  }

  // ── 开放无框舞台几何与离屏四周羽化画布（零边框截断！） ──
  const XL = 148, XR = 1332, YTOP = 160, YBOT = 860;
  const W = XR - XL, H = YBOT - YTOP, CY = (YTOP + YBOT) / 2;
  const OBS_DY = 24;     // 观察者站在路旁 24px 处：避免与波源正面相撞，且擦肩瞬间自然呈现真实「呜——哇——」连续滑音
  const VW = 225;        // 波速 (px/s)，整体节奏利落爽快
  const F0_DISP = 340;   // 波源固有频率显示值 (Hz)
  const T0_STD = 0.31;   // 普通三步发射周期 (s) → 基准波长 λ0 = 69.8 px
  const T0_BOOM = 0.17;  // 超音速发射周期 (s) → 密排子波圆清晰切出马赫锥

  const waveCv = document.createElement('canvas');
  waveCv.width = W; waveCv.height = H;
  const waveCtx = waveCv.getContext('2d');
  const maskCv = document.createElement('canvas');
  maskCv.width = W; maskCv.height = H;
  {
    const mg = maskCv.getContext('2d');
    mg.fillStyle = '#000';
    mg.fillRect(0, 0, W, H);
    mg.globalCompositeOperation = 'destination-in';
    const gx = mg.createLinearGradient(0, 0, W, 0);
    gx.addColorStop(0, 'rgba(0,0,0,0)');
    gx.addColorStop(0.06, 'rgba(0,0,0,1)');
    gx.addColorStop(0.94, 'rgba(0,0,0,1)');
    gx.addColorStop(1, 'rgba(0,0,0,0)');
    mg.fillStyle = gx;
    mg.fillRect(0, 0, W, H);
    const gy = mg.createLinearGradient(0, 0, 0, H);
    gy.addColorStop(0, 'rgba(0,0,0,0)');
    gy.addColorStop(0.11, 'rgba(0,0,0,1)');
    gy.addColorStop(0.89, 'rgba(0,0,0,1)');
    gy.addColorStop(1, 'rgba(0,0,0,0)');
    mg.fillStyle = gy;
    mg.fillRect(0, 0, W, H);
  }

  // ── 四步递进控件（DESIGN.md §4.2） ──
  const M_SEG = {
    x: 148, y: 916, h: 50,
    items: [
      { id: 'still', label: '都静止',   w: 92,  color: '#3B5270' },
      { id: 'obs',   label: '人动源静', w: 108, color: C.blue },
      { id: 'src',   label: '源动人静', w: 108, color: C.accent },
      { id: 'boom',  label: '超音速',   w: 96,  color: C.gold },
    ],
  };
  const M_ENV_BTN   = { id: 'env',   x: 912,  y: 916, w: 132, h: 50 };
  const M_SFX_BTN   = { id: 'sfx',   x: 1056, y: 916, w: 132, h: 50 };
  const M_PAUSE_BTN = { id: 'pause', x: 1200, y: 916, w: 132, h: 50 };

  const st = {
    step: 'still',     // 'still' | 'obs' | 'src' | 'boom'
    showEnv: false,    // 普通三步：公式与波长标尺；超音速：金色马赫锥包络面（默认关）
    soundOn: false,    // 鸣笛声效（默认关，手动开启）
    paused: false,
    running: false,    // 进幕/切步安静待命，点画面才一步步出发
    simT: 0,
    srcX: 540,
    obsX: 960,
    vSrc: 0,           // 向右为正 (px/s)
    vObs: 0,           // 向左靠近波源为正 (px/s)
    nextEmitT: 0,
    nextRingId: 1,
    rings: [],         // { x, t0, id }
    passedCount: 0,
    passedIds: new Set(),
    flashT: 0,         // 观察者接收到波峰时的瞬时闪亮余辉 (s)
    boomTriggered: false,
    finished: false,   // 运动步走到终点后停止，等待老师讲解或点击重播
  };

  function setupStep(step) {
    st.step = step;
    st.running = false;
    st.paused = false;
    st.finished = false;
    st.simT = 0;
    st.nextEmitT = 0;
    st.nextRingId = 1;
    st.rings = [];
    st.passedCount = 0;
    st.passedIds.clear();
    st.flashT = 0;
    st.boomTriggered = false;
    if (step === 'still') {
      st.srcX = 520; st.obsX = 960; st.vSrc = 0; st.vObs = 0;
    } else if (step === 'obs') {
      st.srcX = 580; st.obsX = 1180; st.vSrc = 0; st.vObs = 112; // 0.50 VW 疾步迎面穿过
    } else if (step === 'src') {
      st.srcX = 200; st.obsX = 760; st.vSrc = 132; st.vObs = 0;  // 0.59 VW 警车超快速呼啸通过（~7.8s 飞跃全屏）
    } else {
      st.srcX = 200; st.obsX = 780; st.vSrc = 281; st.vObs = 0;  // 1.25 Mach 超音速飞掠
    }
  }
  setupStep('still');

  // ── WebAudio 真实警笛声（双音滑音警笛 × 实时多普勒频移 × 距离响度渐变）+ 音爆声 ──
  // 响度对齐惠更斯大片 BGM，经软限幅压缩器输出，教室后排清晰洪亮且零破音
  const audio = { ctx: null, comp: null, osc1: null, osc2: null, filt: null, gain: null };
  function ensureAC() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audio.ctx) {
      audio.ctx = new AC();
      audio.comp = audio.ctx.createDynamicsCompressor();
      audio.comp.threshold.value = -4;
      audio.comp.knee.value = 6;
      audio.comp.ratio.value = 12;
      audio.comp.attack.value = 0.003;
      audio.comp.release.value = 0.15;
      audio.comp.connect(audio.ctx.destination);
    }
    if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
    return audio.ctx;
  }
  function updateSirenSound(dopplerRatio, distPx, active) {
    try {
      const want = st.soundOn && active && api;
      if (want && !audio.osc1) {
        const ac = ensureAC(); if (!ac) return;
        audio.gain = ac.createGain();
        audio.gain.gain.value = 0;
        audio.filt = ac.createBiquadFilter();
        audio.filt.type = 'lowpass';
        audio.filt.frequency.value = 2100;
        audio.filt.Q.value = 1.4;
        audio.filt.connect(audio.gain);
        audio.gain.connect(audio.comp);

        // 主警笛音（柔和锯齿）+ 谐波层（三角波），还原真实街头警笛质感
        const g1 = ac.createGain(); g1.gain.value = 0.62;
        const g2 = ac.createGain(); g2.gain.value = 0.48;
        audio.osc1 = ac.createOscillator(); audio.osc1.type = 'sawtooth';
        audio.osc2 = ac.createOscillator(); audio.osc2.type = 'triangle';
        audio.osc1.connect(g1); g1.connect(audio.filt);
        audio.osc2.connect(g2); g2.connect(audio.filt);
        audio.osc1.start();
        audio.osc2.start();
      }
      if (audio.ctx && audio.gain && audio.osc1 && audio.osc2) {
        const now = audio.ctx.currentTime;
        // 经典 110 警笛周期双音滑音（630 Hz ↔ 930 Hz，约 1.7 Hz 循环）
        const sirenMod = Math.tanh(2.4 * Math.sin(TWO_PI * 1.7 * st.simT));
        const baseHz = 780 + 150 * sirenMod;
        const ratio = Number.isFinite(dopplerRatio) ? clamp(dopplerRatio, 0.42, 2.35) : 1;
        const f1 = clamp(baseHz * ratio, 180, 2200);
        audio.osc1.frequency.setTargetAtTime(f1, now, 0.022);
        audio.osc2.frequency.setTargetAtTime(f1 * 0.5, now, 0.022);
        // 真实距离响度衰减：教室大屏全局洪亮清晰，擦肩达到澎湃峰值
        const proximity = 0.48 + 0.52 / (1 + (distPx / 280) * (distPx / 280));
        const targetGain = want ? 0.62 * proximity : 0;
        audio.gain.gain.setTargetAtTime(targetGain, now, 0.03);
      }
    } catch {}
  }
  function playSonicBoomSfx() {
    try {
      if (!st.soundOn) return;
      const ac = ensureAC(); if (!ac) return;
      const now = ac.currentTime;
      // 1) 重低音激波下潜
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(185, now);
      o.frequency.exponentialRampToValueAtTime(34, now + 0.55);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 460;
      g.gain.setValueAtTime(0.95, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.60);
      o.connect(lp); lp.connect(g); g.connect(audio.comp);
      o.start(now); o.stop(now + 0.62);
      // 2) 短促冲击波脆响（白噪带通脉冲）
      const bufLen = Math.floor(ac.sampleRate * 0.24);
      const buf = ac.createBuffer(1, bufLen, ac.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ac.sampleRate * 0.055));
      const ns = ac.createBufferSource(); ns.buffer = buf;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 620; bp.Q.value = 0.9;
      const ng = ac.createGain(); ng.gain.setValueAtTime(0.85, now); ng.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      ns.connect(bp); bp.connect(ng); ng.connect(audio.comp);
      ns.start(now); ns.stop(now + 0.25);
    } catch {}
  }

  function pushCfg(T) {
    ev.push({ t: T, type: 'dop', step: st.step, showEnv: st.showEnv, paused: st.paused });
  }
  function applyCfg(T) {
    const e = last('dop', T);
    if (e) {
      if (e.step !== st.step) setupStep(e.step);
      st.showEnv = Boolean(e.showEnv);
      st.paused = Boolean(e.paused);
    }
  }

  // 计算当前时刻观察者接收到的瞬时多普勒频率（按路旁径向投影，擦肩瞬间平滑滑过 f₀！）
  function currentDoppler() {
    if (!st.running) {
      return dopplerCalc(F0_DISP, VW, 0, 0);
    }
    const dx = st.obsX - st.srcX;
    const dist = Math.hypot(dx, OBS_DY);
    const cosT = dx / Math.max(1, dist);
    const obsMoving = st.step === 'obs' && st.simT >= 0.85 && !st.finished;
    const srcMoving = (st.step === 'src' || st.step === 'boom') && !st.finished;
    const effVObs = obsMoving ? st.vObs * cosT : 0;
    const effVSrc = srcMoving ? st.vSrc * cosT : 0;
    return dopplerCalc(F0_DISP, VW, effVObs, effVSrc);
  }

  return {
    acts: [{
      name: '模块八：多普勒效应',
      steps: [
        { id: 'm4_n1', kind: 'write', write: L`核心本质：相对运动致**接收频率 $f_{\text{观}}$ 变**；波源自身 **$f_0$ 始终不变**` },
        { id: 'm4_n2', kind: 'write', write: L`定性口诀：**靠近变高**（$f_{\text{观}}>f_0$）；**远离变低**（$f_{\text{观}}<f_0$）；静止相等` },
        { id: 'm4_n3', kind: 'write', write: L`人动 vs 源动：人动**波长 $\lambda$ 不变**；源动空间波长**前密后疏**` },
        { id: 'm4_n4', kind: 'write', write: L`定量总式：**$f_{\text{观}}=\frac{v_{\text{波}}\pm v_{\text{观}}}{v_{\text{波}}\mp v_{\text{源}}}f_0$**（马赫锥 **$\sin\alpha=\frac{v_{\text{波}}}{v_{\text{源}}}$**）` },
        { id: 'm4_n5', kind: 'write', write: L`难点与应用：擦肩垂直瞬间 **$f_{\text{观}}=f_0$**；应用：**测速仪、彩超、宇宙红移**` },
      ],
    }],
    mount() {},
    attach(a) { api = a; },
    sim(dt, T) {
      applyCfg(T);
      if (!st.running || st.paused) {
        updateSirenSound(1, 300, false);
        return;
      }

      st.simT += dt;
      if (st.flashT > 0) st.flashT = Math.max(0, st.flashT - dt);

      // 1. 按当前步骤推进波源 / 观察者位置（超快速呼啸通过，走完平缓停住供讲解）
      if (st.step === 'obs' && !st.finished) {
        if (st.simT >= 0.85) {
          st.obsX -= st.vObs * dt;
          if (st.obsX <= 200) { st.obsX = 200; st.finished = true; }
        }
      } else if (st.step === 'src' && !st.finished) {
        st.srcX += st.vSrc * dt;
        if (st.srcX >= 1250) { st.srcX = 1250; st.finished = true; }
      } else if (st.step === 'boom' && !st.finished) {
        st.srcX += st.vSrc * dt;
        if (st.srcX >= 1250) { st.srcX = 1250; st.finished = true; }
      }

      // 2. 周期发射真实圆形波前（走完终点后不再发新圆，已有圆环继续平静扩散完）
      const period = st.step === 'boom' ? T0_BOOM : T0_STD;
      if (!st.finished) {
        while (st.simT >= st.nextEmitT) {
          st.rings.push({ x: st.srcX, t0: st.nextEmitT, id: st.nextRingId++ });
          st.nextEmitT += period;
        }
      }
      st.rings = st.rings.filter(r => (st.simT - r.t0) * VW < 1180);

      // 3. 检测每一道波前撞上路旁观察者的精确时刻（点亮接收光环 + 计数 +1）
      for (const r of st.rings) {
        if (st.passedIds.has(r.id)) continue;
        const rad = (st.simT - r.t0) * VW;
        const dist = Math.hypot(st.obsX - r.x, OBS_DY);
        if (rad >= dist) {
          st.passedIds.add(r.id);
          st.passedCount++;
          st.flashT = 0.22;
          if (st.step === 'boom' && !st.boomTriggered) {
            st.boomTriggered = true;
            playSonicBoomSfx();
          }
        }
      }

      const res = currentDoppler();
      const distNow = Math.hypot(st.obsX - st.srcX, OBS_DY);
      const soundActive = !st.finished && st.step !== 'boom';
      updateSirenSound(res.fObs / F0_DISP, distNow, soundActive);
    },
    render(ctx, T) {
      applyCfg(T);
      const res = currentDoppler();
      const isBoom = st.step === 'boom';

      // 1. 顶部极简实时读数（用 Canvas fillText 渲染高频数字，严守 DESIGN.md §2.3）
      ctx.save();
      ctx.font = `700 18.5px ${FONT}`;
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      const fObsStr = isBoom
        ? (st.running ? '超音速（1.25 Mach）' : '待命（1.25 Mach）')
        : (!st.running ? `${F0_DISP.toFixed(0)} Hz` : `${res.fObs.toFixed(0)} Hz`);
      const fCol = isBoom ? C.gold
        : (!st.running ? C.ink2 : res.fObs > F0_DISP + 5 ? C.accent : res.fObs < F0_DISP - 5 ? C.blue : C.green);
      ctx.fillStyle = C.ink;
      ctx.fillText(`波源 f₀ = ${F0_DISP} Hz`, XL, 128);
      ctx.fillStyle = C.ink3;
      ctx.fillText('·', XL + 158, 128);
      ctx.fillStyle = fCol;
      ctx.fillText(`接收 f观 = ${fObsStr}`, XL + 178, 128);
      if (st.running && !isBoom) {
        ctx.fillStyle = C.ink2;
        ctx.font = `600 17px ${FONT}`;
        ctx.fillText(`已过波峰：${st.passedCount}`, XL + 392, 128);
      }

      // 顶部右侧极简单行提示
      ctx.font = `600 16px ${FONT}`;
      ctx.fillStyle = C.ink3;
      ctx.textAlign = 'right';
      let tip = '点画面开始演示 · 随时可点「⏸ 定格」';
      if (st.paused) tip = '已定格 · 可开「公式标注 / 包络面」讲解，或点「▶ 继续」';
      else if (st.finished) tip = '本步演示已到终点 · 点画面可从头重播';
      else if (st.running) {
        if (st.step === 'still') tip = '源与观察者都静止：波纹对称等距，接收频率等于 f₀';
        else if (st.step === 'obs') tip = st.simT < 0.85 ? '先由静止波源发出均匀等距波纹……' : (st.obsX > st.srcX ? '观察者迎波靠近：波长 λ 不变，撞波峰变快 → f观 > f₀' : '观察者顺波远离：波长 λ 仍不变，撞波峰变慢 → f观 < f₀');
        else if (st.step === 'src') tip = st.obsX > st.srcX ? '波源向右靠近：圆心右移把前方波纹挤密 → λ前 变短、f观 > f₀' : '波源擦肩远离：观察者进入后方疏波 → λ后 变长、f观 < f₀';
        else tip = '波源跑得比声波更快：各刻子波圆全被甩在身后，可手动开「包络面」看马赫锥';
      }
      ctx.fillText(tip, XR, 128);
      ctx.restore();

      // 2. 无框开放参考运动轴线（两端自然透明淡出）
      ctx.save();
      const railG = ctx.createLinearGradient(XL, 0, XR, 0);
      railG.addColorStop(0, 'rgba(94,74,71,0)');
      railG.addColorStop(0.08, 'rgba(94,74,71,.24)');
      railG.addColorStop(0.92, 'rgba(94,74,71,.24)');
      railG.addColorStop(1, 'rgba(94,74,71,0)');
      ctx.strokeStyle = railG;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([7, 7]);
      ctx.beginPath(); ctx.moveTo(XL, CY); ctx.lineTo(XR, CY); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 3. 在离屏羽化画布上绘制全部圆形波前（四周自然淡入暖纸底，彻底无边框！）
      waveCtx.clearRect(0, 0, W, H);
      waveCtx.save();
      for (const r of st.rings) {
        const rad = (st.simT - r.t0) * VW;
        if (rad <= 1) continue;
        const fade = smoothstep(880, 120, rad);
        if (fade <= 0.02) continue;
        const lx = r.x - XL, ly = CY - YTOP;
        // 在「源动人静 / 超音速」里留下轻淡的发射点圆心，直观证明「为什么前方密、后方疏」
        if (st.step === 'src' || isBoom) {
          waveCtx.fillStyle = isBoom ? `rgba(194,124,14,${(fade * 0.42).toFixed(3)})` : `rgba(184,29,44,${(fade * 0.34).toFixed(3)})`;
          waveCtx.beginPath(); waveCtx.arc(lx, ly, 3.2, 0, TWO_PI); waveCtx.fill();
        }
        waveCtx.strokeStyle = isBoom
          ? `rgba(194,124,14,${(fade * 0.72).toFixed(3)})`
          : `rgba(184,29,44,${(fade * 0.68).toFixed(3)})`;
        waveCtx.lineWidth = 2.6;
        waveCtx.beginPath(); waveCtx.arc(lx, ly, rad, 0, TWO_PI); waveCtx.stroke();
      }

      // 超音速手动开关「包络面」：严格画出金色马赫锥公切线 + 切点 + 半角 α！
      if (isBoom && st.showEnv && st.rings.length >= 2) {
        const sinA = VW / st.vSrc; // 160 / 200 = 0.80
        const alphaRad = Math.asin(sinA);
        const coneLen = Math.min(680, Math.max(120, (st.simT) * st.vSrc * 0.96));
        const sxL = st.srcX - XL, syL = CY - YTOP;
        const dx = -Math.cos(alphaRad) * coneLen;
        const dy = Math.sin(alphaRad) * coneLen;

        waveCtx.strokeStyle = C.gold;
        waveCtx.lineWidth = 4.0;
        waveCtx.lineCap = 'round';
        waveCtx.beginPath();
        waveCtx.moveTo(sxL + dx, syL - dy);
        waveCtx.lineTo(sxL, syL);
        waveCtx.lineTo(sxL + dx, syL + dy);
        waveCtx.stroke();

        // 在每个子波圆上标出与马赫锥严丝合缝的切点
        for (const r of st.rings) {
          const rad = (st.simT - r.t0) * VW;
          if (rad < 12 || rad > 460) continue;
          const cxL = r.x - XL;
          const tx = cxL + rad * sinA;
          const tyOff = rad * Math.cos(alphaRad);
          for (const sgn of [-1, 1]) {
            waveCtx.fillStyle = '#FFFFFF';
            waveCtx.beginPath(); waveCtx.arc(tx, syL + sgn * tyOff, 4.8, 0, TWO_PI); waveCtx.fill();
            waveCtx.fillStyle = C.gold;
            waveCtx.beginPath(); waveCtx.arc(tx, syL + sgn * tyOff, 3.0, 0, TWO_PI); waveCtx.fill();
          }
        }
        // 半角 α 弧线
        waveCtx.strokeStyle = C.gold; waveCtx.lineWidth = 2.2;
        waveCtx.beginPath();
        waveCtx.arc(sxL, syL, 58, Math.PI, Math.PI + alphaRad);
        waveCtx.stroke();
      }
      waveCtx.restore();

      // 应用四周透明羽化遮罩
      waveCtx.save();
      waveCtx.globalCompositeOperation = 'destination-in';
      waveCtx.drawImage(maskCv, 0, 0);
      waveCtx.restore();
      ctx.drawImage(waveCv, XL, YTOP);

      // 4. 手动开关「公式标注 / 包络面」叠加波长标尺与对应定量公式（默认关，绝不剧透！）
      if (st.showEnv) {
        if (isBoom) {
          if (st.rings.length >= 2) {
            api.tex(ctx, L`$\alpha$`, st.srcX - 72, CY - 18, { size: 18, weight: 800, align: 'right', color: C.gold });
          }
          api.tex(ctx, L`马赫锥包络面：$\sin\alpha = \frac{v_{\text{波}}}{v_{\text{源}}} = 0.80$`, (XL + XR) * 0.5, YBOT - 24, { size: 20, weight: 800, align: 'center', color: C.gold });
        } else {
          // 寻找相邻两道同侧波前，挂上真实波长标尺（λ0 或 λ前 / λ后）
          const rightXs = [], leftXs = [];
          for (const r of st.rings) {
            const rad = (st.simT - r.t0) * VW;
            if (rad <= 4) continue;
            const xr = r.x + rad, xl = r.x - rad;
            if (xr > st.srcX + 18 && xr < XR - 48) rightXs.push(xr);
            if (xl < st.srcX - 18 && xl > XL + 48) leftXs.push(xl);
          }
          rightXs.sort((a, b) => a - b);
          leftXs.sort((a, b) => b - a);
          if (st.step === 'src') {
            if (rightXs.length >= 2) {
              drawSpanBracket(ctx, rightXs[0], CY - 96, rightXs[1], CY - 96, C.accent, L`$\lambda_{\text{前}}$`, -14);
            }
            if (leftXs.length >= 2) {
              drawSpanBracket(ctx, leftXs[1], CY - 96, leftXs[0], CY - 96, C.teal, L`$\lambda_{\text{后}}$`, -14);
            }
            api.tex(ctx, L`源动人静：$\lambda'=(v_{\text{波}}\mp v_{\text{源}})T_0 \Rightarrow f_{\text{观}}=\frac{v_{\text{波}}}{v_{\text{波}}\mp v_{\text{源}}}f_0$`, (XL + XR) * 0.5, YBOT - 24, { size: 20, weight: 800, align: 'center', color: C.ink });
          } else if (st.step === 'obs') {
            if (rightXs.length >= 2) {
              drawSpanBracket(ctx, rightXs[0], CY - 96, rightXs[1], CY - 96, C.ink2, L`$\lambda_0$（不变）`, -14);
            }
            api.tex(ctx, L`人动源静：$\lambda$ 不变，相对波速改变 $\Rightarrow f_{\text{观}}=\frac{v_{\text{波}}\pm v_{\text{观}}}{v_{\text{波}}}f_0$`, (XL + XR) * 0.5, YBOT - 24, { size: 20, weight: 800, align: 'center', color: C.ink });
          } else {
            if (rightXs.length >= 2) {
              drawSpanBracket(ctx, rightXs[0], CY - 96, rightXs[1], CY - 96, C.ink2, L`$\lambda_0$`, -14);
            }
            api.tex(ctx, L`相对静止：$\lambda = v_{\text{波}} T_0$，$f_{\text{观}} = f_0$`, (XL + XR) * 0.5, YBOT - 24, { size: 20, weight: 800, align: 'center', color: C.ink });
          }
        }
      }

      // 5. 路旁观察者（站在 CY + OBS_DY，擦肩通过不撞车 + 接收波峰闪亮脉冲光环）
      const obsY = CY + OBS_DY;
      if (st.flashT > 0) {
        const k = st.flashT / 0.22;
        ctx.save();
        ctx.strokeStyle = isBoom ? `rgba(194,124,14,${(k * 0.85).toFixed(3)})` : `rgba(37,99,235,${(k * 0.78).toFixed(3)})`;
        ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.arc(st.obsX, obsY, 15 + (1 - k) * 26, 0, TWO_PI); ctx.stroke();
        ctx.restore();
      }
      if (st.step === 'obs' && !st.finished) {
        ctx.save();
        ctx.strokeStyle = C.blue; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(st.obsX - 18, obsY); ctx.lineTo(st.obsX - 58, obsY); ctx.stroke();
        drawArrowHead(ctx, st.obsX - 62, obsY, -1, 0, C.blue, 9.5);
        ctx.restore();
      }
      drawBead3D(ctx, st.obsX, obsY, 13, 'blue');
      api.tex(ctx, '观察者', st.obsX, obsY + 34, { size: 17.5, weight: 800, align: 'center', color: C.blue });

      // 6. 波源 S（警笛波源，高速运动带速度箭头 + 初始点击提示）
      if ((st.step === 'src' || isBoom) && !st.finished) {
        const aCol = isBoom ? C.gold : C.accent;
        const aLen = isBoom ? 64 : 52;
        ctx.save();
        ctx.strokeStyle = aCol; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.moveTo(st.srcX + 18, CY); ctx.lineTo(st.srcX + 18 + aLen, CY); ctx.stroke();
        drawArrowHead(ctx, st.srcX + 22 + aLen, CY, 1, 0, aCol, 10);
        ctx.restore();
      }
      if (!st.running) {
        ctx.fillStyle = 'rgba(184,29,44,.15)';
        ctx.beginPath(); ctx.arc(st.srcX, CY, 24, 0, TWO_PI); ctx.fill();
        api.tex(ctx, '点画面开始演示', st.srcX, CY - 52, { size: 17.5, weight: 800, align: 'center', color: isBoom ? C.gold : C.accent });
      }
      drawBead3D(ctx, st.srcX, CY, 14, isBoom ? 'gold' : 'red');
      api.tex(ctx, st.step === 'src' ? '警笛 S' : '波源 S', st.srcX, CY - 24, { size: 17, weight: 800, align: 'center', color: isBoom ? C.gold : C.accent });

      // 7. 底部极简 4 组苹果胶囊（DESIGN.md §4.2）
      drawSegGroup(ctx, M_SEG, st.step, 18.5);
      const envLbl = isBoom ? '包络面' : '公式标注';
      drawTogglePill(ctx, M_ENV_BTN.x, M_ENV_BTN.y, M_ENV_BTN.w, M_ENV_BTN.h, envLbl, st.showEnv, C.gold, 18.5);
      drawTogglePill(ctx, M_SFX_BTN.x, M_SFX_BTN.y, M_SFX_BTN.w, M_SFX_BTN.h, st.soundOn ? '🔊 警笛' : '🔇 警笛', st.soundOn, C.accent, 18.5);
      drawTogglePill(ctx, M_PAUSE_BTN.x, M_PAUSE_BTN.y, M_PAUSE_BTN.w, M_PAUSE_BTN.h, st.paused ? '▶ 继续' : '⏸ 定格', st.paused, C.ink2, 18.5);
    },
    hit() { return null; },
    grab() {},
    drag() {},
    release() {},
    tap(x, y, T) {
      applyCfg(T);
      const stepId = segHit(x, y, M_SEG);
      if (stepId) {
        if (st.step !== stepId) {
          setupStep(stepId);
          pushCfg(T);
        }
        return;
      }
      if (hitRect(x, y, M_ENV_BTN)) {
        st.showEnv = !st.showEnv;
        pushCfg(T);
        return;
      }
      if (hitRect(x, y, M_SFX_BTN)) {
        st.soundOn = !st.soundOn;
        if (!st.soundOn) updateSirenSound(1, 300, false);
        return;
      }
      if (hitRect(x, y, M_PAUSE_BTN)) {
        st.paused = !st.paused;
        pushCfg(T);
        return;
      }
      // 点击开放舞台：从头开始 / 重播当前步骤演示
      if (x >= XL && x <= XR && y >= YTOP && y <= YBOT) {
        setupStep(st.step);
        st.running = true;
        st.paused = false;
        pushCfg(T);
      }
    },
    togglePause(T) {
      applyCfg(T);
      st.paused = !st.paused;
      if (st.paused) updateSirenSound(1, 300, false);
      pushCfg(T);
      api?.say(st.paused ? '⏸ 已定格（双指继续）' : '▶ 继续');
      return true;
    },
    hideLayer() {
      st.soundOn = false;
      updateSirenSound(1, 300, false);
    },
    truncate(t) {
      ev = ev.filter(e => e.t <= t);
      applyCfg(t);
      if (t <= 0.01) setupStep(st.step);
      st.soundOn = false;
      updateSirenSound(1, 300, false);
    },
  };
}
