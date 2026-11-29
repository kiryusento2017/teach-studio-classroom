"""第 13 讲 · 波的反射、折射和衍射、干涉、多普勒效应（精创）：从讲义 docx 确定性抽题 → lessons/phys_g2jc_lec13/problems_docx.js

确定性转换（项目铁则 2）：pandoc 把 docx 转成 markdown + 原图，15 个旧版 MathType .wmf
公式图均已逐张转 PNG 人工核对映射为高清 KaTeX 公式，题干选项一字不改。

用法（在 classroom 目录）：
    python tools/extract_lec13_problems.py "<讲义.docx 路径>"
"""
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
LESSON = HERE.parent / 'lessons' / 'phys_g2jc_lec13'

# 逐张转 PNG 放大核对过的内联公式图 → LaTeX（供 KaTeX 渲染）
INLINE_FORMULA = {
    'image9.wmf': r'$t=0$',
    'image11.wmf': r'$t=0.2\,\mathrm{s}$',
    'image12.wmf': r'$t=0.5\,\mathrm{s}$',
    'image13.wmf': r'$x_1=-0.2\,\mathrm{m}$',
    'image14.wmf': r'$x_2=1.2\,\mathrm{m}$',
    'image15.wmf': r'$x_P=0.2\,\mathrm{m}$',
    'image16.wmf': r'$x_Q=0.8\,\mathrm{m}$',
    'image17.wmf': r'$x_M=0.5\,\mathrm{m}$',
    'image19.wmf': r'$t_1=0.75\,\mathrm{s}$',
    'image20.wmf': r'$t_2=1.5\,\mathrm{s}$',
    'image23.wmf': r'$\frac{x^2}{16}-\frac{y^2}{9}=1$',
    'image25.wmf': r'$\frac{1}{2}$',
    'image27.wmf': r'$600\,\mathrm{Hz}$',
    'image28.wmf': r'$20\,\mathrm{rad/s}$',
    'image29.wmf': r'$0.8\,\mathrm{m}$',
}

