// combat.js — movement, range, hit chance, damage preview and attack resolution.
// Positioning matters: high ground adds damage and accuracy, cover and water
// protect the defender, and every shot shows its odds before it is taken.

import { GRID_W, GRID_H, terrainAt, terrainCost } from './map.js';

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

export function unitAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function inBounds(x, y) {
  return x >= 0 && y >= 0 && x < GRID_W && y < GRID_H;
}

/** All tiles a unit can reach this turn (BFS over terrain move costs). */
export function moveRange(state, unit) {
  const costs = new Map();
  const key = (x, y) => `${x},${y}`;
  costs.set(key(unit.x, unit.y), 0);
  const queue = [[unit.x, unit.y]];
  while (queue.length) {
    const [x, y] = queue.shift();
    const spent = costs.get(key(x, y));
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      if (unitAt(state.units, nx, ny)) continue;
      const nc = spent + terrainCost(terrainAt(state.terrain, nx, ny));
      if (nc > unit.move) continue;
      if (!costs.has(key(nx, ny)) || nc < costs.get(key(nx, ny))) {
        costs.set(key(nx, ny), nc);
        queue.push([nx, ny]);
      }
    }
  }
  costs.delete(key(unit.x, unit.y));
  return costs; // Map "x,y" -> move cost
}

/** Enemy tiles inside a unit's attack range. */
export function attackTargets(state, unit) {
  return state.units.filter(
    (u) => u.alive && u.side !== unit.side && manhattan(unit.x, unit.y, u.x, u.y) <= unit.range,
  );
}

/** Hit chance and damage for attacker -> defender, with every modifier named. */
export function damagePreview(state, attacker, defender) {
  const mods = [];
  let hit = 85;
  const atkTerrain = terrainAt(state.terrain, attacker.x, attacker.y);
  const defTerrain = terrainAt(state.terrain, defender.x, defender.y);
  if (atkTerrain === 'high') { hit += 10; mods.push('high ground +10%'); }
  if (defTerrain === 'cover') { hit -= 20; mods.push('bramble cover −20%'); }
  if (defTerrain === 'water') { hit -= 5; mods.push('shallow water −5%'); }
  if (defTerrain === 'mud') { hit -= 5; mods.push('mud −5%'); }
  hit = Math.max(40, Math.min(98, hit));
  let dmg = attacker.atk + (atkTerrain === 'high' ? 1 : 0) - defender.def;
  if (defTerrain === 'cover') dmg -= 0; // cover works through hit chance, not flat damage
  dmg = Math.max(1, dmg);
  return { hit, dmg, mods };
}

/** Resolve one attack. Returns {hit, dmg, reason} — reason explains a miss. */
export function resolveAttack(state, attacker, defender) {
  const preview = damagePreview(state, attacker, defender);
  const roll = Math.random() * 100;
  if (roll >= preview.hit) {
    const why = preview.mods.length
      ? `MISS — ${preview.mods.join(', ')} (needed ${preview.hit}%, rolled ${Math.round(roll)}%)`
      : `MISS — rolled ${Math.round(roll)}% against ${preview.hit}%`;
    return { hit: false, dmg: 0, reason: why };
  }
  defender.hp -= preview.dmg;
  if (defender.hp <= 0) { defender.hp = 0; defender.alive = false; }
  return { hit: true, dmg: preview.dmg, reason: null };
}

/** Ability targeting: returns {kind, tiles} — tiles the ability can hit. */
export function abilityTargets(state, unit) {
  if (!unit.ability || unit.ability.left <= 0) return { kind: 'none', tiles: [] };
  const key = unit.ability.key;
  if (key === 'slam') {
    const tiles = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const t = unitAt(state.units, unit.x + dx, unit.y + dy);
      if (t && t.side === 'enemy') tiles.push(t);
    }
    return { kind: 'adjacent-enemies', tiles };
  }
  if (key === 'twins') {
    return { kind: 'single-enemy', tiles: attackTargets(state, unit) };
  }
  if (key === 'burst') {
    const tiles = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const nx = unit.x + dx, ny = unit.y + dy;
        if (inBounds(nx, ny)) tiles.push({ x: nx, y: ny });
      }
    }
    return { kind: 'area-3x3', tiles };
  }
  if (key === 'mend') {
    const allies = state.units.filter(
      (u) => u.alive && u.side === 'player' && u !== unit && u.hp < u.maxHp
        && manhattan(unit.x, unit.y, u.x, u.y) <= 3,
    );
    return { kind: 'ally', tiles: allies };
  }
  return { kind: 'none', tiles: [] };
}

/** Apply an ability. Returns a log line describing what happened. */
export function useAbility(state, unit, target) {
  const a = unit.ability;
  if (!a || a.left <= 0) return null;
  a.left -= 1;
  unit.acted = true;
  if (a.key === 'slam') {
    const hit = abilityTargets(state, unit).tiles;
    hit.forEach((e) => {
      e.hp -= 6;
      if (e.hp <= 0) { e.hp = 0; e.alive = false; }
    });
    return `${unit.name} Quake Slams ${hit.length} enem${hit.length === 1 ? 'y' : 'ies'} for 6 damage each.`;
  }
  if (a.key === 'twins') {
    let total = 0;
    for (let i = 0; i < 2 && target.alive; i++) {
      target.hp -= 5; total += 5;
      if (target.hp <= 0) { target.hp = 0; target.alive = false; }
    }
    return `${unit.name} Twin Volleys ${target.name} for ${total} damage.`;
  }
  if (a.key === 'burst') {
    const victims = state.units.filter(
      (u) => u.alive && Math.abs(u.x - target.x) <= 1 && Math.abs(u.y - target.y) <= 1,
    );
    victims.forEach((u) => {
      u.hp -= 7;
      if (u.hp <= 0) { u.hp = 0; u.alive = false; }
    });
    const names = victims.map((u) => u.name).join(', ') || 'no one';
    return `${unit.name} Ember Bursts (${target.x},${target.y}) — ${names} take 7 damage.`;
  }
  if (a.key === 'mend') {
    target.hp = Math.min(target.maxHp, target.hp + 10);
    return `${unit.name} Mending Tide heals ${target.name} to ${target.hp}/${target.maxHp} HP.`;
  }
  return null;
}
