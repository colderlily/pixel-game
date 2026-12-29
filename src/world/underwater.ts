import * as THREE from "three";

// What you see when you dive: a sandy sea floor with seaweed, coral, rocks, shells,
// schools of fish and sunbeams, under a shimmering water surface. Built around you each dive.

const FLOOR_Y = -3.05;
const RADIUS = 34;

export type CatchKind = "chest" | "coins" | "shell" | "fish" | "junk" | "boot";

/** Something lying on the sea floor (or swimming) that you can catch with your net. */
export interface Catchable {
  kind: CatchKind;
  mesh: THREE.Group;
  /** Where it is in the world. */
  x: number;
  z: number;
  phase: number;
}

interface Fish {
  mesh: THREE.Group;
  cx: number;
  cz: number;
  r: number;
  y: number;
  speed: number;
  phase: number;
}

function mat(color: number, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
}

export class Underwater {
  readonly group = new THREE.Group();
  private fish: Fish[] = [];
  private weeds: THREE.Object3D[] = [];
  private rays: THREE.Mesh[] = [];
  private surface: THREE.Mesh;
  private built = false;
  /** Things to catch with the net (Y). */
  items: Catchable[] = [];
  private originX = 0;
  private originZ = 0;

  constructor(scene: THREE.Scene) {
    this.group.visible = false;
    scene.add(this.group);
    // The underside of the water, glowing with daylight from above.
    this.surface = new THREE.Mesh(
      new THREE.CircleGeometry(RADIUS + 20, 48),
      new THREE.MeshBasicMaterial({ color: 0x7fd0ee, transparent: true, opacity: 0.9, side: THREE.DoubleSide, fog: false, depthWrite: false }),
    );
    this.surface.rotation.x = Math.PI / 2;
    this.surface.position.y = -0.05;
  }

