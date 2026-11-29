// 苹果原版连续曲率圆角（UIBezierPath / CALayerCornerCurve.continuous）精确三阶贝塞尔工具
// 遵循 DESIGN.md §2.4：全项目 Canvas / SVG 禁用普通圆弧 roundRect，统一由此模块生成苹果原版连续圆角路径。
//
// 控制点来源：Apple UIKit `UIBezierPath(roundedRect:cornerRadius:)` 精确反演系数（PaintCode / iOS 7+）：
//   入角跨度 p = 1.52866483 * r，三段三阶贝塞尔严格保证直边切点曲率 κ(0) = 0，45° 对角顶点缩进 0.291507 * r。
//   宽/高胶囊端头（r 达到短边一半）保持完整半高/半宽饱满半径，并沿长边以 G2 三阶贝塞尔平滑渐入。

export const APPLE_LIMIT_FACTOR = 1.52866483;
export const APPLE_SMOOTHING = 0.6;

// 苹果 UIKit 单角归一化控制点（局部坐标：锐角顶点为 (0,0)，入边沿 +u，出边沿 +v）
export const APPLE_CORNER_OPS = Object.freeze([
  { type: 'cubic', c1: [1.08849323, 0.0],        c2: [0.86840689, 0.0],        p: [0.66993427, 0.06549600] },
  { type: 'line',                                                               p: [0.63149399, 0.07491176] },
  { type: 'cubic', c1: [0.37282392, 0.16906013], c2: [0.16906013, 0.37282392], p: [0.07491176, 0.63149399] },
  { type: 'line',                                                               p: [0.06549600, 0.66993427] },
  { type: 'cubic', c1: [0.0,        0.86840689], c2: [0.0,        1.08849323], p: [0.0,        1.52866483] },
]);

/**
 * 计算苹果原版 UIBezierPath 单个对称连续曲率圆角（局部坐标：入边 +u，出边 +v）。
 */
export function computeAppleCorner(radius, maxP) {
  if (radius <= 0 || maxP <= 0) return null;
  const r = Math.min(radius, maxP / APPLE_LIMIT_FACTOR);
  const p = r * APPLE_LIMIT_FACTOR;
  const ops = APPLE_CORNER_OPS.map(op =>
    op.type === 'cubic'
      ? {
          type: 'cubic',
          c1: [op.c1[0] * r, op.c1[1] * r],
          c2: [op.c2[0] * r, op.c2[1] * r],
          p:  [op.p[0] * r,  op.p[1] * r],
        }
      : { type: 'line', p: [op.p[0] * r, op.p[1] * r] },
  );
  return { p, r, ops };
}

/**
 * 胶囊单角（长边为 u、短边为 v，端头半径 r = shortHalf）：
 * 长边以苹果比例 (pLong <= 1.52866483 * r) 做精确 G2 三阶贝塞尔渐入，端头保持全半高饱满半径。
 */
export function computeCapsuleCorner(r, longHalf) {
  const maxS = r > 0 ? Math.max(0, longHalf / r - 1) : 0;
  const se = Math.min(APPLE_LIMIT_FACTOR - 1, maxS);
  const pLong = r * (1 + se);
  if (se < 1e-4) {
    const k = 0.5522847498307936 * r;
    return { pLong: r, pShort: r, r, segs: [[[r - k, 0], [0, r - k], [0, r]]] };
  }
  const alpha = (Math.PI / 4) * se;
  const sinA = Math.sin(alpha);
  const cosA = Math.cos(alpha);
  const tanHalfA = Math.tan(alpha / 2);

  const q1x = r * (1 - sinA);
  const q1y = r * (1 - cosA);
  const tx = r * (1 - tanHalfA);
  const lambda = r * tanHalfA;
  const d1 = (3 * lambda * lambda) / (2 * r * sinA);
  const c1x = Math.min(pLong, tx + d1);

  const phi = Math.PI / 2 - alpha;
  const arcK = (4 / 3) * Math.tan(phi / 4) * r;
  const a1x = q1x - arcK * cosA;
  const a1y = q1y + arcK * sinA;
  const a2x = 0;
  const a2y = r - arcK;

  return {
    pLong,
    pShort: r,
    r,
    segs: [
      [[c1x, 0], [tx, 0], [q1x, q1y]],
      [[a1x, a1y], [a2x, a2y], [0, r]],
    ],
  };
}

function normRadii(radii) {
  if (Array.isArray(radii)) {
    if (radii.length === 1) return [radii[0], radii[0], radii[0], radii[0]];
    if (radii.length === 2) return [radii[0], radii[1], radii[0], radii[1]];
    if (radii.length === 3) return [radii[0], radii[1], radii[2], radii[1]];
    return [radii[0] || 0, radii[1] || 0, radii[2] || 0, radii[3] || 0];
  }
  const v = Number(radii) || 0;
  return [v, v, v, v];
}

function reverseSegs(segs, pU, pV) {
  const pts = [[pU, 0]];
  for (const [c1, c2, end] of segs) pts.push(c1, c2, end);
  const out = [];
  for (let i = pts.length - 1; i >= 3; i -= 3) {
    const c1 = pts[i - 1], c2 = pts[i - 2], end = pts[i - 3];
    out.push([[c1[1], c1[0]], [c2[1], c2[0]], [end[1], end[0]]]);
  }
  return out;
}

