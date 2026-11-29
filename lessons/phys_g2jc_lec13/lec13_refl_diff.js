// 模块三：波的反射与折射（惠更斯子波圆推导 + 垂直入射）
// 模块四：波的衍射（2D 实时水槽 + 阴影区路程差探针 + 5G 穿墙彩蛋）
import { squirclePath } from '../../player/squircle.js';
import { TWO_PI, DEG, refractAngle, huygensRefractGeom, diffractionField, diffractionShadowProbe } from './lec13_math.js';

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

  // ── 模块一状态：入射角 iDeg、介质预设(v1/v2)、惠更斯推导开合、拖动手柄 ──
  const m1State = { iDeg: 42, v1: 300, v2: 180, mode: 'both', huygens: false, dragRay: false };
  const M1_BTNS = [
    { id: 'both',   label: '反射 + 折射',               x: 92,  y: 912, w: 184, h: 56 },
    { id: 'slow',   label: '深水 $\\to$ 浅水 ($v_1>v_2$)', x: 292, y: 912, w: 268, h: 56 },
    { id: 'fast',   label: '浅水 $\\to$ 深水 ($v_1<v_2$)', x: 576, y: 912, w: 268, h: 56 },
    { id: 'perp',   label: '垂直入射 ($i=0^\\circ$)',   x: 860, y: 912, w: 230, h: 56 },
    { id: 'huy',    label: '惠更斯波面推导',             x: 1106, y: 912, w: 248, h: 56 },
  ];

  // ── 模块四状态：单缝/障碍物、缝宽 d、波长 lam、阴影区路程差探针、5G 彩蛋开关与波段 ──
  const m2State = { mode: 'slit', d: 170, lam: 66, probeOn: false, px: 820, py: 285, egg5g: false, band: '5g', dragJaw: null };
  const M2_BTNS = [
    { id: 'slit',   label: '单缝',               x: 92,   y: 912, w: 106, h: 56 },
    { id: 'obs',    label: '障碍物',             x: 210,  y: 912, w: 122, h: 56 },
    { id: 'narrow', label: '窄缝·长波 (明显)',   x: 344,  y: 912, w: 214, h: 56 },
    { id: 'wide',   label: '宽缝·短波 (直线)',   x: 570,  y: 912, w: 236, h: 56 },
    { id: 'probe',  label: '阴影区探针',         x: 818,  y: 912, w: 170, h: 56 },
    { id: 'egg5g',  label: '5G 穿墙实验',        x: 1000, y: 912, w: 184, h: 56 },
    { id: 'band',   label: '切 2G / 5G',         x: 1196, y: 912, w: 162, h: 56 },
  ];

  // 2D 衍射离屏低分场画布（160×104 计算后双线性平滑拉伸，60fps 极快）
  const offCv = document.createElement('canvas');
  offCv.width = 160; offCv.height = 104;
  const offCtx = offCv.getContext('2d');
  const offImg = offCtx.createImageData(offCv.width, offCv.height);

  // 彩蛋①：5G 掉线 / 2G 叮咚 音效（严锁只在当前模块激活且手动切换时发声）
  let sfxCtx = null;
  function playSignalSfx(band) {
    try {
      if (!api || !m2State.egg5g) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!sfxCtx) sfxCtx = new AC();
      if (sfxCtx.state === 'suspended') sfxCtx.resume().catch(() => {});
      const now = sfxCtx.currentTime;
      if (band === '2g') {
        for (const [dt, freq] of [[0, 660], [0.09, 880]]) {
          const o = sfxCtx.createOscillator(), g = sfxCtx.createGain();
          o.type = 'sine'; o.frequency.setValueAtTime(freq, now + dt);
          g.gain.setValueAtTime(0.11, now + dt); g.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.14);
          o.connect(g); g.connect(sfxCtx.destination); o.start(now + dt); o.stop(now + dt + 0.15);
        }
      } else {
        for (const [dt, freq] of [[0, 380], [0.12, 230]]) {
          const o = sfxCtx.createOscillator(), g = sfxCtx.createGain();
          o.type = 'square'; o.frequency.setValueAtTime(freq, now + dt);
          g.gain.setValueAtTime(0.06, now + dt); g.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.11);
          o.connect(g); g.connect(sfxCtx.destination); o.start(now + dt); o.stop(now + dt + 0.12);
        }
      }
    } catch {}
  }

  function applyM1State(T) {
    const p = last('m1_cfg', T);
    if (p) { m1State.iDeg = p.iDeg; m1State.v1 = p.v1; m1State.v2 = p.v2; m1State.huygens = p.huygens; }
  }
  function applyM2State(T) {
    const p = last('m2_cfg', T);
    if (p) {
      m2State.mode = p.mode; m2State.d = p.d; m2State.lam = p.lam;
      m2State.probeOn = !!p.probeOn;
      if (typeof p.px === 'number') m2State.px = p.px;
      if (typeof p.py === 'number') m2State.py = p.py;
      m2State.egg5g = p.egg5g; m2State.band = p.band;
    }
  }

  function pushM1(T) {
    ev.push({ t: T, type: 'm1_cfg', iDeg: m1State.iDeg, v1: m1State.v1, v2: m1State.v2, huygens: m1State.huygens });
  }
  function pushM2(T) {
    ev.push({ t: T, type: 'm2_cfg', mode: m2State.mode, d: m2State.d, lam: m2State.lam, probeOn: m2State.probeOn, px: m2State.px, py: m2State.py, egg5g: m2State.egg5g, band: m2State.band });
  }

  // ── 绘制模块一：波的反射与折射 ──
  function renderM1(ctx, T) {
    applyM1State(T);
    const ox = 660, oy = 470, xL = 92, xR = 1360, yTop = 148, yBot = 860;
    const { iDeg, v1, v2, huygens } = m1State;
    const ref = refractAngle(iDeg, v1, v2);
    const radI = iDeg * DEG, radR = ref.rDeg * DEG;

    // 上下两种介质背景区域
    ctx.save();
    squirclePath(ctx, xL, yTop, xR - xL, yBot - yTop, 36); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,.78)'; ctx.fillRect(xL, yTop, xR - xL, oy - yTop);
    const ratio = v2 / v1;
    ctx.fillStyle = ratio < 1 ? 'rgba(37,99,235,.08)' : 'rgba(194,124,14,.07)';
    ctx.fillRect(xL, oy, xR - xL, yBot - oy);

    // 界面与法线
    ctx.strokeStyle = C.ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(xL, oy); ctx.lineTo(xR, oy); ctx.stroke();
    ctx.strokeStyle = 'rgba(94,74,71,.45)'; ctx.lineWidth = 2; ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(ox, yTop + 18); ctx.lineTo(ox, yBot - 18); ctx.stroke();
    ctx.setLineDash([]);

    // 介质标签与波长实时可视化（以平行波前波峰线沿着传播方向推进）
    const fHz = 1.1;
    const lam1Px = (v1 / 300) * 68;
    const lam2Px = (v2 / 300) * 68;
    const phase = (T * fHz) % 1;

    // 绘制一束平行的波峰波阵面（先上、再反射、再折射）
    function drawWaveFronts(dirX, dirY, lamPx, regionYMin, regionYMax, col, originOffset = 0) {
      ctx.save();
      ctx.beginPath(); ctx.rect(xL, regionYMin, xR - xL, regionYMax - regionYMin); ctx.clip();
      ctx.strokeStyle = col; ctx.lineWidth = 2.6;
      const nx = -dirY, ny = dirX;
      const halfSpan = 220;
      for (let k = -8; k <= 12; k++) {
        const dist = (k + phase + originOffset) * lamPx;
        const cx = ox + dirX * dist, cy = oy + dirY * dist;
        ctx.beginPath();
        ctx.moveTo(cx - nx * halfSpan, cy - ny * halfSpan);
        ctx.lineTo(cx + nx * halfSpan, cy + ny * halfSpan);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 入射方向 (sin i, cos i) 指向 (ox, oy)
    const inDirX = Math.sin(radI), inDirY = Math.cos(radI);
    drawWaveFronts(inDirX, inDirY, lam1Px, yTop, oy, 'rgba(184,29,44,.22)', 0);

    // 反射方向 (sin i, -cos i) 从 (ox, oy) 出发
    const rfDirX = Math.sin(radI), rfDirY = -Math.cos(radI);
    drawWaveFronts(rfDirX, rfDirY, lam1Px, yTop, oy, 'rgba(140,42,44,.16)', 0);

    // 折射方向 (sin r, cos r) 从 (ox, oy) 进入介质 2
    if (!ref.tir) {
      const trDirX = Math.sin(radR), trDirY = Math.cos(radR);
      drawWaveFronts(trDirX, trDirY, lam2Px, oy, yBot, 'rgba(37,99,235,.26)', 0);
    }

    // 主入射波线 + 拖动圆柄
    const lenIn = 340;
    const inX = ox - Math.sin(radI) * lenIn, inY = oy - Math.cos(radI) * lenIn;
    ctx.strokeStyle = C.accent; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(inX, inY); ctx.lineTo(ox, oy); ctx.stroke();
    // 箭头
    const midInX = (inX + ox) / 2, midInY = (inY + oy) / 2;
    drawArrowHead(ctx, midInX, midInY, inDirX, inDirY, C.accent, 14);
    // 手柄
    ctx.fillStyle = C.accent; ctx.beginPath(); ctx.arc(inX, inY, 15, 0, TWO_PI); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();

    // 反射波线
    const lenRf = 330;
    const rfX = ox + Math.sin(radI) * lenRf, rfY = oy - Math.cos(radI) * lenRf;
    ctx.strokeStyle = C.deep; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(rfX, rfY); ctx.stroke();
    drawArrowHead(ctx, (ox + rfX) / 2, (oy + rfY) / 2, rfDirX, rfDirY, C.deep, 13);

    // 折射波线
    if (!ref.tir) {
      const lenTr = 350;
      const trX = ox + Math.sin(radR) * lenTr, trY = oy + Math.cos(radR) * lenTr;
      ctx.strokeStyle = C.blue; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(trX, trY); ctx.stroke();
      drawArrowHead(ctx, (ox + trX) / 2, (oy + trY) / 2, Math.sin(radR), Math.cos(radR), C.blue, 14);
    }

    // 角度弧线标注（入射角 i、反射角 i'、折射角 r）
    if (iDeg > 2) {
      ctx.strokeStyle = C.accent; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(ox, oy, 72, -Math.PI / 2 - radI, -Math.PI / 2); ctx.stroke();
      ctx.strokeStyle = C.deep;
      ctx.beginPath(); ctx.arc(ox, oy, 86, -Math.PI / 2, -Math.PI / 2 + radI); ctx.stroke();
      api.tex(ctx, L`$i=${Math.round(iDeg)}^\circ$`, ox - 76, oy - 96, { size: 22, weight: 700, align: 'right', color: C.accent });
      api.tex(ctx, L`$i'=${Math.round(iDeg)}^\circ$`, ox + 78, oy - 96, { size: 22, weight: 700, align: 'left', color: C.deep });
    }
    if (!ref.tir && ref.rDeg > 2) {
      ctx.strokeStyle = C.blue; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(ox, oy, 78, Math.PI / 2 - radR, Math.PI / 2); ctx.stroke();
      api.tex(ctx, L`$r=${ref.rDeg.toFixed(1)}^\circ$`, ox + 70, oy + 106, { size: 22, weight: 700, align: 'left', color: C.blue });
    }

    // 惠更斯双波线 + 子波圆弧几何推导叠层（按按钮展开）
    if (huygens && iDeg >= 8 && !ref.tir) {
      const geom = huygensRefractGeom(iDeg, v1, v2, 130);
      const p1x = ox - geom.L / 2, p2px = ox + geom.L / 2;
      const p2x = p2px - geom.x2 * Math.sin(radI), p2y = oy - geom.x2 * Math.cos(radI);
      const p1px = p1x + geom.x1 * Math.sin(radR), p1py = oy + geom.x1 * Math.cos(radR);
      const p1rx = p1x + geom.x2 * Math.sin(radI), p1ry = oy - geom.x2 * Math.cos(radI);

      // 介质 2 折射侧子波圆弧（以 1 为波源、半径 x1 = v2·Δt，精准相切于新波面 1'-2'）
      ctx.save();
      ctx.strokeStyle = 'rgba(37,99,235,.72)'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.arc(p1x, oy, geom.x1, 0, Math.PI * 0.62); ctx.stroke();
      // 介质 1 反射侧子波圆弧（以 1 为波源、半径 x2 = v1·Δt，推出全等 i' = i）
      ctx.strokeStyle = 'rgba(184,29,44,.55)'; ctx.lineWidth = 2.4; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.arc(p1x, oy, geom.x2, -Math.PI * 0.62, 0); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 反射新波面 1''-2'
      ctx.strokeStyle = 'rgba(184,29,44,.65)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(p1rx, p1ry); ctx.lineTo(p2px, oy); ctx.stroke();

      // 第二条平行入射波线
      ctx.strokeStyle = C.gold; ctx.lineWidth = 3; ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.moveTo(p2x - 140 * Math.sin(radI), p2y - 140 * Math.cos(radI)); ctx.lineTo(p2px, oy); ctx.stroke();
      // 第一条波线进入介质2一段 x1 + 反射一段 x2
      ctx.beginPath(); ctx.moveTo(p1x - 140 * Math.sin(radI), oy - 140 * Math.cos(radI)); ctx.lineTo(p1x, oy); ctx.lineTo(p1px, p1py); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p1x, oy); ctx.lineTo(p1rx, p1ry); ctx.stroke();
      ctx.setLineDash([]);
      // 旧波面 1-2 与折射新波面 1'-2'
      ctx.strokeStyle = C.green; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(p1x, oy); ctx.lineTo(p2x, p2y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p1px, p1py); ctx.lineTo(p2px, oy); ctx.stroke();
      for (const [px, py, lb] of [[p1x, oy, '1'], [p2x, p2y, '2'], [p1px, p1py, "1'"], [p2px, oy, "2'"], [p1rx, p1ry, "1''"]]) {
        ctx.fillStyle = lb === "1''" ? C.accent : C.gold; ctx.beginPath(); ctx.arc(px, py, 6.5, 0, TWO_PI); ctx.fill();
        if (lb === "1''") api.tex(ctx, lb, px - 12, py - 10, { size: 19, weight: 700, align: 'right', color: C.accent });
        else if (lb === '2') api.tex(ctx, lb, px + 12, py - 10, { size: 19, weight: 700, align: 'left', color: C.ink });
        else api.tex(ctx, lb, px + 9, py - 8, { size: 19, weight: 700, color: C.ink });
      }
      api.tex(ctx, L`$x_2 = v_1\Delta t = L\sin i$`, p2px + 18, oy - 36, { size: 20, weight: 700, color: C.gold });
      api.tex(ctx, L`折射子波圆 $r=v_2\Delta t$`, p1px - 22, p1py + 34, { size: 20, weight: 700, align: 'right', color: C.blue });
    }

    ctx.restore();
    // 外框
    ctx.strokeStyle = C.line; ctx.lineWidth = 2;
    squirclePath(ctx, xL, yTop, xR - xL, yBot - yTop, 36); ctx.stroke();

    // 左上介质标签 + 顶部/底部物理量实时卡片
    api.tex(ctx, L`介质 1：$v_1=${v1}\,\mathrm{m/s},\ \lambda_1=\frac{v_1}{f}$`, xL + 28, yTop + 44, { size: 23, weight: 700, color: C.ink });
    api.tex(ctx, L`介质 2：$v_2=${v2}\,\mathrm{m/s},\ \lambda_2=\frac{v_2}{f} = ${(v2 / v1).toFixed(2)}\lambda_1$`, xL + 28, oy + 44, { size: 23, weight: 700, color: C.blue });
    api.tex(ctx, L`频率 $f$ 不变（由波源决定）`, xR - 28, yTop + 44, { size: 22, weight: 700, align: 'right', color: C.accent });

    const statusLine = iDeg === 0
      ? L`垂直入射：传播方向不变（$i=r=0^\circ$），但波速与波长依然改变！`
      : ref.tir
        ? L`发生全反射：$\sin i \cdot \frac{v_2}{v_1} \ge 1$，波全部返回原介质`
        : L`折射定律：$\frac{\sin i}{\sin r} = \frac{v_1}{v_2} = \frac{\lambda_1}{\lambda_2} = ${(v1 / v2).toFixed(2)}$`;
    api.tex(ctx, statusLine, xL + 28, yBot - 22, { size: 23, weight: 700, color: iDeg === 0 ? C.accent : C.ink });
    api.tex(ctx, '拖红点调入射角', inX + 24, inY + 26, { size: 19, align: 'left', color: C.ink3 });

    // 底部交互按钮
    drawPill(ctx, M1_BTNS[0].x, M1_BTNS[0].y, M1_BTNS[0].w, M1_BTNS[0].h, M1_BTNS[0].label, true, C.ink);
    drawPill(ctx, M1_BTNS[1].x, M1_BTNS[1].y, M1_BTNS[1].w, M1_BTNS[1].h, M1_BTNS[1].label, v1 > v2);
    drawPill(ctx, M1_BTNS[2].x, M1_BTNS[2].y, M1_BTNS[2].w, M1_BTNS[2].h, M1_BTNS[2].label, v1 < v2);
    drawPill(ctx, M1_BTNS[3].x, M1_BTNS[3].y, M1_BTNS[3].w, M1_BTNS[3].h, M1_BTNS[3].label, iDeg === 0, C.blue);
    drawPill(ctx, M1_BTNS[4].x, M1_BTNS[4].y, M1_BTNS[4].w, M1_BTNS[4].h, M1_BTNS[4].label, huygens, C.gold);
  }

  // ── 绘制模块二：波的衍射（含 5G 穿墙彩蛋）──
  function renderM2(ctx, T) {
    applyM2State(T);
    const xL = 92, xR = 1360, yTop = 148, yBot = 860, boxW = xR - xL, boxH = yBot - yTop;
    const { mode, d, lam, egg5g, band } = m2State;

    const effMode = egg5g ? 'obstacle' : mode;
    const effLam = egg5g ? (band === '2g' ? 105 : 22) : lam;
    const effD = egg5g ? 110 : d;
    const xWallRatio = 0.38;
    const xWallPx = xL + boxW * xWallRatio;
    const cyPx = (yTop + yBot) / 2;

    // 计算 2D 衍射波场到离屏纹理
    const W2 = offCv.width, H2 = offCv.height;
    const data = offImg.data;
    const xWallGrid = W2 * xWallRatio;
    const cyGrid = H2 / 2;
    const dGrid = (effD / boxH) * H2;
    const lamGrid = (effLam / boxW) * W2;
    const phOff = T * 5.2;
    for (let j = 0; j < H2; j++) {
      for (let i = 0; i < W2; i++) {
        const val = diffractionField(i, j, xWallGrid, cyGrid, dGrid, lamGrid, phOff, effMode);
        const idx = (j * W2 + i) * 4;
        // 温暖水波配色：波峰红金、波谷淡青白
        const pos = Math.max(0, val), neg = Math.max(0, -val);
        data[idx] = Math.round(253 - neg * 45 + pos * 2);
        data[idx + 1] = Math.round(246 - pos * 110 - neg * 15);
        data[idx + 2] = Math.round(240 - pos * 95 + neg * 14);
        data[idx + 3] = 255;
      }
    }
    offCtx.putImageData(offImg, 0, 0);

    ctx.save();
    squirclePath(ctx, xL, yTop, boxW, boxH, 36); ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(offCv, xL, yTop, boxW, boxH);

    // 挡板或障碍物渲染（带可拖动手柄）
    ctx.fillStyle = '#3B2226';
    const halfD = effD / 2;
    if (effMode === 'slit') {
      ctx.fillRect(xWallPx - 12, yTop, 24, cyPx - halfD - yTop);
      ctx.fillRect(xWallPx - 12, cyPx + halfD, 24, yBot - (cyPx + halfD));
      // 缝宽双箭头标尺与可拖动手柄
      ctx.fillStyle = C.accent;
      ctx.beginPath(); ctx.arc(xWallPx, cyPx - halfD, 14, 0, TWO_PI); ctx.fill();
      ctx.beginPath(); ctx.arc(xWallPx, cyPx + halfD, 14, 0, TWO_PI); ctx.fill();
      ctx.strokeStyle = C.ink; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(xWallPx + 26, cyPx - halfD); ctx.lineTo(xWallPx + 26, cyPx + halfD); ctx.stroke();
      api.tex(ctx, L`$d=${Math.round(effD)}$`, xWallPx + 36, cyPx + 10, { size: 22, weight: 700, color: C.ink });
    } else {
      ctx.fillRect(xWallPx - 16, cyPx - halfD, 32, effD);
      if (!egg5g) {
        ctx.fillStyle = C.accent;
        ctx.beginPath(); ctx.arc(xWallPx, cyPx - halfD, 14, 0, TWO_PI); ctx.fill();
        ctx.beginPath(); ctx.arc(xWallPx, cyPx + halfD, 14, 0, TWO_PI); ctx.fill();
      } else {
        api.tex(ctx, '教学楼混凝土柱', xWallPx, cyPx - halfD - 18, { size: 20, weight: 700, align: 'center', color: C.ink });
      }
    }

    // 彩蛋①：墙后「玩手机同学」图标与信号格实时变化
    if (egg5g) {
      const px = xWallPx + 360, py = cyPx;
      const hasSig = band === '2g';
      const shakeX = hasSig ? 0 : Math.sin(T * 42) * 3;
      ctx.save();
      ctx.translate(px + shakeX, py);
      // 手机机身卡片
      squirclePath(ctx, -84, -108, 168, 216, 34);
      ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = hasSig ? C.green : C.accent; ctx.stroke();
      // 4 格信号柱
      for (let b = 0; b < 4; b++) {
        const bh = 16 + b * 14;
        ctx.fillStyle = hasSig ? C.green : (b === 0 ? C.accent : '#E5D8D3');
        squirclePath(ctx, -48 + b * 24, -10 - bh, 16, bh, 7); ctx.fill();
      }
      if (!hasSig) {
        ctx.strokeStyle = C.accent; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(22, -70); ctx.lineTo(52, -40); ctx.moveTo(52, -70); ctx.lineTo(22, -40); ctx.stroke();
      }
      ctx.restore();
      api.tex(ctx, hasSig ? '2G 满格：长波轻松绕过墙!' : '5G 无服务 460ms：短波被挡死!', px, py + 52, { size: 22, weight: 800, align: 'center', color: hasSig ? C.green : C.accent });
      api.tex(ctx, hasSig ? L`$f$ 低 $\Rightarrow \lambda$ 大，明显衍射` : L`$f$ 极高 $\Rightarrow \lambda$ 极短，衍射极弱`, px, py + 88, { size: 19, weight: 600, align: 'center', color: C.ink2 });
    }

    // 阴影区路程差探针（用惠更斯 + 峰谷抵消本质讲透 d 与 λ 的关系）
    let probeInfo = null;
    if (m2State.probeOn && !egg5g) {
      probeInfo = diffractionShadowProbe(m2State.px, m2State.py, xWallPx, cyPx, effD, effLam, effMode);
      const drawRay = (sPt, col, lbl, dxOff, dyOff) => {
        ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.setLineDash([7, 5]);
        ctx.beginPath(); ctx.moveTo(sPt.x, sPt.y); ctx.lineTo(m2State.px, m2State.py); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(sPt.x, sPt.y, 6.5, 0, TWO_PI); ctx.fill();
        api.tex(ctx, lbl, (sPt.x + m2State.px) / 2 + dxOff, (sPt.y + m2State.py) / 2 + dyOff, { size: 17, weight: 800, align: 'center', color: col });
      };
      drawRay(probeInfo.sTop, C.blue, L`$r_{\text{上}}$`, -16, -16);
      drawRay(probeInfo.sBot, C.gold, L`$r_{\text{下}}$`, 18, 22);

      ctx.fillStyle = 'rgba(21,128,61,.18)';
      ctx.beginPath(); ctx.arc(m2State.px, m2State.py, 22, 0, TWO_PI); ctx.fill();
      ctx.fillStyle = C.green;
      ctx.beginPath(); ctx.arc(m2State.px, m2State.py, 11, 0, TWO_PI); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
      api.tex(ctx, '探针 P', m2State.px + 16, m2State.py - 12, { size: 19, weight: 800, color: C.green });
    }

    ctx.restore();
    ctx.strokeStyle = C.line; ctx.lineWidth = 2;
    squirclePath(ctx, xL, yTop, boxW, boxH, 36); ctx.stroke();

    // 顶部信息栏 + 波长调节滑条（画布内可拖动）
    const ratioLam = effLam / effD;
    const obvious = ratioLam >= 0.45;
    api.tex(ctx, egg5g ? '彩蛋 · 为什么 5G 基站比 2G/4G 密得多？' : L`波长 $\lambda=${Math.round(effLam)}$ · 尺寸 $d=${Math.round(effD)}$ · $\lambda/d=${ratioLam.toFixed(2)}$`, xL + 26, yTop + 42, { size: 23, weight: 700, color: C.ink });
    api.tex(ctx, obvious ? '✓ 明显衍射（波绕入阴影区）' : '衍射不明显（近似直线传播）', xR - 26, yTop + 42, { size: 22, weight: 800, align: 'right', color: obvious ? C.green : C.ink3 });

    // 右下角「峰谷凑半波长」剖析卡（开启探针时显示，避让左下波长滑块）
    if (probeInfo) {
      const cx0 = 804, cy0 = 626, cw = 536, ch = 216;
      ctx.save();
      squirclePath(ctx, cx0, cy0, cw, ch, 28);
      ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fill();
      ctx.strokeStyle = probeInfo.canCancel ? C.accent : C.green; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.restore();

      const colC = probeInfo.canCancel ? C.accent : C.green;
      const badge = probeInfo.canCancel
        ? (effMode === 'slit' ? '✓ 凑出 ≥ λ/2：上下半缝峰谷互消 → 抹平!' : '✓ 遮挡宽 d ≫ λ：两侧互消后难绕入中心!')
        : (effMode === 'slit' ? '✕ 差值 < λ/2：凑不出半波长 → 无法抵消，绕满!' : '✕ 障碍物窄 d ≲ λ：绕过两侧直接汇合!');
      api.tex(ctx, L`阴影区探针：$\Delta r_{\max} = ${probeInfo.drMax.toFixed(1)} = ${probeInfo.halfLamCount.toFixed(2)}\cdot\frac{\lambda}{2}$`, cx0 + 18, cy0 + 36, { size: 19, weight: 800, color: C.ink });
      ctx.fillStyle = probeInfo.canCancel ? 'rgba(184,29,44,.09)' : 'rgba(21,128,61,.10)';
      squirclePath(ctx, cx0 + 16, cy0 + 52, cw - 32, 42, 16); ctx.fill();
      api.tex(ctx, badge, cx0 + cw / 2, cy0 + 80, { size: 18, weight: 800, align: 'center', color: colC });

      // 卡内下半部分：左侧高中生白话解析 + 右侧 160px 迷你双波合成示意
      const tipA = probeInfo.canCancel ? '上半缝波峰总能在下半缝' : '再怎么斜拐路程差都不够';
      const tipB = probeInfo.canCancel ? '找到慢 λ/2 的波谷把你抹平' : '半个波长，波峰碰不到波谷！';
      api.tex(ctx, tipA, cx0 + 18, cy0 + 132, { size: 18, weight: 600, color: C.ink2 });
      api.tex(ctx, tipB, cx0 + 18, cy0 + 164, { size: 18, weight: 800, color: colC });
      api.tex(ctx, '拖绿点 P 可试阴影区各角度', cx0 + 18, cy0 + 196, { size: 16, color: C.ink3 });

      const wx0 = cx0 + 332, wx1 = cx0 + cw - 20, wyc = cy0 + 154, wAmp = 22;
      ctx.strokeStyle = 'rgba(94,74,71,.25)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(wx0, wyc); ctx.lineTo(wx1, wyc); ctx.stroke();
      const dPhi = probeInfo.canCancel ? Math.PI * 0.96 : Math.min(Math.PI * 0.45, (probeInfo.drPair / Math.max(10, effLam)) * TWO_PI);
      const drawMini = (fn, col, lw, dash = []) => {
        ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.setLineDash(dash); ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
          const th = (i / 60) * TWO_PI * 1.5 - T * 4.0;
          const X = wx0 + (i / 60) * (wx1 - wx0);
          const Y = wyc - fn(th) * wAmp;
          i === 0 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y);
        }
        ctx.stroke(); ctx.setLineDash([]);
      };
      drawMini(th => Math.sin(th), C.blue, 2, [5, 4]);
      drawMini(th => Math.sin(th + dPhi), C.gold, 2, [5, 4]);
      drawMini(th => (Math.sin(th) + Math.sin(th + dPhi)) * 0.65, colC, 3.6);
    }

    // 波长滑块条（上移至 sy=782 并加半透明白底背板，与下方拖红点说明拉开 54px 净空）
    if (!egg5g) {
      const sx0 = 228, sx1 = 738, sy = 782;
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,.88)';
      squirclePath(ctx, 108, 756, 654, 52, 999); ctx.fill();
      ctx.strokeStyle = C.line; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.restore();

      api.tex(ctx, L`调波长 $\lambda$`, sx0 - 18, sy + 7, { size: 19, weight: 700, align: 'right', color: C.ink });
      ctx.strokeStyle = 'rgba(94,74,71,.25)'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx0, sy); ctx.lineTo(sx1, sy); ctx.stroke();
      const frac = Math.max(0, Math.min(1, (lam - 24) / (110 - 24)));
      const kx = sx0 + frac * (sx1 - sx0);
      ctx.strokeStyle = C.accent; ctx.beginPath(); ctx.moveTo(sx0, sy); ctx.lineTo(kx, sy); ctx.stroke();
      ctx.fillStyle = C.accent; ctx.beginPath(); ctx.arc(kx, sy, 13, 0, TWO_PI); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();

      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,.88)';
      squirclePath(ctx, xWallPx - 186, 818, 372, 32, 999); ctx.fill();
      ctx.restore();
      api.tex(ctx, '↑ 上下拖红点调缝宽 / 障碍物尺寸', xWallPx, 841, { size: 18, weight: 700, align: 'center', color: C.ink2 });
    }

    drawPill(ctx, M2_BTNS[0].x, M2_BTNS[0].y, M2_BTNS[0].w, M2_BTNS[0].h, M2_BTNS[0].label, !egg5g && mode === 'slit');
    drawPill(ctx, M2_BTNS[1].x, M2_BTNS[1].y, M2_BTNS[1].w, M2_BTNS[1].h, M2_BTNS[1].label, !egg5g && mode === 'obstacle');
    drawPill(ctx, M2_BTNS[2].x, M2_BTNS[2].y, M2_BTNS[2].w, M2_BTNS[2].h, M2_BTNS[2].label, !egg5g && d < 60 && lam > 80, C.green);
    drawPill(ctx, M2_BTNS[3].x, M2_BTNS[3].y, M2_BTNS[3].w, M2_BTNS[3].h, M2_BTNS[3].label, !egg5g && d > 230 && lam < 35, C.ink2);
    drawPill(ctx, M2_BTNS[4].x, M2_BTNS[4].y, M2_BTNS[4].w, M2_BTNS[4].h, M2_BTNS[4].label, !egg5g && m2State.probeOn, C.green);
    drawPill(ctx, M2_BTNS[5].x, M2_BTNS[5].y, M2_BTNS[5].w, M2_BTNS[5].h, M2_BTNS[5].label, egg5g, C.blue);
    if (egg5g) drawPill(ctx, M2_BTNS[6].x, M2_BTNS[6].y, M2_BTNS[6].w, M2_BTNS[6].h, band === '5g' ? '切 2G 长波' : '切 5G 短波', true, C.gold);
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
    name: '模块三：波的反射与波的折射',
    steps: [
      { id: 'm1_obs',   hint: '拖入射光线改变角度（点击「垂直入射」看波长变化）', auto: () => [{ at: 0, call: a => { m1State.iDeg = 42; m1State.v1 = 300; m1State.v2 = 180; pushM1(api.T); a.done('m1_obs'); } }] },
      { id: 'm1_n0',    kind: 'write', write: L`接上幕惠更斯原理：界面处先碰到的质点先发子波圆，包络切线立刻给出反射与折射新波面` },
      { id: 'm1_n1',    kind: 'write', write: L`反射定律：三线共面、分居法线两侧，$i'=i$；同介质 $v$ 不变，同心等半径子波圆 $x_{11''}=x_{22'}=vt$ 证全等` },
      { id: 'm1_n2',    kind: 'write', write: L`反射现象与特征：回声、雷声轰鸣、空房更响；反射中 $f$、$v$、$\lambda$ 均不变` },
      { id: 'm1_huy',   hint: '点「惠更斯波面推导」展开大小子波圆几何推导', auto: () => [{ at: 0, call: a => { m1State.huygens = true; pushM1(api.T); a.done('m1_huy'); } }] },
      { id: 'm1_n3',    kind: 'write', write: L`折射定律：$\frac{\sin i}{\sin r}=\frac{v_1}{v_2}=\frac{\lambda_1}{\lambda_2}$；$v$ 越小越偏向法线（水波深水快、浅水慢）` },
      { id: 'm1_n4',    kind: 'write', write: L`折射几何本质：平行波线 1、2 先后入界面，因 $v_1\ne v_2$ 致子波圆半径一大一小（$v_1 t\ne v_2 t$），切线偏转` },
      { id: 'm1_n5',    kind: 'write', write: L`跨介质铁律：$f$ 由波源决定不变；$v$ 由介质决定改变；$\lambda=\frac{v}{f}$ 随 $v$ 同增同减` },
      { id: 'm1_n6',    kind: 'write', write: L`易错：垂直入射（$i=0^\circ$）方向不变，但 $v$ 和 $\lambda$ 仍变；折射时通常同时伴随反射` },
    ],
  }];

  const actsM2 = [{
    name: '模块四：波的衍射（d 与 λ 的本质）',
    steps: [
      { id: 'm2_slit',         hint: '拖挡板调狭缝大小 $d$，或点「窄缝·长波」看明显衍射', auto: () => [{ at: 0, call: a => { m2State.egg5g = false; m2State.probeOn = false; m2State.d = 68; m2State.lam = 96; pushM2(api.T); a.done('m2_slit'); } }] },
      { id: 'm2_n1',           kind: 'write', write: L`波的衍射：波绕过障碍物或穿过缝、孔进入几何阴影区继续传播的现象` },
      { id: 'm2_n2',           kind: 'write', write: L`普遍性：一切波都能发生衍射，衍射是波特有的现象；只有「明显」与「不明显」之分` },
      { id: 'm2_wide_probe',   hint: '宽缝·短波下看阴影区探针：上下半缝凑得出 $\\lambda/2$，峰谷互消成直影', auto: () => [{ at: 0, call: a => { m2State.egg5g = false; m2State.mode = 'slit'; m2State.d = 260; m2State.lam = 28; m2State.probeOn = true; m2State.px = 820; m2State.py = 285; pushM2(api.T); a.done('m2_wide_probe'); } }] },
      { id: 'm2_narrow_probe', hint: '窄缝·长波下看阴影区探针：最大路程差 $<\\lambda/2$，凑不出波谷来抵消，饱满半圆灌满阴影！', auto: () => [{ at: 0, call: a => { m2State.egg5g = false; m2State.mode = 'slit'; m2State.d = 44; m2State.lam = 96; m2State.probeOn = true; m2State.px = 820; m2State.py = 285; pushM2(api.T); a.done('m2_narrow_probe'); } }] },
      { id: 'm2_n_essence',    kind: 'write', write: L`惠更斯+叠加本质：$d \gg \lambda$ 时阴影区路程差轻松 $\ge\frac{\lambda}{2}$，峰谷两两互消；$d \lesssim \lambda$ 时凑不出半波长无法抵消，明显绕弯` },
      { id: 'm2_n3',           kind: 'write', write: L`明显衍射条件：缝、孔或障碍物尺寸 $d$ 跟波长 $\lambda$ 相差不多，或比波长更小（$d \lesssim \lambda$）` },
      { id: 'm2_n4',           kind: 'write', write: L`控制变量：$\lambda$ 一定 $d$ 越小越明显；$d$ 一定 $\lambda$ 越大（$f$ 越小）越明显；直线传播是衍射不明显的近似` },
      { id: 'm2_n5',           kind: 'write', write: L`物理量不变：衍射在同一介质中进行，通过缝、孔前后 $v$、$f$、$\lambda$ 均不变` },
      { id: 'm2_5g',           hint: '点「5G 穿墙实验」切换 2G/5G 观察频率与绕障能力', auto: () => [{ at: 0, call: a => { m2State.egg5g = true; m2State.probeOn = false; m2State.band = '5g'; pushM2(api.T); a.done('m2_5g'); } }] },
      { id: 'm2_n6',           kind: 'write', write: L`生活应用：声波 $\lambda\in[1.7\,\mathrm{cm},17\,\mathrm{m}]$（隔墙有耳）；水波绕芦苇；长波翻山；5G 频率高 $\lambda$ 短绕障弱、基站密` },
    ],
  }];

  return {
    acts: part === 'm1' ? actsM1 : actsM2,
    mount() {},
    attach(a) { api = a; },
    sim() {},
    render(ctx, T) {
      if (part === 'm1') renderM1(ctx, T);
      else renderM2(ctx, T);
    },
    hit(x, y, T) {
      if (part === 'm1') {
        applyM1State(T);
        const ox = 660, oy = 470, radI = m1State.iDeg * DEG;
        const inX = ox - Math.sin(radI) * 340, inY = oy - Math.cos(radI) * 340;
        if (Math.hypot(x - inX, y - inY) < 62) return 'ray';
        return null;
      }
      applyM2State(T);
      if (!m2State.egg5g) {
        if (m2State.probeOn && Math.hypot(x - m2State.px, y - m2State.py) < 58) return 'probe';
        if (x >= 198 && x <= 768 && Math.abs(y - 782) < 30) return 'lam';
        const xWallPx = 92 + (1360 - 92) * 0.38, cyPx = (148 + 860) / 2;
        if (Math.abs(x - xWallPx) < 58 && Math.abs(Math.abs(y - cyPx) - m2State.d / 2) < 52) return 'jaw';
      }
      return null;
    },
    grab(h, x, y, T) {
      this.drag(h, x, y, T);
    },
    drag(h, x, y, T) {
      if (part === 'm1' && h === 'ray') {
        const ox = 660, oy = 470;
        const dx = Math.max(0, ox - x), dy = Math.max(40, oy - y);
        m1State.iDeg = Math.max(0, Math.min(75, Math.round(Math.atan2(dx, dy) / DEG)));
        pushM1(T);
      } else if (part === 'm2') {
        if (h === 'probe') {
          const xWallPx = 92 + (1360 - 92) * 0.38;
          m2State.px = Math.max(Math.round(xWallPx + 42), Math.min(1326, Math.round(x)));
          m2State.py = Math.max(216, Math.min(808, Math.round(y)));
          pushM2(T);
        } else if (h === 'lam') {
          const frac = Math.max(0, Math.min(1, (x - 228) / (738 - 228)));
          m2State.lam = Math.round(24 + frac * (110 - 24));
          pushM2(T);
        } else if (h === 'jaw') {
          const cyPx = (148 + 860) / 2;
          m2State.d = Math.max(28, Math.min(340, Math.round(Math.abs(y - cyPx) * 2)));
          pushM2(T);
        }
      }
    },
    release() {},
    tap(x, y, T) {
      if (part === 'm1') {
        for (const b of M1_BTNS) {
          if (!hitRect(x, y, b)) continue;
          if (b.id === 'slow') { m1State.v1 = 300; m1State.v2 = 180; if (m1State.iDeg === 0) m1State.iDeg = 42; }
          else if (b.id === 'fast') { m1State.v1 = 180; m1State.v2 = 300; if (m1State.iDeg === 0) m1State.iDeg = 32; }
          else if (b.id === 'perp') { m1State.iDeg = 0; m1State.huygens = false; }
          else if (b.id === 'huy') { m1State.huygens = !m1State.huygens; if (m1State.huygens && m1State.iDeg < 15) m1State.iDeg = 42; }
          pushM1(T);
          return;
        }
      } else {
        for (const b of M2_BTNS) {
          if (!hitRect(x, y, b)) continue;
          if (b.id === 'slit') { m2State.egg5g = false; m2State.mode = 'slit'; }
          else if (b.id === 'obs') { m2State.egg5g = false; m2State.mode = 'obstacle'; }
          else if (b.id === 'narrow') { m2State.egg5g = false; m2State.d = 44; m2State.lam = 96; }
          else if (b.id === 'wide') { m2State.egg5g = false; m2State.d = 260; m2State.lam = 28; }
          else if (b.id === 'probe') { m2State.egg5g = false; m2State.probeOn = !m2State.probeOn; }
          else if (b.id === 'egg5g') { m2State.egg5g = !m2State.egg5g; if (m2State.egg5g) { m2State.probeOn = false; playSignalSfx(m2State.band); } }
          else if (b.id === 'band' && m2State.egg5g) { m2State.band = m2State.band === '5g' ? '2g' : '5g'; playSignalSfx(m2State.band); }
          pushM2(T);
          return;
        }
      }
    },
    truncate(t) {
      ev = ev.filter(e => e.t <= t);
      if (part === 'm1') applyM1State(t);
      else applyM2State(t);
    },
  };
}
