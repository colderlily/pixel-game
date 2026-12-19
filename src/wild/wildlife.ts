// Animals that make Wildwind feel alive: deer, bunnies and flocks of birds.
// They wander about and run away when you get close. They never hurt you.

import * as THREE from "three";
import { groundY, inked, regionAt, toon, VILLAGE, WATER_Y } from "./world";

type Kind = "deer" | "bunny";

interface Animal {
  kind: Kind;
  root: THREE.Group;
  legs: THREE.Object3D[];
  x: number;
  z: number;
  facing: number;
  target: { x: number; z: number };
  nextThink: number;
  fleeing: number;
  walk: number;
  hop: number;
}

interface Flock {
  group: THREE.Group;
  birds: THREE.Group[];
  cx: number;
  cz: number;
  y: number;
  r: number;
  speed: number;
  t: number;
}

function buildDeer(stag: boolean) {
  const root = new THREE.Group();
  const coat = toon(0xa8703e), light = toon(0xf0e0c8), dark = toon(0x5a3a22);
  const body = inked(new THREE.CapsuleGeometry(0.32, 0.8, 4, 10), coat);
  body.rotation.x = Math.PI / 2;
  body.position.y = 1.05;
  root.add(body);
  const neck = inked(new THREE.CylinderGeometry(0.12, 0.16, 0.6, 8), coat);
  neck.position.set(0, 1.4, 0.55);
  neck.rotation.x = -0.6;
  root.add(neck);
  const head = inked(new THREE.SphereGeometry(0.2, 10, 8), coat);
  head.scale.set(0.9, 0.9, 1.3);
  head.position.set(0, 1.68, 0.78);
  root.add(head);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), dark);
  nose.position.set(0, 1.64, 1.02);
  root.add(nose);
  for (const ex of [-0.13, 0.13]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 5), coat);
    ear.position.set(ex, 1.86, 0.7);
    ear.rotation.z = -ex * 4;
    root.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshBasicMaterial({ color: 0x111111 }));
    eye.position.set(ex * 0.85, 1.72, 0.92);
    root.add(eye);
    if (stag) {
      const antler = inked(new THREE.CylinderGeometry(0.02, 0.03, 0.45, 5), light, 1.15);
      antler.position.set(ex * 0.8, 2.0, 0.68);
      antler.rotation.z = -ex * 3;
      root.add(antler);
      const tine = inked(new THREE.CylinderGeometry(0.015, 0.02, 0.22, 5), light, 1.15);
      tine.position.set(ex * 1.3, 2.12, 0.74);
      tine.rotation.set(0.5, 0, -ex * 6);
      root.add(tine);
    }
  }
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), light);
  tail.position.set(0, 1.15, -0.62);
  root.add(tail);
  const legs: THREE.Object3D[] = [];
  for (const [lx, lz] of [[-0.18, 0.42], [0.18, 0.42], [-0.18, -0.42], [0.18, -0.42]]) {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.95, lz);
    const l = inked(new THREE.CylinderGeometry(0.05, 0.04, 0.95, 6), coat);
    l.position.y = -0.47;
    leg.add(l);
    root.add(leg);
    legs.push(leg);
  }
  return { root, legs };
}

function buildBunny() {
  const root = new THREE.Group();
  const fur = toon(0xd8c8b0), pink = toon(0xf0a8b0);
  const body = inked(new THREE.SphereGeometry(0.22, 10, 8), fur, 1.08);
  body.scale.set(0.9, 0.85, 1.2);
  body.position.y = 0.22;
  root.add(body);
  const head = inked(new THREE.SphereGeometry(0.14, 10, 8), fur, 1.08);
  head.position.set(0, 0.38, 0.2);
  root.add(head);
  for (const ex of [-0.06, 0.06]) {
    const ear = inked(new THREE.CapsuleGeometry(0.035, 0.18, 3, 6), fur, 1.1);
    ear.position.set(ex, 0.6, 0.15);
    ear.rotation.x = -0.3;
    root.add(ear);
    const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.12, 3, 6), pink);
    inner.position.set(ex, 0.6, 0.18);
    inner.rotation.x = -0.3;
    root.add(inner);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), new THREE.MeshBasicMaterial({ color: 0x111111 }));
    eye.position.set(ex * 1.5, 0.41, 0.32);
    root.add(eye);
  }
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), toon(0xffffff));
  tail.position.set(0, 0.25, -0.27);
  root.add(tail);
  return { root, legs: [] as THREE.Object3D[] };
}

function buildBird(color: number) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), toon(color));
  body.scale.set(0.8, 0.7, 1.4);
  g.add(body);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.22), toon(color));
    wing.position.x = side * 0.28;
    wing.name = side < 0 ? "wingL" : "wingR";
    g.add(wing);
  }
  return g;
}

/** Keeps a few animals round the player: new ones appear out of sight, far ones go away. */
export class Wildlife {
  private animals: Animal[] = [];
  private flocks: Flock[] = [];
  private nextSpawn = 0;

