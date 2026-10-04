// 从 edu_book_template 的 work.html 原样抽题抽图（只读那边；铁则 2：确定性抽取，不手抄）
// 用法：node tools/extract_items.mjs <work.html> <输出目录>
// 产物：<输出目录>/items.json + <输出目录>/img/*.png
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const [src, outDir] = process.argv.slice(2);
if (!src || !outDir) {
  console.error('用法：node tools/extract_items.mjs <work.html> <输出目录>');
  process.exit(2);
}

const html = readFileSync(src, 'utf8');
mkdirSync(join(outDir, 'img'), { recursive: true });

// 每道题以 <div class="q"> 开头；到下一道题、模块标题、边栏或页尾为止
const starts = [...html.matchAll(/<div class="q">/g)].map(m => m.index);
const items = [];
for (let n = 0; n < starts.length; n++) {
  let seg = html.slice(starts[n], starts[n + 1] ?? html.length);
  for (const stop of ['<div class="mod"', 'class="mcol', '<div class="hwhead', 'class="page ']) {
    const k = seg.indexOf(stop, 1);
    if (k > 0) seg = seg.slice(0, k);
  }
  const label = seg.match(/<span class="qlab[^"]*">(.*?)<\/span>/)?.[1]?.trim();
  const body = seg.match(/<div class="body-p">([\s\S]*?)<\/div>(?=<div|<figure|\s*$)/)?.[1];
  const opts = seg.match(/<div class="opts[^"]*">([\s\S]*?)<\/div>(?=<div|<figure|\s*$)/)?.[1] ?? null;
  const optsClass = seg.match(/<div class="(opts[^"]*)">/)?.[1] ?? null;
  if (!label || !body) {
    console.error(`第 ${n + 1} 个 q 块缺题号或题干，停止（红灯）`);
    process.exit(2);
  }
  // 段内每张图都抽；选项图（optfig 里，前面紧跟「A．」标签）记下属于哪个选项，
  // 同一个 figure 里并排的多张图记同一个 figure 序号
  const images = [];
  let fig = -1;
  for (const m of seg.matchAll(/(<figure[^>]*>)?\s*<img src="data:image\/png;base64,([A-Za-z0-9+/=]+)"/g)) {
    if (m[1]) fig++;
    const buf = Buffer.from(m[2], 'base64');
    const name = createHash('sha256').update(buf).digest('hex').slice(0, 12) + '.png';
    writeFileSync(join(outDir, 'img', name), buf);
    const before = seg.slice(Math.max(0, m.index - 80), m.index);
    const opt = before.match(/<span class="ol">([A-D])．<\/span>\s*<figure[^>]*>\s*$/)?.[1] ?? null;
    images.push({ file: `img/${name}`, figure: fig, option: opt, bookTag: m[1] ?? null });
  }
  items.push({ label, bodyHtml: body, optsHtml: opts, optsClass, images });
}

const meta = {
  source: src,
  sourceSha256: createHash('sha256').update(html).digest('hex'),
  extractedAt: new Date().toISOString(),
  count: items.length,
};
writeFileSync(join(outDir, 'items.json'), JSON.stringify({ meta, items }, null, 2));
console.log(`抽出 ${items.length} 道题：` + items.map(i => `${i.label}(${i.images.length}图)`).join(' '));
