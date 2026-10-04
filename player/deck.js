// 播放器共用逻辑：缩放适配、翻页、截图模式、扫码作答、原题渲染。学科无关。
const q = new URLSearchParams(location.search);

// 截图用：URL 带 t= 时冻结画面、关掉过渡
export const STILL = q.has('t');
export const T_STILL = +q.get('t') || 0;
if (STILL) document.documentElement.classList.add('still');

// 读学科主题色，供 SVG/Canvas 用（presentation 属性里不能写 var()）
export function palette() {
  const cs = getComputedStyle(document.documentElement);
  const v = n => cs.getPropertyValue('--' + n).trim();
  return Object.fromEntries(['bg', 'tint', 'line', 'accent', 'accent-soft', 'accent-deep', 'ink', 'ink2', 'ink3',
    'panel', 'blue', 'gold', 'green', 'bad'].map(n => [n.replace(/-(\w)/, (_, c) => c.toUpperCase()), v(n)]));
}

export function fit() {
  const stage = document.getElementById('stage');
  const f = () => {
    const s = Math.min(innerWidth / 1920, innerHeight / 1080);
    stage.style.transform = `scale(${s}) translate(-50%,-50%)`;
  };
  f(); addEventListener('resize', f);
}

// 步骤机：segOf[step] 指顶栏第几段高亮；onStep(step) 由课件页自己处理
export function deck({ last, segOf, onStep }) {
  let step = Math.min(last, Math.max(0, +q.get('step') || 0));
  async function go(n) {
    step = Math.min(last, Math.max(0, n));
    for (const e of document.querySelectorAll('[data-show]')) {
      const set = e.dataset.show.split(',').flatMap(r => {
        const [a, b] = r.split('-').map(Number);
        return b === undefined ? [a] : Array.from({ length: b - a + 1 }, (_, i) => a + i);
      });
      e.classList.toggle('show', set.includes(step));
    }
    [...(document.getElementById('segs')?.children ?? [])].forEach((s, i) => s.classList.toggle('on', i === segOf[step]));
    await onStep?.(step);
  }
  addEventListener('keydown', e => {
    if (e.target.closest?.('input,button')) return;
    if (['ArrowRight', 'PageDown', ' ', 'ArrowDown'].includes(e.key)) { e.preventDefault(); go(step + 1); }
    if (['ArrowLeft', 'PageUp', 'ArrowUp'].includes(e.key)) { e.preventDefault(); go(step - 1); }
  });
  return { go, get step() { return step; } };
}

// ── 扫码作答 ──
export async function api(path, opt) { const r = await fetch(path, opt); return r.json(); }

export async function setupPoll(cfgUrl, page, imgEl, addrEl) {
  const cfg = await (await fetch(cfgUrl)).json();
  const path = `/answer_page/${page}?cfg=${encodeURIComponent(new URL(cfgUrl, location.href).pathname)}`;
  imgEl.src = `/api/qr?path=${encodeURIComponent(path)}`;
  try { addrEl.textContent = (await api('/api/info')).lan + `/answer_page/${page}`; } catch {}
  return cfg;
}

export function watchCount(round, el) {
  const tick = async () => { try { el.textContent = (await api(`/api/rounds/${round}`)).count; } catch {} };
  tick();
  return setInterval(tick, 800);
}

export async function closeAndFetch(round) {
  if (!STILL) await api(`/api/rounds/${round}/close`, { method: 'POST' }).catch(() => {});
  return api(`/api/rounds/${round}`);
}

// ── 原题：原样放 items.json 里的 HTML 与原图 ──
export async function loadItems(itemsUrl, fixUrl) {
  const { items } = await (await fetch(itemsUrl)).json();
  let fix = { moveImages: [] };
  if (fixUrl) try { fix = await (await fetch(fixUrl)).json(); } catch {}
  // 课件层修正：原书并排排版导致归错题的图，按修正表挪到正确的题（不改 items.json）
  for (const mv of fix.moveImages) {
    const from = items.find(i => i.label === mv.from), to = items.find(i => i.label === mv.to);
    const k = from.images.findIndex(im => im.file === mv.file);
    if (k >= 0) to.images.push(...from.images.splice(k, 1));
  }
  return label => items.find(i => i.label === label);
}

export function renderPaper(el, item, base, from) {
  el.querySelector('.lab').textContent = item.label;
  el.querySelector('.qbody').innerHTML = item.bodyHtml;
  el.querySelector('.opts').innerHTML = item.optsHtml ?? '';
  const figs = el.querySelector('.figs');
  figs.replaceChildren(...item.images.filter(i => !i.option).map(im => {
    const img = new Image();
    img.src = base + im.file;
    img.onload = () => { img.style.width = Math.min(200, img.naturalWidth * 1.1) + 'px'; };
    return img;
  }));
  el.querySelector('.from').textContent = from;
}
