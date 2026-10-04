// 知识解构 3 · 能量特征。上面振子在动，下面是势能抛物线 Ep = ½kx²，水平线是总能量 E：
// 竖着看当前位置，抛物线以下是势能（金），抛物线到 E 之间是动能（蓝）；右边两根柱子同步倒手，总高不变。
// 步 1：振幅从 A 变成 2A，E 线升到 4 倍。
import { el, svgText, arrow, v } from '../../../player/lib.js';
import { kpPage, ap, seg, smooth, show, stepper, K, PI, sphere, shadowFilter, linGrad } from './kit.js';

const tx = s => window.katex.renderToString(s, { throwOnError: false });

export default {
  async build(root, { page }) {
    const P = await kpPage(root, page);
    const { svg, defs } = P;
    const ink = K.ink, gold = K.gold, blue = K.blue;
    const O = 470, Y = 130, R = 38, A0 = 105, T = 2.6, w = 2 * PI / T;
    // 振子
    el('rect', { x: 60, y: Y + R, width: 820, height: 12, rx: 3, fill: '#E2CABE' }, svg);
    el('rect', { x: 60, y: 30, width: 30, height: Y + R + 12 - 30, rx: 4, fill: '#C3A79A' }, svg);
    el('line', { x1: O, y1: 40, x2: O, y2: Y + R, stroke: K.ink3, 'stroke-width': 2, 'stroke-dasharray': '6 8' }, svg);
    const spr = el('path', { fill: 'none', stroke: '#6b6b73', 'stroke-width': 4 }, svg);
    const ball = el('circle', { r: R, fill: sphere(defs, '#E8A23A', '#8A5A12'), filter: shadowFilter(defs, 6, 0.25) }, svg);
    const ampL = el('g', {}, svg);

    // 能量图：横轴 x（与上面振子同一套横坐标），纵轴能量
    const GY = 640, EPX = 0.0085;                                     // 势能：Ep 像素高 = EPX·x²（x 为像素）
    arrow(svg, 120, GY, 860, GY, ink, 2.6, 14); arrow(svg, O, GY + 10, O, 200, ink, 2.6, 14);
    svgText(svg, 866, GY + 10, v('x'), { 'font-size': 30, fill: ink });
    svgText(svg, O + 12, 214, v('E'), { 'font-size': 30, fill: ink });
    let pd = ''; for (let x = -220; x <= 220; x += 4) pd += (x === -220 ? 'M' : 'L') + (O + x) + ',' + (GY - EPX * x * x).toFixed(1);
    el('path', { d: pd, fill: 'none', stroke: gold, 'stroke-width': 4 }, svg);
    svgText(svg, O + 228, GY - EPX * 220 * 220 + 6, v('E', 'p') + ' = ½' + v('k') + v('x') + '²', { 'font-size': 26, fill: gold });
    const eLine = el('line', { stroke: K.accent, 'stroke-width': 3, 'stroke-dasharray': '10 6' }, svg);
    const eLab = svgText(svg, 0, 0, '', { 'font-size': 28, fill: K.accent, 'font-weight': 700 });
    const segP = el('line', { stroke: gold, 'stroke-width': 12, 'stroke-linecap': 'butt' }, svg);
    const segK = el('line', { stroke: blue, 'stroke-width': 12, 'stroke-linecap': 'butt' }, svg);
    const mk = el('circle', { r: 9, fill: '#fff', stroke: ink, 'stroke-width': 3 }, svg);
    const drop = el('line', { stroke: K.ink3, 'stroke-width': 1.5, 'stroke-dasharray': '3 6' }, svg);

    // 右侧柱：Ek、Ep、E
    const BX = 960, BW = 70, BB = GY;
    const bk = el('rect', { x: BX, width: BW, rx: 8, fill: blue }, svg);
    const bp = el('rect', { x: BX, width: BW, rx: 8, fill: gold }, svg);
    const btot = el('rect', { x: BX - 6, width: BW + 12, rx: 10, fill: 'none', stroke: K.accent, 'stroke-width': 3, 'stroke-dasharray': '8 6' }, svg);
    svgText(svg, BX + BW / 2, BB + 40, '能量', { 'text-anchor': 'middle', 'font-size': 26, fill: K.ink2 });
    const lk = svgText(svg, BX + BW + 18, 0, v('E', 'k'), { 'font-size': 28, fill: blue });
    const lp = svgText(svg, BX + BW + 18, 0, v('E', 'p'), { 'font-size': 28, fill: gold });

    const note = el('foreignObject', { x: 60, y: 676, width: 1100, height: 100, opacity: 0 }, svg);
    note.innerHTML = `<div class="ke-note">${tx('A\\to 2A')}　⇒　${tx('E=\\tfrac12 kA^2\\to 4E')}　振幅翻一倍，能量变四倍</div>`;

    let A = A0;
    return stepper((j, ts, t) => {
      const grow = j >= 1 ? smooth(seg(j === 1 ? ts : 9, 0.4, 1.6)) : 0;
      A = A0 * (1 + grow);
      const x = A * Math.cos(w * t), bx = O + x;
      ball.setAttribute('cx', bx); ball.setAttribute('cy', Y);
      spr.setAttribute('d', coil(90, bx - R, Y, 12, 24));
      ampL.replaceChildren();
      for (const s of [-1, 1]) el('line', { x1: O + s * A, y1: Y - R - 20, x2: O + s * A, y2: Y + R, stroke: K.accent, 'stroke-width': 2, 'stroke-dasharray': '4 6', opacity: 0.7 }, ampL);
      arrow(ampL, O, Y - R - 14, O + A, Y - R - 14, K.accent, 3, 12);
      svgText(ampL, O + A / 2, Y - R - 24, v('A'), { 'font-size': 28, fill: K.accent, 'text-anchor': 'middle' });
      const E = EPX * A * A, ep = EPX * x * x;
      eLine.setAttribute('x1', O - A - 40); eLine.setAttribute('x2', O + A + 40); eLine.setAttribute('y1', GY - E); eLine.setAttribute('y2', GY - E);
      eLab.setAttribute('x', O + A + 48); eLab.setAttribute('y', GY - E + 10); eLab.textContent = j >= 1 && grow > 0.98 ? '总能量 4E' : '总能量 E';
      segP.setAttribute('x1', bx); segP.setAttribute('x2', bx); segP.setAttribute('y1', GY); segP.setAttribute('y2', GY - ep);
      segK.setAttribute('x1', bx); segK.setAttribute('x2', bx); segK.setAttribute('y1', GY - ep); segK.setAttribute('y2', GY - E);
      mk.setAttribute('cx', bx); mk.setAttribute('cy', GY - ep);
      drop.setAttribute('x1', bx); drop.setAttribute('x2', bx); drop.setAttribute('y1', Y + R); drop.setAttribute('y2', GY - E);
      // 柱子：下面势能，上面动能，外框是总能量
      bp.setAttribute('y', BB - ep); bp.setAttribute('height', Math.max(0.1, ep));
      bk.setAttribute('y', BB - E); bk.setAttribute('height', Math.max(0.1, E - ep));
      btot.setAttribute('y', BB - E - 6); btot.setAttribute('height', E + 12);
      lp.setAttribute('y', BB - ep / 2 + 10); lk.setAttribute('y', BB - ep - (E - ep) / 2 + 10);
      lk.setAttribute('opacity', E - ep > 30 ? 1 : 0); lp.setAttribute('opacity', ep > 30 ? 1 : 0);
      show(note, j >= 1 ? ap(ts, 1.7, 0.5) : 0, 12);
    }, j => P.step(j));
  },
};

function coil(x0, x1, y, n, amp) {
  const lead = 18, body = x1 - x0 - 2 * lead;
  let d = `M${x0},${y} L${x0 + lead},${y}`;
  for (let i = 0; i <= n * 12; i++) { const s = i / (n * 12), ph = s * n * 2 * Math.PI; d += ` L${(x0 + lead + body * s).toFixed(1)},${(y - Math.sin(ph) * amp).toFixed(1)}`; }
  return d + ` L${x1},${y}`;
}
