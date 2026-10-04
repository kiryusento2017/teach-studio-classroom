// 两张图的辨析：上面一根绳，一列波向右传（波形图，横轴是位置）；选中绳上一点 P，下面记它的振动图（横轴是时间）。
// 步 0 绳动、P 下面的记录开始画；步 1 两张图各自标出「横轴是什么、画的是谁」；
// 步 2 带动法：时间停住，P 左边的邻居（离波源更近）现在的位置，就是 P 下一刻要去的位置；
// 步 3 λ 从波形图量，T 从振动图读，v = λ/T。右边一张对照表随步骤点亮。
import { el, h, svgText, arrow, v } from '../../../player/lib.js';
import { ap, show, showDiv, stepper, K, PI, sphere } from './kit.js';

export default {
  async build(root) {
    const svg = el('svg', { viewBox: '0 0 1180 780', width: 1180, height: 780, class: 'kw-svg' }, null);
    root.appendChild(svg);
    const defs = el('defs', {}, svg);
    const ink = K.ink, red = K.accent, blue = K.blue;
    const RX0 = 90, RX1 = 1090, RY = 230, AMP = 70, LAM = 400, TP = 2.4, PX = 610;   // 绳、振幅、波长（像素）、周期、P 的位置
    const yw = (x, t) => AMP * Math.sin(2 * PI * (t / TP - (x - RX0) / LAM));        // 向右传：y = A sin 2π(t/T − x/λ)

    // 波形图（绳）
    const top = el('g', {}, svg);
    arrow(top, RX0 - 20, RY, RX1 + 40, RY, K.ink3, 2, 12);
    const axX = svgText(top, RX1 + 46, RY + 9, v('x'), { 'font-size': 30, fill: ink });
    svgText(top, RX0 - 20, RY + AMP + 56, '一根绳 · 波向右传 →', { 'font-size': 26, fill: K.ink2 });
    const rope = el('path', { fill: 'none', stroke: red, 'stroke-width': 7, 'stroke-linecap': 'round' }, top);
    const ghost = el('path', { fill: 'none', stroke: red, 'stroke-width': 3, 'stroke-dasharray': '8 8', opacity: 0 }, top);
    const beads = Array.from({ length: 21 }, (_, i) => el('circle', { r: 6, fill: '#fff', stroke: red, 'stroke-width': 3 }, top));
    const nb = el('circle', { r: 12, fill: K.gold, stroke: '#fff', 'stroke-width': 3, opacity: 0 }, top);
    const P = el('circle', { r: 16, fill: sphere(defs, blue, '#123b8f'), stroke: '#fff', 'stroke-width': 3 }, top);
    const pLab = svgText(top, PX + 22, 0, v('P'), { 'font-size': 32, fill: blue, 'font-weight': 700 });
    const drop = el('line', { x1: PX, x2: PX, stroke: blue, 'stroke-width': 2, 'stroke-dasharray': '4 6' }, svg);
    const dirG = el('g', {}, svg), lamG = el('g', { opacity: 0 }, svg);

    // 振动图（P 的记录）
    const BY = 600, BX0 = 90, BX1 = 1090, TPX = 140;
    const bot = el('g', {}, svg);
    arrow(bot, BX0 - 20, BY, BX1 + 40, BY, ink, 2.6, 14); arrow(bot, BX0, BY + AMP + 40, BX0, BY - AMP - 60, ink, 2.6, 14);
    const axT = svgText(bot, BX1 + 46, BY + 9, v('t'), { 'font-size': 30, fill: ink });
    svgText(bot, BX0 + 12, BY - AMP - 50, v('y'), { 'font-size': 28, fill: ink });
    const rec = el('path', { fill: 'none', stroke: blue, 'stroke-width': 6 }, bot);
    const pen = el('circle', { r: 10, fill: blue }, bot);
    const tG = el('g', { opacity: 0 }, svg);
    const labTop = h('div', { class: 'kw-lab', style: 'left:1270px;top:220px' }, root, '<b>波形图</b>横轴：位置 <i>x</i><br>同一时刻，所有点');
    const labBot = h('div', { class: 'kw-lab', style: 'left:1270px;top:600px' }, root, '<b>振动图</b>横轴：时间 <i>t</i><br>一个点 P，所有时刻');
    const rule = h('div', { class: 'kw-rule' }, root, '带动法：波往右传，P 去学<b>左边邻居</b>现在的样子');
    const vEq = h('div', { class: 'kw-eq' }, root, window.katex.renderToString('v=\\dfrac{\\lambda}{T}', { throwOnError: false }) + '<small>λ 从波形图量 · T 从振动图读</small>');

    let tf = null, t0 = 0;
    return stepper((j, ts, t) => {
      // 步 2、3 时间停住（带动法要看「此刻」）；其余时间照常走
      if (j < 2) tf = null; else if (tf === null) tf = Math.max(t - ts, 6.4);   // 截图直跳到这一步时也停在有一段记录的时刻
      const now = j >= 2 ? tf : t;
      let d = '';
      for (let x = RX0; x <= RX1; x += 5) d += (x === RX0 ? 'M' : 'L') + x + ',' + (RY - yw(x, now)).toFixed(1);
      rope.setAttribute('d', d);
      beads.forEach((b, i) => { const x = RX0 + i * 50; b.setAttribute('cx', x); b.setAttribute('cy', RY - yw(x, now)); });
      const py = RY - yw(PX, now);
      P.setAttribute('cx', PX); P.setAttribute('cy', py); pLab.setAttribute('y', py - 22);
      drop.setAttribute('y1', py + 18); drop.setAttribute('y2', BY - AMP - 70);
      // 振动图：记录从 0 到 now
      const span = Math.min(now, (BX1 - BX0 - 20) / TPX), tA = now - span;
      let dr = '';
      for (let q = 0, n = 200; q <= n; q++) { const tt = tA + span * q / n; dr += (q ? 'L' : 'M') + (BX0 + (tt - tA) * TPX).toFixed(1) + ',' + (BY - yw(PX, tt)).toFixed(1); }
      rec.setAttribute('d', dr); pen.setAttribute('cx', BX0 + span * TPX); pen.setAttribute('cy', BY - yw(PX, now));
      // 步 1：标签
      showDiv(labTop, j >= 1 ? (j === 1 ? ap(ts, 0.3, 0.5) : 1) : 0); showDiv(labBot, j >= 1 ? (j === 1 ? ap(ts, 2.2, 0.5) : 1) : 0);
      for (const [a, on] of [[axX, j === 1 && ts > 0.3], [axT, j === 1 && ts > 2.2]]) { a.setAttribute('fill', on ? red : ink); a.setAttribute('font-size', on ? 40 : 30); }
      // 步 2：带动法
      const s2 = j === 2 ? ap(ts, 0.3, 0.5) : 0;
      const xn = PX - 50, yn = RY - yw(xn, now);
      nb.setAttribute('cx', xn); nb.setAttribute('cy', yn); nb.setAttribute('opacity', s2);
      let dg = '';
      for (let x = RX0; x <= RX1; x += 5) dg += (x === RX0 ? 'M' : 'L') + x + ',' + (RY - yw(x, now + 0.25)).toFixed(1);
      ghost.setAttribute('d', dg); ghost.setAttribute('opacity', s2 * (ts > 1.5 ? 0.8 : 0));
      dirG.replaceChildren();
      if (s2 > 0.01) {
        const up = yw(xn, now) > yw(PX, now);                         // 邻居比 P 高 → P 往上
        arrow(dirG, PX + 46, py, PX + 46, py + (up ? -80 : 80), blue, 6, 20);
        el('path', { d: `M${xn},${yn - 20} Q${(xn + PX) / 2},${Math.min(yn, py) - 60} ${PX - 6},${py - 20}`, fill: 'none', stroke: K.gold, 'stroke-width': 3, 'stroke-dasharray': '5 6' }, dirG);
        dirG.setAttribute('opacity', s2);
      }
      showDiv(rule, s2, 12);
      // 步 3：λ 与 T
      const s3 = j === 3 ? ap(ts, 0.2, 0.5) : 0;
      lamG.replaceChildren(); tG.replaceChildren();
      if (s3 > 0) {
        // 找绳上两个相邻波峰
        const ph = now / TP;                                          // 波峰：t/T − (x−x0)/λ = 1/4 + n
        const xs = []; for (let n = -10; n < 10; n++) { const x = RX0 + LAM * (ph - 0.25 - n); if (x > RX0 + 20 && x < RX1 - 20) xs.push(x); }
        xs.sort((a, b) => a - b);
        if (xs.length >= 2) { const [a, b] = xs; const yy = RY - AMP - 30;
          arrow(lamG, a, yy, b, yy, K.green, 4, 14); arrow(lamG, b, yy, a, yy, K.green, 4, 14);
          svgText(lamG, (a + b) / 2, yy - 14, 'λ', { 'text-anchor': 'middle', 'font-size': 38, fill: K.green, 'font-weight': 700, 'font-style': 'italic' }); }
        // 振动图上两个相邻波峰
        const peaks = []; for (let n = 0; n < 20; n++) { const tt = TP * (0.25 + (PX - RX0) / LAM + n); if (tt > tA && tt < now) peaks.push(BX0 + (tt - tA) * TPX); }
        if (peaks.length >= 2) { const [a, b] = peaks.slice(-2); const yy = BY - AMP - 26;
          arrow(tG, a, yy, b, yy, K.gold, 4, 14); arrow(tG, b, yy, a, yy, K.gold, 4, 14);
          svgText(tG, (a + b) / 2, yy - 14, 'T', { 'text-anchor': 'middle', 'font-size': 38, fill: K.gold, 'font-weight': 700, 'font-style': 'italic' }); }
      }
      lamG.setAttribute('opacity', s3); tG.setAttribute('opacity', j === 3 ? ap(ts, 1.2, 0.5) : 0);
      showDiv(vEq, j === 3 ? ap(ts, 2.4, 0.5) : 0, 12);
      void t0;
    });
  },
};
