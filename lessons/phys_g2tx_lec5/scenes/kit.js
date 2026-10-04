// 第五讲非题目画面共用：整屏 SVG、出场弹簧、片子时间轴、知识点页版式
import { el, h, spring, clamp01 } from '../../../player/lib.js';
import { film } from '../../../player/film.js';
import { kp, K, tex } from './common.js';
export { K, tex };

export const W = 1920, H = 1080;
export const PI = Math.PI;

// 整屏 SVG（1920×1080 坐标），叠在场景 div 里
export function stage(root, cls = '') {
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'stage-svg ' + cls }, null);
  root.appendChild(svg);
  const defs = el('defs', {}, svg);
  return { svg, defs };
}

// 出场：t0 之后按苹果式弹簧从 0 到 1（临界阻尼，不过冲）；bounce=true 时带一点回弹
export const ap = (t, t0, resp = 0.5, bounce = false) => t < t0 ? 0 : spring(t - t0, resp, bounce ? 0.72 : 1);
// 一段时间里线性推进 0→1
export const seg = (t, a, b) => clamp01((t - a) / (b - a));
export const smooth = x => (x = clamp01(x), x * x * (3 - 2 * x));

// 元素显隐：透明度 + 轻微上浮 + 模糊（「物质感」出场，不是硬切）
export function show(node, a, dy = 14) {
  node.setAttribute('opacity', a.toFixed(3));
  node.style.transform = `translateY(${((1 - a) * dy).toFixed(2)}px)`;
  node.style.filter = a < 0.98 ? `blur(${((1 - a) * 6).toFixed(2)}px)` : '';
}
export function showDiv(node, a, dy = 14) {
  node.style.opacity = a.toFixed(3);
  node.style.transform = `translateY(${((1 - a) * dy).toFixed(2)}px)`;
  node.style.filter = a < 0.98 ? `blur(${((1 - a) * 6).toFixed(2)}px)` : '';
}

// 立体小球的径向渐变
let gid = 0;
export function sphere(defs, color, dark) {
  const g = el('radialGradient', { id: 'sp' + (++gid), cx: '35%', cy: '30%', r: '75%' }, defs);
  el('stop', { offset: '0%', 'stop-color': '#fff' }, g);
  el('stop', { offset: '22%', 'stop-color': color }, g);
  el('stop', { offset: '100%', 'stop-color': dark }, g);
  return `url(#${g.id})`;
}
export function shadowFilter(defs, sd = 8, op = 0.25) {
  const f = el('filter', { id: 'sh' + (++gid), x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
  el('feDropShadow', { dx: 0, dy: sd * 0.6, stdDeviation: sd, 'flood-color': '#5E1B22', 'flood-opacity': op }, f);
  return `url(#${f.id})`;
}
export function linGrad(defs, stops, x2 = 0, y2 = 1) {
  const g = el('linearGradient', { id: 'lg' + (++gid), x1: 0, y1: 0, x2, y2 }, defs);
  stops.forEach(([o, c, op]) => el('stop', { offset: o, 'stop-color': c, 'stop-opacity': op ?? 1 }, g));
  return `url(#${g.id})`;
}

// 片子页：旁白时间轴按「上一句的音频时长 + hold」自动往后排；画面拿到「第几句、这句开始后几秒」
export function filmScene(root, ctx, draw, lead = 0.8) {
  const { page, durs } = ctx;
  const dur = k => durs[`${page.id}_${k}`] ?? 3;
  let at = lead;
  const lines = page.film.map((l, k) => { const r = { at, text: l.text }; at += dur(k) + (l.hold ?? 1); return r; });
  const total = at + 1.5;
  const f = film(page, lines, ctx, total);
  const beats = lines.map(l => l.at);
  return {
    beats, total, lines,
    frame(t, dt, still) {
      f.update(t);
      let k = -1; beats.forEach((b, i) => { if (t >= b) k = i; });
      draw(t, k, k >= 0 ? t - beats[k] : t, still);
    },
    filmStart(aOf, d, isMuted, isPlaying) { f.start(aOf, d, isMuted, isPlaying); },
    filmNext() { const n = f.nextAt(ctx.now()); if (n === null || n === undefined) return false; f.stop(); ctx.seek(n); return true; },
    filmPrev() { const p = f.prevAt(ctx.now()); if (p === null || p === undefined) return false; f.stop(); ctx.seek(p); return true; },
    filmCaption() { return f.caption(ctx.now()); },
    pause(p) { f.pause(p); },
    leave() { f.stop(); },
  };
}

// 知识点页：左边大模型（SVG 1180×780，下沿让出字幕区），右边原书原文；每一步可以给原文里某一句加高亮、在下面加「课本外」补充
export async function kpPage(root, page, { label = '知识解构', extra = [] } = {}) {
  const model = h('div', { class: 'kp-model' }, root);
  const svg = el('svg', { viewBox: '0 0 1180 780', width: 1180, height: 780 }, model);
  const defs = el('defs', {}, svg);
  const txt = h('div', { class: 'kp-text' }, root);
  h('div', { class: 'k' }, txt, label);
  h('div', { class: 't' }, txt, page.title.replace(/^知识解构[\s\d、]*·\s*/, ''));
  const books = [];
  for (const n of [].concat(page.kp ?? [])) books.push(h('div', { class: 'book' }, txt, await kp(n)));
  h('div', { class: 'from' }, txt, '原书第五讲 · 知识解构（原文）');
  const extras = extra.map(([step, html]) => { const d = h('div', { class: 'extra fade-in' }, txt, html); d.dataset.step = step; return d; });
  return { svg, defs, model, txt, books,
    step(j) { extras.forEach(d => d.classList.toggle('on', j >= +d.dataset.step)); } };
}

// 步进式画面：sub(j, t) 记下每一步开始的时刻，frame 拿到「当前步、步内秒数」
export function stepper(draw, onStep) {
  let j = 0, t0 = 0;
  return {
    sub(jj, t) { j = jj; t0 = t; onStep?.(jj); },
    frame(t, dt, still) { draw(j, Math.max(0, t - t0), t, still); },
  };
}
