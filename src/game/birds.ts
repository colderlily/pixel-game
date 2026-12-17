import * as THREE from "three";
import { boxMesh } from "../render/voxel";
import type { IslandId } from "../world/layout";

// Real North American birds hidden in the trees. Colors follow each species'
// adult male, and every fact is true.

export type BirdId =
  | "cardinal"
  | "blueJay"
  | "robin"
  | "chickadee"
  | "goldfinch"
  | "woodpecker"
  | "owl"
  | "hummingbird"
  | "waxwing"
  | "kingfisher"
  | "eagle"
  | "bluebird"
  | "mallard"
  | "woodDuck"
  | "muteSwan"
  | "trumpeterSwan"
  | "canadaGoose"
  | "loon"
  | "heron"
  | "pelican"
  | "gull";

/** Where a bird lives: up a tree, swimming on the pond or the sea, standing on the shore, or on the Tidewatch pier. */
export type BirdHabitat = "tree" | "pond" | "sea" | "shore" | "pier";

export interface BirdLook {
  body: number;
  breast: number;
  head: number;
  wing: number;
  tail?: number;
  beak: number;
  /** Size relative to a robin-sized songbird. */
  size: number;
  crest?: number;
  cap?: number;
  mask?: number;
  bib?: number;
  cheek?: number;
  collar?: number;
  wingTip?: number;
  tailTip?: number;
  earTufts?: boolean;
  eye?: number;
  longBeak?: boolean;
  upright?: boolean;
  /** Floats on the water: no legs or nest, low wide body. */
  swims?: boolean;
  /** Swans, geese, loons and herons: a neck between body and head. */
  neck?: number;
  /** Herons: long legs to wade on. */
  longLegs?: number;
}

export interface BirdInfo {
  id: BirdId;
  name: string;
  scientific: string;
  /** Where it perches in this world: near the Birdwatch Balcony, or on an outer island. */
  home: "balcony" | IslandId;
  /** Defaults to "tree". */
  habitat?: BirdHabitat;
  /** Wikipedia article title, for the real photo on the bird card. */
  wiki: string;
  hint: string;
  look: BirdLook;
  facts: string[];
}

