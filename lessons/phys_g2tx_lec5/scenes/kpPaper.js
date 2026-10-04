// 知识解构 4 · 读懂 x-t 图。1857 年斯科特的记振仪：喇叭口蒙一张膜，膜上一根猪鬃，猪鬃贴着匀速走的烟熏纸振动。
// 步 0 纸往左走，猪鬃在纸上划出白线；步 1 纸停下，变成坐标纸：标出振幅 A、周期 T；
// 步 2 一根切线沿曲线滑：斜率 = 速度（上坡正、下坡负、峰谷为零）；步 3 各点加速度都指回中线。
import { el, svgText, arrow, v } from '../../../player/lib.js';
import { kpPage, ap, show, stepper, K, PI, linGrad } from './kit.js';

export default {
  async build(root, { page }) {
    const P = await kpPage(root, page, { extra: [[0, '<b>课本外</b>　1857 年，巴黎印刷工斯科特的「声波记振仪」：最早把振动画成曲线的机器之一。']] });
    const { svg, defs } = P;
    const ink = K.ink, red = K.accent, blue = K.blue;
    const X0 = 60, TIP = 900, MID = 410, AMP = 120, SPD = 110, T = 2, w = 2 * PI / T;   // 纸带左端、猪鬃位置、中线、振幅、纸速、周期
    const xs = tt => AMP * Math.sin(w * tt);

    // 纸带（烟熏 → 坐标纸）
    const paperDark = el('rect', { x: X0, y: MID - 190, width: TIP - X0 + 40, height: 380, rx: 14, fill: linGrad(defs, [['0%', '#3a3433'], ['100%', '#221d1c']]) }, svg);
    const paperLight = el('rect', { x: X0, y: MID - 190, width: TIP - X0 + 40, height: 380, rx: 14, fill: '#fff', stroke: K.tint, 'stroke-width': 2, opacity: 0 }, svg);
    const grid = el('g', { opacity: 0 }, svg);
    for (let y = MID - 180; y <= MID + 180; y += 30) el('line', { x1: X0 + 10, y1: y, x2: TIP + 30, y2: y, stroke: '#F3E2DA', 'stroke-width': 1.2 }, grid);
    const axes = el('g', { opacity: 0 }, svg);
    arrow(axes, X0 + 10, MID, TIP + 70, MID, ink, 2.6, 14); arrow(axes, X0 + 30, MID + 175, X0 + 30, MID - 200, ink, 2.6, 14);
    svgText(axes, TIP + 74, MID + 10, v('t'), { 'font-size': 30, fill: ink });
    svgText(axes, X0 + 42, MID - 192, v('x'), { 'font-size': 30, fill: ink });
    const trace = el('path', { fill: 'none', stroke: '#F7F2EA', 'stroke-width': 4, 'stroke-linecap': 'round' }, svg);
    // 喇叭 + 膜 + 猪鬃
    const horn = el('g', {}, svg);
    el('path', { d: `M${TIP + 110},${MID - 270} L${TIP + 230},${MID - 330} L${TIP + 230},${MID - 130} L${TIP + 110},${MID - 190} Z`, fill: linGrad(defs, [['0%', '#C9A27A'], ['100%', '#8C6A48']]), stroke: '#6E5136', 'stroke-width': 3 }, horn);
    el('rect', { x: TIP + 98, y: MID - 280, width: 12, height: 100, rx: 4, fill: '#B9926A' }, horn);
    const bristle = el('path', { fill: 'none', stroke: '#3B2A1E', 'stroke-width': 4, 'stroke-linecap': 'round' }, svg);
    svgText(svg, TIP + 170, MID - 102, '喇叭口 + 薄膜', { 'text-anchor': 'middle', 'font-size': 24, fill: K.ink2 });
    const paperArrow = el('g', {}, svg);
    arrow(paperArrow, 520, MID + 230, 340, MID + 230, K.ink3, 4, 16);
    svgText(paperArrow, 540, MID + 240, '烟熏纸匀速往左走', { 'font-size': 26, fill: K.ink2 });

    // 步 1：A 与 T 的标注；步 2：切线；步 3：加速度箭头
    const annA = el('g', { opacity: 0 }, svg), annT = el('g', { opacity: 0 }, svg);
    const tan = el('g', {}, svg), accG = el('g', {}, svg);
    const vLab = el('foreignObject', { x: 0, y: 0, width: 260, height: 60 }, svg);

    let tf = null;
    return stepper((j, ts, t) => {
      // 纸在走（步 0）；步 1 起停在 tf
      if (j === 0) tf = null; else if (tf === null) tf = Math.max(j === 1 ? t - ts : 0, 8);
      const now = j === 0 ? t : tf;
      const X = tt => TIP - (now - tt) * SPD;              // 纸上 tt 时刻划下的点，现在在哪
      const ta = Math.max(0, now - (TIP - X0 - 20) / SPD);
      let d = '';
      for (let i = 0, n = 300; i <= n; i++) { const tt = ta + (now - ta) * i / n; d += (i ? 'L' : 'M') + X(tt).toFixed(1) + ',' + (MID - xs(tt)).toFixed(1); }
      trace.setAttribute('d', d);
      const tipY = MID - xs(now);
      bristle.setAttribute('d', `M${TIP + 104},${MID - 230} Q${TIP + 40},${(MID - 230 + tipY) / 2 - 10} ${TIP},${tipY}`);
      // 步 1：纸变坐标纸
      const s1 = j >= 1 ? (j === 1 ? ap(ts, 0.1, 0.7) : 1) : 0;
      paperDark.setAttribute('opacity', 1 - s1); paperLight.setAttribute('opacity', s1); grid.setAttribute('opacity', s1); axes.setAttribute('opacity', s1);
      paperArrow.setAttribute('opacity', 1 - s1);
      trace.setAttribute('stroke', s1 > 0.5 ? red : '#F7F2EA'); trace.setAttribute('stroke-width', 4 + 2 * s1);
      // 找两个相邻波峰放 T、一个波峰放 A（在纸带中段）
      const crest = k => (Math.floor(now / T) - k) * T + T / 4;
      const c1 = crest(2), c2 = crest(1);
      annA.replaceChildren(); annT.replaceChildren();
      if (j >= 1) {
        const xa = X(c1);
        el('line', { x1: xa, y1: MID - AMP, x2: xa, y2: MID, stroke: K.gold, 'stroke-width': 4 }, annA);
        el('line', { x1: X0 + 30, y1: MID - AMP, x2: TIP + 30, y2: MID - AMP, stroke: K.gold, 'stroke-width': 1.5, 'stroke-dasharray': '6 8' }, annA);
        svgText(annA, xa - 16, MID - AMP / 2 + 10, v('A'), { 'font-size': 36, fill: K.gold, 'text-anchor': 'end', 'font-weight': 700 });
        const y2 = MID - AMP - 40;
        arrow(annT, X(c1), y2, X(c2), y2, K.green, 4, 14); arrow(annT, X(c2), y2, X(c1), y2, K.green, 4, 14);
        svgText(annT, (X(c1) + X(c2)) / 2, y2 - 14, v('T'), { 'font-size': 36, fill: K.green, 'text-anchor': 'middle', 'font-weight': 700 });
        for (const c of [c1, c2]) el('circle', { cx: X(c), cy: MID - AMP, r: 8, fill: K.green }, annT);
      }
      show(annA, j >= 1 ? (j === 1 ? ap(ts, 0.9, 0.5) : 1) * (j >= 3 ? 0.35 : 1) : 0, 0);
      show(annT, j >= 1 ? (j === 1 ? ap(ts, 1.8, 0.5) : 1) * (j >= 3 ? 0.35 : 1) : 0, 0);
      // 步 2：切线沿曲线滑（在纸带中段来回）
      tan.replaceChildren();
      const s2 = j === 2 ? ap(ts, 0.2, 0.4) : 0;
      if (s2 > 0) {
        const tt = now - 5.6 + (ts * 0.35) % 3.2, px = X(tt), py = MID - xs(tt);
        const slope = AMP * w * Math.cos(w * tt) / SPD;                 // dy/dx（像素），向上为正
        const L = 110, ux = 1 / Math.hypot(1, slope), uy = slope * ux;
        const col = Math.abs(slope) < 0.15 ? K.ink2 : slope > 0 ? blue : red;
        el('line', { x1: px - L * ux, y1: py + L * uy, x2: px + L * ux, y2: py - L * uy, stroke: col, 'stroke-width': 5, 'stroke-linecap': 'round', opacity: s2 }, tan);
        el('circle', { cx: px, cy: py, r: 10, fill: col, stroke: '#fff', 'stroke-width': 3, opacity: s2 }, tan);
        vLab.setAttribute('x', px - 130); vLab.setAttribute('y', MID + 200);
        vLab.innerHTML = `<div class="kp-vlab" style="color:${col}">${Math.abs(slope) < 0.15 ? '斜率 0：v = 0' : slope > 0 ? '上坡：v > 0' : '下坡：v < 0'}</div>`;
      }
      vLab.setAttribute('opacity', s2);
      // 步 3：加速度箭头
      accG.replaceChildren();
      const s3 = j >= 3 ? ap(ts, 0.2, 0.5) : 0;
      if (s3 > 0) {
        for (let k = 0; k < 13; k++) {
          const tt = now - 7.4 + k * 0.5 + 0.25, px = X(tt);
          if (px < X0 + 60 || px > TIP - 10) continue;
          const y = MID - xs(tt), al = -xs(tt) * 0.75;
          el('circle', { cx: px, cy: y, r: 6, fill: red, opacity: s3 }, accG);
          if (Math.abs(al) > 10) { const g = arrow(accG, px, y, px, y - al, red, 5, 16); g.setAttribute('opacity', s3); }
        }
      }
    }, j => P.step(j));
  },
};
