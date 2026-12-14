import { Fragment, useEffect, useId, useRef, useState } from "react";
import {
  findElevatorMovement,
  findPlace,
  findSuggestions,
  findTransitRoutes,
  findTransferMovement,
} from "./api/routeApi.js";
import { selectDirectionalElevators } from "./elevatorDirection.js";
import { isGroundExitFacility } from "./elevatorPresentation.js";
import { useLanguage } from "./i18n/LanguageProvider.jsx";
import { suggestionName } from "./i18n/messages.js";
import {
  elevatorStops,
  minutes,
  normalizeStationName,
  routeTransfers,
  stopKey,
  subwayLine,
  transferKey,
} from "./routeModel.js";
import { chooseStationTrip, groundElevators, hyehwaArrivalBriefing, resolveStationQuery } from "./stationTripModel.js";
import HyehwaBriefing from "./HyehwaBriefing.jsx";
import FacilityRow from "./FacilityRow.jsx";
import SuggestionInput from "./SuggestionInput.jsx";

const INITIAL_FROM = { name: "혜화", englishName: "Hyehwa" };
const INITIAL_TO = { name: "성수", englishName: "Seongsu" };
const UNAVAILABLE = { status: "unavailable", facilities: [], paths: [] };
const SAVED_PAIRS_KEY = "naeriljari-station-pairs-v1";
const MAX_SAVED_PAIRS = 12;
const HANGUL_REGEX = /\p{Script=Hangul}/u;

const STATION_MAPS = {
  "혜화|4": "station-maps/hyehwa-line4.jpg",
  "동대문역사문화공원|4": "station-maps/ddp-line4.jpg",
  "동대문역사문화공원|2": "station-maps/ddp-line2.jpg",
  "성수|2": "station-maps/seongsu-line2.jpg",
};

function isEnglishStationName(value) {
  return Boolean(value && !HANGUL_REGEX.test(value));
}

function normalizeLookupText(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

const toEndpoint = (entry) => {
  if (typeof entry === "string") {
    const name = normalizeStationName(entry) || entry.trim();
    return name ? { name, englishName: "" } : null;
  }
  if (entry && typeof entry.name === "string") {
    const name = normalizeStationName(entry.name) || entry.name.trim();
    const rawEnglish = typeof entry.englishName === "string" ? entry.englishName.trim() : "";
    const englishName = rawEnglish || (isEnglishStationName(name) ? name : "");
    return name ? { name, englishName } : null;
  }
  return null;
};

function readSavedPairs() {
  try {
    if (typeof localStorage === "undefined") return [];
    const raw = JSON.parse(localStorage.getItem(SAVED_PAIRS_KEY) || "[]");
    if (!Array.isArray(raw)) return [];

    const seen = new Set();
    const normalized = [];
    for (const pair of raw) {
      const from = toEndpoint(pair?.from);
      const to = toEndpoint(pair?.to);
      if (!from || !to) continue;
      const key = `${from.name}|${to.name}`;
      if (seen.has(key)) continue;
      seen.add(key);
      normalized.push({ from, to });
      if (normalized.length >= MAX_SAVED_PAIRS) break;
    }
    return normalized;
  } catch {
    return [];
  }
}

function writeSavedPairs(pairs) {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(SAVED_PAIRS_KEY, JSON.stringify(pairs.slice(0, MAX_SAVED_PAIRS)));
    }
  } catch {}
}

async function fetchStationSuggestions(query, signal) {
  try {
    const items = await findSuggestions(query, "station", signal);
    return Array.isArray(items) ? items : [];
  } catch (cause) {
    if (signal?.aborted) return [];
    if (import.meta.env?.DEV) {
      console.error("Station suggestion lookup failed:", cause);
    }
    return [];
  }
}

const stationTitle = (name, t) => t("station.title", { station: normalizeStationName(name) || name });
const endpointText = (selected, rawInput, language) =>
  !selected
    ? rawInput
    : language === "en"
      ? selected.englishName || suggestionName(selected, "en") || selected.name
      : selected.name || suggestionName(selected, "ko") || rawInput;
const endpointHeading = (endpoint, language, t) =>
  !endpoint
    ? ""
    : typeof endpoint === "string"
      ? stationTitle(endpoint, t)
      : language === "en" && endpoint.englishName
        ? endpoint.englishName
        : stationTitle(endpoint.name, t);
