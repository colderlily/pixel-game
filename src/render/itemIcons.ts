import * as THREE from "three";
import type { InventoryItemId } from "../inventory";
import { buildItem, buildShield } from "./models";
import { boxMesh } from "./voxel";

/** A chest plate, for the armor slot (the player wears armor rather than holding it). */
function buildArmorIcon(): THREE.Group {
  const g = new THREE.Group();
  const steel = 0x9aa6ad;
  g.add(boxMesh(0.62, 0.62, 0.22, steel, 0, -0.35, 0));
  g.add(boxMesh(0.24, 0.2, 0.22, steel, -0.36, 0.08, 0));
  g.add(boxMesh(0.24, 0.2, 0.22, steel, 0.36, 0.08, 0));
  g.add(boxMesh(0.5, 0.06, 0.24, 0xd6a832, 0, -0.08, 0));
  g.add(boxMesh(0.07, 0.5, 0.24, 0xd6a832, 0, -0.32, 0));
  return g;
}

/** Long tools are drawn diagonally; flat ones are turned to face the camera. */
const TILT: Partial<Record<InventoryItemId, { y: number; z: number }>> = {
  sword: { y: 0.35, z: -Math.PI / 4 },
  axe: { y: Math.PI / 2 + 0.35, z: -Math.PI / 4 },
  pickaxe: { y: Math.PI / 2 + 0.35, z: -Math.PI / 4 },
  fishingRod: { y: 0.35, z: -Math.PI / 4 },
  bow: { y: Math.PI / 2, z: -Math.PI / 4 },
  shield: { y: Math.PI / 2 + 0.4, z: 0 },
  fish: { y: Math.PI / 2, z: 0.3 },
};

/**
 * Pictures of each item made from the same 3D models the hero holds, so the
 * item bar shows what the weapon really looks like. Returns image URLs.
 */
export function renderItemIcons(ids: readonly InventoryItemId[]): Partial<Record<InventoryItemId, string>> {
  const icons: Partial<Record<InventoryItemId, string>> = {};
  let renderer: THREE.WebGLRenderer | undefined;
  try {
    const size = 96;
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(size, size, false);
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 2.2));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(2, 3, 4);
    scene.add(sun);
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
    camera.position.set(0, 0, 6);
    camera.lookAt(0, 0, 0);

    for (const id of ids) {
      const model = id === "shield" ? buildShield() : id === "armor" ? buildArmorIcon() : buildItem(id);
      const pivot = new THREE.Group();
      const tilt = TILT[id] ?? { y: 0.5, z: 0 };
      model.rotation.set(0.25, tilt.y, 0);
      pivot.add(model);
      pivot.rotation.z = tilt.z;
      pivot.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(pivot);
      const sizeV = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const scale = 1.6 / Math.max(sizeV.x, sizeV.y, 0.001);
      pivot.scale.setScalar(scale);
      pivot.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
      scene.add(pivot);
      renderer.render(scene, camera);
      icons[id] = renderer.domElement.toDataURL("image/png");
      scene.remove(pivot);
    }
  } catch (error) {
    console.warn("Could not draw item pictures; the item bar will show names only.", error);
  } finally {
    renderer?.dispose();
    renderer?.forceContextLoss();
  }
  return icons;
}
