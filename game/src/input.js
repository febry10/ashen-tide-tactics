// input.js — mouse and keyboard input for Ashen Tide Tactics.
// Clicks resolve to board tiles or the End Turn button; keys drive selection,
// abilities and turn flow. No input ever reaches the network.

import { tileAtPixel, PANEL_X, PANEL_W, BOARD_Y } from './render.js';

/** Wire canvas + keyboard events to the game's action handlers. */
export function bindInput(canvas, actions) {
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    const px = (e.clientX - r.left) * (1280 / r.width);
    const py = (e.clientY - r.top) * (720 / r.height);
    actions.onHover(tileAtPixel(px, py));
  });

  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    const px = (e.clientX - r.left) * (1280 / r.width);
    const py = (e.clientY - r.top) * (720 / r.height);
    // End Turn button lives in the side panel.
    if (px >= PANEL_X + 16 && px <= PANEL_X + PANEL_W - 16
      && py >= BOARD_Y + 508 && py <= BOARD_Y + 548) {
      actions.onEndTurn();
      return;
    }
    const tile = tileAtPixel(px, py);
    if (tile) actions.onTileClick(tile.x, tile.y);
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    switch (e.code) {
      case 'Space':
      case 'Enter':
        e.preventDefault();
        actions.onEndTurn();
        break;
      case 'Tab':
        e.preventDefault();
        actions.onNextUnit();
        break;
      case 'Escape':
        actions.onDeselect();
        break;
      case 'KeyQ':
        actions.onAbility();
        break;
      case 'KeyM':
        actions.onToggleMute();
        break;
      case 'KeyR':
        actions.onRestart();
        break;
      default:
        break;
    }
  });
}
