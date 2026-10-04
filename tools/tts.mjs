// 批量生成一讲的旁白（edge-tts 云健），只重做文字改过的句子。
// 用法：node tools/tts.mjs lessons/<讲>/lesson.js
// 产物：<讲>/audio/<页id>_<序号>.mp3 + audio/index.json（时长）+ audio/texts.json（缓存比对用）
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const run = promisify(execFile);
const VOICE = 'zh-CN-YunjianNeural', RATE = '-6%';

const file = resolve(process.argv[2]);
const { lesson } = await import(pathToFileURL(file).href);
const dir = join(dirname(file), 'audio');
mkdirSync(dir, { recursive: true });
const textsPath = join(dir, 'texts.json'), durPath = join(dir, 'index.json');
const oldTexts = existsSync(textsPath) ? JSON.parse(readFileSync(textsPath, 'utf8')) : {};
const durs = existsSync(durPath) ? JSON.parse(readFileSync(durPath, 'utf8')) : {};

const jobs = [];
for (const p of lesson.pages) {
  const lines = p.film ? p.film.map(l => l.text) : (p.say ?? []);
  lines.forEach((text, k) => { if (text) jobs.push({ key: `${p.id}_${k}`, text }); });
}
const texts = Object.fromEntries(jobs.map(j => [j.key, j.text]));
const todo = jobs.filter(j => oldTexts[j.key] !== j.text || !existsSync(join(dir, j.key + '.mp3')) || durs[j.key] === undefined);
console.log(`共 ${jobs.length} 句，需要生成 ${todo.length} 句`);

let done = 0;
async function work(j) {
  const out = join(dir, j.key + '.mp3');
  for (let a = 0; a < 3; a++) {
    try {
      await run('edge-tts', ['--voice', VOICE, `--rate=${RATE}`, '--text', j.text, '--write-media', out]);
      const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out]);
      durs[j.key] = Math.round(parseFloat(stdout) * 100) / 100;
      process.stdout.write(`\r${++done}/${todo.length}`);
      return;
    } catch (e) { if (a === 2) { console.error(`\n失败 ${j.key}：${e.message}`); process.exitCode = 2; } }
  }
}
const pool = 5;
for (let i = 0; i < todo.length; i += pool) await Promise.all(todo.slice(i, i + pool).map(work));
for (const k of Object.keys(durs)) if (!(k in texts)) delete durs[k];
writeFileSync(durPath, JSON.stringify(durs, null, 1));
writeFileSync(textsPath, JSON.stringify(texts, null, 1));
console.log(`\n完成。总时长 ${Object.values(durs).reduce((a, b) => a + b, 0).toFixed(0)} 秒`);
