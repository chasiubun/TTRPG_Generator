/**
 * Shape generators take a center point and diameter, and return every
 * cell within that shape as { x, y }.
 */

function getRectangleCells(cx, cy, diameter) {
  const radius = Math.floor(diameter / 2);
  const cells = [];
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      cells.push({ x: cx + dx, y: cy + dy });
    }
  }
  return cells;
}

/**
 * Generates a filled circle the way Minecraft circle-building guides do:
 * driven by DIAMETER rather than radius, using two community-standard
 * tricks so it looks like a proper round pixel circle instead of a
 * jagged diamond-ish blob:
 *
 * 1. Continuous centering - offsets are measured from the true
 *    geometric center ((diameter-1)/2), which is a whole number for odd
 *    diameters but a half-integer for even ones. That's what keeps an
 *    even-diameter circle symmetric: there's no single "center cell" to
 *    anchor to, so the shape straddles the midpoint on both axes instead
 *    of clinging to one side.
 * 2. The "+radius" fudge - testing dx² + dy² <= radius² + radius instead
 *    of just radius² is the classic trick that makes small-to-medium
 *    circles look properly round and full rather than pointy/jagged at
 *    the cardinal directions. It's equivalent to rounding the radius up
 *    by about half a cell before squaring.
 */
function getCircleCells(cx, cy, diameter) {
  const cells = [];

  const radius = diameter / 2; // true (possibly fractional) radius
  const threshold = radius * radius + radius;

  const halfFloor = Math.floor(diameter / 2);

  for (let i = 0; i < diameter; i++) {
    for (let j = 0; j < diameter; j++) {

      const dx = i - (diameter - 1) / 2;
      const dy = j - (diameter - 1) / 2;

      if (dx * dx + dy * dy <= threshold) {
        cells.push({
          x: cx - halfFloor + i,
          y: cy - halfFloor + j
        });
      }
    }
  }

  return cells;
}

function getDiamondCells(cx, cy, diameter) {
  const radius = Math.floor(diameter / 2);
  const cells = [];
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (Math.abs(dx) + Math.abs(dy) <= radius) {
        cells.push({ x: cx + dx, y: cy + dy });
      }
    }
  }
  return cells;
}

const ROOM_SHAPES = {
  Rectangle: getRectangleCells,
  Circle: getCircleCells,
  Diamond: getDiamondCells
};

function getShapeCells(shapeName, cx, cy, diameter) {
  const generator = ROOM_SHAPES[shapeName] || ROOM_SHAPES.Rectangle;
  return generator(cx, cy, diameter);
}

/**
 * Converts a size tier into a target diameter (in cells), relative to
 * the map's configured min/max room size. Returns a fresh random value
 * within the tier's range each call, so rooms sharing a tier still vary
 * in size instead of all coming out identical.
 *
 *   small  - 0.5x-0.75x of minRoom (floor of 3, so shapes stay sane)
 *   medium - minRoom..maxRoom, same range an ordinary room rolls from
 *   large  - 1.2x-1.6x of maxRoom
 */
function getTargetSize(settings, sizeTier) {
  switch (sizeTier) {
    case "small": {
      const lo = Math.max(3, Math.round(settings.minRoom * 0.5));
      const hi = Math.max(lo, Math.round(settings.minRoom * 0.75));
      return randomInt(lo, hi);
    }
    case "large": {
      const lo = Math.round(settings.maxRoom * 1.2);
      const hi = Math.max(lo, Math.round(settings.maxRoom * 1.6));
      return randomInt(lo, hi);
    }
    case "medium":
      return randomInt(settings.minRoom, settings.maxRoom);
    default:
      return null;
  }
}

/**
 * For every room whose type maps to a non-rectangle shape, clears its
 * current rectangular footprint and carves in just the cells belonging
 * to that shape, centered on the room's (possibly grown) bounding box.
 * Rectangle-shaped types are handled separately below.
 *
 * Must run AFTER growRooms() (large types need their grown box) and
 * BEFORE connectRooms() (hallways should target the final room shape).
 */
