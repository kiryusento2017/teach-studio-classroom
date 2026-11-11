// 第 7 讲 · 机械振动 —— 逐幕截图 + 交互冒烟。
// 用法：先 `CLASSROOM_PORT=9179 node main/server.mjs`，再 `node tools/check_lec7.mjs [http://127.0.0.1:9179] [宽x高]`
// 截图落 classroom/_tmp/lec7_shots/，可随手删、可重跑。
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = process.argv[2] || 'http://127.0.0.1:9179';
const [vw, vh] = (process.argv[3] || '1920x1080').split('x').map(Number);
const out = path.join(root, '_tmp', 'lec7_shots', `${vw}x${vh}`); mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: vw, height: vh, deviceScaleFactor: 1 });
const errors = [], warns = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); if (m.type() === 'warning') warns.push(m.text()); });
page.on('requestfailed', r => errors.push('请求失败 ' + r.url()));
const url = `${base}/lessons/phys_g2jc_lec7/index.html`;
await page.goto(url, { waitUntil: 'networkidle0' });
await page.waitForFunction('window.ready === true');
const n = await page.evaluate('window.__lec7.SCENES.length');
await page.evaluate(() => { window.__go = i => window.__lec7.go(i); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const shot = name => page.screenshot({ path: path.join(out, name + '.png') });
const pt = (x, y) => page.evaluate(([x, y]) => { const s = Math.min(innerWidth / 1920, innerHeight / 1080); return [(innerWidth - 1920 * s) / 2 + x * s, (innerHeight - 1080 * s) / 2 + y * s]; }, [x, y]);

for (let i = 0; i < n; i++) {
  await page.evaluate(i => window.__go(i), i);
  await wait(1500);
  const info = await page.evaluate(() => ({ id: window.__lec7.SCENES[window.__lec7.cur].id || window.__lec7.SCENES[window.__lec7.cur].label,
    overflow: [...document.querySelectorAll('[data-overflow]')].filter(e => getComputedStyle(e).display !== 'none' && (e.classList.contains('bd-notes') ? window.__lec7.SCENES[window.__lec7.cur].kind === 'stage' : e.classList.contains('on'))).map(e => e.className)
      .filter(Boolean) }));
  const notes = await page.evaluate(() => { const sc = window.__lec7.SCENES[window.__lec7.cur]; const el = [...document.querySelectorAll('.bd-notes')].find(e => e.parentElement.classList.contains('bd-stage')); return { want: sc.kind === 'stage' ? sc.knowledge.length : 0, got: el ? el.children.length : -1, shown: el ? getComputedStyle(el).display !== 'none' : false }; });
  if (notes.got !== notes.want || (notes.want > 0 && !notes.shown)) errors.push(`第 ${i} 幕板书应有 ${notes.want} 条，实际 ${notes.got}${notes.shown ? '' : '（未显示）'}`);
  if (info.overflow.length) warns.push(`第 ${i} 幕（${info.id}）放不下：${info.overflow}`);
  await shot(String(i).padStart(2, '0') + '_' + info.id.replace(/\s/g, ''));
}

// 镜 2：拖动松手 + 开关全开 + 点开两格
await page.evaluate(() => window.__go(2)); await wait(1500);
const ball = await page.evaluate(() => { const W = window.__lec7.W, o = W.osc; return [o.px + o.leq, o.py]; });
let [x0, y0] = await pt(...ball);
await page.mouse.move(x0, y0); await page.mouse.down();
for (let k = 1; k <= 10; k++) { const [x, y] = await pt(ball[0] + 22 * k, ball[1]); await page.mouse.move(x, y); await wait(20); }
await shot('s2_dragging');
await page.mouse.up(); await wait(300);
for (const k of ['x', 'v', 'f', 'a']) await page.click(`#l7-toggles button[data-k=${k}]`);
const cells = await page.$$('#l7-table td.cell'); await cells[0].click(); await cells[6].click();
await wait(700); await shot('s2_released_arrows');

const s2 = await page.evaluate(() => { const W = window.__lec7.W; return { A: W.A, running: W.running }; });
if (Math.abs(s2.A - 220) > 5 || !s2.running) errors.push('镜 2 松手后振幅应为 220px 且在振动：' + JSON.stringify(s2));
// 倒带只在本幕内：撤回最后点开的格子；再倒带到本幕开头后不会跨幕
await page.keyboard.press('PageUp'); await wait(200);
const undo1 = await page.evaluate(() => [...document.querySelectorAll('#l7-table td.cell')].map(t => t.classList.contains('open')).filter(Boolean).length);
if (undo1 !== 1) errors.push('倒带一步后应剩 1 格打开，实际 ' + undo1);
for (let k = 0; k < 12; k++) { await page.keyboard.press('PageUp'); await wait(60); }
const st = await page.evaluate(() => ({ cur: window.__lec7.cur, arrows: Object.values(window.__lec7.W.arrows).some(Boolean) }));
if (st.cur !== 2 || st.arrows) errors.push('倒带到底应停在本幕且开关全关：' + JSON.stringify(st));

// 镜 3：进来停在原长不动，按「从原长释放」才振
await page.evaluate(() => window.__go(window.__lec7.SCENES.findIndex(s => s.id === 's3'))); await wait(1800);
if (await page.evaluate('window.__lec7.W.running')) errors.push('镜 3 进来应停在原长不动');
await page.click('#l7-release button'); await wait(1500);
const s3 = await page.evaluate(() => ({ running: window.__lec7.W.running, A: window.__lec7.W.A }));
if (!s3.running || Math.abs(s3.A - 120) > 1) errors.push('镜 3 按释放后应以振幅 120 振动：' + JSON.stringify(s3));
await shot('s3_released');

// 镜 4：拍照 → 曲线 → 圆 → 角度按钮
await page.evaluate(() => window.__go(window.__lec7.SCENES.findIndex(s => s.id === 's4'))); await wait(1500);
await page.evaluate(() => { const g = window.__lec7.W.graph; g.mode = 'off'; g.circleTgt = 0; g.circle = 0; window.__go(window.__lec7.cur); }); await wait(500);
await page.click('#l7-shutter button'); await wait(3000); await shot('s4_shots');
await wait(6000); await shot('s4_strip');
if ((await page.evaluate('window.__lec7.W.graph.mode')) !== 'strip') errors.push('镜 4 拍完应停在照片排开状态');
await wait(1200); await page.click('#l7-single button'); await wait(2000); await shot('s4_live_circle');
await page.click('#l7-ctrl button[data-k=ang]'); await wait(300);
await page.click('#l7-angles button[data-key=pi6]'); await wait(400); await shot('s4_pi6');
const s4 = await page.evaluate(() => { const W = window.__lec7.W; return { theta: W.theta, running: W.running, mode: W.graph.mode }; });
if (Math.abs(s4.theta - Math.PI / 6) > 1e-6 || s4.running || s4.mode !== 'live') errors.push('镜 4 角度按钮异常：' + JSON.stringify(s4));
await page.click('#l7-ctrl button[data-k=play]'); await wait(300);
if (!(await page.evaluate('window.__lec7.W.running'))) errors.push('镜 4 播放按钮无效');
await page.click('#l7-ctrl button[data-phi=pi2]'); await wait(500); await shot('s4_phi_pi2');
const phi = await page.evaluate('window.__lec7.W.phi');
if (Math.abs(phi - Math.PI / 2) > 1e-9) errors.push('镜 4 初相按钮无效：' + phi);
await page.click('#l7-ctrl button[data-k=play]'); await wait(200);
if (await page.evaluate('window.__lec7.W.running')) errors.push('镜 4 暂停按钮无效');

// 镜 7：滑块
await page.evaluate(() => window.__go(window.__lec7.SCENES.findIndex(s => s.id === 's7'))); await wait(1500);
await page.evaluate(() => { const i = document.querySelector('#l7-sliders input[data-k=m]'); i.value = 4; i.dispatchEvent(new Event('input', { bubbles: true })); });
await wait(800); await shot('s7_m4');
const T = await page.evaluate(() => window.__lec7.W.T);
if (Math.abs(T - 2 * Math.PI * Math.sqrt(4 / 25)) > 1e-6) errors.push('镜 7 周期不对：' + T);

// 翻页键走一遍
await page.evaluate(() => window.__go(0));
for (let i = 0; i < n - 1; i++) { await page.click(i % 2 ? '.bd-next-act' : '.bd-next-act'); await wait(60); }
const endBtn = await page.evaluate('window.__lec7.cur');
await page.evaluate(() => window.__go(0));
for (let i = 0; i < n - 1; i++) { await page.keyboard.press('PageDown'); await wait(60); }
const end = await page.evaluate('window.__lec7.cur');
for (let i = 0; i < n - 1; i++) { await page.click('.bd-prev-act'); await wait(60); }
const back = await page.evaluate('window.__lec7.cur');
if (end !== n - 1 || back !== 0 || endBtn !== n - 1) errors.push(`换幕：下一幕按钮到 ${endBtn}，翻页笔到底 ${end}，上一幕按钮回到 ${back}`);

await browser.close();
console.log(`幕数 ${n}；截图 → ${out}`);
console.log('警告：', warns.length ? warns : '无');
console.log('错误：', errors.length ? errors : '无');
process.exit(errors.length ? 2 : 0);
