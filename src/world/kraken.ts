import * as THREE from "three";

// The Kraken: a giant sea monster that rises out of the open sea at night.
// Its head pokes out of the water, tentacles sway around it, and one comes crashing down
// wherever a red ring appears. Fire your boat's cannon (Space) to fight it.

function mat(color: number, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });
}

export interface Slam {
  x: number;
  z: number;
  /** When the tentacle hits the water. */
  at: number;
  ring: THREE.Mesh;
  arm: THREE.Group;
  hit: boolean;
}

export class Kraken {
  readonly root = new THREE.Group();
  private head = new THREE.Group();
  private arms: THREE.Group[] = [];
  private skin: THREE.MeshStandardMaterial;
  hp: number;
  readonly maxHp: number;
  x: number;
  z: number;
  /** 0 = still under the sea, 1 = fully risen. */
  rise = 0;
  sinking = false;
  slams: Slam[] = [];
  private flashUntil = 0;

  constructor(scene: THREE.Scene, x: number, z: number, hp: number) {
    this.x = x;
    this.z = z;
    this.hp = hp;
    this.maxHp = hp;
    this.skin = mat(0x7a3a8a, { emissive: 0x2a0a3a, emissiveIntensity: 0.4 });
    const belly = mat(0xc87aa8);
    // The big head and its glowing eyes.
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.2, 24, 18), this.skin);
    dome.scale.set(1, 1.35, 1);
    dome.position.y = 1.6;
    this.head.add(dome);
    const brow = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.35, 8, 24, Math.PI), this.skin);
    brow.position.set(0, 2.2, 1.9);
    this.head.add(brow);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 12), mat(0xfff2a0, { emissive: 0xffc020, emissiveIntensity: 1.4 }));
      eye.position.set(s * 1.25, 1.9, 2.65);
      this.head.add(eye);
      const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.85, 0.2), mat(0x100808));
      pupil.position.set(s * 1.25, 1.9, 3.3);
      this.head.add(pupil);
    }
    for (let i = 0; i < 10; i++) {
      const spot = new THREE.Mesh(new THREE.SphereGeometry(0.3 + Math.random() * 0.3, 8, 6), belly);
      const a = Math.random() * Math.PI * 2;
      spot.position.set(Math.cos(a) * 2.6, 1.6 + Math.random() * 2.8, Math.sin(a) * 2.6);
      this.head.add(spot);
    }
    this.root.add(this.head);
    // Swaying tentacles in a ring around it.
    for (let i = 0; i < 6; i++) {
      const arm = this.buildArm(1);
      const a = (i / 6) * Math.PI * 2 + 0.3;
      arm.position.set(Math.cos(a) * 4.2, -0.5, Math.sin(a) * 4.2);
      arm.userData.angle = a;
      this.root.add(arm);
      this.arms.push(arm);
    }
    this.root.position.set(x, -9, z);
    scene.add(this.root);
  }

  /** A curling tentacle: a chain of shrinking segments with suckers. */
  buildArm(scale: number): THREE.Group {
    const arm = new THREE.Group();
    let parent: THREE.Object3D = arm;
    const segs = 7;
    for (let s = 0; s < segs; s++) {
      const r = (0.75 - s * 0.085) * scale;
      const seg = new THREE.Group();
      seg.position.y = s === 0 ? 0 : 1.1 * scale;
      const piece = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, 1.15 * scale, 12), this.skin);
      piece.position.y = 0.55 * scale;
      seg.add(piece);
      const sucker = new THREE.Mesh(new THREE.SphereGeometry(r * 0.35, 8, 6), mat(0xf0b8d0));
      sucker.position.set(0, 0.55 * scale, r * 0.85);
      seg.add(sucker);
      parent.add(seg);
      parent = seg;
    }
    return arm;
  }

  /** A tentacle that will come crashing down on (x, z) after a warning. */
  startSlam(scene: THREE.Scene, x: number, z: number, now: number, warnMs: number) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 2.0, 32),
      new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.05, z);
    scene.add(ring);
    const arm = this.buildArm(1.25);
    arm.position.set(x, -9, z);
    scene.add(arm);
    this.slams.push({ x, z, at: now + warnMs, ring, arm, hit: false });
  }

  hitFlash(now: number) {
    this.flashUntil = now + 140;
  }

  /** Move everything along; returns the slams that crash down this frame. */
  update(now: number, scene: THREE.Scene): Slam[] {
    const t = now / 1000;
    const target = this.sinking ? 0 : 1;
    this.rise += (target - this.rise) * 0.02;
    this.root.position.set(this.x, -9 + this.rise * 8.2 + Math.sin(t * 0.9) * 0.35, this.z);
    this.head.rotation.z = Math.sin(t * 0.6) * 0.06;
    this.skin.emissive.setHex(now < this.flashUntil ? 0xff4040 : 0x2a0a3a);
    this.skin.emissiveIntensity = now < this.flashUntil ? 1.2 : 0.4;
    // The tentacles curl and wave.
    for (const [i, arm] of this.arms.entries()) {
      const a = arm.userData.angle as number;
      let seg: THREE.Object3D | undefined = arm.children[0];
      let k = 0;
      while (seg) {
        seg.rotation.set(Math.sin(t * 1.4 + i + k * 0.6) * 0.25, 0, (0.18 + Math.sin(t * 1.1 + i * 2 + k) * 0.12));
        seg = seg.children.find((c) => c instanceof THREE.Group);
        k++;
      }
      arm.rotation.y = -a + Math.PI / 2;
    }
    // Slams: the ring pulses, then the tentacle shoots up and crashes down.
    const landed: Slam[] = [];
    this.slams = this.slams.filter((s) => {
      const left = s.at - now;
      (s.ring.material as THREE.MeshBasicMaterial).opacity = 0.45 + Math.sin(now / 70) * 0.3;
      if (left > 400) {
        s.arm.position.y = -9;
      } else if (left > 0) {
        // Rising up out of the water right before the hit.
        const k = 1 - left / 400;
        s.arm.position.y = -9 + k * 9;
        s.arm.rotation.x = k * 0.6;
      } else {
        if (!s.hit) {
          s.hit = true;
          landed.push(s);
          scene.remove(s.ring);
        }
        const k = Math.min(1, -left / 300);
        s.arm.rotation.x = 0.6 + k * 1.0;
        if (-left > 900) {
          scene.remove(s.arm);
          return false;
        }
      }
      return true;
    });
    return landed;
  }

  remove(scene: THREE.Scene) {
    scene.remove(this.root);
    for (const s of this.slams) {
      scene.remove(s.ring);
      scene.remove(s.arm);
    }
    this.slams = [];
  }
}
