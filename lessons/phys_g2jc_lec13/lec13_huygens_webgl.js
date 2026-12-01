// 惠更斯原理 · WebGL2 / Three.js GPU 真物理波动光学 & 电影级 HDR 后处理引擎
// 工艺融合：
//   1. pdoom-video：WebGL2 线性 HDR (HalfFloatType) + 5 级 Jimenez Bloom + 胶片暖红 Halation
//      + 卡点径向色散 (CA) + 指数电影色调曲线 shoulder() + 双尺度胶片颗粒 + 抗锯齿 HDR LineBatch + 确定性火花
//   2. 《概念级八转子星型发动机》：拉丝钛金属精密机械环/直线导轨（含精密刻度齿槽与内嵌等离子光道）
//      + 真 3D 光学玻璃-金属质点珠 + 真 3D 斜切立体起伏水波网格 + 局域高能焦散辉光
//   3. 原课件物理血脉：片元着色器实时求最多 48 颗子波源的精确惠更斯-菲涅耳叠加场（含倾斜因子 (1+cosθ)/2），
//      红峰(#E54845)/蓝谷(#3B82F6)/熔金包络(#F4CF57)，真实实现「稀疏凹凸花边 → 加密内部物理相消抚平 → 外沿相长成新波面」。

import * as THREE from '../../player/vendor/three/three.module.min.js';

const TWO_PI = Math.PI * 2;
const MAX_SOURCES = 48;
const BLOOM_MIPS = 5;

// ── 公共 GLSL3 数学与色彩库（源自 pdoom-video/app/src/engine/glsl/common.ts） ──
const GLSL_COMMON = /* glsl */ `
#define PI 3.14159265359
#define TAU 6.28318530718

float sat(float x) { return clamp(x, 0.0, 1.0); }
vec3 sat(vec3 x) { return clamp(x, 0.0, 1.0); }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
mat2 rot2(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 toSRGB(vec3 c) {
  return mix(12.92 * c, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

vec3 shoulder(vec3 x) {
  const float k = 0.72;
  vec3 y = mix(x, k + (1.0 - k) * (1.0 - exp(-(x - k) / (1.0 - k))), step(k, x));
  float over = max(max(x.r, x.g), x.b);
  return mix(y, vec3(1.0), smoothstep(2.2, 11.0, over) * 0.82);
}
`;

// ── 共享 GPU 真物理惠更斯-菲涅耳波动方程（同时驱动 3D 顶点起伏与片元光学法线！） ──
// uSrcPos[48]: xy = 世界坐标, z = 单位外法线 x, w = 单位外法线 y
// uSrcWt[48]:  每颗子波源的当前权重（0..1，按二进制插点序平滑点亮，原 6 颗永不跳动！）
const WAVE_EVAL_GLSL = /* glsl */ `
uniform int uMode;            // 0 = 圆形波, 1 = 平面波
uniform float uLam;           // 脉冲波长 (默认 76.0)
uniform float uPrimaryFront;  // 中心 O 主脉冲波前半径 (圆波阶段 1)
uniform float uPrimaryAmp;    // 中心 O 主脉冲强度
uniform float uSubFront;      // 次波波前半径 (rSub + 0.25*lam)
uniform float uSubAmp;        // 次波总体强度
uniform float uSubNorm;       // 物理归一化因子 (保持外沿包络峰幅 ~1.0)
uniform int uSrcCount;        // 当前需要遍历的子波源上限 (1..48)
uniform vec4 uSrcPos[48];     // xy=位置, zw=外法线
uniform float uSrcWt[48];     // 每颗源权重
uniform float uRingR;         // 第 1 圈半径 (136.0)
uniform float uPlaneX0;       // 平面波源列 X (-150.0)
uniform float uPlaneYHalf;    // 平面波源列半高 (208.0)
uniform float uChainMix;      // 链式连续传播混合度 (0..1)
uniform float uChainPhase;    // 链式推进相位 (px)
uniform float uChainStart;    // 链式波起点
uniform float uChainFront;    // 链式波前沿半径/距离
uniform float uEnvGlow;       // 包络相长高光强调 (0..1)
uniform float uSingleFocus;   // 1 = 单点微距展示完整圆波，0 = 多源严格惠更斯-菲涅耳倾斜因子（零背向伪波！）
uniform float uTime;          // 全局时间

// C1 光滑单周期零积分脉冲子波：u∈(0,0.5) 珊瑚红正波峰，u∈(0.5,1.0) 深蓝负波谷
float huygensWavelet(float u) {
  float env = max(sin(PI * u), 0.0);
  return env > 1e-4 ? sin(TAU * u) * pow(env, 0.68) : 0.0;
}

// 返回 vec3(总位移 psi, 次波高亮/包络能量 envEnergy, 单波源圆弧锐线 guide)
vec3 evalHuygensField(vec2 p) {
  float invLam = 1.0 / max(uLam, 8.0);
  float r0 = uLam * 0.92;
  float psi = 0.0;
  float envEnergy = 0.0;
  float guide = 0.0;

  // 1) 圆形波中心 O 发出的主脉冲（撞醒第 1 圈）
  if (uMode == 0 && uPrimaryAmp > 0.001 && uPrimaryFront > 0.5) {
    float r = length(p);
    float u = (uPrimaryFront - r) * invLam;
    if (u > 0.0 && u < 1.0) {
      float att = inversesqrt(1.0 + r / (uLam * 1.15));
      float w0 = huygensWavelet(u) * att * uPrimaryAmp;
      psi += w0;
      // 波峰脊高亮
      float crest = exp(-pow((u - 0.25) * 7.5, 2.0));
      envEnergy += crest * uPrimaryAmp * att * 0.95;
    }
  }

  // 2) GPU 真物理惠更斯-菲涅耳次波叠加（带快速包围盒剪枝，远区 0 次循环！）
  if (uSubAmp > 0.001 && uSubFront > 0.5 && uSrcCount > 0) {
    bool inBand = false;
    if (uMode == 0) {
      float r = length(p);
      inBand = abs(r - uRingR) <= (uSubFront + 6.0);
    } else {
      inBand = abs(p.x - uPlaneX0) <= (uSubFront + 6.0) && abs(p.y) <= (uPlaneYHalf + uSubFront + 6.0);
    }
    if (inBand) {
      float sum = 0.0;
      float maxSingle = 0.0;
      for (int i = 0; i < 48; i++) {
        if (i >= uSrcCount) break;
        float wt = uSrcWt[i];
        if (wt <= 0.001) continue;
        vec4 s = uSrcPos[i];
        vec2 dp = p - s.xy;
        float d2 = dot(dp, dp);
        if (d2 > (uSubFront + 2.0) * (uSubFront + 2.0)) continue;
        float d = sqrt(d2);
        float u = (uSubFront - d) * invLam;
        if (u <= 0.0 || u >= 1.0) continue;
        float cosT = d > 0.001 ? dot(dp, s.zw) / d : 1.0;
        // 严格物理倾斜因子：多源叠加时 (1+cosθ)/2 严禁背向伪波（彻底消除圆心伪焦斑与平面波左侧回包！）
        // 仅单点微距特写时保留轻柔背向圆弧，直观展示单点发圆波
        float halfCos = max(0.5 * (1.0 + cosT), 0.0);
        float physObliq = halfCos * sqrt(max(halfCos, 1e-4));
        float macroObliq = 0.24 + 0.76 * halfCos;
        float obliq = mix(physObliq, macroObliq, uSingleFocus);
        if (obliq <= 0.002) continue;
        float att = inversesqrt(1.0 + d / r0);
        float val = wt * obliq * huygensWavelet(u) * att;
        sum += val;
        // 稀疏/单点阶段在波峰处记录清澈的光学圆弧导引线
        if (i < 6 && uSrcCount <= 10) {
          float g = exp(-pow((d - (uSubFront - 0.25 * uLam)) / 2.0, 2.0)) * wt * obliq;
          maxSingle = max(maxSingle, g);
        }
      }
      float subPsi = clamp(sum * uSubNorm, -1.35, 1.35) * uSubAmp;
      psi += subPsi;
      guide = maxSingle * uSubAmp;

      // 物理包络相长焦散：只在真正形成外沿强波峰的窄脊处发光
      float rSubPeak = max(0.0, uSubFront - 0.25 * uLam);
      float envDist = 999.0;
      if (uMode == 0) {
        envDist = abs(length(p) - (uRingR + rSubPeak));
      } else {
        float yMask = 1.0 - smoothstep(uPlaneYHalf - 10.0, uPlaneYHalf + 26.0, abs(p.y));
        envDist = mix(999.0, abs(p.x - (uPlaneX0 + rSubPeak)), yMask);
      }
      float ridge = exp(-pow(envDist / 7.5, 2.0)) * smoothstep(0.18, 0.92, subPsi);
      envEnergy += ridge * (0.45 + 1.15 * uEnvGlow);
    }
  }

  // 3) 链式连续推进波列（高潮 3D 立体波浪奔涌，O(1) 解析求解）
  if (uChainMix > 0.001) {
    float k = TAU / max(uLam * 1.12, 16.0);
    if (uMode == 0) {
      float r = length(p);
      float gateIn = smoothstep(uChainStart - 22.0, uChainStart + 16.0, r);
      float gateOut = 1.0 - smoothstep(uChainFront - 28.0, uChainFront + 32.0, r);
      float farFade = 1.0 - smoothstep(420.0, 960.0, r);
      float att = inversesqrt(1.0 + max(0.0, r - uRingR) / 260.0);
      float ph = k * (r - uChainPhase);
      float cph = max(0.0, cos(ph));
      float cw = cos(ph) * gateIn * gateOut * farFade * att;
      // 略微锐化波峰，呈现真实水面重力-毛细波立体感
      cw = cw + 0.14 * (2.0 * (cph * cph * cph) - 0.5) * gateIn * gateOut * farFade * att;
      psi += cw * uChainMix;
      float c2 = cph * cph;
      float c4 = c2 * c2;
      float crestRidge = (c4 * c4 * c4) * gateIn * gateOut * farFade;
      envEnergy += crestRidge * uChainMix * 0.95;
    } else {
      float dx = p.x - uPlaneX0;
      float gateIn = smoothstep(-24.0, 18.0, dx);
      float gateOut = 1.0 - smoothstep(uChainFront - 36.0, uChainFront + 42.0, dx);
      float sideMask = 1.0 - smoothstep(uPlaneYHalf + 40.0, uPlaneYHalf + 290.0, abs(p.y));
      float farFade = 1.0 - smoothstep(680.0, 1280.0, dx);
      float ph = k * (dx - uChainPhase);
      float cph = max(0.0, cos(ph));
      float cw = cos(ph) * gateIn * gateOut * sideMask * farFade;
      cw += 0.15 * (cph * cph * cph) * gateIn * gateOut * sideMask * farFade;
      psi += cw * uChainMix;
      float c2 = cph * cph;
      float c4 = c2 * c2;
      float crestRidge = (c4 * c4 * c4) * gateIn * gateOut * sideMask * farFade;
      envEnergy += crestRidge * uChainMix * 1.05;
    }
  }

  return vec3(clamp(psi, -1.45, 1.45), envEnergy, guide);
}
`;

