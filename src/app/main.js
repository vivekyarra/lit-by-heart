import './style.css';
import { World } from './world.js';
import { cleanName, newId, packFace, MAX_SEATS } from '../core/family.js';
import { allLit, enter, lightUp, litCount, newRoom, tidyCode, CODE } from '../core/room.js';
import { SmileMeter } from '../core/smile.js';
import { HeartReader } from '../core/heart.js';
import { drawnFace, PretendSignals } from '../signals/pretend.js';
import { PresageSignals } from '../signals/presage.js';
import { Link } from './link.js';
import { fx, loadVoice, say, setSound } from './sound.js';

const $ = (id) => document.getElementById(id);
const ui = $('ui');
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const hasCamera = !!window.__smartspectraBridge;
const SMILE = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="21" cy="24" r="5" fill="#0d1022"/><circle cx="43" cy="24" r="5" fill="#0d1022"/><path d="M13 36h38q-4 17-19 17T13 36z" fill="#0d1022"/></svg>';

let room = null; // what everyone's tree looks like
let link = null; // the live connection to the family
let signals = null;
let live = false; // real camera, or pretend
let apiKey = '';
let run = 0; // goes up whenever a screen is abandoned
let busy = false; // someone on this computer is smiling right now
let done = false; // the tree has been lit
const mine = new Map(); // the people at this computer: id -> name
const world = new World($('stage'));
let thump = null;
let lastBeat = 0;
function frame(t) {
  world.draw(t);
  if (thump && t - lastBeat > 60000 / thump) { lastBeat = t; fx.thump(0.6); }
  requestAnimationFrame(frame);
}

function show(html, mode = '') { ui.className = mode; ui.innerHTML = html; const f = ui.querySelector('input') || ui.querySelector('button'); if (f) f.focus({ preventScroll: true }); }
const on = (sel, fn, ev = 'click') => { const e = ui.querySelector(sel); if (e) e.addEventListener(ev, fn); };
function cue(text) { const c = $('cue'); if (c.textContent === text) return; c.textContent = text; c.classList.remove('pop'); void c.offsetWidth; if (text) c.classList.add('pop'); }
const esc = (x) => String(x).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
async function stopSignals() {
  const x = signals; signals = null; $('hint').textContent = ''; $('me').hidden = true; $('me').srcObject = null; world.calm(false);
  if (x) { try { await x.stop(); } catch (e) { console.warn('stop failed', e.message); } }
}

/* ---------- 1. start a tree, or join one ---------- */
function home() {
  run++; stopSignals(); link?.close(); link = null; room = null; busy = false; done = false; thump = null; mine.clear();
  cue(''); world.show(null);
  show(`<h1>Lit by Heart</h1><p>Your smile lights the family tree.</p>
    <div class="row"><button data-start>Start a tree</button><button class="soft" data-join>Join family</button></div>
    <button class="text" data-sample>See one lit</button>`, 'home');
  on('[data-start]', () => sheet(true)); on('[data-join]', () => sheet(false)); on('[data-sample]', sample);
}

async function sheet(starting, error = '') {
  let seats = 4;
  apiKey = hasCamera ? await window.lbh.key() : '';
  const ok = apiKey && apiKey !== 'your_key_here';
  show(`<form class="sheet">${error ? `<p class="err">${esc(error)}</p>` : ''}
    ${starting ? '' : '<label>Family code<input name="code" class="code" maxlength="7" autocomplete="off" required></label>'}
    <label>Your name<input name="who" maxlength="16" autocomplete="off" required></label>
    ${starting ? `<div class="step">How many of you?<div><button type="button" class="soft" data-less aria-label="Fewer">−</button><b>${seats}</b><button type="button" class="soft" data-more aria-label="More">+</button></div></div>` : ''}
    <p class="small">${hasCamera ? 'The camera reads <b>your smile and pulse</b> on this computer. Your family sees your name, a line drawing of your smile and a light beating at your pulse rate. <b>Never video.</b> Just for fun, not a health check.' : 'This web page uses a <b>pretend</b> smile and pulse. The desktop app reads real ones.'}</p>
    ${hasCamera && !ok ? '<p class="err">Add your Presage key to .env, then restart.</p>' : ''}
    ${hasCamera && ok ? '<button>Allow camera</button><button type="button" class="text" data-pretend>No camera</button>' : `<button>${hasCamera ? 'No camera' : 'Go'}</button>`}</form>`, 'side');
  const set = (d) => () => { seats = Math.max(2, Math.min(MAX_SEATS, seats + d)); ui.querySelector('.step b').textContent = seats; };
  on('[data-less]', set(-1)); on('[data-more]', set(1));
  const go = async (camera) => {
    const f = ui.querySelector('form'); if (!f.reportValidity()) return;
    const name = cleanName(f.who.value); const code = starting ? '' : tidyCode(f.code.value);
    if (!name) return; if (!starting && !CODE.test(code)) { sheet(false, 'The code has 5 letters or numbers.'); return; }
    live = camera; const id = newId(); mine.set(id, name); const now = ++run;
    show('<p><b>Connecting…</b></p>', 'side');
    try {
      await loadVoice(); // needs a click first, so it happens here
      link = new Link({ onRoom, onGlow, onState });
      if (starting) link.host(newRoom(seats)); else await link.join(code);
      if (now !== run) return;
      link.enter(id, name);
    } catch (e) { if (now !== run) return; link?.close(); link = null; mine.clear(); sheet(starting, e.message); }
  };
  on('form', (e) => { e.preventDefault(); go(hasCamera && ok); }, 'submit');
  on('[data-pretend]', () => go(false));
}

