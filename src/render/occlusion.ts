import * as THREE from "three";

// See-through occluders: when a tree, house or other object stands between
// the camera and the player, the whole object disappears (its shadow stays,
// because shadow maps are drawn with separate depth materials that are not
// patched). It comes back as soon as the player steps out in front of it.
//
// Static scenery is merged into big batched meshes, so the shader cannot see
// objects. Instead every vertex carries the world-space bounding box of the
// object it belongs to (occBoxMin / occBoxMax). The vertex shader tests the
// line from the camera to the player against that box; every vertex of an
// object gets the same answer, so the whole object hides together.
// Meshes without the attributes (characters, pickups) read zeros and are
// never hidden.

export const occlusion = {
  target: { value: new THREE.Vector3() },
  camera: { value: new THREE.Vector3() },
  strength: { value: 1 },
  /** Flat direction the camera looks (x, z), so "behind" works when the camera is turned. */
  forward: { value: new THREE.Vector2(0, -1) },
};

/** The test line stops this far short of the player, so things right behind them never hide. */
const PLAYER_MARGIN = 0.55;
/** Objects no taller than this (ground, paths, water) never hide. */
const MIN_HEIGHT = 0.18;
/** Boxes are grown by this much so the line doesn't graze past thin edges. */
const PAD = 0.05;
/** The player must be this far inside an object's left and right edges (roof overhangs and eaves). */
const SIDE_INSET = 0.3;
/** The player must be this far back from an object's front face. */
const FRONT_INSET = 0.2;

const vertexDecl = /* glsl */ `
attribute vec3 occBoxMin;
attribute vec3 occBoxMax;
uniform vec3 occTarget;
uniform vec3 occCamera;
uniform float occStrength;
uniform vec2 occForward;
varying float vOccHide;

float occSegmentHitsBox(vec3 p0, vec3 p1, vec3 bmin, vec3 bmax) {
  vec3 d = p1 - p0;
  float tmin = 0.0;
  float tmax = 1.0;
  for (int i = 0; i < 3; i++) {
    if (abs(d[i]) < 1e-5) {
      if (p0[i] < bmin[i] || p0[i] > bmax[i]) return 0.0;
    } else {
      float t1 = (bmin[i] - p0[i]) / d[i];
      float t2 = (bmax[i] - p0[i]) / d[i];
      tmin = max(tmin, min(t1, t2));
      tmax = min(tmax, max(t1, t2));
    }
  }
  return tmin <= tmax ? 1.0 : 0.0;
}
`;

const vertexBody = /* glsl */ `
vOccHide = 0.0;
// Only when the player is really behind it, seen from the camera: within its
// left-right span and further back than its front face. Standing beside or in
// front of it never hides it. (Works for any camera turn via occForward.)
vec2 occF = occForward;
vec2 occR = vec2(-occF.y, occF.x);
vec2 occC = (occBoxMin.xz + occBoxMax.xz) * 0.5;
vec2 occE = (occBoxMax.xz - occBoxMin.xz) * 0.5;
vec2 occP = occTarget.xz - occC;
float occSide = abs(occR.x) * occE.x + abs(occR.y) * occE.y;
float occDepth = abs(occF.x) * occE.x + abs(occF.y) * occE.y;
bool occBehind =
  abs(dot(occP, occR)) < occSide - ${SIDE_INSET.toFixed(3)} &&
  dot(occP, occF) > -occDepth + ${FRONT_INSET.toFixed(3)};
if (occStrength > 0.0 && occBehind && occBoxMax.y > ${MIN_HEIGHT.toFixed(3)}) {
  vec3 occDir = occTarget - occCamera;
  float occLen = length(occDir);
  vec3 occEnd = occTarget - occDir / occLen * ${PLAYER_MARGIN.toFixed(3)};
  vec3 occPad = vec3(${PAD.toFixed(3)});
  vOccHide = occSegmentHitsBox(occCamera, occEnd, occBoxMin - occPad, occBoxMax + occPad);
}
`;

