// Rendering: terrain with readable cover/hills/river/walls, move and attack
// overlays that never hide the board, turn-order strip, unit panel, damage
// forecast, terrain legend, battle log, and title/help/pause/end screens.

import { BOARD_X, BOARD_Y, CLASSES, COLS, ROWS, TILE, terrainAt } from './data.js';
import { alive, attackTiles, byId, canAttack, forecast, key, moveRange, skillTargets, turnOrder, unitAt } from './engine.js';
import { drawUnit } from './sprites.js';

export const W = 1280;
export const H = 720;
const PANEL_X = 812;
const PANEL_W = 442;

const INK = '#f4ead5';
const DIM = '#c9b48f';
const GOLD = '#ffd166';
const BLUE = '#6db3f2';
const RED = '#ff8a7a';

function hash(x, y, n) {
  let h = (x * 374761393 + y * 668265263 + n * 1442695041) >>> 0;
  h = ((h ^ (h >> 13)) * 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function panel(ctx, x, y, w, h, fill = 'rgba(34,26,19,0.92)') {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = '#6b5236';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}
function text(ctx, str, x, y, size, color = INK, align = 'left', bold = false) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? 'bold ' : ''}${size}px Georgia, serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}
function wrap(ctx, str, x, y, maxW, size, color = DIM, lh = size + 5) {
  ctx.font = `${size}px Georgia, serif`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + ' ' + w).width > maxW && line) {
      text(ctx, line, x, yy, size, color);
      line = w; yy += lh;
    } else line = line ? line + ' ' + w : w;
  }
  if (line) text(ctx, line, x, yy, size, color);
  return yy + lh;
}