/* ---------- 2. the light goes from person to person ---------- */
const turn = () => room && room.people.find((p) => !p.lit);
function onRoom(r) {
  const before = room; room = r;
  world.sync(r);
  if (before) for (const p of r.people) if (p.lit && !before.people.find((q) => q.id === p.id)?.lit && !mine.has(p.id)) fx.light();
  if (done) return;
  if (allLit(r)) { if (!busy) blaze(); return; }
  if (!busy) step();
}
function onGlow(id, v) { if (!mine.has(id)) world.glow(id, v); }
function onState(s) {
  if (s === 'full') { home(); sheet(false, 'That tree already has everyone.'); }
  if (s === 'lost' && !done) { home(); sheet(false, 'The tree was closed.'); }
  if (s === 'offline' && !done) $('hint').textContent = 'No connection. You can still light it here.';
}
function step() {
  const p = turn();
  if (p && mine.has(p.id)) { capture(p.id, p.name); return; }
  cue(p ? `${p.name}’s turn` : '');
  const seat = room.people.length < room.seats;
  show(`<p>Family code</p><h2 class="big">${room.code}</h2><p><b>${litCount(room)} of ${room.seats} lit</b></p>
    ${seat ? '<button class="soft" data-here>Someone here with me</button>' : ''}`, 'side');
  if (p) world.watch(p.id);
  on('[data-here]', () => {
    show('<form class="sheet"><label>Their name<input name="who" maxlength="16" autocomplete="off" required></label><button>Go</button></form>', 'side');
    on('form', (e) => { e.preventDefault(); const name = cleanName(e.target.who.value); if (!name) return; const id = newId(); mine.set(id, name); link.enter(id, name); }, 'submit');
  });
}

const PROBLEMS = {
  kAuthenticationFailed: 'Presage did not accept the key in your .env file.',
  kCreditExhausted: 'This Presage key has run out of credit.',
  kNetworkError: 'Presage could not be reached. Check your internet.',
  kSustainedLowFrameRate: 'The camera is too slow. Turn on a light and close other apps.',
  kInputUnavailable: 'No camera could be opened. Close other apps using it.',
};

