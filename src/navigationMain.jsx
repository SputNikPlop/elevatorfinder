import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { hasKakaoMapKey, loadKakaoMaps } from "./api/kakaoMaps.js";
import { findElevatorMovement, findPlace, findTransitRoutes, findTransferMovement } from "./api/routeApi.js";
import { selectDirectionalElevators } from "./elevatorDirection.js";
import { isGroundExitFacility } from "./elevatorPresentation.js";
import { elevatorCoverage, elevatorStops, legPoints, minutes, normalizeStationName, routeTransfers, stopKey, subwayLine, transferKey } from "./routeModel.js";
import { demoElevatorData, demoPoints, demoRoutes, demoStationName } from "./demoRoute.js";
import { LanguageProvider, useLanguage } from "./i18n/LanguageProvider.jsx";
import { languages, suggestionName } from "./i18n/messages.js";
import { useOnline, useWideLayout } from "./browserState.js";
import InstallApp from "./InstallApp.jsx";
import SuggestionInput from "./SuggestionInput.jsx";
import StationSearch from "./StationSearch.jsx";
import StationTrip from "./StationTrip.jsx";
import FacilityRow from "./FacilityRow.jsx";
import TransferCard from "./TransferCard.jsx";
import setupGuideUrl from "../SETUP.md?url";
import "./navigation.css";

const EMPTY_ROUTE_STATE = { routes: [], selected: 0, points: null, elevatorData: {}, transferData: {} };
const normFav = (value) => value.trim().replace(/\s+/g, " ").toLowerCase();

function readJsonArray(key) {
  try { const parsed = JSON.parse(localStorage.getItem(key)); return Array.isArray(parsed) ? parsed : []; } catch { return []; }
}

function writeJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* in-memory fallback */ }
}

function routeSummary(route) {
  const legs = route.legs || [];
  const walkSeconds = legs.filter((leg) => leg.mode === "WALK").reduce((sum, leg) => sum + (Number(leg.sectionTime) || 0), 0);
  return {
    transfers: Number.isFinite(Number(route.transferCount)) ? Number(route.transferCount) : Math.max(0, legs.filter((leg) => leg.mode !== "WALK").length - 1),
    walk: walkSeconds ? minutes(walkSeconds) : 0,
  };
}

function resolveElevatorSummaryKey({ matched, unverified, hasFacilities }) {
  if (matched) return "elevator.directionCount";
  if (unverified) return "elevator.checkDirection";
  return hasFacilities ? "elevator.undirectedCount" : "elevator.checkInfo";
}

async function fetchAccessibilityDetails(found, signal) {
  const stops = new Map(found.flatMap(elevatorStops).map((s) => [stopKey(s.name, s.line), s]));
  const uniqueTransfers = new Map(found.flatMap(routeTransfers).map((tr) => [transferKey(tr), tr]));
  const [entries, movements] = await Promise.all([
    Promise.all([...stops].map(async ([key, stop]) => [key, await findElevatorMovement(stop.name, stop.line, signal).catch(() => ({ status: "unavailable", facilities: [], paths: [] }))])),
    Promise.all([...uniqueTransfers].map(async ([key, tr]) => [key, await findTransferMovement(tr, signal).catch(() => ({ status: "unavailable", paths: [] }))])),
  ]);
  return { elevatorData: Object.fromEntries(entries), transferData: Object.fromEntries(movements) };
}

function useFavorites() {
  const [favorites, setFavorites] = useState(() => {
    const saved = readJsonArray("naeriljari-places");
    const rawList = saved.length ? saved : readJsonArray("naeriljari-favorites").filter((s) => typeof s === "string").map((s) => `${s}역`);
    const seen = new Set();
    return rawList.filter((item) => {
      if (typeof item !== "string") return false;
      const key = normFav(item);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    }).map((item) => item.trim()).slice(0, 12);
  });

  useEffect(() => { writeJson("naeriljari-places", favorites); }, [favorites]);

  const toggleFavorite = useCallback((rawPlace) => {
    const place = rawPlace.trim();
    const key = normFav(place);
    if (!key) return;
    setFavorites((curr) => (curr.some((item) => normFav(item) === key) ? curr.filter((item) => normFav(item) !== key) : [...curr, place].slice(0, 12)));
  }, []);

  return { favorites, toggleFavorite };
}

