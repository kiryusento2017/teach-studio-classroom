// 片子：地震仪。上半是地面的剖面，震源在左，一列波往右传（竖直位移放大画）；下半两张图：
// 第 0 句：只盯一台地震仪（站 B），左下画它的振动图（横轴是时间）；
// 第 1 句：某一瞬间「咔嚓」拍下整片地面，右下是波形图（横轴是位置）；
// 第 2 句：三台地震仪的振动图叠在一起，到达时刻一台比一台晚 → 波往右传，速度 = 距离 / 时间差；
// 第 3 句：两张图并排，形状几乎一样，横轴一个是 t、一个是 x。
import { el, h, svgText, arrow, v } from '../../../player/lib.js';
import { stage, filmScene, ap, seg, smooth, show, showDiv, K, PI, linGrad } from './kit.js';

export default {
  async build(root, ctx) {
    const { svg, defs } = stage(root);
    const ink = K.ink, red = K.accent, blue = K.blue;
    const GY = 360, X0 = 120, X1 = 1840, V = 300, TP = 1.2, AMP = 44;       // 地面高度、震源、波速（像素/秒）、周期、振幅
    const ST = [{ x: 600, n: 'A' }, { x: 960, n: 'B' }, { x: 1380, n: 'C' }];
    let T0 = 0;                                                              // 波从震源出发的时刻
    const y = (x, t) => { const tt = t - T0 - (x - X0) / V; return tt > 0 ? AMP * Math.sin(2 * PI * tt / TP) * Math.min(1, tt / 0.6) : 0; };

    // 地层
    el('rect', { x: 0, y: GY, width: 1920, height: 170, fill: linGrad(defs, [['0%', '#D9C2B2'], ['100%', '#F3E8DF', 0]]) }, svg);
    const surf = el('path', { fill: 'none', stroke: '#8C6A58', 'stroke-width': 5, 'stroke-linejoin': 'round' }, svg);
    const soil = el('path', { fill: '#E6D3C5' }, svg);
    // 震源
    const epi = el('g', {}, svg);
    el('circle', { cx: X0, cy: GY + 80, r: 14, fill: red }, epi);
    svgText(epi, X0 + 28, GY + 90, '震源', { 'text-anchor': 'start', 'font-size': 26, fill: red, 'font-weight': 700 });
    const ring = el('circle', { cx: X0, cy: GY + 80, fill: 'none', stroke: red, 'stroke-width': 3 }, epi);
    // 地震仪（小房子 + 摆）
    const stG = ST.map(s => {
      const g = el('g', {}, svg);
      el('rect', { x: -28, y: -56, width: 56, height: 46, rx: 6, fill: '#fff', stroke: ink, 'stroke-width': 3 }, g);
      el('path', { d: 'M-34,-56 L0,-82 L34,-56 Z', fill: '#F2E4DA', stroke: ink, 'stroke-width': 3 }, g);
      const lab = svgText(g, 0, -92, '地震仪 ' + s.n, { 'text-anchor': 'middle', 'font-size': 24, fill: ink, 'font-weight': 700 });
      return { g, lab };
    });
    const flash = el('rect', { x: 0, y: 0, width: 1920, height: 520, fill: '#fff', opacity: 0 }, svg);
    const prop = el('g', { opacity: 0 }, svg);
    arrow(prop, 700, 140, 1200, 140, red, 5, 20);
    svgText(prop, 950, 120, '波往右传', { 'text-anchor': 'middle', 'font-size': 28, fill: red, 'font-weight': 700 });

    // 下半：振动图（左）、波形图（右）
    const PY = 560, PH = 250, LX = 120, LW = 780, RX = 1020, RW = 780, CY = PY + PH / 2 + 10;
    const panel = (x, title, sub) => {
      const g = el('g', { opacity: 0 }, svg);
      el('rect', { x: x - 30, y: PY - 50, width: 840, height: PH + 70, rx: 20, fill: '#fff', stroke: K.tint, 'stroke-width': 2 }, g);
      svgText(g, x, PY - 14, title, { 'font-size': 30, 'font-weight': 700, fill: ink });
      svgText(g, x + 160, PY - 14, sub, { 'font-size': 24, fill: K.ink2 });
      return g;
    };
    const pV = panel(LX, '振动图', '一个点 · 所有时刻'), pW = panel(RX, '波形图', '所有点 · 同一时刻');
    arrow(pV, LX, CY, LX + LW + 10, CY, ink, 2.6, 14); arrow(pV, LX, PY + PH + 6, LX, PY + 20, ink, 2.6, 14);
    const axT = svgText(pV, LX + LW + 16, CY + 10, v('t'), { 'font-size': 32, fill: ink });
    svgText(pV, LX + 12, PY + 30, v('y'), { 'font-size': 28, fill: ink });
    arrow(pW, RX, CY, RX + RW + 10, CY, ink, 2.6, 14); arrow(pW, RX, PY + PH + 6, RX, PY + 20, ink, 2.6, 14);
    const axX = svgText(pW, RX + RW + 16, CY + 10, v('x'), { 'font-size': 32, fill: ink });
    svgText(pW, RX + 12, PY + 30, v('y'), { 'font-size': 28, fill: ink });
    const SCL = 1.6, TPX = 95;                                              // 振动图纵向放大、每秒像素
    const vTr = ST.map((s, i) => el('path', { fill: 'none', stroke: [K.gold, red, blue][i], 'stroke-width': i === 1 ? 5 : 4 }, pV));
    const arr = ST.map((s, i) => { const g = el('g', { opacity: 0 }, pV); return g; });
    const wTr = el('path', { fill: 'none', stroke: red, 'stroke-width': 5 }, pW);
    const wDots = ST.map(() => el('circle', { r: 9, fill: '#fff', stroke: ink, 'stroke-width': 3, opacity: 0 }, pW));
    const same = h('div', { class: 'f-same' }, root, '长得几乎一样 —— 横轴一个是 <b>时间</b>，一个是 <b>位置</b>');
    const lagT = h('div', { class: 'f-chip', style: 'left:1260px;top:112px' }, root, '到达时刻：A 早，C 晚 → <b>v = Δx / Δt</b>');

    let tSnap = null;
    const sc = filmScene(root, ctx, (t, k, lt) => {
      T0 = sc.beats[0] + 0.6;
      // 地面
      let d = '', ds = '';
      for (let x = 0; x <= 1920; x += 8) { const yy = GY - y(Math.max(X0, x), t); d += (x ? 'L' : 'M') + x + ',' + yy.toFixed(1); }
      ds = d + ` L1920,${GY + 40} L0,${GY + 40} Z`;
      surf.setAttribute('d', d); soil.setAttribute('d', ds); soil.setAttribute('opacity', 0.0);
      const rr = ((t - T0) % TP) / TP;
      ring.setAttribute('r', t > T0 ? 20 + rr * 80 : 0); ring.setAttribute('opacity', t > T0 ? 1 - rr : 0);
      // 地震仪：跟着脚下地面上下动；第 0 句只亮 B，第 2 句三台都亮
      ST.forEach((s, i) => {
        const on = i === 1 ? ap(t - sc.beats[0], 0.2, 0.5) : k >= 2 ? ap(t - sc.beats[2], 0.2 + i * 0.2, 0.5) : 0;
        stG[i].g.setAttribute('transform', `translate(${s.x},${GY - y(s.x, t)}) scale(1.3)`);
        stG[i].g.setAttribute('opacity', on);
      });
      // 振动图：从波出发时刻起画；第 0、1 句只画 B，第 2 句起三条
      show(pV, ap(t - sc.beats[0], 1.2, 0.6), 16);
      ST.forEach((s, i) => {
        const vis = i === 1 ? 1 : k >= 2 ? ap(t - sc.beats[2], 0.4 + i * 0.2, 0.5) : 0;
        // 第 2 句起三条分开摆（A 上、B 中、C 下），振幅收一点，到达时刻看得清
        const spread = k >= 2 ? ap(t - sc.beats[2], 0.2, 0.6) : 0, off = (i - 1) * 74 * spread, sc2 = SCL * (1 - 0.45 * spread);
        const span = Math.min(t - T0, (LW - 10) / TPX);
        let dd = '';
        if (span > 0) for (let q = 0, n = 240; q <= n; q++) { const tt = span * q / n; dd += (q ? 'L' : 'M') + (LX + tt * TPX).toFixed(1) + ',' + (CY + off - sc2 * y(s.x, T0 + tt)).toFixed(1); }
        vTr[i].setAttribute('d', dd); vTr[i].setAttribute('opacity', vis * (k >= 2 && i === 1 ? 1 : k >= 2 ? 0.9 : 1));
        // 到达时刻的小竖线
        arr[i].replaceChildren();
        const ta = (s.x - X0) / V, xa = LX + ta * TPX;
        if (k >= 2) { el('line', { x1: xa, y1: CY + off - 40, x2: xa, y2: CY + off + 40, stroke: [K.gold, red, blue][i], 'stroke-width': 2, 'stroke-dasharray': '4 5' }, arr[i]);
          svgText(arr[i], xa - 16, CY + off + 8, s.n, { 'text-anchor': 'middle', 'font-size': 24, fill: [K.gold, red, blue][i], 'font-weight': 700 }); }
        arr[i].setAttribute('opacity', vis);
      });
      // 波形图：第 1 句里拍一张（之后保持这一刻）
      if (k < 1) tSnap = null; else if (tSnap === null) tSnap = sc.beats[1] + 2.2;
      const snapOn = k >= 1 && t >= (tSnap ?? 1e9);
      flash.setAttribute('opacity', k >= 1 ? 0.75 * Math.max(0, 1 - Math.abs(t - tSnap) / 0.25) : 0);
      show(pW, snapOn ? ap(t - tSnap, 0, 0.6) : 0, 16);
      if (snapOn) {
        let dw = '';
        for (let x = X0; x <= X1; x += 6) dw += (x === X0 ? 'M' : 'L') + (RX + (x - X0) / (X1 - X0) * RW).toFixed(1) + ',' + (CY - SCL * y(x, tSnap)).toFixed(1);
        wTr.setAttribute('d', dw);
        ST.forEach((s, i) => { wDots[i].setAttribute('cx', RX + (s.x - X0) / (X1 - X0) * RW); wDots[i].setAttribute('cy', CY - SCL * y(s.x, tSnap)); wDots[i].setAttribute('opacity', i === 1 || k >= 2 ? 1 : 0); });
      }
      show(prop, k >= 2 ? ap(lt, 0.5, 0.5) : 0, 0);
      showDiv(lagT, k === 2 ? ap(lt, 2.6, 0.5) : 0);
      // 第 3 句：两个横轴标签放大闪一下
      const pulse = k >= 3 ? 1 + 0.5 * Math.max(0, Math.sin(Math.min(PI, (lt - 0.6) * 2))) : 1;
      for (const a of [axT, axX]) { a.setAttribute('font-size', 32 * pulse); a.setAttribute('fill', k >= 3 ? red : ink); }
      showDiv(same, k >= 3 ? ap(lt, 1.4, 0.6) : 0, 12);
    });
    return sc;
  },
};
