"""第 12 讲 · 波的形成与描述（精创）：从讲义 docx 确定性抽题 → lessons/demo_wave/problems_docx.js

确定性转换（项目铁则 2）：pandoc 把 docx 转成 markdown + 原图，19 个旧版 MathType .wmf
和 3 个内联公式小图映射为高清 KaTeX 公式（均已逐张放大人工核对），题干选项一字不改。

用法（在 classroom 目录）：
    python tools/extract_lec12_problems.py "<讲义.docx 路径>"
"""
import json, re, shutil, subprocess, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
LESSON = HERE.parent / 'lessons' / 'demo_wave'

# 逐张放大核对过的内联公式图 → LaTeX（供 KaTeX 渲染）
INLINE_FORMULA = {
    'image11.wmf': r'$\frac{7}{6}$',
    'image21.png': r'$v=80\,\mathrm{m/s}$',
    'image22.png': r'$SP=3.8\,\mathrm{m}$',
    'image23.png': r'$SQ=5.0\,\mathrm{m}$',
    'image27.wmf': r'$t=0$',
    'image28.wmf': r'$M$',
    'image29.wmf': r'$N$',
    'image30.wmf': r'$0.8\,\mathrm{m}$',
    'image31.wmf': r'$2\,\mathrm{m/s}$',
    'image32.wmf': r'$x$',
    'image34.wmf': r'$x=2\,\mathrm{m}$',
    'image36.wmf': r'$0.25\,\mathrm{Hz}$',
    'image37.wmf': r'$4\,\mathrm{m}$',
    'image38.wmf': r'$0.5\,\mathrm{s}$',
    'image41.wmf': r'$P$',
    'image42.wmf': r'$Q$',
    'image43.wmf': r'$10\,\mathrm{m}$',
    'image44.wmf': r'$y$',
    'image45.wmf': r'$7\,\mathrm{s}$',
    'image46.wmf': r'$6\,\mathrm{m}$',
    'image47.wmf': r'$x=12\,\mathrm{m}$',
    'image48.wmf': r'$x=18\,\mathrm{m}$',
}

