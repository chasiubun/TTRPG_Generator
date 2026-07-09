/**
 * Room decoration ("items") system - core config and shared helpers.
 *
 * This file was split out of a single large Items.gs for readability.
 * Room-type-specific placement patterns now live in their own files:
 *   ItemsLibrary.gs     - placeLibraryShelves
 *   ItemsThroneRoom.gs  - placeThroneAndCarpet
 *   ItemsBarracks.gs    - placeWallShelves, placeBarracksFurniture
 *   ItemsTraps.gs       - all 4 trap variants, TRAP_VARIANTS, placeTrapVariant
 *
 * Since Apps Script merges every .gs file into one shared scope, this
 * split is purely organizational - every function below is still
 * callable from any other file exactly as before.
 */

/**
 * Maps a room type to the item it should contain: a color override, an
 * optional emoji glyph, and which placement pattern to use.
 *
 * itemColor - overrides the room's base color just for the item cell(s)
 * itemEmoji - null means color-only (no text drawn)
 * pattern   - "center", "scattered" (see `count`), "wallShelves",
 *             "libraryShelves", "barracksFurniture", or
 *             "throneAndCarpet" - see each pattern function below for
 *             what it actually does
 * count     - only used by "scattered"
 *
 * NOTE: placement runs AFTER door detection (see placeRoomItems()),
 * so every pattern function checks room floor via isRoomFloorCell(),
 * which expects the ENRICHED grid ({roomId} objects), not raw
 * TILE.ROOM values.
 */
const ROOM_ITEM_CONFIG = {
  Library:        { itemColor: "#5C3A21", itemEmoji: null,  pattern: "libraryShelves" },
  Armory:         { itemColor: "#708090", itemEmoji: "⚔️",  pattern: "wallShelves" },
  Barracks:       { itemColor: "#8B6914", itemEmoji: "🛏️", pattern: "barracksFurniture" },
  Treasure:       { itemColor: "#DAA520", itemEmoji: "💰",  pattern: "scattered", count: 3 },
  Crypt:          { itemColor: "#4A4A52", itemEmoji: "⚰️",  pattern: "scattered", count: 3 },
  Stairway:       { itemColor: "#888888", itemEmoji: "🪜",  pattern: "center" },
  Vault:          { itemColor: "#B8860B", itemEmoji: "💰",  pattern: "center" },
  Sanctuary:      { itemColor: "#FFD700", itemEmoji: "🔮",  pattern: "sanctuaryLayout" },
  "Throne Room":  { itemColor: "#8B0000", itemEmoji: "👑",  pattern: "throneAndCarpet" },
  Trap:           { itemColor: "#B22222", itemEmoji: "⚠️",  pattern: "trapVariant" },
  Shop:           { itemColor: "#6B4423", itemEmoji: null,  pattern: "shopCounter" }
};

/**
 * True if (x, y) is floor belonging to this specific room, checked
 * against the ENRICHED grid ({roomId} objects) - item placement now
 * runs after applyRoomTypesToGrid(), so raw TILE.ROOM no longer appears
 * for room cells.
 */
function isRoomFloorCell(grid, x, y, roomId) {
  const cell = grid[y] && grid[y][x];
  return !!(cell && typeof cell === "object" && cell.roomId === roomId);
}

/**
 * Returns every cell within a room's bounding box that's actually this
 * room's floor right now - checking the live grid rather than relying
 * on room.cells or the raw rectangle bounds, since neither reflects
 * Cave-style erosion. This is the one source of truth for "what is
 * this room's floor, right now."
 */
function getRoomFloorCells(room, grid) {

  const cells = [];

  for (let y = room.y; y < room.y + room.h; y++) {
    for (let x = room.x; x < room.x + room.w; x++) {
      if (isRoomFloorCell(grid, x, y, room.id)) {
        cells.push({ x: x, y: y });
      }
    }
  }

  return cells;
}

/**
 * Converts a door boundary entry ({x, y, side, roomId}, where x,y is
 * the HALLWAY cell touching the room - see findRoomHallBoundaries() in
 * Doors.gs) into the room-side cell you'd actually step into when
 * walking through that door.
 */
function getDoorEntryPoint(door) {
  switch (door.side) {
    case "top": return { x: door.x, y: door.y - 1 };
    case "bottom": return { x: door.x, y: door.y + 1 };
    case "left": return { x: door.x - 1, y: door.y };
    case "right": return { x: door.x + 1, y: door.y };
  }
}

/**
 * Returns the set of cells (as "x,y" keys) that must never be
 * recolored or given emoji text: every door belonging to this room's
 * entry point, plus its full 8-cell neighborhood (orthogonal AND
 * diagonal) - "next to the door and its immediate diagonal." Used by
 * every pattern except "center" and the throne room's crown, which are
 * single essential focal-point items rather than padding - dropping
 * those entirely would look worse than a rare visual overlap near a
 * door, so they're deliberately left unprotected.
 */
