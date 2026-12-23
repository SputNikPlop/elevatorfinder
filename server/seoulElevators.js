import { englishStationLabel, englishStationSearchNames, normalizeEnglishStation } from "./stationLabels.js";
import stationNames from "./seoulStationNames.js";
import { stationAliases } from "../src/subwayNetwork.js";
import { elevatorSigns } from "../src/elevatorSigns.js";

const SEOUL_API_BASE = "http://openapi.seoul.go.kr:8088";
const SERVICE = "SeoulMetroFaciInfo";
const PAGE_SIZE = 1000;
const CACHE_MS = 5 * 60 * 1000;

export function normalizeSeoulStation(value) {
  const name = String(value || "")
    .replace(/\([^)]*\)/gu, "")
    .replace(/^지하철\s*\d+호선/u, "")
    .trim()
    .replace(/역$/u, "");
  return Object.hasOwn(stationAliases, name) ? stationAliases[name] : name;
}

function stationLine(row) {
  const explicit = String(row.STN_NM || "").match(/\((\d+)\)\s*$/)?.[1];
  if (explicit) return explicit;
  const knownLines = Object.keys(stationNames[normalizeSeoulStation(row.STN_NM)] || {});
  return knownLines.length === 1 ? knownLines[0] : "";
}

export function selectSeoulElevators(rows, name, line) {
  const station = normalizeSeoulStation(name);
  const wantedLine = String(line || "");
  // SeoulMetroFaciInfo marks elevators as EV and escalators as ES.
  const selected = rows.filter((row) => {
    const recordedLine = stationLine(row);
    return normalizeSeoulStation(row.STN_NM) === station
      && (!wantedLine || recordedLine === wantedLine)
      && /^EV$/i.test(String(row.ELVTR_SE || "").trim());
  });

  return [...new Map(selected.map((row) => {
    const nameText = String(row.ELVTR_NM || "").trim().slice(0, 120);
    const location = String(row.INSTL_PSTN || "").trim().slice(0, 160);
    const section = String(row.OPR_SEC || "").trim().slice(0, 60);
    const statusText = String(row.USE_YN || "").trim().slice(0, 50);
    const operating = statusText === "사용가능" ? true
      : /사용불가|고장|중지|운행중단|보수|점검/.test(statusText) ? false : null;
    const id = [row.STN_CD || "", nameText, location].join("|");
    return [id, {
      id,
      name: nameText || "엘리베이터", ...(!nameText && { unnamed: true }),
      location, section, statusText, operating, line: stationLine(row),
    }];
  })).values()].slice(0, 80);
}

export function suggestStations(rows, query) {
  const search = normalizeSeoulStation(query).toLowerCase();
  const englishSearch = normalizeEnglishStation(query);
  const stations = new Set();
  for (const row of rows || []) {
    if (!/^EV$/i.test(String(row.ELVTR_SE || "").trim())) continue;
    const station = normalizeSeoulStation(row.STN_NM);
    if (station && station.length <= 29) stations.add(station);
  }

  const exact = [];
  const prefixes = [];
  const matches = [];
  const searchable = new Set([...stations, ...Object.keys(stationNames)]);
  for (const station of searchable) {
    const name = station.toLowerCase();
    const aliases = englishSearch ? englishStationSearchNames(station) : [];
    if (name === search || aliases.includes(englishSearch)) exact.push(station);
    else if (name.startsWith(search) || aliases.some(alias => alias.startsWith(englishSearch))) prefixes.push(station);
    else if (name.includes(search) || aliases.some(alias => alias.includes(englishSearch))) matches.push(station);
  }
  const candidates = exact.length ? exact : [...prefixes, ...matches];
  return candidates.slice(0, 6).map(station => {
    const englishName = englishStationLabel(station);
    return { name: `${station}역`, ...(englishName && { englishName }), ...(rows && !stations.has(station) && { noData: true }) };
  });
}

export function createSeoulElevatorClient(key, fetchImpl = fetch) {
  let cached = null;
  let pending = null;

  async function page(start, end) {
    const url = `${SEOUL_API_BASE}/${encodeURIComponent(key)}/json/${SERVICE}/${start}/${end}/`;
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error("서울시 승강기 데이터를 가져오지 못했어요.");
    const payload = await response.json().catch(() => null);
    const result = payload?.[SERVICE];
    if (!result || result.RESULT?.CODE !== "INFO-000") {
      throw new Error("서울시 승강기 데이터 응답을 확인해 주세요.");
    }
    return result;
  }

  async function load() {
    if (cached && Date.now() - cached.at < CACHE_MS) return cached.rows;
    if (!pending) {
      pending = (async () => {
        const first = await page(1, PAGE_SIZE);
        const reported = Number(first.list_total_count) || 0;
        const total = Math.min(reported, 10000);
        console.info("[SeoulMetroFaciInfo] facility count", { reported, requested: total });
        if (reported > total) console.warn("[SeoulMetroFaciInfo] truncated at", total, "of", reported);
        const starts = [];
        for (let start = PAGE_SIZE + 1; start <= total; start += PAGE_SIZE) starts.push(start);
        const rest = await Promise.all(starts.map((start) => page(start, Math.min(start + PAGE_SIZE - 1, total))));
        const rows = [first, ...rest].flatMap((part) => part.row || []);
        if (rows.length < total) console.warn("[SeoulMetroFaciInfo] incomplete response", rows.length, "of", total);
        // Inspect each downloaded snapshot only once, never log URLs or credentials.
        for (const row of rows) {
          if (row.ELVTR_SE !== "EV") continue;
          const [sign] = elevatorSigns({ name: row.ELVTR_NM, location: row.INSTL_PSTN });
          if (sign?.alternative) {
            console.warn("[SeoulMetroFaciInfo] door mismatch", {
              station: row.STN_NM, direction: sign.printed, nameDoor: sign.alternative, locationDoor: sign.door,
            });
          }
        }
        cached = { at: Date.now(), rows };
        return rows;
      })().finally(() => { pending = null; });
    }
    return pending;
  }

  return {
    find: async (name, line) => selectSeoulElevators(await load(), name, line),
    suggest: async (query) => suggestStations(await load(), query),
  };
}
