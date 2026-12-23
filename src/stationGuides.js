import { englishDirection, locationLabel } from "./i18n/stationLocations.js";
import { englishStationLabel, englishStationSearchNames, normalizeEnglishStation } from "../server/stationLabels.js";
import directory from "./metroDirectory.json" with { type: "json" };
import { normalizeStationName } from "./routeModel.js";
import { adjacentStations, directionNeighbor } from "./subwayNetwork.js";
import { elevatorSigns } from "./elevatorSigns.js";
import { directionGroups, facilityRole } from "./elevatorPresentation.js";
import { selectDirectionalElevators } from "./elevatorDirection.js";
import stationNames from "../server/seoulStationNames.js";
import { disputedPlatformDoor } from "./fieldDisputes.js";

export function guideStation(value) {
  const name = normalizeStationName(value);
  if (!/[a-z]/i.test(name) || Object.hasOwn(directory,name)) return name;
  const key = normalizeEnglishStation(name);
  const matches = Object.keys(stationNames).filter(k =>
    englishStationSearchNames(k).includes(key));
  return matches.length === 1 ? matches[0] : name;
}

export function stationLabel(name, language, t) {
  const station = normalizeStationName(name);
  return language === "en" && englishStationLabel(station) || t("station.title",{station});
}

function rank(level) {
  if (level === "BM") return -.5;
  if (/^B\d+$/.test(level)) return -Number(level.slice(1));
  if (/^\d+F$/.test(level)) return Number(level.slice(0,-1));
  return NaN;
}

// The installation list gives endpoints. A service report can name additional
// landings (e.g. B3-B2-B1). Never fill in floors omitted by the operator.
export function servedLevels(section) {
  const floors=section?.trim().toUpperCase().split(/\s*[-–~↔]\s*/).map(f=>/^(?:지상|1층|F1)$/.test(f) ? "1F" : f) || [];
  if (floors.length<2 || floors.some(f=>!Number.isFinite(rank(f)))) return [];
  if (rank(floors[0])>rank(floors.at(-1))) floors.reverse();
  return floors.every((f,i)=>!i || rank(f)>rank(floors[i-1])) ? floors : [];
}

// Only split a location when every part identifies a direction and door.
// Commas can also be part of a single location such as "between exits 1,2".
function directions(place,line,station) {
  const parts = place.split(/[,，]/).map(text=>{
    // Leave unusual or ambiguous codes as printed on the source sign.
    const match = text.trim().match(/^(.+?)\s*방면\s*\(?([1-9]|10)-([1-4])\)?$/);
    if (!match) return null;
    const [,printed,car,number] = match;
    // The installation file sometimes includes this line's number after
    // the station name. The live feed often omits it, e.g. 동대문(4).
    const suffix="("+line+")";
    const label=printed.endsWith(suffix) ? printed.slice(0,-suffix.length).trim() : printed;
    const direction=directionNeighbor(station,line,label);
    if (!adjacentStations(station,line).includes(direction)) return null;
    if (disputedPlatformDoor(station,line,direction,car+"-"+number)) return null;
    return {direction,car,number,door:car+"-"+number};
  });
  if (!parts.every(Boolean) || new Set(parts.map(p=>p.direction)).size !== parts.length) return [];
  return parts;
}

function exitNumber(place) {
  return place.trim().match(/^(\d+(?:-\d+)?)번?\s*(?:출구|출입구)\s*측?$/)?.[1];
}

// Shared lifts are signed either between two numbers or near the pair.
// A shared sign doesn't mean both stair entrances have their own elevator.
export function sharedExits(place) {
  const match=place?.match(/^(\d+)\s*,\s*(\d+)번\s*(?:출입구|출구)\s*(사이|측)$/);
  if (match) return {a:match[1],b:match[2],near:match[3]==="측"};
}

