// --- Room jaggedness ---

// "Built" rectangle types stay clean-edged even in Cave style - they
// read as deliberately constructed halls rather than natural chambers.
const JAGGED_EXCLUDED_TYPES = ["Library", "Armory", "Throne Room", "Barracks"];

const CAVE_ERODE_PASSES = 2;
const CAVE_ERODE_CHANCE = 0.35;

/**
 * Library isn't assigned its final type until assignGraphBasedTypes()
 * runs - AFTER hallways are drawn, since it depends on graph data. But
 * jaggifyRooms() has to run BEFORE hallways. So at jaggify-time, a room
 * that's destined to become Library still just looks like "Normal".
 * (Armory used to need this too, but it's now decided pre-hallway via
 * its "behind Barracks" rule - see BehindRooms.gs - so its type is
 * already final by the time jaggifyRooms() runs, and the plain
 * JAGGED_EXCLUDED_TYPES check below is enough to protect it.)
 *
 * To keep the "these stay clean-edged" guarantee anyway, this reserves
 * libraryCount still-"Normal" rooms up front (before jaggification) by
 * flagging them room.protectedShape = true. jaggifyRooms() skips
 * flagged rooms, and assignGraphBasedTypes() searches this protected
 * set first when placing Library - see GraphRules.gs.
 *
 * No-op outside Cave style, since nothing gets jaggified anyway.
 */
function reserveCleanRoomSlots(rooms, settings) {

  if (!settings || settings.roomStyle !== "Cave") {
    return;
  }

  const neededCount = settings.libraryCount || 0;
  if (neededCount === 0) return;

  const candidates = rooms.filter(r => r.type === "Normal");

  for (let i = 0; i < neededCount && candidates.length > 0; i++) {
    const index = Math.floor(Math.random() * candidates.length);
    const room = candidates.splice(index, 1)[0];
    room.protectedShape = true;
  }
}

/**
 * When settings.roomStyle is "Cave", erodes the boundary of every room
 * except JAGGED_EXCLUDED_TYPES and rooms flagged room.protectedShape,
 * giving it a jagged, organic edge instead of a crisp geometric one.
 * No-op otherwise.
 *
 * Must run AFTER reshapeRooms() (needs each room's final base shape) and
 * BEFORE connectRooms() (hallways/doors should see the final jagged
 * footprint, not the original clean one).
 */
function jaggifyRooms(grid, rooms, settings) {

  if (!settings || settings.roomStyle !== "Cave") {
    return;
  }

  for (const room of rooms) {

    if (JAGGED_EXCLUDED_TYPES.includes(room.type) || room.protectedShape) {
      continue;
    }

    for (let pass = 0; pass < CAVE_ERODE_PASSES; pass++) {
      erodeRoomBoundary(grid, room);
    }
  }
}

/**
 * One erosion pass: finds every ROOM cell on this room's current
 * boundary (has at least one of its 8 neighbors that isn't part of the
 * room), then randomly carves some of them away to TILE.EMPTY. Only
 * ever removes cells within the room's own footprint, so it can never
 * touch another room or need overlap-safety checks. Each removal is
 * verified against isRoomStillConnected() and reverted if it would
 * split the room into disconnected pieces.
 */
function erodeRoomBoundary(grid, room) {

  const height = grid.length;
  const width = grid[0].length;

  const boundaryCells = [];

  for (let y = room.y; y < room.y + room.h; y++) {
    for (let x = room.x; x < room.x + room.w; x++) {

      if (grid[y][x] !== TILE.ROOM) continue;

      let isBoundary = false;

      for (let dy = -1; dy <= 1 && !isBoundary; dy++) {
        for (let dx = -1; dx <= 1 && !isBoundary; dx++) {
          if (dx === 0 && dy === 0) continue;

          const nx = x + dx;
          const ny = y + dy;

          if (
            nx < 0 || ny < 0 || nx >= width || ny >= height ||
            grid[ny][nx] !== TILE.ROOM
          ) {
            isBoundary = true;
          }
        }
      }

      if (isBoundary) {
        boundaryCells.push({ x: x, y: y });
      }
    }
  }

  for (const cell of boundaryCells) {

    if (Math.random() >= CAVE_ERODE_CHANCE) continue;

    grid[cell.y][cell.x] = TILE.EMPTY; // tentative removal

    if (!isRoomStillConnected(grid, room)) {
      grid[cell.y][cell.x] = TILE.ROOM; // revert - would have split the room
    }
  }
}

