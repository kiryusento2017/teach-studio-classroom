// 大楼 + 调谐阻尼球：两个振子串联，风一阵一阵推大楼。纯函数，浏览器与测试共用。
// 无量纲：大楼质量 m1 = 1，大楼固有周期 T1 = 1。x1 楼顶位移，x2 球的位移（都相对地面）。
export const TOWER = { m1: 1, T1: 1, zeta1: 0.01 };
const w1 = 2 * Math.PI / TOWER.T1;
const k1 = TOWER.m1 * w1 * w1;
const c1 = 2 * TOWER.zeta1 * TOWER.m1 * w1;

// 按「质量比 mu、球的周期 T2」得到球的参数；阻尼取 Den Hartog 最优值
export function ball(mu, T2) {
  const m2 = mu * TOWER.m1;
  const w2 = 2 * Math.PI / T2;
  const zeta2 = Math.sqrt(3 * mu / (8 * Math.pow(1 + mu, 3)));
  return { m2, k2: m2 * w2 * w2, c2: 2 * zeta2 * m2 * w2, T2 };
}

// 最优调谐：球的周期略长于楼（T1·(1+mu)），差不多等于楼的周期
export const tunedT2 = mu => TOWER.T1 * (1 + mu);

export function periodOf(m, k) { return 2 * Math.PI * Math.sqrt(m / k); }

// 风：楼固有频率附近 0.7~1.3 倍的一段频率叠加（真实的风不是单一频率），相位固定以便复现
const WIND = Array.from({ length: 13 }, (_, j) => ({ w: w1 * (0.7 + 0.05 * j), ph: (j * 2.399) % (2 * Math.PI) }));
export function wind(t) {
  let F = 0;
  for (const c of WIND) F += Math.sin(c.w * t + c.ph);
  return F / Math.sqrt(WIND.length);
}

// 状态 s = [x1, v1, x2, v2]；b 为 null 表示不装球
export function step(s, t, dt, b, F0 = 1) {
  const f = (t, [x1, v1, x2, v2]) => {
    const F = F0 * wind(t);
    let a1 = (F - k1 * x1 - c1 * v1) / TOWER.m1, a2 = 0;
    if (b) {
      const fs = b.k2 * (x2 - x1) + b.c2 * (v2 - v1);   // 球拉楼的力
      a1 += fs / TOWER.m1;
      a2 = -fs / b.m2;
    }
    return [v1, a1, b ? v2 : v1, b ? a2 : a1];
  };
  const add = (a, k, h) => a.map((v, i) => v + k[i] * h);
  const k1_ = f(t, s), k2_ = f(t + dt / 2, add(s, k1_, dt / 2));
  const k3_ = f(t + dt / 2, add(s, k2_, dt / 2)), k4_ = f(t + dt, add(s, k3_, dt));
  return s.map((v, i) => v + dt / 6 * (k1_[i] + 2 * k2_[i] + 2 * k3_[i] + k4_[i]));
}

// 跑 tEnd 个大楼周期，返回后半段楼顶位移的均方根（风是一阵一阵的，看平均晃动）
export function steadyAmp(b, tEnd = 400, dt = 1 / 200) {
  let s = [0, 0, 0, 0], sum = 0, n = 0;
  for (let t = 0; t < tEnd; t += dt) {
    s = step(s, t, dt, b);
    if (t > tEnd / 2) { sum += s[0] * s[0]; n++; }
  }
  return Math.sqrt(sum / n);
}
