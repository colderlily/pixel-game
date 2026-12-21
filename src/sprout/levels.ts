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
    // One portal for every world, in a big half circle.
    const n = LEVELS.length;
    for (let i = 0; i < n; i++) {
      const a = Math.PI + (i - (n - 1) / 2) * 0.56;
      k.portal(i, Math.sin(a) * 16, 0, Math.cos(a) * 16, a + Math.PI);
    }
    for (const a of [0.45, 0.25, -0.25, -0.45]) k.deco(a > 0.3 || a < -0.3 ? "tree" : "bush", Math.sin(a) * 19, 0, Math.cos(a) * 19);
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

// --- World 5: Frosty Peaks ------------------------------------------------------------------

const frost: Level = {
  id: "frost",
  name: "Frosty Peaks",
  emoji: "❄️",
  blurb: "Snowy mountains and icy ledges. Hop across icy ledges to the top!",
  needAcorns: 9,
  theme: { skyTop: 0x5a8ad8, skyHor: 0xeaf4ff, ground: 0xf4f8ff, side: 0x9ab0c8, leaf: 0x4a8a7a, flower: 0x8ae8ff, crystal: 0xaaf0ff, killY: -14 },
  build(k) {
    k.box(0, 0, 0, 10, 10);
    k.deco("tree", -3, 0, 3);
    k.deco("crystal", 3, 0, -2, 0.7);
    k.box(0, 0, -12, 4, 8);
    k.cyl(-4, 1.5, -20, 2);
    k.cyl(1, 3, -26, 2);
    k.cyl(6, 4.5, -32, 2);
    k.seeds([0, 0, -10], [6, 4.5, -32], 6);
    k.box(6, 4.5, -42, 8, 8);
    k.beetle(3, 4.5, -42, 9, -42);
    k.checkpoint(8, 4.5, -44);
    k.cyl(-2, 7, -42, 1.3);
    k.acorn(-2, 7, -42);
    k.mover(6, 4.5, -51, 3, 3, 0, 0, -10, 6);
    k.box(6, 4.5, -70, 6, 6);
    k.spinner(6, 4.5, -70, 2.6, 1.5);
    k.faller(6, 5.5, -77, 3, 3);
    k.faller(6, 6.5, -83, 3, 3);
    k.faller(6, 7.5, -89, 3, 3);
    k.seeds([6, 5.5, -77], [6, 7.5, -89], 3);
    k.box(6, 8, -98, 8, 8);
    k.bee(3, 10, -96, 9, 10, -100);
    k.crate(3, 8, -101);
    k.bounce(9, 8, -100);
    k.cyl(12, 13, -106, 1.4);
    k.acorn(12, 13, -106);
    k.box(6, 8, -110, 4, 8);
    k.spikes(6, 8, -110, 4, 1.2);
    k.box(6, 8, -122, 8, 8);
    k.goal(6, 8, -124);
    k.deco("tree", 3, 8, -120, 0.8);
    k.box(-4, 4, -122, 4, 4);
    k.bounce(-4, 4, -123);
    k.acorn(-4.5, 4, -120.8);
  },
};

// --- World 6: Candy Clouds ------------------------------------------------------------------

const candy: Level = {
  id: "candy",
  name: "Candy Clouds",
  emoji: "🍭",
  blurb: "Sweet pink clouds with bouncy pads everywhere!",
  needAcorns: 11,
  theme: { skyTop: 0xff8ac8, skyHor: 0xfff0f8, ground: 0xffc8e8, side: 0xffffff, leaf: 0xff6aa8, flower: 0x8ae8ff, crystal: 0xff6ab8, killY: -14 },
  build(k) {
    const pink = { color: 0xff8ac8, side: 0xffffff };
    const mint = { color: 0x8af0c8, side: 0xffffff };
    k.box(0, 0, 0, 10, 10);
    k.deco("bush", -3, 0, 3);
    k.deco("shroom", 3.5, 0, 2, 0.7);
    k.bounce(0, 0, -3);
    k.seeds([0, 2, -4], [0, 6, -11], 4);
    k.box(0, 5, -12, 6, 6);
    k.cyl(0, 5, -20, 2.2, pink);
    k.bounce(0, 5, -20);
    k.box(0, 10, -30, 6, 6);
    k.checkpoint(2, 10, -29);
    k.cyl(-5, 10, -37, 1.5, mint);
    k.cyl(-9, 11, -43, 1.5, pink);
    k.cyl(-5, 12, -49, 1.5, mint);
    k.bee(-7, 13.5, -40, -7, 13.5, -47);
    k.seeds([-5, 10, -37], [-5, 12, -49], 5);
    k.cyl(-15, 12, -46, 1.2, pink);
    k.acorn(-15, 12, -46);
    k.box(0, 12, -58, 8, 6);
    k.beetle(-3, 12, -58, 3, -58);
    k.mover(0, 12, -66, 3, 3, 8, 0, 0, 5);
    k.box(16, 12, -66, 5, 5);
    k.acorn(16, 12, -67);
    k.box(16, 12, -76, 5, 6);
    k.bounce(16, 12, -77);
    k.seeds([16, 15, -79], [16, 18, -85], 3);
    k.box(16, 17, -88, 6, 6);
    k.spinner(16, 17, -88, 2.6, -1.6);
    k.faller(16, 17, -95, 3, 3);
    k.faller(16, 17, -101, 3, 3);
    k.faller(16, 17, -107, 3, 3);
    k.box(16, 17, -117, 8, 8);
    k.crate(13, 17, -115);
    k.goal(16, 17, -119);
    k.cyl(24, 20, -117, 1.2, mint);
    k.acorn(24, 20, -117);
    k.deco("shroom", 18, 17, -114);
  },
};

