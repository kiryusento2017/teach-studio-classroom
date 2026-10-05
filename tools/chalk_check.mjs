// 粉笔与板擦自检：开粉笔写两笔 → 倒带后字还在 → 板擦擦过其中一笔 → 课件内容不动 → 长按板擦清空。
// 用法：先开课件窗口（8765 服务要在跑），再 node tools/chalk_check.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
mkdirSync('_tmp/chalk', { recursive: true });
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal'] });
const wait = ms => new Promise(r => setTimeout(r, ms));
const t = await b.newPage(); await t.setViewport({ width: 1920, height: 1080 });
const errs = []; t.on('pageerror', e => errs.push(e.message));
await t.goto('http://localhost:8765/lessons/demo_wave/index.html'); await wait(800);
const info = () => t.evaluate(() => ({ 笔画: window.__board.chalk.length, 点数: window.__board.chalk.reduce((s, c) => s + c.pts.length, 0), 粉笔开: window.__board.chalkOn, 步: window.__board.stepId }));
const box = async sel => { const r = await (await t.$(sel)).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
const drag = async (pts) => { await t.mouse.move(...pts[0]); await t.mouse.down(); for (const p of pts.slice(1)) await t.mouse.move(...p, { steps: 6 }); await t.mouse.up(); await wait(200); };
// 先让课件走一步（画出绳子），看粉笔会不会干扰课件
await t.keyboard.press('ArrowRight'); await wait(2000);
const step0 = (await info()).步;
// 开粉笔，换深红，写两笔
await t.mouse.click(...await box('.bd-dock .bd-btn:nth-child(1)')); await wait(300);
await t.mouse.click(...await box('.bd-colors button:nth-child(2)')); await wait(200);
await drag([[400, 300], [600, 320], [800, 300]]);
await drag([[400, 800], [600, 820], [800, 800]]);
console.log('写两笔后', await info(), '课件这一步没被粉笔推进：', (await info()).步 === step0);
await t.screenshot({ path: '_tmp/chalk/1_写字.png' });
// 倒带：字还在
await t.keyboard.press('ArrowLeft'); await wait(1500);
console.log('倒带后', await info());
// 板擦擦上面那一笔的中段
await t.mouse.click(...await box('.bd-dock .bd-btn:nth-child(3)')); await wait(200);
await drag([[600, 260], [600, 360]]);
console.log('擦过上面一笔中段后', await info());
await t.screenshot({ path: '_tmp/chalk/2_擦一段.png' });
// 长按板擦：清空
const [ex, ey] = await box('.bd-dock .bd-btn:nth-child(3)');
await t.mouse.move(ex, ey); await t.mouse.down(); await wait(1100); await t.mouse.up(); await wait(300);
console.log('长按板擦后', await info());
// 关粉笔后，单指又能操作课件
await t.mouse.click(...await box('.bd-dock .bd-btn:nth-child(1)')); await wait(200);
console.log('关粉笔后', await info());
console.log('报错', errs.length ? errs : '无');
await b.close();
