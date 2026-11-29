import test from 'node:test';
import assert from 'node:assert/strict';
import { APPLE_LIMIT_FACTOR, computeAppleCorner, computeCapsuleCorner, squirclePath } from '../player/squircle.js';

function bezierCurvature(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  const dx = 3 * mt * mt * (p1[0] - p0[0]) + 6 * mt * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]);
  const dy = 3 * mt * mt * (p1[1] - p0[1]) + 6 * mt * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]);
  const ddx = 6 * mt * (p2[0] - 2 * p1[0] + p0[0]) + 6 * t * (p3[0] - 2 * p2[0] + p1[0]);
  const ddy = 6 * mt * (p2[1] - 2 * p1[1] + p0[1]) + 6 * t * (p3[1] - 2 * p2[1] + p1[1]);
  const speed = Math.hypot(dx, dy);
  return Math.abs(dx * ddy - dy * ddx) / (speed * speed * speed);
}

test('苹果原版 UIBezierPath 连续圆角：直边切点曲率严格为 0，45° 顶点与 1.52866483 跨度精确匹配', () => {
  const c = computeAppleCorner(36, 180);
  assert.ok(c);
  assert.ok(Math.abs(c.p / c.r - APPLE_LIMIT_FACTOR) < 1e-9);
  const seg1 = c.ops[0];
  const seg3 = c.ops[4];
  const kEntry = bezierCurvature([c.p, 0], seg1.c1, seg1.c2, seg1.p, 0);
  const kExit = bezierCurvature(c.ops[3].p, seg3.c1, seg3.c2, seg3.p, 1);
  assert.ok(kEntry < 1e-12, `入角切点曲率应为 0，实际 ${kEntry}`);
  assert.ok(kExit < 1e-12, `出角切点曲率应为 0，实际 ${kExit}`);

  // 检验中央对称贝塞尔 t=0.5 处的 45° 顶点缩进 = 0.291507 * r
  const p1 = c.ops[1].p, mid = c.ops[2];
  const apexX = 0.125 * (p1[0] + 3 * mid.c1[0] + 3 * mid.c2[0] + mid.p[0]);
  const apexY = 0.125 * (p1[1] + 3 * mid.c1[1] + 3 * mid.c2[1] + mid.p[1]);
  assert.ok(Math.abs(apexX - apexY) < 1e-9);
  assert.ok(Math.abs(apexX / c.r - 0.29150724) < 1e-5);
});

test('饱满胶囊端头：保持全半高半径且长边切点曲率为 0、入弧点曲率等于 1/r', () => {
  const cap = computeCapsuleCorner(25, 61);
  assert.equal(cap.r, 25);
  assert.ok(Math.abs(cap.pLong - 25 * APPLE_LIMIT_FACTOR) < 1e-6);
  const p0 = [cap.pLong, 0];
  const [c1, c2, q1] = cap.segs[0];
  const kStart = bezierCurvature(p0, c1, c2, q1, 0);
  const kEnd = bezierCurvature(p0, c1, c2, q1, 1);
  assert.ok(kStart < 1e-12, `胶囊长边切点曲率应为 0，实际 ${kStart}`);
  assert.ok(Math.abs(kEnd - 1 / cap.r) < 1e-6, `胶囊入弧曲率应为 ${1 / cap.r}，实际 ${kEnd}`);
});

test('苹果连续圆角路径：无 NaN，严格调用三阶贝塞尔 bezierCurveTo', () => {
  const ops = [];
  const fakeCtx = {
    beginPath: () => ops.push('beginPath'),
    moveTo: (x, y) => { assert.ok(Number.isFinite(x) && Number.isFinite(y)); ops.push('moveTo'); },
    lineTo: (x, y) => { assert.ok(Number.isFinite(x) && Number.isFinite(y)); ops.push('lineTo'); },
    bezierCurveTo: (...args) => {
      assert.equal(args.length, 6);
      for (const v of args) assert.ok(Number.isFinite(v));
      ops.push('bezierCurveTo');
    },
    closePath: () => ops.push('closePath'),
  };

  squirclePath(fakeCtx, 142, 108, 1226, 774, 36);
  assert.equal(ops.filter(o => o === 'bezierCurveTo').length, 12);
  assert.equal(ops[0], 'beginPath');
  assert.equal(ops[ops.length - 1], 'closePath');

  squirclePath(fakeCtx, 148, 916, 122, 50, 999);
  squirclePath(fakeCtx, 110, 76, 10, 166, 5);
  squirclePath(fakeCtx, 0, 0, 100, 50, 0);
  squirclePath(fakeCtx, 0, 0, 0, 0, 10);
  squirclePath(fakeCtx, 10, 20, 80, 40, [16, 0, 16, 0]);
});
