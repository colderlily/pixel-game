import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { setOcclusionBox, tagObjectBox } from "./occlusion";

// Shared materials and a batcher that merges static blocks into a few big
// meshes (grouped by material and by map chunk, so off-screen chunks are
// skipped by the camera).

export interface MatOptions {
  emissive?: number;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  metalness?: number;
  roughness?: number;
}

const materials = new Map<string, THREE.MeshStandardMaterial>();

export function mat(color: number, options: MatOptions = {}): THREE.MeshStandardMaterial {
  const key = `${color}:${JSON.stringify(options)}`;
  let material = materials.get(key);
  if (!material) {
    material = new THREE.MeshStandardMaterial({
      color,
      roughness: options.roughness ?? 0.9,
      metalness: options.metalness ?? 0,
      // Smooth shading, so the rounded shapes look soft instead of blocky.
      flatShading: false,
      emissive: options.emissive ?? 0x000000,
      emissiveIntensity: options.emissiveIntensity ?? 1,
      transparent: options.transparent ?? false,
      opacity: options.opacity ?? 1,
    });
    materials.set(key, material);
  }
  return material;
}

export const unitBox = new THREE.BoxGeometry(1, 1, 1);
/** A box with soft rounded edges: people, animals, monsters, items and props are made of these. */
export const roundBox = new RoundedBoxGeometry(1, 1, 1, 1, 0.16);

/** A box mesh standing on y (its bottom), centered on x/z. */
export function boxMesh(
  w: number,
  h: number,
  d: number,
  color: number | THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  options: MatOptions = {},
): THREE.Mesh {
  const material = typeof color === "number" ? mat(color, options) : color;
  const mesh = new THREE.Mesh(roundBox, material);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

interface BatchEntry {
  material: THREE.Material;
  cast: boolean;
  geometries: THREE.BufferGeometry[];
  /** World bounds of the object each geometry belongs to (for see-through occluders). */
  boxes: THREE.Box3[];
}

interface OpenGroup {
  boxes: THREE.Box3[];
  parent: THREE.Object3D;
  childCount: number;
}

export interface BoxOptions extends MatOptions {
  cast?: boolean;
  rotY?: number;
  rotX?: number;
  rotZ?: number;
}

const tmpObject = new THREE.Object3D();

export class Batcher {
  private entries = new Map<string, BatchEntry>();
  private chunkSize: number;
  private openGroup?: OpenGroup;

  constructor(chunkSize = 24) {
    this.chunkSize = chunkSize;
  }

  private key(material: THREE.Material, cast: boolean, x: number, z: number) {
    const cx = Math.floor(x / this.chunkSize);
    const cz = Math.floor(z / this.chunkSize);
    return `${material.uuid}|${cast ? 1 : 0}|${cx},${cz}`;
  }

  /** Box standing on y (its bottom). */
  box(w: number, h: number, d: number, color: number, x: number, y: number, z: number, options: BoxOptions = {}) {
    tmpObject.position.set(x, y + h / 2, z);
    tmpObject.rotation.set(options.rotX ?? 0, options.rotY ?? 0, options.rotZ ?? 0);
    tmpObject.scale.set(w, h, d);
    tmpObject.updateMatrix();
    this.add(unitBox, mat(color, options), tmpObject.matrix, x, z, options.cast ?? true);
  }

  /** Any geometry, placed with a matrix. */
  add(geometry: THREE.BufferGeometry, material: THREE.Material, matrix: THREE.Matrix4, x: number, z: number, cast = true) {
    const key = this.key(material, cast, x, z);
    let entry = this.entries.get(key);
    if (!entry) {
      entry = { material, cast, geometries: [], boxes: [] };
      this.entries.set(key, entry);
    }
    const g = geometry.clone();
    if (!g.index) {
      // mergeGeometries needs every part indexed or none; index everything.
      const count = g.attributes.position.count;
      g.setIndex(Array.from({ length: count }, (_, i) => i));
    }
    g.applyMatrix4(matrix);
    // Keep only the attributes every batched geometry shares.
    for (const name of Object.keys(g.attributes)) {
      if (name !== "position" && name !== "normal") g.deleteAttribute(name);
    }
    g.computeBoundingBox();
    const box = g.boundingBox!.clone();
    entry.geometries.push(g);
    entry.boxes.push(box);
    this.openGroup?.boxes.push(box);
  }

  /**
   * Treat everything added from here to endGroup() as one object: batched
   * parts, plus any meshes added to `parent` meanwhile. When it stands
   * between the camera and the player, the whole object turns see-through.
   */
  beginGroup(parent: THREE.Object3D) {
    this.openGroup = { boxes: [], parent, childCount: parent.children.length };
  }

  endGroup() {
    const group = this.openGroup;
    this.openGroup = undefined;
    if (!group) return;
    const union = new THREE.Box3();
    for (const box of group.boxes) union.union(box);
    const extras = group.parent.children.slice(group.childCount).filter((child) => !child.userData.occSkip);
    for (const child of extras) {
      child.updateMatrixWorld(true);
      union.expandByObject(child);
    }
    for (const box of group.boxes) box.copy(union);
    for (const child of extras) tagObjectBox(child, union);
  }

  build(parent: THREE.Object3D) {
    for (const entry of this.entries.values()) {
      entry.geometries.forEach((g, i) => setOcclusionBox(g, entry.boxes[i]));
      const merged = mergeGeometries(entry.geometries);
      for (const g of entry.geometries) g.dispose();
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, entry.material);
      mesh.castShadow = entry.cast;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      parent.add(mesh);
    }
    this.entries.clear();
  }
}

/** A flat sign with pixel-style text, facing the camera's side (+z). */
export function textSign(text: string, width: number, height: number, background: string, color: string): THREE.Mesh {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = Math.round((256 * height) / width);
  const ctx = canvas.getContext("2d")!;
  let size = Math.floor(canvas.height * 0.6);
  ctx.font = `bold ${size}px monospace`;
  const room = canvas.width * 0.94;
  const wide = ctx.measureText(text).width;
  if (wide > room) {
    // Too many words: make the letters smaller so they all fit (and draw the sign sharper, so you can still read them).
    canvas.width *= 2;
    canvas.height *= 2;
    size = Math.floor((size * 2 * room) / wide);
  }
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = color;
  ctx.font = `bold ${size}px monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({ map: texture, roughness: 1 }));
  mesh.castShadow = false;
  return mesh;
}
