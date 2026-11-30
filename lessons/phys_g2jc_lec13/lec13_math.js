// 第 13 讲物理计算核心（纯函数，全由真实物理方程解算，供交互实验台与 Node 单元测试共用）

export const TWO_PI = Math.PI * 2;
export const DEG = Math.PI / 180;

/**
 * 波的折射定律解算：sin(i)/sin(r) = v1/v2，跨介质频率 f 不变，波长比 = v2/v1
 * @param {number} iDeg 入射角（度，0 ~ 89）
 * @param {number} v1 介质 1 波速
 * @param {number} v2 介质 2 波速
 */
export function refractAngle(iDeg, v1, v2) {
  const sinI = Math.sin(iDeg * DEG);
  const sinR = sinI * (v2 / v1);
  if (Math.abs(sinR) >= 1) {
    return { iDeg, rDeg: 90, tir: true, vChanged: v1 !== v2, lamRatio: v2 / v1 };
  }
  const rDeg = Math.asin(sinR) / DEG;
  return { iDeg, rDeg, tir: false, vChanged: Math.abs(v1 - v2) > 1e-9, lamRatio: v2 / v1 };
}

/**
 * 惠更斯波面几何推导：两条间距为 beamW 的平行波线，1 先触界面，经过 Δt 后 2 触界面于 2'
 * 在同一时刻，波面 1' 与 2' 构成垂直于新波线的新波面，斜边 L = beamW / cos(i)
 */
export function huygensRefractGeom(iDeg, v1, v2, beamW = 140) {
  const radI = iDeg * DEG;
  const cosI = Math.max(0.08, Math.cos(radI));
  const L = beamW / cosI;
  const dt = (L * Math.sin(radI)) / v1;
  const x2 = v1 * dt;
  const x1 = v2 * dt;
  const ref = refractAngle(iDeg, v1, v2);
  return {
    iDeg,
    rDeg: ref.rDeg,
    tir: ref.tir,
    L,
    dt,
    x1,
    x2,
    sinRatio: ref.tir ? null : Math.sin(radI) / Math.max(1e-9, Math.sin(ref.rDeg * DEG)),
    velRatio: v1 / v2,
  };
}

/**
 * 2D 惠更斯次波叠加场（用于单缝衍射与障碍物衍射的实时物理场计算）
 * xWall 为挡板所在 x，点 (x, y) 在右侧区域时按缝口/上下边界采样次波相干叠加
 */
export function diffractionField(x, y, xWall, cy, width, lambda, phaseOffset = 0, mode = 'slit') {
  const k = TWO_PI / Math.max(8, lambda);
  if (x <= xWall) {
    return Math.cos(k * x - phaseOffset);
  }
  const dx = x - xWall;
  const half = width / 2;
  if (mode === 'slit') {
    const n = 13;
    let re = 0;
    let im = 0;
    const span = Math.max(4, width);
    for (let m = 0; m < n; m++) {
      const sy = cy - span / 2 + (span * (m + 0.5)) / n;
      const r = Math.hypot(dx, y - sy);
      const att = 1 / Math.sqrt(1 + r / 90);
      const ph = k * (xWall + r) - phaseOffset;
      re += att * Math.cos(ph);
      im += att * Math.sin(ph);
    }
    return re / n;
  }
  // obstacle 模式：几何阴影区由上下边缘次波绕射进入（Babinet 近似）
  const inShadow = Math.abs(y - cy) < half;
  const rTop = Math.hypot(dx, y - (cy - half));
  const rBot = Math.hypot(dx, y - (cy + half));
  const diffTop = (0.58 / Math.sqrt(1 + rTop / 65)) * Math.cos(k * (xWall + rTop) - phaseOffset);
  const diffBot = (0.58 / Math.sqrt(1 + rBot / 65)) * Math.cos(k * (xWall + rBot) - phaseOffset);
  if (inShadow) {
    // 障碍物越窄，上下边界次波进入阴影区越强；d >> lambda 时阴影中心衰减更快
    const shadowDepth = Math.max(0, half - Math.abs(y - cy));
    const reach = Math.exp(-shadowDepth / Math.max(18, lambda * 0.78));
    return (diffTop + diffBot) * reach;
  }
  const direct = Math.cos(k * x - phaseOffset);
  return 0.72 * direct + 0.28 * (diffTop + diffBot);
}

