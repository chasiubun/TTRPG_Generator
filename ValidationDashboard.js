/**
 * Run this ONCE (select it in the Apps Script editor's function dropdown
 * and click Run) to add a live "proportion dashboard" to the Settings
 * sheet, columns D-E, rows 3-13. These are plain spreadsheet formulas -
 * no script, trigger, or permission needed - so they recalculate
 * automatically the instant any setting changes, same as any other
 * Sheets formula.
 *
 * Safe to re-run - it just rewrites the same cells.
 *
 * NOTE: these formulas reference fixed cell addresses (B1, B3, B7-B18,
 * F1, etc.) matching getSettings() in MapFactory.gs. If you ever
 * reorder or insert new setting rows, these formulas need to be updated
 * to match - they don't know about your settings by name, only by cell
 * address.
 *
 * Layout and Room Style spelling checks are intentionally omitted here -
 * those are enforced via dropdown data validation on the cells
 * themselves instead, so a formula-based check would be redundant.
 *
 * Rows 12-13 (room size range / map dimensions) are "soft" duplicates of
 * the hard-stop checks in validateCoreSettings() (MapFactory.gs) - those
 * actually block generation and write to GENERATION_STATUS_CELL; these
 * rows just make the same problem visible ambiently, before you even
 * try to generate.
 */
function setupValidationDashboard() {

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const settingsSheet = ss.getSheetByName(SETTINGS_SHEET_NAME);

  if (!settingsSheet) {
    throw new Error('No sheet named "' + SETTINGS_SHEET_NAME + '" found.');
  }

  const rows = [
    {
      row: 3,
      label: "Special Room Ratio",
      formula: '=IF($B$3=0,"Set Rooms > 0",' +
        'IF((SUM($B$7:$B$18)+1)>$B$3,' +
        '"⚠ "&(SUM($B$7:$B$18)+1)&" special+entrance requested, only "&$B$3&" total",' +
        '"("&(SUM($B$7:$B$18)+1)&"/"&$B$3&") "&TEXT((SUM($B$7:$B$18)+1)/$B$3,"0%")&' +
        '" special, "&($B$3-(SUM($B$7:$B$18)+1))&" Normal"))'
    },
    {
      row: 4,
      label: "Vault -> Throne Room/Boss",
      formula: '=IF($B$15=0,"N/A (Vault: 0)",' +
        'IF(OR($B$16>0,$B$7>0),"✓ OK","⚠ No Throne Room or Boss - will be random"))'
    },
    {
      row: 5,
      label: "Crypt -> Sanctuary",
      formula: '=IF($B$17=0,"N/A (Crypt: 0)",' +
        'IF($B$12>0,"✓ OK","⚠ No Sanctuary - will be random"))'
    },
    {
      row: 6,
      label: "Armory -> Barracks",
      formula: '=IF($B$14=0,"N/A (Armory: 0)",' +
        'IF($B$18>0,"✓ OK","⚠ No Barracks - will be random"))'
    },
    {
      row: 7,
      label: "Estimated Space Usage",
      formula: '=IF(OR($B$1=0,$B$2=0),"Set Width/Height > 0",' +
        'TEXT(($B$3*(($B$4+$B$5)/2)^2)/($B$1*$B$2),"0%")&' +
        'IF((($B$3*(($B$4+$B$5)/2)^2)/($B$1*$B$2))>0.5," ⚠ May not all fit - try fewer rooms, smaller max size, or a bigger map"," ✓ Should fit comfortably"))'
    },
    {
      row: 8,
      label: "Boss Rooms Check",
      formula: '=IF($B$7=0,' +
        '"⚠ No Boss - critical path features (Trap/Treasure rules, Vault fallback) will not apply",' +
        '"✓ OK")'
    },
    {
      row: 9,
      label: "Large-Tier Size Preview",
      formula: '="Large rooms (Sanctuary/Throne Room/Barracks) target ~"&ROUND($B$5*1.2,0)&"-"&ROUND($B$5*1.6,0)&' +
        '" cells diameter"&IF(ROUND($B$5*1.6,0)>MIN($B$1,$B$2)*0.4," ⚠ over 40% of smaller map dimension"," ✓ reasonable")'
    },
    {
      row: 10,
      label: "Cave Style Effective Size",
      formula: '=IF($F$1<>"Cave","N/A (Standard style)",' +
        '"Jagged rooms lose ~15-25% of nominal floor area to erosion - effective size will look smaller than sizes shown above")'
    },
    {
      row: 11,
      label: "Small-Tier Variety",
      formula: '=IF($B$4<=4,' +
        '"⚠ Min Room Size is low - Small rooms (Stairway/Vault) will be ~3 cells with little variety",' +
        '"✓ OK - small rooms will vary ~"&ROUND($B$4*0.5,0)&"-"&ROUND($B$4*0.75,0)&" cells")'
    },
    {
      row: 12,
      label: "Room Size Range Check",
      formula: '=IF($B$4>$B$5,' +
        '"⚠ Min Room Size ("&$B$4&") is greater than Max Room Size ("&$B$5&") - generation will be blocked",' +
        '"✓ OK")'
    },
    {
      row: 13,
      label: "Map Dimensions Check",
      formula: '=IF(OR($B$1<=0,$B$2<=0),' +
        '"⚠ Width and Height must both be greater than 0 - generation will be blocked",' +
        '"✓ OK")'
    }
  ];

  for (const entry of rows) {

    const labelCell = settingsSheet.getRange(entry.row, 4); // column D
    labelCell.setValue(entry.label);
    labelCell.setFontWeight("bold");

    const valueCell = settingsSheet.getRange(entry.row, 5); // column E
    valueCell.setFormula(entry.formula);
    valueCell.setHorizontalAlignment("left");
  }

  settingsSheet.autoResizeColumns(4, 2); // columns D and E

  applyDashboardColorCoding(settingsSheet);

  SpreadsheetApp.getUi().alert(
    "Live proportion dashboard added to columns D-E, rows 3-13 of the " +
    "Settings sheet. It updates automatically as you change any setting - " +
    "no need to run anything again."
  );
}

