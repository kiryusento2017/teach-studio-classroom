// 本讲样段浏览器验收与旧波课件回归。先运行课堂服务，再运行：
// node tools/check_lec19.mjs http://127.0.0.1:9179
// 截图/浏览器资料仅写本项目 _tmp/lec19_sample，结论打印到终端。
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.join(root,'_tmp','lec19_sample');mkdirSync(out,{recursive:true});
const base=process.argv[2]||'http://127.0.0.1:9179';
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,userDataDir:path.join(out,'browser_profile'),env:{...process.env,TMPDIR:out},args:['--use-angle=metal','--enable-gpu-rasterization']});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const report={};
try{
 const t=await browser.newPage();const errors=[],requests=[];
 t.on('pageerror',e=>errors.push(e.message));t.on('requestfailed',r=>errors.push(r.url()+': '+r.failure()?.errorText));
 t.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.status()+' '+r.url());});
 t.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))requests.push(r.url());});
 await t.setViewport({width:1920,height:1080});
 await t.goto(base+'/lessons/phys_g2tx_lec19/index.html',{waitUntil:'networkidle0'});await t.waitForFunction('window.ready');
 const state=()=>t.evaluate(()=>window.__lesson.state);
 let count=0;
 while(!(await state()).complete){
  const before=await state();await t.keyboard.press('PageDown');
  await t.waitForFunction(old=>{const x=window.__lesson.state;return x.a!==old.a||x.s!==old.s||x.complete;},{timeout:3000},before);
  const after=await state();count++;
  if(after.a!==before.a||after.complete){await wait(850);await t.screenshot({path:path.join(out,`k${String(after.a+1).padStart(2,'0')}.png`)});}
  assert.ok(count<=38,'额外推进或循环');
 }
 assert.equal(count,38);report.forwardSteps=count;
 console.log('知识点翻页笔：38步全部通过。');
 // 通过真实目录按钮直接进入单位圆，再到可拖动半径的步骤。
 await t.keyboard.press('m');await wait(260);await t.click('.bd-menu button[data-i="12"]');
 assert.deepEqual([(await state()).a,(await state()).s],[12,0]);
 for(let i=0;i<3;i++){await t.keyboard.press('PageDown');await wait(70);}
 await wait(850);
 const radius=(await state()).parameters.radius;
 await t.focus('#lab-range');await t.keyboard.press('ArrowRight');
 const modified=(await state()).parameters.radius;assert.ok(modified>radius);
 assert.equal((await state()).s,3,'滑块方向键不能翻课件');
 await t.click('[data-action="back"]');assert.equal((await state()).parameters.radius,radius);
 assert.equal((await state()).s,3,'撤销参数不能跳课');
 await t.screenshot({path:path.join(out,'unit_circle_1920.png')});
 await t.click('[data-action="free"]');const frozen=await state();
 await t.keyboard.press('PageDown');await wait(100);assert.equal((await state()).s,frozen.s);
 await t.mouse.move(750,540);await t.mouse.down();await t.mouse.move(875,600,{steps:10});await t.mouse.up();
 assert.equal((await state()).view,'free');
 await t.click('[data-action="return"]');await wait(850);assert.equal((await state()).view,'top');
 // 动画尚在进行时立刻回退，然后快速操作，须恢复原状态。
 await t.keyboard.press('m');await wait(260);await t.click('.bd-menu button[data-i="3"]');
 await t.keyboard.press('PageDown');await wait(40);await t.keyboard.press('PageUp');
 assert.deepEqual([(await state()).a,(await state()).s],[3,0]);
 await t.click('[data-action="restart"]');
 for(let i=0;i<8;i++){await t.keyboard.press('PageDown');await wait(30);}
 for(let i=0;i<8;i++)await t.keyboard.press('PageUp');
 assert.deepEqual([(await state()).a,(await state()).s],[3,0]);
 // 粉笔复用、回退保留、板擦四次清空。
 await t.click('.bd-dock .bd-btn:nth-child(2)');
 await t.mouse.move(220,330);await t.mouse.down();await t.mouse.move(380,360,{steps:20});await t.mouse.up();
 assert.ok(await t.evaluate(()=>window.__board.chalk.length>0));
 await t.click('.bd-dock .bd-btn:nth-child(2)');await t.keyboard.press('PageUp');
 assert.ok(await t.evaluate(()=>window.__board.chalk.length>0));
 for(let j=0;j<4;j++)await t.click('.bd-dock .bd-btn:nth-child(4)');
 assert.equal(await t.evaluate(()=>window.__board.chalk.length),0);
 // 随机目录顺序，每个入口在常数时间进入，不模拟此前步骤。
 for(const k of[14,0,9,4,12,1,8,6,13,2,11,5,10,7,3]){
  await t.keyboard.press('m');await wait(260);await t.click(`.bd-menu button[data-i="${k}"]`);assert.equal((await state()).a,k);assert.equal((await state()).s,0);
 }
 report.interactions='目录15/15、参数撤销、自由观察暂停/返回、动画中回退、快速往返、粉笔/板擦通过';
 console.log(report.interactions);
 await t.keyboard.press('PageDown');await wait(850);
 await t.screenshot({path:path.join(out,'pin_images_1920.png')});
 await t.setViewport({width:1280,height:720,deviceScaleFactor:1.5});
 await t.keyboard.press('m');await wait(260);await t.click('.bd-menu button[data-i="8"]');await wait(850);
 await t.screenshot({path:path.join(out,'angles_1280.png')});
 await t.keyboard.press('PageDown');await wait(850);
 await t.screenshot({path:path.join(out,'refracted_angle_1280.png')});
 assert.equal(await t.evaluate(()=>document.querySelectorAll('.katex-error').length),0);
 // 主控全部在屏内；缩放模拟不等于Windows系统缩放实测。
 const bounds=await t.evaluate(()=>[...document.querySelectorAll('.lab-controls button,.lab-controls input')].filter(el=>el.getClientRects().length).filter(el=>{const r=el.getBoundingClientRect();return r.x<0||r.y<0||r.right>innerWidth+1||r.bottom>innerHeight+1;}).map(el=>el.textContent));
 assert.deepEqual(bounds,[]);
 const layers=await t.evaluate(()=>{const r=document.querySelector('.lab-webgl').getBoundingClientRect();return{width:r.width,height:r.height,viewport:[innerWidth,innerHeight]};});
 assert.deepEqual([layers.width,layers.height],layers.viewport,'WebGL与标注画布的CSS尺寸必须一致');
 await wait(1300);const frames=(await state()).renderFrames;await wait(500);assert.equal((await state()).renderFrames,frames,'静止场景不应重复渲染WebGL');
 report.display='1920×1080、1280×720 / DPR1.5；控件未越界；0公式错误；静止时WebGL停止重绘';
 report.gpu=await t.evaluate(()=>{const gl=document.querySelector('.lab-webgl').getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);});
 report.errors=errors;report.externalRequests=requests;assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 console.log(report.display);console.log('渲染器：'+report.gpu);
 // 旧波课件仍走原引擎分支。只对已经报告完成的步骤继续推进。
 const wave=await browser.newPage(),waveErrors=[];wave.on('pageerror',e=>waveErrors.push(e.message));
 await wave.setViewport({width:1280,height:720});await wave.goto(base+'/lessons/demo_wave/index.html',{waitUntil:'networkidle0'});
 await wave.waitForFunction('window.__board');let waveCount=0;
 while(await wave.evaluate(()=>!!window.__board.stepId)){
  const before=await wave.evaluate(()=>window.__board.stepId);await wave.keyboard.press('ArrowRight');
  try { await wave.waitForFunction(old=>window.__board.stepId!==old,{timeout:15000},before); }
  catch (error) { console.error('旧波停在',before,await wave.evaluate(()=>({act:window.__board.act,step:window.__board.step,T:window.__board.T}))); throw error; }
  waveCount++;
  await wait(900); // 与旧课件原有 run_all_steps.mjs 一致，等本步余下手势释放。
  assert.ok(waveCount<=60);if(waveCount%15===0)console.log('旧波回归：'+waveCount+'步');
 }
 assert.equal(waveCount,54);assert.deepEqual(waveErrors,[]);report.wave={steps:waveCount,errors:waveErrors};
 await wave.screenshot({path:path.join(out,'wave_end_1280.png')});
 console.log('旧波课件：54步走通，0页面错误。');
 writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
 console.log('全部自动检查通过；截图仍需目检，Windows/希沃未验收。');
}catch(e){console.error(e);process.exitCode=2;}finally{await browser.close();}
