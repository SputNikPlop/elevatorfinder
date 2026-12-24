import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { hasKakaoMapKey, loadKakaoMaps } from "./api/kakaoMaps.js";
import { findElevatorMovement, findPlace, findTransitRoutes, findTransferMovement } from "./api/routeApi.js";
import { PlatformLocations } from "./StationGuidance.jsx";
import { stationLabel } from "./stationGuides.js";
import { directionLabel } from "./elevatorPresentation.js";
import { groundElevators } from "./stationTripModel.js";
import { lineLabel, elevatorCoverage, elevatorStops, legPoints, minutes, normalizeStationName, routeTransfers, stopKey, subwayLine, transferKey } from "./routeModel.js";
import { demoElevatorData, demoPoints, demoRoutes, demoStationName } from "./demoRoute.js";
import { LanguageProvider, useLanguage } from "./i18n/LanguageProvider.jsx";
import { languages, suggestionName } from "./i18n/messages.js";
import { useOnline, useWideLayout } from "./browserState.js";
import InstallApp from "./InstallApp.jsx";
import SuggestionInput from "./SuggestionInput.jsx";
import StationSearch from "./StationSearch.jsx";
import StationTrip from "./StationTrip.jsx";
import NursingRooms from "./NursingRooms.jsx";
import FacilityRow from "./FacilityRow.jsx";
import TransferCard from "./TransferCard.jsx";
import "./navigation.css";

const EMPTY_ROUTE_STATE = { routes: [], selected: 0, points: null, elevatorData: {}, transferData: {} };
const INITIAL_SEARCH_UI = {
  origin: "",
  originPoint: null,
  destination: "",
  destinationPoint: null,
  resultView: "steps",
  busy: false,
  locating: false,
  error: "",
  demo: false,
};
const SEARCH_MODES = [
  { id: "station-trip", panelId: "station-trip-panel", labelKey: "stationTrip.tab", render: (online) => <StationTrip online={online} /> },
  { id: "station", panelId: "station-search-panel", labelKey: "station.searchMode", render: (online) => <StationSearch online={online} /> },
  { id: "rooms", panelId: "rooms-panel", labelKey: "rooms.title", render: () => <NursingRooms /> },
  { id: "route", panelId: "route-search-panel", labelKey: "route.searchMode", render: null },
];
const CONTRIBUTORS = ["chococappucino", "imSlicedBread", "SputNikPlop"];
const normFav = (value) => value.trim().replace(/\s+/g, " ").toLowerCase();

function readJsonArray(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Favorites remain in memory for the current session if storage fails.
  }
}

function routeSummary(route) {
  const legs = route.legs || [];
  const walkSeconds = legs.filter((leg) => leg.mode === "WALK").reduce((sum, leg) => sum + (Number(leg.sectionTime) || 0), 0);
  return {
    transfers: Number.isFinite(Number(route.transferCount)) ? Number(route.transferCount) : Math.max(0, legs.filter((leg) => leg.mode !== "WALK").length - 1),
    walk: walkSeconds ? minutes(walkSeconds) : 0,
  };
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

  useEffect(() => {
    writeJson("naeriljari-places", favorites);
  }, [favorites]);

  const toggleFavorite = useCallback((rawPlace) => {
    const place = rawPlace.trim();
    const key = normFav(place);
    if (!key) return;
    setFavorites((curr) => (curr.some((item) => normFav(item) === key) ? curr.filter((item) => normFav(item) !== key) : [...curr, place].slice(0, 12)));
  }, []);

  return { favorites, toggleFavorite };
}

function useRequestLifecycle({ patchUi }) {
  const routeRef = useRef(null);
  const locationRef = useRef(null);
  const mountedRef = useRef(true);

  const cancelAll = useCallback(({ clearPending = false } = {}) => {
    routeRef.current?.abort();
    routeRef.current = null;
    locationRef.current = null;
    if (clearPending && mountedRef.current) patchUi({ busy: false, locating: false });
  }, [patchUi]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cancelAll();
    };
  }, [cancelAll]);

  return useMemo(() => ({
    cancelAll,
    cancelLocation: () => { locationRef.current = null; },
    startRoute: () => {
      routeRef.current?.abort();
      routeRef.current = new AbortController();
      return routeRef.current;
    },
    isRouteActive: (req) => mountedRef.current && !req.signal.aborted && routeRef.current === req,
    finishRoute: (req) => {
      if (routeRef.current === req) {
        routeRef.current = null;
        if (mountedRef.current) patchUi({ busy: false });
      }
    },
    startLocation: () => {
      locationRef.current = Symbol();
      return locationRef.current;
    },
    isLocationActive: (tok) => mountedRef.current && locationRef.current === tok,
    finishLocation: (tok) => {
      if (locationRef.current === tok) {
        locationRef.current = null;
        if (mountedRef.current) patchUi({ locating: false });
      }
    },
  }), [cancelAll, patchUi]);
}

