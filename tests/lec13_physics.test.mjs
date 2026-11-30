import test from 'node:test';
import assert from 'node:assert/strict';
import {
  refractAngle,
  huygensRefractGeom,
  huygensRingField,
  huygensProbeSample,
  huygensPulseRingField,
  huygensPulsePlaneField,
  diffractionField,
  diffractionRayleighField,
  diffractionShadowProbe,
  superposePulses,
  superposePulsesWithVel,
  asymPulseValue,
  boundaryReflectWave,
  ancWave,
  interferenceAt,
  cond1DWave,
  dopplerCalc,
  circularDoppler,
} from '../lessons/phys_g2jc_lec13/lec13_math.js';

test('折射定律：斜射满足 sin(i)/sin(r) = v1/v2，垂直入射角度 0 但波速波长改变', () => {
  const r1 = refractAngle(30, 340, 170);
  assert.equal(r1.tir, false);
  assert.ok(Math.abs(Math.sin(r1.iDeg * Math.PI / 180) / Math.sin(r1.rDeg * Math.PI / 180) - 2) < 1e-9);
  assert.equal(r1.lamRatio, 0.5);

  const perp = refractAngle(0, 340, 1500);
  assert.equal(perp.rDeg, 0);
  assert.equal(perp.vChanged, true);
  assert.ok(Math.abs(perp.lamRatio - 1500 / 340) < 1e-9);

  const g = huygensRefractGeom(45, 300, 200, 120);
  assert.ok(Math.abs(g.sinRatio - g.velRatio) < 1e-9);
});

test('衍射场：窄缝/长波比大缝/短波更容易绕射进阴影区', () => {
  // 中心轴 y=200 外偏离点 (x=320, y=310) 处，窄缝(宽40, λ=60)的衍射强度应显著强于宽缝(宽220, λ=25)
  const narrow = Math.abs(diffractionField(320, 310, 150, 200, 40, 60, 0, 'slit'));
  const wide = Math.abs(diffractionField(320, 310, 150, 200, 220, 25, 0, 'slit'));
  assert.ok(narrow > wide, `expected narrow=${narrow} > wide=${wide}`);
});

test('真实瑞利-索末菲与巴比涅衍射：宽障/宽孔深阴影区自动抵消趋近 0，窄障/窄孔绕入显著', () => {
  const rms = (fn) => {
    let s = 0;
    const N = 16;
    for (let p = 0; p < N; p++) {
      const v = fn((p / N) * Math.PI * 2);
      s += v * v;
    }
    return Math.sqrt(s / N);
  };
  const lam = 8;
  // 1. 障碍物正后方中心 (dx=32, y=cy)：满振幅平面波 RMS = 1/√2 ≈ 0.707；
  //    宽障碍物 d=56 (7λ) 阴影深处振幅远小于窄障碍物 d=7 (<λ)
  const obsWide = rms(ph => diffractionRayleighField(82, 60, 50, 60, 56, lam, ph, 'obstacle'));
  const obsNarrow = rms(ph => diffractionRayleighField(82, 60, 50, 60, 7, lam, ph, 'obstacle'));
  assert.ok(obsWide < 0.22, `expected wide obstacle shadow rms=${obsWide} < 0.22`);
  assert.ok(obsNarrow > 0.48, `expected narrow obstacle shadow rms=${obsNarrow} > 0.48`);
  assert.ok(obsNarrow > obsWide * 2.5, `expected obsNarrow=${obsNarrow} > 2.5 * obsWide=${obsWide}`);

  // 2. 小孔：同一大偏角阴影点 (dx=40, dy=48, θ≈50°)，宽孔 d=56 (7λ) 阴影/主轴比极低，窄孔 d=4 (0.5λ) 绕射显著
  const slitWideAxis = rms(ph => diffractionRayleighField(90, 60, 50, 60, 56, lam, ph, 'slit'));
  const slitWideShadow = rms(ph => diffractionRayleighField(90, 108, 50, 60, 56, lam, ph, 'slit'));
  const slitNarrowAxis = rms(ph => diffractionRayleighField(90, 60, 50, 60, 4, lam, ph, 'slit'));
  const slitNarrowShadow = rms(ph => diffractionRayleighField(90, 108, 50, 60, 4, lam, ph, 'slit'));
  const wideRatio = slitWideShadow / slitWideAxis;
  const narrowRatio = slitNarrowShadow / slitNarrowAxis;
  assert.ok(wideRatio < 0.15, `wide ratio=${wideRatio}`);
  assert.ok(narrowRatio > 0.45, `narrow ratio=${narrowRatio}`);
  assert.ok(narrowRatio > wideRatio * 3.5, `expected narrowRatio=${narrowRatio} > 3.5 * wideRatio=${wideRatio}`);
});

