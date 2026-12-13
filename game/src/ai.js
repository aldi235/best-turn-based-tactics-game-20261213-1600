// Enemy AI: every foe scores every reachable tile with the same forecast the
// player sees, then takes the best trade — kill first, heal the wounded,
// drop Cinderfall on a cluster, otherwise advance on the nearest banner.

import { CLASSES, manhattan, terrainAt } from './data.js';
import {
  alive, canAttack, forecast, key, moveRange, resolveAttack, resolveSkill, skillTargets, unitAt,
} from './engine.js';

function tileSafety(g, unit, x, y) {
  const t = terrainAt(g.mission, x, y);
  let score = t.cover * 0.25 + t.def * 2 + t.hitBonus * 0.2;
  for (const foe of alive(g, 'player')) {
    const d = Math.abs(foe.x - x) + Math.abs(foe.y - y);
    const reach = CLASSES[foe.cls].move + CLASSES[foe.cls].range[1];
    if (d <= reach) score -= 3; // standing where they can hit back costs
  }
  return score;
}

function bestActionFrom(g, unit, from) {
  let best = null;
  for (const foe of alive(g, 'player')) {
    if (!canAttack(g, unit, foe, from)) continue;
    const ghost = { ...unit, x: from.x, y: from.y };
    const f = forecast(g, ghost, foe);
    let score = f.dmg * (f.hit / 100) * 3;
    if (f.kills) score += 60;
    if (foe.hp <= f.dmg + 4) score += 14; // focus the nearly-dead
    if (f.counter) score -= f.counter.dmg * (f.counter.hit / 100) * 2.2;
    if (foe.cls === 'cleric' || foe.cls === 'mage') score += 6;
    if (!best || score > best.score) best = { kind: 'attack', target: foe, score };
  }
  return best;
}

function skillPlan(g, unit) {
  if (unit.cd > 0) return null;
  if (unit.cls === 'cleric') {
    const hurt = alive(g, 'enemy').filter((u) => u.hp <= u.maxHp - 7)
      .sort((a, b) => a.hp - b.hp)[0];
    if (hurt && manhattan(unit, hurt) <= 3) return { kind: 'skill', tile: { x: hurt.x, y: hurt.y }, score: 40 };
    return null;
  }
  if (unit.cls === 'mage') {
    let best = null;
    for (const tile of skillTargets(g, unit)) {
      const hits = alive(g, 'player').filter((u) =>
        Math.abs(u.x - tile.x) + Math.abs(u.y - tile.y) <= 1).length;
      if (hits >= 2 && (!best || hits > best.hits)) best = { kind: 'skill', tile, hits, score: 30 + hits * 18 };
    }
    return best;
  }
  return null;
}

// One enemy activation: maybe skill, else move to the best tile, then attack.
export function aiActivate(g, unit) {
  if (unit.hp <= 0 || unit.acted) return 'skip';
  if (unit.stunned) { unit.acted = true; return 'stunned'; }

  const skill = skillPlan(g, unit);
  if (skill && skill.score >= 40) {
    resolveSkill(g, unit, skill.tile);
    return 'skill';
  }

  const range = moveRange(g, unit);
  let bestTile = { x: unit.x, y: unit.y };
  let bestScore = -Infinity;
  let bestAction = bestActionFrom(g, unit, bestTile);
  if (bestAction) bestScore = bestAction.score + tileSafety(g, unit, unit.x, unit.y);

  for (const k of range.stops.keys()) {
    const [x, y] = k.split(',').map(Number);
    const action = bestActionFrom(g, unit, { x, y });
    const nearest = Math.min(...alive(g, 'player').map((p) => Math.abs(p.x - x) + Math.abs(p.y - y)));
    let score = tileSafety(g, unit, x, y) - nearest * 1.6;
    if (action) score += 25 + action.score;
    if (unit.cls === 'archer' || unit.cls === 'mage') score -= Math.max(0, 3 - nearest) * 4;
    if (score > bestScore) { bestScore = score; bestTile = { x, y }; bestAction = action; }
  }

  unit.movedTiles = range.stops.get(key(bestTile.x, bestTile.y)) || 0;
  unit.x = bestTile.x; unit.y = bestTile.y; unit.moved = true;

  const afterSkill = skillPlan(g, unit);
  if (afterSkill) { resolveSkill(g, unit, afterSkill.tile); return 'skill'; }

  const action = bestActionFrom(g, unit, unit);
  if (action) {
    const target = unitAt(g, action.target.x, action.target.y);
    if (target && target.hp > 0) { resolveAttack(g, unit, target); return 'attack'; }
  }
  unit.acted = true;
  return 'move';
}

export function aiPhaseOrder(g) {
  return alive(g, 'enemy').slice()
    .sort((a, b) => CLASSES[b.cls].speed - CLASSES[a.cls].speed || a.id - b.id);
}
