// 路线图：左边是原书「思维建模·脉络梳理」原图，右边四站路线依次点亮；第二步把开头的问题钉在路线上。
import { h } from '../../../player/lib.js';
import { src } from './common.js';
import { ap, showDiv, stepper } from './kit.js';

export default {
  async build(root) {
    const { blocks } = await src();
    const hw = blocks.find(b => b.type === 'hw' && b.images?.length);
    const card = h('div', { class: 'mp-card' }, root);
    h('div', { class: 'mp-k' }, card, hw.text);
    const img = h('img', { src: 'items/' + hw.images[0], alt: '' }, card);
    await img.decode().catch(() => {});
    h('div', { class: 'mp-from' }, card, '原书第五讲 · 思维建模（原图）');

    const side = h('div', { class: 'mp-side' }, root);
    h('div', { class: 'mp-h' }, side, '本讲路线');
    const stops = [
      ['简谐运动本身', '回复力 · 位移公式 · 能量 · x-t 图'],
      ['读懂两张图', '振动图和波形图，横轴不一样'],
      ['单摆', 'T = 2π√(L/g)，和什么无关'],
      ['受迫振动与共振', '频率跟谁走，振幅什么时候最大'],
    ].map(([a, b], i) => h('div', { class: 'mp-stop' }, side, `<i>${i + 1}</i><div><b>${a}</b><span>${b}</span></div>`));
    const q = h('div', { class: 'mp-q' }, side, '一路带着这个问题：<b>来回一次的时间，由什么决定？</b>');

    return stepper((j, ts, t) => {
      showDiv(card, ap(t, 0.1, 0.6), 20);
      // 四站：第一步旁白念到哪站亮到哪站（约 2.2 s 一站）
      stops.forEach((s, i) => {
        showDiv(s, ap(t, 0.5 + i * 0.25, 0.5), 16);
        s.classList.toggle('on', j >= 1 || ts > 1.2 + i * 2.2);
      });
      showDiv(q, j >= 1 ? ap(ts, 0.3, 0.6) : 0, 16);
    });
  },
};
