// The Painterly look: cel-shading (flat bands of light and shadow instead of smooth shading),
// grass that sways in the wind, and soft hazy colors. Turned on in Options › Graphics.

import * as THREE from "three";

/** Three flat bands of light: shadow, middle and lit. */
const gradient = (() => {
  const data = new Uint8Array([140, 140, 140, 255, 200, 200, 200, 255, 255, 255, 255, 255]);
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
export const PAINTERLY_SKY = new THREE.Color(0xcfe4ea);

// --- Smooth color noise ------------------------------------------------------------------

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const vnoise = (x: number, y: number) => {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
/** Soft, cloudy noise from 0 to 1 (the same place always gives the same number). */
export function fbm(x: number, y: number) {
  let s = 0, a = 1, f = 1, n = 0;
  for (let i = 0; i < 4; i++) {
    s += a * vnoise(x * f, y * f);
    n += a;
    a *= 0.5;
    f *= 2;
  }
  return s / n;
}

const MEADOW_DARK = new THREE.Color(0x5e9a48);
const MEADOW = new THREE.Color(0x8cc35e);
const MEADOW_DRY = new THREE.Color(0xbccb6c);
const SNOW_SHADE = new THREE.Color(0xdde8f2);
const SNOW_LIT = new THREE.Color(0xffffff);
const tmpColor = new THREE.Color();

/** The meadow color at a corner of the ground: dark and light patches that blend smoothly. */
export function meadowColor(x: number, z: number, snowy: boolean): THREE.Color {
  const n = fbm(x * 0.07, z * 0.07);
  if (snowy) return tmpColor.copy(SNOW_SHADE).lerp(SNOW_LIT, n);
  return tmpColor.copy(MEADOW_DARK).lerp(MEADOW, Math.min(1, n * 1.4)).lerp(MEADOW_DRY, Math.max(0, n - 0.6) * 1.8);
}

// --- Sky dome and faraway mountains --------------------------------------------------------

/** A big bowl of sky (deep blue on top, hazy at the horizon, warm near the sun) and a ring of
 *  hazy snowy mountains far away. Both follow the camera, so they're always on the horizon. */
export class SkyDome {
  readonly group = new THREE.Group();
  private uniforms = {
    top: { value: new THREE.Color(0x3f86c8) },
    mid: { value: new THREE.Color(0x8cc1e2) },
    hor: { value: new THREE.Color(0xd3e6e8) },
    warm: { value: new THREE.Color(0xfff1cf) },
    sd: { value: new THREE.Vector3(-0.45, 0.4, -0.7).normalize() },
  };
  private mountainMat: THREE.MeshBasicMaterial;
  private readonly dayTop = new THREE.Color(0x3f86c8);
  private readonly dayMid = new THREE.Color(0x8cc1e2);

  constructor() {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(170, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: this.uniforms,
        vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
        fragmentShader:
          "uniform vec3 top,mid,hor,warm,sd; varying vec3 vP; void main(){ float y=max(vP.y,0.0); vec3 c=mix(hor,mid,smoothstep(0.0,0.2,y)); c=mix(c,top,smoothstep(0.2,0.75,y)); float s=max(dot(vP,sd),0.0); c=mix(c,warm,pow(s,6.0)*0.5); c+=vec3(1.0,0.97,0.88)*smoothstep(0.996,0.999,s); gl_FragColor=vec4(c,1.0); }",
      }),
    );
    dome.renderOrder = -10;
    dome.frustumCulled = false;
    dome.material.userData.keepLook = true;
    this.group.add(dome);

    // Mountains: a ring of peaks, blue-gray at the bottom and snowy on top.
    const SEG = 160, R = 150;
    const pos: number[] = [];
    const col: number[] = [];
    const base = new THREE.Color(0x9fb8c8), rockC = new THREE.Color(0x8aa2b6), snowC = new THREE.Color(0xf4f8fb);
    const peak = (a: number) => {
      const t = a * 6;
      return 10 + Math.pow(fbm(t, 3.1), 1.7) * 46 + Math.abs(Math.sin(a * 9)) * 8;
    };
    for (let i = 0; i < SEG; i++) {
      const a0 = (i / SEG) * Math.PI * 2, a1 = ((i + 1) / SEG) * Math.PI * 2;
      const h0 = peak(a0), h1 = peak(a1);
      const p = (a: number, h: number) => [Math.cos(a) * R, h, Math.sin(a) * R];
      const tri = (pts: number[][], cs: THREE.Color[]) => {
        for (let k = 0; k < 3; k++) {
          pos.push(...pts[k]);
          col.push(cs[k].r, cs[k].g, cs[k].b);
        }
      };
      const top = (h: number) => (h > 38 ? snowC : rockC);
      tri([p(a0, -8), p(a1, -8), p(a1, h1)], [base, base, top(h1)]);
      tri([p(a0, -8), p(a1, h1), p(a0, h0)], [base, top(h1), top(h0)]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    this.mountainMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false });
    this.mountainMat.userData.keepLook = true;
    this.mountainMat.userData.noOcclusion = true;
    const ring = new THREE.Mesh(geo, this.mountainMat);
    ring.renderOrder = -9;
    ring.frustumCulled = false;
    this.group.add(ring);
    (dome.material as THREE.Material).userData.noOcclusion = true;
  }

  /** Keep it around the camera and tint it with the time of day (night = 0 to 1). */
  update(camera: THREE.Camera, haze: THREE.Color, night: number) {
    this.group.position.set(camera.position.x, -2, camera.position.z);
    const nightTop = new THREE.Color(0x0a1030);
    this.uniforms.top.value.copy(this.dayTop).lerp(nightTop, night);
    this.uniforms.mid.value.copy(this.dayMid).lerp(nightTop, night * 0.9);
    this.uniforms.hor.value.copy(haze);
    this.uniforms.warm.value.set(0xfff1cf).lerp(haze, night);
    this.mountainMat.color.setScalar(1 - night * 0.75);
  }
}

// --- Swaying grass ----------------------------------------------------------------------

const BLADES = 24000;
const RADIUS = 22;
const FLOWERS = 900;

/** Tall grass around the player that waves in the wind (dark at the root, bright at the tip),
 *  with little flowers and floating pollen. Moved along as you walk. */
export class GrassField {
  readonly mesh: THREE.Group;
  private blades: THREE.InstancedMesh;
  private flowers: THREE.InstancedMesh;
  private pollen: THREE.Points;
  private pollenBase: Float32Array;
  private time = { value: 0 };
  private center = { x: -9999, z: -9999 };

  constructor() {
    this.mesh = new THREE.Group();
    // One blade: a single thin triangle, bottom at y = 0, tip at y = 1.
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute([-0.07, 0, 0, 0.07, 0, 0, 0.0, 1, 0.02], 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uLight: { value: 1 } }]),
      vertexShader:
        "uniform float uTime; varying vec3 vC; varying float vH;\n" + THREE.ShaderChunk.fog_pars_vertex +
        "\nvoid main(){ vec4 wp = modelMatrix*instanceMatrix*vec4(position,1.0); float h=position.y; float w=sin(uTime*1.7+wp.x*0.25+wp.z*0.18)*0.5+0.5; float g=sin(uTime*0.6+wp.x*0.04)*0.5+0.5; wp.x += (0.12+w*0.22+g*0.2)*h*h; wp.z -= 0.08*w*h*h; vC=instanceColor; vH=h; vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;\n" +
        THREE.ShaderChunk.fog_vertex + "\n}",
      fragmentShader:
        "uniform float uLight; varying vec3 vC; varying float vH;\n" + THREE.ShaderChunk.fog_pars_fragment +
        "\nvoid main(){ vec3 c=mix(vC*0.85, vC*1.12+vec3(0.06,0.06,0.0), smoothstep(0.1,0.95,vH)) * uLight; gl_FragColor=vec4(c,1.0);\n" +
        THREE.ShaderChunk.fog_fragment + "\n}",
    });
    mat.userData.noOcclusion = true;
    mat.userData.keepLook = true;
    this.time = mat.uniforms.uTime;
    this.light = mat.uniforms.uLight;
    this.blades = new THREE.InstancedMesh(geo, mat, BLADES);
    this.blades.setColorAt(0, new THREE.Color());
    this.blades.frustumCulled = false;
    this.blades.count = 0;
    this.mesh.add(this.blades);

    const fmat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    fmat.userData.keepLook = true;
    fmat.userData.noOcclusion = true;
    this.flowers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.11, 0), fmat, FLOWERS);
    this.flowers.setColorAt(0, new THREE.Color());
    this.flowers.frustumCulled = false;
    this.flowers.count = 0;
    this.mesh.add(this.flowers);

    const PN = 220;
    this.pollenBase = new Float32Array(PN * 3);
    for (let i = 0; i < PN; i++) {
      this.pollenBase[i * 3] = (Math.random() - 0.5) * 40;
      this.pollenBase[i * 3 + 1] = 0.3 + Math.random() * 6;
      this.pollenBase[i * 3 + 2] = (Math.random() - 0.5) * 40;
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute("position", new THREE.BufferAttribute(this.pollenBase.slice(), 3));
    const pmat = new THREE.PointsMaterial({ color: 0xfffbe8, size: 0.14, transparent: true, opacity: 0.85 });
    pmat.userData.keepLook = true;
    pmat.userData.noOcclusion = true;
    this.pollen = new THREE.Points(pg, pmat);
    this.pollen.frustumCulled = false;
    this.mesh.add(this.pollen);
  }
  private light: { value: number };

  /** Call every frame: sways the grass, drifts the pollen, and replants around you when you've walked a bit.
   *  `light` dims it all at night (1 = day). */
  update(dt: number, x: number, z: number, isGrass: (tx: number, tz: number) => boolean, light = 1) {
    this.time.value += dt;
    this.light.value = light;
    (this.flowers.material as THREE.MeshBasicMaterial).color.setScalar(light);
    (this.pollen.material as THREE.PointsMaterial).opacity = 0.85 * light;
    // Pollen drifts with the wind around the player.
    const pa = this.pollen.geometry.attributes.position as THREE.BufferAttribute;
    const t = this.time.value;
    for (let i = 0; i < pa.count; i++) {
      const bx = this.pollenBase[i * 3];
      pa.setX(i, x + ((((bx + t * 1.6 + 20) % 40) + 40) % 40) - 20);
      pa.setY(i, this.pollenBase[i * 3 + 1] + Math.sin(t + i) * 0.4);
      pa.setZ(i, z + this.pollenBase[i * 3 + 2]);
    }
    pa.needsUpdate = true;

    if (Math.hypot(x - this.center.x, z - this.center.z) < 6) return;
    this.center = { x, z };
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const c = new THREE.Color();
    const greens = [0x79b456, 0x9ccb62, 0xb9da78, 0x6aa64e];
    const petals = [0xfff6dc, 0xf6d65a, 0xb9c6f6, 0xf4a8c0];
    let n = 0;
    let f = 0;
    // Same spots every time for the same place, so grass doesn't jump around.
    let seed = 1;
    const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let tz = Math.floor(z - RADIUS); tz <= z + RADIUS && n < BLADES; tz++) {
      for (let tx = Math.floor(x - RADIUS); tx <= x + RADIUS && n < BLADES; tx++) {
        if ((tx - x) ** 2 + (tz - z) ** 2 > RADIUS * RADIUS || !isGrass(tx, tz)) continue;
        seed = (Math.abs(tx * 73856093) ^ Math.abs(tz * 19349663)) % 2147483646 || 1;
        // Thicker in some patches, thinner in others.
        const thick = fbm(tx * 0.09 + 5, tz * 0.09);
        const per = 6 + Math.floor(thick * 10);
        for (let k = 0; k < per && n < BLADES; k++) {
          p.set(tx + rand(), -0.02, tz + rand());
          q.setFromAxisAngle(up, rand() * Math.PI * 2);
          const w = 0.45 + rand() * 0.5;
          s.set(w, w * (0.9 + rand() * 0.9) * (0.7 + thick * 0.6), w);
          m.compose(p, q, s);
          this.blades.setMatrixAt(n, m);
          this.blades.setColorAt(n, c.setHex(greens[Math.floor(rand() * greens.length)]));
          n++;
        }
        if (f < FLOWERS && rand() < 0.12) {
          p.set(tx + rand(), 0.55 + rand() * 0.25, tz + rand());
          m.compose(p, q.identity(), s.set(1, 1, 1));
          this.flowers.setMatrixAt(f, m);
          this.flowers.setColorAt(f, c.setHex(petals[Math.floor(rand() * petals.length)]));
          f++;
        }
      }
    }
    this.blades.count = n;
    this.flowers.count = f;
    this.blades.instanceMatrix.needsUpdate = true;
    if (this.blades.instanceColor) this.blades.instanceColor.needsUpdate = true;
    this.flowers.instanceMatrix.needsUpdate = true;
    if (this.flowers.instanceColor) this.flowers.instanceColor.needsUpdate = true;
  }
}
