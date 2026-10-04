// 知识解构 · 单摆的周期。
// 步 0 一个单摆（细线 + 小球）在摆；步 1 三个摆一起放：同摆长、一个换重球、一个拉得更小 —— 始终同步，T 只看 L 和 g；
// 步 2 为什么要小角度：把重力拆开，真正拉回来的是 mg·sinθ；画 sinθ 与 θ 两条线，小角度时几乎重合；
// 步 3 回到卡宴：一天慢 150 s → ΔT/T ≈ 0.17%，T ∝ 1/√g → g 小了约 0.35%。
import { el, svgText, arrow, v } from '../../../player/lib.js';
import { kpPage, ap, show, stepper, K, PI, sphere, shadowFilter } from './kit.js';

const tx = s => window.katex.renderToString(s, { throwOnError: false });

export default {
  async build(root, { page }) {
    const P = await kpPage(root, page, { extra: [
      [2, '<b>课本外</b>　θ = 5° 时，sinθ 与 θ 只差约 0.13%；θ = 30° 时差约 4.5%，周期公式就不准了。'],
      [3, '<b>课本外</b>　里歇的这次观测，后来被牛顿拿来说明：地球不是正球，赤道处鼓出来一些。']] });
    const { svg, defs } = P;
    const ink = K.ink, red = K.accent, blue = K.blue;
    const L = 330, T = 2.2, w = 2 * PI / T;
    const ceil = el('g', {}, svg);
    el('rect', { x: 80, y: 40, width: 1020, height: 16, rx: 4, fill: '#C3A79A' }, ceil);
    for (let x = 90; x < 1100; x += 26) el('line', { x1: x, y1: 40, x2: x + 16, y2: 22, stroke: '#C3A79A', 'stroke-width': 3 }, ceil);
    const mk = (cx, r, col, dark) => {
      const g = el('g', {}, svg);
      const s = el('line', { x1: cx, y1: 56, stroke: '#5a5a62', 'stroke-width': 3 }, g);
      const b = el('circle', { r, fill: sphere(defs, col, dark), filter: shadowFilter(defs, 5, 0.25) }, g);
      return { g, cx, r, set(th) { const x = cx + L * Math.sin(th), y = 56 + L * Math.cos(th); s.setAttribute('x2', x); s.setAttribute('y2', y); b.setAttribute('cx', x); b.setAttribute('cy', y); return [x, y]; } };
    };
    const main = mk(590, 30, '#E8A23A', '#8A5A12');
    const p1 = mk(250, 30, '#E8A23A', '#8A5A12'), p2 = mk(590, 44, '#7d7d86', '#2f2f36'), p3 = mk(930, 30, '#E8A23A', '#8A5A12');
    const tags = el('g', { opacity: 0 }, svg);
    svgText(tags, 250, 470, '原来的摆', { 'text-anchor': 'middle', 'font-size': 26, fill: K.ink2 });
    svgText(tags, 590, 470, '换重球（质量 ×3）', { 'text-anchor': 'middle', 'font-size': 26, fill: K.ink2 });
    svgText(tags, 930, 470, '拉开的角度更小', { 'text-anchor': 'middle', 'font-size': 26, fill: K.ink2 });
    const same = el('foreignObject', { x: 120, y: 510, width: 940, height: 160, opacity: 0 }, svg);
    same.innerHTML = `<div class="pd-eq">三个摆始终同步：${tx('T=2\\pi\\sqrt{\\dfrac{L}{g}}')}<small>只和摆长 L、重力加速度 g 有关；和质量、振幅（小角度时）无关</small></div>`;
    const lab0 = el('g', {}, svg);
    svgText(lab0, 640, 230, '细线：不可伸长、不计质量', { 'font-size': 26, fill: K.ink2 });
    const lab0b = svgText(lab0, 0, 0, '小球：可看成质点', { 'font-size': 26, fill: K.ink2 });
    // 步 2：受力分解 + sinθ 与 θ
    const forces = el('g', {}, svg);
    const gx = el('g', { opacity: 0 }, svg);
    const GX = 660, GY = 650, GW = 400, GH = 220;                // 横轴 θ: 0~60°，纵轴 0~1.1
    arrow(gx, GX, GY, GX + GW + 20, GY, ink, 2.4, 12); arrow(gx, GX, GY, GX, GY - GH - 20, ink, 2.4, 12);
    const X = d => GX + d / 60 * GW, Y = val => GY - val / 1.1 * GH;
    let dl = '', ds = ''; for (let d = 0; d <= 60; d += 1) { const r = d * PI / 180; dl += (d ? 'L' : 'M') + X(d) + ',' + Y(r); ds += (d ? 'L' : 'M') + X(d) + ',' + Y(Math.sin(r)); }
    el('rect', { x: X(0), y: GY - GH, width: X(5) - X(0), height: GH, fill: 'rgba(47,158,95,.12)' }, gx);
    el('path', { d: dl, fill: 'none', stroke: K.ink3, 'stroke-width': 4, 'stroke-dasharray': '8 6' }, gx);
    el('path', { d: ds, fill: 'none', stroke: red, 'stroke-width': 5 }, gx);
    svgText(gx, X(60) + 8, Y(PI / 3) + 8, v('θ'), { 'font-size': 30, fill: K.ink2 });
    svgText(gx, X(60) + 8, Y(Math.sin(PI / 3)) + 10, 'sin' + v('θ'), { 'font-size': 30, fill: red });
    svgText(gx, X(2.5), GY + 34, '5°', { 'text-anchor': 'middle', 'font-size': 22, fill: K.green, 'font-weight': 700 });
    svgText(gx, X(30), GY + 34, '30°', { 'text-anchor': 'middle', 'font-size': 22, fill: K.ink2 });
    svgText(gx, X(60), GY + 34, '60°', { 'text-anchor': 'middle', 'font-size': 22, fill: K.ink2 });
    const fEq = el('foreignObject', { x: 40, y: 440, width: 560, height: 200, opacity: 0 }, svg);
    fEq.innerHTML = `<div class="pd-f">回复力 ${tx('F=mg\\sin\\theta')}<br>小角度 ${tx('\\sin\\theta\\approx\\theta=\\dfrac{x}{L}')}<br>${tx('F\\approx-\\dfrac{mg}{L}x')}　和位移成正比</div>`;
    // 步 3：卡宴的计算
    const calc = el('foreignObject', { x: 80, y: 440, width: 1040, height: 300, opacity: 0 }, svg);
    calc.innerHTML = `<div class="pd-calc"><div>一天慢 150 s：${tx('\\dfrac{\\Delta T}{T}=\\dfrac{150}{86400}\\approx0.17\\%')}</div>
      <div>${tx('T\\propto\\dfrac{1}{\\sqrt g}')}　⇒　${tx('\\dfrac{\\Delta g}{g}\\approx2\\cdot\\dfrac{\\Delta T}{T}\\approx0.35\\%')}</div>
      <b>卡宴的 g 比巴黎小了约千分之三点五</b></div>`;

    return stepper((j, ts, t) => {
      const th0 = 0.32;
      // 步 0、2：一个摆；步 1：三个摆
      const one = j === 0 || j === 2, three = j === 1, cay = j === 3;
      main.g.setAttribute('opacity', one ? 1 : 0);
      [p1, p2, p3].forEach(p => p.g.setAttribute('opacity', three ? ap(ts, 0.2, 0.5) : 0));
      show(tags, three ? ap(ts, 0.6, 0.5) : 0, 0); show(same, three ? ap(ts, 2.6, 0.6) : 0, 12);
      const ph = Math.cos(w * t);
      const [bx, by] = main.set((j === 2 ? 0.42 : th0) * ph);
      p1.set(th0 * ph); p2.set(th0 * ph); p3.set(0.16 * ph);
      lab0.setAttribute('opacity', j === 0 ? ap(ts, 0.8, 0.5) : 0);
      lab0b.setAttribute('x', bx + 44); lab0b.setAttribute('y', by + 8);
      // 步 2：力
      forces.replaceChildren();
      const s2 = j === 2 ? ap(ts, 0.3, 0.5) : 0;
      if (s2 > 0) {
        const th = 0.42 * ph, G = 130;
        arrow(forces, bx, by, bx, by + G, ink, 5, 16);
        svgText(forces, bx + 10, by + G + 30, v('mg'), { 'font-size': 28, fill: ink });
        const ft = G * Math.sin(th), tx_ = -Math.cos(th), ty_ = Math.sin(th);   // 切向（指回最低点）
        arrow(forces, bx, by, bx + ft * tx_, by + ft * ty_, red, 6, 18);
        el('line', { x1: bx, y1: by + G, x2: bx + ft * tx_, y2: by + ft * ty_, stroke: K.ink3, 'stroke-width': 2, 'stroke-dasharray': '4 5' }, forces);
        if (Math.abs(ft) > 30) svgText(forces, bx + ft * tx_ * 1.15 - 40, by + ft * ty_ - 14, v('mg') + ' sin' + v('θ'), { 'font-size': 26, fill: red });
        forces.setAttribute('opacity', s2);
      }
      show(gx, s2 * (j === 2 ? ap(ts, 1.4, 0.6) : 0), 12);
      show(fEq, j === 2 ? ap(ts, 2.6, 0.6) : 0, 12);
      show(calc, cay ? ap(ts, 0.3, 0.6) : 0, 14);
      if (cay) main.g.setAttribute('opacity', 0.35), main.set(th0 * ph);
    }, j => P.step(j));
  },
};
