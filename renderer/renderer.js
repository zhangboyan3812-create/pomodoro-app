// ============================================
// 第一部分：计时器状态枚举
// ============================================
const TimerState = {
  IDLE: 'idle',
  RUNNING: 'running',
  PAUSED: 'paused'
};

// ============================================
// 第二部分：应用全局状态对象
// ============================================
const app = {
  state: TimerState.IDLE,
  currentMode: 'work',
  timeRemaining: 25 * 60,
  totalTime: 25 * 60,     // 当前模式的完整时长，用于进度条计算
  timerId: null,
  isAlwaysOnTop: false,    // 窗口置顶状态
  theme: 'dark',           // 当前主题

  settings: {
    workDuration: 25,
    shortBreakDuration: 5,
    longBreakDuration: 15,
    soundEnabled: true
  },

  stats: {
    today: 0,
    total: 0
  }
};

// ============================================
// 第三部分：DOM元素引用缓存
// ============================================
const elements = {
  // 计时器显示
  timer: document.getElementById('timer'),
  progressRing: document.getElementById('progressRing'),

  // 控制按钮
  startBtn: document.getElementById('startBtn'),
  pauseBtn: document.getElementById('pauseBtn'),
  resetBtn: document.getElementById('resetBtn'),

  // 模式切换
  modeBtns: document.querySelectorAll('.mode-btn'),

  // 统计
  todayCount: document.getElementById('todayCount'),
  totalCount: document.getElementById('totalCount'),

  // 窗口控制
  closeBtn: document.getElementById('closeBtn'),
  minimizeBtn: document.getElementById('minimizeBtn'),
  pinBtn: document.getElementById('pinBtn'),

  // 主题
  themeBtn: document.getElementById('themeBtn'),

  // 设置
  settingsBtn: document.getElementById('settingsBtn'),
  settingsPanel: document.getElementById('settingsPanel'),
  closeSettings: document.getElementById('closeSettings'),
  workDuration: document.getElementById('workDuration'),
  shortBreakDuration: document.getElementById('shortBreakDuration'),
  longBreakDuration: document.getElementById('longBreakDuration'),
  soundEnabled: document.getElementById('soundEnabled'),
  saveSettings: document.getElementById('saveSettings')
};

// ============================================
// 第四部分：工具函数
// ============================================

/** 将秒数格式化为 MM:SS */
function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

/** 获取今日日期字符串 YYYY-MM-DD */
function getTodayString() {
  return new Date().toISOString().split('T')[0];
}

/** 计算环形进度条的 dashoffset（环形总长 ~565.48） */
function getProgressOffset(timeRemaining, totalTime) {
  const circumference = 2 * Math.PI * 90; // ≈ 565.48
  const progress = totalTime > 0 ? timeRemaining / totalTime : 1;
  return circumference * progress;
}

// ============================================
// 第五部分：UI更新函数
// ============================================

/** 更新计时器显示 + 环形进度条动画 */
function updateDisplay() {
  // 更新数字时间
  elements.timer.textContent = formatTime(app.timeRemaining);

  // 更新环形进度条
  const offset = getProgressOffset(app.timeRemaining, app.totalTime);
  elements.progressRing.style.strokeDashoffset = offset;

  // 显示/隐藏开始和暂停按钮
  if (app.state === TimerState.RUNNING) {
    elements.startBtn.classList.add('hidden');
    elements.pauseBtn.classList.remove('hidden');
  } else {
    elements.startBtn.classList.remove('hidden');
    elements.pauseBtn.classList.add('hidden');
  }

  // 暂停时按钮文字
  if (app.state === TimerState.PAUSED) {
    elements.startBtn.textContent = '继续';
  } else {
    elements.startBtn.textContent = '开始';
  }
}

/** 更新统计显示 */
async function updateStats() {
  try {
    const stats = await window.pomodoroAPI.getStats();
    app.stats.total = stats.total || 0;
    const today = getTodayString();
    app.stats.today = stats.history?.[today] || 0;
    elements.todayCount.textContent = app.stats.today;
    elements.totalCount.textContent = app.stats.total;
  } catch (e) {
    console.error('获取统计失败:', e);
  }
}

// ============================================
// 第六部分：模式切换
// ============================================

function setModeTime(mode) {
  let seconds;
  switch (mode) {
    case 'work':
      seconds = app.settings.workDuration * 60;
      break;
    case 'shortBreak':
      seconds = app.settings.shortBreakDuration * 60;
      break;
    case 'longBreak':
      seconds = app.settings.longBreakDuration * 60;
      break;
  }
  app.timeRemaining = seconds;
  app.totalTime = seconds; // 记录完整时长
}

function switchMode(mode) {
  if (app.state === TimerState.RUNNING) return;

  app.currentMode = mode;
  setModeTime(mode);

  elements.modeBtns.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });

  updateDisplay();
}

// ============================================
// 第七部分：计时器控制
// ============================================

function startTimer() {
  if (app.state === TimerState.RUNNING) return;

  app.state = TimerState.RUNNING;
  updateDisplay();

  app.timerId = setInterval(() => {
    app.timeRemaining--;
    updateDisplay();

    if (app.timeRemaining <= 0) {
      timerComplete();
    }
  }, 1000);
}

