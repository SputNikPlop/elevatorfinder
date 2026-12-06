function normalizeWhitespace(value) {
  return String(value ?? "").replace(/\s+/gu, " ").trim();
}

function formatDirectionPart(part) {
  return normalizeWhitespace(part.replace(/방면\s*(\d+-\d+)/u, "방면 $1"));
}

function stripLeadingPunctuation(value) {
  return value.replace(/^[,，·/]+/u, "").trim();
}

export function elevatorLocationParts(location, name) {
  const cleanLocation = normalizeWhitespace(location);
  const cleanName = normalizeWhitespace(name);
  const text = cleanLocation || cleanName || "엘리베이터";

  const directions = text
    .split(/[,，]/u)
    .map((part) => part.trim())
    .filter(Boolean);

  if (
    directions.length > 1 &&
    directions.every((part) => /방면\s*\d+-\d+/u.test(part))
  ) {
    return {
      label: directions.map(formatDirectionPart).join(" · "),
      door: "",
    };
  }

  const match = text.match(/^(.*?)\s*방면\s*(\d+-\d+)(.*)$/u);
  if (!match) {
    return { label: text, door: "" };
  }

  const prefix = normalizeWhitespace(match[1]);
  const door = match[2];
  const suffix = stripLeadingPunctuation(normalizeWhitespace(match[3]));
  const label = suffix
    ? normalizeWhitespace(`${prefix ? `${prefix} 방면` : "방면"} ${suffix}`)
    : prefix
      ? `${prefix} 방면`
      : "방면";

  return { label, door };
}

export function facilityPosition(facility, t) {
  const item = facility ?? {};
  const translate = typeof t === "function" ? t : (key) => key;
  const fallbackName = translate("elevator.label");
  const name =
    item.unnamed || !normalizeWhitespace(item.name) ? fallbackName : item.name;
  const { label, door } = elevatorLocationParts(item.location, name);

  return {
    label: item.locationKey ? translate(item.locationKey) : label,
    door,
  };
}

export function isTransferFacility(facility) {
  const text = normalizeWhitespace(
    `${facility?.name ?? ""} ${facility?.location ?? ""}`
  );
  return /환승|연결\s*통로/u.test(text);
}

export function isGroundExitFacility(facility) {
  const item = facility ?? {};
  const exitText = normalizeWhitespace(
    `${item.location ?? ""} ${item.name ?? ""}`
  );
  const levelText = normalizeWhitespace(`${item.section ?? ""} ${exitText}`);
  const hasExit = /출입구|출구/u.test(exitText);
  const hasGround = /(?:^|[^A-Z])(?:1F|지상|1층)/iu.test(levelText);

  return hasExit && hasGround;
}
