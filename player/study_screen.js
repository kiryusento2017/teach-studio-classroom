export function advanceTap(state, now) {
  const count = now - state.last <= 1500 ? state.count + 1 : 1;
  return { count, last: now, exit: count >= 20 };
}

export function studyImageButton(dock, before) {
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'bd-btn'; button.title = '全屏显示自习图片，连续点击20下返回';
  button.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="8" cy="9" r="2" fill="currentColor"/><path d="M4 18l5-5 3 3 4-6 5 8" fill="none" stroke="currentColor" stroke-width="2"/></svg><span>图片</span>';
  dock.insertBefore(button, before);
  const cover = document.createElement('div');
  cover.className = 'study-cover'; cover.hidden = true; cover.setAttribute('role', 'dialog'); cover.setAttribute('aria-label', '自习图片');
  cover.style.cssText = 'position:fixed;inset:0;z-index:2147483500;background:#faf4e6;touch-action:none;user-select:none';
  const image = new Image(); image.alt = '自习'; image.draggable = false;
  image.src = new URL('./assets/study.jpg', import.meta.url).href;
  image.style.cssText = 'display:block;width:100%;height:100%;object-fit:cover;pointer-events:none';
  cover.appendChild(image); document.body.appendChild(cover);
  let state = { count: 0, last: 0 }, blocked = [], focus, opened = false, pointer = null;
  function close() {
    opened = false; cover.hidden = true;
    document.documentElement.removeAttribute('data-study-screen-open');
    for (const [element, inert] of blocked) element.inert = inert;
    blocked = [];
    window.dispatchEvent(new CustomEvent('classroom:blackboard', { detail: { open: false } }));
    if (document.fullscreenElement === cover) document.exitFullscreen().catch(console.error);
    focus?.focus();
  }
  button.onclick = () => {
    if (!image.complete || !image.naturalWidth) { console.error('自习图片未能加载'); return; }
    focus = document.activeElement; state = { count: 0, last: 0 }; cover.dataset.taps = '0';
    blocked = [...document.body.children].filter(e => e !== cover).map(e => [e, e.inert]);
    for (const [element] of blocked) element.inert = true;
    opened = true; cover.hidden = false;
    document.documentElement.setAttribute('data-study-screen-open', '');
    window.dispatchEvent(new CustomEvent('classroom:blackboard', { detail: { open: true } }));
    if (!document.fullscreenElement) cover.requestFullscreen?.().catch(() => {
      // 浏览器拒绝原生全屏时，仍覆盖整个课件视口。
    });
  };
  cover.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (pointer !== null || !e.isPrimary) return;
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, start: performance.now() };
    cover.setPointerCapture(e.pointerId);
  });
  cover.addEventListener('pointerup', e => {
    if (pointer?.id !== e.pointerId) return;
    const tap = Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) < 25 && performance.now() - pointer.start < 700;
    pointer = null;
    if (!tap) { state = { count: 0, last: 0 }; cover.dataset.taps = '0'; return; }
    state = advanceTap(state, performance.now()); cover.dataset.taps = String(state.count);
    if (state.exit) close();
  });
  cover.addEventListener('pointercancel', () => { pointer = null; state = { count: 0, last: 0 }; cover.dataset.taps = '0'; });
  cover.addEventListener('contextmenu', e => e.preventDefault());
  for (const type of ['keydown', 'keyup']) window.addEventListener(type, e => {
    if (!opened) return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  return button;
}