function useRequestLifecycle({ setBusy, setLocating }) {
  const routeRef = useRef(null);
  const locationRef = useRef(null);
  const mountedRef = useRef(true);

  const cancelAll = useCallback(({ clearPending = false } = {}) => {
    routeRef.current?.abort();
    routeRef.current = null;
    locationRef.current = null;
    if (clearPending && mountedRef.current) { setBusy(false); setLocating(false); }
  }, [setBusy, setLocating]);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; cancelAll(); };
  }, [cancelAll]);

  return useMemo(() => ({
    cancelAll,
    cancelLocation: () => { locationRef.current = null; },
    startRoute: () => { routeRef.current?.abort(); return (routeRef.current = new AbortController()); },
    isRouteActive: (req) => mountedRef.current && !req.signal.aborted && routeRef.current === req,
    finishRoute: (req) => { if (routeRef.current === req) { routeRef.current = null; if (mountedRef.current) setBusy(false); } },
    startLocation: () => (locationRef.current = Symbol()),
    isLocationActive: (tok) => mountedRef.current && locationRef.current === tok,
    finishLocation: (tok) => { if (locationRef.current === tok) { locationRef.current = null; if (mountedRef.current) setLocating(false); } },
  }), [cancelAll, setBusy, setLocating]);
}

function useRouteSearch({ online, t, language, demoButton }) {
  const [origin, setOrigin] = useState("");
  const [originPoint, setOriginPoint] = useState(null);
  const [destination, setDestination] = useState("");
  const [destinationPoint, setDestinationPoint] = useState(null);
  const [routeState, setRouteState] = useState(EMPTY_ROUTE_STATE);
  const [resultView, setResultView] = useState("steps");
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const [demo, setDemo] = useState(false);

  const req = useRequestLifecycle({ setBusy, setLocating });
  const { routes, selected, points, elevatorData, transferData } = routeState;
  const route = demo || online ? routes[selected] : null;
  const transfers = useMemo(() => routeTransfers(route), [route]);
  const transferByAfterIndex = useMemo(() => {
    const map = new Map();
    for (const transfer of transfers) map.set(transfer.toIndex - 1, transfer);
    return map;
  }, [transfers]);
  const transferEntryIndexes = useMemo(() => new Set(transfers.map((item) => item.toIndex)), [transfers]);
  const transferExitIndexes = useMemo(() => new Set(transfers.map((item) => item.fromIndex)), [transfers]);
  const originLabel = demo ? t("demo.origin") : originPoint?.name ? suggestionName(originPoint, language) : origin || (originPoint ? t("route.currentLocation") : "");
  const destinationLabel = demo ? t("demo.destination") : destinationPoint ? suggestionName(destinationPoint, language) : destination;
  const patchRoute = useCallback((patch) => setRouteState((prev) => ({ ...prev, ...patch })), []);

  useEffect(() => {
    if (online) return;
    req.cancelAll({ clearPending: true });
    setError("");
    if (!demo) setRouteState(EMPTY_ROUTE_STATE);
  }, [online, demo, req]);

  function clearDemoForEdit() {
    if (demo) { setDemo(false); setRouteState(EMPTY_ROUTE_STATE); }
  }

  function previewDemo() {
    req.cancelAll({ clearPending: true });
    setError(""); setDemo(true); setOrigin(""); setDestination(""); setOriginPoint(null); setDestinationPoint(null);
    setRouteState({ routes: demoRoutes, selected: 0, points: demoPoints, elevatorData: demoElevatorData, transferData: {} });
    setResultView("steps");
  }

  function closeDemo() {
    setDemo(false); setRouteState(EMPTY_ROUTE_STATE); setOrigin(""); setDestination("");
    requestAnimationFrame(() => demoButton.current?.focus());
  }

  function changeOrigin(name, point = null) {
    clearDemoForEdit(); req.cancelLocation(); setLocating(false); setError(""); setOrigin(name); setOriginPoint(point);
  }

  function changeDestination(name, point = null) {
    clearDemoForEdit(); setError(""); setDestination(name); setDestinationPoint(point);
  }

  function useCurrentLocation() {
    if (!online) return;
    clearDemoForEdit(); setError("");
    if (!navigator.geolocation) { setError("error.locationUnsupported"); return; }
    const token = req.startLocation();
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const active = req.isLocationActive(token);
        req.finishLocation(token);
        if (!active || !online) return;
        setOriginPoint({ lat: coords.latitude, lng: coords.longitude }); setOrigin("");
      },
      () => {
        const active = req.isLocationActive(token);
        req.finishLocation(token);
        if (!active || !online) return;
        setError("error.locationFailed");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  async function search(event) {
    event.preventDefault();
    if (!online) return;
    if ((!originPoint && !origin.trim()) || !destination.trim()) { setError("error.routeInput"); return; }

    const request = req.startRoute();
    const { signal } = request;
    setError(""); setDemo(false); setRouteState(EMPTY_ROUTE_STATE); setBusy(true);

    try {
      const [start, end] = await Promise.all([originPoint || findPlace(origin.trim(), signal), destinationPoint || findPlace(destination.trim(), signal)]);
      const found = await findTransitRoutes(start, end, signal);
      if (!req.isRouteActive(request) || !online) return;
      if (!Array.isArray(found) || found.length === 0) { setError("error.noRoutes"); return; }

      patchRoute({ points: { start, end }, routes: found, selected: 0 });
      setResultView("steps");

      const details = await fetchAccessibilityDetails(found, signal);
      if (!req.isRouteActive(request) || !online) return;
      patchRoute(details);
    } catch (cause) {
      if (!signal.aborted && cause?.name !== "AbortError" && online && req.isRouteActive(request)) setError(cause?.messageKey || "error.routeSearch");
    } finally {
      req.finishRoute(request);
    }
  }

  return {
    origin, destination, routes, selected, points, elevatorData, transferData, route,
    transferByAfterIndex, transferEntryIndexes, transferExitIndexes, originLabel, destinationLabel,
    resultView, setResultView, busy, locating, error, demo, patchRoute,
    previewDemo, closeDemo, changeOrigin, changeDestination, useCurrentLocation, search,
  };
}

function Header() {
  const { language, setLanguage, t } = useLanguage();
  return <header className="site-header">
    <div className="header-content">
      <div className="brand-mark" aria-hidden="true">↥</div>
      <div className="brand-name">{t("app.brand")}<span aria-hidden="true">.</span></div>
      <div className="header-tools">
        <InstallApp />
        <select className="language-select" aria-label={t("app.language")} value={language} onChange={(e) => setLanguage(e.target.value)}>
          {Object.entries(languages).map(([code, { label }]) => <option key={code} value={code} lang={code}>{label}</option>)}
        </select>
      </div>
    </div>
  </header>;
}

function DemoMap({ route }) {
  const { t } = useLanguage();
  const stations = (route.legs || []).filter((leg) => leg.mode === "SUBWAY");
  return <div className="demo-map" role="img" aria-label={t("demo.mapLabel")}>
    <span className="demo-map-label">{t("demo.mapBadge")}</span>
    <div className="demo-map-path">
      <div className="demo-map-stop"><i className="start-dot" /><span>{t("demo.origin")}</span></div>
      {stations.map((leg, index) => <div className="demo-map-stop" key={`${index}-${leg.route}-${leg.start?.name || ""}`}>
        <i className="rail-dot" />
        <span>
          {t("station.title", { station: demoStationName(leg.start.name, t) })}
          <small>{t("demo.mapLine", { line: t("line.title", { line: subwayLine(leg) }) })}</small>
        </span>
      </div>)}
      <div className="demo-map-stop"><i className="end-dot" /><span>{t("demo.destination")}</span></div>
    </div>
  </div>;
}

function RouteMap({ route, start, end, demo }) {
  const { t } = useLanguage();
  const element = useRef(null);
  const pins = useRef(new Map());
  const pinLabels = useRef({});
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    pinLabels.current = { origin: t("route.origin"), destination: t("route.destination") };
    for (const [key, pin] of pins.current) if (pinLabels.current[key]) pin.textContent = pinLabels.current[key];
  }, [t]);

  useEffect(() => {
    setMapError(false);
    if (!route || demo || !hasKakaoMapKey()) return undefined;
    let cancelled = false;
    let resizeObserver;
    let resizeTimer;
    const overlays = [];
    pins.current.clear();

    loadKakaoMaps().then((maps) => {
      if (cancelled || !element.current) return;
      const map = new maps.Map(element.current, { center: new maps.LatLng(start.lat, start.lng), level: 6 });
      const bounds = new maps.LatLngBounds();

      for (const leg of route.legs || []) {
        const path = legPoints(leg).map((p) => new maps.LatLng(p.lat, p.lng));
        if (path.length < 2) continue;
        path.forEach((p) => bounds.extend(p));
        overlays.push(new maps.Polyline({ map, path, strokeColor: leg.mode === "WALK" ? "#e18a56" : leg.mode === "BUS" ? "#426ca9" : "#16896f", strokeWeight: leg.mode === "WALK" ? 4 : 6, strokeOpacity: 0.9, strokeStyle: leg.mode === "WALK" ? "shortdash" : "solid" }));
      }
      for (const [point, key, color] of [[start, "origin", "#263f35"], [end, "destination", "#e27d49"]]) {
        const position = new maps.LatLng(point.lat, point.lng);
        const pin = document.createElement("div");
        pin.className = "map-pin";
        pin.style.setProperty("--pin", color);
        pin.textContent = pinLabels.current[key] || "";
        pins.current.set(key, pin);
        bounds.extend(position);
        overlays.push(new maps.CustomOverlay({ map, position, content: pin, yAnchor: 1 }));
      }
      if (!bounds.isEmpty()) map.setBounds(bounds);

      resizeObserver = new ResizeObserver(() => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => { if (!cancelled && element.current) map.relayout(); }, 100);
      });
      resizeObserver.observe(element.current);
    }).catch(() => { if (!cancelled) setMapError(true); });

    return () => {
      cancelled = true;
      clearTimeout(resizeTimer);
      resizeObserver?.disconnect();
      overlays.forEach((item) => item.setMap(null));
      pins.current.clear();
    };
  }, [route, start, end, demo]);

  if (!route) return null;
  if (demo) return <DemoMap route={route} />;
  if (!hasKakaoMapKey() || mapError) {
    const from = `${encodeURIComponent(start.name || t("route.origin"))},${start.lat},${start.lng}`;
    const to = `${encodeURIComponent(end.name || t("route.destination"))},${end.lat},${end.lng}`;
    return <div className="map-unavailable">
      <div>
        <p>{t(mapError ? "route.mapError" : "route.mapNeedsKey", { origin: window.location.origin })}</p>
        <a href={`https://map.kakao.com/link/by/traffic/${from}/${to}`} target="_blank" rel="noreferrer">{t("route.openKakaoMap")}</a>
      </div>
    </div>;
  }
  return <>
    <div className="route-map" ref={element} role="img" aria-label={t("route.mapLabel")} />
    <div className="map-legend">
      <span><i className="rail-key" /> {t("route.subway")}</span>
      <span><i className="bus-key" /> {t("route.bus")}</span>
      <span><i className="walk-key" /> {t("route.walk")}</span>
    </div>
  </>;
}

