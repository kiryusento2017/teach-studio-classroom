// 高频触控 / 手写笔指针采样工具（纯 ESM，零依赖，供主黑板、随堂黑板与互动台共用）
// 1. 优先监听 pointerrawupdate（绕过 60Hz 帧节流，按硬件/OS 原生频率即时派发），不支持时自动无感退回 pointermove。
// 2. 自动解包 getCoalescedEvents()，还原主线程繁忙期间被浏览器合并的全部原始采样点。
// 3. 过滤微抖动并保留高频真实细弯，支持可选长段细分（供按点擦除使用）与统一中点二次贝塞尔渲染。

export function unpackPointerEvents(event) {
  if (event && typeof event.getCoalescedEvents === 'function') {
    const list = event.getCoalescedEvents();
    if (Array.isArray(list) && list.length > 0) return list;
  }
  return event ? [event] : [];
}

export function bindHighFreqPointerMove(el, onBatch, shouldHandle) {
  const lastRaw = new Map();
  const stamp = e => (typeof e?.timeStamp === 'number' && e.timeStamp > 0 ? e.timeStamp : performance.now());
  const onRaw = e => {
    if (shouldHandle && !shouldHandle(e)) return;
    lastRaw.set(e.pointerId, stamp(e));
    onBatch(unpackPointerEvents(e), e);
  };
  const onMove = e => {
    if (shouldHandle && !shouldHandle(e)) return;
    const prev = lastRaw.get(e.pointerId);
    if (prev !== undefined && Math.abs(stamp(e) - prev) < 100) return;
    onBatch(unpackPointerEvents(e), e);
  };
  const clear = e => { lastRaw.delete(e.pointerId); };
  el.addEventListener('pointerrawupdate', onRaw);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', clear);
  el.addEventListener('pointercancel', clear);
  return () => {
    el.removeEventListener('pointerrawupdate', onRaw);
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerup', clear);
    el.removeEventListener('pointercancel', clear);
    lastRaw.clear();
  };
}

export function appendInkPoints(pts, x, y, minStep = 1.2, maxSeg = 4) {
  if (!pts.length) {
    pts.push([x, y]);
    return 1;
  }
  const last = pts[pts.length - 1];
  const dx = x - last[0], dy = y - last[1];
  const d = Math.hypot(dx, dy);
  if (d < minStep) return 0;
  const n = maxSeg > 0 ? Math.max(1, Math.ceil(d / maxSeg)) : 1;
  for (let k = 1; k <= n; k++) {
    pts.push([last[0] + (dx * k) / n, last[1] + (dy * k) / n]);
  }
  return n;
}

export function drawSmoothPath(ctx, pts) {
  const len = pts.length;
  if (!len) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  if (len === 1) {
    ctx.lineTo(pts[0][0] + 0.2, pts[0][1] + 0.2);
  } else if (len === 2) {
    ctx.lineTo(pts[1][0], pts[1][1]);
  } else {
    ctx.lineTo((pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2);
    for (let i = 1; i < len - 1; i++) {
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    }
    ctx.lineTo(pts[len - 1][0], pts[len - 1][1]);
  }
  ctx.stroke();
}

export function drawSmoothSegment(ctx, pts, prevLen) {
  const len = pts.length;
  if (len <= prevLen || len < 2) return;
  ctx.beginPath();
  let started = false;
  if (prevLen < 2) {
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo((pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2);
    started = true;
  }
  const startK = Math.max(1, prevLen - 1);
  for (let k = startK; k <= len - 2; k++) {
    if (!started) {
      ctx.moveTo((pts[k - 1][0] + pts[k][0]) / 2, (pts[k - 1][1] + pts[k][1]) / 2);
      started = true;
    }
    ctx.quadraticCurveTo(pts[k][0], pts[k][1], (pts[k][0] + pts[k + 1][0]) / 2, (pts[k][1] + pts[k + 1][1]) / 2);
  }
  if (started) ctx.stroke();
}

export function drawSmoothTail(ctx, pts) {
  const len = pts.length;
  if (len < 2) return;
  ctx.beginPath();
  ctx.moveTo((pts[len - 2][0] + pts[len - 1][0]) / 2, (pts[len - 2][1] + pts[len - 1][1]) / 2);
  ctx.lineTo(pts[len - 1][0], pts[len - 1][1]);
  ctx.stroke();
}
