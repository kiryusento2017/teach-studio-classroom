// 电梯里的体重秤（模块 2 超重与失重）：纯函数，浏览器与测试共用。
// 向上为正。体重秤显示千克数：示数 = N / g，N = m(g + a)。
export const G = 10;

// 六种情形：速度从 v0 线性变到 v1，用时 T 秒，加速度 a = (v1 - v0) / T
export const CASES = {
  upAcc:   { name: '向上加速', v0: 0,  v1: 4,  T: 2 },
  upDec:   { name: '向上减速', v0: 4,  v1: 0,  T: 2 },
  downAcc: { name: '向下加速', v0: 0,  v1: -4, T: 2 },
  downDec: { name: '向下减速', v0: -4, v1: 0,  T: 2 },
  steady:  { name: '匀速运动', v0: 3,  v1: 3,  T: 2 },
  free:    { name: '缆绳断了', v0: 0,  v1: -20, T: 2 },
};

export const accelOf = c => (c.v1 - c.v0) / c.T;

export function scaleReading(m, a) {
  return Math.max(0, m * (G + a)) / G;
}

export function status(a) {
  if (Math.abs(a + G) < 1e-9) return '完全失重';
  if (a > 1e-9) return '超重';
  if (a < -1e-9) return '失重';
  return '不超重也不失重';
}

// 情形 c 在 t 时刻（0..T 循环）的速度与相对位移
export function motionAt(c, t) {
  const a = accelOf(c);
  const s = ((t % c.T) + c.T) % c.T;
  return { v: c.v0 + a * s, x: c.v0 * s + 0.5 * a * s * s, a };
}