function ElevatorNote({ stop, data, role, demo }) {
  const { t } = useLanguage();
  const details = data[stopKey(stop.name, stop.line)];
  const facilities = details?.facilities || [];
  const groundExits = facilities.filter(isGroundExitFacility);
  const selected = selectDirectionalElevators(facilities.filter((f) => !isGroundExitFacility(f)), stop);
  const visibleFacilities = selected.facilities;
  const station = demo ? demoStationName(stop.name, t) : stop.name;
  const { direction, status } = selected;
  const matched = status === "matched";
  const unverified = status === "unverified";
  const summaryKey = resolveElevatorSummaryKey({ matched, unverified, hasFacilities: visibleFacilities.length > 0 });

  const groundContent = groundExits.length > 0 && <div className="ground-elevator">
    <strong>{t("elevator.ground")}</strong>
    <p>{t("elevator.groundHelp")}</p>
    {groundExits.map((facility, i) => <FacilityRow facility={facility} key={facility.id || `${i}-${facility.name}`} />)}
  </div>;
  const platformContent = <div className="platform-elevator">
    <strong className="platform-label">{t(role === "entry" ? "elevator.enterPlatform" : "elevator.leavePlatform")}</strong>
    {visibleFacilities.length > 0 && <div className="seoul-facilities">
      {!demo && <p className="source-label">{t(matched ? "elevator.directionSource" : "elevator.undirectedSource", { direction })}</p>}
      {visibleFacilities.map((facility, i) => <FacilityRow facility={facility} key={facility.id || `${i}-${facility.name}`} />)}
    </div>}
    {unverified && <p>{t("elevator.directionUnverified")}</p>}
    {!visibleFacilities.length && !unverified && <p>{t("elevator.stationUnverified")}</p>}
    {details?.sources?.seoul === "rejected" && <p className="source-warning">{t("elevator.sourceUnavailable")}</p>}
  </div>;

  return <div className={`elevator-note ${visibleFacilities.length || groundExits.length ? "has-data" : ""}`}>
    <div className="elevator-heading">
      <span className="lift-glyph" aria-hidden="true">↥</span>
      <span>
        <strong>{t(role === "entry" ? "elevator.boardAt" : "elevator.exitAt", { station })}</strong>
        <small>{t(summaryKey, { direction, count: visibleFacilities.length })}</small>
      </span>
    </div>
    <div className="elevator-detail">
      {role === "entry" && groundContent}
      {platformContent}
      {role === "exit" && groundContent}
    </div>
  </div>;
}

