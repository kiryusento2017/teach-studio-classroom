"""题图分层（开发工具）：从原图里把会动的部件原样抠出来，动画动的就是原图本身的像素。
静止时：底图（部件已移除并补好背景）+ 各部件叠回原位 = 原图（逐像素核对，差异必须接近零）。
用法：python tools/fig_layers.py lessons/phys_g2tx_lec5 [只做某几张]
产物：items/layers/<key>/base.png、<部件>.png（透明背景，与原图同尺寸），layers.json（部件清单）；
      _tmp/layers_check/<key>.png（原图 | 合成 | 差异×8）供人眼复核。
"""
import json, math, sys, os
import numpy as np
from PIL import Image

L = sys.argv[1]; only = sys.argv[2:]
CAL = json.load(open(f'{L}/items/figcal.json'))
pi = math.pi
os.makedirs('_tmp/layers_check', exist_ok=True)

def load(fn): return np.asarray(Image.open(f'{L}/items/{fn}').convert('RGB')).astype(np.int16)

def color_mask(a, kind):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    if kind == 'magenta': return (r - g > 40) & (r > 120) & (b > 60)
    if kind == 'dark': return (np.minimum(np.minimum(r, g), b) < 200)
    if kind == 'nonwhite': return (np.minimum(np.minimum(r, g), b) < 245)
    raise ValueError(kind)

def near_curve(a, cal, f, tol, u_lim=None):
    """原图中离标定曲线（二维距离）tol 像素以内的点：沿预测曲线画一条 2·tol 宽的粗笔，陡的地方也不漏"""
    from PIL import ImageDraw
    H, W = a.shape[:2]
    im = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(im)
    u0, u1 = u_lim or cal['u']
    us = np.linspace(u0, u1, 1500)
    pts = [(cal['ox'] + cal['sx'] * u, cal['oy'] - cal['sy'] * f(u)) for u in us]
    dr.line(pts, fill=255, width=int(2 * tol + 1), joint='curve')
    for x, y in (pts[0], pts[-1]): dr.ellipse([x - tol, y - tol, x + tol, y + tol], fill=255)
    return np.asarray(im) > 0

