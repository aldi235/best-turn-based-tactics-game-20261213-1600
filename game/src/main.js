// Cinder Banner Tactics — entry point. Wires engine + AI + render + input,
// runs the enemy phase one activation at a time so it can be watched, and
// provides deterministic ?shot=N scenes plus an ?autotest=1 self-check.

import { CLASSES } from './data.js';
import {
  alive, byId, canAttack, checkEnd, endEnemyTurn, endPlayerTurn, key, log,
  moveRange, newGame, pathTo, resolveAttack, resolveSkill, skillTargets, unitAt,
} from './engine.js';
import { aiActivate, aiPhaseOrder } from './ai.js';
import { render } from './render.js';
import { bindInput, buttonAt, tileFromPoint } from './input.js';
import { initAudio, setMuted, sfx, startMusic } from './audio.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261213);

let g = newGame(0, seed);
g.mode = 'title';

function startMission(index) {
  const muted = g.muted;
  g = newGame(index, seed + index * 977);
  g.muted = muted;
  g.mode = 'play';
  g.banner = { text: `Turn 1 — Your move`, t: 0, side: 'player' };
  log(g, g.mission.title, 'info');
  log(g, 'Select a blue unit. Blue = move, red = strike.', 'info');
  const first = alive(g, 'player')[0];
  if (first) select(first);
  sfx.banner();
}

function select(unit) {
  g.selectedId = unit.id;
  g.skillArmed = false;
  g.cursor = { x: unit.x, y: unit.y };
  sfx.select();
}

function selected() { return g.selectedId ? byId(g, g.selectedId) : null; }

function afterPlayerAction() {
  checkEnd(g);
  const sel = selected();
  if (sel && sel.acted) {
    const next = alive(g, 'player').find((u) => !u.acted && !u.stunned);
    if (next) select(next); else g.selectedId = null;
  }
  if (g.mode === 'play' && alive(g, 'player').every((u) => u.acted || u.stunned)) {
    log(g, 'All heroes have acted — ending turn.', 'info');
    actions.endTurn();
  }
}

function tryTileAction(tile) {
  if (g.mode !== 'play' || g.phase !== 'player' || !tile) return;
  g.cursor = { ...tile };
  const sel = selected();
  const occupant = unitAt(g, tile.x, tile.y);

  if (g.skillArmed && sel && !sel.acted && sel.cd === 0) {
    const valid = skillTargets(g, sel).some((t) => t.x === tile.x && t.y === tile.y);
    if (valid) {
      resolveSkill(g, sel, tile);
      if (sel.cls === 'mage') sfx.fire();
      else if (sel.cls === 'cleric') sfx.heal();
      else if (sel.cls === 'archer') sfx.arrow();
      else sfx.sword();
      g.skillArmed = false;
      afterPlayerAction();
      return;
    }
    sfx.denied();
    return;
  }

  if (occupant && occupant.side === 'player') { select(occupant); return; }

  if (sel && occupant && occupant.side === 'enemy' && !sel.acted && canAttack(g, sel, occupant)) {
    resolveAttack(g, sel, occupant);
    if (sel.cls === 'mage') sfx.fire();
    else if (CLASSES[sel.cls].range[1] > 1) sfx.arrow();
    else sfx.sword();
    afterPlayerAction();
    return;
  }

  if (sel && !sel.moved && !occupant) {
    const range = moveRange(g, sel);
    if (range.stops.has(key(tile.x, tile.y))) {
      const path = pathTo(range, sel, tile.x, tile.y);
      sel.movedTiles = range.stops.get(key(tile.x, tile.y));
      sel.x = tile.x; sel.y = tile.y; sel.moved = true;
      log(g, `${sel.name} moves ${path.length} tiles${sel.cls === 'lancer' ? ' — charge building!' : ''}`, 'info');
      sfx.move();
      return;
    }
  }
  if (occupant && occupant.side === 'enemy') {
    g.hover = tile;
    log(g, `${occupant.name} is out of reach — move into the red ring first.`, 'miss');
    sfx.denied();
  }
}

