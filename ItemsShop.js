/**
 * Shop room decoration - split out following the same pattern as
 * ItemsLibrary.gs/ItemsThroneRoom.gs/etc. Depends on shared helpers in
 * Items.gs (isRoomFloorCell, etc.) and is dispatched from
 * placeRoomItems() there.
 */

/**
 * "shopCounter" pattern: a 1x2 counter (horizontal, same convention as
 * the other furniture blocks) placed at the room's center where
 * possible, with the shopkeeper standing in one adjacent cell - tries
 * below the counter first, then above/left/right as fallbacks if
 * something's blocked (e.g. door protection).
 *
 * Falls back to a single-cell counter if there's no room for a 2-cell
 * one, and simply omits the shopkeeper if no adjacent cell is free -
 * graceful degradation rather than an error on a very small Shop room.
 *
 * Returns fully-formed { x, y, color, emoji } items (bypassing the
 * uniform per-type color), since the counter and shopkeeper need two
 * different treatments.
 */
function placeShopCounter(room, grid, protectedCells) {

  const items = [];

  const counterColor = "#6B4423"; // warm wood brown
  const counterEmoji = "🧺";
  const shopkeeperColor = "#4A6B8A"; // distinct blue, so the shopkeeper reads apart from the counter
  const shopkeeperEmoji = "🧙";

  const isProtected = (x, y) => !!(protectedCells && protectedCells.has(x + "," + y));
  const isUsable = (x, y) => isRoomFloorCell(grid, x, y, room.id) && !isProtected(x, y);

  const cx = room.cx;
  const cy = room.cy;

  const counterCells = [];

  if (isUsable(cx, cy) && isUsable(cx + 1, cy)) {
    counterCells.push({ x: cx, y: cy }, { x: cx + 1, y: cy });
  } else if (isUsable(cx - 1, cy) && isUsable(cx, cy)) {
    counterCells.push({ x: cx - 1, y: cy }, { x: cx, y: cy });
  } else if (isUsable(cx, cy)) {
    counterCells.push({ x: cx, y: cy });
  }

  for (const cell of counterCells) {
    items.push({ x: cell.x, y: cell.y, color: counterColor, emoji: counterEmoji });
  }

  if (counterCells.length > 0) {

    const anchor = counterCells[0];
    const candidates = [
      { x: anchor.x, y: anchor.y + 1 }, // below
      { x: anchor.x, y: anchor.y - 1 }, // above
      { x: anchor.x - 1, y: anchor.y }, // left
      { x: anchor.x + 1, y: anchor.y }  // right
    ];

    for (const c of candidates) {
      const isCounterCell = counterCells.some(cc => cc.x === c.x && cc.y === c.y);
      if (!isCounterCell && isUsable(c.x, c.y)) {
        items.push({ x: c.x, y: c.y, color: shopkeeperColor, emoji: shopkeeperEmoji });
        break;
      }
    }
  }

  return items;
}