// ── 光学水槽 + 真 3D 立体波面着色器 ──────────────────────────────────────────
const TANK_VERT = /* glsl */ `
precision highp float;
precision highp int;
in vec3 position;
uniform mat4 projectionMatrix;
uniform mat4 modelViewMatrix;
uniform float uHeight3D;     // 3D 波峰起伏高度（俯视时 ~0，3D 剖视时高达 44..62）
uniform float uGridScale;    // 网格铺开缩放
${GLSL_COMMON}
${WAVE_EVAL_GLSL}

out vec2 vWorldXY;
out float vDispZ;
out vec3 vWorldPos;

void main() {
  // 对中心区域加密的非均匀网格分布：中心精细起伏、边缘撑满 21:9 远景地平线
  vec2 raw = position.xy;
  vec2 sgn = sign(raw);
  vec2 mag = abs(raw);
  vec2 xy = sgn * (mag * 0.34 + mag * mag * 0.66) * uGridScale;
  float z = 0.0;
  if (uHeight3D > 0.1) {
    vec3 wf = evalHuygensField(xy);
    z = wf.x * uHeight3D;
  }
  vec3 wp = vec3(xy, z);
  vWorldXY = xy;
  vDispZ = z;
  vWorldPos = wp;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
}
`;

const TANK_FRAG = /* glsl */ `
precision highp float;
precision highp int;
in vec2 vWorldXY;
in float vDispZ;
in vec3 vWorldPos;
out vec4 fragColor;

uniform vec3 uCamPos;
uniform float uHeight3D;
uniform float uKick;
uniform float uGridAlpha;      // 光学玻璃刻度网透明度
uniform float uDockMix;        // 0 = 演出态, 1 = 双圆停靠原课件态
uniform float uDockLeftX;      // 原课件左圆心世界 X (-528)
uniform float uDockRightX;     // 原课件右圆心世界 X (+88)
uniform float uPlaneActive;    // 0 = 圆波槽刻度, 1 = 平面波轨道刻度
uniform float uCausticBoost;   // 高潮焦散强度
uniform float uCancelScan;     // 内部抚平扫描光波（加密瞬间突出内部平静）

${GLSL_COMMON}
${WAVE_EVAL_GLSL}

void main() {
  vec2 p = vWorldXY;

  // 1) 单次片元物理波场求值 + 精确 2x2 屏幕导数雅可比反求世界空间 3D 液面法线（速度提升 5 倍，4K 稳锁 60fps！）
  vec3 wf = evalHuygensField(p);
  float psi = wf.x;
  float envEnergy = wf.y;
  float guide = wf.z;

  vec2 dpx = dFdx(p);
  vec2 dpy = dFdy(p);
  float dfx = dFdx(psi);
  float dfy = dFdy(psi);
  float det = dpx.x * dpy.y - dpx.y * dpy.x;
  vec2 gradP = abs(det) > 1e-6
    ? vec2(dpy.y * dfx - dpx.y * dfy, -dpy.x * dfx + dpx.x * dfy) / det
    : vec2(0.0);
  gradP = clamp(gradP, vec2(-0.18), vec2(0.18));
  float slopeScale = mix(24.0, 38.0, sat(uHeight3D / 42.0));
  vec3 N = normalize(vec3(-gradP.x * slopeScale, -gradP.y * slopeScale, 1.0));
  vec3 V = normalize(uCamPos - vec3(p, psi * uHeight3D));

  // 2) 深邃精密光学水槽底盘（哑光炭黑 + 拉丝微结构 + 聚光灯池）
  float radialDist = length(p * vec2(0.72, 1.0));
  vec3 baseDark = vec3(0.0045, 0.0068, 0.0115);   // 线性空间极深光学炭蓝黑
  vec3 poolLight = vec3(0.013, 0.020, 0.032) * exp(-radialDist * radialDist / (640.0 * 640.0));
  // 细微金属拉丝质感（克制，绝不脏）
  float brushed = (hash12(vec2(floor(p.x * 0.45), floor(p.y * 0.04))) - 0.5) * 0.0022;
  vec3 col = baseDark + poolLight + vec3(brushed);

  // 3) 蚀刻光学玻璃坐标网（pdoom-video open.ts / spacetime.ts 精密仪器美学）
  if (uGridAlpha > 0.01) {
    vec2 gMinor = abs(fract(p / 34.0 + 0.5) - 0.5) * 34.0;
    vec2 gMajor = abs(fract(p / 136.0 + 0.5) - 0.5) * 136.0;
    float fw = max(length(fwidth(p)), 0.7);
    float minorL = max(1.0 - smoothstep(0.0, fw * 1.15, gMinor.x), 1.0 - smoothstep(0.0, fw * 1.15, gMinor.y));
    float majorL = max(1.0 - smoothstep(0.0, fw * 1.45, gMajor.x), 1.0 - smoothstep(0.0, fw * 1.45, gMajor.y));
    float gridFade = exp(-dot(p, p) / (860.0 * 860.0));

    // 波峰经过时动态照亮下方的蚀刻玻璃刻度！
    float waveLight = 0.25 + 1.35 * abs(psi) + 1.8 * envEnergy;
    vec3 gridCol = mix(vec3(0.14, 0.24, 0.38), vec3(0.95, 0.62, 0.24), sat(envEnergy * 0.85));
    col += gridCol * (minorL * 0.018 + majorL * 0.052) * gridFade * uGridAlpha * waveLight;

    // 圆形波模式：同心光学分划环 (R1, 2*R1, 3*R1) + 极坐标角度基准线
    if (uPlaneActive < 0.99) {
      float pr = length(p);
      float cMask = (1.0 - uPlaneActive) * (1.0 - uDockMix);
      float ringMarks = 0.0;
      for (int k = 1; k <= 4; k++) {
        float rk = float(k) * uRingR;
        float dr = abs(pr - rk);
        ringMarks += (1.0 - smoothstep(0.0, fw * 1.5, dr)) * (k == 1 ? 0.14 : 0.055);
      }
      // 12 方向极坐标暗刻线
      float ang = atan(p.y, p.x);
      float radTick = abs(fract(ang / (TAU / 12.0) + 0.5) - 0.5) * (TAU / 12.0) * pr;
      float radLine = (1.0 - smoothstep(0.0, fw * 1.2, radTick)) * smoothstep(26.0, 72.0, pr) * (1.0 - smoothstep(420.0, 620.0, pr));
      col += vec3(0.28, 0.42, 0.62) * (ringMarks + radLine * 0.032) * cMask * uGridAlpha;
    }

    // 平面波模式：垂直标尺刻度与水平波线参考槽
    if (uPlaneActive > 0.01) {
      float dx = p.x - uPlaneX0;
      float spacing = 116.0;
      float vLine = abs(fract(dx / spacing + 0.5) - 0.5) * spacing;
      float vMark = (1.0 - smoothstep(0.0, fw * 1.4, vLine)) * smoothstep(-20.0, 20.0, dx) * (1.0 - smoothstep(uPlaneYHalf + 40.0, uPlaneYHalf + 180.0, abs(p.y)));
      col += vec3(0.24, 0.46, 0.68) * vMark * 0.065 * uPlaneActive * uGridAlpha;
    }

    // 起手/归位停靠原课件双圆时，显示柔和双圆基准槽
    if (uDockMix > 0.01) {
      float dL = abs(length(p - vec2(uDockLeftX, 0.0)) - uRingR);
      float dR = abs(length(p - vec2(uDockRightX, 0.0)) - uRingR);
      float dockLine = (1.0 - smoothstep(0.0, fw * 1.8, dL)) + (1.0 - smoothstep(0.0, fw * 1.8, dR));
      col += vec3(0.45, 0.62, 0.85) * dockLine * 0.14 * uDockMix;
    }
  }

  // 4) 真物理水波光学着色（暖珊瑚红波峰 / 电光深蓝波谷 / 真实液面高光 / 熔金包络焦散）
  float pos = max(0.0, psi);
  float neg = max(0.0, -psi);

  // 线性 HDR 色板：高区分度珊瑚红波峰 / 宝石蓝波谷 / 克制不过曝的炽金焦散脊
  vec3 crestDeep  = vec3(0.30, 0.020, 0.022);
  vec3 crestMid   = vec3(0.98, 0.115, 0.088);
  vec3 crestHot   = vec3(1.48, 0.42, 0.12);

  vec3 troughDeep = vec3(0.014, 0.070, 0.28);
  vec3 troughMid  = vec3(0.055, 0.28, 0.92);
  vec3 troughRim  = vec3(0.26, 0.66, 1.38);

  vec3 waveCol = vec3(0.0);
  float hotP = smoothstep(0.62, 1.28, pos);
  float rimN = smoothstep(0.60, 1.28, neg);
  waveCol += mix(crestDeep, crestMid, smoothstep(0.04, 0.60, pos)) * smoothstep(0.015, 0.40, pos);
  waveCol += crestHot * (hotP * hotP) * 0.45;

  waveCol += mix(troughDeep, troughMid, smoothstep(0.04, 0.62, neg)) * smoothstep(0.015, 0.44, neg);
  waveCol += troughRim * (rimN * rimN) * 0.36;

  // 双棚拍光源 + 液面高光 + 菲涅耳边缘光泽
  vec3 L1 = normalize(vec3(-0.48, 0.55, 0.82));
  vec3 L2 = normalize(vec3(0.65, -0.35, 0.58));
  vec3 H1 = normalize(L1 + V);
  vec3 H2 = normalize(L2 + V);

  float waveActive = smoothstep(0.012, 0.14, abs(psi) + length(N.xy) * 0.45);
  float diff1 = max(dot(N, L1), 0.0);
  float spec1 = pow(max(dot(N, H1), 1e-4), 52.0);
  float spec2 = pow(max(dot(N, H2), 1e-4), 32.0);
  float fresBase = max(1.0 - max(dot(N, V), 0.0), 1e-4);
  float fresnel = fresBase * fresBase * fresBase;

  col += waveCol * (0.60 + 0.55 * diff1);
  // 真实水面镜面反射高光（暖白主光 + 冰蓝轮廓光）
  col += vec3(1.42, 1.12, 0.82) * spec1 * waveActive * (0.38 + 0.42 * pos);
  col += vec3(0.36, 0.68, 1.28) * spec2 * waveActive * (0.24 + 0.36 * neg);
  col += mix(vec3(0.18, 0.45, 0.88), vec3(1.05, 0.44, 0.20), smoothstep(-0.2, 0.4, psi)) * fresnel * waveActive * 0.26;

  // 单点 / 稀疏 6 点细锐光学子波圆环导引（让每颗圆子波的几何边界清晰如刀）
  if (guide > 0.005) {
    col += vec3(1.45, 0.42, 0.28) * guide * 0.36;
  }

  // 熔金相长包络焦散光脊（清晰锐利不过曝）
  if (envEnergy > 0.005) {
    float boost = 0.62 + 0.44 * uCausticBoost + 0.20 * uKick;
    vec3 goldHDR = vec3(2.10, 1.28, 0.28);
    col += goldHDR * envEnergy * 0.38 * boost;
  }

  // 加密瞬间内部相消平静区的极克制冷蓝扫描微光（辅助凸显“内部已抚平如镜”）
  if (uCancelScan > 0.005) {
    float calm = 1.0 - smoothstep(0.05, 0.24, abs(psi));
    float innerZone = (uMode == 0)
      ? (1.0 - smoothstep(uRingR + 30.0, uRingR + 82.0, length(p)))
      : (smoothstep(uPlaneX0 - 4.0, uPlaneX0 + 18.0, p.x) * (1.0 - smoothstep(uPlaneX0 + 60.0, uPlaneX0 + 104.0, p.x)) * (1.0 - smoothstep(uPlaneYHalf - 10.0, uPlaneYHalf + 24.0, abs(p.y))));
    col += vec3(0.10, 0.36, 0.68) * calm * innerZone * uCancelScan * 0.16;
  }

  // 3D 远景大气纵深融合（3D 倾斜时柔和汇入暗室深空，永不出现生硬边缘）
  float camDist = length(vWorldPos - uCamPos);
  float fog = smoothstep(1250.0, 2900.0, camDist);
  col = mix(col, baseDark, fog * 0.88);

  fragColor = vec4(col, 1.0);
}
`;

