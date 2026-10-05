// 「例题 · 第五讲 39 页变式训练2」黑板：按小蔡的解题思路逐步演示，画面跟着老师的手走。
//   读题：点一下出题干；划两笔画出甲（t = 0.5 s 的波形图）、乙（M 的振动图）
//   A：在乙图找 0.5 s → 横轴换成角度（0.3 s↔90°，0.6 s↔180°，0.5 s↔150°）→ y = 10·sin150° = 5 → M 正往下振 → 甲图同侧法 → 沿 +x，A 错
//   B：甲图横轴也换成角度（80 cm↔360°，每 30°↔20/3 cm）→ M 在 30° → x_M = 20/3 cm，B 错
//   C：同侧法看出 N 正往上振 → 0.9 s 拆成 0.2 + 0.3 + 0.3 + 0.1 → 1.4 s 时 y = −5、往下，C 错；
//      再用数学方法验：N 比 M 晚 210°/360° × 1.2 s = 0.7 s，把乙图往右挪 0.7 s 就是 N 的振动图
//   D：最小路程在端点两侧：各 0.15 s = T/8 ↔ 45° → s = 2(10 − 10·sin45°) = 20 − 10√2，D 对
// 判方向一律用同侧法（小蔡定），不用平移。
// 画面 = 时间 T 的函数：每个动作记成一个带时刻的事件，倒带 = 时间往回拨，擦除 = 退回到那样东西出现之前。
const PI = Math.PI;
const C = { accent: '#B81D2C', deep: '#8C2A2C', ink: '#2E1519', ink2: '#5E4A47', ink3: '#97817C', tint: '#F5DCC4', line: '#EFC0B8', gold: '#C27C0E', blue: '#2563eb', green: '#2f9e5f' };
const FONT = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';

// 题目里的数
const A = 10, LAM = 80, TP = 1.2;                                   // 振幅 cm、波长 cm、周期 s
const XM = 20 / 3, XN = 160 / 3;                                    // M、N 的平衡位置（cm）
const yWave = x => A * Math.sin(2 * PI * x / LAM);                  // 甲：t = 0.5 s 的波形
const yM = t => A * Math.sin(2 * PI * t / TP);                      // 乙：M 的振动
const yN = t => A * Math.sin(2 * PI * (t - 0.7) / TP);              // N 的振动 = M 晚 0.7 s

// 版面（黑板 1920×1080，右侧 1460 起是板书区）
const GYC = 470, GK = 11;                                           // 甲乙两图的中线、每 cm 多少像素
const JX0 = 110, JPX = 540 / 80;                                    // 甲：x = 0 的位置、每 cm 多少像素
const YX0 = 800, YPX = 540 / 1.2;                                   // 乙：t = 0 的位置、每秒多少像素
const RUL = 612;                                                    // 两把角度尺的高度
const NX0 = 800, NPX = 580 / 2.1, NYC = 880, NK = 8;                // 底部右侧：N 的振动图（0~2.1 s）
const LX = 150, LYC = 880, LK = 9;                                  // 底部左侧：N 的小竖尺
const jx = x => JX0 + x * JPX, jy = y => GYC - y * GK;
const yxp = t => YX0 + t * YPX, yyp = y => GYC - y * GK;
const nxp = t => NX0 + t * NPX, nyp = y => NYC - y * NK;
const inJia = (x, y) => x > JX0 - 40 && x < jx(80) + 40 && y > GYC - 150 && y < GYC + 150;
const inYi = (x, y) => x > YX0 - 40 && x < yxp(1.2) + 40 && y > GYC - 150 && y < GYC + 150;

