import { Fragment, useEffect, useId, useRef, useState } from "react";
import { findElevatorMovement, findPlace, findSuggestions, findTransitRoutes, findTransferMovement } from "./api/routeApi.js";
import { selectDirectionalElevators } from "./elevatorDirection.js";
import { isGroundExitFacility } from "./elevatorPresentation.js";
import { useLanguage } from "./i18n/LanguageProvider.jsx";
import { suggestionName } from "./i18n/messages.js";
import { elevatorStops, minutes, normalizeStationName, routeTransfers, stopKey, subwayLine, transferKey } from "./routeModel.js";
import { chooseStationTrip, groundElevators, resolveStationQuery } from "./stationTripModel.js";
import FacilityRow from "./FacilityRow.jsx";
import SuggestionInput from "./SuggestionInput.jsx";

const initialFrom = "혜화역";
const initialTo = "성수역";
const unavailable = { status: "unavailable", facilities: [], paths: [] };
const savedPairsKey = "naeriljari-station-pairs-v1";
const savedStationsKey = "naeriljari-saved-stations-v1";

function readSavedPairs() {
  try {
    const pairs = JSON.parse(localStorage.getItem(savedPairsKey) || "[]");
    return Array.isArray(pairs) ? pairs.filter((pair) => typeof pair?.from === "string" && typeof pair?.to === "string") : [];
  } catch { return []; }
}

function readSavedStations() {
  try {
    const stations = JSON.parse(localStorage.getItem(savedStationsKey) || "[]");
    return Array.isArray(stations) ? stations.filter((station) => typeof station === "string" && station.trim()) : [];
  } catch { return []; }
}
const stationMaps = {
  "혜화|4": "station-maps/hyehwa-line4.jpg",
  "동대문역사문화공원|4": "station-maps/ddp-line4.jpg",
  "동대문역사문화공원|2": "station-maps/ddp-line2.jpg",
  "성수|2": "station-maps/seongsu-line2.jpg",
};

function stationTitle(name, t) {
  return t("station.title", { station: normalizeStationName(name) });
}

function StationMap({ station, line }) {
  const { t } = useLanguage();
  const dialogRef = useRef(null);
  const titleId = useId();
  const [zoom, setZoom] = useState(100);
  const image = stationMaps[`${normalizeStationName(station)}|${line}`];
  if (!image) return null;
  const title = t("stationTrip.mapTitle", { station: stationTitle(station, t), line });
  function openMap() {
    setZoom(window.matchMedia("(max-width: 600px)").matches ? 200 : 100);
    dialogRef.current?.showModal();
  }
  return <div className="trip-map">
    <button type="button" className="trip-map-open" onClick={openMap} aria-label={t("stationTrip.mapOpenLabel", { title })}>
      <img src={`${import.meta.env.BASE_URL}${image}`} alt="" loading="lazy" />
      <span><strong>{title}</strong><small>{t("stationTrip.mapOpen")}</small></span>
    </button>
    <dialog ref={dialogRef} className="trip-map-dialog" aria-labelledby={titleId} onClick={(event) => { if (event.target === dialogRef.current) dialogRef.current.close(); }}>
      <div className="trip-map-dialog-head">
        <strong id={titleId}>{title}</strong>
        <div className="trip-map-controls">
          <button type="button" aria-label={t("stationTrip.mapZoomOut")} disabled={zoom <= 100} onClick={() => setZoom((value) => value - 50)}>−</button>
          <span aria-live="polite">{zoom}%</span>
          <button type="button" aria-label={t("stationTrip.mapZoomIn")} disabled={zoom >= 300} onClick={() => setZoom((value) => value + 50)}>+</button>
          <button type="button" className="trip-map-close" aria-label={t("stationTrip.mapClose")} onClick={() => dialogRef.current?.close()}>×</button>
        </div>
      </div>
      <div className="trip-map-viewer"><img src={`${import.meta.env.BASE_URL}${image}`} alt={title} style={{ width: `${zoom}%` }} /></div>
      <p>{t("stationTrip.mapNote")}</p>
    </dialog>
  </div>;
}

