# classroom 进度档

## 2026-10-04 · 断点

**已完成**：
- 分支 `feat/classroom`；目录骨架 + README
- 第九讲 16 题 20 图原样抽取（`tools/extract_items.mjs`）
- 蹦极物理模型 + 5 条测试（`lessons/phys_g1tx_lec9/sims/bungee.mjs`）
- 局域网服务（`main/server.mjs`）：扫码作答、诊断记录写 `userdata/records/`
- 通用作答页（`answer_page/position.html`，在刻度上标位置）
- **例 1 样题**（`lessons/phys_g1tx_lec9/slides/ex1_bungee.html`）：预测→全班预测上绳→观察→解释→结论卡→原题→逐条判断，7 步
- **模块 2 超重与失重**（`slides/mod2_weight.html`）：16 步，电梯模拟 + 例 2、练 2-1、练 2-2
- 共用播放器 `player/deck.css`、`deck.js`；三科浅色主题（色值取自 design_brief 八阶）；KaTeX 0.18.4 本地化
- `items_fix.json`：练 2-1、巩固 2 的图被原书并排排版归错，课件层挪回
- 小蔡 10-04 实测扫码通过（例 1 预测交了 20 m）

**下一步**：模块 1 补练 1-1、练 1-2；模块 3 加速扶梯；模块 4 猴儿爬杆；课型方案页；首页串起来。

**关键状态**：
- 起服务：`cd classroom && npm run serve`；大屏开 `http://localhost:8765/lessons/phys_g1tx_lec9/slides/ex1_bungee.html`
- 截图验证：`tools/shot.sh <页面> <输出目录> <步骤...>`（URL 带 t= 冻结画面、关过渡）
- 小蔡 10-04 定：不用深色底，每科用本科主题色 + 少量点缀（后排看不清）
- 例 1 解析来源 ai:claude-opus-5.5，待老师审
- 工作台 master 上原有 `app/main.js`、`requirements.txt` 改动与两个未跟踪文件不是本任务的，不碰

## 2026-10-04 晚 · 第五讲整讲制作（上一个交接点，已被下一节取代）

**已完成**（lessons/phys_g2tx_lec5）：
- 13 道题题图：分层抠图（tools/fig_layers.py，静止合成与原图逐像素一致）+ 线稿长成立体 + 动起来 + 公式卡片栏（编号对照）
- 画面：cover、map、kpForce、kpCircle（参考圆，课本外）、kpEnergy、kpPaper（斯科特记振仪，课本外）、filmT101（二自由度方程真算三次试调）
- 共用：scenes/kit.js（filmScene 按语音时长排旁白时间轴；kpPage 知识点版式；stepper）

**下一步**：filmQuake → kpWave → filmClock → kpPend → kpGeff → filmBridge → kpResonance → ending；首页 player/index.html + Electron 默认开首页。

**关键状态**：
- 起服务：`node main/server.mjs`（Electron 关了服务也停）；截图 `node tools/shot.mjs lessons/phys_g2tx_lec5/index.html _tmp/shots/x "page=<id>&sub=<步>&t=<秒>"`
- 版面硬线：内容不低于约 830px（字幕区），知识点页模型区 1180×780
- 提交到 4ec3be7（feat/classroom）

## 2026-10-04 深夜 · 第五讲整讲完成（新会话交接点 · 从这里接）

**已完成**：28 页全部有画面（4 段片子、9 个知识点页、13 道题、开篇/路线图/收尾）；首页选课 player/index.html + catalog.json；Electron 默认开首页。
**验证**：`node tools/check_lesson.mjs lessons/phys_g2tx_lec5`（需服务在跑）——全部步骤冻结帧零报错；播放模式翻 91 次到收尾、后退正常。
**下一步**（等小蔡看过再定）：小蔡真机过一遍挑问题；片子音效；scenes/ 下旧版 opening/ style_city/ taipei101/ why_shm/ 是否删除（未引用，等小蔡定）；Windows/mac 打包。
**关键状态**：提交到 feat/classroom；起法 `cd classroom && npm start`。
