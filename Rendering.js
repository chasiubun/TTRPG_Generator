function paintGrid(map, grid, rooms, settings, doors, seals, frontDoor, items, itemBorders) {

  const roomMap = {};
  for (const r of rooms) {
    roomMap[r.id] = r;
  }

  const showCriticalPath = settings ? settings.showCriticalPath : false;

  const height = grid.length;
  const width = grid[0].length;

  const colors = [];

  let debugRoomCells = 0;
  let debugRawTiles = 0;

  for (let y = 0; y < height; y++) {
    colors[y] = [];

    for (let x = 0; x < width; x++) {

      const cell = grid[y][x];

      // -------------------------
      // CASE 1: ROOM OBJECT CELL
      // -------------------------
      if (cell && typeof cell === "object" && cell.roomId !== undefined) {

        debugRoomCells++;

        const room = roomMap[cell.roomId];

        if (!room) {
          colors[y][x] = "#FF00FF"; // missing room reference
          continue;
        }

        let color = ROOM_COLORS[room.type] || "#CCCCCC";

        // Critical path override:
        // - only when the setting is enabled
        // - only for rooms that don't already have a distinct role color
        //   (Entrance/Boss/Treasure/Shop/Trap/special types keep their
        //   own color so you can still tell them apart from the
        //   critical-path highlight)
        if (
          showCriticalPath &&
          room.type === "Normal" &&
          room.tags &&
          room.tags.includes("critical")
        ) {
          color = "#3399FF"; // distinct blue, won't be confused with Boss red
        }

        colors[y][x] = color;
        continue;
      }

      // -------------------------
      // CASE 2: NORMAL TILE
      // -------------------------
      debugRawTiles++;

      colors[y][x] = TILE_COLORS[cell] || "#FF00FF";
    }
  }

  console.log("ROOM CELLS:", debugRoomCells);
  console.log("TILE CELLS:", debugRawTiles);

  console.log("FINAL ROOM TYPES:");
  console.log(rooms.map(r => ({ id: r.id, type: r.type })));

  console.log("BOSS ROOMS:");
  console.log(rooms.filter(r => r.type === "Boss").map(r => r.id));

  // Item colors override whatever the base room/tile color was, right
  // before the single setBackgrounds() write - items don't change any
  // underlying TILE value, so this is purely a rendering-layer overlay.
  const itemText = [];
  for (let y = 0; y < height; y++) {
    itemText.push(new Array(width).fill(""));
  }

  if (items && items.length > 0) {
    for (const item of items) {
      colors[item.y][item.x] = item.color;
      if (item.emoji) {
        itemText[item.y][item.x] = item.emoji;
      }
    }
  }

  map.getRange(1, 1, height, width).setBackgrounds(colors);

  if (items && items.length > 0) {
    // One batched setValues() call for emoji text, plus one-time bulk
    // font size/alignment for the whole grid - consistent with the
    // RangeList batching used for doors/seals, rather than per-cell
    // API calls that would scale badly on a large map.
    map.getRange(1, 1, height, width).setValues(itemText);
    map.getRange(1, 1, height, width)
      .setFontSize(9)
      .setHorizontalAlignment("center")
      .setVerticalAlignment("middle");
  }

  if (seals && seals.length > 0) {
    drawSeals(map, seals);
  }

  if (doors && doors.length > 0) {
    drawDoors(map, doors);
  }

  if (frontDoor) {
    drawFrontEntranceDoor(map, frontDoor);
  }

  if (itemBorders && itemBorders.length > 0) {
    drawItemBorders(map, itemBorders);
  }
}

/**
 * Draws decorative item borders (currently just the throne room's step
 * line) grouped by (color, style) - each group shares the same
 * drawBoundaryBorders() call (see Doors.gs), consistent with how doors
 * and seals are already batched via RangeList rather than one API call
 * per cell.
 */
function drawItemBorders(map, itemBorders) {

  const groups = {};

  for (const b of itemBorders) {
    const key = b.color + "|" + b.style;
    if (!groups[key]) groups[key] = [];
    groups[key].push(b);
  }

  for (const key in groups) {
    const group = groups[key];
    drawBoundaryBorders(map, group, group[0].color, group[0].style);
  }
}