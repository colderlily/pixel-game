import * as THREE from "three";

// Little moments that make the world feel alive:
// a rainbow after the rain, shooting stars at night, and dolphins jumping beside your boat.

const RAINBOW_COLORS = [0xff4a4a, 0xff9a3a, 0xffe04a, 0x5ad85a, 0x4aa8ff, 0x6a5aff, 0xb05aff];

function glowMat(color: number, opacity: number) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
}

interface Dolphin {
  root: THREE.Group;
  start: THREE.Vector3;
  dir: THREE.Vector3;
  born: number;
}

export class SkyShow {
  private scene: THREE.Scene;
  private rainbow: THREE.Group;
  private rainbowMats: THREE.MeshBasicMaterial[] = [];
  private rainbowUntil = 0;
  private rainbowFade = 0;
  private wasRaining = false;
  private star?: { mesh: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; born: number };
  private nextStarAt = 180_000;
  private dolphins: Dolphin[] = [];
  private nextDolphinAt = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.rainbow = new THREE.Group();
    RAINBOW_COLORS.forEach((c, i) => {
      const m = glowMat(c, 0);
      this.rainbowMats.push(m);
      const band = new THREE.Mesh(new THREE.TorusGeometry(48 - i * 1.3, 0.75, 6, 64, Math.PI), m);
      this.rainbow.add(band);
    });
    this.rainbow.visible = false;
    this.rainbow.renderOrder = -1;
    scene.add(this.rainbow);
  }

  /**
   * Runs every frame out in the world. Returns "star" on the frame a shooting star appears
   * (so the game can tell you to make a wish), and "rainbow" when a rainbow comes out.
   */
  update(now: number, px: number, pz: number, night: number, rain: number, sailing: boolean, boatSpeed: number, facing: { x: number; z: number }, isOpenSea: (x: number, z: number) => boolean = () => true): "star" | "rainbow" | undefined {
    let event: "star" | "rainbow" | undefined;

    // --- Rainbow: when a daytime shower ends, for about a minute and a half.
    const raining = rain > 0.5;
    if (this.wasRaining && !raining && night < 0.3) {
      this.rainbowUntil = now + 90_000;
      event = "rainbow";
    }
    this.wasRaining = raining;
    const want = now < this.rainbowUntil && night < 0.4 && rain < 0.5 ? 1 : 0;
    this.rainbowFade += (want - this.rainbowFade) * 0.01;
    this.rainbow.visible = this.rainbowFade > 0.01;
    if (this.rainbow.visible) {
      // Far off to the north, standing up out of the sea, always in front of you.
      this.rainbow.position.set(px + 10, -6, pz - 75);
      for (const m of this.rainbowMats) m.opacity = this.rainbowFade * 0.32;
    }

    // --- Shooting stars: every so often on a clear night.
    if (night > 0.7 && rain < 0.3 && !this.star && now >= this.nextStarAt) {
      this.nextStarAt = now + 300_000 + Math.random() * 300_000;
      const side = Math.random() < 0.5 ? -1 : 1;
      const from = new THREE.Vector3(px - side * (20 + Math.random() * 20), 38 + Math.random() * 12, pz - 50 - Math.random() * 20);
      const to = from.clone().add(new THREE.Vector3(side * (30 + Math.random() * 15), -14 - Math.random() * 6, 6));
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.32, 9, 6), glowMat(0xfff6d0, 0.95));
      this.scene.add(mesh);
      this.star = { mesh, from, to, born: now };
      event = "star";
    }
    if (this.star) {
      const t = (now - this.star.born) / 1100;
      if (t >= 1) {
        this.scene.remove(this.star.mesh);
        this.star.mesh.geometry.dispose();
        this.star = undefined;
      } else {
        const { mesh, from, to } = this.star;
        mesh.position.lerpVectors(from, to, t);
        // Point the streak along the way it's flying (bright head in front).
        const dir = to.clone().sub(from).normalize();
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
        (mesh.material as THREE.MeshBasicMaterial).opacity = Math.sin(t * Math.PI) * 0.95;
      }
    }

    // --- Dolphins: jumping beside the boat when you're sailing along quickly.
    if (sailing && boatSpeed > 0.55 && now >= this.nextDolphinAt) {
      this.nextDolphinAt = now + 7000 + Math.random() * 9000;
      const side = Math.random() < 0.5 ? -1 : 1;
      const count = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) {
        const dir = new THREE.Vector3(facing.x, 0, facing.z).normalize();
        const across = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(side * (3.5 + i * 0.9));
        const start = new THREE.Vector3(px, -0.4, pz).add(across).addScaledVector(dir, 2 + i * 1.4);
        // Dolphins only jump in open sea: their whole leap has to be over water, never land.
        const end = start.clone().addScaledVector(dir, 9);
        const mid = start.clone().lerp(end, 0.5);
        if (![start, mid, end].every((v) => isOpenSea(v.x, v.z))) continue;
        const root = buildDolphin();
        this.scene.add(root);
        this.dolphins.push({ root, start, dir, born: now + i * 260 });
      }
    }
    this.dolphins = this.dolphins.filter((d) => {
      const t = (now - d.born) / 1300;
      if (t < 0) {
        d.root.visible = false;
        return true;
      }
      if (t >= 1) {
        this.scene.remove(d.root);
        return false;
      }
      d.root.visible = true;
      // A leap: up out of the water, over, and back in, moving forward with the boat.
      const p = d.start.clone().addScaledVector(d.dir, t * 9);
      p.y = -0.6 + Math.sin(t * Math.PI) * 1.9;
      d.root.position.copy(p);
      d.root.rotation.set(0, Math.atan2(d.dir.x, d.dir.z), 0);
      d.root.rotateX(-Math.cos(t * Math.PI) * 0.9);
      return true;
    });
    return event;
  }

  /** Away from the open world (a house, a dungeon): hide everything. */
  hide() {
    this.rainbow.visible = false;
    for (const d of this.dolphins) this.scene.remove(d.root);
    this.dolphins = [];
  }
}

function buildDolphin(): THREE.Group {
  const root = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0x6a8aa8, roughness: 0.35, metalness: 0.15 });
  const belly = new THREE.MeshStandardMaterial({ color: 0xdfe8ee, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 10), skin);
  body.scale.set(0.75, 0.7, 2.1);
  root.add(body);
  const under = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 8), belly);
  under.scale.set(0.65, 0.5, 1.8);
  under.position.y = -0.1;
  root.add(under);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.4, 8), skin);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.05, 0.98);
  root.add(nose);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.45, 6), skin);
  fin.position.set(0, 0.38, -0.1);
  fin.rotation.x = -0.5;
  fin.scale.z = 0.35;
  root.add(fin);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.5, 6), skin);
  tail.rotation.x = -Math.PI / 2;
  tail.position.set(0, 0, -0.95);
  tail.scale.set(1.6, 1, 0.25);
  root.add(tail);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), new THREE.MeshBasicMaterial({ color: 0x101418 }));
    eye.position.set(s * 0.22, 0.05, 0.62);
    root.add(eye);
  }
  root.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
  return root;
}
