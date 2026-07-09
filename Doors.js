/**
 * Scans the grid for HALL cells that are orthogonally adjacent to a ROOM
 * cell, and records every such boundary touch - the edge of the HALL
 * cell facing the room, plus which room it's touching.
 *
 * Must run AFTER applyRoomTypesToGrid() (so ROOM cells are {roomId}
 * objects and we know which room each boundary belongs to) and before
 * paintGrid().
 *
 * Returns an array of { x, y, side, roomId }.
 */
function findRoomHallBoundaries(grid) {

  const height = grid.length;
  const width = grid[0].length;

  const boundaries = [];

  const directions = [
    { dx: 0, dy: -1, side: "top" },
    { dx: 0, dy: 1, side: "bottom" },
    { dx: -1, dy: 0, side: "left" },
    { dx: 1, dy: 0, side: "right" }
  ];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {

      if (grid[y][x] !== TILE.HALL) {
        continue;
      }

      for (const dir of directions) {

        const nx = x + dir.dx;
        const ny = y + dir.dy;

        if (nx < 0 || ny < 0 || nx >= width || ny >= height) {
          continue;
        }

        const neighbor = grid[ny][nx];

        if (neighbor && typeof neighbor === "object" && neighbor.roomId !== undefined) {
          boundaries.push({ x: x, y: y, side: dir.side, roomId: neighbor.roomId });
        }
      }
    }
  }

  return boundaries;
}

/**
 * Groups boundary touches by (roomId, side), clusters contiguous runs
 * along that wall, and picks the middle cell of each run as the actual
 * door. Every other boundary cell in the run gets "sealed" instead.
 *
 * Returns { doors: [...], seals: [...] }, both arrays of
 * { x, y, side, roomId }.
 */
function selectDoors(boundaries) {

  const groups = {};

  for (const b of boundaries) {
    const key = b.roomId + "_" + b.side;
    if (!groups[key]) {
      groups[key] = [];
    }
    groups[key].push(b);
  }

  const doors = [];
  const seals = [];

  for (const key in groups) {

    const list = groups[key];
    const side = list[0].side;

    const axisKey = (side === "top" || side === "bottom") ? "x" : "y";

    list.sort((a, b) => a[axisKey] - b[axisKey]);

    let cluster = [list[0]];

    const flushCluster = () => {
      const mid = cluster[Math.floor(cluster.length / 2)];
      doors.push(mid);
      for (const c of cluster) {
        if (c !== mid) {
          seals.push(c);
        }
      }
    };

    for (let i = 1; i < list.length; i++) {
      if (list[i][axisKey] - list[i - 1][axisKey] === 1) {
        cluster.push(list[i]);
      } else {
        flushCluster();
        cluster = [list[i]];
      }
    }
    flushCluster();
  }

  return { doors: doors, seals: seals };
}

/**
 * Renders each entry as a colored border on the specified edge of its
 * cell. `color` and `style` let this be reused for both doors and seals
 * (and the front entrance door - see FrontDoor.gs).
 *
 * Uses RangeList.setBorder() instead of calling getRange().setBorder()
 * once per cell - RangeList applies the same border spec to many
 * non-contiguous cells in a single API call, so this groups entries by
 * side (top/bottom/left/right, since setBorder() only takes one edge
 * configuration per call) and makes at most 4 calls total, regardless
 * of whether there are 10 boundary cells or 10,000. On a large or
 * heavily-eroded Cave-style map, that's the difference between a few
 * API calls and potentially hitting Apps Script's execution time limit.
 */
function drawBoundaryBorders(map, entries, color, style) {

  if (!entries || entries.length === 0) return;

  const bySide = { top: [], bottom: [], left: [], right: [] };

  for (const entry of entries) {
    const a1 = columnToLetter(entry.x + 1) + (entry.y + 1);
    bySide[entry.side].push(a1);
  }

  for (const side in bySide) {

    const a1List = bySide[side];
    if (a1List.length === 0) continue;

    const rangeList = map.getRangeList(a1List);

    const top = side === "top" ? true : null;
    const bottom = side === "bottom" ? true : null;
    const left = side === "left" ? true : null;
    const right = side === "right" ? true : null;

    rangeList.setBorder(
      top,
      left,
      bottom,
      right,
      null,  // vertical (interior) - not used for single cells
      null,  // horizontal (interior) - not used for single cells
      color,
      style
    );
  }
}

/**
 * Converts a 1-indexed column number to its A1-notation letter(s)
 * (1 -> "A", 26 -> "Z", 27 -> "AA", etc.) - needed since RangeList
 * takes A1 strings rather than row/column numbers.
 */
function columnToLetter(column) {

  let temp;
  let letter = "";

  while (column > 0) {
    temp = (column - 1) % 26;
    letter = String.fromCharCode(temp + 65) + letter;
    column = (column - temp - 1) / 26;
  }

  return letter;
}

function drawDoors(map, doors) {
  drawBoundaryBorders(map, doors, TILE_COLORS[TILE.DOOR], SpreadsheetApp.BorderStyle.SOLID_THICK);
  console.log("DOORS PLACED:", doors.length);
}

function drawSeals(map, seals) {
  drawBoundaryBorders(map, seals, TILE_COLORS[TILE.WALL], SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
  console.log("WALLS SEALED:", seals.length);
}