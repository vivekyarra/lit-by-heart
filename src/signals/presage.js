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
    Object.assign(this, { onSample, onHint, onError, onPulse, onStream });
    this.live = true;
    this.last = { points: null };
    this.sdk = new SmartSpectraSDK({
      apiKey,
      enableTelemetry: false,
      requestedMetrics: [MetricType.EXPRESSIONS, MetricType.FACE_LANDMARKS, MetricType.PULSE_RATE],
    });
    this.sdk.on('metrics', (buf) => this.read(decodeMetrics(buf)));
    this.sdk.on('validationStatus', (code, _t, hint) => onHint(code === ValidationCode.kOk ? '' : hint));
    this.sdk.on('error', (code, message, retryable) => onError(errorName(code), message, retryable));
  }
  async start() {
    // A smaller picture is four times less work per frame. The SDK ends the
    // session if frames arrive too slowly, so speed matters more than detail.
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } });
    if (this.stopped) { this.release(); return; }
    this.sdk.useMediaStream(this.stream);
    this.onStream?.(this.stream);
    await this.sdk.start();
  }
  release() { for (const t of this.stream?.getTracks() || []) t.stop(); }
  async stop() {
    this.stopped = true;
    try { await this.sdk.stop(); } finally { this.release(); this.sdk.destroy(); }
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