function routePointName(point, fallback, t, demo) {
  if (point?.nameKey) return t(point.nameKey);
  if (point?.nameRole) return t(`route.${point.nameRole}`);
  if (!point?.name) return t(fallback);
  return demo ? t("station.title", { station: demoStationName(point.name, t) }) : point.name;
}

function LegCard({ leg, elevatorData, demo, hideEntry = false, hideExit = false }) {
  const { t } = useLanguage();
  const isRail = leg.mode === "SUBWAY";
  const isBus = leg.mode === "BUS";
  const line = isRail ? subwayLine(leg) : "";
  const numberedLine = line && (!leg.route || /^\d+호선$/.test(leg.route));
  const title = isRail ? (numberedLine ? t("line.title", { line }) : leg.route || t("route.subway")) : isBus ? leg.route || t("route.bus") : t("route.walking");
  const rideStops = leg.stops || [];
  const stops = isRail ? [leg.start, leg.end].map((point, i) => ({
    name: normalizeStationName(point?.name), line,
    nextStation: i === 0 ? rideStops[1] : "",
    previousStation: i === 1 ? rideStops.at(-2) : "",
  })).filter((p) => p.name) : [];
  const start = routePointName(leg.start, isBus ? "route.boardBus" : "route.startPoint", t, demo);
  const end = routePointName(leg.end, isBus ? "route.exitBus" : "route.nextPoint", t, demo);

  return <article className={`leg-card mode-${(leg.mode || "other").toLowerCase()}`}>
    <div className="leg-body">
      <div className="leg-top"><strong>{title}</strong><span>{t("route.duration", { minutes: minutes(leg.sectionTime) })}</span></div>
      {!isRail && <p>{isBus ? `${start} → ${end}` : t("route.walkBetween", { start, end })}</p>}
      {isRail && stops[0] && !hideEntry && <ElevatorNote stop={stops[0]} data={elevatorData} role="entry" demo={demo} />}
      {isRail && <div className="train-ride"><span aria-hidden="true">→</span><span>{t("route.rideSubway")}</span></div>}
      {isRail && stops[1] && !hideExit && <ElevatorNote stop={stops[1]} data={elevatorData} role="exit" demo={demo} />}
    </div>
  </article>;
}

