/**
 * Throne Room decoration - split out of Items.gs. Depends on shared
 * helpers in Items.gs (isRoomFloorCell, getLineCells, TILE_COLORS from
 * Tiles.gs, etc.) and is dispatched from placeRoomItems() there.
 */

/**
 * "throneAndCarpet" pattern: puts the crown near the room's FAR wall
 * relative to Entrance (continuing the "behind" directional logic used
 * elsewhere in this project - see pickBehindRoom() in BehindRooms.gs),
 * with a 3-wide crimson carpet running from the NEAR wall through the
 * center to the crown, pillars flanking the carpet at intervals, and a
 * border "step" line marking the threshold onto the dais a couple of
 * cells before the crown. Carpet and pillar cells respect door
 * protection; the crown itself does not (see getDoorProtectedCells()).
 *
 * Returns { items, borders } rather than a flat array - items are
 * fully-formed { x, y, color, emoji } (bypassing the uniform per-type
 * color); borders are { x, y, side, color, style } for the step line.
 */
function placeThroneAndCarpet(room, grid, entrance, protectedCells) {

  const items = [];
  const borders = [];

  const crownColor = "#8B0000";
  const crownEmoji = "👑";
  const carpetColor = "#7B1113"; // distinct crimson, so the crown still pops
  const pillarColor = TILE_COLORS[TILE.WALL];
  const stepColor = "#A9A9A9"; // stone gray, distinct from carpet/pillars/crown
  const stepStyle = SpreadsheetApp.BorderStyle.SOLID_THICK;

  const isProtected = (x, y) => !!(protectedCells && protectedCells.has(x + "," + y));

  if (!entrance) {
    items.push({ x: room.cx, y: room.cy, color: crownColor, emoji: crownEmoji });
    return { items: items, borders: borders };
  }

  const dx = room.cx - entrance.cx;
  const dy = room.cy - entrance.cy;
  const margin = 1;
  const horizontal = Math.abs(dx) >= Math.abs(dy);

  let crownX, crownY, carpetStartX, carpetStartY;

  if (horizontal) {
    if (dx >= 0) {
      crownX = room.x + room.w - 1 - margin;
      carpetStartX = room.x + margin;
    } else {
      crownX = room.x + margin;
      carpetStartX = room.x + room.w - 1 - margin;
    }
    crownY = room.cy;
    carpetStartY = room.cy;
  } else {
    if (dy >= 0) {
      crownY = room.y + room.h - 1 - margin;
      carpetStartY = room.y + margin;
    } else {
      crownY = room.y + margin;
      carpetStartY = room.y + room.h - 1 - margin;
    }
    crownX = room.cx;
    carpetStartX = room.cx;
  }

  const clampX = v => Math.max(room.x, Math.min(room.x + room.w - 1, v));
  const clampY = v => Math.max(room.y, Math.min(room.y + room.h - 1, v));

  crownX = clampX(crownX);
  crownY = clampY(crownY);
  carpetStartX = clampX(carpetStartX);
  carpetStartY = clampY(carpetStartY);

  const centerlineCells = getLineCells(carpetStartX, carpetStartY, crownX, crownY);

  // Widen the carpet to 3 cells across, perpendicular to the direction
  // of travel (horizontal approach -> widen vertically, and vice versa).
  const carpetSeen = new Set();

  for (const cell of centerlineCells) {
    for (let offset = -1; offset <= 1; offset++) {
      const wx = horizontal ? cell.x : cell.x + offset;
      const wy = horizontal ? cell.y + offset : cell.y;
      const key = wx + "," + wy;

      if (carpetSeen.has(key)) continue;
      carpetSeen.add(key);

      if (wx === crownX && wy === crownY) continue; // crown handled separately, below
      if (isProtected(wx, wy)) continue;

      if (isRoomFloorCell(grid, wx, wy, room.id)) {
        items.push({ x: wx, y: wy, color: carpetColor, emoji: null });
      }
    }
  }

  // Pillars flanking the carpet: one cell beyond each edge of the
  // 3-wide carpet, placed every other step along its length.
  for (let i = 0; i < centerlineCells.length; i += 2) {
    const cell = centerlineCells[i];

    for (const offset of [-2, 2]) {
      const px = horizontal ? cell.x : cell.x + offset;
      const py = horizontal ? cell.y + offset : cell.y;

      if (isProtected(px, py)) continue;

      if (isRoomFloorCell(grid, px, py, room.id)) {
        items.push({ x: px, y: py, color: pillarColor, emoji: null });
      }
    }
  }

  // Steps: a border line spanning the carpet's width, a couple of
  // cells before the crown, marking the threshold onto the dais.
  const stepDistance = 2;
  const approachingFromLower = horizontal ? (carpetStartX < crownX) : (carpetStartY < crownY);

  let stepX = crownX;
  let stepY = crownY;
  let stepSide;

  if (horizontal) {
    stepX = crownX + (approachingFromLower ? -stepDistance : stepDistance);
    stepSide = approachingFromLower ? "left" : "right";
  } else {
    stepY = crownY + (approachingFromLower ? -stepDistance : stepDistance);
    stepSide = approachingFromLower ? "top" : "bottom";
  }

  stepX = clampX(stepX);
  stepY = clampY(stepY);

  for (let offset = -1; offset <= 1; offset++) {
    const sx = horizontal ? stepX : stepX + offset;
    const sy = horizontal ? stepY + offset : stepY;

    if (isRoomFloorCell(grid, sx, sy, room.id)) {
      borders.push({ x: sx, y: sy, side: stepSide, color: stepColor, style: stepStyle });
    }
  }

  // Crown is deliberately NOT filtered against protectedCells - see
  // getDoorProtectedCells() for why.
  items.push({ x: crownX, y: crownY, color: crownColor, emoji: crownEmoji });

  return { items: items, borders: borders };
}