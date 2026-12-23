// The levels of Ninja Cat. Each one is built with the little kit of parts below.
// Forward is -z. Distances: a jump goes about 6 m forward and 2.3 m up, a double jump about 4 m up,
// a dash adds about 3.5 m. A wall shaft (two walls 3 m apart) lets you wall jump as high as you like.

export type V3 = [number, number, number];

export interface Kit {
  start(x: number, top: number, z: number): void;
  /** A solid block whose top is at `top`. It reaches down `h` meters. */
  box(x: number, top: number, z: number, w: number, d: number, h?: number, color?: number): void;
  /** A thin tall wall: good for wall jumping. */
  wall(x: number, top: number, z: number, w: number, d: number, h: number): void;
  /** A platform that glides back and forth by (dx, dy, dz) every `period` seconds. */
  mover(x: number, top: number, z: number, w: number, d: number, dx: number, dy: number, dz: number, period: number): void;
  crate(x: number, top: number, z: number): void;
  dog(x: number, top: number, z: number, x2: number, z2: number): void;
  fish(a: V3, b: V3, n: number): void;
  bell(x: number, y: number, z: number): void;
  check(x: number, top: number, z: number): void;
  scroll(x: number, top: number, z: number): void;
  hint(x: number, top: number, z: number, text: string, r?: number): void;
  lantern(x: number, top: number, z: number): void;
  bamboo(x: number, top: number, z: number, h: number): void;
  boss(x: number, top: number, z: number): void;
}

export interface Theme { sky: number; horizon: number; fog: number; top: number; side: number; wall: number; moon: number; snow?: boolean; petals?: number }

export interface Level { name: string; emoji: string; theme: Theme; killY: number; build(k: Kit): void }

const NIGHT: Theme = { sky: 0x0a1030, horizon: 0x3a3a7a, fog: 0x1a2050, top: 0x8a3a3a, side: 0x4a3a4a, wall: 0xd8d0c0, moon: 0xfff2c8 };


// --- Built levels ---------------------------------------------------------------------------------
// These levels are snapped together from pieces that are always possible to beat.

type Piece = "gap" | "steps" | "plaza" | "shaft" | "mover" | "ride" | "lift" | "dash" | "bridge" | "market" | "zigzag" | "pillars" | "gauntlet";
interface Cursor { x: number; top: number; edge: number }

