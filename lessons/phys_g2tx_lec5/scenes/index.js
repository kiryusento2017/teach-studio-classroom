// 第五讲的画面登记表：lesson.js 里的 scene 名 → 画面模块
import question from './question.js';
import cover from './cover.js';
import map from './map.js';
import kpForce from './kpForce.js';
import kpCircle from './kpCircle.js';
import kpEnergy from './kpEnergy.js';
import kpPaper from './kpPaper.js';
import filmT101 from './filmT101.js';
import filmQuake from './filmQuake.js';
import kpWave from './kpWave.js';
import filmClock from './filmClock.js';
import kpPend from './kpPend.js';
import kpGeff from './kpGeff.js';
import filmBridge from './filmBridge.js';
import kpResonance from './kpResonance.js';
import ending from './ending.js';
import { h } from '../../../player/lib.js';

// 还没做好的画面先放占位，翻页不报错
const todo = { async build(root, { page }) { h('div', { style: 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:600 48px var(--serif);color:var(--ink3)' }, root, page.title + '（制作中）'); return {}; } };

export const scenes = new Proxy({ question, cover, map, kpForce, kpCircle, kpEnergy, kpPaper, filmT101, filmQuake, kpWave, filmClock, kpPend, kpGeff, filmBridge, kpResonance, ending }, { get: (o, k) => o[k] ?? todo });