function SignCue({ label, detail }) {
  const { t } = useLanguage();
  return <div className="trip-sign-cue">
    <svg viewBox="0 0 48 48" role="img" aria-label={t("stationTrip.elevatorSymbol")}>
      <rect x="1" y="1" width="46" height="46" rx="7" fill="#165747" />
      <path d="M13 12V6m0 0-3 3m3-3 3 3M35 6v6m0 0-3-3m3 3 3-3" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="9" y="17" width="30" height="23" rx="2" fill="none" stroke="white" strokeWidth="2" />
      <path d="M24 18v21" stroke="white" strokeWidth="1.5" />
      <circle cx="17" cy="24" r="2.4" fill="white" /><path d="M17 28v8m-4-5h8" stroke="white" strokeWidth="2" strokeLinecap="round" />
      <circle cx="31" cy="24" r="2.4" fill="white" /><path d="M31 28v8m-4-5h8" stroke="white" strokeWidth="2" strokeLinecap="round" />
    </svg>
    <div><small>{t("stationTrip.signLookFor")}</small><strong>{label}</strong>{detail && <span>{detail}</span>}</div>
  </div>;
}

function GroundLocations({ station, result }) {
  const { t } = useLanguage();
  const facilities = groundElevators(result);
  return <div className="trip-ground">
    <h4>{t("stationTrip.groundAt", { station: stationTitle(station, t) })}</h4>
    {facilities.length ? <div className="trip-ground-list">
        {facilities.map((facility, index) => <div className="trip-ground-option" key={`${facility.line}-${facility.location}-${index}`}>
          {facility.line && <small className="trip-line-label">{t("line.title", { line: facility.line })}</small>}
          <FacilityRow facility={facility} />
        </div>)}
      </div> : <p className="trip-caution">{t(result?.status === "unavailable" ? "stationTrip.dataUnavailable" : "stationTrip.groundUnknown")}</p>}
  </div>;
}

function PlatformLocations({ station, line, result, nextStation, previousStation, arrivingTransfer = false }) {
  const { t } = useLanguage();
  const facilities = (result?.facilities || []).filter((facility) => !isGroundExitFacility(facility));
  const selected = arrivingTransfer ? null : selectDirectionalElevators(facilities, { nextStation, previousStation });
  const shown = arrivingTransfer ? facilities : selected.facilities;
  return <div className="trip-platform">
    <h4>{t("stationTrip.platformAt", { station: stationTitle(station, t), line })}</h4>
    {selected?.status === "unverified" && <p className="trip-caution">{t("stationTrip.directionUnverified")}</p>}
    {shown.length ? shown.map((facility, index) => <FacilityRow facility={facility} key={`${facility.location}-${index}`} />)
      : selected?.status !== "unverified" && <p className="trip-caution">{t("stationTrip.platformUnknown")}</p>}
  </div>;
}

function TransferGuide({ transfer, elevatorData, movement }) {
  const { t } = useLanguage();
  const arriving = elevatorData[stopKey(transfer.station, transfer.fromLine)];
  const departing = elevatorData[stopKey(transfer.station, transfer.toLine)];
  const paths = movement?.paths || [];
  return <li className="trip-step">
    <span className="trip-step-type">{t("transfer.title")}</span>
    <h3>{t("stationTrip.transferAt", { station: stationTitle(transfer.station, t), from: transfer.fromLine, to: transfer.toLine })}</h3>
    <SignCue label={t("stationTrip.signTransfer", { line: transfer.toLine })} detail={t("stationTrip.signDirection", { station: stationTitle(transfer.nextStation, t) })} />
    <div className="trip-map-pair"><StationMap station={transfer.station} line={transfer.fromLine} /><StationMap station={transfer.station} line={transfer.toLine} /></div>
    <PlatformLocations station={transfer.station} line={transfer.fromLine} result={arriving} arrivingTransfer />
    {paths.length ? <div className="trip-transfer-path">
      <strong>{t("transfer.details")}</strong>
      {paths.map((path, index) => <div key={index}><small>{path.from} → {path.to}</small><ol>{path.steps.map((step, stepIndex) => <li key={stepIndex}>{step}</li>)}</ol></div>)}
      <small>{t("transfer.source")}</small>
    </div> : null}
    <PlatformLocations station={transfer.station} line={transfer.toLine} result={departing} nextStation={transfer.nextStation} />
  </li>;
}

