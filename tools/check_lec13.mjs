// 第 13 讲（14 幕新版：叠加/死活结/题型03 → 稳定干涉条件/2D干涉神图/题型04-05 → 惠更斯/反射折射/衍射/多普勒/总表）全自动验收脚本
// 用法（在 classroom 目录）：
//   CLASSROOM_PORT=9183 node main/server.mjs &
//   node tools/check_lec13.mjs http://127.0.0.1:9183
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const base = process.argv[2] || 'http://127.0.0.1:9183';
const out = '/Users/finiverse/Antigravity_workspace/_scratch/lec13_shots';
mkdirSync(out, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  userDataDir: '/Users/finiverse/Antigravity_workspace/_scratch/chrome_prof',
  headless: true,
  args: ['--use-angle=metal', '--autoplay-policy=no-user-gesture-required', '--no-sandbox'],
});

const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];

// 1. 首页希沃多分辨率适配验证
for (const [vw, vh, tag] of [[1280, 720, 'home_1280x720'], [1920, 1080, 'home_1920x1080'], [1097, 617, 'home_1097x617']]) {
  const page = await browser.newPage();
  await page.setViewport({ width: vw, height: vh, deviceScaleFactor: 1 });
  page.on('pageerror', e => errors.push(`[${tag}] pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/40[34]/.test(m.text())) errors.push(`[${tag}] console: ${m.text()}`); });
  await page.goto(`${base}/player/index.html`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => { localStorage.setItem('classroom.last', 'phys_g2jc_lec13'); });
  await page.reload({ waitUntil: 'networkidle0' });
  await wait(300);
  const metrics = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.hm-card')];
    return {
      cardsCount: cards.length,
      scrollH: document.documentElement.scrollHeight,
      innerH: window.innerHeight,
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      rowTops: cards.map(c => Math.round(c.getBoundingClientRect().top)),
      cardHeights: cards.map(c => Math.round(c.getBoundingClientRect().height)),
    };
  });
  console.log(tag, JSON.stringify(metrics));
  if (vw >= 1280 && metrics.scrollH > metrics.innerH + 2) {
    errors.push(`[${tag}] 纵向溢出：scrollH=${metrics.scrollH} > innerH=${metrics.innerH}`);
  }
  if (metrics.scrollW > metrics.innerW + 2) {
    errors.push(`[${tag}] 横向溢出：scrollW=${metrics.scrollW} > innerW=${metrics.innerW}`);
  }
  await page.screenshot({ path: path.join(out, `${tag}.png`) });
  await page.close();
}

// 2. 第 13 讲全部 14 幕交互、初始全空白板书验证、手画引入与 19 题逐幕检查
const PROGRESSIVE_ACTS = new Set([0, 1, 3, 4]);
const STATIC_NOTE_ACTS = { 6: 4, 7: 7, 9: 7, 11: 7 };
const FINAL_NOTE_COUNTS = { 0: 7, 1: 5, 3: 4, 4: 6, ...STATIC_NOTE_ACTS };
const PROBLEM_ACTS = new Set([2, 5, 8, 10, 12]);

for (const [vw, vh] of [[1920, 1080], [1280, 720]]) {
  const page = await browser.newPage();
  await page.setViewport({ width: vw, height: vh, deviceScaleFactor: 1 });
  page.on('pageerror', e => errors.push(`[lec13 ${vw}x${vh}] pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/40[34]/.test(m.text())) errors.push(`[lec13 ${vw}x${vh}] console: ${m.text()}`); });
  page.on('requestfailed', r => errors.push(`[lec13 ${vw}x${vh}] reqfailed: ${r.url()}`));

  await page.goto(`${base}/lessons/phys_g2jc_lec13/index.html`, { waitUntil: 'networkidle0' });
  await wait(700);

  const actCount = await page.evaluate(() => document.querySelectorAll('.bd-menu button').length);
  console.log(`lec13 ${vw}x${vh} acts:`, actCount);
  if (actCount !== 14) errors.push(`acts 应为 14 幕，实际 ${actCount}`);

  const pt = (x, y) => page.evaluate(([x, y]) => {
    const s = Math.min(innerWidth / 1920, innerHeight / 1080);
    return [(innerWidth - 1920 * s) / 2 + x * s, (innerHeight - 1080 * s) / 2 + y * s];
  }, [x, y]);

  for (let a = 0; a < actCount; a++) {
    await page.evaluate(i => window.__board.goAct(i), a);
    await wait(450);

    // 进幕初始检查
    if (vw === 1920) {
      const initInfo = await page.evaluate(() => {
        const el = document.querySelector('.bd-notes');
        const lines = el ? [...el.querySelectorAll('.bd-note-line')] : [];
        const hiddenSpans = lines.flatMap(l => [...l.querySelectorAll('span')]).filter(sp => getComputedStyle(sp).visibility === 'hidden').length;
        const texNodes = [...document.querySelectorAll('.bd-tex')].filter(t => getComputedStyle(t).opacity !== '0').length;
        return {
          count: lines.length,
          hiddenSpans,
          notesVis: el ? getComputedStyle(el).visibility : 'none',
          notesOp: el ? parseFloat(getComputedStyle(el).opacity) : 0,
          texNodes,
          fontSize: el ? parseFloat(getComputedStyle(el).fontSize) : 0,
          height: el ? el.offsetHeight : 0,
        };
      });
      if (PROGRESSIVE_ACTS.has(a)) {
        console.log(`act_${a + 1} blank_init:`, JSON.stringify(initInfo));
        if (initInfo.count !== 0 || initInfo.notesOp > 0.05 || initInfo.texNodes > 0) {
          errors.push(`第 ${a + 1} 幕进幕未保持空白: ${JSON.stringify(initInfo)}`);
        }
        await page.screenshot({ path: path.join(out, `act_${String(a + 1).padStart(2, '0')}_init.png`) });
      } else if (STATIC_NOTE_ACTS[a]) {
        console.log(`act_${a + 1} init_notes:`, JSON.stringify(initInfo));
        if (initInfo.count !== STATIC_NOTE_ACTS[a] || initInfo.hiddenSpans > 0 || initInfo.fontSize < 15 || initInfo.height > 820) {
          errors.push(`第 ${a + 1} 幕进幕未直接全显板书: 期望 ${STATIC_NOTE_ACTS[a]} 条, 实际 ${JSON.stringify(initInfo)}`);
        }
      }
    }

    // 推进当前幕所有交互与写板书步骤
    for (let guard = 0; guard < 18; guard++) {
      const sid = await page.evaluate(() => window.__board.stepId);
      if (!sid) break;
      await page.keyboard.press('ArrowRight');
      for (let w = 0; w < 22; w++) {
        await wait(90);
        const curSid = await page.evaluate(() => window.__board.stepId);
        if (curSid !== sid) break;
      }
      if (vw === 1920 && a === 0 && sid === 's1_rope') {
        await wait(500);
        await page.screenshot({ path: path.join(out, 'act_01_wave1.png') });
        const [wx, wy] = await pt(338, 941);
        const [sx, sy] = await pt(955, 941);
        await page.mouse.click(wx, wy);
        await wait(1450);
        await page.mouse.click(sx, sy);
        await wait(180);
        await page.screenshot({ path: path.join(out, 'act_01_slice.png') });
        await page.mouse.click(sx, sy);
        await wait(120);
      }
      if (vw === 1920 && a === 1 && sid === 'b_rope') {
        await wait(500);
        const [vx, vy] = await pt(553, 941);
        const [ix, iy] = await pt(1005, 941);
        const [ax, ay] = await pt(214, 941);
        await page.mouse.click(vx, vy);
        await wait(80);
        await page.mouse.click(vx, vy);
        await wait(80);
        await page.mouse.click(ix, iy);
        await wait(80);
        await page.mouse.click(ax, ay);
        await wait(1150);
        await page.screenshot({ path: path.join(out, 'act_02_mirror.png') });
      }
      if (vw === 1920 && a === 3 && sid === 'ic_draw') {
        await wait(500);
        await page.screenshot({ path: path.join(out, 'act_04_cond_sep.png') });
        const [px, py] = await pt(212, 941);
        const [ex, ey] = await pt(487, 941);
        await page.mouse.click(px, py);
        await wait(100);
        await page.mouse.click(ex, ey);
        await wait(2400);
        await page.screenshot({ path: path.join(out, 'act_04_cond_env.png') });
      }
      if (vw === 1920 && a === 4 && sid === 'ip_drop') {
        await wait(2200);
        await page.screenshot({ path: path.join(out, 'act_05_pat_raw.png') });
        const [lx, ly] = await pt(336, 941);
        await page.mouse.click(lx, ly);
        await wait(250);
        await page.screenshot({ path: path.join(out, 'act_05_pat_lines.png') });
        const [prx, pry] = await pt(462, 941);
        const [qx, qy] = await pt(847, 941);
        await page.mouse.click(prx, pry);
        await wait(180);
        await page.mouse.click(qx, qy);
        await wait(200);
        await page.screenshot({ path: path.join(out, 'act_05_pat_probe.png') });
      }
    }

    // 等待逐字手写动画写完
    for (let w = 0; w < 30; w++) {
      await wait(150);
      const hidden = await page.evaluate(() => {
        const el = document.querySelector('.bd-notes');
        if (!el) return 0;
        return [...el.querySelectorAll('.bd-note-line span')].filter(sp => getComputedStyle(sp).visibility === 'hidden').length;
      });
      if (hidden === 0) break;
    }
    await wait(250);

    // 最终板书校验
    if (vw === 1920 && FINAL_NOTE_COUNTS[a]) {
      const finalInfo = await page.evaluate(() => {
        const el = document.querySelector('.bd-notes');
        const lines = el ? [...el.querySelectorAll('.bd-note-line')] : [];
        const hiddenSpans = lines.flatMap(l => [...l.querySelectorAll('span')]).filter(sp => getComputedStyle(sp).visibility === 'hidden').length;
        return {
          count: lines.length,
          hiddenSpans,
          fontSize: el ? parseFloat(getComputedStyle(el).fontSize) : 0,
          height: el ? el.offsetHeight : 0,
        };
      });
      console.log(`act_${a + 1} final_notes:`, JSON.stringify(finalInfo));
      if (finalInfo.count !== FINAL_NOTE_COUNTS[a] || finalInfo.hiddenSpans > 0 || finalInfo.fontSize < 15 || finalInfo.height > 820) {
        errors.push(`第 ${a + 1} 幕最终板书异常: 期望 ${FINAL_NOTE_COUNTS[a]} 条, 实际 ${JSON.stringify(finalInfo)}`);
      }
    }

    if (vw === 1920) {
      await page.screenshot({ path: path.join(out, `act_${String(a + 1).padStart(2, '0')}.png`) });
      if (a === 1) {
        const [ex, ey] = await pt(370, 941);
        await page.mouse.click(ex, ey);
        await wait(1350);
        await page.screenshot({ path: path.join(out, 'act_02_exam.png') });
      }
    } else if ([0, 1, 2, 3, 4, 13].includes(a)) {
      await page.screenshot({ path: path.join(out, `1280_act_${String(a + 1).padStart(2, '0')}.png`) });
    }

    // 第 14 幕速查总表校验
    if (a === 13 && vw === 1920) {
      const sumCheck = await page.evaluate(() => {
        const wrap = document.querySelector('.lec13-sum-wrap');
        if (!wrap) return { missing: true };
        return {
          rows: wrap.querySelectorAll('tbody tr').length,
          tips: wrap.querySelectorAll('.lec13-sum-tip').length,
          overflowH: wrap.scrollHeight > wrap.clientHeight + 4,
          overflowW: wrap.scrollWidth > wrap.clientWidth + 4,
        };
      });
      console.log('summary_check:', JSON.stringify(sumCheck));
      if (sumCheck.missing || sumCheck.rows !== 5 || sumCheck.tips !== 3 || sumCheck.overflowH || sumCheck.overflowW) {
        errors.push(`第 14 幕速查总表异常: ${JSON.stringify(sumCheck)}`);
      }
    }

    // 题型幕检查全部题图加载、展开答案不裁切、讲义顺序与「强」标数量
    if (PROBLEM_ACTS.has(a) && vw === 1920) {
      const tabKeys = await page.evaluate(() => [...document.querySelectorAll('.lec13-layer.on .lec13-tab')].map(b => ({ k: b.dataset.k, qh: !!b.querySelector('.lec13-qh') })));
      if (a === 2) {
        const order = tabKeys.map(t => t.k).join(',');
        if (order !== 'li3,l3_1,l3_2') errors.push(`题型03顺序异常: 期望 li3,l3_1,l3_2, 实际 ${order}`);
      }
      for (const tk of tabKeys) {
        const expectQh = !['l2_3', 'l2_4', 'l3_2', 'l4_2'].includes(tk.k);
        if (tk.qh !== expectQh) errors.push(`题目 ${tk.k} 强化标注异常: 期望 ${expectQh}, 实际 ${tk.qh}`);
      }
      for (let ti = 0; ti < tabKeys.length; ti++) {
        const btns = await page.$$('.lec13-layer.on .lec13-tab');
        await btns[ti].click();
        await wait(250);
        await page.click('.lec13-layer.on .lec13-ans-btn');
        await wait(200);
        const qCheck = await page.evaluate(() => {
          const onLayer = document.querySelector('.lec13-layer.on');
          const card = onLayer.querySelector('.lec13-card');
          const imgs = [...card.querySelectorAll('img')];
          const brokenImgs = imgs.filter(im => !im.complete || im.naturalWidth === 0).length;
          const tab = onLayer.querySelector('.lec13-tab.sel')?.textContent || '';
          const txt = card.textContent || '';
          return {
            tab,
            brokenImgs,
            overflow: card.scrollHeight > card.clientHeight + 4,
            hasRawSyntax: txt.includes('*~'),
          };
        });
        if (qCheck.brokenImgs > 0) errors.push(`题目 ${qCheck.tab} 图片未加载`);
        if (qCheck.overflow) errors.push(`题目 ${qCheck.tab} 展开答案后纵向溢出`);
        if (qCheck.hasRawSyntax) errors.push(`题目 ${qCheck.tab} 含未转义 *~ 标记`);
        if (a === 2 && ti === 0) await page.screenshot({ path: path.join(out, 'act_03_li3.png') });
        if (a === 2 && ti === 1) await page.screenshot({ path: path.join(out, 'act_03_l3_1_sim.png') });
      }
    }

    // 第 5 幕（2D 经典干涉神图）测拖动探针
    if (a === 4 && vw === 1920) {
      const [px0, py0] = await pt(755, 280);
      const [px1, py1] = await pt(860, 320);
      await page.mouse.move(px0, py0); await page.mouse.down();
      await page.mouse.move(px1, py1, { steps: 6 }); await page.mouse.up();
      await wait(350);
    }
  }
  await page.close();
}

await browser.close();
console.log('TOTAL_ERRORS:', errors.length);
if (errors.length) {
  for (const e of errors) console.error('ERR:', e);
  process.exit(1);
}