// --- World 7: Coral Lagoon ------------------------------------------------------------------

const lagoon: Level = {
  id: "lagoon",
  name: "Coral Lagoon",
  emoji: "🌊",
  blurb: "Sandy islands over the deep blue sea. Don't fall in the water!",
  needAcorns: 13,
  theme: { skyTop: 0x2a8ac8, skyHor: 0xc8f4f0, ground: 0xf0e0a8, side: 0xd8a87a, leaf: 0x3ab87a, flower: 0xff8a6a, crystal: 0x5ae8d8, lava: 0x2a9ad8, killY: -6 },
  build(k) {
    k.box(0, 0, 0, 10, 10);
    k.deco("tree", -3, 0, 2);
    k.cyl(0, 0, -10, 2);
    k.cyl(5, 0, -16, 2);
    k.cyl(0, 0, -22, 2);
    k.cyl(-5, 0, -28, 2);
    k.seeds([0, 0, -10], [-5, 0, -28], 6);
    k.mover(-5, 0, -36, 3, 3, 0, 0, -10, 5);
    k.box(-5, 0, -54, 8, 6);
    k.checkpoint(-3, 0, -53);
    k.beetle(-8, 0, -55, -2, -55);
    k.box(-14, 0, -54, 3, 3);
    k.acorn(-14, 0, -54);
    k.box(-5, 1.5, -64, 4, 6);
    k.spinner(-5, 1.5, -64, 1.8, 1.8);
    k.cyl(0, 3, -72, 2);
    k.cyl(6, 4.5, -77, 2);
    k.bee(3, 6.5, -74, 3, 6.5, -79);
    k.cyl(12, 6, -82, 2);
    k.box(12, 6, -92, 8, 8);
    k.crate(10, 6, -94);
    k.bounce(15, 6, -95);
    k.cyl(15, 11, -101, 1.3);
    k.acorn(15, 11, -101);
    k.faller(12, 6, -101, 3, 3);
    k.faller(12, 6, -107, 3, 3);
    k.faller(12, 6, -113, 3, 3);
    k.seeds([12, 6, -101], [12, 6, -113], 3);
    k.box(12, 6, -123, 8, 8);
    k.goal(12, 6, -125);
    k.deco("tree", 9, 6, -121, 0.8);
    k.cyl(20, 8.5, -123, 1.2);
    k.acorn(20, 8.5, -123);
  },
};

// --- World 8: Firefly Forest ----------------------------------------------------------------