test('波的叠加：满足矢量叠加与独立性，主动降噪 Δφ=π 归零而延迟偏离时放大', () => {
  const p1 = { x0: 0, v: 1, amp: 2, halfW: 0.2 };
  const p2 = { x0: 1.2, v: -1, amp: -2, halfW: 0.2 };
  const meet = superposePulses(0.6, 0.6, p1, p2);
  assert.equal(meet.y1, 2);
  assert.equal(meet.y2, -2);
  assert.equal(meet.y, 0);

  const after = superposePulses(1.0, 1.0, p1, p2);
  assert.equal(after.y1, 2);
  assert.equal(after.y2, 0);

  const ancZero = ancWave(10, 0.5, 3, 0.04, 4, 0);
  assert.ok(Math.abs(ancZero.yNet) < 1e-12);
  assert.ok(Math.abs(ancZero.netAmp) < 1e-12);

  const ancBad = ancWave(10, 0.5, 3, 0.04, 4, Math.PI);
  assert.equal(ancBad.netAmp, 6);
});

test('波的干涉：同相与反相波程差判定（含练3-2、练4-2）', () => {
  const s1 = { x: -20, y: 0 };
  const s2 = { x: 20, y: 0 };
  const lam = 10;
  // 中垂线 x=0, Δr=0：同相加倍，反相抵消
  const midSame = interferenceAt(0, 30, s1, s2, lam, true, 2, 2);
  assert.equal(midSame.kind, 'strengthen');
  assert.ok(Math.abs(midSame.amp - 4) < 1e-9);

  const midOpp = interferenceAt(0, 30, s1, s2, lam, false, 2, 2);
  assert.equal(midOpp.kind, 'weaken');
  assert.ok(Math.abs(midOpp.amp) < 1e-9);

  // 练3-2：x_Q=0.8m，波源 x1=-0.2m, x2=1.2m，λ=0.4m → Δr=0.6m=1.5λ 减弱；x_M=0.5m → Δr=0 加强
  const qRes = interferenceAt(0.8, 0, { x: -0.2, y: 0 }, { x: 1.2, y: 0 }, 0.4, true, 2, 2);
  assert.equal(qRes.kind, 'weaken');
  const mRes = interferenceAt(0.5, 0, { x: -0.2, y: 0 }, { x: 1.2, y: 0 }, 0.4, true, 2, 2);
  assert.equal(mRes.kind, 'strengthen');
  assert.ok(Math.abs(mRes.amp - 4) < 1e-9);
});

