import test from 'node:test';
import assert from 'node:assert/strict';
import { biWaveY, waveState, multiSolTime, multiSolSpace, ex6Speed, l62PathLength } from '../lessons/demo_wave/wave_math.js';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} !== ${b}`);

test('双向波关于波源严格对称，波前未到达处位移为零', () => {
  near(biWaveY(1.5, 2.0), biWaveY(-1.5, 2.0));
  near(biWaveY(3.2, 2.5), biWaveY(-3.2, 2.5));
  assert.equal(biWaveY(5.0, 2.0, { v: 2 }), 0);
  // 刚越过波前处起振方向与波源一致（dir=+1 时为正）
  assert.ok(biWaveY(3.9, 2.0, { v: 2, dir: 1 }) > 0);
  assert.ok(biWaveY(-3.9, 2.0, { v: 2, dir: 1 }) > 0);
});

test('上下坡/同侧法：波沿 +x 传时上坡下、下坡上；沿 -x 传相反', () => {
  // x=0.5 (λ=4): sin(π/4)>0, slope>0（上坡）
  const sRight = waveState(0.5, 0, { lambda: 4, T: 2, dir: 1 });
  assert.ok(sRight.slope > 0 && sRight.vySign === -1);
  // x=1.5: slope<0（下坡）
  const sRightDown = waveState(1.5, 0, { lambda: 4, T: 2, dir: 1 });
  assert.ok(sRightDown.slope < 0 && sRightDown.vySign === 1);
  // 例5 验证：y(x,0) = -0.4 sin(πx/2) 在 x=2 处斜率为正，M 向上 → 必沿 -x 传
  const ex5Left = waveState(2, 0, { A: -0.4, lambda: 4, T: 2, dir: -1 });
  assert.equal(ex5Left.vySign, 1);
});

test('时间与方向多解：向右 (n+1/4)λ，向左 (n+3/4)λ', () => {
  const r0 = multiSolTime(0, { lambda: 8, dt: 0.02, fracRight: 0.25, dir: 1 });
  const l0 = multiSolTime(0, { lambda: 8, dt: 0.02, fracRight: 0.25, dir: -1 });
  near(r0.T, 0.08);
  near(r0.v, 100);
  near(l0.T, 0.08 / 3);
  near(l0.v, 300);
  const r1 = multiSolTime(1, { lambda: 8, dt: 0.02, fracRight: 0.25, dir: 1 });
  near(r1.dx, 10);
});

test('例6 与 练6-1 / 练6-2 物理数值精确核对', () => {
  // 例6：右传 4n+1 包含 21，左传 4n+3 包含 19 和 23，均不含偶数 24
  assert.equal(ex6Speed(5, 1).v, 21);
  assert.equal(ex6Speed(4, -1).v, 19);
  assert.equal(ex6Speed(5, -1).v, 23);
  for (let n = 0; n < 20; n++) {
    assert.notEqual(ex6Speed(n, 1).v, 24);
    assert.notEqual(ex6Speed(n, -1).v, 24);
  }
  // 练6-1：dx=10, T=6, frac=2/3 → n=1 时 λ=6m，dt=10s，v=1m/s
  const l61_0 = multiSolSpace(0, { dx: 10, T: 6, frac: 2 / 3 });
  const l61_1 = multiSolSpace(1, { dx: 10, T: 6, frac: 2 / 3 });
  near(l61_0.dt, 4); near(l61_0.lambda, 15);
  near(l61_1.dt, 10); near(l61_1.lambda, 6);
  // 练6-2：dx=6, T=12, frac=3/4 → n=0 时 λ=8m；0~4s 路程 s1=6cm，s2=8-2√3 cm
  const l62_0 = multiSolSpace(0, { dx: 6, T: 12, frac: 3 / 4 });
  near(l62_0.lambda, 8);
  const path4 = l62PathLength(4);
  near(path4.s1, 6);
  near(path4.s2, 8 - 2 * Math.sqrt(3));
});
