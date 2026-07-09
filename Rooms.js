function generateRooms(settings, grid) {

  const rooms = [];
  let attempts = 0;

  while (rooms.length < settings.roomCount &&
         attempts < settings.roomCount * 20) {

    attempts++;

    const room = generateRoom(
      settings.width,
      settings.height,
      settings.minRoom,
      settings.maxRoom
    );

    if (!roomOverlaps(room, rooms)) {
      rooms.push(room);
      drawRoom(grid, room);
    }
  }

  return rooms;
}

function generateRoom(width, height, minRoom, maxRoom) {

  const rw = randomInt(minRoom, maxRoom);
  const rh = randomInt(minRoom, maxRoom);

  const rx = randomInt(1, width - rw - 2);
  const ry = randomInt(1, height - rh - 2);

  return {
    id: ROOM_ID_COUNTER++,
    type: "Normal",
    shape: "Rectangle",
    tags: [],
    connections: [],
    x: rx,
    y: ry,
    w: rw,
    h: rh,
    cx: Math.floor(rx + rw / 2),
    cy: Math.floor(ry + rh / 2)
  };
}

function roomOverlaps(room, rooms) {

  for (const other of rooms) {

    if (
      room.x < other.x + other.w + 1 &&
      room.x + room.w + 1 > other.x &&
      room.y < other.y + other.h + 1 &&
      room.y + room.h + 1 > other.y
    ) {
      return true;
    }
  }

  return false;
}

function drawRoom(grid, room) {

  for (let y = room.y; y < room.y + room.h; y++) {
    for (let x = room.x; x < room.x + room.w; x++) {

      if (grid[y] && grid[y][x] !== undefined) {
        grid[y][x] = TILE.ROOM;
      }

    }
  }
}

function buildRoomMap(rooms) {
  const map = {};
  for (const r of rooms) {
    map[r.id] = r;
  }
  return map;
}