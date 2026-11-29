// 模块二：惠更斯原理（一维绳波 → 二维四圈水波接力 → 峰谷叠加“互相抚平”深度揭秘 → 平面波包络直线）
import { squirclePath } from '../../player/squircle.js';
import { TWO_PI, huygensRingComplex, huygensProbeSample } from './lec13_math.js';

const C = {
  accent: '#B81D2C', deep: '#8C2A2C', soft: '#D9635C',
  ink: '#2E1519', ink2: '#5E4A47', ink3: '#97817C',
  tint: '#F5DCC4', line: '#EFC0B8', bg: '#FDF6F0',
  gold: '#C27C0E', blue: '#2563eb', green: '#15803d',
  teal: '#176B87',
};

export function lec13HuygensBoard() {
  let api = null;
  let ev = [];
  const last = (type, T) => { let r = null; for (const e of ev) if (e.type === type && e.t <= T) r = e; return r; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeOut = p => 1 - Math.pow(1 - clamp(p, 0, 1), 3);
  const L = String.raw;

  const BOX = { xL: 92, xR: 1360, yTop: 148, yBot: 860 };
  const TANK = { xL: 114, xR: 854, yTop: 206, yBot: 836, cx: 484, cy: 521, ringR: 165, waveR: 105, lam: 46, nSrc: 36 };
  const RING_RADII = [64, 128, 192, 256];
  const RING_COUNTS = [12, 18, 24, 30];

  const st = {
    mode: '1d',        // '1d' | 'rings' | 'flatten' | 'plane'
    ringCount: 1,
    ringT: 0,
    showArcs: true,
    px: TANK.cx + 270,
    py: TANK.cy,
  };

  function getBtns() {
    const isFlatten = st.mode === 'flatten';
    const onOut = Math.hypot(st.px - TANK.cx, st.py - TANK.cy) > TANK.ringR + TANK.waveR - 22;
    return [
      { id: '1d',      label: '1D 绳波',        x: 92,   y: 912, w: 150, h: 56 },
      { id: 'rings',   label: '2D 四圈接力',    x: 256,  y: 912, w: 196, h: 56 },
      { id: 'step3',   label: isFlatten ? (onOut ? '探针→内侧看抚平' : '探针→外沿看加强') : `下一圈 (${st.ringCount}/4)`, x: 466, y: 912, w: 226, h: 56 },
      { id: 'arcs',    label: st.showArcs ? '隐藏子波圆' : '显示子波圆', x: 706, y: 912, w: 184, h: 56 },
      { id: 'flatten', label: '为何互相抚平',    x: 904,  y: 912, w: 210, h: 56 },
      { id: 'plane',   label: '平面波包络',      x: 1128, y: 912, w: 204, h: 56 },
    ];
  }

  function pushCfg(T) {
    ev.push({
      t: T, type: 'huy_cfg',
      mode: st.mode, ringCount: st.ringCount, ringT: st.ringT,
      showArcs: st.showArcs, px: st.px, py: st.py,
    });
  }
  function applyCfg(T) {
    const e = last('huy_cfg', T);
    if (e) {
      st.mode = e.mode;
      st.ringCount = e.ringCount;
      st.ringT = e.ringT;
      st.showArcs = e.showArcs;
      st.px = e.px;
      st.py = e.py;
    }
  }

  // ── 离屏二维惠更斯复振幅缓存（首次 4ms 预计算，之后每帧 <0.3ms） ──
  const FW = 140, FH = 140;
  const offCv = document.createElement('canvas');
  offCv.width = FW; offCv.height = FH;
  const offCtx = offCv.getContext('2d');
  const offImg = offCtx.createImageData(FW, FH);
  let fieldCache = null;

  function ensureFieldCache() {
    if (fieldCache) return fieldCache;
    const re = new Float32Array(FW * FH);
    const im = new Float32Array(FW * FH);
    const x0 = TANK.xL, w = TANK.xR - TANK.xL;
    const y0 = TANK.yTop, h = TANK.yBot - TANK.yTop;
    for (let j = 0; j < FH; j++) {
      const y = y0 + ((j + 0.5) / FH) * h;
      for (let i = 0; i < FW; i++) {
        const x = x0 + ((i + 0.5) / FW) * w;
        const idx = j * FW + i;
        const c = huygensRingComplex(x, y, TANK.cx, TANK.cy, TANK.ringR, TANK.nSrc, TANK.lam, TANK.waveR);
        re[idx] = c.re;
        im[idx] = c.im;
      }
    }
    fieldCache = { re, im };
    return fieldCache;
  }

  // ── 通用绘制小组件 ──
  function hitRect(x, y, b) { return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; }

  function drawPill(ctx, x, y, w, h, label, active = false, color = C.accent) {
    ctx.save();
    squirclePath(ctx, x, y, w, h, 999);
    ctx.fillStyle = active ? color : 'rgba(255,255,255,.92)';
    ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = active ? color : C.line; ctx.stroke();
    ctx.restore();
    api.tex(ctx, label, x + w / 2, y + h * 0.63, { size: 21, weight: 700, align: 'center', color: active ? '#fff' : C.ink });
  }

  function drawBead3D(ctx, x, y, r = 10, accent = false, alpha = 1) {
    if (alpha <= 0.02) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    // 投影
    ctx.fillStyle = 'rgba(46,21,25,.16)';
    ctx.beginPath(); ctx.arc(x + 1.5, y + 3, r, 0, TWO_PI); ctx.fill();
    // 球体径向高光
    const g = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.12, x, y, r);
    if (accent) {
      g.addColorStop(0, '#FFE4A3');
      g.addColorStop(0.45, '#DF8B1E');
      g.addColorStop(1, '#9A5608');
    } else {
      g.addColorStop(0, '#B9EAFA');
      g.addColorStop(0.42, '#2B87A8');
      g.addColorStop(1, '#12465B');
    }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TWO_PI); ctx.fill();
    ctx.strokeStyle = accent ? 'rgba(255,255,255,.85)' : 'rgba(255,255,255,.6)';
    ctx.lineWidth = 1.4; ctx.stroke();
    ctx.restore();
  }

  function drawSpring(ctx, x1, y1, x2, y2, coils = 6, amp = 7, color = C.teal, lw = 2.2) {
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 6) return;
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    const pad = Math.min(12, len * 0.16);
    ctx.lineTo(x1 + ux * pad, y1 + uy * pad);
    const span = len - 2 * pad;
    const steps = coils * 2;
    for (let i = 1; i < steps; i++) {
      const f = i / steps;
      const side = i % 2 === 1 ? 1 : -1;
      const px = x1 + ux * (pad + span * f) + nx * amp * side;
      const py = y1 + uy * (pad + span * f) + ny * amp * side;
      ctx.lineTo(px, py);
    }
    ctx.lineTo(x2 - ux * pad, y2 - uy * pad);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  function drawArrowV(ctx, x, y, dy, color) {
    if (Math.abs(dy) < 8) return;
    ctx.save();
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + dy); ctx.stroke();
    const s = dy > 0 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(x, y + dy + s * 4);
    ctx.lineTo(x - 6, y + dy - s * 6);
    ctx.lineTo(x + 6, y + dy - s * 6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawStageFrame(ctx) {
    ctx.save();
    squirclePath(ctx, BOX.xL, BOX.yTop, BOX.xR - BOX.xL, BOX.yBot - BOX.yTop, 36);
    ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.fill();
    ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  }

  // ── 态 0：1D 绳波起手 ──
  function render1D(ctx, T) {
    const { xL, xR, yTop, yBot } = BOX;
    const yc = 515, n = 15, x0 = 228, stepX = 72, A = 92;
    const omega = 3.6, k = 0.017;

    ctx.save();
    squirclePath(ctx, xL, yTop, xR - xL, yBot - yTop, 36); ctx.clip();
    const bgGrad = ctx.createLinearGradient(0, yTop, 0, yBot);
    bgGrad.addColorStop(0, '#F4FAFC');
    bgGrad.addColorStop(1, '#FDF8F2');
    ctx.fillStyle = bgGrad; ctx.fillRect(xL, yTop, xR - xL, yBot - yTop);

    // 水平平衡参考线
    ctx.strokeStyle = 'rgba(94,74,71,.24)'; ctx.lineWidth = 2; ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.moveTo(x0 - 44, yc); ctx.lineTo(x0 + (n - 1) * stepX + 44, yc); ctx.stroke();
    ctx.setLineDash([]);

    const pts = [];
    for (let i = 0; i < n; i++) {
      const bx = x0 + i * stepX;
      const ph = omega * T - k * (bx - x0);
      const y = yc - A * Math.sin(ph);
      const vy = -A * omega * Math.cos(ph);
      pts.push({ x: bx, y, vy });
      // 原地竖直虚线轨迹
      ctx.strokeStyle = 'rgba(23,107,135,.18)'; ctx.lineWidth = 1.8; ctx.setLineDash([4, 5]);
      ctx.beginPath(); ctx.moveTo(bx, yc - A - 18); ctx.lineTo(bx, yc + A + 18); ctx.stroke();
      ctx.setLineDash([]);
    }

    // 弹簧连线：拉扯斜率大时亮金橙色
    let maxSlope = 0, hiIdx = 4;
    for (let i = 0; i < n - 1; i++) {
      const p = pts[i], q = pts[i + 1];
      const slope = Math.abs(q.y - p.y) / stepX;
      const pull = clamp((slope - 0.35) / 0.85, 0, 1);
      if (i >= 3 && i <= 10 && slope > maxSlope) { maxSlope = slope; hiIdx = i; }
      const col = pull > 0.35 ? C.gold : 'rgba(23,107,135,.68)';
      drawSpring(ctx, p.x, p.y, q.x, q.y, 5, 7 + pull * 3, col, 2.2 + pull * 1.4);
    }

    // 水珠与局部速度小箭头
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      if (i === 0 || i % 3 === 1) {
        drawArrowV(ctx, p.x, p.y + (p.vy > 0 ? 18 : -18), clamp(p.vy * 0.14, -42, 42), i === 0 ? C.accent : C.gold);
      }
      drawBead3D(ctx, p.x, p.y, i === 0 ? 15 : 12, i === 0);
    }

    // 标注：波源 & 弹簧接力（固定放在波峰上方安全白卡内，细引线指向拉伸处，永不撞弹簧或水珠）
    api.tex(ctx, '波源水珠', x0, yc + A + 52, { size: 20, weight: 800, align: 'center', color: C.accent });
    const mp = pts[hiIdx], nq = pts[hiIdx + 1];
    const mx = (mp.x + nq.x) / 2, my = (mp.y + nq.y) / 2;
    const lx = clamp(mx, 360, 980), ly = yc - A - 54;
    ctx.strokeStyle = C.gold; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(lx, ly + 18); ctx.stroke();
    ctx.fillStyle = C.gold; ctx.beginPath(); ctx.arc(mx, my, 4.5, 0, TWO_PI); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.94)';
    squirclePath(ctx, lx - 96, ly - 18, 192, 36, 999); ctx.fill();
    ctx.strokeStyle = C.gold; ctx.lineWidth = 1.6; ctx.stroke();
    api.tex(ctx, '相邻弹簧拉扯接力', lx, ly + 8, { size: 19, weight: 700, align: 'center', color: C.gold });

    // 右上方波传播方向箭头
    ctx.strokeStyle = C.teal; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(xR - 270, yTop + 106); ctx.lineTo(xR - 90, yTop + 106); ctx.stroke();
    ctx.fillStyle = C.teal;
    ctx.beginPath(); ctx.moveTo(xR - 80, yTop + 106); ctx.lineTo(xR - 98, yTop + 98); ctx.lineTo(xR - 98, yTop + 114); ctx.closePath(); ctx.fill();
    api.tex(ctx, '振动向右接力传波（质点只原地上下跳）', xR - 185, yTop + 92, { size: 19, weight: 700, align: 'center', color: C.teal });

    ctx.restore();

    api.tex(ctx, '衔接第 12 讲：一维绳波（只拉左右两个邻居）', xL + 28, yTop + 44, { size: 23, weight: 800, color: C.ink });
    api.tex(ctx, '想一想：把绳子铺成二维水面，中心跳一下会拉动谁？', xR - 28, yTop + 44, { size: 21, weight: 700, align: 'right', color: C.accent });
    api.tex(ctx, '一维里每颗水珠只拉前后邻居；点「2D 四圈接力」，看它铺成整片池塘 →', (xL + xR) / 2, yBot - 22, { size: 22, weight: 700, align: 'center', color: C.ink2 });
  }

  // ── 态 1：升维 2D 水面 · 四圈逐层精细推演 ──
  function renderRings(ctx, T) {
    const { xL, xR, yTop, yBot } = BOX;
    const cx = 548, cy = 504, pondR = 296;
    const rc = st.ringCount;
    const grow = easeOut((T - st.ringT) / 0.85);

    ctx.save();
    squirclePath(ctx, xL, yTop, xR - xL, yBot - yTop, 36); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,.90)'; ctx.fillRect(xL, yTop, xR - xL, yBot - yTop);

    // 日光浅青池塘圆形水池
    const pg = ctx.createRadialGradient(cx - 40, cy - 40, 20, cx, cy, pondR);
    pg.addColorStop(0, '#E3F4FA');
    pg.addColorStop(0.75, '#EDF7FB');
    pg.addColorStop(1, '#F8FBFD');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.arc(cx, cy, pondR, 0, TWO_PI); ctx.fill();
    ctx.strokeStyle = 'rgba(23,107,135,.22)'; ctx.lineWidth = 2.5; ctx.stroke();

    // 若第 1 圈，绘制中心 O 拉向第 1 圈 12 颗水珠的径向弹簧拉扯线
    if (rc === 1) {
      const n1 = RING_COUNTS[0], R1 = RING_RADII[0] * grow;
      for (let m = 0; m < n1; m++) {
        const a = (TWO_PI * m) / n1;
        drawSpring(ctx, cx, cy, cx + R1 * Math.cos(a), cy + R1 * Math.sin(a), 3, 4, 'rgba(194,124,14,.65)', 1.8);
      }
    }

    // 绘制第 1..rc 圈已成型的波纹环与子波珠
    for (let k = 1; k <= rc; k++) {
      const isNewest = k === rc;
      const rBase = RING_RADII[k - 1];
      const rCur = isNewest ? (k === 1 ? rBase * grow : RING_RADII[k - 2] + 64 * grow) : rBase;
      const breath = Math.sin(T * 2.8 - k * 1.1) * 2.0;
      const R = rCur + (isNewest && grow < 0.99 ? 0 : breath);

      // 当前波面环（新诞生的包络圈亮金，老波面清青）
      ctx.save();
      ctx.strokeStyle = isNewest && rc >= 2 ? C.gold : 'rgba(23,107,135,.72)';
      ctx.lineWidth = isNewest && rc >= 2 ? 4.2 : 2.6;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, TWO_PI); ctx.stroke();
      ctx.restore();

      // 上一圈子波源向外画出的惠更斯小圆（只保留最关键的这一层子波圆，画面极其整洁不糊！）
      if (st.showArcs && rc >= 2 && k === rc - 1) {
        const nSrc = RING_COUNTS[k - 1];
        const subR = 64 * grow;
        for (let m = 0; m < nSrc; m++) {
          const a = (TWO_PI * m) / nSrc;
          const sx = cx + rBase * Math.cos(a), sy = cy + rBase * Math.sin(a);
          if (subR > 3) {
            ctx.save();
            ctx.strokeStyle = 'rgba(37,99,235,.32)';
            ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.arc(sx, sy, subR, 0, TWO_PI); ctx.stroke();
            ctx.restore();
          }
          drawBead3D(ctx, sx, sy, 8.5, true, 0.96);
        }
      } else if (k === rc) {
        // 最新一圈的水珠节点
        const nPts = RING_COUNTS[k - 1];
        for (let m = 0; m < nPts; m++) {
          const a = (TWO_PI * m) / nPts;
          drawBead3D(ctx, cx + R * Math.cos(a), cy + R * Math.sin(a), k === 1 ? 8 : 6.5, false, isNewest ? grow : 0.78);
        }
      }
    }

    // 中心波源 O（随简谐振动呼吸高光）
    const pulse = 0.5 + 0.5 * Math.sin(T * 4.0);
    ctx.fillStyle = `rgba(184,29,44,${0.12 + 0.14 * pulse})`;
    ctx.beginPath(); ctx.arc(cx, cy, 18 + pulse * 8, 0, TWO_PI); ctx.fill();
    drawBead3D(ctx, cx, cy, 12, true);
    api.tex(ctx, 'O', cx + 16, cy + 16, { size: 19, weight: 800, color: C.accent });

    // 右侧独立卡片：中心 O 原地上下跳剖面 + 逐圈解说（x = 898..1336）
    const rx = 898, ry = 204, rw = 438, rh = 608;
    ctx.fillStyle = 'rgba(253,246,240,.92)';
    squirclePath(ctx, rx, ry, rw, rh, 30); ctx.fill();
    ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.stroke();

    api.tex(ctx, '侧视剖面：俯视图背后其实在上下跳', rx + 22, ry + 42, { size: 20, weight: 800, color: C.ink });
    // 侧视迷你剖面框（y = ry+60..ry+240）
    const px0 = rx + 26, px1 = rx + rw - 26, pyc = ry + 158, pmx = (px0 + px1) / 2;
    ctx.fillStyle = '#FFFFFF';
    squirclePath(ctx, px0 - 6, ry + 58, px1 - px0 + 12, 188, 22); ctx.fill();
    ctx.strokeStyle = 'rgba(23,107,135,.22)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(94,74,71,.22)'; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(px0, pyc); ctx.lineTo(px1, pyc); ctx.stroke();
    ctx.setLineDash([]);

    // 对称向外传播的水面波形剖面（覆盖到第 rc 圈）
    const reach = rc === 1 ? 45 * grow : ((rc - 1 + grow) / 4) * 170;
    ctx.strokeStyle = C.teal; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const f = (i / 120) * 2 - 1; // -1 .. +1
      const X = pmx + f * 176;
      const d = Math.abs(f) * 176;
      const env = d <= reach + 18 ? Math.exp(-Math.max(0, d - reach) / 10) : 0;
      const Y = pyc - Math.cos(0.14 * d - T * 4.0) * 32 * env;
      i === 0 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y);
    }
    ctx.stroke();
    const oy = pyc - Math.cos(-T * 4.0) * 32;
    drawBead3D(ctx, pmx, oy, 9, true);
    api.tex(ctx, '中心 O 原地上下跳', pmx, ry + 234, { size: 17, weight: 700, align: 'center', color: C.accent });

    // 四圈步骤卡片文字（清晰适中字号，左右留白充足）
    const titles = [
      '第 1 圈诞生：点亮首圈水珠',
      '第 2 圈诞生：子波接力画小圆',
      '第 3 圈诞生：包络外推一圈',
      '第 4 圈完整：为何不见小圆？',
    ];
    const bodies = [
      '中心 O 上下振动，靠水面张力将周围\n一圈 12 颗水珠拉起，形成第 1 圈波纹。',
      '第 1 圈每颗水珠都化身新子波源，\n各自向外画小圆；外沿相切长出金光第 2 圈。',
      '第 2 圈 18 颗水珠继续接力画小圆，\n新外沿包络面稳稳外扩为第 3 圈水波。',
      '第 3 圈 24 颗水珠再画小圆切出第 4 圈！\n追问：内部满塘小圆，肉眼为何看不见？',
    ];
    api.tex(ctx, titles[rc - 1], rx + 22, ry + 298, { size: 22, weight: 800, color: C.accent });
    const lines = bodies[rc - 1].split('\n');
    lines.forEach((ln, idx) => {
      api.tex(ctx, ln, rx + 22, ry + 344 + idx * 36, { size: 18, weight: 600, color: C.ink });
    });

    // 圈数进度指示条 (1..4)
    for (let k = 1; k <= 4; k++) {
      const bx = rx + 22 + (k - 1) * 98, by = ry + 448;
      ctx.fillStyle = k <= rc ? (k === rc && rc >= 2 ? C.gold : C.teal) : '#EFE5DF';
      squirclePath(ctx, bx, by, 88, 36, 999); ctx.fill();
      api.tex(ctx, `第 ${k} 圈`, bx + 44, by + 24, { size: 17, weight: 700, align: 'center', color: k <= rc ? '#fff' : C.ink3 });
    }

    // 底部图例
    drawBead3D(ctx, rx + 34, ry + 528, 8, true);
    api.tex(ctx, '金色水珠 = 当前子波源', rx + 54, ry + 535, { size: 18, weight: 700, color: C.ink2 });
    ctx.strokeStyle = 'rgba(37,99,235,.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(rx + 34, ry + 568, 9, 0, TWO_PI); ctx.stroke();
    api.tex(ctx, '蓝色细圆 = 每个子波源发出的小圆', rx + 54, ry + 575, { size: 18, weight: 600, color: C.ink2 });

    ctx.restore();

    api.tex(ctx, `二维水面逐圈推演 · 当前第 ${rc} / 4 圈`, xL + 28, yTop + 44, { size: 23, weight: 800, color: C.ink });
    api.tex(ctx, rc >= 2 ? '波面上每一点，都是新的子波源（惠更斯原理）' : '二维水面比一维绳子多出整圈邻居', xR - 28, yTop + 44, { size: 21, weight: 700, align: 'right', color: C.gold });
    api.tex(ctx, rc < 4 ? '点底部「下一圈」一圈一圈看清接力过程 →' : '四圈接力已完成！点「为何互相抚平」看内侧小圆去哪了 →', (xL + xR) / 2, yBot - 22, { size: 22, weight: 700, align: 'center', color: rc < 4 ? C.ink2 : C.accent });
  }

  // ── 态 2：终极解谜「为什么看不见无数小圆？」（峰谷叠加场 + 可拖拽探针 P） ──
  function renderFlatten(ctx, T) {
    const { xL, xR, yTop, yBot } = BOX;
    const ph = T * 2.8;
    const cache = ensureFieldCache();
    const cPh = Math.cos(ph), sPh = Math.sin(ph);
    const data = offImg.data;
    const cxGrid = (TANK.cx - TANK.xL) / (TANK.xR - TANK.xL) * FW;
    const cyGrid = (TANK.cy - TANK.yTop) / (TANK.yBot - TANK.yTop) * FH;
    const maxRGrid = (TANK.ringR + TANK.waveR + 36) / (TANK.xR - TANK.xL) * FW;

    for (let j = 0; j < FH; j++) {
      for (let i = 0; i < FW; i++) {
        const idx = j * FW + i;
        const distG = Math.hypot(i - cxGrid, j - cyGrid);
        const mask = distG > maxRGrid ? Math.max(0, 1 - (distG - maxRGrid) / 8) : 1;
        const val = clamp((cache.re[idx] * cPh + cache.im[idx] * sPh) * mask, -1, 1);
        const p4 = idx * 4;
        const pos = Math.max(0, val), neg = Math.max(0, -val);
        // 暖象牙底 (#FBF7F0) + 暖红金波峰 + 清蓝波谷
        data[p4]     = Math.round(251 - neg * 78 + pos * 4);
        data[p4 + 1] = Math.round(247 - pos * 116 - neg * 32);
        data[p4 + 2] = Math.round(240 - pos * 110 + neg * 14);
        data[p4 + 3] = 255;
      }
    }
    offCtx.putImageData(offImg, 0, 0);

    ctx.save();
    squirclePath(ctx, xL, yTop, xR - xL, yBot - yTop, 36); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fillRect(xL, yTop, xR - xL, yBot - yTop);

    // 左侧 2D 峰谷叠加水槽卡片
    ctx.save();
    squirclePath(ctx, TANK.xL, TANK.yTop, TANK.xR - TANK.xL, TANK.yBot - TANK.yTop, 30);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(offCv, TANK.xL, TANK.yTop, TANK.xR - TANK.xL, TANK.yBot - TANK.yTop);

    // 叠加参考圆：子波源母环 + 采样小圆（波峰实线 / 波谷虚线）+ 金色外沿包络圈
    ctx.strokeStyle = 'rgba(23,107,135,.32)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(TANK.cx, TANK.cy, TANK.ringR, 0, TWO_PI); ctx.stroke();

    if (st.showArcs) {
      const nShow = 12;
      for (let m = 0; m < nShow; m++) {
        const a = (TWO_PI * m) / nShow;
        const sx = TANK.cx + TANK.ringR * Math.cos(a), sy = TANK.cy + TANK.ringR * Math.sin(a);
        // 仅画前向半圆弧，画面干净且直指“前峰实线+后谷虚线”
        ctx.strokeStyle = 'rgba(184,29,44,.22)'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.arc(sx, sy, TANK.waveR, a - 1.35, a + 1.35); ctx.stroke();
        ctx.strokeStyle = 'rgba(37,99,235,.22)'; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(sx, sy, Math.max(10, TANK.waveR - TANK.lam * 0.5), a - 1.25, a + 1.25); ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // 外沿包络高亮虚线圈
    const envR = TANK.ringR + TANK.waveR;
    ctx.strokeStyle = 'rgba(194,124,14,.75)'; ctx.lineWidth = 2.6; ctx.setLineDash([10, 7]);
    ctx.beginPath(); ctx.arc(TANK.cx, TANK.cy, envR, 0, TWO_PI); ctx.stroke();
    ctx.setLineDash([]);

    // 母波源水珠
    for (let m = 0; m < 24; m++) {
      const a = (TWO_PI * m) / 24;
      drawBead3D(ctx, TANK.cx + TANK.ringR * Math.cos(a), TANK.cy + TANK.ringR * Math.sin(a), 5.5, false, 0.88);
    }

    // 探针 P 物理采样与两条波源连线
    const sample = huygensProbeSample(st.px, st.py, TANK.cx, TANK.cy, TANK.ringR, TANK.nSrc, TANK.lam, TANK.waveR, ph);
    const drawRayLine = (src, col) => {
      ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(src.sx, src.sy); ctx.lineTo(st.px, st.py); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(src.sx, src.sy, 7.5, 0, TWO_PI); ctx.fill();
    };
    drawRayLine(sample.s1, C.blue);
    drawRayLine(sample.s2, C.gold);

    // 探针 P 绿点手柄
    ctx.fillStyle = 'rgba(21,128,61,.18)';
    ctx.beginPath(); ctx.arc(st.px, st.py, 22, 0, TWO_PI); ctx.fill();
    ctx.fillStyle = C.green;
    ctx.beginPath(); ctx.arc(st.px, st.py, 11, 0, TWO_PI); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
    api.tex(ctx, '探针 P', st.px + 16, st.py - 12, { size: 19, weight: 800, color: C.green });

    ctx.restore();
    ctx.strokeStyle = C.line; ctx.lineWidth = 2;
    squirclePath(ctx, TANK.xL, TANK.yTop, TANK.xR - TANK.xL, TANK.yBot - TANK.yTop, 30); ctx.stroke();

    // 底部图例条（贴在水槽最下方内部，无遮挡）
    api.tex(ctx, '红金 = 波峰↑ · 蓝 = 波谷↓ · 象牙白 = 互相抚平=0（拖动绿点 P 任意探查）', (TANK.xL + TANK.xR) / 2, TANK.yBot - 16, { size: 18, weight: 700, align: 'center', color: C.ink2 });

    // 右侧独立白卡：P 点局部波形剖析台（x = 874..1338, y = 206..836）
    const rx = 874, ry = 206, rw = 464, rh = 630;
    ctx.fillStyle = '#FFFFFF';
    squirclePath(ctx, rx, ry, rw, rh, 30); ctx.fill();
    ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.stroke();

    api.tex(ctx, 'P 点局部波形剖析台', rx + 24, ry + 44, { size: 23, weight: 800, color: C.ink });

    // 结论徽章
    const isStr = sample.kind === 'strengthen';
    const isCan = sample.kind === 'cancel';
    const vCol = isStr ? C.green : isCan ? C.accent : C.gold;
    const vBg = isStr ? 'rgba(21,128,61,.10)' : isCan ? 'rgba(184,29,44,.09)' : 'rgba(194,124,14,.10)';
    const vText = isStr
      ? '外沿包络：波峰 + 波峰 → 加强！'
      : isCan
        ? '内侧交错：波峰 + 波谷 → 互相抚平 ≈ 0！'
        : '过渡交界：步调未全齐，振幅偏弱';
    ctx.fillStyle = vBg;
    squirclePath(ctx, rx + 22, ry + 64, rw - 44, 52, 22); ctx.fill();
    ctx.strokeStyle = vCol; ctx.lineWidth = 2; ctx.stroke();
    api.tex(ctx, vText, rx + rw / 2, ry + 98, { size: 21, weight: 800, align: 'center', color: vCol });

    // 物理量化读数
    api.tex(ctx, L`到圆心 $d=${Math.round(sample.dist)}\,\mathrm{px}$ · 外沿半径 $R=${envR}$`, rx + 24, ry + 154, { size: 19, weight: 700, color: C.ink2 });
    api.tex(ctx, L`两子波路程差 $\Delta r = ${sample.dr.toFixed(1)} \approx ${sample.halfLamRatio.toFixed(2)}\cdot\frac{\lambda}{2}$`, rx + 24, ry + 190, { size: 20, weight: 700, color: vCol });
    api.tex(ctx, L`合振幅比值：$|y_1+y_2|_{\max} = ${sample.amp.toFixed(2)}$`, rx + 24, ry + 226, { size: 19, weight: 700, color: C.ink });

    // 实时双子波叠加示波器（y = ry+258 .. ry+498）
    const ox0 = rx + 26, ox1 = rx + rw - 26, oyc = ry + 382, oAmp = 46;
    ctx.fillStyle = '#FDF9F5';
    squirclePath(ctx, ox0 - 6, ry + 252, ox1 - ox0 + 12, 246, 22); ctx.fill();
    ctx.strokeStyle = 'rgba(94,74,71,.16)'; ctx.lineWidth = 1.5; ctx.stroke();

    ctx.strokeStyle = 'rgba(94,74,71,.28)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(ox0, oyc); ctx.lineTo(ox1, oyc); ctx.stroke();

    const plotOsc = (fn, col, lw, dash = []) => {
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.setLineDash(dash); ctx.beginPath();
      for (let i = 0; i <= 150; i++) {
        const tau = T - (1 - i / 150) * 2.6;
        const X = ox0 + (i / 150) * (ox1 - ox0);
        const Y = oyc - fn(tau) * oAmp;
        i === 0 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y);
      }
      ctx.stroke(); ctx.setLineDash([]);
    };
    const k = sample.k, r1 = sample.r1, r2 = sample.r2, wR = TANK.waveR;
    plotOsc(tau => Math.cos(k * (r1 - wR) - tau * 2.8), C.blue, 2.4, [7, 5]);
    plotOsc(tau => Math.cos(k * (r2 - wR) - tau * 2.8), C.gold, 2.4, [7, 5]);
    plotOsc(tau => Math.cos(k * (r1 - wR) - tau * 2.8) + Math.cos(k * (r2 - wR) - tau * 2.8), C.accent, 4.4);

    api.tex(ctx, '蓝虚线：子波 1 · 金虚线：子波 2', ox0 + 8, ry + 278, { size: 17, weight: 700, color: C.ink2 });
    api.tex(ctx, '红实线：合振动（看红线振幅！）', ox0 + 8, ry + 486, { size: 18, weight: 800, color: C.accent });

    // 底部高中生白话总结（留足右侧边距）
    const tip1 = isStr
      ? '最外沿子波同步抵达，波峰撞波峰一起翻倍，'
      : '内侧交叉区各路子波步调错开半拍，峰遇谷互消，';
    const tip2 = isStr
      ? '所以肉眼只看见最外一圈光滑亮起的新水波！'
      : '于是无数小圆自己把对方擦成了平静水面！';
    api.tex(ctx, tip1, rx + 24, ry + 548, { size: 17.5, weight: 600, color: C.ink });
    api.tex(ctx, tip2, rx + 24, ry + 584, { size: 17.5, weight: 800, color: vCol });

    ctx.restore();

    api.tex(ctx, '揭秘：为什么我们看不见满塘交叉的无数小圆？', xL + 28, yTop + 44, { size: 23, weight: 800, color: C.ink });
    api.tex(ctx, '波的叠加原理 × 惠更斯原理', xR - 28, yTop + 44, { size: 21, weight: 700, align: 'right', color: C.accent });
  }

  // ── 态 3：排成一排画圆 → 平面波包络直线（无缝接反射/折射） ──
  function renderPlane(ctx, T) {
    const { xL, xR, yTop, yBot } = BOX;
    const xSrc = 430, n = 11, y0 = 272, stepY = 48, lam = 68;
    const cycle = (T * 0.45) % 1;
    const waveR = 54 + cycle * 96; // 54 .. 150 循环推进展示外切包络直推

    ctx.save();
    squirclePath(ctx, xL, yTop, xR - xL, yBot - yTop, 36); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,.90)'; ctx.fillRect(xL, yTop, xR - xL, yBot - yTop);

    // 左侧浅蓝池水区
    const pg = ctx.createLinearGradient(xL, 0, 740, 0);
    pg.addColorStop(0, '#E6F4FA');
    pg.addColorStop(0.85, '#F3FAFD');
    pg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = pg;
    ctx.fillRect(xL, yTop + 68, 660, yBot - yTop - 110);

    // 左侧入射平行平面波前
    for (let i = 0; i < 4; i++) {
      const ix = xSrc - (i + 1) * lam + cycle * 24;
      if (ix < xL + 36 || ix >= xSrc - 10) continue;
      ctx.strokeStyle = 'rgba(23,107,135,.48)'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(ix, y0 - 24); ctx.lineTo(ix, y0 + (n - 1) * stepY + 24); ctx.stroke();
    }

    // 母平面波面（竖排 11 颗子波源）
    ctx.strokeStyle = 'rgba(23,107,135,.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(xSrc, y0 - 20); ctx.lineTo(xSrc, y0 + (n - 1) * stepY + 20); ctx.stroke();

    for (let m = 0; m < n; m++) {
      const sy = y0 + m * stepY;
      if (st.showArcs) {
        // 前向半圆波峰弧（实线）+ 后随半个波长波谷弧（淡虚线）
        ctx.strokeStyle = 'rgba(23,107,135,.55)'; ctx.lineWidth = 1.9;
        ctx.beginPath(); ctx.arc(xSrc, sy, waveR, -Math.PI / 2, Math.PI / 2); ctx.stroke();
        if (waveR > lam * 0.52) {
          ctx.strokeStyle = 'rgba(184,29,44,.25)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]);
          ctx.beginPath(); ctx.arc(xSrc, sy, waveR - lam * 0.5, -Math.PI / 2, Math.PI / 2); ctx.stroke();
          ctx.setLineDash([]);
        }
        // 相邻圆侧面交叉处标记红 ×（互相抵消）
        if (m < n - 1) {
          const midY = sy + stepY * 0.5;
          const dxCross = Math.sqrt(Math.max(0, waveR * waveR - (stepY * 0.5) * (stepY * 0.5)));
          const cxDot = xSrc + dxCross - 12;
          ctx.strokeStyle = 'rgba(184,29,44,.65)'; ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cxDot - 5, midY - 5); ctx.lineTo(cxDot + 5, midY + 5);
          ctx.moveTo(cxDot + 5, midY - 5); ctx.lineTo(cxDot - 5, midY + 5);
          ctx.stroke();
        }
      }
      drawBead3D(ctx, xSrc, sy, 8, false);
    }

    // 最前端金色发光包络直线（新平面波面）
    const envX = xSrc + waveR;
    ctx.strokeStyle = 'rgba(194,124,14,.26)'; ctx.lineWidth = 11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(envX, y0); ctx.lineTo(envX, y0 + (n - 1) * stepY); ctx.stroke();
    ctx.strokeStyle = C.gold; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(envX, y0); ctx.lineTo(envX, y0 + (n - 1) * stepY); ctx.stroke();

    // 三条垂直波线箭头（波线始终垂直波面）
    for (const ry of [y0 + 72, y0 + 240, y0 + 408]) {
      ctx.strokeStyle = C.green; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(envX + 10, ry); ctx.lineTo(envX + 86, ry); ctx.stroke();
      ctx.fillStyle = C.green;
      ctx.beginPath(); ctx.moveTo(envX + 94, ry); ctx.lineTo(envX + 78, ry - 7); ctx.lineTo(envX + 78, ry + 7); ctx.closePath(); ctx.fill();
    }
    api.tex(ctx, '波线 ⊥ 波面', envX + 52, y0 + 224, { size: 19, weight: 800, align: 'center', color: C.green });
    api.tex(ctx, '新平面波面（包络直线）', envX, y0 - 22, { size: 20, weight: 800, align: 'center', color: C.gold });

    // 右侧桥接卡片（x = 778..1328, y = 248..770）
    const kx = 778, ky = 246, kw = 548, kh = 524;
    ctx.fillStyle = 'rgba(253,246,240,.94)';
    squirclePath(ctx, kx, ky, kw, kh, 30); ctx.fill();
    ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.stroke();

    api.tex(ctx, '为什么直线波能一直笔直前推？', kx + 28, ky + 52, { size: 24, weight: 800, color: C.ink });
    const ptsText = [
      ['1. 并排画圆：', '排成一排的子波源同时向外画半圆。', C.teal],
      ['2. 消掉两侧：', '侧面交错处峰谷互消（红 ×），左右能量抹平。', C.accent],
      ['3. 直线前推：', '最前端切线步调完全一致，叠出下一条直线波面。', C.gold],
      ['4. 几何桥梁：', '波线（传播方向）永远垂直于波面！', C.green],
    ];
    ptsText.forEach(([hd, bd, col], idx) => {
      const yy = ky + 124 + idx * 78;
      api.tex(ctx, hd, kx + 28, yy, { size: 21, weight: 800, color: col });
      api.tex(ctx, bd, kx + 28, yy + 32, { size: 19, weight: 600, color: C.ink2 });
    });

    ctx.fillStyle = 'rgba(184,29,44,.08)';
    squirclePath(ctx, kx + 24, ky + 428, kw - 48, 74, 22); ctx.fill();
    api.tex(ctx, '下一幕预告：波面斜撞墙面或水界', kx + kw / 2, ky + 458, { size: 18, weight: 800, align: 'center', color: C.accent });
    api.tex(ctx, '→ 反射角与折射定律直接推出来！', kx + kw / 2, ky + 486, { size: 18, weight: 800, align: 'center', color: C.accent });

    ctx.restore();

    api.tex(ctx, '特例推演：直线波面是怎样一步步平推向前的', xL + 28, yTop + 44, { size: 23, weight: 800, color: C.ink });
    api.tex(ctx, '新波面 = 所有子波最外沿公切线', xR - 28, yTop + 44, { size: 21, weight: 700, align: 'right', color: C.gold });
  }

  const acts = [{
    name: '模块二：惠更斯原理（一维升二维 · 四圈水波）',
    steps: [
      { id: 'huy_1d',     hint: '先看一维绳波：每颗水珠只拉左右邻居；再点下一步升到二维水面', auto: () => [{ at: 0, call: a => { st.mode = '1d'; st.showArcs = true; pushCfg(api.T); a.done('huy_1d'); } }] },
      { id: 'huy_n1',     kind: 'write', write: L`一维到二维：水珠只在原地上下跳，靠张力拉扯四周一整圈邻居接力振起来` },
      { id: 'huy_ring1',  hint: '二维第 1 圈：中心水珠 O 上下振动，拉起第一圈 12 颗邻居', auto: () => [{ at: 0, call: a => { st.mode = 'rings'; st.ringCount = 1; st.ringT = api.T; st.showArcs = true; pushCfg(api.T); a.done('huy_ring1'); } }] },
      { id: 'huy_ring2',  hint: '第 1 圈 12 颗水珠化身子波源画小圆，外沿相切长出第 2 圈！', auto: () => [{ at: 0, call: a => { st.mode = 'rings'; st.ringCount = 2; st.ringT = api.T; st.showArcs = true; pushCfg(api.T); a.done('huy_ring2'); } }] },
      { id: 'huy_ring4',  hint: '继续接力到第 4 圈：追问「内侧那么多小圆，为什么肉眼看不见？」', auto: () => [{ at: 0, call: a => { st.mode = 'rings'; st.ringCount = 4; st.ringT = api.T; st.showArcs = true; pushCfg(api.T); a.done('huy_ring4'); } }] },
      { id: 'huy_n2',     kind: 'write', write: L`惠更斯原理：波面上每一点都是新的子波源，下一刻波面就是所有子波的外沿包络面` },
      { id: 'huy_fl_out', hint: '探针 P 落在外沿包络圈：观察波峰 + 波峰叠加成亮线', auto: () => [{ at: 0, call: a => { st.mode = 'flatten'; st.showArcs = true; st.px = TANK.cx + 270; st.py = TANK.cy; pushCfg(api.T); a.done('huy_fl_out'); } }] },
      { id: 'huy_fl_in',  hint: '拖动或切换探针 P 到内侧交错区：波峰遇波谷彼此抵消，小圆互相抚平！', auto: () => [{ at: 0, call: a => { st.mode = 'flatten'; st.showArcs = true; st.px = TANK.cx + 206; st.py = TANK.cy + 42; pushCfg(api.T); a.done('huy_fl_in'); } }] },
      { id: 'huy_n3',     kind: 'write', write: L`为何看不见无数小圆：外沿步调一致「峰+峰」加强；内部步调错开「峰+谷」互相抚平` },
      { id: 'huy_plane',  hint: '看平面波并排画圆：两侧互相抵消，只剩最前沿笔直前推', auto: () => [{ at: 0, call: a => { st.mode = 'plane'; st.showArcs = true; pushCfg(api.T); a.done('huy_plane'); } }] },
      { id: 'huy_n4',     kind: 'write', write: L`波面与波线：波线始终垂直于波面；下一幕直接用子波圆推出反射与折射定律` },
    ],
  }];

  return {
    acts,
    mount() {},
    attach(a) { api = a; },
    sim() {},
    render(ctx, T) {
      applyCfg(T);
      drawStageFrame(ctx);
      if (st.mode === '1d') render1D(ctx, T);
      else if (st.mode === 'rings') renderRings(ctx, T);
      else if (st.mode === 'flatten') renderFlatten(ctx, T);
      else renderPlane(ctx, T);

      const btns = getBtns();
      const onOut = Math.hypot(st.px - TANK.cx, st.py - TANK.cy) > TANK.ringR + TANK.waveR - 22;
      drawPill(ctx, btns[0].x, btns[0].y, btns[0].w, btns[0].h, btns[0].label, st.mode === '1d', C.teal);
      drawPill(ctx, btns[1].x, btns[1].y, btns[1].w, btns[1].h, btns[1].label, st.mode === 'rings', C.ink);
      drawPill(ctx, btns[2].x, btns[2].y, btns[2].w, btns[2].h, btns[2].label, st.mode === 'flatten' ? !onOut : st.mode === 'rings' && st.ringCount === 4, C.gold);
      drawPill(ctx, btns[3].x, btns[3].y, btns[3].w, btns[3].h, btns[3].label, st.showArcs, C.blue);
      drawPill(ctx, btns[4].x, btns[4].y, btns[4].w, btns[4].h, btns[4].label, st.mode === 'flatten', C.accent);
      drawPill(ctx, btns[5].x, btns[5].y, btns[5].w, btns[5].h, btns[5].label, st.mode === 'plane', C.green);
    },
    hit(x, y, T) {
      applyCfg(T);
      if (st.mode === 'flatten' && Math.hypot(x - st.px, y - st.py) < 64) return 'probe';
      return null;
    },
    grab(h, x, y, T) { this.drag(h, x, y, T); },
    drag(h, x, y, T) {
      if (h === 'probe') {
        st.px = Math.round(clamp(x, TANK.xL + 28, TANK.xR - 28));
        st.py = Math.round(clamp(y, TANK.yTop + 28, TANK.yBot - 28));
        pushCfg(T);
      }
    },
    release() {},
    tap(x, y, T) {
      applyCfg(T);
      for (const b of getBtns()) {
        if (!hitRect(x, y, b)) continue;
        if (b.id === '1d') { st.mode = '1d'; }
        else if (b.id === 'rings') { st.mode = 'rings'; st.ringCount = 1; st.ringT = T; }
        else if (b.id === 'step3') {
          if (st.mode === 'flatten') {
            const onOut = Math.hypot(st.px - TANK.cx, st.py - TANK.cy) > TANK.ringR + TANK.waveR - 22;
            if (onOut) { st.px = TANK.cx + 206; st.py = TANK.cy + 42; }
            else { st.px = TANK.cx + 270; st.py = TANK.cy; }
          } else {
            st.mode = 'rings';
            st.ringCount = st.ringCount >= 4 ? 1 : st.ringCount + 1;
            st.ringT = T;
          }
        } else if (b.id === 'arcs') {
          st.showArcs = !st.showArcs;
        } else if (b.id === 'flatten') {
          st.mode = 'flatten';
          st.px = TANK.cx + 270;
          st.py = TANK.cy;
        } else if (b.id === 'plane') {
          st.mode = 'plane';
        }
        pushCfg(T);
        return;
      }
    },
    truncate(t) {
      ev = ev.filter(e => e.t <= t);
      applyCfg(t);
    },
  };
}
