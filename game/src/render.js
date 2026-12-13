// render.js — all canvas drawing for Ashen Tide Tactics: board, terrain,
// range overlays, unit silhouettes, side panel, turn order and end screens.
// The range overlay is translucent and never hides the board beneath it.

import { GRID_W, GRID_H, terrainAt } from './map.js';
import { manhattan } from './combat.js';

export const TILE = 64;
export const BOARD_X = 24;
export const BOARD_Y = 56;
export const PANEL_X = 812;
export const PANEL_W = 444;

const TERRAIN_STYLE = {
  plain: { fill: '#2a3324', glyph: null },
  water: { fill: '#1d3a4d', glyph: '≈' },
  high: { fill: '#4d4426', glyph: '▲' },
  cover: { fill: '#2f4028', glyph: '✳' },
  mud: { fill: '#3d2f1e', glyph: '≋' },
};

function tileXY(x, y) {
  return { px: BOARD_X + x * TILE, py: BOARD_Y + y * TILE };
}

export function tileAtPixel(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return null;
  return { x, y };
}

/** Draw one unit: a distinct silhouette per class, coloured by side. */
export function drawUnitShape(ctx, unit, px, py, r) {
  const cx = px + TILE / 2, cy = py + TILE / 2;
  ctx.save();
  ctx.fillStyle = unit.color;
  ctx.strokeStyle = unit.dark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  switch (unit.glyph) {
    case 'shield': // Breaker: broad shield
      ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.9, cy - r * 0.4);
      ctx.lineTo(cx + r * 0.7, cy + r * 0.8); ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r * 0.7, cy + r * 0.8); ctx.lineTo(cx - r * 0.9, cy - r * 0.4);
      ctx.closePath(); break;
    case 'arrow': // Saltshot: tall triangle
      ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.8, cy + r * 0.8);
      ctx.lineTo(cx, cy + r * 0.4); ctx.lineTo(cx - r * 0.8, cy + r * 0.8);
      ctx.closePath(); break;
    case 'flame': // Embercaller: diamond
      ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.85, cy);
      ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.85, cy);
      ctx.closePath(); break;
    case 'wave': // Tidewarden: circle with inner ring
      ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2); break;
    case 'husk': // Drowned Husk: jagged blob
      ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.5, cy - r * 0.5);
      ctx.lineTo(cx + r, cy); ctx.lineTo(cx + r * 0.5, cy + r * 0.6);
      ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.6, cy + r * 0.5);
      ctx.lineTo(cx - r, cy); ctx.lineTo(cx - r * 0.5, cy - r * 0.6);
      ctx.closePath(); break;
    case 'dredger': // Mud Dredger: heavy square
      ctx.rect(cx - r * 0.85, cy - r * 0.85, r * 1.7, r * 1.7); break;
    case 'spitter': // Spore Spitter: small circle with dots
      ctx.arc(cx, cy, r * 0.75, 0, Math.PI * 2); break;
    case 'tyrant': // Tide Tyrant: big crowned hexagon
      ctx.moveTo(cx, cy - r * 1.1); ctx.lineTo(cx + r * 0.9, cy - r * 0.5);
      ctx.lineTo(cx + r * 0.9, cy + r * 0.6); ctx.lineTo(cx, cy + r * 1.1);
      ctx.lineTo(cx - r * 0.9, cy + r * 0.6); ctx.lineTo(cx - r * 0.9, cy - r * 0.5);
      ctx.closePath(); break;
    default:
      ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();
  // Enemy units get a dark ring so sides read at a glance.
  if (unit.side === 'enemy') {
    ctx.strokeStyle = '#ff5a5a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Glyph letter / mark inside the shape.
  ctx.fillStyle = '#101410';
  ctx.font = `bold ${Math.round(r * 0.9)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const mark = { shield: 'B', arrow: 'S', flame: 'E', wave: 'W', husk: 'H', dredger: 'D', spitter: 'P', tyrant: 'T' }[unit.glyph] || '?';
  ctx.fillText(mark, cx, cy + 1);
  ctx.restore();
}

function drawTerrain(ctx, state) {
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const t = terrainAt(state.terrain, x, y);
      const { px, py } = tileXY(x, y);
      const style = TERRAIN_STYLE[t] || TERRAIN_STYLE.plain;
      ctx.fillStyle = style.fill;
      ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
      if (style.glyph) {
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.font = '20px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(style.glyph, px + TILE - 14, py + TILE - 14);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.10)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    }
  }
}

function drawOverlays(ctx, state) {
  // Move range: soft blue, attack range: soft red — translucent, board stays readable.
  if (state.moveTiles) {
    ctx.fillStyle = 'rgba(80,160,255,0.30)';
    for (const key of state.moveTiles.keys()) {
      const [x, y] = key.split(',').map(Number);
      const { px, py } = tileXY(x, y);
      ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
    }
  }
  if (state.attackTiles) {
    ctx.fillStyle = 'rgba(255,70,60,0.35)';
    for (const u of state.attackTiles) {
      const { px, py } = tileXY(u.x, u.y);
      ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = 'rgba(255,120,100,0.9)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8);
    }
  }
  if (state.abilityTiles) {
    ctx.fillStyle = 'rgba(255,200,60,0.35)';
    for (const t of state.abilityTiles) {
      const { px, py } = tileXY(t.x, t.y);
      ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
    }
  }
  if (state.hover) {
    const { px, py } = tileXY(state.hover.x, state.hover.y);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
  }
  if (state.selected) {
    const { px, py } = tileXY(state.selected.x, state.selected.y);
    ctx.strokeStyle = '#ffd94a';
    ctx.lineWidth = 3;
    ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
  }
}

function drawUnits(ctx, state) {
  for (const u of state.units) {
    if (!u.alive) continue;
    const { px, py } = tileXY(u.x, u.y);
    drawUnitShape(ctx, u, px, py, 20);
    // HP bar under the unit.
    const w = 44, bx = px + (TILE - w) / 2, by = py + TILE - 12;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(bx, by, w, 6);
    ctx.fillStyle = u.side === 'player' ? '#5ad97a' : '#ff5a5a';
    ctx.fillRect(bx, by, (w * u.hp) / u.maxHp, 6);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${u.hp}`, px + TILE / 2, by - 3);
    // Spent unit: dimmed dot.
    if (u.side === 'player' && u.moved && u.acted) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.arc(px + TILE / 2, py + TILE / 2, 24, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = '#141a12';
  ctx.fillRect(0, 0, 1280, 48);
  ctx.fillStyle = '#e8d9a0';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('ASHEN TIDE TACTICS', 24, 25);
  ctx.fillStyle = '#c9c2a8';
  ctx.font = '15px sans-serif';
  ctx.fillText(state.mission.name, 300, 25);
  ctx.textAlign = 'right';
  const phase = state.phase === 'player' ? 'YOUR TURN' : state.phase === 'enemy' ? 'ENEMY TURN…' : state.phase.toUpperCase();
  ctx.fillStyle = state.phase === 'player' ? '#5ad97a' : '#ffb14a';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(`Turn ${state.turn}  •  ${phase}`, 1256, 25);
  ctx.textAlign = 'left';
}

