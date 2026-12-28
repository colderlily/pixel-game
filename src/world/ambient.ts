import * as THREE from "three";

// Little things that make the world feel alive, all kept cheap for phones:
// butterflies in the daytime, fireflies at night, and a passing rain shower now and then.
// Everything floats in a box around the player, so it costs the same anywhere you go.

const BUTTERFLIES = 36;
const FIREFLIES = 70;
const RAIN = 600;
const RIPPLES = 40;
const SEA_STARS = 160;
const POLLEN = 160;
const BOX = 22; // half-width of the area around the player
const BUTTERFLY_COLORS = [0xffd23f, 0xff7eb6, 0x8fd3ff, 0xffffff, 0xff9a3c, 0xc9a2ff];

interface Butterfly {
  x: number;
  z: number;
  y: number;
  heading: number;
  turn: number;
  phase: number;
}

export class Ambient {
  private butterflies: THREE.InstancedMesh;
  private flyers: Butterfly[] = [];
  private fireflies: THREE.Points;
  private fireflyPhase: number[] = [];
  private rain: THREE.LineSegments;
  private ripples: THREE.InstancedMesh;
  private rippleAge: number[] = [];
  private rippleAt: Array<{ x: number; z: number }> = [];
  private seaStars: THREE.Points;
  private seaStarPhase: number[] = [];
  private pollen: THREE.Points;
  private matrix = new THREE.Matrix4();
  private quat = new THREE.Quaternion();
  private euler = new THREE.Euler();
  private scale = new THREE.Vector3();
  private pos = new THREE.Vector3();
  /** 0 = clear sky, 1 = full rain. Fades in and out. */
  rainAmount = 0;
  private raining = false;
  private nextWeatherAt = 0;
  private firstShower = true;

  /** True where the ground is land a butterfly might visit. */
  private isLand: (x: number, z: number) => boolean;

