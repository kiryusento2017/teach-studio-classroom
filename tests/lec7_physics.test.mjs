import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../lessons/phys_g2jc_lec7/physics.js';

const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} ≉ ${b}`);

test('周期公式 T = 2π√(m/k)', () => {
  near(P.period(1, 4 * Math.PI ** 2), 1);
  near(P.period(4, 1) / P.period(1, 1), 2); // 质量 4 倍，周期 2 倍
});

test('从静止释放：振幅等于拉开距离，松手处是端点（速度为零）', () => {
  for (const x of [80, -55]) {
    const { A, theta } = P.releaseFromRest(x);
    near(A, Math.abs(x));
    near(P.position(A, theta), x);
    near(P.velocity(A, 3, theta), 0);
  }
  assert.deepEqual(P.releaseFromRest(0), { A: 0, theta: 0 });
});

test('回复力与位移反向：a = −ω²x', () => {
  for (const th of [0.3, 2, 4, 5.5]) near(P.acceleration(2, 3, th), -9 * P.position(2, th));
});

test('角度按钮：π/6 → T/12、位移 A/2；π/4 → √2/2·A；π/2 → 端点', () => {
  const b = Object.fromEntries(P.ANGLE_BUTTONS.map(x => [x.key, x]));
  near(P.timeFraction(b.pi6.angle), 1 / 12);
  near(P.position(1, b.pi6.angle), 0.5);
  near(P.position(1, b.pi4.angle), Math.SQRT2 / 2);
  near(P.position(1, b.pi3.angle), Math.sqrt(3) / 2);
  near(P.position(1, b.pi2.angle), 1);
  near(P.timeFraction(b.pi.angle), 1 / 2);
  near(P.timeFraction(b.tau.angle), 1);
  // 从 A/2 到端点再用 T/6，是前一段的两倍
  near(P.timeFraction(b.pi2.angle - b.pi6.angle), 2 * P.timeFraction(b.pi6.angle));
});

test('相位推进保持在 [0, 2π)', () => {
  const t = P.advance(6, 1, 1);
  assert.ok(t >= 0 && t < P.TAU);
  near(P.advance(1, 2, -1), P.TAU - 1);
});

test('镜 2 表格：A 在左、向右为正，四段过程', () => {
  const rows = Object.fromEntries(P.TABLE_ROWS.map(([a, b]) => [a + b, P.processRow(a, b)]));
  assert.deepEqual(rows.AO, { 位移: '负 · 减小', 速度: '正 · 增大', 弹力: '正 · 减小', 加速度: '正 · 减小', 动能: '增大', 弹性势能: '减小', 运动性质: '加速度减小的加速运动' });
  assert.deepEqual(rows.OB, { 位移: '正 · 增大', 速度: '正 · 减小', 弹力: '负 · 增大', 加速度: '负 · 增大', 动能: '减小', 弹性势能: '增大', 运动性质: '加速度增大的减速运动' });
  assert.deepEqual(rows.BO, { 位移: '正 · 减小', 速度: '负 · 增大', 弹力: '负 · 减小', 加速度: '负 · 减小', 动能: '增大', 弹性势能: '减小', 运动性质: '加速度减小的加速运动' });
  assert.deepEqual(rows.OA, { 位移: '负 · 增大', 速度: '负 · 减小', 弹力: '正 · 增大', 加速度: '正 · 增大', 动能: '减小', 弹性势能: '增大', 运动性质: '加速度增大的减速运动' });
});
