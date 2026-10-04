# classroom 进度档

## 2026-10-04 · 断点

**已完成**：
- 分支 `feat/classroom`；目录骨架 + README
- 第九讲 16 题 20 图原样抽取（`tools/extract_items.mjs`）
- 蹦极物理模型 + 5 条测试（`lessons/phys_g1tx_lec9/sims/bungee.mjs`）
- 局域网服务（`main/server.mjs`）：扫码作答、诊断记录写 `userdata/records/`
- 通用作答页（`answer_page/position.html`，在刻度上标位置）
- **例 1 样题**（`lessons/phys_g1tx_lec9/slides/ex1_bungee.html`）：预测→全班预测上绳→观察→解释→结论卡→原题→逐条判断，7 步

**下一步**：小蔡看样题、手机实测扫码；认可后按同样写法做其余题与模块。

**关键状态**：
- 起服务：`cd classroom && npm run serve`；大屏开 `http://localhost:8765/lessons/phys_g1tx_lec9/slides/ex1_bungee.html`
- 截图验证：URL 加 `?step=N&t=秒` 冻结画面并关过渡；无头 Chrome 截完不退出，用 `perl -e 'alarm 30; exec @ARGV'` 包一层
- 例 1 解析来源 ai:claude-opus-5.5，待老师审
- 工作台 master 上原有 `app/main.js`、`requirements.txt` 改动与两个未跟踪文件不是本任务的，不碰
