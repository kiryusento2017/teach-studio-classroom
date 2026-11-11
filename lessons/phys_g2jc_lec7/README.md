# 第 7 讲 · 机械振动（高二精创）

2026-11-11 初版。上课顺序与分镜见 `classroom/docs/phys_g2jc_lec7_lesson_plan.md`「课件分镜」一节。单摆另成一讲，未做。

## 打开

```sh
cd classroom && CLASSROOM_PORT=9179 node main/server.mjs
```

浏览器打开 http://127.0.0.1:9179/lessons/phys_g2jc_lec7/index.html （`?scene=6` 直接进第 6 幕）。尚未加入首页目录（`player/catalog.json` 待小蔡同意）。

## 操作

- 外面只有四个按钮：上一幕、下一幕、笔、橡皮擦；键盘 ← → 与翻页笔（PageUp / PageDown）同样翻幕；Esc 收起笔。
- 每幕一进来知识点全部显示，换幕清空；笔迹按幕分开保存，翻回来还在。
- 镜 2：拖振子、松手振动；位移/速度/弹力/加速度四个开关；表格点一格显示，再点收起；静音键。
- 镜 4：点「拍照」→ 每 T/16 一张残影 → 连成曲线 → 圆自动出现；角度按钮跳到对应状态并停住，「继续」恢复。
- 镜 7：质量、劲度系数、振幅三个滑块，实时显示 T = 2π√(m/k)。

## 共 21 幕

标题 · 机械振动 · 弹簧振子模型 · 概念辨析 · 竖直弹簧振子 · 练习 · 简谐运动 · 练习 · 振动图像 · 例 1 · 对称性与周期性 · 练 2-1 · 例 2 · 练 1-1 · 练 2-2 · 练 1-2 · 周期公式 · 例 3 · 练 3-1 · 练 3-2 · 练 3-3

## 来源

- 讲义题（10 道）：`tools/extract_lec7_problems.py` 用 pandoc 从讲义 docx 导出，题干与原图不改一字；生成 `problems_docx.js`，勿手改。
- 补充题（3 道）：黄夫人讲义 p397、p404 为看图转写，概念辨析据跳跳第 1 讲字幕整理，**需小蔡核对**。
- 秋千照片 `img/swing.jpg`：Wikimedia Commons「Swingset in playground (Unsplash).jpg」，CC0。
- 音效全部 WebAudio 现场合成，无音频文件。

## 验证

```sh
node --test classroom/tests/lec7_physics.test.mjs          # 物理内核 6/6
node classroom/tools/check_lec7.mjs http://127.0.0.1:9179 1920x1080
node classroom/tools/check_lec7.mjs http://127.0.0.1:9179 1280x720
```

2026-11-11 实测：两种尺寸 21 幕零报错；镜 2 拖动松手振幅 = 拉开距离；镜 4 π/6 按钮停在 θ = π/6；镜 7 周期 = 2π√(m/k)；翻页键到底再回到头。
**已知问题**：镜 4 知识栏 7 条在最小字号 20px 下仍放不下（最后一条被截），待小蔡定。
**未验**：希沃/Windows 实机；音效只在代码层面接通，未用耳朵听过；拖动只在无头浏览器里用鼠标模拟过，未在触屏上试。