# 19 道题的有序定义：(起始正则, key, 显示标签, 所属题型, 答案, 要点解析)
ITEMS = [
    (r'^例1．', 'li1', '例 1（多选）', '题型01 · 波的反射、折射', 'ACD',
     r'摆摆动加快说明周期偏小，由 $T=2\pi\sqrt{l/g}$ 需增大摆长，螺母下移（A 对）；受迫振动频率与固有频率无关，但振幅与固有频率有关（B 错）；跨介质传播频率 $f$ 不变（C 对）；介质质点只振动不迁移（D 对）。'),
    (r'^练1-1．', 'l1_1', '练 1-1（多选）', '题型01 · 波的反射、折射', 'AC',
     r'夏日雷声轰鸣不绝是云层与地面多次反射（A 对）；隔墙有耳是声波衍射（B 错）；空房间讲话更响是墙壁反射回声叠加（C 对）；深水进浅水传播方向改变是波的折射（D 错）。'),
    (r'^练1-2．', 'l1_2', '练 1-2（多选）', '题型01 · 波的反射、折射', 'AC',
     r'由 $\lambda=v/f$ 及 $f$ 不变可知，$v_1<v_2$ 时折射后波长变大（A、C 对）；垂直入射传播方向不变，但进入新介质后波速和波长依然改变（B 错）；波在界面折射时通常同时存在反射（D 错）。'),
    (r'^例2．', 'li2', '例 2', '题型02 · 波的衍射与明显衍射条件', 'B',
     r'不计反射时，小孔 $B$ 尺寸与波长相近，发生明显衍射使波进入阴影Ⅱ、Ⅲ区；挡板 $A$ 尺寸远大于波长，后方阴影Ⅰ区无明显水波分布（选 B）。'),
    (r'^练2-1．', 'l2_1', '练 2-1', '题型02 · 波的衍射与明显衍射条件', 'C',
     r'甲图狭缝宽度比波长大得多，衍射不明显，波近似直线传播；乙图狭缝宽度与波长相差不大，发生明显衍射，波形向挡板后方明显扩散（选 C）。'),
    (r'^练2-2．', 'l2_2', '练 2-2', '题型02 · 波的衍射与明显衍射条件', 'B',
     r'$A$ 处无明显振动说明衍射不明显。不移动 $M$ 板时，可使 $N$ 板上移减小缝宽，或减小波源频率以增大波长 $\lambda=v/f$（选 B）。'),
    (r'^练2-3．', 'l2_3', '练 2-3', '题型02 · 波的衍射与明显衍射条件', 'D',
     r'要让 $A$ 处水发生明显振动需增强衍射：减小波源频率增大波长（③），或移动 $N$ 板减小狭缝间距（④）（选 D）。'),
    (r'^练2-4．', 'l2_4', '练 2-4', '题型02 · 波的衍射与明显衍射条件', 'C',
     r'通过相同小孔时，$A$ 的衍射更明显且图样中波纹间距更大，故 $\lambda_A > \lambda_B$；同介质水波波速 $v$ 相同，由 $v=\lambda f$ 得 $f_A < f_B$（选 C）。'),
    (r'^例3．', 'li3', '例 3', '题型03 · 波的叠加问题', 'B',
     r'$P$（峰峰相遇）与 $Q$（谷谷相遇）均为振动加强点，振幅均等于原两列波振幅之和（B 对，A 错）；两列波频率相同（C 错）；加强点仍做简谐运动，不会始终停在最大或最小位移处（D 错）。'),
    (r'^练3-1．', 'l3_1', '练 3-1', '题型03 · 波的叠加问题', 'C',
     r'$v=1\,\mathrm{m/s}$。$t=0.2\,\mathrm{s}$ 时两波各平移 $0.2\,\mathrm{m}$，恰在 $F(0.6\,\mathrm{m})$ 处波前刚相遇，合位移为 $0$（A、B、D 错）；$t=0.5\,\mathrm{s}$ 时甲波峰（$0.1+0.5=0.6$）与乙波峰（$1.1-0.5=0.6$）在 $F$ 点重合，合位移最大为 $2A$（C 对）。'),
    (r'^练3-2．', 'l3_2', '练 3-2', '题型03 · 波的叠加问题', 'D',
     r'$\lambda=0.4\,\mathrm{m},\ v=0.4\,\mathrm{m/s}\Rightarrow T=1\,\mathrm{s}$。同侧法知 $P,Q$ 起振均向下：$t_1=0.75\,\mathrm{s}$ 甲传到 $M$ 使 $M$ 向下起振（A 错）；$t_2=1.5\,\mathrm{s}$ 乙传到 $P$ 使 $P$ 向下振动（B 错）；$Q$ 到两源波程差 $\Delta r=0.6\,\mathrm{m}=\frac{3}{2}\lambda$ 为减弱点（C 错）；$M$ 到两源等距 $\Delta r=0$ 且起振同向，为加强点，振幅 $2+2=4\,\mathrm{cm}$（D 对）。'),
    (r'^例4．', 'li4', '例 4', '题型04 · 稳定干涉条件', 'C',
     r'同一振动片带动两杆形成同频、恒定相位差的相干波源，重叠区各质点振动周期均等于振动片周期，同一质点处两波相位差恒定，但不同质点因波程差不同，振动相位并不都相同（C 不正确，选 C）。'),
    (r'练4-1．', 'l4_1', '练 4-1', '题型04 · 稳定干涉条件', 'C',
     r'$Q$ 点是加强点但仍上下振动，并非始终在波峰（A 错）；$R,S$ 为峰谷相遇减弱点，始终减弱（B 错）；$P$ 谷谷、$Q$ 峰峰相遇，$P,Q$ 连线位于中垂线（$\Delta r=0$）上各点始终加强（C 对）；频率不同不能产生稳定干涉（D 错）。'),
    (r'练4-2．', 'l4_2', '练 4-2', '题型04 · 稳定干涉条件', 'B',
     r'双曲线 $\frac{x^2}{16}-\frac{y^2}{9}=1$ 中 $a=4\,\mathrm{cm}$，故 $|AF_1-AF_2|=|BF_1-BF_2|=2a=8\,\mathrm{cm}=2\lambda$（波长整数倍），而 $C,D$ 在中垂线上波程差为 $0$。无论两波源同相或反相，$A,B$ 与 $C,D$ 的加强/减弱性质必然一致（选 B）。'),
    (r'例5．', 'li5', '例 5', '题型05 · 干涉图样与加强/减弱区', 'C',
     r'$a$ 为谷谷相遇、$b$ 为峰峰相遇，$a,b$ 连线是加强区，中点在平衡位置速度最大（A、B 错）；此时 $a,b$ 处于极端位移速度为 $0$，$c,d$ 为同振幅两波峰谷相消始终静止速度为 $0$（C 对）；经 $\frac{T}{2}$ 后 $c,d$ 仍为减弱点（D 错）。'),
    (r'练5-1．', 'l5_1', '练 5-1', '题型05 · 干涉图样与加强/减弱区', 'D',
     r'甲图 $N$ 下移使缝变宽，衍射变不明显（A 错）；增大频率使波长变短，衍射变不明显（B 错）；乙图 $M$ 为峰峰加强点、$N$ 为峰谷减弱点（C 错）；$M$ 经 $\frac{1}{4}T$ 回到平衡位置，位移和加速度均为 $0$（D 对）。'),
    (r'^例6．', 'li6', '例 6', '题型06 · 多普勒效应及其应用', 'A',
     r'警车与汽车相互靠近时，警车接收到的反射波频率增高；相互远离时接收到的反射波频率降低（A 对，B、C、D 错）。'),
    (r'^练6-1．', 'l6_1', '练 6-1', '题型06 · 多普勒效应及其应用', 'C',
     r'A 为声光传播速度差异（时间差）；B 为波速由介质决定；C 为多普勒测速仪利用反射波频率变化测速（对）；D 为波的衍射。'),
    (r'^练6-2．', 'l6_2', '练 6-2', '题型06 · 多普勒效应及其应用', 'B',
     r'声源沿逆时针圆周运动，在 $A$ 点速度水平向左指向 $P$（靠近 $P$，$f>600\,\mathrm{Hz}$，A 错）；在 $B$ 点与 $D$ 点切线速度垂直于 $OP$ 连线，径向分速度为 $0$，接收频率等于 $600\,\mathrm{Hz}$（B 对，D 错）；在 $C$ 点速度水平向右背离 $P$（远离 $P$，$f<600\,\mathrm{Hz}$，C 错）。'),
]

