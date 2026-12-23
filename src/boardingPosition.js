import { selectDirectionalElevators } from "./elevatorDirection.js";
import { elevatorSigns } from "./elevatorSigns.js";
import { groupFacilities } from "./elevatorPresentation.js";
import { normalizeStationName, subwayLine, stopKey } from "./routeModel.js";
import { stationElevators } from "./stationGuides.js";

// A boarding position belongs to the station where this train ride ends.
// A platform-access lift at the departure station is a separate instruction.
export function boardingPosition(leg, elevatorData = {}, { requireSnapshotAgreement = false } = {}) {
  const line = subwayLine(leg);
  const station = normalizeStationName(leg?.end?.name);
  const stops = Array.isArray(leg?.stops) ? leg.stops : [];
  const previousStation = stops.length > 1 ? stops.at(-2) : leg?.start?.name;
  if (!line || !station || !previousStation) return { status: "unverified", station, line, doors: [] };

  const result = elevatorData[stopKey(station, line)];
  const facilities = (result?.facilities || []).filter(f => !f.line || f.line === line);
  const platform = groupFacilities(facilities).platform;
  if (!platform.length) return { status: "missing", station, line, doors: [] };

  const selected = selectDirectionalElevators(platform, { station, line, previousStation });
  if (selected.status !== "matched") return { status: "unverified", station, line, doors: [] };

  const corroborated = requireSnapshotAgreement
    ? stationElevators(station, facilities).records.filter(record => record.facility)
    : [];

  const doors = new Set();
  let conflicting = false;
  for (const facility of selected.facilities) {
    if (facility.operating !== true) continue;
    const signs = elevatorSigns(facility, { station, line });
    for (const sign of signs) {
      if (requireSnapshotAgreement) {
        const record = corroborated.find(item => item.facility.id === facility.id && item.line === line);
        const snapshotSign = record?.signs.find(item => item.direction === sign.direction);
        if (!snapshotSign || snapshotSign.conflict || snapshotSign.door !== sign.door) {
          conflicting = true;
          continue;
        }
      }
      if (sign.alternative) {
        conflicting = true;
      }
      if (sign.door) doors.add(sign.door);
    }
  }
  const options = [...doors];
  return {
    status: conflicting ? "conflict" : options.length === 1 ? "candidate" : options.length > 1 ? "multiple" : "unverified",
    station, line, direction: selected.direction, doors: options,
    // Neither the source record nor the transit route verifies the train set's door layout.
    trainCompatible: false,
  };
}
