// 蹦极模型（例 1）：纯函数，浏览器与测试共用。
// 坐标：y = 离 O 点的下落距离（向下为正，单位 m）；v、a、力都以向下为正。
export const P = { m: 60, g: 10, L0: 20, k: 120 };

const w = Math.sqrt(P.k / P.m);                    // 绳绷直后的简谐角频率
const yC = P.L0 + (P.m * P.g) / P.k;               // 合力为零的位置
const vB = Math.sqrt(2 * P.g * P.L0);              // 到 B 点的速度
const A = Math.hypot(P.L0 - yC, vB / w);           // 绳绷直后相对 C 点的振幅
const phi0 = Math.asin((P.L0 - yC) / A);           // B 点处的相位
const tB = vB / P.g;                               // 自由落体到 B 的时间
const tD = tB + (Math.PI / 2 - phi0) / w;          // 到最低点 D 的时间

export const KEY = { yB: P.L0, yC, yD: yC + A, tB, tD, T: 2 * tD };

// 已知位置 y，求该处的受力与加速度（与运动方向无关）
export function forcesAt(y) {
  const stretch = Math.max(0, y - P.L0);
  const G = P.m * P.g;
  const F = P.k * stretch;                          // 弹力，向上
  const net = G - F;                                // 合力，向下为正
  return { G, F, net, a: net / P.m };
}

// 下落过程中位置 y 处的速率（能量守恒）
export function speedAt(y) {
  const stretch = Math.max(0, y - P.L0);
  const v2 = 2 * P.g * y - (P.k / P.m) * stretch * stretch;
  return Math.sqrt(Math.max(0, v2));
}

// 时刻 t 的状态：0→tD 下落，tD→2tD 按对称原路弹回到 O
export function stateAt(t) {
  const T = 2 * tD;
  t = Math.min(Math.max(t, 0), T);
  const up = t > tD;
  const s = up ? T - t : t;                         // 对称时刻
  let y, v;
  if (s <= tB) {
    y = 0.5 * P.g * s * s;
    v = P.g * s;
  } else {
    const th = w * (s - tB) + phi0;
    y = yC + A * Math.sin(th);
    v = A * w * Math.cos(th);
  }
  if (up) v = -v;
  return { t, y, v, ...forcesAt(y) };
}
