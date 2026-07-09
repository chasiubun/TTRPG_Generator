const GENERATE_BUTTON_CELL = "D1"; // checkbox lives here
const GENERATE_LABEL_CELL = "C1";  // "Generate" label lives here
const GENERATION_STATUS_CELL = "D2"; // hard-stop validation errors show here
const SETTINGS_SHEET_NAME = "Settings";

/**
 * Run this ONCE (select it in the Apps Script editor's function dropdown
 * and click Run) to place the "Generate" checkbox-button on the Settings
 * sheet. Safe to re-run - it just resets the checkbox and label.
 */
function setupGenerateButton() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const settingsSheet = ss.getSheetByName(SETTINGS_SHEET_NAME);

  if (!settingsSheet) {
    throw new Error('No sheet named "' + SETTINGS_SHEET_NAME + '" found.');
  }

  const labelCell = settingsSheet.getRange(GENERATE_LABEL_CELL);
  labelCell.setValue("Generate");
  labelCell.setFontWeight("bold");
  labelCell.setBackground("#4CAF50");
  labelCell.setFontColor("#FFFFFF");
  labelCell.setHorizontalAlignment("center");

  const checkboxCell = settingsSheet.getRange(GENERATE_BUTTON_CELL);
  checkboxCell.insertCheckboxes();
  checkboxCell.setValue(false);

  SpreadsheetApp.getUi().alert(
    'Generate button added! Check the box next to "Generate" ' +
    "on the Settings sheet any time you want to build a new map."
  );
}

/**
 * Writes a hard-stop validation message to GENERATION_STATUS_CELL, or
 * clears it (pass an empty string) once generation succeeds. This
 * exists because generateMap() is reachable via the checkbox's simple
 * onEdit trigger, which can't show SpreadsheetApp.getUi() dialogs -
 * writing to a cell is the only way to surface a message from that
 * context. See validateCoreSettings() in MapFactory.gs for what gets
 * checked before this is called.
 */
function writeGenerationStatus(message) {

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const settingsSheet = ss.getSheetByName(SETTINGS_SHEET_NAME);
  if (!settingsSheet) return;

  const cell = settingsSheet.getRange(GENERATION_STATUS_CELL);
  cell.setValue(message);
  cell.setFontColor(message ? "#842029" : "#000000");
  cell.setBackground(message ? "#F8D7DA" : null);
  cell.setFontWeight(message ? "bold" : "normal");
}

/**
 * Simple onEdit trigger (runs automatically - no manual setup needed
 * beyond running setupGenerateButton() once). Watches the checkbox cell
 * on the Settings sheet; when it's checked, runs generateMap() and
 * immediately unchecks it so it behaves like a button, not a toggle.
 *
 * NOTE: a Google Sheets project can only have ONE onEdit(e) simple
 * trigger. If you add other onEdit-based features later, fold their
 * logic into this same function rather than declaring a second onEdit.
 */
function onEdit(e) {
  if (!e || !e.range) return;

  const sheet = e.range.getSheet();
  if (sheet.getName() !== SETTINGS_SHEET_NAME) return;
  if (e.range.getA1Notation() !== GENERATE_BUTTON_CELL) return;

  const isChecked = e.range.getValue() === true;
  if (!isChecked) return;

  e.range.setValue(false);

  generateMap();
}