STOP_RE = re.compile(r'^(##\s|\*\*模块|\*\*题型)')


def pandoc(args, data=None):
    return subprocess.run(['pandoc', *args], input=data, capture_output=True, text=True, check=True).stdout


def clean_md(chunk, img_dir, key, imgs):
    chunk = re.sub(r'^>\s?', '', chunk, flags=re.M)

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
        return ''

    chunk = re.sub(r'!\[[^\]]*\]\(([^)]+)\)(\{[^}]*\})?', repl, chunk)
    chunk = re.sub(r'\\~', '~', chunk)
    chunk = re.sub(r'10\^(-?\d+)\^', r'$10^{\1}$', chunk)
    # 整理带下标如 *F*~1~ / *F*~2~ 与 λ*~A~* / *f~A~* 等为标准 KaTeX
    chunk = re.sub(r'λ\*~([A-Za-z0-9]+)~\\?\*', r'$\\lambda_{\1}$', chunk)
    chunk = re.sub(r'\*([A-Za-z])~([A-Za-z0-9]+)~\\?\*', r'$\1_{\2}$', chunk)
    chunk = re.sub(r'\*([A-Za-z])\*~(\d+)~', r'$\1_{\2}$', chunk)
    chunk = chunk.replace('＞', ' $>$ ').replace('＜', ' $<$ ')
    # 整理 *A、B、C、D* 等斜体变量字母组
    chunk = re.sub(r'\*([A-Za-z][A-Za-z0-9]*)\*', r'$\1$', chunk)
    chunk = re.sub(r'\*([A-Za-z](?:、[A-Za-z])+)\*', lambda m: '、'.join(f'${c}$' for c in m.group(1).split('、')), chunk)
    chunk = re.sub(r'^(例\d+|练\d+-\d+)[．\.]\s*', '', chunk.strip())
    lines = [re.sub(r'\s+', ' ', l).strip() for l in chunk.splitlines() if l.strip()]
    return lines


def split_stem_and_options(lines):
    """拆出题干和选项行（保留原字不改）。"""
    text = '\n'.join(lines)
    text = re.sub(r'\s+([ABCD][．\.])', r'\n\1', text)
    parts = [p.strip() for p in text.splitlines() if p.strip()]
    stem, opts = [], []
    for p in parts:
        if re.match(r'^[ABCD][．\.]', p):
            opts.append(p)
        else:
            stem.append(p)
    return '\n'.join(stem), opts


def main(docx):
    tmp = Path(tempfile.mkdtemp(dir='/Users/finiverse/Antigravity_workspace/_scratch'))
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
        for old in img_dir.glob('*'):
            if old.is_file():
                old.unlink()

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
            '// 由 tools/extract_lec13_problems.py 从第 13 讲讲义 docx 确定性生成，请勿手改\n'
            'export const PROBLEMS = ' + json.dumps(out, ensure_ascii=False, indent=2) + ';\n',
            encoding='utf-8',
        )
        print(f'OK: 抽取 {len(out)} 题 → {target}')
        for item in out:
            print(f"  {item['key']:5s} {item['label']:14s} opts={len(item['options'])} imgs={item['images']} stem={item['stem'][:40]}")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    main(sys.argv[1])
