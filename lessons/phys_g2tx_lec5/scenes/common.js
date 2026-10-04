// 第五讲各画面共用：读原样抽取的题目/知识点/边栏，主题色
import { palette } from '../../../player/deck.js';
let SRC = null, CAL = null;
export async function src() { return SRC ??= await (await fetch('items/lesson_src.json')).json(); }
export async function cal() { return CAL ??= await (await fetch('items/figcal.json')).json(); }
export const K = palette();

// 第 which 个叫 label 的题（「变式训练1」全讲有四个）；真题后面的分问并进来
export async function question(label, which = 0) {
  const { blocks } = await src();
  let n = -1;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.type === 'q' && b.label === label && ++n === which) {
      const extra = [];
      for (let j = i + 1; j < blocks.length && blocks[j].type === 'kp' && label.startsWith('真题'); j++) extra.push(blocks[j].html);
      return { ...b, extra };
    }
  }
  throw new Error('找不到题：' + label + ' #' + which);
}
// 知识解构第 n 条（全讲顺序：知识点1 的 4 条，然后知识点2 的 4 条）
export async function kp(n) {
  const { blocks } = await src();
  return blocks.filter(b => b.type === 'kp' && b.page < 7)[n].html;
}
export async function sides() { return (await src()).sides; }
export const tex = (s, display = false) => window.katex.renderToString(s, { throwOnError: false, displayMode: display });
