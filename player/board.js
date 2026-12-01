// 黑板引擎（学科无关）：画面跟着老师的手走。
// 职责：舞台缩放、触控/鼠标手势、时间轴（倒带 = 时间倒流）、粉笔与板擦、按幕按步推进、
//       停顿提示、翻页笔「下一步 = 黑板替老师做这一步」、隐藏的整幕重来、目录跳转。（提示按钮与 P 键提示卡 2026-11-11 按小蔡要求删去）
// 内容模块（一节课的具体黑板）提供：sim(dt,T)、render(ctx,T)、gesture 回调、steps、truncate(T)。
//
// 老师的操作（触控为主，鼠标和翻页笔都能用）：
//   单指：点、按住拖、划线          两指同时按住：拍照（由内容决定是否响应）
//   两指一起往左划：倒带一步        三指（或手掌、笔的橡皮头、右键）抹过：擦粉笔字
//   左下「粉笔」：打开后手指/笔写什么留什么（黑、深红、深蓝）；「板擦」只擦粉笔字，双击清空全部粉笔字
//   粉笔字不跟着倒带走，一直留着，直到擦掉（和真黑板一样）
//   翻页笔 →/PageDown：替老师做当前这一步    ←/PageUp 短按：倒带一步，长按 1 秒：整幕重来
//   右上角连点三下：整幕重来        M：目录        E 按住 + 鼠标拖：擦粉笔字（无触屏时）
import { studyImageButton } from './study_screen.js';
import { bindHighFreqPointerMove, unpackPointerEvents, appendInkPoints, drawSmoothPath } from './pointer_input.js';
export const W = 1920, H = 1080;