test('多普勒效应：人动与源动公式不对称、音障马赫锥及练6-2圆周声源', () => {
  const dObs = dopplerCalc(600, 340, 34, 0);
  const dSrc = dopplerCalc(600, 340, 0, 34);
  assert.ok(Math.abs(dObs.fObs - 660) < 1e-6);
  assert.ok(Math.abs(dSrc.fObs - (600 * 340) / 306) < 1e-6);
  assert.notEqual(Math.round(dObs.fObs * 100), Math.round(dSrc.fObs * 100));

  const boom = dopplerCalc(600, 340, 0, 425); // 1.25 Mach
  assert.equal(boom.supersonic, true);
  assert.ok(Math.abs(boom.machAngleDeg - Math.asin(0.8) * 180 / Math.PI) < 1e-6);

  // 练6-2：A(90°)靠近 >600；B(180°)、D(0°)径向速度 0 等于600；C(270°)远离 <600
  assert.equal(circularDoppler(600, 340, 20, 0.8, 90).rel, 'higher');
  assert.equal(circularDoppler(600, 340, 20, 0.8, 180).rel, 'equal');
  assert.equal(circularDoppler(600, 340, 20, 0.8, 270).rel, 'lower');
  assert.equal(circularDoppler(600, 340, 20, 0.8, 0).rel, 'equal');
});

test('惠更斯环形子波场：外沿包络峰峰加强显著强于内侧交错区，探针能分辨加强与互消抚平', () => {
  const cx = 484, cy = 521, ringR = 165, nSrc = 36, lam = 46, waveR = 105;
  // 在一个完整相位周期内取外沿包络点与内侧交错点的最大绝对振幅对比
  let envMax = 0, inMax = 0;
  for (let i = 0; i < 16; i++) {
    const ph = (i / 16) * Math.PI * 2;
    envMax = Math.max(envMax, Math.abs(huygensRingField(cx + 270, cy, cx, cy, ringR, nSrc, lam, waveR, ph)));
    inMax = Math.max(inMax, Math.abs(huygensRingField(cx + 195, cy + 25, cx, cy, ringR, nSrc, lam, waveR, ph)));
  }
  assert.ok(envMax > 0.6 && envMax > inMax * 2.2, `expected envMax=${envMax} >> inMax=${inMax}`);

  const pOut = huygensProbeSample(cx + 270, cy, cx, cy, ringR, nSrc, lam, waveR, 0);
  assert.equal(pOut.onEnvelope, true);
  assert.equal(pOut.kind, 'strengthen');
  assert.ok(pOut.amp > 1.7, `expected outer amp > 1.7, got ${pOut.amp}`);

  const pIn = huygensProbeSample(cx + 206, cy + 42, cx, cy, ringR, nSrc, lam, waveR, 0);
  assert.equal(pIn.onEnvelope, false);
  assert.equal(pIn.kind, 'cancel');
  assert.ok(pIn.amp < 0.75, `expected interior amp < 0.75, got ${pIn.amp}`);
});

test('衍射阴影区路程差探针：宽缝短波可凑出 ≥λ/2 互消，窄缝长波凑不出 <λ/2 绕满阴影', () => {
  const wide = diffractionShadowProbe(820, 285, 574, 504, 260, 28, 'slit');
  assert.equal(wide.inShadow, true);
  assert.ok(wide.drMax >= 14, `expected wide drMax >= 14, got ${wide.drMax}`);
  assert.equal(wide.canCancel, true);

  const narrow = diffractionShadowProbe(820, 285, 574, 504, 44, 96, 'slit');
  assert.equal(narrow.inShadow, true);
  assert.ok(narrow.drMax < 48, `expected narrow drMax < 48, got ${narrow.drMax}`);
  assert.equal(narrow.canCancel, false);
});