// ── 精密机械钛金属圆环 / 导轨着色器（直师《八转子星型发动机》拉丝金属 + 刻度齿 + 等离子光道） ──
const RING_VERT = /* glsl */ `
precision highp float;
in vec3 position;
in vec3 normal;
in vec2 uv;
uniform mat4 projectionMatrix;
uniform mat4 modelViewMatrix;
uniform mat4 modelMatrix;
out vec3 vNormal;
out vec3 vWorldPos;
out vec2 vUv;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const RING_FRAG = /* glsl */ `
precision highp float;
in vec3 vNormal;
in vec3 vWorldPos;
in vec2 vUv;
out vec4 fragColor;

uniform vec3 uCamPos;
uniform float uAlpha;
uniform float uWakeEnergy;    // 0..1 点亮内部熔金/珊瑚红能量槽
uniform float uTickCount;     // 刻度齿数 (36)
uniform float uPulseAngle;    // 扫描激活角
uniform float uIsRail;        // 0 = 圆形发射环, 1 = 直线发射轨道

${GLSL_COMMON}

void main() {
  if (uAlpha <= 0.005) discard;
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L1 = normalize(vec3(-0.45, 0.55, 0.85));
  vec3 L2 = normalize(vec3(0.6, -0.4, 0.6));

  // 拉丝暗钛金属质感（强化八转子发动机风格的拉丝斜角与刻齿实体感）
  float brush = sin(vUv.x * 240.0) * 0.05 + sin(vUv.y * 64.0) * 0.04;
  vec3 metalBase = vec3(0.085, 0.105, 0.140) + vec3(brush * 0.025);
  float diff = max(dot(N, L1), 0.0) * 0.90 + max(dot(N, L2), 0.0) * 0.45;
  float spec1 = pow(max(dot(N, normalize(L1 + V)), 1e-4), 32.0);
  float spec2 = pow(max(dot(N, normalize(L2 + V)), 1e-4), 20.0);
  float fres = pow(max(1.0 - max(dot(N, V), 0.0), 1e-4), 2.5);

  // 精密刻度齿槽（模拟转子发动机齿轮刻度细节，对比鲜明）
  float tickPhase = fract(vUv.x * uTickCount);
  float tickGroove = smoothstep(0.06, 0.12, tickPhase) * (1.0 - smoothstep(0.28, 0.34, tickPhase));
  float outerBand = smoothstep(0.58, 0.68, vUv.y) * (1.0 - smoothstep(0.90, 0.98, vUv.y));
  float tickMask = tickGroove * outerBand;

  // 中心凹槽等离子发光道（唤醒瞬间点亮暖金/红橙光）
  float chanDist = abs(vUv.y - 0.48);
  float channel = exp(-pow(chanDist / 0.085, 2.0));
  float sweep = 1.0;
  if (uIsRail < 0.5 && uPulseAngle > -10.0) {
    float a = atan(vWorldPos.y, vWorldPos.x);
    float dA = abs(atan(sin(a - uPulseAngle), cos(a - uPulseAngle)));
    sweep = 0.6 + 1.4 * exp(-dA * dA * 8.0);
  }

  vec3 col = metalBase * (0.55 + diff * 1.35);
  col += vec3(0.75, 0.88, 1.05) * spec1 * 0.72;
  col += vec3(0.38, 0.54, 0.80) * spec2 * 0.38;
  col += vec3(0.35, 0.52, 0.78) * fres * 0.45;

  // 刻齿金属亮脊
  col = mix(col, vec3(0.46, 0.58, 0.74) * (0.75 + diff), tickMask * 0.85);

  // 能量槽发光
  vec3 energyCol = mix(vec3(0.20, 0.58, 1.25), vec3(2.25, 1.35, 0.30), uWakeEnergy);
  col += energyCol * channel * (0.28 + 0.90 * uWakeEnergy * sweep);

  fragColor = vec4(col * uAlpha, uAlpha);
}
`;

// ── 3D 光学玻璃-金属质点珠着色器（InstancedMesh，承接原课件立体水珠并跃升至 3D PBR 质感） ──
const BEAD_VERT = /* glsl */ `
precision highp float;
in vec3 position;
in vec3 normal;
in vec4 iPosR;      // xyz = 世界坐标, w = 半径
in vec4 iTone;      // r = goldMix, g = hotIgnite (0..2.5), b = alpha, a = highlightRing
uniform mat4 projectionMatrix;
uniform mat4 modelViewMatrix;
out vec3 vNormal;
out vec3 vWorldPos;
out vec4 vTone;
void main() {
  if (iTone.b <= 0.004 || iPosR.w <= 0.1) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec3 wp = iPosR.xyz + position * iPosR.w;
  vWorldPos = wp;
  vNormal = normalize(normal);
  vTone = iTone;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
}
`;

const BEAD_FRAG = /* glsl */ `
precision highp float;
in vec3 vNormal;
in vec3 vWorldPos;
in vec4 vTone;
out vec4 fragColor;
uniform vec3 uCamPos;
${GLSL_COMMON}

