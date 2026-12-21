// Treasure Balloons: colorful balloons float around the island near you. Pop them with your sword for coins!
// A rare golden one is worth a lot more.

import * as THREE from "three";

export interface Balloon { root: THREE.Group; x: number; z: number; y: number; golden: boolean; bob: number; popped: boolean }

const COLORS = [0xff4a5a, 0x4a8aff, 0x5ad85a, 0xffc83a, 0xc86aff, 0xff8ac8, 0x3ad8d8];
const BALLOON_GEO = new THREE.SphereGeometry(0.42, 16, 12);
const KNOT_GEO = new THREE.ConeGeometry(0.08, 0.14, 6);
const STRING_GEO = new THREE.CylinderGeometry(0.012, 0.012, 0.9, 4);
const STRING_MAT = new THREE.MeshBasicMaterial({ color: 0xffffff });
const SHINE_GEO = new THREE.SphereGeometry(0.1, 8, 6);
const SHINE_MAT = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 });
const mats = new Map<number, THREE.Material>();
const matFor = (c: number, golden: boolean) => {
  const key = golden ? -1 : c;
  let m = mats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: golden ? 0xffd23a : c, roughness: golden ? 0.25 : 0.35, metalness: golden ? 0.7 : 0.05, emissive: golden ? 0x6a4a00 : 0x000000 });
    mats.set(key, m);
  }
  return m;
};

export function makeBalloon(x: number, z: number, y: number, golden: boolean): Balloon {
  const root = new THREE.Group();
  const color = COLORS[Math.floor(Math.random() * COLORS.length)];
  const ball = new THREE.Mesh(BALLOON_GEO, matFor(color, golden));
  ball.scale.set(1, 1.18, 1);
  ball.position.y = 0.9;
  ball.castShadow = true;
  root.add(ball);
  const knot = new THREE.Mesh(KNOT_GEO, matFor(color, golden));
  knot.position.y = 0.42;
  knot.rotation.x = Math.PI;
  root.add(knot);
  const shine = new THREE.Mesh(SHINE_GEO, SHINE_MAT);
  shine.position.set(-0.15, 1.1, 0.3);
  root.add(shine);
  const string = new THREE.Mesh(STRING_GEO, STRING_MAT);
  string.position.y = -0.05;
  root.add(string);
  if (golden) root.scale.setScalar(1.25);
  root.position.set(x, y, z);
  return { root, x, z, y, golden, bob: Math.random() * 6, popped: false };
}

/** Little bits that fly out when a balloon pops. */
export function popBits(at: THREE.Vector3, golden: boolean): { mesh: THREE.Mesh; vel: THREE.Vector3; life: number }[] {
  const out: { mesh: THREE.Mesh; vel: THREE.Vector3; life: number }[] = [];
  const geo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
  for (let i = 0; i < (golden ? 22 : 12); i++) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: golden ? 0xffe060 : COLORS[i % COLORS.length], transparent: true }));
    m.position.copy(at);
    const a = Math.random() * Math.PI * 2;
    out.push({ mesh: m, vel: new THREE.Vector3(Math.cos(a) * (2 + Math.random() * 3), 2 + Math.random() * 4, Math.sin(a) * (2 + Math.random() * 3)), life: 0.7 + Math.random() * 0.4 });
  }
  return out;
}
