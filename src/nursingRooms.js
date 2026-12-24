import directory from "./metroDirectory.json" with { type: "json" };
import { englishStationLabel, englishStationSearchNames, normalizeEnglishStation } from "../server/stationLabels.js";
import { normalizeStationName } from "./routeModel.js";
import { locationLabel } from "./i18n/stationLocations.js";

// These two descriptions identify a gate, but omit the level. The numbered
// gates are on the concourse shown in the corresponding Line 2 drawings.
const gateLevels = { 성수:"2F", 강변:"1F" };

function roomStation(value) {
  const name=normalizeStationName(value);
  return name==="뚝섬유원지" ? "자양" : name;
}

// Seoul's nursing-room directory (OA-22737) and the office/room symbols
// on station sheets 335, 430 and 548 agree on these levels. Keep the raw
// June snapshot intact for comparison. Only change the three known entries.
const roomLevels={"옥수|3":"3F","이촌|4":"B1","강동|5":"B3"};

// Keep the operator's line and gate side with the room, even when a journey
// uses a different line. A missing fare-zone value must never mean "outside".
function room(station, [line, location, inside, viaOffice, tables]) {
  const corrected=roomLevels[station+"|"+line];
  if (corrected) location=location.replace(/^(B\d+|\d+F) /,corrected+" ");
  const english = englishStationLabel(station, line) || englishStationLabel(station);
  const floor = location.match(/^(B\d+|\d+F)\s/)?.[1] ||
    (location.startsWith("2층 ") ? "2F" : gateLevels[station]);
  return { station, line, location, inside, viaOffice, tables, english, floor,
    key: station+"|"+line,
    aliases: [...englishStationSearchNames(station), ...(station === "동대문역사문화공원" ? ["ddp"] : []),
      ...(station==="자양" ? ["ttukseomresort"] : [])] };
}

export const nursingRooms = Object.entries(directory).flatMap(([station,entry]) =>
  entry.rooms.map(row=>room(station,row)));

// The Hyehwa drawing has a nursing-room symbol beside the B1 information
// office. Keep this distinct from the directory and its equipment counts.
export const hyehwaMapRoom = { ...room("혜화", ["4","B1 고객안전실 인접"]), mapOnly:true };

export function roomDescription(room,language) {
  const description=locationLabel(room.location,language);
  if (!room.floor || description.startsWith(room.floor) || /^\d+층 /.test(description)) return description;
  return room.floor+" · "+description;
}

export function roomsForStation(station) {
  const name=roomStation(station);
  return name === "혜화" ? [hyehwaMapRoom] : nursingRooms.filter(item=>item.station === name);
}

export function findRooms({query="", line="", gate=""} = {}) {
  const name = roomStation(query).replace(/\s/g,"");
  const english = normalizeEnglishStation(query);
  const candidates = nursingRooms.filter(item=>
    (!line || item.line===line) && (!gate || item.inside === (gate==="inside")));
  // A map-only lead is available by name. Exclude it from unfiltered totals
  // and fare-side filters since neither the gate side nor service is known.
  if (name && !gate && (!line || line === "4")) candidates.push(hyehwaMapRoom);
  const matches = candidates.filter(item=>!name || item.station.includes(name) ||
    (english && item.aliases.some(alias=>alias.includes(english))));
  return matches.sort((a,b)=>score(b)-score(a));

  function score(item) {
    if (!name) return 0;
    if (item.station===name || item.aliases.includes(english)) return 2;
    return Number(item.station.startsWith(name) || item.aliases.some(alias=>alias.startsWith(english)));
  }
}
