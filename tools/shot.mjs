// 课件页截图（开发验证用，取代 shot.sh）：真显卡渲染，收集页面报错，等页面发出 window.ready 再截。
// 用法：node tools/shot.mjs <页面相对 classroom 的路径> <输出目录> <查询串...>
//   例：node tools/shot.mjs lessons/x/index.html _tmp/shots/x "step=2&t=1.5" "t=10"
// 页面若不设 window.ready，就在加载后再等 3 秒截。要求 npm run serve 或 npm start 已在跑。
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
const [page, out, ...qs] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--use-angle=metal', '--enable-gpu-rasterization', '--window-size=1920,1080',
    '--autoplay-policy=no-user-gesture-required'],
});
for (const q of qs) {
  const tab = await browser.newPage();
  await tab.setViewport({ width: 1920, height: 1080 });
  const errs = [];
  tab.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(`[${m.type()}] ${m.text()}`); });
  tab.on('pageerror', e => errs.push('[pageerror] ' + e.message));
  const t0 = Date.now();
  await tab.goto(`http://localhost:8765/${page}?${q}`, { waitUntil: 'load', timeout: 60000 });
  const ready = await tab.waitForFunction('window.ready === true', { timeout: 20000 }).then(() => true, () => false);
  if (!ready) await new Promise(r => setTimeout(r, 3000));
  const file = `${out}/${q.replace(/[&=]/g, '_')}.png`;
  await tab.screenshot({ path: file });
  console.log(`${file}  ${Date.now() - t0} ms${ready ? '' : '（未收到 ready）'}`);
  for (const e of errs.slice(0, 8)) console.log('   ' + e);
  await tab.close();
}
await browser.close();
