// The worlds of Sprout's Sky Garden. Each one is built with the little "kit" of parts below.
// Distances: a single jump goes about 6 m forward and 2.2 m up; a double jump about 4 m up.

export type V3 = [number, number, number];

export interface Kit {
  /** A block of land whose top is at `top`. */
  box(x: number, top: number, z: number, w: number, d: number, opts?: { color?: number; side?: number; h?: number }): void;
  /** A round island (or mushroom cap) whose top is at `top`. */
  cyl(x: number, top: number, z: number, r: number, opts?: { color?: number; side?: number; h?: number }): void;
  /** A platform that glides back and forth by (dx, dy, dz) every `period` seconds. */
  mover(x: number, top: number, z: number, w: number, d: number, dx: number, dy: number, dz: number, period: number): void;
  /** A platform that shakes and drops when you stand on it (it comes back). */
  faller(x: number, top: number, z: number, w: number, d: number): void;
  bounce(x: number, top: number, z: number): void;
  seeds(a: V3, b: V3, n: number): void;
  ring(x: number, y: number, z: number, r: number, n: number): void;
  acorn(x: number, top: number, z: number): void;
  beetle(x: number, top: number, z: number, x2: number, z2: number): void;
  bee(x: number, y: number, z: number, x2: number, y2: number, z2: number): void;
  spinner(x: number, top: number, z: number, len: number, speed: number): void;
  spikes(x: number, top: number, z: number, w: number, d: number): void;
  crate(x: number, top: number, z: number): void;
  checkpoint(x: number, top: number, z: number): void;
  goal(x: number, top: number, z: number): void;
  deco(kind: "tree" | "bush" | "crystal" | "shroom", x: number, top: number, z: number, s?: number): void;
  boss(x: number, top: number, z: number, arenaR: number): void;
  portal(level: number, x: number, top: number, z: number, face: number): void;
}

export interface Theme {
  skyTop: number;
  skyHor: number;
  ground: number;
  side: number;
  leaf: number;
  flower: number;
  crystal: number;
  lava?: number;
  killY: number;
}

export interface Level {
  id: string;
  name: string;
  emoji: string;
  blurb: string;
  needAcorns: number;
  theme: Theme;
  build(k: Kit): void;
}

// --- The garden hub -----------------------------------------------------------------------

export const HUB: Level = {
  id: "hub",
  name: "Sky Garden",
  emoji: "🏡",
  blurb: "Walk into a portal to visit a world!",
  needAcorns: 0,
  theme: { skyTop: 0x4a90d8, skyHor: 0xcfeaf4, ground: 0x7cc850, side: 0xb08a5a, leaf: 0x62b848, flower: 0xff8ac0, crystal: 0x8ae8ff, killY: -20 },
  build(k) {
    k.cyl(0, 0, 0, 22);
    k.cyl(0, 0, 30, 6);
    k.box(0, 0, 21, 4, 6);
    for (let i = 0; i < 5; i++) {
      const a = Math.PI + (i - 2) * 0.62;
      k.portal(i, Math.sin(a) * 16, 0, Math.cos(a) * 16, a + Math.PI);
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.2;
      if (Math.cos(a) < -0.2) continue;
      k.deco(i % 2 ? "tree" : "bush", Math.sin(a) * 19, 0, Math.cos(a) * 19);
    }
    k.ring(0, 0, 0, 6, 12);
    k.seeds([0, 0, 28], [0, 0, 12], 6);
  },
};

// --- World 1: Meadow Isle -------------------------------------------------------------------

const meadow: Level = {
  id: "meadow",
  name: "Meadow Isle",
  emoji: "🌼",
  blurb: "Hop, double jump and bounce across sunny islands.",
  needAcorns: 0,
  theme: { skyTop: 0x4a90d8, skyHor: 0xd8f0f8, ground: 0x84cc54, side: 0xb08a5a, leaf: 0x5ab848, flower: 0xffd84a, crystal: 0x8ae8ff, killY: -16 },
  build(k) {
    k.box(0, 0, 0, 12, 12);
    k.deco("tree", -4, 0, 3);
    k.deco("bush", 4, 0, 2);
    k.seeds([0, 0, -2], [0, 0, -18], 6);
    k.box(0, 0, -14, 6, 10);
    k.box(0, 1.5, -24, 6, 6);
    k.box(0, 1.5, -36, 10, 12);
    k.beetle(-3, 1.5, -36, 3, -36);
    k.crate(4, 1.5, -40);
    k.seeds([-3, 1.5, -32], [3, 1.5, -32], 4);
    // Double jump up!
    k.box(0, 4, -49, 6, 6);
    k.seeds([0, 2.5, -43], [0, 5.5, -46], 3);
    k.cyl(7, 6.5, -49, 1.3);
    k.acorn(7, 6.5, -49);
    // Bounce!
    k.box(0, 4, -60, 8, 8);
    k.bounce(0, 4, -62);
    k.seeds([0, 8, -62], [0, 12, -68], 4);
    k.box(0, 11, -72, 6, 6);
    k.checkpoint(2, 11, -71);
    // A moving platform and a spinning bar.
    k.mover(0, 11, -80, 3.5, 3.5, 0, 0, -12, 6);
    k.box(0, 11, -100, 8, 8);
    k.spinner(0, 11, -100, 3.2, 1.4);
    k.ring(0, 12.2, -100, 2.4, 8);
    // Falling platforms.
    k.faller(0, 11, -110, 3, 3);
    k.faller(0, 11, -116, 3, 3);
    k.faller(0, 11, -122, 3, 3);
    k.seeds([0, 11, -110], [0, 11, -122], 3);
    k.box(0, 11, -132, 10, 10);
    k.deco("bush", -3, 11, -129);
    k.crate(3, 11, -135);
    k.box(10, 11, -132, 4, 4);
    k.acorn(10, 11, -132);
    k.bounce(-3, 11, -134);
    k.cyl(-8, 16, -134, 1.5);
    k.acorn(-8, 16, -134);
    k.box(0, 11, -146, 8, 8);
    k.goal(0, 11, -148);
    k.deco("tree", 3, 11, -144);
  },
};

