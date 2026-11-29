// 通用首幕标题封面（仿《机械振动》极简衬线居中风格，DESIGN.md §2.5）
// 用法：coverBoard({ title: '波的形成与描述', subtitle: '高二精创 · 第 12 讲' })
// 支持长标题显式传 lines: ['第一行', '第二行']，否则按字数自动择优字号。
const SERIF = '"Songti SC","Source Han Serif SC","Noto Serif SC","SimSun",serif';

export function coverBoard({ title, lines = null, subtitle = '', name = '封面', ink = '#2E1519', ink3 = '#97817C' } = {}) {
  let api = null;
  const rows = Array.isArray(lines) && lines.length ? lines : [String(title ?? '')];
  const maxLen = Math.max(...rows.map(r => r.length), 1);
  const titleSize = rows.length > 1
    ? (maxLen <= 10 ? 112 : 96)
    : (maxLen <= 6 ? 150 : maxLen <= 10 ? 118 : 96);

  return {
    acts: [{
      name,
      hideNotes: true,
      steps: [{
        id: 'cover_start',
        hint: '按 → 或轻点画面进入正课',
        auto: () => [{ at: 0, call: () => api?.nextAct?.() }],
      }],
    }],
    mount() {},
    attach(a) { api = a; },
    sim() {},
    render(ctx) {
      if (rows.length === 1) {
        api.tex(ctx, rows[0], 960, 520, { size: titleSize, color: ink, weight: 600, align: 'center', font: SERIF });
        if (subtitle) api.tex(ctx, subtitle, 960, 640, { size: 30, color: ink3, align: 'center' });
      } else {
        const gap = Math.round(titleSize * 1.32);
        const y0 = 500 - ((rows.length - 1) * gap) / 2;
        rows.forEach((line, idx) => {
          api.tex(ctx, line, 960, y0 + idx * gap, { size: titleSize, color: ink, weight: 600, align: 'center', font: SERIF });
        });
        if (subtitle) {
          const ySub = y0 + (rows.length - 1) * gap + Math.round(titleSize * 1.05);
          api.tex(ctx, subtitle, 960, ySub, { size: 30, color: ink3, align: 'center' });
        }
      }
    },
    tap() { api?.nextAct?.(); },
    truncate() {},
  };
}