const facilityKey = (facility, index, includeLine = false) =>
  facility?.id != null
    ? facility.id
    : `${includeLine ? `${facility?.line ?? ""}-` : ""}${facility?.location ?? ""}-${index}`;

async function fetchMap(items, getKey, fetcher, signal) {
  return Object.fromEntries(
    await Promise.all(
      items.map(async (item) => {
        try {
          return [getKey(item), await fetcher(item, signal)];
        } catch {
          return [getKey(item), UNAVAILABLE];
        }
      })
    )
  );
}

async function loadTripData(route, from, to, signal) {
  const stops = [...new Map(elevatorStops(route).map((s) => [stopKey(s.name, s.line), s])).values()];
  const transfers = [...new Map(routeTransfers(route).map((tr) => [transferKey(tr), tr])).values()];
  const [elevatorData, groundData, transferData] = await Promise.all([
    fetchMap(stops, (s) => stopKey(s.name, s.line), (s, sig) => findElevatorMovement(s.name, s.line, sig), signal),
    fetchMap([...new Set([from, to])], (name) => name, (name, sig) => findElevatorMovement(name, "", sig), signal),
    fetchMap(transfers, (tr) => transferKey(tr), (tr, sig) => findTransferMovement(tr, sig), signal),
  ]);
  return { elevatorData, groundData, transferData };
}

function StationMap({ station, line }) {
  const { language, t } = useLanguage();
  const dialogRef = useRef(null);
  const backdropDownRef = useRef(false);
  const titleId = useId();
  const [zoom, setZoom] = useState(100);
  const image =
    STATION_MAPS[`${normalizeStationName(typeof station === "string" ? station : station?.name)}|${line}`];
  if (!image) return null;

  const title = t("stationTrip.mapTitle", { station: endpointHeading(station, language, t), line });
  const src = `${import.meta.env.BASE_URL}${image}`;
  const openMap = () => {
    setZoom(typeof window !== "undefined" && window.matchMedia("(max-width: 600px)").matches ? 200 : 100);
    dialogRef.current?.showModal();
  };
  const handleClick = (e) => {
    const close = e.target === dialogRef.current && backdropDownRef.current;
    backdropDownRef.current = false;
    if (close) dialogRef.current?.close();
  };

  return (
    <div className="trip-map">
      <button type="button" className="trip-map-open" onClick={openMap} aria-label={t("stationTrip.mapOpenLabel", { title })}>
        <img src={src} alt="" loading="lazy" />
        <span>
          <strong>{title}</strong>
          <small>{t("stationTrip.mapOpen")}</small>
        </span>
      </button>
      <dialog
        ref={dialogRef}
        className="trip-map-dialog"
        aria-labelledby={titleId}
        onPointerDown={(e) => {
          backdropDownRef.current = e.target === dialogRef.current;
        }}
        onClick={handleClick}
      >
        <div className="trip-map-dialog-head">
          <strong id={titleId}>{title}</strong>
          <div className="trip-map-controls">
            <button type="button" aria-label={t("stationTrip.mapZoomOut")} disabled={zoom <= 100} onClick={() => setZoom((z) => Math.max(100, z - 50))}>
              −
            </button>
            <span aria-live="polite">{zoom}%</span>
            <button type="button" aria-label={t("stationTrip.mapZoomIn")} disabled={zoom >= 300} onClick={() => setZoom((z) => Math.min(300, z + 50))}>
              +
            </button>
            <button type="button" className="trip-map-close" aria-label={t("stationTrip.mapClose")} onClick={() => dialogRef.current?.close()}>
              ×
            </button>
          </div>
        </div>
        <div className="trip-map-viewer">
          <img src={src} alt={title} style={{ width: `${zoom}%`, maxWidth: "none" }} />
        </div>
        <p>{t("stationTrip.mapNote")}</p>
      </dialog>
    </div>
  );
}

