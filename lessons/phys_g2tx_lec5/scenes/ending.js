// 收尾：回到开头的问题。步 0 同一条正弦线上的四件事，各自用这一讲的哪条结论解决；
// 步 1 两个周期公式（弹簧振子的是课本外补充）；步 2 用原书边栏「本页自查」里的问题检查自己。
import { el, h } from '../../../player/lib.js';
import { src } from './common.js';
import { icon } from './cover.js';
import { stage, ap, seg, smooth, show, showDiv, stepper, K, PI } from './kit.js';

const tx = (s, d) => window.katex.renderToString(s, { throwOnError: false, displayMode: !!d });

export default {
  async build(root, { page }) {
    const { sides } = await src();
    const { svg } = stage(root);
    const acc = K.accent;
    const title = h('div', { class: 'ed-title' }, root, '回到开头的问题：<b>为什么要研究简谐运动？</b>');
    const Y0 = 560, A = 70, x0 = 140, x1 = 1780, lam = 410;
    const f = x => Y0 - A * Math.sin(2 * PI * (x - x0) / lam);
    let d = ''; for (let x = x0; x <= x1; x += 4) d += (x === x0 ? 'M' : 'L') + x + ',' + f(x).toFixed(1);
    const wave = el('path', { d, fill: 'none', stroke: acc, 'stroke-width': 5, 'stroke-linecap': 'round', opacity: 0.85 }, svg);
    const L = wave.getTotalLength?.() || 4000; wave.setAttribute('stroke-dasharray', L);
    const items = [
      [345, 'tower', '台北 101', `钢球调到 ${tx('T_{\\text{球}}=T_{\\text{楼}}')}`],
      [755, 'quake', '地震仪', '分清两张图，判方向、算到达'],
      [1165, 'clock', '摆钟', `${tx('T=2\\pi\\sqrt{L/g}')}，算出 g`],
      [1575, 'bridge', '千禧桥', '避开共振，加阻尼压低峰'],
    ].map(([x, ic, name, ans]) => {
      const g = el('g', { opacity: 0 }, svg);
      el('circle', { cx: x, cy: f(x), r: 10, fill: '#fff', stroke: acc, 'stroke-width': 4 }, g);
      const ig = el('g', { transform: `translate(${x},${330}) scale(0.9)`, fill: 'none', stroke: K.ink, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
      icon(ig, ic, acc);
      el('line', { x1: x, y1: 400, x2: x, y2: f(x) - 16, stroke: acc, 'stroke-width': 2, 'stroke-dasharray': '3 7' }, g);
      const card = h('div', { class: 'ed-card', style: `left:${x - 190}px;top:${660}px` }, root, `<b>${name}</b>${ans}`);
      return { g, card };
    });
    const forms = h('div', { class: 'ed-forms' }, root, `
      <div><span>弹簧振子 <i>课本外</i></span>${tx('T=2\\pi\\sqrt{\\dfrac{m}{k}}', 1)}<p>和振幅无关，只看质量和劲度系数</p></div>
      <div><span>单摆</span>${tx('T=2\\pi\\sqrt{\\dfrac{L}{g}}', 1)}<p>和质量、振幅（小角度）无关</p></div>`);
    const picks = [[1, 0], [2, 2], [3, 0], [3, 1], [4, 1], [5, 1]];
    const qs = picks.map(([p, i]) => sides.find(s => s.page === p)?.checks?.[i]).filter(Boolean);
    const check = h('div', { class: 'ed-check' }, root, `<h3>用原书的问题检查一下自己</h3><ol>${qs.map(q => `<li>${q}</li>`).join('')}</ol><small>原书第五讲 · 本页自查（原文）</small>`);
    const lis = [...check.querySelectorAll('li')];

    return stepper((j, ts, t) => {
      showDiv(title, ap(t, 0.2, 0.6), 16);
      wave.setAttribute('stroke-dashoffset', (L * (1 - smooth(seg(t, 0.3, 2.2)))).toFixed(1));
      const s0 = j === 0 ? 1 : 1 - ap(ts, 0, 0.5);
      wave.setAttribute('opacity', 0.85 * s0);
      items.forEach((it, i) => { const a = ap(t, 1.2 + i * 0.4, 0.5) * s0; show(it.g, a, 18); showDiv(it.card, ap(t, 1.6 + i * 0.4, 0.5) * s0, 14); });
      showDiv(forms, j === 1 ? ap(ts, 0.3, 0.6) : 0, 20);
      showDiv(check, j === 2 ? ap(ts, 0.2, 0.6) : 0, 20);
      lis.forEach((li, i) => showDiv(li, j === 2 ? ap(ts, 0.6 + i * 0.18, 0.45) : 0, 10));
    });
  },
};
