import * as THREE from "three";

// A griffin: an eagle's head, wings and front claws, with a lion's body and tail.

export interface GriffinModel {
  root: THREE.Group;
  wingL: THREE.Group;
  wingR: THREE.Group;
  head: THREE.Group;
  legs: THREE.Object3D[];
}

function mat(color: number, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
}

export function buildGriffin(): GriffinModel {
  const root = new THREE.Group();
  const fur = mat(0xc8964a);
  const feathers = mat(0x8a5a2a);
  const white = mat(0xf4eee0);
  const gold = mat(0xf2c230, { metalness: 0.3 });
  // Lion body.
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), fur);
  body.scale.set(0.85, 0.75, 1.7);
  body.position.y = 0.75;
  root.add(body);
  // Feathered chest and neck, and the eagle head with a hooked golden beak.
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), white);
  chest.position.set(0, 0.95, 0.55);
  root.add(chest);
  const head = new THREE.Group();
  head.position.set(0, 1.45, 0.85);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), white);
  skull.scale.set(0.9, 1, 1.1);
  head.add(skull);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 8), gold);
  beak.rotation.x = Math.PI / 2 + 0.4;
  beak.position.set(0, -0.05, 0.36);
  head.add(beak);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mat(0x201010));
    eye.position.set(s * 0.16, 0.06, 0.22);
    head.add(eye);
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.25, 5), white);
    tuft.position.set(s * 0.14, 0.3, -0.08);
    tuft.rotation.set(-0.5, 0, s * -0.3);
    head.add(tuft);
  }
  root.add(head);
  // Big wings: a few long feathers each, fanned out.
  const wing = (side: number) => {
    const w = new THREE.Group();
    w.position.set(side * 0.35, 1.05, 0.1);
    for (let i = 0; i < 5; i++) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(1.5 - i * 0.12, 0.05, 0.28), i % 2 ? feathers : mat(0xa06a32));
      f.position.set(side * (0.75 - i * 0.03), 0, -0.05 - i * 0.18);
      f.rotation.y = side * i * 0.12;
      w.add(f);
    }
    root.add(w);
    return w;
  };
  const wingL = wing(-1);
  const wingR = wing(1);
  // Four legs: eagle claws in front, lion paws behind.
  const legs: THREE.Object3D[] = [];
  for (const [lx, lz, front] of [[-0.25, 0.5, true], [0.25, 0.5, true], [-0.25, -0.55, false], [0.25, -0.55, false]] as const) {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.6, lz);
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.6, 8), front ? gold : fur);
    limb.position.y = -0.3;
    leg.add(limb);
    root.add(leg);
    legs.push(leg);
  }
  // A lion's tail with a tuft on the end.
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.8, 6), fur);
  tail.position.set(0, 0.9, -1.15);
  tail.rotation.x = -0.9;
  root.add(tail);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), feathers);
  tip.position.set(0, 1.22, -1.45);
  root.add(tip);
  root.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
  return { root, wingL, wingR, head, legs };
}
