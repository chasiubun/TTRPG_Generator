const FRONT_DOOR_COLOR = "#FFFFFF"; // distinct from regular doors (brown) and every room/tile color

/**
 * Finds the cell on the Entrance room's boundary that faces the nearest
 * map edge, and marks it as the "front door" - the way into the dungeon
 * from outside, independent of any hallway.
 *
 * Works purely off the entrance room's position relative to the map
 * dimensions, so it can run any time after Entrance is assigned - no
 * dependency on hallways, walls, or doors.
 *
 * Returns { x, y, side } or null if there's no Entrance room.
 */
function findFrontEntranceDoor(entrance, settings) {

  if (!entrance) return null;

  const distToLeft = entrance.x;
  const distToRight = settings.width - (entrance.x + entrance.w);
  const distToTop = entrance.y;
  const distToBottom = settings.height - (entrance.y + entrance.h);

  const minDist = Math.min(distToLeft, distToRight, distToTop, distToBottom);

  const midX = Math.floor(entrance.x + entrance.w / 2);
  const midY = Math.floor(entrance.y + entrance.h / 2);

  if (minDist === distToTop) {
    return { x: midX, y: entrance.y, side: "top" };
  }
  if (minDist === distToBottom) {
    return { x: midX, y: entrance.y + entrance.h - 1, side: "bottom" };
  }
  if (minDist === distToLeft) {
    return { x: entrance.x, y: midY, side: "left" };
  }
  return { x: entrance.x + entrance.w - 1, y: midY, side: "right" };
}

/**
 * Renders the front door. Reuses drawBoundaryBorders() from Doors.gs,
 * wrapping the single entry in an array since that helper expects a list.
 */
function drawFrontEntranceDoor(map, frontDoor) {

  if (!frontDoor) return;

  drawBoundaryBorders(map, [frontDoor], FRONT_DOOR_COLOR, SpreadsheetApp.BorderStyle.SOLID_THICK);

  console.log("FRONT DOOR PLACED:", frontDoor);
}