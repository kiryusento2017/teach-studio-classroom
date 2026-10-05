// 「例题 · 第五讲 39 页变式训练2」黑板：按小蔡的解题思路逐步演示，画面跟着老师的手走。
//   读题：点一下出题干；划两笔画出甲（t = 0.5 s 的波形图）、乙（M 的振动图）。开讲后题干收成顶部一条，两张图上移
//   A：在乙图找 0.5 s → 横轴换成角度（0.3 s↔90°，0.6 s↔180°，0.5 s↔150°）→ y = 10·sin150° = 5 → M 正往下振 → 甲图同侧法 → 沿 +x，A 错
//   B：甲图横轴也换成角度（80 cm↔360°，每 30°↔20/3 cm）→ M 在 30° → x_M = 20/3 cm，B 错
//   C：同侧法看出 N 正往上振 → 0.9 s 拆成 0.2 + 0.3 + 0.3 + 0.1 → 1.4 s 时 y = −5、往下，C 错；
//      再用数学方法验：N 比 M 晚 210°/360° × 1.2 s = 0.7 s，把乙图往右挪 0.7 s 就是 N 的振动图
//   D：最小路程在端点两侧：各 0.15 s = T/8 ↔ 45° → s = 2(10 − 10·sin45°) = 20 − 10√2，D 对
// 判方向一律用同侧法（小蔡定），不用平移。
// 版面规矩（小蔡 2026-10-05 定）：
//   颜色只表示一种意思 —— 曲线墨色；M 红、N 蓝；时间/角度换算金色；绿色只表示「对」，红色表示「错」和 M
//   讲到谁谁亮 —— 每一段只把这一段用到的东西保持全亮，其余降到三成
//   推导一律写进左下的演算卡；动效「稳」—— 出现时从 96% 长到原样，撤掉时往下沉 8 像素淡出，只有盖章轻轻回弹
// 画面 = 时间 T 的函数：每个动作记成一个带时刻的事件，倒带 = 时间往回拨，擦除 = 退回到那样东西出现之前。
const PI = Math.PI;
const C = { accent: '#B81D2C', ink: '#2E1519', ink2: '#5E4A47', ink3: '#97817C', tint: '#F5DCC4', gold: '#B8740A', blue: '#2563eb', green: '#2f9e5f' };
const FONT = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';
const L = String.raw;                                               // LaTeX 字面量：反斜杠原样保留

// 题目里的数
const A = 10, LAM = 80, TP = 1.2;                                   // 振幅 cm、波长 cm、周期 s
const XM = 20 / 3, XN = 160 / 3;                                    // M、N 的平衡位置（cm）
const yWave = x => A * Math.sin(2 * PI * x / LAM);                  // 甲：t = 0.5 s 的波形
const yM = t => A * Math.sin(2 * PI * t / TP);                      // 乙：M 的振动
const yN = t => A * Math.sin(2 * PI * (t - 0.7) / TP);              // N 的振动 = M 晚 0.7 s

// 版面（黑板 1920×1080，右侧 1460 起是板书区）
let GYC = 470;                                                      // 甲乙两图的中线：读题时 470，题干收起后上移到 340
const GK = 11;                                                      // 每 cm 多少像素（纵向）
const JX0 = 110, JPX = 540 / 80;                                    // 甲：x = 0 的位置、每 cm 多少像素
const YX0 = 800, YPX = 540 / 1.2;                                   // 乙：t = 0 的位置、每秒多少像素
const RULD = 152;                                                   // 角度尺在中线下方多远
const CARD = { x: 60, y: 596, w: 690, h: 440 };                     // 左下演算卡
const NX0 = 840, NPX = 520 / 2.1, NYC = 830, NK = 10;               // 右下：N 的振动图（0~2.1 s）
const LX = 96, LYC = 790, LK = 7;                                   // 演算卡里 N 的小竖尺
const jx = x => JX0 + x * JPX, jy = y => GYC - y * GK;
const yxp = t => YX0 + t * YPX, yyp = y => GYC - y * GK;
const nxp = t => NX0 + t * NPX, nyp = y => NYC - y * NK;
const RUL = () => GYC + RULD;
const inJia = (x, y) => x > JX0 - 40 && x < jx(80) + 40 && y > GYC - 150 && y < GYC + 150;
const inYi = (x, y) => x > YX0 - 40 && x < yxp(1.2) + 40 && y > GYC - 150 && y < GYC + 150;
const inRight = (x, y) => x > NX0 - 60 && y > NYC - 150;