function drawTerrainTile(ctx, g, x, y, t) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const kind = g.mission.rows[y][x];
  const alt = (x + y) % 2 === 0;
  const base = { '.': alt ? '#7d8f57' : '#74854f', f: alt ? '#4d6b3f' : '#466239', h: alt ? '#a08b5e' : '#978254',
    '~': '#3d6e8f', '#': '#6e6257', '+': '#8a7a5c' }[kind];
  ctx.fillStyle = base;
  ctx.fillRect(px, py, TILE, TILE);
  // deterministic speckle so the field reads as ground, not flat colour
  for (let i = 0; i < 7; i++) {
    const sx = px + 5 + hash(x, y, i) * (TILE - 10);
    const sy = py + 5 + hash(y, x, i + 9) * (TILE - 10);
    ctx.fillStyle = hash(x, y, i + 20) > 0.5 ? 'rgba(255,244,200,0.13)' : 'rgba(30,40,18,0.16)';
    ctx.fillRect(sx, sy, 3, 2);
  }
  if (kind === 'f') {
    for (const [ox, oy, s] of [[18, 22, 1], [42, 16, 0.8], [30, 40, 1.1], [12, 46, 0.7], [48, 44, 0.75]]) {
      const tx = px + ox, ty = py + oy;
      ctx.fillStyle = 'rgba(20,34,16,0.4)';
      ctx.beginPath(); ctx.ellipse(tx, ty + 12 * s, 11 * s, 3.6 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5a4230';
      ctx.fillRect(tx - 2 * s, ty + 2 * s, 4 * s, 10 * s);
      for (const [dx, dy, r, col] of [[0, -8, 12, '#2f5527'], [-7, 0, 9, '#38632e'], [7, 0, 9, '#2a4d23'], [0, -2, 8, '#437539']]) {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(tx + dx * s, ty + dy * s, r * s, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,170,80,0.8)';
      ctx.beginPath(); ctx.arc(tx + 4 * s, ty - 6 * s, 1.8 * s, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'h') {
    ctx.strokeStyle = 'rgba(90,70,40,0.55)';
    ctx.lineWidth = 2;
    for (const r of [24, 16, 8]) {
      ctx.beginPath(); ctx.ellipse(px + 31, py + 36, r, r * 0.52, 0, Math.PI, 0); ctx.stroke();
    }
    ctx.fillStyle = '#c9b483';
    ctx.beginPath();
    ctx.moveTo(px + 16, py + 44); ctx.lineTo(px + 31, py + 18); ctx.lineTo(px + 46, py + 44);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4ead5';
    ctx.beginPath();
    ctx.moveTo(px + 26, py + 27); ctx.lineTo(px + 31, py + 18); ctx.lineTo(px + 36, py + 27);
    ctx.lineTo(px + 31, py + 24); ctx.closePath(); ctx.fill();
    text(ctx, '▲ +HIT', px + 31, py + 58, 10, '#5d4a26', 'center', true);
  } else if (kind === '~') {
    const grad = ctx.createLinearGradient(px, py, px, py + TILE);
    grad.addColorStop(0, '#4a82a8'); grad.addColorStop(1, '#2f5a7a');
    ctx.fillStyle = grad; ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(220,240,255,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18 + Math.sin(t * 2 + x + i * 2) * 2;
      ctx.beginPath();
      for (let wx = 0; wx <= TILE; wx += 6) {
        const yy = wy + Math.sin((wx + t * 26) / 9) * 2.4;
        if (wx === 0) ctx.moveTo(px + wx, yy); else ctx.lineTo(px + wx, yy);
      }
      ctx.stroke();
    }
  } else if (kind === '#') {
    ctx.fillStyle = '#7a6d5e';
    ctx.fillRect(px + 3, py + 8, TILE - 6, TILE - 14);
    ctx.strokeStyle = 'rgba(40,32,24,0.6)';
    ctx.lineWidth = 1.6;
    for (let r = 0; r < 4; r++) {
      const by = py + 8 + r * 12;
      ctx.beginPath(); ctx.moveTo(px + 3, by); ctx.lineTo(px + TILE - 3, by); ctx.stroke();
      for (let cix = 0; cix < 3; cix++) {
        const bx = px + 3 + ((cix + (r % 2) * 0.5) * (TILE - 6)) / 3;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by + 12); ctx.stroke();
      }
    }
    ctx.fillStyle = '#8d7f6d';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 3 + i * 14, py + 2, 10, 8);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(px + 3, py + TILE - 10, TILE - 6, 4);
  } else if (kind === '+') {
    ctx.fillStyle = '#9b8a68';
    ctx.fillRect(px + 6, py + 14, TILE - 12, TILE - 20);
    ctx.strokeStyle = 'rgba(70,56,36,0.7)'; ctx.lineWidth = 2;
    ctx.strokeRect(px + 6, py + 14, TILE - 12, TILE - 20);
    ctx.fillStyle = '#b3a07a';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 6 + i * 13, py + 7, 9, 9);
    ctx.strokeStyle = '#5a4230'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(px + 31, py + 46); ctx.lineTo(px + 31, py + 12); ctx.stroke();
    ctx.fillStyle = '#3f7fd1';
    ctx.beginPath();
    ctx.moveTo(px + 31, py + 12); ctx.lineTo(px + 50, py + 17); ctx.lineTo(px + 31, py + 23);
    ctx.closePath(); ctx.fill();
    text(ctx, 'FORT +DEF', px + 31, py + 59, 9.5, '#4d3f24', 'center', true);
  }
  ctx.strokeStyle = 'rgba(28,22,14,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function overlayTile(ctx, x, y, fill, stroke) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  ctx.fillStyle = fill;
  ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
}