# 18 道题的有序定义：(起始正则, key, 显示标签, 所属题型, 答案与要点解析)
ITEMS = [
    (r'^例1．', 'li1', '例 1', '题型01 · 波的形成和传播', 'C',
     r'波速由介质决定，质点振动速度随时间周期性变化，二者无关；波源停振后已形成的波继续传播。'),
    (r'^练1-1．', 'l1_1', '练 1-1', '题型01 · 波的形成和传播', 'C',
     r'横波振动方向与传播方向垂直（A 错）；波速与振速无关（B 错）；质点不随波迁移（D 错）；$f_{\text{波}}=f_{\text{源}}$（C 对）。'),
    (r'^练1-2．', 'l1_2', '练 1-2', '题型01 · 波的形成和传播', 'D',
     r'纵波振动与传播共线（A 错）；相距 $\frac{\lambda}{2}$ 两点位移大小相等、方向相反（B 错）；质点不迁移（C 错）；间隔 $T$ 波形重合（D 对）。'),
    (r'例2．', 'li2', '例 2', '题型02 · 质点振动的特点', 'A',
     r'$F$ 向下振 $\Rightarrow$ 同侧法判波沿 $-x$ 轴向左传（C 错）；向左传时 $B$、$H$ 均向上振（A 对）；质点不右移（B 错）；$D$ 向下直接回平衡位置，比先上再下的 $B$ 先回到平衡位置（D 错）。'),
    (r'^练2-1．', 'l2_1', '练 2-1', '题型02 · 质点振动的特点', 'A',
     r'纵波振动与传播共线，故有时同向有时反向（A 对）；横波始终垂直（B 错）；质点不迁移（C 错）；空气主要传纵波（D 错）。'),
    (r'^练2-2．', 'l2_2', '练 2-2', '题型02 · 质点振动的特点', 'D',
     r'各点步调有延迟（A 错）；质点不右移（B 错）；各点频率均等于波源（C 错）；波向左传则左点落后于右点（D 对）。'),
    (r'^例3．', 'li3', '例 3', '题型03 · 机械波的描述', 'D',
     r'同一根绳波速 $v$ 不变（B、C 错）；越靠近手（后发出）波长越短（A 错），由 $v=\lambda f$ 知 $f$ 逐渐增大（D 对）。'),
    (r'^练3-1．', 'l3_1', '练 3-1', '题型03 · 机械波的描述', 'B',
     r'$T=1/f=1\times10^{-7}\,\mathrm{s}$，由图 $\lambda=14\times10^{-2}\,\mathrm{mm}=1.4\times10^{-4}\,\mathrm{m}\Rightarrow v=\lambda f=1.4\times10^{3}\,\mathrm{m/s}$（C 对）；$1.25T$ 路程 $5A=2\,\mathrm{mm}$（A 对）；$M$ 向下起振，第一次到 $+0.2\,\mathrm{mm}=\frac{A}{2}$ 为 $(\frac{1}{2}+\frac{1}{12})T=\frac{7}{12}\times10^{-7}\,\mathrm{s}$（B 错，选 B）；$MN=\frac{5}{4}\lambda$，波传到 $N$ 需 $1.25T$，$1.5T$ 时 $N$ 向下振了 $0.25T$ 恰在波谷（D 对）。'),
    (r'练3-2．', 'l3_2', '练 3-2', '题型03 · 机械波的描述', 'D',
     r'由图 $\lambda=8\,\mathrm{m},\ T=2.0\,\mathrm{s}\Rightarrow v=4\,\mathrm{m/s}$；$a$ 在波峰速度为 $0$、加速度负最大（A 错）；质点振速不等于波速（B 错）；波沿 $+x$ 传，上坡下 $\Rightarrow c$ 沿 $-y$ 向下振（C 错）；$0.50\,\mathrm{s}$ 传播 $v\Delta t=2\,\mathrm{m}$（D 对）。'),
    (r'^例4．', 'li4', '例 4（多选）', '题型04 · 波长、频率与波速', 'BD',
     r'必须是「相邻」两波峰距离才为一个波长（A 错）；$f$ 由波源决定（B 对）；波速与振速无关（C 错）；跨介质 $f$ 不变、$v$ 变 $\Rightarrow \lambda$ 变（D 对）。'),
    (r'^练4-1．', 'l4_1', '练 4-1', '题型04 · 波长、频率与波速', 'C',
     r'$\lambda=v/f=80/100=0.8\,\mathrm{m}$；$SP=3.8\,\mathrm{m}=4\frac{3}{4}\lambda$（落后 $\frac{3}{4}T$）、$SQ=5.0\,\mathrm{m}=6\frac{1}{4}\lambda$（落后 $\frac{1}{4}T$）。$S$ 正向上过平衡位置 $\Rightarrow \frac{3}{4}T$ 前在波峰、$\frac{1}{4}T$ 前在波谷，故 $P$ 在波峰、$Q$ 在波谷（C 对）。'),
    (r'^练4-2．', 'l4_2', '练 4-2（解答）', '题型04 · 波长、频率与波速', '(1) $v=3\\,\\mathrm{m/s},\\ \\lambda=6\\,\\mathrm{m}$；(2) $y=6\\sin(\\pi t)\\,\\mathrm{cm}$',
     r'(1) $v=\frac{\Delta x}{\Delta t}=\frac{9}{3}=3\,\mathrm{m/s}$，由图 $T=2\,\mathrm{s}\Rightarrow \lambda=vT=6\,\mathrm{m}$；(2) $A=6\,\mathrm{cm},\ \omega=\frac{2\pi}{T}=\pi\,\mathrm{rad/s}$，故 $y=6\sin(\pi t)\,\mathrm{cm}$。'),
    (r'例5．', 'li5', '例 5', '题型05 · 波动图像与振动图像', 'B',
     r'图甲 $A=0.4\,\mathrm{m},\ \lambda=4\,\mathrm{m}$（A 错）；图乙 $T=2\,\mathrm{s}\Rightarrow v=\frac{\lambda}{T}=2\,\mathrm{m/s}$（B 对）；$MN=\frac{\lambda}{2}$ 反相（C 错）；$t=0$ 时 $M$ 向上振 $\Rightarrow$ 同侧法判波沿 $-x$ 轴向左传（D 错）。'),
    (r'练5-1．', 'l5_1', '练 5-1', '题型05 · 波动图像与振动图像', 'B',
     r'波向右传，同侧法判 $t=0$ 时 $P$ 向上振（A 错）；第二次回到图示位置经过 $1T\Rightarrow T=1\,\mathrm{s}$，由图 $\lambda=2\,\mathrm{m}\Rightarrow v=2\,\mathrm{m/s}$（B 对）；$1.25\,\mathrm{s}$ 时 $P$ 向下（C 错）；$1.5\,\mathrm{s}$ 时 $P$ 向下远离平衡位置，速度减小、加速度增大（D 错）。'),
    (r'^练5-2．', 'l5_2', '练 5-2', '题型05 · 波动图像与振动图像', 'D',
     r'图甲 $\lambda=4\,\mathrm{m}$，图乙 $T=1.0\,\mathrm{s}\Rightarrow f=1\,\mathrm{Hz}$（A 错）；明显衍射需障碍物尺寸不大于或接近 $\lambda$（B 错）；再过 $0.5\,\mathrm{s}=\frac{T}{2}$，$P$ 在平衡位置动能最大（C 错）；$t=0$ 时 $P$ 向上振 $\Rightarrow$ 同侧法判波沿 $+x$ 轴传播（D 对）。'),
    (r'^例6．', 'li6', '例 6', '题型06 · 波的多解问题', 'A',
     r'$\lambda=8\,\mathrm{m}$，$C$ 在 $x=5\,\mathrm{m}$。$t=1\,\mathrm{s}$ 过平衡位置：向右传 $\Delta x=4n+1\Rightarrow v=4n+1$（$1,5,\dots,21$）；向左传 $\Delta x=4n+3\Rightarrow v=4n+3$（$3,7,\dots,19,23$）。波速必为奇数，不可能为 $24\,\mathrm{m/s}$（选 A）。'),
    (r'练6-1．', 'l6_1', '练 6-1', '题型06 · 波的多解问题', 'D',
     r'$T=6\,\mathrm{s}$，$Q$ 在 $t=0$ 向上起振（A 错）；$P$ 比 $Q$ 早 $\Delta t=6n+4\,\mathrm{s}$（$4,10,16\dots$，B 错）；$v=\frac{10}{6n+4}$（$2.5,1\dots$，C 错）；$\lambda=vT=\frac{30}{3n+2}\,\mathrm{m}$，$n=1$ 时 $\lambda=6\,\mathrm{m}$（D 对）。'),
    (r'^练6-2．', 'l6_2', '练 6-2', '题型06 · 波的多解问题', 'B',
     r'由图 $T=12\,\mathrm{s}$（A 错）；波沿 $+x$ 传，$\Delta x=6\,\mathrm{m}=(n+\frac{3}{4})\lambda\Rightarrow \lambda=\frac{24}{4n+3}\,\mathrm{m}$，$n=0$ 时 $\lambda=8\,\mathrm{m}$（B 对）；$0\sim4\,\mathrm{s}$ 内 $x_2$ 路程为 $8-2\sqrt{3}\,\mathrm{cm}\ne6\,\mathrm{cm}$（C 错）；$x_1$ 向上过平衡位置时 $x_2$ 在波峰（D 错）。'),
]