export function board({ root, content, title = '', hintDelay = 6, manualActNav = false, showAllNotes = true }) {
  // ── 舞台：画布铺满整块屏幕（任何分辨率、任何长宽比都没有空条），黑板内容按 1920×1080 等比放在正中 ──
  const stage = document.createElement('div');
  stage.className = 'bd-stage'; root.appendChild(stage);
  const cv = document.createElement('canvas'); stage.appendChild(cv);
  const ctx = cv.getContext('2d');
  const mathLayer = document.createElement('div'); mathLayer.className = 'bd-math'; stage.appendChild(mathLayer);   // 公式层：KaTeX 排好的文字贴在画布上面
  const inkCv = document.createElement('canvas'); inkCv.className = 'bd-ink'; stage.appendChild(inkCv);   // 粉笔层：写的字盖在公式上面
  const inkCtx = inkCv.getContext('2d');
  const ui = document.createElement('div'); ui.className = 'bd-ui'; stage.appendChild(ui);
  let scale = 1, dpr = 1, ox = 0, oy = 0, vw = W, vh = H;
  function fit() {
    vw = innerWidth; vh = innerHeight;
    scale = Math.min(vw / W, vh / H); ox = (vw - W * scale) / 2; oy = (vh - H * scale) / 2;
    dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    cv.style.width = vw + 'px'; cv.style.height = vh + 'px';
    inkCv.width = cv.width; inkCv.height = cv.height; inkCv.style.width = cv.style.width; inkCv.style.height = cv.style.height;
    document.documentElement.style.setProperty('--s', Math.max(0.8, Math.min(2.4, scale)).toFixed(3));   // 按钮跟着屏幕等比放大
  }
  fit(); addEventListener('resize', fit);
  const toBoard = e => [(e.clientX - ox) / scale, (e.clientY - oy) / scale];
  const visible = () => [-ox / scale, -oy / scale, vw / scale, vh / scale];          // 屏幕可见范围（黑板坐标）

  // ── UI：幕名、提示卡、目录、特效层 ──
  // 顶栏左侧：目录按钮 + 课名（和一般软件一样，导航放左上角）
  const bar = div('bd-bar', ui);
  const menuBtn = div('bd-btn bd-menu-btn', bar, '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'); menuBtn.title = '目录（M）';
  const chip = div('bd-chip', bar);
  const note = div('bd-note', ui);
  // 左下角：倒带、板擦，竖着贴住屏幕左边缘
  const dock = div('bd-dock', ui);
  const chalkBtn = div('bd-btn', dock, '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 20l3-1 11-11-2-2L5 17l-1 3z M14 6l2 2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg><span>粉笔</span>'); chalkBtn.title = '粉笔：打开后写什么留什么';
  studyImageButton(dock, chalkBtn);
  const colors = div('bd-colors', ui);
  const CHALK = [['#211416', '黑'], ['#A0141F', '深红'], ['#1C3F9E', '深蓝']];
  colors.innerHTML = CHALK.map(([c, n], i) => `<button data-i="${i}" title="${n}" style="--c:${c}"></button>`).join('');
  // 工具栏换边（2026-11-11 小蔡要求）：老师走到白板哪一侧，就在那一侧的屏幕边缘双击，工具栏镜像贴到那边；记住上次的位置
  const edges = ['left', 'right'].map(side => { const e = div('bd-edge bd-edge-' + side, ui); e.dataset.side = side; return e; });
  function setDockSide(side) {
    dock.classList.toggle('right', side === 'right'); colors.classList.toggle('right', side === 'right');
    edges.forEach(e => e.classList.toggle('free', e.dataset.side !== side));
    try { localStorage.setItem('classroom.dockSide', side); } catch {}
  }
  let savedSide = 'left'; try { if (localStorage.getItem('classroom.dockSide') === 'right') savedSide = 'right'; } catch {}
  for (const e of edges) {
    let lastTap = 0;
    e.addEventListener('pointerdown', ev => {
      ev.preventDefault();
      const now = performance.now();
      if (now - lastTap < 450) { setDockSide(e.dataset.side); lastTap = 0; } else lastTap = now;
    });
  }
  const backBtn = div('bd-btn', dock, '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M9 7L4 12l5 5M4 12h10a6 6 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 -3)"/></svg><span>倒带</span>'); backBtn.title = '倒带一步（←）';
  const eraBtn = div('bd-btn', dock, '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M15 4l5 5-9 9H6l-3-3 12-11z M10 18h10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg><span>板擦</span>'); eraBtn.title = '板擦：点一下，下一笔划过哪里就擦哪里';
  // 上一幕 / 下一幕：和粉笔、倒带、板擦并列，排在板擦后面，旧课按钮顺序不变（2026-11-11 小蔡要求加进框架）
  const prevActBtn = div('bd-btn bd-prev-act', dock, '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span>上一幕</span>'); prevActBtn.title = '上一幕';
  const nextActBtn = div('bd-btn bd-next-act', dock, '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span>下一幕</span>'); nextActBtn.title = '下一幕';
  const menu = div('bd-menu off', ui);
  const toast = div('bd-toast', ui);
  // 文字里 $…$ 之间是公式（LaTeX），用 KaTeX 排；其余照原样
  const UIFONT = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';
  const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const texCache = new Map();
  function texHTML(str) {
    if (texCache.has(str)) return texCache.get(str);
    const k = window.katex;
    const html = String(str).split(/(\$[^$]+\$)/).map(seg => seg.length > 2 && seg[0] === '$' && seg.at(-1) === '$'
      ? (k ? k.renderToString(seg.slice(1, -1), { throwOnError: false }) : esc(seg.slice(1, -1))) : esc(seg)).join('');
    texCache.set(str, html); return html;
  }
  // 内容在 render 里调用：位置、缩放、透明度都从 ctx 当前的变换里读，和画布上的东西对齐
  let texUsed = new Map();
  const texEls = new Map();
  function tex(c, str, x, y, { size = 22, color = '#5E4A47', weight = 500, align = 'left', alpha = 1, font } = {}) {
    const a = c.globalAlpha * alpha; if (a <= 0.01) return;
    const m = c.getTransform(), px = (m.a * x + m.c * y + m.e) / dpr, py = (m.b * x + m.d * y + m.f) / dpr, sc = m.a / dpr;
    let n = 0, key; do key = str + '\u0000' + n++; while (texUsed.has(key));
    let el = texEls.get(key);
    if (!el) { el = document.createElement('div'); el.className = 'bd-tex'; el.innerHTML = texHTML(str); mathLayer.appendChild(el); texEls.set(key, el); }
    const ax = align === 'center' ? -50 : align === 'right' ? -100 : 0;
    const st = `${px.toFixed(1)}|${py.toFixed(1)}|${sc.toFixed(4)}|${size}|${color}|${weight}|${ax}|${a.toFixed(3)}|${font}`;
    if (el._st !== st) { el._st = st; el.style.cssText = `font:${weight} ${size}px ${font ?? UIFONT};color:${color};opacity:${a};transform:translate(${px}px,${py}px) scale(${sc}) translate(${ax}%,-0.92em)`; }
    texUsed.set(key, el);
  }
  function texSweep() { for (const [k, el] of texEls) if (!texUsed.has(k)) { el.remove(); texEls.delete(k); } texUsed = new Map(); }
  function div(cls, parent, html = '') { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; parent.appendChild(d); return d; }

  // ── 时间与步骤 ──
  const acts = content.acts;                                    // [{ name, steps: [{ id, hint, note, auto }] }]
  let T = 0, a = 0, s = 0, stepT = 0, lastAction = 0, practice = false, hold = false, userPause = false;   // hold：按住定格；userPause：全软件默认双指轻点定格
  let blackboardHold = false;
  addEventListener('classroom:blackboard', e => { blackboardHold = e.detail.open; });
  let stepLog = [{ T: 0, a: 0, s: 0 }];
  let rew = null;                                              // 倒带动画：{ from, to, t }
  let wipe = null, dust = [], queue = [], flashes = [];
  const cur = () => acts[a]?.steps[s];
  const isStaticNotes = (actIdx = a) => showAllNotes && !acts[actIdx]?.progressiveNotes;
  const hasInteractiveStep = (actIdx = a) => (acts[actIdx]?.steps ?? []).some(st => st.kind !== 'write');
  function skipWriteSteps() {
    if (!isStaticNotes()) return;
    while (cur() && cur().kind === 'write') {
      if (s + 1 < acts[a].steps.length) s++;
      else { s = acts[a].steps.length; break; }
    }
  }
  function done(id) {                                          // 内容报告：某一步完成
    if (!cur() || cur().id !== id) return;
    if (s + 1 < acts[a].steps.length) s++;
    else if (!manualActNav && a + 1 < acts.length) { a++; s = 0; }
    else { s = acts[a].steps.length; }
    skipWriteSteps();
    stepT = T; lastAction = T;
    stepLog.push({ T, a, s });
    content.onStep?.(a, s, T);
    refreshUI();
  }
  const ended = () => s >= acts[a].steps.length;
  function refreshUI() {
    chip.innerHTML = `<b>${title}</b>　${acts[a].name}`;
    const st = cur();
    note.innerHTML = st ? `<small>第 ${a + 1} 幕 · 第 ${s + 1} 步</small><b>${texHTML(st.hint)}</b>${st.note ? `<p>${texHTML(st.note)}</p>` : ''}<i>忘了就按翻页笔「下一步」，黑板替你做</i>` : '<b>这一段讲完了</b>';
    note.classList.toggle('on', practice);
    nextActBtn.classList.toggle('bd-next-hint', manualActNav && ended() && a + 1 < acts.length && (!isStaticNotes() || hasInteractiveStep()));
  }
  refreshUI();

  // ── 倒带、擦除、整幕重来 ──
  function stepStartBefore(t) { let r = stepLog[0]; for (const e of stepLog) if (e.T <= t + 1e-9) r = e; return r; }
  function rewindStep() {
    if (content.back) { content.back(); return; }
    if (rew) return;
    const curStart = stepLog[stepLog.length - 1];
    let target = curStart;
    // 刚进这一步不到 1 秒、或者整段已经讲完：退到上一步开头
    if ((T - curStart.T < 1.0 || ended()) && stepLog.length > 1) target = stepLog[stepLog.length - 2];
    if (manualActNav && target.a < a) {
      const actStart = stepLog.find(e => e.a === a && e.s === 0);
      if (actStart) target = actStart;
      if (Math.abs(T - target.T) < 0.05) { say('已是本幕开头，切换请按「上一幕」'); return; }
    }
    rew = { from: T, to: target.T, t: 0 };
    say('倒带');
  }
  function truncateTo(t) {
    userPause = false;
    content.truncate(t);
    notes = notes.filter(n => n.T <= t); notePages = notePages.filter(p => p <= t);
    stepLog = stepLog.filter(e => e.T <= t + 1e-9);
    if (!stepLog.length) stepLog = [{ T: 0, a: 0, s: 0 }];
    const e = stepLog[stepLog.length - 1]; a = e.a; s = e.s;
    skipWriteSteps();
    T = t; stepT = e.T; lastAction = t; queue = [];
    lastNotePage = notePageOfAct(a);
    notesPageAlpha = 1;
    fillStaticNotes(a);
    notesPanelAlpha = panelVisible(a) ? 1 : 0;
    content.onStep?.(a, s, T, true);
    refreshUI();
  }
  function resetAct() {
    if (content.restart) { content.restart(); return; }
    if (wipe) return;
    const start = stepLog.find(e => e.a === a && e.s === 0) ?? stepLog[0];
    wipe = { t: 0, to: start.T };
  }
  // ── 粉笔：写的字不跟时间走（倒带不撤），只有板擦能擦 ──
  let chalk = [], chalkOn = false, chalkColor = CHALK[0][0];     // chalk：[{ color, pts: [[x,y]…] }]
  const ER = 30, ER_MAX = 150;                                 // 板擦半径（黑板坐标）：最小 30（手指、鼠标、不报接触面的屏），手掌按接触面算，封顶 150
  function eraseAlong(path, R = ER) {                          // 板擦只擦粉笔字：经过的点去掉，一笔被擦断就拆成几段
    let hit = false;
    const out = [];
    for (const st of chalk) {
      let seg = [];
      for (const q of st.pts) {
        if (path.some(([x, y]) => Math.hypot(q[0] - x, q[1] - y) < R)) { hit = true; if (seg.length > 1) out.push({ color: st.color, pts: seg }); seg = []; }
        else seg.push(q);
      }
      if (seg.length > 1) out.push({ color: st.color, pts: seg });
    }
    chalk = out;
    if (hit) for (const [x, y] of path) for (let k = 0; k < 2; k++) dust.push({ x: x + rand(-20, 20), y: y + rand(-15, 15), vx: rand(-40, 40), vy: rand(20, 120), life: 0.7 });
  }
  function setChalk(v) { chalkOn = v; chalkBtn.classList.toggle('on', v); if (!v) colors.classList.remove('on'); if (v) setEraseOnce(false); syncInking(); }
  // 粉笔、板擦优先级最高（2026-11-11 小蔡要求）：开着时除了工具栏和色条，舞台上任何东西都不接手指
  function syncInking() { stage.classList.toggle('bd-inking', chalkOn || eraseOnce); }
  function pickColor(i) { chalkColor = CHALK[i][0]; colors.querySelectorAll('button').forEach((b, j) => b.classList.toggle('sel', j === i)); }
  const rand = (p, q) => p + Math.random() * (q - p);
  function say(t) { toast.textContent = t; toast.classList.remove('on'); void toast.offsetWidth; toast.classList.add('on'); }

  // ── 翻页笔「下一步」：黑板替老师做当前这一步 ──
  // ── 板书区（黑板右侧一栏）：动画演示完，老师点一下，结论才一字一字写出来 ──
  const NX = content.notesX ?? 1450, NW = 1822 - NX, NFONT = '"Kaiti SC","STKaiti","KaiTi","楷体",serif';
  let notes = [];                                              // { T, a, page, text, n, el }
  let notePages = [];                                          // 兼容字段
  let lastNotePage = 0, notesPageAlpha = 1;
  function panelVisible(actIdx = a) {
    const act = acts[actIdx];
    if (content.notes === false || act?.hideNotes) return false;
    if (isStaticNotes(actIdx) || !act?.blankNotesUntilWrite) return true;
    const pg = notePageOfAct(actIdx);
    return notes.some(nt => nt.page === pg) || (actIdx === a && cur()?.kind === 'write');
  }
  let notesPanelAlpha = panelVisible(0) ? 1 : 0;
  const notesEl = document.createElement('div'); notesEl.className = 'bd-notes'; notesEl.style.width = NW + 'px'; notesEl.style.fontFamily = NFONT; mathLayer.appendChild(notesEl);
  // 预计算每一页板书满载时的固定字号：同一页从第 ① 条写到最后一条字号全程恒定，能填满尽量大字号填满
  const NOTE_AVAIL_H = 886;
  const pageFontCache = new Map();
  function notePageOfAct(actIdx) { let ps = 0; for (let i = 0; i <= actIdx && i < acts.length; i++) if (acts[i].newNotes) ps = i; return ps; }
  function splitNoteTitle(text) {
    const s = String(text);
    const idx = s.indexOf('：');
    if (idx > 0 && idx <= 14 && !s.slice(0, idx).includes('$')) {
      return { head: s.slice(0, idx).trim(), body: s.slice(idx + 1).trim() };
    }
    return { head: '', body: s };
  }
  function noteInlineHTML(str) {
    return String(str).split(/(\*\*[^*]+\*\*)/).map(part => {
      if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) {
        return `<strong class="bd-kw">${texHTML(part.slice(2, -2))}</strong>`;
      }
      return texHTML(part);
    }).join('');
  }
  function formatNoteHTML(idx, txt) {
    const num = String.fromCharCode(0x2460 + idx);
    const { head, body } = splitNoteTitle(txt);
    if (head) {
      return `<div class="bd-note-head"><span class="bd-note-num">${num}</span>${noteInlineHTML(head)}</div><div class="bd-note-body">${noteInlineHTML(body)}</div>`;
    }
    return `<div class="bd-note-body"><span class="bd-note-num">${num}</span>${noteInlineHTML(body)}</div>`;
  }
  function getPageFontSize(ps) {
    if (pageFontCache.has(ps)) return pageFontCache.get(ps);
    const allTexts = [];
    for (let i = ps; i < acts.length; i++) {
      if (i > ps && acts[i].newNotes) break;
      for (const st of (acts[i].steps ?? [])) if (st.kind === 'write' && st.write) allTexts.push(st.write);
    }
    if (!allTexts.length) { pageFontCache.set(ps, 34); return 34; }
    const probe = document.createElement('div');
    probe.className = 'bd-notes';
    probe.style.cssText = `position:fixed;left:-9999px;top:0;visibility:hidden;width:${NW}px;font-family:${NFONT};`;
    probe.innerHTML = allTexts.map((txt, idx) => `<div class="bd-note-line">${formatNoteHTML(idx, txt)}</div>`).join('');
    document.body.appendChild(probe);
    let sz = 36;
    for (let s = 36; s >= 17; s -= 0.5) {
      probe.style.fontSize = s + 'px';
      if (probe.offsetHeight <= NOTE_AVAIL_H) { sz = s; break; }
      sz = s;
    }
    probe.remove();
    pageFontCache.set(ps, sz);
    return sz;
  }
  function fillStaticNotes(actIdx) {
    if (!isStaticNotes(actIdx) || content.notes === false || acts[actIdx]?.hideNotes) return;
    const pg = notePageOfAct(actIdx);
    const list = [];
    for (let i = pg; i < acts.length; i++) {
      if (i > pg && acts[i].newNotes) break;
      for (const st of (acts[i].steps ?? [])) if (st.kind === 'write' && st.write) list.push(st.write);
    }
    notes = list.map((text, idx) => ({ T: -1, a: pg, page: pg, text, n: idx + 1, instant: true }));
  }
  fillStaticNotes(a);
  skipWriteSteps();
  notesPanelAlpha = panelVisible(a) ? 1 : 0;
  refreshUI();
  function writeNote() {
    const st = cur(); if (!st || st.kind !== 'write') return;
    const pg = notePageOfAct(a);
    notes.push({ T, a, page: pg, text: st.write, n: notes.filter(nt => nt.page === pg).length + 1 });
    lastAction = T; done(st.id);
  }
  function drawNotes(dt = 0.016) {
    const wantPanel = panelVisible(a);
    const curPage = notePageOfAct(a);
    if (curPage !== lastNotePage) { lastNotePage = curPage; notesPageAlpha = 0; fillStaticNotes(a); }
    if (isStaticNotes(a) && wantPanel && !notes.some(nt => nt.page === curPage)) fillStaticNotes(a);
    const stepK = Math.min(1, dt * 9);
    notesPanelAlpha += ((wantPanel ? 1 : 0) - notesPanelAlpha) * stepK;
    if (Math.abs((wantPanel ? 1 : 0) - notesPanelAlpha) < 0.008) notesPanelAlpha = wantPanel ? 1 : 0;
    notesPageAlpha += (1 - notesPageAlpha) * stepK;
    if (1 - notesPageAlpha < 0.008) notesPageAlpha = 1;

    const extNotesAlpha = content.notesFade?.() ?? 1;
    const effPanelAlpha = notesPanelAlpha * extNotesAlpha;
    if (effPanelAlpha <= 0.008) {
      notesEl.style.opacity = '0';
      notesEl.style.visibility = 'hidden';
      return;
    }
    notesEl.style.visibility = 'visible';
    const contentAlpha = effPanelAlpha * notesPageAlpha;
    notesEl.style.opacity = contentAlpha.toFixed(3);

    ctx.save();
    ctx.globalAlpha *= effPanelAlpha;
    ctx.strokeStyle = 'rgba(184,29,44,.18)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(NX - 24, 70); ctx.lineTo(NX - 24, 1030); ctx.stroke();
    ctx.font = `600 22px ${NFONT}`; ctx.fillStyle = 'rgba(151,129,124,.9)'; ctx.fillText('板书', NX, 100);
    // 板书排在公式层里（汉字楷体，公式 KaTeX）：一进新幕立即切换当前板书页，绝不残留上一幕旧板书
    notesEl.style.transform = `translate(${ox + NX * scale}px,${oy + 122 * scale}px) scale(${scale})`;
    for (const nt of notes) {
      if (!nt.el) {
        nt.el = document.createElement('div'); nt.el.className = 'bd-note-line';
        if (nt.instant) {
          nt.el.innerHTML = formatNoteHTML(nt.n - 1, nt.text);
          nt.spans = []; nt.cost = []; nt.shown = 0;
        } else {
          const num = String.fromCharCode(0x2460 + nt.n - 1);
          const { head, body } = splitNoteTitle(nt.text);
          const bodyToks = body.split(/(\*\*[^*]+\*\*|\$[^$]+\$)/).flatMap(seg =>
            (seg.length > 4 && seg.startsWith('**') && seg.endsWith('**')) || (seg.length > 2 && seg[0] === '$' && seg.at(-1) === '$')
              ? [seg] : [...seg]
          );
          if (head) {
            nt.el.innerHTML = `<div class="bd-note-head"><span><span class="bd-note-num">${num}</span>${noteInlineHTML(head)}</span></div><div class="bd-note-body">${bodyToks.map(t => `<span>${noteInlineHTML(t)}</span>`).join('')}</div>`;
            nt.spans = [nt.el.firstChild.firstChild, ...nt.el.lastChild.children];
            nt.cost = [2, ...bodyToks.map(t => t[0] === '$' || t.startsWith('**') ? Math.ceil(t.length / 4) : 1)];
          } else {
            const toks = [num + ' ', ...bodyToks];
            nt.el.innerHTML = `<div class="bd-note-body">${toks.map(t => `<span>${noteInlineHTML(t)}</span>`).join('')}</div>`;
            nt.spans = [...nt.el.firstChild.children];
            nt.cost = toks.map(t => t[0] === '$' || t.startsWith('**') ? Math.ceil(t.length / 4) : 1);
          }
          nt.shown = -1;
        }
      }
      const vis = nt.T <= T && nt.page === curPage;
      if (vis && nt.el.parentNode !== notesEl) notesEl.appendChild(nt.el);
      if (!vis && nt.el.parentNode) { nt.el.remove(); nt.shown = -1; }
      if (!vis || nt.instant) continue;
      let budget = Math.floor((T - nt.T) / 0.055), k = 0;
      while (k < nt.spans.length && budget >= nt.cost[k]) { budget -= nt.cost[k]; k++; }
      if (k !== nt.shown) { nt.spans.forEach((sp, i) => sp.style.visibility = i < k ? 'visible' : 'hidden'); nt.shown = k; }
    }
    for (const el of [...notesEl.children]) if (!notes.some(nt => nt.el === el)) el.remove();
    // 字号按当前板书页满载时的固定字号锁死，整页恒定不跳动
    let fz = getPageFontSize(curPage);
    notesEl.style.fontSize = fz.toFixed(1) + 'px';
    if (notesEl.offsetHeight > NOTE_AVAIL_H) notesEl.style.fontSize = Math.max(16, fz * (NOTE_AVAIL_H / notesEl.offsetHeight)).toFixed(1) + 'px';
    let y = 122 + notesEl.offsetHeight + 36;
    // 下一行要写的位置：一支淡淡的笔在等老师点
    const st = cur();
    if (st && st.kind === 'write') {
      const pulse = 0.5 + 0.5 * Math.sin(T * 3.5);
      ctx.strokeStyle = `rgba(184,29,44,${0.45 + 0.35 * pulse})`; ctx.setLineDash([8, 8]); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(NX, y - 8); ctx.lineTo(NX + NW - 16, y - 8); ctx.stroke(); ctx.setLineDash([]);
      ctx.font = `600 20px ${NFONT}`; ctx.fillStyle = `rgba(184,29,44,${0.55 + 0.35 * pulse})`; ctx.fillText('✎ 点这里写板书', NX, y + 22);
    } else if (manualActNav && ended() && a + 1 < acts.length && (!isStaticNotes() || hasInteractiveStep())) {
      const pulse = 0.5 + 0.5 * Math.sin(T * 3.5);
      ctx.font = `600 20px ${NFONT}`; ctx.fillStyle = `rgba(184,29,44,${0.55 + 0.35 * pulse})`;
      ctx.fillText('✓ 本幕已讲完 → 点左下「下一幕」', NX, y + 18);
    }
    ctx.restore();
  }

  function autoStep() {
    const st = cur(); if (!st || queue.length) return;
    if (st.kind === 'write') { writeNote(); return; }
    queue = (st.auto?.(content, T) ?? []).map(q => ({ ...q }));
    lastAction = T;
  }
  // 脚本：[{ at: 相对秒, down/move/up/call }]，按模拟时间送进手势层（和手指一模一样的路径）
  let qBase = 0;
  function runQueue() {
    if (!queue.length) return;
    if (queue[0].base === undefined) { qBase = T; queue.forEach(q => q.base = qBase); }
    while (queue.length && T >= queue[0].base + queue[0].at) {
      const q = queue.shift();
      if (q.call) q.call(api);
      else gest(q.type, 'auto', q.x, q.y, q.n ?? 1);
    }
  }

  // ── 手势层 ──
  const P = new Map();                                         // pointerId → { x, y, x0, y0, t0, path, kind }
  let multi = null, eraseKey = false, eraseOnce = false;
  const setEraseOnce = v => { eraseOnce = v; eraBtn.classList.toggle('on', v); syncInking(); };
  function gest(type, id, x, y, n = 1, r = ER) {               // r：这根手指的板擦半径（接触面多大，板擦就多大）
    lastAction = T;
    if (type === 'down') {
      const p = { x, y, x0: x, y0: y, t0: T, path: [[x, y]], kind: null, grab: null, r };
      P.set(id, p);
      if (n >= 3 || eraseKey || eraseOnce) { p.kind = 'erase'; return; }
      if (chalkOn && id !== 'auto' && P.size === 1) { p.kind = 'chalk'; p.stroke = { color: chalkColor, pts: [[x, y]] }; chalk.push(p.stroke); return; }
      if (P.size === 2 && id !== 'auto') {                     // 两指：先记下，抬起时看是「双指轻点定格」还是「左划倒带」
        multi = { t0: T, pts: [...P.values()].map(q => [q.x, q.y]) };
        for (const q of P.values()) { if (q.grab) content.release?.(q.grab, T, true); if (q.stroke) chalk = chalk.filter(c => c !== q.stroke); q.grab = null; q.stroke = null; q.kind = 'multi'; }
        return;
      }
      if (P.size >= 3) { for (const q of P.values()) { if (q.stroke) chalk = chalk.filter(c => c !== q.stroke); q.stroke = null; q.kind = 'erase'; } multi = null; return; }
      const h = content.hit?.(x, y, T, a, s);
      if (h) { p.kind = 'grab'; p.grab = h; content.grab?.(h, x, y, T); }
      else p.kind = 'ink';
      return;
    }
    const p = P.get(id); if (!p) return;
    if (type === 'move') {
      p.x = x; p.y = y;
      if (p.kind === 'grab') { p.path.push([x, y]); content.drag?.(p.grab, x, y, T); }
      else if (p.kind === 'erase') {                              // 擦的是上一个点到这一个点之间的整段（手快时两次报点隔得远，不能只看端点）
        p.path.push([x, y]);
        p.r = r; const [lx, ly] = p.path[p.path.length - 2] ?? [x, y], n = Math.max(1, Math.ceil(Math.hypot(x - lx, y - ly) / (r / 2)));
        eraseAlong(Array.from({ length: n + 1 }, (_, k) => [lx + (x - lx) * k / n, ly + (y - ly) * k / n]), r);
      } else if (p.kind === 'chalk') {                            // 保留高频细微笔锋；长跨度按 4px 细分，板擦擦过时断口干净
        appendInkPoints(p.stroke.pts, x, y, 1.2, 4);
      } else {
        appendInkPoints(p.path, x, y, 1.0, 0);
      }
      return;
    }
    if (type === 'up') {
      P.delete(id);
      if (hold && P.size === 0 && p.kind !== 'grab') hold = false;
      if (p.kind === 'erase' && eraseOnce) setEraseOnce(false);
      if (p.kind === 'chalk') { if (p.stroke.pts.length === 1) p.stroke.pts.push([x + 0.5, y + 0.5]); return; }   // 点一下也留一个点
      if (p.kind === 'grab') content.release?.(p.grab, T);
      else if (p.kind === 'ink') {
        const dx = p.x - p.x0, dy = p.y - p.y0, len = Math.hypot(dx, dy), dur = T - p.t0;
        if (len < 14 && dur < 0.45) {
          if (cornerTap(p.x0, p.y0)) return;
          if (cur()?.kind === 'write' && !acts[a]?.hideNotes && p.x0 >= NX - 40) { writeNote(); return; }
          content.tap?.(p.x0, p.y0, T, a, s);
        } else content.stroke?.(p.path, T, a, s, dur);
      } else if (p.kind === 'multi' && multi && P.size === 0) {
        const mv = (p.x - p.x0);
        if (mv < -120) rewindStep();
        else if (T - multi.t0 > 0.25 || Math.abs(mv) < 75) {
          const custom = content.twoFinger?.(multi.pts, T, a, s);
          if (!custom) toggleGlobalPause();
        }
        multi = null;
      }
    }
  }
  // 右上角连点三下：整幕重来（不显示按钮，学生看不出来）
  let corner = [];
  function cornerTap(x, y) {
    if (x < W - 140 || y > 140) return false;
    corner = corner.filter(t => T - t < 1.2); corner.push(T);
    if (corner.length >= 3) { corner = []; resetAct(); }
    return true;
  }
  const contactR = e => Math.min(ER_MAX, Math.max(ER, Math.max(e.width || 0, e.height || 0) / 2 / scale));   // 接触面 → 板擦半径
  const handlePointerBatch = events => {
    if (!events.length) return;
    const pid = events[0].pointerId;
    const p = P.get(pid);
    if (!p) return;
    if (p.kind === 'chalk' || p.kind === 'erase' || p.kind === 'ink') {
      for (const ev of events) {
        const [x, y] = toBoard(ev);
        gest('move', pid, x, y, 1, contactR(ev));
      }
      return;
    }
    const last = events[events.length - 1];
    const [x, y] = toBoard(last);
    gest('move', pid, x, y, 1, contactR(last));
  };
  cv.addEventListener('pointerdown', e => {
    e.preventDefault();
    cv.setPointerCapture(e.pointerId);
    const [x, y] = toBoard(e);
    // 当擦子的几种情况：手掌（接触面大）、笔倒过来用橡皮头、鼠标右键
    const palm = e.pointerType === 'touch' && (e.width > 70 || e.height > 70);
    const penEraser = e.pointerType === 'pen' && (e.button === 5 || (e.buttons & 32));
    gest('down', e.pointerId, x, y, palm || penEraser || e.button === 2 ? 3 : 1, contactR(e));
  });
  bindHighFreqPointerMove(cv, handlePointerBatch, e => P.has(e.pointerId));
  cv.addEventListener('pointerup', e => {
    const events = unpackPointerEvents(e);
    handlePointerBatch(events);
    const last = events[events.length - 1] ?? e;
    const [x, y] = toBoard(last);
    gest('up', e.pointerId, x, y);
  });
  cv.addEventListener('pointercancel', e => { gest('up', e.pointerId, ...toBoard(e)); });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  // 键盘 / 翻页笔
  let backDown = 0;
  addEventListener('keydown', e => {
    if (['ArrowRight', 'PageDown', 'ArrowDown', 'Enter', ' '].includes(e.key)) { e.preventDefault(); autoStep(); }
    else if (['ArrowLeft', 'PageUp', 'ArrowUp'].includes(e.key)) { e.preventDefault(); if (!backDown) backDown = performance.now(); }
    else if (e.key === 'm' || e.key === 'M') toggleMenu();
    else if (e.key === 'e' || e.key === 'E') eraseKey = true;
    else if (e.key === 'Escape') toggleMenu(false);
    else if (e.key === 'f' || e.key === 'F') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
  });
  addEventListener('keyup', e => {
    if (['ArrowLeft', 'PageUp', 'ArrowUp'].includes(e.key) && backDown) { const held = performance.now() - backDown; backDown = 0; held > 900 ? resetAct() : rewindStep(); }
    if (e.key === 'e' || e.key === 'E') eraseKey = false;
  });

  // ── 目录：跳到某一幕（之前各步由黑板快速替老师做完，那一幕该有的东西都摆好） ──
  function toggleMenu(v) { menu.classList.toggle('off', v === undefined ? !menu.classList.contains('off') : !v); }
  menuBtn.onclick = () => toggleMenu();
  backBtn.onclick = () => rewindStep();
  prevActBtn.onclick = () => { if (a > 0) jumpTo(a - 1); };
  nextActBtn.onclick = () => { if (a + 1 < acts.length) jumpTo(a + 1); };
  setDockSide(savedSide);
  // 粉笔按钮：点一下开关粉笔，不弹颜色；长按半秒弹出色条（2026-11-11 小蔡要求）
  let chalkPress = null;
  chalkBtn.addEventListener('pointerdown', e => {
    e.preventDefault();
    chalkPress = setTimeout(() => { chalkPress = 'long'; setChalk(true); colors.classList.add('on'); }, 500);
  });
  chalkBtn.addEventListener('pointerup', () => {
    if (chalkPress === 'long') { chalkPress = null; return; }
    clearTimeout(chalkPress); chalkPress = null; setChalk(!chalkOn);
  });
  chalkBtn.addEventListener('pointerleave', () => { if (chalkPress && chalkPress !== 'long') { clearTimeout(chalkPress); chalkPress = null; } });
  colors.querySelectorAll('button').forEach(b => b.onclick = () => { pickColor(+b.dataset.i); colors.classList.remove('on'); });   // 选好颜色，色条自动收起（2026-11-11 小蔡要求）；再点粉笔可重选
  pickColor(0);
  let eraTaps = [];                                            // 板擦双击：清空全部粉笔字
  eraBtn.onclick = () => {
    const now = performance.now(); eraTaps = eraTaps.filter(t => now - t < 450); eraTaps.push(now);
    if (eraTaps.length >= 2) { eraTaps = []; chalk = []; setEraseOnce(false); say('粉笔字已清空'); return; }   // 双击板擦：清空全部粉笔字（2026-11-12 小蔡要求，原为连点四下）
    setEraseOnce(!eraseOnce); if (eraseOnce) setChalk(false);
  };
  menu.innerHTML = '<a href="/player/index.html" class="bd-home">← 回到首页</a>' + acts.map((x, i) => `<button data-i="${i}">第 ${i + 1} 幕　${x.name}</button>`).join('');
  menu.querySelectorAll('button').forEach(b => b.onclick = () => { toggleMenu(false); jumpTo(+b.dataset.i); });
  function jumpTo(k) {
    if (content.seek) { content.seek(k); return; }
    truncateTo(0);
    const dt = 1 / 60;
    for (let guard = 0; guard < 60 * 240 && (a < k); guard++) {
      if (manualActNav && s >= acts[a].steps.length && !queue.length) {
        a++; s = 0; stepLog.push({ T, a, s }); content.onStep?.(a, s, T);
        continue;
      }
      if (!queue.length) autoStep();
      T += dt; runQueue(); content.sim(dt, T);
    }
    for (let i = 0; i < 90; i++) { T += dt; content.sim(dt, T); }
    lastAction = T; refreshUI(); say(acts[a].name);
  }

  function toggleGlobalPause() {
    if (content.togglePause) {
      const res = content.togglePause(T, a, s);
      if (res !== undefined) return;
    }
    userPause = !userPause;
    say(userPause ? '⏸ 已定格（双指继续）' : '▶ 继续');
  }

  // ── 主循环 ──
  function goAct(k) {
    k = Math.max(0, Math.min(acts.length - 1, k));
    userPause = false;
    content.truncate(0);
    notes = []; notePages = [];
    notesEl.innerHTML = '';
    T = 0; a = k; s = 0; stepT = 0; lastAction = 0; queue = []; rew = null; wipe = null;
    stepLog = [{ T: 0, a: k, s: 0 }];
    lastNotePage = notePageOfAct(k);
    notesPageAlpha = 1;
    fillStaticNotes(k);
    skipWriteSteps();
    notesPanelAlpha = panelVisible(k) ? 1 : 0;
    content.onStep?.(k, s, 0);
    refreshUI();
    say(acts[k].name);
  }
  const api = { done, say, tex, texHTML, goAct, get chalk() { return chalk; }, get chalkOn() { return chalkOn; }, setHold: v => { hold = v; }, get held() { return hold; }, view: () => ({ ox, oy, scale }), get stepId() { return cur()?.id; }, get T() { return T; }, get act() { return a; }, get step() { return s; }, flash: (x, y) => flashes.push({ x, y, t: 0 }) };
  // 可选的直接状态课件：复用黑板工具，内容自行保存参数与相机历史。
  api.sync = (act, step) => {
    a = act; s = step; queue = []; rew = null; wipe = null;
    stepT = T; lastAction = T; refreshUI();
  };
  content.mount?.({ stage, canvas: cv, ui });
  content.attach?.(api);
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (blackboardHold) {
      // 随堂黑板打开时保留课件当前状态，合上后继续。
    } else if (rew) {                                         // 倒带：时间倒着走，画面连续退回去
      rew.t += dt;
      const p = Math.min(1, rew.t / 0.9), e = p * p * (3 - 2 * p);
      T = rew.from + (rew.to - rew.from) * e;
      if (p >= 1) { truncateTo(rew.to); rew = null; }
    } else if (wipe) {                                        // 整幕重来：一道板擦横扫过去
      wipe.t += dt;
      if (wipe.t > 0.45 && !wipe.cut) { truncateTo(wipe.to); wipe.cut = true; }
      if (wipe.t > 0.9) wipe = null;
      T += dt; content.sim(dt, T);
    } else if (!hold && !userPause) {
      T += dt; runQueue(); content.sim(dt, T);
    }
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
    const [vx, vy, vW, vH] = visible();
    if (content.layered) ctx.clearRect(vx, vy, vW, vH);
    else { ctx.fillStyle = content.bg ?? '#FDF6F0'; ctx.fillRect(vx, vy, vW, vH); }
    ctx.fillStyle = content.dot ?? 'rgba(184,29,44,.07)';
    for (let x = 40 - Math.ceil((40 - vx) / 48) * 48; x < vx + vW; x += 48) for (let y = 40 - Math.ceil((40 - vy) / 48) * 48; y < vy + vH; y += 48) ctx.fillRect(x, y, 2, 2);
    const hintVal = !rew && !wipe && cur()
      ? (hintDelay === 0 ? Math.max(0.35, T - lastAction) : (T - lastAction > hintDelay ? T - lastAction - hintDelay : 0))
      : 0;
    content.render(ctx, T, { hint: hintVal, a, s, rewinding: !!rew });
    if (content.notes !== false) drawNotes(dt);
    texSweep(); drawFx(dt);
    inkCtx.setTransform(1, 0, 0, 1, 0, 0); inkCtx.clearRect(0, 0, inkCv.width, inkCv.height);
    inkCtx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
    drawChalk(inkCtx); drawInk(inkCtx);
    requestAnimationFrame(frame);
  }
  function drawChalk(g) {                                     // 粉笔字：圆头圆角，用中点连二次曲线，写出来是顺的
    g.save(); g.lineCap = g.lineJoin = 'round'; g.lineWidth = 5;
    for (const st of chalk) { g.strokeStyle = st.color; drawSmoothPath(g, st.pts); }
    g.restore();
  }
  function drawInk(g) {                                       // 操作课件时手指划过的痕（识别后由内容决定变成什么；没识别的自己淡掉）、板擦经过的范围
    for (const p of P.values()) if (p.kind === 'ink' || p.kind === 'erase') {
      g.save(); g.lineCap = g.lineJoin = 'round';
      g.strokeStyle = p.kind === 'erase' ? 'rgba(151,129,124,.25)' : 'rgba(184,29,44,.55)'; g.lineWidth = p.kind === 'erase' ? p.r * 2 : 6;
      drawSmoothPath(g, p.path); g.restore();
    }
  }
  function drawFx(dt) {
    dust = dust.filter(d => (d.life -= dt) > 0);
    for (const d of dust) { d.x += d.vx * dt; d.y += d.vy * dt; ctx.fillStyle = `rgba(200,180,170,${d.life})`; ctx.fillRect(d.x, d.y, 4, 4); }
    flashes = flashes.filter(f => (f.t += dt) < 0.5);
    const [vx, vy, vW, vH] = visible();
    for (const f of flashes) { ctx.fillStyle = `rgba(255,255,255,${0.85 * (1 - f.t / 0.5)})`; ctx.fillRect(vx, vy, vW, vH); }
    if (wipe) { const p = Math.min(1, wipe.t / 0.9), x = vx - 400 + p * (vW + 800);
      const g = ctx.createLinearGradient(x - 300, 0, x + 300, 0);
      g.addColorStop(0, 'rgba(253,246,240,0)'); g.addColorStop(0.5, 'rgba(253,246,240,1)'); g.addColorStop(1, 'rgba(253,246,240,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 300, vy, 600, vH); }
    if (rew) { ctx.fillStyle = 'rgba(184,29,44,.06)'; ctx.fillRect(vx, vy, vW, vH); }
  }
  requestAnimationFrame(frame);
  return api;
}
