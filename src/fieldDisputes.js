// A rider reported this signed platform position as incorrect on site.
// Keep the source record for auditing, but do not turn it into guidance until
// a dated station sign or operator correction identifies the actual door.
export function disputedPlatformDoor(station, line, direction, door) {
  return station === "약수" && String(line) === "6" && direction === "청구" && door === "4-4";
}
