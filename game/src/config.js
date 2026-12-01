// Emberfall Survival — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical view into a larger world;
// the camera follows the survivor, so no rule depends on the window size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2560, height: 1600 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** One full day (dawn to dawn) in seconds of play. */
export const DAY_LENGTH = 150;
/** timeOfDay below this is daylight; night starts at NIGHT_START. */
export const NIGHT_START = 0.58;
export const NIGHT_END = 0.96;

export const PLAYER = {
  radius: 20,
  speed: 230,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger lost per second while walking around. */
  hungerDrain: 100 / 260,
  /** Health lost per second once hunger hits zero. */
  starveDamage: 3,
  /** Health regained per second in daylight with a full-ish belly. */
  dayRegen: 1.2,
  /** Health regained per second while warm by a campfire. */
  fireRegen: 2.5,
  attackRange: 78,
  attackArc: 1.15,
  attackDamage: 34,
  attackCooldown: 0.45,
  gatherRange: 96,
  gatherCooldown: 0.4,
  eatCooldown: 0.5,
};

export const TREE = { hits: 3, woodPerHit: 2, count: 64 };
export const ROCK = { hits: 3, stonePerHit: 2, count: 30 };
export const BUSH = { hits: 2, berryPerHit: 2, count: 24, regrowSeconds: 60 };

export const WOLF = {
  radius: 18,
  hp: 50,
  speed: 138,
  damage: 9,
  biteCooldown: 1.1,
  /** Wolves give up and lope off once this far from the player. */
  leash: 700,
  /** At most this many wolves hunt at once. */
  maxPack: 4,
  /** Seconds between spawns once night has fallen. */
  spawnInterval: 9,
};

/** Build recipes: key, name, costs, and what they do for the survivor. */
export const RECIPES = [
  { key: '1', name: 'CAMPFIRE', wood: 5, stone: 3, light: 300, desc: 'Light + warmth. Wolves keep their distance.' },
  { key: '2', name: 'HUT', wood: 10, stone: 5, desc: 'Shelter. Wolves cannot enter its ring.' },
  { key: '3', name: 'FENCE', wood: 3, stone: 0, desc: 'A wooden fence. Wolves cannot cross it.' },
];

export const PALETTE = {
  grass: '#5d9b4a',
  grassDark: '#548c41',
  grassLight: '#68a854',
  forest: '#3f7a33',
  lake: '#3d7ea6',
  lakeEdge: '#c9b078',
  dirt: '#8a6b45',
  treeTrunk: '#6b4a2b',
  treeLeaf: '#2f6b2a',
  treeLeafLight: '#3f8a35',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  berry: '#c0392b',
  player: '#e8862e',
  playerDark: '#b85c14',
  wolf: '#7a7f8a',
  wolfDark: '#565b66',
  fire: '#ff9d2e',
  fireCore: '#ffd94d',
  hutWall: '#9c6b3f',
  hutRoof: '#7a4e2c',
  fence: '#a9804e',
  hudPanel: 'rgba(12, 16, 10, 0.72)',
  hudText: '#ffffff',
  hudMuted: '#d8e2c8',
  health: '#e5484d',
  healthBack: '#4a1518',
  hunger: '#f5a623',
  hungerBack: '#4a3410',
  toast: '#ffe066',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
