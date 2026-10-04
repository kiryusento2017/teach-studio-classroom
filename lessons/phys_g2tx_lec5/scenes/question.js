// 题目页：题目铺满左侧；题图在右上，第 2 步原地动起来；第 3 步第一步提示，第 4 步逐项判断 + 答案。
import { h } from '../../../player/lib.js';
import { question, cal, K } from './common.js';
let LAYERS = null;
const layers = async () => LAYERS ??= await (await fetch('items/layers.json')).json();
import { FIGS } from './figs.js';

export default {
  async build(root, { page, still }) {
    const q = await question(page.label, page.which ?? 0);
    const C = await cal(), LY = await layers();
    const paper = h('div', { class: 'qpaper' }, root);
    const body = h('div', { class: 'body' }, paper);
    h('span', { class: 'lab' }, body, q.label);
    h('span', {}, body, q.bodyHtml);
    for (const x of q.extra) h('div', { class: 'sub-q' }, paper, x);
    let opts = null;
    if (q.optsHtml) {
      opts = h('div', { class: 'opts' }, paper, q.optsHtml);
      const long = [...opts.children].some(s => s.textContent.length > 24);
      opts.classList.toggle('one', long && [...opts.children].some(s => s.textContent.length > 40));
    }
    h('div', { class: 'src' }, paper, `原书第五讲 · ${q.label}（原文）`);

    // 题图：原图 + 同尺寸的透明矢量层（坐标 = 原图像素）
    const fig = FIGS[page.fig];
    const figBox = h('div', { class: 'qfig' }, root);
    let anim = null, wrap = null;
    // 图的三种位置：读题时在右栏（整栏高）、动起来时放大到中央、出解析后缩到右上
    const BOX = { slot: [1140, 96, 724, 864], focus: [250, 92, 1420, 860], top: [1140, 96, 724, 500] };
    let W = fig?.w ?? 800, H = fig?.h ?? 600, img = null, sizeTo = null;
    if (q.images.length || fig?.noImage) {
      wrap = h('div', { class: 'wrap' }, figBox);
      if (q.images.length) {
        img = h('img', { src: 'items/' + q.images[0].file, alt: '' }, wrap);
        await img.decode().catch(() => {});
        W = img.naturalWidth; H = img.naturalHeight;
      }
      const fitS = ([, , bw, bh]) => Math.min((bw - 48) / W, (bh - 48) / H);
      sizeTo = mode => {
        const [x, y, bw, bh] = BOX[mode], s = fitS(BOX[mode]);
        Object.assign(figBox.style, { left: x + 'px', top: y + 'px', width: bw + 'px', height: bh + 'px' });
        Object.assign(wrap.style, { width: W * s + 'px', height: H * s + 'px' });
        figBox.dataset.mode = mode;
      };
      sizeTo('slot');
      const ov = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      ov.setAttribute('class', 'ov'); ov.setAttribute('viewBox', `0 0 ${W} ${H}`);
      wrap.appendChild(ov);
      h('div', { class: 'tag' }, figBox, '图动起来');
      if (fig?.note) h('div', { class: 'note' }, figBox, fig.note);
      const ly = LY[page.fig];
      const part = name => ly?.parts?.[name] ? 'items/' + ly.parts[name].file : null;
      // 线宽、卡片字号按「放大到中央」时的比例换算（动画主要在那时看）
      const sf = fitS(BOX.focus);
      const spare = { y: ((BOX.focus[3] - 24) / sf - H) / 2, x: ((BOX.focus[2] - 24) / sf - W) / 2 };   // 放大后图四周的空白（原图像素）
      if (fig) anim = fig.build({ svg: ov, img, W, H, scale: sf, cal: C, K, part, spare });
      // 动起来：原图换成「部件已移走」的底图，部件由动画层接管（起点与原图逐像素一致）
      if (anim) anim.toBase = on => { if (img && ly) img.src = 'items/' + (on ? ly.base : ly.img); };
    } else figBox.style.display = 'none';

    // 解析
    const ana = h('div', { class: 'qana' }, root);
    if (!q.images.length && !fig?.noImage) { ana.style.top = '96px'; ana.style.bottom = '120px'; }
    else ana.style.top = (96 + 500 + 18) + 'px';
    h('div', { class: 'k' }, ana, '第一步');
    h('div', { class: 'hint' }, ana, page.hint ?? '');
    const jd = h('div', { class: 'jd' }, ana);
    const rows = (page.judge ?? []).map(([L, ok, why]) =>
      h('div', { class: 'row' }, jd, `<b class="${ok ? 'ok' : 'no'}">${L ? L + (ok ? ' ✓' : ' ✗') : (ok ? '✓' : '✗')}</b><span>${why}</span>`));
    const ans = h('div', { class: 'ans' }, ana, page.answer ? `答案　<span>${page.answer}</span>` : '');
    h('div', { class: 'srcn' }, ana, '解析来源：' + (page.src ?? ''));

    // 题干太长就缩字号，保证一屏放下
    let qf = 36;
    paper.style.setProperty('--qf', qf + 'px');
    while (paper.scrollHeight > paper.clientHeight + 2 && qf > 24) { qf -= 1; paper.style.setProperty('--qf', qf + 'px'); }

    let sub = 0, t0 = 0;
    const rightOpt = () => opts && [...opts.children].find(s => s.textContent.trim().startsWith(page.answer + '．'));
    return {
      sub(j, t) {
        if (j >= 1 && sub < 1) t0 = t;                                 // 只在第一次进入「动起来」时起表
        sub = j;
        figBox.classList.toggle('live', j >= 1);
        sizeTo?.(j === 0 ? 'slot' : j === 1 ? 'focus' : 'top');
        paper.classList.toggle('dim', j === 1);
        ana.classList.toggle('on', j >= 2);
        ana.querySelector('.ans').style.opacity = j >= 3 ? 1 : 0;
        rows.forEach((r, k) => { r.classList.toggle('on', j >= 3); r.style.transitionDelay = j >= 3 ? `${k * 90}ms` : '0ms'; });
        const ro = rightOpt(); if (ro) ro.classList.toggle('right', j >= 3);
        anim?.toBase?.(j >= 1);
        anim?.live?.(j >= 1);
      },
      frame(t) { anim?.frame(sub >= 1 ? t - t0 : -1); },
    };
  },
};
