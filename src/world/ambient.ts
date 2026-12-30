import * as THREE from "three";

// Little things that make the world feel alive, all kept cheap for phones:
// butterflies in the daytime, fireflies at night, and a passing rain shower now and then.
// Everything floats in a box around the player, so it costs the same anywhere you go.

const BUTTERFLIES = 10;
const FIREFLIES = 70;
const RAIN = 1500;
const SPLASHES = 160;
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

/**
 * One butterfly wing, lying flat and sticking out sideways from the body (side 1 = right, -1 = left).
 * Front of the butterfly is +x. Colors fade darker toward the edges.
 */
function butterflyWing(side: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // Drawn with x = forward, y = out from the body.
  shape.moveTo(0.03, 0.01);
  shape.bezierCurveTo(0.14, 0.06, 0.26, 0.2, 0.2, 0.32); // front edge of the big wing
  shape.bezierCurveTo(0.14, 0.38, 0.02, 0.32, -0.01, 0.12); // its rounded tip
  shape.bezierCurveTo(-0.08, 0.26, -0.2, 0.26, -0.19, 0.16); // the smaller back wing
  shape.bezierCurveTo(-0.18, 0.07, -0.08, 0.02, -0.04, 0.01);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape, 6);
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const out = pos.getY(i);
    pos.setXYZ(i, x, 0, out * side);
    // Bright near the body, a dark band at the outside edge.
    const d = Math.hypot(x, out) / 0.34;
    const k = d > 0.82 ? 0.25 : 1 - d * 0.25;
    colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = k;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Butterfly meadows: patches of the map (about one spot in five). */
function meadow(x: number, z: number): boolean {
  return Math.sin(x * 0.11 + 1.3) * Math.sin(z * 0.13 + 0.7) > 0.55;
}

export class Ambient {
  /** All the butterflies: right wings, left wings and bodies, one draw each. */
  private butterflies = new THREE.Group();
  private wingsR: THREE.InstancedMesh;
  private wingsL: THREE.InstancedMesh;
  private bodies: THREE.InstancedMesh;
  private wingMatrix = new THREE.Matrix4();
  private flapMatrix = new THREE.Matrix4();
  private flyers: Butterfly[] = [];
  private fireflies: THREE.Points;
  private fireflyPhase: number[] = [];
  private rain: THREE.LineSegments;
  private splashes: THREE.Points;
  private splashAge = new Float32Array(SPLASHES).fill(9);
  private nextSplash = 0;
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
  /** Some showers are thunderstorms, with lightning. */
  stormy = false;
  private nextWeatherAt = 0;
  private firstShower = true;
  /** The weather that's coming next, decided ahead of time so the game can warn you. */
  private nextRaining = true;
  private nextStormy = false;

  /** What the weather is about to do (if it's going to change), and how soon. */
  forecast(now: number): { raining: boolean; stormy: boolean; inMs: number } | undefined {
    if (this.held || !this.nextWeatherAt || this.nextRaining === this.raining) return undefined;
    return { raining: this.nextRaining, stormy: this.nextStormy, inMs: Math.max(0, this.nextWeatherAt - now) };
  }

  /** True where the ground is land a butterfly might visit. */
  private isLand: (x: number, z: number) => boolean;

