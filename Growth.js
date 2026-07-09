/**
 * For every room whose type is configured as sizeTier "large", grows its
 * bounding box outward one cell at a time on each side, stopping when it
 * reaches the target size or runs out of free space. Growth is symmetric
 * (tries both opposite sides each pass) so the center point drifts as
 * little as possible.
 *
 * Must run AFTER assignRoomTypes() (needs room.type) and BEFORE
 * connectRooms() (hallways target the final cx/cy).
 */
function growRooms(grid, rooms, settings) {

  for (const room of rooms) {

    const config = ROOM_TYPE_CONFIG[room.type];

    if (!config || config.sizeTier !== "large") {
      continue;
    }

    const targetSize = getTargetSize(settings, "large");

    let guard = 0;
    while (room.w < targetSize && guard < 200) {
      const grewLeft = tryGrowSide(grid, room, "left");
      const grewRight = tryGrowSide(grid, room, "right");
      guard++;
      if (!grewLeft && !grewRight) break;
    }

    guard = 0;
    while (room.h < targetSize && guard < 200) {
      const grewTop = tryGrowSide(grid, room, "top");
      const grewBottom = tryGrowSide(grid, room, "bottom");
      guard++;
      if (!grewTop && !grewBottom) break;
    }

    room.cx = Math.floor(room.x + room.w / 2);
    room.cy = Math.floor(room.y + room.h / 2);
  }
}

/**
 * Attempts to grow a room by one cell on the given side. Succeeds only
 * if the new edge cells are TILE.EMPTY *and* the cells one step beyond
 * that edge are not TILE.ROOM - preserving the same 1-cell separation
 * that roomOverlaps() guarantees at initial placement. Without that
 * second check, a room could grow flush against a neighbor with zero
 * gap left, leaving buildWalls() nothing to convert into a dividing
 * wall - which is what was causing rooms to visually meld together.
 */
function tryGrowSide(grid, room, side) {

  const height = grid.length;
  const width = grid[0].length;

  if (side === "left") {
    const newX = room.x - 1;
    const bufferX = room.x - 2;
    if (newX < 1) return false;

    for (let y = room.y - 1; y <= room.y + room.h; y++) {
      if (y < 0 || y >= height) continue;
      if (grid[y][newX] !== TILE.EMPTY) return false;
      if (bufferX >= 0 && grid[y][bufferX] === TILE.ROOM) return false;
    }

    for (let y = room.y; y < room.y + room.h; y++) {
      grid[y][newX] = TILE.ROOM;
    }

    room.x = newX;
    room.w += 1;
    return true;
  }

  if (side === "right") {
    const newX = room.x + room.w;
    const bufferX = newX + 1;
    if (newX >= width - 1) return false;

    for (let y = room.y - 1; y <= room.y + room.h; y++) {
      if (y < 0 || y >= height) continue;
      if (grid[y][newX] !== TILE.EMPTY) return false;
      if (bufferX < width && grid[y][bufferX] === TILE.ROOM) return false;
    }

    for (let y = room.y; y < room.y + room.h; y++) {
      grid[y][newX] = TILE.ROOM;
    }

    room.w += 1;
    return true;
  }

  if (side === "top") {
    const newY = room.y - 1;
    const bufferY = room.y - 2;
    if (newY < 1) return false;

    for (let x = room.x - 1; x <= room.x + room.w; x++) {
      if (x < 0 || x >= width) continue;
      if (grid[newY][x] !== TILE.EMPTY) return false;
      if (bufferY >= 0 && grid[bufferY][x] === TILE.ROOM) return false;
    }

    for (let x = room.x; x < room.x + room.w; x++) {
      grid[newY][x] = TILE.ROOM;
    }

    room.y = newY;
    room.h += 1;
    return true;
  }

  if (side === "bottom") {
    const newY = room.y + room.h;
    const bufferY = newY + 1;
    if (newY >= height - 1) return false;

    for (let x = room.x - 1; x <= room.x + room.w; x++) {
      if (x < 0 || x >= width) continue;
      if (grid[newY][x] !== TILE.EMPTY) return false;
      if (bufferY < height && grid[bufferY][x] === TILE.ROOM) return false;
    }

    for (let x = room.x; x < room.x + room.w; x++) {
      grid[newY][x] = TILE.ROOM;
    }

    room.h += 1;
    return true;
  }

  return false;
}