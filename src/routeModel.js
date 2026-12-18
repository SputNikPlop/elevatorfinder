import { stationAliases } from "./subwayNetwork.js";

export function normalizeStationName(name) {
  const station = String(name ?? "")
    .replace(/\([^)]*\)/g, "")
    .replace(/^지하철\s*\d+호선\s*/u, "")
    .trim()
    .replace(/역$/u, "")
    .trim();
  return Object.hasOwn(stationAliases, station) ? stationAliases[station] : station;
}

const namedLines = {
  신분당선: "Shinbundang Line",
  경의중앙선: "Gyeongui–Jungang Line",
  수인분당선: "Suin–Bundang Line",
  우이신설선: "Ui–Sinseol Line",
  김포골드라인: "Gimpo Goldline",
  서해선: "Seohae Line",
  공항철도: "Airport Railroad",
  경춘선: "Gyeongchun Line",
  경강선: "Gyeonggang Line",
  신림선: "Sillim Line",
  인천1호선: "Incheon Line 1",
  인천2호선: "Incheon Line 2",
  의정부경전철: "Uijeongbu LRT",
  에버라인: "EverLine",
};

export function subwayLine(leg) {
  const text = String(leg?.route || leg?.lane?.[0]?.route || "")
    .replace(/[\s·ㆍ]/gu, "");
  const named = Object.keys(namedLines).find(line => text.includes(line));
  if (named) return named;
  return text.match(/(\d+)호선/u)?.[1]
    || text.match(/GTX-?[A-Z]/iu)?.[0]
    || text.match(/^(?:수도권전철|지하철)?([가-힣]+(?:선|라인|철도|경전철))$/u)?.[1]
    || "";
}

export function elevatorLookupLine(line) {
  return /^\d+$/u.test(line) ? String(line) : "";
}

export function lineLabel(line, language) {
  if (!line) return language === "en" ? "Subway" : "지하철";
  if (elevatorLookupLine(line)) return language === "en" ? "Line " + line : line + "호선";
  return language === "en" && Object.hasOwn(namedLines, line) ? namedLines[line] : line;
}

export function stopKey(name, line) {
  return `${normalizeStationName(name)}|${line || ""}`;
}

export function elevatorStops(itinerary) {
  const stops = new Map();
  const legs = Array.isArray(itinerary?.legs) ? itinerary.legs : [];

  for (const leg of legs) {
    if (leg?.mode !== "SUBWAY") continue;
    const line = subwayLine(leg);
    for (const point of [leg.start, leg.end]) {
      const name = normalizeStationName(point?.name);
      if (!name) continue;
      const key = stopKey(name, line);
      if (!stops.has(key)) {
        stops.set(key, { name, line });
      }
    }
  }

  return [...stops.values()];
}

export function routeTransfers(itinerary) {
  const legs = Array.isArray(itinerary?.legs) ? itinerary.legs : [];
  const rail = legs.flatMap((leg, index) =>
    leg?.mode === "SUBWAY" ? [{ leg, index }] : []
  );

  return rail.slice(1).flatMap((next, index) => {
    const previous = rail[index];
    const station = normalizeStationName(previous.leg?.end?.name);
    const nextStart = normalizeStationName(next.leg?.start?.name);
    const fromLine = subwayLine(previous.leg);
    const toLine = subwayLine(next.leg);

    const hasNonWalkBetween = legs
      .slice(previous.index + 1, next.index)
      .some((leg) => leg?.mode !== "WALK");

    if (
      !station ||
      station !== nextStart ||
      !fromLine ||
      !toLine ||
      fromLine === toLine ||
      hasNonWalkBetween
    ) {
      return [];
    }

    return [
      {
        station,
        fromLine,
        toLine,
        fromIndex: previous.index,
        toIndex: next.index,
        previousStation:
          previous.leg?.stops?.at(-2) || previous.leg?.start?.name || "",
        nextStation: next.leg?.stops?.[1] || next.leg?.end?.name || "",
      },
    ];
  });
}

export function transferKey(transfer) {
  return [
    normalizeStationName(transfer?.station),
    transfer?.fromLine || "",
    transfer?.toLine || "",
    normalizeStationName(transfer?.previousStation),
    normalizeStationName(transfer?.nextStation),
  ].join("|");
}

export function elevatorCoverage(itinerary, elevatorData) {
  const stops = elevatorStops(itinerary);
  const data = elevatorData && typeof elevatorData === "object" ? elevatorData : {};
  const available = stops.filter(
    (stop) => data[stopKey(stop.name, stop.line)]?.status === "available"
  ).length;

  return {
    available,
    total: stops.length,
  };
}

export function minutes(seconds) {
  const numeric = Number(seconds);
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  return Math.max(1, Math.round(numeric / 60));
}

export function parseLineString(value) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return [];

  return trimmed
    .split(/\s+/)
    .map((pair) => {
      if (!pair) return null;
      const [lngRaw, latRaw] = pair.split(",");
      if (lngRaw === undefined || latRaw === undefined) return null;
      const lng = Number(lngRaw);
      const lat = Number(latRaw);
      return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
    })
    .filter(Boolean);
}

export function legPoints(leg) {
  if (!leg || typeof leg !== "object") return [];

  if (Array.isArray(leg.points) && leg.points.length > 1) {
    return leg.points.filter(
      (point) =>
        Number.isFinite(Number(point?.lat)) &&
        Number.isFinite(Number(point?.lng ?? point?.lon))
    );
  }

  const shape =
    leg.mode === "WALK"
      ? (Array.isArray(leg.steps) ? leg.steps : []).flatMap((step) =>
          parseLineString(step?.linestring)
        )
      : parseLineString(leg.passShape?.linestring);

  if (shape.length > 1) return shape;

  return [leg.start, leg.end]
    .map((point) => ({
      lat: Number(point?.lat),
      lng: Number(point?.lng ?? point?.lon),
    }))
    .filter((point) => Number.isFinite(point.lat) && Number.isFinite(point.lng));
}