function SignCue({ label, detail }) {
  const { t } = useLanguage();
  return (
    <div className="trip-sign-cue">
      <svg viewBox="0 0 48 48" role="img" aria-label={t("stationTrip.elevatorSymbol")}>
        <rect x="1" y="1" width="46" height="46" rx="7" fill="#165747" />
        <path d="M13 12V6m0 0-3 3m3-3 3 3M35 6v6m0 0-3-3m3 3 3-3" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="9" y="17" width="30" height="23" rx="2" fill="none" stroke="white" strokeWidth="2" />
        <path d="M24 18v21" stroke="white" strokeWidth="1.5" />
        <circle cx="17" cy="24" r="2.4" fill="white" />
        <path d="M17 28v8m-4-5h8" stroke="white" strokeWidth="2" strokeLinecap="round" />
        <circle cx="31" cy="24" r="2.4" fill="white" />
        <path d="M31 28v8m-4-5h8" stroke="white" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <div>
        <small>{t("stationTrip.signLookFor")}</small>
        <strong>{label}</strong>
        {detail && <span>{detail}</span>}
      </div>
    </div>
  );
}

function GroundLocations({ station, result }) {
  const { language, t } = useLanguage();
  const facilities = groundElevators(result);
  return (
    <div className="trip-ground">
      <h4>{t("stationTrip.groundAt", { station: endpointHeading(station, language, t) })}</h4>
      {facilities.length ? (
        <div className="trip-ground-list">
          {facilities.map((facility, i) => (
            <div className="trip-ground-option" key={facilityKey(facility, i, true)}>
              {facility.line && <small className="trip-line-label">{t("line.title", { line: facility.line })}</small>}
              <FacilityRow facility={facility} />
            </div>
          ))}
        </div>
      ) : (
        <p className="trip-caution">
          {t(result?.status === "unavailable" ? "stationTrip.dataUnavailable" : "stationTrip.groundUnknown")}
        </p>
      )}
    </div>
  );
}

function PlatformLocations({ station, line, result, nextStation, previousStation, arrivingTransfer = false }) {
  const { language, t } = useLanguage();
  const facilities = (result?.facilities || []).filter((f) => !isGroundExitFacility(f));
  const selected = arrivingTransfer ? null : selectDirectionalElevators(facilities, { nextStation, previousStation });
  const shown = arrivingTransfer ? facilities : selected.facilities;

  return (
    <div className="trip-platform">
      <h4>{t("stationTrip.platformAt", { station: endpointHeading(station, language, t), line })}</h4>
      {selected?.status === "unverified" && <p className="trip-caution">{t("stationTrip.directionUnverified")}</p>}
      {shown.length
        ? shown.map((facility, i) => <FacilityRow facility={facility} key={facilityKey(facility, i)} />)
        : selected?.status !== "unverified" && <p className="trip-caution">{t("stationTrip.platformUnknown")}</p>}
    </div>
  );
}

function TransferGuide({ transfer, elevatorData, movement }) {
  const { t } = useLanguage();
  const paths = movement?.paths || [];
  return (
    <li className="trip-step">
      <span className="trip-step-type">{t("transfer.title")}</span>
      <h3>{t("stationTrip.transferAt", { station: stationTitle(transfer.station, t), from: transfer.fromLine, to: transfer.toLine })}</h3>
      <SignCue label={t("stationTrip.signTransfer", { line: transfer.toLine })} detail={t("stationTrip.signDirection", { station: stationTitle(transfer.nextStation, t) })} />
      <div className="trip-map-pair">
        <StationMap station={transfer.station} line={transfer.fromLine} />
        <StationMap station={transfer.station} line={transfer.toLine} />
      </div>
      <PlatformLocations station={transfer.station} line={transfer.fromLine} result={elevatorData[stopKey(transfer.station, transfer.fromLine)]} arrivingTransfer />
      {paths.length > 0 && (
        <div className="trip-transfer-path">
          <strong>{t("transfer.details")}</strong>
          {paths.map((path, i) => (
            <div key={path.id ?? `${path.from ?? ""}-${path.to ?? ""}-${i}`}>
              <small>{path.from} → {path.to}</small>
              <ol>
                {(path.steps || []).map((step, sIdx) => (
                  <li key={`${step}-${sIdx}`}>{step}</li>
                ))}
              </ol>
            </div>
          ))}
          <small>{t("transfer.source")}</small>
        </div>
      )}
      <PlatformLocations station={transfer.station} line={transfer.toLine} result={elevatorData[stopKey(transfer.station, transfer.toLine)]} nextStation={transfer.nextStation} />
    </li>
  );
}

