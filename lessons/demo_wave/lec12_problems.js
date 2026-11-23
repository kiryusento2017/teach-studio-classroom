// 第 12 讲 · 讲义 18 道原题黑板模块 + 4 道重头题交互验证台（例5、例6、练6-1、练6-2）
// 题目文字与原图由 tools/extract_lec12_problems.py 从 docx 确定性生成（零改字），
// 答案默认隐藏，老师点击「显示答案与解析」才揭晓；打开左下粉笔即可直接在题图上圈画演算。
import { PROBLEMS } from './problems_docx.js';
import { TWO_PI, ex6Speed, multiSolSpace, l62PathLength } from './wave_math.js';

const GROUPS = [
  { title: '题型01 · 波的形成和传播',     keys: ['li1', 'l1_1', 'l1_2'] },
  { title: '题型02 · 质点振动的特点',     keys: ['li2', 'l2_1', 'l2_2'] },
  { title: '题型03 · 机械波的描述',       keys: ['li3', 'l3_1', 'l3_2'] },
  { title: '题型04 · 波长、频率与波速',   keys: ['li4', 'l4_1', 'l4_2'] },
  { title: '题型05 · 波动图像与振动图像', keys: ['li5', 'l5_1', 'l5_2'] },
  { title: '题型06 · 波的多解问题',       keys: ['li6', 'l6_1', 'l6_2'] },
];

const BY_KEY = Object.fromEntries(PROBLEMS.map(p => [p.key, p]));
const SIM_KEYS = new Set(['li5', 'li6', 'l6_1', 'l6_2']);
const C = { accent: '#B81D2C', ink: '#2E1519', ink3: '#97817C', blue: '#2563eb', gold: '#C27C0E', green: '#15803d', line: '#EFC0B8' };
const FONT = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';

