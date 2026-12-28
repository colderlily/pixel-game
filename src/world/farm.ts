import * as THREE from "three";
import { boxMesh } from "../render/voxel";

// Carrot patches you plant yourself. Each one grows through 3 stages, then it's ripe.
// Growth only counts while you're out in the world, and rain makes it go twice as fast.

/** Seconds of growing until a carrot is ripe. */
export const GROW_SECONDS = 150;
export const MAX_CROPS = 60;

export interface CropSave {
  x: number;
  z: number;
  grown: number;
}

interface Crop extends CropSave {
  root: THREE.Group;
  stage: number;
}

export class Farm {
  private group = new THREE.Group();
  private crops: Crop[] = [];

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
  }

  get count(): number {
    return this.crops.length;
  }

  /** The crop on this tile, if any. */
  at(tx: number, tz: number): Crop | undefined {
    return this.crops.find((c) => c.x === tx && c.z === tz);
  }

  /** The nearest crop within reach of a spot. */
  nearest(px: number, pz: number, reach = 1.4): Crop | undefined {
    let best: Crop | undefined;
    let bestD = reach * reach;
    for (const c of this.crops) {
      const d = (c.x + 0.5 - px) ** 2 + (c.z + 0.5 - pz) ** 2;
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  isRipe(c: Crop): boolean {
    return c.grown >= GROW_SECONDS;
  }

  plant(tx: number, tz: number, grown = 0): void {
    const root = new THREE.Group();
    root.position.set(tx + 0.5, 0, tz + 0.5);
    this.group.add(root);
    const crop: Crop = { x: tx, z: tz, grown, root, stage: -1 };
    this.crops.push(crop);
    this.redraw(crop);
  }

  /** Pick a crop (it's gone afterwards). */
  harvest(c: Crop): void {
    this.group.remove(c.root);
    this.crops = this.crops.filter((x) => x !== c);
  }

  update(dt: number, raining: boolean) {
    const speed = raining ? 2 : 1;
    for (const c of this.crops) {
      if (c.grown < GROW_SECONDS) {
        c.grown = Math.min(GROW_SECONDS, c.grown + dt * speed);
        this.redraw(c);
      }
    }
  }

  private redraw(c: Crop) {
    const stage = c.grown >= GROW_SECONDS ? 3 : Math.floor((c.grown / GROW_SECONDS) * 3);
    if (stage === c.stage) return;
    c.stage = stage;
    c.root.clear();
    // A patch of dark soil under every crop.
    c.root.add(boxMesh(0.9, 0.06, 0.9, 0x5a3b22, 0, 0.03, 0));
    c.root.add(boxMesh(0.7, 0.03, 0.12, 0x4a2f1a, 0, 0.07, -0.2));
    c.root.add(boxMesh(0.7, 0.03, 0.12, 0x4a2f1a, 0, 0.07, 0.2));
    const leaf = 0x4caf50;
    if (stage === 0) {
      c.root.add(boxMesh(0.06, 0.12, 0.06, leaf, 0, 0.12, 0));
    } else if (stage === 1) {
      c.root.add(boxMesh(0.06, 0.25, 0.06, leaf, -0.05, 0.18, 0));
      c.root.add(boxMesh(0.06, 0.22, 0.06, leaf, 0.06, 0.16, 0.02));
    } else if (stage === 2) {
      for (const [x, z, h] of [[-0.08, 0, 0.38], [0.06, 0.04, 0.42], [0, -0.07, 0.34]]) c.root.add(boxMesh(0.07, h, 0.07, leaf, x, 0.06 + h / 2, z));
    } else {
      // Ripe: big bushy leaves and an orange carrot top poking out.
      for (const [x, z, h] of [[-0.1, 0, 0.5], [0.08, 0.05, 0.55], [0, -0.09, 0.45], [0.02, 0.1, 0.4]]) c.root.add(boxMesh(0.08, h, 0.08, 0x5cc060, x, 0.06 + h / 2, z));
      c.root.add(boxMesh(0.22, 0.14, 0.22, 0xff8a2a, 0, 0.1, 0));
    }
  }

  save(): CropSave[] {
    return this.crops.map((c) => ({ x: c.x, z: c.z, grown: Math.round(c.grown) }));
  }

  load(list: unknown) {
    for (const c of this.crops) this.group.remove(c.root);
    this.crops = [];
    if (!Array.isArray(list)) return;
    for (const c of list.slice(0, MAX_CROPS)) {
      if (typeof c?.x === "number" && typeof c?.z === "number" && Number.isFinite(c.x) && Number.isFinite(c.z)) {
        this.plant(Math.floor(c.x), Math.floor(c.z), typeof c.grown === "number" && Number.isFinite(c.grown) ? Math.max(0, c.grown) : 0);
      }
    }
  }
}
