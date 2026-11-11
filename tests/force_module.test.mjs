import test from 'node:test';
import assert from 'node:assert/strict';
import { geometry, scenes, advanceTimeline, BEAT } from '../lessons/phys_g1a_lec7/module_one.js';
import { eraseInk, inkView } from '../player/scratchboard.js';

test('平行四边形、三角形及多力合成使用相同的矢量和', () => {
  const { origin, first, second, result, third, total } = geometry;
  for (let i = 0; i < 2; i++) {
    assert.equal(result[i] - origin[i], first[i] - origin[i] + second[i] - origin[i]);
    assert.equal(total[i] - origin[i], result[i] - origin[i] + third[i]);
  }
});

test('第一模块覆盖原讲义的定义、合成、多个力合成及逆运算，并有四道原题入口', () => {
  for (const id of ['effect', 'arrow', 'common', 'parallelogram', 'triangle', 'inverse', 'multiple']) {
    assert.ok(scenes.some(scene => scene.id === id), id);
  }
  assert.deepEqual(scenes.filter(s => s.question).map(s => s.question), ['例1', '练1-1', '练1-2', '练1-3']);
  assert.ok(scenes.every(s => s.steps.length > 0));
});

test('黑板板擦能擦掉快速划过的笔画，并保留没有碰到的笔画', () => {
  const hit = { color: '#fff', points: [[0, 50], [100, 50]] };
  const safe = { color: '#fff', points: [[0, 150], [100, 150]] };
  assert.deepEqual(eraseInk([hit, safe], [50, 0], [50, 100], 12), [safe]);
});

test('黑板半屏、全屏保持等比坐标，切换尺寸不改变笔迹', () => {
  for (const [width, height] of [[600, 650], [1700, 900], [900, 500]]) {
    const v = inkView(width, height);
    assert.ok(v.scale > 0);
    assert.ok(v.x >= 0 && v.y >= 0);
    assert.ok(1600 * v.scale <= width + 1e-9);
    assert.ok(1200 * v.scale <= height + 1e-9);
  }
});

test('每段动作完成后停住，等待老师推进；长时间等待也不自动跨步', () => {
  const state = advanceTimeline({ act: 0, time: 0, playing: true }, 100);
  assert.equal(state.act, 0);
  assert.ok(state.time < BEAT && state.time > BEAT - .001);
  assert.equal(state.playing, false);
  assert.deepEqual(advanceTimeline(state, 100), state);
});

test('知识点结束也不自动进入题目；动作暂停后保持原进度', () => {
  const lastKnowledge = scenes.findIndex(s => s.question) - 1;
  const state = advanceTimeline({ act: lastKnowledge, time: scenes[lastKnowledge].steps.length * BEAT - .01, playing: true }, .02);
  assert.equal(state.act, lastKnowledge);
  assert.ok(state.time < scenes[lastKnowledge].steps.length * BEAT);
  assert.equal(state.playing, false);
  const paused = { act: 3, time: 2.5, playing: false };
  assert.deepEqual(advanceTimeline(paused, 10), paused);
});
