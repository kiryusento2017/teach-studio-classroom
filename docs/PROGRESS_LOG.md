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
