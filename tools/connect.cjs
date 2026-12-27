// Checks the live family connection by itself, over the real internet.
const { app, BrowserWindow } = require('electron'); const path = require('node:path'); const os = require('node:os'); const fs = require('node:fs'); const { buildSync } = require('esbuild');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lbh-')); app.setPath('userData', path.join(dir, 'p'));
const code = `import { Link } from './src/app/link.js'; import { newRoom, allLit } from './src/core/room.js';
const T = performance.now(); const log = []; const at = (m) => log.push(Math.round(performance.now() - T) + ' ms ' + m);
window.go = async () => { let hostRoom, guestRoom, glow = 0; const h = new Link({ onRoom: (r) => { hostRoom = r; }, onGlow: (i, v) => { glow = v; }, onState: (s) => at('host ' + s) });
  h.host(newRoom(2)); h.enter('aaaaaa', 'Vivek'); await new Promise((r) => setTimeout(r, 1500));
  const g = new Link({ onRoom: (r) => { guestRoom = r; }, onGlow() {}, onState: (s) => at('guest ' + s) }); await g.join(hostRoom.code); g.enter('bbbbbb', 'Amma');
  const until = async (f, n) => { for (let i = 0; i < 100; i++) { if (f()) { at(n); return; } await new Promise((r) => setTimeout(r, 50)); } throw new Error('never: ' + n + ' ' + log.join('; ')); };
  await until(() => guestRoom?.people.length === 2, 'guest is on the tree'); g.glow('bbbbbb', 0.6); await until(() => glow === 0.6, 'host sees the guest glowing');
  h.lit('aaaaaa', { bpm: 70 }); g.lit('bbbbbb', { bpm: 64 }); await until(() => allLit(hostRoom) && allLit(guestRoom), 'both trees complete');
  g.lit('aaaaaa', { bpm: 99 }); let wrong = 'none'; try { const x = new Link({ onRoom() {}, onGlow() {}, onState() {} }); await x.join('ZZZZZ'); wrong = 'joined'; } catch (e) { wrong = e.message; } at('wrong code: ' + wrong); h.close(); g.close(); return log; };`;
buildSync({ stdin: { contents: code, resolveDir: path.join(__dirname, '..') }, bundle: true, loader: { '.mp3': 'empty' }, outfile: path.join(dir, 'b.js') }); fs.writeFileSync(path.join(dir, 'i.html'), '<script src="b.js"></script>');
app.whenReady().then(async () => { const w = new BrowserWindow({ show: false }); await w.loadFile(path.join(dir, 'i.html')); try { console.log((await w.webContents.executeJavaScript('go()')).join('\n')); console.log('CONNECTED'); app.exit(0); } catch (e) { console.log('FAILED', e.message); app.exit(1); } });