  private readonly scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    // Flocks of birds circling over the land.
    const colors = [0x3a3a44, 0xf4f4f4, 0x5a7ab8, 0xc4583a];
    for (let i = 0; i < 10; i++) {
      const group = new THREE.Group();
      const birds: THREE.Group[] = [];
      const n = 5 + (i % 4);
      for (let b = 0; b < n; b++) {
        const bird = buildBird(colors[i % colors.length]);
        bird.position.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 6);
        group.add(bird);
        birds.push(bird);
      }
      const cx = (Math.random() - 0.5) * 800, cz = (Math.random() - 0.5) * 800;
      this.flocks.push({ group, birds, cx, cz, y: Math.max(20, groundY(cx, cz) + 22 + Math.random() * 15), r: 25 + Math.random() * 35, speed: 0.15 + Math.random() * 0.15, t: Math.random() * 10 });
      scene.add(group);
    }
  }

  private spawn(px: number, pz: number) {
    const a = Math.random() * Math.PI * 2;
    const d = 45 + Math.random() * 35;
    const x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d;
    const y = groundY(x, z);
    const reg = regionAt(x, z);
    if (y < WATER_Y + 1.5 || reg === "frost" && y > 30 || Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < 35) return;
    const herd = Math.random() < 0.55 ? "deer" : "bunny";
    const count = herd === "deer" ? 2 + Math.floor(Math.random() * 3) : 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) {
      const m = herd === "deer" ? buildDeer(i === 0 && Math.random() < 0.6) : buildBunny();
      const ax = x + (Math.random() - 0.5) * 6, az = z + (Math.random() - 0.5) * 6;
      m.root.position.set(ax, groundY(ax, az), az);
      this.scene.add(m.root);
      this.animals.push({ kind: herd, root: m.root, legs: m.legs, x: ax, z: az, facing: Math.random() * 6, target: { x: ax, z: az }, nextThink: 0, fleeing: 0, walk: 0, hop: 0 });
    }
  }

  update(dt: number, px: number, pz: number, now: number, hidden: boolean) {
    for (const f of this.flocks) {
      f.group.visible = !hidden;
      f.t += dt * f.speed;
      const x = f.cx + Math.cos(f.t) * f.r, z = f.cz + Math.sin(f.t) * f.r;
      f.group.position.set(x, f.y + Math.sin(f.t * 3) * 2, z);
      f.group.rotation.y = -f.t;
      f.birds.forEach((b, i) => {
        const flap = Math.sin(now * 12 + i) * 0.6;
        (b.getObjectByName("wingL") as THREE.Object3D).rotation.z = flap;
        (b.getObjectByName("wingR") as THREE.Object3D).rotation.z = -flap;
      });
    }
    if (hidden) {
      for (const a of this.animals) a.root.visible = false;
      return;
    }
    if (now > this.nextSpawn && this.animals.length < 22) {
      this.nextSpawn = now + 2.5;
      this.spawn(px, pz);
    }
    for (let i = this.animals.length - 1; i >= 0; i--) {
      const a = this.animals[i];
      a.root.visible = true;
      const dx = a.x - px, dz = a.z - pz, d = Math.hypot(dx, dz);
      if (d > 130) {
        this.scene.remove(a.root);
        this.animals.splice(i, 1);
        continue;
      }
      // Run away from the player!
      if (d < (a.kind === "deer" ? 11 : 7)) {
        a.fleeing = now + 3;
        a.target = { x: a.x + (dx / (d || 1)) * 25, z: a.z + (dz / (d || 1)) * 25 };
      } else if (now > a.nextThink && now > a.fleeing) {
        a.nextThink = now + 3 + Math.random() * 5;
        a.target = Math.random() < 0.4 ? { x: a.x, z: a.z } : { x: a.x + (Math.random() - 0.5) * 16, z: a.z + (Math.random() - 0.5) * 16 };
      }
      const tx = a.target.x - a.x, tz = a.target.z - a.z, td = Math.hypot(tx, tz);
      const running = now < a.fleeing;
      const speed = a.kind === "deer" ? (running ? 8 : 1.4) : running ? 6 : 1.2;
      let moving = false;
      if (td > 0.4) {
        const nx = a.x + (tx / td) * speed * dt, nz = a.z + (tz / td) * speed * dt;
        const ny = groundY(nx, nz);
        if (ny > WATER_Y + 0.8 && Math.abs(ny - groundY(a.x, a.z)) < 0.8) {
          a.x = nx;
          a.z = nz;
          moving = true;
        } else a.target = { x: a.x, z: a.z };
        let want = Math.atan2(tx, tz) - a.facing;
        while (want > Math.PI) want -= Math.PI * 2;
        while (want < -Math.PI) want += Math.PI * 2;
        a.facing += want * Math.min(1, dt * 8);
      }
      const y = groundY(a.x, a.z);
      if (a.kind === "bunny") {
        a.hop = moving ? a.hop + dt * (running ? 14 : 8) : 0;
        a.root.position.set(a.x, y + Math.abs(Math.sin(a.hop)) * (running ? 0.35 : 0.18), a.z);
      } else {
        a.walk += dt * speed * 3;
        a.legs.forEach((l, k) => (l.rotation.x = moving ? Math.sin(a.walk + (k % 2 ? Math.PI : 0) + (k > 1 ? Math.PI / 2 : 0)) * (running ? 0.8 : 0.4) : 0));
        a.root.position.set(a.x, y, a.z);
      }
      a.root.rotation.y = a.facing;
    }
  }
}
