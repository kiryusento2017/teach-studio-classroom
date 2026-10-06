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

## 2026-10-04 深夜 · 第五讲整讲完成（上一个交接点，已被下一节取代）

**已完成**：28 页全部有画面（4 段片子、9 个知识点页、13 道题、开篇/路线图/收尾）；首页选课 player/index.html + catalog.json；Electron 默认开首页。
**验证**：`node tools/check_lesson.mjs lessons/phys_g2tx_lec5`（需服务在跑）——全部步骤冻结帧零报错；播放模式翻 91 次到收尾、后退正常。
**下一步**（等小蔡看过再定）：小蔡真机过一遍挑问题；片子音效；scenes/ 下旧版 opening/ style_city/ taipei101/ why_shm/ 是否删除（未引用，等小蔡定）；Windows/mac 打包。
**关键状态**：提交到 feat/classroom；起法 `cd classroom && npm start`。

## 2026-10-05 · 黑板课「波形图与振动图」+ 例题 + 打包（上一个交接点，已被下一节取代）

**方向（10-04 改口后）**：课件是老师手里的黑板——画面跟着老师的手走，不自动播、不配旁白；一根手指或一支笔能完成全部操作。第五讲旧版（lessons/phys_g2tx_lec5）按小蔡要求暂不动，删不删等他定。

**已完成**：
- 引擎 `player/board.js`：手势、倒带（时间倒流）、擦除、整幕重来、翻页笔代做、练习提示（P 键，顶部细条）、目录跳转、板书（楷体，公式 KaTeX，写满自动缩小，新一段翻页）、按住定格、公式层（`$…$` 一律 KaTeX）
- `player/compose.js`：几段黑板拼成一节课
- `lessons/demo_wave/`：知识点七幕（wave.js）+ 例题第五讲 39 页变式训练2（ex2.js，讲法完全按小蔡口述：乙图找 0.5 s→角度换算→同侧法；B 用甲图角度尺；C 时间账 0.2+0.3+0.3+0.1，数学验算 N 比 M 晚 0.7 s；D 端点两侧各 0.15 s=T/8↔45°）。index.html 是合并后的一节；ex2.html 单独页暂留，等小蔡定删不删
- 版面规矩：曲线墨色、M 红、N 蓝、时间/角度换算金、绿=对；讲到谁谁亮；推导进演算卡；动效「稳」
- 打包：软件名 teach-studio，**完整方案见 `docs/PACKAGING.md`**。0.0.1 已出；0.0.2 加粉笔（见下方粉笔一节）
- 本机 `/Applications/teach-studio.app` 是启动器，直接跑本目录开发版（Electron 图标）

**验证**：`node tools/run_all_steps.mjs`（需服务在跑）——整节 54 步翻页笔走通、0 卡住、零脚本报错。

**待小蔡定**：前七幕「波形图」卡片红色要不要改；ex2.html 删不删；第五、九讲旧成品删不删（三层清单之前列过）；曼波音频 media/mambo.mp3 还没给；出新包时版本号要往上加。

**关键状态**：分支 feat/classroom 已推远端；起法 `cd classroom && npm start` 或点 teach-studio 图标。

### 10-05 的教训（下次别再踩）

**做事方式**
- 题目讲法听小蔡口述，按他的步骤做动效；自己拟分镜被批「AI 做教案最大的骗局」。他口述里的小错要当场指出（「图一」实为乙图、「0.625」实为 1/8）。
- 讲完一段要撤掉这一段的标注，不然到 D 时四段东西堆在一起，被批「一看就不整洁」。
- 主观设计先摆 2–4 个选项让他挑；工程活（打包）先查旧项目怎么做，只给一个简单方案，装依赖先问。

**物理**
- 相位要用「下一刻往哪走」复核：−5√3 对应 240° 和 300° 两个角，往上振的是 300°（我第一次写成 240°）。

**代码与工具**
- `ease(p)=p²(3−2p)` 在 p>1 时会往回收：曲线「画到一半」就是这个，进度一律先 `Math.min(1, …)`。
- 画布里的 LaTeX 用 ``String.raw`…` ``（`L` 标签）写，普通字符串里 `\t` `\f` `\b` 会被 JS 吃掉。
- 引擎公式层按 ctx 当前变换贴字：段落淡出、下沉、缩放都要用 `ctx.save/translate/globalAlpha`，文字才会跟着走。
- 板书翻页：和翻页同一刻写的那条属于上一页（判断用 `>` 不用 `>=`）；翻页时机是「写新一段第一条板书时」，不是「进新一段时」，否则上一段最后一条板书一闪就没。
- 按住拖的东西（D 的框）手指没动要转成 tap，否则「点一下」被当成拖，步骤卡住。
- 动的东西判定：用竖带/左右位置 + 补上按下到抬手间的位移，不要用定格（小蔡：「不要停」）。
- 测试脚本依赖 Electron 带起的 8765 服务：窗口被关就 `ERR_CONNECTION_REFUSED`，先重开窗口。整节测试 `tools/run_all_steps.mjs` 每步等真的完成再按下一步，比固定等待可靠。
- 打包：gh 令牌要有 `workflow` 权限才能推 `.github/workflows`（10-05 已补）；打包后程序目录只读，作答记录走 `CLASSROOM_RECORDS`（外壳在 `app.isPackaged` 时设到 userData）。
- 本机启动器是 osacompile 做的，换图标要删 `Assets.car` 和 `CFBundleIconName` 再重签。

