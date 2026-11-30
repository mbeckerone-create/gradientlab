/* Gradient Lab desktop: the web app in a window, plus an Output window and a native NDI sender.
   The page is served from gl://app/ (a private, standard origin) so projects, BroadcastChannel
   and IndexedDB work the same as on the web. NDI runs in a hidden window that renders the
   canvas at a fixed size and hands each frame to the NDI SDK (see ndi-preload.js). */
const { app, BrowserWindow, protocol, net, ipcMain, shell, Menu, dialog, screen } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const APP_DIR = path.join(__dirname, 'app');
const ORIGIN = 'gl://app';
const RELEASES_API = 'https://api.github.com/repos/mbeckerone-create/gradientlab/releases/latest';
const RELEASES_PAGE = 'https://github.com/mbeckerone-create/gradientlab/releases';

protocol.registerSchemesAsPrivileged([
  { scheme: 'gl', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
]);

let editor = null, output = null, ndiWin = null;
let ndi = { on: false };

/* ── Windows ── */
function createEditor() {
  editor = new BrowserWindow({
    width: 1440, height: 900, minWidth: 900, minHeight: 600,
    title: 'Gradient Lab', backgroundColor: '#0b0b0f', show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true }
  });
  editor.loadURL(ORIGIN + '/index.html');
  editor.once('ready-to-show', () => editor.show());
  guardLinks(editor);
  editor.on('closed', () => { editor = null; stopNdi(); if (output) output.close(); });
}

function openOutput() {
  if (output) { output.show(); output.focus(); return; }
  // open on a second display when there is one, so it lands on the projector
  const displays = screen.getAllDisplays(), primary = screen.getPrimaryDisplay();
  const other = displays.find(d => d.id !== primary.id);
  const area = (other || primary).workArea;
  output = new BrowserWindow({
    width: 960, height: 540, x: Math.round(area.x + (area.width - 960) / 2), y: Math.round(area.y + (area.height - 540) / 2),
    title: 'Gradient Lab · Output', backgroundColor: '#000000', autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false }
  });
  output.loadURL(ORIGIN + '/index.html?output');
  guardLinks(output);
  output.on('closed', () => { output = null; });
}

// the editor can only open the output; anything else (help links etc.) goes to the real browser
function guardLinks(win) {
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(ORIGIN) && url.includes('output')) { openOutput(); return { action: 'deny' }; }
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(ORIGIN)) { e.preventDefault(); if (/^https?:/i.test(url)) shell.openExternal(url); } });
}

/* ── NDI ── */
function sendStatus() {
  for (const w of BrowserWindow.getAllWindows()) if (w !== ndiWin && !w.isDestroyed()) w.webContents.send('ndi-status', ndi);
  buildMenu();
}
function startNdi(opts = {}) {
  const name = String(opts.name || 'Gradient Lab').slice(0, 60);
  const res = ['720', '1080', '2160', 'canvas'].includes(String(opts.res)) ? String(opts.res) : '1080';
  const fps = [24, 25, 30, 50, 60].includes(+opts.fps) ? +opts.fps : 30;
  stopNdi(true);
  ndi = { on: true, name, res, fps, receivers: 0 };
  ndiWin = new BrowserWindow({
    show: false, width: 320, height: 180,
    webPreferences: {
      preload: path.join(__dirname, 'ndi-preload.js'),
      // the hidden NDI window loads only our own page; the preload needs Node for the NDI SDK
      contextIsolation: false, sandbox: false, nodeIntegration: false, backgroundThrottling: false
    }
  });
  const q = new URLSearchParams({ res, fps: String(fps), ndiname: name });
  ndiWin.loadURL(`${ORIGIN}/index.html?output&ndi&${q}`);
  ndiWin.webContents.on('render-process-gone', () => { ndi = { on: false, error: 'the NDI sender stopped unexpectedly.' }; ndiWin = null; sendStatus(); });
  ndiWin.on('closed', () => { if (ndiWin && ndiWin.isDestroyed()) ndiWin = null; });
  sendStatus();
}
function stopNdi(quiet) {
  if (ndiWin && !ndiWin.isDestroyed()) ndiWin.destroy();
  ndiWin = null;
  if (!quiet) { ndi = { on: false }; sendStatus(); }
}
ipcMain.handle('ndi-start', (e, opts) => { startNdi(opts); return ndi; });
ipcMain.handle('ndi-stop', () => { stopNdi(); return ndi; });
ipcMain.handle('ndi-status', () => ndi);
ipcMain.handle('open-output', () => { openOutput(); return true; });
ipcMain.handle('app-info', () => ({ version: app.getVersion(), platform: process.platform }));
ipcMain.on('ndi-stats', (e, s) => {
  if (!ndi.on || !ndiWin || e.sender !== ndiWin.webContents) return;
  const changed = s.receivers !== ndi.receivers || s.w !== ndi.w || s.h !== ndi.h;
  Object.assign(ndi, { receivers: s.receivers, w: s.w, h: s.h });
  if (changed) sendStatus();
});
ipcMain.on('ndi-error', (e, msg) => {
  if (!ndiWin || e.sender !== ndiWin.webContents) return;
  stopNdi(true); ndi = { on: false, error: String(msg || 'NDI could not start.') }; sendStatus();
});

