// 开篇：先抛问题。一根正弦线自己画出来，一个点沿着它跑；第二步，线上冒出这一讲要看的四件真事。
import { el, h, svgText } from '../../../player/lib.js';
import { stage, ap, seg, smooth, show, showDiv, stepper, K, PI, sphere, shadowFilter } from './kit.js';

export default {
  async build(root, { page }) {
    const { svg, defs } = stage(root);
    const ink = K.ink, acc = K.accent;
    // 正弦线：横贯全屏，振幅随位置轻微收放（像呼吸），线宽 6
    const Y0 = 640, A = 120, x0 = 120, x1 = 1800, lam = 420;
    const f = x => Y0 - A * Math.sin(2 * PI * (x - x0) / lam);
    let d = ''; for (let x = x0; x <= x1; x += 4) d += (x === x0 ? 'M' : 'L') + x + ',' + f(x).toFixed(1);
    el('line', { x1: x0 - 40, y1: Y0, x2: x1 + 40, y2: Y0, stroke: K.ink3, 'stroke-width': 2, 'stroke-dasharray': '4 10', opacity: 0.5 }, svg);
    const wave = el('path', { d, fill: 'none', stroke: acc, 'stroke-width': 6, 'stroke-linecap': 'round' }, svg);
    const L = wave.getTotalLength?.() || 4000;
    wave.setAttribute('stroke-dasharray', L);
    const dot = el('circle', { r: 16, fill: sphere(defs, acc, '#6E0F18'), filter: shadowFilter(defs, 6, 0.3) }, svg);

    // 标题
    const title = h('div', { class: 'cv-title' }, root);
    const chars = [...page.title].map(c => h('span', {}, title, c));
    const meta = h('div', { class: 'cv-meta' }, root, '第 5 讲 · 机械振动　<span>高二天锡 · 物理</span>');

    // 四件真事：挂在线上的四个点
    const items = [
      { x: 330, name: '台北 101', note: '楼顶挂着 660 吨的钢球', icon: 'tower' },
      { x: 750, name: '地震仪', note: '一张图，看懂地面怎么动', icon: 'quake' },
      { x: 1170, name: '摆钟', note: '巴黎的钟，到了赤道变慢', icon: 'clock' },
      { x: 1590, name: '千禧桥', note: '开通两天就被关闭', icon: 'bridge' },
    ].map(it => {
      const g = el('g', { opacity: 0 }, svg);
      const y = f(it.x);
      el('circle', { cx: it.x, cy: y, r: 11, fill: '#fff', stroke: acc, 'stroke-width': 4 }, g);
      el('line', { x1: it.x, y1: y - 18, x2: it.x, y2: 330, stroke: acc, 'stroke-width': 2, 'stroke-dasharray': '3 7' }, g);
      const ic = el('g', { transform: `translate(${it.x},${250})`, fill: 'none', stroke: ink, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
      icon(ic, it.icon, acc);
      svgText(g, it.x, 380, it.name, { 'text-anchor': 'middle', 'font-size': 34, 'font-weight': 700, fill: ink });
      svgText(g, it.x, 420, it.note, { 'text-anchor': 'middle', 'font-size': 24, fill: K.ink2 });
      return g;
    });
    const ask = h('div', { class: 'cv-ask' }, root, '它们背后，是同一条线。');

    let J = 0;
    return stepper((j, ts, t) => {
      J = j;
      const draw = smooth(seg(t, 0.2, 2.6));
      wave.setAttribute('stroke-dashoffset', (L * (1 - draw)).toFixed(1));
      // 点：画完之后沿线来回跑（一直跑，像一个振子在时间里走）
      const u = draw < 1 ? draw : 0.5 + 0.5 * Math.sin((t - 2.6) * 0.45 - PI / 2) * -1;
      const xx = x0 + (x1 - x0) * (draw < 1 ? draw : (0.5 - 0.5 * Math.cos((t - 2.6) * 0.35)));
      dot.setAttribute('cx', xx); dot.setAttribute('cy', f(xx));
      dot.setAttribute('opacity', ap(t, 0.25, 0.3));
      chars.forEach((c, i) => showDiv(c, ap(t, 0.9 + i * 0.045, 0.5), 22));
      showDiv(meta, ap(t, 1.9, 0.6), 10);
      // 第二步：四件事依次出现（标题让位上移）
      title.classList.toggle('up', j >= 1);
      items.forEach((g, i) => show(g, j >= 1 ? ap(ts, 0.15 + i * 0.35, 0.55) : 0, 24));
      showDiv(ask, j >= 1 ? ap(ts, 1.9, 0.6) : 0, 12);
      void u;
    });
  },
};

// 线条图标（以 (0,0) 为中心，约 120×120）
export function icon(g, kind, acc) {
  const P = (d, extra = {}) => el('path', { d, ...extra }, g);
  if (kind === 'tower') {
    P('M-22,60 L-16,-30 L16,-30 L22,60 Z'); P('M-16,-30 L-10,-60 L10,-60 L16,-30');
    P('M0,-60 L0,-78'); for (let y = 40; y > -30; y -= 18) P(`M-19,${y} L19,${y}`, { 'stroke-width': 2 });
    el('circle', { cx: 0, cy: -44, r: 7, fill: acc, stroke: 'none' }, g);
  } else if (kind === 'quake') {
    P('M-58,40 L58,40'); P('M-50,8 L-34,8 L-26,-30 L-16,44 L-6,-14 L4,26 L12,0 L22,14 L30,8 L50,8', { stroke: acc });
    P('M-58,-50 L58,-50 L58,40', { 'stroke-width': 2, opacity: 0.4 });
  } else if (kind === 'clock') {
    P('M-34,-62 L34,-62 L34,62 L-34,62 Z'); el('circle', { cx: 0, cy: -30, r: 22 }, g);
    P('M0,-30 L0,-44 M0,-30 L10,-24', { 'stroke-width': 3 });
    P('M0,-6 L14,44', { stroke: acc }); el('circle', { cx: 14, cy: 44, r: 8, fill: acc, stroke: 'none' }, g);
  } else if (kind === 'bridge') {
    P('M-64,20 L64,20'); P('M-64,20 Q0,-24 64,20', { stroke: acc }); P('M-40,20 L-40,8 M-20,20 L-20,0 M0,20 L0,-2 M20,20 L20,0 M40,20 L40,8', { 'stroke-width': 2 });
    P('M-58,20 L-58,56 M58,20 L58,56');
    for (let i = -2; i <= 2; i++) el('circle', { cx: i * 16, cy: 10, r: 3.5, fill: '#2E1519', stroke: 'none' }, g);
  }
}