const actions = {
  hover(x, y) {
    const tile = tileFromPoint(x, y);
    g.hover = tile;
    if (tile) g.cursor = { ...tile };
    const btn = buttonAt(g, x, y);
    g.hoverBtn = btn ? btn.id : null;
    canvas.style.cursor = btn ? 'pointer' : 'default';
  },
  click(x, y) {
    initAudio();
    startMusic();
    const btn = buttonAt(g, x, y);
    if (btn) { actions.button(btn.id); return; }
    tryTileAction(tileFromPoint(x, y));
  },
  cancel() {
    if (g.skillArmed) g.skillArmed = false;
    else g.selectedId = null;
  },
  button(id) {
    initAudio();
    startMusic();
    if (id.startsWith('mission')) { g.missionIndex = Number(id.slice(7)); sfx.select(); return; }
    if (id === 'start') startMission(g.missionIndex);
    else if (id === 'endturn' || id === 'endturn2') actions.endTurn();
    else if (id === 'skill') actions.armSkill();
    else if (id === 'wait') actions.waitUnit();
    else if (id === 'closehelp') g.mode = g.helpFrom || 'play';
    else if (id === 'resume') g.mode = 'play';
    else if (id === 'next') startMission(Math.min(2, g.missionIndex + 1));
    else if (id === 'again') startMission(g.missionIndex);
    else if (id === 'title') { const m = g.missionIndex; g = newGame(m, seed); g.mode = 'title'; }
  },
  endTurn() {
    if (g.mode !== 'play' || g.phase !== 'player') return;
    endPlayerTurn(g);
    g.aiQueue = aiPhaseOrder(g).map((u) => u.id);
    g.aiTimer = 0.85;
    sfx.enemyBanner();
  },
  armSkill() {
    const sel = selected();
    if (!sel || sel.acted || sel.cd > 0 || g.phase !== 'player') { sfx.denied(); return; }
    g.skillArmed = !g.skillArmed;
    if (g.skillArmed) log(g, `${sel.name}: ${CLASSES[sel.cls].skill.name} — pick a gold tile.`, 'info');
    sfx.select();
  },
  waitUnit() {
    const sel = selected();
    if (!sel || sel.acted) return;
    sel.acted = true;
    sel.moved = true;
    log(g, `${sel.name} holds position.`, 'info');
    afterPlayerAction();
  },
  moveCursor(dx, dy) {
    if (g.mode !== 'play') return;
    g.cursor.x = Math.max(0, Math.min(11, g.cursor.x + dx));
    g.cursor.y = Math.max(0, Math.min(7, g.cursor.y + dy));
    g.hover = { ...g.cursor };
  },
  confirmCursor() {
    initAudio();
    if (g.mode === 'title') { startMission(g.missionIndex); return; }
    tryTileAction({ ...g.cursor });
  },
  cycleUnit() {
    const ready = alive(g, 'player').filter((u) => !u.acted);
    if (!ready.length) return;
    const idx = ready.findIndex((u) => u.id === g.selectedId);
    select(ready[(idx + 1) % ready.length]);
  },
  toggleHelp() {
    if (g.mode === 'help') g.mode = g.helpFrom || 'play';
    else if (g.mode === 'play' || g.mode === 'title') { g.helpFrom = g.mode; g.mode = 'help'; }
  },
  togglePause() {
    if (g.mode === 'play') g.mode = 'pause';
    else if (g.mode === 'pause') g.mode = 'play';
    else if (g.mode === 'help') g.mode = g.helpFrom || 'play';
  },
  toggleMute() {
    g.muted = !g.muted;
    initAudio();
    setMuted(g.muted);
  },
  pickMission(i) { g.missionIndex = i; },
};

bindInput(canvas, () => g, actions);

