# classroom — 上课子应用

教师工作台（终末诗篇工作台）「教学」组下的**上课**功能，先作为独立子应用开发。
大屏（希沃 / Windows）全屏放课件，学生手机扫码作答，诊断记录存本地。

2026-10-04 立。起因：教研会（10-05）要拿一讲课件演示新课型，数理化通用。

## 和工作台的关系

- 独立的 Electron 外壳、独立 `package.json`、独立打包；**不引用工作台任何代码**（铁则 6）。
- 以后并入：工作台「教学」组加「上课」入口，直接打开本播放器，课件包原样可用。
- 工作台铁则全部适用，以下是本子应用的拍板（小蔡 2026-10-04）：
  - **铁则 9 例外**：Windows 除绿色 zip 与单 exe 便携版外，**另出 NSIS 安装包**（会写注册表卸载项）。小蔡：「多一个版本而已，出吧」。
  - **暂不做自动更新**；并入工作台时改用铁则 11 那一套。
  - 进度档在本目录 `docs/PROGRESS_LOG.md`，不混进工作台主进度档。

## 目录

```
main/            Electron 主进程：窗口、局域网诊断服务、phyphox 中转、记录写入
player/          播放器（通用，不含任何学科内容——铁则 12①）
  parts/         结论卡、分步提示、诊断柱状图
  vendor/katex/  KaTeX 本地化，禁 CDN
answer_page/     学生手机作答页
lessons/         课件包，一讲一个文件夹，学科写在 manifest.json
  _pitch/        课型方案页（教研会上台用）
  phys_g1tx_lec9/    高一天锡 第九讲 力与运动的进阶模型 I（主案例）
  phys_g2tx_lec5_6/  高二天锡 第五、六讲 振动与波（两个互动页）
content/         内容脚本（md，给小蔡审）
tools/           从 edu_book_template 原样抽题抽图（只读那边，铁则 2 + vendor 拷贝制）
tests/
docs/            本子应用进度档
userdata/        运行时生成：诊断记录（不入库）
_tmp/            临时产物（不入库）
```

## 内容规矩

- 题目文字与原图由 `tools/` 脚本从 `edu_book_template` 原样抽取，**不手抄、不改字**；原书疑点只报不改。
- 答案与解析每条带 `source`：`rule`（原书 / 题库解析）、`ai:<模型>`、`human:<who>`（§15-101）。
- 课型：现象 → 猜想 → 建模 → 结论卡 → 精讲 → 自查。不做游戏化（无积分、无排名、无点名）。

## 发布与打包

**怎么打包、出哪四个包、怎么验、踩过的坑：一律看 [`docs/PACKAGING.md`](docs/PACKAGING.md)。**
软件名 `teach-studio`；借 GitHub Actions 打（M 系列 Mac、Intel Mac、Windows 安装版、Windows 便携版），产物放 `dist/`（不入库）。
小蔡 10-05 定的就这四个包，早先写的「绿色 zip」不出。本机不装包，`/Applications/teach-studio.app` 直接跑本目录开发版。

## 索引（找东西从这里进）

**文档**
| 文件 | 内容 |
|---|---|
| [`docs/PROGRESS_LOG.md`](docs/PROGRESS_LOG.md) | 进度档，最后一节标「新会话交接点 · 从这里接」；每天的教训也在里面 |
| [`docs/PACKAGING.md`](docs/PACKAGING.md) | 打包方案（照它做，别另起炉灶） |

**黑板课（10-04 起的新方向：画面跟着老师的手走）**
| 文件 | 内容 |
|---|---|
| `player/board.js` / `board.css` | 黑板引擎：手势、倒带、翻页笔代做、提示（左侧按钮或 P 键）、M 目录、板书、公式层（KaTeX）、粉笔与板擦 |
| `player/compose.js` | 几段黑板拼成一节课 |
| `lessons/demo_wave/index.html` | 「波形图与振动图」整节（知识点七幕 `wave.js` + 例题 `ex2.js`）；`ex2.html` 是例题单独页（待定删不删） |
| `player/catalog.json` | 首页选课列表 |

**旧版（自播片子式，10-04 被否，暂留不动）**：`player/app.js` `deck.js` `film.js`、`lessons/phys_g2tx_lec5/`、`lessons/phys_g1tx_lec9/`。

**工具**（都在 `tools/`，用法写在各文件开头；要 8765 服务在跑的，先开窗口或 `node main/server.mjs &`）
| 文件 | 作用 |
|---|---|
| `run_all_steps.mjs` | 整节课自检：翻页笔代做到底，查卡住和报错 |
| `chalk_check.mjs` | 粉笔与板擦自检 |
| `check_lesson.mjs` | 旧版整讲体检 |
| `shot.mjs` / `shot.sh` | 课件页截图 |
| `extract_items.mjs` / `extract_lesson.mjs` | 从 edu_book_template 原样抽题、抽整讲（只读那边） |
| `fig_layers.py` / `fig_calib.py` | 题图分层抠图、标定 |
| `tts.mjs` | 旧版旁白生成 |
