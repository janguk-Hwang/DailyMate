const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const { spawn } = require('child_process');
const { autoUpdater } = require('electron-updater');

// 단일 인스턴스 락 (중복 실행 방지)
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
}

if (process.platform === 'win32') {
  app.setAppUserModelId('com.dailymate.app');
}

let mainWindow = null;
let tray = null;

// 설정 저장 경로
const configPath = path.join(app.getPath('userData'), 'dailymate-widget-config.json');

const defaultConfig = {
  isWidget: true,
  widgetView: 'grid', // 'grid' (바탕화면 대형 달력) | 'compact' (슬림 위젯)
  opacity: 90,
  isLocked: false,
  alwaysOnBottom: true,
  autoStart: true,
  authToken: null,
  bounds: {
    width: 1080,
    height: 740,
    x: undefined,
    y: undefined
  }
};

function loadConfig() {
  try {
    if (fs.existsSync(configPath)) {
      const data = fs.readFileSync(configPath, 'utf8');
      return { ...defaultConfig, ...JSON.parse(data) };
    }
  } catch (err) {
    console.error('Failed to load config:', err);
  }
  return { ...defaultConfig };
}

function saveConfig(config) {
  try {
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to save config:', err);
  }
}

let appConfig = loadConfig();

function getTrayIcon() {
  const candidates = [
    path.join(__dirname, '../public/tray-icon.png'),
    path.join(__dirname, '../public/icon.png'),
    path.join(__dirname, '../public/favicon.svg')
  ];
  for (const iconPath of candidates) {
    if (fs.existsSync(iconPath)) {
      const icon = nativeImage.createFromPath(iconPath);
      if (!icon.isEmpty()) {
        return icon.resize({ width: 16, height: 16 });
      }
    }
  }
  return nativeImage.createEmpty();
}

// Windows: 창을 항상 다른 프로그램/브라우저 뒤(HWND_BOTTOM)로 유지하는 경량 헬퍼
let zOrderHelper = null;
function ensureZOrderHelper() {
  if (process.platform !== 'win32') return null;
  if (zOrderHelper && !zOrderHelper.killed) return zOrderHelper;
  try {
    zOrderHelper = spawn('powershell', [
      '-NoProfile',
      '-WindowStyle', 'Hidden',
      '-Command',
      `Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class WinZ { [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags); }'; while ($line = [Console]::In.ReadLine()) { if ([long]::TryParse($line.Trim(), [ref]$null)) { [WinZ]::SetWindowPos([IntPtr][long]$line.Trim(), [IntPtr]1, 0, 0, 0, 0, 0x0013) | Out-Null } }`
    ], { stdio: ['pipe', 'ignore', 'ignore'], windowsHide: true });
    zOrderHelper.on('exit', () => { zOrderHelper = null; });
    zOrderHelper.on('error', () => { zOrderHelper = null; });
  } catch (err) {
    console.error('Failed to start z-order helper:', err);
    zOrderHelper = null;
  }
  return zOrderHelper;
}

function sendWindowToBottom(win) {
  if (!win || win.isDestroyed() || process.platform !== 'win32') return;
  if (!appConfig.alwaysOnBottom) return;
  try {
    const buf = win.getNativeWindowHandle();
    const hwnd = buf.length === 8 ? buf.readBigUInt64LE(0).toString() : buf.readUInt32LE(0).toString();
    const helper = ensureZOrderHelper();
    if (helper && helper.stdin && !helper.stdin.destroyed) {
      helper.stdin.write(`${hwnd}\n`);
    }
  } catch (err) {
    console.error('sendWindowToBottom error:', err);
  }
}