/**
 * Color-codes the dashboard's result cells (column E) based on what
 * each formula's output actually contains - conditional formatting
 * re-evaluates live alongside the formulas themselves, so this needs no
 * script involvement after setup either.
 *
 *   Red   - contains "⚠" (a real problem)
 *   Green - contains "✓" (all good)
 *   Gray  - "N/A" or setup incomplete ("Set Width/Height > 0")
 *   Blue  - the Cave effective-size note specifically (pure info,
 *           not a pass/fail)
 *
 * Removes any rules from a previous run targeting the same range first,
 * so re-running setupValidationDashboard() doesn't stack duplicates.
 */
function applyDashboardColorCoding(settingsSheet) {

  const targetRangeA1 = "E3:E13";
  const range = settingsSheet.getRange(targetRangeA1);

  const newRules = [
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextContains("⚠")
      .setBackground("#F8D7DA")
      .setFontColor("#842029")
      .setRanges([range])
      .build(),

    SpreadsheetApp.newConditionalFormatRule()
      .whenTextContains("✓")
      .setBackground("#D1E7DD")
      .setFontColor("#0F5132")
      .setRanges([range])
      .build(),

    SpreadsheetApp.newConditionalFormatRule()
      .whenTextContains("N/A")
      .setBackground("#E2E3E5")
      .setFontColor("#41464B")
      .setRanges([range])
      .build(),

    SpreadsheetApp.newConditionalFormatRule()
      .whenTextContains("Set Width/Height")
      .setBackground("#E2E3E5")
      .setFontColor("#41464B")
      .setRanges([range])
      .build(),

    SpreadsheetApp.newConditionalFormatRule()
      .whenTextContains("Jagged rooms lose")
      .setBackground("#CFE2FF")
      .setFontColor("#084298")
      .setRanges([range])
      .build()
  ];

  const existingRules = settingsSheet.getConditionalFormatRules().filter(rule => {
    const ranges = rule.getRanges();
    return !ranges.some(r => r.getA1Notation() === targetRangeA1);
  });

  settingsSheet.setConditionalFormatRules(existingRules.concat(newRules));
}