/**
 * 严格二维惠更斯-菲涅耳（瑞利-索末菲）衍射积分 + 精确巴比涅原理
 * - 小孔 (slit)：按 Δy <= λ/3.6 自适应密采样求和，含倾斜因子 (1+cosθ)/2 与二维 -π/4 菲涅耳相移；
 *   宽孔短波 (d >> λ) 时阴影区子波自动峰谷相消归零，窄孔长波 (d <= λ) 时同相绕满阴影。
 * - 障碍物 (obstacle)：精确巴比涅原理 ψ_obs = ψ_plane - ψ_slit，零人为衰减系数。
 */
export function diffractionRayleighField(x, y, xWall, cy, width, lambda, phaseOffset = 0, mode = 'slit') {
  const lam = Math.max(4, lambda);
  const k = TWO_PI / lam;
  if (x <= xWall) {
    return Math.cos(k * x - phaseOffset);
  }
  const dx = x - xWall;
  const w = Math.max(1, width);
  const n = Math.min(96, Math.max(20, Math.ceil((3.6 * w) / lam)));
  const dy = w / n;
  const y0 = cy - w * 0.5;
  const invSqrtLam = 1 / Math.sqrt(lam);
  const dxEff = Math.max(dx, dy * 0.55);
  let sum = 0;
  for (let m = 0; m < n; m++) {
    const sy = y0 + (m + 0.5) * dy;
    const dY = y - sy;
    const r = Math.hypot(dx, dY);
    const rAmp = Math.hypot(dxEff, dY);
    const obliquity = 0.5 * (1 + dx / Math.max(0.5, r));
    const ph = k * (xWall + r) - phaseOffset - Math.PI * 0.25;
    sum += (obliquity * invSqrtLam / Math.sqrt(rAmp)) * Math.cos(ph) * dy;
  }
  if (mode === 'slit') {
    return Math.max(-1.4, Math.min(1.4, sum));
  }
  const obs = Math.cos(k * x - phaseOffset) - sum;
  return Math.max(-1.4, Math.min(1.4, obs));
}

/**
 * 1D 高斯/钟形单脉冲位移 y(x)
 */
export function pulseValue(x, center, amp, halfW) {
  const u = (x - center) / halfW;
  if (Math.abs(u) >= 1) return 0;
  return amp * 0.5 * (1 + Math.cos(Math.PI * u));
}

/**
 * 1D 两列相向脉冲独立传播与矢量叠加
 * p1: { x0, v, amp, halfW }, p2: { x0, v, amp, halfW } (v 为有符号速度)
 */
export function superposePulses(x, t, p1, p2) {
  const y1 = pulseValue(x, p1.x0 + p1.v * t, p1.amp, p1.halfW);
  const y2 = pulseValue(x, p2.x0 + p2.v * t, p2.amp, p2.halfW);
  return { y1, y2, y: y1 + y2 };
}

/**
 * 1D 升余弦脉冲的空间导数 dy/dx
 */
export function pulseDerivX(x, center, amp, halfW) {
  const u = (x - center) / halfW;
  if (Math.abs(u) >= 1) return 0;
  return -amp * 0.5 * (Math.PI / halfW) * Math.sin(Math.PI * u);
}

/**
 * 1D 两列相向脉冲叠加（含质点竖直振动速度 vy = -v * dy/dx，满足同侧法与矢量叠加）
 */
export function superposePulsesWithVel(x, t, p1, p2) {
  const c1 = p1.x0 + p1.v * t;
  const c2 = p2.x0 + p2.v * t;
  const y1 = pulseValue(x, c1, p1.amp, p1.halfW);
  const y2 = pulseValue(x, c2, p2.amp, p2.halfW);
  const vy1 = -p1.v * pulseDerivX(x, c1, p1.amp, p1.halfW);
  const vy2 = -p2.v * pulseDerivX(x, c2, p2.amp, p2.halfW);
  return { y1, y2, y: y1 + y2, vy1, vy2, vy: vy1 + vy2 };
}

/**
 * 非对称"鲨鱼鳍"脉冲（C¹ 光滑：前陡后缓，用于验证波头先行与上下/左右翻转）
 * dir = 1 表示波头朝 +x；dir = -1 表示波头朝 -x
 */
export function asymPulseValue(x, center, amp, wFront, wBack, dir = 1) {
  const s = dir * (x - center);
  if (s >= 0 && s < wFront) {
    return amp * 0.5 * (1 + Math.cos(Math.PI * (s / wFront)));
  }
  if (s < 0 && s > -wBack) {
    return amp * 0.5 * (1 + Math.cos(Math.PI * (-s / wBack)));
  }
  return 0;
}

