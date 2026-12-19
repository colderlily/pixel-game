// Little floating things that make each place feel different: pollen in the meadow,
// falling leaves in the woods, glowing embers in the hills, snow in the peaks,
// sparkles by the sea, and fireflies at night. All drawn as one cheap cloud of points.

import * as THREE from "three";
import type { Region } from "./world";

const COUNT = 900;
const BOX = new THREE.Vector3(70, 34, 70);

export type AirKind = Region | "night" | "storm" | "none";

interface Look { color: number; color2: number; vel: [number, number, number]; size: number; sway: number; blink: number; density: number }
const LOOKS: Record<Exclude<AirKind, "none">, Look> = {
  meadow: { color: 0xfff6c8, color2: 0xffffff, vel: [0.35, 0.12, 0.2], size: 0.11, sway: 0.6, blink: 0, density: 0.35 },
  woods: { color: 0x8ac04a, color2: 0xe0a040, vel: [0.4, -0.7, 0.25], size: 0.24, sway: 1.6, blink: 0, density: 0.45 },
  ember: { color: 0xff8a2a, color2: 0xffd060, vel: [0.15, 1.1, 0.1], size: 0.13, sway: 0.7, blink: 0.6, density: 0.5 },
  frost: { color: 0xffffff, color2: 0xdaf0ff, vel: [0.35, -1.7, 0.2], size: 0.17, sway: 0.9, blink: 0, density: 1 },
  shore: { color: 0xc8fff8, color2: 0xffffff, vel: [0.9, 0.08, 0.1], size: 0.1, sway: 0.4, blink: 0.8, density: 0.3 },
  night: { color: 0xd8ff6a, color2: 0xfff09a, vel: [0.1, 0.05, 0.1], size: 0.2, sway: 1.2, blink: 1, density: 0.25 },
  storm: { color: 0xb8a8ff, color2: 0xffffff, vel: [0.2, 1.4, 0.2], size: 0.14, sway: 1.0, blink: 0.5, density: 0.6 },
};

export class Atmosphere {
  readonly points: THREE.Points;
  private u: Record<string, THREE.IUniform>;
  private kind: AirKind = "none";
  private fade = 0;

  constructor(scene: THREE.Scene) {
    const base = new Float32Array(COUNT * 3), rand = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      base[i * 3] = Math.random() * BOX.x;
      base[i * 3 + 1] = Math.random() * BOX.y;
      base[i * 3 + 2] = Math.random() * BOX.z;
      rand[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(base, 3));
    geo.setAttribute("aRand", new THREE.BufferAttribute(rand, 1));
    this.u = {
      uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uBox: { value: BOX.clone() },
      uColor: { value: new THREE.Color() }, uColor2: { value: new THREE.Color() }, uVel: { value: new THREE.Vector3() },
      uSize: { value: 0.1 }, uSway: { value: 0 }, uBlink: { value: 0 }, uDensity: { value: 0 }, uFade: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `
        uniform float uTime, uSize, uSway, uBlink, uDensity, uFade; uniform vec3 uCam, uBox, uVel, uColor, uColor2;
        attribute float aRand; varying vec3 vC; varying float vA;
        void main(){
          vec3 p = position + uVel * uTime * (0.6 + aRand * 0.8);
          p.x += sin(uTime * 0.9 + aRand * 30.0) * uSway;
          p.z += cos(uTime * 0.7 + aRand * 20.0) * uSway;
          p = mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5 + uCam;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float blink = mix(1.0, 0.5 + 0.5 * sin(uTime * 3.0 + aRand * 60.0), uBlink);
          vA = uFade * blink * step(aRand, uDensity) * smoothstep(34.0, 18.0, length(mv.xyz));
          vC = mix(uColor, uColor2, fract(aRand * 7.31));
          gl_PointSize = uSize * 420.0 / max(1.0, -mv.z);
        }`,
      fragmentShader: `
        varying vec3 vC; varying float vA;
        void main(){
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5 || vA < 0.01) discard;
          gl_FragColor = vec4(vC * (1.0 + (0.5 - d)), vA * smoothstep(0.5, 0.15, d));
        }`,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
  }

  update(dt: number, now: number, cam: THREE.Vector3, want: AirKind) {
    // Fade out, swap to the new look, fade back in.
    if (want !== this.kind) {
      this.fade -= dt * 1.5;
      if (this.fade <= 0) {
        this.fade = 0;
        this.kind = want;
        if (want !== "none") {
          const L = LOOKS[want];
          (this.u.uColor.value as THREE.Color).set(L.color);
          (this.u.uColor2.value as THREE.Color).set(L.color2);
          (this.u.uVel.value as THREE.Vector3).set(...L.vel);
          this.u.uSize.value = L.size;
          this.u.uSway.value = L.sway;
          this.u.uBlink.value = L.blink;
          this.u.uDensity.value = L.density;
        }
      }
    } else if (want !== "none") this.fade = Math.min(1, this.fade + dt * 0.8);
    this.u.uFade.value = this.fade;
    this.u.uTime.value = now;
    (this.u.uCam.value as THREE.Vector3).copy(cam);
    this.points.visible = this.fade > 0.01;
  }
}