const fragmentDecl = /* glsl */ `
varying float vOccHide;
`;

const fragmentBody = /* glsl */ `
if (vOccHide > 0.5) discard;
`;

let installed = false;

/**
 * Patch every built-in material once, globally, through Material.onBeforeCompile.
 * Shadow-map materials are left alone so shadows stay solid.
 */
export function installOcclusionFade() {
  if (installed) return;
  installed = true;
  THREE.Material.prototype.onBeforeCompile = function (this: THREE.Material, shader: THREE.WebGLProgramParametersWithUniforms) {
    const self = this as THREE.Material & { isMeshDepthMaterial?: boolean; isMeshDistanceMaterial?: boolean };
    if (self.isMeshDepthMaterial || self.isMeshDistanceMaterial || this.userData.noOcclusion) return;
    if (!shader.vertexShader.includes("#include <project_vertex>")) return;
    if (!shader.fragmentShader.includes("#include <clipping_planes_fragment>")) return;
    shader.uniforms.occTarget = occlusion.target;
    shader.uniforms.occCamera = occlusion.camera;
    shader.uniforms.occStrength = occlusion.strength;
    shader.uniforms.occForward = occlusion.forward;
    shader.vertexShader = vertexDecl + shader.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>\n${vertexBody}`);
    shader.fragmentShader = fragmentDecl + shader.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${fragmentBody}`);
  };
}

/** Give every vertex of `geometry` the same object bounds. */
export function setOcclusionBox(geometry: THREE.BufferGeometry, box: THREE.Box3) {
  const count = geometry.attributes.position.count;
  const min = new Float32Array(count * 3);
  const max = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    box.min.toArray(min, i * 3);
    box.max.toArray(max, i * 3);
  }
  geometry.setAttribute("occBoxMin", new THREE.BufferAttribute(min, 3));
  geometry.setAttribute("occBoxMax", new THREE.BufferAttribute(max, 3));
}

const tagged = new WeakSet<THREE.Mesh>();

function tagMesh(mesh: THREE.Mesh, box: THREE.Box3) {
  // Geometry is often shared (every boxMesh uses one unit box), so give this mesh its own copy.
  if (!tagged.has(mesh)) mesh.geometry = mesh.geometry.clone();
  tagged.add(mesh);
  setOcclusionBox(mesh.geometry, box);
}

/** Every mesh under `root` hides together, as one object with bounds `box`. */
export function tagObjectBox(root: THREE.Object3D, box: THREE.Box3) {
  root.traverse((child) => {
    if (child instanceof THREE.Mesh && !(child instanceof THREE.InstancedMesh && child.userData.occInstanced)) tagMesh(child, box);
  });
}

/**
 * Tag each static object under `root` that has no bounds yet with its own.
 * Skips anything (and everything inside anything) marked userData.occSkip.
 */
export function tagStaticScenery(root: THREE.Object3D) {
  const visit = (object: THREE.Object3D) => {
    if (object.userData.occSkip) return;
    if (object instanceof THREE.Mesh && !object.geometry.getAttribute("occBoxMin") && !object.userData.occInstanced) {
      object.updateMatrixWorld(true);
      tagMesh(object, new THREE.Box3().setFromObject(object));
    }
    for (const child of object.children) visit(child);
  };
  visit(root);
}

/** Call once per frame after the camera has moved. */
export function updateOcclusion(camera: THREE.Camera, playerX: number, playerZ: number, enabled = true, playerY = 0) {
  occlusion.camera.value.copy(camera.position);
  occlusion.target.value.set(playerX, playerY + 0.9, playerZ);
  occlusion.strength.value = enabled ? 1 : 0;
  const fx = occlusion.target.value.x - camera.position.x;
  const fz = occlusion.target.value.z - camera.position.z;
  const len = Math.hypot(fx, fz);
  if (len > 1e-3) occlusion.forward.value.set(fx / len, fz / len);
}
