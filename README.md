# Ashen Tide Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/febry10/ashen-tide-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/febry10/ashen-tide-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game in the browser, entered in [make.fun's best turn-based tactics game bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600). Command four heroes — Breaker,
Saltshot, Embercaller and Tidewarden — across three missions to slay the
Tide Tyrant and end the ashen tide.

- Grid tactics: move range, attack range, turn order, and an enemy force
  that takes its own turn.
- Terrain that changes the plan: high rock (+1 damage, +10% hit), bramble
  cover (−20% to be hit), shallow water and mud (slow, −5% to be hit).
- Four unique abilities: Quake Slam, Twin Volley, Ember Burst, Mending Tide.
- Damage preview before every shot, with the reason a shot misses in the
  battle log.

## Play

Serve `game/` with any static server, or run `node serve.ts` and open
http://localhost:8080. Mouse + keyboard: click a hero, click a blue tile
to move, click a red-ringed enemy to attack. `Q` ability, `Tab` next hero,
`Space` end turn, `R` restart after defeat, `M` mute.

## Build

Vanilla JS + canvas, no libraries, no network requests, no build step.
Source is split by job: `game/src/main.js` (orchestration), `units.js`
(classes), `map.js` (missions and terrain), `combat.js` (movement, hit
chance, damage preview, abilities), `ai.js` (enemy turns), `render.js`
(canvas drawing), `audio.js` (WebAudio bleeps), `input.js` (mouse and
keyboard), `shots.js` (debug hooks for screenshots).

## License

MIT — see LICENSE.
