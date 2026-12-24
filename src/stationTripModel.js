import { isGroundExitFacility } from "./elevatorPresentation.js";
import { normalizeStationName, subwayLine } from "./routeModel.js";

export function hyehwaApproach(leg) {
  if (leg?.mode !== "SUBWAY" || normalizeStationName(leg.end?.name) !== "혜화" || subwayLine(leg) !== "4") return null;
  const stops = leg.stops || [];
  const previous = stops.length > 1 ? stops.at(-2) : leg.start?.name;
  if (stops.length && normalizeStationName(stops.at(-1)) !== "혜화") return "unknown";
  if (normalizeStationName(previous) === "동대문") return "hansung";
  // Only the approach from Hansung Univ. uses the Dongdaemun-bound 3-4 door cue.
  return normalizeStationName(previous) === "한성대입구" ? "dongdaemun" : "unknown";
}

export function hyehwaArrivalBriefing(leg) {
  const side = hyehwaApproach(leg);
  return side && (side === "dongdaemun" ? "full" : "lift");
}

function normalizeLookupKey(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\s*station$/i, "")
    .replace(/역$/, "")
    .trim();
}

export function stationTripOptions(routes, origin, destination) {
  const from = normalizeStationName(origin);
  const to = normalizeStationName(destination);
  if (!from || !to || !Array.isArray(routes)) return [];

  return (
    routes
      .filter((route) => {
        const legs = Array.isArray(route?.legs) ? route.legs : [];
        const rail = legs.filter((leg) => leg?.mode === "SUBWAY");
        if (
          !rail.length ||
          legs[0]?.mode !== "SUBWAY" ||
          legs.at(-1)?.mode !== "SUBWAY" ||
          legs.some((leg) => leg?.mode !== "SUBWAY" && leg?.mode !== "WALK") ||
          normalizeStationName(rail[0].start?.name) !== from ||
          normalizeStationName(rail.at(-1).end?.name) !== to
        ) {
          return false;
        }
        return rail
          .slice(1)
          .every(
            (leg, index) =>
              normalizeStationName(rail[index].end?.name) ===
              normalizeStationName(leg.start?.name)
          );
      })
      .sort(
        (a, b) => (Number(a?.totalTime) || Infinity) - (Number(b?.totalTime) || Infinity)
      )
  );
}

export function chooseStationTrip(routes, origin, destination) {
  return stationTripOptions(routes, origin, destination)[0] || null;
}

export function resolveStationQuery(input, suggestions) {
  const raw = String(input ?? "").trim();
  if (!raw) return "";

  const normalizedKo = normalizeStationName(raw);
  const needle = normalizeLookupKey(raw);
  const matches = (Array.isArray(suggestions) ? suggestions : []).filter(
    (suggestion) => suggestion?.name
  );

  const exact = matches.find((suggestion) => {
    if (normalizedKo && normalizeStationName(suggestion.name) === normalizedKo) {
      return true;
    }
    const candidates = [suggestion.name, suggestion.englishName]
      .map(normalizeLookupKey)
      .filter(Boolean);
    return needle && candidates.includes(needle);
  });

  if (exact?.name) {
    return normalizeStationName(exact.name) || exact.name.trim();
  }

  if (matches.length === 1) {
    return normalizeStationName(matches[0].name) || matches[0].name.trim();
  }

  return normalizedKo || raw;
}

export function groundElevators(result) {
  const facilities = Array.isArray(result?.facilities) ? result.facilities : [];
  const seen = new Set();
  const output = [];

  for (const facility of facilities) {
    if (!isGroundExitFacility(facility)) continue;
    const key =
      facility?.id ??
      `${facility?.line ?? ""}|${facility?.name ?? ""}|${facility?.location ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    output.push(facility);
  }

  return output;
}