function emitCornerOps(ctx, ops, mapPt) {
  for (const op of ops) {
    if (op.type === 'cubic') {
      const [x1, y1] = mapPt(op.c1[0], op.c1[1]);
      const [x2, y2] = mapPt(op.c2[0], op.c2[1]);
      const [x3, y3] = mapPt(op.p[0], op.p[1]);
      ctx.bezierCurveTo(x1, y1, x2, y2, x3, y3);
    } else {
      const [xp, yp] = mapPt(op.p[0], op.p[1]);
      ctx.lineTo(xp, yp);
    }
  }
}

/**
 * 在 Canvas 2D 上下文中绘制苹果原版 UIBezierPath 连续曲率圆角矩形路径（自动调用 beginPath）。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number|number[]} radii 圆角半径（数字或 [tl, tr, br, bl]）
 */
export function squirclePath(ctx, x, y, w, h, radii = 0) {
  ctx.beginPath();
  if (w <= 0 || h <= 0) return;

  const [rTL, rTR, rBR, rBL] = normRadii(radii);
  const shortHalf = Math.min(w, h) / 2;
  const longHalf = Math.max(w, h) / 2;

  // 等半径胶囊（如按钮/标签 r >= shortHalf）：采用饱满端头 + 苹果比例长边 G2 连续过渡
  const uniform = rTL === rTR && rTR === rBR && rBR === rBL;
  if (uniform && rTL >= shortHalf * 0.92 && longHalf > shortHalf * 1.05) {
    const cap = computeCapsuleCorner(shortHalf, longHalf);
    const rev = reverseSegs(cap.segs, cap.pLong, cap.pShort);
    if (w >= h) {
      const pX = cap.pLong;
      ctx.moveTo(x + pX, y);
      ctx.lineTo(x + w - pX, y);
      for (const [[u1, v1], [u2, v2], [u3, v3]] of cap.segs) {
        ctx.bezierCurveTo(x + w - u1, y + v1, x + w - u2, y + v2, x + w - u3, y + v3);
      }
      for (const [[u1, v1], [u2, v2], [u3, v3]] of rev) {
        ctx.bezierCurveTo(x + w - v1, y + h - u1, x + w - v2, y + h - u2, x + w - v3, y + h - u3);
      }
      ctx.lineTo(x + pX, y + h);
      for (const [[u1, v1], [u2, v2], [u3, v3]] of cap.segs) {
        ctx.bezierCurveTo(x + u1, y + h - v1, x + u2, y + h - v2, x + u3, y + h - v3);
      }
      for (const [[u1, v1], [u2, v2], [u3, v3]] of rev) {
        ctx.bezierCurveTo(x + v1, y + u1, x + v2, y + u2, x + v3, y + u3);
      }
    } else {
      const pX = cap.pShort, pY = cap.pLong;
      ctx.moveTo(x + pX, y);
      for (const [[u1, v1], [u2, v2], [u3, v3]] of rev) {
        ctx.bezierCurveTo(x + w - u1, y + v1, x + w - u2, y + v2, x + w - u3, y + v3);
      }
      ctx.lineTo(x + w, y + h - pY);
      for (const [[u1, v1], [u2, v2], [u3, v3]] of cap.segs) {
        ctx.bezierCurveTo(x + w - v1, y + h - u1, x + w - v2, y + h - u2, x + w - v3, y + h - u3);
      }
      for (const [[u1, v1], [u2, v2], [u3, v3]] of rev) {
        ctx.bezierCurveTo(x + u1, y + h - v1, x + u2, y + h - v2, x + u3, y + h - v3);
      }
      ctx.lineTo(x, y + pY);
      for (const [[u1, v1], [u2, v2], [u3, v3]] of cap.segs) {
        ctx.bezierCurveTo(x + v1, y + u1, x + v2, y + u2, x + v3, y + u3);
      }
    }
    ctx.closePath();
    return;
  }

  const cTL = computeAppleCorner(rTL, shortHalf);
  const cTR = computeAppleCorner(rTR, shortHalf);
  const cBR = computeAppleCorner(rBR, shortHalf);
  const cBL = computeAppleCorner(rBL, shortHalf);

  const pTL = cTL ? cTL.p : 0;
  const pTR = cTR ? cTR.p : 0;
  const pBR = cBR ? cBR.p : 0;
  const pBL = cBL ? cBL.p : 0;

  ctx.moveTo(x + pTL, y);
  ctx.lineTo(x + w - pTR, y);
  if (cTR) emitCornerOps(ctx, cTR.ops, (u, v) => [x + w - u, y + v]);

  ctx.lineTo(x + w, y + h - pBR);
  if (cBR) emitCornerOps(ctx, cBR.ops, (u, v) => [x + w - v, y + h - u]);

  ctx.lineTo(x + pBL, y + h);
  if (cBL) emitCornerOps(ctx, cBL.ops, (u, v) => [x + u, y + h - v]);

  ctx.lineTo(x, y + pTL);
  if (cTL) emitCornerOps(ctx, cTL.ops, (u, v) => [x + v, y + u]);

  ctx.closePath();
}
