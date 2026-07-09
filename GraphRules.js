/**
 * Assigns room types that depend on the actual hallway graph and
 * critical path - data that doesn't exist until AFTER connectRooms(),
 * bfsDistances(), and applyGraphLogic() have all run.
 *
 * Only operates on rooms still labeled "Normal": Entrance, Boss, and
 * every other special type (shape-impacting ones, plus Vault/Crypt/
 * Armory via their "behind" rules) were already claimed earlier in the
 * pipeline, since those need to exist before hallways are drawn - for
 * grow/reshape safety, and so the forced "behind" connections land
 * before walls are built. See Roomstyle.gs and BehindRooms.gs.
 *
 * Current rules:
 *   Trap     - must be on the critical path
 *   Treasure - must be off the critical path
 *   Shop     - within 2 hops of Entrance AND off the critical path
 *   Library  - at least half the map's max depth from Entrance
 *
 * Rules run in roughly most-constrained-first order, so tighter
 * requirements get first pick of the pool while it's still large. If a
 * rule can't find enough matching rooms, it falls back to filling the
 * remainder randomly from whatever's left, so the requested count is
 * still met wherever possible - logged to the console either way.
 *
 * Treasure and Library both use preferredFlag: their room size/shape
 * has to be decided pre-hallway (Treasure shrunk to "small" tier by
 * reserveSmallTreasureRooms(), Library protected from Cave-style
 * jaggedness by reserveCleanRoomSlots()), but their actual TYPE isn't
 * known until this function runs. Both pre-flag a set of candidate
 * rooms up front; here, each searches its own flagged set first, only
 * falling back to the general pool if it truly runs out. If nothing in
 * the pool has the flag at all (e.g. Library outside Cave style, where
 * protectedShape never gets set), the restriction is skipped entirely
 * rather than logging a misleading "ran out" message.
 */
function assignGraphBasedTypes(rooms, settings, entrance, boss) {

  if (!entrance) return;

  let pool = rooms.filter(r => r.type === "Normal");

  const maxDepth = rooms.reduce((max, r) => Math.max(max, r.depth || 0), 0);

  const isCritical = r => !!(r.tags && r.tags.includes("critical"));
  const hopsFromEntrance = r => (r.depth !== undefined ? r.depth : 999);

  const rules = [
    {
      type: "Trap",
      countKey: "trapCount",
      matches: r => isCritical(r)
    },
    {
      type: "Treasure",
      countKey: "treasureCount",
      matches: r => !isCritical(r),
      preferredFlag: "treasureReserved"
    },
    {
      type: "Shop",
      countKey: "shopCount",
      matches: r => hopsFromEntrance(r) <= 2 && !isCritical(r)
    },
    {
      type: "Library",
      countKey: "libraryCount",
      matches: r => hopsFromEntrance(r) >= maxDepth / 2,
      preferredFlag: "protectedShape"
    }
  ];

  for (const rule of rules) {

    const count = settings[rule.countKey] || 0;
    if (count === 0) continue;

    const hasAnyPreferred = !!rule.preferredFlag && pool.some(r => r[rule.preferredFlag]);
    const searchPool = hasAnyPreferred ? pool.filter(r => r[rule.preferredFlag]) : pool;

    const matching = searchPool.filter(rule.matches);
    const chosen = [];

    // Prefer whichever matching candidate currently has the fewest
    // special-type neighbors, as a tiebreak - hallways are already
    // fixed by this point, so this can't guarantee a Normal-only
    // neighborhood the way the pre-hallway topology bias can, but it
    // still steers away from clustering wherever a choice exists.
    for (let i = 0; i < count && matching.length > 0; i++) {
      const picked = pickLeastClustered(matching, rooms);
      if (picked) chosen.push(picked);
    }

    if (chosen.length < count) {
      console.log(
        rule.type + ": only found " + chosen.length + " of " + count +
        " requested rooms matching its rule - filling the rest from " +
        (hasAnyPreferred ? "the reserved pool" : "the general pool") + "."
      );

      const remaining = searchPool.filter(r => !chosen.includes(r));
      for (let i = chosen.length; i < count && remaining.length > 0; i++) {
        const picked = pickLeastClustered(remaining, rooms);
        if (picked) chosen.push(picked);
      }
    }

    if (chosen.length < count && hasAnyPreferred) {
      console.log(
        rule.type + ": ran out of reserved rooms (" + chosen.length + " of " +
        count + ") - falling back to the general pool."
      );

      const generalRemaining = pool.filter(r => !chosen.includes(r));
      for (let i = chosen.length; i < count && generalRemaining.length > 0; i++) {
        const picked = pickLeastClustered(generalRemaining, rooms);
        if (picked) chosen.push(picked);
      }
    }

    for (const room of chosen) {
      room.type = rule.type;
    }

    pool = pool.filter(r => !chosen.includes(r));
  }
}

/**
 * Counts how many of a room's current hallway-neighbors are already a
 * special type (see isSpecialType() in Roomstyle.gs).
 */
function countSpecialNeighbors(room, rooms) {

  const roomMap = buildRoomMap(rooms);
  let count = 0;

  for (const neighborId of room.connections) {
    const neighbor = roomMap[neighborId];
    if (neighbor && isSpecialType(neighbor.type)) {
      count++;
    }
  }

  return count;
}

/**
 * Picks (and removes) whichever room in `list` currently has the fewest
 * special-type neighbors, breaking ties randomly among whoever's tied
 * for the minimum - so this still varies run to run rather than always
 * picking the same "best" room deterministically.
 */
function pickLeastClustered(list, rooms) {

  if (list.length === 0) return undefined;

  let minScore = Infinity;
  for (const room of list) {
    const score = countSpecialNeighbors(room, rooms);
    if (score < minScore) minScore = score;
  }

  const bestCandidates = list.filter(r => countSpecialNeighbors(r, rooms) === minScore);
  const chosenRoom = bestCandidates[Math.floor(Math.random() * bestCandidates.length)];

  const originalIndex = list.indexOf(chosenRoom);
  list.splice(originalIndex, 1);

  return chosenRoom;
}