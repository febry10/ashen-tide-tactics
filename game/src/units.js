// units.js — every unit class in Ashen Tide Tactics: stats, abilities, squads.
// Original classes and names; nothing is borrowed from a commercial tactics game.

export const PLAYER_CLASSES = {
  breaker: {
    key: 'breaker', name: 'Breaker', title: 'Tide Breaker',
    color: '#e8b23a', dark: '#8a6414', glyph: 'shield',
    hp: 26, move: 4, range: 1, atk: 8, def: 2, init: 6,
    ability: {
      key: 'slam', name: 'Quake Slam', desc: 'Smash all adjacent enemies for 6 damage. Once per mission.',
      uses: 1,
    },
    blurb: 'Front-line anchor. Holds the high ground and soaks hits.',
  },
  saltshot: {
    key: 'saltshot', name: 'Saltshot', title: 'Saltshot Ranger',
    color: '#4fc3a1', dark: '#1d6b54', glyph: 'arrow',
    hp: 18, move: 5, range: 4, atk: 7, def: 0, init: 8,
    ability: {
      key: 'twins', name: 'Twin Volley', desc: 'Fire twice at one target in range, 5 damage each. Once per mission.',
      uses: 1,
    },
    blurb: 'Long reach. Punishes enemies that step into open ground.',
  },
  embercaller: {
    key: 'embercaller', name: 'Embercaller', title: 'Ember Caller',
    color: '#e86a4f', dark: '#8a2f1c', glyph: 'flame',
    hp: 16, move: 4, range: 3, atk: 9, def: 0, init: 7,
    ability: {
      key: 'burst', name: 'Ember Burst', desc: 'Blast a 3x3 area for 7 damage, friend or foe. Once per mission.',
      uses: 1,
    },
    blurb: 'Area damage. Best when enemies clump on the causeway.',
  },
  tidewarden: {
    key: 'tidewarden', name: 'Tidewarden', title: 'Tide Warden',
    color: '#7fa8e8', dark: '#2f4d8a', glyph: 'wave',
    hp: 20, move: 5, range: 3, atk: 5, def: 1, init: 5,
    ability: {
      key: 'mend', name: 'Mending Tide', desc: 'Heal an ally within 3 tiles for 10 HP. Once per mission.',
      uses: 1,
    },
    blurb: 'Keeps the squad standing. A weak shot, a strong save.',
  },
};

export const ENEMY_CLASSES = {
  husk: {
    key: 'husk', name: 'Drowned Husk', color: '#9aa5b1', dark: '#4a5560', glyph: 'husk',
    hp: 14, move: 4, range: 1, atk: 6, def: 0, init: 4,
    blurb: 'Shambles forward and swipes whatever it reaches.',
  },
  dredger: {
    key: 'dredger', name: 'Mud Dredger', color: '#b08954', dark: '#6b4a1e', glyph: 'dredger',
    hp: 22, move: 3, range: 1, atk: 8, def: 2, init: 3,
    blurb: 'Slow, armoured, and hard to shift off high ground.',
  },
  spitter: {
    key: 'spitter', name: 'Spore Spitter', color: '#a3c94f', dark: '#55701c', glyph: 'spitter',
    hp: 12, move: 4, range: 3, atk: 6, def: 0, init: 6,
    blurb: 'Keeps its distance and lobs globs over the water.',
  },
  tyrant: {
    key: 'tyrant', name: 'Tide Tyrant', color: '#c94f7a', dark: '#6e1f3e', glyph: 'tyrant',
    hp: 46, move: 4, range: 2, atk: 10, def: 2, init: 5,
    blurb: 'Boss of the Maw. Hits hard at two tiles and never retreats.',
  },
};

let nextId = 1;

export function makeUnit(classKey, side, x, y) {
  const defs = side === 'player' ? PLAYER_CLASSES : ENEMY_CLASSES;
  const d = defs[classKey];
  return {
    id: nextId++, classKey, side, name: d.name, title: d.title || d.name,
    color: d.color, dark: d.dark, glyph: d.glyph,
    x, y, hp: d.hp, maxHp: d.hp,
    move: d.move, range: d.range, atk: d.atk, def: d.def, init: d.init,
    ability: d.ability ? { ...d.ability, left: d.ability.uses } : null,
    alive: true, moved: false, acted: false, blurb: d.blurb,
  };
}

/** The four-hero squad, placed on the mission's player spawn tiles. */
export function buildPlayerSquad(spawns) {
  const order = ['breaker', 'saltshot', 'embercaller', 'tidewarden'];
  return order.map((key, i) => makeUnit(key, 'player', spawns[i][0], spawns[i][1]));
}

/** Enemy force for a mission, from [classKey, x, y] triples. */
export function buildEnemyForce(list) {
  return list.map(([key, x, y]) => makeUnit(key, 'enemy', x, y));
}

export function resetUnitIds() { nextId = 1; }
