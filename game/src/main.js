// main.js — game orchestration for Ashen Tide Tactics: state, phases, selection,
// move/attack/ability handling, mission flow and the render loop.

import { drawGame } from './render.js';
import { buildMission, missionCount } from './map.js';
import { buildPlayerSquad, buildEnemyForce, resetUnitIds } from './units.js';
import {
  moveRange, attackTargets, damagePreview, resolveAttack,
  abilityTargets, useAbility, unitAt,
} from './combat.js';
import { enemyAct } from './ai.js';
import { sfx, toggleMute } from './audio.js';
import { bindInput } from './input.js';
import { exposeDebug } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = 1280;
canvas.height = 720;

export const state = {
  missionIndex: 0,
  mission: null,
  terrain: null,
  units: [],
  turn: 1,
  phase: 'player', // player | enemy | victory | defeat | campaign-victory
  selected: null,
  hover: null,
  hoverEnemy: null,
  moveTiles: null,
  attackTiles: null,
  abilityTiles: null,
  abilityMode: false,
  preview: null,
  log: [],
};

function log(line) {
  state.log.push(line);
  const status = document.getElementById('status');
  if (status) status.textContent = line;
}

export function loadMission(index) {
  resetUnitIds();
  const mission = buildMission(index);
  state.missionIndex = index;
  state.mission = mission;
  state.terrain = mission.terrain;
  state.units = [
    ...buildPlayerSquad(mission.playerSpawns),
    ...buildEnemyForce(mission.enemies),
  ];
  state.turn = 1;
  state.phase = 'player';
  state.selected = null;
  state.hover = null;
  state.hoverEnemy = null;
  state.moveTiles = null;
  state.attackTiles = null;
  state.abilityTiles = null;
  state.abilityMode = false;
  state.preview = null;
  state.log = [];
  log(`${mission.name} — ${mission.objective}`);
  log('Your turn: click a hero, blue tiles are moves, red tiles are targets.');
}

function refreshSelection() {
  const u = state.selected;
  if (!u || !u.alive) {
    state.moveTiles = null;
    state.attackTiles = null;
    state.abilityTiles = null;
    return;
  }
  state.moveTiles = u.moved ? new Map() : moveRange(state, u);
  state.attackTiles = u.acted ? [] : attackTargets(state, u);
  if (state.abilityMode) {
    const at = abilityTargets(state, u);
    state.abilityTiles = at.tiles;
  } else {
    state.abilityTiles = null;
  }
}

function selectUnit(u) {
  state.selected = u;
  state.abilityMode = false;
  refreshSelection();
  sfx.select();
}

function checkEnd() {
  const heroesAlive = state.units.some((u) => u.alive && u.side === 'player');
  const enemiesAlive = state.units.some((u) => u.alive && u.side === 'enemy');
  if (!heroesAlive) {
    state.phase = 'defeat';
    state.selected = null;
    log('The squad has fallen.');
    sfx.defeat();
    return true;
  }
  if (!enemiesAlive) {
    if (state.missionIndex + 1 >= missionCount()) {
      state.phase = 'campaign-victory';
      log('The Tide Tyrant is slain — the campaign is won!');
    } else {
      state.phase = 'victory';
      log(`Mission clear in ${state.turn} turn${state.turn === 1 ? '' : 's'}! Press Enter for the next mission.`);
    }
    state.selected = null;
    sfx.victory();
    return true;
  }
  return false;
}

function doAttack(attacker, defender) {
  const res = resolveAttack(state, attacker, defender);
  attacker.acted = true;
  if (res.hit) {
    log(`${attacker.name} hits ${defender.name} for ${res.dmg} damage (${defender.hp}/${defender.maxHp} HP left).`);
    sfx.hit();
    if (!defender.alive) {
      log(`${defender.name} is destroyed!`);
      sfx.death();
    }
  } else {
    log(`${attacker.name} attacks ${defender.name}: ${res.reason}`);
    sfx.miss();
  }
  state.preview = null;
  refreshSelection();
  checkEnd();
}

function doMove(unit, x, y) {
  unit.x = x;
  unit.y = y;
  unit.moved = true;
  log(`${unit.name} moves to (${x},${y}).`);
  sfx.move();
  refreshSelection();
}

