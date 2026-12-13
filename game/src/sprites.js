// Hand-drawn canvas sprites: every class gets its own silhouette — helm and
// shield, hood and bow, pointed hat and staff, halo and mace, wings, horse.
// Player units wear class colours with a blue banner; enemies wear ash-red.

import { CLASSES, ENEMY_TINT } from './data.js';

function palette(unit) {
  const c = CLASSES[unit.cls];
  return unit.side === 'player'
    ? { main: c.color, trim: c.trim, banner: '#3f7fd1' }
    : { main: ENEMY_TINT.color, trim: ENEMY_TINT.trim, banner: '#8e2f2a' };
}

function shadow(ctx, x, y, w) {
  ctx.fillStyle = 'rgba(20,12,6,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y, w, w * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
}

function body(ctx, x, y, s, pal, robe) {
  ctx.fillStyle = pal.main;
  ctx.beginPath();
  if (robe) {
    ctx.moveTo(x - 11 * s, y + 16 * s);
    ctx.quadraticCurveTo(x - 9 * s, y - 6 * s, x - 5 * s, y - 9 * s);
    ctx.lineTo(x + 5 * s, y - 9 * s);
    ctx.quadraticCurveTo(x + 9 * s, y - 6 * s, x + 11 * s, y + 16 * s);
    ctx.closePath();
  } else {
    ctx.roundRect(x - 9 * s, y - 9 * s, 18 * s, 24 * s, 6 * s);
  }
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.4 * s;
  ctx.stroke();
  ctx.fillStyle = pal.trim;
  ctx.fillRect(x - 9 * s, y + 3 * s, 18 * s, 3 * s); // belt / sash
}