STOP_RE = re.compile(r'^(##\s|\*\*模块|\*\*题型)')


def pandoc(args, data=None):
    return subprocess.run(['pandoc', *args], input=data, capture_output=True, text=True, check=True).stdout


def clean_md(chunk, img_dir, key, imgs):
    # 去掉 blockquote 符号 `> `
    chunk = re.sub(r'^>\s?', '', chunk, flags=re.M)
    # 先替换内联公式图，再复制真题图
    def repl(m):
        src = Path(m.group(1))
        fname = src.name
        if fname in INLINE_FORMULA:
            return INLINE_FORMULA[fname]
        if src.suffix.lower() in ('.wmf', '.emf'):
            sys.exit(f'红灯：未登记的 WMF/EMF 公式图 {fname}（题 {key}）')
        name = f'{key}_{len(imgs) + 1}{src.suffix.lower()}'
        shutil.copy(src, img_dir / name)
        imgs.append(name)
        return ''  # 题图单独放到 images 数组里由黑板右侧/下方排版，避免混在题干行内错位
    chunk = re.sub(r'!\[[^\]]*\]\(([^)]+)\)(\{[^}]*\})?', repl, chunk)
    # 把 pandoc 的 *x* / ^7^ / ~1~ 转为干净文本或 KaTeX
    chunk = re.sub(r'\\~', '~', chunk)
    chunk = re.sub(r'10\^(-?\d+)\^', r'$10^{\1}$', chunk)
    chunk = re.sub(r'\*([A-Za-z][A-Za-z0-9]*)\*', r'$\1$', chunk)
    chunk = chunk.replace('$B$超', 'B超')
    chunk = re.sub(r'\*([t|x|y|v|f|T])=\*', r'$\1=$', chunk)
    # 去掉开头的题号前缀（如 例1． / 练1-1．）
    chunk = re.sub(r'^(例\d+|练\d+-\d+)[．\.]\s*', '', chunk.strip())
    # 整理多余空行
    lines = [re.sub(r'\s+', ' ', l).strip() for l in chunk.splitlines() if l.strip()]
    return lines


