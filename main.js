const electron = require('electron');
const { app, BrowserWindow, Notification, Tray, Menu, nativeImage } = electron;
const ipcMain = electron.ipcMain;
const path = require('path');
const fs = require('fs');

let mainWindow = null;
let tray = null;

const dataPath = path.join(__dirname, 'data', 'stats.json');

function ensureDataDir() {
  const dataDir = path.join(__dirname, 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
}

function loadStats() {
  ensureDataDir();
  try {
    if (fs.existsSync(dataPath)) {
      return JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
    }
  } catch (e) {
    console.error('加载统计数据失败:', e);
  }
  return { total: 0, history: {} };
}

function saveStats(stats) {
  ensureDataDir();
  try {
    fs.writeFileSync(dataPath, JSON.stringify(stats, null, 2));
  } catch (e) {
    console.error('保存统计数据失败:', e);
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 360,
    height: 480,
    resizable: false,
    frame: false,           // 无边框窗口 - 苹果风格
    transparent: true,      // 透明背景 - 支持毛玻璃效果
    alwaysOnTop: false,     // 窗口置顶（可通过设置切换）
    skipTaskbar: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    },
    icon: path.join(__dirname, 'assets', 'icon.png')
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

function createTray() {
  const iconPath = path.join(__dirname, 'assets', 'icon.png');
  let trayIcon;

  if (fs.existsSync(iconPath)) {
    trayIcon = nativeImage.createFromPath(iconPath);
  } else {
    trayIcon = nativeImage.createEmpty();
  }

  tray = new Tray(trayIcon);
  const contextMenu = Menu.buildFromTemplate([
    { label: '显示', click: () => mainWindow.show() },
    { label: '退出', click: () => {
      app.isQuitting = true;
      app.quit();
    }}
  ]);
  tray.setToolTip('番茄钟');
  tray.setContextMenu(contextMenu);

  tray.on('double-click', () => {
    mainWindow.show();
  });
}

function showNotification(title, body) {
  if (Notification.isSupported()) {
    const notification = new Notification({
      title: title,
      body: body,
      silent: false
    });
    notification.show();
  }
}

// IPC 处理
ipcMain.handle('get-stats', () => {
  return loadStats();
});

ipcMain.handle('add-pomodoro', (event, date) => {
  const stats = loadStats();
  stats.total += 1;
  if (!stats.history[date]) {
    stats.history[date] = 0;
  }
  stats.history[date] += 1;
  saveStats(stats);
  return stats;
});

ipcMain.handle('show-notification', (event, title, body) => {
  showNotification(title, body);
});

// 窗口控制 IPC 处理
ipcMain.handle('window-close', () => {
  mainWindow.close();
});

ipcMain.handle('window-minimize', () => {
  mainWindow.minimize();
});

ipcMain.handle('toggle-always-on-top', () => {
  const newState = !mainWindow.isAlwaysOnTop();
  mainWindow.setAlwaysOnTop(newState);
  return newState;
});

ipcMain.handle('get-always-on-top', () => {
  return mainWindow.isAlwaysOnTop();
});

app.whenReady().then(() => {
  createWindow();
  createTray();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
