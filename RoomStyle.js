const ROOM_COLORS = {
  Entrance: "#A0A0A0",      // gray - start
  Normal: "#CCCCCC",        // light gray - filler
  Boss: "#FF4D4D",          // red - end goal
  Treasure: "#FFD700",      // gold - reward
  Shop: "#4CAF50",          // green - utility
  Trap: "#8E44AD",          // purple - hazard

  // Special types
  Stairway: "#5DADE2",      // light blue
  Sanctuary: "#F7DC6F",     // pale gold
  Library: "#A569BD",       // muted purple
  Armory: "#909497",        // steel gray
  Vault: "#B9770E",         // bronze
  "Throne Room": "#C0392B", // deep red
  Crypt: "#5D6D7E",         // slate
  Barracks: "#7D6608"       // olive brown
};

/**
 * Maps each special room type to its shape and relative size tier.
 * Types not listed here (Entrance, Normal, Boss, Treasure, Shop, Trap)
 * default to a plain rectangle at the baseline generated size.
 *
 * sizeTier:
 *   "small"  - carved down from the baseline rectangle (see getTargetSize)
 *   "medium" - resized to a square within minRoom..maxRoom
 *   "large"  - grown beyond the baseline rectangle by growRooms()
 */
const ROOM_TYPE_CONFIG = {
  Stairway:        { shape: "Circle",    sizeTier: "small" },
  Sanctuary:       { shape: "Circle",    sizeTier: "large" },
  Library:         { shape: "Rectangle", sizeTier: "medium" },
  Armory:          { shape: "Rectangle", sizeTier: "medium" },
  Vault:           { shape: "Diamond",   sizeTier: "small" },
  "Throne Room":   { shape: "Rectangle", sizeTier: "large" },
  Crypt:           { shape: "Diamond",   sizeTier: "medium" },
  Barracks:        { shape: "Rectangle", sizeTier: "large" },
  // Treasure isn't actually reshaped via this config/reshapeRooms() -
  // its type isn't known until after hallways, so it's pre-shrunk
  // separately by reserveSmallTreasureRooms() in Shapes.gs. Listed here
  // anyway so its shape/tier intent is documented in one place.
  Treasure:        { shape: "Rectangle", sizeTier: "small" }
};

function getRoomColor(type) {
  return ROOM_COLORS[type] || "#CCCCCC";
}

/**
 * True for any type that isn't Normal/Entrance/Boss - i.e. the "flavor"
 * special types (Stairway, Sanctuary, Library, Armory, Vault, Throne
 * Room, Crypt, Barracks, Trap, Treasure, Shop). Used to reduce specials
 * clustering directly next to each other - see connectHub/
 * connectBranching/connectRandom in Hallways.gs, and the clustering
 * tiebreak in GraphRules.gs.
 */
function isSpecialType(type) {
  return type !== "Normal" && type !== "Entrance" && type !== "Boss";
}

/**
 * Assigns room types. Entrance and Boss keep their original positional
 * logic (closest/farthest from origin). Stairway/Sanctuary/Throne Room/
 * Barracks are "distributed" - picked at a random position in the
 * remaining pool, since they need a non-default shape/size decided
 * before hallways are drawn.
 *
 * Vault, Crypt, and Armory are NOT here - they have "behind X" placement
 * rules that depend on Sanctuary/Throne Room/Barracks already being
 * assigned, so they're handled separately by assignBehindRooms() right
 * after this function runs - see BehindRooms.gs. Trap, Treasure, and
 * Shop are assigned later still, in assignGraphBasedTypes(), once the
 * hallway graph and critical path actually exist - see GraphRules.gs.
 *
 * This ONLY modifies room metadata - it runs BEFORE hallways are drawn,
 * so growRooms()/reshapeRooms() can safely resize rooms afterward.
 */
function assignRoomTypes(rooms, settings) {

  // reset
  for (const r of rooms) {
    r.type = "Normal";
  }

  // stable ordering based on distance from origin
  const sorted = [...rooms].sort((a, b) =>
    (a.cx * a.cx + a.cy * a.cy) - (b.cx * b.cx + b.cy * b.cy)
  );

  const entrance = sorted[0];
  if (!entrance) return;

  entrance.type = "Entrance";

  let pool = sorted.slice(1);

  // Boss rooms (farthest) - positional, unchanged
  const bossCount = Math.min(settings.bossCount, pool.length);
  for (let i = 0; i < bossCount; i++) {
    const r = pool.pop();
    if (r) r.type = "Boss";
  }

  const distributedTypes = [
    { type: "Stairway",     countKey: "stairwayCount",   fraction: null },
    { type: "Sanctuary",    countKey: "sanctuaryCount",  fraction: null },
    { type: "Throne Room",  countKey: "throneRoomCount", fraction: null },
    { type: "Barracks",     countKey: "barracksCount",   fraction: null }
  ];

  for (const spec of distributedTypes) {
    const count = settings[spec.countKey] || 0;

    for (let i = 0; i < count && pool.length > 0; i++) {
      const index = spec.fraction !== null
        ? Math.floor(pool.length * spec.fraction)
        : Math.floor(Math.random() * pool.length);

      const r = pool.splice(index, 1)[0];
      if (r) r.type = spec.type;
    }
  }
}

/**
 * Converts room rectangles into roomId-mapped grid cells.
 * Rendering later resolves color using roomMap.
 *
 * Works unchanged for non-rectangular rooms: it only enriches cells that
 * are still TILE.ROOM, and reshapeRooms()/jaggifyRooms() have already
 * cleared any cells outside the room's actual shape back to TILE.EMPTY.
 */
function applyRoomTypesToGrid(grid, rooms, settings) {

  for (const room of rooms) {

    for (let y = room.y; y < room.y + room.h; y++) {
      for (let x = room.x; x < room.x + room.w; x++) {

        if (grid[y] && grid[y][x] === TILE.ROOM) {
          grid[y][x] = {
            roomId: room.id
          };
        }

      }
    }
  }
}