test('叠加抵消瞬间质点速度与能量守恒：等大反相脉冲重叠时位移归零但合速度为两倍非零', () => {
  const p1 = { x0: 200, v: 200, amp: 100, halfW: 100 };
  const p2 = { x0: 1000, v: -200, amp: -100, halfW: 100 };
  // t = 2.0s 时两波心均位于 x = 600，完全抵消
  const center = superposePulsesWithVel(600, 2.0, p1, p2);
  assert.ok(Math.abs(center.y) < 1e-9);
  assert.ok(Math.abs(center.vy) < 1e-9);

  // 右坡 x = 650：波1(向右)前坡上质点向上振(+)，波2(向左,负脉冲)右坡质点亦向上振(+) → 合速度为两倍
  const rightSlope = superposePulsesWithVel(650, 2.0, p1, p2);
  assert.ok(Math.abs(rightSlope.y) < 1e-9, `expected y=0, got ${rightSlope.y}`);
  assert.ok(rightSlope.vy > 100, `expected positive vy at x=650, got ${rightSlope.vy}`);
  assert.ok(Math.abs(rightSlope.vy - 2 * rightSlope.vy1) < 1e-9);

  // 左坡 x = 550：反对称，合速度向下(-)
  const leftSlope = superposePulsesWithVel(550, 2.0, p1, p2);
  assert.ok(Math.abs(leftSlope.y) < 1e-9);
  assert.ok(Math.abs(leftSlope.vy + rightSlope.vy) < 1e-9);
});

test('死结与活结边界反射：非对称脉冲、死结恒零倒立、活结达2A正立且波头均在最前', () => {
  // 非对称脉冲：前陡后缓（wFront < wBack）
  assert.ok(asymPulseValue(120, 100, 100, 40, 120, 1) < asymPulseValue(80, 100, 100, 40, 120, 1));

  const cfg = { x0: 200, xWall: 900, v: 200, amp: 100, wFront: 40, wBack: 140 };
  // 1) 死结固定端：任意时刻墙面位移恒为 0；撞墙中段存在墙对绳反作用力
  for (const t of [3.3, 3.5, 3.7, 4.5]) {
    const wall = boundaryReflectWave(900, t, { ...cfg, mode: 'fixed' });
    assert.ok(Math.abs(wall.yReal) < 1e-9, `fixed wall yReal should be 0 at t=${t}, got ${wall.yReal}`);
  }
  const hitWall = boundaryReflectWave(900, 3.4, { ...cfg, mode: 'fixed' });
  assert.ok(hitWall.wallForce > 0, 'wave crest hitting fixed wall should pull wall up / wall pull rope down');

  // 2) 活结自由端：波峰 t=3.5s 抵墙时振幅达 2A，且端点切线斜率为 0
  const freePeak = boundaryReflectWave(900, 3.5, { ...cfg, mode: 'free' });
  assert.ok(Math.abs(freePeak.yReal - 200) < 1e-9, `free wall peak should be 2A=200, got ${freePeak.yReal}`);
  assert.ok(Math.abs(freePeak.wallSlope) < 1e-9, `free wall slope should be 0, got ${freePeak.wallSlope}`);
  assert.equal(freePeak.wallForce, 0);

  // 3) 完全反射后（t = 5.0s, cMir = 2*900 - (200+1000) = 600）：波头朝左（cMir - 30 比 cMir + 30 更先落回0）
  const fixedReflHead = boundaryReflectWave(570, 5.0, { ...cfg, mode: 'fixed' }).yReal;
  const fixedReflTail = boundaryReflectWave(630, 5.0, { ...cfg, mode: 'fixed' }).yReal;
  assert.ok(fixedReflHead < 0 && fixedReflTail < 0, 'fixed reflection should be inverted');
  assert.ok(Math.abs(fixedReflHead) < Math.abs(fixedReflTail), 'steep wave front must lead on the left');

  const freeReflHead = boundaryReflectWave(570, 5.0, { ...cfg, mode: 'free' }).yReal;
  const freeReflTail = boundaryReflectWave(630, 5.0, { ...cfg, mode: 'free' }).yReal;
  assert.ok(freeReflHead > 0 && freeReflTail > 0, 'free reflection should remain upright');
  assert.ok(freeReflHead < freeReflTail, 'steep wave front must lead on the left');
});

