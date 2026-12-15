import directory from "./metroDirectory.json" with { type: "json" };
import { selectDirectionalElevators } from "./elevatorDirection.js";
import { isGroundExitFacility, servesStreetFloor } from "./elevatorPresentation.js";

export const sides = { dongdaemun: "동대문", hansung: "한성대입구" };
export const platformDoors = Object.fromEntries(Object.entries(sides).map(([side, name]) => {
  const row = directory.혜화.lifts.find(([line,, place, levels]) =>
    line === "4" && levels === "B2 ↔ B1" && place.startsWith(name));
  const door = row?.[2].match(/방면\s*(\d+-\d+)/)?.[1];
  return [side, door && { door, car: door.split("-")[0], number: door.split("-")[1], id: row[1] }];
}));

export const landmarks = {
  door: { step: "arrive", floor: "B2" },
  lower: { step: "find", floor: "B2" },
  upper: { step: "ride", floor: "B1" },
};

export function guideSteps(approach, side) {
  return (approach === "search" || approach === side) && platformDoors[side]
    ? ["arrive", "find", "ride", "street"] : ["find", "ride", "street"];
}

export function liftStatus(facilities = [], side) {
  if (!sides[side]) return "unknown";
  const platform = facilities.filter(f => !isGroundExitFacility(f) && (!f.line || String(f.line) === "4"));
  const { status, facilities: matches } = selectDirectionalElevators(platform, { nextStation: sides[side] });
  if (status !== "matched") return "unknown";
  if (matches.some(f => f.operating === false)) return "outage";
  return matches.every(f => f.operating === true) ? "working" : "unknown";
}

export function startGuide(approach) {
  const side = approach === "search" ? "dongdaemun" : approach;
  return { side, position: null, step: guideSteps(approach, side)[0], floor: null };
}

// A preview can change the camera and the lift, never the last confirmed position.
export function locate(approach, side, key) {
  const point = landmarks[key];
  if (!sides[side] || !point || !guideSteps(approach, side).includes(point.step)) return null;
  return { side, position: key, step: point.step, floor: point.floor };
}

export const streetLifts = directory.혜화.lifts
  .filter(([line,,place,levels]) => line === "4" && levels === "B1 ↔ 1F" && /^[23]번 출구/.test(place))
  .map(([,id,place]) => ({id, exit:place[0]}));

export function streetStatus(facilities = [], exit) {
  if (!streetLifts.some(l => l.exit === exit)) return "unknown";
  const matches = facilities.filter(f => {
    if (!isGroundExitFacility(f) || !servesStreetFloor(f) || (f.line && String(f.line) !== "4")) return false;
    const place = f.location || f.name || "";
    const match = place.match(/^\s*(\d+)\s*번?\s*(?:출입구|출구)/);
    return match?.[1] === exit && !/\d/.test(place.slice(match[0].length));
  });
  if (matches.some(f => f.operating === false)) return "outage";
  return matches.length && matches.every(f => f.operating === true) ? "working" : "unknown";
}

// Previewing a different exit never changes the last confirmed landmark.
export function streetView(guide, exit, confirmedFloor = null) {
  if (!streetLifts.some(l => l.exit === exit)) return null;
  const preview = { ...guide, exit, step:"street", floor:null, overview:false };
  if (!confirmedFloor) return preview;
  if (!["B1","1F"].includes(confirmedFloor)) return null;
  return { ...preview, position: confirmedFloor === "1F" ? "outside" : "lobby", positionExit:exit };
}

// Review the rider's last explicit confirmation independently of preview progress.
export function confirmedView(guide) {
  const { position, positionExit } = guide;
  if (position === "lobby" || position === "outside")
    return streetView(guide, positionExit, position === "lobby" ? "B1" : "1F");
  const anchor = landmarks[position];
  return anchor ? { ...guide, ...anchor, overview:false } : null;
}

// Only draw known segments. The walk between B1 elevators is not mapped.
export function waypointSegment({ step, side, position, exit, positionExit, overview, outage }) {
  if (overview || outage) return null;
  if (step === "street") {
    if (!streetLifts.some(l => l.exit === exit) || (position === "outside" && positionExit === exit)) return null;
    return "street";
  }
  if (!platformDoors[side]) return null;
  if (step === "ride") return position === "upper" ? null : "rise";
  if (step === "find" && position === "lower") return "rise";
  return step === "arrive" || step === "find" ? "walk" : null;
}
