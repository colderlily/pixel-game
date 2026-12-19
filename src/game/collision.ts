// Box collision on the ground plane (x/z), with a spatial grid for speed.
// Characters are treated as small squares of half-size `radius`.

export interface Solid {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
  enabled: boolean;
  /** Blocks villagers and monsters but lets the player through (e.g. the balcony stairs). */
  othersOnly?: boolean;
}

const CELL = 8;

export class Collision {
  private cells = new Map<number, Solid[]>();
  private bounds: { minX: number; minZ: number; maxX: number; maxZ: number };
  private blocked: (x: number, z: number) => boolean;

  constructor(
    bounds: { minX: number; minZ: number; maxX: number; maxZ: number },
    blocked: (x: number, z: number) => boolean = () => false,
  ) {
    this.bounds = bounds;
    this.blocked = blocked;
  }

  private cellKey(cx: number, cz: number) {
    return (cx + 512) * 4096 + (cz + 512);
  }

  /** Add a solid box given by its center and full size. */
  add(cx: number, cz: number, width: number, depth: number): Solid {
    const solid: Solid = {
      minX: cx - width / 2,
      minZ: cz - depth / 2,
      maxX: cx + width / 2,
      maxZ: cz + depth / 2,
      enabled: true,
    };
    for (let gx = Math.floor(solid.minX / CELL); gx <= Math.floor(solid.maxX / CELL); gx++) {
      for (let gz = Math.floor(solid.minZ / CELL); gz <= Math.floor(solid.maxZ / CELL); gz++) {
        const key = this.cellKey(gx, gz);
        let list = this.cells.get(key);
        if (!list) {
          list = [];
          this.cells.set(key, list);
        }
        list.push(solid);
      }
    }
    return solid;
  }

  private nearby(x: number, z: number, radius: number): Set<Solid> {
    const found = new Set<Solid>();
    for (let gx = Math.floor((x - radius - 1) / CELL); gx <= Math.floor((x + radius + 1) / CELL); gx++) {
      for (let gz = Math.floor((z - radius - 1) / CELL); gz <= Math.floor((z + radius + 1) / CELL); gz++) {
        const list = this.cells.get(this.cellKey(gx, gz));
        if (list) for (const solid of list) if (solid.enabled) found.add(solid);
      }
    }
    return found;
  }

  hits(x: number, z: number, radius: number, isPlayer = false): boolean {
    if (this.blocked(x, z)) return true;
    for (const s of this.nearby(x, z, radius)) {
      if (isPlayer && s.othersOnly) continue;
      if (x + radius > s.minX && x - radius < s.maxX && z + radius > s.minZ && z - radius < s.maxZ) return true;
    }
    return false;
  }

  /** Only walls, houses, trees and the like (not water): something you could climb. */
  hitsSolid(x: number, z: number, radius: number): boolean {
    for (const s of this.nearby(x, z, radius)) {
      if (s.othersOnly) continue;
      if (x + radius > s.minX && x - radius < s.maxX && z + radius > s.minZ && z - radius < s.maxZ) return true;
    }
    return false;
  }

  /** The middle of the closest dry tile (up to 10 tiles away), or undefined. */
  private nearestOpen(x: number, z: number): { x: number; z: number } | undefined {
    const tx = Math.floor(x);
    const tz = Math.floor(z);
    for (let r = 1; r <= 10; r++) {
      let best: { x: number; z: number } | undefined;
      let bestD = Infinity;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const cx = tx + dx + 0.5;
        const cz = tz + dz + 0.5;
        if (this.blocked(cx, cz)) continue;
        const d = Math.hypot(cx - x, cz - z);
        if (d < bestD) {
          bestD = d;
          best = { x: cx, z: cz };
        }
      }
      if (best) return best;
    }
    return undefined;
  }

  /** Move a point by (dx, dz), sliding along anything solid. Returns true if blocked. */
  move(pos: { x: number; z: number }, dx: number, dz: number, radius: number, isPlayer = false): boolean {
    let blocked = false;
    const b = this.bounds;
    if (this.blocked(pos.x, pos.z)) {
      // In the water (knocked in, or spawned there): head straight back to the nearest land instead of wandering the sea.
      const land = this.nearestOpen(pos.x, pos.z);
      if (land) {
        const step = Math.max(Math.hypot(dx, dz), 0.04);
        const lx = land.x - pos.x;
        const lz = land.z - pos.z;
        const len = Math.hypot(lx, lz) || 1;
        pos.x += (lx / len) * Math.min(step, len);
        pos.z += (lz / len) * Math.min(step, len);
        return true;
      }
    }
    if (this.hits(pos.x, pos.z, radius, isPlayer)) {
      // Already overlapping something (e.g. spawned inside it): let it walk out.
      pos.x = Math.min(b.maxX - radius, Math.max(b.minX + radius, pos.x + dx));
      pos.z = Math.min(b.maxZ - radius, Math.max(b.minZ + radius, pos.z + dz));
      return false;
    }
    // Small steps keep fast movers (thrown rocks, knockback) from tunnelling.
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / (radius * 0.9)));
    for (let i = 0; i < steps; i++) {
      const nx = Math.min(b.maxX - radius, Math.max(b.minX + radius, pos.x + dx / steps));
      if (!this.hits(nx, pos.z, radius, isPlayer)) pos.x = nx;
      else blocked = true;
      const nz = Math.min(b.maxZ - radius, Math.max(b.minZ + radius, pos.z + dz / steps));
      if (!this.hits(pos.x, nz, radius, isPlayer)) pos.z = nz;
      else blocked = true;
    }
    return blocked;
  }
}