function updateTrayMenu() {
  if (!tray) return;

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'DailyMate 캘린더 위젯',
      enabled: false
    },
    { type: 'separator' },
    {
      label: mainWindow && mainWindow.isVisible() ? '위젯 숨기기' : '위젯 보이기',
      click: () => {
        if (!mainWindow) return;
        if (mainWindow.isVisible()) {
          mainWindow.hide();
        } else {
          mainWindow.show();
          mainWindow.focus();
        }
        updateTrayMenu();
      }
    },
    {
      label: '위젯 모드 (바탕화면)',
      type: 'checkbox',
      checked: appConfig.isWidget,
      click: (item) => {
        setWidgetMode(item.checked);
      }
    },
    {
      label: '뷰 스타일',
      submenu: [
        {
          label: '바탕화면 대형 달력 (DesktopCal)',
          type: 'radio',
          checked: appConfig.widgetView === 'grid',
          click: () => setWidgetView('grid')
        },
        {
          label: '슬림 사이드 위젯',
          type: 'radio',
          checked: appConfig.widgetView === 'compact',
          click: () => setWidgetView('compact')
        }
      ]
    },
    {
      label: '위치 고정 (잠금)',
      type: 'checkbox',
      checked: appConfig.isLocked,
      click: (item) => {
        setLocked(item.checked);
      }
    },
    {
      label: '항상 다른 창 뒤에 표시',
      type: 'checkbox',
      checked: appConfig.alwaysOnBottom !== false,
      click: (item) => {
        setAlwaysOnBottom(item.checked);
      }
    },
    {
      label: '윈도우 시작 시 자동 실행',
      type: 'checkbox',
      checked: appConfig.autoStart,
      click: (item) => {
        setAutoStart(item.checked);
      }
    },
    { type: 'separator' },
    {
      label: '새로고침',
      click: () => {
        if (mainWindow) mainWindow.reload();
      }
    },
    {
      label: `업데이트 확인 (v${app.getVersion()})`,
      click: () => {
        checkForUpdatesManually();
      }
    },
    {
      label: 'DailyMate 종료',
      click: () => {
        app.isQuitting = true;
        app.quit();
      }
    }
  ]);

  tray.setContextMenu(contextMenu);
}

function createTray() {
  const icon = getTrayIcon();
  tray = new Tray(icon);
  tray.setToolTip('DailyMate - 바탕화면 캘린더 위젯');

  tray.on('click', () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
    updateTrayMenu();
  });

  tray.on('double-click', () => {
    if (!mainWindow) return;
    mainWindow.show();
    mainWindow.focus();
    updateTrayMenu();
  });

  updateTrayMenu();
}

function createWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize;

  let x = appConfig.bounds.x;
  let y = appConfig.bounds.y;

  // 기본 위치: 우측 상단/중앙 바탕화면
  if (x === undefined || y === undefined) {
    const defaultW = appConfig.isWidget ? (appConfig.widgetView === 'compact' ? 460 : 1100) : 1150;
    x = Math.max(0, screenWidth - defaultW - 20);
    y = 50;
  }

  const initialWidth = appConfig.isWidget ? (appConfig.widgetView === 'compact' ? 440 : 1080) : 1150;
  const initialHeight = appConfig.isWidget ? (appConfig.widgetView === 'compact' ? 720 : 740) : 800;

  const appIconPath = path.join(__dirname, '../public/icon.png');
  mainWindow = new BrowserWindow({
    width: appConfig.bounds.width || initialWidth,
    height: appConfig.bounds.height || initialHeight,
    x: x,
    y: y,
    icon: fs.existsSync(appIconPath) ? appIconPath : undefined,
    frame: false,                 // 윈도우 프레임/타이틀바 제거
    transparent: true,           // 투명/반투명 배경 허용
    backgroundColor: '#00000000', // 완전 투명 기본값
    hasShadow: false,            // 윈도우 그림자 제거 (위젯 스타일)
    resizable: true,
    movable: !appConfig.isLocked,
    skipTaskbar: appConfig.isWidget, // 위젯 모드 시 작업표시줄에서 숨김
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  // 상태 적용
  if (appConfig.alwaysOnBottom) {
    mainWindow.setAlwaysOnTop(false);
  }

  // 개발 환경 or 빌드 프로덕션 로드
  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
  if (isDev) {
    const devUrl = appConfig.authToken
      ? `http://localhost:5173/?token=${encodeURIComponent(appConfig.authToken)}`
      : 'http://localhost:5173';
    mainWindow.loadURL(devUrl);
  } else {
    const indexPath = path.join(__dirname, '../dist/index.html');
    const loadOptions = appConfig.authToken ? { query: { token: appConfig.authToken } } : undefined;
    mainWindow.loadFile(indexPath, loadOptions).catch((err) => {
      console.error('Failed to load index.html:', err);
    });
  }

  // 로딩 실패 디버깅 핸들러
  mainWindow.webContents.on('did-fail-load', (_e, code, desc) => {
    console.error('did-fail-load:', code, desc);
  });

  // 외부 링크(window.open / target="_blank")는 기본 브라우저에서 열기
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (typeof url === 'string' && (url.startsWith('https://') || url.startsWith('http://'))) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });

  // OAuth 로그인 완료 후 Cloudflare 리다이렉트(?token=... / ?auth_error=...)를 로컬 위젯으로 복귀 및 영구 저장
  mainWindow.webContents.on('did-navigate', (_event, navUrl) => {
    try {
      const parsed = new URL(navUrl);
      if (parsed.origin === 'https://dailymate.hwangw0210.workers.dev') {
        const token = parsed.searchParams.get('token');
        const authError = parsed.searchParams.get('auth_error');
        if (token || authError) {
          const query = {};
          if (token) {
            query.token = token;
            appConfig.authToken = token;
            saveConfig(appConfig);
          }
          if (authError) query.auth_error = authError;
          if (isDev) {
            const qs = new URLSearchParams(query).toString();
            mainWindow.loadURL(`http://localhost:5173/?${qs}`);
          } else {
            mainWindow.loadFile(path.join(__dirname, '../dist/index.html'), { query });
          }
        }
      }
    } catch {
      // ignore invalid URL
    }
  });

  // 준비되면 표시 (항상 뒤로 설정 시 포커스 뺏지 않고 맨 뒤로 배치)
  mainWindow.once('ready-to-show', () => {
    if (appConfig.alwaysOnBottom) {
      mainWindow.showInactive();
      sendWindowToBottom(mainWindow);
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  // 클릭/포커스/이동 시에도 항상 다른 프로그램 및 브라우저 뒤로 유지
  mainWindow.on('focus', () => {
    if (appConfig.alwaysOnBottom) {
      sendWindowToBottom(mainWindow);
    }
  });
  mainWindow.on('show', () => {
    updateTrayMenu();
    if (appConfig.alwaysOnBottom) {
      sendWindowToBottom(mainWindow);
    }
  });

  // 창 닫기 시 실제 종료 대신 트레이로 숨김
  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      mainWindow.hide();
      updateTrayMenu();
      return false;
    }
    // 창 크기 및 위치 저장
    const bounds = mainWindow.getBounds();
    appConfig.bounds = bounds;
    saveConfig(appConfig);
  });

  mainWindow.on('resize', () => {
    if (mainWindow) {
      appConfig.bounds = mainWindow.getBounds();
      saveConfig(appConfig);
      if (appConfig.alwaysOnBottom) sendWindowToBottom(mainWindow);
    }
  });

  mainWindow.on('move', () => {
    if (mainWindow) {
      appConfig.bounds = mainWindow.getBounds();
      saveConfig(appConfig);
      if (appConfig.alwaysOnBottom) sendWindowToBottom(mainWindow);
    }
  });

  mainWindow.on('hide', () => updateTrayMenu());
}

