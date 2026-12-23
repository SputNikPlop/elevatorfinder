import { elevatorSigns } from "./elevatorSigns.js";
import { englishDirection, locationLabel } from "./i18n/stationLocations.js";

const clean = text => String(text ?? "").replace(/\s+/gu, " ").trim();
const exitPattern = /출입구|출구/u;
const concoursePattern = /대합실/u;

export function isTransferFacility(facility) {
  return /환승|연결\s*통로/u.test(clean(facility?.location) + " " + clean(facility?.name));
}

function concourse(facility) {
  return concoursePattern.test(facility?.location)
    || (concoursePattern.test(facility?.name) && !/승강장/u.test(facility?.name));
}

function levels(section) {
  return clean(section).toUpperCase().split(/\s*[-–↔~,]\s*/u)
    .map(floor => /^(?:F1|지상(?:\s*1층)?|1층)$/u.test(floor) ? "1F" : floor);
}

export function servesStreetFloor(facility) {
  return levels(facility?.section).includes("1F");
}

export function isGroundExitFacility(facility) {
  // "Concourse (between exits 6 and 7)" describes an internal landing.
  if (isTransferFacility(facility) || concourse(facility)) return false;
  const text = clean(facility?.location) + " " + clean(facility?.name);
  if (exitPattern.test(text)) return true;
  // Elevated platforms can have an internal paid-area ride from 1F to 2F.
  // Do not offer that as an entrance from the street.
  if (/내부/u.test(facility?.name) && /방면/u.test(facility?.location)) return false;
  return servesStreetFloor(facility)
    || /(?:^|[^\dA-Z])(?:F1|1F|지상|1층)(?![\dA-Z])/iu.test(text);
}

export function facilityRole(facility, platformFloor) {
  if (isTransferFacility(facility)) return "corridor";
  if (concourse(facility)) return "concourse";
  if (isGroundExitFacility(facility)) return "street";
  const floors = levels(facility?.section);
  if (floors[0] === "B1" && platformFloor && !floors.includes(platformFloor)) return "concourse";
  const text = clean(facility?.location) + " " + clean(facility?.name);
  if (/방면|승강장|상선측|하선측/u.test(text)) return "platform";
  if (floors[0] === "B1" && !platformFloor) return "concourse";
  return "other";
}

export function groupFacilities(facilities, platformFloor) {
  const groups = { platform: [], concourse: [], corridor: [], street: [], other: [] };
  for (const item of Array.isArray(facilities) ? facilities : []) {
    if (item) groups[facilityRole(item, platformFloor)].push(item);
  }
  return groups;
}

export function directionLabel(direction, line, language) {
  return (language === "en" && englishDirection(direction, line)) || direction;
}

function signLabel(sign, line, language) {
  const direction = directionLabel(sign.direction, line, language);
  return language === "en" ? "Toward " + direction : direction + " 방면";
}

function placeLabel(text, language) {
  const place = clean(text).replaceAll("출입구", "출구");
  const concourseExits = place.match(/^대합실\s*\(([\d, ]+)번\s*출구\s*사이\)$/u);
  if (concourseExits) {
    const pair = concourseExits[1].split(/\s*,\s*/u);
    return language === "en" ? "Between exits " + pair.join(" and ") : pair.join("·") + "번 출입구 사이";
  }
  if (language !== "en") return text;
  const known = locationLabel(place, language);
  if (known !== place) return known;
  const exit = place.match(/^(\d+(?:-\d+)?(?:\s*,\s*\d+)*)번\s*출구\s*(사이|측|중심)?$/u);
  if (exit) {
    const numbers = exit[1].split(/\s*,\s*/u);
    if (numbers.length === 1) return "Exit " + numbers[0];
    return (exit[2] === "사이" ? "Between exits " : "Exits ") + numbers.join(" and ");
  }
  return place;
}

export function elevatorLocationParts(location, name, language = "ko", context = {}) {
  const text = clean(location) || clean(name) || "엘리베이터";
  const signs = elevatorSigns({ location, name, ...context }, context);
  if (!signs.length || /사이|출입구|출구/u.test(text)) {
    return { label: placeLabel(text, language), door: "" };
  }
  if (signs.length > 1) {
    return {
      label: signs.map(s => clean(signLabel(s, context.line, language) + " " + s.door)).join(" · "),
      door: "",
    };
  }
  const [sign] = signs;
  if (sign.disputed) return {
    label: language === "en" ? "Platform elevator location needs checking" : "승강장 엘리베이터 위치 확인 필요",
    door: "",
  };
  if (sign.alternative) {
    const alternatives = [sign.door, sign.alternative].filter(Boolean).join(" / ");
    return { label: signLabel(sign, context.line, language) + " " + alternatives, door: "" };
  }
  if (!sign.door && /\d+-\d+/u.test(sign.segment)) return { label: placeLabel(text, language), door: "" };
  return { label: signLabel(sign, context.line, language), door: sign.door };
}

export function facilityPosition(facility, t, language = "ko") {
  const item = facility ?? {};
  const translate = typeof t === "function" ? t : key => key;
  const name = item.unnamed || !clean(item.name) ? translate("elevator.label") : item.name;
  const { label, door } = elevatorLocationParts(item.location, name, language, item);
  return { label: item.locationKey ? translate(item.locationKey) : label, door };
}

// Keep the original records, floors and service states accessible even
// when two records share a direction. Never collapse a closure into "OK".
export function directionGroups(facilities, context = {}) {
  const groups = new Map();
  for (const facility of facilities) {
    const signs = elevatorSigns(facility, context);
    if (!signs.length || facility.locationKey || signs.some(s => !s.door)) {
      groups.set(facility, { rows: [facility], doors: [] });
      continue;
    }
    for (const sign of signs) {
      const key = [facility.line, sign.direction].join("|");
      if (!groups.has(key)) groups.set(key, { direction: sign.direction, rows: [], doors: [] });
      const group = groups.get(key);
      group.rows.push({ ...facility, directionSigns: [sign] });
      if (!group.doors.includes(sign.door)) group.doors.push(sign.door);
      if (sign.alternative) {
        group.conflict = true;
        if (!group.doors.includes(sign.alternative)) group.doors.push(sign.alternative);
      }
    }
  }
  return [...groups.values()];
}
