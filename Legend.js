/**
 * Writes the legend directly onto the map sheet, starting a couple of
 * columns to the right of the map grid. Contains two sections:
 *   1. Color key - swatch + label for every room type present in this map
 *   2. Room directory - one row per room with its key metadata
 *
 * Must run AFTER paintGrid() (or at least after applyGraphLogic() /
 * bfsDistances(), since it reads room.depth, room.tags, and
 * room.connections, all of which are populated earlier in generateMap()).
 */
function populateLegend(map, rooms, settings) {

  const mapWidth = settings.width;
  const gap = 2; // blank columns of breathing room between map and legend
  const startCol = mapWidth + gap + 1;

  const typesUsed = [...new Set(rooms.map(r => r.type))];

  const headers = [
    "ID", "Type", "Shape", "Size", "Position (x, y)",
    "Depth", "Critical Path", "Connections"
  ];

  const colorKeyRows = 1 + typesUsed.length;
  const spacerRows = 1;
  const directoryRows = 2 + rooms.length;
  const totalLegendRows = colorKeyRows + spacerRows + directoryRows;

  const currentMaxRows = map.getMaxRows();
  if (currentMaxRows < totalLegendRows) {
    map.insertRowsAfter(currentMaxRows, totalLegendRows - currentMaxRows);
  }

  const currentMaxCols = map.getMaxColumns();
  const neededCols = startCol + headers.length - 1;
  if (currentMaxCols < neededCols) {
    map.insertColumnsAfter(currentMaxCols, neededCols - currentMaxCols);
  }

  // Newly inserted rows/columns inherit formatting from the adjacent map
  // cell, which is usually a black TILE.EMPTY background - paint the
  // whole legend area off-white first so text stays readable. Color-key
  // swatches below intentionally overwrite this per-cell.
  map.getRange(1, startCol, totalLegendRows, headers.length)
    .setBackground("#F5F5F5");

  let row = 1;

  // ---------------------------
  // SECTION 1: COLOR KEY
  // ---------------------------
  map.getRange(row, startCol).setValue("Room Type Key")
    .setFontWeight("bold").setFontSize(12);
  row++;

  const priority = ["Entrance", "Boss"];
  typesUsed.sort((a, b) => {
    const pa = priority.indexOf(a);
    const pb = priority.indexOf(b);
    if (pa !== -1 || pb !== -1) {
      return (pa === -1 ? 99 : pa) - (pb === -1 ? 99 : pb);
    }
    return a.localeCompare(b);
  });

  for (const type of typesUsed) {
    map.getRange(row, startCol).setBackground(getRoomColor(type));
    map.getRange(row, startCol + 1).setValue(type);
    row++;
  }

  row += 1; // spacer row

  // ---------------------------
  // SECTION 2: ROOM DIRECTORY
  // ---------------------------
  map.getRange(row, startCol).setValue("Room Directory")
    .setFontWeight("bold").setFontSize(12);
  row++;

  map.getRange(row, startCol, 1, headers.length)
    .setValues([headers])
    .setFontWeight("bold");
  row++;

  const sortedRooms = [...rooms].sort((a, b) => a.id - b.id);

  const dataRows = sortedRooms.map(r => [
    r.id,
    r.type,
    r.shape || "Rectangle",
    r.w + " x " + r.h,
    "(" + r.x + ", " + r.y + ")",
    r.depth !== undefined ? r.depth : "",
    (r.tags && r.tags.includes("critical")) ? "Yes" : "No",
    (r.connections && r.connections.length) ? r.connections.join(", ") : "-"
  ]);

  if (dataRows.length > 0) {
    map.getRange(row, startCol, dataRows.length, headers.length).setValues(dataRows);
  }

  map.autoResizeColumns(startCol, headers.length);
}