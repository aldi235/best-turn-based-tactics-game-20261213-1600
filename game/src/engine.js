// Turn engine: state, Dijkstra movement, line of sight, damage forecast,
// combat resolution with counters, skills, and win/lose detection.
// Pure logic — rendering and input live in their own files.

import { CLASSES, COLS, ROWS, inBounds, manhattan, terrainAt } from './data.js';
import { MISSIONS } from './maps.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let nextId = 1;
export function spawnUnit([cls, x, y, name], side) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, name, side, x, y,
    hp: c.hp, maxHp: c.hp, cd: 0, stunned: false,
    moved: false, acted: false, movedTiles: 0,
    flash: 0, shake: 0, bobSeed: (x * 7 + y * 13) % 10,
  };
}

export function newGame(missionIndex, seed) {
  nextId = 1;
  const mission = MISSIONS[missionIndex];
  const units = [
    ...mission.player.map((u) => spawnUnit(u, 'player')),
    ...mission.enemy.map((u) => spawnUnit(u, 'enemy')),
  ];
  return {
    missionIndex, mission, units, turn: 1, phase: 'player',
    rng: makeRng(seed), seed,
    selectedId: null, hover: null, cursor: { x: 2, y: 3 },
    mode: 'title', skillArmed: false, log: [],
    floaters: [], projectiles: [], particles: [], banner: null,
    stats: { dealt: 0, taken: 0, kills: 0, heals: 0 },
    result: null, aiQueue: [], aiTimer: 0, time: 0, muted: false,
  };
}

export const alive = (g, side) => g.units.filter((u) => u.hp > 0 && (!side || u.side === side));
export const unitAt = (g, x, y) => g.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
export const byId = (g, id) => g.units.find((u) => u.id === id) || null;
export const key = (x, y) => x + ',' + y;

export function log(g, text, tone = 'info') {
  g.log.unshift({ text, tone });
  g.log = g.log.slice(0, 7);
}

// Dijkstra over terrain costs. Enemies block passage; allies can be passed
// through but not stopped on. Flyers pay 1 everywhere except walls.
export function moveRange(g, unit) {
  const c = CLASSES[unit.cls];
  const dist = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [{ x: unit.x, y: unit.y, d: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.d - b.d);
    const cur = queue.shift();
    if (cur.d > dist.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const t = terrainAt(g.mission, nx, ny);
      let cost = c.flies ? 1 : t.moveCost;
      if (g.mission.rows[ny][nx] === '#') cost = Infinity;
      if (!isFinite(cost)) continue;
      const occ = unitAt(g, nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const nd = cur.d + cost;
      if (nd > c.move) continue;
      if (nd < (dist.get(key(nx, ny)) ?? Infinity)) {
        dist.set(key(nx, ny), nd);
        prev.set(key(nx, ny), key(cur.x, cur.y));
        queue.push({ x: nx, y: ny, d: nd });
      }
    }
  }
  const stops = new Map();
  for (const [k, d] of dist) {
    const [x, y] = k.split(',').map(Number);
    const occ = unitAt(g, x, y);
    if (!occ || occ.id === unit.id) stops.set(k, d);
  }
  return { stops, prev, dist };
}

export function pathTo(range, unit, x, y) {
  const path = [];
  let k = key(x, y);
  while (k && k !== key(unit.x, unit.y)) {
    const [px, py] = k.split(',').map(Number);
    path.unshift({ x: px, y: py });
    k = range.prev.get(k);
  }
  return path;
}

// Bresenham line; only walls block sight, and only for ranged attacks.
export function hasSight(g, a, b) {
  let x = a.x, y = a.y;
  const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
  const sx = a.x < b.x ? 1 : -1, sy = a.y < b.y ? 1 : -1;
  let err = dx - dy;
  for (let guard = 0; guard < 40; guard++) {
    if (x === b.x && y === b.y) return true;
    if (!(x === a.x && y === a.y) && g.mission.rows[y][x] === '#') return false;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
  return true;
}

export function attackTiles(g, unit, from = unit) {
  const [lo, hi] = CLASSES[unit.cls].range;
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - from.x) + Math.abs(y - from.y);
    if (d >= lo && d <= hi && (d <= 1 || hasSight(g, from, { x, y }))) tiles.push({ x, y });
  }
  return tiles;
}

export function canAttack(g, unit, target, from = unit) {
  if (!target || target.hp <= 0 || target.side === unit.side) return false;
  const [lo, hi] = CLASSES[unit.cls].range;
  const d = manhattan(from, target);
  return d >= lo && d <= hi && (d <= 1 || hasSight(g, from, target));
}