/**
 * Flood-fills (4-directional) from the room's center across its
 * bounding box and confirms every remaining TILE.ROOM cell in that box
 * is reachable - i.e. erosion hasn't split the room into islands.
 */
function isRoomStillConnected(grid, room) {

  let totalRoomCells = 0;

  for (let y = room.y; y < room.y + room.h; y++) {
    for (let x = room.x; x < room.x + room.w; x++) {
      if (grid[y][x] === TILE.ROOM) {
        totalRoomCells++;
      }
    }
  }

  if (totalRoomCells === 0) return true;

  if (grid[room.cy][room.cx] !== TILE.ROOM) {
    return false;
  }

  const visited = new Set();
  const startKey = room.cx + "," + room.cy;
  visited.add(startKey);

  const queue = [[room.cx, room.cy]];

  while (queue.length > 0) {
    const [x, y] = queue.shift();

    const neighbors = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];

    for (const [nx, ny] of neighbors) {
      const key = nx + "," + ny;
      if (visited.has(key)) continue;
      if (grid[ny] && grid[ny][nx] === TILE.ROOM) {
        visited.add(key);
        queue.push([nx, ny]);
      }
    }
  }

  return visited.size === totalRoomCells;
}

// --- Winding hallways ---

const CAVE_HALLWAY_WINDINESS = 0.35; // chance of a sideways jitter step vs a direct step
const CAVE_HALLWAY_MAX_STEP_MULTIPLIER = 4; // safety cap, relative to straight-line distance

/**
 * Carves a winding corridor from roomA's center toward roomB's center
 * using a directionally-biased random walk ("drunkard's walk"): each
 * step either moves straight toward the target (65% of the time) or
 * jitters sideways (35%), which is what gives cave corridors their
 * organic curve instead of a straight L-shape.
 *
 * Bounded by CAVE_HALLWAY_MAX_STEP_MULTIPLIER so it can't run forever;
 * if it somehow doesn't converge in that budget, finishStraightLine()
 * closes the remaining gap so the two rooms are always connected.
 */
function drawHallwayCave(grid, roomA, roomB) {

  const height = grid.length;
  const width = grid[0].length;

  let x = roomA.cx;
  let y = roomA.cy;

  const manhattanDistance =
    Math.abs(roomB.cx - roomA.cx) + Math.abs(roomB.cy - roomA.cy);
  const maxSteps = Math.max(20, manhattanDistance * CAVE_HALLWAY_MAX_STEP_MULTIPLIER);

  let steps = 0;

  while ((x !== roomB.cx || y !== roomB.cy) && steps < maxSteps) {
    steps++;

    const dx = roomB.cx - x;
    const dy = roomB.cy - y;

    let moveX = 0;
    let moveY = 0;

    if (Math.random() < CAVE_HALLWAY_WINDINESS) {
      if (Math.abs(dx) >= Math.abs(dy)) {
        moveY = Math.random() < 0.5 ? 1 : -1;
      } else {
        moveX = Math.random() < 0.5 ? 1 : -1;
      }
    } else if (Math.abs(dx) > Math.abs(dy) && dx !== 0) {
      moveX = dx > 0 ? 1 : -1;
    } else if (dy !== 0) {
      moveY = dy > 0 ? 1 : -1;
    } else if (dx !== 0) {
      moveX = dx > 0 ? 1 : -1;
    }

    const nx = x + moveX;
    const ny = y + moveY;

    if (nx < 0 || ny < 0 || nx >= width || ny >= height) {
      continue;
    }

    x = nx;
    y = ny;

    if (grid[y][x] === TILE.EMPTY) {
      grid[y][x] = TILE.HALL;
    }
  }

  if (x !== roomB.cx || y !== roomB.cy) {
    finishStraightLine(grid, x, y, roomB.cx, roomB.cy);
  }
}

/**
 * Straight-line fallback used to guarantee drawHallwayCave() always
 * actually reaches its destination, even in the rare case the random
 * walk doesn't converge within its step budget.
 */
function finishStraightLine(grid, startX, startY, targetX, targetY) {

  let x = startX;
  let y = startY;

  while (x !== targetX) {
    if (grid[y][x] === TILE.EMPTY) grid[y][x] = TILE.HALL;
    x += (targetX > x) ? 1 : -1;
  }

  while (y !== targetY) {
    if (grid[y][x] === TILE.EMPTY) grid[y][x] = TILE.HALL;
    y += (targetY > y) ? 1 : -1;
  }

  if (grid[y][x] === TILE.EMPTY) grid[y][x] = TILE.HALL;
}