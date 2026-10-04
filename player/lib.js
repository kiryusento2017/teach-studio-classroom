// 课件共用小工具：弹簧、缓动、SVG、坐标图。学科无关。
export const clamp01 = x => Math.max(0, Math.min(1, x));
export const lerp = (a, b, p) => a + (b - a) * p;
export const easeOut = x => 1 - Math.pow(1 - clamp01(x), 3);
export const easeInOut = x => { x = clamp01(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };

// 苹果式弹簧：阻尼比 + 响应时间（秒）；t 为开始后的秒数，返回 0→1
export function spring(t, response = 0.4, damping = 1) {
  if (t <= 0) return 0;
  const w = 2 * Math.PI / response;
  if (damping >= 1) return 1 - (1 + w * t) * Math.exp(-w * t);
  const wd = w * Math.sqrt(1 - damping * damping);
  return 1 - Math.exp(-damping * w * t) * (Math.cos(wd * t) + damping * w / wd * Math.sin(wd * t));
}

export const NS = 'http://www.w3.org/2000/svg';
export function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
}
export function h(tag, attrs = {}, parent, html) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (html !== undefined) e.innerHTML = html;
  if (parent) parent.appendChild(e);
  return e;
}
export function svgText(parent, x, y, s, attrs = {}) {
  const t = el('text', { x, y, ...attrs }, parent);
  t.innerHTML = s;
  return t;
}
// 斜体变量 + 下标，用在 SVG 文字里：v('x', '1')
export const v = (s, sub) => `<tspan font-style="italic" font-family="Times New Roman,STIX Two Text,serif">${s}</tspan>`
  + (sub ? `<tspan font-size="0.62em" dy="0.3em">${sub}</tspan><tspan dy="-0.3em"> </tspan>` : '');

// 箭头：从 (x1,y1) 到 (x2,y2)，长度太短时不画
export function arrow(parent, x1, y1, x2, y2, color, w = 5, head = 16) {
  const g = el('g', {}, parent);
  const L = Math.hypot(x2 - x1, y2 - y1);
  if (L < 4) return g;
  const ux = (x2 - x1) / L, uy = (y2 - y1) / L, hl = Math.min(head, L * 0.6);
  el('line', { x1, y1, x2: x2 - ux * hl * 0.8, y2: y2 - uy * hl * 0.8, stroke: color, 'stroke-width': w, 'stroke-linecap': 'round' }, g);
  el('path', { d: `M${x2},${y2} L${x2 - ux * hl - uy * hl * 0.55},${y2 - uy * hl + ux * hl * 0.55} L${x2 - ux * hl + uy * hl * 0.55},${y2 - uy * hl - ux * hl * 0.55}Z`, fill: color }, g);
  return g;
}

// 弹簧之字线
export function zig(x0, y0, x1, y1, n = 12, amp = 16) {
  const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, px = -uy, py = ux;
  const lead = Math.min(18, L * 0.12);
  let d = `M${x0},${y0} L${x0 + ux * lead},${y0 + uy * lead}`;
  const body = L - 2 * lead;
  for (let i = 0; i < n; i++) {
    const s = lead + (i + 0.5) * body / n, a = (i % 2 ? 1 : -1) * amp;
    d += ` L${x0 + ux * s + px * a},${y0 + uy * s + py * a}`;
  }
  return d + ` L${x1 - ux * lead},${y1 - uy * lead} L${x1},${y1}`;
}

// 坐标图：在 SVG 里画坐标轴，返回 {X(u), Y(v), g}，数据坐标 → 像素
export function plot(parent, { x, y, w, h, xr, yr, xl = '', yl = '', xt = [], yt = [], color = '#2E1519', grid = false, font = 26 }) {
  const g = el('g', {}, parent);
  const X = u => x + (u - xr[0]) / (xr[1] - xr[0]) * w;
  const Y = v => y + h - (v - yr[0]) / (yr[1] - yr[0]) * h;
  const y0 = Y(Math.max(yr[0], Math.min(yr[1], 0))), x0 = X(Math.max(xr[0], Math.min(xr[1], 0)));
  if (grid) for (const v of yt) if (v !== 0) el('line', { x1: x, y1: Y(v), x2: x + w, y2: Y(v), stroke: '#EFC0B8', 'stroke-width': 1.5, 'stroke-dasharray': '6 6' }, g);
  arrow(g, x - 6, y0, x + w + 30, y0, color, 2.6, 14);
  arrow(g, x0, y + h + 10, x0, y - 26, color, 2.6, 14);
  svgText(g, x + w + 36, y0 + 9, xl, { 'font-size': font, fill: color });
  svgText(g, x0 + 12, y - 22, yl, { 'font-size': font, fill: color });
  for (const u of xt) { el('line', { x1: X(u), y1: y0, x2: X(u), y2: y0 - 8, stroke: color, 'stroke-width': 2 }, g);
    svgText(g, X(u), y0 + font + 6, String(u), { 'font-size': font * 0.9, fill: color, 'text-anchor': 'middle', 'font-family': 'Times New Roman,serif' }); }
  for (const v of yt) { if (v === 0) continue; el('line', { x1: x0, y1: Y(v), x2: x0 + 8, y2: Y(v), stroke: color, 'stroke-width': 2 }, g);
    svgText(g, x0 - 12, Y(v) + 9, String(v), { 'font-size': font * 0.9, fill: color, 'text-anchor': 'end', 'font-family': 'Times New Roman,serif' }); }
  return { X, Y, g };
}
// 函数曲线的 path：f(u) 在 [a,b] 上
export function curve(P, f, a, b, n = 240) {
  let d = '';
  for (let i = 0; i <= n; i++) { const u = a + (b - a) * i / n; d += (i ? 'L' : 'M') + P.X(u).toFixed(1) + ',' + P.Y(f(u)).toFixed(1); }
  return d;
}
