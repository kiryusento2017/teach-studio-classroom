// 片子：台北 101 的钢球（调谐质量阻尼器）。
// 画面按旁白七句走：楼长出来 → 台风里摆 → 剖开看见钢球（楼往左它往右）→ 条件：两个「来回一次」一样 →
// 三次试调（太硬 / 太软 / 调准）→ 抛出问题。
// 三次试调是真算的：楼（m₁,k₁）+ 钢球（m₂,k₂,c₂）二自由度方程，风力按楼的固有频率推，RK4 积分。
// 质量比放大到 μ = 0.05 以便看清（真实约 0.001），调准一次按 Den Hartog 最优：ω₂/ω₁ = 1/(1+μ)，ζ₂ = √(3μ / 8(1+μ)³)。
import { el, h, svgText, arrow } from '../../../player/lib.js';
import { stage, filmScene, ap, seg, smooth, show, showDiv, K, PI, sphere, shadowFilter, linGrad } from './kit.js';

const W1 = 2 * PI / 1.6, Z1 = 0.01, MU = 0.05;
function simulate(r, z2, dur) {
  const k1 = W1 * W1, c1 = 2 * Z1 * W1, m2 = MU, w2 = r * W1, k2 = m2 * w2 * w2, c2 = 2 * z2 * m2 * w2, F0 = 2 * Z1 * k1;
  // 初态：没有钢球时风推出来的稳态（振幅 1），钢球相对楼静止
  let s = [1, 0, 1, 0];                                        // x1, v1, x2, v2
  const f = (t, [x1, v1, x2, v2]) => {
    const fs = k2 * (x2 - x1) + c2 * (v2 - v1);
    return [v1, (F0 * Math.cos(W1 * t) - k1 * x1 - c1 * v1 + fs), v2, -fs / m2];
  };
  const dt = 1 / 400, out = [];
  for (let i = 0, t = 0; t <= dur; i++, t += dt) {
    if (i % 4 === 0) out.push([s[0], s[2] - s[0]]);
    const a = f(t, s), b = f(t + dt / 2, s.map((x, k) => x + a[k] * dt / 2)), c = f(t + dt / 2, s.map((x, k) => x + b[k] * dt / 2)), d = f(t + dt, s.map((x, k) => x + c[k] * dt));
    s = s.map((x, k) => x + dt / 6 * (a[k] + 2 * b[k] + 2 * c[k] + d[k]));
  }
  return out;                                                  // 每 1/100 s 一个点：[楼顶位移, 钢球相对楼的位移]
}
const at = (arr, t) => arr[Math.max(0, Math.min(arr.length - 1, Math.round(t * 100)))];