const night: Level = {
  id: "night",
  name: "Firefly Forest",
  emoji: "🌙",
  blurb: "A dark forest at night. Follow the glowing seeds through the dark!",
  needAcorns: 16,
  theme: { skyTop: 0x0a1030, skyHor: 0x3a3a7a, ground: 0x3a6a4a, side: 0x4a3a3a, leaf: 0x2a5a4a, flower: 0xfff08a, crystal: 0xfff08a, killY: -14 },
  build(k) {
    k.box(0, 0, 0, 10, 10);
    k.deco("tree", -3, 0, 3);
    k.deco("tree", 3.5, 0, 2, 0.8);
    k.box(0, 0, -13, 6, 8);
    k.beetle(-2, 0, -13, 2, -13);
    k.box(0, 2, -24, 5, 6);
    k.box(0, 4, -34, 5, 6);
    k.seeds([0, 0, -9], [0, 4, -34], 6);
    k.box(0, 4, -45, 8, 8);
    k.checkpoint(3, 4, -47);
    k.spinner(0, 4, -45, 3.2, 2);
    k.cyl(-7, 7, -45, 1.3);
    k.acorn(-7, 7, -45);
    k.mover(0, 4, -55, 3, 3, 0, 6, 0, 5);
    k.box(0, 10, -62, 6, 4);
    k.faller(0, 10, -69, 2.5, 2.5);
    k.faller(-5, 10, -74, 2.5, 2.5);
    k.faller(0, 10, -79, 2.5, 2.5);
    k.seeds([0, 10, -69], [0, 10, -79], 3);
    k.box(0, 10, -87, 6, 6);
    k.bee(-2, 12, -87, 2, 12, -87);
    k.crate(2, 10, -89);
    k.mover(0, 10, -95, 3, 3, 0, 0, -10, 6);
    k.box(0, 10, -114, 8, 8);
    k.beetle(-3, 10, -112, 3, -112);
    k.spikes(2, 10, -116, 3, 1.2);
    k.bounce(-3, 10, -116);
    k.cyl(-8, 15, -122, 1.4);
    k.acorn(-8, 15, -122);
    k.deco("tree", 3, 10, -111, 0.8);
    k.box(0, 10, -125, 6, 6);
    k.goal(0, 10, -126);
    k.box(7, 7, -125, 3, 3);
    k.bounce(7, 7, -126);
    k.acorn(7, 7, -124.3);
  },
};

// --- World 9: Clockwork Tower ---------------------------------------------------------------

const clock: Level = {
  id: "clock",
  name: "Clockwork Tower",
  emoji: "⚙️",
  blurb: "Climb a giant tower of gears and lifts. Watch the spinning gears!",
  needAcorns: 19,
  theme: { skyTop: 0x6a4a2a, skyHor: 0xf0d8a8, ground: 0xc8a060, side: 0x7a5a3a, leaf: 0xa8883a, flower: 0xffd23a, crystal: 0xffb03a, killY: -14 },
  build(k) {
    k.box(0, 0, 0, 10, 10);
    k.deco("crystal", -3, 0, 2);
    k.box(0, 0, -12, 6, 6);
    k.spinner(0, 0, -12, 2.6, 2.2);
    k.mover(0, 0, -20, 3, 3, 0, 6, 0, 4);
    k.box(0, 6, -27, 6, 6);
    k.mover(7, 6, -27, 3, 3, 0, 6, 0, 4);
    k.box(14, 12, -27, 6, 6);
    k.spinner(14, 12, -27, 2.6, -2.2);
    k.cyl(20, 14.5, -27, 1.3);
    k.acorn(20, 14.5, -27);
    k.box(14, 12, -37, 4, 6);
    k.spikes(14, 12, -37, 4, 1);
    k.faller(14, 13, -44, 3, 3);
    k.faller(14, 14, -50, 3, 3);
    k.faller(14, 15, -56, 3, 3);
    k.seeds([14, 13, -44], [14, 15, -56], 3);
    k.box(14, 16, -65, 8, 8);
    k.checkpoint(16, 16, -63);
    k.beetle(11, 16, -66, 17, -66);
    k.cyl(22, 18, -65, 1.2);
    k.acorn(22, 18, -65);
    k.mover(14, 16, -73, 3, 3, -12, 0, 0, 6);
    k.box(-4, 16, -73, 6, 6);
    k.bounce(-4, 16, -74);
    k.seeds([-4, 19, -76], [-4, 22, -81], 3);
    k.box(-4, 21, -84, 6, 6);
    k.spinner(-4, 21, -84, 2.6, 2.5);
    k.crate(-6, 21, -86);
    k.mover(-4, 21, -92, 3, 3, 0, 0, -10, 5);
    k.box(-4, 21, -110, 8, 6);
    k.goal(-4, 21, -111);
    k.deco("crystal", -1, 21, -108);
    k.cyl(-12, 23.5, -110, 1.2);
    k.acorn(-12, 23.5, -110);
  },
};

// --- World 10: Cloud Castle ------------------------------------------------------------------

const castle: Level = {
  id: "castle",
  name: "Cloud Castle",
  emoji: "🏰",
  blurb: "Baron Bramble stole the Sky Garden's sunshine. Stomp him!",
  needAcorns: 22,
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

export const LEVELS: Level[] = [meadow, grove, crystal, ember, frost, candy, lagoon, night, clock, castle];
