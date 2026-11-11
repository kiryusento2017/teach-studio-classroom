const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('classroomDesktop', {
  quit: () => ipcRenderer.send('classroom:quit'),
});