function asymPulseDerivX(x, center, amp, wFront, wBack, dir = 1) {
  const s = dir * (x - center);
  if (s >= 0 && s < wFront) {
    return -dir * amp * 0.5 * (Math.PI / wFront) * Math.sin(Math.PI * (s / wFront));
  }
  if (s < 0 && s > -wBack) {
    return dir * amp * 0.5 * (Math.PI / wBack) * Math.sin(Math.PI * (-s / wBack));
  }
  return 0;
}

/**
 * 绳端反射（死结固定端 / 活结自由端）精确镜像虚波叠加解算
 * 入射波 dir = +1，镜像虚波 dir = -1 位于 cMir = 2 * xWall - cIn
 */
export function boundaryReflectWave(x, t, { x0, xWall, v, amp, wFront, wBack, mode = 'fixed' }) {
  const cIn = x0 + v * t;
  const cMir = 2 * xWall - cIn;
  const ampMir = mode === 'fixed' ? -amp : amp;
  const yIn = asymPulseValue(x, cIn, amp, wFront, wBack, 1);
  const yMir = asymPulseValue(x, cMir, ampMir, wFront, wBack, -1);
  const sInWall = asymPulseDerivX(xWall, cIn, amp, wFront, wBack, 1);
  const sMirWall = asymPulseDerivX(xWall, cMir, ampMir, wFront, wBack, -1);
  // 墙面斜率：活结斜率恒为 0；死结处绳子受力向上拉墙 → 墙对绳反作用力沿 -dy/dx 方向
  const wallSlope = sInWall + sMirWall;
  const wallForce = mode === 'fixed' ? -wallSlope : 0;
  return { yIn, yMir, yReal: yIn + yMir, cIn, cMir, wallSlope, wallForce };
}

/**
 * 主动降噪（ANC）：外界噪声 y1 与同频反相抵消波 y2（带相位误差 phaseErr）叠加
 */
export function ancWave(x, t, amp = 1, k = 0.04, omega = 4.0, phaseErr = 0) {
  const ph = k * x - omega * t;
  const yNoise = amp * Math.sin(ph);
  const yAnti = amp * Math.sin(ph + Math.PI + phaseErr);
  const netAmp = 2 * amp * Math.abs(Math.sin(phaseErr / 2));
  return { yNoise, yAnti, yNet: yNoise + yAnti, netAmp };
}

/**
 * 2D 双波源干涉场判定：计算任意点 P(x, y) 的波程差、相位差、合振幅与强弱分类
 */
export function interferenceAt(x, y, s1, s2, lambda, inPhase = true, A1 = 1, A2 = 1) {
  const r1 = Math.hypot(x - s1.x, y - s1.y);
  const r2 = Math.hypot(x - s2.x, y - s2.y);
  const dr = Math.abs(r1 - r2);
  const ratio = dr / lambda;
  const baseShift = inPhase ? 0 : Math.PI;
  const dphi = TWO_PI * ratio + baseShift;
  const amp = Math.sqrt(Math.max(0, A1 * A1 + A2 * A2 + 2 * A1 * A2 * Math.cos(dphi)));
  const norm = Math.cos(dphi);
  let kind = 'mid';
  if (norm > 0.92) kind = 'strengthen';
  else if (norm < -0.92) kind = 'weaken';
  return { r1, r2, dr, ratio, dphi, amp, kind };
}

/**
 * 多普勒效应计算：
 * 约定 vObs > 0 表示观察者靠近波源，vSrc > 0 表示波源靠近观察者（单位均与 vWave 一致）
 */
export function dopplerCalc(f0, vWave, vObs = 0, vSrc = 0) {
  const mach = Math.abs(vSrc) / vWave;
  const supersonic = Math.abs(vSrc) >= vWave;
  const lam0 = vWave / f0;
  const lamFront = Math.max(0, (vWave - vSrc) / f0);
  const lamBack = (vWave + vSrc) / f0;
  let fObs;
  if (supersonic && vSrc >= vWave) {
    // 波源以超音速追赶并超越自己发出的波前（到达前听不到，到达瞬间音爆）
    fObs = Infinity;
  } else {
    fObs = ((vWave + vObs) / (vWave - vSrc)) * f0;
  }
  const machAngleDeg = supersonic ? Math.asin(vWave / Math.abs(vSrc)) / DEG : null;
  return { f0, fObs, lam0, lamFront, lamBack, mach, supersonic, machAngleDeg };
}

