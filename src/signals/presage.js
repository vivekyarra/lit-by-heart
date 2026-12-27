// Live signals from the Presage SmartSpectra SDK, flattened into one sample
// shape the app understands. No frame or picture ever leaves this file.
import presage from '@smartspectra/node-sdk/renderer';
import messages from '@smartspectra/node-sdk/messages';
import { PORTRAIT_POINTS } from '../core/portrait.js';

const { SmartSpectraSDK, MetricType, SmartSpectraErrorCode, ValidationCode } = presage;
const { decodeMetrics } = messages;
const NAMES = [null, 'angry', 'contempt', 'disgust', 'fear', 'happy', 'neutral', 'sad', 'surprise'];
const ms = (us) => Number(us) / 1000;
const errorName = (code) => Object.keys(SmartSpectraErrorCode).find((k) => SmartSpectraErrorCode[k] === code) || String(code);

export class PresageSignals {
  constructor({ apiKey, onSample, onHint, onError, onPulse, onStream }) {
    Object.assign(this, { apiKey, onSample, onHint, onError, onPulse, onStream });
    this.live = true;
    this.last = { points: null };
  }
  open(metrics, onError, onHint) {
    const sdk = new SmartSpectraSDK({ apiKey: this.apiKey, enableTelemetry: false, requestedMetrics: metrics });
    sdk.on('metrics', (buf) => this.read(decodeMetrics(buf)));
    sdk.on('validationStatus', (code, _t, hint) => onHint(code === ValidationCode.kOk ? '' : hint));
    sdk.on('error', (code, message) => onError(errorName(code), message));
    return sdk;
  }

  // First the smile, and only the smile. Asking for a pulse as well makes the SDK
  // wait until it can see the chest, and it sends nothing at all until then.
  async start() {
    // A smaller picture is four times less work per frame. The SDK ends the
    // session if frames arrive too slowly, so speed matters more than detail.
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } });
    if (this.stopped) { this.release(); return; }
    this.sdk = this.open([MetricType.EXPRESSIONS, MetricType.FACE_LANDMARKS], this.onError, this.onHint);
    this.sdk.useMediaStream(this.stream);
    this.onStream?.(this.stream);
    await this.sdk.start();
  }

  // Then the pulse, once the light is already lit. If this fails, nothing is lost.
  async listen() {
    const first = this.sdk; this.sdk = null;
    await first.stop(); first.destroy();
    if (this.stopped) return;
    this.sdk = this.open([MetricType.PULSE_RATE], (code, message) => console.info('no pulse:', code, message), () => {});
    this.sdk.useMediaStream(await this.taller());
    await this.sdk.start();
  }
  // Someone sitting close to a laptop shows only their shoulders. The pulse comes
  // from the face, so the picture is made taller by stretching its bottom edge.
  async taller() {
    const v = document.createElement('video'); v.muted = true; v.srcObject = this.stream; await v.play();
    const [w, h] = [v.videoWidth, v.videoHeight]; const c = document.createElement('canvas'); c.width = w; c.height = Math.round(h * 1.5);
    const g = c.getContext('2d', { alpha: false });
    const paint = () => { if (this.stopped) return; g.drawImage(v, 0, 0); g.drawImage(v, 0, h - 2, w, 2, 0, h, w, c.height - h); v.requestVideoFrameCallback(paint); };
    paint();
    this.extra = c.captureStream(30);
    return this.extra;
  }

  release() { for (const x of [this.stream, this.extra]) for (const t of x?.getTracks() || []) t.stop(); }
  async stop() {
    this.stopped = true;
    const sdk = this.sdk; this.sdk = null;
    try { await sdk?.stop(); } finally { this.release(); sdk?.destroy(); }
  }

  read(m) {
    const face = m.face || {};
    // Landmarks and expressions can arrive in separate messages, so
    // merge by the SDK's own capture timestamp, never by arrival time.
    const events = [];
    for (const l of face.landmarks || []) events.push([ms(l.timestamp), 'points', l]);
    for (const x of face.expression || []) events.push([ms(x.timestamp), 'expr', x]);
    events.sort((a, b) => a[0] - b[0]);
    for (const [t, kind, v] of events) {
      const s = { t };
      if (kind === 'points') {
        // Keep only the few outline points the line drawing needs.
        this.last.points = v.stable && v.value.length >= 468
          ? Object.fromEntries(PORTRAIT_POINTS.map((i) => [i, { x: v.value[i].x, y: v.value[i].y }])) : null;
      } else if (v.stable && v.scores && v.scores.length) {
        s.expr = {};
        for (const { type, confidence } of v.scores) if (NAMES[type]) s.expr[NAMES[type]] = confidence;
      }
      s.points = this.last.points;
      this.onSample(s);
    }
    for (const p of (m.cardio && m.cardio.pulseRate) || []) {
      if (p.stable && p.value > 0) this.onPulse({ t: ms(p.timestamp), bpm: p.value, confidence: p.confidence });
    }
  }
}