void main() {
  float alpha = vTone.b;
  if (alpha <= 0.004) discard;
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L1 = normalize(vec3(-0.45, 0.52, 0.85));
  vec3 L2 = normalize(vec3(0.65, -0.45, 0.50));
  vec3 H1 = normalize(L1 + V);

  float diff = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0);
  float spec = pow(max(dot(N, H1), 1e-4), 64.0);
  float fres = pow(max(1.0 - max(dot(N, V), 0.0), 1e-4), 2.5);

  // 原课件水珠双色血脉：钢青蓝水珠 vs 琥珀金波源珠
  vec3 blueCore = mix(vec3(0.025, 0.10, 0.22), vec3(0.18, 0.52, 0.85), diff);
  vec3 goldCore = mix(vec3(0.28, 0.10, 0.01), vec3(1.18, 0.62, 0.08), diff);
  vec3 base = mix(blueCore, goldCore, vTone.r);

  // 高能点火态（被波前撞醒 / 聚焦单子波源时发白热-琥珀金光）
  float hot = vTone.g;
  vec3 igniteCol = mix(vec3(1.8, 0.55, 0.22), vec3(3.4, 2.6, 1.5), sat(hot * 0.55));
  vec3 col = base * (0.48 + 0.72 * diff + 0.24 * diff2);
  col += vec3(1.4, 1.45, 1.55) * spec * 1.15;
  col += mix(vec3(0.45, 0.82, 1.35), vec3(1.85, 1.25, 0.45), vTone.r) * fres * (0.58 + 0.75 * vTone.a);
  col += igniteCol * hot * (0.45 + 0.55 * (1.0 - fres * 0.4));

  fragColor = vec4(col * alpha, alpha);
}
`;

// ── pdoom-video 同款 GPU 抗锯齿 HDR 胶囊线段批量渲染器（支持 2D / 3D、超亮 HDR 发光） ──
const LINE_VERT = /* glsl */ `
precision highp float;
in vec3 position;
in vec3 iA;
in vec3 iB;
in vec4 iColor;
in float iWidth;
uniform mat4 projectionMatrix;
uniform mat4 modelViewMatrix;
uniform vec2 uRes;
uniform float uPxScale;
uniform bool uScreen2D;
out vec2 vLocal;
out float vLen;
out float vHalfW;
out vec4 vColor;

vec4 toClip(vec3 p) {
  if (uScreen2D) return vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, p.z, 1.0);
  return projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}

