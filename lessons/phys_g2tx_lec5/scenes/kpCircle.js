// 知识解构 2 · 运动学特征：参考圆（课本外的补充）。
// 步 0 只看一个影子在竖线上来回跑——像不像简谐运动？为什么是正弦？
// 步 1 圆出现：点在圆上匀速转，水平的光把它投到竖线上，影子的高度随时间画成 x-t 曲线；
// 步 2 标出 A（半径）、ω（转角 ωt）、φ（出发角）、T = 2π/ω；
// 步 3 速度（切向，蓝）与加速度（指向圆心，红）也投影下来：v 超前 x 四分之一圈，a 与 x 反相。
import { el, svgText, arrow, v } from '../../../player/lib.js';
import { kpPage, ap, show, stepper, K, PI, sphere, shadowFilter } from './kit.js';

const tx = s => window.katex.renderToString(s, { throwOnError: false });

export default {
  async build(root, { page }) {
    const P = await kpPage(root, page, { extra: [[1, '<b>课本外</b>　参考圆：匀速圆周运动在一条直径上的投影，就是简谐运动。']] });
    const { svg, defs } = P;
    const red = K.accent, blue = K.blue, ink = K.ink;
    const C = [250, 290], r = 170, T = 4, w = 2 * PI / T, phi = PI / 6;
    const SX = 540, GX0 = 600, GX1 = 1150, PXS = 70;                 // 影子所在竖线、x-t 图横向范围、每秒像素
    const th = t => w * t + phi;

    // 圆与圆心
    const circ = el('g', {}, svg);
    el('circle', { cx: C[0], cy: C[1], r, fill: 'rgba(184,29,44,.04)', stroke: K.line, 'stroke-width': 3 }, circ);
    el('line', { x1: C[0] - r - 20, y1: C[1], x2: C[0] + r + 20, y2: C[1], stroke: K.ink3, 'stroke-width': 1.5, 'stroke-dasharray': '4 8' }, circ);
    el('circle', { cx: C[0], cy: C[1], r: 5, fill: ink }, circ);
    // 竖线（屏）+ 平衡位置
    el('line', { x1: SX, y1: C[1] - r - 40, x2: SX, y2: C[1] + r + 40, stroke: ink, 'stroke-width': 3 }, svg);
    svgText(svg, SX - 14, C[1] + 9, 'O', { 'font-size': 26, fill: K.ink2, 'text-anchor': 'end', 'font-family': 'Times New Roman' });
    // x-t 坐标轴
    const axes = el('g', {}, svg);
    arrow(axes, SX, C[1], GX1 + 30, C[1], ink, 2.6, 14);
    svgText(axes, GX1 + 30, C[1] + 34, v('t'), { 'font-size': 30, fill: ink });
    svgText(axes, SX + 12, C[1] - r - 30, v('x'), { 'font-size': 30, fill: ink });
    for (const s of [-1, 1]) el('line', { x1: SX, y1: C[1] - s * r, x2: GX1, y2: C[1] - s * r, stroke: K.line, 'stroke-width': 1.5, 'stroke-dasharray': '6 8' }, axes);
    const vTr = el('path', { fill: 'none', stroke: blue, 'stroke-width': 3, opacity: 0, 'stroke-dasharray': '2 0' }, svg);
    const aTr = el('path', { fill: 'none', stroke: red, 'stroke-width': 3, opacity: 0, 'stroke-dasharray': '10 8' }, svg);
    const link = el('line', { stroke: '#E8A23A', 'stroke-width': 2, 'stroke-dasharray': '3 7' }, svg);
    const trace = el('path', { fill: 'none', stroke: red, 'stroke-width': 6, 'stroke-linecap': 'round' }, svg);
    // 半径、转角、出发角
    const rad = el('line', { stroke: ink, 'stroke-width': 3 }, svg);
    const ang = el('path', { fill: 'none', stroke: K.gold, 'stroke-width': 4 }, svg);
    const phiArc = el('path', { fill: 'none', stroke: K.green, 'stroke-width': 4 }, svg);
    const labs = el('g', {}, svg);
    const lA = svgText(labs, 0, 0, v('A'), { 'font-size': 34, fill: ink, 'font-weight': 700 });
    const lW = svgText(labs, 0, 0, v('ωt'), { 'font-size': 30, fill: K.gold, 'font-weight': 700 });
    const lP = svgText(labs, C[0] + 72, C[1] - 14, v('φ'), { 'font-size': 30, fill: K.green, 'font-weight': 700 });
    // 光线、点、影子
    const ray = el('line', { stroke: '#E8A23A', 'stroke-width': 3, 'stroke-dasharray': '8 8' }, svg);
    const pt = el('circle', { r: 16, fill: sphere(defs, red, '#6E0F18'), filter: shadowFilter(defs, 5, 0.3) }, svg);
    const sh = el('circle', { r: 20, fill: sphere(defs, '#E8A23A', '#8A5A12'), filter: shadowFilter(defs, 5, 0.3) }, svg);
    const vecs = el('g', {}, svg);
    // 说明卡
    const q0 = el('foreignObject', { x: 620, y: 60, width: 520, height: 170 }, svg);
    q0.innerHTML = `<div class="kc-q">这个影子在做简谐运动。<br><b>为什么它的位移是正弦？</b></div>`;
    const card2 = el('foreignObject', { x: 40, y: 500, width: 1100, height: 210, opacity: 0 }, svg);
    card2.innerHTML = `<div class="kc-row"><span>${tx('A')} = 半径</span><span>${tx('\\omega')} = 转动的角速度</span><span>${tx('\\varphi')} = 出发时的角度</span><span class="hl">${tx('T=\\dfrac{2\\pi}{\\omega}')}</span></div>
      <div class="kc-eq">${tx('x=A\\sin(\\omega t+\\varphi)')}</div>`;
    const card3 = el('foreignObject', { x: 40, y: 500, width: 1100, height: 210, opacity: 0 }, svg);
    card3.innerHTML = `<div class="kc-row"><span class="b">速度 ${tx('v')}：比 ${tx('x')} 超前 ${tx('\\tfrac{1}{4}')} 圈</span><span class="r">加速度 ${tx('a=-\\omega^2x')}：与 ${tx('x')} 反相</span></div>`;

    let t1s = null;
    return stepper((j, ts, t) => {
      const circleOn = j >= 1 ? (j === 1 ? ap(ts, 0.1, 0.6) : 1) : 0;
      show(circ, circleOn, 0);
      const T0 = 0;                                        // 圆从页面开始就在转，只是步 0 看不见
      const a = th(t - T0), px = C[0] + r * Math.cos(a), py = C[1] - r * Math.sin(a);
      pt.setAttribute('cx', px); pt.setAttribute('cy', py); pt.setAttribute('opacity', circleOn);
      sh.setAttribute('cx', SX); sh.setAttribute('cy', py);
      ray.setAttribute('x1', px); ray.setAttribute('y1', py); ray.setAttribute('x2', SX); ray.setAttribute('y2', py); ray.setAttribute('opacity', circleOn);
      show(q0, j === 0 ? ap(ts, 0.6, 0.6) : 0, 12);
      // x-t 轨迹：从进入步 1 的那一刻开始画，最新的点在右端；画满之后整体往左推
      if (j === 0) t1s = null; else if (t1s === null) t1s = j === 1 ? t - ts : 0;
      const span = (GX1 - GX0) / PXS;
      let d = '', dv = '', da = '';
      if (j >= 1) {
        const tA = Math.max(t1s, t - span), n = 180;
        for (let i = 0; i <= n; i++) {
          const tt = tA + (t - tA) * i / n, xx = GX0 + (tt - tA) * PXS, q = th(tt);
          d += (i ? 'L' : 'M') + xx.toFixed(1) + ',' + (C[1] - r * Math.sin(q)).toFixed(1);
          dv += (i ? 'L' : 'M') + xx.toFixed(1) + ',' + (C[1] - r * 0.8 * Math.cos(q)).toFixed(1);
          da += (i ? 'L' : 'M') + xx.toFixed(1) + ',' + (C[1] + r * 0.8 * Math.sin(q)).toFixed(1);
        }
        const xe = GX0 + (t - tA) * PXS;
        link.setAttribute('x1', SX); link.setAttribute('x2', xe); link.setAttribute('y1', py); link.setAttribute('y2', py);
      }
      link.setAttribute('opacity', j >= 1 ? 0.6 : 0);
      trace.setAttribute('d', d);
      // 步 2：半径、角
      const s2 = j >= 2 ? (j === 2 ? ap(ts, 0.2, 0.5) : 1) : 0;
      rad.setAttribute('x1', C[0]); rad.setAttribute('y1', C[1]); rad.setAttribute('x2', px); rad.setAttribute('y2', py); rad.setAttribute('opacity', Math.max(s2, circleOn * 0.5));
      const aw = ((a % (2 * PI)) + 2 * PI) % (2 * PI);
      ang.setAttribute('d', arc(C, 60, 0, aw)); ang.setAttribute('opacity', s2);
      phiArc.setAttribute('d', arc(C, 95, 0, phi)); phiArc.setAttribute('opacity', s2);
      lA.setAttribute('x', (C[0] + px) / 2 - 26 * Math.sin(a)); lA.setAttribute('y', (C[1] + py) / 2 - 18 * Math.cos(a)); lA.setAttribute('opacity', s2);
      lW.setAttribute('x', C[0] + 34 * Math.cos(aw / 2) - 10); lW.setAttribute('y', C[1] - 34 * Math.sin(aw / 2) + 10); lW.setAttribute('opacity', s2 * (aw > 0.9 ? 1 : 0));
      lP.setAttribute('opacity', s2);
      show(card2, j === 2 ? s2 : 0, 14);
      // 步 3：速度、加速度矢量与它们的投影曲线
      const s3 = j >= 3 ? ap(ts, 0.2, 0.5) : 0;
      vecs.replaceChildren(); vecs.setAttribute('opacity', s3);
      if (s3 > 0) {
        const vl = 130, al = 120;
        arrow(vecs, px, py, px - vl * Math.sin(a), py - vl * Math.cos(a), blue, 6, 18);
        arrow(vecs, px, py, px - al * Math.cos(a), py + al * Math.sin(a), red, 6, 18);
        arrow(vecs, SX + 30, py, SX + 30, py - vl * Math.cos(a), blue, 6, 18);
        arrow(vecs, SX - 30, py, SX - 30, py + al * Math.sin(a), red, 6, 18);
      }
      vTr.setAttribute('d', dv); aTr.setAttribute('d', da); vTr.setAttribute('opacity', s3 * 0.85); aTr.setAttribute('opacity', s3 * 0.7);
      show(card3, s3, 14);
    }, j => P.step(j));
  },
};

function arc(C, R, a0, a1) {
  if (a1 - a0 < 0.02) return '';
  const p = a => [C[0] + R * Math.cos(a), C[1] - R * Math.sin(a)];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return `M${x0},${y0} A${R},${R} 0 ${a1 - a0 > PI ? 1 : 0} 0 ${x1},${y1}`;
}
