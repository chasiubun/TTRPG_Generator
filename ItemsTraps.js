/**
 * Trap room decoration - split out of Items.gs. Four variants
 * (Dart Wall, Pressure Plate Floor, Balance Bridge, Pit Room), each
 * room randomly picks one via placeTrapVariant(). Depends on shared
 * helpers in Items.gs (isRoomFloorCell, getRoomFloorCells,
 * getDoorEntryPoint, getLShapedPathCells, etc.) and is dispatched from
 * placeRoomItems() there.
 */

/**
 * "dartWall" trap variant: dart-trap blocks lining the top/bottom
 * walls, same arrangement as wallShelves/wall-lined furniture.
 */
function placeDartWall(room, grid, protectedCells) {

  const items = [];
  const color = "#B22222";
  const emoji = "🏹";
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
        items.push({ x: x, y: row, color: color, emoji: emoji });
        items.push({ x: x + 1, y: row, color: color, emoji: emoji });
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
 * "pressurePlate" trap variant: a checkerboard of trigger plates across
 * the whole floor (alternating cells, based on (x+y) parity).
 */
function placePressurePlateFloor(room, grid, doors, protectedCells) {

  const items = [];
  const color = "#CC5500";

  const safePath = new Set();
  safePath.add(room.cx + "," + room.cy);
  const roomDoors = (doors || []).filter(d => d.roomId === room.id);
  for (const door of roomDoors) {
    const entry = getDoorEntryPoint(door);
    if (!isRoomFloorCell(grid, entry.x, entry.y, room.id)) continue;
    for (const cell of getLShapedPathCells(entry.x, entry.y, room.cx, room.cy)) {
      safePath.add(cell.x + "," + cell.y);
    }
  }

  const floorCells = getRoomFloorCells(room, grid);

  for (const cell of floorCells) {
    if ((protectedCells && protectedCells.has(cell.x + "," + cell.y)) || safePath.has(cell.x + "," + cell.y)) continue;
    if ((cell.x + cell.y) % 2 === 0) {
      items.push({ x: cell.x, y: cell.y, color: color, emoji: null });
    }
  }

  return items;
}

/**
 * "balanceBridge" trap variant: the whole room becomes a pit, except a
 * 1-cell-wide bridge connecting every door to the center (hub-and-spoke,
 * same door-to-center path logic as libraryShelves' walkway). A single
 * warning marker is placed on one random pit cell - not one per cell,
 * to avoid visual clutter since the color already reads as hazardous.
 */
function placeBalanceBridge(room, grid, doors, protectedCells) {

  const items = [];
  const pitColor = "#1C1C2E";
  const warningEmoji = "☠️";

  const bridge = new Set();
  bridge.add(room.cx + "," + room.cy);

  const roomDoors = (doors || []).filter(d => d.roomId === room.id);

  for (const door of roomDoors) {
    const entry = getDoorEntryPoint(door);
    if (!isRoomFloorCell(grid, entry.x, entry.y, room.id)) continue;

    const pathCells = getLShapedPathCells(entry.x, entry.y, room.cx, room.cy);
    for (const cell of pathCells) {
      bridge.add(cell.x + "," + cell.y);
    }
  }

  const floorCells = getRoomFloorCells(room, grid);

  for (const cell of floorCells) {
    const key = cell.x + "," + cell.y;
    if (bridge.has(key)) continue; // leave the bridge at normal room color
    if (protectedCells && protectedCells.has(key)) continue;

    items.push({ x: cell.x, y: cell.y, color: pitColor, emoji: null });
  }

  if (items.length > 0) {
    const idx = Math.floor(Math.random() * items.length);
    items[idx].emoji = warningEmoji;
  }

  return items;
}

/**
 * "pitRoom" trap variant: the interior is a pit; only the 1-cell-wide
 * perimeter touching the room's outer boundary stays safe floor. Same
 * single-warning-marker approach as balanceBridge.
 */
function placePitRoom(room, grid, protectedCells) {

  const items = [];
  const pitColor = "#1C1C2E";
  const warningEmoji = "☠️";

  const floorCells = getRoomFloorCells(room, grid);

  for (const cell of floorCells) {

    const onPerimeter =
      cell.x === room.x || cell.x === room.x + room.w - 1 ||
      cell.y === room.y || cell.y === room.y + room.h - 1;

    if (onPerimeter) continue; // leave the perimeter ring at normal room color

    const key = cell.x + "," + cell.y;
    if (protectedCells && protectedCells.has(key)) continue;

    items.push({ x: cell.x, y: cell.y, color: pitColor, emoji: null });
  }

  if (items.length > 0) {
    const idx = Math.floor(Math.random() * items.length);
    items[idx].emoji = warningEmoji;
  }

  return items;
}

const TRAP_VARIANTS = ["dartWall", "pressurePlate", "balanceBridge", "pitRoom"];

/**
 * "trapVariant" pattern: randomly picks one of several trap room
 * layouts each time it's called, so different Trap rooms in the same
 * dungeon can look and play differently, while each individual
 * variation is itself a consistent, deliberate layout - not randomized
 * internally beyond which cells the pattern naturally covers.
 */
function placeTrapVariant(room, grid, doors, protectedCells) {

  const variant = TRAP_VARIANTS[Math.floor(Math.random() * TRAP_VARIANTS.length)];

  switch (variant) {
    case "dartWall": return placeDartWall(room, grid, protectedCells);
    case "pressurePlate": return placePressurePlateFloor(room, grid, doors, protectedCells);
    case "balanceBridge": return placeBalanceBridge(room, grid, doors, protectedCells);
    case "pitRoom": return placePitRoom(room, grid, protectedCells);
  }
}