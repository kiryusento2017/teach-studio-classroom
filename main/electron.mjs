// 上课软件外壳：启动时带起局域网服务，全屏打开课件。
// 软件比浏览器多的第一件事：声音可以直接播放，不用先点一下。
import { app, BrowserWindow, ipcMain } from 'electron';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// 打包后的程序目录是只读的：学生作答记录改存到系统给本软件的数据目录（开发时仍存 userdata/）
if (app.isPackaged) process.env.CLASSROOM_RECORDS = join(app.getPath('userData'), 'records');
await import('./server.mjs');

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const PORT = Number(process.env.CLASSROOM_PORT || 8765);
const START = process.argv.find(a => a.startsWith('--open='))?.slice(7)
  ?? '/player/index.html';                                 // 打开先进首页选课

app.whenReady().then(() => {
  const win = new BrowserWindow({
    width: 1600, height: 900, fullscreen: true, backgroundColor: '#FDF6F0',
    autoHideMenuBar: true, title: 'teach-studio',
    webPreferences: { backgroundThrottling: false, preload: fileURLToPath(new URL('./preload.cjs', import.meta.url)), contextIsolation: true, sandbox: true },
  });
  ipcMain.on('classroom:quit', event => {
    if (event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame) return;
    if (new URL(event.senderFrame.url).origin !== `http://localhost:${PORT}`) return;
    app.quit();
  });
  win.loadURL(`http://localhost:${PORT}${START}`);
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'Escape') win.setFullScreen(false);
    if (input.key === 'F11') win.setFullScreen(!win.isFullScreen());
  });
});

app.on('window-all-closed', () => app.quit());