function onTileClick(x, y) {
  if (state.phase !== 'player') return;
  const clicked = unitAt(state.units, x, y);
  const sel = state.selected;

  // Ability targeting first.
  if (sel && state.abilityMode) {
    const at = abilityTargets(state, sel);
    const key = sel.ability.key;
    if (key === 'burst') {
      const inArea = at.tiles.some((t) => t.x === x && t.y === y);
      if (inArea) {
        const line = useAbility(state, sel, { x, y });
        log(line);
        sfx.ability();
        state.abilityMode = false;
        state.selected = null;
        refreshSelection();
        checkEnd();
      }
      return;
    }
    if (clicked && at.tiles.includes(clicked)) {
      const line = useAbility(state, sel, clicked);
      log(line);
      sfx.ability();
      state.abilityMode = false;
      state.selected = null;
      refreshSelection();
      checkEnd();
    }
    return;
  }

  if (!sel) {
    if (clicked && clicked.side === 'player') selectUnit(clicked);
    return;
  }
  // Attack an enemy in range.
  if (clicked && clicked.side === 'enemy' && !sel.acted
    && state.attackTiles && state.attackTiles.includes(clicked)) {
    doAttack(sel, clicked);
    return;
  }
  // Move to a reachable tile.
  if (!clicked && state.moveTiles && state.moveTiles.has(`${x},${y}`) && !sel.moved) {
    doMove(sel, x, y);
    return;
  }
  // Otherwise (re)select.
  if (clicked && clicked.side === 'player') selectUnit(clicked);
  else state.selected = null;
  refreshSelection();
}

function onHover(tile) {
  state.hover = tile;
  state.hoverEnemy = null;
  state.preview = null;
  if (!tile) return;
  const u = unitAt(state.units, tile.x, tile.y);
  if (u && u.side === 'enemy') {
    state.hoverEnemy = u;
    if (state.selected && state.selected.side === 'player' && !state.selected.acted
      && state.attackTiles && state.attackTiles.includes(u)) {
      const p = damagePreview(state, state.selected, u);
      state.preview = { target: u, hit: p.hit, dmg: p.dmg, mods: p.mods };
    }
  }
}

function endTurn() {
  if (state.phase === 'victory') {
    loadMission(state.missionIndex + 1);
    return;
  }
  if (state.phase === 'campaign-victory' || state.phase === 'defeat') return;
  if (state.phase !== 'player') return;
  state.phase = 'enemy';
  state.selected = null;
  state.abilityMode = false;
  state.moveTiles = null;
  state.attackTiles = null;
  state.abilityTiles = null;
  state.preview = null;
  log(`— Turn ${state.turn} ends. The enemy stirs… —`);
  // Resolve the enemy phase one enemy at a time so the turn reads cleanly.
  const enemies = state.units.filter((u) => u.alive && u.side === 'enemy');
  let i = 0;
  const step = () => {
    if (i < enemies.length) {
      const lines = [];
      enemyAct(state, enemies[i++], lines);
      lines.forEach((l) => log(l));
      if (checkEnd()) return;
      setTimeout(step, 420);
    } else {
      state.turn += 1;
      state.phase = 'player';
      for (const u of state.units) {
        if (u.side === 'player') { u.moved = false; u.acted = false; }
      }
      log(`— Turn ${state.turn}: your move. —`);
    }
  };
  setTimeout(step, 420);
}

function nextUnit() {
  if (state.phase !== 'player') return;
  const ready = state.units.filter((u) => u.alive && u.side === 'player' && (!u.moved || !u.acted));
  if (!ready.length) return;
  const idx = state.selected ? ready.indexOf(state.selected) : -1;
  selectUnit(ready[(idx + 1) % ready.length]);
}

function useAbilityKey() {
  const sel = state.selected;
  if (!sel || state.phase !== 'player') return;
  if (!sel.ability || sel.ability.left <= 0) {
    log(`${sel.name} has no ability ready.`);
    return;
  }
  if (sel.acted) {
    log(`${sel.name} already acted this turn.`);
    return;
  }
  state.abilityMode = !state.abilityMode;
  refreshSelection();
  if (state.abilityMode) log(`${sel.name} readies ${sel.ability.name} — pick a target.`);
}

bindInput(canvas, {
  onTileClick,
  onHover,
  onEndTurn: endTurn,
  onNextUnit: nextUnit,
  onDeselect: () => { state.selected = null; state.abilityMode = false; refreshSelection(); },
  onAbility: useAbilityKey,
  onToggleMute: () => { const m = toggleMute(); log(m ? 'Sound off.' : 'Sound on.'); },
  onRestart: () => { if (state.phase === 'defeat' || state.phase === 'campaign-victory') loadMission(state.missionIndex); },
});

function frame() {
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}

// Mission / shot selection from the URL: ?mission=1 starts mission 2,
// ?shot=cover|abilities|victory|terrain stages a real game state for screenshots.
const params = new URLSearchParams(window.location.search);
const missionParam = Number(params.get('mission'));
loadMission(Number.isInteger(missionParam) && missionParam >= 0 && missionParam < missionCount() ? missionParam : 0);

exposeDebug(state, { loadMission, selectUnit, onTileClick, endTurn, checkEnd, refreshSelection });
frame();
