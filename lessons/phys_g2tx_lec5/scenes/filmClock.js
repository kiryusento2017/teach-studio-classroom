// 片子：一台每天慢两分半的钟。四句：
// 0 比萨大教堂的吊灯越摆越小，旁边数脉搏：每次往返的脉搏数不变（等时性）；
// 1 1656 惠更斯的摆钟：钟每天的误差从一刻钟左右缩到十五秒左右（两根条对比）；
// 2 1672 巴黎 → 卡宴：两只钟并排走「一天」，卡宴那只落后约 2.5 分钟；
// 3 钟没坏、摆长没变 —— T = 2π√(L/g) 里变的只能是 g。
import { el, h, svgText } from '../../../player/lib.js';
import { stage, filmScene, ap, seg, smooth, show, showDiv, K, PI, sphere, shadowFilter, linGrad } from './kit.js';

export default {
  async build(root, ctx) {
    const { svg, defs } = stage(root);
    const ink = K.ink, red = K.accent, gold = K.gold;
    el('rect', { x: 0, y: 0, width: 1920, height: 1080, fill: linGrad(defs, [['0%', '#F7EEE6'], ['100%', '#FBF5EF']]) }, svg);

    // ── 0 教堂与吊灯 ──
    const sc0 = el('g', {}, svg);
    for (let i = 0; i < 5; i++) {                                        // 拱廊
      const x = 160 + i * 400;
      el('path', { d: `M${x - 150},860 L${x - 150},420 Q${x - 150},250 ${x},230 Q${x + 150},250 ${x + 150},420 L${x + 150},860`, fill: 'none', stroke: '#E6D3C5', 'stroke-width': 14 }, sc0);
    }
    const CX = 820, CY = 90, CL = 520;
    const chain = el('line', { stroke: '#7a6a5e', 'stroke-width': 4 }, sc0);
    const lamp = el('g', { filter: shadowFilter(defs, 8, 0.25) }, sc0);
    el('path', { d: 'M-70,0 L70,0 L50,40 L-50,40 Z', fill: linGrad(defs, [['0%', '#E2B65C'], ['100%', '#9B6E1E']]) }, lamp);
    el('ellipse', { cx: 0, cy: 0, rx: 74, ry: 12, fill: '#C8963A' }, lamp);
    for (const x of [-52, -18, 18, 52]) { el('rect', { x: x - 5, y: -36, width: 10, height: 34, rx: 3, fill: '#FFF6E0' }, lamp); el('ellipse', { cx: x, cy: -44, rx: 6, ry: 10, fill: '#FFB43A' }, lamp); }
    const trail = el('path', { fill: 'none', stroke: gold, 'stroke-width': 3, 'stroke-dasharray': '4 8', opacity: 0.6 }, sc0);
    const pulse = h('div', { class: 'ck-pulse' }, root, '<i>♥</i><div><b>4</b> 下脉搏<span>每次往返</span></div>');
    const pulseHeart = pulse.querySelector('i'), pulseN = pulse.querySelector('b');
    const ampT = h('div', { class: 'f-chip', style: 'left:1180px;top:520px' }, root, '摆幅：越来越小　往返一次：<b>不变</b>');

    // ── 1 惠更斯摆钟 ──
    const sc1 = el('g', { opacity: 0 }, svg);
    const wood = linGrad(defs, [['0%', '#8A5A3A'], ['50%', '#B07A52'], ['100%', '#7A4E30']], 1, 0);
    el('rect', { x: 560, y: 120, width: 300, height: 700, rx: 18, fill: wood }, sc1);
    el('rect', { x: 600, y: 380, width: 220, height: 400, rx: 10, fill: '#3A2618', opacity: 0.85 }, sc1);
    el('circle', { cx: 710, cy: 250, r: 110, fill: '#FFF8EC', stroke: '#5A3A22', 'stroke-width': 8 }, sc1);
    for (let i = 0; i < 12; i++) { const a = i * PI / 6; el('line', { x1: 710 + 88 * Math.sin(a), y1: 250 - 88 * Math.cos(a), x2: 710 + 100 * Math.sin(a), y2: 250 - 100 * Math.cos(a), stroke: '#3A2618', 'stroke-width': i % 3 ? 3 : 6 }, sc1); }
    const hH = el('line', { x1: 710, y1: 250, stroke: '#2A1A10', 'stroke-width': 8, 'stroke-linecap': 'round' }, sc1);
    const mH = el('line', { x1: 710, y1: 250, stroke: '#2A1A10', 'stroke-width': 5, 'stroke-linecap': 'round' }, sc1);
    const sH = el('line', { x1: 710, y1: 250, stroke: red, 'stroke-width': 2.5 }, sc1);
    const pend = el('g', {}, sc1);
    el('line', { x1: 0, y1: 0, x2: 0, y2: 300, stroke: '#D8C29A', 'stroke-width': 4 }, pend);
    el('circle', { cx: 0, cy: 320, r: 30, fill: sphere(defs, '#E2B65C', '#7A5212') }, pend);
    const huy = h('div', { class: 'f-chip', style: 'left:900px;top:160px' }, root, '<b>1656</b> 惠更斯 · 第一座摆钟');
    const bars = h('div', { class: 'ck-bars' }, root, `<p>钟每天走的误差</p>
      <div><span>以前的钟</span><i style="--w:100%"></i><em>约 15 分钟</em></div>
      <div><span>摆钟</span><i class="r" style="--w:1.7%"></i><em>约 15 秒</em></div>`);

    // ── 2 巴黎 → 卡宴 ──
    const sc2 = el('g', { opacity: 0 }, svg);
    el('rect', { x: 120, y: 110, width: 700, height: 700, rx: 30, fill: '#EAF1F4' }, sc2);
    el('path', { d: 'M560,170 C640,180 700,240 690,300 C680,340 620,350 600,330 C560,300 520,260 560,170 Z', fill: '#E8DCCB', stroke: '#C9B79F', 'stroke-width': 2 }, sc2);   // 欧洲（示意）
    el('path', { d: 'M260,520 C330,500 420,540 430,620 C440,700 360,760 300,740 C250,720 230,640 260,520 Z', fill: '#E8DCCB', stroke: '#C9B79F', 'stroke-width': 2 }, sc2);   // 南美（示意）
    el('line', { x1: 120, y1: 600, x2: 820, y2: 600, stroke: '#9FB7C4', 'stroke-width': 2, 'stroke-dasharray': '8 8' }, sc2);
    svgText(sc2, 800, 590, '赤道', { 'text-anchor': 'end', 'font-size': 24, fill: '#6E8A98' });
    const route = el('path', { d: 'M600,250 C560,350 420,420 330,560', fill: 'none', stroke: red, 'stroke-width': 4, 'stroke-dasharray': '10 10' }, sc2);
    el('circle', { cx: 600, cy: 250, r: 10, fill: ink }, sc2); svgText(sc2, 620, 240, '巴黎 49°N', { 'font-size': 26, fill: ink, 'font-weight': 700 });
    el('circle', { cx: 330, cy: 560, r: 10, fill: red }, sc2); svgText(sc2, 350, 556, '卡宴 5°N', { 'font-size': 26, fill: red, 'font-weight': 700 });
    svgText(sc2, 160, 160, '1672 · 法国科学院 · 里歇', { 'font-size': 28, fill: ink, 'font-weight': 700 });
    const ship = el('circle', { r: 12, fill: gold, stroke: '#fff', 'stroke-width': 3 }, sc2);
    const faces = [[1140, 'Paris', '巴黎校准'], [1560, 'Cayenne', '卡宴']].map(([x, , lab]) => {
      const g = el('g', {}, sc2);
      el('circle', { cx: x, cy: 380, r: 150, fill: '#FFF8EC', stroke: '#5A3A22', 'stroke-width': 8 }, g);
      for (let i = 0; i < 60; i++) { const a = i * PI / 30; el('line', { x1: x + (i % 5 ? 136 : 124) * Math.sin(a), y1: 380 - (i % 5 ? 136 : 124) * Math.cos(a), x2: x + 144 * Math.sin(a), y2: 380 - 144 * Math.cos(a), stroke: '#3A2618', 'stroke-width': i % 5 ? 2 : 5 }, g); }
      svgText(g, x, 580, lab, { 'text-anchor': 'middle', 'font-size': 30, fill: ink, 'font-weight': 700 });
      return { g, x, hh: el('line', { x1: x, y1: 380, stroke: '#2A1A10', 'stroke-width': 10, 'stroke-linecap': 'round' }, g), mm: el('line', { x1: x, y1: 380, stroke: '#2A1A10', 'stroke-width': 6, 'stroke-linecap': 'round' }, g) };
    });
    const lag = el('path', { fill: red, opacity: 0.25 }, sc2);
    const dayT = h('div', { class: 'f-chip', style: 'left:1000px;top:650px' }, root, '走了一天后：卡宴的钟 <b>慢约 2.5 分钟</b><small>（红色扇形放大 4 倍）</small>');

    // ── 3 公式 ──
    const fx = h('div', { class: 'ck-eq' }, root, `<div class="eq">${window.katex.renderToString('T=2\\pi\\sqrt{\\dfrac{\\color{#2563eb}L}{\\color{#B81D2C}g}}', { throwOnError: false })}</div>
      <div class="rows"><span>钟没坏</span><span>摆长 <b class="L">L</b> 没变 🔒</span><span>变的是 <b class="g">g</b></span></div>
      <p>学完单摆，你自己就能算出卡宴的 g 小了多少。</p>`);

    const sc = filmScene(root, ctx, (t, k, lt) => {
      const B = sc.beats;
      // 场景淡入淡出
      const a0 = k <= 0 ? 1 : 1 - ap(t - B[1], 0, 0.5), a1 = k === 1 ? ap(lt, 0, 0.6) : k === 2 ? 1 - ap(lt, 0, 0.5) : 0;
      const a2 = k >= 2 ? ap(t - B[2], 0.2, 0.6) * (k >= 3 ? 1 - 0.75 * ap(t - B[3], 0, 0.6) : 1) : 0;
      show(sc0, a0, 0); show(sc1, a1, 0); show(sc2, a2, 0);
      // 0：吊灯，周期 3 s，摆幅指数衰减
      const tt0 = Math.max(0, t - B[0]), th = 0.36 * Math.exp(-0.09 * tt0) * Math.cos(2 * PI * tt0 / 3);
      const lx = CX + CL * Math.sin(th), ly = CY + CL * Math.cos(th);
      chain.setAttribute('x1', CX); chain.setAttribute('y1', CY); chain.setAttribute('x2', lx); chain.setAttribute('y2', ly);
      lamp.setAttribute('transform', `translate(${lx},${ly}) rotate(${-th * 180 / PI}) scale(1.7)`);
      let dt = ''; for (let q = 0; q <= 60; q++) { const tq = Math.max(0, tt0 - 3 + q * 0.05), a = 0.36 * Math.exp(-0.09 * tq) * Math.cos(2 * PI * tq / 3); dt += (q ? 'L' : 'M') + (CX + CL * Math.sin(a)).toFixed(1) + ',' + (CY + CL * Math.cos(a)).toFixed(1); }
      trail.setAttribute('d', dt);
      showDiv(pulse, k <= 0 ? ap(tt0, 2.2, 0.5) : a0); showDiv(ampT, k <= 0 ? ap(tt0, 5.5, 0.5) : a0);
      pulseHeart.style.transform = `scale(${1 + 0.3 * Math.exp(-((tt0 % 0.75) / 0.12))})`;
      pulseN.textContent = 4;
      // 1：摆钟，秒摆（周期 2 s）
      const tt1 = Math.max(0, t - (B[1] ?? 0)), pa = 0.16 * Math.cos(PI * tt1);
      pend.setAttribute('transform', `translate(710,390) rotate(${pa * 180 / PI})`);
      const hand = (ln, ang, len, cx, cy) => { ln.setAttribute('x2', cx + len * Math.sin(ang)); ln.setAttribute('y2', cy - len * Math.cos(ang)); };
      hand(hH, (10 + tt1 / 3600) / 12 * 2 * PI, 55, 710, 250); hand(mH, (10 / 60 + tt1 / 3600) * 2 * PI, 85, 710, 250); hand(sH, Math.floor(tt1) / 60 * 2 * PI, 92, 710, 250);
      showDiv(huy, k === 1 ? ap(lt, 0.6, 0.5) : 0); showDiv(bars, k === 1 ? ap(lt, 2.4, 0.6) : 0, 16);
      // 2：船沿航线走，然后两只钟快进「一天」
      const go = smooth(seg(t, B[2] + 0.6, B[2] + 3.4));
      const pt = route.getPointAtLength?.(go * (route.getTotalLength?.() || 1)) ?? { x: 600, y: 250 };
      ship.setAttribute('cx', pt.x); ship.setAttribute('cy', pt.y);
      const day = smooth(seg(t, B[2] + 3.8, B[2] + 8.5));                 // 0→1 = 一天
      const lagMin = 2.5 * day;                                          // 卡宴的钟一天落后 2.5 分钟（画面上分针放大 4 倍看清）
      faces.forEach((f, i) => {
        const minutes = 600 + day * 1440 - (i ? lagMin * 4 : 0);
        hand(f.hh, minutes / 720 * 2 * PI, 80, f.x, 380); hand(f.mm, (minutes % 60) / 60 * 2 * PI, 125, f.x, 380);
      });
      const m0 = ((600 + day * 1440) % 60) / 60 * 2 * PI, m1 = m0 - lagMin * 4 / 60 * 2 * PI;
      lag.setAttribute('d', day > 0.05 ? `M1560,380 L${1560 + 125 * Math.sin(m1)},${380 - 125 * Math.cos(m1)} A125,125 0 0 1 ${1560 + 125 * Math.sin(m0)},${380 - 125 * Math.cos(m0)} Z` : '');
      showDiv(dayT, k === 2 ? ap(t - B[2], 8.6, 0.5) : 0);
      showDiv(fx, k >= 3 ? ap(lt, 0.4, 0.6) : 0, 18);
    });
    return sc;
  },
};
