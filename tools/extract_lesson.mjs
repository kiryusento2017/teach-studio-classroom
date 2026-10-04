// 整讲原样抽取（高二天锡体例：模块 / 知识点 / 知识解构 / 考向破译 / 题 / 真题溯源 + 边栏）
// 只读 edu_book_template；铁则 2：确定性抽取，不手抄、不改字。
// 用法：node tools/extract_lesson.mjs <work.html> <输出目录>
// 产物：<输出目录>/lesson_src.json（按阅读顺序的块序列 + 每页边栏）、<输出目录>/img/*.png
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const [src, outDir] = process.argv.slice(2);
if (!src || !outDir) { console.error('用法：node tools/extract_lesson.mjs <work.html> <输出目录>'); process.exit(2); }
const html = readFileSync(src, 'utf8');
mkdirSync(join(outDir, 'img'), { recursive: true });
const strip = h => h.replace(/<!--[\s\S]*?-->/g, '');
const text = h => strip(h).replace(/<span class="katex-mathml">[\s\S]*?<\/math><\/span>/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

// 页：每个 .page 里有 maincol（正文）和 mcol（边栏）
const pageStarts = [...html.matchAll(/<div class="page[ "]/g)].map(m => m.index);
const blocks = [], sides = [];
const saveImg = b64 => {
  const buf = Buffer.from(b64, 'base64');
  const name = createHash('sha256').update(buf).digest('hex').slice(0, 12) + '.png';
  writeFileSync(join(outDir, 'img', name), buf);
  return `img/${name}`;
};

pageStarts.forEach((p0, pi) => {
  const page = html.slice(p0, pageStarts[pi + 1] ?? html.length);
  const mcolAt = page.indexOf('<div class="mcol');
  const main = mcolAt > 0 ? page.slice(0, mcolAt) : page, side = mcolAt > 0 ? page.slice(mcolAt) : '';

  // 正文：按出现顺序扫各类标记
  const toks = [...main.matchAll(/<div class="(mod|stage|q|hw|opener)"|<p class="body-p kp">/g)];
  toks.forEach((m, k) => {
    const seg = main.slice(m.index, toks[k + 1]?.index ?? main.length);
    const kind = m[1] ?? 'kp';
    if (kind === 'mod') blocks.push({ type: 'mod', page: pi, title: text(seg.match(/<span class="t">([\s\S]*?)<\/span>/)?.[1] ?? '') });
    else if (kind === 'stage') blocks.push({ type: 'stage', page: pi, text: text(seg.match(/<div class="stage">([\s\S]*?)<\/div>/)[1]) });
    else if (kind === 'hw') blocks.push({ type: 'hw', page: pi, text: text(seg.match(/<span class="lab">([\s\S]*?)<\/span>/)?.[1] ?? ''),
      images: [...seg.matchAll(/<img[^>]*?src="data:image\/png;base64,([A-Za-z0-9+/=]+)"/g)].map(im => saveImg(im[1])) });
    else if (kind === 'opener') blocks.push({ type: 'opener', page: pi, title: text(seg.match(/<div class="ttl">([\s\S]*?)<\/div>/)?.[1] ?? ''),
      sub: text(seg.match(/<div class="sub">([\s\S]*?)<\/div>/)?.[1] ?? '') });
    else if (kind === 'kp') blocks.push({ type: 'kp', page: pi, html: strip(seg.match(/<p class="body-p kp">([\s\S]*?)<\/p>/)[1]) });
    else if (kind === 'q') {
      const label = text(seg.match(/<span class="qlab[^"]*">([\s\S]*?)<\/span>/)?.[1] ?? '');
      const body = [...seg.matchAll(/<p class="body-p">([\s\S]*?)<\/p>/g)].map(x => strip(x[1]));
      const opts = seg.match(/<div class="(opts[^"]*)">([\s\S]*?)<\/div>(?=\s*<\/div>|\s*<div|\s*<figure|\s*$)/);
      const images = []; let fig = -1;
      for (const im of seg.matchAll(/(<figure[^>]*>)?\s*<img[^>]*?src="data:image\/png;base64,([A-Za-z0-9+/=]+)"/g)) {
        if (im[1]) fig++;
        const before = seg.slice(Math.max(0, im.index - 80), im.index);
        images.push({ file: saveImg(im[2]), figure: fig, option: before.match(/<span class="ol">([A-D])．<\/span>\s*<figure[^>]*>\s*$/)?.[1] ?? null });
      }
      if (!label || !body.length) { console.error(`第 ${pi + 1} 页有一道题缺题号或题干（红灯）`); process.exit(2); }
      blocks.push({ type: 'q', page: pi, label, bodyHtml: body.join('<br>'), optsHtml: opts ? strip(opts[2]) : null, optsClass: opts?.[1] ?? null, images });
    }
  });

  // 边栏
  const s = { page: pi, cards: [] };
  for (const c of side.matchAll(/<div class="mcard"><div class="kind">([\s\S]*?)<\/div>([\s\S]*?)<\/div><\/div>/g))
    s.cards.push({ kind: text(c[1]), html: strip(c[2]) });
  const ci = side.indexOf('<div class="mconc">');
  const conc = ci < 0 ? null : [null, side.slice(ci, side.indexOf('<div class="m', ci + 10) > 0 ? side.indexOf('<div class="m', ci + 10) : undefined)];
  if (conc) s.concepts = [...conc[1].matchAll(/<div class="crow"><b>([\s\S]*?)<\/b>([\s\S]*?)<\/div>/g)].map(r => ({ key: text(r[1]), html: strip(r[2]) }));
  const fact = side.match(/物理冷知识<\/div><div class="ttl">([\s\S]*?)<\/div><div class="ln">([\s\S]*?)<\/div>/);
  if (fact) s.fact = { title: text(fact[1]), text: text(fact[2]) };
  const chk = side.match(/<div class="mcheck">([\s\S]*?)(?=<div class="m(?!check)|$)/);
  if (chk) s.checks = [...chk[1].matchAll(/<span class="box"><\/span><span>([\s\S]*?)<\/span>/g)].map(r => strip(r[1]));
  sides.push(s);
});

const meta = { source: src, sourceSha256: createHash('sha256').update(html).digest('hex'), extractedAt: new Date().toISOString(),
  pages: pageStarts.length, questions: blocks.filter(b => b.type === 'q').length };
writeFileSync(join(outDir, 'lesson_src.json'), JSON.stringify({ meta, blocks, sides }, null, 2));
console.log(`页 ${meta.pages}，题 ${meta.questions}：` + blocks.map(b => b.type === 'q' ? `${b.label}(${b.images.length}图)` : b.type === 'kp' ? 'kp' : `[${b.type}:${(b.title || b.text || '').slice(0, 14)}]`).join(' '));
