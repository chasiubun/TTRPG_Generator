function bfsDistances(rooms, startRoom) {

  const roomMap = buildRoomMap(rooms);

  const distances = {};
  const visited = new Set();
  const queue = [];

  queue.push({ id: startRoom.id, depth: 0 });
  visited.add(startRoom.id);
  distances[startRoom.id] = 0;

  while (queue.length > 0) {

    const current = queue.shift();
    const room = roomMap[current.id];

    for (const neighborId of room.connections) {

      if (!visited.has(neighborId)) {

        visited.add(neighborId);
        distances[neighborId] = current.depth + 1;

        queue.push({
          id: neighborId,
          depth: current.depth + 1
        });
      }
    }
  }

  return distances;
}

function getPathToRoom(rooms, startRoom, targetRoom) {

  if (!startRoom || !targetRoom) return [];

  const roomMap = buildRoomMap(rooms);

  const queue = [];
  const visited = new Set();
  const parent = {};

  queue.push(startRoom.id);
  visited.add(startRoom.id);

  while (queue.length > 0) {

    const currentId = queue.shift();
    const current = roomMap[currentId];

    if (currentId === targetRoom.id) break;

    for (const neighborId of current.connections) {

      if (!visited.has(neighborId)) {
        visited.add(neighborId);
        parent[neighborId] = currentId;
        queue.push(neighborId);
      }
    }
  }

  // reconstruct path
  const path = [];
  let current = targetRoom.id;

  while (current !== undefined) {
    path.unshift(current);
    current = parent[current];
  }

  return path;
}