export const BIRDS: BirdInfo[] = [
  {
    id: "cardinal",
    wiki: "Northern_cardinal",
    name: "Northern Cardinal",
    scientific: "Cardinalis cardinalis",
    home: "balcony",
    hint: "A flash of red near the Birdwatch Balcony.",
    look: { body: 0xc8102e, breast: 0xd62a3a, head: 0xc8102e, wing: 0xa30d25, beak: 0xf0742a, size: 1, crest: 0xc8102e, mask: 0x1a1a1a },
    facts: [
      "Male cardinals are bright red. Females are mostly tan, with red on their wings, tail and crest.",
      "Unlike many songbirds, female cardinals sing too, sometimes even from the nest.",
      "During courtship, a male may feed the female a seed, beak to beak.",
    ],
  },
  {
    id: "blueJay",
    wiki: "Blue_jay",
    name: "Blue Jay",
    scientific: "Cyanocitta cristata",
    home: "balcony",
    hint: "A loud, crested blue bird near the Birdwatch Balcony.",
    look: { body: 0x3b6fb6, breast: 0xe8ecef, head: 0x4a7fc4, wing: 0x2f5fa8, tail: 0x3466b0, beak: 0x1a1a1a, size: 1.15, crest: 0x4a7fc4, collar: 0x1a1a1a, wingTip: 0xf4f4f4 },
    facts: [
      "Blue jay feathers have no blue pigment. Their shape scatters light so they look blue.",
      "Blue jays can copy the screams of hawks, especially the Red-shouldered Hawk.",
      "They bury acorns to eat later. The ones they forget can grow into new oak trees.",
    ],
  },
  {
    id: "robin",
    wiki: "American_robin",
    name: "American Robin",
    scientific: "Turdus migratorius",
    home: "balcony",
    hint: "An orange-breasted bird near the Birdwatch Balcony.",
    look: { body: 0x5b5650, breast: 0xd9622b, head: 0x2e2b29, wing: 0x4d4843, beak: 0xe8b828, size: 1.05 },
    facts: [
      "Robins find earthworms mostly by sight, tilting their heads to watch the ground.",
      "Their eggs are such a famous pale blue that the color is called \"robin's egg blue.\"",
      "Robins are often among the first birds to start singing at dawn.",
    ],
  },
  {
    id: "chickadee",
    wiki: "Black-capped_chickadee",
    name: "Black-capped Chickadee",
    scientific: "Poecile atricapillus",
    home: "balcony",
    hint: "A tiny bird with a black cap near the Birdwatch Balcony.",
    look: { body: 0x8e9296, breast: 0xf1ece0, head: 0xf4f4f0, wing: 0x6f7377, beak: 0x1a1a1a, size: 0.75, cap: 0x141414, bib: 0x141414 },
    facts: [
      "Its call sounds like its name: chick-a-dee-dee-dee.",
      "The more \"dee\" notes in the call, the more dangerous the predator it is warning about.",
      "Chickadees hide seeds in many separate spots and remember where they put them.",
    ],
  },
  {
    id: "goldfinch",
    wiki: "American_goldfinch",
    name: "American Goldfinch",
    scientific: "Spinus tristis",
    home: "balcony",
    hint: "A bright yellow bird near the Birdwatch Balcony.",
    look: { body: 0xf5d000, breast: 0xf8dc1e, head: 0xf5d000, wing: 0x1a1a1a, tail: 0x1a1a1a, beak: 0xf0a35a, size: 0.75, cap: 0x141414, wingTip: 0xf4f4f4 },
    facts: [
      "Goldfinches eat almost nothing but seeds. Few birds are stricter vegetarians.",
      "Males are bright yellow in spring and summer, then turn a dull olive-brown for winter.",
      "They nest late in summer, when thistle seeds and soft thistle down are ready.",
    ],
  },
  {
    id: "woodpecker",
    wiki: "Pileated_woodpecker",
    name: "Pileated Woodpecker",
    scientific: "Dryocopus pileatus",
    home: "balcony",
    hint: "A big woodpecker with a red crest near the Birdwatch Balcony.",
    look: { body: 0x1b1b1b, breast: 0x222222, head: 0x1b1b1b, wing: 0x1b1b1b, beak: 0x4a4a4a, size: 1.7, crest: 0xd6202a, cheek: 0xf2f2f2, longBeak: true, upright: true },
    facts: [
      "It is about the size of a crow, one of the biggest woodpeckers in North America.",
      "It chisels big rectangular holes in trees to reach carpenter ants inside.",
      "Its old nest holes become homes for owls, ducks and bats.",
    ],
  },
  {
    id: "owl",
    wiki: "Great_horned_owl",
    name: "Great Horned Owl",
    scientific: "Bubo virginianus",
    home: "forest",
    hint: "Something big and watchful in the woods of Whisperwood.",
    look: { body: 0x7a5c3e, breast: 0xb59a74, head: 0x7a5c3e, wing: 0x5e452e, beak: 0x3a3a3a, size: 1.9, cheek: 0xc9935a, earTufts: true, eye: 0xf2c21a, upright: true },
    facts: [
      "The \"horns\" are just tufts of feathers. They aren't ears or horns at all.",
      "Owls can't move their eyes, so they turn their heads instead, up to about 270 degrees.",
      "It is one of the few animals that regularly hunts skunks.",
    ],
  },
  {
    id: "hummingbird",
    wiki: "Ruby-throated_hummingbird",
    name: "Ruby-throated Hummingbird",
    scientific: "Archilochus colubris",
    home: "village",
    hint: "A tiny, buzzing bird among the flowers of Hearth Isle.",
    look: { body: 0x2f8a4a, breast: 0xd8d8d0, head: 0x2f8a4a, wing: 0x3a3a3a, beak: 0x1a1a1a, size: 0.5, bib: 0xc4122f, longBeak: true },
    facts: [
      "It beats its wings about 50 times every second.",
      "Each fall, many fly nonstop across the Gulf of Mexico, about 500 miles.",
      "Only males have the shiny red throat, and in the wrong light it can look black.",
    ],
  },
  {
    id: "waxwing",
    wiki: "Cedar_waxwing",
    name: "Cedar Waxwing",
    scientific: "Bombycilla cedrorum",
    home: "farm",
    hint: "A sleek, masked berry-eater on Harvest Isle.",
    look: { body: 0xb08a5a, breast: 0xd8c08a, head: 0xa9845a, wing: 0x7d7b78, beak: 0x1a1a1a, size: 0.9, crest: 0xa9845a, mask: 0x141414, wingTip: 0xc8302a, tailTip: 0xf2d02a },
    facts: [
      "The red tips on its wings look like drops of sealing wax, which is how it got its name.",
      "It eats so much fruit that it can get tipsy from overripe, fermented berries.",
      "Waxwings sometimes pass a berry back and forth down a line of birds on a branch.",
    ],
  },
  {
    id: "kingfisher",
    wiki: "Belted_kingfisher",
    name: "Belted Kingfisher",
    scientific: "Megaceryle alcyon",
    home: "fisher",
    hint: "A shaggy-crested fisher watching the water at Tidewatch.",
    look: { body: 0x5b7a98, breast: 0xf4f4f0, head: 0x5b7a98, wing: 0x4e6c88, beak: 0x1a1a1a, size: 1.25, crest: 0x5b7a98, collar: 0xf4f4f0, longBeak: true },
    facts: [
      "It dives headfirst into the water to catch fish.",
      "Females are more colorful than males, with an extra rusty-orange band across the belly.",
      "It nests in a tunnel it digs into a dirt bank, sometimes several feet long.",
    ],
  },
  {
    id: "eagle",
    wiki: "Bald_eagle",
    name: "Bald Eagle",
    scientific: "Haliaeetus leucocephalus",
    home: "lighthouseNorth",
    hint: "A huge bird with a white head, high up on North Light.",
    look: { body: 0x3b2a1e, breast: 0x3b2a1e, head: 0xf4f4f0, wing: 0x33241a, tail: 0xf4f4f0, beak: 0xf2c230, size: 2.5, eye: 0xf2c230, upright: true },
    facts: [
      "It has been the national bird of the United States since 1782.",
      "Young bald eagles are brown all over. The white head and tail come in at about five years old.",
      "Their stick nests are enormous. Some have weighed more than a ton.",
    ],
  },
  {
    id: "bluebird",
    wiki: "Eastern_bluebird",
    name: "Eastern Bluebird",
    scientific: "Sialia sialis",
    home: "lighthouseSouth",
    hint: "A bright blue bird with a rusty chest on South Light.",
    look: { body: 0x3a6fd8, breast: 0xd8783a, head: 0x3a6fd8, wing: 0x2f5fc4, beak: 0x1a1a1a, size: 0.9 },
    facts: [
      "It perches low, then drops to the ground to snatch insects.",
      "Bluebird numbers fell, then bounced back thanks to people putting up nest boxes.",
      "Like the blue jay's, its blue comes from how its feathers scatter light, not from blue pigment.",
    ],
  },

  // --- Water and shore birds -------------------------------------------------------
  {
    id: "mallard",
    wiki: "Mallard",
    name: "Mallard",
    scientific: "Anas platyrhynchos",
    home: "main",
    habitat: "pond",
    hint: "A green-headed duck paddling on the village pond.",
    look: { body: 0x9a9a92, breast: 0x6b3a2a, head: 0x1f6b3a, wing: 0x7d776c, tail: 0x1a1a1a, beak: 0xe8c22a, size: 1.3, collar: 0xf4f4f0, wingTip: 0x3a4fb0, swims: true },
    facts: [
      "Male mallards have a shiny green head. Females are mottled brown all over.",
      "Nearly all farm ducks are descended from wild mallards.",
      "Mallards are dabbling ducks: they tip forward, tail up, to feed instead of diving.",
    ],
  },
  {
    id: "woodDuck",
    wiki: "Wood_duck",
    name: "Wood Duck",
    scientific: "Aix sponsa",
    home: "main",
    habitat: "pond",
    hint: "A very colorful duck on the village pond.",
    look: { body: 0xb59a6a, breast: 0x7a3a2a, head: 0x2a6a4a, wing: 0x2a3a5a, tail: 0x1a1a1a, beak: 0xd0402a, size: 1.15, crest: 0x3a2a6a, cheek: 0xf4f4f0, eye: 0xd0302a, swims: true },
    facts: [
      "Wood ducks nest in holes in trees, sometimes high above the ground.",
      "A day after hatching, the ducklings jump out of the nest hole, sometimes from 50 feet up, and land unhurt.",
      "They have sharp claws for gripping bark and perching on branches, which is unusual for a duck.",
    ],
  },
  {
    id: "muteSwan",
    wiki: "Mute_swan",
    name: "Mute Swan",
    scientific: "Cygnus olor",
    home: "main",
    habitat: "sea",
    hint: "A big white swan with an orange bill, off Greenmeadow's shore.",
    look: { body: 0xf4f4f0, breast: 0xf4f4f0, head: 0xf4f4f0, wing: 0xebebe6, beak: 0xe87a2a, size: 1.6, mask: 0x1a1a1a, neck: 0xf4f4f0, swims: true },
    facts: [
      "Despite its name, it isn't silent: it hisses, grunts and snorts.",
      "Its wings make a loud, throbbing whoosh when it flies.",
      "It's one of the heaviest flying birds. Big males can weigh about 30 pounds.",
    ],
  },
  {
    id: "trumpeterSwan",
    wiki: "Trumpeter_swan",
    name: "Trumpeter Swan",
    scientific: "Cygnus buccinator",
    home: "forest",
    habitat: "sea",
    hint: "A huge white swan with a black bill, off the shore of Whisperwood.",
    look: { body: 0xf4f4f0, breast: 0xf4f4f0, head: 0xf4f4f0, wing: 0xebebe6, beak: 0x1a1a1a, size: 1.75, neck: 0xf4f4f0, swims: true },
    facts: [
      "It's the heaviest bird native to North America.",
      "It's named for its loud call, which sounds like a trumpet or a French horn.",
      "By the 1930s it was almost gone, but protection helped its numbers recover.",
    ],
  },
  {
    id: "canadaGoose",
    wiki: "Canada_goose",
    name: "Canada Goose",
    scientific: "Branta canadensis",
    home: "farm",
    habitat: "sea",
    hint: "A goose with a black neck and white chinstrap, off Harvest Isle.",
    look: { body: 0x7a6a58, breast: 0xd8d0c0, head: 0x141414, wing: 0x5e5244, tail: 0x141414, beak: 0x141414, size: 1.5, cheek: 0xf4f4f0, neck: 0x141414, swims: true },
    facts: [
      "Flocks fly in a V shape and take turns leading at the front.",
      "Goose pairs usually stay together for life.",
      "Goslings can walk, swim and find their own food within a day of hatching.",
    ],
  },
  {
    id: "loon",
    wiki: "Common_loon",
    name: "Common Loon",
    scientific: "Gavia immer",
    home: "fisher",
    habitat: "sea",
    hint: "A black-and-white diving bird out on the water near Tidewatch.",
    look: { body: 0x1a1a1a, breast: 0xf4f4f0, head: 0x14241e, wing: 0x1a1a1a, beak: 0x1a1a1a, size: 1.35, collar: 0xf4f4f0, wingTip: 0xf4f4f0, eye: 0xc8202a, neck: 0x14241e, swims: true },
    facts: [
      "Loons can dive as deep as about 200 feet to chase fish.",
      "Unlike most birds, loons have solid bones, which help them sink and dive.",
      "Their eerie, wailing call carries a long way across the water at night.",
    ],
  },
  {
    id: "heron",
    wiki: "Great_blue_heron",
    name: "Great Blue Heron",
    scientific: "Ardea herodias",
    home: "lighthouseSouth",
    habitat: "shore",
    hint: "A very tall gray-blue bird standing on the shore of South Light.",
    look: { body: 0x6f86a0, breast: 0x8a9db2, head: 0xf4f4f0, wing: 0x5e7590, beak: 0xe8b828, size: 1.6, mask: 0x1a1a1a, neck: 0x8a9db2, longLegs: 0x5a4a3a, longBeak: true, upright: true },
    facts: [
      "It hunts by standing very still in shallow water, then striking fish with its sharp bill.",
      "It can stand over 4 feet tall but weighs only about 5 or 6 pounds, partly thanks to hollow bones.",
      "Herons nest together in groups called heronries, often high up in trees.",
    ],
  },
  {
    id: "pelican",
    wiki: "Brown_pelican",
    name: "Brown Pelican",
    scientific: "Pelecanus occidentalis",
    home: "fisher",
    habitat: "pier",
    hint: "A big fishing bird resting at the end of the Tidewatch pier.",
    look: { body: 0x6b5a48, breast: 0x5e4e3e, head: 0xf2e6b8, wing: 0x55473a, beak: 0x9a8a72, size: 1.8, neck: 0x5a3a2a, longBeak: true, bib: 0x3a3028, upright: true },
    facts: [
      "It's the only pelican that dives headfirst from the air to catch fish.",
      "Its stretchy throat pouch can hold up to about 3 gallons of water.",
      "It's the state bird of Louisiana.",
    ],
  },
  {
    id: "gull",
    wiki: "Ring-billed_gull",
    name: "Ring-billed Gull",
    scientific: "Larus delawarensis",
    home: "village",
    habitat: "shore",
    hint: "A gray-and-white gull on the beach of Hearth Isle.",
    look: { body: 0xb8c0c8, breast: 0xf4f4f0, head: 0xf4f4f0, wing: 0xa8b0b8, tail: 0xf4f4f0, beak: 0xe8c22a, size: 1.15, wingTip: 0x1a1a1a, eye: 0xe8c22a },
    facts: [
      "It's named for the black ring around its yellow bill.",
      "Ring-billed gulls often live far from the sea, around lakes, fields and even parking lots.",
      "Young gulls take about three years to grow their adult gray-and-white feathers.",
    ],
  },
];

