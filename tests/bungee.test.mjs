import { test } from 'node:test';
import assert from 'node:assert/strict';
import { P, KEY, forcesAt, speedAt, stateAt } from '../lessons/phys_g1tx_lec9/sims/bungee.mjs';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);

test('关键位置：B=20 m，C=25 m（kx=mg），D=40 m', () => {
  near(KEY.yB, 20);
  near(KEY.yC, 25);
  near(KEY.yD, 40);
});

test('C 点合力为零，C 之前合力向下，C 之后合力向上', () => {
  near(forcesAt(25).net, 0);
  assert.ok(forcesAt(22).net > 0);
  assert.ok(forcesAt(30).net < 0);
});

test('速度最大在 C 点，不在 B 点', () => {
  let best = 0, at = 0;
  for (let y = 0; y <= 40; y += 0.01) {
    const v = speedAt(y);
    if (v > best) { best = v; at = y; }
  }
  near(at, 25, 0.01);
  assert.ok(speedAt(25) > speedAt(20));
  near(speedAt(20), 20);                 // vB = √(2gL0)
  near(speedAt(40), 0, 1e-6);            // 最低点速度为零
});

test('C→D 加速度大小单调增大，D 点为 3g 向上', () => {
  let prev = 0;
  for (let y = 25.1; y <= 40; y += 0.1) {
    const a = Math.abs(forcesAt(y).a);
    assert.ok(a > prev);
    prev = a;
  }
  near(forcesAt(40).a, -3 * P.g);
});

test('按时间推进的轨迹与能量守恒一致', () => {
  for (let t = 0; t <= KEY.tD; t += 0.05) {
    const s = stateAt(t);
    near(Math.abs(s.v), speedAt(s.y), 1e-6);
  }
  near(stateAt(KEY.tB).y, 20);
  near(stateAt(KEY.tD).y, 40, 1e-9);
  near(stateAt(KEY.T).y, 0, 1e-9);       // 对称弹回 O
});