  /** Make a fresh patch of sea floor around (x, z). */
  build(x: number, z: number) {
    this.clear();
    const g = this.group;
    g.position.set(x, 0, z);
    this.originX = x;
    this.originZ = z;
    g.add(this.surface);
    const rnd = Math.random;
    // Sand, with little dunes of a darker color.
    const floor = new THREE.Mesh(new THREE.CircleGeometry(RADIUS + 20, 48), mat(0xd8c08a, { roughness: 1 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = FLOOR_Y;
    floor.receiveShadow = true;
    g.add(floor);
    for (let i = 0; i < 40; i++) {
      const dune = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), mat(rnd() < 0.5 ? 0xc8ae78 : 0xe2cc98, { roughness: 1 }));
      const a = rnd() * Math.PI * 2;
      const d = 3 + rnd() * RADIUS;
      dune.position.set(Math.cos(a) * d, FLOOR_Y - 0.15, Math.sin(a) * d);
      dune.scale.set(1.5 + rnd() * 3, 0.3, 1.5 + rnd() * 3);
      g.add(dune);
    }
    const spot = (min = 2.5) => {
      const a = rnd() * Math.PI * 2;
      const d = min + Math.sqrt(rnd()) * RADIUS;
      return [Math.cos(a) * d, Math.sin(a) * d] as const;
    };
    // Swaying seaweed.
    const weedColors = [0x2f8a4a, 0x4aa85a, 0x6ac06a, 0x3a7a3a];
    for (let i = 0; i < 70; i++) {
      const [wx, wz] = spot();
      const weed = new THREE.Group();
      weed.position.set(wx, FLOOR_Y, wz);
      const blades = 2 + Math.floor(rnd() * 3);
      for (let b = 0; b < blades; b++) {
        const h = 0.8 + rnd() * 1.8;
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.09, h, 5), mat(weedColors[Math.floor(rnd() * weedColors.length)]));
        blade.position.set((rnd() - 0.5) * 0.4, h / 2, (rnd() - 0.5) * 0.4);
        weed.add(blade);
      }
      weed.userData.phase = rnd() * Math.PI * 2;
      g.add(weed);
      this.weeds.push(weed);
    }
    // Bright coral: branches, brains and fans.
    const coralColors = [0xff6a8a, 0xff9a4a, 0xb05aff, 0xffd24a, 0x4ad8d0, 0xff4a5a];
    for (let i = 0; i < 34; i++) {
      const [cx, cz] = spot(3);
      const color = coralColors[Math.floor(rnd() * coralColors.length)];
      const kind = rnd();
      const coral = new THREE.Group();
      coral.position.set(cx, FLOOR_Y, cz);
      if (kind < 0.4) {
        for (let b = 0; b < 5; b++) {
          const h = 0.4 + rnd() * 0.7;
          const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, h, 6), mat(color, { emissive: color, emissiveIntensity: 0.15 }));
          branch.position.set((rnd() - 0.5) * 0.4, h / 2, (rnd() - 0.5) * 0.4);
          branch.rotation.set((rnd() - 0.5) * 0.8, 0, (rnd() - 0.5) * 0.8);
          coral.add(branch);
        }
      } else if (kind < 0.7) {
        const brain = new THREE.Mesh(new THREE.SphereGeometry(0.35 + rnd() * 0.3, 12, 8), mat(color, { roughness: 0.95 }));
        brain.scale.y = 0.7;
        coral.add(brain);
      } else {
        const fan = new THREE.Mesh(new THREE.CircleGeometry(0.5 + rnd() * 0.3, 12, 0, Math.PI), mat(color, { side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.1 }));
        fan.rotation.y = rnd() * Math.PI;
        coral.add(fan);
      }
      g.add(coral);
    }
    // Rocks, shells and starfish.
    for (let i = 0; i < 26; i++) {
      const [rx, rz] = spot(3);
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3 + rnd() * 0.8, 0), mat(rnd() < 0.5 ? 0x6a7078 : 0x5a6268, { flatShading: true }));
      rock.position.set(rx, FLOOR_Y + 0.1, rz);
      rock.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      rock.scale.y = 0.6;
      g.add(rock);
    }
    for (let i = 0; i < 30; i++) {
      const [sx, sz] = spot();
      const star = rnd() < 0.5;
      const m = star
        ? new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 5), mat(rnd() < 0.5 ? 0xff7a4a : 0xffb04a))
        : new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mat(0xf4e8d8, { roughness: 0.4 }));
      m.position.set(sx, FLOOR_Y + 0.03, sz);
      if (!star) m.scale.set(1, 0.5, 1.3);
      g.add(m);
    }
    // A sunken ship's wreck, sometimes.
    if (rnd() < 0.5) {
      const [hx, hz] = spot(9);
      const hull = new THREE.Group();
      hull.position.set(hx, FLOOR_Y, hz);
      hull.rotation.set(0.15, rnd() * Math.PI, 0.25);
      const wood = mat(0x5a3a22);
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 6), wood);
      body.position.y = 0.4;
      hull.add(body);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 4, 6), wood);
      mast.position.set(0, 2.6, -0.5);
      mast.rotation.z = 0.5;
      hull.add(mast);
      g.add(hull);
    }
    // Sunbeams coming down through the water.
    for (let i = 0; i < 9; i++) {
      const [bx, bz] = spot(1);
      const ray = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 1.4, 3.2, 10, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xcff4ff, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide }),
      );
      ray.position.set(bx, -1.6, bz);
      ray.rotation.z = 0.15;
      ray.userData.phase = rnd() * 6;
      g.add(ray);
      this.rays.push(ray);
    }
    // Schools of little fish swimming in circles.
    const fishColors = [0xffd23a, 0x3a9aff, 0xff8a2a, 0xff5a9a, 0x5ad89a, 0xffffff];
    for (let s = 0; s < 8; s++) {
      const [fx, fz] = spot(2);
      const color = fishColors[Math.floor(rnd() * fishColors.length)];
      const r = 1.5 + rnd() * 3;
      const y = FLOOR_Y + 0.6 + rnd() * 1.8;
      const speed = (0.4 + rnd() * 0.5) * (rnd() < 0.5 ? -1 : 1);
      const count = 3 + Math.floor(rnd() * 5);
      for (let i = 0; i < count; i++) {
        const fish = new THREE.Group();
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mat(color, { roughness: 0.4 }));
        body.scale.set(0.55, 0.8, 1.4);
        fish.add(body);
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.14, 5), mat(color));
        tail.rotation.x = -Math.PI / 2;
        tail.position.z = -0.17;
        tail.scale.x = 0.3;
        fish.add(tail);
        g.add(fish);
        this.fish.push({ mesh: fish, cx: fx, cz: fz, r: r + (rnd() - 0.5) * 0.6, y: y + (rnd() - 0.5) * 0.4, speed, phase: (i / count) * 1.2 + rnd() * 0.2 });
      }
    }
    // Things to catch with your net: each has a little glow so you can spot it.
    const pick = (): CatchKind => {
      const r = rnd();
      return r < 0.05 ? "chest" : r < 0.15 ? "coins" : r < 0.45 ? "shell" : r < 0.72 ? "fish" : r < 0.9 ? "junk" : "boot";
    };
    for (let i = 0; i < 14; i++) {
      const [ix, iz] = spot(2.5);
      const kind = pick();
      const mesh = buildCatch(kind);
      mesh.position.set(ix, FLOOR_Y + (kind === "fish" ? 0.55 : 0.12), iz);
      g.add(mesh);
      this.items.push({ kind, mesh, x: x + ix, z: z + iz, phase: rnd() * 6 });
    }
    this.built = true;
  }

  /** The closest thing to catch within reach of (x, z), if there is one. */
  nearest(x: number, z: number, reach: number): Catchable | undefined {
    let best: Catchable | undefined;
    let bestD = reach;
    for (const it of this.items) {
      const d = Math.hypot(it.x - x, it.z - z);
      if (d < bestD) {
        bestD = d;
        best = it;
      }
    }
    return best;
  }

  /** Caught! Take it out of the water. */
  take(it: Catchable) {
    this.items = this.items.filter((o) => o !== it);
    this.group.remove(it.mesh);
  }

  update(t: number) {
    for (const it of this.items) {
      // A gentle bob and spin; fish swim in a little circle.
      if (it.kind === "fish") {
        const a = t * 0.6 + it.phase;
        it.mesh.position.x = it.x - this.originX + Math.cos(a) * 0.6;
        it.mesh.position.z = it.z - this.originZ + Math.sin(a) * 0.6;
        it.mesh.rotation.y = -a;
      } else it.mesh.rotation.y = t * 0.6 + it.phase;
      const glow = it.mesh.getObjectByName("glow") as THREE.Mesh | undefined;
      if (glow) (glow.material as THREE.MeshBasicMaterial).opacity = 0.25 + Math.sin(t * 3 + it.phase) * 0.15;
    }
    if (!this.built || !this.group.visible) return;
    for (const w of this.weeds) w.rotation.z = Math.sin(t * 1.3 + w.userData.phase) * 0.18;
    for (const f of this.fish) {
      const a = f.phase + t * f.speed;
      f.mesh.position.set(f.cx + Math.cos(a) * f.r, f.y + Math.sin(t * 2 + f.phase) * 0.08, f.cz + Math.sin(a) * f.r);
      f.mesh.rotation.y = -a + (f.speed > 0 ? Math.PI : 0);
      f.mesh.children[1].rotation.y = Math.sin(t * 14 + f.phase * 5) * 0.5;
    }
    for (const r of this.rays) (r.material as THREE.MeshBasicMaterial).opacity = 0.07 + Math.sin(t * 0.8 + r.userData.phase) * 0.04;
    (this.surface.material as THREE.MeshBasicMaterial).color.setHSL(0.54, 0.7, 0.68 + Math.sin(t * 1.5) * 0.03);
  }

  /** Throw away the old patch of sea floor. */
  clear() {
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh && o !== this.surface) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
    this.group.clear();
    this.fish = [];
    this.items = [];
    this.weeds = [];
    this.rays = [];
    this.built = false;
  }
}

