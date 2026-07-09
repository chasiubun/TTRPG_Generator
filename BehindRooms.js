/**
 * Handles the "behind" placement rules:
 *   Vault   - behind Throne Room (or Boss, if no Throne Room this run)
 *   Crypt   - behind Sanctuary
 *   Armory  - behind Barracks
 *
 * "Behind" means: farther from Entrance than the reference room, along
 * roughly the same line from Entrance through that reference room - see
 * pickBehindRoom() for the actual geometry.
 *
 * Must run AFTER assignRoomTypes() (Sanctuary/Throne Room/Barracks, plus
 * Entrance/Boss, need to already be assigned - this is where the
 * reference positions come from) and BEFORE growRooms()/reshapeRooms()
 * (this only sets room.type - the existing shape/size pipeline picks
 * each one up automatically via ROOM_TYPE_CONFIG, exactly like any other
 * special type).
 *
 * Each claimed room is tagged room.behindOf = <reference room id>, which
 * forceBehindConnections() (below) uses after hallways are drawn to
 * guarantee actual direct adjacency, regardless of what the layout's
 * normal topology algorithm already connected.
 */
function assignBehindRooms(rooms, settings) {

  const entrance = rooms.find(r => r.type === "Entrance");
  if (!entrance) return;

  const boss = pickFarthestBoss(rooms.filter(r => r.type === "Boss"), entrance);
  const throneRoom = rooms.find(r => r.type === "Throne Room");
  const sanctuary = rooms.find(r => r.type === "Sanctuary");
  const barracks = rooms.find(r => r.type === "Barracks");

  const behindRules = [
    { type: "Vault", countKey: "vaultCount", reference: throneRoom || boss },
    { type: "Crypt", countKey: "cryptCount", reference: sanctuary },
    { type: "Armory", countKey: "armoryCount", reference: barracks }
  ];

  for (const rule of behindRules) {

    const count = settings[rule.countKey] || 0;
    if (count === 0) continue;

    if (!rule.reference) {
      console.log(
        rule.type + ": no reference room available this run (its " +
        "\"behind\" target wasn't generated) - falling back to a random room."
      );
    }

    for (let i = 0; i < count; i++) {

      const pool = rooms.filter(r => r.type === "Normal");
      if (pool.length === 0) break;

      let chosen = rule.reference ? pickBehindRoom(pool, entrance, rule.reference) : null;

      if (!chosen) {
        chosen = pool[Math.floor(Math.random() * pool.length)];
      }

      chosen.type = rule.type;

      if (rule.reference) {
        chosen.behindOf = rule.reference.id;
      }
    }
  }
}

/**
 * Picks whichever Boss room is farthest from Entrance (straight-line
 * distance) as the "main" one - consistent with the same choice made
 * for critical path purposes in Code.gs, just using distance instead of
 * BFS hop count, since hallways don't exist yet at this point in the
 * pipeline. With a single Boss this is just that Boss; with none,
 * returns null.
 */
function pickFarthestBoss(bosses, entrance) {

  if (bosses.length === 0) return null;
  if (!entrance) return bosses[0];

  return bosses.reduce((farthest, b) => {
    const bDist = (b.cx - entrance.cx) ** 2 + (b.cy - entrance.cy) ** 2;
    const farthestDist = (farthest.cx - entrance.cx) ** 2 + (farthest.cy - entrance.cy) ** 2;
    return bDist > farthestDist ? b : farthest;
  }, bosses[0]);
}

/**
 * Finds a candidate room positioned "behind" the reference room: its
 * projection onto the Entrance -> reference direction is farther than
 * the reference room's own projection, meaning it continues past the
 * reference room rather than just being far from Entrance in some
 * unrelated direction. Returns null if nothing in the pool qualifies.
 */
function pickBehindRoom(pool, entrance, reference) {

  const refVecX = reference.cx - entrance.cx;
  const refVecY = reference.cy - entrance.cy;
  const refLen = Math.sqrt(refVecX * refVecX + refVecY * refVecY) || 1;

  const candidates = [];

  for (const room of pool) {

    const vecX = room.cx - entrance.cx;
    const vecY = room.cy - entrance.cy;

    const projection = (vecX * refVecX + vecY * refVecY) / refLen;

    if (projection > refLen) {
      candidates.push(room);
    }
  }

  if (candidates.length === 0) return null;

  return candidates[Math.floor(Math.random() * candidates.length)];
}

/**
 * Guarantees every "behind" room (tagged room.behindOf) is a direct
 * hallway-neighbor of its reference room, regardless of what the
 * layout's normal topology algorithm (Hub, Loop, etc.) already
 * connected - those algorithms have no awareness of room types, so
 * relying on them alone would rarely produce genuine adjacency.
 *
 * Must run AFTER connectRooms() (needs room.connections to check
 * against) and BEFORE buildWalls() (so any newly-forced corridor gets
 * properly walled in, not left with bare edges).
 */
function forceBehindConnections(grid, rooms, settings) {

  for (const room of rooms) {

    if (room.behindOf === undefined) continue;

    const reference = rooms.find(r => r.id === room.behindOf);
    if (!reference) continue;

    if (!room.connections.includes(reference.id)) {
      drawHallway(grid, reference, room, settings);
    }
  }
}