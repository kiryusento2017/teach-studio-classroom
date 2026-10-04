// 题图「从线稿长出立体」的画法工具。每个部件都有一个形态参数 m：
//   m = 0：和书上的线稿重合（细黑边、平涂、折线弹簧）；m = 1：立体（高光暗部、投影、螺旋弹簧、金属杆、发光曲线）。
// 坐标一律是原图像素，线宽、字号按缩放比换算成屏幕上的固定粗细。
import { el } from '../../../player/lib.js';
let uid = 0;
const ease = x => (x = Math.max(0, Math.min(1, x)), x * x * (3 - 2 * x));
export const stage = (m, a, b) => ease((m - a) / (b - a));           // 分段：m 在 [a,b] 内从 0 到 1

export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = c => Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k);
  return '#' + [f(r), f(g), f(b)].map(c => c.toString(16).padStart(2, '0')).join('');
}
export const tex = s => window.katex.renderToString(s, { throwOnError: false });

export function kit(svg, scale, K, rail = null) {
  const px = n => n / scale;
  const defs = el('defs', {}, svg);
  const nid = p => `${p}${++uid}`;
  const shadowF = nid('sh');
  const fsh = el('filter', { id: shadowF, x: '-60%', y: '-60%', width: '220%', height: '220%' }, defs);
  el('feGaussianBlur', { in: 'SourceAlpha', stdDeviation: px(7) }, fsh);
  const glowF = nid('gl');
  const fgl = el('filter', { id: glowF, x: '-30%', y: '-30%', width: '160%', height: '160%' }, defs);
  el('feGaussianBlur', { stdDeviation: px(4), result: 'b' }, fgl);
  const mg = el('feMerge', {}, fgl); el('feMergeNode', { in: 'b' }, mg); el('feMergeNode', { in: 'SourceGraphic' }, mg);
  const metal = nid('mt');
  const gm = el('linearGradient', { id: metal, x1: 0, y1: 0, x2: 1, y2: 1 }, defs);
  [['0%', '#5c5c63'], ['40%', '#d9d9df'], ['65%', '#8d8d95'], ['100%', '#46464c']].forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, gm));
  const sg = {};
  const sphereGrad = c => sg[c] ??= (() => {
    const g = el('radialGradient', { id: nid('sp'), cx: '34%', cy: '30%', r: '78%' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#fff' }, g);
    el('stop', { offset: '24%', 'stop-color': c }, g);
    el('stop', { offset: '100%', 'stop-color': shade(c, -0.5) }, g);
    return `url(#${g.id})`;
  })();
  const ink = '#151515';

  return {
    px,
    // 小球：线稿（黑边 + 平涂）→ 立体（高光、暗部、浮起、投影）
    ball(parent, { r, fill, stroke = 5, ground = null }) {
      const g = el('g', {}, parent);
      const sh = el('ellipse', { fill: '#5E1B22', opacity: 0, filter: `url(#${shadowF})` }, g);
      const flat = el('circle', { r, fill }, g);
      const vol = el('circle', { r, fill: sphereGrad(fill), opacity: 0 }, g);
      const edge = el('circle', { r, fill: 'none', stroke: ink, 'stroke-width': stroke }, g);
      return { g, set(x, y, m) {
        const a = stage(m, 0.1, 0.8), lift = stage(m, 0.4, 1);
        const yy = y - lift * px(5);
        for (const c of [flat, vol, edge]) { c.setAttribute('cx', x); c.setAttribute('cy', yy); }
        vol.setAttribute('opacity', a);
        edge.setAttribute('stroke-width', stroke * (1 - 0.65 * a)); edge.setAttribute('opacity', 1 - 0.55 * a);
        sh.setAttribute('cx', x + px(6) * lift); sh.setAttribute('cy', (ground ?? y + r * 0.9) + px(4));
        sh.setAttribute('rx', r * 0.95); sh.setAttribute('ry', r * 0.32); sh.setAttribute('opacity', 0.32 * lift);
      } };
    },
    // 弹簧：书上的折线 → 立体螺旋（折角变圆，长出前后两层）
    spring(parent, { n = 10, amp = 30, stroke = 5 }) {
      const g = el('g', {}, parent);
      const back = el('path', { fill: 'none', stroke: '#77777e', 'stroke-linecap': 'round', opacity: 0 }, g);
      const front = el('path', { fill: 'none', stroke: ink, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
      const shine = el('path', { fill: 'none', stroke: `url(#${metal})`, 'stroke-linecap': 'round', opacity: 0 }, g);
      return { g, set(x0, y0, x1, y1, m, lead0 = 0.08, lead1 = 0.08) {
        const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy, ny = ux;
        const a = L * lead0, b = L * (1 - lead1), body = b - a, round = stage(m, 0, 0.6), depth = stage(m, 0.3, 1);
        const N = n * 16, P = s => [x0 + ux * s, y0 + uy * s];
        let F = `M${x0},${y0} L${P(a).join(',')}`, B = '', S = '';
        for (let i = 0; i <= N; i++) {
          const ph = i / N * n, s = a + body * i / N;
          const zig = 1 - 2 * Math.abs((ph % 1) * 2 - 1);                 // 折线：三角波
          const sine = Math.sin(ph * 2 * Math.PI - Math.PI / 2) * -1;      // 螺旋侧视：正弦
          const w = (zig * (1 - round) + sine * round) * amp;
          const c = Math.cos(ph * 2 * Math.PI);                            // 前后：cos>0 为前半圈
          const pt = `${(P(s)[0] + nx * w).toFixed(1)},${(P(s)[1] + ny * w + depth * c * amp * 0.18).toFixed(1)}`;
          F += ` L${pt}`;
          if (c < 0) B += (B.endsWith('#') || !B ? ' M' : ' L') + pt; else B += '#';
          if (c > 0.2) S += (S.endsWith('#') || !S ? ' M' : ' L') + pt; else S += '#';
        }
        F += ` L${P(b).join(',')} L${x1},${y1}`;
        front.setAttribute('d', F); front.setAttribute('stroke-width', stroke * (1 - 0.3 * depth));
        back.setAttribute('d', B.replace(/#+/g, ' ')); back.setAttribute('stroke-width', stroke * 1.1); back.setAttribute('opacity', 0.9 * depth);
        shine.setAttribute('d', S.replace(/#+/g, ' ')); shine.setAttribute('stroke-width', stroke * 1.2); shine.setAttribute('opacity', depth);
      } };
    },
    // 细线 → 金属杆
    rod(parent, stroke = 5) {
      const g = el('g', {}, parent);
      const flat = el('line', { stroke: ink, 'stroke-width': stroke, 'stroke-linecap': 'round' }, g);
      const vol = el('line', { stroke: `url(#${metal})`, 'stroke-width': stroke * 1.6, 'stroke-linecap': 'round', opacity: 0 }, g);
      return { g, set(x1, y1, x2, y2, m) {
        for (const l of [flat, vol]) { l.setAttribute('x1', x1); l.setAttribute('y1', y1); l.setAttribute('x2', x2); l.setAttribute('y2', y2); }
        vol.setAttribute('opacity', stage(m, 0.2, 0.9));
      } };
    },
    // 黑边矩形 → 挤出顶面和侧面的立体块
    block(parent, { w, h, fill, stroke = 3 }) {
      const g = el('g', {}, parent);
      const side = el('path', { fill: shade(fill, -0.3), stroke: ink, 'stroke-width': stroke, opacity: 0 }, g);
      const top = el('path', { fill: shade(fill, 0.35), stroke: ink, 'stroke-width': stroke, opacity: 0 }, g);
      const face = el('rect', { width: w, height: h, fill, stroke: ink, 'stroke-width': stroke }, g);
      return { g, set(x, y, m) {
        const d = stage(m, 0.2, 1) * Math.min(w, h) * 0.32;
        face.setAttribute('x', x); face.setAttribute('y', y);
        top.setAttribute('d', `M${x},${y} L${x + d},${y - d} L${x + w + d},${y - d} L${x + w},${y} Z`);
        side.setAttribute('d', `M${x + w},${y} L${x + w + d},${y - d} L${x + w + d},${y + h - d} L${x + w},${y + h} Z`);
        top.setAttribute('opacity', d > 0.5 ? 1 : 0); side.setAttribute('opacity', d > 0.5 ? 1 : 0);
      } };
    },
    // 书上的细曲线 → 发光的粗曲线；之后再加描点
    curve(parent, { color, stroke }) {
      const g = el('g', {}, parent);
      const line = el('path', { fill: 'none', stroke: color, 'stroke-width': stroke, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
      const glow = el('path', { fill: 'none', stroke: color, 'stroke-width': stroke, opacity: 0, filter: `url(#${glowF})`, 'stroke-linecap': 'round' }, g);
      const dot = el('circle', { r: 0, fill: color, stroke: '#fff', 'stroke-width': px(3) }, g);
      return { g, set(d, m, dotXY = null, dDone = null) {
        line.setAttribute('d', d);
        const a = stage(m, 0.1, 0.9);
        line.setAttribute('stroke-width', stroke + a * (px(6) - stroke)); line.setAttribute('opacity', dotXY ? 0.35 + 0.65 * (1 - a) : 1);
        glow.setAttribute('d', dDone ?? d); glow.setAttribute('stroke-width', px(6)); glow.setAttribute('opacity', a);
        if (dotXY) { dot.setAttribute('cx', dotXY[0]); dot.setAttribute('cy', dotXY[1]); dot.setAttribute('r', px(13) * a); }
      } };
    },
    // 公式卡片：锚在一点，引线连过去，内容用 KaTeX。
    // 有卡片栏（rail）时：每张卡建出来就领一个固定格子（宽图在图下方横排，方图在图右侧竖排），永远不压图、不互相叠；
    // 引线从特殊点连到卡片边框上最近的点。没有卡片栏时按调用方给的 (cx, cy) 摆。
    card(parent, color = K.accent, cw = 560, fs = 29) {
      const g = el('g', { opacity: 0, class: 'fcg' }, parent);
      const ln = el('path', { fill: 'none', stroke: color, 'stroke-width': px(2.2), 'stroke-dasharray': `${px(6)} ${px(5)}` }, g);
      const pin = el('circle', { r: px(7), fill: color, stroke: '#fff', 'stroke-width': px(2.5) }, g);
      const slot = rail ? rail.take() : -1;
      // 有卡片栏时不拉长引线（会横穿整张图），改成编号对照：特殊点上一个带号圆标，卡片上同号
      const tag = slot >= 0 ? el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: '#fff', 'font-size': px(19),
        'font-weight': 700, 'font-family': '-apple-system,PingFang SC,sans-serif' }, g) : null;
      if (tag) { tag.textContent = slot + 1; pin.setAttribute('r', px(15)); }
      const fo = el('foreignObject', { width: px(cw), height: px(320) }, g);
      const div = document.createElement('div');
      div.className = 'fcard';
      div.style.cssText = `font-size:${px(fs)}px;border-left:${px(5)}px solid ${color};padding:${px(8)}px ${px(14)}px ${px(9)}px;border-radius:${px(10)}px;`;
      fo.appendChild(div);
      let html = '', vis = -1;
      return { g, set(on, ax, ay, cx, cy, h) {
        if (h !== html) {
          div.innerHTML = (tag && ax !== null ? `<i class="fnum" style="background:${color}">${slot + 1}</i>` : '') + h; html = h;
        }
        if (+on !== vis) { g.style.transition = 'opacity .3s'; g.setAttribute('opacity', on ? 1 : 0); vis = +on; }
        if (slot >= 0) { const r = rail.at(slot); cx = r.x; cy = r.y; fo.setAttribute('width', r.w); fo.setAttribute('height', r.h); }
        fo.setAttribute('x', cx); fo.setAttribute('y', cy);
        ln.style.display = pin.style.display = ax === null ? 'none' : '';
        if (tag) tag.style.display = ax === null ? 'none' : '';
        if (ax === null) return;
        // foreignObject 里 1 个 CSS 像素就是 1 个原图像素，卡片实际宽高直接读
        const w = div.offsetWidth || px(cw), hh = div.offsetHeight || px(150);
        const ex = Math.max(cx, Math.min(ax, cx + w)), ey = Math.max(cy, Math.min(ay, cy + hh));
        ln.style.display = tag || (ex === ax && ey === ay) ? 'none' : '';
        if (tag) { tag.setAttribute('x', ax); tag.setAttribute('y', ay); }
        ln.setAttribute('d', `M${ax},${ay} L${ex},${ey}`);
        pin.setAttribute('cx', ax); pin.setAttribute('cy', ay);
      } };
    },
  };
}