  constructor(scene: THREE.Scene, isLand: (x: number, z: number) => boolean) {
    this.isLand = isLand;
    // Butterflies: two wings in one shape. Each one flaps by squashing its width.
    const wing = new THREE.PlaneGeometry(0.7, 0.42);
    wing.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
    this.butterflies = new THREE.InstancedMesh(wing, mat, BUTTERFLIES);
    this.butterflies.frustumCulled = false;
    const c = new THREE.Color();
    for (let i = 0; i < BUTTERFLIES; i++) {
      this.butterflies.setColorAt(i, c.setHex(BUTTERFLY_COLORS[i % BUTTERFLY_COLORS.length]));
      this.flyers.push({ x: 1e9, z: 1e9, y: 1, heading: Math.random() * 6.28, turn: 0, phase: Math.random() * 10 });
    }
    scene.add(this.butterflies);

    // Fireflies: glowing dots that blink on and off.
    const fpos = new Float32Array(FIREFLIES * 3);
    const fcol = new Float32Array(FIREFLIES * 3);
    for (let i = 0; i < FIREFLIES; i++) {
      fpos[i * 3] = 1e9;
      this.fireflyPhase.push(Math.random() * 10);
    }
    const fgeo = new THREE.BufferGeometry();
    fgeo.setAttribute("position", new THREE.BufferAttribute(fpos, 3));
    fgeo.setAttribute("color", new THREE.BufferAttribute(fcol, 3));
    this.fireflies = new THREE.Points(
      fgeo,
      new THREE.PointsMaterial({ size: 0.4, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.fireflies.frustumCulled = false;
    this.fireflies.visible = false;
    scene.add(this.fireflies);

    // Rain: short slanted streaks.
    const rpos = new Float32Array(RAIN * 6);
    for (let i = 0; i < RAIN; i++) this.placeDrop(rpos, i, 0, 0, Math.random() * 18);
    const rgeo = new THREE.BufferGeometry();
    rgeo.setAttribute("position", new THREE.BufferAttribute(rpos, 3));
    this.rain = new THREE.LineSegments(rgeo, new THREE.LineBasicMaterial({ color: 0xaac4e8, transparent: true, opacity: 0, depthWrite: false }));
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    scene.add(this.rain);

    // Rain ripples: little rings that spread out on the ground.
    const ring = new THREE.RingGeometry(0.7, 1, 10);
    ring.rotateX(-Math.PI / 2);
    this.ripples = new THREE.InstancedMesh(ring, new THREE.MeshBasicMaterial({ color: 0xcfe2ff, transparent: true, opacity: 0, depthWrite: false }), RIPPLES);
    this.ripples.frustumCulled = false;
    this.ripples.visible = false;
    for (let i = 0; i < RIPPLES; i++) {
      this.rippleAge.push(Math.random());
      this.rippleAt.push({ x: 1e9, z: 1e9 });
    }
    scene.add(this.ripples);

    // At night the stars shine back up out of the sea.
    const spos = new Float32Array(SEA_STARS * 3);
    for (let i = 0; i < SEA_STARS; i++) {
      spos[i * 3] = 1e9;
      this.seaStarPhase.push(Math.random() * 10);
    }
    const sgeo = new THREE.BufferGeometry();
    sgeo.setAttribute("position", new THREE.BufferAttribute(spos, 3));
    sgeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(SEA_STARS * 3), 3));
    this.seaStars = new THREE.Points(sgeo, new THREE.PointsMaterial({ size: 0.16, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.seaStars.frustumCulled = false;
    this.seaStars.visible = false;
    scene.add(this.seaStars);

    // Sunny days: specks of pollen drifting in the light.
    const ppos = new Float32Array(POLLEN * 3);
    for (let i = 0; i < POLLEN; i++) ppos[i * 3] = 1e9;
    const pgeo = new THREE.BufferGeometry();
    pgeo.setAttribute("position", new THREE.BufferAttribute(ppos, 3));
    this.pollen = new THREE.Points(pgeo, new THREE.PointsMaterial({ size: 0.13, color: 0xfff4c8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.pollen.frustumCulled = false;
    scene.add(this.pollen);
  }

  private placeDrop(arr: Float32Array, i: number, cx: number, cz: number, y: number) {
    const x = cx + (Math.random() - 0.5) * BOX * 2;
    const z = cz + (Math.random() - 0.5) * BOX * 2;
    arr[i * 6] = x;
    arr[i * 6 + 1] = y;
    arr[i * 6 + 2] = z;
    arr[i * 6 + 3] = x + 0.08;
    arr[i * 6 + 4] = y + 0.55;
    arr[i * 6 + 5] = z;
  }

  /** Is it raining right now (for messages and sounds)? */
  get isRaining(): boolean {
    return this.raining;
  }

  /**
   * @param now game time in ms
   * @param night 0 day ... 1 night
   * @param rainAllowed false where something else already falls (snow, embers)
   */
  update(dt: number, now: number, px: number, pz: number, night: number, rainAllowed: boolean, onWeather?: (raining: boolean) => void) {
    const t = now / 1000;
    this.extras(dt, t, px, pz, night);

    // --- Weather: every couple of minutes it may start or stop raining.
    // The first shower comes soon, so you get to see it.
    if (this.nextWeatherAt === 0) this.nextWeatherAt = now + 25_000;
    if (now >= this.nextWeatherAt) {
      const was = this.raining;
      this.raining = this.firstShower ? true : this.raining ? Math.random() < 0.25 : Math.random() < 0.45;
      this.nextWeatherAt = now + (this.raining ? 60_000 + Math.random() * 60_000 : 120_000 + Math.random() * 180_000);
      this.firstShower = false;
      if (was !== this.raining) onWeather?.(this.raining);
    }
    const target = this.raining && rainAllowed ? 1 : 0;
    this.rainAmount += Math.sign(target - this.rainAmount) * Math.min(Math.abs(target - this.rainAmount), dt * 0.25);

    // --- Butterflies (daytime, not in the rain).
    const butterflyLight = Math.max(0, 1 - night * 2.5) * (1 - this.rainAmount);
    this.butterflies.visible = butterflyLight > 0.02;
    if (this.butterflies.visible) {
      for (let i = 0; i < BUTTERFLIES; i++) {
        const b = this.flyers[i];
        // Too far away (or brand new): pop up somewhere new near the player, over land.
        if (Math.abs(b.x - px) > BOX || Math.abs(b.z - pz) > BOX) {
          for (let tries = 0; tries < 6; tries++) {
            b.x = px + (Math.random() - 0.5) * BOX * 1.8;
            b.z = pz + (Math.random() - 0.5) * BOX * 1.8;
            if (this.isLand(b.x, b.z)) break;
          }
        }
        b.turn += (Math.random() - 0.5) * dt * 6;
        b.turn = Math.max(-1.5, Math.min(1.5, b.turn));
        b.heading += b.turn * dt;
        const speed = 1.1;
        const nx = b.x + Math.cos(b.heading) * speed * dt;
        const nz = b.z + Math.sin(b.heading) * speed * dt;
        if (this.isLand(nx, nz)) {
          b.x = nx;
          b.z = nz;
        } else b.heading += Math.PI * 0.75; // turn back from the sea
        b.phase += dt;
        b.y = 1.0 + Math.sin(b.phase * 1.7) * 0.35 + Math.sin(b.phase * 0.5) * 0.4;
        const flap = 0.25 + Math.abs(Math.sin(b.phase * 14)) * 0.75;
        this.pos.set(b.x, b.y, b.z);
        this.quat.setFromEuler(this.euler.set(0, -b.heading, 0));
        const s = butterflyLight;
        this.scale.set(s * flap, s, s);
        this.matrix.compose(this.pos, this.quat, this.scale);
        this.butterflies.setMatrixAt(i, this.matrix);
      }
      this.butterflies.instanceMatrix.needsUpdate = true;
    }

    // --- Fireflies (night).
    const glow = Math.max(0, (night - 0.4) / 0.6) * (1 - this.rainAmount * 0.8);
    this.fireflies.visible = glow > 0.02;
    if (this.fireflies.visible) {
      const fp = this.fireflies.geometry.getAttribute("position") as THREE.BufferAttribute;
      const fc = this.fireflies.geometry.getAttribute("color") as THREE.BufferAttribute;
      for (let i = 0; i < FIREFLIES; i++) {
        let x = fp.getX(i);
        let z = fp.getZ(i);
        if (Math.abs(x - px) > BOX || Math.abs(z - pz) > BOX) {
          for (let tries = 0; tries < 6; tries++) {
            x = px + (Math.random() - 0.5) * BOX * 1.8;
            z = pz + (Math.random() - 0.5) * BOX * 1.8;
            if (this.isLand(x, z)) break;
          }
        }
        const ph = this.fireflyPhase[i];
        x += Math.sin(t * 0.6 + ph) * dt * 0.5;
        z += Math.cos(t * 0.5 + ph * 1.3) * dt * 0.5;
        fp.setXYZ(i, x, 0.5 + Math.sin(t * 0.8 + ph) * 0.4 + (ph % 1), z);
        // A slow blink: mostly dim, sometimes bright.
        const blink = Math.max(0, Math.sin(t * 1.6 + ph * 3)) ** 3 * glow;
        fc.setXYZ(i, 1 * blink, 0.95 * blink, 0.35 * blink);
      }
      fp.needsUpdate = true;
      fc.needsUpdate = true;
    }

    // --- Rain.
    this.rain.visible = this.rainAmount > 0.01;
    if (this.rain.visible) {
      (this.rain.material as THREE.LineBasicMaterial).opacity = 0.55 * this.rainAmount;
      const rp = this.rain.geometry.getAttribute("position") as THREE.BufferAttribute;
      const arr = rp.array as Float32Array;
      const fall = 16 * dt;
      for (let i = 0; i < RAIN; i++) {
        const y = arr[i * 6 + 1] - fall;
        const x = arr[i * 6];
        const z = arr[i * 6 + 2];
        if (y < 0 || Math.abs(x - px) > BOX || Math.abs(z - pz) > BOX) this.placeDrop(arr, i, px, pz, y < 0 ? 16 + Math.random() * 2 : Math.random() * 18);
        else {
          arr[i * 6 + 1] = y;
          arr[i * 6 + 4] = y + 0.55;
          arr[i * 6] -= 0.6 * dt;
          arr[i * 6 + 3] -= 0.6 * dt;
        }
      }
      rp.needsUpdate = true;
    }
  }

  /** Ripples, sea stars and pollen: called from update(). */
  private extras(dt: number, t: number, px: number, pz: number, night: number) {
    // Ripples while it pours.
    this.ripples.visible = this.rainAmount > 0.2;
    if (this.ripples.visible) {
      (this.ripples.material as THREE.MeshBasicMaterial).opacity = 0.45 * this.rainAmount;
      for (let i = 0; i < RIPPLES; i++) {
        this.rippleAge[i] += dt * 1.6;
        const at = this.rippleAt[i];
        if (this.rippleAge[i] >= 1 || Math.abs(at.x - px) > 14 || Math.abs(at.z - pz) > 14) {
          this.rippleAge[i] = 0;
          at.x = px + (Math.random() - 0.5) * 24;
          at.z = pz + (Math.random() - 0.5) * 24;
        }
        const a = this.rippleAge[i];
        const size = 0.05 + a * 0.35;
        this.pos.set(at.x, 0.03, at.z);
        this.quat.identity();
        this.scale.set(size, 1, size).multiplyScalar(1 - a * 0.3);
        this.matrix.compose(this.pos, this.quat, this.scale);
        this.ripples.setMatrixAt(i, this.matrix);
      }
      this.ripples.instanceMatrix.needsUpdate = true;
    }

    // Star reflections on the sea.
    const starGlow = Math.max(0, (night - 0.5) / 0.5) * (1 - this.rainAmount);
    this.seaStars.visible = starGlow > 0.02;
    if (this.seaStars.visible) {
      const sp = this.seaStars.geometry.getAttribute("position") as THREE.BufferAttribute;
      const sc = this.seaStars.geometry.getAttribute("color") as THREE.BufferAttribute;
      for (let i = 0; i < SEA_STARS; i++) {
        let x = sp.getX(i);
        let z = sp.getZ(i);
        if (Math.abs(x - px) > 30 || Math.abs(z - pz) > 30 || this.isLand(x, z)) {
          x = 1e9;
          for (let tries = 0; tries < 4; tries++) {
            const nx = px + (Math.random() - 0.5) * 58;
            const nz = pz + (Math.random() - 0.5) * 58;
            if (!this.isLand(nx, nz)) {
              x = nx;
              z = nz;
              break;
            }
          }
        }
        sp.setXYZ(i, x, -0.26, z);
        const ph = this.seaStarPhase[i];
        const tw = (0.35 + 0.65 * Math.abs(Math.sin(t * (0.7 + (ph % 1)) + ph))) * starGlow;
        sc.setXYZ(i, 0.85 * tw, 0.9 * tw, 1 * tw);
      }
      sp.needsUpdate = true;
      sc.needsUpdate = true;
    }

    // Pollen in the sunshine.
    const sunny = Math.max(0, 1 - night * 3) * (1 - this.rainAmount);
    this.pollen.visible = sunny > 0.02;
    if (this.pollen.visible) {
      (this.pollen.material as THREE.PointsMaterial).opacity = 0.7 * sunny;
      const pp = this.pollen.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < POLLEN; i++) {
        let x = pp.getX(i);
        let y = pp.getY(i);
        let z = pp.getZ(i);
        if (Math.abs(x - px) > 16 || Math.abs(z - pz) > 16 || y > 3.2) {
          x = px + (Math.random() - 0.5) * 30;
          z = pz + (Math.random() - 0.5) * 30;
          y = 0.2 + Math.random() * 0.5;
        }
        x += Math.sin(t * 0.4 + i) * dt * 0.3 + dt * 0.15;
        z += Math.cos(t * 0.3 + i * 1.7) * dt * 0.3;
        y += dt * 0.12;
        pp.setXYZ(i, x, y, z);
      }
      pp.needsUpdate = true;
    }
  }

  /** Hide everything (when going indoors). */
  hide() {
    this.butterflies.visible = false;
    this.fireflies.visible = false;
    this.rain.visible = false;
    this.ripples.visible = false;
    this.seaStars.visible = false;
    this.pollen.visible = false;
  }
}