/**
 * 练 6-2 圆周运动声源沿 OP 径向速度分量与接收频率判定
 * thetaDeg: 0 在最右(D), 90 在最上(A, 逆时针时沿 -x 指向左方 P), 180 最左(B), 270 最下(C)
 */
export function circularDoppler(f0, vWave, omega, R, thetaDeg, obsLeft = true) {
  const th = thetaDeg * DEG;
  const speed = omega * R;
  // 逆时针速度矢量 (-sin θ, cos θ)；观察者在远方 -x 处（靠近方向为 -x）
  const vx = -speed * Math.sin(th);
  const vTowardObs = obsLeft ? -vx : vx;
  const res = dopplerCalc(f0, vWave, 0, vTowardObs);
  return { thetaDeg, vTowardObs, fObs: res.fObs, rel: Math.abs(vTowardObs) < 1e-6 ? 'equal' : vTowardObs > 0 ? 'higher' : 'lower' };
}

/**
 * 2D 惠更斯环形子波源复振幅分量 (re, im)：供静态预计算 + 相位旋转实现 60fps 实时动画
 */
export function huygensRingComplex(x, y, cx, cy, ringR, nSources, lambda, waveR) {
  const k = TWO_PI / Math.max(8, lambda);
  const sig = Math.max(8, lambda * 0.62);
  let re = 0, im = 0;
  for (let m = 0; m < nSources; m++) {
    const a = (TWO_PI * m) / nSources;
    const ux = Math.cos(a), uy = Math.sin(a);
    const sx = cx + ringR * ux, sy = cy + ringR * uy;
    const dx = x - sx, dy = y - sy;
    const r = Math.hypot(dx, dy);
    if (r < 3) continue;
    const cosOut = (dx * ux + dy * uy) / r;
    const dirW = Math.pow(Math.max(0, cosOut), 1.3);
    const dr = r - waveR;
    const env = Math.exp(-0.5 * (dr / sig) * (dr / sig)) * Math.min(1, r / 12);
    const ph = k * dr;
    re += dirW * env * Math.cos(ph);
    im += dirW * env * Math.sin(ph);
  }
  // 以切点处实际相干叠加包络幅值（~sqrt(nSources) 量级）作平滑归一化，使外沿包络峰接近 ±1.0
  const norm = Math.max(1.2, Math.sqrt(nSources) * 0.36);
  return { re: re / norm, im: im / norm };
}

/**
 * 2D 惠更斯环形子波源叠加场：外沿包络处峰峰加强（接近 ±1），内侧交错区峰谷互消抚平（接近 0）
 */
export function huygensRingField(x, y, cx, cy, ringR, nSources, lambda, waveR, phaseOffset = 0) {
  const { re, im } = huygensRingComplex(x, y, cx, cy, ringR, nSources, lambda, waveR);
  return Math.max(-1.2, Math.min(1.2, re * Math.cos(phaseOffset) + im * Math.sin(phaseOffset)));
}

/**
 * 惠更斯探针采样：给定圆环波源与探针 P(px, py)，返回 P 处代表两列子波参数与峰谷叠加结论
 */
export function huygensProbeSample(px, py, cx, cy, ringR, nSources, lambda, waveR, phase = 0) {
  const k = TWO_PI / Math.max(8, lambda);
  const dist = Math.hypot(px - cx, py - cy);
  const envR = ringR + waveR;
  const onEnvelope = Math.abs(dist - envR) <= lambda * 0.36;

  // 在连续波面环上密集采样（至少 72 点），真实反映连续惠更斯波面的干涉配对
  const nSample = Math.max(72, nSources);
  const items = [];
  for (let m = 0; m < nSample; m++) {
    const a = (TWO_PI * m) / nSample;
    const sx = cx + ringR * Math.cos(a);
    const sy = cy + ringR * Math.sin(a);
    const r = Math.hypot(px - sx, py - sy);
    items.push({ m, sx, sy, r, drWave: r - waveR });
  }
  const sortedByEnv = [...items].sort((u, v) => Math.abs(u.drWave) - Math.abs(v.drWave));
  const s1 = sortedByEnv[0];

  let s2 = sortedByEnv[1] || s1;
  if (onEnvelope) {
    // 外沿包络：相邻子波源同步抵达外沿，几乎同相加强
    s2 = sortedByEnv.find(it => it.m !== s1.m && Math.abs(it.r - s1.r) < lambda * 0.16) || s2;
  } else {
    // 内侧交错区：取与 s1 路程差最接近 λ/2 的另一颗同侧有效子波源（峰谷互消）
    let bestScore = Infinity;
    for (const it of items) {
      if (it.m === s1.m) continue;
      if (Math.abs(it.drWave) > lambda * 1.15) continue;
      const diff = Math.abs(Math.abs(it.r - s1.r) - lambda * 0.5);
      if (diff < bestScore) { bestScore = diff; s2 = it; }
    }
  }

  const r1 = s1.r, r2 = s2.r;
  const dr = Math.abs(r1 - r2);
  const halfLamRatio = dr / (lambda * 0.5);
  const p1 = k * (r1 - waveR) - phase;
  const p2 = k * (r2 - waveR) - phase;
  const y1 = Math.cos(p1);
  const y2 = Math.cos(p2);
  const ySum = y1 + y2;
  const amp = Math.hypot(Math.cos(k * r1) + Math.cos(k * r2), Math.sin(k * r1) + Math.sin(k * r2));
  const kind = onEnvelope || amp > 1.55 ? 'strengthen' : (amp < 0.75 || (!onEnvelope && Math.abs(halfLamRatio - 1) < 0.45)) ? 'cancel' : 'mid';
  return { dist, envR, onEnvelope, k, r1, r2, dr, halfLamRatio, s1, s2, y1, y2, ySum, amp, kind };
}