function TripGuide({ trip }) {
  const { t } = useLanguage();
  const { route, elevatorData, groundData, transferData, from, to } = trip;
  const rail = route.legs.filter((leg) => leg.mode === "SUBWAY");
  const transfers = routeTransfers(route);
  const first = rail[0];
  const last = rail.at(-1);
  const firstLine = subwayLine(first);
  const lastLine = subwayLine(last);

  return <section className="station-trip-results" aria-live="polite">
    <div className="station-results-heading">
      <div><span className="section-kicker">{t("stationTrip.guide")}</span><h2>{stationTitle(from, t)} → {stationTitle(to, t)}</h2></div>
      <span>{t("route.estimate", { minutes: minutes(route.totalTime) })}</span>
    </div>
    <p className="trip-summary">{t("stationTrip.summary", { transfers: transfers.length })}</p>
    <ol className="trip-guide-list">
      <li className="trip-step">
        <span className="trip-step-type">{t("stationTrip.start")}</span>
        <h3>{t("stationTrip.startAt", { station: stationTitle(from, t) })}</h3>
        <SignCue label={t("stationTrip.signTrain", { line: firstLine })} detail={t("stationTrip.signDirection", { station: stationTitle(first.stops?.[1] || first.end?.name, t) })} />
        <StationMap station={from} line={firstLine} />
        <GroundLocations station={from} result={groundData[from]} />
        <p>{t("stationTrip.followSigns", { line: firstLine })}</p>
        <PlatformLocations station={from} line={firstLine} result={elevatorData[stopKey(from, firstLine)]} nextStation={first.stops?.[1] || first.end?.name} />
      </li>
      {rail.map((leg, index) => {
        const stops = leg.stops || [];
        const line = subwayLine(leg);
        const transfer = transfers.find((item) => item.fromLine === line && item.toLine === subwayLine(rail[index + 1] || {}) && item.station === normalizeStationName(leg.end?.name));
        return <Fragment key={`${line}-${index}`}>
          <li className="trip-step">
            <span className="trip-step-type">{t("stationTrip.ride")}</span>
            <h3>{t("stationTrip.rideLine", { line, direction: stationTitle(stops[1] || leg.end?.name, t) })}</h3>
            <div className="trip-ride-overview">
              <div className="trip-ride-stations"><strong>{stationTitle(leg.start?.name, t)}</strong><span aria-hidden="true">→</span><strong>{stationTitle(leg.end?.name, t)}</strong></div>
              <span className="trip-ride-time">{t("route.duration", { minutes: minutes(leg.sectionTime) })}</span>
            </div>
            {stops.length > 1 && <details className="trip-stops"><summary>{t("stationTrip.showStops", { count: stops.length })}</summary><ol>{stops.map((stop, stopIndex) => <li key={`${stop}-${stopIndex}`}>{stationTitle(stop, t)}</li>)}</ol></details>}
          </li>
          {transfer && <TransferGuide transfer={transfer} elevatorData={elevatorData} movement={transferData[transferKey(transfer)]} />}
        </Fragment>;
      })}
      <li className="trip-step">
        <span className="trip-step-type">{t("stationTrip.arrive")}</span>
        <h3>{t("stationTrip.arriveAt", { station: stationTitle(to, t) })}</h3>
        <SignCue label={t("stationTrip.signExit")} />
        <StationMap station={to} line={lastLine} />
        <p>{t("stationTrip.arrivalNextStep")}</p>
        <GroundLocations station={to} result={groundData[to]} />
      </li>
    </ol>
    <p className="trip-map-credit"><a href="https://www.data.go.kr/data/15004974/fileData.do" target="_blank" rel="noreferrer">{t("stationTrip.mapCredit")}</a></p>
    <p className="trip-safety">{t("stationTrip.safety")}</p>
  </section>;
}