/* ---------- 3. your turn: smile ---------- */
async function capture(id, name) {
  busy = true; const now = ++run; const gone = () => now !== run;
  const ball = world.hold(id);
  const smile = new SmileMeter(live ? 700 : 1100); const heart = new HeartReader();
  let points = null; let best = 0; let bestPoints = null; let step5 = 0; let sent = 0;
  const problem = async (msg) => {
    if (gone()) return; run++; await stopSignals(); cue('');
    show(`<div class="sheet"><p class="err">${esc(msg)}</p><button data-again>Try again</button><button class="text" data-pretend>No camera</button></div>`, 'side');
    on('[data-again]', () => capture(id, name)); on('[data-pretend]', () => { live = false; capture(id, name); });
  };
  const onSample = (x) => {
    if (gone()) return;
    if (x.points) points = x.points;
    if (smile.done) return;
    smile.push(x); ball.fill = smile.fill;
    if (performance.now() - sent > 110) { sent = performance.now(); link?.glow(id, smile.fill); } // the family watches it grow
    if (smile.level > best && points) { best = smile.level; bestPoints = points; }
    if (smile.fill * 5 > step5 + 1) { step5++; fx.tick(smile.fill); }
  };
  const onPulse = (p) => { if (!gone()) heart.push(p); };
  try {
    show(''); cue(live ? 'Look here' : '');
    signals = live ? new PresageSignals({ apiKey, onSample, onPulse,
      onStream: (st) => { if (gone()) return; $('me').srcObject = st; $('me').hidden = false; },
      onHint: (h) => { if (!smile.done) $('hint').textContent = signals ? h : ''; },
      // Any error ends the reading, so always say so and offer another go.
      onError: (code, message) => { console.warn(code, message); problem(PROBLEMS[code] || `The camera reading stopped: ${message}`); } })
      : new PretendSignals({ onSample, onPulse });
    if (live) world.calm(true);
    await signals.start(); if (gone()) return;
    while (!smile.ready) { await wait(60); if (gone()) return; }
    cue('Smile!'); say('smile');
    if (!live) {
      show(`<button class="hold" aria-label="Hold to smile">${SMILE}</button>`);
      const press = (v) => (e) => { e.preventDefault(); ui.querySelector('.hold')?.classList.toggle('on', v); signals?.hold?.(v); };
      on('.hold', press(true), 'pointerdown'); for (const n of ['pointerup', 'pointerleave', 'pointercancel']) on('.hold', press(false), n);
    }
    while (!smile.done) { await wait(40); if (gone()) return; }
    const face = packFace(bestPoints || points); const pretend = !live;
    ball.fill = 1; ball.flash = 1; ball.dress({ name, face, pretend, bpm: null });
    fx.light(); cue(name); show(''); signals.hold?.(false); say('lit');
    if (live) { $('hint').textContent = 'Finding your heartbeat'; signals.listen().catch((e) => console.info('no pulse:', e.message)); }
    // The light is already lit. If a steady pulse turns up in time, it starts to beat.
    const from = performance.now(); const heard = (ms) => performance.now() - from > ms;
    show('<button data-pass>Pass the light</button>'); let pass = false; let lucky = 0; on('[data-pass]', () => { pass = true; });
    while (!pass && !(heart.result && (lucky ||= performance.now()) && performance.now() - lucky > 3500) && !heard(live ? 32000 : 12000)) {
      await wait(100); if (gone()) return;
      const b = heart.result; if (b && !ball.light.bpm) { ball.light.bpm = b; thump = b; if (live) $('hint').textContent = `♥ ${b}`; }
    }
    const bpm = heart.result; await stopSignals(); // the camera is off from here
    thump = null; cue(''); show(''); world.hang(id); fx.light();
    await wait(1100); if (gone()) return;
    busy = false; link.lit(id, { bpm, face, pretend });
  } catch (e) {
    console.error(e); problem(e.name === 'NotAllowedError' ? 'The camera was not allowed.' : e.message);
  }
}

/* ---------- 4. everyone is lit ---------- */
async function blaze() {
  done = true; const now = ++run; const gone = () => now !== run;
  await stopSignals(); show(''); cue(''); world.watch(null); await wait(1500); if (gone()) return;
  say('count'); for (const n of ['3', '2', '1']) { cue(n); await wait(900); if (gone()) return; }
  cue(''); world.lightAll(room); fx.blaze(); thump = world.together.bpm;
  await wait(1500); if (gone()) return; cue('Merry Christmas!'); say('merry');
  await wait(6500); if (gone()) return;
  show(`<button data-new>${room.sample ? 'Start a tree' : 'Again'}</button>`, 'side'); on('[data-new]', () => { const x = room.sample; home(); if (x) sheet(true); });
  await wait(6000); if (!gone()) thump = null;
}
async function sample() {
  let r = newRoom(7);
  [['Mum', 64], ['Dad', 59], ['Asha', 78], ['Leo', 84], ['Nani', 70], ['Sam', 73], ['Zoë', 90]].forEach(([name, bpm], i) => { const id = newId(); r = lightUp(enter(r, { id, name }).room, id, { bpm, pretend: true, face: packFace(drawnFace(0.6 + (i % 4) * 0.13, 0, 0)) }); });
  room = { ...r, sample: true }; await loadVoice(); world.sync(room); blaze();
}

$('mute').addEventListener('click', () => { const v = $('mute').getAttribute('aria-pressed') !== 'true'; $('mute').setAttribute('aria-pressed', v); setSound(v); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') home(); });
document.fonts.load('62px Caprasimo').finally(() => { home(); requestAnimationFrame(frame); });
