"""题图标定（开发工具）：把「物理量 → 原图像素」的换算关系，对齐到书上实际画出的曲线。
输入：粗略标定（从网格目测）+ 曲线的物理函数；在原图上找曲线颜色的像素，网格搜索平移/缩放，
使预测曲线到实际像素的平均距离最小。输出 lessons/<讲>/items/figcal.json，供「题图原地动起来」使用。
用法：python tools/fig_calib.py lessons/phys_g2tx_lec5
"""
import json, math, sys
import numpy as np
from PIL import Image

L = sys.argv[1]
C = lambda f: f  # 可读性占位
pi = math.pi
# key: (图片, 颜色, 物理函数 f(u), u 区间, 粗标定 ox, oy, sx, sy)；像素 x = ox + sx*u，y = oy - sy*f(u)
G = {
  'ex1':    ('img/1e672607b969.png', 'black',   lambda t: 2*np.cos(pi*t/2),          (0, 6),    135, 458, 126.3, 124.5),
  'toy':    ('img/de3401bd4fee.png', 'magenta', lambda t: -10*np.sin(2*pi*t/0.8),    (0, 1.2),  632, 120, 271, 6.8),
  'ex2a':   ('img/dfae2a4a633b.png', 'magenta', lambda x: 4*np.sin(pi*x/4),          (0, 8),    109, 547, 90.75, 71.8),
  'ex2b':   ('img/dfae2a4a633b.png', 'magenta', lambda t: 4*np.sin(pi*t/2),          (0, 4),    1681, 547, 182.7, 71.8),
  'w1a':    ('img/df0205545b82.png', 'black',   lambda x: -2*np.sin(pi*x/2),         (0, 4.1),  122, 531, 245, 150),
  'w1b':    ('img/df0205545b82.png', 'black',   lambda t: 2*np.sin(2*pi*t/0.8),      (0, 1.2),  1900, 543, 713, 148),
  'w2a':    ('img/c88d3f63fab0.png', 'magenta', lambda x: 10*np.sin(2*pi*x/80),      (0, 80),   247, 553, 9.15, 33.1),
  'w2b':    ('img/c88d3f63fab0.png', 'magenta', lambda t: 10*np.sin(2*pi*t/1.2),     (0, 1.2),  1617, 553, 610, 33.1),
  'ex3':    ('img/be8b22f2e331.png', 'black',   lambda t: -np.cos(2*pi*(t-0.1)/0.8), (-0.09, 1.85), 1725.7, 569, 416, 95.5),  # 书上 0~0.1 段是示意画法，按 0.1~1.7 等距标定
  'twinA':  ('img/1a405a7eac8b.png', 'black',   lambda t: 2*np.sin(pi*t/2),          (0, 8),    100, 362, 158.25, 116),
  'twinB':  ('img/1a405a7eac8b.png', 'black',   lambda t: np.sin(pi*t/4),            (0, 8),    100, 362, 158.25, 116),
  'fres':   ('img/48d07765c630.png', 'black',   lambda t: -np.cos(2*pi*t),           (0, 3),    946, 521, 360, 141),
  'real':   ('img/d8e5cf5a74fd.png', 'magenta', lambda t: np.sin(2*pi*t/(0.6*pi)),   (0, 1.2*pi), 102, 580, 262/(0.3*pi), 295),
}

def mask_of(img, color):
    a = np.asarray(img.convert('RGB')).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    if color == 'black':
        return (r < 90) & (g < 90) & (b < 90)
    return (r > 150) & (g < 130) & (b > 70) & (r - g > 70)

def cost(m, f, u0, u1, ox, oy, sx, sy):
    us = np.linspace(u0, u1, 500)
    xs = np.round(ox + sx * us).astype(int)
    ys = oy - sy * f(us)
    H, W = m.shape
    d = []
    for x, y in zip(xs, ys):
        if not (0 <= x < W): d.append(15); continue
        col = np.nonzero(m[max(0, int(y) - 15):min(H, int(y) + 16), x])[0]
        d.append(15 if len(col) == 0 else np.min(np.abs(col + max(0, int(y) - 15) - y)))
    return float(np.mean(d))

import os
only = sys.argv[2:]                                                  # 可只重标几张：python tools/fig_calib.py <讲> ex3
out = json.load(open(f'{L}/items/figcal.json')) if only and os.path.exists(f'{L}/items/figcal.json') else {}
for k, (fn, color, f, (u0, u1), ox, oy, sx, sy) in G.items():
    if only and k not in only: continue
    img = Image.open(f'{L}/items/{fn}')
    m = mask_of(img, color)
    best = (cost(m, f, u0, u1, ox, oy, sx, sy), ox, oy, sx, sy)
    c0 = best[0]
    for span, n in [(14, 7), (4, 9), (1.2, 7)]:                     # 由粗到细
        _, bx, by, bsx, bsy = best
        for dx in np.linspace(-span, span, n):
            for dy in np.linspace(-span, span, n):
                for kx in np.linspace(1 - span / 300, 1 + span / 300, 5):
                    for ky in np.linspace(1 - span / 200, 1 + span / 200, 5):
                        c = cost(m, f, u0, u1, bx + dx, by + dy, bsx * kx, bsy * ky)
                        if c < best[0]: best = (c, bx + dx, by + dy, bsx * kx, bsy * ky)
    c, ox2, oy2, sx2, sy2 = best
    out[k] = {'img': fn, 'ox': round(ox2, 2), 'oy': round(oy2, 2), 'sx': round(sx2, 4), 'sy': round(sy2, 4), 'u': [u0, u1], 'err': round(c, 2)}
    flag = '' if c < 2.5 else '  ← 偏差大，要人看'
    print(f'{k:6s} 平均偏差 {c0:5.2f} → {c:4.2f} px{flag}')
json.dump(out, open(f'{L}/items/figcal.json', 'w'), indent=1)