function TripGuide({ trip }) {
  const { language, t } = useLanguage();
  const { route, elevatorData, groundData, transferData, from, to } = trip;
  const legs = Array.isArray(route?.legs) ? route.legs : [];
  const rail = legs.filter((leg) => leg.mode === "SUBWAY");
  if (!rail.length) {
    return (
      <section className="station-trip-results" aria-live="polite">
        <p className="trip-caution">{t("stationTrip.noSubway")}</p>
      </section>
    );
  }

  const transfers = routeTransfers(route);
  const firstLine = subwayLine(rail[0]);
  const lastLine = subwayLine(rail.at(-1));
  const arrivalBriefing = hyehwaArrivalBriefing(rail.at(-1));
  const firstDirection = rail[0].stops?.[1] || rail[0].end?.name;
  const fromName = typeof from === "string" ? from : from?.name || "";
  const toName = typeof to === "string" ? to : to?.name || "";
  const fromHeading = endpointHeading(from, language, t);
  const toHeading = endpointHeading(to, language, t);

  return (
    <section className="station-trip-results" aria-live="polite">
      <div className="station-results-heading">
        <div>
          <span className="section-kicker">{t("stationTrip.guide")}</span>
          <h2>{fromHeading} → {toHeading}</h2>
        </div>
        <span>{t("route.estimate", { minutes: minutes(route.totalTime) })}</span>
      </div>
      <p className="trip-summary">{t("stationTrip.summary", { transfers: transfers.length })}</p>
      <ol className="trip-guide-list">
        <li className="trip-step">
          <span className="trip-step-type">{t("stationTrip.start")}</span>
          <h3>{t("stationTrip.startAt", { station: fromHeading })}</h3>
          <SignCue label={t("stationTrip.signTrain", { line: firstLine })} detail={firstDirection ? t("stationTrip.signDirection", { station: stationTitle(firstDirection, t) }) : undefined} />
          <StationMap station={from} line={firstLine} />
          <GroundLocations station={from} result={groundData[fromName]} />
          <p>{t("stationTrip.followSigns", { line: firstLine })}</p>
          <PlatformLocations station={from} line={firstLine} result={elevatorData[stopKey(fromName, firstLine)]} nextStation={firstDirection} />
        </li>
        {rail.map((leg, i) => {
          const stops = leg.stops || [];
          const line = subwayLine(leg);
          const legIndex = legs.indexOf(leg);
          const transfer = transfers.find(
            (item) =>
              item.fromIndex === legIndex ||
              (item.fromIndex === undefined &&
                item.fromLine === line &&
                item.toLine === subwayLine(rail[i + 1] || {}) &&
                item.station === normalizeStationName(leg.end?.name))
          );
          return (
            <Fragment key={`${line}-${legIndex >= 0 ? legIndex : i}`}>
              <li className="trip-step">
                <span className="trip-step-type">{t("stationTrip.ride")}</span>
                <h3>{t("stationTrip.rideLine", { line, direction: stationTitle(stops[1] || leg.end?.name, t) })}</h3>
                <div className="trip-ride-overview">
                  <div className="trip-ride-stations">
                    <strong>{stationTitle(leg.start?.name, t)}</strong>
                    <span aria-hidden="true">→</span>
                    <strong>{stationTitle(leg.end?.name, t)}</strong>
                  </div>
                  <span className="trip-ride-time">{t("route.duration", { minutes: minutes(leg.sectionTime) })}</span>
                </div>
                {stops.length > 1 && (
                  <details className="trip-stops">
                    <summary>{t("stationTrip.showStops", { count: stops.length })}</summary>
                    <ol>
                      {stops.map((stop, sIdx) => (
                        <li key={`${stop}-${sIdx}`}>{stationTitle(stop, t)}</li>
                      ))}
                    </ol>
                  </details>
                )}
              </li>
              {transfer && (
                <TransferGuide
                  transfer={transfer}
                  elevatorData={elevatorData}
                  movement={transferData[transferKey(transfer)]}
                />
              )}
            </Fragment>
          );
        })}
        <li className="trip-step">
          <span className="trip-step-type">{t("stationTrip.arrive")}</span>
          <h3>{t("stationTrip.arriveAt", { station: toHeading })}</h3>
          {arrivalBriefing && <HyehwaBriefing liftOnly={arrivalBriefing === "lift"} />}
          <SignCue label={t("stationTrip.signExit")} />
          <StationMap station={to} line={lastLine} />
          <p>{t("stationTrip.arrivalNextStep")}</p>
          <GroundLocations station={to} result={groundData[toName]} />
        </li>
      </ol>
      <p className="trip-map-credit">
        <a href="https://www.data.go.kr/data/15004974/fileData.do" target="_blank" rel="noreferrer">
          {t("stationTrip.mapCredit")}
        </a>
      </p>
      <p className="trip-safety">{t("stationTrip.safety")}</p>
    </section>
  );
}