export function lec12ProblemsBoard({ groups = null } = {}) {
  const ACTIVE = groups ? groups.map(i => GROUPS[i]) : GROUPS;
  let api = null;
  let layer = null, tabsEl = null, cardEl = null, ansBtn = null, simBox = null, simTitle = null, simCv = null, simCtx = null, simCtrl = null, simRead = null;
  let activeAct = -1, curKey = null, ansOpen = false, lastRendered = '';

  // 重头题交互状态
  let simState = {
    li5:  { t: 0, playing: false },
    li6:  { dir: 1, n: 0 },
    l6_1: { n: 1 },
    l6_2: { k: 0, t: 4 },
  };

  function texHTML(str) { return api ? api.texHTML(str) : str; }
  // 去掉 LaTeX 语法标签后估算可见字符数，避免带公式的短选项误触发单列竖排
  function visibleLen(str) {
    return String(str)
      .replace(/\\mathrm\{([^}]*)\}/g, '$1')
      .replace(/\\text\{([^}]*)\}/g, '$1')
      .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '$1/$2')
      .replace(/\\[a-zA-Z]+/g, 'x')
      .replace(/[$^{}_~]/g, '')
      .trim().length;
  }
  // 自动缩放卡片内字号/间距/图高，确保整道题（含展开答案后）100% 装进一屏卡片内零裁切
  function fitCard() {
    if (!cardEl) return;
    let s = 1.0;
    cardEl.style.setProperty('--qs', '1');
    while (s > 0.62 && cardEl.scrollHeight > cardEl.clientHeight + 2) {
      s = +(s - 0.03).toFixed(2);
      cardEl.style.setProperty('--qs', String(s));
    }
  }

  function mount({ stage }) {
    layer = document.createElement('div');
    layer.className = 'lec12-layer';
    layer.innerHTML = `
      <div class="lec12-tabs"></div>
      <div class="lec12-card"></div>
      <div class="lec12-sim">
        <div class="lec12-sim-title"></div>
        <canvas width="1416" height="840"></canvas>
        <div class="lec12-sim-ctrl"></div>
        <div class="lec12-sim-readout"></div>
      </div>
      <div class="lec12-actions">
        <button class="lec12-ans-btn" type="button">显示答案与解析</button>
        <span class="lec12-hint-tip">开左下「粉笔」可直接在题图与空白处圈画演算；点上方标签或按翻页笔切换题目</span>
      </div>`;
    stage.insertBefore(layer, stage.querySelector('.bd-ink'));
    tabsEl = layer.querySelector('.lec12-tabs');
    cardEl = layer.querySelector('.lec12-card');
    simBox = layer.querySelector('.lec12-sim');
    simTitle = simBox.querySelector('.lec12-sim-title');
    simCv = simBox.querySelector('canvas');
    simCtx = simCv.getContext('2d');
    simCtrl = simBox.querySelector('.lec12-sim-ctrl');
    simRead = simBox.querySelector('.lec12-sim-readout');
    ansBtn = layer.querySelector('.lec12-ans-btn');
    ansBtn.onclick = () => {
      ansOpen = !ansOpen;
      ansBtn.classList.toggle('open', ansOpen);
      ansBtn.textContent = ansOpen ? '隐藏答案与解析' : '显示答案与解析';
      const box = cardEl.querySelector('.lec12-ans');
      if (box) {
        box.classList.toggle('open', ansOpen);
        fitCard();
      }
    };
  }

  function renderQuestion(aIdx, key) {
    if (!layer || !BY_KEY[key]) return;
    activeAct = aIdx; curKey = key; ansOpen = false;
    ansBtn.classList.remove('open'); ansBtn.textContent = '显示答案与解析';
    const g = ACTIVE[aIdx];
    const q = BY_KEY[key];
    const hasSim = SIM_KEYS.has(key);

    // 顶部题签（只要本幕还有下一道题，给下一题标签加脉冲红虚线框提醒）
    const curIdx = g.keys.indexOf(key);
    const nextKey = curIdx >= 0 && curIdx + 1 < g.keys.length ? g.keys[curIdx + 1] : null;
    tabsEl.innerHTML = `<span class="lec12-group">${g.title}</span>` +
      g.keys.map(k => `<button type="button" class="lec12-tab ${k === key ? 'sel' : ''} ${k === nextKey ? 'next-hint' : ''}" data-k="${k}">${BY_KEY[k].label}</button>`).join('');
    tabsEl.querySelectorAll('button').forEach(b => {
      b.onclick = () => {
        if (layer) layer.dataset.manual = '1';
        renderQuestion(aIdx, b.dataset.k);
        const idx = g.keys.indexOf(b.dataset.k);
        while (api && api.act === aIdx && api.step < idx && api.stepId) api.done(api.stepId);
      };
    });

    // 题面卡片
    cardEl.classList.toggle('wide', !hasSim);
    const longOpt = q.options.some(o => visibleLen(o) > (hasSim ? 22 : 42));
    const imgsHTML = q.images.length
      ? `<div class="lec12-imgs">${q.images.map(src => `<img src="${src}" alt="">`).join('')}</div>` : '';
    const optsHTML = q.options.length
      ? `<div class="lec12-opts ${longOpt ? 'single' : ''}">${q.options.map(o => `<div class="lec12-opt">${texHTML(o)}</div>`).join('')}</div>` : '';
    cardEl.innerHTML = `
      <div class="lec12-stem">${texHTML(q.label + '．' + q.stem)}</div>
      ${imgsHTML}
      ${optsHTML}
      <div class="lec12-ans"><b>答案：${texHTML(q.answer)}</b><div>${texHTML(q.explain)}</div></div>`;
    fitCard();
    cardEl.querySelectorAll('img').forEach(img => {
      if (!img.complete) img.addEventListener('load', fitCard, { once: true });
    });

    // 右侧重头题交互台
    simBox.classList.toggle('on', hasSim);
    if (hasSim) buildSimControls(key);
    lastRendered = `${aIdx}:${key}`;
  }

  function buildSimControls(key) {
    simCtrl.innerHTML = '';
    if (key === 'li5') {
      simTitle.innerHTML = texHTML('交互验证 · 波形与 $M$ 点振动同步（$\\lambda=4\\,\\mathrm{m},\\ T=2\\,\\mathrm{s}$）');
      const playBtn = document.createElement('button');
      playBtn.className = 'lec12-chip';
      playBtn.textContent = simState.li5.playing ? '暂停' : '播放 / 暂停';
      playBtn.onclick = () => { simState.li5.playing = !simState.li5.playing; playBtn.classList.toggle('sel', simState.li5.playing); };
      const resetBtn = document.createElement('button');
      resetBtn.className = 'lec12-chip'; resetBtn.innerHTML = texHTML('回到 $t = 0$');
      resetBtn.onclick = () => { simState.li5.t = 0; simState.li5.playing = false; playBtn.classList.remove('sel'); sl.value = '0'; };
      const sl = document.createElement('input');
      sl.type = 'range'; sl.min = '0'; sl.max = '2'; sl.step = '0.02'; sl.value = String(simState.li5.t);
      sl.className = 'lec12-slider';
      sl.oninput = () => { simState.li5.t = Number(sl.value); simState.li5.playing = false; playBtn.classList.remove('sel'); };
      simCtrl.append(playBtn, resetBtn, sl);
      simState.li5._slider = sl;
    } else if (key === 'li6') {
      simTitle.innerHTML = texHTML('交互验证 · 例 6 双向 + 周期波速多解（$\\lambda=8\\,\\mathrm{m},\\ \\Delta t=1\\,\\mathrm{s}$）');
      const addBtn = (txt, fn, sel) => {
        const b = document.createElement('button'); b.className = 'lec12-chip' + (sel ? ' sel' : ''); b.innerHTML = texHTML(txt);
        b.onclick = () => { fn(); buildSimControls('li6'); }; simCtrl.appendChild(b);
      };
      addBtn('向右传 ($4n+1$)', () => { simState.li6.dir = 1; }, simState.li6.dir > 0);
      addBtn('向左传 ($4n+3$)', () => { simState.li6.dir = -1; }, simState.li6.dir < 0);
      for (let n = 0; n <= 5; n++) addBtn(`$n=${n}$`, () => { simState.li6.n = n; }, simState.li6.n === n);
    } else if (key === 'l6_1') {
      simTitle.innerHTML = texHTML('交互验证 · 练 6-1 锁死 $PQ=10\\,\\mathrm{m}$ 塞进 $n$ 个完整波');
      for (let n = 0; n <= 3; n++) {
        const b = document.createElement('button');
        b.className = 'lec12-chip' + (simState.l6_1.n === n ? ' sel' : '');
        b.innerHTML = texHTML(`$n = ${n}$`);
        b.onclick = () => { simState.l6_1.n = n; buildSimControls('l6_1'); };
        simCtrl.appendChild(b);
      }
    } else if (key === 'l6_2') {
      simTitle.innerHTML = texHTML('交互验证 · 练 6-2 空间多解 + $0\\sim 4\\,\\mathrm{s}$ 路程对比');
      for (let k = 0; k <= 2; k++) {
        const b = document.createElement('button');
        b.className = 'lec12-chip' + (simState.l6_2.k === k ? ' sel' : '');
        b.innerHTML = texHTML(`$k = ${k}$`);
        b.onclick = () => { simState.l6_2.k = k; buildSimControls('l6_2'); };
        simCtrl.appendChild(b);
      }
      const sl = document.createElement('input');
      sl.type = 'range'; sl.min = '0'; sl.max = '4'; sl.step = '0.05'; sl.value = String(simState.l6_2.t);
      sl.className = 'lec12-slider';
      sl.oninput = () => { simState.l6_2.t = Number(sl.value); };
      simCtrl.appendChild(sl);
    }
  }

  function drawSimCanvas() {
    if (!simCtx || !SIM_KEYS.has(curKey)) return;
    const g = simCtx, W = simCv.width, H = simCv.height;
    g.clearRect(0, 0, W, H);
    g.save();
    g.font = `600 28px ${FONT}`;

    if (curKey === 'li5') {
      const t = simState.li5.t;
      // 左图：波形 y(x,t) = -0.4 sin(π/2 * (x + 2t))（沿 -x 轴传播，v=2m/s）
      const lx0 = 90, lx1 = 660, cy = 430, amp = 210;
      g.strokeStyle = C.ink3; g.lineWidth = 3;
      g.beginPath(); g.moveTo(lx0, cy); g.lineTo(lx1 + 25, cy); g.moveTo(lx0, cy + amp + 50); g.lineTo(lx0, cy - amp - 50); g.stroke();
      g.fillStyle = C.ink; g.fillText('图甲 波形（向 −x 传）', lx0 + 16, 70);
      g.strokeStyle = C.ink; g.lineWidth = 5; g.beginPath();
      for (let px = lx0; px <= lx1; px += 4) {
        const xm = ((px - lx0) / (lx1 - lx0)) * 4;
        const ym = -0.4 * Math.sin((Math.PI / 2) * (xm + 2 * t));
        const py = cy - (ym / 0.4) * amp;
        if (px === lx0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke();
      // M(x=2), N(x=4)
      const mx = lx0 + (lx1 - lx0) * 0.5, my = cy - ((-0.4 * Math.sin((Math.PI / 2) * (2 + 2 * t))) / 0.4) * amp;
      const nx = lx1, ny = cy - ((-0.4 * Math.sin((Math.PI / 2) * (4 + 2 * t))) / 0.4) * amp;
      g.fillStyle = C.accent; g.beginPath(); g.arc(mx, my, 13, 0, TWO_PI); g.fill();
      g.fillText('M', mx + 14, my - 12);
      g.fillStyle = C.blue; g.beginPath(); g.arc(nx, ny, 13, 0, TWO_PI); g.fill();
      g.fillText('N', nx - 34, ny - 12);

      // 右图：M 振动图 y_M(t) = 0.4 sin(πt)
      const rx0 = 780, rx1 = 1340;
      g.strokeStyle = C.ink3; g.lineWidth = 3;
      g.beginPath(); g.moveTo(rx0, cy); g.lineTo(rx1 + 25, cy); g.moveTo(rx0, cy + amp + 50); g.lineTo(rx0, cy - amp - 50); g.stroke();
      g.fillStyle = C.ink; g.fillText('图乙 M 的振动图', rx0 + 16, 70);
      g.strokeStyle = C.accent; g.lineWidth = 5; g.beginPath();
      for (let px = rx0; px <= rx1; px += 4) {
        const tt = ((px - rx0) / (rx1 - rx0)) * 2;
        const py = cy - Math.sin(Math.PI * tt) * amp;
        if (px === rx0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke();
      const tx = rx0 + (t / 2) * (rx1 - rx0), ty = cy - Math.sin(Math.PI * t) * amp;
      g.fillStyle = C.accent; g.beginPath(); g.arc(tx, ty, 13, 0, TWO_PI); g.fill();
      simRead.innerHTML = texHTML(`$t=${t.toFixed(2)}\\,\\mathrm{s}$：$M$ 与 $N$ 始终反相；波向左（$-x$）传播，波速 $v=\\frac{\\lambda}{T}=2\\,\\mathrm{m/s}$。`);
    } else if (curKey === 'li6') {
      const { dir, n } = simState.li6;
      const sol = ex6Speed(n, dir);
      const x0 = 110, x1 = 1310, cy = 430, amp = 200, lamPx = x1 - x0;
      g.strokeStyle = C.ink3; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x0 - 30, cy); g.lineTo(x1 + 30, cy); g.stroke();
      // t=0 原实线
      g.strokeStyle = 'rgba(46,21,25,.28)'; g.lineWidth = 4; g.beginPath();
      for (let px = x0; px <= x1; px += 4) {
        const xm = ((px - x0) / lamPx) * 8;
        const py = cy - amp * Math.sin(TWO_PI * xm / 8);
        if (px === x0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke();
      // t=1s 移位后波形：y(x,1) = sin(2π(x - dir*dx)/8)
      g.strokeStyle = C.accent; g.lineWidth = 5; g.beginPath();
      for (let px = x0; px <= x1; px += 4) {
        const xm = ((px - x0) / lamPx) * 8;
        const py = cy - amp * Math.sin(TWO_PI * (xm - dir * sol.dx) / 8);
        if (px === x0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke();
      // 标 A(0), C(5), B(8)
      const cx = x0 + (5 / 8) * lamPx;
      g.strokeStyle = C.green; g.lineWidth = 3; g.setLineDash([8, 6]);
      g.beginPath(); g.moveTo(cx, cy - amp - 30); g.lineTo(cx, cy + amp + 30); g.stroke(); g.setLineDash([]);
      g.fillStyle = C.green; g.beginPath(); g.arc(cx, cy, 14, 0, TWO_PI); g.fill();
      g.fillStyle = C.ink; g.fillText('A(0)', x0 - 20, cy + 44); g.fillText('B(8m)', x1 - 50, cy + 44);
      g.fillStyle = C.green; g.fillText('C(5m) 过平衡位置', cx - 100, cy - amp - 44);
      const hitOpt = sol.v === 21 ? ' → 命中 C(21m/s)' : sol.v === 19 ? ' → 命中 D(19m/s)' : sol.v === 23 ? ' → 命中 B(23m/s)' : '';
      simRead.innerHTML = texHTML(`${dir > 0 ? '向右传' : '向左传'}，$n=${n}$：$\\Delta x=${sol.dx}\\,\\mathrm{m}\\Rightarrow v=${sol.v}\\,\\mathrm{m/s}$${hitOpt}；所有可能波速均为奇数，绝不可能是 $24\\,\\mathrm{m/s}$。`);
    } else if (curKey === 'l6_1') {
      const n = simState.l6_1.n;
      const sol = multiSolSpace(n, { dx: 10, T: 6, frac: 2 / 3 });
      const x0 = 160, x1 = 1260, cy = 430, amp = 200;
      g.strokeStyle = C.ink3; g.lineWidth = 3; g.beginPath(); g.moveTo(x0 - 50, cy); g.lineTo(x1 + 50, cy); g.stroke();
      const lamPx = (x1 - x0) / (n + 2 / 3);
      // t=0 时刻 Q(x=10) 刚向上起振 → 波向右传，y(x) = -A sin(2π(x-10)/λ)
      g.strokeStyle = C.ink; g.lineWidth = 5; g.beginPath();
      for (let px = x0 - 40; px <= x1 + 40; px += 3) {
        const py = cy - (-amp * Math.sin(TWO_PI * (px - x1) / lamPx));
        if (px === x0 - 40) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke();
      const pyP = cy - (-amp * Math.sin(TWO_PI * (x0 - x1) / lamPx));
      g.fillStyle = C.accent; g.beginPath(); g.arc(x0, pyP, 14, 0, TWO_PI); g.fill();
      g.fillText('P (x=0)', x0 - 40, cy - amp - 40);
      g.fillStyle = C.blue; g.beginPath(); g.arc(x1, cy, 14, 0, TWO_PI); g.fill();
      g.fillText('Q (x=10m, 起振↑)', x1 - 150, cy - amp - 40);
      const hitD = Math.abs(sol.lambda - 6) < 1e-6 ? '（命中选项 D！）' : '';
      simRead.innerHTML = texHTML(`$n=${n}$：$\\Delta t=6n+4=${sol.dt}\\,\\mathrm{s}$，$v=${sol.v.toFixed(2)}\\,\\mathrm{m/s}$，$\\lambda=\\frac{30}{3n+2}=${sol.lambda.toFixed(2)}\\,\\mathrm{m}$ ${hitD}`);
    } else if (curKey === 'l6_2') {
      const { k, t } = simState.l6_2;
      const sol = multiSolSpace(k, { dx: 6, T: 12, frac: 0.75 });
      const pl = l62PathLength(t);
      // 上半画空间波形（x1=12 到 x2=18）
      const x0 = 180, x1 = 1240, cy = 260, amp = 120;
      g.strokeStyle = C.ink3; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x0 - 40, cy); g.lineTo(x1 + 40, cy); g.stroke();
      const lamPx = (x1 - x0) / (k + 0.75);
      g.strokeStyle = C.ink; g.lineWidth = 4.5; g.beginPath();
      for (let px = x0 - 30; px <= x1 + 30; px += 3) {
        const py = cy - (-amp * Math.cos(TWO_PI * (px - x0) / lamPx));
        if (px === x0 - 30) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke();
      g.fillStyle = C.accent; g.beginPath(); g.arc(x0, cy + amp, 12, 0, TWO_PI); g.fill();
      g.fillText('x=12m (波谷)', x0 - 50, cy - amp - 24);
      g.fillStyle = C.blue; g.beginPath(); g.arc(x1, cy, 12, 0, TWO_PI); g.fill();
      g.fillText('x=18m (平衡↑)', x1 - 120, cy - amp - 24);

      // 下半画 0~t 路程对比柱状条
      const by1 = 560, by2 = 690, maxS = 8;
      g.fillStyle = C.ink; g.fillText(`0 ~ ${t.toFixed(2)}s 路程对比（打破 C 选项陷阱）`, 120, 495);
      g.fillStyle = C.accent; g.fillRect(310, by1 - 24, (pl.s1 / maxS) * 860, 44);
      g.fillStyle = C.ink; g.fillText('x=12m:', 120, by1 + 8); g.fillText(`${pl.s1.toFixed(2)} cm`, 330 + (pl.s1 / maxS) * 860, by1 + 8);
      g.fillStyle = C.blue; g.fillRect(310, by2 - 24, (pl.s2 / maxS) * 860, 44);
      g.fillStyle = C.ink; g.fillText('x=18m:', 120, by2 + 8); g.fillText(`${pl.s2.toFixed(2)} cm`, 330 + (pl.s2 / maxS) * 860, by2 + 8);
      simRead.innerHTML = texHTML(`$k=${k}\\Rightarrow \\lambda=\\frac{24}{4k+3}=${sol.lambda.toFixed(2)}\\,\\mathrm{m}$（$k=0$ 命中 B: $8\\,\\mathrm{m}$）；$t=${t.toFixed(2)}\\,\\mathrm{s}$ 时两质点路程不同！`);
    }
    g.restore();
  }

  function sim(dt) {
    if (layer && api) {
      const isMe = api.act >= 0 && api.act < ACTIVE.length;
      if (!isMe) layer.classList.remove('on');
    }
    if (curKey === 'li5' && simState.li5.playing) {
      simState.li5.t = (simState.li5.t + dt * 0.45) % 2;
      if (simState.li5._slider) simState.li5._slider.value = simState.li5.t.toFixed(2);
    }
  }

  function render(ctx, T, { a, s }) {
    if (!layer || !api) return;
    const { ox, oy, scale } = api.view();
    layer.style.transform = `translate(${ox}px,${oy}px) scale(${scale})`;
    const isMe = a >= 0 && a < ACTIVE.length;
    layer.classList.toggle('on', isMe);
    if (!isMe) return;
    const g = ACTIVE[a];
    const targetKey = g.keys[Math.min(s ?? 0, g.keys.length - 1)];
    if (a !== activeAct || (lastRendered !== `${a}:${targetKey}` && curKey !== targetKey && !layer.dataset.manual)) {
      renderQuestion(a, targetKey);
    }
    if (SIM_KEYS.has(curKey)) drawSimCanvas();
  }

  function onStep(a, s) {
    if (layer) delete layer.dataset.manual;
    const g = ACTIVE[a];
    if (g) renderQuestion(a, g.keys[Math.min(s, g.keys.length - 1)]);
  }

  // 当 compose 切换到别的段落时，确保本 DOM 覆盖层隐藏
  function hideLayer() { if (layer) layer.classList.remove('on'); }
  function tap(x, y) {
    // 翻页笔自动代做触发 tap(20,20) 时切到本幕下一道题
    if (x < 60 && y < 60 && api?.stepId) {
      api.done(api.stepId);
    }
  }
  function truncate() {}

  // 每幕 3 道题 → 2 个「切到下一题」步骤（全屏题目页不显示右侧板书区）
  const acts = ACTIVE.map(g => ({
    name: g.title,
    hideNotes: true,
    steps: g.keys.slice(0, -1).map((k, idx) => ({
      id: `${k}_next`,
      hint: `当前：${BY_KEY[k].label}（点红虚线标签「${BY_KEY[g.keys[idx + 1]].label}」切下一题）`,
      note: BY_KEY[k].label,
      auto: () => [{ at: 0, type: 'down', x: 20, y: 20 }, { at: 0.04, type: 'up', x: 20, y: 20 }],
    })),
  }));

  // 用 MutationObserver 兜底：若 board.js 换到非本模块幕时本模块 render 不再被调，依靠定期检查 api.act 隐藏
  function attach(x) {
    api = x;
    const origDone = x.done;
    void origDone;
  }

  return {
    acts, mount, attach, sim, render, tap, onStep, truncate, hideLayer, notesX: 1460,
  };
}
