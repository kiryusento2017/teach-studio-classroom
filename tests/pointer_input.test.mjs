import test from 'node:test';
import assert from 'node:assert/strict';
import {
  unpackPointerEvents,
  bindHighFreqPointerMove,
  appendInkPoints,
  drawSmoothPath,
  drawSmoothSegment,
  drawSmoothTail,
} from '../player/pointer_input.js';

function createMockTarget() {
  const listeners = new Map();
  return {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    emit(type, ev) {
      for (const fn of listeners.get(type) ?? []) fn(ev);
    },
    count(type) {
      return listeners.get(type)?.size ?? 0;
    },
  };
}

function createMockCtx() {
  const ops = [];
  return {
    ops,
    beginPath() {},
    moveTo(x, y) { ops.push(['M', x, y]); },
    lineTo(x, y) { ops.push(['L', x, y]); },
    quadraticCurveTo(cx, cy, x, y) { ops.push(['Q', cx, cy, x, y]); },
    stroke() {},
  };
}

test('unpackPointerEvents 优先解包非空 coalesced 事件，空或无方法时回退原事件', () => {
  const sub = [{ clientX: 1 }, { clientX: 2 }];
  assert.deepEqual(unpackPointerEvents({ getCoalescedEvents: () => sub }), sub);
  const emptyEv = { clientX: 3, getCoalescedEvents: () => [] };
  assert.deepEqual(unpackPointerEvents(emptyEv), [emptyEv]);
  const plainEv = { clientX: 4 };
  assert.deepEqual(unpackPointerEvents(plainEv), [plainEv]);
  assert.deepEqual(unpackPointerEvents(null), []);
});

test('bindHighFreqPointerMove 优先消费 pointerrawupdate 并抑制同帧冗余 pointermove', () => {
  const el = createMockTarget();
  const batches = [];
  const dispose = bindHighFreqPointerMove(el, batch => batches.push(batch.map(e => e.clientX)), e => e.pointerId === 7);

  // 非活跃指针被过滤
  el.emit('pointerrawupdate', { pointerId: 9, timeStamp: 100, clientX: 999 });
  assert.equal(batches.length, 0);

  // 活跃指针触发 pointerrawupdate（带 coalesced）
  el.emit('pointerrawupdate', {
    pointerId: 7,
    timeStamp: 100,
    clientX: 20,
    getCoalescedEvents: () => [{ pointerId: 7, clientX: 10 }, { pointerId: 7, clientX: 20 }],
  });
  // 同帧 4ms 后派发的 pointermove 必须被去重忽略
  el.emit('pointermove', { pointerId: 7, timeStamp: 104, clientX: 20 });
  assert.deepEqual(batches, [[10, 20]]);

  // 抬笔清空状态后，环境若只发 pointermove 则正常退回接收
  el.emit('pointerup', { pointerId: 7, timeStamp: 110 });
  el.emit('pointermove', {
    pointerId: 7,
    timeStamp: 120,
    clientX: 40,
    getCoalescedEvents: () => [{ pointerId: 7, clientX: 30 }, { pointerId: 7, clientX: 40 }],
  });
  assert.deepEqual(batches, [[10, 20], [30, 40]]);

  dispose();
  assert.equal(el.count('pointerrawupdate'), 0);
  assert.equal(el.count('pointermove'), 0);
});

test('appendInkPoints 过滤微抖动、保留细微拐弯、支持可选长段细分', () => {
  const pts = [[0, 0]];
  // 抖动过滤
  assert.equal(appendInkPoints(pts, 0.5, 0.5, 1.2, 4), 0);
  assert.equal(pts.length, 1);
  // 1.2~4px 细弯保留（修复旧版 Math.floor(d/4) 丢弃 4px 内细弯的问题）
  assert.equal(appendInkPoints(pts, 2, 1, 1.2, 4), 1);
  assert.deepEqual(pts[1], [2, 1]);
  // 长段按 maxSeg=4 均匀细分（便于按点擦除）
  assert.equal(appendInkPoints(pts, 14, 1, 1.2, 4), 3);
  assert.deepEqual(pts.slice(2), [[6, 1], [10, 1], [14, 1]]);
  // maxSeg=0 时仅保留真实硬件采样点不插值
  const pure = [[0, 0]];
  assert.equal(appendInkPoints(pure, 30, 0, 1.0, 0), 1);
  assert.deepEqual(pure, [[0, 0], [30, 0]]);
});

test('增量平滑绘制 drawSmoothSegment + drawSmoothTail 与整笔 drawSmoothPath 曲线几何一致', () => {
  const pts = [[0, 0], [10, 2], [20, 10], [34, 14], [50, 30]];
  const fullCtx = createMockCtx();
  drawSmoothPath(fullCtx, pts);

  const incCtx = createMockCtx();
  const growing = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prevLen = growing.length;
    growing.push(pts[i]);
    drawSmoothSegment(incCtx, growing, prevLen);
  }
  drawSmoothTail(incCtx, growing);

  const curveOps = ops => ops.filter(op => op[0] === 'Q' || op[0] === 'L');
  assert.deepEqual(curveOps(incCtx.ops), curveOps(fullCtx.ops));
});
