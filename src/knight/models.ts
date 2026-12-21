// Knight Quest models shared by the trailer and Knight Hero: the knight, the Shadow King and skeletons.

import * as THREE from "three";
import { glow, toon } from "../sprout/look";

export function put(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

export interface Rig { root: THREE.Group; body: THREE.Group; armR: THREE.Group; armL: THREE.Group; legs: THREE.Group[]; cape: THREE.Mesh; eyes: THREE.Mesh[]; swoosh: THREE.Mesh }
export function buildKnight(dark: boolean): Rig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const steel = new THREE.MeshStandardMaterial({ color: dark ? 0x2a2438 : 0xc8d0dc, metalness: 0.8, roughness: 0.3 });
  const trim = new THREE.MeshStandardMaterial({ color: dark ? 0x8a1a2a : 0xe8b830, metalness: 0.7, roughness: 0.35 });
  const cloth = toon(dark ? 0x3a0a1a : 0x2a5ad8);
  put(new THREE.BoxGeometry(0.72, 0.85, 0.42), steel, 0, 1.32, 0, body);
  put(new THREE.BoxGeometry(0.4, 0.4, 0.05), cloth, 0, 1.35, 0.22, body);
  put(new THREE.BoxGeometry(0.76, 0.12, 0.46), trim, 0, 0.92, 0, body);
  put(new THREE.BoxGeometry(0.5, 0.5, 0.5), steel, 0, 1.98, 0, body);
  put(new THREE.BoxGeometry(0.42, 0.06, 0.04), glow(0x111111), 0, 2.0, 0.26, body);
  const eyes: THREE.Mesh[] = [];
  for (const x of [-0.1, 0.1]) eyes.push(put(new THREE.BoxGeometry(0.08, 0.04, 0.02), glow(dark ? 0xff2a2a : 0x8ae8ff), x, 2.0, 0.27, body));
  if (dark) for (const x of [-0.22, 0.22]) put(new THREE.ConeGeometry(0.07, 0.45, 6), trim, x, 2.38, 0, body).rotation.z = -x * 2;
  else {
    put(new THREE.BoxGeometry(0.08, 0.3, 0.45), toon(0xd8283a), 0, 2.36, -0.05, body);
    put(new THREE.BoxGeometry(0.52, 0.06, 0.52), trim, 0, 2.24, 0, body);
  }
  for (const x of [-0.42, 0.42]) put(new THREE.BoxGeometry(0.3, 0.2, 0.46), steel, x, 1.68, 0, body);
  const legs: THREE.Group[] = [];
  for (const x of [-0.18, 0.18]) {
    const leg = new THREE.Group();
    leg.position.set(x, 0.9, 0);
    put(new THREE.BoxGeometry(0.26, 0.88, 0.3), steel, 0, -0.44, 0, leg);
    put(new THREE.BoxGeometry(0.28, 0.14, 0.38), trim, 0, -0.84, 0.04, leg);
    body.add(leg);
    legs.push(leg);
  }
  const arm = (x: number) => {
    const a = new THREE.Group();
    a.position.set(x, 1.62, 0);
    put(new THREE.BoxGeometry(0.2, 0.72, 0.22), steel, 0, -0.36, 0, a);
    put(new THREE.BoxGeometry(0.22, 0.18, 0.24), trim, 0, -0.76, 0, a);
    body.add(a);
    return a;
  };
  const armR = arm(0.48), armL = arm(-0.48);
  armR.rotation.order = "YXZ";
  // The sword sticks out of the right hand along the arm, so raising the arm raises the sword.
  const blade = new THREE.MeshStandardMaterial({ color: dark ? 0x4a3a5a : 0xeef4ff, metalness: 0.9, roughness: 0.15, emissive: dark ? 0x3a0a1a : 0x1a2a3a });
  put(new THREE.BoxGeometry(0.4, 0.06, 0.08), trim, 0, -0.86, 0, armR);
  put(new THREE.BoxGeometry(0.1, 1.25, 0.04), blade, 0, -1.5, 0, armR);
  put(new THREE.BoxGeometry(0.1, 0.1, 0.1), trim, 0, -0.72, 0, armR);
  // Shield on the left arm.
  put(new THREE.BoxGeometry(0.08, 0.7, 0.55), dark ? steel : toon(0x2a5ad8), -0.14, -0.5, 0.05, armL);
  put(new THREE.BoxGeometry(0.09, 0.3, 0.12), trim, -0.15, -0.5, 0.05, armL);
  put(new THREE.BoxGeometry(0.09, 0.12, 0.3), trim, -0.15, -0.5, 0.05, armL);
  const capeGeo = new THREE.PlaneGeometry(0.75, 1.35, 3, 6).translate(0, -0.67, 0);
  const cape = new THREE.Mesh(capeGeo, toon(dark ? 0x1a0a1a : 0xd8283a, { side: THREE.DoubleSide }));
  cape.position.set(0, 1.72, -0.24);
  body.add(cape);
  // A white swoosh that shows the path of a sideways sword swing.
  const swoosh = new THREE.Mesh(new THREE.RingGeometry(1.1, 2.3, 24, 1, -0.2, Math.PI * 1.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: dark ? 0xc86aff : 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  swoosh.position.set(0, 1.55, 0);
  swoosh.rotation.y = Math.PI;
  body.add(swoosh);
  return { root, body, armR, armL, legs, cape, eyes, swoosh };
}
export function pose(r: Rig, t: number, o: { run?: number; swing?: number; raise?: number; idle?: boolean; spin?: boolean }) {
  const run = o.run ?? 0;
  const ph = t * 12;
  r.legs[0].rotation.x = Math.sin(ph) * 0.8 * run;
  r.legs[1].rotation.x = -Math.sin(ph) * 0.8 * run;
  r.body.position.y = Math.abs(Math.sin(ph)) * 0.08 * run;
  r.armL.rotation.x = -0.6 + Math.sin(ph) * 0.3 * run;
  let ax = -0.5 - Math.sin(ph) * 0.3 * run;
  if (o.raise) ax = THREE.MathUtils.lerp(ax, -Math.PI, o.raise);
  r.armR.rotation.x = ax;
  r.armR.rotation.y = 0;
  r.body.rotation.y = 0;
  const sw = r.swoosh.material as THREE.MeshBasicMaterial;
  sw.opacity = 0;
  if (o.swing !== undefined) {
    // Swing the sword sideways, from the left all the way across to the right.
    r.armR.rotation.x = -1.45;
    r.armR.rotation.y = THREE.MathUtils.lerp(-1.5, 1.2, o.swing);
    r.body.rotation.y = THREE.MathUtils.lerp(0.5, -0.5, o.swing);
    sw.opacity = Math.sin(o.swing * Math.PI) * 0.75;
  }
  if (o.spin) {
    r.armR.rotation.x = -1.45;
    r.armR.rotation.y = 1.3;
    sw.opacity = 0.6;
  }
  r.cape.rotation.x = 0.15 + run * 0.6 + Math.sin(t * 5) * 0.08;
  r.body.rotation.x = run * 0.15;
}

export function buildSkeleton(): THREE.Group {
  const g = new THREE.Group();
  const bone = toon(0xeee8d8);
  put(new THREE.BoxGeometry(0.42, 0.42, 0.4), bone, 0, 1.85, 0, g);
  for (const x of [-0.1, 0.1]) put(new THREE.BoxGeometry(0.1, 0.1, 0.05), glow(0x5aff8a), x, 1.88, 0.2, g);
  put(new THREE.BoxGeometry(0.08, 0.8, 0.08), bone, 0, 1.25, 0, g);
  for (let i = 0; i < 4; i++) put(new THREE.BoxGeometry(0.5 - i * 0.05, 0.05, 0.25), bone, 0, 1.5 - i * 0.14, 0, g);
  put(new THREE.BoxGeometry(0.4, 0.1, 0.15), bone, 0, 0.85, 0, g);
  for (const x of [-0.14, 0.14]) put(new THREE.BoxGeometry(0.07, 0.85, 0.07), bone, x, 0.42, 0, g);
  for (const x of [-0.32, 0.32]) put(new THREE.BoxGeometry(0.07, 0.7, 0.07), bone, x, 1.25, 0.1, g).rotation.x = -0.6;
  put(new THREE.BoxGeometry(0.06, 0.9, 0.03), toon(0x7a7a80), 0.34, 1.3, 0.55, g).rotation.x = -1.2;
  return g;
}

