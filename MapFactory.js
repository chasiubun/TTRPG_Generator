/**
 * Searches the entire Settings sheet (already fetched into `values`,
 * one read for the whole sheet rather than one per lookup) for a cell
 * whose text exactly matches `label`, and returns whatever's in the
 * cell immediately to its right. Works regardless of which row OR
 * column a label lives in, so the sheet can be freely reorganized -
 * reordered, regrouped, given title rows, laid out with label/value
 * pairs side by side - without any code changes, as long as the label
 * TEXT itself stays the same.
 *
 * `required` defaults to true: an essential setting that's missing
 * throws a clear error rather than silently becoming undefined and
 * failing confusingly deep in generation. Pass `false` for genuinely
 * optional settings (Room Style, Show Critical Path), which fall back
 * to a sensible default at the call site instead.
 */
function findSettingValue(values, label, required) {

  for (let row = 0; row < values.length; row++) {
    for (let col = 0; col < values[row].length - 1; col++) {
      if (values[row][col] === label) {
        return values[row][col + 1];
      }
    }
  }

  if (required === false) return undefined;

  throw new Error(
    'Setting "' + label + '" not found on the Settings sheet - ' +
    "check the label text matches exactly."
  );
}

function getSettings() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const s = ss.getSheetByName("Settings");

  if (!s) {
    throw new Error('No sheet named "Settings" found - check the sheet name matches exactly.');
  }

  const values = s.getDataRange().getValues();
  const get = (label, required) => findSettingValue(values, label, required);

  return {
    width: get("Width"),
    height: get("Height"),
    roomCount: get("Rooms"),
    minRoom: get("Min Room Size"),
    maxRoom: get("Max Room Size"),
    layout: get("Layout"),
    roomStyle: get("Room Style", false) || "Standard", // "Standard" or "Cave"
    bossCount: get("Boss Rooms"),
    treasureCount: get("Treasure Rooms"),
    shopCount: get("Shop Rooms"),
    trapCount: get("Trap Rooms"),

    stairwayCount: get("Stairway"),
    sanctuaryCount: get("Sanctuary"),
    libraryCount: get("Library"),
    armoryCount: get("Armory"),
    vaultCount: get("Vault"),
    throneRoomCount: get("Throne Room"),
    cryptCount: get("Crypt"),
    barracksCount: get("Barracks"),

    // No "Show Critical Path" label currently exists on the sheet, so
    // this defaults to false until one is added - see the note about
    // the E1 conflict this replaced.
    showCriticalPath: get("Show Critical Path", false) === true
  };
}

/**
 * Checks for settings that would make generation fail or produce
 * nonsensical results - not just disproportionate (that's what the live
 * dashboard in ValidationDashboard.gs warns about while still letting
 * you generate), but structurally broken: a zero/negative dimension, or
 * Min Room Size greater than Max Room Size, would make randomInt() and
 * the room-placement math misbehave in confusing ways rather than fail
 * cleanly. Returns an array of human-readable error strings - empty if
 * everything checks out.
 */
function validateCoreSettings(settings) {

  const errors = [];

  if (!settings.width || settings.width <= 0) {
    errors.push("Width must be greater than 0.");
  }
  if (!settings.height || settings.height <= 0) {
    errors.push("Height must be greater than 0.");
  }
  if (!settings.roomCount || settings.roomCount <= 0) {
    errors.push("Rooms must be greater than 0.");
  }
  if (!settings.minRoom || settings.minRoom <= 0) {
    errors.push("Min Room Size must be greater than 0.");
  }
  if (!settings.maxRoom || settings.maxRoom <= 0) {
    errors.push("Max Room Size must be greater than 0.");
  }
  if (settings.minRoom > settings.maxRoom) {
    errors.push(
      "Min Room Size (" + settings.minRoom + ") is greater than Max Room Size (" +
      settings.maxRoom + ")."
    );
  }

  return errors;
}

/**
 * Builds a human-readable sheet name like "Map Jul 7, 10-38-06 AM"
 * instead of a raw millisecond timestamp - dashes instead of colons in
 * the time, since colons aren't allowed in Sheets sheet names. Uses the
 * spreadsheet's own timezone so the displayed time matches what you'd
 * expect to see, rather than whatever timezone the script happens to
 * run in.
 */
function generateMapSheetName(ss) {
  const timezone = ss.getSpreadsheetTimeZone();
  const formatted = Utilities.formatDate(new Date(), timezone, "MMM d, h-mm-ss a");
  return "Map " + formatted;
}

/**
 * Appends " (2)", " (3)", etc. if the given name is already taken.
 * Sheet names must be unique, and while including seconds in
 * generateMapSheetName() makes a same-second collision unlikely, this
 * guards against it rather than letting insertSheet() throw.
 */
function getUniqueSheetName(ss, baseName) {
  let name = baseName;
  let counter = 2;
  while (ss.getSheetByName(name)) {
    name = baseName + " (" + counter + ")";
    counter++;
  }
  return name;
}

function createMapSheet(width, height) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetName = getUniqueSheetName(ss, generateMapSheetName(ss));
  const map = ss.insertSheet(sheetName);

  const maxRows = map.getMaxRows();
  const maxCols = map.getMaxColumns();

  // SAFELY shrink rows (only if valid)
  if (maxRows > height && height > 0) {
    map.deleteRows(height + 1, maxRows - height);
  }

  // SAFELY shrink columns (only if valid)
  if (maxCols > width && width > 0) {
    map.deleteColumns(width + 1, maxCols - width);
  }

  // Ensure minimum size BEFORE styling
  const finalCols = map.getMaxColumns();
  const finalRows = map.getMaxRows();

  if (finalCols < width) {
    map.insertColumnsAfter(finalCols, width - finalCols);
  }

  if (finalRows < height) {
    map.insertRowsAfter(finalRows, height - finalRows);
  }

  map.setColumnWidths(1, width, 20);

  for (let i = 1; i <= height; i++) {
    map.setRowHeight(i, 20);
  }

  return map;
}

function createGrid(width, height) {
  const grid = [];

  for (let y = 0; y < height; y++) {
    grid[y] = [];
    for (let x = 0; x < width; x++) {
      grid[y][x] = TILE.EMPTY;
    }
  }

  return grid;
}