/**
 * 衍射阴影区路程差探针：计算缝/障碍物上下沿到探针 P(px, py) 的最大路程差及是否凑出半波长 (λ/2) 互消
 */
export function diffractionShadowProbe(px, py, xWall, cy, width, lambda, mode = 'slit') {
  const half = Math.max(4, width / 2);
  const sTop = { x: xWall, y: cy - half };
  const sBot = { x: xWall, y: cy + half };
  const sU = { x: xWall, y: cy - half * 0.5 };
  const sL = { x: xWall, y: cy + half * 0.5 };
  const rTop = Math.hypot(px - sTop.x, py - sTop.y);
  const rBot = Math.hypot(px - sBot.x, py - sBot.y);
  const rU = Math.hypot(px - sU.x, py - sU.y);
  const rL = Math.hypot(px - sL.x, py - sL.y);
  const drMax = Math.abs(rTop - rBot);
  const drPair = Math.abs(rU - rL);
  const halfLamCount = drMax / Math.max(1e-6, lambda * 0.5);
  const inShadow = mode === 'slit' ? Math.abs(py - cy) > half : Math.abs(py - cy) < half;
  const canCancel = mode === 'slit' ? drMax >= lambda * 0.5 : width >= lambda * 1.1;
  return { rTop, rBot, drMax, drPair, halfLamCount, canCancel, inShadow, sTop, sBot, sU, sL };
}

/**
 * 单次振动子波脉冲核：u ∈ (0, 1) 内先出波峰 (+, 0 < u < 0.5) 再出波谷 (-, 0.5 < u < 1)，严格零均值
 */
export function huygensPulseWavelet(u) {
  if (u <= 0 || u >= 1) return 0;
  return Math.sin(TWO_PI * u) * Math.pow(Math.sin(Math.PI * u), 0.35);
}

/**
 * 2D 惠更斯环形单脉冲子波叠加场（带惠更斯-菲涅耳倾斜因子 (1+cosθ)/2）：
 *   - nSrc 较小时（如 6）：外沿可切出包络，但内部子波圆无法互消、起伏明显
 *   - nSrc 较大时（如 72）：外沿同相峰峰加强，内部峰谷积分互消抚平近 0
 */
export function huygensPulseRingNorm(ringR, subR, nSrc, lam) {
  if (subR <= 0 || nSrc <= 0) return 1;
  const invLam = 1 / lam;
  const r0 = lam * 0.9;
  const refR = ringR + subR - 0.25 * lam;
  let ref = 0;
  for (let m = 0; m < nSrc; m++) {
    const a = (TWO_PI * m) / nSrc;
    const nx = Math.cos(a), ny = Math.sin(a);
    const sx = ringR * nx, sy = ringR * ny;
    const dx = refR - sx, dy = -sy;
    const d = Math.hypot(dx, dy);
    const u = (subR - d) * invLam;
    if (u <= 0 || u >= 1) continue;
    const cosT = d > 1e-6 ? (dx * nx + dy * ny) / d : 1;
    ref += 0.5 * (1 + cosT) * huygensPulseWavelet(u) / Math.sqrt(1 + d / r0);
  }
  return Math.max(0.18, Math.abs(ref));
}