export interface BirdModel {
  root: THREE.Group;
  head: THREE.Group;
  wings: THREE.Object3D[];
}

/** A little blocky bird, standing on y = 0 and facing +z. */
export function buildBird(look: BirdLook): BirdModel {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const add = (w: number, h: number, d: number, color: number, x: number, y: number, z: number, parent: THREE.Object3D = body) => {
    const m = boxMesh(w, h, d, color, x, y, z);
    parent.add(m);
    return m;
  };
  const upright = look.upright === true && !look.swims;
  const swims = look.swims === true;
  // Legs (long ones lift the whole bird up), body, breast
  const legH = look.longLegs !== undefined ? 0.4 : swims ? 0 : 0.06;
  if (legH) for (const s of [-1, 1]) add(0.03, legH, 0.03, look.longLegs ?? 0x4a3a2a, s * 0.05, 0, 0.02);
  if (look.longLegs !== undefined) body.position.y = legH - 0.06;
  if (swims) {
    add(0.24, 0.14, 0.38, look.body, 0, -0.04, -0.02);
    add(0.2, 0.12, 0.06, look.breast, 0, -0.03, 0.17);
  } else if (upright) {
    add(0.22, 0.32, 0.2, look.body, 0, 0.05, -0.02);
    add(0.18, 0.26, 0.04, look.breast, 0, 0.07, 0.08);
  } else {
    add(0.2, 0.17, 0.3, look.body, 0, 0.06, -0.02);
    add(0.17, 0.12, 0.05, look.breast, 0, 0.07, 0.13);
  }
  // Tail
  const tail = add(0.12, 0.04, upright ? 0.16 : 0.2, look.tail ?? look.wing, 0, upright ? 0.06 : 0.15, upright ? -0.16 : -0.25);
  tail.rotation.x = upright ? -1.1 : -0.35;
  if (look.tailTip !== undefined) add(0.12, 0.04, 0.04, look.tailTip, 0, upright ? 0.0 : 0.13, upright ? -0.2 : -0.36);
  // Wings
  const wings: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(s * 0.11, upright ? 0.33 : 0.2, 0);
    add(0.03, upright ? 0.24 : 0.12, upright ? 0.16 : 0.24, look.wing, 0, upright ? -0.24 : -0.12, -0.03, wing);
    if (look.wingTip !== undefined) add(0.035, 0.04, 0.06, look.wingTip, 0, upright ? -0.22 : -0.1, -0.13, wing);
    body.add(wing);
    wings.push(wing);
  }
  // Neck and head
  const head = new THREE.Group();
  if (look.neck !== undefined) {
    const neckH = swims ? 0.3 : 0.26;
    const neckY = swims ? 0.06 : upright ? 0.3 : 0.18;
    const neckZ = swims ? 0.14 : 0.06;
    add(0.07, neckH, 0.07, look.neck, 0, neckY, neckZ);
    head.position.set(0, neckY + neckH + 0.03, neckZ + 0.03);
  } else {
    head.position.set(0, swims ? 0.12 : upright ? 0.37 : 0.22, swims ? 0.15 : upright ? 0.02 : 0.11);
  }
  body.add(head);
  const hs = upright ? 0.19 : 0.14;
  add(hs, hs, hs, look.head, 0, 0, 0, head);
  if (look.cap !== undefined) add(hs + 0.01, hs * 0.35, hs + 0.01, look.cap, 0, hs * 0.68, 0, head);
  if (look.cheek !== undefined) add(hs + 0.02, hs * 0.35, hs * 0.7, look.cheek, 0, hs * 0.2, 0.01, head);
  if (look.mask !== undefined) add(hs + 0.015, hs * 0.3, hs * 0.5, look.mask, 0, hs * 0.38, hs * 0.3, head);
  if (look.bib !== undefined) add(hs * 0.7, hs * 0.4, 0.03, look.bib, 0, -hs * 0.35, hs / 2, head);
  if (look.collar !== undefined) add(hs + 0.02, 0.035, hs + 0.02, look.collar, 0, -0.025, 0, head);
  if (look.crest !== undefined) {
    const crest = add(hs * 0.45, hs * 0.55, hs * 0.5, look.crest, 0, hs * 0.85, -hs * 0.2, head);
    crest.rotation.x = -0.5;
  }
  if (look.earTufts) for (const s of [-1, 1]) add(0.04, 0.09, 0.04, look.head, s * hs * 0.35, hs, 0, head).rotation.z = s * 0.3;
  // Eyes and beak
  const eyeSize = upright ? 0.04 : 0.028;
  for (const s of [-1, 1]) {
    if (look.eye !== undefined) add(eyeSize, eyeSize, 0.01, look.eye, s * hs * 0.27, hs * 0.5, hs / 2 + 0.003, head);
    add(eyeSize * 0.6, eyeSize * 0.6, 0.01, 0x0d0d0d, s * hs * 0.27, hs * 0.5 + eyeSize * 0.2, hs / 2 + 0.008, head);
  }
  const beakLength = look.longBeak ? hs * 0.95 : hs * 0.45;
  add(hs * 0.25, hs * 0.2, beakLength, look.beak, 0, hs * 0.3, hs / 2 + beakLength / 2, head);

  body.scale.setScalar(look.size);
  // Tree birds sit on a nest, so they read as living in the tree.
  if (!swims && look.longLegs === undefined) {
    const nest = new THREE.Group();
    add(0.34, 0.06, 0.34, 0x7a5a32, 0, -0.06, 0, nest);
    for (const [x, z] of [[-0.15, 0], [0.15, 0], [0, -0.15], [0, 0.15]]) add(0.1, 0.07, 0.1, 0x8f6a3c, x, -0.02, z, nest);
    nest.scale.setScalar(Math.max(1, look.size * 0.7));
    root.add(nest);
  }
  return { root, head, wings };
}

