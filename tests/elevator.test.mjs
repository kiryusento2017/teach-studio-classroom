import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CASES, accelOf, scaleReading, status, motionAt } from '../lessons/phys_g1tx_lec9/sims/elevator.mjs';

test('加速度方向决定超重失重，与速度方向无关', () => {
  assert.equal(status(accelOf(CASES.upAcc)), '超重');
  assert.equal(status(accelOf(CASES.downDec)), '超重');      // 向下减速：易错点
  assert.equal(status(accelOf(CASES.upDec)), '失重');
  assert.equal(status(accelOf(CASES.downAcc)), '失重');
  assert.equal(status(accelOf(CASES.steady)), '不超重也不失重');
  assert.equal(status(accelOf(CASES.free)), '完全失重');
});

test('60 kg 的人：超重读 72，失重读 48，匀速读 60，自由落体读 0', () => {
  assert.equal(scaleReading(60, accelOf(CASES.upAcc)), 72);
  assert.equal(scaleReading(60, accelOf(CASES.downDec)), 72);
  assert.equal(scaleReading(60, accelOf(CASES.upDec)), 48);
  assert.equal(scaleReading(60, accelOf(CASES.downAcc)), 48);
  assert.equal(scaleReading(60, accelOf(CASES.steady)), 60);
  assert.equal(scaleReading(60, accelOf(CASES.free)), 0);
});

test('运动学：向下减速时速度为负、加速度为正，末速度为零', () => {
  const c = CASES.downDec;
  const m0 = motionAt(c, 0), m1 = motionAt(c, c.T - 1e-9);
  assert.ok(m0.v < 0 && m0.a > 0);
  assert.ok(Math.abs(m1.v) < 1e-6);
});
