// 第 13 讲 · 讲义 19 道原题黑板模块 + 3 道重头题交互验证台（练3-1、练3-2、练6-2）
// 题目文字与原图由 tools/extract_lec13_problems.py 从 docx 确定性生成（零改字），
// 答案默认隐藏，老师点击「显示答案与解析」才揭晓；打开左下粉笔即可直接在题图上圈画演算。
import { PROBLEMS } from './problems_docx.js';
import { TWO_PI, circularDoppler } from './lec13_math.js';
import { bindHighFreqPointerMove } from '../../player/pointer_input.js';

const GROUPS = [
  { title: '题型01 · 波的反射与折射',         keys: ['li1', 'l1_1', 'l1_2'] },
  { title: '题型02 · 波的衍射与条件',         keys: ['li2', 'l2_1', 'l2_2', 'l2_3', 'l2_4'] },
  { title: '题型03 · 波的叠加问题',           keys: ['li3_extra', 'li3', 'l3_1', 'l3_2'] },
  { title: '题型04 & 05 · 波的干涉与图样',    keys: ['li4_extra', 'li4', 'l4_1', 'l4_2', 'li5', 'l5_1'] },
  { title: '题型06 · 多普勒效应及其应用',     keys: ['li6', 'l6_1', 'l6_2'] },
];

// 课堂补充经典例题（独立维护，避免重跑 extract_lec13_problems.py 时覆盖）
const EXTRA_PROBLEMS = [
  {
    key: 'li3_extra',
    label: '补例',
    group: '题型03 · 波的叠加问题',
    stem: '驻波是指频率相同、传输方向相反的两列波沿着传输线传播时形成的一种分布状态。其中的一个波一般是另一个波的反射波。研究驻波的实验装置如图所示，左侧为一波源 $P$，右侧连接一固定挡板，波源产生的波沿 $3\\,\\mathrm{m}$ 长的绳子向右传播，到达挡板后被反射回来，反射的波会存在半波损失（反射波与入射波的起振方向相反）。现左侧波源从 $t=0$ 时刻开始振动，经过 $0.04\\,\\mathrm{s}$，波传播到了距离波源 $1\\,\\mathrm{m}$ 的 $M$ 点，则 $0.2\\,\\mathrm{s}$ 时波形图为（ ）',
    options: [],
    optionImages: [
      { label: 'A', src: 'img/li3_extra_a.svg' },
      { label: 'B', src: 'img/li3_extra_b.svg' },
      { label: 'C', src: 'img/li3_extra_c.svg' },
      { label: 'D', src: 'img/li3_extra_d.svg' },
    ],
    images: ['img/li3_extra_stem.svg'],
    answer: 'A',
    explain: '由 $t=0.04\\,\\mathrm{s}$ 时波传到 $x=1\\,\\mathrm{m}$ 处恰为一个完整波长，得 $\\lambda=1\\,\\mathrm{m}$、$T=0.04\\,\\mathrm{s}$、波速 $v=\\lambda/T=25\\,\\mathrm{m/s}$。$t=0.2\\,\\mathrm{s}=5T$ 时波总传播距离 $s=vt=5\\,\\mathrm{m}$：向右传 $3\\,\\mathrm{m}$ 到达固定挡板后反射向左传播 $2\\,\\mathrm{m}$（回到 $x=1\\,\\mathrm{m}$ 处）。故 $x\\in[0,1\\,\\mathrm{m}]$ 仅有入射波（1 个波长、振幅 $A$，先谷后峰）；$x\\in[1,3\\,\\mathrm{m}]$ 为入射波与半波损失反射波叠加，波长仍为 $1\\,\\mathrm{m}$（排除 C、D），且固定端反相反射使此刻两波恰同相加强，振幅叠加为 $2A$、先谷后峰（排除 B），选 A。',
  },
  {
    key: 'li4_extra',
    label: '补例',
    group: '题型04 & 05 · 波的干涉与图样',
    stem: '如图所示，在同一均匀介质中有 $S_1$ 和 $S_2$ 两个波源，这两个波源的频率、振动方向均相同，且振动的步调完全相同，$S_1$ 和 $S_2$ 之间相距两个波长，$B$ 点为 $S_1$ 和 $S_2$ 连线的中点，今以 $B$ 点为圆心，以 $R=BS_1$ 为半径画圆，在该圆周的上半圆部分（$S_1$ 和 $S_2$ 两波源除外）共有几个振动加强的点（ ）',
    options: ['A．2个', 'B．3个', 'C．4个', 'D．5个'],
    images: ['img/li4_extra.svg'],
    answer: 'B',
    explain: '两波源振动步调完全相同，加强条件为波程差 $\\Delta r=|PS_1-PS_2|=k\\lambda$（$k=0,1,2\\dots$）。因 $S_1S_2=2\\lambda$，对上半圆上任意点 $P$（不含 $S_1,S_2$），由三角形两边之差小于第三边知 $0\\le\\Delta r<2\\lambda$：故可取 $k=0$（正上方中垂线顶点，1 个）与 $k=1$（左右对称各 1 个，共 2 个）；$k=2$ 恰落在 $S_1、S_2$ 处（题意除外）。因此上半圆共有 $1+2=3$ 个振动加强的点，选 B。',
  },
];

// 强化班（第13讲 2.pdf）共 15 道共选题，题号后标「强」（仅缺精创拔高题 l2_3/l2_4/l3_2/l4_2）
const QH_KEYS = new Set([
  'li1', 'l1_1', 'l1_2',
  'li2', 'l2_1', 'l2_2',
  'li3', 'l3_1',
  'li4', 'l4_1', 'li5', 'l5_1',
  'li6', 'l6_1', 'l6_2',
]);

const BY_KEY = Object.fromEntries([...PROBLEMS, ...EXTRA_PROBLEMS].map(p => [p.key, p]));
const SIM_KEYS = new Set(['li3_extra', 'l3_1', 'l3_2', 'li4_extra', 'l6_2']);
const WIDE_BANNER_KEYS = new Set(['l3_1', 'l3_2']);
const LANDSCAPE_SPLIT_KEYS = new Set(['l2_1', 'l2_4', 'l4_1', 'li5']);
const C = { accent: '#B81D2C', ink: '#2E1519', ink3: '#97817C', blue: '#2563eb', gold: '#C27C0E', green: '#15803d', line: '#EFC0B8' };
const FONT = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';

