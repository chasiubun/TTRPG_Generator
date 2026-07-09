/**
 * Sanctuary room decoration - split out following the same pattern as
 * ItemsLibrary.gs/ItemsThroneRoom.gs/etc. Depends on shared helpers in
 * Items.gs (isRoomFloorCell, getRoomFloorCells, getDoorEntryPoint,
 * getLShapedPathCells, etc.) and is dispatched from placeRoomItems()
 * there.
 */

/**
 * "sanctuaryLayout" pattern: concentric zones expanding outward from
 * the room's center, matching Sanctuary's circular shape:
 *
 *   radius 0        - relic (a small sacred artifact, the room's focal point)
 *   radius 1        - altar: a solid, UNBROKEN ring of candles immediately
 *                     around the relic - the walkway stops at this
 *                     boundary rather than cutting through it, so the
 *                     center is always fully enclosed
 *   pew area        - an annular band between the altar and the
 *                     columns, populated with 1x2 pew blocks whose
 *                     ORIENTATION depends on position relative to
 *                     center: cells above/below center (where the
 *                     vertical offset dominates) get horizontal blocks;
 *                     cells left/right of center (where the horizontal
 *                     offset dominates) get vertical blocks - as if
 *                     every pew faces toward the center
 *   near outer wall - columns, evenly spaced around the circle
 *
 * A walkway is reserved first: an L-shaped path from every door's entry
 * point toward the center, TRUNCATED at the altar's boundary (radius
 * <= altarRadius is never added to the walkway) so it never breaks the
 * candle ring. Nothing is ever placed on a walkway cell, guaranteeing a
 * clear route from outside the room up to the altar.
 *
 * Degrades gracefully on a small Sanctuary: the pew band or columns
 * simply won't have room and are skipped rather than erroring.
 */
function placeSanctuaryLayout(room, grid, protectedCells, doors) {

  const items = [];

  const relicColor = "#FFD700"; // bright gold
  const relicEmoji = "🔮";
  const altarColor = "#FFFAF0"; // ivory/marble - distinct from Sanctuary's own pale-gold base color
  const altarEmoji = "🕯️";
  const pewColor = "#6B4423"; // wood brown
  const columnColor = TILE_COLORS[TILE.WALL];

  const isProtected = (x, y) => !!(protectedCells && protectedCells.has(x + "," + y));
  const isUsable = (x, y) => isRoomFloorCell(grid, x, y, room.id) && !isProtected(x, y);

  const floorCells = getRoomFloorCells(room, grid);
  if (floorCells.length === 0) return items;

  const distFromCenter = (x, y) => Math.sqrt((x - room.cx) ** 2 + (y - room.cy) ** 2);

  let maxRadius = 0;
  for (const cell of floorCells) {
    const dist = distFromCenter(cell.x, cell.y);
    if (dist > maxRadius) maxRadius = dist;
  }

  const altarRadius = 1;

  // Walkway: an L-shaped path from every door's entry point toward the
  // center, but truncated at the altar's boundary - cells within
  // altarRadius are never added, so the candle ring always stays whole.
  const walkway = new Set();

  const roomDoors = (doors || []).filter(d => d.roomId === room.id);
  for (const door of roomDoors) {
    const entry = getDoorEntryPoint(door);
    if (!isRoomFloorCell(grid, entry.x, entry.y, room.id)) continue;

    for (const cell of getLShapedPathCells(entry.x, entry.y, room.cx, room.cy)) {
      if (distFromCenter(cell.x, cell.y) <= altarRadius) continue;
      walkway.add(cell.x + "," + cell.y);
    }
  }

  const isWalkway = (x, y) => walkway.has(x + "," + y);

  // Relic at the exact center
  if (isUsable(room.cx, room.cy)) {
    items.push({ x: room.cx, y: room.cy, color: relicColor, emoji: relicEmoji });
  }

  // Altar ring: solid and complete - no walkway exclusion, since the
  // walkway is already truncated before reaching this radius.
  for (const cell of floorCells) {
    if (cell.x === room.cx && cell.y === room.cy) continue;
    if (isProtected(cell.x, cell.y)) continue;
    if (Math.round(distFromCenter(cell.x, cell.y)) === altarRadius) {
      items.push({ x: cell.x, y: cell.y, color: altarColor, emoji: altarEmoji });
    }
  }

  // Pew area: an annular band from just outside the altar to just
  // inside the columns.
  const pewInnerRadius = altarRadius + 1;
  const columnRadius = Math.max(pewInnerRadius + 4, Math.round(maxRadius) - 1);
  const pewOuterRadius = columnRadius - 1;

  const inPewBand = (x, y) => {
    const dist = distFromCenter(x, y);
    return dist >= pewInnerRadius && dist <= pewOuterRadius;
  };

  const usedCells = new Set();

  const cellValid = (x, y) =>
    inPewBand(x, y) && isUsable(x, y) && !isWalkway(x, y) && !usedCells.has(x + "," + y);

  // Horizontal pews: cells where the vertical offset from center
  // dominates (above/below) - row scan, 2-row stride, 1-cell
  // horizontal gap between blocks.
  for (let y = room.y; y < room.y + room.h; y += 2) {

    let x = room.x;

    while (x + 1 < room.x + room.w) {

      const c1 = { x: x, y: y };
      const c2 = { x: x + 1, y: y };

      const bothInWedge =
        Math.abs(c1.y - room.cy) >= Math.abs(c1.x - room.cx) &&
        Math.abs(c2.y - room.cy) >= Math.abs(c2.x - room.cx);

      if (bothInWedge && cellValid(c1.x, c1.y) && cellValid(c2.x, c2.y)) {
        items.push({ x: c1.x, y: c1.y, color: pewColor, emoji: null });
        items.push({ x: c2.x, y: c2.y, color: pewColor, emoji: null });
        usedCells.add(c1.x + "," + c1.y);
        usedCells.add(c2.x + "," + c2.y);
        x += 3;
      } else {
        x += 1;
      }
    }
  }

  // Vertical pews: cells where the horizontal offset from center
  // dominates (left/right) - column scan, 2-column stride, 1-cell
  // vertical gap between blocks.
  for (let x = room.x; x < room.x + room.w; x += 2) {

    let y = room.y;

    while (y + 1 < room.y + room.h) {

      const c1 = { x: x, y: y };
      const c2 = { x: x, y: y + 1 };

      const bothInWedge =
        Math.abs(c1.x - room.cx) > Math.abs(c1.y - room.cy) &&
        Math.abs(c2.x - room.cx) > Math.abs(c2.y - room.cy);

      if (bothInWedge && cellValid(c1.x, c1.y) && cellValid(c2.x, c2.y)) {
        items.push({ x: c1.x, y: c1.y, color: pewColor, emoji: null });
        items.push({ x: c2.x, y: c2.y, color: pewColor, emoji: null });
        usedCells.add(c1.x + "," + c1.y);
        usedCells.add(c2.x + "," + c2.y);
        y += 3;
      } else {
        y += 1;
      }
    }
  }

  // Columns: evenly spaced around the outer band, near the walls -
  // same "structural, periodic" role as the Throne Room's pillars.
  const columnCount = 8;

  for (let i = 0; i < columnCount; i++) {
    const angle = (i / columnCount) * 2 * Math.PI;
    const px = Math.round(room.cx + columnRadius * Math.cos(angle));
    const py = Math.round(room.cy + columnRadius * Math.sin(angle));

    if (isUsable(px, py) && !isWalkway(px, py)) {
      items.push({ x: px, y: py, color: columnColor, emoji: null });
    }
  }

  return items;
}