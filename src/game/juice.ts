import * as THREE from "three";

// "Juice": the little things that make a hit feel like a HIT.
// Camera shake, a tiny freeze on big hits, and glowing sparks that fly out.

let glowTex: THREE.Texture | undefined;
function glowTexture(): THREE.Texture {
  if (glowTex) return glowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.3, "rgba(255,255,255,0.85)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 32, 32);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

interface Spark {
  s: THREE.Sprite;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  size: number;
  gravity: number;
}

const MAX_SPARKS = 140;

export class Juice {
  /** 0 to 1: how hard the camera is shaking right now. */
  private trauma = 0;
  private hitStopLeft = 0;
  private sparks: Spark[] = [];
  private materials = new Map<number, THREE.SpriteMaterial>();
  private t = 0;

  /** Shake the camera. 0.2 is a tap, 0.5 is a big hit, 1 is an earthquake. */
  shake(amount: number) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  /** Freeze the game for a moment (in ms) so a big hit lands with a THUNK. */
  hitStop(ms: number) {
    this.hitStopLeft = Math.max(this.hitStopLeft, ms);
  }

  /** True while the game should hold still for a hit-stop. */
  frozen(dtMs: number): boolean {
    if (this.hitStopLeft <= 0) return false;
    this.hitStopLeft -= dtMs;
    return true;
  }

  /** Where to nudge the camera this frame. */
  shakeOffset(out: THREE.Vector3): THREE.Vector3 {
    const k = this.trauma * this.trauma * 0.32;
    const t = this.t;
    return out.set(
      k * (Math.sin(t * 71) + Math.sin(t * 43) * 0.5),
      k * (Math.sin(t * 59 + 1.3) + Math.sin(t * 37) * 0.5),
      k * (Math.sin(t * 67 + 2.1) + Math.sin(t * 29) * 0.5) * 0.6,
    );
  }

  private material(color: number): THREE.SpriteMaterial {
    let m = this.materials.get(color);
    if (!m) {
      m = new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
      this.materials.set(color, m);
    }
    return m;
  }

  /** A burst of glowing sparks at a spot. */
  burst(scene: THREE.Object3D, x: number, y: number, z: number, colors: number[], count: number, speed = 3, size = 0.22, gravity = 6) {
    for (let i = 0; i < count; i++) {
      if (this.sparks.length >= MAX_SPARKS) this.removeSpark(this.sparks.shift()!);
      const s = new THREE.Sprite(this.material(colors[i % colors.length]));
      s.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const up = Math.random();
      const sp = speed * (0.5 + Math.random() * 0.7);
      const max = 0.35 + Math.random() * 0.35;
      const sz = size * (0.6 + Math.random() * 0.8);
      s.scale.setScalar(sz);
      s.renderOrder = 10;
      scene.add(s);
      this.sparks.push({ s, vx: Math.cos(a) * sp, vy: (0.4 + up * 1.2) * sp * 0.8, vz: Math.sin(a) * sp, life: max, max, size: sz, gravity });
    }
  }

  /** Gentle twinkles drifting up (for coins, healing and magic). */
  twinkle(scene: THREE.Object3D, x: number, y: number, z: number, color: number, count = 8) {
    this.burst(scene, x, y, z, [color, 0xffffff], count, 1.1, 0.16, -1.5);
  }

  private removeSpark(sp: Spark) {
    sp.s.parent?.remove(sp.s);
  }

  /** Moves the sparks and calms the shake down. Runs even during a hit-stop, so sparks keep flying. */
  update(dt: number) {
    this.t += dt;
    this.trauma = Math.max(0, this.trauma - dt * 1.8);
    this.sparks = this.sparks.filter((sp) => {
      sp.life -= dt;
      if (sp.life <= 0) {
        this.removeSpark(sp);
        return false;
      }
      sp.vy -= sp.gravity * dt;
      sp.s.position.x += sp.vx * dt;
      sp.s.position.y += sp.vy * dt;
      sp.s.position.z += sp.vz * dt;
      const drag = Math.exp(-dt * 3);
      sp.vx *= drag;
      sp.vz *= drag;
      sp.s.scale.setScalar(sp.size * (sp.life / sp.max));
      return true;
    });
  }

  /** Drop every spark (used when you change places). */
  clear() {
    for (const sp of this.sparks) this.removeSpark(sp);
    this.sparks = [];
    this.trauma = 0;
    this.hitStopLeft = 0;
  }
}