def color_mask_blue(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    return (b - r > 60) & (b > 150)

def rect_mask(shape, x0, y0, x1, y1):
    m = np.zeros(shape[:2], bool); m[y0:y1, x0:x1] = True; return m

def fill_back(a, m, win=30):
    """移除 m 处像素：同一行两侧大多是线（坐标轴、虚线）就照着补，否则补白"""
    out = a.copy()
    H, W = m.shape
    ys, xs = np.nonzero(m)
    white = np.array([255, 255, 255], np.int16)
    for y, x in zip(ys, xs):
        done = False
        for axis in (0, 1):
            if axis == 0:
                lo, hi = max(0, x - win), min(W, x + win + 1)
                seg = a[y, lo:hi]; keep = ~m[y, lo:hi]
            else:
                lo, hi = max(0, y - win), min(H, y + win + 1)
                seg = a[lo:hi, x]; keep = ~m[lo:hi, x]
            nb = seg[keep]
            if len(nb) < 6: continue
            dark = np.min(nb, axis=1) < 200
            if dark.mean() > 0.55:
                out[y, x] = np.median(nb[dark], axis=0); done = True; break
        if not done: out[y, x] = white
    return out

def sprite(a, m, base=None):
    """抠图：白底上的部件 → 透明背景。alpha 由「离白有多远」决定，叠在白底上恰好还原原像素。"""
    H, W = m.shape
    rgba = np.zeros((H, W, 4), np.uint8)
    mn = np.min(a, axis=2).astype(float)
    alpha = np.clip((255 - mn) / 255 * 1.0, 0, 1)
    # 不透明度：对白底合成 c = α·s + (1-α)·255 → s = (c - (1-α)·255)/α；取 α = max(1 - min/255) 保证可逆
    al = np.where(m, np.maximum(alpha, 1e-3), 0)
    s = np.where(al[..., None] > 1e-3, (a - (1 - al[..., None]) * 255) / np.maximum(al[..., None], 1e-3), 0)
    if base is not None:
        # 底图在这里不是白的（补回的坐标轴、刻度）：叠白底的公式不成立，直接不透明取原像素，保证静止合成 = 原图
        solid = m & (np.min(base, axis=2) < 245)
        al = np.where(solid, 1.0, al); s = np.where(solid[..., None], a, s)
    rgba[..., :3] = np.clip(s, 0, 255).astype(np.uint8)
    rgba[..., 3] = np.clip(al * 255, 0, 255).astype(np.uint8)
    return rgba

def composite(base, parts):
    c = base.astype(float)
    for p in parts:
        al = p[..., 3:4] / 255.0
        c = p[..., :3] * al + c * (1 - al)
    return c

# ── 每张图要抠的部件（坐标 = 原图像素）──
F = {
  'ex1':   lambda t: 2 * np.cos(pi * t / 2),
  'toy':   lambda t: -10 * np.sin(2 * pi * t / 0.8),
  'ex2a':  lambda x: 4 * np.sin(pi * x / 4),     'ex2b': lambda t: 4 * np.sin(pi * t / 2),
  'w1a':   lambda x: -2 * np.sin(pi * x / 2),    'w1b':  lambda t: 2 * np.sin(2 * pi * t / 0.8),
  'w2a':   lambda x: 10 * np.sin(2 * pi * x / 80), 'w2b': lambda t: 10 * np.sin(2 * pi * t / 1.2),
  'ex3':   lambda t: -np.cos(2 * pi * (t - 0.1) / 0.8),
  'twinA': lambda t: 2 * np.sin(pi * t / 2),     'twinB': lambda t: np.sin(pi * t / 4),
  'fres':  lambda t: -np.cos(2 * pi * t),
  'real':  lambda t: np.sin(2 * pi * t / (0.6 * pi)),
}
def dilate(m, r):
    out = m.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if dx * dx + dy * dy <= r * r: out |= np.roll(np.roll(m, dy, 0), dx, 1)
    return out

TICKS = []          # 本张图上曲线所在的坐标系（补刻度用）
CURVE_M = []        # 本张图的曲线部件（底图用 bridge 补）
CORE = []           # 曲线笔画本身（离标定曲线 3 像素内的墨迹），refine 用它把贴着曲线的字和曲线分开
def curve(a, key, kind, tol=7):
    TICKS.append(CAL[key])
    CORE.append(near_curve(a, CAL[key], F[key], 5) & color_mask(a, 'nonwhite'))
    u0, u1 = CAL[key]['u']; du = (u1 - u0) * 0.08
    m = near_curve(a, CAL[key], F[key], tol, (u0, u1 + du))      # 书上的线常比标定范围略长一点，右端放 8%（左端多在纵轴上，放了会吃掉轴旁的数字）
    nw = color_mask(a, 'nonwhite') & ~color_mask_blue(a)
    mn, mx = np.min(a, axis=2), np.max(a, axis=2)
    if kind == 'magenta':
        # 彩色曲线：只要带颜色的像素，黑字、黑轴一个都不碰（曲线从数字上穿过时字留在底图）
        core = near_curve(a, CAL[key], F[key], 5, (u0, u1 + du)) & color_mask(a, 'magenta')
        cand = m & nw & ~((mx - mn < 45) & (mn < 200))
    else:
        core = near_curve(a, CAL[key], F[key], 4, (u0, u1 + du)) & color_mask(a, 'dark')
        cand = m & nw
        # 坐标轴本身不抠（轴线留在底图，曲线部件在交叉处少几个像素，看不出来）；
        # 轴下方、轴左边写刻度数字的那条带里，曲线只抠窄带，压在字上的部分交给 bridge 接
        c = CAL[key]; H, W = a.shape[:2]; ox, oy = int(round(c['ox'])), int(round(c['oy']))
        # 标定原点不一定在坐标轴上（有的图以曲线中线为零）：那一行/列确实是一条长直线才算轴
        dk = np.min(a, axis=2) < 150
        xa, xb = int(c['ox'] + c['sx'] * u0), int(c['ox'] + c['sx'] * u1)
        hx = max(dk[y, xa:xb].mean() for y in range(oy - 2, oy + 3)) > 0.85
        vy = max(dk[max(0, oy - 200):oy, x].mean() for x in range(ox - 2, ox + 3)) > 0.85
        if hx:
            cand &= ~rect_mask(a.shape, 0, oy - 3, W, oy + 4)
        if vy:
            cand &= ~rect_mask(a.shape, ox - 3, 0, ox + 4, H)
    # 从笔画本身出发，沿连着的墨迹（含抗锯齿浅边）往外长，长到笔带边界为止：标定有偏差处也抠得干净，隔着白的字不进来
    # 生长时允许穿过蓝虚线（曲线常被虚线截断，不穿过去后半段就接不上），最后再把蓝的剔掉
    blue = m & color_mask_blue(a)
    out = core & cand
    for _ in range(60):
        nxt = dilate(out, 1) & (cand | blue)
        if (nxt == out).all(): break
        out = nxt
    out &= ~color_mask_blue(a)
    if kind == 'magenta':                   # 被黑点、黑字隔断的零星粉色抗锯齿边：笔带内凡是带粉色调的都归曲线
        r, g, b = a[..., 0], a[..., 1], a[..., 2]
        out |= m & (r - g > 20) & (b - g > 5)
    CURVE_M.append(out)
    return out

def keep_text(a, m, key, boxes):
    """字和黑曲线叠在一起、按颜色分不开时：框内只抠离曲线 3 像素内的笔画，字的其余部分留在底图，被压住的那段由 bridge 接上"""
    core = near_curve(a, CAL[key], F[key], 8)
    for x0, y0, x1, y1 in boxes:
        box = rect_mask(a.shape, x0, y0, x1, y1)
        m &= ~box | core
    return m

def bridge(base, a, m, span=34):
    """曲线压住的地方怎么补：每个点找最短的一条穿过缺口的直线（≈垂直于曲线），两头都是墨就连上（字、轴被曲线截断的地方），否则补白"""
    out = base.copy(); H, W = m.shape
    dark = np.min(a, axis=2) < 200
    dirs = [(0, 1), (1, 0), (1, 1), (1, -1)]
    for y, x in zip(*np.nonzero(m)):
        cands = []
        for dy, dx in dirs:
            ends = []
            for sgn in (1, -1):
                for k in range(1, span):
                    yy, xx = y + sgn * dy * k, x + sgn * dx * k
                    if not (0 <= yy < H and 0 <= xx < W): break
                    if not m[yy, xx]: ends.append((k, yy, xx)); break
            if len(ends) == 2 and ends[0][0] + ends[1][0] <= span:
                cands.append((ends[0][0] + ends[1][0], all(dark[yy, xx] for _, yy, xx in ends), ends))
        best = None
        if cands:
            Lmin = min(c[0] for c in cands)
            # 轴、字的笔画被曲线截断：只要有一条不比最短的长太多的直线两头都是墨，就连上（否则轴上留缺口）
            inks = [c for c in cands if c[1] and c[0] <= 1.6 * Lmin + 2]
            best = min(inks, key=lambda c: c[0]) if inks else None
        if best:
            (k1, y1, x1), (k2, y2, x2) = best[2]
            w = k2 / (k1 + k2)
            out[y, x] = a[y1, x1] * w + a[y2, x2] * (1 - w)
        else:
            out[y, x] = 255
    return out

def dots(a, centers, r):
    H, W = a.shape[:2]; yy, xx = np.mgrid[0:H, 0:W]
    m = np.zeros((H, W), bool)
    for cx, cy in centers: m |= (xx - cx) ** 2 + (yy - cy) ** 2 <= r * r
    return m & color_mask(a, 'nonwhite')

def components(m):
    """8 连通分量（没有 scipy，自己扫）：返回 [(ys, xs), ...]"""
    from collections import deque
    seen = np.zeros_like(m); H, W = m.shape; out = []
    for y0, x0 in zip(*np.nonzero(m)):
        if seen[y0, x0]: continue
        q = deque([(y0, x0)]); seen[y0, x0] = True; ys = []; xs = []
        while q:
            y, x = q.popleft(); ys.append(y); xs.append(x)
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    yy, xx = y + dy, x + dx
                    if 0 <= yy < H and 0 <= xx < W and m[yy, xx] and not seen[yy, xx]:
                        seen[yy, xx] = True; q.append((yy, xx))
        out.append((np.array(ys), np.array(xs)))
    return out

def refine(a, parts, big=1500):
    """按「整块墨迹」修部件边界：被切到的小块墨迹，大半在部件里 → 整块归部件（底图不留碎渣）；
    大半在外面（数字、字母标注） → 整块留在底图（不把字切掉一角）。大块（坐标轴连着曲线）不动。"""
    ink = color_mask(a, 'nonwhite') & ~color_mask_blue(a)
    for c in CORE: ink &= ~c
    for ys, xs in components(ink):
        n = len(ys)
        if n > big: continue
        for name, m in parts.items():
            if any(m is c for c in CURVE_M): continue      # 曲线靠「沿墨迹生长」定范围，不走这一步
            k = int(m[ys, xs].sum())
            if k == 0 or k == n: continue
            m[ys, xs] = k >= n * 0.5
    return parts

def _ticks_up(base, a, ax_row, lo, hi):
    """在「轴是水平的、刻度朝上」的视图里补刻度（纵轴转置翻转成同样的视图再调用）。
    先量轴的上沿，再量没被碰到的刻度的宽、高、间距，按同一个样子贴到被曲线抠掉的位置。"""
    def dark(x): return (np.min(x, axis=2) < 150) & ~color_mask_blue(x)
    bd, ad = dark(base), dark(a)
    H = bd.shape[0]
    rows = [y for y in range(max(0, ax_row - 12), min(H, ax_row + 12)) if ad[y, lo:hi].mean() > 0.85]
    if not rows: return
    top = rows[0]
    def run(m, x):                                      # 从轴上沿往上数连续墨点
        n = 0
        while top - 1 - n >= 0 and m[top - 1 - n, x]: n += 1
        return n
    rb = np.array([run(bd, x) for x in range(bd.shape[1])]); ra = np.array([run(ad, x) for x in range(ad.shape[1])])
    groups = []
    for x in range(lo, hi):
        if 5 <= rb[x] <= 40:
            if groups and x - groups[-1][-1] <= 1: groups[-1].append(x)
            else: groups.append([x])
    groups = [g for g in groups if len(g) <= 16 and g[0] > lo + 2 and len(g) >= 3]
    if len(groups) < 2: return
    cen = [sum(g) / len(g) for g in groups]
    d = float(np.median([b - c for c, b in zip(cen, cen[1:])]))
    if d < 15: return
    g0 = groups[0]; hw = len(g0) // 2 + 2; c0 = int(round(cen[0])); L = int(np.median([rb[int(round(c))] for c in cen])) + 2
    patch = base[top - L:top, c0 - hw:c0 + hw + 1].copy()
    pd = np.min(patch, axis=2) < 150
    if d >= 30: d /= 2                                  # 留下来的刻度可能是隔一个的：按半间距试，hit 判据挡误补
    k0 = -int((cen[0] - lo) // d)
    for k in range(k0, int((hi - cen[0]) // d) + 1):
        p = int(round(cen[0] + k * d))
        if p - hw < lo or p + hw >= hi: continue
        if rb[p - 2:p + 3].max() >= L - 4: continue     # 整根刻度还在（只剩半截的照样补）
        def hit(q):
            o = a[top - L:top, q - hw:q + hw + 1]
            return (np.min(o, axis=2)[pd] < 150).mean() if o.shape == patch.shape else 0
        q = max(range(p - 3, p + 4), key=hit)
        if hit(q) < 0.85: continue                      # 原图这里得真有一根同样的刻度（曲线斜穿过去凑不满）
        reg = base[top - L:top, q - hw:q + hw + 1]
        reg[:] = np.minimum(reg, patch)

def restore_ticks(base, a, cal):
    """曲线从刻度上穿过时，刻度跟着被抠走了，按没被碰到的刻度补回去。横轴刻度朝上，纵轴刻度朝右。"""
    ox, oy = int(round(cal['ox'])), int(round(cal['oy']))
    H, W = base.shape[:2]
    xa, xb = max(0, ox + 8), min(W, int(cal['ox'] + cal['sx'] * cal['u'][1]) + 40)
    _ticks_up(base, a, oy, xa, xb)
    # 纵轴：转置后行=x，再上下翻，朝右的刻度就成了朝上
    bt, at = base.transpose(1, 0, 2)[::-1], a.transpose(1, 0, 2)[::-1]
    _ticks_up(bt, at, W - 1 - ox, 0, H)
    return base

SPEC = {}
def spec(key, img):
    def deco(fn): SPEC[key] = (img, fn); return fn
    return deco

@spec('ex1', 'img/1e672607b969.png')
def _(a): return {'curve': curve(a, 'ex1', 'dark', 16)}

@spec('toy', 'img/de3401bd4fee.png')
def _(a):
    nw = color_mask(a, 'nonwhite')
    return {'block': rect_mask(a.shape, 358, 12, 432, 66) & nw,
            'spring': rect_mask(a.shape, 370, 64, 405, 167) & nw,
            'curve': curve(a, 'toy', 'magenta', 8)}

@spec('abc', 'img/5a0e570fc363.png')
def _(a):
    nw = color_mask(a, 'nonwhite')
    return {'spring': rect_mask(a.shape, 925, 322, 1000, 840) & nw,
            'b': rect_mask(a.shape, 918, 840, 1003, 922) & nw, 'rod': rect_mask(a.shape, 950, 922, 972, 1064) & nw,
            'c': rect_mask(a.shape, 918, 1062, 1003, 1146) & nw,
            'lb': rect_mask(a.shape, 855, 830, 912, 905) & nw, 'lc': rect_mask(a.shape, 855, 1085, 912, 1150) & nw}

@spec('ex2', 'img/dfae2a4a633b.png')
def _(a):
    c = CAL['ex2a']
    return {'wave': curve(a, 'ex2a', 'magenta', 14),
            'P': dots(a, [(c['ox'] + 4 * c['sx'], c['oy'])], 24), 'Q': dots(a, [(c['ox'] + 8 * c['sx'], c['oy'])], 24),
            'curveB': curve(a, 'ex2b', 'magenta', 14)}

@spec('w1', 'img/df0205545b82.png')
def _(a):
    c = CAL['w1a']
    return {'wave': curve(a, 'w1a', 'dark', 16), 'P': dots(a, [(c['ox'] + 2.5 * c['sx'], c['oy'] - c['sy'] * 2 ** .5)], 24),
            'curveB': curve(a, 'w1b', 'dark', 16)}

@spec('w2', 'img/c88d3f63fab0.png')
def _(a):
    c = CAL['w2a']
    return {'wave': curve(a, 'w2a', 'magenta', 14),
            'M': dots(a, [(c['ox'] + 80 / 12 * c['sx'], c['oy'] - 5 * c['sy'])], 24),
            'N': dots(a, [(c['ox'] + 160 / 3 * c['sx'], c['oy'] + 5 * 3 ** .5 * c['sy'])], 24),
            'curveB': curve(a, 'w2b', 'magenta', 14)}

@spec('ex3', 'img/be8b22f2e331.png')
def _(a):
    nw = color_mask(a, 'nonwhite')
    return {'pend': rect_mask(a.shape, 1222, 166, 1278, 822) & nw, 'curve': curve(a, 'ex3', 'dark', 30)}

@spec('twin', 'img/1a405a7eac8b.png')
def _(a):
    c = CAL['twinA']; lab = [(int(c['ox'] + u * c['sx'] / 1) - 34, int(c['oy']) + 8, int(c['ox'] + u * c['sx']) + 34, int(c['oy']) + 66) for u in range(1, 9)]
    return {'curveA': keep_text(a, curve(a, 'twinA', 'dark', 16), 'twinA', lab),
            'curveB': keep_text(a, curve(a, 'twinB', 'dark', 16), 'twinB', lab)}

@spec('peg', 'img/31302af9626b.png')
def _(a): return {}

@spec('rods', 'img/ab871ae24801.png')
def _(a):
    nw = color_mask(a, 'nonwhite')
    plate = rect_mask(a.shape, 150, 718, 930, 734) & nw
    A = (rect_mask(a.shape, 215, 478, 335, 722) & nw) & ~plate
    B = (rect_mask(a.shape, 505, 165, 740, 722) & nw) & ~plate
    C = (rect_mask(a.shape, 815, 40, 935, 722) & nw) & ~plate
    lab = lambda x0, y0, x1, y1: rect_mask(a.shape, x0, y0, x1, y1) & nw
    return {'plate': plate, 'A': A & ~lab(140, 440, 215, 520), 'B': B & ~lab(540, 130, 610, 215), 'C': C & ~lab(760, 20, 830, 100),
            'lA': lab(140, 440, 215, 520), 'lB': lab(540, 130, 610, 215), 'lC': lab(760, 20, 830, 100)}

@spec('fres', 'img/48d07765c630.png')
def _(a):
    # 甲图实线摆（O→A）：沿摆线方向的窄带 + 摆球
    H, W = a.shape[:2]; yy, xx = np.mgrid[0:H, 0:W]
    O = np.array([302., 142.]); A = np.array([448., 843.])
    d = A - O; Ln = np.hypot(*d); n = d / Ln
    proj = (xx - O[0]) * n[0] + (yy - O[1]) * n[1]; perp = np.abs((xx - O[0]) * n[1] - (yy - O[1]) * n[0])
    line = (proj > 12) & (proj < Ln - 30) & (perp < 7)
    ball = (xx - A[0]) ** 2 + (yy - A[1]) ** 2 <= 46 ** 2
    dk = color_mask(a, 'nonwhite')
    return {'pend': (line | ball) & dk & ~color_mask_blue(a), 'curve': curve(a, 'fres', 'dark', 16)}

@spec('real', 'img/d8e5cf5a74fd.png')
def _(a): return {'curve': curve(a, 'real', 'magenta', 14)}

out = json.load(open(f'{L}/items/layers.json')) if only and os.path.exists(f'{L}/items/layers.json') else {}
for key, (fn, fx) in SPEC.items():
    if only and key not in only: continue
    a = load(fn)
    TICKS.clear(); CORE.clear(); CURVE_M.clear()
    parts = refine(a, fx(a))
    names = list(parts)                     # 部件互不重叠：重叠处归后列出的（点压在曲线上）
    for i, n in enumerate(names):
        for later in names[i + 1:]: parts[n] = parts[n] & ~parts[later]
    nw = color_mask(a, 'nonwhite')
    for _ in range(2):                      # 填针眼：四周大半都是某个部件的孤立墨点归这个部件（不然底图上沿线留一串黑点）
        allm = np.zeros(a.shape[:2], bool)
        for m in parts.values(): allm |= m
        for n in names:
            m = parts[n]; cnt = sum(np.roll(np.roll(m, dy, 0), dx, 1).astype(int) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx)
            add = nw & ~allm & (cnt >= 5); parts[n] = m | add; allm |= add
    os.makedirs(f'{L}/items/layers/{key}', exist_ok=True)
    allm = np.zeros(a.shape[:2], bool)
    for m in parts.values(): allm |= m
    cm = np.zeros(a.shape[:2], bool)
    for name, m in parts.items():
        if any(m is c for c in CURVE_M) or any((m & c).sum() > 0.8 * max(1, m.sum()) for c in CURVE_M): cm |= m
    base = fill_back(a, allm & ~cm) if (allm & ~cm).any() else a.copy()
    if cm.any(): base = bridge(base, a, cm)
    for cal in TICKS: base = restore_ticks(base, a, cal)
    Image.fromarray(base.astype(np.uint8)).save(f'{L}/items/layers/{key}/base.png')
    sp = {}
    for name, m in parts.items():
        s = sprite(a, m, base)
        Image.fromarray(s).save(f'{L}/items/layers/{key}/{name}.png')
        ys, xs = np.nonzero(m)
        sp[name] = {'file': f'layers/{key}/{name}.png', 'bbox': [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1] if len(xs) else None}
    comp = composite(base, [np.asarray(Image.open(f'{L}/items/layers/{key}/{n}.png')).astype(float) for n in parts])
    diff = np.abs(comp - a).max(axis=2)
    out[key] = {'img': fn, 'base': f'layers/{key}/base.png', 'parts': sp,
                'diff_mean': round(float(diff.mean()), 3), 'diff_max': int(diff.max()), 'diff_px_over_8': int((diff > 8).sum())}
    H, W = diff.shape
    sheet = np.full((H, W * 3 + 40, 3), 255, np.uint8)
    sheet[:, :W] = a; sheet[:, W + 20:2 * W + 20] = np.clip(comp, 0, 255); sheet[:, 2 * W + 40:] = 255 - np.clip(diff * 8, 0, 255)[..., None].astype(np.uint8)
    im = Image.fromarray(sheet); im.thumbnail((1800, 900)); im.save(f'_tmp/layers_check/{key}.png')
    print(f'{key:5s} 部件 {list(parts)}  静止合成与原图：平均差 {out[key]["diff_mean"]}，最大差 {out[key]["diff_max"]}，差>8 的像素 {out[key]["diff_px_over_8"]}')
json.dump(out, open(f'{L}/items/layers.json', 'w'), indent=1)
