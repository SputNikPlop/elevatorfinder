import { isGroundExitFacility } from "./elevatorPresentation.js";
import { normalizeStationName, subwayLine } from "./routeModel.js";

export function hyehwaArrivalBriefing(leg) {
  if (leg?.mode !== "SUBWAY" || normalizeStationName(leg.end?.name) !== "혜화" || subwayLine(leg) !== "4") return null;
  const stops = leg.stops || [];
  const previous = stops.length > 1 ? stops.at(-2) : leg.start?.name;
  if (stops.length && normalizeStationName(stops.at(-1)) !== "혜화") return "lift";
  // Only the approach from Hansung Univ. uses the Dongdaemun-bound 3-4 door cue.
  return normalizeStationName(previous) === "한성대입구" ? "full" : "lift";
}

export function chooseStationTrip(routes, origin, destination) {
  const from = normalizeStationName(origin);
  const to = normalizeStationName(destination);
  return (routes || []).filter((route) => {
    const legs = route.legs || [];
    const rail = legs.filter((leg) => leg.mode === "SUBWAY");
    if (!rail.length || legs[0]?.mode !== "SUBWAY" || legs.at(-1)?.mode !== "SUBWAY"
      || legs.some((leg) => leg.mode !== "SUBWAY" && leg.mode !== "WALK")
      || normalizeStationName(rail[0].start?.name) !== from
      || normalizeStationName(rail.at(-1).end?.name) !== to) return false;
    return rail.slice(1).every((leg, index) =>
      normalizeStationName(rail[index].end?.name) === normalizeStationName(leg.start?.name));
  }).sort((a, b) => (Number(a.totalTime) || Infinity) - (Number(b.totalTime) || Infinity))[0] || null;
}

export function resolveStationQuery(input, suggestions) {
  const normalized = normalizeStationName(input);
  const matches = (suggestions || []).filter((suggestion) => suggestion?.name);
  const exact = matches.find((suggestion) => normalizeStationName(suggestion.name) === normalized);
  return normalizeStationName(exact?.name || (matches.length === 1 ? matches[0].name : input));
}

export function groundElevators(result) {
  return (result?.facilities || []).filter(isGroundExitFacility);
}
