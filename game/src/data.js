// Cinder Banner Tactics — unit classes, terrain rules and balance tables.
// Every number the engine, the AI and the forecast panel use lives here.

export const TILE = 62;
export const COLS = 12;
export const ROWS = 8;
export const BOARD_X = 26;
export const BOARD_Y = 84;

// Terrain: moveCost Infinity = impassable on foot (flyers ignore cost and water,
// but never walls). cover lowers the attacker's hit chance, def soaks damage,
// hitBonus/dmgBonus reward the high ground, blocksSight stops ranged lines.
export const TERRAIN = {
  '.': { name: 'Ember Plain', moveCost: 1, cover: 0,  def: 0, hitBonus: 0,  dmgBonus: 0, blocksSight: false, blurb: 'Open ash-grass. No bonus.' },
  'f': { name: 'Cinderwood',  moveCost: 2, cover: 20, def: 1, hitBonus: 0,  dmgBonus: 0, blocksSight: false, blurb: 'Forest cover: -20% to be hit, +1 DEF, costs 2 move.' },
  'h': { name: 'Watch Hill',  moveCost: 2, cover: 0,  def: 0, hitBonus: 15, dmgBonus: 1, blocksSight: false, blurb: 'High ground: +15% hit, +1 damage, costs 2 move.' },
  '~': { name: 'Glasswater',  moveCost: Infinity, cover: 0, def: 0, hitBonus: 0, dmgBonus: 0, blocksSight: false, blurb: 'River. Impassable on foot; flyers cross freely.' },
  '#': { name: 'Broken Wall', moveCost: Infinity, cover: 0, def: 0, hitBonus: 0, dmgBonus: 0, blocksSight: true,  blurb: 'Ruined wall. Impassable, blocks line of sight.' },
  '+': { name: 'Banner Fort', moveCost: 1, cover: 15, def: 2, hitBonus: 5,  dmgBonus: 0, blocksSight: false, blurb: 'Fort: -15% to be hit, +2 DEF, heals 3 HP each turn.' },
};

// Six classes, each with a job: hold, snipe, burn a cluster, mend, dive, charge.
// range is [min, max] in Manhattan tiles. skill has its own range and cooldown.
export const CLASSES = {
  knight: {
    name: 'Banner Knight', short: 'KNI', hp: 30, atk: 9, def: 4, move: 4, speed: 5,
    range: [1, 1], hit: 92, crit: 8, color: '#4f83cc', trim: '#d9e6f5', weapon: 'sword',
    skill: { name: 'Shield Bash', cd: 3, range: [1, 1], desc: 'Hit for 5 and STUN: the foe skips its next turn.' },
    blurb: 'Armoured wall. Stands in the fort and dares them in.',
  },
  archer: {
    name: 'Ash Archer', short: 'ARC', hp: 20, atk: 8, def: 1, move: 5, speed: 8,
    range: [2, 3], hit: 88, crit: 15, color: '#5da85f', trim: '#e4f2d8', weapon: 'bow',
    skill: { name: 'Piercing Volley', cd: 3, range: [2, 4], desc: 'A shot that ignores forest and fort cover.' },
    blurb: 'Long bow, dead zone up close. Hills make her lethal.',
  },
  mage: {
    name: 'Ember Mage', short: 'MAG', hp: 18, atk: 10, def: 0, move: 4, speed: 6,
    range: [1, 2], hit: 85, crit: 10, color: '#9a5fc0', trim: '#efdcff', weapon: 'staff',
    skill: { name: 'Cinderfall', cd: 4, range: [1, 3], desc: 'Meteor on a tile: 8 damage to every foe in a plus.' },
    blurb: 'Fragile, terrifying. Punishes enemies who bunch up.',
  },
  cleric: {
    name: 'Dawn Cleric', short: 'CLE', hp: 21, atk: 5, def: 2, move: 5, speed: 7,
    range: [1, 2], hit: 90, crit: 5, color: '#e3c15c', trim: '#fff6d8', weapon: 'mace',
    skill: { name: 'Mend', cd: 2, range: [0, 3], desc: 'Restore 12 HP to an ally (or herself).' },
    blurb: 'Keeps the banner standing. Heal first, bonk second.',
  },
  gryphon: {
    name: 'Gryphon Rider', short: 'GRY', hp: 24, atk: 8, def: 2, move: 7, speed: 10,
    range: [1, 1], hit: 90, crit: 12, color: '#3fb3a9', trim: '#d8fffa', weapon: 'spear', flies: true,
    skill: { name: 'Sky Dive', cd: 3, range: [1, 1], desc: 'Dive for +5 damage; no counterattack comes back.' },
    blurb: 'Flies over river and forest. First in the turn order.',
  },
  lancer: {
    name: 'Cinder Lancer', short: 'LAN', hp: 26, atk: 9, def: 3, move: 6, speed: 9,
    range: [1, 1], hit: 90, crit: 10, color: '#d2694e', trim: '#ffe3d3', weapon: 'lance',
    skill: { name: 'Banner Charge', cd: 3, range: [1, 1], desc: '+2 damage per tile moved this turn (max +8).' },
    blurb: 'Cavalry. The longer the run-up, the harder the hit.',
  },
};

export const ENEMY_TINT = { color: '#c0453e', trim: '#ffd9d2' };

export function classOf(unit) { return CLASSES[unit.cls]; }
export function terrainAt(map, x, y) { return TERRAIN[map.rows[y][x]]; }
export function inBounds(x, y) { return x >= 0 && y >= 0 && x < COLS && y < ROWS; }
export function manhattan(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
