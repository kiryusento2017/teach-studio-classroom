// 第 7 讲 · 机械振动 —— 物理内核（纯函数，可单测）
// 约定：振子状态只由「相位 θ」和振幅 A 决定，x = A·sin θ；θ 从「平衡位置、向正方向运动」起算。
// 速度 v = Aω·cos θ，加速度 a = −ω²x。曲线、圆、振子三者都由同一个 θ 算出，所以永远同步。

export const TAU = Math.PI * 2;

export const position = (A, theta) => A * Math.sin(theta);
export const velocity = (A, omega, theta) => A * omega * Math.cos(theta);
export const acceleration = (A, omega, theta) => -omega * omega * A * Math.sin(theta);

// 弹簧振子周期 T = 2π√(m/k)
export const period = (m, k) => TAU * Math.sqrt(m / k);

// 从静止释放：振幅 = 拉开的距离，松手处是端点。x>0 时 θ=π/2，x<0 时 θ=3π/2（=−π/2）
export function releaseFromRest(x) {
  const A = Math.abs(x);
  if (A < 1e-9) return { A: 0, theta: 0 };
  return { A, theta: x > 0 ? Math.PI / 2 : 3 * Math.PI / 2 };
}

// 相位推进，保持在 [0, 2π)
export const advance = (theta, omega, dt) => ((theta + omega * dt) % TAU + TAU) % TAU;

// 角度按钮：转过的角度 → 用时（周期的几分之几）与位移
export const ANGLE_BUTTONS = [
  { key: 'pi6', angle: Math.PI / 6, tex: '\\tfrac{\\pi}{6}', deg: 30, time: '\\tfrac{T}{12}', x: '\\tfrac{A}{2}' },
  { key: 'pi4', angle: Math.PI / 4, tex: '\\tfrac{\\pi}{4}', deg: 45, time: '\\tfrac{T}{8}', x: '\\tfrac{\\sqrt2}{2}A' },
  { key: 'pi3', angle: Math.PI / 3, tex: '\\tfrac{\\pi}{3}', deg: 60, time: '\\tfrac{T}{6}', x: '\\tfrac{\\sqrt3}{2}A' },
  { key: 'pi2', angle: Math.PI / 2, tex: '\\tfrac{\\pi}{2}', deg: 90, time: '\\tfrac{T}{4}', x: 'A' },
  { key: 'pi', angle: Math.PI, tex: '\\pi', deg: 180, time: '\\tfrac{T}{2}', x: '0' },
  { key: 'tau', angle: TAU, tex: '2\\pi', deg: 360, time: 'T', x: '0' },
];
export const timeFraction = angle => angle / TAU; // 用时占周期的比例

// 镜 2 表格：A 在左（负），B 在右（正），向右为正
// 每格 [方向, 变化]；能量格只有变化
const SIGN = v => (v > 0 ? '正' : '负');
export function processRow(from, to) {
  // 端点坐标：A=-1, O=0, B=+1；返回该过程中各量的方向与大小变化
  const pos = { A: -1, O: 0, B: 1 };
  const x0 = pos[from], x1 = pos[to];
  const towardO = Math.abs(x1) < Math.abs(x0); // 靠近平衡位置
  const moveDir = Math.sign(x1 - x0); // 速度方向
  const xSide = x0 !== 0 ? Math.sign(x0) : Math.sign(x1); // 位移方向（过程中不过 O）
  const grow = towardO ? '减小' : '增大';
  const speed = towardO ? '增大' : '减小';
  return {
    位移: `${SIGN(xSide)} · ${grow}`,
    速度: `${SIGN(moveDir)} · ${speed}`,
    弹力: `${SIGN(-xSide)} · ${grow}`,
    加速度: `${SIGN(-xSide)} · ${grow}`,
    动能: speed,
    弹性势能: grow,
    运动性质: towardO ? '加速度减小的加速运动' : '加速度增大的减速运动',
  };
}
export const TABLE_ROWS = [['A', 'O'], ['O', 'B'], ['B', 'O'], ['O', 'A']];
export const TABLE_COLS = ['位移', '速度', '弹力', '加速度', '动能', '弹性势能', '运动性质'];
