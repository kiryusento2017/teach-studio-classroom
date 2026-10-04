// 题图「从书上的线稿长出立体，再动起来」。三拍：
//   静止（sub 0）：原图本身；
//   诞生（动起来后 0~1.6 s）：原图换成「部件已移走」的底图，部件先是原图像素（逐像素一致），
//        再过渡成同位置的矢量线稿，一点点长出体积（高光、投影、螺旋弹簧、金属杆、发光曲线）；
//   运动（1.9 s 起）：按题目的真实规律运动，经过每个特殊点时弹出公式卡片。
// 坐标 = 原图像素（曲线换算见 items/figcal.json，部件见 items/layers.json）。
// 所有公式卡片里的数值都由题目已知量算出，见各图注释。
import { el, arrow, svgText } from '../../../player/lib.js';
import { kit, stage, tex } from './figkit.js';
const PI = Math.PI, BORN = 1.6, GO = 1.9;
const clamp01 = x => Math.max(0, Math.min(1, x));

function frameOf(t) { return { m: t < 0 ? 0 : clamp01(t / BORN), tau: Math.max(0, t - GO), on: t >= 0 }; }
function sprites(ctx, names) {
  const g = el('g', {}, ctx.svg);
  const im = names.map(n => ctx.part(n) && el('image', { href: ctx.part(n), x: 0, y: 0, width: ctx.W, height: ctx.H }, g)).filter(Boolean);
  return { g, set(on, m) { g.style.display = on ? '' : 'none'; im.forEach(i => i.setAttribute('opacity', 1 - stage(m, 0.05, 0.4))); } };
}
function vecLayer(ctx) { const g = el('g', {}, ctx.svg); return { g, set(on, m) { g.style.display = on ? '' : 'none'; g.setAttribute('opacity', stage(m, 0.0, 0.3)); } }; }
function path(c, f, a, b, n = 220) {
  let d = '';
  for (let i = 0; i <= n; i++) { const u = a + (b - a) * i / n; d += (i ? 'L' : 'M') + (c.ox + c.sx * u).toFixed(1) + ',' + (c.oy - c.sy * f(u)).toFixed(1); }
  return d;
}
const P = (c, f, u) => [c.ox + c.sx * u, c.oy - c.sy * f(u)];
// 卡片摆放：优先放进图四周的空白（上/下），否则放锚点旁边；w、h 为屏幕像素
function place(ctx, ax, ay, w = 560, h = 120) {
  const px = n => n / ctx.scale, cw = px(w), ch = px(h), sp = ctx.spare;
  const clampX = x => Math.max(-sp.x + px(8), Math.min(ctx.W + sp.x - cw - px(8), x));
  if (sp.y > ch * 0.8) return ay < ctx.H / 2 ? [clampX(ax - cw / 2), -sp.y + px(6)] : [clampX(ax - cw / 2), ctx.H + sp.y - ch - px(6)];
  if (sp.x > cw * 0.9) return [ax < ctx.W / 2 ? -sp.x + px(8) : ctx.W + sp.x - cw - px(8), Math.max(0, Math.min(ctx.H - ch, ay - ch / 2))];
  const cx = ax > ctx.W * 0.55 ? ax - cw - px(30) : ax + px(30);
  const cy = ay < ctx.H * 0.35 ? ay + px(26) : ay - ch - px(26);
  return [clampX(cx), Math.max(px(6), Math.min(ctx.H - ch, cy))];
}
// 角落：总结卡片固定放的位置（上方空白的左/右）
function corner(ctx, side = 'left', w = 560) {
  const px = n => n / ctx.scale, sp = ctx.spare;
  if (sp.y > px(100)) return [side === 'left' ? -sp.x + px(8) : ctx.W + sp.x - px(w) - px(8), -sp.y + px(6)];
  if (sp.x > px(w * 0.9)) return [side === 'left' ? -sp.x + px(8) : ctx.W + sp.x - px(w) - px(8), px(8)];
  return [side === 'left' ? px(8) : ctx.W - px(w) - px(8), px(8)];
}
// 特殊点：events = [[时刻, 内容, …], …]；当前时刻落在某个事件后 hold 秒内就显示
function eventAt(u, events, hold) {
  for (const e of events) if (u >= e[0] - 0.02 && u < e[0] + hold) return e;
  return null;
}
const showEv = (ctx, card, ev, anchor, w) => {
  if (!ev) return card.set(false, null, null, 0, 0, '');
  const [ax, ay] = anchor(ev);
  const [cx, cy] = place(ctx, ax, ay, w);
  card.set(true, ax, ay, cx, cy, ev[1]);
};

