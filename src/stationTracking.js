// Station reference only, not an entrance or a reference for indoor geometry.
// https://k-raildex.com/stations/stn-hyehwa/
export const hyehwaCenter = { latitude: 37.58212, longitude: 127.00193 };
export const maxAge = 30000;

export function stationReading({ coords, timestamp }, now = Date.now()) {
  const { latitude, longitude, accuracy } = coords;
  if (![latitude, longitude, accuracy, timestamp].every(Number.isFinite)
      || Math.abs(latitude) > 90 || Math.abs(longitude) > 180 || accuracy < 0 || accuracy > 100)
    return { state: "weak" };
  if (now - timestamp >= maxAge || timestamp > now + 1000) return { state: "stale" };
  const rad = Math.PI / 180;
  const a = Math.sin((latitude - hyehwaCenter.latitude) * rad / 2) ** 2
    + Math.cos(latitude * rad) * Math.cos(hyehwaCenter.latitude * rad)
    * Math.sin((longitude - hyehwaCenter.longitude) * rad / 2) ** 2;
  const meters = 12742000 * Math.asin(Math.sqrt(Math.min(1, a)));
  return {
    state: meters <= Math.max(50, accuracy) ? "near" : meters < 1000 ? "meters" : "km",
    distance: meters < 1000 ? Math.round(meters / 10) * 10 : Math.round(meters / 100) / 10,
    accuracy: Math.ceil(accuracy),
  };
}

// Only derived values reach React. Never store or send the device coordinates.
export function watchStation(geo, update) {
  let stopped = false, timer, id;
  function stop() {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    if (id != null) geo.clearWatch(id);
  }
  function report(state) {
    if (stopped) return;
    clearTimeout(timer);
    update({state});
  }
  try {
    report("waiting");
    id = geo.watchPosition(fix => {
      if (stopped) return;
      clearTimeout(timer);
      const reading = stationReading(fix);
      update(reading);
      if (reading.distance != null)
        timer = setTimeout(() => report("stale"), Math.max(0, fix.timestamp + maxAge - Date.now()));
    }, error => {
      if (error.code === 1) {
        report("denied");
        stop();
      } else report("weak");
    }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 });
  } catch {
    report("unavailable");
    stop();
  }
  return stop;
}
