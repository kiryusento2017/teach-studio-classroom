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

## 发布目标

Windows（NSIS 安装包 + 绿色 zip + 单 exe 便携版）、macOS Apple Silicon、macOS Intel。
走 GitHub Actions 分机器打包（workflow 待建）。