function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function built(name: string, emoji: string, theme: Theme, pieces: Piece[], seed: number, shaftH = 8): Level {
  return {
    name, emoji, theme, killY: -12,
    build(k) {
      const r = rng(seed);
      // How hard this level is, from 0 (level 10) to 1 (level 70): the seed is the level number.
      const d = Math.min(1, Math.max(0, (seed - 10) / 60));
      const extraDog = (chance: number) => d > chance;
      const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
      const c: Cursor = { x: 0, top: 0, edge: -4 };
      k.start(0, 0, 2);
      k.box(0, 0, 0, 8, 8);
      k.lantern(-3.5, 0, 3.5); k.lantern(3.5, 0, 3.5);
      k.hint(0, 0, 1.5, `${emoji} ${name}! Find the 3 gold balls and the secret scroll.`, 3);
      const spots: (() => void)[] = [];
      const fishLine = (x: number, y: number, z0: number, z1: number, n: number) => k.fish([x, y + 0.8, z0], [x, y + 0.8, z1], n);
      pieces.forEach((p, i) => {
        // Harder levels have fewer checkpoints.
        const cp = (x: number, top: number, z: number) => { if (i % (d > 0.6 ? 3 : 2) === 1 || p === "plaza" || p === "market") k.check(x, top, z); };
        const top = c.top;
        if (p === "gap") {
          const g = 2 + r() * 1.5 + d * 1.2, rise = c.top <= 0 ? pick([0, 1, 1.5]) : pick([-1, 0, 1, 1.5]);
          const zc = c.edge - g - 3, nt = top + rise, side = pick([-1, 1]), x = c.x;
          const size = 6 - d * 2.2;
          k.box(x, nt, zc, size, size);
          fishLine(x, nt, zc + 1.5, zc - 1.5, 3);
          cp(x, nt, zc + 2);
          spots.push(() => { k.box(x + side * 6.5, nt + 2, zc, 2, 2); k.bell(x + side * 6.5, nt + 3, zc); });
          c.top = nt; c.edge = zc - 3;
        } else if (p === "steps") {
          let z = c.edge, t = top, x = c.x, mid: [number, number, number] = [0, 0, 0];
          for (let s = 0; s < 3; s++) {
            x = c.x + pick([-2.5, 0, 2.5]); t += 1; z -= 2 + 1.5;
            k.box(x, t, z, 3 - d * 0.9, 3 - d * 0.9);
            if (s === 1) mid = [x, t, z];
            z -= 1.5;
          }
          fishLine(mid[0], mid[1], mid[2], mid[2], 1);
          spots.push(() => k.bell(mid[0], mid[1] + 2.2, mid[2]));
          c.x = x; c.top = t; c.edge = z;
        } else if (p === "plaza") {
          const near = c.edge - 2, x = c.x;
          k.box(x, top, near - 8, 14, 16);
          cp(x, top, near - 1);
          k.dog(x - 5, top, near - 4, x + 5, near - 4);
          k.dog(x + 5, top, near - 12, x - 5, near - 12);
          if (extraDog(0.35)) k.dog(x - 6, top, near - 2, x - 6, near - 14);
          if (extraDog(0.7)) k.dog(x + 6, top, near - 14, x + 6, near - 2);
          k.crate(x + 1, top, near - 8); k.crate(x + 4, top, near - 8); k.crate(x - 2, top, near - 1.6); k.crate(x + 2.5, top, near - 14.5);
          fishLine(x + 6, top, near - 2, near - 14, 5);
          for (const [lx, lz] of [[-6.5, -0.5], [6.5, -0.5], [-6.5, -15.5], [6.5, -15.5]]) k.lantern(x + lx, top, near + lz);
          spots.push(() => { k.box(x - 5, top + 3.5, near - 8, 3, 3); k.bell(x - 5, top + 4.5, near - 8); });
          c.edge = near - 16;
        } else if (p === "shaft") {
          const H = shaftH + Math.floor(r() * 3), x = c.x, e = c.edge;
          k.box(x, top, e - 3, 10, 6);
          k.wall(x, top + H, e - 2.7, 4, 0.6, H);
          k.wall(x, top + H, e - 10, 10, 8, H + 20);
          k.hint(x + 3.5, top, e - 1, "Wall jump up! Go behind the post and press jump each time you touch a wall.", 2);
          k.check(x, top + H, e - 7.5);
          k.dog(x - 3, top + H, e - 11.5, x + 3, e - 11.5);
          if (extraDog(0.55)) k.dog(x + 3.5, top + H, e - 8, x + 3.5, e - 13);
          fishLine(x - 3.5, top + H, e - 7, e - 13, 3);
          spots.push(() => k.bell(x, top + H * 0.6, e - 4.5));
          c.top = top + H; c.edge = e - 14;
        } else if (p === "mover") {
          const m = c.edge - 4, dx = pick([-5, 5]), x = c.x;
          k.mover(x, top, m, 3 - d * 0.7, 3 - d * 0.7, dx, 0, 0, 3.5 * (1 - d * 0.3));
          const zc = m - 1.5 - 3 - 2;
          k.box(x + dx, top, zc, 4, 4);
          cp(x + dx, top, zc);
          spots.push(() => k.bell(x + dx / 2, top + 1.6, m));
          c.x = x + dx; c.edge = zc - 2;
        } else if (p === "ride") {
          const m = c.edge - 4, x = c.x;
          k.mover(x, top, m, 3 - d * 0.7, 3 - d * 0.7, 0, 0, -6, 4 * (1 - d * 0.3));
          const zc = m - 8.5 - 3;
          k.box(x, top, zc, 6, 6);
          cp(x, top, zc + 2);
          spots.push(() => k.bell(x, top + 1.6, m - 3));
          c.edge = zc - 3;
        } else if (p === "lift") {
          const m = c.edge - 4, x = c.x;
          k.mover(x, top, m, 3 - d * 0.7, 3 - d * 0.7, 0, 4, 0, 3.5 * (1 - d * 0.3));
          const zc = m - 4 - 3;
          k.box(x, top + 4, zc, 6, 6);
          cp(x, top + 4, zc + 2);
          spots.push(() => k.bell(x + 2.5, top + 5.8, m));
          c.top = top + 4; c.edge = zc - 3;
        } else if (p === "dash") {
          const e = c.edge, zc = e - 5 - d * 1.5 - 2, x = c.x;
          k.box(x, top, zc, 4 - d, 4 - d);
          k.hint(x, top, e + 1, "Big gap! Double jump, and dash with Shift (💨 on a phone).", 2);
          spots.push(() => k.bell(x, top + 2.2, e - 2.5));
          c.edge = zc - 2;
        } else if (p === "bridge") {
          const near = c.edge - 1.5, x = c.x;
          k.box(x, top, near - 7, 3 - d * 0.8, 14);
          cp(x, top, near - 0.8);
          k.dog(x, top, near - 3, x, near - 12);
          if (extraDog(0.5)) k.dog(x, top, near - 12.5, x, near - 4);
          fishLine(x, top, near - 2, near - 12, 4);
          spots.push(() => { k.box(x + 4.5, top + 1.5, near - 7, 2, 2); k.bell(x + 4.5, top + 2.5, near - 7); });
          c.edge = near - 14;
        } else if (p === "market") {
          const near = c.edge - 2, x = c.x;
          k.box(x, top, near - 15, 14, 30);
          k.box(x - 8, top + 3, near - 15, 3, 24);
          k.box(x + 8, top + 3, near - 15, 3, 24);
          cp(x, top, near - 1);
          k.dog(x - 5, top, near - 7, x + 5, near - 7);
          k.dog(x + 5, top, near - 15, x - 5, near - 15);
          k.dog(x - 5, top, near - 23, x + 5, near - 23);
          if (extraDog(0.5)) k.dog(x + 8, top + 3, near - 5, x + 8, near - 25);
          for (const [cx, cz] of [[-3, -11], [3, -11], [0, -19], [-4, -19], [4, -3], [-3, -27]]) k.crate(x + cx, top, near + cz);
          fishLine(x - 8, top + 3, near - 5, near - 25, 6);
          spots.push(() => k.bell(x + 8, top + 4, near - 15));
          c.edge = near - 30;
        } else if (p === "zigzag") {
          // Four little roofs, hopping left, right, left, right.
          let z = c.edge, x = c.x, third: V3 = [0, 0, 0];
          for (let s = 0; s < 4; s++) {
            x = c.x + (s % 2 === 0 ? -3 : 3); z -= 2.5 + 1.5;
            k.box(x, top, z, 3 - d * 0.9, 3 - d * 0.9);
            if (s === 1) fishLine(x, top, z, z, 1);
            if (s === 2) third = [x, top, z];
            z -= 1.5;
          }
          cp(x, top, z + 1.5);
          spots.push(() => k.bell(third[0], third[1] + 2.2, third[2]));
          c.x = x; c.edge = z;
        } else if (p === "pillars") {
          // Skinny pillars: careful hops!
          let z = c.edge, t = top;
          const x = c.x, rises = [0.5, 0.5, 0, -0.5, 0.5];
          let mid: V3 = [0, 0, 0];
          rises.forEach((rise, s) => {
            const ps = 1.6 - d * 0.4;
            t += rise; z -= 2.5 + d * 0.8 + ps / 2;
            k.box(x, t, z, ps, ps, 12);
            if (s === 2) mid = [x, t, z];
            z -= ps / 2;
          });
          k.hint(x, top, c.edge + 1, "Skinny pillars! Little hops, and watch your shadow.", 2);
          const zc = z - 2.5 - 2.5;
          k.box(x, t, zc, 5, 5);
          cp(x, t, zc + 1);
          fishLine(x, t, zc + 1.5, zc - 1.5, 2);
          spots.push(() => k.bell(mid[0], mid[1] + 2.2, mid[2]));
          c.top = t; c.edge = zc - 2.5;
        } else if (p === "gauntlet") {
          // A long street with guards walking across it. Hide behind the crates!
          const near = c.edge - 2, x = c.x;
          k.box(x, top, near - 12, 10, 24);
          cp(x, top, near - 1);
          k.dog(x - 3.5, top, near - 5, x + 3.5, near - 5);
          k.dog(x + 3.5, top, near - 12, x - 3.5, near - 12);
          k.dog(x - 3.5, top, near - 19, x + 3.5, near - 19);
          if (extraDog(0.4)) k.dog(x + 4, top, near - 2, x + 4, near - 22);
          if (extraDog(0.75)) k.dog(x - 4, top, near - 22, x - 4, near - 2);
          for (const [cx, cz] of [[-2, -3], [2.5, -8.5], [-2.5, -8.5], [0, -15.5], [3, -21.5], [-3, -21.5]]) k.crate(x + cx, top, near + cz);
          fishLine(x - 4, top, near - 2, near - 22, 5);
          for (const [lx, lz] of [[-4.5, -0.5], [4.5, -0.5], [-4.5, -23.5], [4.5, -23.5]]) k.lantern(x + lx, top, near + lz);
          spots.push(() => { k.box(x + 7.5, top + 2, near - 12, 2, 2); k.bell(x + 7.5, top + 3, near - 12); });
          c.edge = near - 24;
        }
      });
      // Three gold balls, spread out over the level.
      const n = spots.length;
      const chosen = new Set([Math.floor(n / 6), Math.floor(n / 2), Math.floor((5 * n) / 6)]);
      for (let j = 0; chosen.size < 3 && j < n; j++) chosen.add(j);
      [...chosen].sort((a, b) => a - b).forEach((j) => spots[j]());
      // The end, with the scroll.
      const zc = c.edge - 2 - 4;
      k.box(c.x, c.top, zc, 8, 8);
      k.lantern(c.x - 3.5, c.top, zc + 3.5); k.lantern(c.x + 3.5, c.top, zc + 3.5);
      k.scroll(c.x, c.top, zc - 2);
    },
  };
}

