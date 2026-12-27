const { app, BrowserWindow, ipcMain, session, shell } = require('electron');
const { bindSmartSpectraIpc } = require('@smartspectra/node-sdk/main');
const fs = require('node:fs');
const path = require('node:path');

// The key stays in a local .env file that git ignores.
function apiKey() {
  if (process.env.SMARTSPECTRA_API_KEY) return process.env.SMARTSPECTRA_API_KEY.trim();
  try {
    const m = fs.readFileSync(path.join(__dirname, '.env'), 'utf8').match(/^\s*SMARTSPECTRA_API_KEY\s*=\s*(.+?)\s*$/m);
    return m ? m[1].replace(/^["']|["']$/g, '') : '';
  } catch { return ''; }
}

const page = path.join(__dirname, 'app', 'index.html');
const ours = (url) => { try { return new URL(url).protocol === 'file:'; } catch { return false; } };

app.whenReady().then(() => {
  ipcMain.handle('lbh:key', (e) => (ours(e.senderFrame.url) ? apiKey() : ''));
  // The camera, and copying the family link, for our own page only.
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb, details) => {
    const wantsMic = (details.mediaTypes || []).includes('audio');
    const mine = ours(details.requestingUrl || wc.getURL());
    cb(mine && ((permission === 'media' && !wantsMic) || permission === 'clipboard-sanitized-write'));
  });
  const win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 900, minHeight: 600, backgroundColor: '#0b1020',
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'app', 'preload.bundle.js'), contextIsolation: true, sandbox: true },
  });
  bindSmartSpectraIpc(win);
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.loadFile(page);
});
app.on('window-all-closed', () => app.quit());
