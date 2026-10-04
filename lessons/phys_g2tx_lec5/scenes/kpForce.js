// 知识解构 1 · 动力学特征：光滑水平面上的弹簧振子。
// 步 0 拉开、松手；步 1 回复力（红箭头，永远指回 O）；步 2 F-x 图：一条过原点、斜率为 −k 的直线，点在上面来回滑；
// 步 3 加速度跟着回复力走，速度（蓝）在中间最大、在两端为零。
import { el, svgText, arrow, v } from '../../../player/lib.js';
import { kpPage, ap, seg, smooth, show, stepper, K, PI, sphere, shadowFilter, linGrad } from './kit.js';

export default {
  async build(root, { page }) {
    const P = await kpPage(root, page);
    const { svg, defs } = P;
    const O = 610, Y = 300, A = 300, R = 60, T = 2.4, w = 2 * PI / T, TR = 1.6;   // 平衡位置、地面高度、振幅（像素）、周期
    const ink = K.ink, red = K.accent, blue = K.blue;

    // 振子整体放在一个组里：前两步放大居中当主角，第三步起让位上移，给下面的图腾地方
    const osc = el('g', {}, svg);
    // 地面 + 墙
    const floor = el('g', {}, osc);
    el('rect', { x: 60, y: Y + R, width: 1080, height: 16, rx: 3, fill: linGrad(defs, [['0%', '#E9D6CC'], ['100%', '#D8BFB2']]) }, floor);
    el('rect', { x: 60, y: 40, width: 40, height: Y + R + 16 - 40, rx: 4, fill: linGrad(defs, [['0%', '#C9AFA3'], ['100%', '#B79A8D']], 1, 0) }, floor);
    svgText(floor, 1130, Y + R + 50, '光滑水平面', { 'text-anchor': 'end', 'font-size': 22, fill: K.ink3 });
    // 平衡位置 O
    const og = el('g', {}, osc);
    el('line', { x1: O, y1: 60, x2: O, y2: Y + R + 4, stroke: K.ink3, 'stroke-width': 2, 'stroke-dasharray': '6 8' }, og);
    svgText(og, O, 44, '平衡位置 O', { 'text-anchor': 'middle', 'font-size': 26, fill: K.ink2, 'font-weight': 600 });
    // 弹簧 + 小球
    const spr = el('path', { fill: 'none', stroke: '#6b6b73', 'stroke-width': 5, 'stroke-linejoin': 'round' }, osc);
    const ballG = el('g', { filter: shadowFilter(defs, 8, 0.25) }, osc);
    el('circle', { r: R, fill: sphere(defs, '#E8A23A', '#8A5A12') }, ballG);
    svgText(ballG, 0, 12, v('m'), { 'text-anchor': 'middle', 'font-size': 36, fill: '#fff' });
    // 位移、力、加速度、速度箭头
    const xArr = el('g', {}, osc), fArr = el('g', {}, osc), aArr = el('g', {}, osc), vArr = el('g', {}, osc);
    const fLab = svgText(osc, 0, 0, v('F'), { 'font-size': 34, fill: red, 'text-anchor': 'middle', 'font-weight': 700 });
    const xLab = svgText(osc, 0, 0, v('x'), { 'font-size': 30, fill: K.ink2, 'text-anchor': 'middle' });
    const aLab = svgText(osc, 0, 0, v('a'), { 'font-size': 30, fill: red, 'text-anchor': 'middle' });
    const vLab = svgText(osc, 0, 0, v('v'), { 'font-size': 30, fill: blue, 'text-anchor': 'middle' });

    // F-x 图（步 2）
    const gx = el('g', { opacity: 0 }, svg);
    const GX = 150, GY = 560, GW = 400, GH = 110;            // 原点在 (GX+GW/2, GY)
    const gx0 = GX + GW / 2;
    arrow(gx, GX - 10, GY, GX + GW + 30, GY, ink, 2.6, 14); arrow(gx, gx0, GY + GH, gx0, GY - GH - 20, ink, 2.6, 14);
    svgText(gx, GX + GW + 36, GY + 10, v('x'), { 'font-size': 30, fill: ink });
    svgText(gx, gx0 + 14, GY - GH - 14, v('F'), { 'font-size': 30, fill: ink });
    el('line', { x1: GX + 10, y1: GY - GH + 20, x2: GX + GW - 10, y2: GY + GH - 20, stroke: red, 'stroke-width': 5, 'stroke-linecap': 'round' }, gx);
    const fxDot = el('circle', { r: 11, fill: red, stroke: '#fff', 'stroke-width': 3 }, gx);
    const fxEq = el('foreignObject', { x: GX + GW + 70, y: GY - 120, width: 420, height: 220 }, gx);
    fxEq.innerHTML = `<div class="kpf-eq">${window.katex.renderToString('F=-kx', { throwOnError: false })}<small>负号：力的方向与位移相反<br>斜率 −k：离 O 越远，力越大</small></div>`;

    // 步 3：两个位置的对照
    const cmp = el('foreignObject', { x: 110, y: 486, width: 940, height: 300, opacity: 0 }, svg);
    cmp.innerHTML = `<div class="kpf-cmp">
      <div><b>最边上</b><span class="r">${tx('a')} 最大</span><span class="b">${tx('v=0')}</span></div>
      <div><b>平衡位置</b><span class="r">${tx('a=0')}</span><span class="b">${tx('v')} 最大</span></div>
      <p>加速度时刻在变：简谐运动不是匀变速运动</p></div>`;

    let J = 0;
    const st = stepper((j, ts, t) => {
      J = j;
      const lift = j >= 2 ? (j === 2 ? ap(ts, 0, 0.6) : 1) : 0, sc = 1.18 - 0.18 * lift;
      osc.setAttribute('transform', `translate(${590 - 590 * sc},${(1 - lift) * 150 + 300 - 300 * sc}) scale(${sc})`);
      // 位移：先拉到右边 A，TR 时刻松手开始振动
      const pull = smooth(seg(t, 0.5, 1.4));
      const x = t < TR ? A * pull : A * Math.cos(w * (t - TR));
      const vx = t < TR ? 0 : -A * w * Math.sin(w * (t - TR));
      const ax = t < TR ? 0 : -w * w * x;
      const bx = O + x;
      ballG.setAttribute('transform', `translate(${bx},${Y})`);
      spr.setAttribute('d', coil(100, bx - R, Y, 14, 32));
      // 位移箭头（O → 球），一直有
      xArr.replaceChildren(); if (Math.abs(x) > 6) arrow(xArr, O, Y - R - 34, bx, Y - R - 34, K.ink3, 3, 14);
      xLab.setAttribute('x', (O + bx) / 2); xLab.setAttribute('y', Y - R - 48); xLab.setAttribute('opacity', Math.abs(x) > 30 ? 1 : 0);
      // 回复力：步 1 起
      const fa = j >= 1 ? ap(j === 1 ? ts : 9, 0.2, 0.4) : 0;
      fArr.replaceChildren(); fArr.setAttribute('opacity', fa);
      const fl = -x * 0.9;
      const fs0 = bx + Math.sign(fl) * (R + 6);                      // 从球边出发，不压住球上的 m
      if (Math.abs(fl) > 6) arrow(fArr, fs0, Y, fs0 + fl, Y, red, 9, 26);
      fLab.setAttribute('x', bx + Math.sign(fl) * (R + 6) + fl * 0.6); fLab.setAttribute('y', Y - 22); fLab.setAttribute('opacity', fa * (Math.abs(fl) > 40 ? 1 : 0));
      // F-x 图
      show(gx, j >= 2 ? ap(j === 2 ? ts : 9, 0.2, 0.5) : 0, 16);
      fxDot.setAttribute('cx', gx0 + x / A * (GW / 2 - 10)); fxDot.setAttribute('cy', GY + x / A * (GH - 20));
      // 加速度、速度
      const av = j >= 3 ? ap(ts, 0.2, 0.4) : 0;
      aArr.replaceChildren(); vArr.replaceChildren(); aArr.setAttribute('opacity', av); vArr.setAttribute('opacity', av);
      const al = ax / (w * w * A) * 140, vl = vx / (w * A) * 150;
      if (Math.abs(al) > 6) arrow(aArr, bx, Y + R + 62, bx + al, Y + R + 62, red, 7, 20);
      if (Math.abs(vl) > 6) arrow(vArr, bx, Y + R + 112, bx + vl, Y + R + 112, blue, 7, 20);
      aLab.setAttribute('x', bx - 28 * Math.sign(al || 1)); aLab.setAttribute('y', Y + R + 72); aLab.setAttribute('opacity', av);
      vLab.setAttribute('x', bx - 30 * Math.sign(vl || 1)); vLab.setAttribute('y', Y + R + 122); vLab.setAttribute('opacity', av);
      show(cmp, av, 16);
      if (j >= 3) gx.setAttribute('opacity', 1 - av);
    }, j => P.step(j));
    return st;
  },
};

const tx = s => window.katex.renderToString(s, { throwOnError: false });
// 螺旋弹簧（侧视）：从 x0 到 x1，n 圈，半高 amp
function coil(x0, x1, y, n, amp) {
  const lead = 22, body = x1 - x0 - 2 * lead;
  let d = `M${x0},${y} L${x0 + lead},${y}`;
  for (let i = 0; i <= n * 12; i++) {
    const s = i / (n * 12), ph = s * n * 2 * Math.PI;
    d += ` L${(x0 + lead + body * s + Math.sin(ph) * 5).toFixed(1)},${(y - Math.sin(ph) * amp).toFixed(1)}`;
  }
  return d + ` L${x1},${y}`;
}