test('1D 稳定干涉条件对照：同频形成固定波腹(2A)与波节(0)，异频振幅随时间漂移不稳', () => {
  // t = 0 相遇前：中间平直区 (0, 8) 位移全为 0
  assert.equal(cond1DWave(4, 0, { lamL: 8, lamR: 8 }).y, 0);
  // 同频重叠后 (t >= 2s)：x=2 为固定波腹(峰达 6)，x=4 为固定波节(恒为 0)
  let peakNode = 0, peakAnti = 0;
  for (let i = 0; i <= 40; i++) {
    const t = 2.0 + i * 0.1;
    peakNode = Math.max(peakNode, Math.abs(cond1DWave(4, t, { lamL: 8, lamR: 8, ampL: 3, ampR: 3 }).y));
    peakAnti = Math.max(peakAnti, Math.abs(cond1DWave(2, t, { lamL: 8, lamR: 8, ampL: 3, ampR: 3 }).y));
  }
  assert.ok(peakNode < 1e-9, `same-freq node at x=4 should stay 0, got ${peakNode}`);
  assert.ok(Math.abs(peakAnti - 6) < 0.05, `same-freq antinode at x=2 should reach 6, got ${peakAnti}`);

  // 异频重叠后 (lamL=10, lamR=8)：x=4 不再是固定波节，能出现显著振幅
  let diffNodeMax = 0;
  for (let i = 0; i <= 60; i++) {
    const t = 2.5 + i * 0.12;
    diffNodeMax = Math.max(diffNodeMax, Math.abs(cond1DWave(4, t, { lamL: 10, lamR: 8, ampL: 4, ampR: 3 }).y));
  }
  assert.ok(diffNodeMax > 5.0, `diff-freq at x=4 should fluctuate wildly, got ${diffNodeMax}`);
});

test('惠更斯单脉冲子波叠加：稀疏 6 点内部起伏剧烈，加密至 72/48 点后内部峰谷互消抚平、仅外沿包络显著', () => {
  const ringR = 68, subR = 175, lam = 64;
  const scanRing = nSrc => {
    let envPeak = 0, envTrough = 0, innerMax = 0;
    for (let r = 0; r <= 270; r += 6) {
      const z = huygensPulseRingField(r, 0, 0, 0, ringR, subR, nSrc, lam);
      if (r >= ringR + subR - lam && r <= ringR + subR) {
        envPeak = Math.max(envPeak, z);
        envTrough = Math.min(envTrough, z);
      } else if (r >= ringR + 10 && r <= ringR + subR - lam - 12) {
        innerMax = Math.max(innerMax, Math.abs(z));
      }
    }
    return { envPeak, envTrough, innerMax };
  };
  const sparse = scanRing(6);
  const dense = scanRing(72);
  assert.ok(sparse.innerMax > 0.7, `sparse n=6 innerMax=${sparse.innerMax} should remain bumpy`);
  assert.ok(dense.envPeak > 0.9 && dense.envTrough < -0.6, `dense outer envelope should keep clear crest & trough`);
  assert.ok(dense.innerMax < sparse.innerMax * 0.35 && dense.innerMax < 0.3, `dense n=72 innerMax=${dense.innerMax} should flatten`);

  let pSparseIn = 0, pDenseIn = 0, pDenseEnv = 0;
  for (let x = 20; x <= 200; x += 6) {
    const zs = huygensPulsePlaneField(x, 0, 0, -240, 240, 180, 6, lam);
    const zd = huygensPulsePlaneField(x, 0, 0, -240, 240, 180, 48, lam);
    if (x >= 180 - lam && x <= 180) pDenseEnv = Math.max(pDenseEnv, Math.abs(zd));
    else if (x <= 180 - lam - 12) {
      pSparseIn = Math.max(pSparseIn, Math.abs(zs));
      pDenseIn = Math.max(pDenseIn, Math.abs(zd));
    }
  }
  assert.ok(pSparseIn > 0.7 && pDenseEnv > 0.9 && pDenseIn < 0.25);
});
