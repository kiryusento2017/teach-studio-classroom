"""第 7 讲 · 机械振动：从讲义 docx 抽题目 → lessons/phys_g2jc_lec7/problems_docx.js

确定性转换（项目铁则 2）：pandoc 把 docx 转成 markdown + 原图，再把每道题的 markdown 片段
交给 pandoc 转 HTML（公式保留为 \\( \\) 交给前端 KaTeX）。题干一个字不改。

用法（在 classroom 目录）：
    python tools/extract_lec7_problems.py "<讲义.docx 路径>"
"""
import json, re, shutil, subprocess, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
LESSON = HERE.parent / 'lessons' / 'phys_g2jc_lec7'

# 题目起始标记（行首）→ 显示标签；顺序即讲义顺序
STARTS = [
    ('1.  如图（a）所示', 'li1', '例 1'),
    ('练1-1.', 'l1_1', '练 1-1'),
    ('练1-2.', 'l1_2', '练 1-2'),
    ('2.  如图甲所示，一根粗细均匀的木筷', 'li2', '例 2'),
    ('练2-1.', 'l2_1', '练 2-1'),
    ('练2-2.', 'l2_2', '练 2-2'),
    ('3.  如图甲所示，下端附着重物', 'li3', '例 3'),
    ('练3-1.', 'l3_1', '练 3-1'),
    ('练3-2.', 'l3_2', '练 3-2'),
    ('练3-3.', 'l3_3', '练 3-3'),
    ('2.  如图所示，弹簧振子的平衡位置', 'dt2', '当堂巩固 2'),
    ('3.  如图（a）所示，箱子P', 'dt3', '当堂巩固 3'),
    ('4\\. 如图甲，用轻弹簧悬挂的手机', 'dt4', '当堂巩固 4'),
]


def pandoc(args, data=None):
    return subprocess.run(['pandoc', *args], input=data, capture_output=True, text=True, check=True).stdout


def main(docx):
    tmp = Path(tempfile.mkdtemp())
    md = pandoc([docx, '-t', 'markdown', '--wrap=none', f'--extract-media={tmp}'])
    lines = md.splitlines()
    idx = []
    for marker, key, label in STARTS:
        hits = [i for i, l in enumerate(lines) if l.startswith(marker)]
        if len(hits) != 1:
            sys.exit(f'红灯：标记「{marker}」命中 {len(hits)} 处，应为 1 处')
        idx.append((hits[0], key, label))
    out = {}
    img_dir = LESSON / 'img'
    img_dir.mkdir(parents=True, exist_ok=True)
    for n, (start, key, label) in enumerate(idx):
        end = len(lines)
        # 每道题到下一个空行后的「**粗体标题**」/下一道题/当堂巩固为止
        for j in range(start + 1, len(lines)):
            if (n + 1 < len(idx) and j == idx[n + 1][0]) or lines[j].startswith('**模型') or lines[j].startswith('**当堂'):
                end = j
                break
        chunk = '\n'.join(lines[start:end]).strip()
        # 去掉题号前缀（显示标签另给），图片换成课程内路径
        chunk = re.sub(r'^(练\d-\d\.|\d\\?\.)\s*', '', chunk)
        imgs = []
        def repl(m):
            src = Path(m.group(1))
            name = f'{key}_{len(imgs) + 1}{src.suffix}'
            shutil.copy(src, img_dir / name)
            imgs.append(name)
            return f'![](img/{name})'
        chunk = re.sub(r'!\[[^\]]*\]\(([^)]+)\)(\{[^}]*\})?', repl, chunk)
        html = pandoc(['-f', 'markdown', '-t', 'html', '--mathjax'], chunk)
        out[key] = {'label': label, 'html': html.strip(), 'images': imgs}
    target = LESSON / 'problems_docx.js'
    target.write_text('// 由 tools/extract_lec7_problems.py 从讲义 docx 生成，请勿手改\nexport const DOCX = ' +
                      json.dumps(out, ensure_ascii=False, indent=1) + ';\n', encoding='utf-8')
    print(f'{len(out)} 题 → {target}')
    for k, v in out.items():
        print(k, v['label'], v['images'])


if __name__ == '__main__':
    main(sys.argv[1])
