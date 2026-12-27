// A wrapped present with a satin bow.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { wrapping } from './textures.js';

const { sin, PI } = Math;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const phys = (o) => new THREE.MeshPhysicalMaterial(o);
const add = (parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale = 1) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot);
  if (Array.isArray(scale)) m.scale.set(...scale); else m.scale.setScalar(scale);
  m.castShadow = m.receiveShadow = true; parent.add(m); return m;
};

export function giftBox([a, b, kind, r]) {
  const g = new THREE.Group();
  const paper = phys({ map: wrapping(a, b, kind), roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.25 });
  const ribbon = phys({ color: r, roughness: 0.24, clearcoat: 0.5, side: THREE.DoubleSide });
  add(g, new RoundedBoxGeometry(1.9, 1.3, 1.6, 4, 0.035), paper, [0, 0.65, 0]);
  add(g, new RoundedBoxGeometry(2.04, 0.4, 1.74, 4, 0.04), paper, [0, 1.42, 0]);
  add(g, new RoundedBoxGeometry(0.32, 1.67, 1.78, 3, 0.02), ribbon, [0, 0.82, 0]); add(g, new RoundedBoxGeometry(2.08, 1.67, 0.32, 3, 0.02), ribbon, [0, 0.82, 0]);
  const strip = (pts, w) => { // a flat satin strip swept along a curve
    const c = new THREE.CatmullRomCurve3(pts); const n = 40; const geo = new THREE.PlaneGeometry(1, 1, n, 4); const p = geo.attributes.position; let i = 0;
    for (let y = 0; y <= 4; y++) for (let x = 0; x <= n; x++) { const q = c.getPoint(x / n); const k = (y / 4 - 0.5) * w * (0.35 + 0.65 * sin((x / n) * PI)); p.setXYZ(i++, q.x, q.y + sin((y / 4) * PI) * 0.02, q.z + k); }
    geo.computeVertexNormals(); return geo;
  };
  for (const s of [-1, 1]) {
    add(g, strip([V(0, 1.68, 0), V(s * 0.36, 2.12, 0.04), V(s * 0.82, 2.16, 0.08), V(s * 0.78, 1.8, 0.08), V(s * 0.3, 1.68, 0.03), V(0, 1.68, 0)], 0.42), ribbon);
    add(g, strip([V(0, 1.68, 0.05), V(s * 0.3, 1.73, 0.4), V(s * 0.52, 1.66, 0.72), V(s * 0.72, 1.38, 0.96), V(s * 0.74, 1.08, 0.99)], 0.36), ribbon);
  }
  add(g, new THREE.SphereGeometry(0.17, 24, 18), ribbon, [0, 1.76, 0.02], [0, 0, 0], [1.15, 0.85, 1.1]);
  g.rotation.y = -0.32;
  return g;
}
