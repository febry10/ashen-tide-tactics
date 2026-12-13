// map.js — the three missions of Ashen Tide Tactics: terrain grids and spawns.
// Terrain: plain | water (costs 2 move, -5% to be hit) | high (attacking from it:
// +1 damage, +10% hit) | cover (defender here: +2 defence, -20% to be hit).
// Each mission is one map that ends: clear every enemy to advance.

export const GRID_W = 12;
export const GRID_H = 9;

// Terrain legend for the string maps below:
//  . plain   ~ shallow water   ^ high rock   # bramble cover   , mud (costs 2)
const MISSION_MAPS = [
  {
    name: 'Mission 1 — The Drowned Causeway',
    objective: 'Defeat all 4 Drowned Husks to open the causeway.',
    rows: [
      '............',
      '.^^.........',
      '.^^..~~.....',
      '....~~..#...',
      '....~~..#...',
      '............',
      '..#....~~...',
      '......~~..^^',
      '............',
    ],
    playerSpawns: [[1, 7], [2, 7], [1, 8], [2, 8]],
    enemies: [['husk', 9, 1], ['husk', 10, 2], ['husk', 8, 3], ['husk', 10, 5]],
  },
  {
    name: 'Mission 2 — Ember Hollow',
    objective: 'Clear the hollow: 2 Husks, 2 Dredgers and a Spitter.',
    rows: [
      '...##.......',
      '..##..^^....',
      '......^^.~~.',
      '.~~......~~.',
      '.~~..,,.....',
      '......,,..#.',
      '....#....#..',
      '..^^........',
      '............',
    ],
    playerSpawns: [[1, 7], [2, 8], [1, 8], [3, 8]],
    enemies: [
      ['husk', 9, 1], ['husk', 10, 3], ['dredger', 8, 2],
      ['dredger', 6, 4], ['spitter', 10, 1],
    ],
  },
  {
    name: 'Mission 3 — The Tide Tyrant’s Maw',
    objective: 'Slay the Tide Tyrant and its guard to end the tide.',
    rows: [
      '.....##.....',
      '....#^^#....',
      '...~~^^~~...',
      '..~~....~~..',
      '..,,....,,..',
      '..~~....~~..',
      '....#..#....',
      '.....^^.....',
      '............',
    ],
    playerSpawns: [[5, 7], [6, 7], [5, 8], [6, 8]],
    enemies: [
      ['tyrant', 5, 2], ['dredger', 4, 3], ['dredger', 6, 3],
      ['spitter', 3, 1], ['spitter', 7, 1],
    ],
  },
];

const CHAR_TO_TERRAIN = { '.': 'plain', '~': 'water', '^': 'high', '#': 'cover', ',': 'mud' };

export function terrainAt(terrain, x, y) {
  if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return null;
  return terrain[y][x];
}

export function terrainCost(t) {
  if (t === 'water' || t === 'mud') return 2;
  return 1;
}

export function buildMission(index) {
  const m = MISSION_MAPS[index];
  const terrain = m.rows.map((row) => [...row].map((ch) => CHAR_TO_TERRAIN[ch] || 'plain'));
  return {
    index, name: m.name, objective: m.objective,
    terrain, playerSpawns: m.playerSpawns, enemies: m.enemies,
    totalEnemies: m.enemies.length,
  };
}

export function missionCount() { return MISSION_MAPS.length; }
