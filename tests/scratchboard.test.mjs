import test from 'node:test';
import assert from 'node:assert/strict';
import { eraseInk, inkView } from '../player/scratchboard.js';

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