export default {
  async build(root, ctx) {
    const { svg, defs } = stage(root);
    const ink = K.ink, red = K.accent;
    const TR = [
      { name: '第 1 次', tag: '太硬：球来回太快', r: 1.7, z: 0.02, col: K.blue },
      { name: '第 2 次', tag: '太软：球来回太慢', r: 0.55, z: 0.02, col: K.gold },
      { name: '第 3 次', tag: '调到和楼一样快', r: 1 / (1 + MU), z: Math.sqrt(3 * MU / (8 * (1 + MU) ** 3)), col: red },
    ];
    TR.forEach(tr => tr.sim = simulate(tr.r, tr.z, 14));

    // ── 天空与地面 ──
    el('rect', { x: 0, y: 0, width: 1920, height: 1080, fill: linGrad(defs, [['0%', '#F6EDE6'], ['70%', '#FBF4EE'], ['100%', '#F3E6DC']]) }, svg);
    const ground = el('rect', { x: 0, y: 850, width: 1920, height: 230, fill: linGrad(defs, [['0%', '#E8D6C9'], ['100%', '#F1E5DB']]) }, svg);
    void ground;
    // 镜头：楼群、风、塔、钢球、标尺都在 cam 里，讲钢球那两句推近到楼顶
    const cam = el('g', {}, svg);
    // 远处楼群（衬托高度）
    const city = el('g', { opacity: 0.55 }, cam);
    [[120, 120], [190, 200], [250, 150], [700, 180], [760, 110], [820, 240], [900, 140], [980, 90]].forEach(([x, hh]) =>
      el('rect', { x, y: 850 - hh, width: 54, height: hh, rx: 4, fill: '#E3CFC2' }, city));
    // 风
    const wind = el('g', {}, cam);
    const streaks = Array.from({ length: 9 }, (_, i) => el('path', { fill: 'none', stroke: '#B8C7D6', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: 0 }, wind));

    // ── 塔 ──
    const BX = 500, BASE = 850, SEG = 8, SH = 64, TOP = BASE - 60 - SEG * SH;   // TOP = 塔身顶（约 278）
    const tower = el('g', { filter: shadowFilter(defs, 10, 0.18) }, cam);
    const glassG = linGrad(defs, [['0%', '#9FB7C4'], ['55%', '#C9DAE2'], ['100%', '#7F9AA8']], 1, 0);
    const podium = el('path', { fill: '#B9A79C' }, tower);
    const segs = Array.from({ length: SEG }, () => el('path', { fill: glassG, stroke: '#5E7482', 'stroke-width': 2 }, tower));
    const crown = el('path', { fill: glassG, stroke: '#5E7482', 'stroke-width': 2 }, tower);
    const spire = el('path', { fill: 'none', stroke: '#5E7482', 'stroke-width': 4 }, tower);
    // 剖开的那一节里：钢球
    const tmd = el('g', { opacity: 0 }, cam);
    const cutBg = el('path', { fill: 'rgba(255,248,240,.92)', stroke: red, 'stroke-width': 2, 'stroke-dasharray': '6 5', 'stroke-linejoin': 'round' }, tmd);
    const cables = el('path', { fill: 'none', stroke: '#6b6b73', 'stroke-width': 2.5 }, tmd);
    const ball = el('circle', { r: 30, fill: sphere(defs, '#E8B04A', '#7A5212'), filter: shadowFilter(defs, 4, 0.3) }, tmd);
    // 标注
    const dim = el('g', { opacity: 0 }, cam);
    el('line', { x1: 690, y1: BASE, x2: 690, y2: 120, stroke: ink, 'stroke-width': 2 }, dim);
    for (const y of [BASE, 120]) el('line', { x1: 676, y1: y, x2: 704, y2: y, stroke: ink, 'stroke-width': 2 }, dim);
    const dimT = h('div', { class: 'f-chip', style: 'left:716px;top:450px' }, root, '<b>508</b> 米');
    const ballT = h('div', { class: 'f-chip', style: 'left:600px;top:250px' }, root, '钢球 <b>660</b> 吨');
    const oppT = h('div', { class: 'f-note', style: 'left:600px;top:330px' }, root, '楼往左，它往右');
    const floorT = h('div', { class: 'f-chip', style: 'left:600px;top:200px' }, root, '第 87～92 层之间');

    // ── 右侧：条件卡、三次试调的楼顶位移记录、问题 ──
    const cond = h('div', { class: 'f-cond' }, root, `<div><span>球来回一次</span><b>T<sub>球</sub></b></div><i>=</i><div><span>楼来回一次</span><b>T<sub>楼</sub></b></div><p>只有这样，钢球才能一直和楼反着走</p>`);
    const PX = 1060, PW = 760, RH = 150, RY = [190, 400, 610];
    const rows = TR.map((tr, k) => {
      const g = el('g', { opacity: 0 }, svg);
      el('rect', { x: PX - 20, y: RY[k] - 20, width: PW + 40, height: RH + 40, rx: 18, fill: '#fff', stroke: K.tint, 'stroke-width': 2 }, g);
      el('line', { x1: PX, y1: RY[k] + RH / 2 + 12, x2: PX + PW, y2: RY[k] + RH / 2 + 12, stroke: K.line, 'stroke-width': 2 }, g);
      svgText(g, PX, RY[k] + 14, tr.name, { 'font-size': 28, 'font-weight': 700, fill: ink });
      svgText(g, PX + 120, RY[k] + 14, tr.tag, { 'font-size': 26, fill: tr.col });
      const line = el('path', { fill: 'none', stroke: tr.col, 'stroke-width': 4 }, g);
      const verdict = svgText(g, PX + PW, RY[k] + 14, '', { 'font-size': 28, 'font-weight': 700, 'text-anchor': 'end' });
      return { g, line, verdict };
    });
    const ask = h('div', { class: 'f-ask' }, root, `来回一次要多久，<br>到底由什么决定？<span>→ 简谐运动</span>`);

    const sc = filmScene(root, ctx, (t, k, lt) => {
      // 镜头：第 1 句推近（z≈2.1），第 3 句拉回全景
      const zin = k >= 1 ? ap(t - sc.beats[1], 0.1, 0.9) : 0, zout = k >= 3 ? ap(t - sc.beats[3], 0, 0.9) : 0, zp = zin * (1 - zout);
      const FX = BX, FY = TOP + 70, z = 1 + 1.1 * zp, TX = FX + (600 - FX) * zp, TY = FY + (460 - FY) * zp;
      cam.setAttribute('transform', `translate(${(TX - FX * z).toFixed(2)},${(TY - FY * z).toFixed(2)}) scale(${z.toFixed(4)})`);
      const scr = (x, y) => [(x - FX) * z + TX, (y - FY) * z + TY];
      // 塔：0 句开始后一节节长上去
      const L0 = sc.beats[0];
      const grow = i => ap(t - L0, 0.1 + i * 0.12, 0.45);
      // 楼顶位移：第 0 句后半开始被风推着摆；第 3~5 句用三次试调的计算结果
      let X = 0, rel = 0, sway = smooth(seg(t, L0 + 2.6, L0 + 5));
      const trial = k >= 3 && k <= 5 ? k - 3 : k > 5 ? 2 : -1;
      if (trial >= 0) {
        const tt = k > 5 ? t - sc.beats[5] : lt;
        [X, rel] = at(TR[trial].sim, tt);
      } else {
        X = sway * Math.cos(W1 * t);
        rel = k >= 1 ? -1.6 * X : 0;                          // 第 1、2 句示意：钢球与楼反向
      }
      const XP = 46 * X;                                        // 楼顶位移（像素，夸大）
      const sh = y => XP * Math.pow((BASE - y) / (BASE - 120), 2);
      const poly = (pts) => 'M' + pts.map(([x, y]) => `${(x + sh(y)).toFixed(1)},${y.toFixed(1)}`).join('L') + 'Z';
      podium.setAttribute('d', poly([[BX - 130, BASE], [BX - 110, BASE - 60], [BX + 110, BASE - 60], [BX + 130, BASE]]));
      podium.setAttribute('opacity', grow(0));
      segs.forEach((p, i) => {
        const g = grow(i + 1), y0 = BASE - 60 - i * SH, y1 = y0 - SH * g;
        p.setAttribute('d', g > 0.01 ? poly([[BX - 72, y0], [BX - 92, y1 + 6], [BX - 92, y1], [BX + 92, y1], [BX + 92, y1 + 6], [BX + 72, y0]]) : '');
      });
      const gc = grow(SEG + 1), gs = grow(SEG + 2);
      crown.setAttribute('d', gc > 0.01 ? poly([[BX - 60, TOP], [BX - 48, TOP - 80 * gc], [BX + 48, TOP - 80 * gc], [BX + 60, TOP]]) : '');
      spire.setAttribute('d', gs > 0.01 ? `M${BX + sh(TOP - 80)},${TOP - 80} L${BX + sh(120)},${TOP - 80 - (TOP - 200) * gs}` : '');
      show(dim, ap(t - L0, 2.2, 0.5) * (1 - zp), 0); showDiv(dimT, ap(t - L0, 2.4, 0.5) * (1 - zp));
      // 风：第 0 句后半起
      const wa = smooth(seg(t, L0 + 2.4, L0 + 3.4)) * (k >= 6 ? 0.4 : 1);
      streaks.forEach((s, i) => {
        const y = 200 + i * 62, ph = ((t * (0.35 + 0.05 * (i % 3)) + i * 0.37) % 1);
        const x0 = -200 + ph * 1300, L = 180 + 40 * (i % 2);
        s.setAttribute('d', `M${x0},${y} q${L / 2},-14 ${L},0`); s.setAttribute('opacity', wa * 0.7 * Math.sin(ph * PI));
      });
      // 剖开：第 1 句起
      const cut = k >= 1 ? ap(t - sc.beats[1], 0.3, 0.6) : 0;
      show(tmd, cut, 0);
      const yA = TOP + 6, yB = TOP + 2 * SH - 6, cx = BX + sh((yA + yB) / 2);
      cutBg.setAttribute('d', poly([[BX - 84, yB], [BX - 84, yA], [BX + 84, yA], [BX + 84, yB]]));
      const bx = BX + sh(yA) + Math.max(-58, Math.min(58, 26 * rel)), by = yB - 44;
      cables.setAttribute('d', `M${BX + sh(yA) - 40},${yA} L${bx - 10},${by} M${BX + sh(yA) + 40},${yA} L${bx + 10},${by}`);
      ball.setAttribute('cx', bx); ball.setAttribute('cy', by);
      void cx;
      const [lx, ly] = scr(BX + 100, yA);
      ballT.style.left = lx + 'px'; ballT.style.top = (ly - 10) + 'px'; oppT.style.left = lx + 'px'; oppT.style.top = (ly + 64) + 'px';
      floorT.style.left = lx + 'px'; floorT.style.top = (ly - 80) + 'px';
      showDiv(ballT, k >= 1 ? ap(t - sc.beats[1], 1.6, 0.5) : 0); showDiv(oppT, k === 1 || k === 2 ? ap(t - sc.beats[1], 3.4, 0.5) : 0);
      showDiv(floorT, (k === 1 || k === 2) ? ap(t - sc.beats[1], 2.4, 0.5) : 0);
      // 条件卡：第 2 句
      showDiv(cond, k === 2 ? ap(lt, 0.6, 0.5) : 0, 16);
      // 三次试调的记录：每一行从那一句开始画；第 6 句时三行都留着
      rows.forEach((r, i) => {
        const on = k >= 3 + i ? ap(t - sc.beats[3 + i], 0, 0.5) : 0;
        show(r.g, on * (k >= 6 ? 0.1 : 1), 12);
        if (k < 3 + i) return;
        const dur = Math.min(k > 3 + i ? 99 : lt, 9), n = Math.max(2, Math.round(dur * 30));
        let d = '';
        for (let q = 0; q <= n; q++) { const tt = dur * q / n; d += (q ? 'L' : 'M') + (PX + tt / 9 * PW).toFixed(1) + ',' + (RY[i] + RH / 2 + 12 - 52 * at(TR[i].sim, tt)[0]).toFixed(1); }
        r.line.setAttribute('d', d);
        const done = k > 3 + i || lt > 4.5;
        r.verdict.textContent = done ? (i < 2 ? '楼还在晃' : '稳住了 ✓') : '';
        r.verdict.setAttribute('fill', i < 2 ? K.ink2 : red);
      });
      showDiv(ask, k >= 6 ? ap(lt, 1.0, 0.6) : 0, 18);
    });
    return sc;
  },
};
