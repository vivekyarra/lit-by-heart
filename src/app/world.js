// The room, the tree and everyone's ornaments. All modelled in code.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { giftBox } from './present.js';
import { damask, paint, wood } from './textures.js';
import { beat } from '../core/heart.js';
import { portraitPaths } from '../core/portrait.js';
import { HUES, unpackFace } from '../core/family.js';

const { sin, cos, PI, random, min, max, sqrt, abs, exp } = Math;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const std = (o) => new THREE.MeshStandardMaterial(o);
const phys = (o) => new THREE.MeshPhysicalMaterial(o);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const clamp = (v) => max(0, min(1, v));
const add = (parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale = 1) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot);
  if (Array.isArray(scale)) m.scale.set(...scale); else m.scale.setScalar(scale);
  m.castShadow = m.receiveShadow = true; parent.add(m); return m;
};
const HEIGHT = 5.9;
// Radius of the tree at height u (0 bottom, 1 top), stepped like real tiers.
const radius = (u) => (1 - u) * 2.35 * (1.06 - ((u * 7) % 1) * 0.3) + 0.05;
const SEATS = Array.from({ length: 10 }, (_, i) => [[0.26, -0.5], [0.3, 0.42], [0.52, -0.05], [0.12, 0.02], [0.48, 0.78], [0.5, -0.82], [0.1, -0.82], [0.12, 0.8], [0.7, 0.4], [0.72, -0.42]][i]);

const glow = paint(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.22, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });

function faceTexture(face) {
  const paths = portraitPaths(typeof face === 'string' ? unpackFace(face) : face, 512);
  return paint(512, 512, (g) => {
    if (!paths) return;
    g.translate(512, 0); g.scale(-1, 1); // a mirror, the way you know your own face
    g.lineCap = g.lineJoin = 'round'; g.lineWidth = 15; g.strokeStyle = '#fffaf0'; g.shadowColor = 'rgba(40,10,20,.75)'; g.shadowBlur = 9;
    for (const [k, d] of Object.entries(paths)) if (k !== 'oval') g.stroke(new Path2D(d));
  });
}
function nameTexture(name, pretend) {
  return paint(512, 128, (g) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '62px Caprasimo, Georgia, serif'; g.lineWidth = 12; g.strokeStyle = 'rgba(8,10,24,.8)'; g.fillStyle = '#fff6e2'; g.lineJoin = 'round';
    g.strokeText(name, 256, 52, 490); g.fillText(name, 256, 52, 490);
    if (pretend) { g.font = '30px Caprasimo, Georgia, serif'; g.strokeText('pretend', 256, 106); g.fillText('pretend', 256, 106); }
  });
}

class Ornament {
  constructor(index, light) {
    this.g = new THREE.Group(); this.k = 0; this.fill = light ? 1 : 0; this.phase = random(); this.light = light; this.flash = 0;
    const c = (this.colour = new THREE.Color().setHSL(HUES[index % HUES.length] / 360, 0.88, 0.4));
    this.grey = new THREE.Color('#4a5268');
    this.glass = phys({ color: this.grey.clone(), roughness: 0.1, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.04, emissive: c.clone(), emissiveIntensity: 0 });
    add(this.g, new THREE.SphereGeometry(0.36, 48, 36), this.glass);
    const gold = phys({ color: '#d9a441', metalness: 1, roughness: 0.25 });
    add(this.g, new THREE.CylinderGeometry(0.085, 0.1, 0.1, 24), gold, [0, 0.385, 0]); add(this.g, new THREE.TorusGeometry(0.055, 0.014, 10, 24), gold, [0, 0.47, 0]);
    this.face = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.66), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); this.face.position.z = 0.375; this.g.add(this.face);
    this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, opacity: 0, depthWrite: false, depthTest: false })); this.tag.scale.set(1.3, 0.325, 1); this.tag.position.set(0, -0.53, 0.42); this.tag.renderOrder = 5; this.g.add(this.tag);
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); this.halo.position.z = -0.15; this.g.add(this.halo);
    this.lamp = new THREE.PointLight(c, 0, 5, 1.7); this.lamp.position.z = 0.55; this.g.add(this.lamp);
    if (light) this.dress(light);
  }
  clear() { this.light = null; this.fill = 0; this.face.visible = false; this.face.material.opacity = this.tag.material.opacity = 0; }
  dress(light) {
    this.light = light;
    this.face.material.map = light.face ? faceTexture(light.face) : null; this.face.visible = !!light.face; this.face.material.needsUpdate = true;
    this.tag.material.map?.dispose(); this.tag.material.map = nameTexture(light.name, light.pretend); this.tag.material.needsUpdate = true;
  }
  draw(t, dt, blaze, together) {
    let pulse = 0;
    if (this.light && this.fill > 0.99) {
      const own = this.light.bpm ? beat(t, this.light.bpm, this.phase) : 0.35;
      pulse = lerp(own, beat(t, together.bpm), together.k);
    } else if (this.calling) pulse = 0.5 + 0.5 * sin(t / 420);
    this.flash = max(0, this.flash - dt / 900);
    const want = this.fill * (0.5 + pulse * 0.75) + this.flash * 1.6 + (this.calling && this.fill < 0.05 ? pulse * 0.22 : 0);
    this.k += (want - this.k) * 0.35;
    const k = this.k;
    this.glass.color.copy(this.grey).lerp(this.colour, clamp(this.fill * 1.2)); this.glass.emissiveIntensity = k * 0.5;
    this.halo.scale.setScalar(1.25 + k * 0.75); this.halo.material.opacity = min(0.6, k * 0.36); this.lamp.intensity = k * (1.5 + blaze * 0.15);
    if (this.light) { this.face.material.opacity = min(1, this.face.material.opacity + dt / 900); const big = this.g.scale.x > 1.3; this.tag.material.opacity = clamp(this.tag.material.opacity + (big ? -dt / 200 : dt / 900)); }
  }
}