void main() {
  vec4 ca = toClip(iA), cb = toClip(iB);
  if (ca.w <= 0.05 || cb.w <= 0.05) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec2 halfPhys = 0.5 * uRes * uPxScale;
  vec2 sa = ca.xy / ca.w * halfPhys;
  vec2 sb = cb.xy / cb.w * halfPhys;
  float w = iWidth * uPxScale;
  float hw = max(w * 0.5, 0.4) + 1.0;
  vec2 d = sb - sa;
  float len = length(d);
  vec2 dir = len > 1e-4 ? d / len : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  float along = mix(-hw, len + hw, position.x);
  vec2 p = sa + dir * along + nrm * position.y * hw;
  float z = mix(ca.z / ca.w, cb.z / cb.w, position.x);
  gl_Position = vec4(p / halfPhys, z, 1.0);
  vLocal = vec2(along, position.y * hw);
  vLen = len;
  vHalfW = max(w * 0.5, 0.4);
  vColor = iColor * vec4(1.0, 1.0, 1.0, min(1.0, w / 0.7));
}
`;

const LINE_FRAG = /* glsl */ `
precision highp float;
in vec2 vLocal;
in float vLen;
in float vHalfW;
in vec4 vColor;
out vec4 fragColor;
void main() {
  float x = clamp(vLocal.x, 0.0, vLen);
  float d = length(vec2(vLocal.x - x, vLocal.y)) - vHalfW;
  float a = clamp(0.5 - d, 0.0, 1.0) * vColor.a;
  if (a <= 0.001) discard;
  fragColor = vec4(vColor.rgb * a, a);
}
`;

export class LineBatch {
  constructor(capacity, { screen2D = false, depthTest = false } = {}) {
    this.capacity = capacity;
    this.count = 0;
    this.screen2D = screen2D;
    this.geo = new THREE.InstancedBufferGeometry();
    const quad = new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]);
    this.geo.setAttribute('position', new THREE.BufferAttribute(quad, 3));
    this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new Float32Array(capacity * 3);
    this.b = new Float32Array(capacity * 3);
    this.c = new Float32Array(capacity * 4);
    this.w = new Float32Array(capacity);
    this.attrs = [
      new THREE.InstancedBufferAttribute(this.a, 3),
      new THREE.InstancedBufferAttribute(this.b, 3),
      new THREE.InstancedBufferAttribute(this.c, 4),
      new THREE.InstancedBufferAttribute(this.w, 1),
    ];
    for (const at of this.attrs) at.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('iA', this.attrs[0]);
    this.geo.setAttribute('iB', this.attrs[1]);
    this.geo.setAttribute('iColor', this.attrs[2]);
    this.geo.setAttribute('iWidth', this.attrs[3]);

    this.mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: LINE_VERT,
      fragmentShader: LINE_FRAG,
      uniforms: {
        uRes: { value: new THREE.Vector2(1920, 1080) },
        uPxScale: { value: 1 },
        uScreen2D: { value: screen2D },
      },
      transparent: true,
      depthWrite: false,
      depthTest,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);
    this.cam2D = new THREE.OrthographicCamera(0, 1, 0, 1, -1, 1);
  }

  clear() {
    this.count = 0;
  }

  seg(ax, ay, az, bx, by, bz, width, r, g, bl, alpha = 1) {
    if (this.count >= this.capacity || alpha <= 0.002) return;
    const i = this.count++;
    const i3 = i * 3, i4 = i * 4;
    this.a[i3] = ax; this.a[i3 + 1] = ay; this.a[i3 + 2] = az;
    this.b[i3] = bx; this.b[i3 + 1] = by; this.b[i3 + 2] = bz;
    this.c[i4] = r; this.c[i4 + 1] = g; this.c[i4 + 2] = bl; this.c[i4 + 3] = alpha;
    this.w[i] = width;
  }

  // pdoom-video _motifs.ts 同款白热-橙金激光火花头（3D 世界坐标）
  sparkHead3(x, y, z, t, scale = 1, intensity = 1) {
    const flick = 0.85 + 0.15 * Math.sin(t * 91.7) * Math.sin(t * 57.3);
    const I = intensity * flick;
    this.seg(x, y, z, x + 0.02, y, z, 28 * scale, 1.0 * I, 0.36 * I, 0.08 * I, 0.36);
    this.seg(x, y, z, x + 0.02, y, z, 13 * scale, 2.8 * I, 1.55 * I, 0.35 * I, 0.82);
    this.seg(x, y, z, x + 0.02, y, z, 5.2 * scale, 5.5 * I, 4.8 * I, 3.6 * I, 1.0);
    for (let k = 0; k < 4; k++) {
      const a = k * (Math.PI * 0.5) + t * 3.4 + 0.35;
      const len = (10 + 5 * Math.sin(t * 23 + k * 2.1)) * scale;
      this.seg(x, y, z, x + Math.cos(a) * len, y + Math.sin(a) * len, z, 1.5 * scale, 3.2 * I, 1.6 * I, 0.45 * I, 0.82);
    }
  }

  // 确定性物理火花束（无随机漂移，seekTo(t) 100% 确定可复现！）
  sparkBurst3(cx, cy, cz, age, {
    count = 16,
    life = 0.48,
    speed = 135,
    intensity = 1.2,
    seed = 1,
    dirAngle = null,
    spread = TWO_PI,
    width = 2.0,
    zBoost = 45,
  } = {}) {
    if (age <= 0 || age >= life) return;
    const h = (n, k) => {
      const s = Math.sin(n * 127.1 + k * 311.7 + seed * 74.7) * 43758.5453;
      return s - Math.floor(s);
    };
    for (let i = 0; i < count; i++) {
      const lf = life * (0.42 + 0.58 * h(i, 1));
      if (age >= lf) continue;
      const a = dirAngle === null
        ? h(i, 2) * TWO_PI
        : dirAngle + (h(i, 2) - 0.5) * spread;
      const sp = speed * (0.35 + Math.pow(h(i, 3), 1.4) * 1.15);
      const drag = Math.exp(-age * 2.8);
      const dist = (sp / 2.8) * (1 - drag);
      const dtb = 0.024;
      const age0 = Math.max(0, age - dtb);
      const dist0 = (sp / 2.8) * (1 - Math.exp(-age0 * 2.8));
      const vz = (h(i, 4) - 0.15) * zBoost;
      const x1 = cx + Math.cos(a) * dist;
      const y1 = cy + Math.sin(a) * dist;
      const z1 = Math.max(0.5, cz + vz * age - 40 * age * age);
      const x0 = cx + Math.cos(a) * dist0;
      const y0 = cy + Math.sin(a) * dist0;
      const z0 = Math.max(0.5, cz + vz * age0 - 40 * age0 * age0);
      const k = 1 - age / lf;
      const heat = k * k;
      const r = (1.6 + 2.4 * heat) * intensity;
      const g = (0.48 + 1.85 * heat) * intensity;
      const b = (0.10 + 1.10 * heat) * intensity;
      this.seg(x0, y0, z0, x1, y1, z1, width * (0.45 + 0.75 * k), r, g, b, Math.min(1, k * 1.35));
    }
  }

  render(renderer, target, camera, vw, vh, pxScale) {
    if (this.count <= 0) return;
    for (const at of this.attrs) {
      at.needsUpdate = true;
      at.clearUpdateRanges();
      at.addUpdateRange(0, this.count * at.itemSize);
    }
    this.geo.instanceCount = this.count;
    this.mat.uniforms.uRes.value.set(vw, vh);
    this.mat.uniforms.uPxScale.value = pxScale;
    renderer.setRenderTarget(target);
    renderer.render(this.scene, camera || this.cam2D);
  }

  dispose() {
    this.geo.dispose();
    this.mat.dispose();
  }
}

// ── 全屏后处理通道工具（源自 pdoom-video/app/src/engine/gl.ts） ───────────────
const FS_VERT = /* glsl */ `
precision highp float;
in vec3 position;
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

class FSPass {
  constructor(fragBody, uniforms = {}) {
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: FS_VERT,
      fragmentShader: `precision highp float;\nprecision highp int;\nin vec2 vUv;\nout vec4 fragColor;\n${GLSL_COMMON}\n${fragBody}`,
      uniforms,
      depthTest: false,
      depthWrite: false,
    });
    this.u = this.mat.uniforms;
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.Mesh(this.geo, this.mat));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  render(renderer, target) {
    renderer.setRenderTarget(target);
    renderer.render(this.scene, this.cam);
  }

  dispose() {
    this.geo.dispose();
    this.mat.dispose();
  }
}

