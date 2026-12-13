// Input: mouse, touch and keyboard all funnel into the same action handlers
// in main.js, so every control path plays by identical rules.

import { BOARD_X, BOARD_Y, COLS, ROWS, TILE } from './data.js';

export function tileFromPoint(x, y) {
  const tx = Math.floor((x - BOARD_X) / TILE);
  const ty = Math.floor((y - BOARD_Y) / TILE);
  if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return null;
  return { x: tx, y: ty };
}

export function buttonAt(g, x, y) {
  return (g.buttons || []).find((b) => b.enabled
    && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;
}

function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const src = event.touches && event.touches[0] ? event.touches[0] : event;
  return {
    x: ((src.clientX - rect.left) / rect.width) * canvas.width,
    y: ((src.clientY - rect.top) / rect.height) * canvas.height,
  };
}

export function bindInput(canvas, getGame, actions) {
  canvas.addEventListener('mousemove', (e) => {
    const p = canvasPoint(canvas, e);
    actions.hover(p.x, p.y);
  });
  canvas.addEventListener('click', (e) => {
    const p = canvasPoint(canvas, e);
    actions.click(p.x, p.y);
  });
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    actions.cancel();
  });
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const p = canvasPoint(canvas, e);
    actions.hover(p.x, p.y);
    actions.click(p.x, p.y);
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    const g = getGame();
    const k = e.key.toLowerCase();
    const dirs = {
      arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
      arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
    };
    if (dirs[k]) {
      e.preventDefault();
      actions.moveCursor(dirs[k][0], dirs[k][1]);
    } else if (k === 'enter' || k === ' ') {
      e.preventDefault();
      actions.confirmCursor();
    } else if (k === 'tab') {
      e.preventDefault();
      actions.cycleUnit();
    } else if (k === 'e') actions.endTurn();
    else if (k === 'h') actions.toggleHelp();
    else if (k === 'p' || k === 'escape') actions.togglePause();
    else if (k === 'm') actions.toggleMute();
    else if (k === 'q') actions.armSkill();
    else if (k === 'x') actions.waitUnit();
    else if (g.mode === 'title' && (k === '1' || k === '2' || k === '3')) {
      actions.pickMission(Number(k) - 1);
    }
  });
}
