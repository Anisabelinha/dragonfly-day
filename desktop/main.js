// Dragonfly Day desktop app (Mac, Windows, Linux).
// - Main window: the same Dragonfly Day app as the browser version.
// - Keeps running quietly in the menu bar / system tray when the window is closed,
//   so the alarms of your day can ring.
// - Each alarm appears in a small card window that floats above other programs.
const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');

let main = null, tray = null, floating = null, quitting = false;
const startHidden = process.argv.includes('--hidden') ||
  (process.platform === 'darwin' && app.getLoginItemSettings().wasOpenedAtLogin);

if (!app.requestSingleInstanceLock()) { app.quit(); }
app.on('second-instance', () => showMain());

function createMain() {
  main = new BrowserWindow({
    width: 1180, height: 880, minWidth: 380, minHeight: 500,
    title: 'Dragonfly Day', backgroundColor: '#EEF5F1', show: !startHidden,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, backgroundThrottling: false }
  });
  if (process.platform !== 'darwin') main.removeMenu();
  main.loadFile(path.join(__dirname, 'app', 'index.html'));
  main.on('close', (e) => { if (!quitting) { e.preventDefault(); main.hide(); if (process.platform === 'darwin') app.dock && app.dock.hide(); } });
  main.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
}

function showMain() {
  if (!main) createMain();
  if (process.platform === 'darwin' && app.dock) app.dock.show();
  main.show(); main.focus();
}

function showFloating({ key = '' } = {}) {
  if (floating && !floating.isDestroyed()) floating.close();
  const { workArea } = screen.getPrimaryDisplay();
  const w = 480, h = 440, m = 18;
  floating = new BrowserWindow({
    width: w, height: h, x: workArea.x + workArea.width - w - m, y: workArea.y + workArea.height - h - m,
    frame: false, transparent: true, resizable: false, movable: true, alwaysOnTop: true,
    skipTaskbar: true, focusable: true, show: false, hasShadow: false, fullscreenable: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true }
  });
  floating.setAlwaysOnTop(true, 'floating');
  floating.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  floating.loadFile(path.join(__dirname, 'app', 'index.html'), { hash: `float?key=${encodeURIComponent(key)}` });
  floating.once('ready-to-show', () => floating.showInactive()); // appears without taking the keyboard away from what you're doing
}

function loginOn() { return app.getLoginItemSettings({ args: ['--hidden'] }).openAtLogin; }
function setLogin(on) { app.setLoginItemSettings({ openAtLogin: !!on, openAsHidden: true, args: ['--hidden'] }); buildTrayMenu(); }

function buildTrayMenu() {
  if (!tray) return;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open Dragonfly Day', click: showMain },
    { type: 'separator' },
    { label: 'Start when the computer starts', type: 'checkbox', checked: loginOn(), click: (i) => setLogin(i.checked) },
    { type: 'separator' },
    { label: 'Quit Dragonfly Day', click: () => { quitting = true; app.quit(); } }
  ]));
}

function createTray() {
  const file = process.platform === 'darwin' ? 'trayTemplate.png' : 'tray.png';
  let img = nativeImage.createFromPath(path.join(__dirname, 'build', file));
  if (process.platform === 'darwin') img.setTemplateImage(true);
  tray = new Tray(img);
  tray.setToolTip('Dragonfly Day');
  tray.on('click', () => { if (process.platform !== 'darwin') showMain(); });
  buildTrayMenu();
}

ipcMain.on('wg:popup', (_e, info) => showFloating(info || {}));
ipcMain.on('wg:open-main', () => showMain());
ipcMain.handle('wg:get-login', () => loginOn());
ipcMain.on('wg:set-login', (_e, on) => setLogin(on));
ipcMain.handle('wg:save-pdf', async (e, name) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    defaultPath: path.join(app.getPath('documents'), name || 'Dragonfly-Day.pdf'),
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  });
  if (canceled || !filePath) return false;
  const pdf = await e.sender.printToPDF({ printBackground: true, preferCSSPageSize: true, margins: { marginType: 'none' } });
  fs.writeFileSync(filePath, pdf);
  shell.openPath(filePath);
  return true;
});

app.whenReady().then(() => {
  const { session } = require('electron');
  const allowed = ['media', 'clipboard-sanitized-write', 'clipboard-read', 'notifications'];
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(allowed.includes(perm)));
  session.defaultSession.setPermissionCheckHandler((_wc, perm) => allowed.includes(perm));
  if (process.platform === 'win32') app.setAppUserModelId('com.dragonflyday.desktop');
  createTray();
  createMain();
  if (startHidden && process.platform === 'darwin' && app.dock) app.dock.hide();
});
app.on('activate', showMain);           // clicking the Dock icon on Mac
app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', (e) => { /* keep running in the tray */ });
