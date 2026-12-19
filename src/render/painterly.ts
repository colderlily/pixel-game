// The Painterly look: cel-shading (flat bands of light and shadow instead of smooth shading),
// grass that sways in the wind, and soft hazy colors. Turned on in Options › Graphics.

import * as THREE from "three";

/** Three flat bands of light: shadow, middle and lit. */
const gradient = (() => {
  const data = new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
})();

const toonCache = new WeakMap<THREE.Material, THREE.Material>();

/** A cel-shaded copy of an ordinary material (made once, then reused). */
function toToon(m: THREE.Material): THREE.Material {
  if (!(m instanceof THREE.MeshStandardMaterial) || m.userData.keepLook) return m;
  let toon = toonCache.get(m);
  if (!toon) {
    const t = new THREE.MeshToonMaterial({
      color: m.color,
      map: m.map,
      gradientMap: gradient,
      emissive: m.emissive,
      emissiveIntensity: m.emissiveIntensity,
      emissiveMap: m.emissiveMap,
      transparent: m.transparent,
      opacity: m.opacity,
      vertexColors: m.vertexColors,
      side: m.side,
      depthWrite: m.depthWrite,
      alphaTest: m.alphaTest,
    });
    t.userData = { ...m.userData };
    toonCache.set(m, t);
    toonCache.set(t, t);
    toon = t;
  }
  return toon;
}

/** Turn everything in this scene cel-shaded (call again now and then for things added later). */
export function toonify(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    if (Array.isArray(mesh.material)) mesh.material = mesh.material.map(toToon);
    else mesh.material = toToon(mesh.material);
  });
}

/** The softer, hazier day sky of the Painterly look. */
export const PAINTERLY_SKY = new THREE.Color(0xb4dcec);

// --- Swaying grass ----------------------------------------------------------------------

const BLADES = 7000;
const RADIUS = 26;

/** Tufts of grass around the player that wave in the wind (moved along as you walk). */
export class GrassField {
  readonly mesh: THREE.InstancedMesh;
  private time = { value: 0 };
  private center = { x: -9999, z: -9999 };

  constructor() {
    // One blade: a thin tapered triangle pair, bottom at y = 0.
    const geo = new THREE.BufferGeometry();
    const v = new Float32Array([-0.05, 0, 0, 0.05, 0, 0, 0.0, 0.55, 0, 0, 0, -0.05, 0, 0, 0.05, 0, 0.5, 0]);
    geo.setAttribute("position", new THREE.BufferAttribute(v, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: gradient, side: THREE.DoubleSide });
    mat.userData.noOcclusion = true;
    const time = this.time;
    // Bend the top of each blade back and forth in the wind.
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = time;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float sway = sin(uTime * 2.2 + wp.x * 0.35 + wp.z * 0.25) * 0.18 + sin(uTime * 3.7 + wp.x) * 0.05;
          transformed.x += sway * position.y * 1.6;
          transformed.z += sway * position.y * 0.6;`,
        );
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, BLADES);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  /** Call every frame: sways the grass, and replants it around you when you've walked a bit. */
  update(dt: number, x: number, z: number, isGrass: (tx: number, tz: number) => boolean) {
    this.time.value += dt;
    if (Math.hypot(x - this.center.x, z - this.center.z) < 8) return;
    this.center = { x, z };
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const c = new THREE.Color();
    const greens = [0x8cc462, 0x7ab850, 0x9ed070, 0x6aa846, 0xb4dc84];
    let n = 0;
    // Same spots every time for the same place, so grass doesn't jump around.
    let seed = 1;
    const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let tz = Math.floor(z - RADIUS); tz <= z + RADIUS && n < BLADES; tz++) {
      for (let tx = Math.floor(x - RADIUS); tx <= x + RADIUS && n < BLADES; tx++) {
        if ((tx - x) ** 2 + (tz - z) ** 2 > RADIUS * RADIUS || !isGrass(tx, tz)) continue;
        seed = (Math.abs(tx * 73856093) ^ Math.abs(tz * 19349663)) % 2147483646 || 1;
        const per = 3;
        for (let k = 0; k < per && n < BLADES; k++) {
          p.set(tx + rand(), 0, tz + rand());
          q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * Math.PI);
          const h = 0.6 + rand() * 0.8;
          s.set(1, h, 1);
          m.compose(p, q, s);
          this.mesh.setMatrixAt(n, m);
          this.mesh.setColorAt(n, c.setHex(greens[Math.floor(rand() * greens.length)]));
          n++;
        }
      }
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
