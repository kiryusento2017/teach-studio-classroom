// 整节课自检：翻页笔一路代做到底，每步等它真的完成再按下一步，每步截图到 _tmp/run_all/。
// 用法：先开课件窗口（npm start 或点 teach-studio 图标，8765 服务要在跑），再 node tools/run_all_steps.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
mkdirSync('_tmp/run_all', { recursive: true });
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal'] });
const wait = ms => new Promise(r => setTimeout(r, ms));
const t = await b.newPage(); await t.setViewport({ width: 1920, height: 1080 });
const errs = []; t.on('pageerror', e => errs.push(e.message)); t.on('console', m => { if (m.type() === 'error' && !/40[34]/.test(m.text())) errs.push(m.text()); });
await t.goto('http://localhost:8765/lessons/demo_wave/index.html'); await wait(800);
const st = () => t.evaluate(() => `${window.__board.act + 1}-${window.__board.step + 1} ${window.__board.stepId ?? '完'}`);
let stuck = 0;
for (let i = 0; i < 60; i++) {
  const before = await st(); if (before.endsWith('完')) break;
  await t.keyboard.press('ArrowRight');
  let after = before; for (let k = 0; k < 40 && after === before; k++) { await wait(200); after = await st(); }
  await wait(900);
  if (after === before) { stuck++; console.log('卡住', before); }
  await t.screenshot({ path: `_tmp/run_all/f${String(i).padStart(2, '0')}.png` });
  console.log(i, before, '→', after, '板书条数', await t.evaluate(() => document.querySelectorAll('.bd-notes .bd-note-line').length));
}
console.log('卡住次数', stuck, '报错：', errs.length ? [...new Set(errs)].slice(0, 6).join(' | ') : '无');
await b.close();