function getDoorProtectedCells(room, doors) {

  const protectedCells = new Set();
  const roomDoors = (doors || []).filter(d => d.roomId === room.id);

  for (const door of roomDoors) {
    const entry = getDoorEntryPoint(door);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        protectedCells.add((entry.x + dx) + "," + (entry.y + dy));
      }
    }
  }

  return protectedCells;
}

/**
 * "scattered" pattern: picks up to `count` random floor cells,
 * excluding the exact center (kept clear for visual breathing room) and
 * any door-protected cell. Returns fewer than `count` if the room
 * doesn't have enough eligible cells - no error, just a smaller scatter.
 */
function placeScatteredItems(room, grid, count, protectedCells) {

  const floorCells = getRoomFloorCells(room, grid);
  const pool = floorCells.filter(c =>
    !(c.x === room.cx && c.y === room.cy) &&
    !(protectedCells && protectedCells.has(c.x + "," + c.y))
  );

  const chosen = [];
  const actualCount = Math.min(count, pool.length);

  for (let i = 0; i < actualCount; i++) {
    const index = Math.floor(Math.random() * pool.length);
    chosen.push(pool.splice(index, 1)[0]);
  }

  return chosen;
}


/**
 * Straight horizontal or vertical run of cells between two points that
 * share an x or a y coordinate.
 */
function getLineCells(x0, y0, x1, y1) {

  const cells = [];

  if (y0 === y1) {
    const step = x1 >= x0 ? 1 : -1;
    for (let x = x0; step > 0 ? x <= x1 : x >= x1; x += step) {
      cells.push({ x: x, y: y0 });
    }
  } else if (x0 === x1) {
    const step = y1 >= y0 ? 1 : -1;
    for (let y = y0; step > 0 ? y <= y1 : y >= y1; y += step) {
      cells.push({ x: x0, y: y });
    }
  } else {
    cells.push({ x: x0, y: y0 });
    cells.push({ x: x1, y: y1 });
  }

  return cells;
}

/**
 * L-shaped path between two arbitrary points within the same room
 * (horizontal leg first, then vertical - same convention as
 * drawHallwayStraight() in Hallways.gs). Used to reserve a walkway from
 * a door's entry point to the room's center.
 */
function getLShapedPathCells(x0, y0, x1, y1) {

  const cells = [];
  let x = x0;
  let y = y0;

  cells.push({ x: x, y: y });

  while (x !== x1) {
    x += (x1 > x) ? 1 : -1;
    cells.push({ x: x, y: y });
  }
  while (y !== y1) {
    y += (y1 > y) ? 1 : -1;
    cells.push({ x: x, y: y });
  }

  return cells;
}


/**
 * Runs the full item catalog against every room, dispatching to the
 * right placement pattern per type. Returns { items, borders } - items
 * is a flat array of { x, y, color, emoji } for background/text
 * rendering, borders is { x, y, side, color, style } for cell-edge
 * borders. No grid mutation happens here.
 *
 * Must run AFTER findRoomHallBoundaries()/selectDoors() - both for
 * libraryShelves' real door positions and for door-protection via
 * getDoorProtectedCells(), which every other pattern except "center"
 * also uses now.
 */
function placeRoomItems(rooms, grid, entrance, doors) {

  const items = [];
  const borders = [];

  for (const room of rooms) {

    const config = ROOM_ITEM_CONFIG[room.type];
    if (!config) continue;

    const protectedCells = getDoorProtectedCells(room, doors);

    let cells = [];

    switch (config.pattern) {
      case "center":
        // Deliberately unprotected - see getDoorProtectedCells().
        cells = [{ x: room.cx, y: room.cy }];
        break;
      case "scattered":
        cells = placeScatteredItems(room, grid, config.count || 2, protectedCells);
        break;
      case "wallShelves":
        cells = placeWallShelves(room, grid, protectedCells);
        break;
      case "barracksFurniture":
        cells = placeBarracksFurniture(room, grid, protectedCells);
        break;
      case "libraryShelves":
        cells = placeLibraryShelves(room, grid, doors);
        break;
      case "throneAndCarpet": {
        const result = placeThroneAndCarpet(room, grid, entrance, protectedCells);
        cells = result.items;
        borders.push(...result.borders);
        break;
      }
      case "trapVariant":
        cells = placeTrapVariant(room, grid, doors, protectedCells);
        break;
      case "shopCounter":
        cells = placeShopCounter(room, grid, protectedCells);
        break;
      case "sanctuaryLayout":
        cells = placeSanctuaryLayout(room, grid, protectedCells, doors);
        break;
    }

    for (const cell of cells) {
      if (cell.color !== undefined) {
        items.push(cell);
      } else {
        items.push({
          x: cell.x,
          y: cell.y,
          color: config.itemColor,
          emoji: config.itemEmoji || null
        });
      }
    }
  }

  console.log("ITEMS PLACED:", items.length);
  console.log("DECORATIVE BORDERS PLACED:", borders.length);

  return { items: items, borders: borders };
}