function pauseTimer() {
  if (app.state !== TimerState.RUNNING) return;

  clearInterval(app.timerId);
  app.timerId = null;
  app.state = TimerState.PAUSED;
  updateDisplay();
}

function resetTimer() {
  clearInterval(app.timerId);
  app.timerId = null;
  app.state = TimerState.IDLE;
  setModeTime(app.currentMode);
  updateDisplay();
}

// ============================================
// 第八部分：计时完成处理
// ============================================

async function timerComplete() {
  clearInterval(app.timerId);
  app.timerId = null;
  app.state = TimerState.IDLE;

  if (app.currentMode === 'work') {
    const today = getTodayString();
    await window.pomodoroAPI.addPomodoro(today);
    await updateStats();
  }

  const modeNames = {
    work: '专注时间',
    shortBreak: '短休息',
    longBreak: '长休息'
  };
  await window.pomodoroAPI.showNotification(
    '🍅 番茄钟',
    `${modeNames[app.currentMode]}结束！`
  );

  if (app.currentMode === 'work') {
    if ((app.stats.today) % 4 === 0) {
      switchMode('longBreak');
    } else {
      switchMode('shortBreak');
    }
  } else {
    switchMode('work');
  }

  updateDisplay();
}

// ============================================
// 第九部分：窗口控制
// ============================================

function initWindowControls() {
  elements.closeBtn.addEventListener('click', () => {
    window.pomodoroAPI.windowClose();
  });

  elements.minimizeBtn.addEventListener('click', () => {
    window.pomodoroAPI.windowMinimize();
  });

  // 窗口置顶切换
  elements.pinBtn.addEventListener('click', async () => {
    app.isAlwaysOnTop = await window.pomodoroAPI.toggleAlwaysOnTop();
    elements.pinBtn.classList.toggle('active', app.isAlwaysOnTop);
  });

  // 初始化置顶状态
  window.pomodoroAPI.getAlwaysOnTop().then((state) => {
    app.isAlwaysOnTop = state;
    elements.pinBtn.classList.toggle('active', state);
  });
}

// ============================================
// 第十部分：主题切换
// ============================================

function initTheme() {
  const savedTheme = localStorage.getItem('pomodoroTheme') || 'dark';
  if (savedTheme === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
    elements.themeBtn.textContent = '☀️';
    app.theme = 'light';
  } else {
    document.documentElement.setAttribute('data-theme', 'dark');
    elements.themeBtn.textContent = '🌙';
    app.theme = 'dark';
  }
}

function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';

  document.documentElement.setAttribute('data-theme', newTheme);
  elements.themeBtn.textContent = newTheme === 'dark' ? '🌙' : '☀️';
  app.theme = newTheme;

  localStorage.setItem('pomodoroTheme', newTheme);
}

// ============================================
// 第十一部分：设置管理
// ============================================

function loadSettings() {
  const saved = localStorage.getItem('pomodoroSettings');
  if (saved) {
    app.settings = { ...app.settings, ...JSON.parse(saved) };
  }

  elements.workDuration.value = app.settings.workDuration;
  elements.shortBreakDuration.value = app.settings.shortBreakDuration;
  elements.longBreakDuration.value = app.settings.longBreakDuration;
  elements.soundEnabled.checked = app.settings.soundEnabled;

  setModeTime(app.currentMode);
  updateDisplay();
}

function saveSettings() {
  app.settings.workDuration = parseInt(elements.workDuration.value) || 25;
  app.settings.shortBreakDuration = parseInt(elements.shortBreakDuration.value) || 5;
  app.settings.longBreakDuration = parseInt(elements.longBreakDuration.value) || 15;
  app.settings.soundEnabled = elements.soundEnabled.checked;

  localStorage.setItem('pomodoroSettings', JSON.stringify(app.settings));

  if (app.state === TimerState.IDLE) {
    setModeTime(app.currentMode);
    updateDisplay();
  }

  hideSettings();
}

function showSettings() {
  elements.settingsPanel.classList.remove('hidden');
}

function hideSettings() {
  elements.settingsPanel.classList.add('hidden');
}

// ============================================
// 第十二部分：事件监听初始化
// ============================================

function initEventListeners() {
  // 计时器控制
  elements.startBtn.addEventListener('click', startTimer);
  elements.pauseBtn.addEventListener('click', pauseTimer);
  elements.resetBtn.addEventListener('click', resetTimer);

  // 模式切换
  elements.modeBtns.forEach(btn => {
    btn.addEventListener('click', () => switchMode(btn.dataset.mode));
  });

  // 设置面板
  elements.settingsBtn.addEventListener('click', showSettings);
  elements.closeSettings.addEventListener('click', hideSettings);
  elements.saveSettings.addEventListener('click', saveSettings);
  elements.settingsPanel.addEventListener('click', (e) => {
    if (e.target === elements.settingsPanel) {
      hideSettings();
    }
  });

  // 主题切换
  elements.themeBtn.addEventListener('click', toggleTheme);
}

// ============================================
// 第十三部分：应用初始化
// ============================================

async function init() {
  initTheme();              // 初始化主题（必须在其他之前）
  initEventListeners();     // 绑定事件
  initWindowControls();     // 窗口控件
  loadSettings();           // 加载设置
  await updateStats();      // 获取统计
  updateDisplay();          // 初始化显示
}

document.addEventListener('DOMContentLoaded', init);
