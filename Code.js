function generateMap() {
  ROOM_ID_COUNTER = 0;

  // map is declared outside the try block so the catch handler can
  // still reach it (to rename a partially-built sheet) if something
  // fails after it was created.
  let map = null;

  try {

    // 1. SETTINGS
    const settings = getSettings();

    // 1a. HARD-STOP VALIDATION - structurally broken settings (zero/
    // negative dimensions, Min Room Size > Max Room Size) stop
    // generation here rather than failing confusingly deep inside room
    // placement. Disproportionate-but-valid settings are handled
    // separately by the live dashboard (ValidationDashboard.gs), which
    // warns but still lets you generate.
    const validationErrors = validateCoreSettings(settings);
    if (validationErrors.length > 0) {
      writeGenerationStatus("⚠ Cannot generate: " + validationErrors.join(" "));
      return;
    }
    writeGenerationStatus(""); // clear any previous error before proceeding

    // 2. MAP + GRID
    map = createMapSheet(settings.width, settings.height);
    const grid = createGrid(settings.width, settings.height);

    // 3. ROOM GENERATION + PLACEMENT
    const rooms = generateRooms(settings, grid);

    // 4. ROOM TYPE ASSIGNMENT (moved earlier: shape/size need to be
    // decided before hallways are drawn, since some types grow beyond
    // the baseline rectangle footprint)
    assignRoomTypes(rooms, settings);

    // 4a. "BEHIND" PLACEMENT RULES (Vault behind Throne Room/Boss, Crypt
    // behind Sanctuary, Armory behind Barracks) - needs Sanctuary/Throne
    // Room/Barracks/Boss already assigned above
    assignBehindRooms(rooms, settings);

    // 4b. RESERVE CLEAN ROOM SLOTS (Cave style only - Library is decided
    // later via graph rules, but must stay clean-edged, so a room gets
    // protected from jaggifyRooms() up front)
    reserveCleanRoomSlots(rooms, settings);

    // 4c. RESERVE + SHRINK TREASURE ROOMS (Treasure is also decided
    // later via graph rules, but needs to be small - shrunk here,
    // pre-hallway, same reasoning as 4b)
    reserveSmallTreasureRooms(rooms, grid, settings);

    // 5. GROW + RESHAPE SPECIAL ROOMS
    growRooms(grid, rooms, settings);
    reshapeRooms(grid, rooms, settings);

    // 5b. CAVE STYLE ROOM JAGGEDNESS (no-op unless settings.roomStyle
    // is "Cave" - must run before hallways so doors/walls see the final
    // jagged footprint, not the original clean one)
    jaggifyRooms(grid, rooms, settings);

    // 6. HALLWAYS (GRAPH EDGES)
    connectRooms(grid, rooms, settings);

    // 6b. FORCE "BEHIND" ADJACENCY (guarantees Vault/Crypt/Armory are
    // direct hallway-neighbors of their reference room - must run before
    // walls so any newly-forced corridor gets walled in properly)
    forceBehindConnections(grid, rooms, settings);

    // 7. WALLS
    buildWalls(grid);

    // 7b. FILL ENCLOSED HOLES (interior pockets fully surrounded by
    // rooms/hallways that buildWalls' 1-cell border pass doesn't reach)
    fillEnclosedHoles(grid);

    console.log("=== ROOM TYPE COUNTS (AFTER ASSIGN) ===");
    console.log(
      rooms.reduce((acc, r) => {
        acc[r.type] = (acc[r.type] || 0) + 1;
        return acc;
      }, {})
    );

    console.log("ROOM TYPES:", rooms.map(r => r.type));

    // 8. GRAPH PREP
    const entrance = rooms.find(r => r.type === "Entrance");
    const allBosses = rooms.filter(r => r.type === "Boss");

    const distances = bfsDistances(rooms, entrance);

    for (const room of rooms) {
      room.depth = distances[room.id] ?? 999;
    }

    // With multiple Boss rooms, treat the farthest one (by actual
    // hallway hop count from Entrance) as the "main" boss for critical
    // path purposes - other Boss rooms still exist as secondary
    // encounters, just outside the critical-path system. Array order
    // (what rooms.find() would give) has no real meaning here, since it
    // just reflects generation order, not distance.
    let boss = null;
    if (allBosses.length > 0) {
      boss = allBosses.reduce((farthest, b) => {
        const bDepth = distances[b.id] ?? -1;
        const farthestDepth = distances[farthest.id] ?? -1;
        return bDepth > farthestDepth ? b : farthest;
      }, allBosses[0]);
    }

    // 9. CRITICAL PATH (SAFE)
    let criticalPath = [];

    if (entrance && boss) {
      criticalPath = getPathToRoom(rooms, entrance, boss);
    }

    // 10. GRAPH TAGGING
    applyGraphLogic(rooms, criticalPath);

    // 10b. GRAPH-BASED TYPE ASSIGNMENT (Trap, Treasure, Shop, Library -
    // needs the graph/critical path data that just became available
    // above)
    assignGraphBasedTypes(rooms, settings, entrance, boss);

    // 11. GRID ENRICHMENT
    applyRoomTypesToGrid(grid, rooms);

    // 12. DOORS + WALL SEALING (needs roomId, so runs after enrichment)
    const boundaries = findRoomHallBoundaries(grid);
    const { doors, seals } = selectDoors(boundaries);

    // 12b. FRONT ENTRANCE DOOR (marks the way in from outside the map,
    // independent of hallways - only needs the Entrance room's position)
    const frontDoor = findFrontEntranceDoor(entrance, settings);

    // 12c. ITEM PLACEMENT (needs every room's type fully finalized -
    // Trap/Treasure/Shop/Library just were, above - and needs real door
    // positions for patterns like libraryShelves, so this runs after
    // door detection rather than before)
    const { items, borders: itemBorders } = placeRoomItems(rooms, grid, entrance, doors);

    console.log("=== ROOM TYPE COUNTS (BEFORE RENDER) ===");
    console.log(
      rooms.reduce((acc, r) => {
        acc[r.type] = (acc[r.type] || 0) + 1;
        return acc;
      }, {})
    );

    // 13. RENDER
    paintGrid(map, grid, rooms, settings, doors, seals, frontDoor, items, itemBorders);

    // 14. LEGEND (written onto the same sheet, to the right of the map)
    populateLegend(map, rooms, settings);

  } catch (err) {

    console.log("GENERATION FAILED:", err.message);
    if (err.stack) console.log(err.stack);

    if (map) {
      try {
        map.setName("FAILED - " + map.getName());
      } catch (renameErr) {
        // Best-effort - a naming collision or similar shouldn't crash
        // the error handler itself.
        console.log("Could not rename failed sheet:", renameErr.message);
      }
    }

    writeGenerationStatus(
      "⚠ Generation failed: " + err.message +
      (map ? " (partial sheet marked FAILED - safe to delete)" : "")
    );
  }
}