function setWidgetMode(enabled) {
  appConfig.isWidget = enabled;
  saveConfig(appConfig);

  if (mainWindow) {
    mainWindow.setSkipTaskbar(enabled);
    if (enabled) {
      if (appConfig.widgetView === 'compact') {
        mainWindow.setSize(440, 720);
      } else {
        mainWindow.setSize(1080, 740);
      }
    } else {
      mainWindow.setSize(1150, 800);
    }
    mainWindow.webContents.send('widget-mode-changed', enabled);
  }
  updateTrayMenu();
}

function setWidgetView(viewType) {
  appConfig.widgetView = viewType;
  saveConfig(appConfig);

  if (mainWindow && appConfig.isWidget) {
    if (viewType === 'compact') {
      mainWindow.setSize(440, 720);
    } else {
      mainWindow.setSize(1080, 740);
    }
    mainWindow.webContents.send('widget-view-changed', viewType);
  }
  updateTrayMenu();
}

function setLocked(locked) {
  appConfig.isLocked = locked;
  saveConfig(appConfig);
  if (mainWindow) {
    mainWindow.setMovable(!locked);
    mainWindow.webContents.send('locked-changed', locked);
  }
  updateTrayMenu();
}

function setAlwaysOnBottom(bottom) {
  appConfig.alwaysOnBottom = bottom;
  saveConfig(appConfig);
  if (mainWindow) {
    mainWindow.setAlwaysOnTop(false);
    if (bottom) {
      sendWindowToBottom(mainWindow);
    }
    mainWindow.webContents.send('always-on-bottom-changed', bottom);
  }
  updateTrayMenu();
}

function applyLoginItem(enabled) {
  if (!app.isPackaged) return;
  try {
    app.setLoginItemSettings({
      openAtLogin: Boolean(enabled),
      openAsHidden: false,
      path: process.execPath,
      args: []
    });
  } catch (e) {
    console.error('Failed to set login item settings:', e);
  }
}

