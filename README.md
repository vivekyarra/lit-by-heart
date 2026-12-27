# Lit by Heart

A family Christmas tree that stays dark until you smile.

Your family is on a call, each at their own computer. One person starts a tree and reads out a five-letter code. The light passes from person to person: on your turn you smile, and your ornament fills with light on everyone's screen. Your smile is engraved on it as a line drawing, and it beats at your own pulse rate. When the last person lights up, every heart falls into one beat and the whole tree comes on.

Smiles and pulse are read live by the [Presage SmartSpectra SDK](https://smartspectra.presagetech.com/docs).

**[Try it in your browser](https://vivekyarra.github.io/lit-by-heart/)** with a pretend smile. Real smiles need the desktop app.

## Run it

You need Node.js 20 or newer, a webcam and a free [Presage API key](https://physiology.presagetech.com/auth/register). The SDK supports Windows x64, macOS on Apple Silicon, and Linux.

```bash
npm ci
cp .env.example .env
npm start
```

Put your key in `.env` before `npm start`. The first start downloads Electron if npm has not already.

No key? Choose **No camera** and hold the button to smile. That smile and pulse are pretend, and the app says so before you start.

To try both sides alone, start a tree for 2 in the desktop app and join it from the browser page.

## Where the SDK is used

| Signal | What it does | Code |
| --- | --- | --- |
| Expressions | Your smile fills the ornament with light | [`src/core/smile.js`](src/core/smile.js) |
| Face landmarks | A second way to see a smile, and the line drawing | [`src/core/smile.js`](src/core/smile.js), [`src/core/portrait.js`](src/core/portrait.js) |
| Pulse rate | How fast your ornament beats | [`src/core/heart.js`](src/core/heart.js) |

The adapter is [`src/signals/presage.js`](src/signals/presage.js). Every smile is measured against that person's own resting face. The smile is read first and by itself, because asking for a pulse makes the SDK wait until it can see your chest. The pulse is read once your light is on, from a picture whose bottom edge is stretched to make room for people sitting close. A pulse is used only when several confident readings agree. If none arrives, the ornament glows steadily instead of using a made-up number.

## Privacy

- The camera starts only on your turn, after you press **Allow camera**. It stops as soon as your light joins the tree, on `Esc`, or when you close the window.
- Video is processed on your computer. The app shows it to you alone, in a small preview, and never saves or sends it. There is no microphone access.
- **Your family receives** your name, how brightly you are glowing, a line drawing made of about 100 points, and your pulse rate. These go directly between computers over an encrypted WebRTC connection, or through a PeerJS relay when a direct one is not possible.
- [PeerJS](https://peerjs.com)'s public service introduces the computers to each other. It sees the family code and your IP address.
- The app stores nothing. Everything is gone when the windows close.
- The SDK contacts Presage to check the API key and count usage. Optional SDK telemetry is off (`enableTelemetry: false`).

Only the person whose turn it is should be in the frame. This is for fun. It is not a health check and does not measure how anyone feels.

## Test

```bash
npm test
npm run check:connection
npm run playtest
```

`check:connection` joins two people over the real internet. `playtest` has two windows light a tree together and saves screenshots.

## Credits

The room, tree and ornaments are modelled in code with [three.js](https://threejs.org). Chimes and heartbeats are synthesised. The voice was recorded with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0). Fonts are Caprasimo and Figtree (SIL Open Font License). MIT licence.