function stepAi(dt) {
  if (g.mode !== 'play' || g.phase !== 'enemy') return;
  g.aiTimer -= dt;
  if (g.aiTimer > 0) return;
  const id = g.aiQueue.shift();
  if (id === undefined) {
    endEnemyTurn(g);
    const first = alive(g, 'player').find((u) => !u.acted && !u.stunned);
    if (first) select(first);
    sfx.banner();
    return;
  }
  const unit = byId(g, id);
  if (unit && unit.hp > 0) {
    const before = alive(g, 'player').reduce((s, u) => s + u.hp, 0);
    const what = aiActivate(g, unit);
    const after = alive(g, 'player').reduce((s, u) => s + u.hp, 0);
    if (what === 'attack' || what === 'skill') {
      if (unit.cls === 'mage') sfx.fire();
      else if (unit.cls === 'cleric') sfx.heal();
      else if (CLASSES[unit.cls].range[1] > 1) sfx.arrow();
      else sfx.sword();
      if (after < before) sfx.hurt();
    }
    checkEnd(g);
    if (g.mode === 'defeat') sfx.defeat();
  }
  g.aiTimer = 0.62;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (g.mode !== 'pause') {
    g.time += dt;
    stepAi(dt);
    for (const u of g.units) {
      u.flash = Math.max(0, u.flash - dt * 2.4);
      u.shake = Math.max(0, u.shake - dt * 26);
    }
    for (const f of g.floaters) f.t += dt;
    g.floaters = g.floaters.filter((f) => f.t < 1.3);
    for (const p of g.particles) p.t += dt;
    g.particles = g.particles.filter((p) => p.t < 0.75);
    for (const p of g.projectiles) p.t += dt * 2.6;
    g.projectiles = g.projectiles.filter((p) => p.t < 1);
    if (g.banner) g.banner.t += dt;
    if (g.mode === 'victory' && !g.celebrated) { g.celebrated = true; sfx.victory(); }
  }
  render(ctx, g);
  requestAnimationFrame(frame);
}

// ---- deterministic screenshot scenes (?shot=1..4&seed=N) -------------------
function stageShot(n) {
  const place = (name, x, y, hp) => {
    const u = g.units.find((unit) => unit.name === name);
    if (u) { u.x = x; u.y = y; if (hp) u.hp = hp; }
    return u;
  };
  if (n === 1) {
    startMission(0);
    g.turn = 3;
    place('Bram', 5, 4); place('Sera', 5, 1); place('Wren', 5, 3);
    place('Odile', 3, 5); place('Mira', 4, 5); place('Tomas', 4, 6);
    place('Varg', 8, 3, 24); place('Hessa', 9, 2); place('Corv', 8, 5);
    place('Dain', 8, 6); place('Sable', 9, 4); place('Rook', 8, 1, 19);
    select(g.units.find((u) => u.name === 'Wren'));
    g.hover = { x: 8, y: 3 };
    g.cursor = { x: 8, y: 3 };
    log(g, 'Wren takes the hill road — Varg in range!', 'good');
    log(g, 'Forest cover would cut her hit to 68%.', 'info');
  } else if (n === 2) {
    startMission(0);
    g.turn = 4;
    place('Bram', 7, 4); place('Sera', 5, 1); place('Wren', 4, 2);
    place('Odile', 3, 5); place('Mira', 4, 5, 15); place('Tomas', 5, 6);
    place('Varg', 8, 4, 17); place('Hessa', 9, 2); place('Corv', 8, 5);
    place('Dain', 8, 6); place('Sable', 9, 4); place('Rook', 8, 1);
    const bram = g.units.find((u) => u.name === 'Bram');
    bram.moved = true; bram.movedTiles = 3;
    select(bram);
    g.hover = { x: 8, y: 4 };
    g.cursor = { x: 8, y: 4 };
    g.floaters.push({ x: 4, y: 5, text: '+9 HP', color: '#8be28b', big: true, t: 0.25 });
    log(g, 'Mira mends herself for 9 HP', 'good');
    log(g, 'Bram faces Varg — forecast before the blow.', 'info');
  } else if (n === 3) {
    startMission(1);
    g.turn = 5;
    place('Odile', 4, 4); place('Bram', 3, 3); place('Sera', 3, 1);
    place('Wren', 2, 2); place('Mira', 3, 5); place('Tomas', 4, 6);
    place('Varg', 7, 4, 22); place('Dain', 7, 3); place('Corv', 8, 5);
    place('Hessa', 9, 2); place('Sable', 9, 4); place('Rook', 8, 1); place('Ilsa', 9, 6);
    const odile = g.units.find((u) => u.name === 'Odile');
    select(odile);
    g.skillArmed = true;
    g.hover = { x: 7, y: 4 };
    g.cursor = { x: 7, y: 4 };
    g.floaters.push({ x: 7, y: 3, text: 'STUNNED', color: '#ffe066', big: true, t: 0.2 });
    log(g, 'Odile arms Cinderfall — two foes in the plus!', 'good');
    log(g, 'The wall blocks Hessa\u2019s line of sight.', 'info');
  } else if (n === 4) {
    startMission(2);
    g.turn = 9;
    place('Bram', 3, 3); place('Sera', 5, 2); place('Wren', 4, 1);
    place('Odile', 4, 5); place('Mira', 3, 5); place('Tomas', 6, 6);
    for (const u of alive(g, 'enemy')) u.hp = 0;
    g.stats = { dealt: 148, taken: 57, kills: 8, heals: 31 };
    g.mode = 'victory';
    g.result = 'victory';
    log(g, 'The last of the Ashen Company falls!', 'good');
  }
  g.banner = null;
  g.time = 2.35;
  render(ctx, g);
}

