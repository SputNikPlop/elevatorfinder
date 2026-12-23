import { writeFileSync } from "node:fs";
import { loadEnv } from "vite";
import directory from "../src/metroDirectory.json" with { type: "json" };
import { createSeoulElevatorClient } from "../server/seoulElevators.js";
import { stationElevators } from "../src/stationGuides.js";

const key = loadEnv("development", process.cwd(), "").SEOUL_API_KEY;
if (!key || key.includes("PLACEHOLDER")) throw new Error("SEOUL_API_KEY is not configured locally");
const client = createSeoulElevatorClient(key);
const quote = value => `"${String(value ?? "").replaceAll('"', '""')}"`;
const header = ["station", "line", "snapshot_lifts", "live_lifts", "matched_equipment", "unmatched_live", "unmatched_snapshot", "door_disagreements", "physical_location_verified"];
const rows = [];
const details = [];

for (const [station, entry] of Object.entries(directory).sort(([a], [b]) => a.localeCompare(b, "ko"))) {
  const live = await client.find(station, "");
  const old = stationElevators(station).records;
  const compared = stationElevators(station, live);
  const lines = [...new Set(entry.lifts.map(row => row[0]))].sort((a, b) => Number(a) - Number(b));
  if (!lines.length) rows.push([station, "", 0, live.length, 0, live.length, 0, 0, "no"]);
  for (const line of lines) {
    const historic = old.filter(record => record.line === line);
    const current = compared.records.filter(record => record.line === line);
    const liveLine = live.filter(facility => facility.line === line);
    const matched = current.filter(record => record.facility);
    const unmatched = compared.remaining.filter(facility => facility.line === line);
    const changed = matched.flatMap(record => {
      const before = historic.find(item => item.id === record.id);
      return record.signs.flatMap(sign => {
        const prior = before?.signs.find(item => item.direction === sign.direction);
        return prior && prior.door !== sign.door
          ? [{ station, line, id: record.id, direction: sign.direction, snapshot: prior.door, live: sign.door }]
          : [];
      });
    });
    details.push(...changed);
    rows.push([station, line, historic.length, liveLine.length, matched.length, unmatched.length,
      historic.length - matched.length, changed.length, "no"]);
  }
}

writeFileSync(new URL("../docs/station-live-comparison.csv", import.meta.url),
  [header, ...rows].map(row => row.map(quote).join(",")).join("\n") + "\n");
console.log(JSON.stringify({
  checkedAt: new Date().toISOString(),
  stationLines: rows.length,
  liveLifts: rows.reduce((sum, row) => sum + row[3], 0),
  matchedEquipment: rows.reduce((sum, row) => sum + row[4], 0),
  unmatchedLive: rows.reduce((sum, row) => sum + row[5], 0),
  unmatchedSnapshot: rows.reduce((sum, row) => sum + row[6], 0),
  doorDisagreements: details,
  missingLiveLines: rows.filter(row => row[3] === 0).map(row => `${row[0]}|${row[1]}`),
}, null, 2));