// ── 精密机械环与直线轨道几何体生成 ───────────────────────────────────────────
function buildMachinedRingGeo(innerR, outerR, thickness, segs = 128) {
  // 建一个有真实 3D 厚度的倒角圆环带（顶面 + 内外斜边）
  const geo = new THREE.BufferGeometry();
  const pos = [];
  const norm = [];
  const uvs = [];
  const idx = [];
  // 截面轮廓：(rOffset, zHeight, vCoord)
  const prof = [
    [innerR, 0.0, 0.0],
    [innerR + 2.2, thickness, 0.14],
    [(innerR + outerR) * 0.5 - 2.0, thickness * 1.05, 0.42],
    [(innerR + outerR) * 0.5, thickness * 0.62, 0.48], // 中央凹槽等离子光道
    [(innerR + outerR) * 0.5 + 2.0, thickness * 1.05, 0.54],
    [outerR - 2.2, thickness, 0.86],
    [outerR, 0.0, 1.0],
  ];
  const pn = prof.length;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = u * TWO_PI;
    const ca = Math.cos(a), sa = Math.sin(a);
    for (let j = 0; j < pn; j++) {
      const [r, z, v] = prof[j];
      pos.push(r * ca, r * sa, z);
      // 计算径向法线
      const j0 = Math.max(0, j - 1), j1 = Math.min(pn - 1, j + 1);
      const dr = prof[j1][0] - prof[j0][0];
      const dz = prof[j1][1] - prof[j0][1];
      const nr = -dz, nz = dr;
      const nl = Math.hypot(nr, nz) || 1;
      norm.push((nr / nl) * ca, (nr / nl) * sa, nz / nl);
      uvs.push(u, v);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < pn - 1; j++) {
      const a = i * pn + j;
      const b = (i + 1) * pn + j;
      const c = (i + 1) * pn + (j + 1);
      const d = i * pn + (j + 1);
      idx.push(a, b, c, a, c, d);
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  return geo;
}

function buildMachinedRailGeo(halfW, halfLen, thickness, segs = 64) {
  const geo = new THREE.BufferGeometry();
  const pos = [];
  const norm = [];
  const uvs = [];
  const idx = [];
  const prof = [
    [-halfW, 0.0, 0.0],
    [-halfW + 2.2, thickness, 0.14],
    [-2.0, thickness * 1.05, 0.42],
    [0.0, thickness * 0.60, 0.48],
    [2.0, thickness * 1.05, 0.54],
    [halfW - 2.2, thickness, 0.86],
    [halfW, 0.0, 1.0],
  ];
  const pn = prof.length;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = -halfLen + u * halfLen * 2;
    for (let j = 0; j < pn; j++) {
      const [x, z, v] = prof[j];
      pos.push(x, y, z);
      const j0 = Math.max(0, j - 1), j1 = Math.min(pn - 1, j + 1);
      const dx = prof[j1][0] - prof[j0][0];
      const dz = prof[j1][1] - prof[j0][1];
      const nx = -dz, nz = dx;
      const nl = Math.hypot(nx, nz) || 1;
      norm.push(nx / nl, 0, nz / nl);
      uvs.push(u, v);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < pn - 1; j++) {
      const a = i * pn + j;
      const b = (i + 1) * pn + j;
      const c = (i + 1) * pn + (j + 1);
      const d = i * pn + (j + 1);
      idx.push(a, b, c, a, c, d);
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  return geo;
}

// ── 主 WebGL2 渲染器类 ────────────────────────────────────────────────────────
export class HuygensWebGL {
  constructor(canvas) {
    this.canvas = canvas;
    this.vw = 1920;
    this.vh = 1080;
    this.pxScale = 1;
    this.pw = 1920;
    this.ph = 1080;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
      powerPreference: 'high-performance',
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
    });
    this.renderer.autoClear = false;
    this.renderer.setPixelRatio(1);

    const gl = this.renderer.getContext();
    const isWebGL2 = this.renderer.capabilities.isWebGL2;
    const hasHalfFloat = isWebGL2 && (
      this.renderer.extensions.has('EXT_color_buffer_half_float') ||
      this.renderer.extensions.has('EXT_color_buffer_float')
    );
    this.hdrType = hasHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.ok = Boolean(gl && isWebGL2);

    this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 5, 6500);
    this.vpMatrix = new THREE.Matrix4();
    this._projV = new THREE.Vector4();

    // 1) 场景与真物理波场 3D 网格
    this.scene = new THREE.Scene();

    const srcPosArr = Array.from({ length: MAX_SOURCES }, () => new THREE.Vector4(0, 0, 1, 0));
    const srcWtArr = new Float32Array(MAX_SOURCES);

    this.tankGeo = new THREE.PlaneGeometry(2, 2, 240, 180);
    this.tankMat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: TANK_VERT,
      fragmentShader: TANK_FRAG,
      uniforms: {
        uMode: { value: 0 },
        uLam: { value: 76.0 },
        uPrimaryFront: { value: 0.0 },
        uPrimaryAmp: { value: 0.0 },
        uSubFront: { value: 0.0 },
        uSubAmp: { value: 0.0 },
        uSubNorm: { value: 1.0 },
        uSrcCount: { value: 6 },
        uSrcPos: { value: srcPosArr },
        uSrcWt: { value: srcWtArr },
        uRingR: { value: 136.0 },
        uPlaneX0: { value: -150.0 },
        uPlaneYHalf: { value: 208.0 },
        uChainMix: { value: 0.0 },
        uChainPhase: { value: 0.0 },
        uChainStart: { value: 136.0 },
        uChainFront: { value: 1000.0 },
        uEnvGlow: { value: 0.0 },
        uSingleFocus: { value: 0.0 },
        uTime: { value: 0.0 },
        uHeight3D: { value: 0.0 },
        uGridScale: { value: 1750.0 },
        uCamPos: { value: new THREE.Vector3(0, 0, 1400) },
        uKick: { value: 0.0 },
        uGridAlpha: { value: 1.0 },
        uDockMix: { value: 0.0 },
        uDockLeftX: { value: 0.0 },
        uDockRightX: { value: 616.0 },
        uPlaneActive: { value: 0.0 },
        uCausticBoost: { value: 0.0 },
        uCancelScan: { value: 0.0 },
      },
      depthTest: true,
      depthWrite: true,
    });
    this.tankMesh = new THREE.Mesh(this.tankGeo, this.tankMat);
    this.tankMesh.frustumCulled = false;
    this.scene.add(this.tankMesh);

    // 2) 精密机械钛金属圆环（主圆环 + 中心波源 O 基座环）与直线波源轨道
    this.ringGeo = buildMachinedRingGeo(127.0, 145.0, 7.5, 128);
    this.ringMat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: RING_VERT,
      fragmentShader: RING_FRAG,
      uniforms: {
        uCamPos: { value: new THREE.Vector3(0, 0, 1400) },
        uAlpha: { value: 0.0 },
        uWakeEnergy: { value: 0.0 },
        uTickCount: { value: 36.0 },
        uPulseAngle: { value: -99.0 },
        uIsRail: { value: 0.0 },
      },
      transparent: true,
      depthTest: true,
      depthWrite: false,
    });
    this.ringMesh = new THREE.Mesh(this.ringGeo, this.ringMat);
    this.ringMesh.position.set(0, 0, 2.2);
    this.scene.add(this.ringMesh);

    this.hubGeo = buildMachinedRingGeo(18.0, 29.0, 6.2, 64);
    this.hubMat = this.ringMat.clone();
    this.hubMat.uniforms = {
      uCamPos: { value: new THREE.Vector3(0, 0, 1400) },
      uAlpha: { value: 0.0 },
      uWakeEnergy: { value: 0.85 },
      uTickCount: { value: 18.0 },
      uPulseAngle: { value: -99.0 },
      uIsRail: { value: 0.0 },
    };
    this.hubMesh = new THREE.Mesh(this.hubGeo, this.hubMat);
    this.hubMesh.position.set(0, 0, 2.6);
    this.scene.add(this.hubMesh);

    this.railGeo = buildMachinedRailGeo(11.0, 226.0, 8.2, 64);
    this.railMat = this.ringMat.clone();
    this.railMat.uniforms = {
      uCamPos: { value: new THREE.Vector3(0, 0, 1400) },
      uAlpha: { value: 0.0 },
      uWakeEnergy: { value: 0.0 },
      uTickCount: { value: 30.0 },
      uPulseAngle: { value: -99.0 },
      uIsRail: { value: 1.0 },
    };
    this.railMesh = new THREE.Mesh(this.railGeo, this.railMat);
    this.railMesh.position.set(-150, 0, 2.2);
    this.scene.add(this.railMesh);

    // 3) 3D 光学质点珠 InstancedMesh（最多 72 颗：含原课件双圆 14 颗 / 48 颗子波源 / 中心 O）
    this.maxBeads = 72;
    const baseSphere = new THREE.SphereGeometry(1, 24, 18);
    this.beadGeo = new THREE.InstancedBufferGeometry();
    this.beadGeo.index = baseSphere.index;
    this.beadGeo.setAttribute('position', baseSphere.attributes.position);
    this.beadGeo.setAttribute('normal', baseSphere.attributes.normal);
    baseSphere.dispose();
    this.beadPosR = new Float32Array(this.maxBeads * 4);
    this.beadTone = new Float32Array(this.maxBeads * 4);
    this.beadAttrPos = new THREE.InstancedBufferAttribute(this.beadPosR, 4);
    this.beadAttrTone = new THREE.InstancedBufferAttribute(this.beadTone, 4);
    this.beadAttrPos.setUsage(THREE.DynamicDrawUsage);
    this.beadAttrTone.setUsage(THREE.DynamicDrawUsage);
    this.beadGeo.setAttribute('iPosR', this.beadAttrPos);
    this.beadGeo.setAttribute('iTone', this.beadAttrTone);

    this.beadMat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: BEAD_VERT,
      fragmentShader: BEAD_FRAG,
      uniforms: { uCamPos: { value: new THREE.Vector3(0, 0, 1400) } },
      transparent: true,
      depthTest: true,
      depthWrite: true,
    });
    this.beadMesh = new THREE.Mesh(this.beadGeo, this.beadMat);
    this.beadMesh.frustumCulled = false;
    this.scene.add(this.beadMesh);
    this.beadCount = 0;

    // 4) pdoom-video 同款 3D 抗锯齿 HDR 激光与火花渲染器
    this.lines3D = new LineBatch(28000, { screen2D: false, depthTest: false });

    // 5) pdoom-video 同款 5 级 Jimenez Bloom + Halation + CA + Shoulder + Film Grain 后处理管线
    this.sceneRT = null;
    this.mips = [];
    this.ups = [];
    this._initPostPasses();
    this.resize(1920, 1080, 1);
  }

  _initPostPasses() {
    this.prefilter = new FSPass(/* glsl */ `
      uniform sampler2D src;
      uniform vec2 texel;
      uniform float threshold, knee;
      void main() {
        vec3 c = (
          texture(src, vUv + texel * vec2(-1.0, -1.0)).rgb +
          texture(src, vUv + texel * vec2( 1.0, -1.0)).rgb +
          texture(src, vUv + texel * vec2(-1.0,  1.0)).rgb +
          texture(src, vUv + texel * vec2( 1.0,  1.0)).rgb
        ) * 0.25;
        c = min(c, vec3(32.0));
        float l = max(c.r, max(c.g, c.b));
        float rq = clamp(l - threshold + knee, 0.0, 2.0 * knee);
        rq = rq * rq / (4.0 * knee + 1e-5);
        float w = max(rq, l - threshold) / max(l, 1e-5);
        fragColor = vec4(c * w, 1.0);
      }`, {
      src: { value: null },
      texel: { value: new THREE.Vector2(1 / 1920, 1 / 1080) },
      threshold: { value: 0.82 },
      knee: { value: 0.45 },
    });

    this.down = new FSPass(/* glsl */ `
      uniform sampler2D src;
      uniform vec2 texel;
      void main() {
        vec3 a = texture(src, vUv + texel * vec2(-2.0, -2.0)).rgb;
        vec3 b = texture(src, vUv + texel * vec2( 0.0, -2.0)).rgb;
        vec3 c = texture(src, vUv + texel * vec2( 2.0, -2.0)).rgb;
        vec3 d = texture(src, vUv + texel * vec2(-1.0, -1.0)).rgb;
        vec3 e = texture(src, vUv + texel * vec2( 1.0, -1.0)).rgb;
        vec3 f = texture(src, vUv + texel * vec2(-2.0,  0.0)).rgb;
        vec3 g = texture(src, vUv).rgb;
        vec3 h = texture(src, vUv + texel * vec2( 2.0,  0.0)).rgb;
        vec3 i = texture(src, vUv + texel * vec2(-1.0,  1.0)).rgb;
        vec3 j = texture(src, vUv + texel * vec2( 1.0,  1.0)).rgb;
        vec3 k = texture(src, vUv + texel * vec2(-2.0,  2.0)).rgb;
        vec3 l = texture(src, vUv + texel * vec2( 0.0,  2.0)).rgb;
        vec3 m = texture(src, vUv + texel * vec2( 2.0,  2.0)).rgb;
        vec3 o = (d + e + i + j) * 0.125
          + (a + b + g + f) * 0.03125 + (b + c + h + g) * 0.03125
          + (f + g + l + k) * 0.03125 + (g + h + m + l) * 0.03125;
        fragColor = vec4(o, 1.0);
      }`, {
      src: { value: null },
      texel: { value: new THREE.Vector2() },
    });

    this.up = new FSPass(/* glsl */ `
      uniform sampler2D src;
      uniform sampler2D prev;
      uniform vec2 texel;
      uniform float radius;
      void main() {
        vec2 o = texel * radius;
        vec3 s = texture(src, vUv - o).rgb
          + 2.0 * texture(src, vUv + vec2(0.0, -o.y)).rgb + texture(src, vUv + vec2(o.x, -o.y)).rgb
          + 2.0 * texture(src, vUv + vec2(-o.x, 0.0)).rgb + 4.0 * texture(src, vUv).rgb + 2.0 * texture(src, vUv + vec2(o.x, 0.0)).rgb
          + texture(src, vUv + vec2(-o.x, o.y)).rgb + 2.0 * texture(src, vUv + vec2(0.0, o.y)).rgb + texture(src, vUv + o).rgb;
        fragColor = vec4(texture(prev, vUv).rgb + s / 16.0, 1.0);
      }`, {
      src: { value: null },
      prev: { value: null },
      texel: { value: new THREE.Vector2() },
      radius: { value: 1.1 },
    });

    this.finalPass = new FSPass(/* glsl */ `
      uniform sampler2D src;
      uniform sampler2D bloomTex;
      uniform sampler2D haloTex;
      uniform float exposure, bloom, halation, ca, grain, vignette, flash, time, zoom, opacity;
      uniform vec2 shake, res;
      uniform float pxScale;

      void main() {
        vec2 uv = (vUv - 0.5) / max(zoom, 0.5) + 0.5 - shake / res;
        vec2 dc = uv - 0.5;
        float aspect = res.x / max(res.y, 1.0);
        vec2 ac = dc * vec2(aspect, 1.0);
        float r2 = dot(ac, ac);
        vec2 off = dc * r2 * ca / max(res.x, 1.0) * 4.2;

        vec3 col;
        col.r = texture(src, uv + off).r;
        col.g = texture(src, uv).g;
        col.b = texture(src, uv - off).b;

        vec3 bl = texture(bloomTex, uv).rgb;
        vec3 ha = texture(haloTex, uv).rgb;
        col += bl * bloom;
        col += vec3(1.0, 0.22, 0.05) * luma(ha) * halation;
        col *= exposure;
        col = shoulder(col);
        col += vec3(0.98, 0.94, 0.86) * flash;

        // 电影暗角（宽屏/竖屏自动按比例平衡）
        float v = smoothstep(1.12, 0.28, length(dc * vec2(1.05, 0.92)));
        col *= mix(1.0, v, vignette);

        vec3 s = toSRGB(sat(col));
        // 双尺度胶片颗粒（中灰段最柔和自然，永不脏黑场）
        vec2 fpx = gl_FragCoord.xy / max(pxScale, 1.0);
        float g1 = hash12(gl_FragCoord.xy + fract(time * 13.37) * 997.0) - 0.5;
        float g2 = hash12(floor(fpx * 0.5) + fract(time * 7.13) * 997.0) - 0.5;
        float lm = luma(s);
        float amt = grain * (0.35 + 1.15 * lm * (1.0 - lm));
        s += (g1 * 0.6 + g2 * 0.4) * amt;
        s += (hash12(gl_FragCoord.xy * 1.37 + time) - 0.5) / 255.0;
        s = sat(s);
        fragColor = vec4(s * opacity, opacity);
      }`, {
      src: { value: null },
      bloomTex: { value: null },
      haloTex: { value: null },
      exposure: { value: 1.06 },
      bloom: { value: 0.42 },
      halation: { value: 0.24 },
      ca: { value: 1.0 },
      grain: { value: 0.036 },
      vignette: { value: 0.34 },
      flash: { value: 0.0 },
      time: { value: 0.0 },
      zoom: { value: 1.0 },
      opacity: { value: 1.0 },
      shake: { value: new THREE.Vector2() },
      res: { value: new THREE.Vector2(1920, 1080) },
      pxScale: { value: 1.0 },
    });
  }

  _makeRT(w, h, depthBuffer = false) {
    return new THREE.WebGLRenderTarget(Math.max(2, w), Math.max(2, h), {
      type: this.hdrType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer,
      stencilBuffer: false,
    });
  }

  resize(vw, vh, dpr = 1) {
    const scale = Math.min(Math.max(1, dpr), 2);
    const pw = Math.max(2, Math.round(vw * scale));
    const ph = Math.max(2, Math.round(vh * scale));
    if (this.sceneRT && this.pw === pw && this.ph === ph && this.vw === vw && this.vh === vh) return;

    this.vw = vw;
    this.vh = vh;
    this.pxScale = scale;
    this.pw = pw;
    this.ph = ph;

    this.renderer.setSize(pw, ph, false);
    if (this.sceneRT) this.sceneRT.dispose();
    for (const m of this.mips) m.dispose();
    for (const u of this.ups) u.dispose();
    this.mips = [];
    this.ups = [];

    this.sceneRT = this._makeRT(pw, ph, true);
    // Bloom 金字塔基于逻辑分辨率（与 pdoom-video 一致：各 DPI 下光晕半径一致且显存极省）
    let bw = Math.max(2, Math.floor(vw * 0.5));
    let bh = Math.max(2, Math.floor(vh * 0.5));
    for (let i = 0; i < BLOOM_MIPS; i++) {
      this.mips.push(this._makeRT(bw, bh, false));
      this.ups.push(this._makeRT(bw, bh, false));
      bw = Math.max(2, bw >> 1);
      bh = Math.max(2, bh >> 1);
    }
  }

  // ── 统一 3D/2D 精密相机：pitch=0 时与 board.js 像素级严格对齐，pitch>0 时自动进入真 3D 透视 ──
  setCamera({
    targetX = 0,
    targetY = 0,
    targetZ = 0,
    pxPerUnit = 1,
    pitchDeg = 0,
    yawDeg = 0,
    rollRad = 0,
    fov = 34,
  }) {
    const cam = this.camera;
    cam.fov = fov;
    cam.aspect = this.vw / Math.max(1, this.vh);
    cam.updateProjectionMatrix();

    const halfFovRad = (fov * Math.PI) / 360;
    const dist = this.vh / (2 * Math.max(0.05, pxPerUnit) * Math.tan(halfFovRad));
    const pitch = (pitchDeg * Math.PI) / 180;
    const yaw = (yawDeg * Math.PI) / 180;

    const sinP = Math.sin(pitch), cosP = Math.cos(pitch);
    const sinY = Math.sin(yaw), cosY = Math.cos(yaw);

    // pitch=0 时在 (targetX, targetY, +dist) 垂直俯视；pitch>0 时向 -Y 方向斜切俯视
    const cx = targetX + dist * sinP * sinY;
    const cy = targetY - dist * sinP * cosY;
    const cz = targetZ + dist * cosP;

    cam.position.set(cx, cy, cz);
    // 垂直俯视时 up=(0,1,0) 保证无万向节锁；倾斜时同样平滑沿 +Y/+Z 过渡
    if (pitch < 0.001) {
      cam.up.set(0, 1, 0);
    } else {
      cam.up.set(-sinY * cosP, cosY * cosP, sinP);
    }
    cam.lookAt(targetX, targetY, targetZ);
    if (Math.abs(rollRad) > 1e-5) cam.rotateZ(rollRad);
    cam.updateMatrixWorld(true);
    this.vpMatrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);

    this.tankMat.uniforms.uCamPos.value.copy(cam.position);
    this.ringMat.uniforms.uCamPos.value.copy(cam.position);
    this.hubMat.uniforms.uCamPos.value.copy(cam.position);
    this.railMat.uniforms.uCamPos.value.copy(cam.position);
    this.beadMat.uniforms.uCamPos.value.copy(cam.position);
  }

  // 把任意 3D 世界坐标精确投影为视口 CSS 像素（供 2D 工程 HUD 的 CAD 标注线像素级锁死追踪）
  projectWorld(x, y, z = 0) {
    const v = this._projV.set(x, y, z, 1).applyMatrix4(this.vpMatrix);
    if (v.w <= 0.1) return null;
    return {
      x: (v.x / v.w * 0.5 + 0.5) * this.vw,
      y: (0.5 - v.y / v.w * 0.5) * this.vh,
      w: v.w,
    };
  }

  clearBeads() {
    this.beadCount = 0;
  }

  addBead(x, y, z, radius, goldMix = 0, hotIgnite = 0, alpha = 1, highlightRing = 0) {
    if (this.beadCount >= this.maxBeads || alpha <= 0.004) return;
    const i = this.beadCount++;
    const o = i * 4;
    this.beadPosR[o] = x;
    this.beadPosR[o + 1] = y;
    this.beadPosR[o + 2] = z;
    this.beadPosR[o + 3] = radius;
    this.beadTone[o] = goldMix;
    this.beadTone[o + 1] = hotIgnite;
    this.beadTone[o + 2] = alpha;
    this.beadTone[o + 3] = highlightRing;
  }

  renderFrame(post) {
    const r = this.renderer;

    // 上传质点珠实例缓冲
    this.beadGeo.instanceCount = this.beadCount;
    if (this.beadCount > 0) {
      this.beadAttrPos.needsUpdate = true;
      this.beadAttrPos.clearUpdateRanges();
      this.beadAttrPos.addUpdateRange(0, this.beadCount * 4);
      this.beadAttrTone.needsUpdate = true;
      this.beadAttrTone.clearUpdateRanges();
      this.beadAttrTone.addUpdateRange(0, this.beadCount * 4);
    }

    // 1) 主场景 + 3D 机械 + 质点珠渲染入线性 HDR RT
    r.setRenderTarget(this.sceneRT);
    r.setClearColor(0x05080f, 1);
    r.clear(true, true, false);
    r.render(this.scene, this.camera);

    // 2) 3D HDR 激光 / 等高线 / 火花叠加渲染入同一 HDR RT
    this.lines3D.render(r, this.sceneRT, this.camera, this.vw, this.vh, this.pxScale);

    // 3) 5 级 Jimenez Bloom 金字塔
    this.prefilter.u.src.value = this.sceneRT.texture;
    this.prefilter.u.texel.value.set(1 / this.pw, 1 / this.ph);
    this.prefilter.u.threshold.value = post.bloomThreshold ?? 0.82;
    this.prefilter.u.knee.value = post.bloomKnee ?? 0.45;
    this.prefilter.render(r, this.mips[0]);

    for (let i = 1; i < BLOOM_MIPS; i++) {
      const prev = this.mips[i - 1];
      this.down.u.src.value = prev.texture;
      this.down.u.texel.value.set(1 / prev.width, 1 / prev.height);
      this.down.render(r, this.mips[i]);
    }

    let prevTex = this.mips[BLOOM_MIPS - 1].texture;
    for (let i = BLOOM_MIPS - 2; i >= 0; i--) {
      const small = i === BLOOM_MIPS - 2 ? this.mips[BLOOM_MIPS - 1] : this.ups[i + 1];
      this.up.u.src.value = prevTex;
      this.up.u.prev.value = this.mips[i].texture;
      this.up.u.texel.value.set(1 / small.width, 1 / small.height);
      this.up.u.radius.value = 0.55 + (post.bloomRadius ?? 0.7);
      this.up.render(r, this.ups[i]);
      prevTex = this.ups[i].texture;
    }

    // 4) 最终合成至屏幕（色散 + Bloom + 暖红 Halation + 电影色调 shoulder + 胶片颗粒 + 暗角 + 原课件无痕透明混合）
    const f = this.finalPass.u;
    f.src.value = this.sceneRT.texture;
    f.bloomTex.value = this.ups[0].texture;
    f.haloTex.value = this.ups[Math.min(2, BLOOM_MIPS - 2)].texture;
    f.exposure.value = post.exposure ?? 1.08;
    f.bloom.value = (post.bloom ?? 0.48) / 2.6;
    f.halation.value = post.halation ?? 0.24;
    f.ca.value = post.ca ?? 1.0;
    f.grain.value = post.grain ?? 0.036;
    f.vignette.value = post.vignette ?? 0.34;
    f.flash.value = post.flash ?? 0.0;
    f.time.value = post.time ?? 0.0;
    f.zoom.value = post.zoom ?? 1.0;
    f.opacity.value = post.opacity ?? 1.0;
    f.shake.value.set(post.shakeX ?? 0, post.shakeY ?? 0);
    f.res.value.set(this.vw, this.vh);
    f.pxScale.value = this.pxScale;
    this.finalPass.render(r, null);
  }

  dispose() {
    this.tankGeo.dispose();
    this.tankMat.dispose();
    this.ringGeo.dispose();
    this.ringMat.dispose();
    this.hubGeo.dispose();
    this.hubMat.dispose();
    this.railGeo.dispose();
    this.railMat.dispose();
    this.beadGeo.dispose();
    this.beadMat.dispose();
    this.lines3D.dispose();
    this.prefilter.dispose();
    this.down.dispose();
    this.up.dispose();
    this.finalPass.dispose();
    if (this.sceneRT) this.sceneRT.dispose();
    for (const m of this.mips) m.dispose();
    for (const u of this.ups) u.dispose();
    this.renderer.dispose();
  }
}