function buildCatch(kind: CatchKind): THREE.Group {
  const g = new THREE.Group();
  if (kind === "chest") {
    const wood = mat(0x7a4a26);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.45, 0.55), wood);
    box.position.y = 0.22;
    g.add(box);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.18, 0.59), mat(0xd6a832, { metalness: 0.5 }));
    lid.position.y = 0.52;
    g.add(lid);
  } else if (kind === "coins") {
    for (let i = 0; i < 5; i++) {
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 12), mat(0xffd23a, { metalness: 0.7, roughness: 0.3, emissive: 0x806010, emissiveIntensity: 0.4 }));
      coin.position.set((Math.random() - 0.5) * 0.4, 0.03 + i * 0.045, (Math.random() - 0.5) * 0.4);
      g.add(coin);
    }
  } else if (kind === "shell") {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xffd8e0, { roughness: 0.4 }));
    shell.scale.set(1, 0.6, 1.2);
    g.add(shell);
  } else if (kind === "fish") {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mat(0x5ab0ff, { roughness: 0.4 }));
    body.scale.set(0.55, 0.8, 1.5);
    g.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.2, 5), mat(0x5ab0ff));
    tail.rotation.x = -Math.PI / 2;
    tail.position.z = -0.26;
    tail.scale.x = 0.3;
    g.add(tail);
  } else if (kind === "junk") {
    const anchor = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 6, 12, Math.PI), mat(0x5a5e66, { metalness: 0.6 }));
    anchor.rotation.x = Math.PI;
    anchor.position.y = 0.25;
    g.add(anchor);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 6), mat(0x5a5e66, { metalness: 0.6 }));
    shaft.position.y = 0.3;
    g.add(shaft);
  } else {
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.35, 0.22), mat(0x5a3a22));
    boot.position.y = 0.17;
    g.add(boot);
    const toe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.2), mat(0x5a3a22));
    toe.position.set(0, 0.07, 0.18);
    g.add(toe);
  }
  // A soft glow ring so you can find it.
  const glow = new THREE.Mesh(
    new THREE.RingGeometry(0.35, 0.55, 20),
    new THREE.MeshBasicMaterial({ color: kind === "chest" || kind === "coins" ? 0xffe08a : 0xcff4ff, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  glow.name = "glow";
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.02;
  g.add(glow);
  return g;
}
