// 片子：开通两天就关闭的桥。四句：
// 0 侧视：泰晤士河上的千禧桥，人流涌上桥，计数到「近 10 万人」；
// 1 俯视：桥面左右晃；每个人的脚步有自己的节奏（小点的颜色 = 迈步的相位），越来越多的人跟上桥的节奏，桥晃得越来越大；
// 2 「关闭」；沿桥装上阻尼器，晃动压下去；2002 年重新开放；
// 3 1831 布劳顿：士兵齐步过桥，桥面上下振动越来越大，桥塌；此后军队过桥便步走。
// 第 1 句的同步过程用 Kuramoto 型模型示意：同步程度 r 由 0.1 涨到 0.9，桥面振幅 ∝ r（定性，不是千禧桥的实测数据）。
import { el, h, svgText } from '../../../player/lib.js';
import { stage, filmScene, ap, seg, smooth, show, showDiv, K, PI, linGrad, shadowFilter } from './kit.js';

export default {
  async build(root, ctx) {
    const { svg, defs } = stage(root);
    const ink = K.ink, red = K.accent;
    el('rect', { x: 0, y: 0, width: 1920, height: 1080, fill: linGrad(defs, [['0%', '#F3EEEA'], ['100%', '#FBF6F1']]) }, svg);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    // ── 0 侧视 ──
    const side = el('g', {}, svg);
    el('rect', { x: 0, y: 560, width: 1920, height: 300, fill: linGrad(defs, [['0%', '#C9DBE4'], ['100%', '#E6EEF2']]) }, side);
    for (let i = 0; i < 6; i++) el('path', { d: `M${i * 360},${620 + i % 2 * 50} q90,-12 180,0 t180,0`, fill: 'none', stroke: '#B3CAD6', 'stroke-width': 3 }, side);
    el('rect', { x: 0, y: 520, width: 200, height: 60, fill: '#D9CBBE' }, side); el('rect', { x: 1720, y: 520, width: 200, height: 60, fill: '#D9CBBE' }, side);
    const deckS = el('path', { d: 'M200,520 Q960,545 1720,520 L1720,532 Q960,557 200,532 Z', fill: '#9AA6AD' }, side);
    for (const x of [700, 1220]) el('path', { d: `M${x},538 L${x},600 M${x - 30},520 L${x},560 L${x + 30},520`, fill: 'none', stroke: '#7E8B92', 'stroke-width': 8, 'stroke-linejoin': 'round' }, side);
    el('path', { d: 'M200,500 Q960,560 1720,500', fill: 'none', stroke: '#7E8B92', 'stroke-width': 4 }, side);
    void deckS;
    const crowd = Array.from({ length: 120 }, () => ({ x0: rnd(), sp: 0.04 + 0.04 * rnd(), dir: rnd() < 0.5 ? 1 : -1, c: el('circle', { r: 6, fill: ['#B81D2C', '#2563eb', '#C27C0E', '#5E4A47'][Math.floor(rnd() * 4)], opacity: 0 }, side) }));
    const cnt = h('div', { class: 'f-chip', style: 'left:200px;top:300px' }, root, '2000 年 6 月 10 日 · 开通第一天 <b>近 10 万</b> 人');

    // ── 1、2 俯视 ──
    const top = el('g', { opacity: 0 }, svg);
    el('rect', { x: 0, y: 260, width: 1920, height: 500, fill: '#D6E5EC' }, top);
    svgText(top, 80, 300, '俯视', { 'font-size': 26, fill: '#6E8A98', 'font-weight': 700 });
    const env = el('path', { fill: 'rgba(184,29,44,.08)', stroke: K.accent, 'stroke-width': 2, 'stroke-dasharray': '8 8' }, top);
    const deck = el('path', { fill: '#BFC8CD', stroke: '#8A979E', 'stroke-width': 3 }, top);
    const ppl = Array.from({ length: 90 }, () => ({ u: 0.05 + 0.9 * rnd(), w: 0.15 + 0.7 * rnd(), om: 2 * PI * (0.85 + 0.3 * rnd()), ph: 2 * PI * rnd(), c: el('circle', { r: 9, opacity: 0.95 }, top) }));
    const damps = Array.from({ length: 9 }, (_, i) => el('rect', { width: 26, height: 16, rx: 4, fill: K.gold, stroke: '#7A5212', 'stroke-width': 2, opacity: 0 }, top));
    const loop = h('div', { class: 'br-loop' }, root, '<span>桥左右晃</span><i>→</i><span>人跟着桥的节奏迈步</span><i>→</i><span>桥晃得更厉害</span>');
    const syncT = h('div', { class: 'f-chip', style: 'left:1420px;top:180px' }, root, '跟上桥节奏的人：<b>0%</b>');
    const syncB = syncT.querySelector('b');
    const closed = h('div', { class: 'br-stamp' }, root, '关闭<small>2000 年 6 月 12 日</small>');
    const fixT = h('div', { class: 'f-chip', style: 'left:640px;top:800px' }, root, '加装约 <b>40</b> 个阻尼器 · <b>2002</b> 年重新开放');

    // ── 3 布劳顿 ──
    const brg = el('g', { opacity: 0 }, svg);
    el('rect', { x: 0, y: 600, width: 1920, height: 260, fill: linGrad(defs, [['0%', '#C9DBE4'], ['100%', '#E6EEF2']]) }, brg);
    for (const x of [420, 1500]) el('rect', { x: x - 40, y: 260, width: 80, height: 400, rx: 6, fill: '#BBA591', stroke: '#8C7462', 'stroke-width': 3 }, brg);
    const chain = el('path', { fill: 'none', stroke: '#5E4A47', 'stroke-width': 6 }, brg);
    const hangers = el('g', {}, brg);
    const deck3L = el('path', { fill: '#8C7462' }, brg), deck3R = el('path', { fill: '#8C7462' }, brg);
    const soldiers = Array.from({ length: 16 }, (_, i) => el('g', {}, brg));
    soldiers.forEach(g => { el('rect', { x: -8, y: -42, width: 16, height: 30, rx: 4, fill: '#B81D2C' }, g); el('circle', { cx: 0, cy: -50, r: 8, fill: '#E9C9A8' }, g); el('line', { x1: -4, y1: -12, x2: -6, y2: 0, stroke: '#2E1519', 'stroke-width': 4 }, g); el('line', { x1: 4, y1: -12, x2: 6, y2: 0, stroke: '#2E1519', 'stroke-width': 4 }, g); });
    const bT = h('div', { class: 'f-chip', style: 'left:200px;top:160px' }, root, '<b>1831</b> 年 · 英国布劳顿 · 士兵齐步过桥');
    const lesson = h('div', { class: 'br-stamp br-ok' }, root, '此后：军队过桥一律<b>便步走</b>');

    const sc = filmScene(root, ctx, (t, k, lt) => {
      const B = sc.beats;
      const aS = k <= 0 ? 1 : 1 - ap(t - B[1], 0, 0.5);
      const aT = k >= 1 && k <= 2 ? ap(t - B[1], 0.2, 0.6) * (k === 2 ? 1 : 1) : k >= 3 ? 1 - ap(t - B[3], 0, 0.5) : 0;
      const a3 = k >= 3 ? ap(t - B[3], 0.3, 0.6) : 0;
      show(side, aS, 0); show(top, aT, 0); show(brg, a3, 0);
      // 0：人流
      const t0 = Math.max(0, t - B[0]);
      crowd.forEach((p, i) => {
        const enter = seg(t0, i * 0.05, i * 0.05 + 0.4);
        const u = ((p.x0 + p.dir * p.sp * t0) % 1 + 1) % 1, x = 200 + u * 1520, y = 520 + 25 * (1 - Math.pow(2 * u - 1, 2)) - 8;
        p.c.setAttribute('cx', x); p.c.setAttribute('cy', y); p.c.setAttribute('opacity', enter);
      });
      showDiv(cnt, k <= 0 ? ap(t0, 1.5, 0.5) : aS);
      // 1、2：同步程度 r → 桥面横向振幅；第 2 句装上阻尼器后衰减
      const t1 = Math.max(0, t - (B[1] ?? 0));
      const r = k < 1 ? 0.1 : 0.1 + 0.8 * smooth(seg(t1, 1.5, 9));
      const damp = k >= 2 ? smooth(seg(t, B[2] + 3.0, B[2] + 6.5)) : 0;
      const A = 70 * r * (1 - 0.92 * damp), Om = 2 * PI * 1.0;          // 桥面横向位移振幅（像素）与频率（约 1 Hz）
      const yb = A * Math.sin(Om * t);
      const mid = 510, shape = u => Math.sin(PI * u);
      let up = '', dn = '';
      let eu = '', ed = '';
      for (let i = 0; i <= 60; i++) { const u = i / 60, x = 160 + 1600 * u, off = yb * shape(u); up += (i ? 'L' : 'M') + x + ',' + (mid - 60 + off).toFixed(1); dn = `L${x},${(mid + 60 + off).toFixed(1)}` + dn;
        eu += (i ? 'L' : 'M') + x + ',' + (mid - 60 - A * shape(u)).toFixed(1); ed = `L${x},${(mid + 60 + A * shape(u)).toFixed(1)}` + ed; }
      deck.setAttribute('d', up + dn + 'Z'); env.setAttribute('d', eu + ed + 'Z'); env.setAttribute('opacity', A > 4 ? 1 : 0);
      ppl.forEach((p, i) => {
        // 每个人迈步的相位：一部分人逐渐锁到桥的相位上（第 i 人在同步程度超过它的序号比例时锁定）
        const locked = i / ppl.length < r && k >= 1;
        const phase = locked ? Om * t : p.om * t + p.ph;
        const u = p.u, x = 160 + 1600 * u, off = yb * shape(u);
        p.c.setAttribute('cx', x + 8 * Math.sin(p.om * 0.3 * t + i));
        p.c.setAttribute('cy', mid - 48 + 96 * p.w + off + 5 * Math.sin(phase));
        const hue = locked ? '#B81D2C' : `hsl(${(phase * 180 / PI) % 360},55%,62%)`;
        p.c.setAttribute('fill', hue);
      });
      damps.forEach((d, i) => { const u = 0.1 + i * 0.1, x = 160 + 1600 * u; d.setAttribute('x', x - 13); d.setAttribute('y', mid + 66 + yb * shape(u)); d.setAttribute('opacity', k >= 2 ? ap(t - B[2], 2.4 + i * 0.12, 0.4) : 0); });
      showDiv(loop, k === 1 ? ap(lt, 3.0, 0.6) : 0, 14);
      showDiv(syncT, k === 1 || k === 2 ? aT : 0); syncB.textContent = Math.round(r * 100) + '%';
      const st = k === 2 ? ap(lt, 0.3, 0.35, true) : 0;
      closed.style.opacity = st * (1 - (k === 2 ? seg(lt, 2.2, 2.8) : 0)); closed.style.transform = `translate(-50%,-50%) rotate(-8deg) scale(${1.4 - 0.4 * st})`;
      showDiv(fixT, k === 2 ? ap(lt, 6.8, 0.5) : 0);
      // 3：布劳顿桥，士兵齐步 → 竖向振幅变大 → 塌
      const t3 = Math.max(0, t - (B[3] ?? 1e9));
      const amp = Math.min(46, 4 + 6 * t3), fall = smooth(seg(t3, 7.5, 9.5));
      const bounce = amp * Math.sin(2 * PI * 1.8 * t3) * (1 - fall);
      const dy = u => bounce * Math.sin(PI * u);
      const deckY = u => 600 + dy(u);
      const rot = fall * 32, midY = deckY(0.5);
      const chainY = u => 270 + 220 * Math.sin(PI * u) * 0.9;
      let cd = '';
      if (fall < 0.02) { cd = 'M380,270'; for (let i = 0; i <= 40; i++) { const u = i / 40; cd += ` L${420 + 1080 * u},${chainY(u).toFixed(1)}`; } cd += ' L1540,270'; }
      else for (const side of [0, 1]) {                                   // 断开：每半根链子从塔顶垂到水面
        const x0 = side ? 1500 : 420, dir = side ? -1 : 1;
        cd += ` M${x0 + 40 * -dir},270 L${x0},270 Q${x0 + dir * 300 * (1 - fall)},${560 + 160 * fall} ${x0 + dir * (540 - 380 * fall)},${640 + 120 * fall}`;
      }
      chain.setAttribute('d', cd);
      hangers.replaceChildren();
      if (fall < 0.02) for (let i = 1; i < 20; i++) { const u = i / 20, x = 420 + 1080 * u; el('line', { x1: x, y1: 270 + 198 * Math.sin(PI * u), x2: x, y2: deckY(u), stroke: '#5E4A47', 'stroke-width': 2 }, hangers); }
      deck3L.setAttribute('d', `M420,${deckY(0)} L960,${midY} L960,${midY + 16} L420,${deckY(0) + 16} Z`);
      deck3R.setAttribute('d', `M960,${midY} L1500,${deckY(1)} L1500,${deckY(1) + 16} L960,${midY + 16} Z`);
      deck3L.setAttribute('transform', `rotate(${rot},420,${deckY(0)})`);
      deck3R.setAttribute('transform', `rotate(${-rot},1500,${deckY(1)})`);
      soldiers.forEach((g, i) => {
        const u = Math.min(0.95, 0.04 + i * 0.045 + 0.02 * Math.min(t3, 7.5)), x = 420 + 1080 * u;
        const step = Math.abs(Math.sin(2 * PI * 0.9 * t3)) * 6;
        // 跟着各自那半块桥面转下去
        const px = u < 0.5 ? 420 : 1500, ang = (u < 0.5 ? rot : -rot) * PI / 180, dx = x - px, dy0 = deckY(u) - deckY(u < 0.5 ? 0 : 1);
        const X = px + dx * Math.cos(ang) - dy0 * Math.sin(ang), Y = deckY(u < 0.5 ? 0 : 1) + dx * Math.sin(ang) + dy0 * Math.cos(ang);
        g.setAttribute('transform', `translate(${X},${Y - step}) rotate(${u < 0.5 ? rot : -rot})`);
        g.setAttribute('opacity', 1 - seg(fall, 0.5, 1));
      });
      showDiv(bT, k >= 3 ? ap(t3, 0.6, 0.5) * (1 - seg(t3, 9.6, 10)) : 0);
      lesson.style.opacity = k >= 3 ? ap(t3, 10.0, 0.6) : 0;
      lesson.style.transform = 'translate(-50%,-50%)';
    });
    return sc;
  },
};