function setAutoStart(enabled) {
  appConfig.autoStart = enabled;
  saveConfig(appConfig);
  applyLoginItem(enabled);
  if (mainWindow) {
    mainWindow.webContents.send('auto-start-changed', enabled);
  }
  updateTrayMenu();
}

// IPC 통신 등록
ipcMain.handle('get-app-state', () => {
  const loginSettings = app.getLoginItemSettings({ path: process.execPath });
  return {
    isElectron: true,
    isWidget: appConfig.isWidget,
    widgetView: appConfig.widgetView || 'grid',
    widgetOpacity: appConfig.opacity || 90,
    isLocked: appConfig.isLocked,
    autoStart: app.isPackaged ? (loginSettings.openAtLogin ?? appConfig.autoStart) : appConfig.autoStart,
    authToken: appConfig.authToken || null
  };
});

ipcMain.on('set-widget-mode', (event, enabled) => {
  setWidgetMode(enabled);
});

ipcMain.on('set-widget-view', (event, viewType) => {
  setWidgetView(viewType);
});

ipcMain.on('set-widget-opacity', (event, opacity) => {
  appConfig.opacity = opacity;
  saveConfig(appConfig);
});

ipcMain.on('set-locked', (event, locked) => {
  setLocked(locked);
});

ipcMain.on('set-always-on-bottom', (event, bottom) => {
  setAlwaysOnBottom(bottom);
});

ipcMain.on('set-auto-start', (event, enabled) => {
  setAutoStart(enabled);
});

ipcMain.on('save-auth-token', (_event, token) => {
  appConfig.authToken = token || null;
  saveConfig(appConfig);
});

ipcMain.on('minimize-to-tray', () => {
  if (mainWindow) {
    mainWindow.hide();
    updateTrayMenu();
  }
});

ipcMain.on('close-app', () => {
  app.isQuitting = true;
  app.quit();
});

ipcMain.handle('get-app-version', () => app.getVersion());

let oauthServer = null;
let oauthServerTimer = null;

function closeOAuthServer() {
  if (oauthServerTimer) {
    clearTimeout(oauthServerTimer);
    oauthServerTimer = null;
  }
  if (oauthServer) {
    try {
      oauthServer.close();
    } catch {}
    oauthServer = null;
  }
}