def split_stem_and_options(lines):
    """拆出题干和选项行（保留原字不改）。"""
    text = '\n'.join(lines)
    # 把同一行粘在一起的 A．... B．... 拆行
    text = re.sub(r'\s+([BCD][．\.])', r'\n\1', text)
    parts = [p.strip() for p in text.splitlines() if p.strip()]
    stem, opts = [], []
    for p in parts:
        if re.match(r'^[ABCD][．\.]', p):
            opts.append(p)
        else:
            stem.append(p)
    return '\n'.join(stem), opts


def main(docx):
    tmp = Path(tempfile.mkdtemp())
    try:
        md = pandoc([docx, '-t', 'markdown', '--wrap=none', f'--extract-media={tmp}'])
        lines = md.splitlines()
        idx = []
        for pat, key, label, group, ans, explain in ITEMS:
            hits = [i for i, l in enumerate(lines) if re.search(pat, l)]
            if len(hits) != 1:
                sys.exit(f'红灯：标记「{pat}」命中 {len(hits)} 处，应为 1 处')
            idx.append((hits[0], key, label, group, ans, explain))

        img_dir = LESSON / 'img'
        img_dir.mkdir(parents=True, exist_ok=True)
        out = []
        for n, (start, key, label, group, ans, explain) in enumerate(idx):
            end = len(lines)
            for j in range(start + 1, len(lines)):
                if (n + 1 < len(idx) and j == idx[n + 1][0]) or STOP_RE.match(lines[j]):
                    end = j
                    break
            chunk = '\n'.join(lines[start:end]).strip()
            imgs = []
            cleaned = clean_md(chunk, img_dir, key, imgs)
            stem, opts = split_stem_and_options(cleaned)
            out.append({
                'key': key,
                'label': label,
                'group': group,
                'stem': stem,
                'options': opts,
                'images': [f'img/{im}' for im in imgs],
                'answer': ans,
                'explain': explain,
            })

        target = LESSON / 'problems_docx.js'
        target.write_text(
            '// 由 tools/extract_lec12_problems.py 从第 12 讲讲义 docx 确定性生成，请勿手改\n'
            'export const PROBLEMS = ' + json.dumps(out, ensure_ascii=False, indent=2) + ';\n',
            encoding='utf-8',
        )
        print(f'OK: 抽取 {len(out)} 题 → {target}')
        for item in out:
            print(f"  {item['key']:5s} {item['label']:10s} opts={len(item['options'])} imgs={item['images']} stem={item['stem'][:42]}")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    main(sys.argv[1])