export function ex2Board() {
  let api = null;
  let ev = [];                                                      // { t, type, ... }
  let band = { c: 0.35, drag: false, dx: 0, x0: 0, y0: 0, moved: false };   // D：0.3 s 窗口的中心时刻
  const last = (type, T) => { let r = null; for (const e of ev) if (e.type === type && e.t <= T) r = e; return r; };
  const has = (type, T) => !!last(type, T);
  const count = (type, T) => ev.filter(e => e.type === type && e.t <= T).length;
  const sp = (t, resp = 0.45) => { if (t <= 0) return 0; const w = 2 * PI / resp; return 1 - (1 + w * t) * Math.exp(-w * t); };
  const fade = (T, type, resp = 0.6) => { const e = last(type, T); return e ? sp(T - e.t, resp) : 0; };
  const lin = (T, type, dur) => { const e = last(type, T); return e ? Math.max(0, Math.min(1, (T - e.t) / dur)) : 0; };
  const ease = p => p * p * (3 - 2 * p);
  const push = (T, type, extra = {}) => ev.push({ t: T, type, ...extra });
  const collapsed = T => fade(T, 'actA', 0.7);                      // 题干收起的进度
  const stemOpen = T => count('stemTog', T) % 2 === 1;              // 收起后点顶条可以再展开看题

  // ── 手势 ──
  const bandC = T => band.drag ? band.c : (last('bandpos', T)?.c ?? 0.35);
  function hit(x, y, T) {
    if ((api.stepId === 'slide' || has('bandpos', T)) && has('band', T) && !has('half', T)) {
      const c = bandC(T); if (Math.abs(x - nxp(c)) < 0.15 * NPX + 30 && y > NYC - 130 && y < NYC + 130) return 'band';
    }
    return null;
  }
  function grab(h, x, y) { if (h === 'band') { band.dx = x - nxp(bandC(api.T)); band.c = bandC(api.T); band.drag = true; band.x0 = x; band.y0 = y; band.moved = false; } }
  function drag(h, x) { if (h === 'band' && Math.abs(x - band.x0) > 12) band.moved = true; if (h === 'band' && band.moved) band.c = Math.max(0.15, Math.min(1.95, (x - band.dx - NX0) / NPX)); }
  function release(h, T) {
    if (h !== 'band') return;
    band.drag = false;
    if (!band.moved) { tap(band.x0, band.y0, T); return; }           // 手指没怎么动：当成点了一下
    let c = band.c;
    const ext = [0.4, 1.0, 1.6].find(e => Math.abs(c - e) < 0.12);  // 靠近端点 → 吸到端点正中
    if (ext !== undefined) c = ext;
    push(T, 'bandpos', { c });
    if (Math.abs(yN(c)) < 1.5 && !has('maxseen', T)) push(T, 'maxseen');
    if (ext !== undefined && api.stepId === 'slide') api.done('slide');
  }
  function tap(x, y, T) {
    const st = api.stepId;
    if (x > 1420) return;
    if (collapsed(T) > 0.5 && (y < 126 || stemOpen(T))) { push(T, 'stemTog'); return; }   // 顶条：展开 / 收起题干
    if (st === 'q') { push(T, 'q'); api.done('q'); }
    if (st === 't05' && inYi(x, y)) { push(T, 't05'); api.done('t05'); }
    if (st === 'yv' && Math.abs(x - yxp(0.5)) < 70 && inYi(x, y)) { push(T, 'yv'); api.done('yv'); }
    if (st === 'dir' && Math.hypot(x - yxp(0.5), y - yyp(5)) < 90) { push(T, 'dir'); api.done('dir'); }
    if (st === 'mx' && Math.hypot(x - jx(XM), y - jy(5)) < 80) { push(T, 'mx'); push(T, 'stampB'); api.done('mx'); }
    if (st === 'nup' && Math.hypot(x - jx(XN), y - jy(yWave(XN))) < 80) { push(T, 'nup'); api.done('nup'); }
    if (['c1', 'c2', 'c3', 'c4'].includes(st)) { push(T, st); api.done(st); if (st === 'c4') push(T, 'stampC'); }
    if (st === 'm1') { push(T, 'm1'); api.done('m1'); }
    if (st === 'chk' && inRight(x, y)) { push(T, 'chk'); api.done('chk'); }
    if (st === 'band' && inRight(x, y)) { push(T, 'band'); api.done('band'); }
    if (st === 'half') { push(T, 'half'); api.done('half'); }
    if (st === 'calc') { push(T, 'calc'); push(T, 'stampD'); api.done('calc'); }
  }
  function stroke(path, T) {
    const st = api.stepId;
    const [x0, y0] = path[0], [x1, y1] = path[path.length - 1], dx = x1 - x0, dy = y1 - y0;
    const flat = Math.abs(dx) > 160 && Math.abs(dy) < Math.abs(dx) * 0.6;
    if (st === 'g1' && flat) { push(T, 'g1'); api.done('g1'); return; }
    if (st === 'g2' && flat) { push(T, 'g2'); api.done('g2'); return; }
    if (st === 'ang' && flat && x0 > YX0 - 120 && y0 > GYC + 60) { push(T, 'ang'); api.done('ang'); return; }
    if (st === 'rx' && flat && x0 < jx(80) + 120 && y0 > GYC + 60) { push(T, 'rx'); api.done('rx'); return; }
    if (st === 'same' && Math.hypot(x0 - jx(XM), y0 - jy(5)) < 160 && Math.abs(dx) > 50) {
      if (dx > 0) { push(T, 'same'); push(T, 'stampA'); api.done('same'); }
      else { push(T, 'sameWrong'); api.say('M 往下振：传播箭头要和它画在同一侧'); }
      return;
    }
    if (st === 'm2' && dx > 70 && inRight(x0, y0)) { push(T, 'm2'); api.done('m2'); return; }
  }
  function onStep(a, s, T, fromTruncate) {
    if (fromTruncate) return;
    ['actA', 'actB', 'actC', 'actD'].forEach((k, i) => { if (a === i + 1 && s === 0 && !has(k, T)) push(T, k); });
  }
  function erase(path, T) {                                         // 擦哪儿就退回到那样东西出现之前
    const e = t => last(t, T), pick = [];
    const near = (x, y, r) => path.some(([px, py]) => Math.hypot(px - x, py - y) < r);
    if (e('m2') && path.some(([px, py]) => inRight(px, py))) pick.push(e('m2').t);
    if (e('c1') && path.some(([px, py]) => px < CARD.x + CARD.w && py > CARD.y)) pick.push(e('c1').t);
    if (e('same') && near(jx(XM), jy(5), 140)) pick.push(e('same').t);
    if (e('g2') && path.some(([px, py]) => inYi(px, py))) pick.push(e('g2').t);
    if (e('g1') && path.some(([px, py]) => inJia(px, py))) pick.push(e('g1').t);
    return pick.length ? Math.min(...pick) : null;
  }
  function truncate(t) { ev = ev.filter(e => e.t <= t); band = { c: last('bandpos', t)?.c ?? 0.35, drag: false, dx: 0, x0: 0, y0: 0, moved: false }; }
  function sim() {}

  // ── 讲到谁谁亮：每一段各有一张亮度表，切段时平滑过渡 ──
  const FOCUS = [
    { jia: 1, yi: 1, M: 1, N: 1 },                                  // 读题
    { jia: 1, yi: 1, M: 1, N: 0.3 },                                // A
    { jia: 1, yi: 0.3, M: 1, N: 0.3 },                              // B
    { jia: 1, yi: 0.3, M: 0.35, N: 1 },                             // C
    { jia: 0.3, yi: 0.3, M: 0.3, N: 0.3 },                          // D（只看右下 N 的振动图）
  ];
  function lit(T, key) {
    let v = FOCUS[0][key];
    ['actA', 'actB', 'actC', 'actD'].forEach((k, i) => { const e = last(k, T); if (e) v += (FOCUS[i + 1][key] - v) * sp(T - e.t, 0.6); });
    return v;
  }
  // 一段内容：跟着它那一段出现，进下一段时往下沉 8 像素淡出
  function section(ctx, T, from, to, draw) {
    const kIn = from ? fade(T, from, 0.5) : 1, kOut = to ? fade(T, to, 0.5) : 0;
    const k = kIn * (1 - kOut); if (k < 0.01) return;
    ctx.save(); ctx.globalAlpha *= k; ctx.translate(0, 8 * kOut); draw(); ctx.restore();
  }

  // ── 画 ──
  function arrow(ctx, x0, y0, x1, y1, col, w = 5, head = 16) {
    const D = Math.hypot(x1 - x0, y1 - y0); if (D < 4) return;
    const ux = (x1 - x0) / D, uy = (y1 - y0) / D, hl = Math.min(head, D * 0.6);
    ctx.save(); ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - ux * hl * 0.8, y1 - uy * hl * 0.8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - ux * hl - uy * hl * 0.55, y1 - uy * hl + ux * hl * 0.55); ctx.lineTo(x1 - ux * hl + uy * hl * 0.55, y1 - uy * hl - ux * hl * 0.55); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  // 文字一律交给引擎的公式层排：$…$ 里是 LaTeX；纯数字、度数、分数自动当公式
  function text(ctx, s, x, y, { size = 22, color = C.ink2, weight = 500, align = 'left', alpha = 1 } = {}) {
    if (alpha <= 0.01) return;
    if (!s.includes('$')) {
      if (/^−?\d+(\.\d+)?(√\d+)?$/.test(s)) s = `$${s.replace('−', '-').replace(/√(\d+)/, '\\sqrt{$1}')}$`;
      else if (/^\d+°$/.test(s)) s = `$${s.slice(0, -1)}^\\circ$`;
      else if (/^\d+\/\d+$/.test(s)) { const [a, b] = s.split('/'); s = `$\\tfrac{${a}}{${b}}$`; }
    }
    api.tex(ctx, s, x, y, { size, color, weight, align, alpha, font: FONT });
  }
  const dash = (ctx, x0, y0, x1, y1, col = 'rgba(46,21,25,.22)', w = 2) => { ctx.save(); ctx.setLineDash([6, 6]); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.restore(); };
  const dot = (ctx, x, y, r, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * PI); ctx.fill(); };
  const card = (ctx, x, y, w, h, r = 20) => { ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.strokeStyle = C.tint; ctx.lineWidth = 2; ctx.shadowColor = 'rgba(46,21,25,.08)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.shadowColor = 'transparent'; ctx.stroke(); ctx.restore(); };
  function grow(ctx, cx, cy, k, draw) {                             // 出现：从 96% 长到原样 + 淡入
    if (k < 0.01) return;
    const s = 0.96 + 0.04 * k; ctx.save(); ctx.globalAlpha *= k; ctx.translate(cx, cy); ctx.scale(s, s); ctx.translate(-cx, -cy); draw(); ctx.restore();
  }
  function stamp(ctx, x, y, ok, T, type) {                          // 选项前盖章：从大到小压下去，轻轻回弹一下
    const e = last(type, T); if (!e) return;
    const t = T - e.t, s = 1 + 0.5 * Math.exp(-t * 9) * Math.cos(t * 16);
    ctx.save(); ctx.globalAlpha *= Math.min(1, t * 6); ctx.translate(x, y); ctx.scale(s, s);
    ctx.strokeStyle = ok ? C.green : C.accent; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, 0, 15, 0, 2 * PI); ctx.stroke();
    ctx.fillStyle = ok ? C.green : C.accent; ctx.font = `800 21px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText(ok ? '✓' : '✗', 0, 8); ctx.restore();
  }

  // 题干：读题时是一张完整的卡；开讲后收成顶部一条，四个选项变成四颗胶囊（带盖章）；点顶条可以再展开
  const OPTS = [
    [L`A．波沿 $x$ 轴负方向传播`, L`沿 $x$ 轴负方向传播`, 'stampA', false],
    [L`B．质点 $M$ 的平衡位置坐标 $x_M=10\,\mathrm{cm}$`, L`$x_M=10\,\mathrm{cm}$`, 'stampB', false],
    [L`C．$t=1.4\,\mathrm{s}$ 时，质点 $N$ 的振动方向沿 $y$ 轴正方向`, L`$t=1.4\,\mathrm{s}$ 时 $N$ 沿 $+y$ 振`, 'stampC', false],
    [L`D．质点 $N$ 在任意 $0.3\,\mathrm{s}$ 内的路程最小为 $(20-10\sqrt{2})\,\mathrm{cm}$`, L`最小路程 $(20-10\sqrt{2})\,\mathrm{cm}$`, 'stampD', true],
  ];
  function curSection(T) { let k = 0; ['actA', 'actB', 'actC', 'actD'].forEach((t, i) => { if (has(t, T)) k = i + 1; }); return k; }
  function drawStem(ctx, T) {
    if (!has('q', T)) return;
    const q0 = last('q', T).t, col = collapsed(T), open = stemOpen(T) ? fade(T, 'stemTog', 0.35) : 0;
    const full = Math.max(1 - col, open);
    if (full > 0.01) grow(ctx, 732, 70, Math.min(1, (T - q0) * 2.5) * full, () => {   // 完整的卡
      card(ctx, 60, 70, 1345, 178, 18);
      const tt = has('t05', T) ? L`\textcolor{#B81D2C}{\boldsymbol{t=0.5\,\mathrm{s}}}` : L`t=0.5\,\mathrm{s}`;
      text(ctx, `如图所示，图甲为一列简谐波在 $${tt}$ 时的波形图，$M$、$N$ 为简谐波上的两个质点，图乙为质点 $M$ 的振动图像。`, 90, 110, { size: 24, color: C.ink, alpha: Math.min(1, (T - q0) * 3) });
      text(ctx, '下列说法正确的是（　）', 90, 146, { size: 24, color: C.ink, alpha: Math.min(1, (T - q0) * 3 - 0.5) });
      OPTS.forEach(([s, , st, ok], i) => {
        const x = i % 2 ? 760 : 120, y = i < 2 ? 192 : 232;
        text(ctx, s, x, y, { size: 22, color: C.ink2, alpha: Math.min(1, (T - q0) * 3 - 1 - i * 0.25) });
        stamp(ctx, x - 24, y - 7, ok, T, st);
      });
    });
    if (col > 0.01 && full < 0.99) {                                // 收起后的顶条
      ctx.save(); ctx.globalAlpha *= col * (1 - full);
      const cur = curSection(T);
      OPTS.forEach(([, s, st, ok], i) => {
        const x = 60 + i * 340, w = 326, on = cur === i + 1;
        ctx.save(); ctx.fillStyle = on ? 'rgba(255,255,255,.98)' : 'rgba(255,255,255,.7)'; ctx.strokeStyle = on ? C.ink : C.tint; ctx.lineWidth = on ? 2.5 : 1.5;
        ctx.beginPath(); ctx.roundRect(x, 72, w, 46, 23); ctx.fill(); ctx.stroke(); ctx.restore();
        text(ctx, 'ABCD'[i], x + 22, 103, { size: 22, color: on ? C.ink : C.ink3, weight: 800 });
        text(ctx, s, x + 48, 103, { size: 19, color: on ? C.ink : C.ink3, weight: on ? 600 : 500 });
        stamp(ctx, x + w - 26, 95, ok, T, st);
      });
      ctx.restore();
    }
  }

  // 甲、乙两张图（一支笔画出来）
  function axes(ctx, x0, x1, p, xl, title) {
    const D = Math.min(1, p / 0.25);
    arrow(ctx, x0, GYC, x0 + (x1 + 40 - x0) * D, GYC, C.ink, 2, 12);
    arrow(ctx, x0, GYC + 140, x0, GYC + 140 - 290 * D, C.ink, 2, 12);
    if (p > 0.25) { text(ctx, L`$y/\mathrm{cm}$`, x0 + 12, GYC - 140, { size: 20, color: C.ink }); text(ctx, xl, x1 + 30, GYC + 28, { size: 20, color: C.ink }); text(ctx, title, (x0 + x1) / 2, GYC + 218, { size: 24, color: C.ink, weight: 700, align: 'center' }); }
  }
  function curve(ctx, f, x0, x1, p, col, w = 3) {                   // 只画到 p 那么长（画出来的动画）
    const xe = x0 + (x1 - x0) * p; if (xe <= x0) return;
    ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.beginPath();
    for (let x = x0; x <= xe; x += 2) { const y = f(x); x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    ctx.stroke(); ctx.restore();
  }
  function drawJia(ctx, T) {
    const p = lin(T, 'g1', 1.4); if (p <= 0) return;
    ctx.save(); ctx.globalAlpha *= lit(T, 'jia');
    axes(ctx, JX0, jx(80), p, L`$x/\mathrm{cm}$`, L`甲　$t=0.5\,\mathrm{s}$ 的波形图`);
    curve(ctx, X => jy(yWave((X - JX0) / JPX)), JX0, jx(80), ease(Math.min(1, Math.max(0, (p - 0.25) / 0.6))), C.ink);
    if (p > 0.85) {
      ctx.save(); ctx.globalAlpha *= Math.min(1, (p - 0.85) / 0.15);
      text(ctx, '10', JX0 - 12, jy(10) + 7, { size: 20, align: 'right', color: C.ink2 }); text(ctx, '−10', JX0 - 12, jy(-10) + 12, { size: 20, align: 'right', color: C.ink2 });
      text(ctx, '40', jx(40), GYC + 28, { size: 20, align: 'center', color: C.ink2 }); text(ctx, '80', jx(80), GYC - 12, { size: 20, align: 'center', color: C.ink2 });
      dash(ctx, JX0, jy(10), jx(20), jy(10)); dash(ctx, JX0, jy(-10), jx(60), jy(-10));
      const kj = lit(T, 'jia');
      ctx.save(); ctx.globalAlpha *= lit(T, 'M') / kj; dash(ctx, JX0, jy(5), jx(XM), jy(5), 'rgba(184,29,44,.4)'); text(ctx, '5', JX0 - 12, jy(5) + 7, { size: 20, align: 'right', color: C.accent });
      dot(ctx, jx(XM), jy(5), 7, C.accent); text(ctx, '$M$', jx(XM) - 6, jy(5) - 14, { size: 24, color: C.accent, weight: 700, align: 'right' }); ctx.restore();
      ctx.save(); ctx.globalAlpha *= lit(T, 'N') / kj; dash(ctx, JX0, jy(yWave(XN)), jx(XN), jy(yWave(XN)), 'rgba(37,99,235,.4)'); text(ctx, '−5√3', JX0 - 12, jy(yWave(XN)) - 3, { size: 20, align: 'right', color: C.blue });
      dot(ctx, jx(XN), jy(yWave(XN)), 7, C.blue); text(ctx, '$N$', jx(XN) - 14, jy(yWave(XN)) + 8, { size: 24, color: C.blue, weight: 700, align: 'right' }); ctx.restore();
      ctx.restore();
    }
    ctx.restore();
  }
  function drawYi(ctx, T) {
    const p = lin(T, 'g2', 1.4); if (p <= 0) return;
    ctx.save(); ctx.globalAlpha *= lit(T, 'yi');
    axes(ctx, YX0, yxp(1.2), p, L`$t/\mathrm{s}$`, L`乙　$M$ 的振动图`);
    curve(ctx, X => yyp(yM((X - YX0) / YPX)), YX0, yxp(1.2), ease(Math.min(1, Math.max(0, (p - 0.25) / 0.6))), C.ink);
    if (p > 0.85) {
      ctx.save(); ctx.globalAlpha *= Math.min(1, (p - 0.85) / 0.15);
      text(ctx, '10', YX0 - 12, yyp(10) + 7, { size: 20, align: 'right', color: C.ink2 }); text(ctx, '−10', YX0 - 12, yyp(-10) + 7, { size: 20, align: 'right', color: C.ink2 });
      text(ctx, '0.6', yxp(0.6), GYC + 28, { size: 20, align: 'center', color: C.ink2 }); text(ctx, '1.2', yxp(1.2), GYC - 12, { size: 20, align: 'center', color: C.ink2 });
      dash(ctx, YX0, yyp(10), yxp(0.3), yyp(10)); dash(ctx, YX0, yyp(-10), yxp(0.9), yyp(-10));
      ctx.restore();
    }
    ctx.restore();
  }

  // 角度尺（金色）：乙图的 A 用完就撤；甲图的 B、C 用，D 撤
  function tick(ctx, x, y) { ctx.save(); ctx.strokeStyle = C.gold; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x, y + 7); ctx.stroke(); ctx.restore(); }
  function drawRulerYi(ctx, T) {
    const p = lin(T, 'ang', 1.6); if (p <= 0) return;
    section(ctx, T, null, 'actB', () => {
      const R = RUL();
      ctx.save(); ctx.strokeStyle = C.gold; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(YX0, R); ctx.lineTo(YX0 + (yxp(1.2) - YX0) * Math.min(1, p / 0.3), R); ctx.stroke(); ctx.restore();
      [[0, '0°'], [0.3, '90°'], [0.6, '180°'], [0.9, '270°'], [1.2, '360°']].forEach(([t, s], i) => {
        const a = Math.max(0, Math.min(1, (p - 0.3 - i * 0.1) / 0.15)); if (a <= 0) return;
        const x = yxp(t), big = t === 0.3 || t === 0.6;
        ctx.save(); ctx.globalAlpha *= a; tick(ctx, x, R); ctx.restore();
        text(ctx, s, x, R + 32, { size: big ? 24 : 20, color: C.gold, weight: big ? 800 : 500, align: 'center', alpha: a });
        if (big) { text(ctx, t === 0.3 ? '0.3' : '0.6', x, R - 14, { size: 20, color: C.gold, weight: 700, align: 'center', alpha: a }); dash(ctx, x, GYC + 4, x, R - 34, `rgba(184,116,10,${0.45 * a})`); }
      });
      const a5 = Math.max(0, Math.min(1, (p - 0.75) / 0.25));
      if (a5 > 0) { ctx.save(); ctx.globalAlpha *= a5; dot(ctx, yxp(0.5), R, 7, C.accent); ctx.restore();
        text(ctx, L`$0.5\,\mathrm{s}\leftrightarrow 150^\circ$`, yxp(0.5) - 12, GYC + 92, { size: 22, color: C.accent, weight: 700, align: 'right', alpha: a5 }); }
    });
  }
  function drawRulerJia(ctx, T) {
    const p = lin(T, 'rx', 1.8); if (p <= 0) return;
    section(ctx, T, null, 'actD', () => {
      const R = RUL(), fr = ['0', '20/3', '40/3', '20', '', '', '40', '', '160/3', '', '', '', '80'];
      ctx.save(); ctx.strokeStyle = C.gold; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(JX0, R); ctx.lineTo(JX0 + (jx(80) - JX0) * Math.min(1, p / 0.3), R); ctx.stroke(); ctx.restore();
      fr.forEach((s, i) => {
        const a = Math.max(0, Math.min(1, (p - 0.3 - i * 0.05) / 0.1)); if (a <= 0) return;
        const x = jx(i * 20 / 3), big = i === 1 || i === 2;
        ctx.save(); ctx.globalAlpha *= a; tick(ctx, x, R); ctx.restore();
        if (!s) return;
        if (i > 0) text(ctx, `${i * 30}°`, x, R - 14, { size: big ? 21 : 18, color: C.gold, weight: big ? 800 : 500, align: 'center', alpha: a });
        text(ctx, s, x, R + 34, { size: big ? 23 : 20, color: C.gold, weight: big ? 800 : 500, align: 'center', alpha: a });
      });
      text(ctx, L`单位 $\mathrm{cm}$`, jx(80) + 26, R + 30, { size: 17, color: C.gold, alpha: Math.max(0, (p - 1.2) * 3) });
    });
  }

  // 同侧法：把曲线一侧淡淡涂上
  function sameSide(ctx, x, y, below, col, k) {
    ctx.save(); ctx.globalAlpha *= k;
    ctx.beginPath();
    for (let X = x - 80; X <= x + 80; X += 3) { const Y = jy(yWave((X - JX0) / JPX)); X === x - 80 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y); }
    ctx.lineTo(x + 80, y + (below ? 120 : -120)); ctx.lineTo(x - 80, y + (below ? 120 : -120)); ctx.closePath(); ctx.clip();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 78, 0, 2 * PI); ctx.fill(); ctx.restore();
  }

  // A：图上的标注（推导写在演算卡里）
  function drawAGraph(ctx, T) {
    section(ctx, T, null, 'actB', () => {
      if (has('t05', T)) {                                          // 乙图：0.5 s 的红线落下来
        const p = sp(T - last('t05', T).t, 0.4), x = yxp(0.5);
        ctx.save(); ctx.strokeStyle = C.accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, GYC - 150); ctx.lineTo(x, GYC - 150 + 300 * p); ctx.stroke(); ctx.restore();
        text(ctx, L`$t=0.5\,\mathrm{s}$`, x, GYC - 160, { size: 22, color: C.accent, weight: 700, align: 'center', alpha: p });
      }
      if (has('yv', T)) {
        const p = sp(T - last('yv', T).t, 0.5), x = yxp(0.5), y = yyp(5);
        dash(ctx, x, y, x - (x - YX0) * p, y, C.accent, 2.5);
        ctx.save(); ctx.globalAlpha *= p; dot(ctx, x, y, 8, C.accent); ctx.restore();
        text(ctx, '5', YX0 - 12, y + 7, { size: 22, color: C.accent, weight: 800, align: 'right', alpha: p });
      }
      if (has('dir', T)) {                                          // M 正准备往下：0.5 s 后面那一段亮起来
        const t0 = last('dir', T).t, p = Math.min(1, (T - t0) / 0.6);
        ctx.save(); ctx.strokeStyle = C.accent; ctx.lineWidth = 7; ctx.globalAlpha *= 0.45; ctx.lineCap = 'round'; ctx.beginPath();
        for (let t = 0.5; t <= 0.5 + 0.12 * p; t += 0.005) { const X = yxp(t), Y = yyp(yM(t)); t === 0.5 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y); }
        ctx.stroke(); ctx.restore();
        if (p >= 1) arrow(ctx, yxp(0.5) + 24, yyp(5) - 4, yxp(0.5) + 24, yyp(5) + 52, C.accent, 5, 16);
        const f = ease(Math.max(0, Math.min(1, (T - t0 - 0.8) / 0.8)));   // 这个箭头飞到甲图的 M 上
        if (f > 0) { const x = yxp(0.5) + 24 + (jx(XM) - yxp(0.5) - 24) * f, y = yyp(5) + (jy(5) - yyp(5)) * f; arrow(ctx, x, y - 4 * (1 - f), x, y + 56, C.accent, 5, 16); }
        if (f >= 1) {                                               // 甲图：同侧法
          const x = jx(XM), y = jy(5);
          sameSide(ctx, x, y, true, 'rgba(184,29,44,.10)', Math.min(1, (T - t0 - 1.6) * 2));
          if (has('same', T)) { const q = sp(T - last('same', T).t, 0.4); arrow(ctx, x, y, x + 96 * q, y, C.ink, 5, 16); text(ctx, L`沿 $+x$`, x + 104, y + 8, { size: 22, color: C.ink, weight: 700, alpha: q }); }
          const w = last('sameWrong', T);
          if (w && !has('same', T) && T - w.t < 1.5) { const s = Math.sin((T - w.t) * 40) * 6 * (1 - (T - w.t) / 1.5); arrow(ctx, x + s, y, x - 90 + s, y, C.accent, 5, 16); }
        }
      }
    });
  }
  // B：M 往下拉到角度尺的 30°
  function drawBGraph(ctx, T) {
    if (!has('mx', T)) return;
    section(ctx, T, null, 'actC', () => {
      const t0 = last('mx', T).t, p = sp(T - t0, 0.5), x = jx(XM), R = RUL();
      dash(ctx, x, jy(5), x, jy(5) + (R - jy(5)) * p, C.accent, 2.5);
      ctx.save(); ctx.globalAlpha *= p; dot(ctx, x, R, 8, C.accent); ctx.restore();
      const a3 = Math.max(0, Math.min(1, (T - t0 - 2.4) * 2));   // 10 cm 那一点：高度 7.1，不是 5
      if (a3 > 0) { const x10 = jx(10); ctx.save(); ctx.globalAlpha *= a3; dot(ctx, x10, R, 6, C.ink3); dash(ctx, x10, R, x10, jy(yWave(10)), 'rgba(151,129,124,.7)'); dot(ctx, x10, jy(yWave(10)), 6, C.ink3); ctx.restore(); }
    });
  }
  // C：N 的箭头、走过的路（甲图上和小竖尺上画法一样）
  const CSEG = [[300, 360], [360, 450], [450, 540], [540, 570]];      // 每一笔转过的角度（N 的相位，度）
  function nPhase(T) {
    let th = 300;
    ['c1', 'c2', 'c3', 'c4'].forEach((id, i) => { const e = last(id, T); if (e) th = CSEG[i][0] + (CSEG[i][1] - CSEG[i][0]) * ease(Math.min(1, (T - e.t) / 1.0)); });
    return th;
  }
  function nTrack(ctx, T, cx, ymap, w = 5) {                        // 往上的两段在左边、往下的两段在右边，带箭头和编号
    ['c1', 'c2', 'c3', 'c4'].forEach((id, i) => {
      const e = last(id, T); if (!e) return;
      const k = ease(Math.min(1, (T - e.t) / 1.0)), a0 = CSEG[i][0], a1 = a0 + (CSEG[i][1] - a0) * k;
      const x = cx + (i < 2 ? -9 : 9), y0 = ymap(A * Math.sin(a0 * PI / 180)), y1 = ymap(A * Math.sin(a1 * PI / 180));
      ctx.save(); ctx.globalAlpha *= 0.85; arrow(ctx, x, y0, x, y1, C.blue, w, 12); ctx.restore();
      if (k > 0.5) text(ctx, '①②③④'[i], x + (i < 2 ? -17 : 17), (y0 + y1) / 2 + 6, { size: 16, color: C.blue, weight: 700, align: 'center' });
    });
  }
  function drawCGraph(ctx, T) {
    section(ctx, T, null, 'actD', () => {
      if (has('nup', T)) {
        const p = sp(T - last('nup', T).t, 0.4), x = jx(XN), y = jy(yWave(XN));
        sameSide(ctx, x, y, false, 'rgba(37,99,235,.10)', p);
        arrow(ctx, x, y, x + 80 * p, y, C.ink, 4, 14);
        if (!has('c1', T)) arrow(ctx, x, y, x, y - 58 * p, C.blue, 5, 16);
        text(ctx, L`$N$ 正准备往上振`, x + 26, y - 70, { size: 22, color: C.blue, weight: 700, alpha: p * (1 - fade(T, 'c1', 0.4)) });
        if (has('c1', T)) { nTrack(ctx, T, x, jy, 4); ctx.save(); ctx.globalAlpha *= 0.9; dot(ctx, x, jy(A * Math.sin(nPhase(T) * PI / 180)), 8, C.blue); ctx.restore(); }
      }
      if (has('m1', T)) {                                          // 甲图角度尺上 30° → 240° 的一段（金色：角度换算）
        const p = Math.min(1, (T - last('m1', T).t) / 1.2), R = RUL();   // 直接把尺子上 30° → 240° 这一段描粗
        ctx.save(); ctx.strokeStyle = C.gold; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(jx(XM), R); ctx.lineTo(jx(XM) + (jx(XN) - jx(XM)) * p, R); ctx.stroke(); ctx.restore();
        text(ctx, L`差 $210^\circ$`, jx(31), R - 14, { size: 21, color: C.gold, weight: 800, align: 'center', alpha: p });
      }
    });
  }
  // 右下：N 的振动图（乙图往右挪 0.7 s）；C 核对、D 拖框都在这张图上
  function drawNGraph(ctx, T) {
    if (!has('m2', T)) return;
    const t0 = last('m2', T).t, sh = 0.7 * ease(Math.min(1, Math.max(0, (T - t0 - 0.5) / 1.2)));
    grow(ctx, NX0 + 260, NYC, Math.min(1, (T - t0) * 3), () => {
      arrow(ctx, NX0, NYC, nxp(2.1) + 26, NYC, C.ink, 2, 10); arrow(ctx, NX0, NYC + 125, NX0, NYC - 130, C.ink, 2, 10);
      text(ctx, L`$t/\mathrm{s}$`, nxp(2.1) + 8, NYC + 28, { size: 20, color: C.ink });
      [0.5, 1.0, 1.4, 2.0].forEach(t => { ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(nxp(t), NYC - 5); ctx.lineTo(nxp(t), NYC + 5); ctx.stroke(); text(ctx, String(t), nxp(t) + 4, NYC + 28, { size: 19, color: C.ink2 }); });
      text(ctx, '10', NX0 - 10, nyp(10) + 7, { size: 19, color: C.ink2, align: 'right' }); text(ctx, '−10', NX0 - 10, nyp(-10) + 7, { size: 19, color: C.ink2, align: 'right' });
      const done = sh >= 0.699;
      ctx.save(); ctx.beginPath(); ctx.rect(NX0, NYC - 130, nxp(2.1) - NX0, 260); ctx.clip();
      ctx.strokeStyle = done ? C.blue : 'rgba(46,21,25,.5)'; ctx.lineWidth = 3; ctx.beginPath();
      for (let t = 0; t <= 2.1; t += 0.005) { const X = nxp(t), Y = nyp(yM(t - sh)); t === 0 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y); }
      ctx.stroke(); ctx.restore();
      text(ctx, done ? L`$N$ 的振动图（乙图往右挪 $0.7\,\mathrm{s}$）` : '把乙图往右挪…', NX0, NYC - 150, { size: 23, color: done ? C.blue : C.ink3, weight: 700 });
    });
    if (has('chk', T)) section(ctx, T, null, 'actD', () => {        // 核对两个点（进 D 就撤）
      const c0 = last('chk', T).t, p1 = Math.min(1, (T - c0) * 2), p2 = Math.min(1, (T - c0 - 0.8) * 2);
      if (p1 > 0) { ctx.save(); ctx.globalAlpha *= p1; dash(ctx, nxp(0.5), NYC, nxp(0.5), nyp(yN(0.5)), 'rgba(37,99,235,.6)'); dot(ctx, nxp(0.5), nyp(yN(0.5)), 7, C.blue); ctx.restore();
        text(ctx, L`$-5\sqrt{3}$ ✓`, nxp(0.5) + 12, nyp(yN(0.5)) + 30, { size: 21, color: C.blue, weight: 700, alpha: p1 }); }
      if (p2 > 0) { ctx.save(); ctx.globalAlpha *= p2; dash(ctx, nxp(1.4), NYC, nxp(1.4), nyp(yN(1.4)), 'rgba(37,99,235,.6)'); dot(ctx, nxp(1.4), nyp(yN(1.4)), 7, C.blue); ctx.restore();
        arrow(ctx, nxp(1.4) - 16, nyp(-5) - 6, nxp(1.4) - 16, nyp(-5) + 36, C.blue, 4, 12); }
    });
    if (has('band', T)) drawBand(ctx, T);
  }
  function pathLen(c) { let s = 0, p = yN(c - 0.15); for (let t = c - 0.15 + 0.002; t <= c + 0.15 + 1e-9; t += 0.002) { const q = yN(t); s += Math.abs(q - p); p = q; } return s; }
  function drawBand(ctx, T) {
    const a = Math.min(1, (T - last('band', T).t) * 2.5), c = bandC(T), x0 = nxp(c - 0.15), x1 = nxp(c + 0.15);
    ctx.save(); ctx.globalAlpha *= a;
    for (let t = 0; t <= 2.1 + 1e-9; t += 0.05) dot(ctx, nxp(t), nyp(yN(t)), 3.2, 'rgba(37,99,235,.5)');   // 频闪点：两端挤、中间稀
    ctx.fillStyle = 'rgba(184,116,10,.12)'; ctx.fillRect(x0, NYC - 125, x1 - x0, 250);
    ctx.strokeStyle = C.gold; ctx.lineWidth = 2; ctx.strokeRect(x0, NYC - 125, x1 - x0, 250);
    ctx.lineWidth = 5; ctx.beginPath();
    for (let t = c - 0.15; t <= c + 0.15; t += 0.004) { const X = nxp(t), Y = nyp(yN(t)); t === c - 0.15 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y); }
    ctx.stroke();
    const pieces = []; let ts = c - 0.15;                         // 竖着看：这 0.3 s 走过的路，过端点就折回来，并排画
    for (const e of [-0.2, 0.4, 1.0, 1.6, 2.2]) if (e > c - 0.15 && e < c + 0.15) { pieces.push([ts, e]); ts = e; }
    pieces.push([ts, c + 0.15]);
    pieces.forEach(([p, q], i) => { ctx.strokeStyle = C.gold; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(NX0 - 46 - i * 12, nyp(yN(p))); ctx.lineTo(NX0 - 46 - i * 12, nyp(yN(q))); ctx.stroke(); });
    ctx.restore();
    if (!has('half', T)) text(ctx, L`←→ 拖动 $0.3\,\mathrm{s}$ 的框`, nxp(1.65), NYC + 160, { size: 20, color: C.gold, align: 'center', alpha: a * 0.9 });
    if (has('half', T)) {
      const p = sp(T - last('half', T).t, 0.4), xc = nxp(c);
      ctx.save(); ctx.globalAlpha *= p; ctx.strokeStyle = C.gold; ctx.lineWidth = 3; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.moveTo(xc, NYC - 125); ctx.lineTo(xc, NYC + 125); ctx.stroke(); ctx.restore();
      text(ctx, L`$0.15\,\mathrm{s}$`, xc - 6, NYC + 158, { size: 21, color: C.gold, weight: 700, align: 'right', alpha: p });
      text(ctx, L`$0.15\,\mathrm{s}$`, xc + 6, NYC + 158, { size: 21, color: C.gold, weight: 700, align: 'left', alpha: p });
    }
  }

  // 左下演算卡：标题写当前选项，推导一行一行出现（往上浮 6 像素淡入）
  function line(ctx, T, ev0, s, i, { color = C.ink, weight = 500, size = 24, x = CARD.x + 30, delay = 0 } = {}) {
    if (!ev0) return;
    const a = Math.max(0, Math.min(1, (T - ev0.t - delay) * 2.5)); if (a <= 0) return;
    ctx.save(); ctx.translate(0, 6 * (1 - a)); text(ctx, s, x, CARD.y + 96 + i * 42, { size, color, weight, alpha: a }); ctx.restore();
  }
  function drawCard(ctx, T) {
    const k = fade(T, 'actA', 0.6); if (k < 0.01) return;
    grow(ctx, CARD.x + CARD.w / 2, CARD.y + CARD.h / 2, k, () => {
      card(ctx, CARD.x, CARD.y, CARD.w, CARD.h);
      const heads = [L`A　传播方向`, L`B　$M$ 的位置`, L`C　$N$ 在 $1.4\,\mathrm{s}$`, L`D　最小路程`];
      ['actA', 'actB', 'actC', 'actD'].forEach((t, i) => section(ctx, T, t, ['actB', 'actC', 'actD', null][i], () => {
        text(ctx, heads[i], CARD.x + 30, CARD.y + 48, { size: 25, color: C.ink, weight: 800 });
        [drawCardA, drawCardB, drawCardC, drawCardD][i](ctx, T);
      }));
    });
  }
  function drawCardA(ctx, T) {
    const e = t => last(t, T);
    line(ctx, T, e('yv'), L`$0.3\,\mathrm{s}\leftrightarrow 90^\circ$，$0.6\,\mathrm{s}\leftrightarrow 180^\circ$`, 0);
    line(ctx, T, e('yv'), L`所以 $0.5\,\mathrm{s}\leftrightarrow 150^\circ$`, 1, { delay: 0.4 });
    line(ctx, T, e('yv'), L`$y=10\sin 150^\circ=10\sin 30^\circ=5\,\mathrm{cm}$`, 2, { delay: 0.8 });
    line(ctx, T, e('dir'), L`$0.5\,\mathrm{s}$ 时 $M$ 正往下振`, 3, { color: C.accent, weight: 700 });
    line(ctx, T, e('same'), L`同侧法 → 沿 $+x$ 传播`, 5, { weight: 700 });
    line(ctx, T, e('same'), 'A 说沿负方向：错', 6, { color: C.accent, weight: 800, delay: 0.4 });
  }
  function drawCardB(ctx, T) {
    const e = t => last(t, T);
    line(ctx, T, e('rx'), L`$80\,\mathrm{cm}\leftrightarrow 360^\circ$，每 $30^\circ\leftrightarrow \tfrac{20}{3}\,\mathrm{cm}$`, 0);
    line(ctx, T, e('mx'), L`$y=5=10\sin 30^\circ$ → $M$ 在 $30^\circ$`, 1);
    line(ctx, T, e('mx'), L`$x_M=\tfrac{20}{3}\,\mathrm{cm}\approx 6.7\,\mathrm{cm}$`, 2, { delay: 0.6, weight: 700 });
    line(ctx, T, e('mx'), L`（$10\,\mathrm{cm}\leftrightarrow 45^\circ$，$10\sin 45^\circ\approx 7.1$，不是 $5$）`, 3, { delay: 2.4, color: C.ink3, size: 22 });
    line(ctx, T, e('mx'), L`B 说 $10\,\mathrm{cm}$：错`, 5, { color: C.accent, weight: 800, delay: 1.2 });
  }
  const CLINE = [L`① $-5\sqrt{3}$ → 平衡位置：$60^\circ$，$0.2\,\mathrm{s}$`, L`② 平衡位置 → 波峰：$90^\circ$，$0.3\,\mathrm{s}$`, L`③ 波峰 → 平衡位置：$90^\circ$，$0.3\,\mathrm{s}$`, L`④ 还剩 $0.1\,\mathrm{s}=30^\circ$：$y=-5\,\mathrm{cm}$`];
  function drawCardC(ctx, T) {
    const e = t => last(t, T);
    if (e('c1')) {                                                  // 小竖尺 + 时间账
      let used = 0; ['c1', 'c2', 'c3', 'c4'].forEach((id, i) => { if (e(id)) used += [0.2, 0.3, 0.3, 0.1][i]; });
      line(ctx, T, e('c1'), L`从 $0.5\,\mathrm{s}$ 走到 $1.4\,\mathrm{s}$，共 $0.9\,\mathrm{s}$`, -0.3, { x: CARD.x + 130, size: 22, color: C.ink2 });
      text(ctx, L`已用 $${used.toFixed(1)}\,\mathrm{s}$`, CARD.x + CARD.w - 26, CARD.y + 48, { size: 23, color: C.gold, weight: 800, align: 'right' });
      ctx.save(); ctx.globalAlpha *= fade(T, 'c1', 0.4);
      ctx.strokeStyle = C.ink3; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(LX, LYC - LK * 11); ctx.lineTo(LX, LYC + LK * 11); ctx.stroke();
      [10, 0, -10].forEach(v => { ctx.beginPath(); ctx.moveTo(LX - 6, LYC - v * LK); ctx.lineTo(LX + 6, LYC - v * LK); ctx.stroke(); });
      nTrack(ctx, T, LX, v => LYC - v * LK, 4);
      dot(ctx, LX, LYC - A * Math.sin(nPhase(T) * PI / 180) * LK, 9, C.blue);
      ctx.restore();
      ['c1', 'c2', 'c3', 'c4'].forEach((id, i) => line(ctx, T, e(id), CLINE[i], 1 + i * 0.95, { x: CARD.x + 130, size: 22 }));
      if (e('c4')) line(ctx, T, e('c4'), L`$1.4\,\mathrm{s}$ 时 $N$ 往下振，C 说往上：错`, 5, { x: CARD.x + 130, color: C.accent, weight: 800, size: 22, delay: 1.0 });
    }
    line(ctx, T, e('m1'), L`验算：$M$ 在 $30^\circ$，$N$ 在 $240^\circ$，差 $210^\circ=\tfrac{7}{12}$ 圈`, 6.2, { size: 21, color: C.ink2 });
    line(ctx, T, e('m1'), L`$N$ 比 $M$ 晚 $\tfrac{7}{12}\times 1.2\,\mathrm{s}=0.7\,\mathrm{s}$`, 7.1, { size: 21, color: C.ink2, delay: 0.6 });
    line(ctx, T, e('chk'), L`$y_N=10\sin\!\left[\tfrac{5\pi}{3}(t-0.7)\right]$，$t=1.4\,\mathrm{s}$ 时 $=-5\,\mathrm{cm}$ ✓`, 8.0, { size: 21, color: C.blue, delay: 0.8 });
  }
  function drawCardD(ctx, T) {
    const e = t => last(t, T);
    if (e('band')) line(ctx, T, e('band'), L`这 $0.3\,\mathrm{s}$ 走了 $${pathLen(bandC(T)).toFixed(1)}\,\mathrm{cm}$`, 0, { color: C.gold, weight: 800, size: 26 });
    line(ctx, T, e('maxseen'), L`跨平衡位置时最长：$10\sqrt{2}\approx 14.1\,\mathrm{cm}$`, 1, { color: C.ink3, size: 22 });
    line(ctx, T, e('half'), L`最小：端点两侧各 $0.15\,\mathrm{s}$`, 2.4);
    line(ctx, T, e('half'), L`$0.15\,\mathrm{s}\div 1.2\,\mathrm{s}=\tfrac{1}{8}$ 圈 $\leftrightarrow 45^\circ$`, 3.4, { delay: 0.4 });
    line(ctx, T, e('calc'), L`某处：$y=10\sin 45^\circ=5\sqrt{2}\,\mathrm{cm}$`, 4.4);
    line(ctx, T, e('calc'), L`到端点 $10-5\sqrt{2}$，来回两趟：`, 5.4, { delay: 0.5 });
    line(ctx, T, e('calc'), L`$s=2(10-5\sqrt{2})=20-10\sqrt{2}\approx 5.9\,\mathrm{cm}$`, 6.6, { color: C.green, weight: 800, size: 25, delay: 1.0 });
    line(ctx, T, e('calc'), 'D 对', 7.7, { color: C.green, weight: 800, delay: 1.4 });
  }

  function render(ctx, T, { hint }) {
    GYC = 470 - 116 * collapsed(T);                                 // 题干收起，两张图跟着上移
    drawJia(ctx, T); drawYi(ctx, T);
    drawRulerYi(ctx, T); drawRulerJia(ctx, T);
    drawAGraph(ctx, T); drawBGraph(ctx, T); drawCGraph(ctx, T);
    drawNGraph(ctx, T); drawCard(ctx, T);
    drawStem(ctx, T);                                               // 题干最后画：展开时盖在最上面
    if (hint > 0) drawHint(ctx, T, Math.min(1, hint));
  }
  function drawHint(ctx, T, k) {
    const pulse = 0.5 + 0.5 * Math.sin(T * 4);
    const ring = (x, y, r) => { ctx.save(); ctx.strokeStyle = `rgba(184,29,44,${0.35 * k * (0.4 + 0.6 * pulse)})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, r + 10 * pulse, 0, 2 * PI); ctx.stroke(); ctx.restore(); };
    const ghost = pts => { ctx.save(); ctx.strokeStyle = `rgba(184,29,44,${0.25 * k})`; ctx.lineWidth = 5; ctx.setLineDash([10, 12]); ctx.lineDashOffset = -T * 40; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); ctx.restore(); };
    const id = api.stepId, R = RUL();
    if (id === 'q') ring(700, 400, 50);
    if (id === 'g1') ghost([[JX0, GYC], [jx(80), GYC]]);
    if (id === 'g2') ghost([[YX0, GYC], [yxp(1.2), GYC]]);
    if (id === 't05') ring(yxp(0.5), GYC, 30);
    if (id === 'ang') ghost([[YX0, R], [yxp(1.2), R]]);
    if (id === 'yv' || id === 'dir') ring(yxp(0.5), yyp(5), 24);
    if (id === 'same') ghost([[jx(XM) + 10, jy(5) + 40], [jx(XM) + 120, jy(5) + 40]]);
    if (id === 'rx') ghost([[JX0, R], [jx(80), R]]);
    if (id === 'mx') ring(jx(XM), jy(5), 24);
    if (id === 'nup') ring(jx(XN), jy(yWave(XN)), 24);
    if (['c1', 'c2', 'c3', 'c4'].includes(id)) ring(LX, LYC, 40);
    if (id === 'm1') ring((jx(XM) + jx(XN)) / 2, R, 40);
    if (id === 'm2') ghost([[NX0 + 100, NYC], [NX0 + 300, NYC]]);
    if (id === 'chk' || id === 'band' || id === 'half' || id === 'calc') ring(nxp(1.0), NYC, 40);
    if (id === 'slide') ghost([[nxp(bandC(T)), NYC + 80], [nxp(1.0), NYC + 80]]);
  }

  // ── 翻页笔代做：和手指一样的路径 ──
  const tapAt = (x, y) => [{ at: 0, type: 'down', x, y }, { at: 0.08, type: 'up', x, y }];
  const path = (pts, dur) => { const n = Math.max(8, Math.round(dur * 60)), out = [{ at: 0, type: 'down', x: pts(0)[0], y: pts(0)[1] }];
    for (let k = 1; k <= n; k++) { const [x, y] = pts(k / n); out.push({ at: dur * k / n, type: 'move', x, y }); }
    const [xe, ye] = pts(1); out.push({ at: dur + 0.02, type: 'up', x: xe, y: ye }); return out; };
  const seg = (x0, y0, x1, y1, dur = 0.5) => path(q => [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q], dur);
  const Wr = (id, write) => ({ id, kind: 'write', write, hint: '在右边板书区点一下，写下这一条' });
  const acts = [
    { name: '读题', steps: [
      { id: 'q', hint: '点一下黑板，出题干', auto: () => tapAt(700, 420) },
      { id: 'g1', hint: '横划一笔：画出甲图', note: '「这张图横轴是什么？」', auto: () => seg(JX0, GYC, jx(80), GYC) },
      { id: 'g2', hint: '再横划一笔：画出乙图', note: '「这张呢？画的是谁？」', auto: () => seg(YX0, GYC, yxp(1.2), GYC) },
    ] },
    { name: 'A　传播方向', steps: [
      { id: 't05', hint: L`在乙图上点一下：找 $0.5\,\mathrm{s}$`, note: L`「波形图是 $0.5\,\mathrm{s}$ 拍的，到 $M$ 的振动图上找 $0.5\,\mathrm{s}$」`, auto: () => tapAt(yxp(0.5), GYC + 60) },
      { id: 'ang', hint: '在乙图横轴下面横划一笔：时间换成角度', note: L`$0.3\,\mathrm{s}$ 就像 $\sin$ 里的 $90^\circ$，$0.6\,\mathrm{s}$ 就像 $180^\circ$`, auto: () => seg(YX0, RUL(), yxp(1.2), RUL(), 0.7) },
      { id: 'yv', hint: L`点红线：$0.5\,\mathrm{s}$ 时纵轴是多少`, note: L`$0.5\,\mathrm{s}\leftrightarrow 150^\circ$，$\sin 150^\circ=\sin 30^\circ=\tfrac{1}{2}$ → $5\,\mathrm{cm}$`, auto: () => tapAt(yxp(0.5), yyp(5)) },
      { id: 'dir', hint: '点那个红点：它接下来往哪走', note: L`过了 $0.3\,\mathrm{s}$ 的波峰，$0.5\,\mathrm{s}$ 正往下振`, auto: () => tapAt(yxp(0.5), yyp(5)) },
      { id: 'same', hint: L`在甲图 $M$ 旁边横划一笔：画传播方向`, note: '同侧法：传播箭头和振动箭头画在曲线同一侧', auto: () => seg(jx(XM) + 10, jy(5) + 30, jx(XM) + 130, jy(5) + 30, 0.4) },
      Wr('wA', L`A：乙图横轴换成角度，$0.3\,\mathrm{s}\leftrightarrow 90^\circ$，$0.6\,\mathrm{s}\leftrightarrow 180^\circ$，$0.5\,\mathrm{s}\leftrightarrow 150^\circ$；$y=10\sin 150^\circ=5\,\mathrm{cm}$，$M$ 正往下振；同侧法 → 沿 $+x$ 传播。`),
    ] },
    { name: 'B　M 的位置', steps: [
      { id: 'rx', hint: '在甲图横轴下面横划一笔：位置换成角度', note: L`$80\,\mathrm{cm}$ 一个波长 $\leftrightarrow 360^\circ$，每 $30^\circ\leftrightarrow\tfrac{20}{3}\,\mathrm{cm}$`, auto: () => seg(JX0, RUL(), jx(80), RUL(), 0.7) },
      { id: 'mx', hint: L`点 $M$`, note: L`$y=5=10\sin 30^\circ$ → $M$ 在 $30^\circ$ → $\tfrac{20}{3}\,\mathrm{cm}$`, auto: () => tapAt(jx(XM), jy(5)) },
      Wr('wB', L`B：甲图 $80\,\mathrm{cm}\leftrightarrow 360^\circ$；$y=10\sin 30^\circ=5$，$M$ 在 $30^\circ$，$x_M=\tfrac{20}{3}\,\mathrm{cm}$。`),
    ] },
    { name: 'C　N 在 1.4 s', steps: [
      { id: 'nup', hint: L`点 $N$`, note: L`同侧法：$N$ 正准备往上振`, auto: () => tapAt(jx(XN), jy(yWave(XN))) },
      { id: 'c1', hint: L`点一下：$N$ 先走到平衡位置`, note: L`$-5\sqrt{3}=10\sin(-60^\circ)$：转 $60^\circ$ 用 $0.2\,\mathrm{s}$`, auto: () => tapAt(400, 820) },
      { id: 'c2', hint: '点一下：再到波峰', note: L`$90^\circ$，$0.3\,\mathrm{s}$`, auto: () => tapAt(400, 820) },
      { id: 'c3', hint: '点一下：回到平衡位置', note: L`$90^\circ$，$0.3\,\mathrm{s}$`, auto: () => tapAt(400, 820) },
      { id: 'c4', hint: L`点一下：还剩 $0.1\,\mathrm{s}$`, note: L`$0.1\,\mathrm{s}=30^\circ$，$y=-5\,\mathrm{cm}$，往下 → C 错`, auto: () => tapAt(400, 820) },
      { id: 'm1', hint: '点一下：用数学方法再验一遍', note: L`$M$ 在 $30^\circ$，$N$ 在 $240^\circ$，$N$ 比 $M$ 晚 $0.7\,\mathrm{s}$`, auto: () => tapAt((jx(XM) + jx(XN)) / 2, RUL()) },
      { id: 'm2', hint: '在右下角往右划一笔：把乙图往右挪', note: L`挪 $0.7\,\mathrm{s}$，就是 $N$ 的振动图`, auto: () => seg(NX0 + 100, NYC, NX0 + 320, NYC, 0.5) },
      { id: 'chk', hint: L`点 $N$ 的振动图：核对 $0.5\,\mathrm{s}$ 和 $1.4\,\mathrm{s}$`, auto: () => tapAt(nxp(1.0), NYC + 40) },
      Wr('wC', L`C：$N$ 正往上振；$0.9\,\mathrm{s}=0.2+0.3+0.3+0.1$ → $1.4\,\mathrm{s}$ 时 $y=-5\,\mathrm{cm}$，往下振。验算：$N$ 比 $M$ 晚 $0.7\,\mathrm{s}$。`),
    ] },
    { name: 'D　最小路程', steps: [
      { id: 'band', hint: L`点 $N$ 的振动图：放一个 $0.3\,\mathrm{s}$ 的框`, note: L`「同样 $0.3\,\mathrm{s}$，走的路一样长吗？」`, auto: () => tapAt(nxp(1.0), NYC + 40) },
      { id: 'slide', hint: '左右拖动这个框，拖到端点（波峰或波谷）上松手', note: '靠近端点慢，靠近平衡位置快', auto: (c, T) => { const x0 = nxp(bandC(T)); return path(q => [x0 + (nxp(1.0) - x0) * q, NYC + 60], 1.2); } },
      { id: 'half', hint: L`点一下：拆成 $0.15+0.15$`, note: L`$0.15\,\mathrm{s}=\tfrac{T}{8}\leftrightarrow 45^\circ$`, auto: () => tapAt(nxp(1.0), NYC) },
      { id: 'calc', hint: '点一下：算出来', note: L`$2\times(10-10\sin 45^\circ)=20-10\sqrt{2}$ → D 对`, auto: () => tapAt(nxp(1.0), NYC) },
      Wr('wD', L`D：最小路程在端点两侧各 $0.15\,\mathrm{s}$；$0.15\,\mathrm{s}=\tfrac{T}{8}\leftrightarrow 45^\circ$；$s=2(10-10\sin 45^\circ)=20-10\sqrt{2}\,\mathrm{cm}$。`),
    ] },
  ];

  return { acts, sim, render, hit, grab, drag, release, tap, stroke, erase, truncate, onStep, notesX: 1460, attach(x) { api = x; } };
}
