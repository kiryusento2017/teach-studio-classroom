// 整讲体检（开发验证用）：用法 node tools/check_lesson.mjs lessons/<讲>（需服务在跑）。
// ①每页每步冻结帧加载，收集报错；②真实播放模式从头按「下一步」走到底，收集报错、记录每次翻页后的页码
import puppeteer from 'puppeteer-core';
const dir = process.argv[2] ?? 'lessons/phys_g2tx_lec5';
const { lesson } = await import(new URL('../' + dir + '/lesson.js', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--use-angle=metal', '--window-size=1920,1080', '--autoplay-policy=no-user-gesture-required'] });
const base = `http://localhost:8765/${dir}/index.html`;
let bad = 0;
const tab = await browser.newPage(); await tab.setViewport({ width: 1920, height: 1080 });
const errs = []; tab.on('pageerror', e => errs.push(e.message)); tab.on('console', m => { if (m.type() === 'error' && !m.text().includes('403')) errs.push(m.text()); });
for (const p of lesson.pages) for (let j = 0; j < (p.subs ?? 1); j++) for (const t of [0.5, 4]) {
  errs.length = 0;
  await tab.goto(`${base}?page=${p.id}&sub=${j}&t=${t}`, { waitUntil: 'load' });
  await tab.waitForFunction('window.ready === true', { timeout: 15000 }).catch(() => errs.push('未收到 ready'));
  if (errs.length) { bad++; console.log(`✗ ${p.id} sub=${j} t=${t}: ${errs.join(' | ')}`); }
}
console.log('冻结帧检查完毕，出错', bad);
// 真实播放：按右键走完全讲
errs.length = 0;
await tab.goto(base, { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 1500));
let n = 0, last = '';
for (let i = 0; i < 160; i++) {
  await tab.keyboard.press('ArrowRight'); await new Promise(r => setTimeout(r, 350));
  const pg = await tab.evaluate(() => location.search); if (pg !== last) { n++; last = pg; }
  const lp = lesson.pages.at(-1); if (pg.includes(`page=${lp.id}&sub=${(lp.subs ?? 1) - 1}`)) break;
}
console.log('播放模式翻到：', last, '；翻页次数', n, '；报错', errs.length ? errs.slice(0, 5).join(' | ') : '无');
// 翻回去
for (let i = 0; i < 6; i++) { await tab.keyboard.press('ArrowLeft'); await new Promise(r => setTimeout(r, 300)); }
console.log('后退 6 次后：', await tab.evaluate(() => location.search), '；报错', errs.length);
await browser.close();