  constructor(scene: THREE.Scene, isLand: (x: number, z: number) => boolean) {
    this.isLand = isLand;
    // Butterflies: a thin dark body and two real wings (a big rounded front wing and a smaller back one),
    // hinged at the body so they flap up and down. Wing edges are darker, like real butterflies.
    const wingR = butterflyWing(1);
    const wingL = butterflyWing(-1);
    const wingMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: true });
    this.wingsR = new THREE.InstancedMesh(wingR, wingMat, BUTTERFLIES);
    this.wingsL = new THREE.InstancedMesh(wingL, wingMat, BUTTERFLIES);
    const bodyGeo = new THREE.BoxGeometry(0.26, 0.05, 0.05);
    this.bodies = new THREE.InstancedMesh(bodyGeo, new THREE.MeshBasicMaterial({ color: 0x2a1d14 }), BUTTERFLIES);
    const c = new THREE.Color();
    for (let i = 0; i < BUTTERFLIES; i++) {
      c.setHex(BUTTERFLY_COLORS[i % BUTTERFLY_COLORS.length]);
      this.wingsR.setColorAt(i, c);
      this.wingsL.setColorAt(i, c);
      this.flyers.push({ x: 1e9, z: 1e9, y: 1, heading: Math.random() * 6.28, turn: 0, phase: Math.random() * 10 });
    }
    for (const m of [this.wingsR, this.wingsL, this.bodies]) {
      m.frustumCulled = false;
      this.butterflies.add(m);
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
    // Each streak fades from a bright tip at the bottom to nearly nothing at the top, like a real falling drop.
    const rcol = new Float32Array(RAIN * 6);
    for (let i = 0; i < RAIN; i++) {
      const b = 0.75 + Math.random() * 0.25;
      rcol.set([0.82 * b, 0.88 * b, 0.96 * b, 0.25, 0.28, 0.34], i * 6);
    }
    rgeo.setAttribute("color", new THREE.BufferAttribute(rcol, 3));
    this.rain = new THREE.LineSegments(rgeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    scene.add(this.rain);

    // Little splashes where the drops hit the ground.
    const splashPos = new Float32Array(SPLASHES * 3).fill(-50);
    const splashGeo = new THREE.BufferGeometry();
    splashGeo.setAttribute("position", new THREE.BufferAttribute(splashPos, 3));
    this.splashes = new THREE.Points(splashGeo, new THREE.PointsMaterial({ color: 0xdfeaff, size: 0.09, transparent: true, opacity: 0, depthWrite: false }));
    this.splashes.frustumCulled = false;
    this.splashes.visible = false;
    scene.add(this.splashes);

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
    arr[i * 6 + 3] = x + 0.16;
    arr[i * 6 + 4] = y + 1.1;
    arr[i * 6 + 5] = z;
  }

  /** For the trailer: make it rain (or stop) right away, and hold the weather there until released. */
  forceWeather(raining: boolean | undefined, stormy = false) {
    if (raining === undefined) {
      this.held = false;
      this.nextWeatherAt = 0;
      return;
    }
    this.held = true;
    this.raining = raining;
    this.stormy = stormy;
    this.rainAmount = raining ? 1 : 0;
  }
  private held = false;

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
    if (this.held) this.nextWeatherAt = now + 60_000;
    if (this.nextWeatherAt === 0) {
      this.nextWeatherAt = now + 25_000;
      this.nextRaining = this.firstShower ? true : !this.raining;
      this.nextStormy = Math.random() < 0.4;
    }
    if (now >= this.nextWeatherAt) {
      const was = this.raining;
      this.raining = this.nextRaining;
      if (this.raining && !was) this.stormy = this.nextStormy;
      this.nextWeatherAt = now + (this.raining ? 60_000 + Math.random() * 60_000 : 120_000 + Math.random() * 180_000);
      this.firstShower = false;
      // Decide the next weather now, so it can be forecast.
      this.nextRaining = this.raining ? Math.random() < 0.25 : Math.random() < 0.45;
      this.nextStormy = Math.random() < 0.4;
      if (was !== this.raining) onWeather?.(this.raining);
    }
    const target = this.raining && (rainAllowed || this.held) ? 1 : 0;
    this.rainAmount += Math.sign(target - this.rainAmount) * Math.min(Math.abs(target - this.rainAmount), dt * 0.25);

    // --- Butterflies (daytime, not in the rain).
    const butterflyLight = Math.max(0, 1 - night * 2.5) * (1 - this.rainAmount);
    this.butterflies.visible = butterflyLight > 0.02;
    if (this.butterflies.visible) {
      for (let i = 0; i < BUTTERFLIES; i++) {
        const b = this.flyers[i];
        // Too far away (or brand new): pop up somewhere new near the player, over land.
        if (Math.abs(b.x - px) > BOX || Math.abs(b.z - pz) > BOX) {
          // Only in a few meadow patches here and there, not everywhere.
          b.x = 1e9;
          for (let tries = 0; tries < 10; tries++) {
            const x = px + (Math.random() - 0.5) * BOX * 1.8;
            const z = pz + (Math.random() - 0.5) * BOX * 1.8;
            if (this.isLand(x, z) && meadow(x, z)) {
              b.x = x;
              b.z = z;
              break;
            }
          }
          if (b.x === 1e9) {
            // No meadow nearby: hide this one for now.
            this.matrix.makeScale(0, 0, 0);
            this.bodies.setMatrixAt(i, this.matrix);
            this.wingsR.setMatrixAt(i, this.matrix);
            this.wingsL.setMatrixAt(i, this.matrix);
            b.x = px + BOX * 3;
            continue;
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
        // Wings beat from nearly flat to almost touching above the back.
        const flap = 0.15 + (0.5 + 0.5 * Math.sin(b.phase * 16)) * 1.15;
        this.pos.set(b.x, b.y, b.z);
        this.quat.setFromEuler(this.euler.set(0, -b.heading, 0));
        const s = butterflyLight;
        this.scale.set(s, s, s);
        this.matrix.compose(this.pos, this.quat, this.scale);
        this.bodies.setMatrixAt(i, this.matrix);
        this.wingsR.setMatrixAt(i, this.wingMatrix.multiplyMatrices(this.matrix, this.flapMatrix.makeRotationX(-flap)));
        this.wingsL.setMatrixAt(i, this.wingMatrix.multiplyMatrices(this.matrix, this.flapMatrix.makeRotationX(flap)));
      }
      for (const m of [this.wingsR, this.wingsL, this.bodies]) m.instanceMatrix.needsUpdate = true;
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
      (this.rain.material as THREE.LineBasicMaterial).opacity = 0.75 * this.rainAmount;
      const rp = this.rain.geometry.getAttribute("position") as THREE.BufferAttribute;
      const arr = rp.array as Float32Array;
      // Real rain falls fast, and the wind pushes it sideways (harder in a storm).
      const fall = (this.stormy ? 40 : 32) * dt;
      const wind = (this.stormy ? 4.5 : 1.6) * dt;
      const sp = this.splashes.geometry.getAttribute("position") as THREE.BufferAttribute;
      const sarr = sp.array as Float32Array;
      for (let i = 0; i < RAIN; i++) {
        const y = arr[i * 6 + 1] - fall;
        const x = arr[i * 6];
        const z = arr[i * 6 + 2];
        if (y < 0 && Math.abs(x - px) < 12 && Math.abs(z - pz) < 12) {
          // Splash! (Reuse the oldest splash spot.)
          const k = this.nextSplash;
          this.nextSplash = (k + 1) % SPLASHES;
          sarr.set([x, 0.05, z], k * 3);
          this.splashAge[k] = 0;
        }
        if (y < 0 || Math.abs(x - px) > BOX || Math.abs(z - pz) > BOX) this.placeDrop(arr, i, px, pz, y < 0 ? 16 + Math.random() * 3 : Math.random() * 19);
        else {
          arr[i * 6 + 1] = y;
          arr[i * 6 + 4] = y + (this.stormy ? 1.4 : 1.1);
          arr[i * 6] -= wind;
          arr[i * 6 + 3] = arr[i * 6] + (this.stormy ? 0.4 : 0.16);
          arr[i * 6 + 2] = z;
          arr[i * 6 + 5] = z;
        }
      }
      rp.needsUpdate = true;
      for (let k = 0; k < SPLASHES; k++) {
        if (this.splashAge[k] > 0.25) continue;
        this.splashAge[k] += dt;
        sarr[k * 3 + 1] = 0.05 + this.splashAge[k] * 0.6;
        if (this.splashAge[k] > 0.25) sarr[k * 3 + 1] = -50;
      }
      sp.needsUpdate = true;
      this.splashes.visible = true;
      (this.splashes.material as THREE.PointsMaterial).opacity = 0.8 * this.rainAmount;
    } else this.splashes.visible = false;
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
    this.splashes.visible = false;
    this.ripples.visible = false;
    this.seaStars.visible = false;
    this.pollen.visible = false;
  }
}