### 10-05 晚 · 粉笔与板擦、0.0.2 打包
- 左下按钮条：粉笔（黑/深红/深蓝）、倒带、板擦。粉笔字单独一层，不跟倒带走；板擦只擦粉笔字，大小跟着接触面（最小 60 宽、最大 300 宽），连点四下清空。课件里「擦某样东西就退回去」的旧逻辑删了。
- 修：板擦原来只擦报点位置，手快时漏擦；改为擦两次报点之间的整段。
- 手掌能不能被认出来取决于希沃报不报接触面大小，**未在希沃上验证**，小蔡说到时候自己试。
- 版本 0.0.2，打包照 `docs/PACKAGING.md`。

### 10-05 收尾状态
- `dist/` 里是 0.0.2 的四个包（17:41 打出，运行 37291156133）；M 系列包本机启动验过，带粉笔代码；Windows 两个包待小蔡上希沃实测（含手掌能否认成板擦）。
- 所有改动已提交并推到 origin/feat/classroom（最后一次用 `[skip ci]` 推，没有重复打包）。
- `_tmp/` 已清空（本次的截图、测试脚本、日志、第六讲抽取件都删了，可重造）。
- 工作区剩 `app/main.js`、`requirements.txt` 和两个 requirements 未跟踪文件：不是本任务的，按规矩没碰。
- 等小蔡定的事见上方「待小蔡定」，外加：希沃实测结果。

## 2026-10-06 · 修三个毛病、出 0.0.4（新会话交接点 · 从这里接）

**已完成**（都已提交并推到 origin/feat/classroom）：
- 修「知识点讲到最后糊成一团、例题出不来」（`cee9c59`）：`lessons/demo_wave/wave.js` 斜纹那行的注释插在代码中间，把后半行连 `ctx.restore()` 一起注释掉了。第 6 幕斜纹起每帧多压一层画布状态（走到知识点末尾已 212 层），切例题淡入首帧透明度 0 被锁住，此后擦黑板、画例题全按 0 画。顺带：斜纹那条线以前一直没画出来，现在有了。
- 左侧按钮条最上面加「提示」按钮（`fcf5531`）：点一下显示当前步提示、按钮变红，再点隐藏；默认隐藏；P 键照旧，和按钮同步。放最上面是为了粉笔调色板位置不用动。
- 修「首页选课列表在希沃上显示不全、还滚不动」（`8a341e0`）：`deck.css` 给课件页锁了 `html,body { overflow:hidden }`，首页只放开了 body，整页滚动看 html，所以滚不动。首页补 `html { overflow-y:auto }`，没动 deck.css。
- 打包 0.0.3（前两项）、0.0.4（加首页修复），`dist/` 现在只有 0.0.4 的四个包（运行 37405661855）。

**验证**：
- `node tools/run_all_steps.mjs`：54 步 0 卡住、零报错；例题「读题」截图题干、选项、图甲都在。
- 提示按钮：puppeteer 实测默认隐藏 / 点开 / 再点关 / 按 P 同步。
- 首页：1280×720（1920×1080 缩放 150%）下内容高 985，手指拖和滚轮都滚到 265（到底）。
- 两个 dmg 挂载核过：架构 arm64 / x86_64、版本 0.0.4、三处改动都在包里。M 系列包启动实测过：首页、课件页、katex 三个都 200，取到的首页和 board.js 带新改动；Windows 两个包待小蔡上希沃实测（首页手指拖能否拖到底、提示按钮）。

**待小蔡定**（10-05 那几条仍在）：
- 首页课卡上的说明还写着「P 键看提示」（`player/catalog.json`），要不要改成提到左侧按钮——改了要再出包。

**关键状态**：分支 feat/classroom 已推远端；`_tmp/` 已清空；工作区剩 `app/main.js`、`requirements.txt` 和两个 requirements 未跟踪文件，不是本任务的，没碰。

### 10-06 的教训
- **行内注释别插在代码中间**：`//` 会把后半行全吞掉，语法照样合法、不报错。吞掉 `restore()` 的后果要到很后面（换段淡入）才显出来，还会被误认成淡入淡出的问题。
- 查画布「重影/糊成一团」：先看每帧清底那一下的 `globalAlpha` 和 save 栈深度（给 `CanvasRenderingContext2D.prototype` 的 save/restore/fillRect 打桩），比盯画面猜快得多。
- 首页和课件共用 `deck.css`，那里的 `overflow:hidden` 是给固定舞台用的；首页要滚得 html、body 都放开。验首页一律按 1280×720 跑一遍（希沃 150% 缩放的实际大小）。