// ---- headless self-check (?autotest=1) -------------------------------------
function autotest() {
  const results = [];
  const check = (name, ok) => results.push(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  try {
    startMission(0);
    check('mission starts in play mode', g.mode === 'play' && alive(g).length === 12);
    const bram = g.units.find((u) => u.name === 'Bram');
    select(bram);
    const range = moveRange(g, bram);
    check('move range computed', range.stops.size > 8);
    const dest = [...range.stops.keys()].map((k) => k.split(',').map(Number))
      .find(([x, y]) => x === 4 && y === 3) || [...range.stops.keys()][1].split(',').map(Number);
    tryTileAction({ x: dest[0], y: dest[1] });
    check('unit moved', bram.moved && bram.x === dest[0]);
    const varg = g.units.find((u) => u.name === 'Varg');
    varg.x = bram.x + 1; varg.y = bram.y;
    const hpBefore = varg.hp;
    tryTileAction({ x: varg.x, y: varg.y });
    check('attack resolved (hit or miss logged)', bram.acted && varg.hp <= hpBefore);
    const mira = g.units.find((u) => u.name === 'Mira');
    bram.hp = 10;
    select(mira);
    actions.armSkill();
    check('skill armed', g.skillArmed === true);
    mira.x = bram.x; mira.y = bram.y + 1;
    tryTileAction({ x: bram.x, y: bram.y });
    check('heal skill restored HP', bram.hp > 10 && mira.cd > 0);
    actions.toggleHelp();
    check('help opens', g.mode === 'help');
    actions.toggleHelp();
    actions.togglePause();
    check('pause opens', g.mode === 'pause');
    actions.togglePause();
    check('pause resumes', g.mode === 'play');
    const turnBefore = g.turn;
    actions.endTurn();
    check('enemy phase begins', g.phase === 'enemy');
    let guard = 0;
    while (g.phase === 'enemy' && guard++ < 40) { g.aiTimer = 0; stepAi(0.1); }
    check('AI phase completes, turn advances', g.phase === 'player' && g.turn === turnBefore + 1);
    for (const u of alive(g, 'enemy')) u.hp = 0;
    checkEnd(g);
    check('victory triggers', g.mode === 'victory');
    startMission(1);
    check('mission 2 loads (7 foes)', alive(g, 'enemy').length === 7);
    startMission(2);
    check('mission 3 loads (8 foes)', alive(g, 'enemy').length === 8);
    for (const u of alive(g, 'player')) u.hp = 0;
    checkEnd(g);
    check('defeat triggers', g.mode === 'defeat');
  } catch (err) {
    results.push('FAIL exception: ' + err.message);
  }
  const passed = results.filter((r) => r.startsWith('PASS')).length;
  const summary = `AUTOTEST ${passed}/${results.length}`;
  document.title = summary;
  const div = document.createElement('div');
  div.id = 'autotest-results';
  div.textContent = summary + '\n' + results.join('\n');
  document.body.appendChild(div);
  window.__autotest = { summary, results };
}

const shot = Number(params.get('shot') || 0);
if (shot >= 1 && shot <= 4) {
  // Screenshot scenes fill the viewport exactly: no hint line, no page padding.
  document.getElementById('hint').style.display = 'none';
  document.getElementById('stage').style.cssText = 'width:1280px;padding:0';
  document.body.style.cssText = 'display:block;background:#14100d';
  canvas.style.borderRadius = '0';
  canvas.style.boxShadow = 'none';
  stageShot(shot);
}
else if (params.get('autotest')) autotest();
requestAnimationFrame(frame);