// --- World 2: Mushroom Grove ----------------------------------------------------------------

const grove: Level = {
  id: "grove",
  name: "Mushroom Grove",
  emoji: "🍄",
  blurb: "Giant mushrooms, buzzing bees and rides on gliding logs.",
  needAcorns: 2,
  theme: { skyTop: 0x3a9a9a, skyHor: 0xe0f4d8, ground: 0x6ab84a, side: 0x7a5a8a, leaf: 0x4aa858, flower: 0xc89aff, crystal: 0xff8ac0, killY: -16 },
  build(k) {
    const cap = { color: 0xff5a6a, side: 0xf4ead8 };
    const cap2 = { color: 0xff9a3a, side: 0xf4ead8 };
    k.box(0, 0, 0, 12, 12);
    k.deco("shroom", -4, 0, 2);
    k.deco("shroom", 4, 0, -2, 0.7);
    k.cyl(0, 0, -12, 3, cap);
    k.cyl(5, 1.5, -20, 2.5, cap2);
    k.cyl(-1, 3, -27, 2.5, cap);
    k.seeds([0, 0, -6], [5, 1.5, -20], 5);
    k.bounce(-1, 3, -27);
    k.box(-1, 9, -38, 7, 7);
    k.checkpoint(1, 9, -37);
    k.cyl(-1, 9, -48, 2, cap2);
    k.cyl(4, 9, -55, 2, cap);
    k.cyl(9, 9, -62, 2, cap2);
    k.bee(-1, 11, -44, 4, 11, -52);
    k.bee(6, 11.5, -56, 9, 11.5, -60);
    k.seeds([-1, 9, -48], [9, 9, -62], 6);
    k.cyl(16, 12.5, -58, 1.5, cap);
    k.acorn(16, 12.5, -58);
    k.mover(9, 9, -70, 3, 3, 0, 0, -10, 6);
    k.box(9, 9, -89, 8, 8);
    k.beetle(6, 9, -87, 12, -87);
    k.beetle(12, 9, -91, 6, -91);
    k.crate(6, 9, -92);
    k.crate(7.2, 9, -92);
    k.bounce(12, 9, -91.5);
    k.cyl(14, 15.5, -97, 1.5, cap2);
    k.acorn(14, 15.5, -97);
    k.faller(9, 9, -97, 3, 3);
    k.faller(9, 10, -103, 3, 3);
    k.faller(9, 11, -109, 3, 3);
    k.cyl(9, 11, -117, 3, cap);
    k.ring(9, 12.3, -117, 1.8, 8);
    k.cyl(0, 6, -117, 2, cap2);
    k.bounce(0, 6, -117);
    k.acorn(0, 6, -118.9);
    k.box(9, 11, -130, 8, 8);
    k.goal(9, 11, -132);
    k.deco("shroom", 5, 11, -128);
  },
};

// --- World 3: Crystal Skies -----------------------------------------------------------------

