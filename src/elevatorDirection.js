import { normalizeStationName } from "./routeModel.js";

function stationId(value) {
  return normalizeStationName(value).replace(/\s+/g, "");
}

function locationSegments(location) {
  return String(location ?? "")
    .split(/[,，/·]/u)
    .map((segment) => segment.trim())
    .filter(Boolean);
}

function segmentDirection(segment) {
  const match = segment.match(/(.+?)\s*방면/u);
  if (!match) return "";

  const cleaned = match[1]
    .replace(/^(?:내선순환|외선순환|내선|외선|상선|하선)\s*/u, "")
    .replace(/^\d+호선\s*/u, "");

  return stationId(cleaned);
}

function resolveTargetDirection(directions, { nextStation, previousStation }) {
  const next = stationId(nextStation);
  if (next && directions.has(next)) {
    return next;
  }

  if (previousStation && directions.size === 2) {
    const previous = stationId(previousStation);
    if (previous && directions.has(previous)) {
      return [...directions].find((candidate) => candidate !== previous) || "";
    }
  }

  return "";
}

export function selectDirectionalElevators(facilities, context = {}) {
  const list = Array.isArray(facilities) ? facilities : [];
  if (!list.length) {
    return { status: "undirected", facilities: [], direction: "" };
  }

  const { nextStation, previousStation } = context ?? {};
  const rows = list.map((facility) => ({
    facility,
    segments: locationSegments(facility?.location),
  }));

  const directions = new Set(
    rows.flatMap(({ segments }) => segments.map(segmentDirection).filter(Boolean))
  );

  if (!directions.size) {
    return { status: "undirected", facilities: list, direction: "" };
  }

  const direction = resolveTargetDirection(directions, {
    nextStation,
    previousStation,
  });

  if (!direction) {
    return { status: "unverified", facilities: [], direction: "" };
  }

  const selected = rows.flatMap(({ facility, segments }) => {
    const matching = segments.filter(
      (segment) => segmentDirection(segment) === direction
    );
    return matching.length
      ? [{ ...facility, location: matching.join(", ") }]
      : [];
  });

  if (!selected.length) {
    return { status: "unverified", facilities: [], direction: "" };
  }

  return {
    status: "matched",
    facilities: selected,
    direction,
  };
}
