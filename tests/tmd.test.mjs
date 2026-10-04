import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOWER, ball, tunedT2, periodOf, steadyAmp } from '../lessons/phys_g2tx_lec5/sims/tmd.mjs';

const MU = 0.05;
const none = steadyAmp(null);
const tuned = steadyAmp(ball(MU, tunedT2(MU)));
const off = steadyAmp(ball(MU, 1.5 * TOWER.T1));

test('风一阵一阵推：装上调准的球，晃动明显变小', () => {
  assert.ok(none > tuned * 3, `不装 ${none.toFixed(3)}，调准 ${tuned.toFixed(3)}`);
});

test('球的周期调准才管用：太快、太慢都差不多没用', () => {
  const fast = steadyAmp(ball(MU, 0.5)), slow = steadyAmp(ball(MU, 1.7));
  assert.ok(fast > tuned * 1.8 && slow > tuned * 1.8, `太快 ${fast.toFixed(3)}，太慢 ${slow.toFixed(3)}`);
  assert.ok(off > tuned * 1.5, `调偏 ${off.toFixed(3)}，调准 ${tuned.toFixed(3)}`);
});

test('球的周期由 m、k 决定：T = 2π√(m/k)', () => {
  const b = ball(MU, 1.2);
  assert.ok(Math.abs(periodOf(b.m2, b.k2) - 1.2) < 1e-9);
});

test('输出各情形稳态幅值（供核对画面比例）', () => {
  console.log(`  不装 ${none.toFixed(3)}　调准 ${tuned.toFixed(3)}　调偏(1.5T1) ${off.toFixed(3)}`);
});