const MORE: Level[] = [
  built("Autumn Maples", "🍁", { sky: 0x1a0e10, horizon: 0x8a4a2a, fog: 0x3a2018, top: 0xd86a2a, side: 0x5a3a2a, wall: 0xe8c89a, moon: 0xffd8a0, petals: 0xff7a2a }, ["gap", "steps", "plaza", "shaft", "mover", "gap"], 11, 6),
  built("Moonlit Harbor", "⚓", { sky: 0x08142a, horizon: 0x2a4a7a, fog: 0x142440, top: 0x8a6a4a, side: 0x4a3a2a, wall: 0xc8b89a, moon: 0xf0f4ff }, ["gap", "ride", "bridge", "plaza", "lift", "gap", "shaft"], 12, 7),
  built("Sakura Hills", "🌸", { sky: 0x1a1030, horizon: 0x8a5a8a, fog: 0x3a2a48, top: 0xf0a8c8, side: 0x5a4a3a, wall: 0xf8e8f0, moon: 0xfff0f8, petals: 0xffb8d8 }, ["steps", "plaza", "gap", "shaft", "mover", "dash", "bridge"], 13, 8),
  built("Crystal Caves", "💎", { sky: 0x060a1a, horizon: 0x2a3a6a, fog: 0x0a1428, top: 0x6ad8e8, side: 0x3a3a5a, wall: 0x8ae8ff, moon: 0xc8f8ff }, ["gap", "lift", "plaza", "shaft", "ride", "steps", "dash"], 14, 8),
  built("Frozen Lake", "🧊", { sky: 0x101a30, horizon: 0x7a8ab8, fog: 0x4a5a80, top: 0xf0f8ff, side: 0x8aa8c8, wall: 0xd8f0ff, moon: 0xffffff, snow: true }, ["dash", "dash", "plaza", "mover", "bridge", "shaft", "lift"], 15, 9),
  built("Ghost Pagoda", "👻", { sky: 0x0a0a14, horizon: 0x3a3a5a, fog: 0x1a1a2a, top: 0x4a4a6a, side: 0x2a2a3a, wall: 0x9a9ab8, moon: 0xd8e8ff }, ["plaza", "shaft", "bridge", "ride", "plaza", "shaft"], 16, 8),
  built("Thunder Peaks", "⚡", { sky: 0x0a0a20, horizon: 0x4a4a8a, fog: 0x1a1a3a, top: 0x8a8a9a, side: 0x4a4a5a, wall: 0xb8b8d8, moon: 0xfff8a8 }, ["steps", "lift", "lift", "dash", "bridge", "shaft", "mover", "dash"], 17, 10),
  built("Starlight Rooftops", "⭐", { sky: 0x050820, horizon: 0x3a2a7a, fog: 0x14103a, top: 0x3a5aa8, side: 0x3a3a5a, wall: 0xd8d8f0, moon: 0xfff8d8 }, ["market", "shaft", "plaza", "mover", "ride", "bridge"], 18, 8),
  built("Volcano Dojo", "🌋", { sky: 0x200808, horizon: 0xa83a1a, fog: 0x401410, top: 0x3a2a2a, side: 0x5a2a1a, wall: 0xd8a87a, moon: 0xffa87a, petals: 0xff6a2a }, ["gap", "plaza", "shaft", "mover", "dash", "lift", "bridge", "plaza"], 19, 10),
  built("Sky Fortress", "🏰", { sky: 0x0a1030, horizon: 0x5a7ab8, fog: 0x2a3a6a, top: 0x6a6a8a, side: 0x8a8aa8, wall: 0xe8e8f8, moon: 0xffffff }, ["steps", "market", "shaft", "ride", "plaza", "shaft", "mover", "dash", "bridge"], 20, 10),
  built("Koi Pond Gardens", "🐟", { sky: 0x0a1a28, horizon: 0x2a6a6a, fog: 0x14303a, top: 0x6aa84a, side: 0x4a3a2a, wall: 0xe8d8b8, moon: 0xf0fff0 }, ["zigzag", "plaza", "gap", "pillars", "ride", "shaft"], 21, 8),
  built("Paper Lantern Alley", "🏮", { sky: 0x1a0814, horizon: 0x9a3a2a, fog: 0x3a1420, top: 0xb84a2a, side: 0x5a2a2a, wall: 0xf0e0c0, moon: 0xffd0a0 }, ["gauntlet", "zigzag", "shaft", "mover", "steps", "dash"], 22, 9),
  built("Misty Mountain Pass", "🏔️", { sky: 0x18202a, horizon: 0x6a7a8a, fog: 0x4a5a6a, top: 0x8a9a8a, side: 0x5a5a5a, wall: 0xc8c8c8, moon: 0xffffff, snow: true }, ["steps", "pillars", "lift", "plaza", "zigzag", "shaft", "gap"], 23, 9),
  built("Firefly Swamp", "✨", { sky: 0x081410, horizon: 0x2a4a2a, fog: 0x10241a, top: 0x4a6a3a, side: 0x3a3a2a, wall: 0x8a9a6a, moon: 0xe8ffb8, petals: 0xd8ff6a }, ["gap", "zigzag", "bridge", "pillars", "mover", "plaza", "dash"], 24, 9),
  built("Golden Temple", "🛕", { sky: 0x1a1008, horizon: 0x8a6a2a, fog: 0x3a2a10, top: 0xe8b84a, side: 0x8a5a2a, wall: 0xf8e0a0, moon: 0xfff0c0 }, ["plaza", "shaft", "gauntlet", "lift", "pillars", "ride", "shaft"], 25, 10),
  built("Rainy Rooftops", "🌧️", { sky: 0x0a1018, horizon: 0x3a4a5a, fog: 0x1a2430, top: 0x4a5a7a, side: 0x3a3a4a, wall: 0xb8c0d0, moon: 0xd8e0f0, petals: 0x9ab8ff }, ["zigzag", "dash", "market", "mover", "pillars", "shaft", "bridge"], 26, 10),
  built("Dragon Gate", "🐉", { sky: 0x18080a, horizon: 0x8a2a2a, fog: 0x3a1014, top: 0xc83a2a, side: 0x5a2a1a, wall: 0xe8c89a, moon: 0xffb88a }, ["gap", "gauntlet", "shaft", "zigzag", "lift", "dash", "plaza", "pillars"], 27, 10),
  built("Aurora Ice Palace", "🌌", { sky: 0x050a20, horizon: 0x2a8a8a, fog: 0x0a2030, top: 0xd8f8ff, side: 0x6a8ab8, wall: 0xa8f0e8, moon: 0xffffff, snow: true }, ["steps", "ride", "pillars", "shaft", "market", "zigzag", "lift", "dash"], 28, 11),
  built("Shadow Clan Hideout", "🌑", { sky: 0x050508, horizon: 0x2a2a3a, fog: 0x0a0a14, top: 0x3a3a4a, side: 0x1a1a2a, wall: 0x7a7a9a, moon: 0xc8c8ff }, ["gauntlet", "shaft", "pillars", "plaza", "mover", "zigzag", "shaft", "bridge"], 29, 11),
  built("Moon Tower", "🌕", { sky: 0x080a28, horizon: 0x4a4a9a, fog: 0x14184a, top: 0xc8c8e8, side: 0x5a5a8a, wall: 0xf0f0ff, moon: 0xfffff0 }, ["zigzag", "lift", "shaft", "pillars", "gauntlet", "lift", "shaft", "dash", "pillars", "plaza"], 30, 12),
];