/* ── Updates: no auto-install (that needs a paid Apple certificate); we check GitHub and point to the download ── */
function newer(a, b) {
  const pa = String(a).replace(/^v/, '').split('.').map(Number), pb = String(b).replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) > (pb[i] || 0)) return true; if ((pa[i] || 0) < (pb[i] || 0)) return false; }
  return false;
}
async function checkUpdates(manual) {
  try {
    const r = await net.fetch(RELEASES_API, { headers: { 'User-Agent': 'GradientLab-Desktop', Accept: 'application/vnd.github+json' } });
    if (r.status === 404) { if (manual) dialog.showMessageBox(editor, { message: 'No desktop releases are published yet.', detail: `You have Gradient Lab ${app.getVersion()}.` }); return; }
    if (!r.ok) throw new Error('GitHub answered ' + r.status);
    const rel = await r.json(), latest = rel.tag_name || rel.name || '';
    if (latest && newer(latest, app.getVersion())) {
      const { response } = await dialog.showMessageBox(editor, {
        type: 'info', buttons: ['Download', 'Later'], defaultId: 0, cancelId: 1,
        message: `Gradient Lab ${latest.replace(/^v/, '')} is available`,
        detail: `You have ${app.getVersion()}. Download the new installer, open it, and drag Gradient Lab to Applications to replace this one. Your projects stay.`
      });
      if (response === 0) shell.openExternal(rel.html_url || RELEASES_PAGE);
    } else if (manual) {
      dialog.showMessageBox(editor, { message: 'Gradient Lab is up to date.', detail: `You have version ${app.getVersion()}.` });
    }
  } catch (err) {
    if (manual) dialog.showMessageBox(editor, { type: 'warning', message: 'Could not check for updates.', detail: String(err.message || err) });
  }
}

/* ── Menu ── */
function buildMenu() {
  const mac = process.platform === 'darwin';
  const template = [
    ...(mac ? [{ label: app.name, submenu: [
      { role: 'about' },
      { label: 'Check for Updates…', click: () => checkUpdates(true) },
      { type: 'separator' }, { role: 'services' }, { type: 'separator' },
      { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' }, { role: 'quit' }
    ] }] : []),
    { role: 'fileMenu' },
    { role: 'editMenu' },
    { label: 'Output', submenu: [
      { label: 'Open Output Window', accelerator: 'CmdOrCtrl+Shift+O', click: openOutput },
      { type: 'separator' },
      ndi.on
        ? { label: 'Stop NDI', accelerator: 'CmdOrCtrl+Shift+N', click: () => stopNdi() }
        : { label: 'Start NDI', accelerator: 'CmdOrCtrl+Shift+N', click: () => editor && editor.webContents.send('ndi-start-request') },
      { label: ndi.on ? `Sending “${ndi.name}” · ${ndi.receivers || 0} receiver${ndi.receivers === 1 ? '' : 's'}` : 'NDI is off', enabled: false }
    ] },
    { label: 'View', submenu: [
      { role: 'reload' }, { role: 'toggleDevTools' }, { type: 'separator' },
      { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }
    ] },
    { role: 'windowMenu' },
    { role: 'help', submenu: [
      { label: 'Gradient Lab on the Web', click: () => shell.openExternal('https://mbeckerone-create.github.io/gradientlab/') },
      { label: 'Desktop Releases', click: () => shell.openExternal(RELEASES_PAGE) },
      { label: 'About NDI®', click: () => shell.openExternal('https://ndi.video') }
    ] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/* ── Boot ── */
app.setAboutPanelOptions({
  applicationName: 'Gradient Lab', applicationVersion: app.getVersion(),
  credits: 'Mesh gradients for screens. NDI® is a registered trademark of Vizrt NDI AB. https://ndi.video'
});
app.whenReady().then(() => {
  protocol.handle('gl', req => {
    const u = new URL(req.url);
    const rel = decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname);
    const file = path.normalize(path.join(APP_DIR, rel));
    if (!file.startsWith(APP_DIR + path.sep)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  buildMenu();
  createEditor();
  setTimeout(() => checkUpdates(false), 6000);
  app.on('activate', () => { if (!editor) createEditor(); });
});
app.on('window-all-closed', () => { stopNdi(true); app.quit(); });
app.on('before-quit', () => stopNdi(true));
