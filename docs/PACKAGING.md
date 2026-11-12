# teach-studio 打包方案（上课软件）

2026-10-05 立，0.0.1 首发、0.0.2 加粉笔；10-06 出 0.0.3（修知识点切例题糊屏、加提示按钮）、0.0.4（首页能滚动）。**照这份做，别另起炉灶**：本机不装打包工具，借 GitHub 的机器打。
2026-11-12 起产物改传 **GitHub Release**（不再用 `upload-artifact`），原因见文末「坑」第 8 条。

## 出什么

| 文件（GitHub Release `v<版本>` 的附件，下载后放 `classroom/dist/`） | 给谁 | 打包机器 |
|---|---|---|
| `teach-studio-<版本>-mac-arm64.dmg` | M 系列 Mac | `macos-latest` |
| `teach-studio-<版本>-mac-x64.dmg` | Intel Mac | `macos-15-intel` |
| `teach-studio-<版本>-win-setup.exe` | Windows 安装版（希沃） | `windows-latest` |
| `teach-studio-<版本>-win-portable.exe` | Windows 便携版，双击就用 | `windows-latest` |

软件名 `teach-studio`，图标用 Electron 默认的。小蔡 10-05 定的就这四个包；README 里早先写的「绿色 zip」不出。

## 怎么打（四步）

1. **升版本号**：`classroom/package.json` 的 `version` 和 `classroom/package-lock.json` 第 3、9 行一起改（两处不一致 `npm ci` 可能报错）。不升的话新旧包文件名一样，希沃上分不出来。
2. **提交并推送** `feat/classroom`：
   ```
   git push            # 分支已跟踪 origin/feat/classroom
   ```
   只要这次推送改了 `classroom/**`（`docs/` 和 `README.md` 除外）或工作流文件，就自动开打；只改文档推上去不会打包。也可以在 GitHub 的 Actions 页面手动点「打包 teach-studio」。
3. **等它打完**（三台约 5–10 分钟）：
   ```
   gh run list --repo kiryusento2017/edu_book_generator --branch feat/classroom --limit 1
   gh run watch <运行编号> --repo kiryusento2017/edu_book_generator --exit-status
   ```
4. **下载并覆盖 dist**：
   ```
   cd classroom
   rm -f dist/*.dmg dist/*.exe
   gh release download v0.0.5 --repo kiryusento2017/edu_book_generator --dir dist
   ```
   Release 由工作流的 `release` job 自动建好，附件名就是上表那四个；同版本重跑会覆盖（`--clobber`）。

## 怎么验

- **M 系列包能在本机验**：先关掉课件窗口（不然 8765 端口被占），挂载 dmg，直接跑里面的程序，`curl` 首页、课件页、`player/vendor/katex/katex.min.js` 三个都要 200，再退出、卸载。
- Intel 包：挂载后 `file …/Contents/MacOS/teach-studio` 应为 `x86_64`。
- Windows 两个包：本机只能 `file` 看一眼，**真能不能用要小蔡拷到希沃上装**。`file` 显示 `PE32 … Intel 80386 … Nullsoft` 是正常的：外面那层是 32 位的安装壳，里面装的是 64 位程序。

## 相关文件（改打包就改这几个）

| 文件 | 作用 |
|---|---|
| `classroom/electron-builder.yml` | 软件名、打进包的目录（只 `main/ player/ lessons/ answer_page/`）、四种包的文件名 |
| `.github/workflows/build-classroom.yml`（仓库根） | 三台机器、触发条件、建 Release 并上传产物 |
| `classroom/main/electron.mjs` | 打包后把学生作答记录指到系统数据目录（`CLASSROOM_RECORDS`） |
| `classroom/main/server.mjs` | 读 `CLASSROOM_RECORDS`，没有就用开发时的 `userdata/records` |

## 坑（都踩过或查实过）

1. **gh 令牌要有 `workflow` 权限**，否则推不上 `.github/workflows`（报 `refusing to allow an OAuth App … without workflow scope`）。10-05 已补；哪天又报，让小蔡在输入框跑 `! gh auth refresh -h github.com -s workflow`。
2. **包没签名**。Mac 首次打开要去「系统设置 → 隐私与安全性」点「仍要打开」；Windows 的 SmartScreen 点「更多信息 → 仍要运行」。免掉要买证书。
3. **打包后程序目录只读**：任何要写盘的东西都得走系统数据目录（`app.getPath('userData')`），别写进程序目录。
4. **`macos-15-intel` 是 GitHub 最后一个 Intel 镜像，2027-08 到期**，到期后 Intel 包出不了。
5. **测试脚本要 8765 服务在跑**：课件窗口一关服务就停。只做测试时用 `node main/server.mjs &`，不必开窗口打扰小蔡。
6. **只想同步代码、不想打包**：最后一个提交的信息里带 `[skip ci]`，这次推送就不会触发打包（10-05 收尾时就是这么推的）。
7. 和小蔡的云端项目同名（也叫 teach-studio），两个装在同一台机器上快捷方式和安装目录可能撞。
8. **artifact 存储配额 500MB**（Free 账户，[官方配额](https://docs.github.com/en/billing/reference/product-usage-included)）：四个包合计约 513MB，0.0.5 那次三台机器都构建成功、全卡在 `upload-artifact`（`Artifact storage quota has been hit`）。所以 0.0.5 起改传 GitHub Release，`gh run download` 换成 `gh release download`。**别把 `upload-artifact` 加回去**。

## 本机不装包

本机用 `/Applications/teach-studio.app`：它只是个启动器，直接跑 `classroom/` 这个开发目录，改了代码点开就是最新的，不用打包。它的 Info.plist 补过 `CFBundleIdentifier=com.canlin.teachstudio.dev`（不补的话启动台和聚焦里找不到它）；换图标、补标识的做法见记忆 `reference_osacompile_applet_icon`。
