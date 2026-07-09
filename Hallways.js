function connectRooms(grid, rooms, settings) {

  switch (settings.layout) {

    case "Hub":
      connectHub(grid, rooms, settings);
      break;

    case "Loop":
      connectLoop(grid, rooms, settings);
      break;

    case "Branching":
      connectBranching(grid, rooms, settings);
      break;

    case "Random":
      connectRandom(grid, rooms, settings);
      break;

    case "Linear":
    default:
      connectLinear(grid, rooms, settings);
      break;

  }

}

function connectLinear(grid, rooms, settings) {

  rooms.sort((a, b) => {
    if (a.cx === b.cx) return a.cy - b.cy;
    return a.cx - b.cx;
  });

  for (let i = 0; i < rooms.length - 1; i++) {
    drawHallway(grid, rooms[i], rooms[i + 1], settings);
  }

}

function connectHub(grid, rooms, settings) {

  const centerX = grid[0].length / 2;
  const centerY = grid.length / 2;

  // Prefer a Normal-type room as the hub. In this layout, no two
  // non-hub rooms are ever directly connected to each other - they only
  // touch the hub - so special-special clustering can only happen if
  // the hub itself is special. Falls back to closest room of any type
  // if no Normal room exists this run.
  let hub = findClosestRoom(rooms, centerX, centerY, r => r.type === "Normal");

  if (!hub) {
    hub = findClosestRoom(rooms, centerX, centerY, () => true);
  }

  for (const room of rooms) {
    if (room !== hub) {
      drawHallway(grid, hub, room, settings);
    }
  }

}

function findClosestRoom(rooms, centerX, centerY, predicate) {

  let best = null;
  let bestDist = Infinity;

  for (const room of rooms) {

    if (!predicate(room)) continue;

    const dx = room.cx - centerX;
    const dy = room.cy - centerY;
    const dist = dx * dx + dy * dy;

    if (dist < bestDist) {
      bestDist = dist;
      best = room;
    }
  }

  return best;
}

function connectLoop(grid, rooms, settings) {

  rooms.sort((a, b) => a.cx - b.cx || a.cy - b.cy);

  for (let i = 0; i < rooms.length; i++) {
    const next = rooms[(i + 1) % rooms.length];
    drawHallway(grid, rooms[i], next, settings);
  }

}

function connectBranching(grid, rooms, settings) {

  const connected = [rooms[0]];
  const unconnected = rooms.slice(1);

  while (unconnected.length > 0) {

    const toIndex = Math.floor(Math.random() * unconnected.length);
    const to = unconnected.splice(toIndex, 1)[0];

    // If the new room is a special type, prefer branching off a
    // Normal-type room already in the tree, so two specials don't end
    // up directly chained together. Falls back to any connected room
    // if no Normal one is available yet.
    let fromPool = connected;
    if (isSpecialType(to.type)) {
      const normalConnected = connected.filter(r => r.type === "Normal");
      if (normalConnected.length > 0) {
        fromPool = normalConnected;
      }
    }

    const from = fromPool[Math.floor(Math.random() * fromPool.length)];

    drawHallway(grid, from, to, settings);
    connected.push(to);

  }

}

function connectRandom(grid, rooms, settings) {

  const connections = rooms.length * 2;

  for (let i = 0; i < connections; i++) {

    let a, b;
    let attempts = 0;

    // Retry a few times to avoid pairing two special rooms together;
    // if a better pair isn't found quickly, allow it rather than
    // looping indefinitely or leaving the room under-connected.
    do {
      a = rooms[Math.floor(Math.random() * rooms.length)];
      b = rooms[Math.floor(Math.random() * rooms.length)];
      attempts++;
    } while (
      a === b ||
      (isSpecialType(a.type) && isSpecialType(b.type) && attempts < 5)
    );

    if (a !== b) {
      drawHallway(grid, a, b, settings);
    }

  }

}

/**
 * Dispatches to the straight L-shaped corridor (default) or the winding
 * cave-style corridor (see CaveStyle.gs), then records the graph edge
 * either way - addConnection() only needs to run once regardless of
 * which carving style was used.
 *
 * Skips entirely if roomA and roomB are already directly connected -
 * without this, connectRandom() (which picks pairs with no duplicate
 * check) could carve two separate, redundant corridors between the same
 * two rooms. In Standard style that was usually invisible (re-drawing
 * an identical straight path is a no-op), but in Cave style each call
 * produces a different winding path, so a repeated pair would show up
 * as two genuinely distinct hallways running parallel to each other.
 */
function drawHallway(grid, roomA, roomB, settings) {

  if (roomA.connections.includes(roomB.id)) {
    return;
  }

  if (settings && settings.roomStyle === "Cave") {
    drawHallwayCave(grid, roomA, roomB);
  } else {
    drawHallwayStraight(grid, roomA, roomB);
  }

  addConnection(roomA, roomB);
}

function drawHallwayStraight(grid, roomA, roomB) {

  let x = roomA.cx;
  let y = roomA.cy;

  // Horizontal
  while (x !== roomB.cx) {

    if (grid[y][x] === TILE.EMPTY) {
      grid[y][x] = TILE.HALL;
    }

    x += (roomB.cx > x) ? 1 : -1;
  }

  // Vertical
  while (y !== roomB.cy) {

    if (grid[y][x] === TILE.EMPTY) {
      grid[y][x] = TILE.HALL;
    }

    y += (roomB.cy > y) ? 1 : -1;
  }

  // Final tile
  if (grid[y][x] === TILE.EMPTY) {
    grid[y][x] = TILE.HALL;
  }

}