// --- Even more levels: made from a list of places, getting longer and harder as you go ---------

const PLACES: [string, string, Theme][] = [
  ["Cherry Creek", "🍒", { sky: 0x1a0a18, horizon: 0x8a3a5a, fog: 0x3a1a2a, top: 0xd84a6a, side: 0x5a3a3a, wall: 0xf8e0e8, moon: 0xffe8f0, petals: 0xff8ab8 }],
  ["Owl Woods", "🦉", { sky: 0x0a140a, horizon: 0x3a5a3a, fog: 0x142014, top: 0x5a7a3a, side: 0x4a3a2a, wall: 0xa89a7a, moon: 0xf0f0c8 }],
  ["Rice Terraces", "🌾", { sky: 0x101a10, horizon: 0x6a8a3a, fog: 0x2a3a1a, top: 0x9ac84a, side: 0x6a5a3a, wall: 0xe8e0b0, moon: 0xfff8d0 }],
  ["Teahouse Roofs", "🍵", { sky: 0x0a1414, horizon: 0x3a6a5a, fog: 0x142a24, top: 0x4a8a6a, side: 0x4a3a2a, wall: 0xe0e8d0, moon: 0xe8fff0 }],
  ["Fox Shrine", "🦊", { sky: 0x1a0c08, horizon: 0x9a4a1a, fog: 0x3a1a0a, top: 0xe86a2a, side: 0x5a2a1a, wall: 0xf8d8b0, moon: 0xffd8a8, petals: 0xffa84a }],
  ["Bubble Bay", "🫧", { sky: 0x081428, horizon: 0x2a6a9a, fog: 0x10284a, top: 0x6ab8e8, side: 0x3a4a6a, wall: 0xd8f0ff, moon: 0xf0faff, petals: 0xc8f0ff }],
  ["Sunset Docks", "🌅", { sky: 0x200a10, horizon: 0xc85a2a, fog: 0x4a1a14, top: 0x9a6a4a, side: 0x5a3a2a, wall: 0xf0c8a0, moon: 0xffc080 }],
  ["Pine Ridge", "🌲", { sky: 0x0a1418, horizon: 0x2a4a4a, fog: 0x142428, top: 0x3a6a4a, side: 0x3a3a2a, wall: 0x8aa88a, moon: 0xe8f8ff, snow: true }],
  ["Candy Castle", "🍭", { sky: 0x1a0a28, horizon: 0x9a4ab8, fog: 0x3a1a48, top: 0xff8ad8, side: 0x8a4a9a, wall: 0xfff0f8, moon: 0xfff0ff, petals: 0xffc8f0 }],
  ["Iron Forge", "⚒️", { sky: 0x140a08, horizon: 0x6a3a1a, fog: 0x2a1408, top: 0x5a5a6a, side: 0x3a2a2a, wall: 0xa89888, moon: 0xffa860 }],
  ["Cloud Garden", "🌤️", { sky: 0x0a1848, horizon: 0x6a8ad8, fog: 0x2a4a8a, top: 0xf8f8ff, side: 0xc8d8f0, wall: 0xffffff, moon: 0xffffff, petals: 0xffffff }],
  ["Jade Palace", "🟢", { sky: 0x081a10, horizon: 0x2a8a5a, fog: 0x0a3020, top: 0x3ac88a, side: 0x2a5a3a, wall: 0xd8f8e0, moon: 0xe0ffe8 }],
  ["Spider Cave", "🕷️", { sky: 0x050508, horizon: 0x2a1a2a, fog: 0x0a050a, top: 0x4a3a4a, side: 0x2a1a2a, wall: 0x6a5a6a, moon: 0xd8c8ff }],
  ["Pumpkin Patch", "🎃", { sky: 0x140808, horizon: 0x8a4a0a, fog: 0x2a1408, top: 0xe8802a, side: 0x4a2a1a, wall: 0x6a8a3a, moon: 0xffd080, petals: 0xffa040 }],
  ["Windmill Hills", "🌬️", { sky: 0x0a1428, horizon: 0x4a6a9a, fog: 0x1a2a48, top: 0x7ab85a, side: 0x5a4a3a, wall: 0xf0f0e8, moon: 0xffffff }],
  ["Coral Reef City", "🐠", { sky: 0x041428, horizon: 0x1a6a8a, fog: 0x08243a, top: 0xff8a6a, side: 0x3a4a6a, wall: 0xffd8c8, moon: 0xd8ffff, petals: 0x8affff }],
  ["Desert Fort", "🏜️", { sky: 0x1a1008, horizon: 0xa8783a, fog: 0x3a2810, top: 0xe8c87a, side: 0x9a7a4a, wall: 0xf8e8c0, moon: 0xfff0d0 }],
  ["Tiger Temple", "🐯", { sky: 0x180c04, horizon: 0x9a5a1a, fog: 0x34200a, top: 0xf0a02a, side: 0x3a2a1a, wall: 0xfff0d8, moon: 0xffe0a0 }],
  ["Glow Mushroom Forest", "🍄", { sky: 0x08051a, horizon: 0x4a2a8a, fog: 0x140a2a, top: 0xa84ae8, side: 0x3a2a4a, wall: 0x8affd8, moon: 0xd8a8ff, petals: 0x8affd8 }],
  ["Bell Tower", "🔔", { sky: 0x0a0a1a, horizon: 0x4a4a7a, fog: 0x1a1a30, top: 0x8a6a4a, side: 0x4a3a3a, wall: 0xe8d8c0, moon: 0xfff8e0 }],
  ["Penguin Glacier", "🐧", { sky: 0x0a1428, horizon: 0x8ab8e8, fog: 0x4a6a9a, top: 0xffffff, side: 0x8ab8e8, wall: 0xd8f8ff, moon: 0xffffff, snow: true }],
  ["Silk Road", "🐫", { sky: 0x1a100a, horizon: 0x8a5a3a, fog: 0x3a2014, top: 0xc8906a, side: 0x6a4a3a, wall: 0xe8c0a0, moon: 0xffe0c0 }],
  ["Thunder Dojo", "🥋", { sky: 0x08081a, horizon: 0x3a3a8a, fog: 0x10102a, top: 0x6a5a8a, side: 0x3a3a4a, wall: 0xfff8a0, moon: 0xffff80 }],
  ["Rainbow Falls", "🌈", { sky: 0x0a1030, horizon: 0x5a8ad8, fog: 0x1a2a5a, top: 0x8ad86a, side: 0x5a5a7a, wall: 0xffffff, moon: 0xffffff, petals: 0xff8ad8 }],
  ["Ninja Academy", "🎓", { sky: 0x100a18, horizon: 0x5a3a6a, fog: 0x201428, top: 0x6a4a3a, side: 0x3a2a2a, wall: 0xe8e0d0, moon: 0xfff0d8 }],
  ["Floating Islands", "🏝️", { sky: 0x081438, horizon: 0x4a7ac8, fog: 0x1a3070, top: 0x6ac85a, side: 0x7a5a3a, wall: 0xe8f0ff, moon: 0xffffff }],
  ["Ruby Mines", "❤️", { sky: 0x140408, horizon: 0x6a1a2a, fog: 0x280810, top: 0xe83a4a, side: 0x3a2a2a, wall: 0xff8a9a, moon: 0xffa8b8 }],
  ["Owl Clock Tower", "🕰️", { sky: 0x0a0a14, horizon: 0x5a4a3a, fog: 0x1a1810, top: 0xa8885a, side: 0x5a4a3a, wall: 0xf0e0b8, moon: 0xfff0c0 }],
  ["Stormy Sea Ship", "🏴‍☠️", { sky: 0x050a14, horizon: 0x2a3a5a, fog: 0x0a1428, top: 0x7a5a3a, side: 0x4a3a2a, wall: 0xd8c8a8, moon: 0xd8e8ff }],
  ["Moon Rabbit Garden", "🐇", { sky: 0x080a20, horizon: 0x4a4a8a, fog: 0x14183a, top: 0xe8e8f8, side: 0x6a6a8a, wall: 0xfff8f0, moon: 0xfffff8, petals: 0xffffff }],
  ["Lava Lake", "🔥", { sky: 0x200404, horizon: 0xc83a0a, fog: 0x4a0a04, top: 0x2a1a1a, side: 0x6a1a0a, wall: 0xffa84a, moon: 0xff8a3a, petals: 0xff6a1a }],
  ["Crane Lake", "🦢", { sky: 0x0a141a, horizon: 0x3a6a7a, fog: 0x142a30, top: 0x9ac8c8, side: 0x4a5a5a, wall: 0xf8ffff, moon: 0xf8ffff }],
  ["Emperor's Garden", "👑", { sky: 0x14080a, horizon: 0x8a3a4a, fog: 0x30141a, top: 0xd8a83a, side: 0x6a2a2a, wall: 0xfff0d0, moon: 0xffe8b0, petals: 0xffd84a }],
  ["Frozen Waterfall", "❄️", { sky: 0x0a1020, horizon: 0x6a8ab8, fog: 0x2a3a5a, top: 0xe8f8ff, side: 0x7a9ab8, wall: 0xb8e8ff, moon: 0xffffff, snow: true }],
  ["Starfall Valley", "🌠", { sky: 0x04041a, horizon: 0x3a2a7a, fog: 0x0a0a2a, top: 0x5a4aa8, side: 0x2a2a4a, wall: 0xfff8c8, moon: 0xfffff0, petals: 0xfff8a0 }],
  ["Samurai Bridge", "⚔️", { sky: 0x100808, horizon: 0x6a3a2a, fog: 0x281410, top: 0x9a3a2a, side: 0x4a2a1a, wall: 0xe8d0b0, moon: 0xffd8b8 }],
  ["Echo Canyon", "🪨", { sky: 0x140c08, horizon: 0x8a5a3a, fog: 0x2a1a10, top: 0xb87a4a, side: 0x6a4a2a, wall: 0xd8a87a, moon: 0xffe0c0 }],
  ["Phoenix Peak", "🐦‍🔥", { sky: 0x1a0604, horizon: 0xd85a1a, fog: 0x401408, top: 0xff8a2a, side: 0x6a2a1a, wall: 0xffd88a, moon: 0xffc06a, petals: 0xffb03a }],
  ["Ghost Ship", "⛵", { sky: 0x05080a, horizon: 0x2a4a4a, fog: 0x0a1414, top: 0x4a5a5a, side: 0x2a3a3a, wall: 0x9ad8c8, moon: 0xc8fff0 }],
  ["Heaven's Gate", "🌟", { sky: 0x0a1040, horizon: 0x8a8ae8, fog: 0x2a2a7a, top: 0xfff0b0, side: 0xd8d8f8, wall: 0xffffff, moon: 0xffffff, petals: 0xfff8c8 }],
];

