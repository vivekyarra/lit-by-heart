// Two windows play a family on a call: one starts a tree, one joins by code.
// Pretend smiles, no camera, no key. Usage: npx electron tools/playtest.cjs <folder> [family|sample]
const { app, BrowserWindow } = require('electron');
process.on('unhandledRejection', (e) => { console.log('FAILED', e.message); app.exit(1); });
const fs = require('node:fs');
const path = require('node:path');
const out = path.resolve(process.argv[2] || 'playtest'); const kind = process.argv[3] || 'family';
fs.mkdirSync(out, { recursive: true }); app.setPath('userData', path.join(out, 'profile'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = []; let n = 0;
async function open(label, w = 1280, h = 800) {
  const win = new BrowserWindow({ width: w, height: h, show: false, webPreferences: { backgroundThrottling: false, offscreen: true } });
  win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') errors.push(`${label}: ${e.message.slice(0, 260)}`); });
  const js = (c) => win.webContents.executeJavaScript(c, true);
  const it = { js, tap: (s) => js(`document.querySelector('${s}').click()`),
    snap: async (name) => fs.writeFileSync(path.join(out, `${String(++n).padStart(2, '0')}-${label}-${name}.png`), (await win.webContents.capturePage()).toPNG()),
    until: async (test, ms = 20000) => { for (let i = 0; i < ms / 80; i++) { if (await js(`!!(${test})`)) return; await wait(80); } await it.snap('stuck'); throw new Error(`${label} timed out: ${test}`); },
    fill: (o) => js(`for (const [k, v] of Object.entries(${JSON.stringify(o)})) document.querySelector('[name=' + k + ']').value = v; document.querySelector('form').requestSubmit()`),
    smile: () => js(`document.querySelector('.hold').dispatchEvent(new PointerEvent('pointerdown'))`) };
  await win.loadFile(path.join(__dirname, '..', 'app', 'index.html')); await it.until(`document.querySelector('[data-start]')`); return it;
}
app.whenReady().then(async () => {
  const host = await open('host'); await wait(800); await host.snap('home');
  if (kind === 'sample') await host.tap('[data-sample]');
  else {
    const guest = await open('guest', 480, 320);
    await host.tap('[data-start]'); await host.until(`document.querySelector('[data-less]')`); await host.js(`document.querySelector('[data-less]').click(); document.querySelector('[data-less]').click()`); await host.snap('start'); await host.fill({ who: 'Vivek' });
    await host.until(`document.querySelector('.hold')`); await wait(1200); await host.snap('smile'); await host.smile(); await host.until(`document.querySelector('[data-pass]')`); await wait(1500); await host.snap('glowing');
    await host.until(`document.querySelector('.big')`); await wait(500); await host.snap('invite'); const code = await host.js(`document.querySelector('.big').textContent`); console.log('code', code);
    await guest.tap('[data-join]'); await guest.until(`document.querySelector('[name=code]')`); await guest.fill({ code: code.toLowerCase(), who: 'Amma' }); await guest.until(`document.querySelector('.hold')`); await wait(900); await host.snap('their-turn');
    await guest.smile(); await wait(1100); await host.snap('growing-live'); await guest.until(`document.querySelector('[data-pass]')`); await guest.snap('glowing');
  }
  const cued = (x) => `document.querySelector('#cue').textContent.includes('${x}')`;
  await host.until(cued('Merry')); await wait(1700); await host.snap('merry-christmas'); await host.until(`document.querySelector('[data-new]')`); await wait(400); await host.snap('end');
  console.log('fps', await host.js('new Promise(r=>{let n=0;const s=performance.now();const f=()=>{n++;performance.now()-s<1200?requestAnimationFrame(f):r(Math.round(n/1.2))};f()})'));
  console.log('FINISHED', kind, 'errors:', errors.length ? errors : 'none'); app.exit(errors.length ? 1 : 0);
});