/** Coins for adding a bird to the journal; feeding it first earns a little more. */
export const JOURNAL_REWARD = 5;
export const FEED_REWARD = 12;
/** Reward for finding every bird. */
export const BIRD_EXPERT_HEARTS = 1;


// More true facts for each bird, shown on its card after the first three.
const MORE_FACTS: Record<BirdId, string[]> = {
  cardinal: [
    "Cardinals don't migrate, so you can see them all year, even in snowy winters.",
    "It's the state bird of seven US states, more than any other bird.",
    "Males sometimes attack their own reflection in windows, thinking it's a rival.",
  ],
  blueJay: [
    "Blue jay pairs often stay together for life.",
    "A blue jay can carry several acorns at once, some in a stretchy pouch in its throat.",
    "Its crest goes up when it's excited or upset and lies flat when it's calm.",
  ],
  robin: [
    "It's the state bird of Connecticut, Michigan and Wisconsin.",
    "In fall and winter, robins switch to eating lots of fruit and berries.",
    "A pair of robins can raise up to three broods of chicks in one year.",
  ],
  chickadee: [
    "Every fall, chickadees grow new brain cells that help them remember where they hid food.",
    "On cold winter nights, a chickadee can lower its body temperature to save energy.",
    "It's the state bird of Maine and Massachusetts.",
  ],
  goldfinch: [
    "It's the state bird of Iowa, New Jersey and Washington.",
    "Goldfinches fly in a bouncy, roller-coaster pattern.",
    "Its flight call is often said to sound like \"po-ta-to-chip.\"",
  ],
  woodpecker: [
    "Its loud drumming on trees claims its territory and keeps in touch with its mate.",
    "A pair stays together on its territory all year round.",
    "Its long, sticky tongue has tiny barbs for pulling ants out of their tunnels.",
  ],
  owl: [
    "Great horned owls nest earlier than almost any other North American bird, often in the middle of winter.",
    "Soft edges on its feathers make its flight almost silent.",
    "It doesn't build a nest of its own. It often moves into an old hawk, crow or squirrel nest.",
  ],
  hummingbird: [
    "Its legs are so short it can't walk or hop. It can only shuffle along a perch.",
    "Its nest is about the size of a large thimble, held together with spider silk.",
    "It's the only hummingbird that regularly nests in eastern North America.",
  ],
  waxwing: [
    "Waxwings are very social and usually travel in flocks.",
    "It can live on fruit alone for months at a time.",
    "Cowbirds sometimes lay eggs in waxwing nests, but the chicks rarely survive on all that fruit.",
  ],
  kingfisher: [
    "Its call is a loud, dry rattle, often heard before the bird is seen.",
    "It often hovers over the water before it dives.",
    "Kingfishers cough up pellets of the fish bones and scales they can't digest.",
  ],
  eagle: [
    "Bald eagles often steal fish from other birds, like ospreys.",
    "\"Bald\" comes from an old word meaning white-headed, not hairless.",
    "The pesticide DDT nearly wiped them out, but they recovered after it was banned in 1972.",
  ],
  bluebird: [
    "It's the state bird of Missouri and New York.",
    "To impress a female, the male carries nest material to a hole and waves his wings.",
    "Bluebirds often raise two broods of chicks a year.",
  ],
  mallard: [
    "Only female mallards make the classic loud \"quack.\"",
    "Ducklings can swim and find their own food within hours of hatching.",
    "Each year mallards lose their flight feathers all at once and can't fly for a few weeks.",
  ],
  woodDuck: [
    "Nest boxes put up by people helped wood ducks recover after being overhunted.",
    "Males have red eyes. Females have a white teardrop-shaped patch around each eye.",
    "They eat acorns and other nuts, swallowing them whole.",
  ],
  muteSwan: [
    "It swims with its neck in a graceful S-curve, often with its wings arched over its back.",
    "The mute swans in North America came from Europe, brought over to decorate parks and estates.",
    "A baby swan is called a cygnet.",
  ],
  trumpeterSwan: [
    "Its wings can stretch more than 6 feet from tip to tip.",
    "Trumpeter swan pairs usually stay together for life.",
    "Young trumpeter swans are gray for their first year.",
  ],
  canadaGoose: [
    "Geese hiss and honk loudly to protect their nests and goslings.",
    "Some Canada geese live in cities and parks all year instead of migrating.",
    "A wild Canada goose can live more than 20 years.",
  ],
  loon: [
    "On land loons are clumsy, because their legs are set far back on their bodies for swimming.",
    "Loon chicks often ride around on their parents' backs.",
    "A loon has to run across a long stretch of open water before it can take off.",
  ],
  heron: [
    "It flies with its neck folded in an S shape. Cranes fly with their necks stretched straight out.",
    "Special feathers on its chest crumble into a powder that it uses to clean its other feathers.",
    "It eats more than fish: frogs, snakes, insects and even small mammals.",
  ],
  pelican: [
    "It doesn't carry fish in its pouch. It drains out the water and swallows the fish.",
    "The pesticide DDT nearly wiped it out, but it recovered and left the endangered list in 2009.",
    "Brown pelicans often fly in lines low over the water, almost touching the waves.",
  ],
  gull: [
    "Gulls can drink salt water. Glands above their eyes get rid of the extra salt.",
    "Ring-billed gulls often return to the same nesting colony every year.",
    "They'll eat almost anything, from fish and insects to scraps people leave behind.",
  ],
};
for (const bird of BIRDS) bird.facts.push(...MORE_FACTS[bird.id]);
