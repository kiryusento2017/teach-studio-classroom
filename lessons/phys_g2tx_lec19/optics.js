// 同一份平面几何供三维装置、二维标注和数据处理使用；长度为演示单位。
export const RAD = Math.PI / 180;
export const defaults = () => ({ angle: 45, n: 1.5, thickness: 2.4, gap: 1.5, radius: 2.8, eye: 0.8, pin3: 0.8, pin4: -0.7 });
export function solve(p) {
  const i = p.angle * RAD, r = Math.asin(Math.sin(i) / p.n);
  const entry = [-0.9, -p.thickness / 2];
  const exit = [entry[0] + p.thickness * Math.tan(r), p.thickness / 2];
  const u = [Math.sin(i), Math.cos(i)], v = [Math.sin(r), Math.cos(r)];
  const along = (o, v, d) => [o[0] + v[0] * d, o[1] + v[1] * d];
  const pins = [along(entry, u, -1.05 - p.gap), along(entry, u, -1.05), along(exit, u, 1.05), along(exit, u, 1.05 + p.gap)];
  pins[2][0] += p.pin3; pins[3][0] += p.pin4;
  // 以观察光线附近窄光束反向延长的交点表示针像；不是另一组实针。
  const c = Math.cos(i) ** 3 / (p.n * Math.cos(r) ** 3);
  const images = pins.slice(0, 2).map(pin => [pin[0] + p.thickness * (Math.tan(r) - c * Math.tan(i)), pin[1] + p.thickness * (1 - c)]);
  return { i, r, entry, exit, pins, images, u, v,
    start: along(entry, u, -4.3), end: along(exit, u, 4.3),
    A: along(entry, u, -p.radius), C: along(entry, v, p.radius),
    a: p.radius * Math.sin(i), b: p.radius * Math.sin(r) };
}