function drawPanel(ctx, state) {
  const x = PANEL_X, w = PANEL_W;
  ctx.fillStyle = '#1a2118';
  ctx.fillRect(x, BOARD_Y, w, 576);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.strokeRect(x + 0.5, BOARD_Y + 0.5, w - 1, 575);
  let y = BOARD_Y + 24;
  // Turn order.
  ctx.fillStyle = '#e8d9a0';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('TURN ORDER', x + 16, y);
  y += 8;
  const order = [...state.units].filter((u) => u.alive).sort((a, b) => b.init - a.init);
  for (const u of order) {
    y += 22;
    const current = state.selected === u || (state.phase === 'enemy' && u.side === 'enemy');
    ctx.fillStyle = u.side === 'player' ? '#cfe8c9' : '#f2c1c1';
    if (current) ctx.fillStyle = '#ffd94a';
    ctx.font = (current ? 'bold ' : '') + '13px sans-serif';
    const spent = u.side === 'player' && u.moved && u.acted ? '  ✓ done' : '';
    ctx.fillText(`${u.side === 'player' ? '▸' : '◆'} ${u.name}  ${u.hp}/${u.maxHp} HP${spent}`, x + 16, y);
    ctx.fillStyle = u.color;
    ctx.fillRect(x + w - 34, y - 9, 18, 12);
  }
  y += 18;
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.moveTo(x + 12, y); ctx.lineTo(x + w - 12, y); ctx.stroke();
  y += 20;
  // Selected unit / damage preview.
  const sel = state.selected;
  if (sel) {
    ctx.fillStyle = '#e8d9a0';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`${sel.name} — ${sel.title}`, x + 16, y);
    y += 20;
    ctx.fillStyle = '#c9c2a8';
    ctx.font = '13px sans-serif';
    ctx.fillText(`HP ${sel.hp}/${sel.maxHp}   Move ${sel.move}   Range ${sel.range}   ATK ${sel.atk}   DEF ${sel.def}`, x + 16, y);
    y += 18;
    ctx.fillText(sel.blurb, x + 16, y);
    y += 22;
    if (sel.ability) {
      ctx.fillStyle = sel.ability.left > 0 ? '#ffd94a' : '#777';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(`[Q] ${sel.ability.name} — ${sel.ability.left > 0 ? 'ready' : 'used'}`, x + 16, y);
      y += 18;
      ctx.fillStyle = '#a8a28c';
      ctx.font = '12px sans-serif';
      ctx.fillText(sel.ability.desc, x + 16, y, w - 32);
      y += 16;
    }
    const prev = state.preview;
    if (prev) {
      y += 6;
      ctx.fillStyle = '#ffb14a';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(`vs ${prev.target.name}: ${prev.hit}% to hit, ${prev.dmg} damage`, x + 16, y);
      y += 18;
      ctx.fillStyle = '#a8a28c';
      ctx.font = '12px sans-serif';
      prev.mods.forEach((m) => { ctx.fillText(`• ${m}`, x + 16, y); y += 16; });
      if (!prev.mods.length) { ctx.fillText('• clear shot, no terrain modifier', x + 16, y); y += 16; }
    }
  } else {
    ctx.fillStyle = '#a8a28c';
    ctx.font = '13px sans-serif';
    ctx.fillText('Click one of your units to see its move', x + 16, y);
    y += 18;
    ctx.fillText('range, attack range and ability.', x + 16, y);
  }
  // Battle log.
  y = BOARD_Y + 400;
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.moveTo(x + 12, y); ctx.lineTo(x + w - 12, y); ctx.stroke();
  y += 20;
  ctx.fillStyle = '#e8d9a0';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('BATTLE LOG', x + 16, y);
  y += 6;
  ctx.font = '12px sans-serif';
  const lines = state.log.slice(-4);
  for (const line of lines) {
    y += 17;
    ctx.fillStyle = '#c9c2a8';
    ctx.fillText(line, x + 16, y, w - 32);
  }
  // End Turn button.
  const btnLabel = state.phase === 'player' ? 'END TURN  [Space]'
    : state.phase === 'victory' ? 'NEXT MISSION  [Enter]'
    : state.phase === 'campaign-victory' ? 'CAMPAIGN WON — press R'
    : state.phase === 'defeat' ? 'DEFEAT — press R'
    : 'ENEMY TURN…';
  ctx.fillStyle = state.phase === 'player' || state.phase === 'victory' ? '#3f7a3a' : '#555';
  ctx.fillRect(x + 16, BOARD_Y + 508, w - 32, 40);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(btnLabel, x + w / 2, BOARD_Y + 533);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8a8474';
  ctx.font = '12px sans-serif';
  ctx.fillText('Tab: next unit   •   Q: ability   •   Esc: deselect   •   M: sound', x + 16, BOARD_Y + 562);
}

