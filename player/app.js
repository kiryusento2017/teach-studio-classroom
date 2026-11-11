// 课件播放引擎（学科无关）：一讲 = 若干「页」，每页若干「步」。翻页笔/键盘/触屏/按钮都能翻。
// 页的内容由 lesson.js（纯数据）+ scenes/*.js（画面）提供；旁白音频在 audio/<页id>_<步>.mp3。
// 截图：?page=<页id>&sub=<步>&t=<秒> 冻结在该帧，window.ready = true 时可截。
import { h, clamp01, spring } from './lib.js';

export async function run({ lesson, scenes, base = '.' }) {
  const q = new URLSearchParams(location.search);
  const STILL = q.has('t');
  if (STILL) document.documentElement.classList.add('still');
  const stage = document.getElementById('stage');
  const fit = () => { const s = Math.min(innerWidth / 1920, innerHeight / 1080); stage.style.transform = `scale(${s}) translate(-50%,-50%)`; };
  fit(); addEventListener('resize', fit);

  let durs = {};
  try { durs = await (await fetch(`${base}/audio/index.json`)).json(); } catch {}
  const pages = lesson.pages;
  const chapters = [...new Set(pages.map(p => p.chapter))];

  // ── 外壳 UI ──
  const layer = h('div', { id: 'layer' }, stage);
  const top = h('div', { class: 'ui-top' }, stage);
  const crumb = h('div', { class: 'crumb' }, top);
  const prog = h('div', { class: 'prog' }, top);
  const segs = chapters.map(c => {
    const s = h('button', { class: 'seg', title: c }, prog);
    h('i', {}, s); h('span', {}, s, c);
    s.onclick = () => go(pages.findIndex(p => p.chapter === c), 0);
    return s;
  });
  const cap = h('div', { class: 'cap off' }, stage);
  const bar = h('div', { class: 'ui-bar' }, stage);
  const B = (icon, title, fn) => { const b = h('button', { title, 'aria-label': title }, bar, icon); b.onclick = e => { e.stopPropagation(); fn(); }; return b; };
  const bToc = B('☰', '目录', () => toggleToc());
  const bPrev = B('‹', '上一步（←）', () => prev());
  const bPlay = B('❚❚', '播放 / 暂停（空格）', () => setPlaying(!playing));
  const bNext = B('›', '下一步（→）', () => next());
  const bRe = B('↺', '重播本页（R）', () => go(cur, 0, true));
  const bCap = B('字', '字幕开关（C）', () => { capOn = !capOn; bCap.classList.toggle('dim', !capOn); showCap(); });
  const bMute = B('♪', '静音（M）', () => { muted = !muted; bMute.classList.toggle('dim', muted); if (audio) audio.muted = muted; });
  const bFull = B('⛶', '全屏（F）', () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
  const pageNo = h('div', { class: 'pageno' }, stage);

  // 目录
  const toc = h('div', { class: 'toc off' }, stage);
  h('div', { class: 'toc-h' }, toc, `<b>${lesson.title}</b><small>${lesson.sub ?? ''}</small>`);
  const home = h('a', { class: 'toc-home', href: '/player/index.html' }, toc, '← 回到首页（选课）');
  home.onclick = e => { if (STILL) e.preventDefault(); };
  const tocList = h('div', { class: 'toc-list' }, toc);
  let lastCh = null;
  const tocItems = pages.map((p, i) => {
    if (p.chapter !== lastCh) { h('div', { class: 'toc-ch' }, tocList, p.chapter); lastCh = p.chapter; }
    const it = h('button', { class: 'toc-it' }, tocList, `<span>${i + 1}</span>${p.title}`);
    it.onclick = () => { toggleToc(false); go(i, 0); };
    return it;
  });
  function toggleToc(v) { toc.classList.toggle('off', v === undefined ? !toc.classList.contains('off') : !v); }

  // ── 状态 ──
  let cur = -1, sub = 0, t = 0, playing = !STILL, scene = null, sceneEl = null, audio = null, capOn = true, muted = false, capText = '';
  let resumeAfterBlackboard = false;
  addEventListener('classroom:blackboard', e => {
    if (e.detail.open) { resumeAfterBlackboard = playing; setPlaying(false); }
    else if (resumeAfterBlackboard) setPlaying(true);
  });
  const audioOf = (p, j) => `${base}/audio/${p.id}_${j}.mp3`;
  const has = (p, j) => durs[`${p.id}_${j}`] !== undefined;

  function showCap() { cap.textContent = capText; cap.classList.toggle('off', !capOn || !capText); }
  function say(p, j) {
    if (audio) { audio.pause(); audio = null; }
    const line = p.say?.[j] ?? '';
    capText = typeof line === 'string' ? line : '';
    showCap();
    if (STILL || !has(p, j)) return;
    audio = new Audio(audioOf(p, j)); audio.muted = muted;
    if (playing) audio.play().catch(() => {});
  }
  function setPlaying(v) {
    playing = v; bPlay.textContent = v ? '❚❚' : '▶';
    if (audio) v ? audio.play().catch(() => {}) : audio.pause();
    scene?.pause?.(!v);
  }

  async function go(i, j = 0, replay = false) {
    i = Math.max(0, Math.min(pages.length - 1, i));
    const p = pages[i];
    if (i !== cur || replay) {
      const old = sceneEl;
      if (old) { old.classList.add('leaving'); setTimeout(() => old.remove(), STILL ? 0 : 420); scene?.leave?.(); }
      sceneEl = h('div', { class: 'scene entering' }, layer);
      const mod = scenes[p.scene];
      if (!mod) throw new Error('没有这个画面：' + p.scene);
      scene = await mod.build(sceneEl, { page: p, base, still: STILL, durs, say: (j2) => say(p, j2), seek: nt => { t = nt; }, now: () => t });
      requestAnimationFrame(() => sceneEl.classList.remove('entering'));
      cur = i; t = 0;
    }
    sub = Math.max(0, Math.min((p.subs ?? 1) - 1, j));
    scene.sub?.(sub, t);
    if (!p.film) say(p, sub); else scene.filmStart?.(audioOf, durs, () => muted, () => playing);
    // UI 状态
    crumb.innerHTML = `<b>${lesson.short ?? ''}</b>　${p.chapter}　·　${p.title}`;
    segs.forEach((s, k) => { const on = chapters[k] === p.chapter, done = chapters.indexOf(p.chapter) > k;
      s.classList.toggle('on', on); s.classList.toggle('done', done); });
    tocItems.forEach((it, k) => it.classList.toggle('on', k === i));
    pageNo.textContent = `${i + 1} / ${pages.length}`;
    bPrev.disabled = i === 0 && sub === 0;
    bNext.disabled = i === pages.length - 1 && sub === (p.subs ?? 1) - 1 && !p.film;
    history.replaceState(null, '', `?page=${p.id}&sub=${sub}`);
  }
  function next() {
    const p = pages[cur];
    if (p.film && scene.filmNext?.()) return;                   // 片子没放完：先跳到下一段
    if (sub < (p.subs ?? 1) - 1) go(cur, sub + 1); else if (cur < pages.length - 1) go(cur + 1, 0);
  }
  function prev() {
    const p = pages[cur];
    if (p.film && scene.filmPrev?.()) return;
    if (sub > 0) go(cur, sub - 1); else if (cur > 0) go(cur - 1, (pages[cur - 1].subs ?? 1) - 1);
  }

  addEventListener('keydown', e => {
    if (['ArrowRight', 'PageDown', 'ArrowDown', 'Enter'].includes(e.key)) { e.preventDefault(); next(); }
    else if (['ArrowLeft', 'PageUp', 'ArrowUp'].includes(e.key)) { e.preventDefault(); prev(); }
    else if (e.key === ' ') { e.preventDefault(); setPlaying(!playing); }
    else if (e.key === 'r' || e.key === 'R') bRe.click();
    else if (e.key === 'c' || e.key === 'C') bCap.click();
    else if (e.key === 'm' || e.key === 'M') bMute.click();
    else if (e.key === 'f' || e.key === 'F') bFull.click();
    else if (e.key === 'Escape') toggleToc(false);
    else if (e.key === 'Home') go(0, 0);
  });
  // 触屏：左右滑翻页（只认明确的横向快滑）
  let sx = 0, sy = 0, st = 0;
  stage.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; st = performance.now(); });
  stage.addEventListener('pointerup', e => {
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (e.target.closest('button,input,.toc,.interactive')) return;
    if (Math.abs(dx) > 120 && Math.abs(dx) > 2 * Math.abs(dy) && performance.now() - st < 600) dx < 0 ? next() : prev();
  });

  // ── 帧循环 ──
  const startId = q.get('page'), startPage = Math.max(0, pages.findIndex(p => p.id === startId));
  await go(startPage, +q.get('sub') || 0);
  if (STILL) {
    t = +q.get('t') || 0;
    scene.frame?.(t, 0, true);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    scene.frame?.(t, 0, true);
    bar.classList.add('shot');
    window.ready = true;
    return;
  }
  let last = performance.now();
  (function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (playing) t += dt;
    scene?.frame?.(t, playing ? dt : 0);
    if (pages[cur]?.film && scene?.filmCaption) { const c = scene.filmCaption(); if (c !== capText) { capText = c; showCap(); } }
    requestAnimationFrame(loop);
  })(last);
}
