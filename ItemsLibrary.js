/**
 * Library room decoration - split out of Items.gs. Depends on shared
 * helpers in Items.gs (isRoomFloorCell, getDoorEntryPoint,
 * getLShapedPathCells, etc.) and is dispatched from placeRoomItems()
 * there.
 */

/**
 * "libraryShelves" pattern: reserves a walkway from every door
 * belonging to this room to the room's center (an L-shaped path per
 * door - with multiple doors this naturally forms a hub-and-spoke
 * network, since every path passes through the center), plus a
 * permanent central aisle and the full 8-cell neighborhood around each
 * door's entry point, then fills whatever floor space is left with
 * horizontal 1x2 bookshelf blocks, each separated from the next by a
 * 1-cell gap.
 */
function placeLibraryShelves(room, grid, doors) {

  const items = [];

  const reserved = new Set();

  // Permanent central aisle: a full-length clear strip down the room's
  // center column, so every shelf row has a direct route to the door
  // path instead of only being reachable via narrow zigzag gaps.
  for (let y = room.y; y < room.y + room.h; y++) {
    reserved.add(room.cx + "," + y);
  }

  const roomDoors = (doors || []).filter(d => d.roomId === room.id);

  for (const door of roomDoors) {
    const entry = getDoorEntryPoint(door);
    if (!isRoomFloorCell(grid, entry.x, entry.y, room.id)) continue;

    const pathCells = getLShapedPathCells(entry.x, entry.y, room.cx, room.cy);
    for (const cell of pathCells) {
      reserved.add(cell.x + "," + cell.y);
    }

    // Also protect the full area around the door itself (entry point
    // plus all 8 neighbors, including diagonals), so a shelf block can
    // never end up obstructing the doorway.
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        reserved.add((entry.x + dx) + "," + (entry.y + dy));
      }
    }
  }

  // Step through rows two at a time, not one - without this, a block
  // placed in row y would sit directly on top of a block in row y+1
  // with zero gap between them.
  for (let y = room.y; y < room.y + room.h; y += 2) {

    let x = room.x;

    while (x + 1 < room.x + room.w) {

      const cell1Floor = isRoomFloorCell(grid, x, y, room.id);
      const cell2Floor = isRoomFloorCell(grid, x + 1, y, room.id);
      const cell1Reserved = reserved.has(x + "," + y);
      const cell2Reserved = reserved.has((x + 1) + "," + y);

      if (cell1Floor && cell2Floor && !cell1Reserved && !cell2Reserved) {
        items.push({ x: x, y: y });
        items.push({ x: x + 1, y: y });
        x += 3; // 2 cells for the block + 1 cell gap
      } else {
        x += 1;
      }
    }
  }

  return items;
}