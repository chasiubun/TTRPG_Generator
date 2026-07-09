/**
 * Armory/Barracks decoration - split out of Items.gs. placeWallShelves
 * is used directly by Armory; placeBarracksFurniture (bunks + tables)
 * is used by Barracks. Depends on shared helpers in Items.gs
 * (isRoomFloorCell, etc.) and is dispatched from placeRoomItems() there.
 */

/**
 * "wallShelves" pattern: lines the room's top and bottom interior walls
 * with horizontal 1x2 blocks, leaving a 1-cell gap between each block
 * and skipping any door-protected cell. Used for Armory - Library and
 * Barracks have their own dedicated patterns.
 */
function placeWallShelves(room, grid, protectedCells) {

  const items = [];
  const isProtected = (x, y) => !!(protectedCells && protectedCells.has(x + "," + y));

  const lineWall = (row) => {
    let x = room.x;
    while (x + 1 < room.x + room.w) {
      if (
        isRoomFloorCell(grid, x, row, room.id) &&
        isRoomFloorCell(grid, x + 1, row, room.id) &&
        !isProtected(x, row) &&
        !isProtected(x + 1, row)
      ) {
        items.push({ x: x, y: row });
        items.push({ x: x + 1, y: row });
        x += 3;
      } else {
        x += 1;
      }
    }
  };

  const topRow = room.y;
  const bottomRow = room.y + room.h - 1;

  lineWall(topRow);
  if (bottomRow !== topRow) {
    lineWall(bottomRow);
  }

  return items;
}

/**
 * "barracksFurniture" pattern: combines wall-lined bunks (same
 * arrangement as wallShelves) with 1-2 rows of tables/chairs centered
 * in the middle of the room, all respecting door protection. Bunks and
 * tables use different colors so they read as distinct furniture.
 *
 * Table rows stay separated from each other, and from the bunk rows, by
 * at least a 1-cell gap. Tries for 2 centered rows if the room is tall
 * enough, falls back to 1 if not.
 *
 * Beds take priority - if none fit anywhere in this room (including due
 * to door protection), tables are skipped too, so a barracks never ends
 * up with only tables and no beds at all.
 *
 * Returns fully-formed { x, y, color, emoji } items (bypassing the
 * uniform per-type color).
 */
function placeBarracksFurniture(room, grid, protectedCells) {

  const items = [];

  const bunkColor = "#8B6914";
  const bunkEmoji = "🛏️";
  const tableColor = "#A0752A";
  const tableEmoji = "🍽️";

  const isProtected = (x, y) => !!(protectedCells && protectedCells.has(x + "," + y));

  const lineRow = (row, color, emoji) => {
    const placed = [];
    let x = room.x;
    while (x + 1 < room.x + room.w) {
      if (
        isRoomFloorCell(grid, x, row, room.id) &&
        isRoomFloorCell(grid, x + 1, row, room.id) &&
        !isProtected(x, row) &&
        !isProtected(x + 1, row)
      ) {
        placed.push({ x: x, y: row, color: color, emoji: emoji });
        placed.push({ x: x + 1, y: row, color: color, emoji: emoji });
        x += 3;
      } else {
        x += 1;
      }
    }
    return placed;
  };

  const topRow = room.y;
  const bottomRow = room.y + room.h - 1;

  const bunkItems = lineRow(topRow, bunkColor, bunkEmoji)
    .concat(bottomRow !== topRow ? lineRow(bottomRow, bunkColor, bunkEmoji) : []);

  items.push(...bunkItems);

  if (bunkItems.length === 0) {
    console.log("Barracks room " + room.id + ": no space for beds - skipping tables too.");
    return items;
  }

  const centerRow = room.cy;
  const upperRow = centerRow - 1;
  const lowerRow = centerRow + 1;

  const fitsTwoRows =
    upperRow > topRow + 1 &&
    lowerRow < bottomRow - 1 &&
    (lowerRow - upperRow) >= 2;

  const tableRows = fitsTwoRows ? [upperRow, lowerRow] : [centerRow];

  for (const row of tableRows) {
    if (row === topRow || row === bottomRow) continue;
    items.push(...lineRow(row, tableColor, tableEmoji));
  }

  return items;
}