function equipmentMatch(record, facility) {
  // The older lines have separate internal and external numbering. On later
  // lines the inventory uses one numeric ID for the entire station/line.
  const reported = facility.name?.match(/(내부|외부)\s*(?:엘리베이터|E\/L)?\s*#?\s*(\d+)(?:호기)?$/u);
  if (!reported) return null;
  return record.id === reported[2] || record.id.replace("#", "") === reported[1] + reported[2];
}

function sameLocation(record, facility) {
  if (record.line !== String(facility.line) || !facility.location) return false;
  const floors=servedLevels(facility.section);
  if (!floors.length || floors[0]!==record.lower || floors.at(-1)!==record.upper) return false;
  const place = facility.location.trim();
  const identity = equipmentMatch(record, facility);
  if (identity === false) return false;
  if (record.place.replaceAll("출입구", "출구") === place.replaceAll("출입구", "출구")) return true;
  // Taereung Line 7 names the same shaft by its platform door in the
  // inventory and by Exit 2 in the operating report. Require both endpoints.
  if (record.station==="태릉입구" && record.line==="7" && record.id==="2" &&
    record.lower==="B4" && record.upper==="1F" && place.replaceAll(" ","")==="2번출입구")
    return !facility.name || (facility.name.includes(record.station) && /외부\s*2(?:호기)?$/.test(facility.name));
  if (record.exit) return record.exit === exitNumber(place);
  const pair=sharedExits(record.place);
  if (pair) {
    const reported=sharedExits(place);
    return reported?.a===pair.a && reported.b===pair.b && reported.near===pair.near;
  }
  // A corridor may be identified by the lines it connects in one file
  // and directional landmarks in the other. Require matching ID and floors.
  if (identity && /환승통로|연결통로/.test(record.place) && facilityRole(facility)==="corridor") return true;
  // In DDP and Cheonggu the installation sheet names the intermediate hall.
  // The operating report also identifies the platform landing on this ride.
  if (identity && facilityRole(facility)==="platform" && (
    (record.station==="동대문역사문화공원" && record.line==="5" && record.id==="2") ||
    (record.station==="청구" && record.line==="6" && ["2","3"].includes(record.id))
  )) return true;
  const signs = directions(place,record.line,record.station);
  const shared = signs.filter(sign=>record.signs.some(other=>other.direction === sign.direction));
  // With matching equipment, endpoints and direction, the current sign can
  // supersede an old inventory door. A direction alone is insufficient.
  if (shared.length && identity) return true;
  return shared.length > 0 && shared.every(sign=>record.signs.some(other=>
    other.direction === sign.direction && other.door === sign.door));
}

export function stationElevators(name, facilities = []) {
  const station = guideStation(name);
  // The room list uses Jayang. The Line 7 lift inventory still uses its
  // previous name, Ttukseom Resort. Line 2 Ttukseom is a different stop.
  const inventory = directory[station]?.lifts ||
    (station==="불암산" ? directory.당고개?.lifts : null) || [];
  const rows = station==="자양" && !inventory.length
    ? directory.뚝섬유원지?.lifts.filter(([line])=>line==="7") || [] : inventory;
  const records = rows.map(([line,id,raw,levels]) => {
    const place = raw.trim();
    const floors=servedLevels(levels);
    const lower=floors[0],upper=floors.at(-1);
    return {station,line,id,place,levels,lower,upper,exit:exitNumber(place),signs:directions(place,line,station),
      street: upper === "1F" && /출구|출입구/.test(place),
      english: englishStationLabel(station,line)};
  }).sort((a,b)=>Number(a.line)-Number(b.line) || Number(a.street)-Number(b.street) ||
    (a.exit || "").localeCompare(b.exit || "", "en", {numeric:true}));
  // Keep ambiguous reports separate. A shared exit number or lift ID alone
  // isn't enough to assign an operating status.
  const candidates = facilities.map(f=>records.filter(r=>sameLocation(r,f)));
  const remaining = facilities.filter((facility,i)=>{
    const [record] = candidates[i];
    if (candidates[i].length !== 1 || candidates.some((other,j)=>i!==j && other.includes(record))) return true;
    record.facility = facility;
    if (facilityRole(facility) === "platform") {
      const signs = directions(facility.location,record.line,station);
      const readings = elevatorSigns(facility,{station});
      for (const sign of signs) {
        const reading = readings.find(s=>s.direction===sign.direction);
        if (!reading?.door) continue;
        const [car,number] = reading.door.split("-");
        const current = { direction:sign.direction, door:reading.door, car, number };
        const index = record.signs.findIndex(s=>s.direction===sign.direction);
        const prior = index === -1 ? null : record.signs[index];
        if (reading.alternative || (prior?.door && prior.door !== reading.door)) {
          current.conflict = true;
          current.alternative = reading.alternative || prior?.door;
        }
        if (index === -1) record.signs.push(current);
        else record.signs[index] = current;
      }
    }
    return false;
  });
  // Supply the same evidence to the illustrated route as the text card.
  // Unmatched reports are still meaningful: a single static sign must not
  // override an ambiguous live direction or a newer door number.
  for (const line of new Set(facilities.map(f=>String(f.line)))) {
    const reports = facilities.filter(f=>String(f.line)===line && facilityRole(f)==="platform");
    const unassigned = remaining.filter(f=>String(f.line)===line && f.operating === false);
    for (const record of records) {
      if (record.line !== line) continue;
      record.platformReports = reports;
      if (record.facility) continue;
      // When equipment IDs and signs disagree, an outage could refer to
      // either lift. Do not assign a confirmed status to either candidate.
      record.possibleOutage = unassigned.some(f=>{
        const floors = servedLevels(f.section);
        if (!floors.length || floors[0]!==record.lower || floors.at(-1)!==record.upper) return false;
        return equipmentMatch(record, f) || elevatorSigns(f, {station}).some(sign=>
          record.signs.some(other=>other.direction===sign.direction));
      });
      for (const sign of record.signs) {
        const related = reports.flatMap(f=>elevatorSigns(f, {station})).filter(s=>s.direction===sign.direction);
        if (related.some(s=>s.door && s.door!==sign.door)) sign.conflict = true;
      }
    }
  }
  return {records,remaining};
}

export function guideChoices(records) {
  return records.flatMap(r=>(r.signs.length ? r.signs : [null]).map(sign=>({
    ...r, sign, key:[r.line,r.id,sign?.direction,sign?.door].join("|"),
  })));
}

// A trip's previous stop identifies the opposite direction only on a
// two-direction line. Keep more complex junctions user-selectable.
export function arrivalChoice(choices, previousStation) {
  const previous = normalizeStationName(previousStation);
  const directions = new Set(choices.filter(c=>c.sign).map(c=>normalizeStationName(c.sign.direction)));
  if (directions.size === 2 && directions.has(previous)) {
    const matches=choices.filter(c=>c.sign && normalizeStationName(c.sign.direction) !== previous);
    if (matches.length===1) return matches[0];
  }
}

// A transfer has two contexts. Each side gets its own direction cue, and
// the boarding ride runs toward the platform even at elevated stations.
export function tripLift(choices, line, {previousStation,nextStation,fromLine,toLine}={}) {
  const options=choices.filter(o=>o.line===line);
  const leaving=!!nextStation && (!toLine || line===toLine);
  const platform = options[0]?.platformReports;
  if (platform) {
    const station = options[0].station;
    const context = { station, line, ...(leaving ? {nextStation} : {previousStation}) };
    const selected = selectDirectionalElevators(platform, context);
    if (selected.status !== "matched") return;
    const groups = directionGroups(selected.facilities, context);
    if (groups.length !== 1 || groups[0].doors.length !== 1 || groups[0].rows.length !== 1) return;
    const matches = options.filter(o=>o.sign && o.facility &&
      o.sign.direction===selected.direction && o.sign.door===groups[0].doors[0]);
    return matches.length===1 && !matches[0].sign.conflict ? matches[0] : undefined;
  }
  if (leaving) {
    const matches=options.filter(o=>o.sign && normalizeStationName(o.sign.direction)===normalizeStationName(nextStation));
    if (matches.length===1) return matches[0];
    return;
  }
  if (previousStation && (!fromLine || line===fromLine)) return arrivalChoice(options,previousStation);
}

export function preferredLift(choices,line,journey) {
  const first=choices.find(c=>c.line===line && !c.street) || choices.find(c=>c.line===line);
  if (!first || (!journey && !first.sign?.conflict && !first.possibleOutage)) return first;
  const matched=tripLift(choices,line,journey);
  if (matched && !matched.sign?.conflict) return matched;
  if (!first.possibleOutage && !first.sign && !choices.some(c=>c.line===line && c.sign)) return first;
  // Leave the actual sign selectable. Do not pick an arbitrary car when a
  // station has only one direction recorded or the stop list is incomplete.
  return { station:first.station,english:first.english,line,key:"",unconfirmed:true };
}

export function startsDown(lift, journey, platformFloor) {
  if (!journey) return false;
  const boarding=journey.departure || journey.toLine===lift.line;
  if (lift.exit || lift.street || (lift.lower==="1F" && lift.place?.includes("출구")))
    return Boolean(boarding) === (lift.upper==="1F");
  if (!lift.sign) return false;
  const platformAbove=platformFloor ? platformFloor===lift.upper : /^\d+F$/.test(lift.upper) && lift.upper!=="1F";
  return Boolean(boarding)!==platformAbove;
}

export function availableGuides(records, line) {
  return records.filter(r=>r.lower && r.lower !== r.upper && (line === undefined || r.line === line));
}

export function stationGuides(name, line) {
  return availableGuides(stationElevators(name).records,line);
}

// Only put a train downstairs where a door sign identifies an underground
// platform ride. A floor pair alone can also describe a transfer passage.
export function guideLayout(lift) {
  if (lift.street) return "street";
  if (lift.sign && lift.lower.startsWith("B") && (lift.upper.startsWith("B") || lift.upper === "1F")) return "platform";
  return "indoor";
}

export function liftLabel(lift, sign, language, t) {
  if (sign) {
    const station = normalizeStationName(sign.direction);
    const english = englishDirection(station,lift.line);
    return t("stationTrip.signDirection", {station: language === "en" && english || sign.direction});
  }
  if (lift.exit) return t("guide.exit",{exit:lift.exit});
  const pair=sharedExits(lift.place);
  if (pair) return t(pair.near ? "diagram.nearPair" : "diagram.between",pair);
  if (/방면/u.test(lift.place)) return t("elevator.directionUnverified");
  return locationLabel(lift.place,language);
}