const crystal: Level = {
  id: "crystal",
  name: "Crystal Skies",
  emoji: "💎",
  blurb: "Ride lifts through a sparkly purple sky. Watch the spinning bars!",
  needAcorns: 4,
  theme: { skyTop: 0x3a2a7a, skyHor: 0xd8b8f0, ground: 0xb8a8e8, side: 0x6a5a9a, leaf: 0x9a7ae0, flower: 0x8ae8ff, crystal: 0xb88aff, killY: -16 },
  build(k) {
    k.box(0, 0, 0, 10, 10);
    k.deco("crystal", -3, 0, 2);
    k.deco("crystal", 3.5, 0, -1, 0.7);
    k.mover(0, 0, -10, 3, 3, 0, 0, -8, 5);
    k.box(0, 0, -26, 6, 6);
    k.spinner(0, 0, -26, 2.8, 1.6);
    k.seeds([0, 0, -9], [0, 0, -23], 5);
    k.mover(0, 0, -34, 3, 3, 0, 6, 0, 5);
    k.box(0, 6, -41, 6, 4);
    k.checkpoint(2, 6, -41);
    k.cyl(-5, 7.5, -47, 1.6);
    k.cyl(-9, 9, -52, 1.6);
    k.cyl(-5, 10.5, -57, 1.6);
    k.cyl(-11, 14, -60, 1.2);
    k.acorn(-11, 14, -60);
    k.seeds([-5, 7.5, -47], [-5, 10.5, -57], 5);
    k.box(0, 10.5, -66, 8, 6);
    k.spinner(0, 10.5, -66, 3.5, -2);
    for (let i = 0; i < 4; i++) k.faller(0, 10.5, -72 - i * 4, 2.5, 2.5);
    k.seeds([0, 10.5, -72], [0, 10.5, -84], 4);
    k.box(0, 10.5, -92, 6, 6);
    k.bee(-2, 12.5, -90, 2, 12.5, -94);
    k.mover(7, 10.5, -92, 2.5, 2.5, 8, 0, 0, 5);
    k.cyl(20, 12, -92, 1.5);
    k.acorn(20, 12, -92);
    k.box(0, 12, -102, 6, 6);
    k.crate(-2, 12, -103);
    k.mover(0, 12, -110, 3, 3, 0, 0, -8, 4);
    k.box(0, 12, -126, 8, 8);
    k.goal(0, 12, -128);
    k.box(-8, 6, -126, 4, 4);
    k.bounce(-8, 6, -127);
    k.acorn(-8.5, 6, -124.8);
    k.deco("crystal", 3, 12, -124);
  },
};

// --- World 4: Ember Peaks -------------------------------------------------------------------

const ember: Level = {
  id: "ember",
  name: "Ember Peaks",
  emoji: "🌋",
  blurb: "Hop over spikes and lava on crumbly volcanic rocks.",
  needAcorns: 7,
  theme: { skyTop: 0x8a3a2a, skyHor: 0xffc890, ground: 0x8a6a5a, side: 0x4a3a3a, leaf: 0xe0803a, flower: 0xffb03a, crystal: 0xff7a3a, lava: 0xff6a1a, killY: -6 },
  build(k) {
    k.box(0, 0, 0, 10, 10);
    k.deco("crystal", -3, 0, 2);
    k.box(0, 0, -12, 4, 8);
    k.spikes(1, 0, -12, 2, 3);
    k.cyl(-4, 1, -21, 2);
    k.cyl(0, 2, -28, 2);
    k.cyl(4, 3, -35, 2);
    k.seeds([-1, 0, -10], [4, 3, -35], 6);
    k.box(4, 3, -46, 8, 10);
    k.beetle(1, 3, -43, 7, -43);
    k.beetle(7, 3, -49, 1, -49);
    k.spinner(4, 3, -46, 3.5, 1.8);
    k.checkpoint(6, 3, -49.5);
    k.box(-6, 3, -46, 3, 3);
    k.acorn(-6, 3, -46);
    k.mover(4, 3, -56, 3, 3, 0, 0, -12, 6);
    k.box(4, 3, -76, 6, 6);
    k.spikes(4, 3, -76, 6, 1.2);
    k.faller(4, 4, -83, 3, 3);
    k.faller(4, 5, -89, 3, 3);
    k.faller(4, 6, -95, 3, 3);
    k.seeds([4, 4, -83], [4, 6, -95], 3);
    k.box(4, 7, -104, 6, 6);
    k.crate(2, 7, -106);
    k.cyl(10, 10, -104, 1.2);
    k.acorn(10, 10, -104);
    k.box(4, 7, -116, 4, 8);
    k.spinner(4, 7, -114, 2.2, 2);
    k.spinner(4, 7, -118, 2.2, -2);
    k.cyl(-4, 9, -122, 1.3);
    k.acorn(-4, 9, -122);
    k.box(4, 7, -130, 8, 8);
    k.goal(4, 7, -132);
  },
};

// --- World 5: Cloud Castle ------------------------------------------------------------------

const castle: Level = {
  id: "castle",
  name: "Cloud Castle",
  emoji: "🏰",
  blurb: "Baron Bramble stole the Sky Garden's sunshine. Stomp him!",
  needAcorns: 9,
  theme: { skyTop: 0x2a3a6a, skyHor: 0xf0d8e8, ground: 0xe8e4f0, side: 0x9a96b0, leaf: 0xb8c8e8, flower: 0xffe08a, crystal: 0xfff08a, killY: -14 },
  build(k) {
    k.box(0, 0, 0, 10, 10);
    k.cyl(0, 0, -12, 2.5);
    k.cyl(4, 1.5, -19, 2.2);
    k.cyl(-5, 6, -22, 1.2);
    k.acorn(-5, 6, -22);
    k.cyl(0, 3, -26, 2.2);
    k.cyl(8, 7, -28, 1.2);
    k.acorn(8, 7, -28);
    k.seeds([0, 0, -12], [0, 3, -26], 6);
    k.box(0, 4, -33, 6, 4);
    k.checkpoint(2, 4, -33);
    k.boss(0, 4, -50, 15);
  },
};

export const LEVELS: Level[] = [meadow, grove, crystal, ember, castle];