// The forecast the player sees before committing — and the AI scores with.
export function forecast(g, atk, def, opts = {}) {
  const ac = CLASSES[atk.cls], dc = CLASSES[def.cls];
  const aTerr = terrainAt(g.mission, atk.x, atk.y);
  const dTerr = terrainAt(g.mission, def.x, def.y);
  const cover = opts.ignoreCover ? 0 : dTerr.cover;
  const hit = Math.max(5, Math.min(100, ac.hit + aTerr.hitBonus - cover));
  let dmg = Math.max(1, ac.atk + aTerr.dmgBonus + (opts.bonusDmg || 0) - dc.def - dTerr.def);
  if (opts.fixedDmg) dmg = opts.fixedDmg;
  let counter = null;
  if (!opts.noCounter && def.hp - dmg > 0 && canAttack(g, def, atk)) {
    const cHit = Math.max(5, Math.min(100, dc.hit + dTerr.hitBonus - aTerr.cover));
    const cDmg = Math.max(1, dc.atk + dTerr.dmgBonus - ac.def - aTerr.def);
    counter = { hit: cHit, dmg: cDmg, crit: dc.crit };
  }
  return { hit, dmg, crit: ac.crit, counter, kills: dmg >= def.hp, cover };
}

export function addFloater(g, x, y, text, color, big = false) {
  g.floaters.push({ x, y, text, color, big, t: 0 });
}
export function burst(g, x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = g.rng() * Math.PI * 2, v = 0.6 + g.rng() * 2.2;
    g.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.2, t: 0, color, r: 2 + g.rng() * 3 });
  }
}

function strike(g, atk, def, opts = {}) {
  const f = forecast(g, atk, def, opts);
  const roll = Math.floor(g.rng() * 100);
  if (roll >= f.hit) {
    addFloater(g, def.x, def.y, 'MISS', '#cfd8e3');
    log(g, `${atk.name} misses ${def.name} (${f.hit}% hit, rolled ${roll})`, 'miss');
    return { hit: false, dmg: 0, killed: false };
  }
  const crit = Math.floor(g.rng() * 100) < f.crit;
  const dmg = crit ? Math.round(f.dmg * 1.6) : f.dmg;
  def.hp = Math.max(0, def.hp - dmg);
  def.flash = 1; def.shake = crit ? 9 : 5;
  addFloater(g, def.x, def.y, (crit ? 'CRIT ' : '') + '-' + dmg, crit ? '#ffd166' : '#ff8a7a', crit);
  burst(g, def.x, def.y, crit ? '#ffd166' : '#e4572e', crit ? 22 : 12);
  if (atk.side === 'player') g.stats.dealt += dmg; else g.stats.taken += dmg;
  log(g, `${atk.name} hits ${def.name} for ${dmg}${crit ? ' (crit!)' : ''}`, atk.side === 'player' ? 'good' : 'bad');
  if (def.hp <= 0) {
    addFloater(g, def.x, def.y, 'FALLEN', '#ffffff', true);
    burst(g, def.x, def.y, '#f4ead5', 26);
    log(g, `${def.name} has fallen!`, def.side === 'enemy' ? 'good' : 'bad');
    if (atk.side === 'player') g.stats.kills++;
  }
  return { hit: true, dmg, killed: def.hp <= 0, crit };
}

export function resolveAttack(g, atk, def, opts = {}) {
  if (manhattan(atk, def) > 1) {
    g.projectiles.push({ x0: atk.x, y0: atk.y, x1: def.x, y1: def.y, t: 0, kind: atk.cls === 'mage' ? 'fire' : 'arrow' });
  }
  const first = strike(g, atk, def, opts);
  let counter = null;
  if (!first.killed && !opts.noCounter && canAttack(g, def, atk)) {
    counter = strike(g, def, atk, {});
    log(g, `${def.name} counterattacks!`, 'info');
  }
  atk.acted = true;
  checkEnd(g);
  return { first, counter };
}