function drawBoard(ctx, g, t) {
  panel(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 'rgba(24,18,12,0.95)');
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, g, x, y, t);

  const sel = g.selectedId ? byId(g, g.selectedId) : null;
  if (sel && sel.hp > 0 && g.mode === 'play') {
    if (g.skillArmed) {
      for (const tile of skillTargets(g, sel)) {
        overlayTile(ctx, tile.x, tile.y, 'rgba(255,190,60,0.34)', 'rgba(255,209,102,0.95)');
      }
      if (sel.cls === 'mage' && g.hover) {
        for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const hx = g.hover.x + dx, hy = g.hover.y + dy;
          if (hx >= 0 && hy >= 0 && hx < COLS && hy < ROWS) {
            overlayTile(ctx, hx, hy, 'rgba(255,110,40,0.45)', '#ff9f43');
          }
        }
      }
    } else {
      if (!sel.moved) {
        const range = moveRange(g, sel);
        for (const k of range.stops.keys()) {
          const [x, y] = k.split(',').map(Number);
          if (x === sel.x && y === sel.y) continue;
          overlayTile(ctx, x, y, 'rgba(80,160,255,0.30)', 'rgba(140,200,255,0.85)');
        }
        if (g.hover && range.stops.has(key(g.hover.x, g.hover.y))) {
          overlayTile(ctx, g.hover.x, g.hover.y, 'rgba(160,215,255,0.5)', '#ffffff');
        }
      }
      if (!sel.acted) {
        for (const tile of attackTiles(g, sel)) {
          const u = unitAt(g, tile.x, tile.y);
          if (u && u.side === 'enemy') {
            overlayTile(ctx, tile.x, tile.y, 'rgba(255,70,50,0.38)', 'rgba(255,120,100,0.95)');
          } else if (!u) {
            const px = BOARD_X + tile.x * TILE, py = BOARD_Y + tile.y * TILE;
            ctx.fillStyle = 'rgba(255,90,70,0.16)';
            ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
            ctx.strokeStyle = 'rgba(255,110,90,0.4)';
            ctx.setLineDash([4, 4]);
            ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
            ctx.setLineDash([]);
          }
        }
      }
    }
    const px = BOARD_X + sel.x * TILE + TILE / 2, py = BOARD_Y + sel.y * TILE + TILE / 2;
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(px, py + 20, 24 + Math.sin(t * 5) * 2, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // keyboard cursor
  if (g.mode === 'play') {
    const px = BOARD_X + g.cursor.x * TILE, py = BOARD_Y + g.cursor.y * TILE;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    const c = 12;
    for (const [cx, cy, dx, dy] of [[px, py, 1, 1], [px + TILE, py, -1, 1], [px, py + TILE, 1, -1], [px + TILE, py + TILE, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * c, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * c);
      ctx.stroke();
    }
  }

  const sorted = alive(g).slice().sort((a, b) => a.y - b.y);
  for (const u of sorted) {
    const cx = BOARD_X + u.x * TILE + TILE / 2;
    const cy = BOARD_Y + u.y * TILE + TILE / 2 + 2;
    drawUnit(ctx, u, cx, cy, 0.92, t, { spent: u.side === 'player' && u.acted && g.phase === 'player' });
    // name + HP bar + AP pips
    ctx.font = 'bold 11.5px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(18,12,6,0.85)';
    ctx.lineWidth = 3.4;
    ctx.strokeText(u.name, cx, cy - 34);
    text(ctx, u.name, cx, cy - 34, 11.5, u.side === 'player' ? '#dff0ff' : '#ffd9d2', 'center', true);
    const bw = 46, bx = cx - bw / 2, by = cy + 24;
    ctx.fillStyle = 'rgba(10,8,6,0.72)';
    rr(ctx, bx - 1, by - 1, bw + 2, 9, 3); ctx.fill();
    const frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = frac > 0.55 ? '#6fce62' : frac > 0.28 ? '#e8c84a' : '#e4572e';
    if (frac > 0) { rr(ctx, bx, by, bw * frac, 7, 3); ctx.fill(); }
    text(ctx, `${u.hp}`, cx, by + 7, 9, '#ffffff', 'center', true);
    if (u.side === 'player' && g.phase === 'player') {
      for (let i = 0; i < 2; i++) {
        const done = i === 0 ? u.moved : u.acted;
        ctx.fillStyle = done ? 'rgba(160,150,130,0.5)' : (i === 0 ? BLUE : GOLD);
        ctx.beginPath(); ctx.arc(cx - 30 + i * 12, by + 3.5, 4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; ctx.stroke();
      }
    }
    if (u.cd > 0) text(ctx, `CD ${u.cd}`, cx + 24, cy - 30, 10, GOLD, 'left', true);
  }

  for (const p of g.projectiles) {
    const x0 = BOARD_X + p.x0 * TILE + TILE / 2, y0 = BOARD_Y + p.y0 * TILE + TILE / 2 - 14;
    const x1 = BOARD_X + p.x1 * TILE + TILE / 2, y1 = BOARD_Y + p.y1 * TILE + TILE / 2 - 8;
    const x = x0 + (x1 - x0) * p.t;
    const y = y0 + (y1 - y0) * p.t - Math.sin(p.t * Math.PI) * 34;
    if (p.kind === 'fire') {
      const glow = ctx.createRadialGradient(x, y, 1, x, y, 16);
      glow.addColorStop(0, 'rgba(255,220,150,1)');
      glow.addColorStop(0.5, 'rgba(255,130,50,0.85)');
      glow.addColorStop(1, 'rgba(255,90,40,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fill();
    } else {
      const ang = Math.atan2(y1 - y0, x1 - x0);
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(9, 0); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(7, -3.4); ctx.lineTo(7, 3.4); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  for (const p of g.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / 0.7);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(BOARD_X + p.x * TILE + TILE / 2 + p.vx * p.t * 46,
      BOARD_Y + p.y * TILE + TILE / 2 + p.vy * p.t * 46 + p.t * p.t * 60, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of g.floaters) {
    const x = BOARD_X + f.x * TILE + TILE / 2;
    const y = BOARD_Y + f.y * TILE + 6 - f.t * 34;
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.25);
    ctx.font = `bold ${f.big ? 21 : 16}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(20,12,6,0.9)';
    ctx.lineWidth = 4;
    ctx.strokeText(f.text, x, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, x, y);
  }
  ctx.globalAlpha = 1;
}

function button(ctx, g, id, x, y, w, h, label, opts = {}) {
  const enabled = opts.enabled !== false;
  const hot = g.hoverBtn === id;
  rr(ctx, x, y, w, h, 9);
  ctx.fillStyle = !enabled ? 'rgba(70,60,48,0.7)' : hot ? (opts.color || '#8a5a2b') : (opts.color || '#5d4326');
  ctx.fill();
  ctx.strokeStyle = enabled ? GOLD : '#6b5a44';
  ctx.lineWidth = hot && enabled ? 2.4 : 1.4;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 6, opts.size || 16, enabled ? '#fff6e0' : '#9a8a72', 'center', true);
  g.buttons.push({ id, x, y, w, h, enabled });
}

function drawTopBar(ctx, g) {
  panel(ctx, 18, 12, W - 36, 58, 'rgba(30,22,15,0.95)');
  text(ctx, '⚑ CINDER BANNER TACTICS', 36, 38, 23, GOLD, 'left', true);
  text(ctx, g.mission.title, 36, 60, 14.5, DIM);
  const mid = `TURN ${g.turn}   ·   ${g.phase === 'player' ? 'YOUR PHASE' : 'ENEMY PHASE'}`;
  text(ctx, mid, 640, 38, 19, g.phase === 'player' ? BLUE : RED, 'center', true);
  text(ctx, `Banner ${alive(g, 'player').length}  vs  Ashen ${alive(g, 'enemy').length}`, 640, 60, 14.5, DIM, 'center');
  text(ctx, g.muted ? '🔇 M' : '🔊 M', 1052, 42, 16, DIM, 'center', true);
  text(ctx, 'H help · P pause', 1052, 62, 13, DIM, 'center');
  button(ctx, g, 'endturn', 1122, 20, 122, 42, 'END TURN ▸', {
    enabled: g.mode === 'play' && g.phase === 'player', color: '#7a3b24', size: 15,
  });
}

function drawSidePanel(ctx, g, t) {
  panel(ctx, PANEL_X, BOARD_Y - 8, PANEL_W, ROWS * TILE + 16);
  const x = PANEL_X + 18;
  let y = BOARD_Y + 22;
  text(ctx, 'OBJECTIVE', x, y, 13, GOLD, 'left', true);
  y = wrap(ctx, g.mission.objective, x, y + 20, PANEL_W - 36, 15.5, INK, 20) + 4;
  ctx.strokeStyle = '#6b5236'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(PANEL_X + PANEL_W - 18, y); ctx.stroke();
  y += 24;

  const sel = g.selectedId ? byId(g, g.selectedId) : null;
  const hoverUnit = g.hover ? unitAt(g, g.hover.x, g.hover.y) : null;
  const focus = hoverUnit || sel;

  if (focus) {
    const c = CLASSES[focus.cls];
    const terr = terrainAt(g.mission, focus.x, focus.y);
    drawUnit(ctx, focus, x + 34, y + 30, 1.05, t);
    text(ctx, `${focus.name} — ${c.name}`, x + 76, y + 12, 19, focus.side === 'player' ? BLUE : RED, 'left', true);
    text(ctx, `${focus.side === 'player' ? 'Cinder Banner' : 'Ashen Company'} · on ${terr.name}`, x + 76, y + 34, 13.5, DIM);
    const bw = 210;
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x + 76, y + 42, bw, 14, 4); ctx.fill();
    const frac = Math.max(0, focus.hp / focus.maxHp);
    ctx.fillStyle = frac > 0.55 ? '#6fce62' : frac > 0.28 ? '#e8c84a' : '#e4572e';
    if (frac > 0) { rr(ctx, x + 76, y + 42, bw * frac, 14, 4); ctx.fill(); }
    text(ctx, `HP ${focus.hp} / ${focus.maxHp}`, x + 76 + bw / 2, y + 54, 12.5, '#ffffff', 'center', true);
    y += 72;
    const stats = [
      ['ATK', c.atk], ['DEF', c.def], ['MOVE', c.move], ['RANGE', c.range[0] === c.range[1] ? c.range[0] : `${c.range[0]}–${c.range[1]}`],
      ['HIT', c.hit + '%'], ['CRIT', c.crit + '%'], ['SPEED', c.speed], ['AP', focus.side === 'player' ? `${focus.moved ? 0 : 1} move · ${focus.acted ? 0 : 1} act` : '—'],
    ];
    stats.forEach(([label, val], i) => {
      const sx = x + (i % 4) * 102;
      const sy = y + Math.floor(i / 4) * 34;
      rr(ctx, sx, sy, 94, 28, 6);
      ctx.fillStyle = 'rgba(255,240,210,0.07)'; ctx.fill();
      text(ctx, label, sx + 8, sy + 19, 11, DIM, 'left', true);
      text(ctx, String(val), sx + 86, sy + 20, 15.5, INK, 'right', true);
    });
    y += 78;
    text(ctx, `✦ ${c.skill.name}${focus.cd > 0 ? `  (cooldown ${focus.cd})` : '  (ready)'}`, x, y, 15.5, GOLD, 'left', true);
    y = wrap(ctx, c.skill.desc, x, y + 19, PANEL_W - 36, 13.5, DIM, 18);
    y = wrap(ctx, c.blurb, x, y + 2, PANEL_W - 36, 13, '#a98f6d', 17) + 2;
  } else {
    text(ctx, 'Select a blue unit to see its', x, y + 6, 16, INK);
    text(ctx, 'move range, attack range and skill.', x, y + 30, 16, INK);
    y += 52;
    for (const cls of Object.values(CLASSES)) {
      text(ctx, `${cls.short}`, x, y, 12.5, GOLD, 'left', true);
      text(ctx, `${cls.name} — HP ${cls.hp} · ATK ${cls.atk} · MOVE ${cls.move} · ${cls.skill.name}`, x + 44, y, 13.5, DIM);
      y += 21;
    }
    y += 6;
  }

  // damage forecast: selected attacker vs hovered enemy (or skill target)
  if (sel && sel.side === 'player' && !sel.acted && hoverUnit && hoverUnit.side === 'enemy'
      && (canAttack(g, sel, hoverUnit) || g.skillArmed)) {
    const opts = g.skillArmed
      ? (sel.cls === 'archer' ? { ignoreCover: true } : sel.cls === 'gryphon' ? { bonusDmg: 5, noCounter: true }
        : sel.cls === 'knight' ? { fixedDmg: 5, noCounter: true }
        : sel.cls === 'lancer' ? { bonusDmg: Math.min(8, sel.movedTiles * 2) } : {})
      : {};
    const f = forecast(g, sel, hoverUnit, opts);
    const fy = Math.min(y + 4, BOARD_Y + ROWS * TILE - 128);
    rr(ctx, x - 6, fy, PANEL_W - 24, 118, 10);
    ctx.fillStyle = 'rgba(90,32,24,0.55)'; ctx.fill();
    ctx.strokeStyle = '#c96a4a'; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, `⚔ FORECAST — ${sel.name} ${g.skillArmed ? 'uses ' + CLASSES[sel.cls].skill.name : 'attacks'} ${hoverUnit.name}`, x + 6, fy + 24, 15.5, '#ffd9c9', 'left', true);
    if (g.skillArmed && sel.cls === 'mage') {
      text(ctx, '8 damage to EVERY foe in the orange plus', x + 6, fy + 50, 16.5, INK, 'left', true);
      text(ctx, 'No hit roll · no counterattack · mind the cluster', x + 6, fy + 76, 15, '#8be28b');
    } else if (g.skillArmed && sel.cls === 'knight') {
      text(ctx, `Hit ${f.hit}%    Damage 5 + STUN (skips next turn)`, x + 6, fy + 50, 16.5, INK, 'left', true);
      text(ctx, 'Counter: none — the shield takes the reply', x + 6, fy + 76, 15, '#8be28b');
    } else {
      text(ctx, `Hit ${f.hit}%${f.cover ? `  (cover -${f.cover}%)` : ''}    Damage ${f.dmg}${f.kills ? '  ☠ LETHAL' : ''}    Crit ${f.crit}%`, x + 6, fy + 50, 16.5, INK, 'left', true);
      if (f.counter) {
      text(ctx, `Counter: ${hoverUnit.name} hits back ${f.counter.hit}% for ${f.counter.dmg}`, x + 6, fy + 76, 15, RED);
    } else {
        text(ctx, 'Counter: none — safe strike', x + 6, fy + 76, 15, '#8be28b');
      }
    }
    text(ctx, 'Click the red tile to strike · right-click cancels', x + 6, fy + 100, 13, DIM);
    y = fy + 128;
  }

  const btnY = BOARD_Y + ROWS * TILE - 44;
  const canAct = sel && sel.side === 'player' && g.phase === 'player' && g.mode === 'play';
  button(ctx, g, 'skill', x, btnY, 196, 40,
    sel ? `✦ ${CLASSES[sel.cls].skill.name}${sel.cd > 0 ? ` (${sel.cd})` : ''}` : '✦ Skill',
    { enabled: !!(canAct && !sel.acted && sel.cd === 0), color: g.skillArmed ? '#8a5a2b' : '#4a3566', size: 14.5 });
  button(ctx, g, 'wait', x + 208, btnY, 96, 40, 'WAIT', { enabled: !!(canAct && !sel.acted), size: 14.5 });
  button(ctx, g, 'endturn2', x + 316, btnY, 90, 40, 'END ▸', {
    enabled: g.mode === 'play' && g.phase === 'player', color: '#7a3b24', size: 14.5,
  });
}

function drawBottomStrip(ctx, g, t) {
  const y = 592;
  panel(ctx, 18, y, W - 36, 116, 'rgba(30,22,15,0.95)');
  // turn order
  text(ctx, 'TURN ORDER (by speed)', 36, y + 24, 12.5, GOLD, 'left', true);
  const order = turnOrder(g);
  order.forEach((u, i) => {
    const cx = 62 + i * 52;
    const active = (g.phase === 'player') === (u.side === 'player') && !u.acted;
    rr(ctx, cx - 23, y + 32, 46, 62, 8);
    ctx.fillStyle = u.side === 'player' ? 'rgba(63,127,209,0.28)' : 'rgba(192,69,62,0.28)';
    ctx.fill();
    ctx.strokeStyle = active ? GOLD : 'rgba(160,140,110,0.5)';
    ctx.lineWidth = active ? 2.2 : 1.2;
    ctx.stroke();
    drawUnit(ctx, u, cx, y + 58, 0.52, t, { spent: u.acted });
    text(ctx, CLASSES[u.cls].short, cx, y + 90, 10.5, INK, 'center', true);
  });
  // terrain legend
  const lx = 724;
  text(ctx, 'TERRAIN LEGEND', lx, y + 24, 12.5, GOLD, 'left', true);
  const legend = [
    ['#4d6b3f', 'Forest: -20% hit, +1 DEF, cost 2'],
    ['#a08b5e', 'Hill ▲: +15% hit, +1 DMG, cost 2'],
    ['#3d6e8f', 'River: foot blocked, flyers cross'],
    ['#7a6d5e', 'Wall: blocked, stops arrows/spells'],
    ['#8a7a5c', 'Fort: -15% hit, +2 DEF, heals 3'],
  ];
  legend.forEach(([col, label], i) => {
    const ly = y + 40 + i * 15.5;
    ctx.fillStyle = col;
    rr(ctx, lx, ly - 10, 14, 12, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.stroke();
    text(ctx, label, lx + 20, ly, 12.5, DIM);
  });
  // battle log
  const gx = 1010;
  text(ctx, 'BATTLE LOG', gx, y + 24, 12.5, GOLD, 'left', true);
  g.log.slice(0, 5).forEach((entry, i) => {
    const col = entry.tone === 'good' ? '#8be28b' : entry.tone === 'bad' ? RED
      : entry.tone === 'miss' ? '#aebdd1' : DIM;
    let s = entry.text;
    ctx.font = '12px Georgia, serif';
    while (ctx.measureText(s).width > 238 && s.length > 4) s = s.slice(0, -2);
    text(ctx, s, gx, y + 42 + i * 15.5, 12, col);
  });
}

function drawBanner(ctx, g) {
  if (!g.banner || g.banner.t > 1.6) return;
  const a = g.banner.t < 0.18 ? g.banner.t / 0.18 : g.banner.t > 1.25 ? (1.6 - g.banner.t) / 0.35 : 1;
  ctx.globalAlpha = Math.max(0, Math.min(1, a));
  rr(ctx, 340, 300, 600, 74, 14);
  ctx.fillStyle = g.banner.side === 'player' ? 'rgba(28,52,86,0.94)' : 'rgba(86,30,26,0.94)';
  ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.2; ctx.stroke();
  text(ctx, g.banner.text, 640, 348, 34, '#fff6e0', 'center', true);
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, g, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#2b1d12');
  grad.addColorStop(0.55, '#1d2b33');
  grad.addColorStop(1, '#14100d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // ember motes
  for (let i = 0; i < 60; i++) {
    const ex = hash(i, 3, 1) * W;
    const ey = (hash(i, 7, 2) * H + t * (14 + hash(i, 1, 3) * 22)) % H;
    ctx.fillStyle = `rgba(255,${150 + Math.floor(hash(i, 2, 4) * 70)},70,${0.25 + hash(i, 5, 5) * 0.5})`;
    ctx.beginPath(); ctx.arc(ex, H - ey, 1.6 + hash(i, 9, 6) * 2.4, 0, Math.PI * 2); ctx.fill();
  }
  // distant hills + banner fort silhouette
  ctx.fillStyle = 'rgba(20,26,30,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.quadraticCurveTo(220, 440, 470, 530);
  ctx.quadraticCurveTo(720, 610, 960, 500);
  ctx.quadraticCurveTo(1140, 430, 1280, 520);
  ctx.lineTo(1280, 720); ctx.lineTo(0, 720);
  ctx.closePath(); ctx.fill();
  text(ctx, '⚑', 640, 128, 54, GOLD, 'center', true);
  text(ctx, 'CINDER BANNER', 640, 196, 76, '#fff3da', 'center', true);
  text(ctx, 'T A C T I C S', 640, 244, 40, GOLD, 'center', true);
  text(ctx, 'Six heroes. Three maps. Terrain is a weapon — forest hides, hills kill, walls stop arrows.', 640, 284, 18.5, DIM, 'center');
  // hero lineup, drawn by the same sprite code as the battle
  const lineup = ['knight', 'archer', 'mage', 'cleric', 'gryphon', 'lancer'];
  lineup.forEach((cls, i) => {
    const cx = 330 + i * 124;
    const fake = { cls, side: 'player', hp: 1, maxHp: 1, cd: 0, stunned: false, shake: 0, flash: 0, bobSeed: i * 2 };
    drawUnit(ctx, fake, cx, 372, 1.5, t);
    text(ctx, CLASSES[cls].name, cx, 436, 15, INK, 'center', true);
    text(ctx, CLASSES[cls].skill.name, cx, 456, 12.5, GOLD, 'center');
  });
  const missions = ['1 · Glasswater Crossing', '2 · The Broken Pass', '3 · Siege of the Banner'];
  missions.forEach((label, i) => {
    button(ctx, g, 'mission' + i, 250 + i * 272, 492, 256, 54, label, {
      color: g.missionIndex === i ? '#8a5a2b' : '#43331f', size: 16.5,
    });
  });
  button(ctx, g, 'start', 490, 566, 300, 62, '▶  TO BATTLE', { color: '#7a3b24', size: 24 });
  text(ctx, 'Mouse / touch / keyboard: arrows + Enter · Tab cycle · E end turn · H help · P pause · M mute', 640, 668, 15, DIM, 'center');
  text(ctx, 'Every attack shows its forecast first — hit %, damage, and the counter waiting for you.', 640, 692, 15, DIM, 'center');
}

function drawHelp(ctx, g) {
  ctx.fillStyle = 'rgba(10,8,6,0.78)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 150, 54, 980, 612, 'rgba(34,26,19,0.98)');
  text(ctx, 'HOW TO COMMAND THE BANNER', 640, 104, 30, GOLD, 'center', true);
  const cols = [
    ['THE TURN', [
      'Click a blue unit: blue tiles are where it can move,',
      'red tiles are where it can strike. Move first, then act',
      '(attack, skill, or WAIT) — or strike without moving.',
      'Hover any enemy in range to read the forecast:',
      'hit %, damage, crit, and the counterattack.',
      'E or END TURN hands the field to the Ashen Company.',
      'Their AI hunts kills, heals its wounded and drops',
      'Cinderfall on your clusters. Do not bunch up.',
    ]],
    ['TERRAIN IS A WEAPON', [
      'Forest: -20% to be hit, +1 DEF, costs 2 move.',
      'Hill ▲: +15% hit and +1 damage from the top.',
      'River: impassable on foot — the Gryphon flies over.',
      'Wall: impassable and blocks arrows and spells.',
      'Fort: -15% to be hit, +2 DEF, heals 3 HP a turn.',
      'Archers cannot shoot point-blank (range 2–3).',
      'Skills cool down over turns — the CD badge counts.',
      'Shield Bash stuns: that foe skips its next turn.',
    ]],
  ];
  cols.forEach(([title, lines], ci) => {
    const x = 196 + ci * 492;
    text(ctx, title, x, 148, 17, BLUE, 'left', true);
    lines.forEach((line, i) => text(ctx, line, x, 178 + i * 25, 15.5, INK));
  });
  text(ctx, 'THE SIX OF THE BANNER', 196, 412, 17, BLUE, 'left', true);
  Object.values(CLASSES).forEach((c, i) => {
    const x = 196 + (i % 2) * 492;
    const y = 442 + Math.floor(i / 2) * 52;
    text(ctx, `${c.name}  HP ${c.hp} · ATK ${c.atk} · DEF ${c.def} · MOVE ${c.move} · RNG ${c.range[0]}–${c.range[1]}`, x, y, 15.5, GOLD, 'left', true);
    text(ctx, `✦ ${c.skill.name}: ${c.skill.desc}`, x, y + 21, 13.5, DIM);
  });
  button(ctx, g, 'closehelp', 540, 606, 200, 44, 'CLOSE (H)', { size: 16 });
}

function drawEnd(ctx, g, t) {
  ctx.fillStyle = 'rgba(10,8,6,0.72)';
  ctx.fillRect(0, 0, W, H);
  const won = g.mode === 'victory';
  panel(ctx, 330, 130, 620, 440, won ? 'rgba(30,44,30,0.97)' : 'rgba(48,26,22,0.97)');
  text(ctx, won ? '⚑ VICTORY' : 'THE BANNER FALLS', 640, 212, 52, won ? GOLD : RED, 'center', true);
  text(ctx, won ? `${g.mission.title} — the field is yours.` : `${g.mission.title} — the Ashen Company holds the field.`,
    640, 250, 17.5, INK, 'center');
  const rows = [
    ['Turns taken', g.turn],
    ['Enemies felled', g.stats.kills],
    ['Damage dealt', g.stats.dealt],
    ['Damage taken', g.stats.taken],
    ['Healing done', g.stats.heals],
    ['Heroes standing', `${alive(g, 'player').length} / ${g.mission.player.length}`],
  ];
  rows.forEach(([label, val], i) => {
    const y = 294 + i * 33;
    text(ctx, label, 470, y, 18, DIM);
    text(ctx, String(val), 810, y, 20, INK, 'right', true);
  });
  if (won && g.missionIndex < 2) {
    button(ctx, g, 'next', 400, 486, 230, 54, 'NEXT MISSION ▸', { color: '#7a3b24', size: 17 });
    button(ctx, g, 'again', 650, 486, 230, 54, 'REPLAY', { size: 17 });
  } else if (won) {
    text(ctx, 'The campaign is won. The Cinder Banner flies over all three fields.', 640, 488, 16.5, GOLD, 'center', true);
    button(ctx, g, 'again', 400, 502, 230, 50, 'PLAY AGAIN', { color: '#7a3b24', size: 17 });
    button(ctx, g, 'title', 650, 502, 230, 50, 'TITLE', { size: 17 });
  } else {
    button(ctx, g, 'again', 400, 486, 230, 54, 'TRY AGAIN', { color: '#7a3b24', size: 17 });
    button(ctx, g, 'title', 650, 486, 230, 54, 'TITLE', { size: 17 });
  }
}

export function render(ctx, g) {
  const t = g.time;
  g.buttons = [];
  ctx.fillStyle = '#171209';
  ctx.fillRect(0, 0, W, H);
  if (g.mode === 'title') { drawTitle(ctx, g, t); return; }
  drawTopBar(ctx, g);
  drawBoard(ctx, g, t);
  drawSidePanel(ctx, g, t);
  drawBottomStrip(ctx, g, t);
  drawBanner(ctx, g);
  if (g.mode === 'help') drawHelp(ctx, g);
  if (g.mode === 'pause') {
    ctx.fillStyle = 'rgba(10,8,6,0.7)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, 440, 240, 400, 220);
    text(ctx, '⏸ PAUSED', 640, 316, 40, GOLD, 'center', true);
    text(ctx, 'The banner waits. No turn passes here.', 640, 352, 16, DIM, 'center');
    button(ctx, g, 'resume', 520, 380, 240, 48, 'RESUME (P)', { size: 17 });
  }
  if (g.mode === 'victory' || g.mode === 'defeat') drawEnd(ctx, g, t);
}