const ALL_PIECES: Piece[] = ["gap", "steps", "plaza", "shaft", "mover", "ride", "lift", "dash", "bridge", "market", "zigzag", "pillars", "gauntlet"];

const EVEN_MORE: Level[] = PLACES.map(([name, emoji, theme], i) => {
  const r = rng(1000 + i * 7);
  const length = 7 + Math.floor((i / PLACES.length) * 9); // 7 pieces at first, up to 15
  const pieces: Piece[] = [];
  while (pieces.length < length) {
    const p = ALL_PIECES[Math.floor(r() * ALL_PIECES.length)];
    if (p !== pieces[pieces.length - 1]) pieces.push(p); // never the same piece twice in a row
  }
  return built(name, emoji, theme, pieces, 31 + i, 8 + Math.floor((i / PLACES.length) * 5));
});

// --- A whole lot more: 100 levels made from mixed-up place names and colors, longest and hardest of all ---

const ADJ: [string, string][] = [["Hidden", "🌫️"], ["Silver", "🥈"], ["Whispering", "🍃"], ["Burning", "🔥"], ["Frosty", "🧊"], ["Thunder", "⚡"], ["Moonlit", "🌙"], ["Golden", "✨"], ["Shadow", "🌑"], ["Crystal", "💎"]];
const NOUN: string[] = ["Rooftops", "Temple", "Forest", "Harbor", "Castle", "Gardens", "Market", "Mountain", "Bridges", "Pagoda"];
const PALETTE: Theme[] = [
  { sky: 0x0a1030, horizon: 0x3a3a7a, fog: 0x1a2050, top: 0x8a3a3a, side: 0x4a3a4a, wall: 0xd8d0c0, moon: 0xfff2c8 },
  { sky: 0x101820, horizon: 0x7a8a9a, fog: 0x3a4a5a, top: 0xc8c8d8, side: 0x5a5a6a, wall: 0xe8e8f0, moon: 0xffffff },
  { sky: 0x0a1a10, horizon: 0x3a6a3a, fog: 0x142a18, top: 0x5a9a4a, side: 0x4a3a2a, wall: 0xb8d89a, moon: 0xe8ffd8, petals: 0xb8ff8a },
  { sky: 0x200808, horizon: 0xa83a1a, fog: 0x401410, top: 0x5a2a2a, side: 0x5a2a1a, wall: 0xd8a87a, moon: 0xffa87a, petals: 0xff6a2a },
  { sky: 0x101a30, horizon: 0x7a8ab8, fog: 0x4a5a80, top: 0xf0f8ff, side: 0x8aa8c8, wall: 0xd8f0ff, moon: 0xffffff, snow: true },
  { sky: 0x0a0a20, horizon: 0x4a4a8a, fog: 0x1a1a3a, top: 0x8a8a9a, side: 0x4a4a5a, wall: 0xb8b8d8, moon: 0xfff8a8 },
  { sky: 0x08142a, horizon: 0x2a4a7a, fog: 0x142440, top: 0x3a5aa8, side: 0x3a3a5a, wall: 0xd8d8f0, moon: 0xfff8d8 },
  { sky: 0x1a1008, horizon: 0x8a6a2a, fog: 0x3a2a10, top: 0xe8b84a, side: 0x8a5a2a, wall: 0xf8e0a0, moon: 0xfff0c0, petals: 0xffe07a },
  { sky: 0x050508, horizon: 0x2a2a3a, fog: 0x0a0a14, top: 0x3a3a4a, side: 0x1a1a2a, wall: 0x7a7a9a, moon: 0xc8c8ff },
  { sky: 0x060a1a, horizon: 0x2a3a6a, fog: 0x0a1428, top: 0x6ad8e8, side: 0x3a3a5a, wall: 0x8ae8ff, moon: 0xc8f8ff },
  { sky: 0x1a1030, horizon: 0x8a5a8a, fog: 0x3a2a48, top: 0xf0a8c8, side: 0x5a4a3a, wall: 0xf8e8f0, moon: 0xfff0f8, petals: 0xffb8d8 },
];

