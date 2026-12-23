import { writeFileSync } from "node:fs";
import directory from "../src/metroDirectory.json" with { type: "json" };
import { elevatorSigns, locationSegments, segmentDirection } from "../src/elevatorSigns.js";
import { adjacentStations, directionNeighbor } from "../src/subwayNetwork.js";

const quote = value => `"${String(value ?? "").replaceAll('"', '""')}"`;
const header = ["station", "line", "lift_rows", "direction_labels", "valid_direction_labels", "invalid_direction_labels", "valid_door_signs", "physical_location_verified", "issues"];
const rows = [];
const anomalies = [];

for (const [station, entry] of Object.entries(directory).sort(([a], [b]) => a.localeCompare(b, "ko"))) {
  const lines = [...new Set((entry.lifts || []).map(row => row[0]))].sort((a, b) => Number(a) - Number(b));
  if (!lines.length) rows.push([station, "", 0, 0, 0, 0, 0, "no", "no snapshot elevator rows"]);
  for (const line of lines) {
    const lifts = entry.lifts.filter(row => row[0] === line);
    let labels = 0;
    let valid = 0;
    let doors = 0;
    const issues = [];
    for (const [, id, location, section] of lifts) {
      const signs = elevatorSigns({ station, line, location, section }, { station, line });
      doors += signs.filter(sign => sign.door).length;
      for (const segment of locationSegments(location)) {
        const printed = segmentDirection(segment);
        if (!printed) continue;
        labels++;
        const neighbor = directionNeighbor(station, line, printed);
        if (adjacentStations(station, line).includes(neighbor)) valid++;
        else {
          const issue = `${id}: ${printed} → ${neighbor || "unknown"}`;
          issues.push(issue);
          anomalies.push({ station, line, id, location, issue });
        }
      }
    }
    rows.push([station, line, lifts.length, labels, valid, labels - valid, doors, "no", issues.join("; ")]);
  }
}

const csv = [header, ...rows].map(row => row.map(quote).join(",")).join("\n") + "\n";
writeFileSync(new URL("../docs/station-elevator-audit.csv", import.meta.url), csv);
console.log(JSON.stringify({
  stations: Object.keys(directory).length,
  stationLines: rows.length,
  liftRows: rows.reduce((sum, row) => sum + row[2], 0),
  directionLabels: rows.reduce((sum, row) => sum + row[3], 0),
  invalidDirectionLabels: anomalies.length,
  anomalies,
}, null, 2));
