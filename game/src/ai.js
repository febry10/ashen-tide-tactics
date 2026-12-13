// ai.js — enemy turn: each living enemy moves toward the nearest hero and
// attacks when in range. Dredgers hold high ground; Spitters keep their distance.

import { moveRange, attackTargets, resolveAttack, unitAt, manhattan } from './combat.js';
import { terrainAt } from './map.js';

/** Pick the nearest living hero (lowest HP breaks ties). */
export function nearestHero(state, enemy) {
  const heroes = state.units.filter((u) => u.alive && u.side === 'player');
  if (!heroes.length) return null;
  heroes.sort(
    (a, b) => manhattan(enemy.x, enemy.y, a.x, a.y) - manhattan(enemy.x, enemy.y, b.x, b.y)
      || a.hp - b.hp,
  );
  return heroes[0];
}

/** Choose the reachable tile that gets closest to the target (prefer high ground). */
export function bestApproachTile(state, enemy, target) {
  const reachable = moveRange(state, enemy);
  let best = null, bestScore = Infinity;
  for (const key of reachable.keys()) {
    const [x, y] = key.split(',').map(Number);
    const d = manhattan(x, y, target.x, target.y);
    const highBonus = terrainAt(state.terrain, x, y) === 'high' ? -0.5 : 0;
    const score = d + highBonus;
    if (score < bestScore) { bestScore = score; best = { x, y }; }
  }
  return best;
}

/** Run one enemy's turn. Returns the log lines it produced. */
export function enemyAct(state, enemy, log) {
  if (!enemy.alive) return;
  const target = nearestHero(state, enemy);
  if (!target) return;
  // Spitters prefer to stay at range 2-3 instead of closing to melee.
  const dist = manhattan(enemy.x, enemy.y, target.x, target.y);
  const inRange = attackTargets(state, enemy).length > 0;
  if (!inRange) {
    const tile = bestApproachTile(state, enemy, target);
    if (tile) {
      enemy.x = tile.x; enemy.y = tile.y;
      log.push(`${enemy.name} advances to (${tile.x},${tile.y}).`);
    }
  }
  const victims = attackTargets(state, enemy);
  if (victims.length) {
    victims.sort((a, b) => a.hp - b.hp);
    const victim = victims[0];
    const res = resolveAttack(state, enemy, victim);
    if (res.hit) {
      log.push(`${enemy.name} hits ${victim.name} for ${res.dmg} damage (${victim.hp}/${victim.maxHp} HP left).`);
      if (!victim.alive) log.push(`${victim.name} has fallen!`);
    } else {
      log.push(`${enemy.name} attacks ${victim.name}: ${res.reason}`);
    }
  }
}

/** Run the whole enemy phase, one enemy at a time in initiative order. */
export function runEnemyPhase(state, log) {
  const enemies = state.units
    .filter((u) => u.alive && u.side === 'enemy')
    .sort((a, b) => b.init - a.init);
  for (const e of enemies) enemyAct(state, e, log);
}
