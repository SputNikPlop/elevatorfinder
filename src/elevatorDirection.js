import { elevatorSigns, printedSign } from "./elevatorSigns.js";
import { adjacentStations, routeNeighbor, stationId } from "./subwayNetwork.js";

function resolveTargetDirection(directions, { station, line, nextStation, previousStation }) {
  const next = stationId(nextStation);
  if (next) {
    const toward = routeNeighbor(station, line, next);
    return directions.has(toward) ? toward : "";
  }

  const previous = routeNeighbor(station, line, previousStation);
  if (!previous) return "";
  const neighbors = adjacentStations(station, line);
  if (neighbors.length === 2 && neighbors.includes(previous)) {
    const beyond = neighbors.find(stop => stop !== previous);
    return directions.has(beyond) ? beyond : "";
  }
  // At a junction a branch train does not imply a through platform.
  // Only use the opposite sign if the incoming side is explicitly known.
  if (directions.size === 2 && directions.has(previous)) {
    return [...directions].find(candidate => candidate !== previous) || "";
  }
  return "";
}

export function selectDirectionalElevators(facilities, context = {}) {
  const list = Array.isArray(facilities) ? facilities : [];
  const line = context?.line || list[0]?.line;
  const station = context?.station || list[0]?.station;
  const rows = list.map(facility => ({
    facility, signs: elevatorSigns(facility, { station, line }),
  })).filter(row => row.signs.length);
  if (!rows.length) return { status: "undirected", facilities: list, direction: "" };

  const directions = new Set(rows.flatMap(row => row.signs.map(s => s.direction)));
  const direction = resolveTargetDirection(directions, { ...context, station, line });
  if (!direction) {
    return { status: "unverified", facilities: rows.map(row => row.facility), direction: "" };
  }

  const selected = rows.flatMap(({ facility, signs }) => {
    const matches = signs.filter(s => s.direction === direction);
    if (!matches.length) return [];
    // Keep the full sign context when narrowing a shared lift. Re-parsing
    // a single side could incorrectly apply the opposite side's name door.
    const retain = matches.some(s => s.alternative || s.disputed || s.printed !== s.direction)
      || (signs.length > 1 && /\d+-\d+/u.test(facility.name));
    return [{
      ...facility, ...(station && { station }), location: matches.map(printedSign).join(", "),
      ...(retain && { directionSigns: matches }),
    }];
  });

  return { status: "matched", facilities: selected, direction };
}
