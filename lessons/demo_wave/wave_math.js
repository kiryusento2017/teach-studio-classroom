// 机械波扩展物理计算核心（纯函数，供 wave_ext.js、lec12_problems.js 及单元测试共用）
// 所有动画与题目验证均由此模块方程驱动，避免硬编码近似值。

export const TWO_PI = Math.PI * 2;

/**
 * 双向波在位置 x（相对波源 O 的坐标，可正可负）、时刻 t 的位移
 * 波源 t>=0 从平衡位置按 sin(2π t / T) 向上起振（dir=+1）或向下起振（dir=-1）
 */
export function biWaveY(x, t, { A = 1, T = 2, v = 2, dir = 1 } = {}) {
  const tau = t - Math.abs(x) / v;
  if (tau <= 0) return 0;
  return dir * A * Math.sin((TWO_PI * tau) / T);
}

/**
 * 简谐横波 y(x, t) = A * sin(2π (x/λ - dir * t/T))  (dir=+1 沿 +x 传播，dir=-1 沿 -x 传播)
 * 返回给定 x、t 处的位移 y、斜率 dy/dx、质点速度方向 vySign (+1 上, -1 下, 0 极值点)
 */
export function waveState(x, t, { A = 1, lambda = 4, T = 2, dir = 1 } = {}) {
  const phi = TWO_PI * (x / lambda - (dir * t) / T);
  const y = A * Math.sin(phi);
  const slope = (A * TWO_PI / lambda) * Math.cos(phi);
  // vy = dy/dt = -dir * (A * 2π / T) * cos(phi) = -dir * v * slope
  const vy = -dir * (A * TWO_PI / T) * Math.cos(phi);
  const vySign = Math.abs(vy) < 1e-6 ? 0 : (vy > 0 ? 1 : -1);
  return { y, slope, vy, vySign };
}

/**
 * 波的多解 · 已知实线波形（t1）与虚线波形（t2 = t1 + dt），
 * 虚线相对实线向右偏移 frac 个波长（0 < frac < 1），求第 n 阶（n = 0,1,2...）的传播距离与周期、波速
 */
export function multiSolTime(n, { lambda = 8, dt = 0.2, fracRight = 0.25, dir = 1 } = {}) {
  const frac = dir > 0 ? fracRight : (1 - fracRight);
  const dx = (n + frac) * lambda;
  const T = dt / (n + frac);
  const v = dx / dt;
  return { n, dir, frac, dx, T, v };
}

/**
 * 空间多解 · 已知 P、Q 间距 dx，且波从 P 传到 Q 相位滞后 frac 周期（0 < frac < 1），
 * 求第 n 阶（n = 0,1,2...）可能波长 λ 与波速 v（已知周期 T）
 */
export function multiSolSpace(n, { dx = 10, T = 6, frac = 2 / 3 } = {}) {
  const periods = n + frac;
  const lambda = dx / periods;
  const dt = periods * T;
  const v = dx / dt;
  return { n, periods, lambda, dt, v };
}

/**
 * 例 6 精确求解器：λ=8m，C 距 B 为 3m（x_C=5m），t=1s 时 C 恰好过平衡位置
 * 向右传：Δx = 4n + 1 (m) → v = 4n + 1
 * 向左传：Δx = 4n + 3 (m) → v = 4n + 3
 */
export function ex6Speed(n, dir = 1) {
  const dx = dir > 0 ? 4 * n + 1 : 4 * n + 3;
  return { n, dir, dx, v: dx / 1 };
}

/**
 * 练 6-2 路程精确计算：y1(t) = -4 cos(π t / 6)，y2(t) = 4 sin(π t / 6)，t ∈ [0, 4]s
 */
export function l62PathLength(t) {
  const A = 4, w = Math.PI / 6;
  // y1 从 t=0(-4) 单调增到 t=6(+4)，在 [0,4] 内单调递增
  const s1 = t <= 6 ? (-A * Math.cos(w * t) - (-A)) : null;
  // y2 从 t=0(0) 增到 t=3(+4)，再从 t=3(+4) 降到 t=9(-4)
  const s2 = t <= 3 ? A * Math.sin(w * t) : (A + (A - A * Math.sin(w * t)));
  return { s1, s2 };
}
