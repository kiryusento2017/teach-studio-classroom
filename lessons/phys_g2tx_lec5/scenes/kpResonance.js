// 知识解构 3、4 · 受迫振动与共振。左边：电机通过曲柄上下推弹簧的悬点（驱动力），下面挂振子；右边：振幅–驱动频率图。
// 步 0 受迫振动：悬点被周期性地推；步 1 稳定后振子按驱动频率振（和固有频率 1.0 Hz 不同也一样）；
// 步 2 驱动频率从 0.3 Hz 慢慢扫到 1.8 Hz，每个频率的稳态振幅描成一个点 → 共振曲线，f驱 = f固 处最大；
// 步 3 换三种阻尼画三条曲线：阻尼越小，峰越尖越高。稳态振幅 A ∝ 1/√((1−r²)² + (2ζr)²)，r = f驱/f固。
import { el, svgText, arrow, v } from '../../../player/lib.js';
import { kpPage, ap, show, stepper, K, PI, sphere, shadowFilter, linGrad } from './kit.js';

const tx = s => window.katex.renderToString(s, { throwOnError: false });
const amp = (r, z) => 1 / Math.sqrt((1 - r * r) ** 2 + (2 * z * r) ** 2);

export default {
  async build(root, { page }) {
    const P = await kpPage(root, { ...page, kp: [6, 7] });
    const { svg, defs } = P;
    const ink = K.ink, red = K.accent, blue = K.blue;
    const F0 = 1.0, Z = 0.1, XS = 12;                       // 固有频率（Hz）、阻尼比、静态位移像素

    // 振子：电机 + 曲柄 + 悬点 + 弹簧 + 小球
    const CX = 230, HY = 150;
    const osc = el('g', {}, svg);                              // 前两步放大当主角，第三步起让位给右边的图
    const motor = el('g', {}, osc);
    el('rect', { x: CX - 90, y: 30, width: 180, height: 26, rx: 6, fill: '#C3A79A' }, motor);
    el('circle', { cx: CX + 100, cy: 90, r: 44, fill: linGrad(defs, [['0%', '#9AA6AD'], ['100%', '#5E6A71']]) }, motor);
    svgText(motor, CX + 100, 160, '电机', { 'text-anchor': 'middle', 'font-size': 24, fill: K.ink2 });
    const crank = el('line', { stroke: '#2E1519', 'stroke-width': 6, 'stroke-linecap': 'round' }, osc);
    const pin = el('circle', { r: 8, fill: K.gold }, osc);
    const rod = el('line', { stroke: '#5a5a62', 'stroke-width': 5 }, osc);
    const hang = el('rect', { x: CX - 40, width: 80, height: 14, rx: 4, fill: ink }, osc);
    const spr = el('path', { fill: 'none', stroke: '#6b6b73', 'stroke-width': 4 }, osc);
    const ball = el('circle', { r: 36, fill: sphere(defs, '#E8A23A', '#8A5A12'), filter: shadowFilter(defs, 6, 0.25) }, osc);
    const eqL = el('line', { x1: CX - 90, x2: CX + 90, stroke: K.ink3, 'stroke-width': 2, 'stroke-dasharray': '6 8' }, osc);
    const fChip = el('foreignObject', { x: 40, y: 560, width: 460, height: 210 }, svg);

    // 振幅–频率图
    const GX = 560, GY = 520, GW = 540, GH = 400, RMAX = 2.0, AMAX = 5.6;
    const X = r => GX + r / RMAX * GW, Y = a => GY - a / AMAX * GH;
    const g = el('g', { opacity: 0 }, svg);
    arrow(g, GX, GY, GX + GW + 24, GY, ink, 2.6, 14); arrow(g, GX, GY, GX, GY - GH - 24, ink, 2.6, 14);
    svgText(g, GX + GW + 30, GY + 10, v('f') + '驱', { 'font-size': 28, fill: ink });
    svgText(g, GX + 10, GY - GH - 20, '振幅 ' + v('A'), { 'font-size': 28, fill: ink });
    el('line', { x1: X(1), y1: GY, x2: X(1), y2: GY - GH, stroke: red, 'stroke-width': 2, 'stroke-dasharray': '6 6' }, g);
    svgText(g, X(1), GY + 36, v('f') + '驱 = ' + v('f') + '固', { 'text-anchor': 'middle', 'font-size': 26, fill: red, 'font-weight': 700 });
    for (const r of [0.5, 1.5]) svgText(g, X(r), GY + 30, (r * F0).toFixed(1) + ' Hz', { 'text-anchor': 'middle', 'font-size': 20, fill: K.ink3 });
    const sweep = el('path', { fill: 'none', stroke: red, 'stroke-width': 5, 'stroke-linecap': 'round' }, g);
    const dot = el('circle', { r: 10, fill: red, stroke: '#fff', 'stroke-width': 3 }, g);
    const fam = [[0.05, K.accent, '阻尼小'], [0.1, '#D9635C', ''], [0.25, K.ink3, '阻尼大']].map(([z, col, lab]) => {
      let d = ''; for (let i = 0; i <= 200; i++) { const r = 0.05 + i / 200 * (RMAX - 0.1); d += (i ? 'L' : 'M') + X(r).toFixed(1) + ',' + Y(Math.min(AMAX * 1.05, amp(r, z))).toFixed(1); }
      const p = el('path', { d, fill: 'none', stroke: col, 'stroke-width': z === 0.05 ? 5 : 4, opacity: 0 }, g);
      const l = lab ? svgText(g, X(z === 0.05 ? 1.08 : 1.25), Y(Math.min(AMAX, amp(z === 0.05 ? 1.02 : 1.2, z))) - 10, lab, { 'font-size': 24, fill: col, 'font-weight': 700, opacity: 0 }) : null;
      return { p, l };
    });
    const bridgeNote = el('foreignObject', { x: GX + 60, y: GY + 60, width: 480, height: 130, opacity: 0 }, svg);
    bridgeNote.innerHTML = '<div class="rs-note">千禧桥加阻尼器：就是把这个峰压下去</div>';

    let key = '';
    return stepper((j, ts, t) => {
      // 驱动频率：步 0/1 固定 0.6 Hz；步 2 线性扫 0.3 → 1.8 Hz；步 3 停在 1.0 Hz（共振）
      let r, th;
      if (j <= 1) { r = 0.6; th = 2 * PI * r * F0 * t; }
      else if (j === 2) { const r0 = 0.3, k = 0.15, tt = Math.max(0, ts - 0.6), te = Math.min(tt, 10); r = r0 + k * te; th = 2 * PI * F0 * (r0 * te + k * te * te / 2 + (tt - te) * r); }
      else { r = 1.0; th = 2 * PI * F0 * t; }
      const z = Z, A = amp(r, z), phi = Math.atan2(2 * z * r, 1 - r * r);
      const drive = 22 * Math.sin(th);                     // 悬点上下位移（像素）
      const xb = XS * A * Math.sin(th - phi);              // 振子相对平衡位置的位移（像素，向下为正）
      // 曲柄
      const ca = th; const px = CX + 100 + 22 * Math.cos(ca), py = 90 + 22 * Math.sin(ca);
      crank.setAttribute('x1', CX + 100); crank.setAttribute('y1', 90); crank.setAttribute('x2', px); crank.setAttribute('y2', py);
      pin.setAttribute('cx', px); pin.setAttribute('cy', py);
      const hy = HY + drive;
      rod.setAttribute('x1', px); rod.setAttribute('y1', py); rod.setAttribute('x2', CX + 30); rod.setAttribute('y2', hy);
      hang.setAttribute('y', hy - 7);
      const by = 360 + xb + drive * 0;
      spr.setAttribute('d', coil(CX, hy + 7, by - 36, 11, 18));
      ball.setAttribute('cx', CX); ball.setAttribute('cy', by);
      eqL.setAttribute('y1', 360); eqL.setAttribute('y2', 360);
      const k2 = `${j}|${j === 2 ? (r * F0).toFixed(2) : ''}`;
      if (k2 !== key) { key = k2;
        fChip.innerHTML = `<div class="rs-chip"><div>${tx('f_{\\text{固}}')} = ${F0.toFixed(1)} Hz</div><div class="r">${tx('f_{\\text{驱}}')} = ${(r * F0).toFixed(2)} Hz</div>${j === 1 ? `<p>稳定后：振动频率 = ${tx('f_{\\text{驱}}')}</p>` : j === 3 ? '<p>阻尼越小，共振峰越尖</p>' : ''}</div>`; }
      const big = j >= 2 ? (j === 2 ? 1 - ap(ts, 0, 0.6) : 0) : 1, sc = 1 + 0.5 * big;
      osc.setAttribute('transform', `translate(${(CX + 260 * big) - CX * sc},${30 * big + 0}) scale(${sc})`);
      fChip.setAttribute('x', 40 + 660 * big); fChip.setAttribute('y', 560 - 160 * big);
      // 图
      show(g, j >= 2 ? (j === 2 ? ap(ts, 0, 0.5) : 1) : 0, 10);
      if (j === 2) {
        let d = ''; const n = Math.max(1, Math.round((r - 0.3) / 0.01));
        for (let i = 0; i <= n; i++) { const rr = 0.3 + (r - 0.3) * i / n; d += (i ? 'L' : 'M') + X(rr).toFixed(1) + ',' + Y(Math.min(AMAX, amp(rr, z))).toFixed(1); }
        sweep.setAttribute('d', d); dot.setAttribute('cx', X(r)); dot.setAttribute('cy', Y(Math.min(AMAX, A)));
      }
      sweep.setAttribute('opacity', j === 2 ? 1 : 0); dot.setAttribute('opacity', j === 2 ? 1 : 0);
      fam.forEach((f, i) => { const a = j === 3 ? ap(ts, 0.3 + i * 0.5, 0.5) : 0; f.p.setAttribute('opacity', a); f.l?.setAttribute('opacity', a); });
      show(bridgeNote, j === 3 ? ap(ts, 2.6, 0.5) : 0, 10);
    }, j => P.step(j));
  },
};

function coil(x, y0, y1, n, amp) {
  const lead = 14, body = y1 - y0 - 2 * lead;
  let d = `M${x},${y0} L${x},${y0 + lead}`;
  for (let i = 0; i <= n * 12; i++) { const s = i / (n * 12), ph = s * n * 2 * Math.PI; d += ` L${(x + Math.sin(ph) * amp).toFixed(1)},${(y0 + lead + body * s).toFixed(1)}`; }
  return d + ` L${x},${y1}`;
}