export function ex2Board() {
  let api = null;
  let ev = [];                                                      // { t, type, ... }
  let band = { c: 0.35, drag: false, dx: 0, x0: 0, y0: 0, moved: false };                       // D：0.3 s 窗口的中心时刻
  const last = (type, T) => { let r = null; for (const e of ev) if (e.type === type && e.t <= T) r = e; return r; };
  const has = (type, T) => !!last(type, T);
  const sp = (t, resp = 0.45) => { if (t <= 0) return 0; const w = 2 * PI / resp; return 1 - (1 + w * t) * Math.exp(-w * t); };
  const fade = (T, type, resp = 0.6) => { const e = last(type, T); return e ? sp(T - e.t, resp) : 0; };
  const lin = (T, type, dur) => { const e = last(type, T); return e ? Math.max(0, Math.min(1, (T - e.t) / dur)) : 0; };
  const ease = p => p * p * (3 - 2 * p);
  const push = (T, type, extra = {}) => ev.push({ t: T, type, ...extra });

  // ── 手势 ──
  const bandC = T => band.drag ? band.c : (last('bandpos', T)?.c ?? 0.35);
  function hit(x, y, T) {
    if ((api.stepId === 'slide' || has('bandpos', T)) && has('band', T) && !has('half', T)) {
      const c = bandC(T); if (Math.abs(x - nxp(c)) < 0.15 * NPX + 30 && y > NYC - 110 && y < NYC + 110) return 'band';
    }
    return null;
  }
  function grab(h, x, y) { if (h === 'band') { band.dx = x - nxp(bandC(api.T)); band.c = bandC(api.T); band.drag = true; band.x0 = x; band.y0 = y; band.moved = false; } }
  function drag(h, x) { if (h === 'band' && Math.abs(x - band.x0) > 12) band.moved = true; if (h === 'band' && band.moved) band.c = Math.max(0.15, Math.min(1.95, (x - band.dx - NX0) / NPX)); }
  function release(h, T) {
    if (h !== 'band') return;
    band.drag = false;
    if (!band.moved) { tap2(band.x0, band.y0, T); return; }               // 手指没怎么动：当成点了一下
    let c = band.c;
    const ext = [0.4, 1.0, 1.6].find(e => Math.abs(c - e) < 0.12);          // 靠近端点 → 吸到端点正中
    if (ext !== undefined) c = ext;
    push(T, 'bandpos', { c });
    if (Math.abs(yN(c)) < 1.5 && !has('maxseen', T)) push(T, 'maxseen');
    if (ext !== undefined && api.stepId === 'slide') api.done('slide');
  }
  function tap(x, y, T) {
    const st = api.stepId;
    if (x > 1420) return;
    if (st === 'q') { push(T, 'q'); api.done('q'); }
    if (st === 't05' && inYi(x, y)) { push(T, 't05'); api.done('t05'); }
    if (st === 'yv' && Math.abs(x - yxp(0.5)) < 70 && inYi(x, y)) { push(T, 'yv'); api.done('yv'); }
    if (st === 'dir' && Math.hypot(x - yxp(0.5), y - yyp(5)) < 90) { push(T, 'dir'); api.done('dir'); }
    if (st === 'mx' && Math.hypot(x - jx(XM), y - jy(5)) < 80) { push(T, 'mx'); api.done('mx'); }
    if (st === 'nup' && Math.hypot(x - jx(XN), y - jy(yWave(XN))) < 80) { push(T, 'nup'); api.done('nup'); }
    if (['c1', 'c2', 'c3', 'c4'].includes(st)) { push(T, st); api.done(st); if (st === 'c4') push(T, 'stampC'); }
    if (st === 'm1') { push(T, 'm1'); api.done('m1'); }
    if (st === 'chk' && x > NX0 - 40 && y > NYC - 130) { push(T, 'chk'); api.done('chk'); }
    if (st === 'band' && x > NX0 - 40 && y > NYC - 130) { push(T, 'band'); api.done('band'); }
    if (st === 'half') { push(T, 'half'); api.done('half'); }
    if (st === 'calc') { push(T, 'calc'); api.done('calc'); }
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
    if (st === 'm2' && dx > 70 && x0 > NX0 - 120 && y0 > NYC - 200) { push(T, 'm2'); api.done('m2'); return; }
  }
  function onStep(a, s, T, fromTruncate) {
    if (fromTruncate) return;
    if (a === 2 && s === 0 && !has('actB', T)) push(T, 'actB');
    if (a === 3 && s === 0 && !has('actC', T)) push(T, 'actC');
    if (a === 4 && s === 0 && !has('actD', T)) push(T, 'actD');
  }
  function erase(path, T) {                                         // 擦哪儿就退回到那样东西出现之前
    const e = t => last(t, T), pick = [];
    const near = (x, y, r) => path.some(([px, py]) => Math.hypot(px - x, py - y) < r);
    if (e('m2') && path.some(([px, py]) => px > NX0 - 40 && py > NYC - 130)) pick.push(e('m2').t);
    if (e('c1') && path.some(([px, py]) => px < 720 && py > 700)) pick.push(e('c1').t);
    if (e('same') && near(jx(XM), jy(5), 140)) pick.push(e('same').t);
    if (e('g2') && path.some(([px, py]) => inYi(px, py))) pick.push(e('g2').t);
    if (e('g1') && path.some(([px, py]) => inJia(px, py))) pick.push(e('g1').t);
    return pick.length ? Math.min(...pick) : null;
  }
  function truncate(t) { ev = ev.filter(e => e.t <= t); band = { c: last('bandpos', t)?.c ?? 0.35, drag: false, dx: 0, x0: 0, y0: 0, moved: false }; }
  function sim() {}

  // ── 画 ──
  function arrow(ctx, x0, y0, x1, y1, col, w = 5, head = 16) {
    const L = Math.hypot(x1 - x0, y1 - y0); if (L < 4) return;
    const ux = (x1 - x0) / L, uy = (y1 - y0) / L, hl = Math.min(head, L * 0.6);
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
  const dash = (ctx, x0, y0, x1, y1, col = 'rgba(184,29,44,.55)', w = 2) => { ctx.save(); ctx.setLineDash([6, 6]); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.restore(); };
  const dot = (ctx, x, y, r, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * PI); ctx.fill(); };
  function stamp(ctx, x, y, ok, T, type) {                          // 选项前盖章：从大到小压下去
    const e = last(type, T); if (!e) return;
    const k = sp(T - e.t, 0.35), s = 1 + 0.8 * (1 - k);
    ctx.save(); ctx.globalAlpha = Math.min(1, (T - e.t) * 6); ctx.translate(x, y); ctx.scale(s, s);
    ctx.strokeStyle = ok ? C.green : C.accent; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 17, 0, 2 * PI); ctx.stroke();
    ctx.fillStyle = ok ? C.green : C.accent; ctx.font = `800 24px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText(ok ? '✓' : '✗', 0, 9); ctx.restore();
  }

  // 题干卡
  function drawStem(ctx, T) {
    const k = fade(T, 'q', 0.5); if (k < 0.01) return;
    ctx.save(); ctx.globalAlpha = k; ctx.translate(0, -16 * (1 - k));
    ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.strokeStyle = C.tint; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(60, 70, 1345, 178, 18); ctx.fill(); ctx.stroke();
    const line = (s, y, i) => text(ctx, s, 90, y, { size: 23, color: C.ink, alpha: Math.min(1, (T - last('q', T).t) * 3 - i * 0.6) });
    const q0 = last('q', T).t;
    const tt = has('t05', T) ? '\\textcolor{#B81D2C}{\\boldsymbol{t=0.5\\,\\mathrm{s}}}' : 't=0.5\\,\\mathrm{s}';
    text(ctx, `如图所示，图甲为一列简谐波在 $${tt}$ 时的波形图，$M$、$N$ 为简谐波上的两个质点，图乙为质点 $M$ 的振动图像。`, 90, 108, { size: 23, color: C.ink, alpha: Math.min(1, (T - q0) * 3) });
    line('下列说法正确的是（　）', 142, 0.5);
    const opts = [['A．波沿 $x$ 轴负方向传播', 120, 188], ['B．质点 $M$ 的平衡位置坐标 $x_M=10\\,\\mathrm{cm}$', 760, 188], ['C．$t=1.4\\,\\mathrm{s}$ 时，质点 $N$ 的振动方向沿 $y$ 轴正方向', 120, 228], ['D．质点 $N$ 在任意 $0.3\\,\\mathrm{s}$ 内的路程最小为 $(20-10\\sqrt{2})\\,\\mathrm{cm}$', 760, 228]];
    opts.forEach(([s, x, y], i) => text(ctx, s, x, y, { size: 22, color: C.ink2, alpha: Math.min(1, (T - q0) * 3 - 1 - i * 0.25) }));
    stamp(ctx, 96, 181, false, T, 'stampA'); stamp(ctx, 736, 181, false, T, 'stampB'); stamp(ctx, 96, 221, false, T, 'stampC'); stamp(ctx, 736, 221, true, T, 'stampD');
    ctx.restore();
  }

  // 甲、乙两张图（一支笔画出来）
  function axes(ctx, x0, x1, p, xl, title) {
    ctx.save(); ctx.strokeStyle = C.ink; ctx.lineWidth = 2;
    const L = Math.min(1, p / 0.25);
    arrow(ctx, x0, GYC, x0 + (x1 + 40 - x0) * L, GYC, C.ink, 2, 12);
    arrow(ctx, x0, GYC + 140, x0, GYC + 140 - 290 * L, C.ink, 2, 12);
    if (p > 0.25) { text(ctx, '$y/\\mathrm{cm}$', x0 + 10, GYC - 140, { size: 18, color: C.ink }); text(ctx, xl, x1 + 30, GYC + 26, { size: 18, color: C.ink }); text(ctx, title, (x0 + x1) / 2, GYC + 214, { size: 22, color: C.ink, weight: 600, align: 'center' }); }
    ctx.restore();
  }
  function curve(ctx, f, x0, x1, p, col, w = 3) {                   // 只画到 p 那么长（画出来的动画）
    const xe = x0 + (x1 - x0) * p; if (xe <= x0) return;
    ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
    for (let x = x0; x <= xe; x += 2) { const y = f(x); x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    ctx.stroke(); ctx.restore();
  }
  function drawJia(ctx, T) {
    const p = lin(T, 'g1', 1.4); if (p <= 0) return;
    axes(ctx, JX0, jx(80), p, '$x/\\mathrm{cm}$', '甲　$t=0.5\\,\\mathrm{s}$ 的波形图');
    const q = ease(Math.min(1, Math.max(0, (p - 0.25) / 0.6)));
    curve(ctx, X => jy(yWave((X - JX0) / JPX)), JX0, jx(80), q, '#d23c78');
    if (p > 0.85) {
      const a = Math.min(1, (p - 0.85) / 0.15);
      ctx.save(); ctx.globalAlpha = a;
      text(ctx, '10', JX0 - 12, jy(10) + 6, { size: 17, align: 'right', color: C.ink }); text(ctx, '−10', JX0 - 12, jy(-10) + 8, { size: 17, align: 'right', color: C.ink });
      text(ctx, '40', jx(40), GYC + 24, { size: 17, align: 'center', color: C.ink }); text(ctx, '80', jx(80), GYC - 10, { size: 17, align: 'center', color: C.ink });
      dash(ctx, JX0, jy(10), jx(20), jy(10), 'rgba(210,60,120,.45)'); dash(ctx, JX0, jy(-10), jx(60), jy(-10), 'rgba(210,60,120,.45)');
      dash(ctx, JX0, jy(5), jx(XM), jy(5), 'rgba(210,60,120,.45)'); dash(ctx, JX0, jy(yWave(XN)), jx(XN), jy(yWave(XN)), 'rgba(210,60,120,.45)');
      text(ctx, '5', JX0 - 12, jy(5) + 6, { size: 17, align: 'right', color: C.ink }); text(ctx, '−5√3', JX0 - 12, jy(yWave(XN)) - 2, { size: 17, align: 'right', color: C.ink });
      dot(ctx, jx(XM), jy(5), 6, C.ink); text(ctx, '$M$', jx(XM) + 8, jy(5) - 8, { size: 20, color: C.ink, weight: 700 });
      dot(ctx, jx(XN), jy(yWave(XN)), 6, C.ink); text(ctx, '$N$', jx(XN) + 8, jy(yWave(XN)) - 6, { size: 20, color: C.ink, weight: 700 });
      ctx.restore();
    }
  }
  function drawYi(ctx, T) {
    const p = lin(T, 'g2', 1.4); if (p <= 0) return;
    axes(ctx, YX0, yxp(1.2), p, '$t/\\mathrm{s}$', '乙　$M$ 的振动图');
    const q = ease(Math.min(1, Math.max(0, (p - 0.25) / 0.6)));
    curve(ctx, X => yyp(yM((X - YX0) / YPX)), YX0, yxp(1.2), q, '#d23c78');
    if (p > 0.85) {
      ctx.save(); ctx.globalAlpha = Math.min(1, (p - 0.85) / 0.15);
      text(ctx, '10', YX0 - 12, yyp(10) + 6, { size: 17, align: 'right', color: C.ink }); text(ctx, '−10', YX0 - 12, yyp(-10) + 6, { size: 17, align: 'right', color: C.ink });
      text(ctx, '0.6', yxp(0.6), GYC + 24, { size: 17, align: 'center', color: C.ink }); text(ctx, '1.2', yxp(1.2), GYC - 10, { size: 17, align: 'center', color: C.ink });
      dash(ctx, YX0, yyp(10), yxp(0.3), yyp(10), 'rgba(210,60,120,.45)'); dash(ctx, YX0, yyp(-10), yxp(0.9), yyp(-10), 'rgba(210,60,120,.45)');
      ctx.restore();
    }
  }

  // 角度尺：时间 / 位置 换成角度
  function drawRulerYi(ctx, T) {
    const p = lin(T, 'ang', 1.6), kB = 1 - fade(T, 'actB', 0.5); if (p <= 0 || kB < 0.01) return;
    ctx.save(); ctx.globalAlpha *= kB;
    const marks = [[0, '0°'], [0.3, '90°'], [0.6, '180°'], [0.9, '270°'], [1.2, '360°']];
    ctx.save(); ctx.strokeStyle = C.gold; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(YX0, RUL); ctx.lineTo(YX0 + (yxp(1.2) - YX0) * Math.min(1, p / 0.3), RUL); ctx.stroke(); ctx.restore();
    marks.forEach(([t, s], i) => {
      const a = Math.max(0, Math.min(1, (p - 0.3 - i * 0.1) / 0.15)); if (a <= 0) return;
      const x = yxp(t), big = t === 0.3 || t === 0.6;
      ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = C.gold; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, RUL - 8); ctx.lineTo(x, RUL + 8); ctx.stroke(); ctx.restore();
      text(ctx, s, x, RUL + 30, { size: big ? 21 : 17, color: C.gold, weight: big ? 700 : 500, align: 'center', alpha: a });
      if (big) { text(ctx, t === 0.3 ? '0.3' : '0.6', x, RUL - 14, { size: 17, color: C.gold, align: 'center', alpha: a }); dash(ctx, x, GYC + 4, x, RUL - 30, `rgba(194,124,14,${0.4 * a})`); }
    });
    const a5 = Math.max(0, Math.min(1, (p - 0.75) / 0.25));
    if (a5 > 0) {                                                   // 0.5 s 正下方亮出 150°（写在红线右边，不和尺上的字挤）
      const x = yxp(0.5); ctx.save();
      ctx.save(); ctx.globalAlpha = a5; dot(ctx, x, RUL, 7, C.accent); ctx.restore();
      text(ctx, '$0.5\\,\\mathrm{s}\\leftrightarrow 150^\\circ$', x + 10, GYC + 88, { size: 21, color: C.accent, weight: 800, alpha: a5 });
      ctx.restore();
    }
    ctx.restore();
  }
  function drawRulerJia(ctx, T) {                                   // 甲图角度尺：B、C 用，D 撤；刻度每 30° 一格，只标用得到的
    const p = lin(T, 'rx', 1.8), kD = 1 - fade(T, 'actD', 0.5); if (p <= 0 || kD < 0.01) return;
    ctx.save(); ctx.globalAlpha *= kD;
    const fr = ['0', '20/3', '40/3', '20', '80/3', '100/3', '40', '140/3', '160/3', '60', '200/3', '220/3', '80'];
    ctx.save(); ctx.strokeStyle = C.gold; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(JX0, RUL); ctx.lineTo(JX0 + (jx(80) - JX0) * Math.min(1, p / 0.3), RUL); ctx.stroke(); ctx.restore();
    fr.forEach((s, i) => {
      const a = Math.max(0, Math.min(1, (p - 0.3 - i * 0.05) / 0.1)); if (a <= 0) return;
      const x = jx(i * 20 / 3), big = i === 1 || i === 2;
      ctx.save(); ctx.globalAlpha *= a; ctx.strokeStyle = C.gold; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, RUL - 7); ctx.lineTo(x, RUL + 7); ctx.stroke(); ctx.restore();
      if (![0, 1, 2, 3, 6, 8, 12].includes(i)) return;
      text(ctx, `${i * 30}°`, x, RUL - 13, { size: big ? 16 : 13, color: C.gold, weight: big ? 700 : 500, align: 'center', alpha: a });
      text(ctx, s, x, RUL + 30, { size: big ? 20 : 17, color: C.gold, weight: big ? 700 : 500, align: 'center', alpha: a });
    });
    text(ctx, '单位 $\\mathrm{cm}$', jx(80) + 22, RUL + 26, { size: 14, color: C.gold, alpha: Math.max(0, (p - 1.2) * 3) });
    ctx.restore();
  }

  // A：0.5 s 那一刻
  function drawA(ctx, T) {
    const k = 1 - fade(T, 'actB', 0.5); if (k < 0.01) return;
    ctx.save(); ctx.globalAlpha = k;
    if (has('t05', T)) {                                            // 红竖线落下来
      const p = sp(T - last('t05', T).t, 0.4), x = yxp(0.5);
      ctx.save(); ctx.strokeStyle = C.accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, GYC - 150); ctx.lineTo(x, GYC - 150 + (300 * p)); ctx.stroke(); ctx.restore();
      text(ctx, '$t=0.5\\,\\mathrm{s}$', x, GYC - 158, { size: 20, color: C.accent, weight: 700, align: 'center', alpha: p });
    }
    if (has('yv', T)) {
      const p = sp(T - last('yv', T).t, 0.5), x = yxp(0.5), y = yyp(5);
      dash(ctx, x, y, x - (x - YX0) * p, y, C.accent, 2.5);
      ctx.save(); ctx.globalAlpha *= p; dot(ctx, x, y, 8, C.accent); ctx.restore();
      text(ctx, '5', YX0 - 12, y + 7, { size: 19, color: C.accent, weight: 800, align: 'right', alpha: p });
      const L = ['$0.3\\,\\mathrm{s}\\leftrightarrow 90^\\circ$，$0.6\\,\\mathrm{s}\\leftrightarrow 180^\\circ$，所以 $0.5\\,\\mathrm{s}\\leftrightarrow 150^\\circ$', '$y=10\\sin 150^\\circ=10\\sin 30^\\circ=10\\times\\tfrac{1}{2}=5\\,\\mathrm{cm}$'];
      L.forEach((s, i) => text(ctx, s, 800, 730 + i * 40, { size: 23, color: C.ink, alpha: Math.min(1, (T - last('yv', T).t) * 2.5 - i * 0.8) }));
    }
    if (has('dir', T)) {                                            // M 正准备往下：0.5 s 后面那一段亮起来
      const t0 = last('dir', T).t, p = Math.min(1, (T - t0) / 0.6);
      ctx.save(); ctx.strokeStyle = C.accent; ctx.lineWidth = 7; ctx.globalAlpha *= 0.55; ctx.lineCap = 'round'; ctx.beginPath();
      for (let t = 0.5; t <= 0.5 + 0.12 * p; t += 0.005) { const X = yxp(t), Y = yyp(yM(t)); t === 0.5 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y); }
      ctx.stroke(); ctx.restore();
      if (p >= 1) arrow(ctx, yxp(0.5) + 26, yyp(5) - 6, yxp(0.5) + 26, yyp(5) + 52, C.accent, 5, 16);
      text(ctx, '$0.5\\,\\mathrm{s}$ 时 $M$ 正往下振', 800, 810, { size: 23, color: C.accent, weight: 700, alpha: Math.min(1, (T - t0) * 2) });
      // 这个箭头飞到甲图的 M 上
      const f = ease(Math.max(0, Math.min(1, (T - t0 - 0.8) / 0.8)));
      if (f > 0) { const x = yxp(0.5) + 26 + (jx(XM) - yxp(0.5) - 26 + 0) * f, y = yyp(5) + (jy(5) - yyp(5)) * f; arrow(ctx, x, y - 6, x, y + 52, C.accent, 5, 16); }
    }
    ctx.restore();
  }
  function sameSide(ctx, x, y, below, col, k) {                    // 同侧法：把曲线一侧淡淡涂上
    ctx.save(); ctx.globalAlpha *= k;
    ctx.beginPath();
    for (let X = x - 80; X <= x + 80; X += 3) { const Y = jy(yWave((X - JX0) / JPX)); X === x - 80 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y); }
    ctx.lineTo(x + 80, y + (below ? 120 : -120)); ctx.lineTo(x - 80, y + (below ? 120 : -120)); ctx.closePath(); ctx.clip();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 78, 0, 2 * PI); ctx.fill(); ctx.restore();
  }
  function drawSame(ctx, T) {
    const k = 1 - fade(T, 'actB', 0.5); if (k < 0.01) return;
    const d = last('dir', T); if (!d || T - d.t < 1.6) return;
    const x = jx(XM), y = jy(5);
    ctx.save(); ctx.globalAlpha *= k;
    sameSide(ctx, x, y, true, 'rgba(184,29,44,.10)', Math.min(1, (T - d.t - 1.6) * 2));
    if (has('same', T)) {
      const p = sp(T - last('same', T).t, 0.4);
      arrow(ctx, x + 4, y + 4, x + 4 + 90 * p, y + 4, C.green, 5, 16);
      text(ctx, '同侧 → 沿 $+x$ 传播', x + 20, y + 92, { size: 22, color: C.green, weight: 700, alpha: p });
    }
    const w = last('sameWrong', T);
    if (w && !has('same', T) && T - w.t < 1.5) { const s = Math.sin((T - w.t) * 40) * 6 * (1 - (T - w.t) / 1.5); arrow(ctx, x + s, y + 4, x - 90 + s, y + 4, C.accent, 5, 16); }
    ctx.restore();
  }

  // B：M 的位置
  function drawB(ctx, T) {
    const k = 1 - fade(T, 'actC', 0.5); if (!has('mx', T)) return;
    const t0 = last('mx', T).t, p = sp(T - t0, 0.5), x = jx(XM);
    ctx.save(); ctx.globalAlpha *= k;
    dash(ctx, x, jy(5), x, jy(5) + (RUL - jy(5)) * p, C.accent, 2.5);
    ctx.save(); ctx.globalAlpha *= p; dot(ctx, x, RUL, 8, C.accent); ctx.restore();
    const L = ['$80\\,\\mathrm{cm}\\leftrightarrow 360^\\circ$，每 $30^\\circ\\leftrightarrow \\tfrac{20}{3}\\,\\mathrm{cm}$', '$y=5=10\\sin 30^\\circ$ → $M$ 在 $30^\\circ$', '$x_M=\\tfrac{20}{3}\\,\\mathrm{cm}\\approx 6.7\\,\\mathrm{cm}$，不是 $10\\,\\mathrm{cm}$'];
    L.forEach((s, i) => text(ctx, s, 110, 730 + i * 40, { size: 23, color: i === 2 ? C.accent : C.ink, weight: i === 2 ? 700 : 500, alpha: Math.min(1, (T - t0) * 2.5 - i * 0.8) }));
    const a3 = Math.max(0, Math.min(1, (T - t0 - 2.4) * 2));       // 10 cm 对应 45°，高度 7.1，不是 5
    if (a3 > 0) {
      const x10 = jx(10);
      ctx.save(); ctx.globalAlpha *= a3; dot(ctx, x10, RUL, 6, C.ink3); dash(ctx, x10, RUL, x10, jy(yWave(10)), 'rgba(151,129,124,.7)'); dot(ctx, x10, jy(yWave(10)), 6, C.ink3); ctx.restore();
      text(ctx, '$10\\,\\mathrm{cm}\\leftrightarrow 45^\\circ$：$10\\sin 45^\\circ\\approx 7.1$，不是 $5$', 110, 850, { size: 21, color: C.ink3, alpha: a3 });
    }
    ctx.restore();
  }

  // C：N 的时间账 + 数学方法
  const CSEG = [[300, 360], [360, 450], [450, 540], [540, 570]];      // 每一笔转过的角度（N 的相位，度）
  const CLINE = ['① $-5\\sqrt{3}$ → 平衡位置：转 $60^\\circ$，用 $0.2\\,\\mathrm{s}$', '② 平衡位置 → 波峰：$90^\\circ$，$0.3\\,\\mathrm{s}$', '③ 波峰 → 平衡位置：$90^\\circ$，$0.3\\,\\mathrm{s}$', '④ 还剩 $0.1\\,\\mathrm{s}=30^\\circ$：$y=-10\\sin 30^\\circ=-5\\,\\mathrm{cm}$'];
  function nPhase(T) {                                              // 小竖尺上 N 的相位（度）
    let th = 300;
    ['c1', 'c2', 'c3', 'c4'].forEach((id, i) => { const e = last(id, T); if (e) th = CSEG[i][0] + (CSEG[i][1] - CSEG[i][0]) * ease(Math.min(1, (T - e.t) / 1.0)); });
    return th;
  }
  // N 走过的路：画在 N 自己那条竖线上，往上的两段在左边、往下的两段在右边，每段带箭头和编号
  function nTrack(ctx, T, cx, ymap, w = 5) {
    ['c1', 'c2', 'c3', 'c4'].forEach((id, i) => {
      const e = last(id, T); if (!e) return;
      const k = ease(Math.min(1, (T - e.t) / 1.0)), a0 = CSEG[i][0], a1 = a0 + (CSEG[i][1] - a0) * k;
      const x = cx + (i < 2 ? -9 : 9), y0 = ymap(A * Math.sin(a0 * PI / 180)), y1 = ymap(A * Math.sin(a1 * PI / 180));
      ctx.save(); ctx.globalAlpha *= 0.8; arrow(ctx, x, y0, x, y1, C.blue, w, 12); ctx.restore();
      if (k > 0.5) text(ctx, '①②③④'[i], x + (i < 2 ? -16 : 16), (y0 + y1) / 2 + 6, { size: 15, color: C.blue, weight: 700, align: 'center' });
    });
  }
  function drawC(ctx, T) {
    const kD = 1 - fade(T, 'actD', 0.5);
    ctx.save(); ctx.globalAlpha *= kD;
    if (has('nup', T) && kD > 0.01) {                                            // 甲图上 N：同侧法 → 往上振
      const p = sp(T - last('nup', T).t, 0.4), x = jx(XN), y = jy(yWave(XN));
      sameSide(ctx, x, y, false, 'rgba(37,99,235,.10)', p);
      arrow(ctx, x + 4, y - 4, x + 4 + 80 * p, y - 4, C.green, 4, 14);
      if (!has('c1', T)) arrow(ctx, x, y, x, y - 58 * p, C.blue, 5, 16);           // 时间账开始以后由轨迹接替
      dash(ctx, x, y - 66, x, 340, `rgba(37,99,235,${0.5 * p * (1 - fade(T, 'c1', 0.4))})`);   // 轨迹出来后引线让开
      text(ctx, '$N$ 正准备往上振', x, 330, { size: 21, color: C.blue, weight: 700, align: 'center', alpha: p });
      if (has('c1', T)) {                                           // 甲图上 N 跟着上下走（大致看出来）
        const th = nPhase(T) * PI / 180;
        nTrack(ctx, T, x, jy, 4);
        ctx.save(); ctx.globalAlpha = 0.9; dot(ctx, x, jy(A * Math.sin(th)), 8, C.blue); ctx.restore();
      }
    }
    if (has('c1', T) && kD > 0.01) {                                // 底部左：小竖尺 + 时间账
      ctx.save(); ctx.globalAlpha *= fade(T, 'c1', 0.4);
      text(ctx, '$N$ 的时间账：从 $0.5\\,\\mathrm{s}$ 走到 $1.4\\,\\mathrm{s}$，一共 $0.9\\,\\mathrm{s}$', 110, 735, { size: 22, color: C.ink, weight: 700 });
      ctx.strokeStyle = C.ink3; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(LX, LYC - LK * 11); ctx.lineTo(LX, LYC + LK * 11); ctx.stroke();
      [[10, '10'], [0, '0'], [-10, '−10']].forEach(([v, s]) => { ctx.beginPath(); ctx.moveTo(LX - 8, LYC - v * LK); ctx.lineTo(LX + 8, LYC - v * LK); ctx.stroke(); text(ctx, s, LX - 14, LYC - v * LK + 6, { size: 15, align: 'right', color: C.ink3 }); });
      const th = nPhase(T), y = LYC - A * Math.sin(th * PI / 180) * LK;
      nTrack(ctx, T, LX, v => LYC - v * LK, 5);
      dot(ctx, LX, y, 10, C.blue);
      let used = 0;
      ['c1', 'c2', 'c3', 'c4'].forEach((id, i) => { const e = last(id, T); if (!e) return; used += [0.2, 0.3, 0.3, 0.1][i];
        text(ctx, CLINE[i], 210, 780 + i * 44, { size: 21, color: C.ink, alpha: Math.min(1, (T - e.t) * 2) }); });
      text(ctx, `已用 $${used.toFixed(1)}\\,\\mathrm{s}$`, 620, 735, { size: 22, color: C.gold, weight: 700 });
      if (has('c4', T) && T - last('c4', T).t > 1.0) { text(ctx, '→ $1.4\\,\\mathrm{s}$ 时 $N$ 在 $-5\\,\\mathrm{cm}$，往下振：C 错', 210, 780 + 4 * 44 + 4, { size: 22, color: C.accent, weight: 700 }); }
      ctx.restore();
    }
    // 数学方法：N 比 M 晚 0.7 s
    if (has('m1', T) && kD > 0.01) {
      const t0 = last('m1', T).t, p = Math.min(1, (T - t0) / 1.2);
      ctx.save();
      ctx.strokeStyle = C.blue; ctx.lineWidth = 4; ctx.beginPath();     // 甲图角度尺上 30° → 240° 的一段
      ctx.moveTo(jx(XM), RUL - 34); ctx.lineTo(jx(XM) + (jx(XN) - jx(XM)) * p, RUL - 34); ctx.stroke();
      [jx(XM), jx(XN)].forEach(X => { ctx.beginPath(); ctx.moveTo(X, RUL - 44); ctx.lineTo(X, RUL - 24); ctx.stroke(); });
      ctx.restore();
      text(ctx, '210°', (jx(XM) + jx(XN)) / 2, RUL - 42, { size: 19, color: C.blue, weight: 700, align: 'center', alpha: p });
      text(ctx, '$M$ 在 $30^\\circ$，$N$ 在 $240^\\circ$，差 $210^\\circ=\\tfrac{7}{12}$ 圈', NX0, 712, { size: 21, color: C.blue, alpha: Math.min(1, (T - t0) * 2) });
      text(ctx, '波先到 $M$ 后到 $N$：$N$ 比 $M$ 晚 $\\tfrac{7}{12}\\times 1.2\\,\\mathrm{s}=0.7\\,\\mathrm{s}$', NX0, 744, { size: 21, color: C.blue, alpha: Math.min(1, (T - t0) * 2 - 0.8) });
    }
    ctx.restore();
    if (has('m2', T)) drawNGraph(ctx, T);
  }
  function drawNGraph(ctx, T) {                                     // 底部右：N 的振动图（乙图往右挪 0.7 s）
    const t0 = last('m2', T).t, sh = 0.7 * ease(Math.min(1, Math.max(0, (T - t0 - 0.5) / 1.2))), a = Math.min(1, (T - t0) * 3);
    ctx.save(); ctx.globalAlpha *= a;
    arrow(ctx, NX0, NYC, nxp(2.1) + 24, NYC, C.ink, 2, 10); arrow(ctx, NX0, NYC + 95, NX0, NYC - 100, C.ink, 2, 10);
    text(ctx, '$t/\\mathrm{s}$', nxp(2.1) + 6, NYC + 24, { size: 16, color: C.ink });
    [0.5, 1.0, 1.4, 2.0].forEach(t => { ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(nxp(t), NYC - 5); ctx.lineTo(nxp(t), NYC + 5); ctx.stroke(); text(ctx, String(t), nxp(t), NYC + 24, { size: 15, color: C.ink3, align: 'center' }); });
    text(ctx, '10', NX0 - 8, nyp(10) + 5, { size: 14, color: C.ink3, align: 'right' }); text(ctx, '−10', NX0 - 8, nyp(-10) + 5, { size: 14, color: C.ink3, align: 'right' });
    const done = sh >= 0.699;
    ctx.save(); ctx.beginPath(); ctx.rect(NX0, NYC - 100, nxp(2.1) - NX0, 200); ctx.clip();
    ctx.strokeStyle = done ? C.blue : 'rgba(210,60,120,.75)'; ctx.lineWidth = 3; ctx.beginPath();
    for (let t = 0; t <= 2.1; t += 0.005) { const X = nxp(t), Y = nyp(yM(t - sh)); t === 0 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y); }
    ctx.stroke(); ctx.restore();
    text(ctx, done ? '$N$ 的振动图（乙图往右挪 $0.7\\,\\mathrm{s}$）' : '把乙图往右挪…', NX0 + 10, NYC - 104, { size: 20, color: done ? C.blue : C.ink3, weight: 700 });
    ctx.restore();
    const kD = 1 - fade(T, 'actD', 0.5);
    if (has('chk', T) && kD > 0.01) {                               // 核对两个点（进 D 就撤）
      ctx.save(); ctx.globalAlpha *= kD;
      const c0 = last('chk', T).t, p1 = Math.min(1, (T - c0) * 2), p2 = Math.min(1, (T - c0 - 0.8) * 2);
      if (p1 > 0) { ctx.save(); ctx.globalAlpha *= p1; dash(ctx, nxp(0.5), NYC, nxp(0.5), nyp(yN(0.5)), C.blue); dot(ctx, nxp(0.5), nyp(yN(0.5)), 7, C.blue); ctx.restore();
        text(ctx, '$-5\\sqrt{3}$ ✓', nxp(0.5) - 8, nyp(yN(0.5)) + 26, { size: 18, color: C.blue, weight: 700, align: 'center', alpha: p1 }); }
      if (p2 > 0) { ctx.save(); ctx.globalAlpha *= p2; dash(ctx, nxp(1.4), NYC, nxp(1.4), nyp(yN(1.4)), C.accent); dot(ctx, nxp(1.4), nyp(yN(1.4)), 7, C.accent); ctx.restore();
        arrow(ctx, nxp(1.4) + 18, nyp(-5) - 10, nxp(1.4) + 18, nyp(-5) + 30, C.accent, 4, 12);
        text(ctx, '$y_N=10\\sin\\left[\\tfrac{5\\pi}{3}(t-0.7)\\right]$：$t=1.4\\,\\mathrm{s}$ → $10\\sin\\tfrac{7\\pi}{6}=-5\\,\\mathrm{cm}$，往下', NX0 - 30, 1030, { size: 19, color: C.accent, weight: 600, alpha: p2 });
      }
      ctx.restore();
    }
  }

  // D：任意 0.3 s 的最小路程
  function pathLen(c) { let s = 0, p = yN(c - 0.15); for (let t = c - 0.15 + 0.002; t <= c + 0.15 + 1e-9; t += 0.002) { const q = yN(t); s += Math.abs(q - p); p = q; } return s; }
  function drawD(ctx, T) {
    if (!has('band', T)) return;
    const b0 = last('band', T).t, a = Math.min(1, (T - b0) * 2.5), c = bandC(T);
    // 频闪点：每 0.05 s 一个，投到左边的竖尺上 —— 两端挤、中间稀
    ctx.save(); ctx.globalAlpha *= a;
    for (let t = 0; t <= 2.1 + 1e-9; t += 0.05) dot(ctx, nxp(t), nyp(yN(t)), 3.2, 'rgba(37,99,235,.55)');
    // 0.3 s 的窗口
    const x0 = nxp(c - 0.15), x1 = nxp(c + 0.15);
    ctx.fillStyle = 'rgba(194,124,14,.14)'; ctx.fillRect(x0, NYC - 100, x1 - x0, 200);
    ctx.strokeStyle = C.gold; ctx.lineWidth = 2; ctx.strokeRect(x0, NYC - 100, x1 - x0, 200);
    ctx.strokeStyle = C.gold; ctx.lineWidth = 5; ctx.beginPath();
    for (let t = c - 0.15; t <= c + 0.15; t += 0.004) { const X = nxp(t), Y = nyp(yN(t)); t === c - 0.15 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y); }
    ctx.stroke();
    // 竖尺上这 0.3 s 走过的路（经过端点就折回来，并排画两段）
    const pieces = []; let ts = c - 0.15;
    for (const e of [-0.2, 0.4, 1.0, 1.6, 2.2]) if (e > c - 0.15 && e < c + 0.15) { pieces.push([ts, e]); ts = e; }
    pieces.push([ts, c + 0.15]);
    pieces.forEach(([p, q], i) => { ctx.strokeStyle = C.gold; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(NX0 - 44 - i * 12, nyp(yN(p))); ctx.lineTo(NX0 - 44 - i * 12, nyp(yN(q))); ctx.stroke(); });
    ctx.restore();
    text(ctx, `这 $0.3\\,\\mathrm{s}$ 走了 $${pathLen(c).toFixed(1)}\\,\\mathrm{cm}$`, 110, 740, { size: 26, color: C.gold, weight: 700, alpha: a });
    if (has('maxseen', T)) text(ctx, '跨平衡位置时最长：$10\\sqrt{2}\\approx 14.1\\,\\mathrm{cm}$', 110, 784, { size: 20, color: C.ink3, alpha: a });
    text(ctx, '←→ 拖动 $0.3\\,\\mathrm{s}$ 的框', nxp(1.6), NYC + 128, { size: 17, color: C.gold, align: 'center', alpha: a * (has('half', T) ? 0 : 0.9) });
    if (has('half', T)) {                                           // 端点两侧各 0.15 s
      const p = sp(T - last('half', T).t, 0.4), xc = nxp(c);
      ctx.save(); ctx.globalAlpha *= p; ctx.strokeStyle = C.accent; ctx.lineWidth = 3; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.moveTo(xc, NYC - 100); ctx.lineTo(xc, NYC + 100); ctx.stroke(); ctx.restore();
      text(ctx, '$0.15\\,\\mathrm{s}$', xc - 6, NYC + 122, { size: 18, color: C.accent, weight: 700, align: 'right', alpha: p });
      text(ctx, '$0.15\\,\\mathrm{s}$', xc + 6, NYC + 122, { size: 18, color: C.accent, weight: 700, align: 'left', alpha: p });
      const L = ['最小：端点两侧各 $0.15\\,\\mathrm{s}$', '$0.15\\,\\mathrm{s}\\div 1.2\\,\\mathrm{s}=\\tfrac{1}{8}$ 圈 $\\leftrightarrow 45^\\circ$', '某处：$y=10\\sin 45^\\circ=5\\sqrt{2}\\,\\mathrm{cm}$', '从某处到端点 $10-5\\sqrt{2}$，来回两趟：', '$s=2\\times(10-5\\sqrt{2})=20-10\\sqrt{2}\\approx 5.9\\,\\mathrm{cm}$'];
      L.forEach((s, i) => { const show = i < 2 ? p : (has('calc', T) ? Math.min(1, (T - last('calc', T).t) * 2 - (i - 2) * 0.8) : 0);
        text(ctx, s, 110, 836 + i * 42, { size: 23, color: i === 4 ? C.green : C.ink, weight: i === 4 ? 800 : 500, alpha: show }); });
    }
  }

  function render(ctx, T, { hint }) {
    drawStem(ctx, T); drawJia(ctx, T); drawYi(ctx, T);
    drawRulerYi(ctx, T); drawRulerJia(ctx, T);
    drawA(ctx, T); drawSame(ctx, T); drawB(ctx, T); drawC(ctx, T); drawD(ctx, T);
    if (hint > 0) drawHint(ctx, T, Math.min(1, hint));
  }
  function drawHint(ctx, T, k) {
    const pulse = 0.5 + 0.5 * Math.sin(T * 4);
    const ring = (x, y, r) => { ctx.save(); ctx.strokeStyle = `rgba(184,29,44,${0.35 * k * (0.4 + 0.6 * pulse)})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, r + 10 * pulse, 0, 2 * PI); ctx.stroke(); ctx.restore(); };
    const ghost = pts => { ctx.save(); ctx.strokeStyle = `rgba(184,29,44,${0.25 * k})`; ctx.lineWidth = 5; ctx.setLineDash([10, 12]); ctx.lineDashOffset = -T * 40; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); ctx.restore(); };
    const id = api.stepId;
    if (id === 'q') ring(700, 400, 50);
    if (id === 'g1') ghost([[JX0, GYC], [jx(80), GYC]]);
    if (id === 'g2') ghost([[YX0, GYC], [yxp(1.2), GYC]]);
    if (id === 't05') ring(yxp(0.5), GYC, 30);
    if (id === 'ang') ghost([[YX0, RUL], [yxp(1.2), RUL]]);
    if (id === 'yv') ring(yxp(0.5), yyp(5), 24);
    if (id === 'dir') ring(yxp(0.5), yyp(5), 24);
    if (id === 'same') ghost([[jx(XM) + 10, jy(5) + 40], [jx(XM) + 120, jy(5) + 40]]);
    if (id === 'rx') ghost([[JX0, RUL], [jx(80), RUL]]);
    if (id === 'mx') ring(jx(XM), jy(5), 24);
    if (id === 'nup') ring(jx(XN), jy(yWave(XN)), 24);
    if (['c1', 'c2', 'c3', 'c4'].includes(id)) ring(LX, LYC, 40);
    if (id === 'm1') ring((jx(XM) + jx(XN)) / 2, RUL, 40);
    if (id === 'm2') ghost([[NX0 + 100, NYC], [NX0 + 300, NYC]]);
    if (id === 'chk' || id === 'band') ring(nxp(1.0), NYC, 40);
    if (id === 'slide') ghost([[nxp(bandC(T)), NYC + 60], [nxp(1.0), NYC + 60]]);
    if (id === 'half' || id === 'calc') ring(nxp(1.0), NYC, 40);
  }

  // ── 翻页笔代做：和手指一样的路径 ──
  const tapAt = (x, y) => [{ at: 0, type: 'down', x, y }, { at: 0.08, type: 'up', x, y }];
  const path = (pts, dur) => { const n = Math.max(8, Math.round(dur * 60)), out = [{ at: 0, type: 'down', x: pts(0)[0], y: pts(0)[1] }];
    for (let k = 1; k <= n; k++) { const [x, y] = pts(k / n); out.push({ at: dur * k / n, type: 'move', x, y }); }
    const [xe, ye] = pts(1); out.push({ at: dur + 0.02, type: 'up', x: xe, y: ye }); return out; };
  const line = (x0, y0, x1, y1, dur = 0.5) => path(q => [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q], dur);
  const Wr = (id, write) => ({ id, kind: 'write', write, hint: '在右边板书区点一下，写下这一条' });
  const acts = [
    { name: '读题', steps: [
      { id: 'q', hint: '点一下黑板，出题干', auto: () => tapAt(700, 420) },
      { id: 'g1', hint: '横划一笔：画出甲图', note: '「这张图横轴是什么？」', auto: () => line(JX0, GYC, jx(80), GYC) },
      { id: 'g2', hint: '再横划一笔：画出乙图', note: '「这张呢？画的是谁？」', auto: () => line(YX0, GYC, yxp(1.2), GYC) },
    ] },
    { name: 'A　传播方向', steps: [
      { id: 't05', hint: '在乙图上点一下：找 $0.5\\,\\mathrm{s}$', note: '「波形图是 $0.5\\,\\mathrm{s}$ 拍的，到 $M$ 的振动图上找 $0.5\\,\\mathrm{s}$」', auto: () => tapAt(yxp(0.5), GYC + 60) },
      { id: 'ang', hint: '在乙图横轴下面横划一笔：时间换成角度', note: '$0.3\\,\\mathrm{s}$ 就像 $\\sin$ 里的 $90^\\circ$，$0.6\\,\\mathrm{s}$ 就像 $180^\\circ$', auto: () => line(YX0, RUL, yxp(1.2), RUL, 0.7) },
      { id: 'yv', hint: '点红线：$0.5\\,\\mathrm{s}$ 时纵轴是多少', note: '$0.5\\,\\mathrm{s}\\leftrightarrow 150^\\circ$，$\\sin 150^\\circ=\\sin 30^\\circ=\\tfrac{1}{2}$ → $5\\,\\mathrm{cm}$', auto: () => tapAt(yxp(0.5), yyp(5)) },
      { id: 'dir', hint: '点那个红点：它接下来往哪走', note: '过了 $0.3\\,\\mathrm{s}$ 的波峰，$0.5\\,\\mathrm{s}$ 正往下振', auto: () => tapAt(yxp(0.5), yyp(5)) },
      { id: 'same', hint: '在甲图 $M$ 旁边横划一笔：画传播方向', note: '同侧法：传播箭头和振动箭头画在曲线同一侧', auto: () => line(jx(XM) + 10, jy(5) + 30, jx(XM) + 130, jy(5) + 30, 0.4) },
      Wr('wA', 'A：乙图横轴换成角度，$0.3\\,\\mathrm{s}\\leftrightarrow 90^\\circ$，$0.6\\,\\mathrm{s}\\leftrightarrow 180^\\circ$，$0.5\\,\\mathrm{s}\\leftrightarrow 150^\\circ$；$y=10\\sin 150^\\circ=5\\,\\mathrm{cm}$，$M$ 正往下振；同侧法 → 沿 $+x$ 传播。'),
    ] },
    { name: 'B　M 的位置', steps: [
      { id: 'rx', hint: '在甲图横轴下面横划一笔：位置换成角度', note: '$80\\,\\mathrm{cm}$ 一个波长 $\\leftrightarrow 360^\\circ$，每 $30^\\circ\\leftrightarrow\\tfrac{20}{3}\\,\\mathrm{cm}$', auto: () => line(JX0, RUL, jx(80), RUL, 0.7) },
      { id: 'mx', hint: '点 $M$', note: '$y=5=10\\sin 30^\\circ$ → $M$ 在 $30^\\circ$ → $\\tfrac{20}{3}\\,\\mathrm{cm}$', auto: () => tapAt(jx(XM), jy(5)) },
      Wr('wB', 'B：甲图 $80\\,\\mathrm{cm}\\leftrightarrow 360^\\circ$；$y=10\\sin 30^\\circ=5$，$M$ 在 $30^\\circ$，$x_M=\\tfrac{20}{3}\\,\\mathrm{cm}$。'),
    ] },
    { name: 'C　N 在 1.4 s', steps: [
      { id: 'nup', hint: '点 $N$', note: '同侧法：$N$ 正准备往上振', auto: () => tapAt(jx(XN), jy(yWave(XN))) },
      { id: 'c1', hint: '点一下：$N$ 先走到平衡位置', note: '$-5\\sqrt{3}=10\\sin(-60^\\circ)$：转 $60^\\circ$ 用 $0.2\\,\\mathrm{s}$', auto: () => tapAt(400, 900) },
      { id: 'c2', hint: '点一下：再到波峰', note: '$90^\\circ$，$0.3\\,\\mathrm{s}$', auto: () => tapAt(400, 900) },
      { id: 'c3', hint: '点一下：回到平衡位置', note: '$90^\\circ$，$0.3\\,\\mathrm{s}$', auto: () => tapAt(400, 900) },
      { id: 'c4', hint: '点一下：还剩 $0.1\\,\\mathrm{s}$', note: '$0.1\\,\\mathrm{s}=30^\\circ$，$y=-5\\,\\mathrm{cm}$，往下 → C 错', auto: () => tapAt(400, 900) },
      { id: 'm1', hint: '点一下：用数学方法再验一遍', note: '$M$ 在 $30^\\circ$，$N$ 在 $240^\\circ$，$N$ 比 $M$ 晚 $0.7\\,\\mathrm{s}$', auto: () => tapAt((jx(XM) + jx(XN)) / 2, RUL) },
      { id: 'm2', hint: '在右下角往右划一笔：把乙图往右挪', note: '挪 $0.7\\,\\mathrm{s}$，就是 $N$ 的振动图', auto: () => line(NX0 + 100, NYC, NX0 + 320, NYC, 0.5) },
      { id: 'chk', hint: '点 $N$ 的振动图：核对 $0.5\\,\\mathrm{s}$ 和 $1.4\\,\\mathrm{s}$', auto: () => tapAt(nxp(1.0), NYC + 40) },
      Wr('wC', 'C：$N$ 正往上振；$0.9\\,\\mathrm{s}=0.2+0.3+0.3+0.1$ → $1.4\\,\\mathrm{s}$ 时 $y=-5\\,\\mathrm{cm}$，往下振。验算：$N$ 比 $M$ 晚 $0.7\\,\\mathrm{s}$。'),
    ] },
    { name: 'D　最小路程', steps: [
      { id: 'band', hint: '点 $N$ 的振动图：放一个 $0.3\\,\\mathrm{s}$ 的框', note: '「同样 $0.3\\,\\mathrm{s}$，走的路一样长吗？」', auto: () => tapAt(nxp(1.0), NYC + 40) },
      { id: 'slide', hint: '左右拖动这个框，拖到端点（波峰或波谷）上松手', note: '靠近端点慢，靠近平衡位置快', auto: (c, T) => { const x0 = nxp(bandC(T)); return path(q => [x0 + (nxp(1.0) - x0) * q, NYC + 60], 1.2); } },
      { id: 'half', hint: '点一下：拆成 $0.15+0.15$', note: '$0.15\\,\\mathrm{s}=\\tfrac{T}{8}\\leftrightarrow 45^\\circ$', auto: () => tapAt(nxp(1.0), NYC) },
      { id: 'calc', hint: '点一下：算出来', note: '$2\\times(10-10\\sin 45^\\circ)=20-10\\sqrt{2}$ → D 对', auto: () => tapAt(nxp(1.0), NYC) },
      Wr('wD', 'D：最小路程在端点两侧各 $0.15\\,\\mathrm{s}$；$0.15\\,\\mathrm{s}=\\tfrac{T}{8}\\leftrightarrow 45^\\circ$；$s=2(10-10\\sin 45^\\circ)=20-10\\sqrt{2}\\,\\mathrm{cm}$。'),
    ] },
  ];
  // 盖章跟着步骤：B 点完 M 就盖，D 算完就盖
  const origTap = tap;
  function tap2(x, y, T) { origTap(x, y, T); if (last('mx', T)?.t === T && !has('stampB', T)) push(T, 'stampB'); if (last('calc', T)?.t === T && !has('stampD', T)) push(T, 'stampD'); }

  return { acts, sim, render, hit, grab, drag, release, tap: tap2, stroke, erase, truncate, onStep, notesX: 1460, attach(x) { api = x; } };
}
