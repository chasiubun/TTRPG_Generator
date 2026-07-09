function buildWalls(grid) {

  const height = grid.length;
  const width = grid[0].length;

  // Make a copy so we don't modify the grid while scanning it
  const newGrid = grid.map(row => row.slice());

  for (let y = 0; y < height; y++) {

    for (let x = 0; x < width; x++) {

      // Only examine empty tiles
      if (grid[y][x] !== TILE.EMPTY) {
        continue;
      }

      // Look at all 8 neighbors
      for (let dy = -1; dy <= 1; dy++) {

        for (let dx = -1; dx <= 1; dx++) {

          if (dx === 0 && dy === 0) continue;

          const nx = x + dx;
          const ny = y + dy;

          // Outside the map?
          if (
            nx < 0 ||
            ny < 0 ||
            nx >= width ||
            ny >= height
          ) {
            continue;
          }

          // Touching a room or hallway?
          if (
            grid[ny][nx] === TILE.ROOM ||
            grid[ny][nx] === TILE.HALL
          ) {

            newGrid[y][x] = TILE.WALL;

          }

        }

      }

    }

  }

  // Copy the finished walls back
  for (let y = 0; y < height; y++) {

    for (let x = 0; x < width; x++) {

      grid[y][x] = newGrid[y][x];

    }

  }

}

/**
 * buildWalls() only walls the immediate 1-cell border directly touching
 * a room or hallway - it has no idea about interior pockets fully
 * enclosed by a ring of rooms (e.g. four rooms arranged in a rectangle
 * with hallways along the outside), so that space just stays empty.
 *
 * This finds those enclosed pockets and fills them with TILE.WALL,
 * matching the color of the walls that surround them. It works by
 * flood-filling outward from every EMPTY cell on the map's outer edge,
 * moving only through EMPTY cells (4-directional - a diagonal-only gap
 * between two wall cells shouldn't count as an opening, since walls are
 * only ever 1 cell thick). Any EMPTY cell the flood never reaches is,
 * by definition, sealed off from the outside.
 *
 * Must run AFTER buildWalls() (needs the final wall layout to know
 * what's actually enclosed) and BEFORE paintGrid() (so the newly-filled
 * cells render with the wall color).
 */
function fillEnclosedHoles(grid) {

  const height = grid.length;
  const width = grid[0].length;

  const reachable = [];
  for (let y = 0; y < height; y++) {
    reachable.push(new Array(width).fill(false));
  }

  const queue = [];

  const seed = (x, y) => {
    if (grid[y][x] === TILE.EMPTY && !reachable[y][x]) {
      reachable[y][x] = true;
      queue.push([x, y]);
    }
  };

  // Seed the flood from every EMPTY cell on the map's outer edge -
  // anything reachable from these is "outside", by definition.
  for (let x = 0; x < width; x++) {
    seed(x, 0);
    seed(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    seed(0, y);
    seed(width - 1, y);
  }

  while (queue.length > 0) {
    const [x, y] = queue.shift();

    const neighbors = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];

    for (const [nx, ny] of neighbors) {
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (reachable[ny][nx]) continue;
      if (grid[ny][nx] !== TILE.EMPTY) continue;

      reachable[ny][nx] = true;
      queue.push([nx, ny]);
    }
  }

  let filledCount = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (grid[y][x] === TILE.EMPTY && !reachable[y][x]) {
        grid[y][x] = TILE.WALL;
        filledCount++;
      }
    }
  }

  console.log("ENCLOSED HOLES FILLED:", filledCount);
}