// 离线无损逐帧导出「惠更斯原理沉浸演示」为 1080p60 高清 MP4（带原声 BGM）
// 走确定性 window.__huygensDirector.seekTo(t) + Chrome Metal WebGL2 + Apple Silicon VideoToolbox 硬件编码
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const __dir = dirname(fileURLToPath(import.meta.url));
const CLASSROOM_ROOT = resolve(__dir, '../../..');
const BGM_PATH = resolve(__dir, '../media/huygens_bgm.mp3');
const OUT_PATH = process.argv[2] || '/Users/finiverse/Desktop/惠更斯原理_沉浸演示_1080p60.mp4';
const FPS = 60;
const PORT = 18792;
const URL = `http://127.0.0.1:${PORT}/lessons/phys_g2jc_lec13/index.html`;

const require = createRequire(join(CLASSROOM_ROOT, 'package.json'));
const puppeteer = require('puppeteer-core');

async function waitForServer(url, ms = 10000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try { const r = await fetch(url); if (r.ok) return; } catch {}
    await new Promise(r => setTimeout(r, 120));
  }
  throw new Error('local server timeout');
}

async function main() {
  const tStart = Date.now();
  const srv = spawn('node', [join(CLASSROOM_ROOT, 'main/server.mjs')], {
    env: { ...process.env, CLASSROOM_PORT: String(PORT) },
    stdio: 'ignore',
  });
  let browser = null;
  let ff = null;
  try {
    await waitForServer(URL);
    browser = await puppeteer.launch({
      executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      headless: 'new',
      args: [
        '--no-sandbox', '--disable-setuid-sandbox',
        '--use-gl=angle', '--use-angle=metal',
        '--enable-webgl', '--ignore-gpu-blocklist',
      ],
    });
    const page = await browser.newPage();
    const cdp = await page.createCDPSession();
    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    await page.goto(URL, { waitUntil: 'networkidle0' });
    await page.waitForFunction(() => Boolean(window.__board && window.__huygensDirector));

    // 切到第 6 幕「模块三：惠更斯原理」，隐藏系统「退出程序」与切幕浮条，保证成片绝对纯净
    await page.evaluate(async () => {
      window.__board.goAct(5);
      const dc = document.querySelector('classroom-desktop-controls');
      if (dc) dc.style.display = 'none';
      const toast = document.querySelector('.bd-toast');
      if (toast) toast.style.display = 'none';
      await new Promise(r => setTimeout(r, 350));
      await window.__huygensDirector.seekTo(0);
      await document.fonts.ready;
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    });

    const dur = await page.evaluate(() => window.__huygensDirector.getDuration());
    const totalFrames = Math.ceil(dur * FPS);
    console.log(`Exporting ${totalFrames} frames (${dur.toFixed(2)}s @ ${FPS}fps) -> ${OUT_PATH}`);

    ff = spawn('ffmpeg', [
      '-y', '-v', 'error',
      '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(FPS), '-i', 'pipe:0',
      '-i', BGM_PATH,
      '-map', '0:v:0', '-map', '1:a:0',
      '-c:v', 'h264_videotoolbox', '-b:v', '16M', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-allow_sw', '1',
      '-c:a', 'aac', '-b:a', '256k',
      '-movflags', '+faststart',
      '-shortest',
      OUT_PATH,
    ], { stdio: ['pipe', 'inherit', 'inherit'] });

    for (let i = 0; i < totalFrames; i++) {
      const t = Math.min(dur, i / FPS);
      await page.evaluate(async tt => {
        await window.__huygensDirector.seekTo(tt);
        await new Promise(r => requestAnimationFrame(r));
      }, t);
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 96 });
      const buf = Buffer.from(data, 'base64');
      if (!ff.stdin.write(buf)) await once(ff.stdin, 'drain');
      if (i > 0 && i % 300 === 0) {
        const pct = ((i / totalFrames) * 100).toFixed(1);
        const elap = ((Date.now() - tStart) / 1000).toFixed(1);
        console.log(`  frame ${i}/${totalFrames} (${pct}%) - ${elap}s`);
      }
    }

    ff.stdin.end();
    const [code] = await once(ff, 'close');
    if (code !== 0) throw new Error(`ffmpeg exited with code ${code}`);
    const totalSec = ((Date.now() - tStart) / 1000).toFixed(1);
    console.log(`DONE in ${totalSec}s -> ${OUT_PATH}`);
  } finally {
    if (browser) await browser.close();
    srv.kill();
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
