# best-turn-based-tactics-game-20261213-1600

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/aldi235/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/aldi235/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Cinder Banner Tactics** — a complete turn-based tactics game in the browser.
Six heroes (knight, archer, ember mage, cleric, gryphon rider, lancer) fight
the Ashen Company across three maps where terrain is a weapon: forest cover,
hill bonuses, a river only the gryphon crosses, walls that block arrows, and
a healing fort. Every attack shows a forecast first — hit %, damage, crit,
and the counterattack waiting for you.

## How it plays

- Click a blue hero: **blue tiles** are its move range (Dijkstra over terrain
  costs), **red tiles** its attack range. Move, then act — or strike at once.
- Six classes, six skills on cooldown: Shield Bash (stun), Piercing Volley
  (ignores cover), Cinderfall (plus-shaped meteor AoE), Mend (heal 12),
  Sky Dive (no counter), Banner Charge (+damage per tile moved).
- Terrain decides fights: forest −20% to be hit/+1 DEF, hill +15% hit/+1 DMG,
  river blocks foot units, walls block line of sight, the fort heals 3/turn.
- The enemy AI scores every reachable tile with the same forecast you see:
  it takes kills, focuses the wounded, heals its own, drops Cinderfall on
  clusters, and keeps its archers out of your reach.
- Three missions (river crossing, walled pass, fort siege), turn-order strip
  by speed, battle log, floating damage, projectiles, screen shake, and a
  WebAudio synth soundtrack with mute (M). Mouse, touch and keyboard
  (arrows/WASD + Enter, Tab cycles heroes, E ends turn, H help, P pause).

## Layout

`game/` is the playable static game, split one job per file:
`src/data.js` (classes + terrain), `src/maps.js` (missions),
`src/engine.js` (movement, sight, forecast, combat), `src/ai.js`,
`src/sprites.js` (hand-drawn canvas units), `src/render.js` (board, HUD,
forecast, legend), `src/input.js`, `src/audio.js`, `src/main.js`
(loop, screenshot scenes, `?autotest=1` self-check).

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Hand in / rebuild the dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
