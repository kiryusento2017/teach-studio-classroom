"""只读讲义，确定性提取第七讲第一模块的四道原题与图片。"""
import base64
import hashlib
import json
import sys
from pathlib import Path

from bs4 import BeautifulSoup


def extract(source, output):
    raw = source.read_bytes()
    soup = BeautifulSoup(raw, "html.parser")
    questions = soup.select(".q")[:4]
    labels = [q.select_one(".qlab").get_text(strip=True) for q in questions]
    if labels != ["例1", "练1-1", "练1-2", "练1-3"]:
        raise ValueError(f"第一模块题号不符：{labels}")
    output.mkdir(parents=True, exist_ok=True)
    (output / "img").mkdir(exist_ok=True)
    items = []
    for label, question in zip(labels, questions):
        images = []
        for image in question.select("img"):
            prefix, data = image["src"].split(",", 1)
            if prefix != "data:image/png;base64":
                raise ValueError(f"未知图片格式：{prefix}")
            content = base64.b64decode(data)
            digest = hashlib.sha256(content).hexdigest()
            filename = f"img/{digest[:16]}.png"
            (output / filename).write_bytes(content)
            image["src"] = filename
            images.append({"file": filename, "sha256": digest})
        # 保留公式的原始 LaTeX，由播放器本地 KaTeX 排版，避免重复的可视文本。
        for formula in question.select(".tex[data-tex]"):
            formula.clear()
        items.append({"label": label, "html": str(question), "images": images})
    result = {"source": str(source), "sourceSha256": hashlib.sha256(raw).hexdigest(), "items": items}
    (output / "questions.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"提取：{len(items)} 道原题，{sum(len(q['images']) for q in items)} 张原图；源文件只读。")


if __name__ == "__main__":
    extract(Path(sys.argv[1]), Path(sys.argv[2]))