export function resolveSkill(g, unit, targetTile) {
  const c = CLASSES[unit.cls];
  unit.cd = c.skill.cd;
  unit.acted = true;
  if (unit.cls === 'mage') {
    const tiles = [targetTile, { x: targetTile.x + 1, y: targetTile.y }, { x: targetTile.x - 1, y: targetTile.y },
      { x: targetTile.x, y: targetTile.y + 1 }, { x: targetTile.x, y: targetTile.y - 1 }];
    burst(g, targetTile.x, targetTile.y, '#ff9f43', 34);
    addFloater(g, targetTile.x, targetTile.y, 'CINDERFALL', '#ffb35c', true);
    for (const t of tiles) {
      const u = inBounds(t.x, t.y) ? unitAt(g, t.x, t.y) : null;
      if (u && u.side !== unit.side) {
        u.hp = Math.max(0, u.hp - 8); u.flash = 1; u.shake = 7;
        addFloater(g, u.x, u.y, '-8', '#ffb35c', true);
        if (u.hp <= 0) { log(g, `${u.name} burns away!`, 'good'); if (unit.side === 'player') g.stats.kills++; }
      }
    }
    log(g, `${unit.name} calls Cinderfall!`, unit.side === 'player' ? 'good' : 'bad');
  } else if (unit.cls === 'cleric') {
    const ally = unitAt(g, targetTile.x, targetTile.y);
    if (ally) {
      const healed = Math.min(12, ally.maxHp - ally.hp);
      ally.hp += healed;
      addFloater(g, ally.x, ally.y, '+' + healed + ' HP', '#8be28b', true);
      burst(g, ally.x, ally.y, '#8be28b', 16);
      log(g, `${unit.name} mends ${ally.name} for ${healed} HP`, 'good');
      if (unit.side === 'player') g.stats.heals += healed;
    }
  } else {
    const def = unitAt(g, targetTile.x, targetTile.y);
    if (def) {
      if (unit.cls === 'knight') {
        const r = strike(g, unit, def, { fixedDmg: 5, noCounter: true });
        if (r.hit && def.hp > 0) { def.stunned = true; addFloater(g, def.x, def.y, 'STUNNED', '#ffe066', true); }
      } else if (unit.cls === 'archer') {
        resolveAttackKeep(g, unit, def, { ignoreCover: true });
      } else if (unit.cls === 'gryphon') {
        resolveAttackKeep(g, unit, def, { bonusDmg: 5, noCounter: true });
      } else if (unit.cls === 'lancer') {
        resolveAttackKeep(g, unit, def, { bonusDmg: Math.min(8, unit.movedTiles * 2) });
      }
    }
  }
  checkEnd(g);
}

// resolveAttack sets acted itself; skills already did — same path, kept named
// so the outline reads clearly.
function resolveAttackKeep(g, atk, def, opts) {
  if (manhattan(atk, def) > 1) {
    g.projectiles.push({ x0: atk.x, y0: atk.y, x1: def.x, y1: def.y, t: 0, kind: 'arrow' });
  }
  const first = strike(g, atk, def, opts);
  if (!first.killed && !opts.noCounter && canAttack(g, def, atk)) strike(g, def, atk, {});
}

export function skillTargets(g, unit) {
  const [lo, hi] = CLASSES[unit.cls].skill.range;
  const out = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    if (d < lo || d > hi) continue;
    if (d > 1 && !hasSight(g, unit, { x, y })) continue;
    const u = unitAt(g, x, y);
    if (unit.cls === 'cleric') { if (u && u.side === unit.side && u.hp < u.maxHp) out.push({ x, y }); }
    else if (unit.cls === 'mage') out.push({ x, y });
    else if (u && u.side !== unit.side) out.push({ x, y });
  }
  return out;
}

export function beginPhase(g, side) {
  g.phase = side;
  for (const u of alive(g, side)) {
    u.moved = false; u.acted = false; u.movedTiles = 0;
    if (u.cd > 0) u.cd--;
    if (g.mission.rows[u.y][u.x] === '+' && u.hp < u.maxHp) {
      const healed = Math.min(3, u.maxHp - u.hp);
      u.hp += healed;
      addFloater(g, u.x, u.y, '+' + healed + ' fort', '#8be28b');
    }
    if (u.stunned) { u.moved = true; u.acted = true; }
  }
  g.banner = { text: side === 'player' ? `Turn ${g.turn} — Your move` : `Turn ${g.turn} — Enemy phase`, t: 0, side };
}

export function endPlayerTurn(g) {
  for (const u of alive(g, 'player')) u.stunned = false;
  beginPhase(g, 'enemy');
  g.selectedId = null;
  g.skillArmed = false;
  log(g, '— Enemy phase —', 'info');
}

export function endEnemyTurn(g) {
  for (const u of alive(g, 'enemy')) u.stunned = false;
  g.turn++;
  beginPhase(g, 'player');
  log(g, `— Turn ${g.turn}: your move —`, 'info');
}

export function checkEnd(g) {
  if (g.result) return;
  if (alive(g, 'enemy').length === 0) {
    g.result = 'victory';
    g.mode = 'victory';
  } else if (alive(g, 'player').length === 0) {
    g.result = 'defeat';
    g.mode = 'defeat';
  }
}

export function turnOrder(g) {
  return alive(g).slice().sort((a, b) =>
    CLASSES[b.cls].speed - CLASSES[a.cls].speed || (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1));
}