function drawOverlayScreen(ctx, title, lines, accent, hint) {
  ctx.fillStyle = 'rgba(8,10,8,0.82)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = accent;
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 640, 300);
  ctx.fillStyle = '#e8e2cc';
  ctx.font = '18px sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, 640, 350 + i * 30));
  ctx.fillStyle = '#a8a28c';
  ctx.font = '15px sans-serif';
  ctx.fillText(hint, 640, 350 + lines.length * 30 + 20);
  ctx.textAlign = 'left';
}

export function drawGame(ctx, state) {
  ctx.fillStyle = '#101410';
  ctx.fillRect(0, 0, 1280, 720);
  drawTopBar(ctx, state);
  drawTerrain(ctx, state);
  drawOverlays(ctx, state);
  drawUnits(ctx, state);
  drawPanel(ctx, state);
  // Objective line under the board.
  ctx.fillStyle = '#c9c2a8';
  ctx.font = '14px sans-serif';
  ctx.fillText(`Objective: ${state.mission.objective}`, BOARD_X, 668);
  const alive = state.units.filter((u) => u.alive && u.side === 'enemy').length;
  ctx.fillText(`Enemies left: ${alive} / ${state.mission.totalEnemies}`, BOARD_X, 694);
  if (state.phase === 'victory') {
    drawOverlayScreen(ctx, 'THE TIDE RECEDES', [
      'Every enemy is down. The causeway is yours.',
      `Cleared in ${state.turn} turns — ${state.units.filter((u) => u.side === 'player' && u.alive).length} heroes still standing.`,
    ], '#5ad97a', 'Press Enter for the next mission');
  } else if (state.phase === 'defeat') {
    drawOverlayScreen(ctx, 'THE SQUAD HAS FALLEN', [
      'The tide takes the causeway… this time.',
      'Press R to try the mission again.',
    ], '#ff5a5a', 'Press R to try again');
  } else if (state.phase === 'campaign-victory') {
    drawOverlayScreen(ctx, 'ASHEN TIDE — VICTORY', [
      'The Tide Tyrant is slain. All three missions are clear.',
      'The coast is quiet again. Thank you for playing.',
    ], '#ffd94a', 'Press R to play the campaign again');
  }
}
