# Lit by Heart

**A family Christmas tree that stays dark until you smile.**

Your family is on a call, each person at their own computer. One person starts a tree and reads out a five letter code. Everyone joins. On your turn you smile, and your light fills up on every screen. Your smile is drawn on your ornament, and the ornament beats with your real pulse. When the last person smiles, the whole tree lights up.

Your smile and pulse are read live by the [Presage SmartSpectra SDK](https://smartspectra.presagetech.com/docs).

**[Watch the demo](https://youtu.be/MYEqHo_Fgfg)** or **[open it in your browser](https://vivekyarra.github.io/lit-by-heart/)**

In the browser you hold a button to smile. The desktop app reads your real smile and pulse.

## Run it

You need Node.js 20 or newer, a webcam and a free [Presage API key](https://physiology.presagetech.com/auth/register). It runs on Windows, Linux and Macs with Apple Silicon.

```bash
npm ci
cp .env.example .env
npm start
```

Put your key in `.env` before `npm start`. The first start downloads Electron if npm has not already.

No camera? Choose **No camera** and hold the button to smile.

Trying it alone? Start a tree for 2 in the app, then join it from the browser page.

## What Presage does here

| Signal | What it does | Code |
| --- | --- | --- |
| Expressions | Your smile fills the ornament with light | [smile.js](src/core/smile.js) |
| Face landmarks | Draws your smile on the glass | [portrait.js](src/core/portrait.js) |
| Pulse rate | Sets how fast your ornament beats | [heart.js](src/core/heart.js) |

All SDK calls are in [presage.js](src/signals/presage.js). The smile is read first, so your light comes on within seconds and your face is all it needs. Then the pulse is read, using a taller copy of the picture with its bottom edge stretched. An ornament beats only when five steady pulse readings agree. Until then it glows.

## Your privacy

**You say yes first.** The camera starts only after you press **Allow camera**, and only on your turn. It stops when your light joins the tree, when you press Esc, or when you close the window.

**Your video stays with you.** It is read on your own computer. It is never saved and never sent. The app does not use the microphone.

**What your family gets.** Your name, your light, a line drawing made of about 100 points, and your pulse rate. This goes from computer to computer over an encrypted connection, or through a PeerJS relay when a direct path is blocked.

**[PeerJS](https://peerjs.com)** is the free service that connects the screens. It sees the family code and your IP address.

**Nothing is kept.** Close the window and it is all gone.

**Presage SDK.** Optional telemetry is off. The SDK contacts Presage to check the key and count usage.

Lit by Heart is made for fun. It is not a health tool.

## Test it

```bash
npm test
npm run check:connection
npm run playtest
```

The second command joins two people over the real internet. The third has two windows light a tree together and saves pictures of it.

## Credits

The room, tree and ornaments are made in code with [three.js](https://threejs.org). The voice was made with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0). Fonts are Caprasimo and Figtree (SIL Open Font License). MIT licence.
