const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pomodoroAPI', {
  // 统计相关
  getStats: () => ipcRenderer.invoke('get-stats'),
  addPomodoro: (date) => ipcRenderer.invoke('add-pomodoro', date),
  showNotification: (title, body) => ipcRenderer.invoke('show-notification', title, body),

  // 窗口控制
  windowClose: () => ipcRenderer.invoke('window-close'),
  windowMinimize: () => ipcRenderer.invoke('window-minimize'),
  toggleAlwaysOnTop: () => ipcRenderer.invoke('toggle-always-on-top'),
  getAlwaysOnTop: () => ipcRenderer.invoke('get-always-on-top')
});
