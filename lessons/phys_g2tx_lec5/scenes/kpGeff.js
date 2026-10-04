// 知识解构 · 等效摆长与等效 g。
// 步 0 摆长量到球心（大球放大了看：量到线的末端是错的）；
// 步 1 电梯加速上升（a = g/2）：左边地面上的摆作对照，电梯里的摆变快，T 缩到 1/√1.5；
// 步 2 加速下降（a = g/2）：变慢，T 变成 √2 倍；随后电梯自由下落：g效 = 0，摆停在原角度不摆了。
import { el, svgText, arrow, v } from '../../../player/lib.js';
import { kpPage, ap, show, stepper, K, PI, sphere, shadowFilter } from './kit.js';

const tx = s => window.katex.renderToString(s, { throwOnError: false });

export default {
  async build(root, { page }) {
    const P = await kpPage(root, page);
    const { svg, defs } = P;
    const ink = K.ink, red = K.accent, blue = K.blue;
    const T0 = 2.0, th0 = 0.3;

    // ── 步 0：摆长 ──
    const s0 = el('g', {}, svg);
    el('rect', { x: 200, y: 50, width: 400, height: 14, rx: 4, fill: '#C3A79A' }, s0);
    el('line', { x1: 400, y1: 64, x2: 400, y2: 420, stroke: '#5a5a62', 'stroke-width': 3 }, s0);
    el('circle', { cx: 400, cy: 490, r: 70, fill: sphere(defs, '#E8A23A', '#8A5A12'), filter: shadowFilter(defs, 6, 0.25) }, s0);
    el('circle', { cx: 400, cy: 490, r: 7, fill: ink }, s0);
    const good = el('g', {}, s0);
    arrow(good, 560, 64, 560, 490, K.green, 4, 14); arrow(good, 560, 490, 560, 64, K.green, 4, 14);
    el('line', { x1: 410, y1: 490, x2: 580, y2: 490, stroke: K.green, 'stroke-width': 2, 'stroke-dasharray': '4 5' }, good);
    svgText(good, 580, 290, '摆长 L：悬点 → 球心 ✓', { 'font-size': 30, fill: K.green, 'font-weight': 700 });
    const bad = el('g', {}, s0);
    arrow(bad, 240, 64, 240, 420, red, 3, 12); arrow(bad, 240, 420, 240, 64, red, 3, 12);
    el('line', { x1: 240, y1: 420, x2: 390, y2: 420, stroke: red, 'stroke-width': 2, 'stroke-dasharray': '4 5' }, bad);
    svgText(bad, 220, 260, '量到线的末端 ✗', { 'font-size': 28, fill: red, 'text-anchor': 'end', 'font-weight': 700 });
    svgText(bad, 220, 300, '少了一个半径', { 'font-size': 24, fill: K.ink2, 'text-anchor': 'end' });

    // ── 步 1、2：对照摆 + 电梯 ──
    const s12 = el('g', { opacity: 0 }, svg);
    const L = 190;
    const mkP = (g, px, py, col) => {
      const s = el('line', { x1: px, y1: py, stroke: '#5a5a62', 'stroke-width': 3 }, g);
      const b = el('circle', { r: 22, fill: sphere(defs, col, '#6b4410') }, g);
      return th => { const x = px + L * Math.sin(th), y = py + L * Math.cos(th); s.setAttribute('x2', x); s.setAttribute('y2', y); b.setAttribute('cx', x); b.setAttribute('cy', y); };
    };
    // 对照：地面上的房间
    el('rect', { x: 80, y: 120, width: 300, height: 360, rx: 16, fill: '#fff', stroke: K.tint, 'stroke-width': 3 }, s12);
    el('rect', { x: 120, y: 140, width: 220, height: 10, rx: 3, fill: '#C3A79A' }, s12);
    const refP = mkP(s12, 230, 150, '#E8A23A');
    svgText(s12, 230, 520, '地面上（对照）', { 'text-anchor': 'middle', 'font-size': 26, fill: K.ink2 });
    const refT = svgText(s12, 230, 560, '', { 'text-anchor': 'middle', 'font-size': 30, fill: ink, 'font-weight': 700 });
    // 电梯井 + 轿厢
    const shaft = el('g', {}, s12);
    el('rect', { x: 520, y: 20, width: 420, height: 640, rx: 10, fill: '#F1E6DD' }, shaft);
    const stripes = el('g', {}, shaft);
    const lines = Array.from({ length: 10 }, () => el('line', { x1: 530, x2: 930, stroke: '#E0CFC2', 'stroke-width': 6 }, stripes));
    const car = el('g', {}, s12);
    el('rect', { x: 580, y: 120, width: 300, height: 360, rx: 16, fill: '#fff', stroke: ink, 'stroke-width': 4 }, car);
    el('rect', { x: 620, y: 140, width: 220, height: 10, rx: 3, fill: '#C3A79A' }, car);
    const carP = mkP(car, 730, 150, '#B81D2C');
    const aArr = el('g', {}, s12);
    const carT = svgText(s12, 730, 520, '', { 'text-anchor': 'middle', 'font-size': 26, fill: K.ink2 });
    const carT2 = svgText(s12, 730, 560, '', { 'text-anchor': 'middle', 'font-size': 30, fill: red, 'font-weight': 700 });
    const eq = el('foreignObject', { x: 60, y: 600, width: 1100, height: 170 }, svg);

    let phase = 0, tPrev = null, mode = -1;
    return stepper((j, ts, t) => {
      show(s0, j === 0 ? 1 : 0, 0); show(s12, j >= 1 ? ap(ts, 0, 0.5) : 0, 0);
      good.setAttribute('opacity', j === 0 ? ap(ts, 0.6, 0.5) : 0); bad.setAttribute('opacity', j === 0 ? ap(ts, 2.0, 0.5) : 0);
      if (j === 0) { eq.innerHTML = ''; eq.dataset.k = ''; return; }
      // 对照摆
      refP(th0 * Math.cos(2 * PI * t / T0)); refT.textContent = `T = ${T0.toFixed(1)} s`;
      // 电梯：步 1 向上加速 a=g/2；步 2 先向下加速 a=g/2，6 s 后自由下落
      const free = j === 2 && ts > 6.5;
      const ratio = j === 1 ? 1.5 : free ? 0 : 0.5;                     // g效 / g
      const Tc = ratio > 0 ? T0 / Math.sqrt(ratio) : Infinity;
      // 相位按当前周期累加（换模式时接着当前角度走，不跳）
      const m = j * 10 + (free ? 1 : 0);
      if (m !== mode) { mode = m; tPrev = t; }
      const dt = Math.max(0, t - (tPrev ?? t)); tPrev = t;
      if (!free) phase += 2 * PI * dt / Tc;
      carP(th0 * Math.cos(phase));
      // 井壁条纹往反方向流，表示轿厢在动（速度随时间变大）
      // 走过的路程 ∝ ½at²（像素比例随意，只表示「越来越快」）
      const dist = j === 1 ? 12 * ts * ts : ts < 6.5 ? 12 * ts * ts : 12 * 6.5 * 6.5 + 156 * (ts - 6.5) + 24 * (ts - 6.5) ** 2;
      const off = (((j === 1 ? 1 : -1) * dist) % 64 + 64) % 64;
      lines.forEach((ln, i) => { const y = 20 + ((i * 64 + off) % 640); ln.setAttribute('y1', y); ln.setAttribute('y2', y); });
      aArr.replaceChildren();
      arrow(aArr, 980, 300, 980, 300 - (j === 1 ? 110 : -(free ? 160 : 110)), K.gold, 7, 22);
      svgText(aArr, 1000, j === 1 ? 210 : 400, free ? v('a') + ' = ' + v('g') : v('a') + ' = ' + v('g') + '/2', { 'font-size': 28, fill: K.gold, 'font-weight': 700 });
      carT.textContent = j === 1 ? '电梯加速上升' : free ? '电梯自由下落' : '电梯加速下降';
      carT2.textContent = free ? '不摆了' : `T = ${Tc.toFixed(2)} s`;
      const key = j * 10 + (free ? 1 : 0);
      if (eq.dataset.k !== String(key)) eq.dataset.k = key, eq.innerHTML = `<div class="ge-eq">${j === 1 ? tx('g_{\\text{效}}=g+a=1.5g') + '　⇒　' + tx('T=\\dfrac{T_0}{\\sqrt{1.5}}') + '　变快'
        : free ? tx('g_{\\text{效}}=g-g=0') + '　⇒　没有回复力，不再来回摆' : tx('g_{\\text{效}}=g-a=0.5g') + '　⇒　' + tx('T=\\sqrt2\\,T_0') + '　变慢'}</div>`;
      eq.setAttribute('opacity', ap(ts, 1.2, 0.5));
    }, j => P.step(j));
  },
};