export const FIGS = {
  // ─────────────── 例 1：x = 2cos(πt/2) cm，ω = π/2 rad/s，T = 4 s ───────────────
  // vmax = ωA = π cm/s；amax = ω²A = π²/2 cm/s²
  ex1: { build(ctx) {
    const c = ctx.cal.ex1, K = ctx.K, k = kit(ctx.svg, ctx.scale, K, ctx.rail), px = k.px;
    const f = t => 2 * Math.cos(PI * t / 2);
    const sp = sprites(ctx, ['curve']), V = vecLayer(ctx);
    const ink = k.curve(V.g, { color: '#151515', stroke: 7 }), cv = k.curve(V.g, { color: K.accent, stroke: 7 });
    const ball = k.ball(V.g, { r: px(18), fill: K.accent, stroke: px(3) });
    const arr = el('g', {}, V.g);
    const head = k.card(V.g, K.ink2), card = k.card(V.g);
    const full = path(c, f, 0, 6);
    const EV = [
      [0, '<b>正向最大位移</b>' + tex('x=A=2\\,\\text{cm},\\;v=0') + '<br>' + tex('a=-\\omega^2A=-\\tfrac{\\pi^2}{2}\\,\\text{cm/s}^2')],
      [1, '<b>平衡位置</b>' + tex('x=0,\\;a=0') + '<br>' + tex('|v|=\\omega A=\\pi\\,\\text{cm/s}') + ' 最大'],
      [2, '<b>负向最大位移</b>' + tex('x=-A,\\;v=0') + '<br>' + tex('a=+\\omega^2A') + ' 最大'],
      [3, '<b>平衡位置</b>' + tex('a=0,\\;|v|=\\pi\\,\\text{cm/s}')],
      [4, '<b>t = 4 s</b>　又到正向最大位移<br>' + tex('a') + ' 负向最大　→ 选项 B 对'],
      [5, '<b>平衡位置</b>' + tex('a=0,\\;|v|') + ' 最大']];
    return { frame(t) {
      const { m, tau, on } = frameOf(t);
      sp.set(on, m); V.set(on, m);
      const u = Math.min(6, (tau * 0.8) % 7.2);
      ink.set(full, 0); ink.g.setAttribute('opacity', 1 - stage(m, 0.25, 0.65));
      cv.set(full, m, m >= 1 ? P(c, f, u) : null, m >= 1 ? path(c, f, 0, u) : full);
      cv.g.setAttribute('opacity', stage(m, 0.25, 0.65));
      const y = P(c, f, u)[1];
      ball.set(c.ox, y, m); ball.g.setAttribute('opacity', stage(m, 0.5, 1));
      arr.replaceChildren();
      if (m >= 1) {
        const vv = -PI * Math.sin(PI * u / 2), aa = -(PI * PI / 4) * f(u);
        arrow(arr, c.ox - px(40), y, c.ox - px(40), y - vv * px(22), K.blue, px(6), px(18));
        arrow(arr, c.ox + px(40), y, c.ox + px(40), y - aa * px(16), K.accent, px(6), px(18));
      }
      const [hx, hy] = corner(ctx, 'right');
      head.set(m >= 1, null, null, hx, hy, tex('x=2\\cos\\left(\\tfrac{\\pi}{2}t\\right)\\,\\text{cm}') + '　' + tex('T=4\\,\\text{s}') +
        '<br><span style="color:#2563eb">蓝箭头：速度</span>　<span style="color:#B81D2C">红箭头：加速度</span>');
      showEv(ctx, card, m >= 1 && eventAt(u, EV, 0.95), e => P(c, f, e[0]));
    } };
  } },

  // ─────────────── 例 1 变式 1：x = −10sin(2.5πt) cm（向上为正），T = 0.8 s；vmax = ωA = 25π cm/s ───────────────
  toy: { build(ctx) {
    const c = ctx.cal.toy, K = ctx.K, k = kit(ctx.svg, ctx.scale, K, ctx.rail), px = k.px;
    const f = t => -10 * Math.sin(2 * PI * t / 0.8);
    const sp = sprites(ctx, ['block', 'spring', 'curve']), V = vecLayer(ctx);
    const spr = k.spring(V.g, { n: 9, amp: 11, stroke: 2.4 });
    const blk = k.block(V.g, { w: 66, h: 44, fill: '#F7CBB0', stroke: 2.4 });
    const lab = svgText(V.g, 395, 49, 'A', { 'font-size': 26, 'text-anchor': 'middle', 'font-family': 'Times New Roman' });
    const cv = k.curve(V.g, { color: '#D0538F', stroke: 2.4 });
    const card = k.card(V.g), head = k.card(V.g, K.ink2);
    const full = path(c, f, 0, 1.2);
    const EV = [
      [0.2, '<b>最低点</b>' + tex('x=-10\\,\\text{cm},\\;v=0') + '<br>' + tex('a') + ' 向上最大'],
      [0.4, '<b>平衡位置</b>' + tex('|v|=\\omega A=25\\pi\\,\\text{cm/s}')],
      [0.6, '<b>最高点</b>' + tex('x=+10\\,\\text{cm},\\;v=0') + '<br>' + tex('a') + ' 向下最大'],
      [0.8, '<b>0.4~0.6 s</b>　物块在上升，重力势能增大<br>动能 + 弹性势能减小　→ 选项 D 错']];
    return { frame(t) {
      const { m, tau, on } = frameOf(t);
      sp.set(on, m); V.set(on, m);
      const uu = Math.min(1.2, (tau * 0.45) % 1.5), y = 18 - f(uu) * 2.4;
      blk.set(362, y, m); lab.setAttribute('y', y + 31);
      spr.set(387, 168, 387, y + 44, m, 0.04, 0.04);
      cv.set(full, m, m >= 1 ? P(c, f, uu) : null, m >= 1 ? path(c, f, 0, uu) : full);
      const [hx, hy] = corner(ctx, 'left');
      head.set(m >= 1, null, null, hx, hy, tex('x=-10\\sin(2.5\\pi t)\\,\\text{cm}') + '　' + tex('T=0.8\\,\\text{s}') + '　（向上为正）');
      showEv(ctx, card, m >= 1 && eventAt(uu, EV, 0.32), e => P(c, f, e[0]));
    } };
  } },

  // ─────────────── 例 1 变式 2：挂上 c，从原位置释放。释放瞬间合力 = m_c g（原来弹力已平衡 m_b g）───────────────
  abc: { build(ctx) {
    const K = ctx.K, k = kit(ctx.svg, ctx.scale, K, ctx.rail), px = k.px;
    const sp = sprites(ctx, ['spring', 'b', 'rod', 'c']), V = vecLayer(ctx);
    const lbl = sprites(ctx, ['lb', 'lc']);
    const lines = el('g', {}, V.g);
    const spr = k.spring(V.g, { n: 10, amp: 29, stroke: 5 }), rod = k.rod(V.g, 5);
    const bb = k.ball(V.g, { r: 38, fill: '#A9DDF3', stroke: 5 }), cc = k.ball(V.g, { r: 38, fill: '#8F86C2', stroke: 5 });
    const card = k.card(V.g, K.accent, 420), head = k.card(V.g, K.ink2, 420);
    const A = 70, Y0 = 880, T = 2.4;
    const lvl = (y, txt, col) => { el('line', { x1: 880, y1: y, x2: 1125, y2: y, stroke: col, 'stroke-width': px(2.4), 'stroke-dasharray': `${px(8)} ${px(6)}` }, lines);
      svgText(lines, 1010, y - px(8), txt, { 'font-size': px(24), fill: col }); };
    lvl(Y0, '释放点', K.ink3); lvl(Y0 + A, '新的平衡位置', K.accent); lvl(Y0 + 2 * A, '最低点', K.ink3);
    const EV = [
      [0, '<b>释放点（最高点）</b>' + tex('v=0') + '<br>' + tex('a=\\dfrac{m_c g}{m_b+m_c}') + ' 向下最大'],
      [T / 4, '<b>新的平衡位置</b>' + tex('a=0') + '，' + tex('v') + ' 最大<br>弹簧多伸长 ' + tex('\\dfrac{m_c g}{k}=A')],
      [T / 2, '<b>最低点</b>' + tex('v=0') + '，离释放点 ' + tex('x=2A') + '<br>' + tex('a=\\dfrac{m_c g}{m_b+m_c}') + ' 向上'],
      [3 * T / 4, '<b>回到新平衡位置</b>' + tex('v') + ' 最大，向上']];
    return { frame(t) {
      const { m, tau, on } = frameOf(t);
      sp.set(on, m); V.set(on, m); lbl.g.style.display = on ? '' : 'none';
      lines.setAttribute('opacity', stage(m, 0.7, 1));
      const d = A * (1 - Math.cos(2 * PI * tau / T));
      spr.set(960, 321, 960, 842 + d, m, (395 - 321) / (521 + d), (842 - 785) / (521 + d));
      bb.set(960, Y0 + d, m); rod.set(960, Y0 + 38 + d, 960, 1103 - 38 + d, m); cc.set(960, 1103 + d, m);
      lbl.g.setAttribute('transform', `translate(0,${d})`);
      head.set(m >= 1, null, null, 290, 400, '<b>最高点 → 最低点：半个周期</b>' + tex('t=\\tfrac{T}{2}\\Rightarrow T=2t<4t') + '<br>' + tex('x=2A\\Rightarrow A=\\tfrac{x}{2}') + '　→ 选项 D');
      const ev = m >= 1 && eventAt(((tau % T) + T) % T, EV, 0.55);
      if (ev) { const yy = Y0 + A * (1 - Math.cos(2 * PI * ev[0] / T)); card.set(true, 920, yy, 290, yy - px(60), ev[1]); } else card.set(false, null, null, 0, 0, '');
    } };
  } },

  // ─────────────── 例 2：y(x,t) = 4sin(πx/4 + πt/2) cm，沿 −x 传，λ = 8 m，T = 4 s，v = 2 m/s ───────────────
  // Q（x = 8）：y = 4sin(0.5πt)；P（x = 4）：y = −4sin(0.5πt)
  ex2: { build(ctx) {
    const a = ctx.cal.ex2a, b = ctx.cal.ex2b, K = ctx.K, k = kit(ctx.svg, ctx.scale, K, ctx.rail), px = k.px;
    const sp = sprites(ctx, ['wave', 'P', 'Q', 'curveB']), V = vecLayer(ctx);
    const y = (x, tt) => 4 * Math.sin(PI * x / 4 + PI * tt / 2);
    const wave = k.curve(V.g, { color: '#C64886', stroke: 5 });
    const fB = tt => 4 * Math.sin(PI * tt / 2), cvB = k.curve(V.g, { color: '#C64886', stroke: 5 });
    const bP = k.ball(V.g, { r: 16, fill: '#2563eb', stroke: 4 }), bQ = k.ball(V.g, { r: 16, fill: '#C27C0E', stroke: 4 });
    const dir = el('g', {}, V.g);
    const head = k.card(V.g, K.ink2), card = k.card(V.g), cQ = k.card(V.g, K.gold, 380), cP = k.card(V.g, K.blue, 380);
    const fullB = path(b, fB, 0, 4);
    const EV = [[1, '<b>t = 1 s</b>　Q 到达波峰，P 在波谷<br>Q 比 P 先到波峰　→ 选项 C 错'],
      [2, '<b>t = 2 s</b>　Q、P 都回到平衡位置<br>' + tex('|v|') + ' 最大'], [3.9, '<b>经过一个周期 T = 4 s</b><br>路程 ' + tex('=4A=16\\,\\text{cm}') + '　→ 选项 A 错']];
    return { frame(t) {
      const { m, tau, on } = frameOf(t);
      sp.set(on, m); V.set(on, m);
      const tt = Math.min(4, (tau * 0.7) % 5);
      wave.set(path(a, x => y(x, tt), 0, 8), m);
      cvB.set(fullB, m, m >= 1 ? P(b, fB, tt) : null, m >= 1 ? path(b, fB, 0, tt) : fullB);
      bP.set(a.ox + 4 * a.sx, a.oy - a.sy * y(4, tt), m); bQ.set(a.ox + 8 * a.sx, a.oy - a.sy * y(8, tt), m);
      dir.replaceChildren();
      if (m >= 1) { arrow(dir, a.ox + 7.4 * a.sx, a.oy - 5.2 * a.sy, a.ox + 5.2 * a.sx, a.oy - 5.2 * a.sy, K.accent, px(6), px(20));
        svgText(dir, a.ox + 6.3 * a.sx, a.oy - 5.55 * a.sy, '波沿 −x 传', { 'font-size': px(28), fill: K.accent, 'text-anchor': 'middle' }); }
      const [hx, hy] = corner(ctx, 'right');
      head.set(m >= 1, null, null, hx, hy, tex('\\lambda=8\\,\\text{m},\\;T=4\\,\\text{s},\\;v=\\tfrac{\\lambda}{T}=2\\,\\text{m/s}'));
      const [lx, ly] = corner(ctx, 'left', 380);
      cP.set(m >= 1, a.ox + 4 * a.sx, a.oy - a.sy * y(4, tt), lx, ly, '<b>P</b>　' + tex('y_P=-4\\sin(0.5\\pi t)\\,\\text{cm}') + '<br>→ 选项 D 对');
      cQ.set(m >= 1, a.ox + 8 * a.sx, a.oy - a.sy * y(8, tt), a.ox + 8.4 * a.sx, a.oy + 1.1 * a.sy, '<b>Q</b>　' + tex('y_Q=4\\sin(0.5\\pi t)\\,\\text{cm}'));
      showEv(ctx, card, m >= 1 && eventAt(tt, EV, 0.9), e => P(b, fB, Math.min(4, e[0])));
    } };
  } },

  // ─────────────── 例 2 变式 1：t = 0.1 s 的波形 y = −2sin(πx/2)，沿 −x 传，λ = 4 m，T = 0.8 s，v = 5 m/s ───────────────
  // y(x,t) = −2sin[π(x + 5(t − 0.1))/2]；P 在 x = 2.5 m：y_P = 2sin(2.5πt) cm
  w1: { build(ctx) {
    const a = ctx.cal.w1a, b = ctx.cal.w1b, K = ctx.K, k = kit(ctx.svg, ctx.scale, K, ctx.rail), px = k.px;
    const sp = sprites(ctx, ['wave', 'P', 'curveB']), V = vecLayer(ctx);
    const y = (x, tt) => -2 * Math.sin(PI * (x + 5 * (tt - 0.1)) / 2);
    const wave = k.curve(V.g, { color: '#151515', stroke: 5 });
    const fB = tt => 2 * Math.sin(2 * PI * tt / 0.8), cvB = k.curve(V.g, { color: '#151515', stroke: 5 });
    const bP = k.ball(V.g, { r: 16, fill: '#2563eb', stroke: 4 }), b2 = k.ball(V.g, { r: 14, fill: '#C27C0E', stroke: 4 });
    const clock = svgText(V.g, a.ox + 3.3 * a.sx, a.oy - 2.6 * a.sy, '', { 'font-size': px(34), fill: K.accent, 'font-family': 'Times New Roman' });
    const head = k.card(V.g, K.ink2), card = k.card(V.g), cP = k.card(V.g, K.blue, 400);
    const fullB = path(b, fB, 0, 1.2);
    const EV = [[0.65, '<b>t = 0.65 s</b>　x = 2 m 处的质点<br>在平衡位置下方，向 −y 运动　→ 选项 D 对']];
    return { frame(t) {
      const { m, tau, on } = frameOf(t);
      sp.set(on, m); V.set(on, m);
      const tt = 0.1 + Math.min(1.1, (tau * 0.3) % 1.5);
      wave.set(path(a, x => y(x, tt), 0, 4.15), m);
      cvB.set(fullB, m, m >= 1 ? P(b, fB, tt) : null, m >= 1 ? path(b, fB, 0, tt) : fullB);
      bP.set(a.ox + 2.5 * a.sx, a.oy - a.sy * y(2.5, tt), m);
      b2.set(a.ox + 2 * a.sx, a.oy - a.sy * y(2, tt), m); b2.g.setAttribute('opacity', stage(m, 0.6, 1));
      clock.textContent = m >= 1 ? `t = ${tt.toFixed(2)} s　波沿 −x 传` : '';
      const [hx, hy] = corner(ctx, 'right');
      head.set(m >= 1, null, null, hx, hy, tex('\\lambda=4\\,\\text{m},\\;T=0.8\\,\\text{s},\\;v=5\\,\\text{m/s}'));
      const [lx, ly] = corner(ctx, 'left', 400);
      cP.set(m >= 1, a.ox + 2.5 * a.sx, a.oy - a.sy * y(2.5, tt), lx, ly, '<b>P</b>　' + tex('y_P=2\\sin(2.5\\pi t)\\,\\text{cm}') + '<br>0.1 s 时向上 → 波沿 −x');
      showEv(ctx, card, m >= 1 && eventAt(tt, EV, 0.35), () => [a.ox + 2 * a.sx, a.oy - a.sy * y(2, tt)]);
    } };
  } },

  // ─────────────── 例 2 变式 2：t = 0.5 s 的波形 y = 10sin(2πx/80)，沿 +x 传，λ = 80 cm，T = 1.2 s ───────────────
  // M 在 x = λ/12 ≈ 6.7 cm：y_M = 10sin(5πt/3)；N 在 x = 2λ/3：t = 1.4 s 时 y = −5 cm，向 −y
  w2: { build(ctx) {
    const a = ctx.cal.w2a, b = ctx.cal.w2b, K = ctx.K, k = kit(ctx.svg, ctx.scale, K, ctx.rail), px = k.px;
    const sp = sprites(ctx, ['wave', 'M', 'N', 'curveB']), V = vecLayer(ctx);
    const v0 = 80 / 1.2, y = (x, tt) => 10 * Math.sin(2 * PI * (x - v0 * (tt - 0.5)) / 80);
    const wave = k.curve(V.g, { color: '#C64886', stroke: 5 });
    const fB = tt => 10 * Math.sin(2 * PI * tt / 1.2), cvB = k.curve(V.g, { color: '#C64886', stroke: 5 });
    const bM = k.ball(V.g, { r: 16, fill: '#2563eb', stroke: 4 }), bN = k.ball(V.g, { r: 16, fill: '#C27C0E', stroke: 4 });
    const clock = svgText(V.g, a.ox + 46 * a.sx, a.oy - 9 * a.sy, '', { 'font-size': px(34), fill: K.accent, 'font-family': 'Times New Roman' });
    const head = k.card(V.g, K.ink2), card = k.card(V.g), cM = k.card(V.g, K.blue, 400);
    const fullB = path(b, fB, 0, 1.2);
    const xM = 80 / 12, xN = 160 / 3;
    const EV = [[0.9, '<b>T/4 内路程最小</b>关于最大位移对称<br>' + tex('s=2A(1-\\cos45^\\circ)=(20-10\\sqrt2)\\,\\text{cm}'), 'M'],
      [1.4, '<b>t = 1.4 s</b>　' + tex('y_N=-5\\,\\text{cm}') + '，向 −y 运动<br>→ 选项 C 错', 'N']];
    return { frame(t) {
      const { m, tau, on } = frameOf(t);
      sp.set(on, m); V.set(on, m);
      const tt = 0.5 + Math.min(1.0, (tau * 0.3) % 1.4), tb = tt % 1.2;
      wave.set(path(a, x => y(x, tt), 0, 80), m);
      cvB.set(fullB, m, m >= 1 ? P(b, fB, tb) : null, m >= 1 ? path(b, fB, 0, tb) : fullB);
      bM.set(a.ox + xM * a.sx, a.oy - a.sy * y(xM, tt), m); bN.set(a.ox + xN * a.sx, a.oy - a.sy * y(xN, tt), m);
      clock.textContent = m >= 1 ? `t = ${tt.toFixed(2)} s　波沿 +x 传` : '';
      const [hx, hy] = corner(ctx, 'right');
      head.set(m >= 1, null, null, hx, hy, tex('\\lambda=80\\,\\text{cm},\\;T=1.2\\,\\text{s}') + '<br>' + tex('x_M=\\tfrac{\\lambda}{12}\\approx6.7\\,\\text{cm}') + '　→ 选项 B 错');
      const [lx, ly] = corner(ctx, 'left', 400);
      cM.set(m >= 1, a.ox + xM * a.sx, a.oy - a.sy * y(xM, tt), lx, ly, '<b>M</b>　' + tex('y_M=10\\sin\\tfrac{5\\pi t}{3}\\,\\text{cm}') + '<br>0.5 s 时向下 → 波沿 +x');
      showEv(ctx, card, m >= 1 && eventAt(tt, EV, 0.3), e => { const x = e[2] === 'N' ? xN : xM; return [a.ox + x * a.sx, a.oy - a.sy * y(x, tt)]; });
    } };
  } },

  // ─────────────── 例 3：力传感器下的单摆，T = 1.6 s；最高点 F_min = mg cosθ₀，最低点 F_max = mg(3 − 2cosθ₀) ───────────────
  ex3: { build(ctx) {
    const c = ctx.cal.ex3, K = ctx.K, k = kit(ctx.svg, ctx.scale, K, ctx.rail), px = k.px;
    const sp = sprites(ctx, ['pend', 'curve']), V = vecLayer(ctx);
    const fF = tt => -Math.cos(2 * PI * (tt - 0.1) / 0.8);
    const cv = k.curve(V.g, { color: '#151515', stroke: 5 });
    const Ox = 1249, Oy = 168, L = 618, th0 = 0.12;
    const arc = el('path', { fill: 'none', stroke: K.ink3, 'stroke-width': px(2), 'stroke-dasharray': `${px(6)} ${px(6)}` }, V.g);
    const str = k.rod(V.g, 3), ball = k.ball(V.g, { r: 21, fill: '#9a9aa2', stroke: 3 });
    const head = k.card(V.g, K.ink2), card = k.card(V.g);
    const full = path(c, fF, -0.09, 1.85);
    const EV = [[0.1, '<b>t = 0.1 s　最高点</b>' + tex('v=0') + '<br>' + tex('F_{\\min}=mg\\cos\\theta_0') + '　→ 选项 A 错'],
      [0.5, '<b>t = 0.5 s　最低点</b><br>' + tex('F_{\\max}=mg(3-2\\cos\\theta_0)')],
      [0.9, '<b>t = 0.9 s　另一侧最高点</b><br>两次最高点只隔 ' + tex('\\tfrac T2') + '，' + tex('T=1.6\\,\\text{s}') + '　→ B 错']];
    return { frame(t) {
      const { m, tau, on } = frameOf(t);
      sp.set(on, m); V.set(on, m);
      const tt = -0.09 + Math.min(1.94, (tau * 0.5) % 2.5);
      cv.set(full, m, m >= 1 ? P(c, fF, tt) : null, m >= 1 ? path(c, fF, -0.09, tt) : full);
      const th = th0 * Math.cos(2 * PI * (tt - 0.1) / 1.6), bx = Ox + L * Math.sin(th), by = Oy + L * Math.cos(th);
      str.set(Ox, Oy, bx, by, m); ball.set(bx, by, m);
      arc.setAttribute('d', `M${Ox - L * Math.sin(th0)},${Oy + L * Math.cos(th0)} A${L},${L} 0 0 0 ${Ox + L * Math.sin(th0)},${Oy + L * Math.cos(th0)}`);
      arc.setAttribute('opacity', stage(m, 0.7, 1));
      const [hx, hy] = corner(ctx, 'left');
      head.set(m >= 1, null, null, hx, hy, '摆球每过一次最低点，拉力出现一次峰值<br>' + tex('T=2\\pi\\sqrt{\\tfrac{L}{g}}') + ' 与质量无关　→ 选项 C 对');
      showEv(ctx, card, m >= 1 && eventAt(tt, EV, 0.3), e => P(c, fF, e[0]));
    } };
  } },

  // ─────────────── 例 3 变式 1：甲 x = 2sin(πt/2)（T = 4 s），乙 x = sin(πt/4)（T = 8 s）→ L甲 : L乙 = 1 : 4 ───────────────
  twin: { build(ctx) {
    const A = ctx.cal.twinA, B = ctx.cal.twinB, K = ctx.K, k = kit(ctx.svg, ctx.scale, K, ctx.rail), px = k.px;
    const sp = sprites(ctx, ['curveA', 'curveB']), V = vecLayer(ctx);
    const fa = tt => 2 * Math.sin(PI * tt / 2), fb = tt => Math.sin(PI * tt / 4);
    const ca = k.curve(V.g, { color: '#151515', stroke: 6 }), cb = k.curve(V.g, { color: '#151515', stroke: 6 });
    const ra = k.curve(V.g, { color: K.accent, stroke: 6 }), rb = k.curve(V.g, { color: K.blue, stroke: 6 });
    const ba = k.ball(V.g, { r: px(18), fill: K.accent, stroke: px(3) }), bb = k.ball(V.g, { r: px(15), fill: K.blue, stroke: px(3) });
    const head = k.card(V.g, K.ink2, 620), card = k.card(V.g);
    const FA = path(A, fa, 0, 8), FB = path(B, fb, 0, 8);
    const EV = [[2, '<b>t = 2 s</b>　甲在平衡位置：回复力 = 0<br>乙在最大位移处：' + tex('v=0') + '　→ 选项 A 对'],
      [4, '<b>t = 4 s</b>　甲向 +x 运动，乙向 −x 运动<br>速度方向相反　→ 选项 B 错']];
    return { frame(t) {
      const { m, tau, on } = frameOf(t);
      sp.set(on, m); V.set(on, m);
      const tt = Math.min(8, (tau * 0.9) % 9.5);
      const fadeInk = 1 - stage(m, 0.25, 0.65), col = stage(m, 0.25, 0.65);
      ca.set(FA, 0); cb.set(FB, 0); ca.g.setAttribute('opacity', fadeInk); cb.g.setAttribute('opacity', fadeInk);
      ra.set(FA, m, m >= 1 ? P(A, fa, tt) : null, m >= 1 ? path(A, fa, 0, tt) : FA); ra.g.setAttribute('opacity', col);
      rb.set(FB, m, m >= 1 ? P(B, fb, tt) : null, m >= 1 ? path(B, fb, 0, tt) : FB); rb.g.setAttribute('opacity', col);
      ba.set(A.ox, P(A, fa, tt)[1], m); bb.set(B.ox, P(B, fb, tt)[1], m);
      ba.g.setAttribute('opacity', stage(m, 0.5, 1)); bb.g.setAttribute('opacity', stage(m, 0.5, 1));
      const [hx, hy] = corner(ctx, 'right', 620);
      head.set(m >= 1, null, null, hx, hy, '<span style="color:#B81D2C">甲</span> ' + tex('A=2\\,\\text{cm},T=4\\,\\text{s}') + '　<span style="color:#2563eb">乙</span> ' + tex('A=1\\,\\text{cm},T=8\\,\\text{s}') +
        '<br>' + tex('T\\propto\\sqrt L\\Rightarrow L_{\\text{甲}}:L_{\\text{乙}}=1:4') + '　→ C、D 错');
      showEv(ctx, card, m >= 1 && eventAt(tt, EV, 0.9), e => P(B, fb, e[0]));
    } };
  } },

  // ─────────────── 例 3 变式 2：碰钉单摆 + 频闪；T₁/4 = 3Δt，T₂/4 = 2Δt → L₂ = 4L/9，OP = 5L/9 ───────────────
  // 短摆长按题目结论取 4L/9（书上示意图画得略短），这样频闪恰好落在 2 个间隔上
  peg: { build(ctx) {
    const K = ctx.K, k = kit(ctx.svg, ctx.scale, K, ctx.rail), px = k.px;
    const veil = el('rect', { x: 0, y: 0, width: ctx.W, height: ctx.H, fill: '#fff', opacity: 0 }, ctx.svg);
    const V = vecLayer(ctx);
    const O = [485, 35], Pg = [485, 418], L1 = 633, L2 = 4 / 9 * L1;
    const thL = Math.asin((485 - 265) / Math.hypot(485 - 265, 640 - 35));
    const thR = Math.acos(Math.max(-1, 1 - L1 * (1 - Math.cos(thL)) / L2));
    const T1 = 3.6, T2 = T1 * Math.sqrt(L2 / L1), dt = T1 / 12;
    const ghosts = el('g', {}, V.g);
    const s1 = k.rod(V.g, 4), s2 = k.rod(V.g, 4), ball = k.ball(V.g, { r: 17, fill: '#c8c8cf', stroke: 3 });
    el('circle', { cx: Pg[0], cy: Pg[1], r: px(9), fill: K.accent }, V.g);
    const head = k.card(V.g, K.ink2, 560), info = k.card(V.g, K.accent, 520);
    const at = w => w < T1 / 4 ? { L: true, th: -thL * Math.cos(2 * PI * w / T1) } : { L: false, th: thR * Math.sin(2 * PI * (w - T1 / 4) / T2) };
    const xy = p => p.L || p.th <= 0 ? [O[0] + L1 * Math.sin(p.th), O[1] + L1 * Math.cos(p.th)] : [Pg[0] + L2 * Math.sin(p.th), Pg[1] + L2 * Math.cos(p.th)];
    return { frame(t) {
      const { m, tau, on } = frameOf(t);
      V.set(on, m); veil.setAttribute('opacity', on ? 0.55 * stage(m, 0.3, 1) : 0);
      const span = T1 / 4 + T2 / 4, u = Math.min(span, (tau * 0.7) % (span + 2.5));
      const p = at(u), [bx, by] = xy(p);
      s1.set(O[0], O[1], p.L ? bx : Pg[0], p.L ? by : Pg[1], m);
      s2.g.style.display = p.L ? 'none' : ''; if (!p.L) s2.set(Pg[0], Pg[1], bx, by, m);
      ball.set(bx, by, m);
      ghosts.replaceChildren();
      if (m >= 1) for (let i = 0; i * dt <= u + 1e-6; i++) {
        const [gx, gy] = xy(at(i * dt));
        el('circle', { cx: gx, cy: gy, r: 17, fill: K.accent, opacity: .3 }, ghosts);
        svgText(ghosts, gx, gy + px(40), String(i), { 'font-size': px(26), fill: K.accent, 'text-anchor': 'middle' });
      }
      const [hx, hy] = corner(ctx, 'right', 560);
      head.set(m >= 1 && u >= span - 0.01, null, null, hx, hy, tex('\\tfrac{T_1}{4}=3\\Delta t,\\;\\tfrac{T_2}{4}=2\\Delta t\\Rightarrow\\tfrac{T_2}{T_1}=\\tfrac23') + '<br>' +
        tex('T\\propto\\sqrt L\\Rightarrow L_2=\\tfrac49L,\\;OP=\\tfrac59L') + '　→ 选项 C');
      info.set(m >= 1 && u < span - 0.01, null, null, hx, hy, u < T1 / 4 ? '<b>长摆 L</b>最高点 → 最低点<br>频闪拍下 3 个间隔' : '<b>碰到钉子 P，摆长变短</b><br>最低点 → 最高点：2 个间隔');
    } };
  } },

  // ─────────────── 例 4：平板左右振动驱动三根杆。稳定后频率都等于驱动频率 ───────────────
  // A 杆短、固有频率高（驱动 < 固有）：同相小幅；B 共振：振幅最大，相位落后 90°；C 杆长、固有频率低（驱动 > 固有）：反相小幅
  rods: { build(ctx) {
    const K = ctx.K, k = kit(ctx.svg, ctx.scale, K, ctx.rail), px = k.px;
    const sp = sprites(ctx, ['plate', 'A', 'B', 'C']), V = vecLayer(ctx);
    const lbl = sprites(ctx, ['lA', 'lB', 'lC']);
    const plate = k.rod(V.g, 5);
    const R = [
      { base: 293, top: [275, 535], amp: 9, ph: 0, fill: '#FADBC9' },
      { base: 518, top: [678, 225], amp: 70, ph: -PI / 2, fill: '#F7C29A' },
      { base: 833, top: [873, 102], amp: 16, ph: -PI, fill: '#F8C473' },
    ].map(r => ({ ...r, rod: el('path', { fill: 'none', stroke: '#151515', 'stroke-width': 5, 'stroke-linecap': 'round' }, V.g),
      ball: k.ball(V.g, { r: 52, fill: r.fill, stroke: 5 }) }));
    const lblImgs = [...lbl.g.children];
    const head = k.card(V.g, K.ink2, 560), cB = k.card(V.g, K.accent, 470);
    return { frame(t) {
      const { m, tau, on } = frameOf(t);
      sp.set(on, m); V.set(on, m); lbl.g.style.display = on ? '' : 'none';
      lblImgs.forEach(i => i.setAttribute('opacity', 1));
      const w = 2 * PI / 1.2, grow = Math.min(1, tau / 4), xp = 8 * Math.sin(w * tau) * Math.min(1, tau / 0.6);
      plate.set(160 + xp, 726, 920 + xp, 726, m);
      R.forEach((r, i) => {
        const dx = r.amp * grow * Math.sin(w * tau + r.ph), bx = r.top[0] + dx + xp, by = r.top[1];
        const b0 = r.base + xp, cx = b0 + (r.top[0] - r.base) * 0.05 + dx * 0.15, cy = (722 + by) / 2;
        r.rod.setAttribute('d', `M${b0},722 Q${cx},${cy} ${bx},${by + 52}`);
        r.ball.set(bx, by, m);
        lblImgs[i]?.setAttribute('transform', `translate(${dx + xp},0)`);
      });
      const [hx, hy] = corner(ctx, 'right', 560);
      head.set(m >= 1 && tau > 1, null, null, hx, hy, '稳定后三个球都按 <b>驱动力的频率</b> 振动<br>' + tex('f_A=f_B=f_C=f_{\\text{驱}}') + '　→ 选项 A 对');
      cB.set(m >= 1 && tau > 3.5, 678, 225, 120, 300, '<b>B 振幅最大</b>' + tex('f_{\\text{驱}}\\approx f_{B\\text{固}}') + '<br>C 杆最长，固有频率最低<br>再增大 ' + tex('f_{\\text{驱}}') + '，离它更远，C 振幅变小<br>→ 选项 D 错');
    } };
  } },

  // ─────────────── 例 4 变式 1（原题无图）：浮漂从平衡位置向上开始振动，y = A sin(2πt/T) ───────────────
  float: { noImage: true, w: 1000, h: 560, note: '示意图（原题无图）', build(ctx) {
    const K = ctx.K, k = kit(ctx.svg, ctx.scale, K, ctx.rail), px = k.px, g = ctx.svg;
    const sea = el('path', { fill: '#D7ECF7', stroke: '#151515', 'stroke-width': px(2.5) }, g);
    const fl = el('g', {}, g);
    el('rect', { x: -24, y: -64, width: 48, height: 84, rx: 22, fill: '#fff', stroke: '#151515', 'stroke-width': px(3) }, fl);
    const band = el('rect', { x: -24, y: -64, width: 48, height: 40, rx: 20, fill: K.accent, opacity: 0 }, fl);
    el('line', { x1: 0, y1: -64, x2: 0, y2: -110, stroke: '#151515', 'stroke-width': px(3) }, fl);
    el('line', { x1: 80, y1: 300, x2: 520, y2: 300, stroke: K.ink3, 'stroke-width': px(2), 'stroke-dasharray': `${px(8)} ${px(6)}` }, g);
    svgText(g, 80, 290, '平衡位置', { 'font-size': px(24), fill: K.ink3 });
    const ox = 600, oy = 300, sx = 150, sy = 90, T = 2.4;
    arrow(g, ox, oy, ox + 380, oy, '#151515', px(2.5), px(14)); arrow(g, ox, oy + 130, ox, oy - 140, '#151515', px(2.5), px(14));
    svgText(g, ox + 368, oy + px(36), '<tspan font-style="italic">t</tspan>', { 'font-size': px(30), 'font-family': 'Times New Roman' });
    svgText(g, ox + 14, oy - 128, '<tspan font-style="italic">y</tspan>', { 'font-size': px(30), 'font-family': 'Times New Roman' });
    const cv = k.curve(g, { color: K.accent, stroke: px(4) });
    const card = k.card(g, K.accent, 470), head = k.card(g, K.ink2, 620);
    const EV = [[0.25, '<b>T/4　最高点</b>' + tex('v=0') + '，合力最大<br>→ 选项 C 错'],
      [0.5, '<b>T/2　回到平衡位置</b>　动能最大<br>但路程 ' + tex('=2A\\ne0') + '　→ 选项 B 错'],
      [2, '<b>2T　回到出发点</b><br>合力为零、位移为零　→ 选项 A 对']];
    return { frame(t) {
      const { m, tau } = frameOf(Math.max(0, t));
      band.setAttribute('opacity', t < 0 ? 0 : stage(m, 0.2, 0.8));
      const u = Math.min(2 * T, (tau * 0.8) % (2 * T + 1.5)), yv = Math.sin(2 * PI * u / T);
      let d = 'M80,312';
      for (let x = 80; x <= 520; x += 8) d += ` L${x},${300 + 7 * Math.sin(x / 26 - u * 4)}`;
      sea.setAttribute('d', d + ' L520,520 L80,520 Z');
      fl.setAttribute('transform', `translate(300,${300 - 80 * yv})`);
      let p = '';
      for (let i = 0; i <= 160; i++) { const w = u * i / 160; p += (i ? 'L' : 'M') + (ox + sx * w / T).toFixed(1) + ',' + (oy - sy * Math.sin(2 * PI * w / T)).toFixed(1); }
      cv.set(p, t < 0 ? 0 : 1, [ox + sx * u / T, oy - sy * yv], p);
      head.set(t >= 0, null, null, 60, 6, tex('y=A\\sin\\tfrac{2\\pi t}{T}') + '　从平衡位置向上出发<br>固有周期由浮漂自己决定，与风浪大小无关　→ D 错');
      const ev = t >= 0 && eventAt(u / T, EV, 0.35);
      if (ev) { const ax = ox + sx * ev[0], ay = oy - sy * Math.sin(2 * PI * ev[0]); card.set(true, ax, ay, Math.min(ax - 120, 1000 - 470 / ctx.scale), 380, ev[1]); }
      else card.set(false, null, null, 0, 0, '');
    } };
  } },

  // ─────────────── 例 4 变式 2：T = 2t₀，L = gt₀²/π²，f₀ = 1/(2t₀)，m = (F_max + 2F_min)/(3g) ───────────────
  fres: { build(ctx) {
    const c = ctx.cal.fres, K = ctx.K, k = kit(ctx.svg, ctx.scale, K, ctx.rail), px = k.px;
    const sp = sprites(ctx, ['pend', 'curve']), V = vecLayer(ctx);
    const fF = tt => -Math.cos(2 * PI * tt);
    const cv = k.curve(V.g, { color: '#151515', stroke: 5 });
    const O = [302, 142], L = Math.hypot(448 - 302, 843 - 142), th0 = Math.atan2(448 - 302, 843 - 142);
    const str = k.rod(V.g, 4), ball = k.ball(V.g, { r: 37, fill: '#F7C29A', stroke: 4 });
    const peak = el('circle', { cx: 2831, cy: 229, r: px(14), fill: K.gold, opacity: 0 }, V.g);
    const head = k.card(V.g, K.ink2, 640), card = k.card(V.g);
    const full = path(c, fF, 0, 3);
    const EV = [[0, '<b>t = 0　最高点 A</b>' + tex('v=0') + '<br>' + tex('F_{\\min}=mg\\cos\\theta')],
      [0.5, '<b>最低点 B</b>　合力指向悬点，不为零<br>' + tex('F_{\\max}=mg(3-2\\cos\\theta)') + '　→ 选项 D 错'],
      [1, '<b>t = t₀　另一侧最高点 C</b><br>两次最高点隔 ' + tex('\\tfrac T2') + ' → ' + tex('T=2t_0')]];
    return { frame(t) {
      const { m, tau, on } = frameOf(t);
      sp.set(on, m); V.set(on, m);
      const tt = Math.min(3, (tau * 0.45) % 3.8);
      cv.set(full, m, m >= 1 ? P(c, fF, tt) : null, m >= 1 ? path(c, fF, 0, tt) : full);
      const th = th0 * Math.cos(PI * tt), bx = O[0] + L * Math.sin(th), by = O[1] + L * Math.cos(th);
      str.set(O[0], O[1], bx, by, m); ball.set(bx, by, m);
      peak.setAttribute('opacity', m >= 1 ? 1 : 0);
      const [hx, hy] = corner(ctx, 'right', 640);
      head.set(m >= 1, null, null, hx, hy, tex('T=2t_0\\Rightarrow L=\\dfrac{gT^2}{4\\pi^2}=\\dfrac{gt_0^2}{\\pi^2}') + '　→ A 对<br>共振峰在固有频率 ' + tex('f_0=\\tfrac{1}{2t_0}') + '　→ B 错<br>' +
        tex('m=\\dfrac{F_{\\max}+2F_{\\min}}{3g}') + '　→ C 错');
      showEv(ctx, card, m >= 1 && eventAt(tt % 1, EV, 0.25), e => P(c, fF, Math.floor(tt) + e[0]));
    } };
  } },

  // ─────────────── 真题 3：v-t 图，T = 0.6π s；速度为零 = 最高点；g = 4π²l/T² ───────────────
  real: { build(ctx) {
    const c = ctx.cal.real, K = ctx.K, k = kit(ctx.svg, ctx.scale, K, ctx.rail), px = k.px;
    const sp = sprites(ctx, ['curve']), V = vecLayer(ctx);
    const fv = tt => Math.sin(2 * PI * tt / (0.6 * PI));
    const cv = k.curve(V.g, { color: '#C64886', stroke: 5 });
    const zs = el('g', {}, V.g);
    const head = k.card(V.g, K.ink2, 660), card = k.card(V.g);
    const full = path(c, fv, 0, 1.2 * PI);
    const EV = [[0.3 * PI, '<b>v = 0</b>摆球在一侧最高点'], [0.6 * PI, '<b>又过半个周期，另一侧最高点</b><br>一个完整周期 ' + tex('T=0.6\\pi\\,\\text{s}')]];
    return { frame(t) {
      const { m, tau, on } = frameOf(t);
      sp.set(on, m); V.set(on, m);
      const tt = Math.min(1.2 * PI, (tau * 0.5) % (1.2 * PI + 1.5));
      cv.set(full, m, m >= 1 ? P(c, fv, tt) : null, m >= 1 ? path(c, fv, 0, tt) : full);
      zs.replaceChildren();
      if (m >= 1) for (let i = 1; i <= 4; i++) { const z = i * 0.3 * PI; if (tt >= z) el('circle', { cx: c.ox + c.sx * z, cy: c.oy, r: px(11), fill: K.gold }, zs); }
      const [hx, hy] = corner(ctx, 'right', 660);
      head.set(m >= 1, null, null, hx, hy, '（3）' + tex('T=0.6\\pi\\,\\text{s}') + '　（4）读 ' + tex('b') + '（球心）<br>（5）' + tex('g=\\dfrac{4\\pi^2 l}{T^2}') + '　（6）零刻度线低于悬点 → ' + tex('l') + ' 偏小');
      showEv(ctx, card, m >= 1 && eventAt(tt, EV, 1.0), e => [c.ox + c.sx * e[0], c.oy]);
    } };
  } },
};