export class World {
  constructor(canvas) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(33, 1.6, 0.1, 60);
    this.env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environment = this.env;
    this.blaze = 0; this.blazeTo = 0; this.together = { k: 0, to: 0, bpm: 66 }; this.ornaments = []; this.hero = null; this.shift = 0; this.close = 0; this.closeTo = 0;
    this.moon = new THREE.DirectionalLight('#7f9dff', 1.1); this.moon.position.set(5, 7, 5); this.moon.castShadow = true; this.moon.shadow.mapSize.set(1536, 1536); this.moon.shadow.normalBias = 0.03; this.moon.shadow.radius = 5; Object.assign(this.moon.shadow.camera, { left: -5, right: 5, top: 7, bottom: -2, near: 1, far: 22 });
    this.warm = new THREE.PointLight('#ffb25e', 0, 0, 1.6); this.warm.position.set(-2.5, 4.6, 5);
    this.scene.add(this.moon, this.warm);
    this.room(); this.floor(); this.tree(); this.snow(); this.sparks();
    const c = (this.fx = new EffectComposer(r)); c.addPass(new RenderPass(this.scene, this.cam)); this.bloom = new UnrealBloomPass(new THREE.Vector2(640, 400), 0.2, 0.6, 0.92); c.addPass(this.bloom); c.addPass(new OutputPass());
    this.ratio = min(devicePixelRatio || 1, 1.5); this.slow = 0; addEventListener('resize', () => this.size()); this.size();
  }
  size() {
    const [w, h] = [innerWidth, innerHeight]; this.r.setPixelRatio(this.ratio); this.r.setSize(w, h, false); this.fx.setPixelRatio(this.ratio); this.fx.setSize(w, h);
    const a = w / h; this.cam.aspect = a; this.cam.fov = a > 1.1 ? 36 : 36 * min(1.75, 1.1 / a); this.cam.updateProjectionMatrix();
    for (const b of this.backs) b.scale.setScalar(1.12 * max(1, a / 1.8, Math.tan((this.cam.fov * PI) / 360) / Math.tan((37 * PI) / 360)));
  }

  // The room is rendered twice, asleep and awake, softened like a lens would, and
  // then only cross-faded. That keeps the processor free for reading faces.
  room() {
    const s = new THREE.Scene(); s.environment = this.env;
    add(s, new THREE.PlaneGeometry(30, 16), std({ map: damask(), roughness: 0.9 }), [0, 5, -4]);
    add(s, new THREE.BoxGeometry(30, 0.24, 0.26), std({ map: wood('#5a2f1c', '#7e4a2a', [8, 1]) }), [0, 1.35, -3.9]); add(s, new THREE.BoxGeometry(30, 3.4, 0.1), std({ map: wood('#4d2919', '#6e4025', [7, 1]) }), [0, -0.3, -3.95]);
    const white = std({ color: '#ece6da', roughness: 0.5 });
    const night = paint(256, 340, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#0d1a48'); q.addColorStop(1, '#6c86d4'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = '#fff6da'; g.shadowBlur = 40; g.shadowColor = '#fff2c4'; g.beginPath(); g.arc(178, 74, 22, 0, 7); g.fill(); g.shadowBlur = 0; g.fillStyle = '#1a2d54'; for (let i = 0; i < 11; i++) { const x = i * 27; const k = 46 + (i * 37) % 50; g.beginPath(); g.moveTo(x - 24, h - 40); g.lineTo(x, h - 40 - k); g.lineTo(x + 24, h - 40); g.fill(); } g.fillStyle = '#d9e4fb'; g.beginPath(); g.ellipse(120, h, 230, 52, 0, 0, 7); g.fill(); });
    const pane = new THREE.MeshBasicMaterial({ map: night }); const X = 4.7;
    add(s, new THREE.PlaneGeometry(2.8, 3.9), pane, [X, 4.6, -3.95]); for (const x of [-1.42, 0, 1.42]) add(s, new THREE.BoxGeometry(0.16, 4.1, 0.2), white, [X + x, 4.6, -3.85]); for (const y of [2.6, 4.6, 6.6]) add(s, new THREE.BoxGeometry(3, 0.16, 0.2), white, [X, y, -3.85]); add(s, new THREE.BoxGeometry(3.4, 0.16, 0.6), white, [X, 2.5, -3.7]);
    const velvet = phys({ color: '#9c2434', roughness: 0.85, sheen: 1, sheenColor: new THREE.Color('#ff9a90') }); for (const q of [-1, 1]) for (let i = 0; i < 6; i++) add(s, new THREE.CylinderGeometry(0.13, 0.17, 6, 14), velvet, [X + q * (1.7 + i * 0.15), 4.2, -3.5 + (i % 2) * 0.12]);
    // Fireplace.
    const brick = std({ color: '#7d3a2a', roughness: 0.95 }); const F = -5.1; add(s, new RoundedBoxGeometry(3.4, 3.3, 1, 3, 0.04), brick, [F, 1.2, -3.4]); add(s, new RoundedBoxGeometry(3.9, 0.26, 1.3, 3, 0.05), std({ map: wood('#5b2f18', '#8b5430') }), [F, 2.95, -3.3]); add(s, new THREE.BoxGeometry(1.9, 1.8, 0.2), std({ color: '#0a0606' }), [F, 0.75, -2.9]);
    for (let i = 0; i < 5; i++) add(s, new THREE.ConeGeometry(0.2 + random() * 0.12, 0.7 + random() * 0.6, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(i % 2 ? '#ff9a2e' : '#ffd36a').multiplyScalar(2) }), [F - 0.55 + i * 0.27, 0.42, -2.72]);
    for (let i = 0; i < 4; i++) { add(s, new THREE.CylinderGeometry(0.09, 0.09, 0.36 + (i % 2) * 0.2, 16), white, [F - 1.3 + i * 0.86, 3.26, -3.1]); add(s, new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc45e').multiplyScalar(3) }), [F - 1.3 + i * 0.86, 3.56 + (i % 2) * 0.1, -3.1]); }
    const fire = new THREE.PointLight('#ff8a3c', 1, 0, 1.7); fire.position.set(F, 1.2, -1.4); const lamp = new THREE.PointLight('#ffc27a', 1, 0, 1.6); lamp.position.set(0, 6, 1); const moon = new THREE.PointLight('#7f9dff', 1, 0, 1.6); moon.position.set(X - 0.6, 5, -1.8); s.add(fire, lamp, moon);
    const [W, H] = [1760, 1000]; const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 60); cam.position.set(0, 3.3, 11.4); cam.lookAt(0, 2.95, 0); this.r.setPixelRatio(1); this.r.setSize(W, H, false);
    const shot = (e, f, l, m, p) => {
      s.environmentIntensity = e; fire.intensity = f; lamp.intensity = l; moon.intensity = m; pane.color.setScalar(p); this.r.render(s, cam);
      const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.filter = 'blur(6px)'; g.drawImage(this.r.domElement, -12, -12, W + 24, H + 24); g.filter = 'none';
      const v = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.62); v.addColorStop(0, 'rgba(6,7,18,0)'); v.addColorStop(1, 'rgba(6,7,18,.6)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    };
    const dist = 16.4; const h = 2 * dist * Math.tan((40 * PI) / 360); const dir = V(0, 2.95 - 3.3, -11.4).normalize();
    this.backs = [shot(0.09, 11, 9, 16, 0.8), shot(0.2, 30, 62, 14, 1)].map((map, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(h * (W / H), h), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: i ? 0 : 1, depthWrite: false })); m.position.set(0, 3.3, 11.4).addScaledVector(dir, dist); m.lookAt(0, 3.3, 11.4); m.renderOrder = i - 3; this.scene.add(m); return m; });
  }

  floor() {
    const f = add(this.scene, new THREE.CircleGeometry(4.6, 72), std({ map: paint(512, 512, (g, w) => { g.fillStyle = '#7d1f2b'; g.fillRect(0, 0, w, w); for (const [r, c, l] of [[238, '#e9d3a2', 9], [214, '#1f4a44', 22], [186, '#e9d3a2', 4], [120, '#a83a3f', 30]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.arc(256, 256, r, 0, 7); g.stroke(); } for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${random() > 0.5 ? '255,230,200' : '0,0,0'},.09)`; g.fillRect(random() * w, random() * w, 2, 2); } }), roughness: 1 }), [0, -0.72, 0.6], [-PI / 2, 0, 0]); f.castShadow = false;
    for (const [c, x, z, s, r] of [[['#b3262e', '#f3dcae', 'flake', '#f0c865'], -2.0, 1.75, 0.62, 0.5], [['#f0e3c8', '#2c6b5c', 'dot', '#2c6b5c'], 1.95, 1.9, 0.55, -0.3], [['#264f7c', '#e8edf4', 'star', '#e4e9f2'], -0.95, 2.35, 0.42, 0.9], [['#2d6a56', '#f0c865', 'stripe', '#b3262e'], 2.95, 1.1, 0.7, 0.2]]) { const b = giftBox(c); b.position.set(x, -0.71, z); b.scale.setScalar(s); b.rotation.y = r; this.scene.add(b); }
    add(this.scene, new THREE.CylinderGeometry(0.2, 0.26, 1.2, 20), std({ map: wood('#4a2a18', '#6b4024') }), [0, -0.2, 0]);
  }

  tree() {
    const t = (this.fir = new THREE.Group()); this.scene.add(t);
    const n = 34000; const mat = std({ color: '#fff', roughness: 0.72 }); const m = new THREE.InstancedMesh(new THREE.ConeGeometry(0.02, 0.27, 4), mat, n); m.castShadow = true; m.receiveShadow = true;
    const M = new THREE.Matrix4(); const Q = new THREE.Quaternion(); const C = new THREE.Color(); const up = V(0, 1, 0); let i = 0;
    while (i < n) { // a branch at a time, needles angled out along each one
      const u = 1 - sqrt(random()); const a = random() * PI * 2; const R = radius(u) * (0.86 + random() * 0.2); const droop = 0.26 + (1 - u) * 0.1; const out = V(cos(a), -droop, sin(a)).normalize(); const side = V(-sin(a), 0, cos(a)); const twig = 34 + (random() * 14 | 0);
      for (let j = 0; j < twig && i < n; j++, i++) { const w = 0.35 + (j / twig) * 0.65; const p = out.clone().multiplyScalar(R * w); p.y += u * HEIGHT + 0.18; const f = (random() - 0.5) * 2; const d = out.clone().multiplyScalar(0.9).addScaledVector(side, f).add(V(0, 0.25 + random() * 0.5, 0)).normalize(); Q.setFromUnitVectors(up, d); p.addScaledVector(d, 0.1).addScaledVector(side, f * 0.05); const s = 0.75 + random() * 0.5; M.compose(p, Q, V(s, s, s)); m.setMatrixAt(i, M); m.setColorAt(i, C.setHSL(0.34 + random() * 0.055, 0.5, 0.055 + w * 0.13 + random() * 0.045)); }
    }
    t.add(m); add(t, new THREE.ConeGeometry(1.75, HEIGHT * 1.0, 28), std({ color: '#0b2316', roughness: 1 }), [0, HEIGHT * 0.49 + 0.05, 0]);
    // Small lights that wait for the whole family.
    this.minis = []; const cols = ['#ffd27a', '#ffb35c', '#fff0cf', '#ff8d6a', '#8fe0d0'];
    for (let k = 0; k < 230; k++) { const u = k / 230; const a = k * 0.42; const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(cols[k % 5]).multiplyScalar(1.15), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); const R = radius(u) * 1.02 + 0.06; q.position.set(cos(a) * R, u * HEIGHT + 0.1 - R * 0.24, sin(a) * R); q.scale.setScalar(0.2); q.userData = { u, p: random() * 6 }; if (sin(a) > -0.35) { t.add(q); this.minis.push(q); } }
    const star = new THREE.Shape(); for (let k = 0; k < 10; k++) { const R = k % 2 ? 0.2 : 0.48; star.lineTo(cos((k * PI) / 5 + PI / 2) * R, sin((k * PI) / 5 + PI / 2) * R); }
    this.starMat = phys({ color: '#8d7440', metalness: 0.8, roughness: 0.28, emissive: '#ffc65a', emissiveIntensity: 0 }); this.star = add(t, new THREE.ExtrudeGeometry(star, { depth: 0.09, bevelSize: 0.05, bevelThickness: 0.07, bevelSegments: 3 }), this.starMat, [0, HEIGHT + 0.42, -0.04]);
    this.starGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#ffcf78', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); this.starGlow.position.set(0, HEIGHT + 0.42, 0.2); t.add(this.starGlow); this.starLamp = new THREE.PointLight('#ffd080', 0, 9, 1.5); this.starLamp.position.set(0, HEIGHT + 0.4, 0.9); t.add(this.starLamp);
  }
  snow() { this.flakes = Array.from({ length: 40 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#dfe9ff', transparent: true, opacity: 0.8, depthWrite: false })); s.scale.setScalar(0.06 + random() * 0.09); s.position.set(3.9 + random() * 2.7, 2.4 + random() * 3.6, -3.4); s.userData.v = 0.2 + random() * 0.35; this.scene.add(s); return s; }); }
  sparks() { const n = 420; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-50), 3)); this.dust = new THREE.Points(g, new THREE.PointsMaterial({ map: glow, color: '#ffdc93', size: 0.17, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); this.dust.frustumCulled = false; this.dust.userData.v = Array.from({ length: n }, () => V()); this.scene.add(this.dust); this.dustAge = 9; }
  burst(from, power = 1) { const p = this.dust.geometry.attributes.position; this.dust.userData.v.forEach((v, i) => { const a = random() * 7; const e = (random() - 0.35) * 2; const s = (0.6 + random() * 2.6) * power; v.set(cos(a) * s, e * s * 0.8, sin(a) * s); p.setXYZ(i, from.x, from.y, from.z); }); this.dustAge = 0; p.needsUpdate = true; }

  seat(i) { const [u, a] = SEATS[i]; const R = radius(u) + 0.3; return V(sin(a) * R, u * HEIGHT + 0.12 - R * 0.13, cos(a) * R); }
  show(room) {
    for (const o of this.ornaments) this.scene.remove(o.g); this.hero = null; this.watching = null;
    this.ornaments = Array.from({ length: room ? room.seats : 6 }, (_, i) => { const o = new Ornament(i, null); o.g.position.copy(this.seat(i)); this.scene.add(o.g); return o; });
    this.blazeTo = 0; this.together.to = 0; this.closeTo = 0; this.code = room ? room.code : null;
  }
  // Bring the tree in line with the shared room, without disturbing what is moving.
  sync(room) {
    if (this.code !== room.code || this.ornaments.length !== room.seats) this.show(room);
    const free = this.ornaments.filter((o) => !room.people.some((p) => p.id === o.id)); for (const o of free) { o.id = null; if (o !== this.hero) o.clear(); }
    for (const p of room.people) {
      let o = this.find(p.id); if (!o) { o = free.shift(); if (!o) continue; o.id = p.id; }
      if (!o.light) o.dress({ name: p.name });
      if (p.lit && !o.light.lit) { if (o.fill < 1) o.flash = 1; o.fill = 1; o.dress({ ...p }); } else if (p.lit) o.light.bpm = p.bpm;
    }
  }
  find(id) { return this.ornaments.find((o) => o.id === id); }
  glow(id, v) { const o = this.find(id); if (o && !o.light?.lit) o.fill = v; }
  watch(id) { this.watching = id; }
  // Your own ornament comes down off the tree and waits in front of you.
  hold(id) { const o = this.find(id); this.hero = o; o.from = o.g.position.clone(); o.goal = V(0, 3.3, 6.1); o.size = 1.75; o.t = 0; this.closeTo = 1; return o; }
  hang(id) { const o = this.find(id); o.from = o.g.position.clone(); o.goal = this.seat(this.ornaments.indexOf(o)); o.size = 1; o.t = 0; this.hero = null; this.closeTo = 0; this.burst(o.from, 0.6); }
  lightAll(room) { const b = room.people.map((l) => l.bpm).filter(Boolean); this.together.bpm = b.length ? b.reduce((x, y) => x + y, 0) / b.length : 66; this.together.to = 1; this.blazeTo = 1; this.burst(V(0, HEIGHT + 0.4, 0.4), 1.7); for (const o of this.ornaments) o.flash = 1; }

  // While the camera is on, the tree draws less often and more simply. The SDK
  // copies each camera frame on this same thread and must not be kept waiting.
  calm(on) {
    if (on === !!this.quiet) return; this.quiet = on; this.r.shadowMap.autoUpdate = !on;
    if (on) { this.full = this.ratio; this.ratio = min(this.ratio, 1000 / innerWidth); } else { this.ratio = this.full; this.slow = 0; } this.size();
  }
  draw(t) {
    if (this.quiet && t - this.t < 48) return;
    const dt = min(60, t - (this.t || t)); this.t = t; const slow = 1 - exp(-dt / 900);
    this.blaze += (this.blazeTo - this.blaze) * (1 - exp(-dt / 1300)); this.together.k += (this.together.to - this.together.k) * (1 - exp(-dt / 1500)); this.close += (this.closeTo - this.close) * slow; const b = this.blaze;
    const all = this.together.k * beat(t, this.together.bpm);
    for (const o of this.ornaments) {
      if (o.goal) { o.t = min(1, o.t + dt / 1300); const e = ease(o.t); o.g.position.lerpVectors(o.from, o.goal, e); o.g.position.y += sin(e * PI) * 0.7; o.g.scale.setScalar(lerp(o.g.scale.x, o.size, e)); if (o.t === 1 && o !== this.hero) o.goal = null; }
      if (o === this.hero && o.t === 1) o.g.position.y = o.goal.y + sin(t / 1100) * 0.05;
      o.calling = o.id && o.id === this.watching && o !== this.hero;
      o.g.lookAt(this.cam.position.x * 0.6, o.g.position.y + 0.1, this.cam.position.z); o.draw(t, dt, b * 3, this.together);
    }
    for (const q of this.minis) { const on = clamp(b * 1.5 - q.userData.u * 0.5); q.material.opacity = on * (0.55 + 0.25 * sin(t / 500 + q.userData.p) + all * 0.45); q.scale.setScalar(0.19 + all * 0.07 * on); }
    const s = clamp((b - 0.35) / 0.5); this.starMat.emissiveIntensity = s * (0.75 + all * 0.5); this.starGlow.material.opacity = s * (0.42 + all * 0.16); this.starGlow.scale.setScalar(2 + s * 0.8 + all * 0.5); this.starLamp.intensity = s * (3 + all * 2);
    this.warm.intensity = b * 30; this.moon.intensity = lerp(2.1, 0.8, b); this.scene.environmentIntensity = lerp(0.13, 0.24, b); this.backs[1].material.opacity = b; this.bloom.strength = 0.16 + b * 0.05;
    for (const f of this.flakes) { f.position.y -= (f.userData.v * dt) / 1000; f.position.x += sin(t / 900 + f.userData.v * 40) * 0.0014; if (f.position.y < 2.4) f.position.y = 6.2; }
    this.dustAge += dt / 1000; if (this.dustAge < 4) { const p = this.dust.geometry.attributes.position; const v = this.dust.userData.v; for (let i = 0; i < v.length; i++) { const w = v[i]; w.multiplyScalar(exp(-dt / 900)); w.y -= dt * 0.00035; p.setXYZ(i, p.getX(i) + (w.x * dt) / 1000, p.getY(i) + (w.y * dt) / 1000, p.getZ(i) + (w.z * dt) / 1000); } p.needsUpdate = true; this.dust.material.opacity = clamp((4 - this.dustAge) / 2.5); } else this.dust.material.opacity = 0;
    const c = this.close; this.cam.position.set(sin(t / 6400) * (0.35 + b * 0.55), 3.3 + sin(t / 5100) * 0.08, 13.4 - c * 2.3 - b * 0.3); this.cam.lookAt(0, 2.72 + c * 0.45, 0);
    if (this.quiet) { this.r.render(this.scene, this.cam); return; }
    this.fx.render(dt / 1000);
    // Drop resolution before frame rate: reading a pulse needs a steady camera.
    this.slow = this.slow * 0.96 + (dt > 27 ? 0.04 : 0); if (this.slow > 0.6 && this.ratio > 0.7) { this.ratio *= 0.8; this.slow = 0; this.size(); }
  }
}