export function lec13ProblemsBoard({ groups = null } = {}) {
  const ACTIVE = groups ? groups.map(i => GROUPS[i]) : GROUPS;
  let api = null;
  let layer = null, tabsEl = null, cardEl = null, ansBtn = null, simBox = null, simTabBtn = null, simTitle = null, simCv = null, simCtx = null, simCtrl = null, simRead = null;
  let activeAct = -1, curKey = null, ansOpen = false, simOpen = false, lastRendered = '';

  const simState = {
    li3_extra: { t: 0.04, playing: false },
    l3_1: { t: 0, playing: false },
    l3_2: { t: 0, once: false, playing: false },
    li4_extra: { deg: 62, dLam: 2, showLines: false, fullCircle: false },
    l6_2: { deg: 90, playing: false },
  };

  function texHTML(str) { return api ? api.texHTML(str) : str; }
  function visibleLen(str) {
    return String(str)
      .replace(/\\mathrm\{([^}]*)\}/g, '$1')
      .replace(/\\text\{([^}]*)\}/g, '$1')
      .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '$1/$2')
      .replace(/\\[a-zA-Z]+/g, 'x')
      .replace(/[$^{}_~]/g, '')
      .trim().length;
  }
  function formatOptHTML(raw) {
    const m = String(raw).match(/^\s*([A-D])[\.．、]\s*(.*)$/s);
    if (!m) return `<div class="lec13-opt"><div class="lec13-opt-txt">${texHTML(raw)}</div></div>`;
    return `<div class="lec13-opt"><span class="lec13-opt-key">${m[1]}.</span><div class="lec13-opt-txt">${texHTML(m[2])}</div></div>`;
  }
  function fitCard() {
    if (!cardEl) return;
    let s = 1.0;
    cardEl.style.setProperty('--qs', '1');
    while (s > 0.54 && cardEl.scrollHeight > cardEl.clientHeight) {
      s = +(s - 0.02).toFixed(2);
      cardEl.style.setProperty('--qs', String(s));
    }
  }

  function mount({ stage, ui }) {
    layer = document.createElement('div');
    layer.className = 'lec13-layer';
    layer.innerHTML = `
      <div class="lec13-tabs"></div>
      <div class="lec13-card"></div>
      <div class="lec13-sim">
        <div class="lec13-sim-title"></div>
        <canvas width="1416" height="840"></canvas>
        <div class="lec13-sim-ctrl"></div>
        <div class="lec13-sim-readout"></div>
      </div>
      <div class="lec13-actions">
        <button class="lec13-ans-btn" type="button">显示答案与解析</button>
        <span class="lec13-hint-tip">开左下「粉笔」可直接在题图与空白处圈画演算；点上方标签或按翻页笔切换题目</span>
      </div>`;
    stage.insertBefore(layer, stage.querySelector('.bd-ink'));
    simTabBtn = document.createElement('button');
    simTabBtn.className = 'lec13-sim-tab';
    simTabBtn.type = 'button';
    simTabBtn.setAttribute('aria-label', '展开互动验证台');
    simTabBtn.innerHTML = '<span class="arrow">‹</span><span>互<br>动<br>验<br>证</span>';
    (ui || stage).appendChild(simTabBtn);
    tabsEl = layer.querySelector('.lec13-tabs');
    cardEl = layer.querySelector('.lec13-card');
    simBox = layer.querySelector('.lec13-sim');
    simTitle = simBox.querySelector('.lec13-sim-title');
    simCv = simBox.querySelector('canvas');
    simCv.style.touchAction = 'none';
    simCtx = simCv.getContext('2d');
    // 支持在圆周互动台直接拖动点 P（li4_extra），高频原始采样无重排
    let dragP = false, dragPid = null, dragRect = null;
    const updatePFromPointer = (e, rc) => {
      if (curKey !== 'li4_extra') return;
      const box = rc || simCv.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const x = ((e.clientX - box.left) / box.width) * simCv.width;
      const y = ((e.clientY - box.top) / box.height) * simCv.height;
      const cx = 708, cy = 445;
      let deg = (Math.atan2(cy - y, x - cx) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      const st = simState.li4_extra;
      if (!st.fullCircle) deg = Math.max(4, Math.min(176, deg > 180 ? (deg > 270 ? 4 : 176) : deg));
      else if (Math.abs(deg) < 3 || Math.abs(deg - 360) < 3) deg = 3;
      else if (Math.abs(deg - 180) < 3) deg = 177;
      st.deg = deg;
      const sl = simCtrl.querySelector('.lec13-slider'); if (sl) sl.value = st.deg;
      drawSim();
    };
    const endDrag = () => { dragP = false; dragPid = null; dragRect = null; };
    simCv.addEventListener('pointerdown', e => {
      if (curKey !== 'li4_extra') return;
      e.preventDefault();
      dragP = true; dragPid = e.pointerId; dragRect = simCv.getBoundingClientRect();
      simCv.setPointerCapture(e.pointerId);
      updatePFromPointer(e, dragRect);
    });
    bindHighFreqPointerMove(simCv, (events, rawEv) => {
      rawEv.preventDefault();
      updatePFromPointer(events[events.length - 1], dragRect);
    }, e => dragP && e.pointerId === dragPid);
    simCv.addEventListener('pointerup', endDrag);
    simCv.addEventListener('pointercancel', endDrag);
    simCtrl = simBox.querySelector('.lec13-sim-ctrl');
    simRead = simBox.querySelector('.lec13-sim-readout');
    ansBtn = layer.querySelector('.lec13-ans-btn');
    ansBtn.onclick = () => {
      ansOpen = !ansOpen;
      ansBtn.classList.toggle('open', ansOpen);
      ansBtn.textContent = ansOpen ? '隐藏答案与解析' : '显示答案与解析';
      const box = cardEl.querySelector('.lec13-ans');
      if (box) {
        box.classList.toggle('open', ansOpen);
        fitCard();
      }
    };
    const syncSimDrawer = (instant = false) => {
      const hasSim = Boolean(curKey && SIM_KEYS.has(curKey));
      const open = hasSim && simOpen;
      const q = curKey ? BY_KEY[curKey] : null;
      const isTextOnly = Boolean(q && !q.images.length && !q.optionImages?.length);
      const isSplitLR = Boolean(!open && q && q.images.length > 0 && !q.optionImages?.length && !WIDE_BANNER_KEYS.has(curKey));
      if (instant) cardEl.classList.add('no-trans');
      cardEl.classList.toggle('wide', !open);
      cardEl.classList.toggle('split-lr', isSplitLR);
      cardEl.classList.toggle('text-only', isTextOnly);
      simBox.classList.toggle('on', hasSim);
      simBox.classList.toggle('open', open);
      if (simTabBtn) {
        simTabBtn.classList.toggle('show', hasSim);
        simTabBtn.classList.toggle('open', open);
        simTabBtn.innerHTML = open
          ? '<span class="arrow">›</span><span>收<br>起</span>'
          : '<span class="arrow">‹</span><span>互<br>动<br>验<br>证</span>';
      }
      const optsEl = cardEl.querySelector('.lec13-opts');
      if (q && optsEl && !q.optionImages?.length) {
        const longOpt = isSplitLR || q.options.some(o => visibleLen(o) > (open ? 22 : 42));
        optsEl.classList.toggle('single', longOpt);
      }
      if (instant) void cardEl.offsetWidth;
      fitCard();
      if (instant) {
        void cardEl.offsetWidth;
        cardEl.classList.remove('no-trans');
      }
      if (open) {
        drawSim();
      } else if (curKey && simState[curKey] && 'playing' in simState[curKey]) {
        simState[curKey].playing = false;
      }
    };
    cardEl.addEventListener('transitionend', e => {
      if (e.target === cardEl && e.propertyName === 'width') fitCard();
    });
    document.fonts?.ready?.then(() => fitCard());
    if (simTabBtn) {
      simTabBtn.onclick = () => {
        if (!curKey || !SIM_KEYS.has(curKey)) return;
        simOpen = !simOpen;
        syncSimDrawer(false);
        // 卡片宽度过渡完毕后兜底补一次精确 fitCard
        setTimeout(fitCard, 310);
      };
    }
    layer._syncSimDrawer = syncSimDrawer;
  }

  function renderQuestion(aIdx, key) {
    if (!layer || !BY_KEY[key]) return;
    activeAct = aIdx; curKey = key; ansOpen = false; simOpen = false;
    ansBtn.classList.remove('open'); ansBtn.textContent = '显示答案与解析';
    const g = ACTIVE[aIdx];
    const q = BY_KEY[key];
    const hasSim = SIM_KEYS.has(key);

    const curIdx = g.keys.indexOf(key);
    const nextKey = curIdx >= 0 && curIdx + 1 < g.keys.length ? g.keys[curIdx + 1] : null;
    tabsEl.innerHTML = `<span class="lec13-group">${g.title}</span>` +
      g.keys.map(k => {
        const qh = QH_KEYS.has(k) ? '<span class="lec13-qh">强</span>' : '';
        return `<button type="button" class="lec13-tab ${k === key ? 'sel' : ''} ${k === nextKey ? 'next-hint' : ''}" data-k="${k}">${BY_KEY[k].label}${qh}</button>`;
      }).join('');
    tabsEl.querySelectorAll('button').forEach(b => {
      b.onclick = () => {
        if (layer) layer.dataset.manual = '1';
        renderQuestion(aIdx, b.dataset.k);
        const idx = g.keys.indexOf(b.dataset.k);
        while (api && api.act === aIdx && api.step < idx && api.stepId) api.done(api.stepId);
      };
    });

    const isWideFit = LANDSCAPE_SPLIT_KEYS.has(key);
    const imgsHTML = q.images.length
      ? `<div class="lec13-imgs">${q.images.map(src => `<img src="${src}"${isWideFit ? ' class="img-wide-fit"' : ''} alt="">`).join('')}</div>` : '';
    const optsHTML = q.optionImages?.length
      ? `<div class="lec13-opts">${q.optionImages.map(o => `<div class="lec13-opt lec13-opt-img"><span class="lec13-opt-lbl">${o.label}.</span><img src="${o.src}" alt="${o.label}"></div>`).join('')}</div>`
      : q.options.length
        ? `<div class="lec13-opts">${q.options.map(formatOptHTML).join('')}</div>` : '';
    cardEl.innerHTML = `
      <div class="lec13-stem">${texHTML(q.stem).replace(/\n/g, '<br>')}</div>
      <div class="lec13-body">
        ${imgsHTML}
        ${optsHTML}
      </div>
      <div class="lec13-ans"><b>答案：${texHTML(q.answer)}</b>${texHTML(q.explain)}</div>`;
    cardEl.scrollTop = 0;
    cardEl.querySelectorAll('img').forEach(im => {
      if (!im.complete) im.addEventListener('load', fitCard, { once: true });
    });

    if (hasSim) buildSimControls(key);
    layer._syncSimDrawer?.(true);
  }

  function buildSimControls(key) {
    if (key === 'li3_extra') {
      simTitle.textContent = '互动验证台：固定挡板半波损失反射与驻波叠加（v = 25 m/s）';
      const st = simState.li3_extra;
      simCtrl.innerHTML = `
        <button type="button" class="lec13-chip ${Math.abs(st.t) < 0.004 ? 'sel' : ''}" data-t="0">$t=0$</button>
        <button type="button" class="lec13-chip ${Math.abs(st.t - 0.04) < 0.004 ? 'sel' : ''}" data-t="0.04">$0.04\\,\\mathrm{s}$ (到M)</button>
        <button type="button" class="lec13-chip ${Math.abs(st.t - 0.12) < 0.004 ? 'sel' : ''}" data-t="0.12">$0.12\\,\\mathrm{s}$ (撞板)</button>
        <button type="button" class="lec13-chip ${Math.abs(st.t - 0.20) < 0.004 ? 'sel' : ''}" data-t="0.20">$0.20\\,\\mathrm{s}$ (选A)</button>
        <button type="button" class="lec13-chip" data-play="1">${st.playing ? '⏸ 暂停' : '▶ 连续传播'}</button>
        <input class="lec13-slider" type="range" min="0" max="0.24" step="0.002" value="${st.t}">`;
      simCtrl.querySelectorAll('button[data-t]').forEach(b => {
        b.onclick = () => { st.playing = false; st.t = parseFloat(b.dataset.t); buildSimControls('li3_extra'); drawSim(); };
      });
      simCtrl.querySelector('[data-play]').onclick = () => { st.playing = !st.playing; buildSimControls('li3_extra'); };
      simCtrl.querySelector('.lec13-slider').oninput = e => { st.playing = false; st.t = parseFloat(e.target.value); drawSim(); };
    } else if (key === 'l3_1') {
      simTitle.textContent = '互动验证台：甲乙两列波相向平移叠加（v = 1 m/s）';
      const st = simState.l3_1;
      simCtrl.innerHTML = `
        <button type="button" class="lec13-chip ${st.t === 0 ? 'sel' : ''}" data-t="0">$t=0$</button>
        <button type="button" class="lec13-chip ${Math.abs(st.t - 0.2) < 0.02 ? 'sel' : ''}" data-t="0.2">$t=0.2\\,\\mathrm{s}$ (刚到F)</button>
        <button type="button" class="lec13-chip ${Math.abs(st.t - 0.5) < 0.02 ? 'sel' : ''}" data-t="0.5">$t=0.5\\,\\mathrm{s}$ (峰峰遇)</button>
        <button type="button" class="lec13-chip" data-play="1">${st.playing ? '⏸ 暂停' : '▶ 连续传播'}</button>
        <input class="lec13-slider" type="range" min="0" max="0.9" step="0.02" value="${st.t}">`;
      simCtrl.querySelectorAll('button[data-t]').forEach(b => {
        b.onclick = () => { st.playing = false; st.t = parseFloat(b.dataset.t); buildSimControls('l3_1'); drawSim(); };
      });
      simCtrl.querySelector('[data-play]').onclick = () => { st.playing = !st.playing; buildSimControls('l3_1'); };
      simCtrl.querySelector('.lec13-slider').oninput = e => { st.playing = false; st.t = parseFloat(e.target.value); drawSim(); };
    } else if (key === 'l3_2') {
      simTitle.textContent = '互动验证台：相向波前传播与 P / M / Q 振动状态';
      const st = simState.l3_2;
      simCtrl.innerHTML = `
        <button type="button" class="lec13-chip ${st.t === 0 ? 'sel' : ''}" data-t="0">$t=0$</button>
        <button type="button" class="lec13-chip ${Math.abs(st.t - 0.75) < 0.02 ? 'sel' : ''}" data-t="0.75">$t_1=0.75\\,\\mathrm{s}$ (到M)</button>
        <button type="button" class="lec13-chip ${Math.abs(st.t - 1.5) < 0.02 ? 'sel' : ''}" data-t="1.5">$t_2=1.5\\,\\mathrm{s}$ (乙到P)</button>
        <button type="button" class="lec13-chip ${st.once ? 'sel' : ''}" data-once="1">${st.once ? '单周期脉冲' : '持续波源'}</button>
        <button type="button" class="lec13-chip" data-play="1">${st.playing ? '⏸ 暂停' : '▶ 播放'}</button>
        <input class="lec13-slider" type="range" min="0" max="2.4" step="0.025" value="${st.t}">`;
      simCtrl.querySelectorAll('button[data-t]').forEach(b => {
        b.onclick = () => { st.playing = false; st.t = parseFloat(b.dataset.t); buildSimControls('l3_2'); drawSim(); };
      });
      simCtrl.querySelector('[data-once]').onclick = () => { st.once = !st.once; buildSimControls('l3_2'); drawSim(); };
      simCtrl.querySelector('[data-play]').onclick = () => { st.playing = !st.playing; buildSimControls('l3_2'); };
      simCtrl.querySelector('.lec13-slider').oninput = e => { st.playing = false; st.t = parseFloat(e.target.value); drawSim(); };
    } else if (key === 'li4_extra') {
      simTitle.textContent = '互动验证台：圆周上拖动点 P 测波程差 Δr · 双曲线数加强点';
      const st = simState.li4_extra;
      const maxDeg = st.fullCircle ? 356 : 176;
      simCtrl.innerHTML = `
        <button type="button" class="lec13-chip ${st.showLines ? 'sel' : ''}" data-lines="1">显示加强线与交点</button>
        <button type="button" class="lec13-chip ${st.dLam === 2 ? 'sel' : ''}" data-dlam="2">$S_1S_2=2\\lambda$</button>
        <button type="button" class="lec13-chip ${st.dLam === 2.5 ? 'sel' : ''}" data-dlam="2.5">$2.5\\lambda$</button>
        <button type="button" class="lec13-chip ${st.dLam === 3 ? 'sel' : ''}" data-dlam="3">$3\\lambda$</button>
        <button type="button" class="lec13-chip ${st.fullCircle ? 'sel' : ''}" data-full="1">${st.fullCircle ? '整圆（拓展）' : '仅上半圆'}</button>
        <input class="lec13-slider" type="range" min="4" max="${maxDeg}" step="0.5" value="${Math.min(maxDeg, st.deg)}">`;
      simCtrl.querySelector('[data-lines]').onclick = () => { st.showLines = !st.showLines; buildSimControls('li4_extra'); drawSim(); };
      simCtrl.querySelectorAll('[data-dlam]').forEach(b => {
        b.onclick = () => { st.dLam = parseFloat(b.dataset.dlam); buildSimControls('li4_extra'); drawSim(); };
      });
      simCtrl.querySelector('[data-full]').onclick = () => {
        st.fullCircle = !st.fullCircle;
        if (!st.fullCircle && st.deg > 176) st.deg = 62;
        buildSimControls('li4_extra'); drawSim();
      };
      simCtrl.querySelector('.lec13-slider').oninput = e => { st.deg = parseFloat(e.target.value); drawSim(); };
    } else if (key === 'l6_2') {
      simTitle.textContent = '互动验证台：逆时针圆周运动声源沿 OP 径向分速度';
      const st = simState.l6_2;
      simCtrl.innerHTML = `
        <button type="button" class="lec13-chip ${Math.abs(st.deg - 90) < 4 ? 'sel' : ''}" data-d="90">$A$ 点（靠近）</button>
        <button type="button" class="lec13-chip ${Math.abs(st.deg - 180) < 4 ? 'sel' : ''}" data-d="180">$B$ 点（垂直）</button>
        <button type="button" class="lec13-chip ${Math.abs(st.deg - 270) < 4 ? 'sel' : ''}" data-d="270">$C$ 点（远离）</button>
        <button type="button" class="lec13-chip ${Math.abs(st.deg % 360) < 4 ? 'sel' : ''}" data-d="0">$D$ 点（垂直）</button>
        <button type="button" class="lec13-chip" data-play="1">${st.playing ? '⏸ 暂停' : '▶ 旋转'}</button>
        <input class="lec13-slider" type="range" min="0" max="360" step="2" value="${st.deg}">`;
      simCtrl.querySelectorAll('button[data-d]').forEach(b => {
        b.onclick = () => { st.playing = false; st.deg = parseFloat(b.dataset.d); buildSimControls('l6_2'); drawSim(); };
      });
      simCtrl.querySelector('[data-play]').onclick = () => { st.playing = !st.playing; buildSimControls('l6_2'); };
      simCtrl.querySelector('.lec13-slider').oninput = e => { st.playing = false; st.deg = parseFloat(e.target.value); drawSim(); };
    }
    simCtrl.querySelectorAll('.lec13-chip').forEach(btn => {
      if (btn.textContent.includes('$')) btn.innerHTML = texHTML(btn.textContent);
    });
  }

  function drawSim() {
    if (!simCtx || !SIM_KEYS.has(curKey)) return;
    const c = simCtx, W = simCv.width, H = simCv.height;
    c.clearRect(0, 0, W, H);
    c.save();

    if (curKey === 'li3_extra') {
      const t = simState.li3_extra.t;
      const v = 25, lam = 1, Tper = 0.04, L = 3;
      const s = v * t;
      const x0 = 110, x1 = 1280, yc = 435, amp = 125;
      const px = x => x0 + (x / L) * (x1 - x0);
      // 坐标轴与右端固定挡板
      c.strokeStyle = 'rgba(94,74,71,.35)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(x0, yc); c.lineTo(x1, yc); c.stroke();
      c.strokeStyle = C.ink; c.lineWidth = 5;
      c.beginPath(); c.moveTo(x1, yc - 210); c.lineTo(x1, yc + 210); c.stroke();
      c.lineWidth = 2.6;
      for (let yy = yc - 196; yy <= yc + 206; yy += 22) {
        c.beginPath(); c.moveTo(x1, yy); c.lineTo(x1 + 22, yy - 16); c.stroke();
      }
      // 反射波前竖虚线（t > 0.12s 时标出叠加区边界 x = 6 - vt）
      const xRefFront = Math.max(0, 6 - s);
      if (s > L) {
        const rx = px(xRefFront);
        c.save();
        c.fillStyle = 'rgba(184,29,44,0.05)';
        c.fillRect(rx, yc - 268, x1 - rx, 536);
        c.strokeStyle = 'rgba(194,124,14,0.65)'; c.lineWidth = 2.8; c.setLineDash([10, 8]);
        c.beginPath(); c.moveTo(rx, yc - 268); c.lineTo(rx, yc + 268); c.stroke();
        c.setLineDash([]);
        c.font = `700 22px ${FONT}`; c.textAlign = 'center'; c.fillStyle = C.gold;
        c.fillText(`← 反射波前 x=${xRefFront.toFixed(2)}m`, Math.max(rx, x0 + 145), yc - 278);
        c.restore();
      }
      const yInc = x => (x <= s ? Math.sin(TWO_PI * (t / Tper - x / lam)) : 0);
      const yRef = x => (s > L && x >= 6 - s ? -Math.sin(TWO_PI * (t / Tper - (6 - x) / lam)) : 0);
      const drawW = (fn, col, lw, dash = []) => {
        c.strokeStyle = col; c.lineWidth = lw; c.setLineDash(dash); c.beginPath();
        for (let i = 0; i <= 300; i++) {
          const xv = (i / 300) * L, X = px(xv), Y = yc - fn(xv) * amp;
          i === 0 ? c.moveTo(X, Y) : c.lineTo(X, Y);
        }
        c.stroke(); c.setLineDash([]);
      };
      drawW(yInc, C.blue, 4, [10, 8]);
      if (s > L) drawW(yRef, C.gold, 4, [10, 8]);
      drawW(x => yInc(x) + yRef(x), C.accent, 6.5);
      // 刻度点 P(0), M(1m), 2m, 挡板(3m)
      for (const [xv, lbl] of [[0, 'P (0)'], [1, 'M (1 m)'], [2, '2 m'], [3, '挡板 (3 m)']]) {
        const X = px(xv);
        c.fillStyle = xv === 0 || xv === 1 ? C.accent : C.ink;
        c.beginPath(); c.arc(X, yc, 8, 0, TWO_PI); c.fill();
        c.font = `700 26px ${FONT}`; c.textAlign = 'center';
        c.fillText(lbl, X, yc + 245);
      }
      c.font = `700 28px ${FONT}`; c.textAlign = 'left'; c.fillStyle = C.ink;
      const refDist = Math.max(0, s - L);
      c.fillText(`t = ${t.toFixed(3)} s (${(t / Tper).toFixed(2)}T) · 总路程 ${s.toFixed(2)} m${s > L ? `（反射回传 ${refDist.toFixed(2)} m）` : ''}`, 68, 62);
      c.font = `600 22px ${FONT}`;
      c.fillStyle = C.blue; c.fillText('--- 入射波（向右）', 68, 102);
      c.fillStyle = C.gold; c.fillText('--- 反射波（半波损失向左）', 310, 102);
      c.fillStyle = C.accent; c.fillText('━ 绳上合波', 625, 102);
      simRead.innerHTML = s <= L
        ? texHTML(`$t=${t.toFixed(2)}\\,\\mathrm{s}$ 时，入射波向右推进 $s=vt=${s.toFixed(2)}\\,\\mathrm{m}$，尚未到达右端固定挡板（$t=0.04\\,\\mathrm{s}$ 恰到 $M$ 点 $\\Rightarrow \\lambda=1\\,\\mathrm{m},\\ v=25\\,\\mathrm{m/s}$）。`)
        : `${texHTML(`$t=${t.toFixed(2)}\\,\\mathrm{s}$ 时，反射波已从挡板向左传回 $${refDist.toFixed(2)}\\,\\mathrm{m}$：$[${xRefFront.toFixed(2)},\\,3\\,\\mathrm{m}]$ 为叠加区，`)}<b>${texHTML('波长仍为 $1\\,\\mathrm{m}$')}</b>${texHTML('；$t=0.20\\,\\mathrm{s}$ 时两波在 $[1,3\\,\\mathrm{m}]$ 恰同相叠加为 $2A$（先谷后峰，选 A）。')}`;
    } else if (curKey === 'l3_1') {
      const t = simState.l3_1.t;
      const x0 = 110, x1 = 1310, yc = 420, amp = 175;
      const px = x => x0 + (x / 1.2) * (x1 - x0);
      // 坐标轴与标尺
      c.strokeStyle = 'rgba(94,74,71,.35)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(x0 - 20, yc); c.lineTo(x1 + 25, yc); c.stroke();
      const y1At = x => { const xr = x - t; return (xr >= 0 && xr <= 0.4) ? Math.sin(TWO_PI * (xr / 0.4)) : 0; };
      const y2At = x => { const xr = x + t; return (xr >= 0.8 && xr <= 1.2) ? -Math.sin(TWO_PI * ((xr - 0.8) / 0.4)) : 0; };
      // 甲波(蓝虚线) 乙波(金虚线) 合波(深红实线)
      const drawWave = (fn, col, lw, dash = []) => {
        c.strokeStyle = col; c.lineWidth = lw; c.setLineDash(dash); c.beginPath();
        for (let i = 0; i <= 240; i++) {
          const xv = (i / 240) * 1.2, X = px(xv), Y = yc - fn(xv) * amp;
          i === 0 ? c.moveTo(X, Y) : c.lineTo(X, Y);
        }
        c.stroke(); c.setLineDash([]);
      };
      drawWave(y1At, C.blue, 4, [10, 8]);
      drawWave(y2At, C.gold, 4, [10, 8]);
      drawWave(x => y1At(x) + y2At(x), C.accent, 6.5);

      for (const [xv, lbl] of [[0, 'A(0)'], [0.4, 'C'], [0.5, 'E(0.5)'], [0.6, 'F(0.6)'], [0.7, 'G(0.7)'], [0.8, 'D'], [1.2, 'B(1.2)']]) {
        const X = px(xv);
        c.fillStyle = lbl.startsWith('F') ? C.accent : C.ink;
        c.beginPath(); c.arc(X, yc, 7, 0, TWO_PI); c.fill();
        c.font = `700 26px ${FONT}`; c.textAlign = 'center';
        c.fillText(lbl, X, yc + 44);
      }
      const f1 = y1At(0.6), f2 = y2At(0.6), fSum = f1 + f2;
      const fx = px(0.6);
      // F 点竖直切片标尺（呼应第 1 幕叠加切片法）
      c.save();
      c.strokeStyle = 'rgba(46,21,25,.38)'; c.lineWidth = 3; c.setLineDash([8, 6]);
      c.beginPath(); c.moveTo(fx, yc - amp * 2.15); c.lineTo(fx, yc + amp * 1.45); c.stroke();
      c.setLineDash([]);
      c.lineWidth = 4;
      c.strokeStyle = C.blue; c.beginPath(); c.moveTo(fx - 10, yc); c.lineTo(fx - 10, yc - f1 * amp); c.stroke();
      c.strokeStyle = C.gold; c.beginPath(); c.moveTo(fx + 10, yc); c.lineTo(fx + 10, yc - f2 * amp); c.stroke();
      c.restore();
      c.fillStyle = C.blue;  c.beginPath(); c.arc(fx, yc - f1 * amp, 8, 0, TWO_PI); c.fill();
      c.fillStyle = C.gold;  c.beginPath(); c.arc(fx, yc - f2 * amp, 8, 0, TWO_PI); c.fill();
      c.fillStyle = C.green; c.beginPath(); c.arc(fx, yc - fSum * amp, 12, 0, TWO_PI); c.fill();
      c.font = `700 28px ${FONT}`; c.textAlign = 'left'; c.fillStyle = C.ink;
      c.fillText(`t = ${t.toFixed(2)} s · 甲向右移 ${t.toFixed(2)} m，乙向左移 ${t.toFixed(2)} m`, 72, 68);
      simRead.innerHTML = texHTML(`$t=${t.toFixed(2)}\\,\\mathrm{s}$ 时，$F$ 点切片：$y_{\\text{甲}}=${f1.toFixed(2)}A,\\ y_{\\text{乙}}=${f2.toFixed(2)}A \\Rightarrow y_F=${fSum.toFixed(2)}A$（$t=0.2\\,\\mathrm{s}$ 时恰抵消为 $0$；$t=0.5\\,\\mathrm{s}$ 时峰峰重合 $y_F=2A$）。`);
    } else if (curKey === 'l3_2') {
      const { t, once } = simState.l3_2;
      const x0 = 90, x1 = 1326, yc = 420, amp = 155;
      const px = x => x0 + ((x + 0.2) / 1.4) * (x1 - x0);
      c.strokeStyle = 'rgba(94,74,71,.35)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(x0 - 20, yc); c.lineTo(x1 + 20, yc); c.stroke();
      const v = 0.4, lam = 0.4;
      const y1At = x => {
        const d = x - (-0.2), travel = v * t + 0.4;
        if (d < 0 || d > travel) return 0;
        const u = (travel - d) / lam; // 传过的周期数
        if (once && u > 1) return 0;
        return -Math.sin(TWO_PI * u);
      };
      const y2At = x => {
        const d = 1.2 - x, travel = v * t + 0.4;
        if (d < 0 || d > travel) return 0;
        const u = (travel - d) / lam;
        if (once && u > 1) return 0;
        return -Math.sin(TWO_PI * u);
      };
      const drawW = (fn, col, lw, dash = []) => {
        c.strokeStyle = col; c.lineWidth = lw; c.setLineDash(dash); c.beginPath();
        for (let i = 0; i <= 260; i++) {
          const xv = -0.2 + (i / 260) * 1.4, X = px(xv), Y = yc - fn(xv) * amp;
          i === 0 ? c.moveTo(X, Y) : c.lineTo(X, Y);
        }
        c.stroke(); c.setLineDash([]);
      };
      drawW(y1At, C.blue, 4, [10, 8]);
      drawW(y2At, C.gold, 4, [10, 8]);
      drawW(x => y1At(x) + y2At(x), C.accent, 6.5);

      for (const [xv, lbl] of [[-0.2, 'x1(-0.2)'], [0.2, 'P(0.2)'], [0.5, 'M(0.5)'], [0.8, 'Q(0.8)'], [1.2, 'x2(1.2)']]) {
        const X = px(xv);
        c.fillStyle = lbl.startsWith('M') ? C.green : C.ink;
        c.beginPath(); c.arc(X, yc, 8, 0, TWO_PI); c.fill();
        c.font = `700 24px ${FONT}`; c.textAlign = 'center';
        c.fillText(lbl, X, yc + 42);
      }
      const yM = y1At(0.5) + y2At(0.5);
      c.fillStyle = C.green;
      c.beginPath(); c.arc(px(0.5), yc - yM * amp, 12, 0, TWO_PI); c.fill();
      c.font = `700 28px ${FONT}`; c.textAlign = 'left'; c.fillStyle = C.ink;
      c.fillText(`t = ${t.toFixed(2)} s · ${once ? '单周期脉冲' : '连续波源'}`, 72, 68);
      simRead.innerHTML = texHTML(`波速 $v=0.4\\,\\mathrm{m/s},\\ \\lambda=0.4\\,\\mathrm{m},\\ T=1\\,\\mathrm{s}$；$M(0.5\\,\\mathrm{m})$ 距两波源等距 $\\Delta r=0$ 且均向下起振，为加强点（振幅 $4\\,\\mathrm{cm}$）；$Q(0.8\\,\\mathrm{m})$ 的 $\\Delta r=0.6\\,\\mathrm{m}=1.5\\lambda$ 为减弱点。`);
    } else if (curKey === 'li4_extra') {
      const st = simState.li4_extra;
      const cx = 708, cy = 445, R = 290;
      const s1x = cx - R, s2x = cx + R;
      const lamPx = (2 * R) / st.dLam;

      // 1. 加强双曲线（开启「显示加强线与交点」时绘制）
      const maxK = Math.ceil(st.dLam) - 1; // 严格小于 dLam（不含 S1, S2）
      if (st.showLines) {
        c.save();
        c.strokeStyle = 'rgba(184,29,44,0.48)';
        c.lineWidth = 3.2;
        // k = 0 中垂线
        c.beginPath(); c.moveTo(cx, cy - R - 72); c.lineTo(cx, cy + R + 72); c.stroke();
        // k = 1 .. maxK 双曲线左右两支
        for (let k = 1; k <= maxK; k++) {
          const a = (k * lamPx) / 2;
          if (a >= R - 2) continue;
          const b = Math.sqrt(R * R - a * a);
          for (const sgn of [-1, 1]) {
            c.beginPath();
            let started = false;
            for (let u = -1.75; u <= 1.75; u += 0.04) {
              const x = cx + sgn * a * Math.cosh(u);
              const y = cy - b * Math.sinh(u);
              if (x < 40 || x > W - 40 || y < 86 || y > H - 28) { started = false; continue; }
              if (!started) { c.moveTo(x, y); started = true; } else c.lineTo(x, y);
            }
            c.stroke();
          }
        }
        c.restore();
      }

      // 2. 圆周（仅上半圆时下半圆淡虚线，上半圆实线高亮）
      c.save();
      if (!st.fullCircle) {
        c.strokeStyle = 'rgba(94,74,71,0.28)'; c.lineWidth = 3.5; c.setLineDash([10, 8]);
        c.beginPath(); c.arc(cx, cy, R, 0, Math.PI); c.stroke();
        c.setLineDash([]);
        c.strokeStyle = C.ink; c.lineWidth = 5;
        c.beginPath(); c.arc(cx, cy, R, Math.PI, TWO_PI); c.stroke();
      } else {
        c.strokeStyle = C.ink; c.lineWidth = 5;
        c.beginPath(); c.arc(cx, cy, R, 0, TWO_PI); c.stroke();
      }
      // 直径 S1 S2 与圆心 B
      c.strokeStyle = 'rgba(46,21,25,0.68)'; c.lineWidth = 3.4;
      c.beginPath(); c.moveTo(s1x, cy); c.lineTo(s2x, cy); c.stroke();
      c.fillStyle = C.ink; c.beginPath(); c.arc(cx, cy, 8, 0, TWO_PI); c.fill();
      c.font = `700 30px ${FONT}`; c.textAlign = 'center';
      c.fillText('B', cx, cy + 40);
      c.restore();

      // 3. 精确计算全部加强点角度：sin θ = 1 - (k / dLam)^2
      const strongPts = [];
      strongPts.push({ k: 0, deg: 90 });
      if (st.fullCircle) strongPts.push({ k: 0, deg: 270 });
      for (let k = 1; k <= maxK; k++) {
        const sVal = 1 - (k / st.dLam) * (k / st.dLam);
        if (sVal <= 1e-6) continue;
        const aDeg = (Math.asin(sVal) * 180) / Math.PI;
        strongPts.push({ k, deg: aDeg });
        strongPts.push({ k, deg: 180 - aDeg });
        if (st.fullCircle) {
          strongPts.push({ k, deg: 180 + aDeg });
          strongPts.push({ k, deg: 360 - aDeg });
        }
      }
      strongPts.sort((p, q) => q.deg - p.deg); // 上半圆从左到右编号

      // 4. 点 P 位置与 PS1 / PS2 连线 + 直角符号
      const rad = (st.deg * Math.PI) / 180;
      const px = cx + R * Math.cos(rad), py = cy - R * Math.sin(rad);
      const r1Lam = st.dLam * Math.abs(Math.cos(rad / 2));
      const r2Lam = st.dLam * Math.abs(Math.sin(rad / 2));
      const drLam = Math.abs(r1Lam - r2Lam);
      const nearK = Math.round(drLam);
      const isStrongNow = nearK <= maxK && Math.abs(drLam - nearK) < 0.045;

      c.save();
      c.strokeStyle = C.blue; c.lineWidth = 4.2;
      c.beginPath(); c.moveTo(s1x, cy); c.lineTo(px, py); c.stroke();
      c.strokeStyle = C.gold; c.lineWidth = 4.2;
      c.beginPath(); c.moveTo(s2x, cy); c.lineTo(px, py); c.stroke();
      // 直径所对圆周角 90° 小直角符号
      const d1 = Math.hypot(s1x - px, cy - py), d2 = Math.hypot(s2x - px, cy - py);
      if (d1 > 45 && d2 > 45) {
        const u1x = (s1x - px) / d1, u1y = (cy - py) / d1;
        const u2x = (s2x - px) / d2, u2y = (cy - py) / d2;
        const sz = 22;
        c.strokeStyle = 'rgba(46,21,25,0.48)'; c.lineWidth = 2.6;
        c.beginPath();
        c.moveTo(px + u1x * sz, py + u1y * sz);
        c.lineTo(px + (u1x + u2x) * sz, py + (u1y + u2y) * sz);
        c.lineTo(px + u2x * sz, py + u2y * sz);
        c.stroke();
      }
      c.restore();

      // 5. 若开启加强线，在圆周上逐一点亮并编号所有加强点
      if (st.showLines) {
        let num = 1;
        for (const pt of strongPts) {
          const a = (pt.deg * Math.PI) / 180;
          const qx = cx + R * Math.cos(a), qy = cy - R * Math.sin(a);
          c.save();
          c.fillStyle = C.accent;
          c.beginPath(); c.arc(qx, qy, 13, 0, TWO_PI); c.fill();
          c.strokeStyle = '#fff'; c.lineWidth = 3.2; c.stroke();
          // 编号与 Δr 标签放在圆外侧，防挡线
          const lx = cx + (R + 42) * Math.cos(a), ly = cy - (R + 42) * Math.sin(a);
          c.font = `800 24px ${FONT}`; c.textAlign = 'center'; c.fillStyle = C.accent;
          c.fillText(`${String.fromCharCode(0x2460 + (num - 1))} Δr=${pt.k}λ`, lx, ly + 8);
          c.restore();
          num++;
        }
      }

      // 6. 波源 S1 / S2（空心圈提示“波源除外”）
      for (const [sx, lbl, ox] of [[s1x, 'S₁（除外）', -78], [s2x, 'S₂（除外）', 82]]) {
        c.save();
        c.fillStyle = '#FDF6F0'; c.strokeStyle = C.accent; c.lineWidth = 4.5;
        c.beginPath(); c.arc(sx, cy, 13, 0, TWO_PI); c.fill(); c.stroke();
        c.font = `700 26px ${FONT}`; c.textAlign = 'center'; c.fillStyle = C.ink;
        c.fillText(lbl, sx + ox, cy + 9);
        c.restore();
      }

      // 7. 可拖动的点 P（靠近加强点时变醒目翠绿光环）
      c.save();
      if (isStrongNow) {
        c.strokeStyle = 'rgba(21,128,61,0.32)'; c.lineWidth = 10;
        c.beginPath(); c.arc(px, py, 24, 0, TWO_PI); c.stroke();
      }
      c.fillStyle = isStrongNow ? C.green : C.accent;
      c.beginPath(); c.arc(px, py, 16, 0, TWO_PI); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 3.5; c.stroke();
      const plx = cx + (R - 44) * Math.cos(rad), ply = cy - (R - 44) * Math.sin(rad);
      c.font = `800 28px ${FONT}`; c.textAlign = 'center'; c.fillStyle = isStrongNow ? C.green : C.ink;
      c.fillText('P', plx, ply + 10);
      c.restore();

      // 顶部状态栏（纯 Canvas 文字）
      c.font = `700 28px ${FONT}`; c.textAlign = 'left'; c.fillStyle = C.ink;
      c.fillText(`可直接在圆周上拖动 P 点 · S₁S₂ = ${st.dLam}λ`, 64, 58);
      c.textAlign = 'right';
      c.fillStyle = isStrongNow ? C.green : C.accent;
      c.fillText(isStrongNow ? `★ 恰为加强点（Δr ≈ ${nearK}λ）` : `Δr = |PS₁ − PS₂| = ${drLam.toFixed(2)} λ`, W - 64, 58);

      const scopeTxt = st.fullCircle ? '整个圆周（不含两波源）' : '上半圆（不含两波源）';
      const kList = Array.from({ length: maxK + 1 }, (_, i) => i).join(',\\,');
      const baseRead = texHTML(
        `$PS_1=${r1Lam.toFixed(2)}\\lambda,\\ PS_2=${r2Lam.toFixed(2)}\\lambda \\Rightarrow \\Delta r=|PS_1-PS_2|=${drLam.toFixed(2)}\\lambda$；` +
        `${scopeTxt}满足 $0\\le\\Delta r<${st.dLam}\\lambda$`
      );
      simRead.innerHTML = st.showLines
        ? `${baseRead}，${texHTML(`取 $k=${kList}$`)}，共有 <b>${strongPts.length} 个</b>振动加强点。`
        : `${baseRead}（点「显示加强线与交点」揭晓全部加强点）。`;
    } else if (curKey === 'l6_2') {
      const deg = simState.l6_2.deg;
      const cx = 920, cy = 420, R = 220, px = 220;
      // P 点与水平虚线 OP
      c.strokeStyle = 'rgba(94,74,71,.35)'; c.setLineDash([12, 10]); c.lineWidth = 3;
      c.beginPath(); c.moveTo(px, cy); c.lineTo(cx + R + 40, cy); c.stroke();
      c.beginPath(); c.moveTo(cx, cy - R - 30); c.lineTo(cx, cy + R + 30); c.stroke();
      c.setLineDash([]);
      c.strokeStyle = C.ink; c.lineWidth = 4;
      c.beginPath(); c.arc(cx, cy, R, 0, TWO_PI); c.stroke();
      // 观察者 P
      c.fillStyle = C.blue; c.beginPath(); c.arc(px, cy, 18, 0, TWO_PI); c.fill();
      c.font = `700 32px ${FONT}`; c.textAlign = 'center'; c.fillText('观察者 P', px, cy + 56);
      // ABCD 四点标注
      for (const [d, lbl, ox, oy] of [[90, 'A', 0, -34], [180, 'B', -34, 10], [270, 'C', 0, 48], [0, 'D', 34, 10]]) {
        const ax = cx + R * Math.cos(d * Math.PI / 180), ay = cy - R * Math.sin(d * Math.PI / 180);
        c.fillStyle = 'rgba(46,21,25,.45)'; c.beginPath(); c.arc(ax, ay, 8, 0, TWO_PI); c.fill();
        c.fillStyle = C.ink; c.font = `700 28px ${FONT}`; c.fillText(lbl, ax + ox, ay + oy);
      }
      // 声源当前位置与速度矢量
      const th = deg * Math.PI / 180;
      const sx = cx + R * Math.cos(th), sy = cy - R * Math.sin(th);
      // 逆时针切线速度（screen y 向下：vx = -sin th, vy_screen = -cos th）
      const vx = -Math.sin(th), vy = -Math.cos(th);
      const vLen = 140;
      // 速度箭头（金）
      c.strokeStyle = C.gold; c.fillStyle = C.gold; c.lineWidth = 6;
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + vx * vLen, sy + vy * vLen); c.stroke();
      // 径向分速度投影（沿 -x 指向 P）
      c.strokeStyle = C.accent; c.lineWidth = 5; c.setLineDash([8, 6]);
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + vx * vLen, sy); c.stroke();
      c.setLineDash([]);
      c.fillStyle = C.accent; c.beginPath(); c.arc(sx, sy, 18, 0, TWO_PI); c.fill();
      const res = circularDoppler(600, 340, 20, 0.8, deg, true);
      const relTxt = res.rel === 'equal' ? '= 600 Hz（径向速度为 0）' : res.rel === 'higher' ? `> 600 Hz（≈ ${res.fObs.toFixed(1)} Hz，靠近 P）` : `< 600 Hz（≈ ${res.fObs.toFixed(1)} Hz，远离 P）`;
      c.font = `700 30px ${FONT}`; c.textAlign = 'left'; c.fillStyle = C.ink;
      c.fillText(`声源线速度 v = ωR = 16 m/s · 径向分量 ${res.vTowardObs.toFixed(1)} m/s`, 72, 68);
      simRead.innerHTML = texHTML(`当前声源角度 $\\theta=${Math.round(deg)}^\\circ$：沿 $OP$ 指向观察者分速度 $v_{\\text{径}}=${res.vTowardObs.toFixed(1)}\\,\\mathrm{m/s}$，接收频率 $f_{\\text{观}}$ ${relTxt}。`);
    }
    c.restore();
  }

  return {
    acts: ACTIVE.map(g => ({
      name: g.title,
      hideNotes: true,
      steps: g.keys.map((k, idx) => ({
        id: `${g.title}_${k}`,
        hint: `${BY_KEY[k].label} · 看题 / 揭晓答案`,
        auto: () => [{ at: 0, call: () => {
          if (idx === 0 && layer && layer.dataset.manual) { delete layer.dataset.manual; return; }
          if (idx > 0 && curKey !== k) renderQuestion(ACTIVE.indexOf(g), k);
          else if (idx === 0) renderQuestion(ACTIVE.indexOf(g), k);
          api.done(`${g.title}_${k}`);
        } }],
      })),
    })),
    mount,
    attach(a) { api = a; },
    onStep(aIdx, sIdx) {
      if (layer && layer.dataset.manual) return;
      const g = ACTIVE[aIdx];
      if (!g) return;
      const key = g.keys[Math.min(sIdx, g.keys.length - 1)];
      if (`${aIdx}:${key}` !== lastRendered) {
        lastRendered = `${aIdx}:${key}`;
        renderQuestion(aIdx, key);
      }
    },
    sim(dt) {
      if (!layer || !layer.classList.contains('on')) return;
      if (curKey === 'li3_extra' && simState.li3_extra.playing) {
        simState.li3_extra.t = (simState.li3_extra.t + dt * 0.045) % 0.24;
        const sl = simCtrl.querySelector('.lec13-slider'); if (sl) sl.value = simState.li3_extra.t;
        drawSim();
      } else if (curKey === 'l3_1' && simState.l3_1.playing) {
        simState.l3_1.t = (simState.l3_1.t + dt * 0.25) % 0.9;
        const sl = simCtrl.querySelector('.lec13-slider'); if (sl) sl.value = simState.l3_1.t;
        drawSim();
      } else if (curKey === 'l3_2' && simState.l3_2.playing) {
        simState.l3_2.t = (simState.l3_2.t + dt * 0.45) % 2.4;
        const sl = simCtrl.querySelector('.lec13-slider'); if (sl) sl.value = simState.l3_2.t;
        drawSim();
      } else if (curKey === 'l6_2' && simState.l6_2.playing) {
        simState.l6_2.deg = (simState.l6_2.deg + dt * 55) % 360;
        const sl = simCtrl.querySelector('.lec13-slider'); if (sl) sl.value = simState.l6_2.deg;
        drawSim();
      }
    },
    render(ctx, T, o) {
      if (!layer) return;
      const wasOff = !layer.classList.contains('on');
      layer.classList.add('on');
      const v = api.view();
      const s = Math.min(innerWidth / 1920, innerHeight / 1080);
      const ox = (innerWidth - 1920 * s) / 2, oy = (innerHeight - 1080 * s) / 2;
      layer.style.transform = `translate(${ox}px,${oy}px) scale(${s})`;
      const g = ACTIVE[o.a];
      const key = g ? g.keys[Math.min(o.s, g.keys.length - 1)] : null;
      if (key && activeAct !== o.a) {
        lastRendered = `${o.a}:${key}`;
        renderQuestion(o.a, key);
      } else if (wasOff) {
        simOpen = false;
        layer._syncSimDrawer?.(true);
      }
      void v;
    },
    hideLayer() {
      simOpen = false;
      if (layer) {
        layer.classList.remove('on');
        layer._syncSimDrawer?.(true);
      }
      if (simTabBtn) simTabBtn.classList.remove('show');
      simState.li3_extra.playing = false;
      simState.l3_1.playing = false;
      simState.l3_2.playing = false;
      simState.l6_2.playing = false;
    },
    togglePause() {
      if (!layer || !layer.classList.contains('on')) return false;
      if (curKey === 'li3_extra' || curKey === 'l3_1' || curKey === 'l3_2' || curKey === 'l6_2') {
        const st = simState[curKey];
        st.playing = !st.playing;
        buildSimControls(curKey);
        api?.say(st.playing ? '▶ 继续' : '⏸ 已定格（双指继续）');
        return true;
      }
      return false;
    },
    truncate() {
      simOpen = false;
      if (layer) layer._syncSimDrawer?.(true);
    },
  };
}