function useRouteSearch({ online, t, language, demoButton }) {
  const [ui, setUi] = useState(INITIAL_SEARCH_UI);
  const [routeState, setRouteState] = useState(EMPTY_ROUTE_STATE);

  const patchUi = useCallback((patch) => setUi((prev) => ({ ...prev, ...patch })), []);
  const patchRoute = useCallback((patch) => setRouteState((prev) => ({ ...prev, ...patch })), []);
  const req = useRequestLifecycle({ patchUi });
  const canCommit = useCallback((request) => online && req.isRouteActive(request), [online, req]);

  const { origin, originPoint, destination, destinationPoint, resultView, busy, locating, error, demo } = ui;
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

  useEffect(() => {
    if (online) return;
    req.cancelAll({ clearPending: true });
    patchUi({ error: "" });
    if (!demo) setRouteState(EMPTY_ROUTE_STATE);
  }, [online, demo, req, patchUi]);

  function clearDemoForEdit() {
    if (!demo) return;
    patchUi({ demo: false });
    setRouteState(EMPTY_ROUTE_STATE);
  }

  function previewDemo() {
    req.cancelAll({ clearPending: true });
    patchUi({ error: "", demo: true, origin: "", destination: "", originPoint: null, destinationPoint: null, resultView: "steps" });
    setRouteState({ routes: demoRoutes, selected: 0, points: demoPoints, elevatorData: demoElevatorData, transferData: {} });
  }

  function closeDemo() {
    patchUi({ demo: false, origin: "", destination: "", originPoint: null, destinationPoint: null, error: "" });
    setRouteState(EMPTY_ROUTE_STATE);
    requestAnimationFrame(() => demoButton.current?.focus());
  }

  function changeOrigin(name, point = null) {
    clearDemoForEdit();
    req.cancelLocation();
    patchUi({ locating: false, error: "", origin: name, originPoint: point });
  }

  function changeDestination(name, point = null) {
    clearDemoForEdit();
    patchUi({ error: "", destination: name, destinationPoint: point });
  }

  function useCurrentLocation() {
    if (!online) return;
    clearDemoForEdit();
    if (!navigator.geolocation) {
      patchUi({ error: "error.locationUnsupported" });
      return;
    }
    const token = req.startLocation();
    patchUi({ error: "", locating: true });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const active = req.isLocationActive(token);
        req.finishLocation(token);
        if (!active || !online) return;
        patchUi({ originPoint: { lat: coords.latitude, lng: coords.longitude }, origin: "" });
      },
      () => {
        const active = req.isLocationActive(token);
        req.finishLocation(token);
        if (!active || !online) return;
        patchUi({ error: "error.locationFailed" });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  async function search(event) {
    event.preventDefault();
    if (!online) return;
    const trimmedOrigin = origin.trim();
    const trimmedDestination = destination.trim();
    if ((!originPoint && !trimmedOrigin) || !trimmedDestination) {
      patchUi({ error: "error.routeInput" });
      return;
    }

    const request = req.startRoute();
    const { signal } = request;
    patchUi({ error: "", demo: false, busy: true });
    setRouteState(EMPTY_ROUTE_STATE);

    try {
      const [start, end] = await Promise.all([
        originPoint || findPlace(trimmedOrigin, signal),
        destinationPoint || findPlace(trimmedDestination, signal),
      ]);
      const found = await findTransitRoutes(start, end, signal);
      if (!canCommit(request)) return;
      if (!Array.isArray(found) || found.length === 0) {
        patchUi({ error: "error.noRoutes" });
        return;
      }

      patchRoute({ points: { start, end }, routes: found, selected: 0 });
      patchUi({ resultView: "steps" });

      const details = await fetchAccessibilityDetails(found, signal);
      if (!canCommit(request)) return;
      patchRoute(details);
    } catch (cause) {
      if (!signal.aborted && cause?.name !== "AbortError" && canCommit(request)) {
        patchUi({ error: cause?.messageKey || "error.routeSearch" });
      }
    } finally {
      req.finishRoute(request);
    }
  }

  return {
    origin, destination, routes, selected, points, elevatorData, transferData, route,
    transferByAfterIndex, transferEntryIndexes, transferExitIndexes, originLabel, destinationLabel,
    resultView, setResultView: (view) => patchUi({ resultView: view }),
    busy, locating, error, demo, patchRoute,
    previewDemo, closeDemo, changeOrigin, changeDestination, useCurrentLocation, search,
  };
}

function Header() {
  const { language, setLanguage, t } = useLanguage();
  return <header className="site-header">
    <div className="header-content">
      <div className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="2" width="18" height="20" rx="2" />
          <path d="M12 2v20M7.5 9V5m-2 2 2-2 2 2M16.5 15v4m-2-2 2 2 2-2" />
        </svg>
      </div>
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
        <p>{t(mapError ? "route.mapError" : "route.mapNeedsKey")}</p>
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
  const { t, language } = useLanguage();
  const details = data[stopKey(stop.name, stop.line)];
  const exits = groundElevators(details);
  const station = demo ? demoStationName(stop.name, t) : directionLabel(stop.name, stop.line, language);
  const ground = exits.length > 0 && <div className="ground-elevator">
    <strong>{t("station.role.street")}</strong>
    {exits.map((facility, index) => <FacilityRow facility={facility} key={index} />)}
  </div>;
  return <div className={details?.facilities?.length ? "elevator-note has-data" : "elevator-note"}>
    <div className="elevator-heading">
      <span className="lift-glyph" aria-hidden="true">↥</span>
      <strong>{t(role === "entry" ? "elevator.boardAt" : "elevator.exitAt", {
        station: station.replace(/ Station$/u, ""),
      })}</strong>
    </div>
    <div className="elevator-detail">
      {role === "entry" && ground}
      <PlatformLocations station={stop.name} line={stop.line} result={details} role={role}
        nextStation={stop.nextStation} previousStation={stop.previousStation} />
      {role === "exit" && ground}
    </div>
  </div>;
}

function routePointName(point, fallback, t, demo, language) {
  if (point?.nameKey) return t(point.nameKey);
  if (point?.nameRole) return t(`route.${point.nameRole}`);
  if (!point?.name) return t(fallback);
  if (demo) return t("station.title", { station: demoStationName(point.name, t) });
  if (language !== "en") return point.name;
  const station = normalizeStationName(point.name);
  const label = directionLabel(station, "", language);
  return label === station ? point.name : stationLabel(station, language, t);
}

function LegCard({ leg, elevatorData, demo, hideEntry = false, hideExit = false }) {
  const { t, language } = useLanguage();
  const isRail = leg.mode === "SUBWAY";
  const isBus = leg.mode === "BUS";
  const line = isRail ? subwayLine(leg) : "";
  const title = isRail ? (line ? lineLabel(line, language) : leg.route || t("route.subway"))
    : isBus ? leg.route || t("route.bus") : t("route.walking");
  const rideStops = leg.stops || [];
  const stops = isRail ? [leg.start, leg.end].map((point, index) => ({
    name: normalizeStationName(point?.name), line,
    nextStation: index === 0 ? rideStops[1] || leg.end?.name : "",
    previousStation: index === 1 ? rideStops.at(-2) || leg.start?.name : "",
  })).filter((point) => point.name) : [];
  const start = routePointName(leg.start, isBus ? "route.boardBus" : "route.startPoint", t, demo, language);
  const end = routePointName(leg.end, isBus ? "route.exitBus" : "route.nextPoint", t, demo, language);
  const detail = isBus ? `${start} → ${end}`
    : start === end ? t("route.walkTransfer", { station: start }) : t("route.walkBetween", { start, end });
  return <article className={`leg-card mode-${(leg.mode || "other").toLowerCase()}`}>
    <div className="leg-body">
      <div className="leg-top"><strong>{title}</strong><span>{t("route.duration", { minutes: minutes(leg.sectionTime) })}</span></div>
      {!isRail && <p>{detail}</p>}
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
  const placeFields = [
    { id: "route-origin", label: t("route.origin"), value: rs.originLabel, onChange: rs.changeOrigin, point: rs.originPoint, placeholder: t("route.originPlaceholder"), enterKeyHint: "next" },
    { id: "route-destination", label: t("route.destination"), value: rs.destinationLabel, onChange: rs.changeDestination, point: rs.destinationPoint, placeholder: t("route.destinationPlaceholder"), enterKeyHint: "search" },
  ];

  return <div className="app-shell">
    <Header />
    <main>
      <nav className="search-mode" aria-label={t("search.mode")}>
        {SEARCH_MODES.map((mode) => (
          <button key={mode.id} type="button" aria-pressed={searchMode === mode.id} aria-controls={mode.panelId} onClick={() => setSearchMode(mode.id)}>
            {t(mode.labelKey)}
          </button>
        ))}
      </nav>
      <div role="status" className={online ? "visually-hidden" : "offline-notice"}>{!online && t(pagesPreview ? "app.pagesPreview" : "app.offline")}</div>
      <div id="route-search-panel" hidden={searchMode !== "route"}>
        <div className="search-workspace">
          <form className="search-card" onSubmit={rs.search}>
            <h1>{t("route.searchMode")}</h1>
            <div className="input-stack">
              {placeFields.map((field) => (
                <div className="place-field" key={field.id}>
                  <label htmlFor={field.id}>{field.label}</label>
                  <SuggestionInput
                    id={field.id}
                    value={field.value}
                    onChange={field.onChange}
                    onSelect={(place) => field.onChange(place.name, place)}
                    enabled={online && searchMode === "route" && !rs.demo && !field.point}
                    placeholder={field.placeholder}
                    enterKeyHint={field.enterKeyHint}
                  />
                </div>
              ))}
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
        {rs.error && online && <div className="error-box" role="alert">{t(rs.error)}</div>}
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
              const stations = routeTransfers(option).map(({ station }) => rs.demo
                ? t("station.title", { station: demoStationName(station, t) }) : stationLabel(station, language, t));
              return <button type="button" aria-pressed={index === rs.selected} className="route-option" key={option.id || index} onClick={() => {
                if (index !== rs.selected) rs.setResultView("steps");
                rs.patchRoute({ selected: index });
              }}>
                <small>{t("route.option", { number: index + 1 })}</small>
                <strong>{t("route.duration", { minutes: minutes(option.totalTime) })}</strong>
                <span>{t("route.optionDetails", summary, summary.transfers)}</span>
                {stations.length > 0 && <span className="transfer-route-label">{t("route.transferStations", { stations: stations.join(" · ") })}</span>}
                <span className="coverage">{rs.busy ? t("station.checking") : t("route.coverage", coverage)}</span>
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
      {SEARCH_MODES.filter((mode) => mode.render).map((mode) => (
        <div id={mode.panelId} key={mode.id} hidden={searchMode !== mode.id}>
          {searchMode === mode.id && mode.render(online)}
        </div>
      ))}
    </main>
    <footer>
      {t("app.footer")}
      <div className="contributors">
        {t("app.contributors")}{" "}
        {CONTRIBUTORS.map((name, index) => (
          <span key={name}>
            {index > 0 && " · "}
            <a href={`https://github.com/${name}`} target="_blank" rel="noreferrer">{name}</a>
          </span>
        ))}
      </div>
      <div>
        <a href="https://data.seoul.go.kr/dataList/OA-2751/F/1/datasetView.do" target="_blank" rel="noreferrer">{t("suggestions.stationSource")}</a>
      </div>
    </footer>
  </div>;
}

// Vite can re-evaluate this entry when station labels change during development.
const root = import.meta.hot?.data.root ?? createRoot(document.getElementById("root"));
if (import.meta.hot) import.meta.hot.data.root = root;
root.render(<LanguageProvider><App /></LanguageProvider>);

if (import.meta.env.PROD && window.isSecureContext && "serviceWorker" in navigator) {
  // The first install already has the current shell. Reloading as the worker
  // claims this tab would discard a search or waypoint opened during startup.
  let controller = navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    const next = navigator.serviceWorker.controller;
    if (controller && next && controller !== next) window.location.reload();
    controller = next;
  });
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: "none" }).catch((error) => {
      console.warn("Elego could not prepare offline access.", error);
    });
  }, { once: true });
}