export function huygensPulseRingField(x, y, cx, cy, ringR, subR, nSrc, lam, preNorm = 0) {
  if (subR <= 0 || nSrc <= 0) return 0;
  let sum = 0;
  const invLam = 1 / lam;
  const r0 = lam * 0.9;
  for (let m = 0; m < nSrc; m++) {
    const a = (TWO_PI * m) / nSrc;
    const nx = Math.cos(a), ny = Math.sin(a);
    const sx = cx + ringR * nx, sy = cy + ringR * ny;
    const dx = x - sx, dy = y - sy;
    const d = Math.hypot(dx, dy);
    const u = (subR - d) * invLam;
    if (u <= 0 || u >= 1) continue;
    const cosT = d > 1e-6 ? (dx * nx + dy * ny) / d : 1;
    const obliq = 0.5 * (1 + cosT);
    if (obliq <= 1e-4) continue;
    sum += obliq * huygensPulseWavelet(u) / Math.sqrt(1 + d / r0);
  }
  const norm = preNorm > 0 ? preNorm : huygensPulseRingNorm(ringR, subR, nSrc, lam);
  return Math.max(-1.25, Math.min(1.25, sum / norm));
}

/**
 * 2D 惠更斯平面波单脉冲子波叠加场（竖排 nSrc 颗子波源，向右外法线 (+1, 0) 推进 subR）
 */
export function huygensPulsePlaneNorm(yMin, yMax, subR, nSrc, lam) {
  if (subR <= 0 || nSrc <= 0) return 1;
  const invLam = 1 / lam;
  const r0 = lam * 0.9;
  const span = yMax - yMin;
  const yMid = 0.5 * (yMin + yMax);
  const refDx = subR - 0.25 * lam;
  let ref = 0;
  for (let m = 0; m < nSrc; m++) {
    const sy = nSrc === 1 ? yMid : yMin + (m / (nSrc - 1)) * span;
    const dy = yMid - sy;
    const d = Math.hypot(refDx, dy);
    const u = (subR - d) * invLam;
    if (u <= 0 || u >= 1) continue;
    const cosT = d > 1e-6 ? refDx / d : 1;
    ref += 0.5 * (1 + cosT) * huygensPulseWavelet(u) / Math.sqrt(1 + d / r0);
  }
  return Math.max(0.18, Math.abs(ref));
}

export function huygensPulsePlaneField(x, y, xSrc, yMin, yMax, subR, nSrc, lam, preNorm = 0) {
  if (subR <= 0 || nSrc <= 0) return 0;
  let sum = 0;
  const invLam = 1 / lam;
  const r0 = lam * 0.9;
  const span = yMax - yMin;
  const yMid = 0.5 * (yMin + yMax);
  for (let m = 0; m < nSrc; m++) {
    const sy = nSrc === 1 ? yMid : yMin + (m / (nSrc - 1)) * span;
    const dx = x - xSrc, dy = y - sy;
    const d = Math.hypot(dx, dy);
    const u = (subR - d) * invLam;
    if (u <= 0 || u >= 1) continue;
    const cosT = d > 1e-6 ? dx / d : 1;
    const obliq = 0.5 * (1 + cosT);
    if (obliq <= 1e-4) continue;
    sum += obliq * huygensPulseWavelet(u) / Math.sqrt(1 + d / r0);
  }
  const norm = preNorm > 0 ? preNorm : huygensPulsePlaneNorm(yMin, yMax, subR, nSrc, lam);
  return Math.max(-1.25, Math.min(1.25, sum / norm));
}

/**
 * 1D 相向简谐波列叠加（用于「稳定干涉条件」上下双轨对照：同频稳定驻波包络 vs 异频/相位漂移不稳定）
 * @param {number} x 空间坐标（如 [-20, 20]）
 * @param {number} t 传播时间（t=0 时两列波停在 xL0 左侧与 xR0 右侧，中间平直）
 */
export function cond1DWave(x, t, {
  lamL = 8,
  lamR = 8,
  ampL = 3,
  ampR = 3,
  v = 4,
  xL0 = 0,
  xR0 = 8,
  phaseR = 0,
} = {}) {
  const frontL = xL0 + v * t;
  const frontR = xR0 - v * t;
  const y1 = x <= frontL ? ampL * Math.sin((TWO_PI / lamL) * (x - frontL)) : 0;
  const y2 = x >= frontR ? ampR * Math.sin((TWO_PI / lamR) * (x - frontR) + phaseR) : 0;
  return { y1, y2, y: y1 + y2, overlap: x <= frontL && x >= frontR };
}