export default function StationTrip({ online }) {
  const { language, t } = useLanguage();
  const requestRef = useRef(null);
  const suggestionsByFieldRef = useRef({
    "trip-from": { query: "", items: [] },
    "trip-to": { query: "", items: [] },
  });

  const [fromInput, setFromInput] = useState(() => endpointText(INITIAL_FROM, INITIAL_FROM.name, language));
  const [toInput, setToInput] = useState(() => endpointText(INITIAL_TO, INITIAL_TO.name, language));
  const [fromSelected, setFromSelected] = useState(INITIAL_FROM);
  const [toSelected, setToSelected] = useState(INITIAL_TO);
  const [trip, setTrip] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [savedPairs, setSavedPairs] = useState(() => readSavedPairs());

  const updateSavedPairs = (updater) =>
    setSavedPairs((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      const capped = next.slice(0, MAX_SAVED_PAIRS);
      writeSavedPairs(capped);
      return capped;
    });

  useEffect(() => {
    return () => {
      requestRef.current?.abort();
      requestRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (online) return;
    requestRef.current?.abort();
    requestRef.current = null;
    setBusy(false);
    setTrip(null);
    setError("");
  }, [online]);

  async function resolveEndpointSuggestions(fieldId, chosen, rawQuery, signal) {
    if (chosen) return [chosen];
    const normalized = normalizeLookupText(rawQuery);
    const cached = suggestionsByFieldRef.current[fieldId];
    if (cached && cached.query === normalized && Array.isArray(cached.items) && cached.items.length > 0) {
      return cached.items;
    }
    return fetchStationSuggestions(rawQuery, signal);
  }

  async function search(event, savedPair) {
    event?.preventDefault();
    if (!online || requestRef.current) return;

    const chosenFrom = savedPair ? savedPair.from : fromSelected;
    const chosenTo = savedPair ? savedPair.to : toSelected;
    const rawFrom = (chosenFrom?.name ?? fromInput).trim();
    const rawTo = (chosenTo?.name ?? toInput).trim();
    if (!rawFrom || !rawTo) {
      setError("stationTrip.invalidPair");
      return;
    }

    const request = new AbortController();
    const { signal } = request;
    requestRef.current = request;
    setError("");
    setTrip(null);
    setBusy(true);

    try {
      const [fromSug, toSug] = await Promise.all([
        resolveEndpointSuggestions("trip-from", chosenFrom, rawFrom, signal),
        resolveEndpointSuggestions("trip-to", chosenTo, rawTo, signal),
      ]);
      if (signal.aborted) return;

      const resFrom = chosenFrom?.name ?? resolveStationQuery(rawFrom, fromSug);
      const resTo = chosenTo?.name ?? resolveStationQuery(rawTo, toSug);
      const from = normalizeStationName(resFrom) || resFrom;
      const to = normalizeStationName(resTo) || resTo;
      if (!from || !to || from === to) {
        setError("stationTrip.invalidPair");
        return;
      }

      const matchFrom = fromSug.find((s) => normalizeStationName(s?.name) === from || s?.name === from);
      const matchTo = toSug.find((s) => normalizeStationName(s?.name) === to || s?.name === to);
      const fromEp = {
        name: from,
        englishName: chosenFrom?.englishName || matchFrom?.englishName || (isEnglishStationName(from) ? from : ""),
      };
      const toEp = {
        name: to,
        englishName: chosenTo?.englishName || matchTo?.englishName || (isEnglishStationName(to) ? to : ""),
      };

      const [start, end] = await Promise.all([findPlace(`${from}역`, signal), findPlace(`${to}역`, signal)]);
      const route = chooseStationTrip(await findTransitRoutes(start, end, signal), from, to);
      if (!route) {
        setError("stationTrip.noSubway");
        return;
      }

      const data = await loadTripData(route, from, to, signal);
      if (signal.aborted || !online) return;

      setTrip({ route, from: fromEp, to: toEp, ...data });
      updateSavedPairs((prev) => [
        { from: fromEp, to: toEp },
        ...prev.filter((p) => p.from.name !== from || p.to.name !== to),
      ]);
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch (cause) {
      if (!signal.aborted && online) {
        setError(cause?.messageKey || "error.routeSearch");
      }
    } finally {
      if (requestRef.current === request) {
        requestRef.current = null;
        setBusy(false);
      }
    }
  }

  if (trip && online) {
    return (
      <section className="station-trip station-trip-page" aria-label={t("stationTrip.tab")}>
        <button
          type="button"
          className="trip-back"
          onClick={() => {
            setTrip(null);
            window.scrollTo({ top: 0, behavior: "instant" });
          }}
        >
          {t("stationTrip.back")}
        </button>
        <TripGuide trip={trip} />
      </section>
    );
  }

  const fields = [
    {
      id: "trip-from",
      label: t("stationTrip.from"),
      selected: fromSelected,
      input: fromInput,
      setSelected: setFromSelected,
      setInput: setFromInput,
      hint: "next",
    },
    {
      id: "trip-to",
      label: t("stationTrip.to"),
      selected: toSelected,
      input: toInput,
      setSelected: setToSelected,
      setInput: setToInput,
      hint: "search",
    },
  ];

  return (
    <section className="station-trip" aria-label={t("stationTrip.tab")}>
      <form className="station-trip-form" onSubmit={search}>
        <h1>{t("stationTrip.tab")}</h1>
        <p>{t("stationTrip.intro")}</p>
        <div className="station-trip-inputs">
          {fields.map((f) => (
            <div key={f.id}>
              <label htmlFor={f.id}>{f.label}</label>
              <SuggestionInput
                id={f.id}
                type="station"
                value={endpointText(f.selected, f.input, language)}
                onChange={(val) => {
                  suggestionsByFieldRef.current[f.id] = { query: normalizeLookupText(val), items: [] };
                  f.setSelected(null);
                  f.setInput(val);
                  if (error) setError("");
                }}
                onSelect={(st) => {
                  f.setSelected(st);
                  f.setInput(endpointText(st, st.name, language));
                  if (error) setError("");
                }}
                enabled={online && !f.selected}
                placeholder={t("stationTrip.stationPlaceholder")}
                enterKeyHint={f.hint}
              />
            </div>
          ))}
        </div>
        <button className="search-button" type="submit" disabled={busy || !online}>
          {t(busy ? "stationTrip.searching" : "stationTrip.search")}
        </button>
        <small>{t("stationTrip.example")}</small>
      </form>
      {savedPairs.length > 0 && (
        <section className="trip-saved" aria-label={t("stationTrip.history")}>
          <h2>{t("stationTrip.history")}</h2>
          <ul>
            {savedPairs.map((pair) => {
              const fromLabel = endpointHeading(pair.from, language, t);
              const toLabel = endpointHeading(pair.to, language, t);
              return (
                <li key={`${pair.from.name}|${pair.to.name}`}>
                  <button
                    type="button"
                    className="trip-saved-open"
                    disabled={busy || !online}
                    onClick={() => {
                      setFromSelected(pair.from);
                      setToSelected(pair.to);
                      setFromInput(endpointText(pair.from, pair.from.name, language));
                      setToInput(endpointText(pair.to, pair.to.name, language));
                      search(null, pair);
                    }}
                  >
                    {fromLabel} <span aria-hidden="true">→</span> {toLabel}
                  </button>
                  <button
                    type="button"
                    className="trip-saved-remove"
                    aria-label={t("stationTrip.removeHistory", { from: fromLabel, to: toLabel })}
                    onClick={() =>
                      updateSavedPairs((prev) =>
                        prev.filter((item) => item.from.name !== pair.from.name || item.to.name !== pair.to.name)
                      )
                    }
                  >
                    ×
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {error && online && (
        <div className="error-box" role="alert">
          {t(error)}
        </div>
      )}
    </section>
  );
}
