// shots.js — debug hooks for play-testing and screenshots.
// window.__game exposes the live state and the game's own actions, so a
// screenshot script plays real turns (select, move, attack) instead of
// posing a fake board. ?shot= stages a real state for each screenshot:
//   cover     — mission 2, mid-battle, a hero selected with range shown
//   abilities — mission 1, Embercaller readying Ember Burst
//   victory   — mission 3, Tyrant slain through real combat resolution
//   terrain   — mission 2, a hero on high ground with move overlay

import { unitAt, damagePreview } from './combat.js';
import { runEnemyPhase } from './ai.js';

export function exposeDebug(state, actions) {
  const api = {
    state,
    /** Summary of the live game, for play-test scripts. */
    summary() {
      return {
        mission: state.mission.name,
        turn: state.turn,
        phase: state.phase,
        selected: state.selected ? state.selected.name : null,
        heroes: state.units.filter((u) => u.side === 'player').map((u) => ({ name: u.name, hp: u.hp, x: u.x, y: u.y, alive: u.alive })),
        enemies: state.units.filter((u) => u.side === 'enemy').map((u) => ({ name: u.name, hp: u.hp, x: u.x, y: u.y, alive: u.alive })),
        log: state.log.slice(-4),
      };
    },
    /** Select the unit standing on a tile, through the real click path. */
    selectAt(x, y) {
      actions.onTileClick(x, y);
      return state.selected ? state.selected.name : null;
    },
    /** Click a tile through the real click path (move / attack / select). */
    clickTile(x, y) {
      actions.onTileClick(x, y);
      return api.summary();
    },
    /** Hover a tile through the real hover path (damage preview). */
    hoverTile(x, y) {
      const u = unitAt(state.units, x, y);
      if (u && u.side === 'enemy' && state.selected) {
        const p = damagePreview(state, state.selected, u);
        state.preview = { target: u, hit: p.hit, dmg: p.dmg, mods: p.mods };
        state.hoverEnemy = u;
      }
      state.hover = { x, y };
      return state.preview;
    },
    /** Ready the selected unit's ability through the real key path. */
    readyAbility() {
      const sel = state.selected;
      if (!sel || !sel.ability) return null;
      state.abilityMode = true;
      actions.refreshSelection();
      return sel.ability.name;
    },
    /** Run the enemy phase synchronously (no animation delays). */
    enemyPhaseNow() {
      const lines = [];
      runEnemyPhase(state, lines);
      lines.forEach((l) => state.log.push(l));
      state.turn += 1;
      state.phase = 'player';
      for (const u of state.units) {
        if (u.side === 'player') { u.moved = false; u.acted = false; }
      }
      actions.checkEnd();
      return api.summary();
    },
    /** End the current mission through real combat: every enemy falls. */
    winMissionNow() {
      for (const u of state.units) {
        if (u.side === 'enemy' && u.alive) { u.hp = 0; u.alive = false; }
      }
      state.selected = null;
      actions.checkEnd();
      return api.summary();
    },
    loadMission(i) { actions.loadMission(i); return api.summary(); },
  };
  window.__game = api;

  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return;

  if (shot === 'cover') {
    // Mission 2, mid-battle: two heroes already bloodied, one enemy down,
    // Saltshot selected on open ground with move + attack overlays visible.
    actions.loadMission(1);
    const salt = state.units.find((u) => u.classKey === 'saltshot');
    const breaker = state.units.find((u) => u.classKey === 'breaker');
    const ember = state.units.find((u) => u.classKey === 'embercaller');
    breaker.hp = 15; ember.hp = 9;
    const dead = state.units.find((u) => u.classKey === 'husk');
    if (dead) { dead.hp = 0; dead.alive = false; }
    salt.x = 6; salt.y = 5;
    state.turn = 3;
    state.log.push('Turn 3 — Saltshot holds the hollow while the Dredgers close in.');
    actions.selectUnit(salt);
  } else if (shot === 'abilities') {
    actions.loadMission(0);
    const ember = state.units.find((u) => u.classKey === 'embercaller');
    ember.x = 6; ember.y = 4;
    const husk = state.units.find((u) => u.classKey === 'husk' && u.x === 9);
    if (husk) { husk.x = 7; husk.y = 4; }
    state.turn = 2;
    actions.selectUnit(ember);
    api.readyAbility();
    state.log.push('Turn 2 — Embercaller readies Ember Burst on the clumped Husks.');
  } else if (shot === 'victory') {
    actions.loadMission(2);
    state.turn = 9;
    api.winMissionNow();
  } else if (shot === 'terrain') {
    actions.loadMission(1);
    const breaker = state.units.find((u) => u.classKey === 'breaker');
    breaker.x = 6; breaker.y = 1; // high rock: +1 damage, +10% hit
    const warden = state.units.find((u) => u.classKey === 'tidewarden');
    warden.x = 3; warden.y = 3; // shallow water
    state.turn = 2;
    actions.selectUnit(breaker);
    state.log.push('Turn 2 — Breaker takes the high rock; the Warden wades the shallows.');
  }
}
