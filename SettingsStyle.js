/**
 * Run this ONCE (select styleWorkbook in the Apps Script editor's
 * function dropdown and click Run) to visually restyle the project:
 *   - Color-banded, bordered groups on the Settings sheet
 *   - Two new placeholder sheets reserved for future generators
 *
 * IMPORTANT: this does NOT move, insert, or delete any rows or
 * columns on the Settings sheet - every cell address used by
 * getSettings() (MapFactory.gs), the Generate button (UI.gs), and the
 * validation dashboard formulas (ValidationDashboard.gs) stays exactly
 * where it is. Only colors, borders, fonts, and label TEXT change -
 * never an address anything else reads. The sheet's actual NAME also
 * stays "Settings" - only its tab color changes - since
 * SETTINGS_SHEET_NAME and every getSheetByName("Settings") call
 * depend on that exact name.
 *
 * Safe to re-run any time.
 */
function styleWorkbook() {

  styleSettingsSheet();
  createPlaceholderSheet("Building Blueprint", "🏗️", "#8D6E63");
  createPlaceholderSheet("City Map", "🏙️", "#546E7A");

  SpreadsheetApp.getUi().alert(
    "Styling applied! The Settings sheet has been restyled in place " +
    "(no cell addresses changed), and two placeholder sheets were " +
    'added for future generators: "Building Blueprint" and "City Map".'
  );
}

function styleSettingsSheet() {

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const s = ss.getSheetByName(SETTINGS_SHEET_NAME);

  if (!s) {
    throw new Error('No sheet named "' + SETTINGS_SHEET_NAME + '" found.');
  }

  const ACCENT = "#3B2A4A";        // deep indigo - group label text + borders
  const MAP_BAND = "#DCE9F7";      // soft blue - Map Setup
  const CORE_BAND = "#E1F0E1";     // soft green - Core Room Types
  const SPECIAL_BAND = "#EDE1F5";  // soft lavender - Special Room Types

  // Clean up inconsistent label text - safe, this only changes what's
  // displayed in column A, never a cell address anything reads.
  s.getRange("A11").setValue("Stairway");
  s.getRange("A16").setValue("Throne Room");
  s.getRange("A18").setValue("Barracks");

  // Base font across the whole used range
  s.getRange(1, 1, 18, 6).setFontFamily("Arial").setFontSize(10);

  // --- Map Setup group (A1:B6) ---
  const mapSetup = s.getRange("A1:B6");
  mapSetup.setBackground(MAP_BAND);
  s.getRange("A1:A6").setFontWeight("bold").setFontColor(ACCENT);
  mapSetup.setBorder(true, true, true, true, true, true, ACCENT, SpreadsheetApp.BorderStyle.SOLID);

  // --- Room Style (E1:F1) - small distinct highlight, off to the side ---
  const roomStyle = s.getRange("E1:F1");
  roomStyle.setBackground("#FFF3E0");
  s.getRange("E1").setFontWeight("bold").setFontColor("#B26A00");
  roomStyle.setBorder(true, true, true, true, false, false, "#E0A458", SpreadsheetApp.BorderStyle.SOLID);

  // --- Generate controls (C1:D2) ---
  s.getRange("C1:D2").setBorder(true, true, true, true, true, true, "#2E7D32", SpreadsheetApp.BorderStyle.SOLID);

  // --- Core Room Types group (A7:B10) ---
  const coreRooms = s.getRange("A7:B10");
  coreRooms.setBackground(CORE_BAND);
  s.getRange("A7:A10").setFontWeight("bold").setFontColor(ACCENT);
  coreRooms.setBorder(true, true, true, true, true, true, ACCENT, SpreadsheetApp.BorderStyle.SOLID);

  // --- Special Room Types group (A11:B18) ---
  const specialRooms = s.getRange("A11:B18");
  specialRooms.setBackground(SPECIAL_BAND);
  s.getRange("A11:A18").setFontWeight("bold").setFontColor(ACCENT);
  specialRooms.setBorder(true, true, true, true, true, true, ACCENT, SpreadsheetApp.BorderStyle.SOLID);

  // --- Validation dashboard frame (D3:E13) - conditional formatting on
  // the E column already handles per-row coloring (red/green/gray/blue),
  // this just adds a frame and header emphasis to match the new theme ---
  const dashboard = s.getRange("D3:E13");
  dashboard.setBorder(true, true, true, true, false, true, "#9E9E9E", SpreadsheetApp.BorderStyle.SOLID);
  s.getRange("D3:D13").setFontColor(ACCENT);

  // Column widths for readability
  s.setColumnWidth(1, 130); // A - labels
  s.setColumnWidth(2, 70);  // B - values
  s.setColumnWidth(3, 170); // C - generate label / spacing
  s.setColumnWidth(4, 200); // D - dashboard labels
  s.setColumnWidth(5, 340); // E - dashboard results
  s.setColumnWidth(6, 100); // F - room style value

  // Tab color only - the sheet's actual name must stay "Settings"
  s.setTabColor(ACCENT);
}

/**
 * Creates (or reuses, if already present) a simple styled placeholder
 * sheet reserved for a future generator. Not wired into any generation
 * logic yet - just a styled stub so the workbook is ready to grow into
 * it later.
 */
function createPlaceholderSheet(name, emoji, color) {

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }

  const titleRange = sheet.getRange("A1:D1");
  titleRange.merge();
  titleRange.setValue(emoji + "  " + name);
  titleRange.setBackground(color);
  titleRange.setFontColor("#FFFFFF");
  titleRange.setFontSize(20);
  titleRange.setFontWeight("bold");
  titleRange.setHorizontalAlignment("center");
  titleRange.setVerticalAlignment("middle");
  sheet.setRowHeight(1, 50);

  const noteCell = sheet.getRange("A3");
  noteCell.setValue("Coming soon - reserved for a future " + name + " generator.");
  noteCell.setFontStyle("italic");
  noteCell.setFontColor("#757575");

  sheet.setTabColor(color);
}