function renderOAuthCallbackHtml(success, message) {
  const title = success ? 'DailyMate 로그인 완료' : 'DailyMate 로그인 오류';
  const color = success ? '#1F7A54' : '#D94E34';
  const safeMsg = String(message || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #FAF9F6; color: #181715; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
    .card { background: #fff; border: 1px solid #E6E4DD; border-radius: 12px; padding: 28px 32px; max-width: 420px; text-align: center; box-shadow: 0 8px 24px rgba(0,0,0,0.06); }
    h1 { font-size: 18px; margin: 0 0 10px; color: ${color}; }
    p { font-size: 13px; color: #57544D; line-height: 1.6; margin: 0; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${title}</h1>
    <p>${safeMsg}</p>
  </div>
  ${success ? '<script>setTimeout(function(){ window.close(); }, 1500);</script>' : ''}
</body>
</html>`;
}

function startOAuthServer() {
  closeOAuthServer();
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
        if (reqUrl.pathname !== '/auth-callback') {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Not Found');
          return;
        }

        const token = reqUrl.searchParams.get('token');
        const authError = reqUrl.searchParams.get('auth_error');

        if (token) {
          appConfig.authToken = token;
          saveConfig(appConfig);
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('oauth-callback', { token });
          }
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(renderOAuthCallbackHtml(true, '로그인이 완료되었습니다. 이 창을 닫고 DailyMate 바탕화면 위젯으로 돌아가셔도 됩니다.'));
        } else {
          const errMsg = authError || '인증 정보를 받지 못했습니다.';
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('oauth-callback', { authError: errMsg });
          }
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(renderOAuthCallbackHtml(false, errMsg));
        }
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Internal Server Error');
      } finally {
        setTimeout(() => closeOAuthServer(), 500);
      }
    });

    server.on('error', (err) => {
      closeOAuthServer();
      reject(err);
    });

    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        closeOAuthServer();
        reject(new Error('Failed to bind local OAuth callback port'));
        return;
      }
      oauthServer = server;
      oauthServerTimer = setTimeout(() => closeOAuthServer(), 5 * 60 * 1000);
      resolve({ port: address.port });
    });
  });
}

ipcMain.handle('start-oauth-server', () => startOAuthServer());

ipcMain.handle('open-external', async (_event, targetUrl) => {
  if (typeof targetUrl !== 'string' || (!targetUrl.startsWith('https://') && !targetUrl.startsWith('http://'))) {
    throw new Error('Invalid external URL');
  }
  await shell.openExternal(targetUrl);
  return true;
});

ipcMain.handle('check-for-updates', async () => {
  if (!app.isPackaged) {
    return { status: 'dev', version: app.getVersion() };
  }
  try {
    const result = await autoUpdater.checkForUpdates();
    return {
      status: 'checked',
      version: app.getVersion(),
      updateInfo: result?.updateInfo || null,
    };
  } catch (err) {
    return { status: 'error', message: err?.message || '업데이트 확인 실패' };
  }
});

// 자동 업데이트 (electron-updater)
let isManualUpdateCheck = false;
let updateInterval = null;

function setupAutoUpdater() {
  if (!app.isPackaged) return;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('update-available', (info) => {
    if (isManualUpdateCheck) {
      isManualUpdateCheck = false;
      dialog.showMessageBox(mainWindow || undefined, {
        type: 'info',
        title: 'DailyMate 업데이트',
        message: `새 버전(v${info.version})이 확인되어 백그라운드에서 다운로드 중입니다.`,
        buttons: ['확인']
      }).catch(() => {});
    }
  });

  autoUpdater.on('update-not-available', () => {
    if (isManualUpdateCheck) {
      isManualUpdateCheck = false;
      dialog.showMessageBox(mainWindow || undefined, {
        type: 'info',
        title: 'DailyMate 업데이트',
        message: `현재 최신 버전(v${app.getVersion()})을 사용 중입니다.`,
        buttons: ['확인']
      }).catch(() => {});
    }
  });

  autoUpdater.on('error', (err) => {
    console.error('AutoUpdater error:', err);
    if (isManualUpdateCheck) {
      isManualUpdateCheck = false;
      dialog.showMessageBox(mainWindow || undefined, {
        type: 'warning',
        title: 'DailyMate 업데이트',
        message: '업데이트 서버에 연결하지 못했습니다. 잠시 후 다시 시도해주세요.',
        buttons: ['확인']
      }).catch(() => {});
    }
  });

  autoUpdater.on('update-downloaded', (info) => {
    dialog.showMessageBox(mainWindow || undefined, {
      type: 'info',
      title: '업데이트 준비 완료',
      message: `DailyMate v${info.version} 버전이 다운로드되었습니다.`,
      detail: '지금 재시작하여 새 버전으로 업데이트하시겠습니까? (나중에를 선택하면 앱 종료 시 자동으로 업데이트됩니다.)',
      buttons: ['지금 재시작', '나중에'],
      defaultId: 0,
      cancelId: 1
    }).then(({ response }) => {
      if (response === 0) {
        app.isQuitting = true;
        autoUpdater.quitAndInstall(false, true);
      }
    }).catch(() => {});
  });

  // 실행 후 3초 뒤 초기 업데이트 확인, 이후 4시간마다 확인
  setTimeout(() => {
    autoUpdater.checkForUpdatesAndNotify().catch(() => {});
  }, 3000);

  updateInterval = setInterval(() => {
    autoUpdater.checkForUpdatesAndNotify().catch(() => {});
  }, 4 * 60 * 60 * 1000);
}

function checkForUpdatesManually() {
  if (!app.isPackaged) {
    dialog.showMessageBox(mainWindow || undefined, {
      type: 'info',
      title: 'DailyMate 업데이트',
      message: `개발 모드에서는 자동 업데이트가 비활성화됩니다. (현재 v${app.getVersion()})`,
      buttons: ['확인']
    }).catch(() => {});
    return;
  }
  isManualUpdateCheck = true;
  autoUpdater.checkForUpdates().catch(() => {});
}

// App lifecycle
app.on('before-quit', () => {
  app.isQuitting = true;
  if (updateInterval) {
    clearInterval(updateInterval);
    updateInterval = null;
  }
});

app.whenReady().then(() => {
  createTray();
  createWindow();
  setupAutoUpdater();

  // 자동 실행 설정 동기화 (패키징된 실제 앱에서만 Windows 시작프로그램 등록)
  applyLoginItem(appConfig.autoStart);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  closeOAuthServer();
  if (zOrderHelper && !zOrderHelper.killed) {
    try {
      zOrderHelper.stdin.end();
      zOrderHelper.kill();
    } catch {}
  }
});

