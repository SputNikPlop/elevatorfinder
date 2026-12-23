import { adjacentStations, directionNeighbor, stationId } from "./subwayNetwork.js";
import { disputedPlatformDoor } from "./fieldDisputes.js";

const normalize = value => String(value ?? "").replace(/\s+/gu, " ").trim();

// A facility name can also mention a numbered exit or a transfer between
// two lines. Only use a plausible train door, never a range of exit numbers.
export function nameDoor(name) {
  const matches = [...String(name ?? "").matchAll(
    /(?:^|[^\d-])((?:10|[1-9])-[1-4])(?![\d-]|\s*(?:번|호선|출구|출입구|층))/gu
  )];
  return matches.length === 1 ? matches[0][1] : "";
}

export function locationSegments(location) {
  const text = normalize(location);
  if (!text.includes("방면")) return text ? [text] : [];
  const clean = text
    .replace(/(?:환승\s*통로|연결\s*통로|대합실|경사형|승강장)/gu, " ")
    .replace(/\(\s*\d+\s*(?:호선)?\s*\)/gu, " ")
    .replace(/[()（）]/gu, " ");
  // Match individual signs, including the two space-separated directions
  // inside a transfer passage. Keep "between A and B" as one landmark.
  return [...clean.matchAll(
    /([가-힣A-Za-z\d]+)\s*방면\s*(?:(\d+\s*-\s*\d+)(?:\s*[,，]\s*(\d+\s*-\s*\d+)\s*사이)?)?/gu
  )].map(([, station, first, last]) => {
    const direction = station.replace(/^(?:내선순환|외선순환|내선|외선|상선|하선|\d+호선)+/u, "");
    const doors = first ? first.replaceAll(" ", "") : "";
    return direction + " 방면" + doors + (last ? ", " + last.replaceAll(" ", "") + " 사이" : "");
  });
}

export function segmentDirection(segment) {
  return stationId(segment?.match(/^(.+?)\s*방면/u)?.[1]);
}

export function elevatorSigns(facility, context = {}) {
  if (facility?.directionSigns) return facility.directionSigns;
  const station = context.station || facility?.station;
  const line = context.line || facility?.line;
  const signs = [];
  for (const segment of locationSegments(facility?.location)) {
    const printed = segmentDirection(segment);
    if (!printed) continue;
    const direction = directionNeighbor(station, line, printed);
    // A provider can put a terminus, the current station, or even a stop on
    // another line in this field. Keep its raw location visible, but do not
    // turn it into a direction-matched train-door instruction.
    if (station && line && !adjacentStations(station, line).includes(direction)) continue;
    const doors = segment.match(/\d+-\d+/gu) || [];
    const door = doors.length === 1 && /^(10|[1-9])-[1-4]$/u.test(doors[0]) ? doors[0] : "";
    const disputed = disputedPlatformDoor(station, line, direction, door);
    signs.push({ direction, printed, door: disputed ? "" : door, segment, ...(disputed && { disputed: true }) });
  }
  // An island lift may serve two directions. If the equipment name differs
  // from the installation-position field, retain the position field as
  // printed and expose the name as a conflicting alternative. Neither may
  // become a single-door command until reconciled.
  const preferred = nameDoor(facility?.name);
  if (preferred && signs[0]?.door && !signs.some(s => s.door === preferred)) {
    signs[0].alternative = preferred;
  }
  return signs;
}

export function printedSign(sign) {
  const detail = sign.door || sign.segment.split("방면")[1]?.trim() || "";
  return sign.direction + " 방면" + detail;
}