function App() {
  const { language, t } = useLanguage();
  const pagesPreview = import.meta.env.VITE_GITHUB_PAGES === "true" && !import.meta.env.VITE_API_BASE_URL;
  const online = useOnline() && !pagesPreview;
  const wideLayout = useWideLayout();
  const demoButton = useRef(null);
  const [searchMode, setSearchMode] = useState("station-trip");
  const { favorites, toggleFavorite } = useFavorites();
  const focusResults = useCallback((heading) => { if (heading && !heading.closest("[hidden]")) heading.focus(); }, []);
  const rs = useRouteSearch({ online, t, language, demoButton });

  const trimmedDest = rs.destination.trim();
  const isFavorite = Boolean(trimmedDest) && favorites.some((item) => normFav(item) === normFav(trimmedDest));

  return <div className="app-shell">
    <Header />
    <main>
      <nav className="search-mode" aria-label={t("search.mode")}>
        <button type="button" aria-pressed={searchMode === "station-trip"} aria-controls="station-trip-panel" onClick={() => setSearchMode("station-trip")}>{t("stationTrip.tab")}</button>
        <button type="button" aria-pressed={searchMode === "station"} aria-controls="station-search-panel" onClick={() => setSearchMode("station")}>{t("station.searchMode")}</button>
        <button type="button" aria-pressed={searchMode === "route"} aria-controls="route-search-panel" onClick={() => setSearchMode("route")}>{t("route.searchMode")}</button>
      </nav>
      <div role="status" className={online ? "visually-hidden" : "offline-notice"}>{!online && t(pagesPreview ? "app.pagesPreview" : "app.offline")}</div>
      <div id="route-search-panel" hidden={searchMode !== "route"}>
        <div className="search-workspace">
          <form className="search-card" onSubmit={rs.search}>
            <h1>{t("route.searchMode")}</h1>
            <div className="input-stack">
              <div className="place-field">
                <label htmlFor="route-origin">{t("route.origin")}</label>
                <SuggestionInput id="route-origin" value={rs.originLabel} onChange={rs.changeOrigin} onSelect={(place) => rs.changeOrigin(place.name, place)} enabled={online && searchMode === "route" && !rs.demo && !rs.originPoint} placeholder={t("route.originPlaceholder")} enterKeyHint="next" />
              </div>
              <div className="place-field">
                <label htmlFor="route-destination">{t("route.destination")}</label>
                <SuggestionInput id="route-destination" value={rs.destinationLabel} onChange={rs.changeDestination} onSelect={(place) => rs.changeDestination(place.name, place)} enabled={online && searchMode === "route" && !rs.demo && !rs.destinationPoint} placeholder={t("route.destinationPlaceholder")} enterKeyHint="search" />
              </div>
            </div>
            <div className="form-actions">
              <button type="button" className="location-button" onClick={rs.useCurrentLocation} disabled={rs.locating || !online}>
                {!rs.locating && <span aria-hidden="true">◎ </span>}{t(rs.locating ? "route.locating" : "route.useLocation")}
              </button>
              <button className="search-button" type="submit" disabled={rs.busy || !online}>
                {t(rs.busy ? "route.searching" : "route.search")} {!rs.busy && <span aria-hidden="true">↗</span>}
              </button>
            </div>
            <p className="input-hint">{t("route.addressHelp")}</p>
          </form>
          <div className="search-tools">
            <section className="favorites-row" aria-label={t("favorites.title")}>
              <div className="favorites-heading">
                <strong><span aria-hidden="true">☆ </span>{t("favorites.title")}</strong>
                <button type="button" onClick={() => toggleFavorite(rs.destination)} disabled={rs.demo || !trimmedDest}>
                  <span aria-hidden="true">{isFavorite ? "★ " : "+ "}</span>{t(isFavorite ? "favorites.saved" : "favorites.save")}
                </button>
              </div>
              {favorites.length > 0 && <div className="favorite-chips">
                {favorites.map((place) => <button type="button" key={place} onClick={() => rs.changeDestination(place)}>{place}</button>)}
              </div>}
            </section>
            {!rs.route && <button ref={demoButton} className="demo-button" type="button" onClick={rs.previewDemo} disabled={rs.busy}>{t("demo.open")} <span aria-hidden="true">↗</span></button>}
          </div>
        </div>
        {rs.error && online && <div className="error-box" role="alert">{t(rs.error)}{rs.error === "error.kakaoNotConfigured" && <> <a href={setupGuideUrl} target="_blank" rel="noreferrer">{t("route.setupLink")} ↗</a></>}</div>}
        {rs.route && rs.points && <section className="results" id="route-results" aria-labelledby="route-results-heading">
          {rs.demo && <div className="demo-banner">
            <div><strong>{t("demo.banner")}</strong><span>{t("demo.description")}</span></div>
            <button type="button" onClick={rs.closeDemo}>{t("demo.close")}</button>
          </div>}
          <div className="results-heading">
            <div>
              <span className="section-kicker">{t(rs.demo ? "demo.route" : "route.results")}</span>
              <h2 id="route-results-heading" tabIndex={-1} ref={focusResults}>
                {rs.demo ? rs.originLabel : suggestionName(rs.points.start, language) || t("route.currentLocation")} <span>→</span> {rs.demo ? rs.destinationLabel : suggestionName(rs.points.end, language)}
              </h2>
            </div>
            <span className="route-count">{t("route.count", { count: rs.routes.length })}</span>
          </div>
          <div className="route-options" role="group" aria-label={t("route.choose")}>
            {rs.routes.map((option, index) => {
              const summary = routeSummary(option);
              const coverage = elevatorCoverage(option, rs.elevatorData);
              const optionTransfers = routeTransfers(option);
              const stations = optionTransfers.map(({ station }) => t("station.title", { station: rs.demo ? demoStationName(station, t) : station }));
              return <button type="button" aria-pressed={index === rs.selected} className="route-option" key={option.id || index} onClick={() => { if (index !== rs.selected) rs.setResultView("steps"); rs.patchRoute({ selected: index }); }}>
                <small>{t("route.option", { number: index + 1 })}</small>
                <strong>{t("route.duration", { minutes: minutes(option.totalTime) })}</strong>
                <span>{t("route.optionDetails", summary, summary.transfers)}</span>
                {stations.length > 0 && <span className="transfer-route-label">{t("route.transferStations", { stations: stations.join(" · ") })}</span>}
                <span className="coverage">{t("route.coverage", coverage)}</span>
              </button>;
            })}
          </div>
          {!wideLayout && <div className="result-views" role="group" aria-label={t("route.resultView")}>
            <button type="button" aria-pressed={rs.resultView === "steps"} aria-controls="trip-steps" onClick={() => rs.setResultView("steps")}>{t("route.steps")}</button>
            <button type="button" aria-pressed={rs.resultView === "map"} aria-controls="trip-map" onClick={() => rs.setResultView("map")}>{t("route.mapView")}</button>
          </div>}
          <div className="route-layout">
            <div id="trip-steps" className="steps-column" hidden={!wideLayout && rs.resultView !== "steps"}>
              <div className="steps-heading"><h3>{t("route.steps")}</h3><span>{t("route.estimate", { minutes: minutes(rs.route.totalTime) })}</span></div>
              {(rs.route.legs || []).map((leg, index) => {
                const nextTransfer = rs.transferByAfterIndex.get(index);
                return <div key={`${rs.selected}-${index}`}>
                  <LegCard leg={leg} elevatorData={rs.elevatorData} demo={rs.demo} hideEntry={rs.transferEntryIndexes.has(index)} hideExit={rs.transferExitIndexes.has(index)} />
                  {nextTransfer && <TransferCard transfer={nextTransfer} elevatorData={rs.elevatorData} movement={rs.transferData[transferKey(nextTransfer)]} demo={rs.demo} />}
                </div>;
              })}
              <div className="arrival-card"><span className="arrival-dot" /> {t("route.arrival")}</div>
            </div>
            <div id="trip-map" className="map-column" hidden={!wideLayout && rs.resultView !== "map"}>
              {searchMode === "route" && (wideLayout || rs.resultView === "map") && <RouteMap key={rs.selected} route={rs.route} start={rs.points.start} end={rs.points.end} demo={rs.demo} />}
            </div>
          </div>
          <div className="safety-note">
            <span aria-hidden="true">ⓘ</span>
            <p>{rs.demo ? <strong>{t("demo.warning")}</strong> : <><strong>{t("route.safetyWarning")}</strong> {t("route.safetyDetail")}</>}</p>
          </div>
        </section>}
      </div>
      <div id="station-search-panel" hidden={searchMode !== "station"}>{searchMode === "station" && <StationSearch online={online} />}</div>
      <div id="station-trip-panel" hidden={searchMode !== "station-trip"}>{searchMode === "station-trip" && <StationTrip online={online} />}</div>
    </main>
    <footer>
      {t("app.footer")}
      <div>
        <a href="https://data.seoul.go.kr/dataList/OA-2751/F/1/datasetView.do" target="_blank" rel="noreferrer">{t("suggestions.stationSource")}</a>
        {" · "}
        <a href="https://www.data.go.kr/data/15085270/fileData.do" target="_blank" rel="noreferrer">{t("suggestions.tollgateSource")}</a>
      </div>
    </footer>
  </div>;
}

createRoot(document.getElementById("root")).render(<LanguageProvider><App /></LanguageProvider>);

if (import.meta.env.PROD && window.isSecureContext && "serviceWorker" in navigator) {
  let refreshing = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (!refreshing) { refreshing = true; window.location.reload(); } });
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: "none" }).catch((err) => {
      console.warn("ElevatorFinder could not prepare offline access.", err);
    });
  }, { once: true });
}