function head(ctx, x, y, s) {
  ctx.fillStyle = '#f0c297';
  ctx.beginPath();
  ctx.arc(x, y, 6.4 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1.1 * s;
  ctx.stroke();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath();
  ctx.arc(x - 2.2 * s, y + 0.4 * s, 0.9 * s, 0, Math.PI * 2);
  ctx.arc(x + 2.2 * s, y + 0.4 * s, 0.9 * s, 0, Math.PI * 2);
  ctx.fill();
}

function banner(ctx, x, y, s, pal, flip) {
  const bx = x + (flip ? 13 : -13) * s;
  ctx.strokeStyle = '#5a4230';
  ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.moveTo(bx, y + 14 * s); ctx.lineTo(bx, y - 22 * s); ctx.stroke();
  ctx.fillStyle = pal.banner;
  ctx.beginPath();
  ctx.moveTo(bx, y - 22 * s);
  ctx.lineTo(bx + (flip ? -13 : 13) * s, y - 18.5 * s);
  ctx.lineTo(bx, y - 15 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(bx, y - 23.5 * s, 2 * s, 0, Math.PI * 2); ctx.fill();
}

const DRAW = {
  knight(ctx, x, y, s, pal) {
    body(ctx, x, y, s, pal, false);
    head(ctx, x, y - 15 * s, s);
    ctx.fillStyle = '#c9d4e2'; // great helm with plume
    ctx.beginPath(); ctx.arc(x, y - 16 * s, 7.4 * s, Math.PI, 0); ctx.fill();
    ctx.fillRect(x - 7.4 * s, y - 16 * s, 14.8 * s, 3.4 * s);
    ctx.fillStyle = pal.banner;
    ctx.beginPath();
    ctx.moveTo(x, y - 24 * s); ctx.quadraticCurveTo(x + 9 * s, y - 22 * s, x + 8 * s, y - 14 * s);
    ctx.quadraticCurveTo(x + 3 * s, y - 18 * s, x, y - 17 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#aebdd1'; // kite shield
    ctx.beginPath();
    ctx.moveTo(x - 15 * s, y - 6 * s); ctx.lineTo(x - 5 * s, y - 6 * s);
    ctx.lineTo(x - 5 * s, y + 6 * s); ctx.quadraticCurveTo(x - 10 * s, y + 13 * s, x - 15 * s, y + 6 * s);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5d6b7d'; ctx.lineWidth = 1.4 * s; ctx.stroke();
    ctx.fillStyle = pal.banner;
    ctx.beginPath(); ctx.arc(x - 10 * s, y + 1 * s, 2.6 * s, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e8eef6'; ctx.lineWidth = 3 * s; // sword raised
    ctx.beginPath(); ctx.moveTo(x + 10 * s, y + 2 * s); ctx.lineTo(x + 19 * s, y - 14 * s); ctx.stroke();
    ctx.strokeStyle = '#8a6a3b'; ctx.lineWidth = 2.4 * s;
    ctx.beginPath(); ctx.moveTo(x + 7 * s, y - 1 * s); ctx.lineTo(x + 13 * s, y + 4 * s); ctx.stroke();
  },
  archer(ctx, x, y, s, pal) {
    body(ctx, x, y, s, pal, true);
    head(ctx, x, y - 15 * s, s);
    ctx.fillStyle = pal.main; // hood
    ctx.beginPath();
    ctx.moveTo(x - 8 * s, y - 10 * s);
    ctx.quadraticCurveTo(x - 8 * s, y - 24 * s, x + 1 * s, y - 25 * s);
    ctx.quadraticCurveTo(x + 9 * s, y - 22 * s, x + 8 * s, y - 10 * s);
    ctx.quadraticCurveTo(x, y - 14 * s, x - 8 * s, y - 10 * s);
    ctx.fill();
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 2.6 * s; // bow
    ctx.beginPath(); ctx.arc(x + 13 * s, y - 2 * s, 14 * s, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,230,0.85)'; ctx.lineWidth = 1 * s;
    const bx = x + 13 * s + Math.cos(1.25) * 14 * s, by = y - 2 * s + Math.sin(1.25) * 14 * s;
    const tx = x + 13 * s + Math.cos(-1.25) * 14 * s, ty = y - 2 * s + Math.sin(-1.25) * 14 * s;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = '#d9c9a3'; ctx.lineWidth = 1.8 * s; // nocked arrow
    ctx.beginPath(); ctx.moveTo(x + 4 * s, y - 2 * s); ctx.lineTo(x + 24 * s, y - 2 * s); ctx.stroke();
    ctx.fillStyle = '#e8eef6';
    ctx.beginPath(); ctx.moveTo(x + 27 * s, y - 2 * s); ctx.lineTo(x + 22 * s, y - 4.4 * s); ctx.lineTo(x + 22 * s, y + 0.4 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a6a3b'; // quiver
    ctx.save(); ctx.translate(x - 11 * s, y - 2 * s); ctx.rotate(0.5);
    ctx.fillRect(-2.6 * s, -8 * s, 5.2 * s, 14 * s); ctx.restore();
  },
  mage(ctx, x, y, s, pal) {
    body(ctx, x, y, s, pal, true);
    head(ctx, x, y - 14 * s, s);
    ctx.fillStyle = pal.main; // pointed hat, bent tip
    ctx.beginPath();
    ctx.moveTo(x - 10 * s, y - 17 * s); ctx.lineTo(x + 10 * s, y - 17 * s);
    ctx.lineTo(x + 2 * s, y - 34 * s); ctx.quadraticCurveTo(x + 8 * s, y - 36 * s, x + 11 * s, y - 32 * s);
    ctx.lineTo(x - 1 * s, y - 30 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(x - 10 * s, y - 19.4 * s, 20 * s, 2.6 * s);
    ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 2.6 * s; // staff
    ctx.beginPath(); ctx.moveTo(x + 14 * s, y + 15 * s); ctx.lineTo(x + 12 * s, y - 20 * s); ctx.stroke();
    const glow = ctx.createRadialGradient(x + 12 * s, y - 24 * s, 1, x + 12 * s, y - 24 * s, 10 * s);
    glow.addColorStop(0, 'rgba(255,190,90,0.95)');
    glow.addColorStop(0.45, 'rgba(255,120,50,0.75)');
    glow.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x + 12 * s, y - 24 * s, 10 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff1cf';
    ctx.beginPath(); ctx.arc(x + 12 * s, y - 24 * s, 3.2 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8ddc9'; // beard
    ctx.beginPath();
    ctx.moveTo(x - 4.6 * s, y - 10 * s); ctx.lineTo(x + 4.6 * s, y - 10 * s); ctx.lineTo(x, y + 1 * s);
    ctx.closePath(); ctx.fill();
  },
  cleric(ctx, x, y, s, pal) {
    body(ctx, x, y, s, pal, true);
    head(ctx, x, y - 15 * s, s);
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.2 * s; // halo
    ctx.beginPath(); ctx.ellipse(x, y - 25 * s, 7 * s, 2.6 * s, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff6d8'; // veil
    ctx.beginPath();
    ctx.moveTo(x - 7.6 * s, y - 12 * s);
    ctx.quadraticCurveTo(x - 8 * s, y - 23 * s, x, y - 23.4 * s);
    ctx.quadraticCurveTo(x + 8 * s, y - 23 * s, x + 7.6 * s, y - 12 * s);
    ctx.quadraticCurveTo(x, y - 16 * s, x - 7.6 * s, y - 12 * s);
    ctx.fill();
    ctx.strokeStyle = '#8a6a3b'; ctx.lineWidth = 2.6 * s; // mace
    ctx.beginPath(); ctx.moveTo(x + 10 * s, y + 6 * s); ctx.lineTo(x + 16 * s, y - 8 * s); ctx.stroke();
    ctx.fillStyle = '#d9b45c';
    ctx.beginPath(); ctx.arc(x + 17 * s, y - 11 * s, 4.6 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6d8'; // dawn cross on robe
    ctx.fillRect(x - 1.4 * s, y - 4 * s, 2.8 * s, 9 * s);
    ctx.fillRect(x - 4 * s, y - 1.4 * s, 8 * s, 2.8 * s);
  },
  gryphon(ctx, x, y, s, pal, t) {
    const flap = Math.sin(t * 6) * 4 * s;
    ctx.fillStyle = '#e9e2d2'; // far wing
    ctx.beginPath();
    ctx.moveTo(x - 2 * s, y - 6 * s);
    ctx.quadraticCurveTo(x - 26 * s, y - 26 * s - flap, x - 30 * s, y - 8 * s - flap);
    ctx.quadraticCurveTo(x - 16 * s, y - 4 * s, x - 4 * s, y + 2 * s);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.2 * s; ctx.stroke();
    ctx.fillStyle = '#c8a165'; // lion body
    ctx.beginPath(); ctx.ellipse(x, y + 4 * s, 16 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#c8a165'; ctx.lineWidth = 3.4 * s; // legs + talons
    for (const dx of [-9, 9]) {
      ctx.beginPath(); ctx.moveTo(x + dx * s, y + 10 * s); ctx.lineTo(x + dx * s, y + 17 * s); ctx.stroke();
    }
    ctx.fillStyle = '#f4ead5'; // eagle head
    ctx.beginPath(); ctx.arc(x + 15 * s, y - 6 * s, 6.6 * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8a33d'; // beak
    ctx.beginPath();
    ctx.moveTo(x + 20 * s, y - 8 * s); ctx.lineTo(x + 28 * s, y - 4.6 * s); ctx.lineTo(x + 20 * s, y - 2 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2b2118';
    ctx.beginPath(); ctx.arc(x + 16.6 * s, y - 7.4 * s, 1.1 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; // near wing
    ctx.beginPath();
    ctx.moveTo(x + 2 * s, y - 4 * s);
    ctx.quadraticCurveTo(x - 14 * s, y - 30 * s - flap, x - 26 * s, y - 20 * s - flap);
    ctx.quadraticCurveTo(x - 12 * s, y - 8 * s, x - 2 * s, y + 3 * s);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    body(ctx, x - 2 * s, y - 12 * s, s * 0.82, pal, false); // rider
    head(ctx, x - 2 * s, y - 24 * s, s * 0.82);
    ctx.strokeStyle = '#e8eef6'; ctx.lineWidth = 2.6 * s; // spear
    ctx.beginPath(); ctx.moveTo(x + 6 * s, y - 4 * s); ctx.lineTo(x + 24 * s, y - 22 * s); ctx.stroke();
  },
  lancer(ctx, x, y, s, pal) {
    ctx.fillStyle = '#7d5a3c'; // horse
    ctx.beginPath(); ctx.ellipse(x - 2 * s, y + 6 * s, 17 * s, 8.6 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.2 * s; ctx.stroke();
    ctx.strokeStyle = '#7d5a3c'; ctx.lineWidth = 3.6 * s; // legs mid-gallop
    for (const [dx, dy] of [[-14, 16], [-8, 17], [8, 17], [14, 15]]) {
      ctx.beginPath(); ctx.moveTo(x + dx * 0.7 * s, y + 11 * s); ctx.lineTo(x + dx * s, y + dy * s); ctx.stroke();
    }
    ctx.fillStyle = '#8a6845'; // neck + head
    ctx.beginPath();
    ctx.moveTo(x + 10 * s, y + 2 * s); ctx.lineTo(x + 20 * s, y - 12 * s);
    ctx.lineTo(x + 27 * s, y - 9 * s); ctx.lineTo(x + 22 * s, y - 2 * s); ctx.lineTo(x + 15 * s, y + 6 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4a3524'; // mane + tail
    ctx.beginPath();
    ctx.moveTo(x + 12 * s, y - 2 * s); ctx.quadraticCurveTo(x + 16 * s, y - 14 * s, x + 21 * s, y - 13 * s);
    ctx.quadraticCurveTo(x + 15 * s, y - 6 * s, x + 14 * s, y + 3 * s); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 18 * s, y + 1 * s); ctx.quadraticCurveTo(x - 27 * s, y + 6 * s, x - 25 * s, y + 15 * s);
    ctx.quadraticCurveTo(x - 20 * s, y + 9 * s, x - 16 * s, y + 6 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.main; // caparison
    ctx.beginPath();
    ctx.moveTo(x - 10 * s, y - 1 * s); ctx.lineTo(x + 7 * s, y - 1 * s);
    ctx.lineTo(x + 5 * s, y + 11 * s); ctx.lineTo(x - 8 * s, y + 11 * s); ctx.closePath(); ctx.fill();
    body(ctx, x - 2 * s, y - 11 * s, s * 0.86, pal, false); // rider
    head(ctx, x - 2 * s, y - 23 * s, s * 0.86);
    ctx.fillStyle = '#c9d4e2';
    ctx.beginPath(); ctx.arc(x - 2 * s, y - 24 * s, 6.2 * s, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#a97c50'; ctx.lineWidth = 2.8 * s; // couched lance
    ctx.beginPath(); ctx.moveTo(x - 8 * s, y - 6 * s); ctx.lineTo(x + 30 * s, y - 16 * s); ctx.stroke();
    ctx.fillStyle = pal.banner; // pennant
    ctx.beginPath();
    ctx.moveTo(x + 18 * s, y - 13.4 * s); ctx.lineTo(x + 10 * s, y - 9 * s); ctx.lineTo(x + 19 * s, y - 10.6 * s);
    ctx.closePath(); ctx.fill();
  },
};

export function drawUnit(ctx, unit, cx, cy, scale, t, opts = {}) {
  const pal = palette(unit);
  const bob = Math.sin(t * 2.4 + unit.bobSeed) * 1.6;
  const shakeX = unit.shake > 0 ? (Math.sin(t * 70) * unit.shake * 0.5) : 0;
  shadow(ctx, cx, cy + 20 * scale, (unit.cls === 'gryphon' || unit.cls === 'lancer' ? 22 : 15) * scale);
  ctx.save();
  ctx.translate(cx + shakeX, cy + bob * scale);
  if (unit.side === 'enemy') ctx.scale(-1, 1);
  if (opts.spent) ctx.globalAlpha = 0.55;
  DRAW[unit.cls](ctx, 0, 0, scale, pal, t + unit.bobSeed);
  ctx.restore();
  if (unit.flash > 0) {
    ctx.fillStyle = `rgba(255,80,60,${unit.flash * 0.45})`;
    ctx.beginPath(); ctx.arc(cx, cy, 24 * scale, 0, Math.PI * 2); ctx.fill();
  }
  if (unit.stunned) {
    ctx.fillStyle = '#ffe066';
    ctx.font = `bold ${15 * scale}px Georgia, serif`;
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = t * 3 + i * 2.1;
      ctx.fillText('✦', cx + Math.cos(a) * 16 * scale, cy - 30 * scale + Math.sin(a) * 4 * scale);
    }
  }
}

export function drawBannerFlag(ctx, x, y, s, color) {
  banner(ctx, x, y, s, { banner: color }, false);
}