export default function StationTrip({ online }) {
  const { language, t } = useLanguage();
  const requestRef = useRef(null);
  const [fromInput, setFromInput] = useState(initialFrom);
  const [toInput, setToInput] = useState(initialTo);
  const [fromSelected, setFromSelected] = useState(null);
  const [toSelected, setToSelected] = useState(null);
  const [trip, setTrip] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [savedPairs, setSavedPairs] = useState([]);
  const [savedStations, setSavedStations] = useState([]);

  useEffect(() => setSavedPairs(readSavedPairs()), []);
  useEffect(() => setSavedStations(readSavedStations()), []);

  function updateSavedPairs(next) {
    setSavedPairs(next);
    try { localStorage.setItem(savedPairsKey, JSON.stringify(next)); } catch { /* Private browsing can disable storage. */ }
  }

  function saveTrip() {
    if (!trip) return;
    const pair = { from: trip.from, to: trip.to };
    updateSavedPairs([pair, ...savedPairs.filter((item) => item.from !== pair.from || item.to !== pair.to)].slice(0, 12));
  }

  function updateSavedStations(next) {
    setSavedStations(next);
    try { localStorage.setItem(savedStationsKey, JSON.stringify(next)); } catch { /* Private browsing can disable storage. */ }
  }

  function saveStation(value) {
    const station = normalizeStationName(value);
    if (!station || savedStations.includes(station)) return;
    updateSavedStations([station, ...savedStations].slice(0, 20));
  }

  useEffect(() => () => requestRef.current?.abort(), []);
  useEffect(() => {
    if (online) return;
    requestRef.current?.abort();
    requestRef.current = null;
    setBusy(false);
    setTrip(null);
  }, [online]);

  async function search(event, savedPair) {
    event?.preventDefault();
    if (!online || requestRef.current) return;
    const rawFrom = normalizeStationName(savedPair?.from || fromSelected?.name || fromInput);
    const rawTo = normalizeStationName(savedPair?.to || toSelected?.name || toInput);
    if (!rawFrom || !rawTo || rawFrom === rawTo) { setError("stationTrip.invalidPair"); return; }
    const request = new AbortController();
    const { signal } = request;
    requestRef.current = request;
    setError("");
    setTrip(null);
    setBusy(true);
    try {
      const [fromSuggestions, toSuggestions] = await Promise.all([
        !savedPair && fromSelected ? [fromSelected] : findSuggestions(rawFrom, "station", signal).catch(() => []),
        !savedPair && toSelected ? [toSelected] : findSuggestions(rawTo, "station", signal).catch(() => []),
      ]);
      const from = resolveStationQuery(rawFrom, fromSuggestions);
      const to = resolveStationQuery(rawTo, toSuggestions);
      if (from === to) { setError("stationTrip.invalidPair"); return; }
      const [start, end] = await Promise.all([findPlace(`${from}역`, signal), findPlace(`${to}역`, signal)]);
      const found = await findTransitRoutes(start, end, signal);
      const route = chooseStationTrip(found, from, to);
      if (!route) { setError("stationTrip.noSubway"); return; }
      const stops = elevatorStops(route);
      const transfers = routeTransfers(route);
      const [lineEntries, groundEntries, transferEntries] = await Promise.all([
        Promise.all(stops.map(async (stop) => {
          try { return [stopKey(stop.name, stop.line), await findElevatorMovement(stop.name, stop.line, signal)]; }
          catch { return [stopKey(stop.name, stop.line), unavailable]; }
        })),
        Promise.all([...new Set([from, to])].map(async (name) => {
          try { return [name, await findElevatorMovement(name, "", signal)]; }
          catch { return [name, unavailable]; }
        })),
        Promise.all(transfers.map(async (transfer) => {
          try { return [transferKey(transfer), await findTransferMovement(transfer, signal)]; }
          catch { return [transferKey(transfer), unavailable]; }
        })),
      ]);
      if (signal.aborted || !navigator.onLine) return;
      setTrip({ route, from, to, elevatorData: Object.fromEntries(lineEntries), groundData: Object.fromEntries(groundEntries), transferData: Object.fromEntries(transferEntries) });
    } catch (cause) {
      if (!signal.aborted && navigator.onLine) setError(cause?.messageKey || "error.routeSearch");
    } finally {
      if (requestRef.current === request) {
        requestRef.current = null;
        setBusy(false);
      }
    }
  }

  return <section className="station-trip">
    <form className="station-trip-form" onSubmit={search}>
      <h1>{t("stationTrip.tab")}</h1>
      <p>{t("stationTrip.intro")}</p>
      <div className="station-trip-inputs">
        <div><div className="trip-field-heading"><label htmlFor="trip-from">{t("stationTrip.from")}</label><button type="button" disabled={!normalizeStationName(fromSelected?.name || fromInput) || savedStations.includes(normalizeStationName(fromSelected?.name || fromInput))} onClick={() => saveStation(fromSelected?.name || fromInput)}>{savedStations.includes(normalizeStationName(fromSelected?.name || fromInput)) ? t("stationTrip.stationSaved") : t("stationTrip.saveStation")}</button></div><SuggestionInput id="trip-from" type="station" value={fromSelected ? suggestionName(fromSelected, language) : fromInput} onChange={(value) => { setFromSelected(null); setFromInput(value); }} onSelect={(station) => { setFromSelected(station); setFromInput(station.name); }} enabled={online && !fromSelected} placeholder={t("stationTrip.stationPlaceholder")} enterKeyHint="next" /></div>
        <div><div className="trip-field-heading"><label htmlFor="trip-to">{t("stationTrip.to")}</label><button type="button" disabled={!normalizeStationName(toSelected?.name || toInput) || savedStations.includes(normalizeStationName(toSelected?.name || toInput))} onClick={() => saveStation(toSelected?.name || toInput)}>{savedStations.includes(normalizeStationName(toSelected?.name || toInput)) ? t("stationTrip.stationSaved") : t("stationTrip.saveStation")}</button></div><SuggestionInput id="trip-to" type="station" value={toSelected ? suggestionName(toSelected, language) : toInput} onChange={(value) => { setToSelected(null); setToInput(value); }} onSelect={(station) => { setToSelected(station); setToInput(station.name); }} enabled={online && !toSelected} placeholder={t("stationTrip.stationPlaceholder")} enterKeyHint="search" /></div>
      </div>
      <button className="search-button" type="submit" disabled={busy || !online}>{t(busy ? "stationTrip.searching" : "stationTrip.search")}</button>
      <small>{t("stationTrip.example")}</small>
    </form>
    {savedStations.length > 0 && <section className="trip-saved" aria-label={t("stationTrip.savedStations")}>
      <h2>{t("stationTrip.savedStations")}</h2>
      <ul>{savedStations.map((station) => <li key={station}>
        <strong className="trip-saved-name">{stationTitle(station, t)}</strong>
        <button type="button" className="trip-saved-place" onClick={() => { setFromSelected(null); setFromInput(`${station}역`); }}>{t("stationTrip.useFrom")}</button>
        <button type="button" className="trip-saved-place" onClick={() => { setToSelected(null); setToInput(`${station}역`); }}>{t("stationTrip.useTo")}</button>
        <button type="button" className="trip-saved-remove" aria-label={t("stationTrip.removeStation", { station: stationTitle(station, t) })} onClick={() => updateSavedStations(savedStations.filter((item) => item !== station))}>×</button>
      </li>)}</ul>
    </section>}
    {savedPairs.length > 0 && <section className="trip-saved" aria-label={t("stationTrip.saved")}>
      <h2>{t("stationTrip.saved")}</h2>
      <ul>{savedPairs.map((pair) => <li key={`${pair.from}|${pair.to}`}>
        <button type="button" className="trip-saved-open" disabled={busy || !online} onClick={() => { setFromSelected(null); setToSelected(null); setFromInput(`${pair.from}역`); setToInput(`${pair.to}역`); search(null, pair); }}>{stationTitle(pair.from, t)} <span aria-hidden="true">→</span> {stationTitle(pair.to, t)}</button>
        <button type="button" className="trip-saved-remove" aria-label={t("stationTrip.removeSaved", { from: stationTitle(pair.from, t), to: stationTitle(pair.to, t) })} onClick={() => updateSavedPairs(savedPairs.filter((item) => item.from !== pair.from || item.to !== pair.to))}>×</button>
      </li>)}</ul>
    </section>}
    {error && online && <div className="error-box" role="alert">{t(error)}</div>}
    {trip && online && <><div className="trip-save-action"><button type="button" onClick={saveTrip} disabled={savedPairs.some((pair) => pair.from === trip.from && pair.to === trip.to)}>{savedPairs.some((pair) => pair.from === trip.from && pair.to === trip.to) ? t("stationTrip.savedTrip") : t("stationTrip.saveTrip")}</button></div><TripGuide trip={trip} /></>}
  </section>;
}
