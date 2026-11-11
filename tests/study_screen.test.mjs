import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceTap } from '../player/study_screen.js';

test('自习图片必须连续点击20次才退出', () => {
  let state = { count: 0, last: 0 };
  for (let i = 1; i <= 20; i++) {
    state = advanceTap(state, 1000 + i * 200);
    assert.equal(state.count, i);
    assert.equal(state.exit, i === 20);
  }
});
test('点击间隔超过1.5秒，连续计数从1重新开始', () => {
  assert.deepEqual(advanceTap({ count: 19, last: 1000 }, 2501), { count: 1, last: 2501, exit: false });
});