function reshapeRooms(grid, rooms, settings) {

  for (const room of rooms) {

    const config = ROOM_TYPE_CONFIG[room.type];

    if (!config) continue; // no shape/size config - leave as generated

    if (config.shape === "Rectangle") {
      // "large" Rectangle types (Throne Room, Barracks) are already
      // sized correctly by growRooms(). "medium"/"small" Rectangle
      // types (Library, Armory, Treasure) still need their size tier
      // enforced, since otherwise they'd just keep whatever
      // independently-random width and height generateRoom() rolled.
      if (config.sizeTier === "medium" || config.sizeTier === "small") {
        resizeRectangleRoom(grid, room, settings, config.sizeTier);
      }
      continue;
    }

    // Clear the room's current rectangular footprint.
    for (let y = room.y; y < room.y + room.h; y++) {
      for (let x = room.x; x < room.x + room.w; x++) {
        if (grid[y] && grid[y][x] === TILE.ROOM) {
          grid[y][x] = TILE.EMPTY;
        }
      }
    }

    // "large" types were already grown to their target size, so inscribe
    // within whatever box growRooms() produced (using the smaller of the
    // two dimensions as diameter, so it stays inscribed even if growth
    // was blocked asymmetrically). Everything else rolls a fresh target
    // from its size tier, clamped so it can never exceed the room's
    // actual reserved footprint (which was already overlap-checked at
    // generation time) - only ever carving smaller is guaranteed safe.
    const targetDiameter = config.sizeTier === "large"
      ? Math.min(room.w, room.h)
      : Math.min(
          getTargetSize(settings, config.sizeTier) || Math.min(room.w, room.h),
          Math.min(room.w, room.h)
        );

    const cells = getShapeCells(config.shape, room.cx, room.cy, targetDiameter);

    room.shape = config.shape;
    room.shapeDiameter = targetDiameter;
    room.cells = cells;

    for (const cell of cells) {
      if (grid[cell.y] && grid[cell.y][cell.x] !== undefined) {
        grid[cell.y][cell.x] = TILE.ROOM;
      }
    }
  }
}

/**
 * Enforces a size tier on a Rectangle-shaped room by re-carving it as a
 * square of a freshly-rolled target size, instead of leaving it at
 * whatever independently-random width and height generateRoom()
 * originally assigned. Clamped the same way as reshapeRooms() above, so
 * it can only ever shrink the footprint, never grow beyond the
 * already-reserved rectangle. Used directly (not via reshapeRooms) by
 * reserveSmallTreasureRooms() too, since Treasure's type isn't known
 * until after hallways - see that function for why.
 */
function resizeRectangleRoom(grid, room, settings, sizeTier) {

  const targetDiameter = Math.min(
    getTargetSize(settings, sizeTier || "medium"),
    Math.min(room.w, room.h)
  );

  for (let y = room.y; y < room.y + room.h; y++) {
    for (let x = room.x; x < room.x + room.w; x++) {
      if (grid[y] && grid[y][x] === TILE.ROOM) {
        grid[y][x] = TILE.EMPTY;
      }
    }
  }

  const cells = getRectangleCells(room.cx, room.cy, targetDiameter);

  room.shapeDiameter = targetDiameter;
  room.cells = cells;

  for (const cell of cells) {
    if (grid[cell.y] && grid[cell.y][cell.x] !== undefined) {
      grid[cell.y][cell.x] = TILE.ROOM;
    }
  }
}

/**
 * Treasure isn't assigned its final type until assignGraphBasedTypes()
 * runs - after hallways are drawn, since its "off the critical path"
 * rule needs the critical path to exist. But shrinking it to "small"
 * tier (see ROOM_TYPE_CONFIG) has to happen pre-hallway, same as any
 * other size-tier reshape, so walls/doors/items computed later all see
 * the final small footprint rather than the original larger one.
 *
 * This reserves treasureCount still-"Normal" rooms up front, shrinks
 * them immediately (safe pre-hallway, since shrinking can only ever
 * free up space, never encroach on a neighbor), and flags them
 * room.treasureReserved so assignGraphBasedTypes() can search this set
 * first when assigning the actual Treasure label - same pattern as
 * Library's Cave-style room.protectedShape reservation.
 */
function reserveSmallTreasureRooms(rooms, grid, settings) {

  const neededCount = settings.treasureCount || 0;
  if (neededCount === 0) return;

  const candidates = rooms.filter(r => r.type === "Normal");

  for (let i = 0; i < neededCount && candidates.length > 0; i++) {
    const index = Math.floor(Math.random() * candidates.length);
    const room = candidates.splice(index, 1)[0];

    resizeRectangleRoom(grid, room, settings, "small");
    room.treasureReserved = true;
  }
}