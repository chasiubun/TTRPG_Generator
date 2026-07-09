function addConnection(a, b) {

  if (!a.connections.includes(b.id)) {
    a.connections.push(b.id);
  }

  if (!b.connections.includes(a.id)) {
    b.connections.push(a.id);
  }
  console.log("CONNECT:", a.id, "->", b.id);
}

function applyGraphLogic(rooms, criticalPath) {

  const criticalSet = new Set(criticalPath);

  for (const room of rooms) {

    if (criticalSet.has(room.id)) {
      room.tags.push("critical");
    } else {
      room.tags.push("side");
    }
  }
  console.log("GRAPH TAGGING RUN");
  console.log("CRITICAL PATH:", criticalPath);
}