const HUNDRED_MORE: Level[] = Array.from({ length: 100 }, (_, i) => {
  const [adj, emoji] = ADJ[Math.floor(i / 10)];
  const noun = NOUN[i % 10];
  const r = rng(5000 + i * 13);
  const length = 15 + Math.floor((i / 100) * 6); // 15 pieces, up to 20
  const pieces: Piece[] = [];
  while (pieces.length < length) {
    const p = ALL_PIECES[Math.floor(r() * ALL_PIECES.length)];
    if (p !== pieces[pieces.length - 1]) pieces.push(p);
  }
  return built(`${adj} ${noun}`, emoji, PALETTE[(i * 7) % PALETTE.length], pieces, 71 + i, 10 + Math.floor((i / 100) * 4));
});

export const LEVELS: Level[] = [
  {
    name: "Moonlit Rooftops", emoji: "🏯", theme: NIGHT, killY: -10,
    build(k) {
      k.start(0, 0, 3);
      k.box(0, 0, 0, 8, 12);
      k.hint(0, 0, 3, "Run with WASD and look around with the mouse (click the game first). Space jumps!", 4);
      k.lantern(-3.5, 0, 5); k.lantern(3.5, 0, 5);
      k.fish([0, 0.8, -1], [0, 0.8, -5], 3);
      k.box(0, 0, -10, 6, 4);
      k.hint(0, 0, -10, "That roof is high! Press Space again in the air to DOUBLE JUMP.", 2.5);
      k.fish([0, 2.5, -13], [0, 3.6, -15.5], 3);
      k.box(0, 2.5, -17, 8, 6);
      k.check(2.5, 2.5, -16);
      k.box(0, 2.5, -30, 10, 16);
      k.hint(0, 2.5, -22.5, "💂 A guard! Don't let them see you. Hold C to sneak, hide behind crates, or sneak up BEHIND them and slash with your swords (J)!", 3);
      k.dog(-4, 2.5, -28, 4, -28);
      k.crate(2, 2.5, -24.5); k.crate(-2.5, 2.5, -31); k.crate(3.5, 2.5, -31);
      k.fish([-4, 3.3, -25], [4, 3.3, -25], 4);
      k.box(9, 4, -28, 3, 3);
      k.bell(9, 5, -28);
      // The first wall shaft: between the chimney and the tall house.
      k.wall(0, 9, -34.4, 4, 0.8, 6.5);
      k.box(0, 9, -42.5, 10, 9, 20, 0x6a2a3a);
      k.hint(3.5, 2.5, -36, "Walk behind the chimney. Jump into the gap, and press Space each time you touch a wall to WALL JUMP up!", 2.5);
      k.bell(0, 7.5, -36.4);
      k.check(0, 9, -40);
      k.dog(-3, 9, -41, -3, -46);
      k.crate(1.5, 9, -43); k.crate(3.5, 9, -43);
      k.fish([2.5, 9.8, -39], [2.5, 9.8, -46], 4);
      k.box(-8, 7, -44, 4, 4);
      k.bell(-8, 8, -44);
      k.lantern(-9.5, 7, -42.5);
      k.mover(0, 9, -51, 3, 3, 0, 0, -6, 4);
      k.box(0, 9, -62, 8, 6);
      k.lantern(-3.5, 9, -59.5); k.lantern(3.5, 9, -59.5);
      k.scroll(0, 9, -63);
    },
  },
  {
    name: "Bamboo Forest", emoji: "🎋", theme: { sky: 0x0a2020, horizon: 0x2a5a4a, fog: 0x1a3a30, top: 0x5a8a3a, side: 0x4a3a2a, wall: 0x8ab84a, moon: 0xe8ffd8 }, killY: -12,
    build(k) {
      k.start(0, 0, 2);
      k.box(0, 0, 0, 10, 10);
      for (const [x, z] of [[-4, 4], [4, 3], [-4, -3], [4.2, -4]]) k.bamboo(x, 0, z, 9);
      k.box(0, 0.5, -9, 3, 3);
      k.box(3, 1.5, -14, 3, 3);
      k.box(-1, 2.5, -19, 3, 3);
      k.fish([0, 1.5, -9], [-1, 3.5, -19], 5);
      k.box(0, 2.5, -30, 14, 14);
      k.check(0, 2.5, -24.5);
      k.hint(0, 2.5, -24.5, "Two guards! Watch their yellow light: that's what they can see. Ninja stars (K or click) hit from far away.", 3);
      k.dog(-5, 2.5, -26.5, 5, -26.5);
      k.dog(5, 2.5, -34, -5, -34);
      k.crate(-3, 2.5, -29.5); k.crate(3, 2.5, -30.5); k.crate(0, 2.5, -30); k.crate(-5.5, 2.5, -31);
      k.fish([-6, 3.3, -36], [6, 3.3, -36], 5);
      for (const [x, z] of [[-6, -24], [6, -24], [-6.2, -36.3]]) k.bamboo(x, 2.5, z, 10);
      // A bamboo shaft on the right side.
      k.box(10, 2.5, -30, 6, 4);
      k.wall(8.5, 11, -30, 1, 4, 8.5);
      k.wall(12.5, 11, -30, 1, 4, 8.5);
      k.bell(12.5, 12, -30);
      k.mover(0, 2.5, -41, 3, 3, 6, 0, 0, 3.5);
      k.box(6, 2.5, -47, 3, 3);
      k.mover(6, 2.5, -53, 3, 3, 0, 3, 0, 3.5);
      k.box(6, 5.5, -59, 4, 4);
      k.check(6, 5.5, -59);
      k.box(0, 7.5, -59, 2, 2);
      k.bell(0, 8.5, -59);
      k.box(6, 5.5, -70, 3, 16);
      k.hint(6, 5.5, -62.5, "This bridge is too narrow to sneak past. Wait until the guard walks away, then hit them from behind!", 2);
      k.dog(6, 5.5, -66, 6, -75);
      k.fish([6, 6.3, -64], [6, 6.3, -76], 5);
      k.box(1, 3.5, -73, 2, 2);
      k.box(-2, 2, -70, 3, 3);
      k.bell(-2, 3, -70);
      k.box(6, 5.5, -83, 8, 8);
      k.bamboo(3, 5.5, -80, 8); k.bamboo(9, 5.5, -86, 8);
      k.scroll(6, 5.5, -85);
    },
  },
  {
    name: "Castle Walls", emoji: "🏰", theme: { sky: 0x101030, horizon: 0x4a3a6a, fog: 0x2a2048, top: 0x7a7a8a, side: 0x5a5a6a, wall: 0xb8b8c8, moon: 0xffe8c8 }, killY: -10,
    build(k) {
      k.start(0, 0, 2);
      k.box(0, 0, -4, 14, 16);
      k.lantern(-6, 0, 3); k.lantern(6, 0, 3);
      k.box(-6, 3, 2, 2, 2);
      k.bell(-6, 4, 2);
      k.dog(-5, 0, -5, 5, -5);
      k.crate(-2, 0, -2); k.crate(2.5, 0, -7); k.crate(-4, 0, -9);
      k.fish([5, 0.8, -1], [5, 0.8, -9], 4);
      k.box(0, 8, -16, 14, 8, 20, 0xb8b8c8);
      k.wall(-4, 8, -8.7, 3, 0.6, 8);
      k.hint(-4, 0, -10.5, "Climb the castle wall: wall jump between the stone post and the wall!", 2);
      k.check(0, 8, -13.5);
      k.dog(-5, 8, -17, 5, -17);
      k.crate(0, 8, -15);
      k.box(0, 4, -24, 14, 8);
      k.fish([-5, 4.8, -22], [5, 4.8, -22], 4);
      k.box(0, 16, -32, 10, 8, 20, 0xb8b8c8);
      k.wall(0, 16, -24.7, 4, 0.6, 12);
      k.bell(0, 10, -26.5);
      k.hint(0, 4, -22, "The keep is SO tall. Keep wall jumping, you can do it!", 2);
      k.check(0, 16, -29.5);
      k.dog(-3, 16, -33, 3, -33);
      k.box(4, 19, -34, 2, 2);
      k.bell(4, 20, -34);
      k.lantern(-4, 16, -29); k.lantern(4, 16, -29);
      k.mover(0, 16, -40, 3, 3, 0, 0, -8, 4.5);
      k.box(0, 16, -55, 6, 8, 20, 0xb8b8c8);
      k.scroll(0, 16, -57);
    },
  },
  {
    name: "Snowy Temple", emoji: "⛩️", theme: { sky: 0x18203a, horizon: 0x6a7aa8, fog: 0x4a5a80, top: 0xf0f4ff, side: 0x6a4a3a, wall: 0xc84a3a, moon: 0xffffff, snow: true }, killY: -12,
    build(k) {
      k.start(0, 0, 2);
      k.box(0, 0, 0, 8, 8);
      k.hint(0, 0, 1, "Big gaps ahead! Jump, then press SHIFT in the air to DASH forward.", 3);
      k.box(0, 0, -13, 6, 6);
      k.box(0, 1.5, -24, 6, 6);
      k.box(8, 1.5, -24, 3, 3);
      k.bell(8, 2.5, -24);
      k.fish([0, 1.5, -7], [0, 1.5, -18], 5);
      k.box(0, 1.5, -39, 16, 18);
      k.check(0, 1.5, -31.5);
      k.dog(-6, 1.5, -34, 6, -34);
      k.dog(6, 1.5, -42, -6, -42);
      k.dog(-6.5, 1.5, -45, -6.5, -36);
      k.crate(-2, 1.5, -37); k.crate(2.5, 1.5, -38); k.crate(5, 1.5, -46); k.crate(-3, 1.5, -45.5); k.crate(0, 1.5, -40);
      k.bell(6, 2.5, -46.5);
      k.lantern(-7.5, 1.5, -31); k.lantern(7.5, 1.5, -31);
      k.box(0, 7, -52, 10, 8, 20, 0xc84a3a);
      k.wall(0, 7, -44.4, 4, 0.6, 5.5);
      k.check(0, 7, -49.5);
      k.dog(3, 7, -54, -3, -54);
      k.box(-6, 10, -52, 2, 2);
      k.bell(-6, 11, -52);
      k.box(0, 7, -63, 4, 4);
      k.fish([0, 7.8, -58], [0, 7.8, -63], 3);
      k.mover(0, 7, -71, 3, 3, 5, 0, 0, 3);
      k.box(5, 9, -80, 5, 5);
      k.lantern(3, 9, -78); k.lantern(7, 9, -78);
      k.scroll(5, 9, -81);
    },
  },
  {
    name: "Lantern Festival", emoji: "🏮", theme: { sky: 0x1a0a20, horizon: 0x8a3a2a, fog: 0x3a1a28, top: 0xa83a2a, side: 0x5a2a2a, wall: 0xe8d8b8, moon: 0xffd8a8 }, killY: -10,
    build(k) {
      k.start(0, 0, 2);
      k.box(0, 0, 0, 10, 8);
      k.lantern(-4, 0, 3); k.lantern(4, 0, 3);
      k.hint(0, 0, 1, "🏮 The Lantern Festival! Ride the floating platforms.", 3);
      k.mover(0, 0, -8, 3, 3, 0, 0, -4, 3);
      k.box(0, 0, -17, 6, 4);
      k.check(0, 0, -17);
      k.box(0, 0, -32, 16, 22);
      k.dog(-6, 0, -25, 6, -25);
      k.dog(6, 0, -35, -6, -35);
      k.crate(-3, 0, -28); k.crate(3, 0, -28); k.crate(0, 0, -31.5); k.crate(-6.5, 0, -31); k.crate(6.5, 0, -30);
      k.fish([-7, 0.8, -22], [7, 0.8, -22], 6);
      for (const [x, z] of [[-7.5, -21.5], [7.5, -21.5], [-7.5, -42.5], [7.5, -42.5]]) k.lantern(x, 0, z);
      k.box(-6, 3.5, -38, 3, 3);
      k.bell(-6, 4.5, -38);
      k.wall(0, 7, -39.7, 4, 0.6, 7);
      k.box(0, 7, -47, 8, 8, 20, 0xe8d8b8);
      k.bell(0, 5, -41.5);
      k.check(0, 7, -44.5);
      k.dog(-2.5, 7, -48.5, 2.5, -48.5);
      k.mover(0, 7, -55, 3, 3, 4, 0, 0, 3);
      k.box(4, 7, -61, 3, 3);
      k.box(10, 9, -61, 2, 2);
      k.bell(10, 10, -61);
      k.mover(4, 7, -67, 3, 3, -8, 0, 0, 4);
      k.fish([4, 7.8, -59.5], [4, 7.8, -62.5], 2);
      k.box(-4, 7, -75, 6, 8);
      k.lantern(-6.5, 7, -72); k.lantern(-1.5, 7, -72);
      k.scroll(-4, 7, -77);
    },
  },
  {
    name: "Waterfall Cliffs", emoji: "🌊", theme: { sky: 0x0a1a2a, horizon: 0x2a6a8a, fog: 0x1a3a4a, top: 0x5a9a5a, side: 0x5a5a6a, wall: 0x7a7a8a, moon: 0xd8f0ff }, killY: -12,
    build(k) {
      k.start(0, 0, 2);
      k.box(0, 0, 0, 8, 8);
      k.box(0, 2, -8, 6, 4);
      k.box(0, 4, -14, 6, 4);
      k.fish([0, 2.8, -8], [0, 4.8, -14], 4);
      k.box(0, 4, -24, 10, 12);
      k.check(0, 4, -19);
      k.dog(-3, 4, -22, 3, -22);
      k.crate(2, 4, -25); k.crate(-2, 4, -25.5);
      k.wall(0, 14, -26.7, 4, 0.6, 10);
      k.box(0, 14, -34, 10, 8);
      k.hint(3.5, 4, -28.5, "A really tall cliff! Wall jump between the rock and the cliff.", 2);
      k.bell(0, 10, -28.5);
      k.check(0, 14, -31.5);
      k.dog(-3, 14, -35, 3, -35);
      k.box(-8, 12, -34, 3, 3);
      k.bell(-8, 13, -34);
      k.mover(0, 14, -40.5, 3, 3, 0, 5, 0, 3.5);
      k.box(0, 19, -48, 8, 8);
      k.box(6, 22, -48, 2, 2);
      k.bell(6, 23, -48);
      k.fish([-2, 19.8, -45], [2, 19.8, -45], 3);
      k.scroll(0, 19, -50);
    },
  },
  {
    name: "Night Market", emoji: "🏪", theme: { sky: 0x140a28, horizon: 0x5a2a7a, fog: 0x2a1a40, top: 0x6a3a8a, side: 0x3a2a4a, wall: 0xd8c8e8, moon: 0xf8e0ff }, killY: -10,
    build(k) {
      k.start(0, 0, 1);
      k.box(0, 0, -20, 14, 46);
      k.hint(0, 0, 0, "The market is FULL of guards! Sneak (C), or jump up on the shop roofs where guards can't see you.", 3);
      k.box(-8, 3, -20, 3, 30);
      k.box(8, 3, -20, 3, 30);
      k.dog(-5, 0, -8, 5, -8);
      k.dog(5, 0, -16, -5, -16);
      k.dog(-5, 0, -26, -5, -36);
      k.dog(5, 0, -34, 5, -24);
      k.dog(-4, 0, -40, 4, -40);
      for (const [x, z] of [[-4.5, -4], [4.5, -5], [-2, -12], [2, -12], [-4.5, -20], [4.5, -21], [0, -22], [-2.5, -30], [2.5, -30], [0, -36], [-5, -38], [5, -38]]) k.crate(x, 0, z);
      k.fish([-8, 3.8, -8], [-8, 3.8, -30], 6);
      k.fish([8, 3.8, -14], [8, 3.8, -32], 5);
      k.bell(-8, 4, -32);
      k.bell(8, 4, -8);
      k.bell(0, 1, -42.5);
      k.check(0, 0, -23);
      for (const [x, z] of [[-6.5, 1], [6.5, 1], [-6.5, -42], [6.5, -42]]) k.lantern(x, 0, z);
      k.box(0, 4, -48, 8, 6);
      k.scroll(0, 4, -49);
    },
  },
  {
    name: "Cloud Bridge", emoji: "☁️", theme: { sky: 0x0a1440, horizon: 0x4a6ab8, fog: 0x2a3a70, top: 0xf0f4ff, side: 0xc8d0e8, wall: 0xe8e8ff, moon: 0xffffff }, killY: -12,
    build(k) {
      k.start(0, 0, 2);
      k.box(0, 0, 0, 6, 8);
      k.hint(0, 0, 1, "Way up in the clouds! Use double jumps and dashes (Shift) to cross.", 3);
      k.box(0, 0, -11, 4, 4);
      k.box(4, 1, -19, 3, 3);
      k.mover(4, 1, -26, 3, 3, -8, 0, 0, 3.5);
      k.box(-4, 1, -33, 4, 4);
      k.check(-4, 1, -33);
      k.box(-4, 1, -44, 3, 14);
      k.dog(-4, 1, -40, -4, -49);
      k.fish([-4, 1.8, -38], [-4, 1.8, -50], 5);
      k.box(3, 3, -44, 2, 2);
      k.bell(3, 4, -44);
      k.mover(-4, 1, -55, 3, 3, 0, 4, 0, 3);
      k.box(-4, 5, -62, 4, 4);
      k.check(-4, 5, -62);
      k.bell(-1, 7.5, -66);
      k.box(2, 6, -70, 3, 3);
      k.mover(2, 6, -77, 3, 3, 0, 0, -6, 3);
      k.box(2, 6, -90, 6, 6);
      k.box(-6, 6, -90, 2, 2);
      k.bell(-6, 7, -90);
      k.scroll(2, 6, -91);
    },
  },
  {
    name: "Shogun's Palace", emoji: "🏯", theme: { sky: 0x1a0a14, horizon: 0x7a3a3a, fog: 0x3a1a24, top: 0x3a3a4a, side: 0x6a2a2a, wall: 0xe8e0d0, moon: 0xffe0c0 }, killY: -10,
    build(k) {
      k.start(0, 0, 2);
      k.box(0, 0, -6, 14, 20);
      k.dog(-5, 0, -4, 5, -4);
      k.dog(5, 0, -10, -5, -10);
      k.crate(-2, 0, -1); k.crate(4, 0, -1); k.crate(2, 0, -7); k.crate(-4, 0, -7.5);
      k.box(-6, 3.5, 2, 2, 2);
      k.bell(-6, 4.5, 2);
      k.check(0, 0, -14.5);
      k.wall(3, 9, -12.7, 3, 0.6, 9);
      k.box(0, 9, -21, 14, 10, 20, 0xe8e0d0);
      k.check(0, 9, -18);
      k.dog(-5, 9, -22, 5, -22);
      k.box(0, 5, -32, 14, 12);
      k.dog(-5, 5, -30, 5, -30);
      k.crate(-3, 5, -32); k.crate(3, 5, -33);
      k.fish([-5, 5.8, -27.5], [5, 5.8, -27.5], 5);
      k.wall(0, 15, -34.7, 4, 0.6, 10);
      k.box(0, 15, -44, 10, 12, 20, 0xe8e0d0);
      k.bell(0, 11, -36.5);
      k.check(0, 15, -40);
      k.dog(-3, 15, -45, 3, -45);
      k.box(4, 18, -48, 2, 2);
      k.bell(4, 19, -48);
      k.lantern(-4, 15, -39); k.lantern(4, 15, -39);
      k.mover(0, 15, -54, 3, 3, 0, 0, -6, 3.5);
      k.box(0, 15, -66, 8, 8, 20, 0xe8e0d0);
      k.scroll(0, 15, -68);
    },
  },
  ...MORE,
  ...EVEN_MORE,
  ...HUNDRED_MORE,
  {
    name: "Shogun Stomp", emoji: "👺", theme: { sky: 0x200a18, horizon: 0x6a2a3a, fog: 0x3a1a28, top: 0x9a7a5a, side: 0x5a3a2a, wall: 0x6a4a3a, moon: 0xffc8a8 }, killY: -10,
    build(k) {
      k.start(0, 0, -1);
      k.box(0, 0, -10, 24, 24);
      k.wall(0, 3, -22.5, 26, 1, 3.5);
      k.wall(0, 3, 2.5, 26, 1, 3.5);
      k.wall(-12.5, 3, -10, 1, 24, 3.5);
      k.wall(12.5, 3, -10, 1, 24, 3.5);
      for (const [x, z] of [[-8, -3], [8, -3], [-8, -17], [8, -17]]) k.box(x, 3, z, 2, 2, 3.5);
      k.bell(-8, 4.2, -17); k.bell(8, 4.2, -17); k.bell(8, 4.2, -3);
      k.lantern(-10.5, 0, 0.5); k.lantern(10.5, 0, 0.5); k.lantern(-10.5, 0, -20.5); k.lantern(10.5, 0, -20.5);
      k.boss(0, 0, -15);
    },
  },
];
