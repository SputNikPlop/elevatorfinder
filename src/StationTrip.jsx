import StationDirectory from "./StationDirectory.jsx";
import { guideChoices, stationElevators, stationLabel, tripLift } from "./stationGuides.js";
import { planFor } from "./stationPlans.js";
import StationPlanViewer from "./StationPlanViewer.jsx";
import { StationPoster } from "./StationPreview.jsx";
import { waypointsFor } from "./stationWaypoints.js";
import StationMap from "./StationMap.jsx";
import { PlatformLocations } from "./StationGuidance.jsx";
import HyehwaBriefing from "./HyehwaBriefing.jsx";
import { Fragment, useEffect, useRef, useState } from "react";
import {
  findElevatorMovement,
  findPlace,
  findSuggestions,
  findTransitRoutes,
  findTransferMovement,
} from "./api/routeApi.js";
import { directionLabel } from "./elevatorPresentation.js";
import { useLanguage } from "./i18n/LanguageProvider.jsx";
import { suggestionName } from "./i18n/messages.js";
import {
  elevatorStops,
  lineLabel,
  minutes,
  normalizeStationName,
  routeTransfers,
  stopKey,
  subwayLine,
  transferKey,
} from "./routeModel.js";
import { stationTripOptions, groundElevators, hyehwaApproach, resolveStationQuery } from "./stationTripModel.js";
import { boardingPosition } from "./boardingPosition.js";
import FacilityRow from "./FacilityRow.jsx";
import SuggestionInput from "./SuggestionInput.jsx";

const INITIAL_FROM = { name: "혜화", englishName: "Hyehwa" };
const INITIAL_TO = { name: "성수", englishName: "Seongsu" };
const UNAVAILABLE = { status: "unavailable", facilities: [], paths: [] };
const SAVED_PAIRS_KEY = "naeriljari-station-pairs-v1";
const MAX_SAVED_PAIRS = 12;
const HANGUL_REGEX = /\p{Script=Hangul}/u;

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
      ? stationLabel(endpoint, language, t)
      : language === "en" && endpoint.englishName
        ? endpoint.englishName.replace(/ Station$/u, "")
        : stationLabel(endpoint.name, language, t);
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
  const multipleLines = new Set(facilities.map(f => f.line).filter(Boolean)).size > 1;
  return (
    <div className="trip-ground">
      <h4>{t("stationTrip.groundAt", { station: endpointHeading(station, language, t) })}</h4>
      {facilities.length ? (
        <div className="trip-ground-list">
          {multipleLines && <small>{t("stationTrip.streetOtherLine")}</small>}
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

function TripStops({stops,line}) {
  const {t,language}=useLanguage();
  const [selected,setSelected]=useState(null);
  return <details className="trip-stops">
    <summary>{t("stationTrip.showStops",{count:stops.length})}</summary>
    <ol>{stops.map((stop,index)=>{
      const station=stationLabel(stop,language,t);
      const plan=index>0 && index<stops.length-1 && planFor(stop,line);
      return <li key={index}>
        {plan ? <button type="button" aria-haspopup="dialog" aria-label={t("plan.stop",{station})}
          onClick={()=>setSelected({plan,journey:{fromLine:line,previousStation:stops[index-1],nextStation:stops[index+1]}})}>
          {station}<span>3D</span></button> : station}
      </li>;
    })}</ol>
    {selected && <StationPlanViewer station={selected.plan.station} line={line} plan={selected.plan}
      journey={selected.journey} close={()=>setSelected(null)}/>}
  </details>;
}

function StreetDetails({ station, result, initiallyOpen = false }) {
  const { t } = useLanguage();
  const exits = groundElevators(result);
  if (!exits.length || exits.some(f => f.operating === false)) {
    return <GroundLocations station={station} result={result} />;
  }
  return (
    <details className="metro-group street-details" open={initiallyOpen}>
      <summary>{t("stationTrip.streetCount", { count: exits.length })}</summary>
      <GroundLocations station={station} result={result} />
    </details>
  );
}

function ArrivalElevatorBeforeBoarding({ leg, elevatorData }) {
  const { language, t } = useLanguage();
  const position = boardingPosition(leg, elevatorData, { requireSnapshotAgreement: true });
  const station = stationLabel(position.station, language, t);
  return (
    <div className="trip-boarding-position">
      <strong>{t("stationTrip.boardingPosition", { station })}</strong>
      {position.status === "candidate" ? (
        <p>{t("stationTrip.boardingCandidate", { door: position.doors[0] })}</p>
      ) : position.status === "multiple" ? (
        <p>{t("stationTrip.boardingMultiple", { doors: position.doors.join(" / ") })}</p>
      ) : (
        <p>{t(position.status === "conflict" ? "stationTrip.boardingConflict" : "stationTrip.boardingUnknown")}</p>
      )}
    </div>
  );
}

function mappedArrivalExitPlan(station, line) {
  const plan = planFor(station, line);
  return plan && waypointsFor(plan).some(point => point.hall && point.lift && !point.closureOnMap)
    ? plan : null;
}

function ArrivalExitGuide({ station, line, previousStation, leg, elevatorData, facilities }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const plan = mappedArrivalExitPlan(station, line);
  if (!plan) {
    return <p className="trip-caution">{t("stationTrip.no3DExitRoute")}</p>;
  }

  const position = boardingPosition(leg, elevatorData, { requireSnapshotAgreement: true });
  const records = stationElevators(station, elevatorData[stopKey(station, line)]?.facilities || []).records;
  const choice = tripLift(guideChoices(records), line, { previousStation, fromLine: line });
  const boarding = position.status === "candidate" && choice?.sign?.door === position.doors[0]
    ? { line, id: choice.id, door: choice.sign.door } : undefined;
  const startPoint = boarding && waypointsFor(plan, boarding).some(point => point.id === `boarding-${line}`)
    ? `boarding-${line}` : `platform-${line}`;

  return <div className="arrival-exit-guide">
    <button type="button" className="trip-model-toggle" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <StationPoster image={`plan-${plan.id}`} />
      <span className="trip-model-caption">
        <strong>{t("stationTrip.exit3DTitle")}</strong>
        <span className="briefing-toggle">{t("stationTrip.exit3DOpen")}</span>
      </span>
    </button>
    <small>{t("stationTrip.exit3DHint")}</small>
    {open && <StationPlanViewer station={station} line={line} plan={plan} boarding={boarding}
      startPoint={startPoint} overviewAtStart liftExitsOnly
      journey={{ fromLine: line, previousStation }} facilities={facilities}
      close={() => setOpen(false)} />}
  </div>;
}

function TransferGuide({ transfer, elevatorData, movement }) {
  const { t, language } = useLanguage();
  const paths = Array.isArray(movement?.paths) ? movement.paths : [];
  const { station, fromLine, toLine, previousStation, nextStation } = transfer;
  const arriving = elevatorData[stopKey(station, fromLine)];
  const from = lineLabel(fromLine, language);
  const to = lineLabel(toLine, language);
  return (
    <li className="trip-step">
      <span className="trip-step-type">{t("transfer.title")}</span>
      <h3>{t("stationTrip.transferAt", { station: stationLabel(station, language, t), from, to })}</h3>
      <PlatformLocations station={station} line={fromLine} result={arriving} previousStation={previousStation} role="exit" transfer />
      <SignCue label={t("stationTrip.signTransfer", { line: to })}
        detail={t("stationTrip.signDirection", { station: stationLabel(nextStation, language, t) })} />
      <StationMap station={station} line={fromLine} />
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
    </li>
  );
}

export function TripGuide({ trip, onRoute, busy }) {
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
  const firstDirection = rail[0].stops?.[1] || rail[0].end?.name;
  const fromName = typeof from === "string" ? from : from?.name || "";
  const toName = typeof to === "string" ? to : to?.name || "";
  const fromHeading = endpointHeading(from, language, t);
  const toHeading = endpointHeading(to, language, t);
  const previousStation = rail.at(-1).stops?.at(-2) || rail.at(-1).start?.name;
  const arrivalBriefing = hyehwaApproach(rail.at(-1));
  const hasArrival3D = Boolean(mappedArrivalExitPlan(toName, lastLine));
  const departure = elevatorData[stopKey(fromName, firstLine)];
  const arrival = elevatorData[stopKey(toName, lastLine)];
  // The whole-station request may return entrances on a different
  // operator's line. Keep them out of a route with no data for this leg.
  const startStreet = departure?.facilities?.length ? groundData[fromName] : departure;
  const endStreet = arrival?.facilities?.length ? groundData[toName] : arrival;
  const endFacilities = endStreet?.facilities?.length ? endStreet.facilities : arrival?.facilities;
  const missing = [[fromHeading, startStreet], [toHeading, endStreet]]
    .filter(([, result]) => !groundElevators(result).length);
  const coverage = missing.length === 2 ? t("stationTrip.noStreet")
    : missing.length ? t("stationTrip.oneStreet", { station: missing[0][0] }) : t("stationTrip.allStreet");

  return (
    <section className="station-trip-results" aria-live="polite">
      <div className="station-results-heading">
        <div>
          <span className="section-kicker">{t("stationTrip.guide")}</span>
          <h2>{fromHeading} → {toHeading}</h2>
        </div>
        <span>{t("route.estimate", { minutes: minutes(route.totalTime) })}</span>
      </div>
      {trip.options?.length > 1 && (
        <label className="trip-options">
          <span>{t("stationTrip.chooseRoute")}</span>
          <select disabled={busy} value={trip.options.indexOf(route)}
            onChange={event => onRoute(trip.options[Number(event.target.value)])}>
            {trip.options.map((option, index) => {
              const lines = option.legs.filter(leg => leg.mode === "SUBWAY")
                .map(leg => lineLabel(subwayLine(leg), language)).join(" → ");
              return <option value={index} key={index}>
                {t("stationTrip.summaryOption", { lines, minutes: minutes(option.totalTime) })}
              </option>;
            })}
          </select>
        </label>
      )}
      <p className="trip-summary">{t("stationTrip.summary", { transfers: transfers.length }, transfers.length)} · {coverage}</p>
      {busy && <p role="status">{t("stationTrip.searching")}</p>}
      <ol className="trip-guide-list">
        <li className="trip-step">
          <span className="trip-step-type">{t("stationTrip.start")}</span>
          <h3>{t("stationTrip.startAt", { station: fromHeading })}</h3>
          <SignCue label={t("stationTrip.signTrain", { line: lineLabel(firstLine, language) })}
            detail={firstDirection ? t("stationTrip.signDirection", { station: stationLabel(firstDirection, language, t) }) : undefined} />
          {departure?.facilities?.length > 0 && <StreetDetails station={from} result={startStreet} />}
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
                <h3>{t("stationTrip.rideLine", { line: lineLabel(line, language), direction: stationLabel(stops[1] || leg.end?.name, language, t) })}</h3>
                <ArrivalElevatorBeforeBoarding leg={leg} elevatorData={elevatorData} />
                <div className="trip-ride-overview">
                  <div className="trip-ride-stations">
                    <strong>{stationLabel(leg.start?.name, language, t)}</strong>
                    <span aria-hidden="true">→</span>
                    <strong>{stationLabel(leg.end?.name, language, t)}</strong>
                  </div>
                  <span className="trip-ride-time">{t("route.duration", { minutes: minutes(leg.sectionTime) })}</span>
                </div>
                {stops.length > 1 && <TripStops stops={stops} line={line} />}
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
          {previousStation && <p className="previous-stop">{t("stationTrip.atPrevious", {
            station: directionLabel(normalizeStationName(previousStation), lastLine, language),
          })}</p>}
          <ArrivalExitGuide station={toName} line={lastLine} previousStation={previousStation}
            leg={rail.at(-1)} elevatorData={elevatorData} facilities={endFacilities} />
          {arrivalBriefing && <HyehwaBriefing streetFacilities={endStreet?.facilities}
            approach={arrivalBriefing} facilities={arrival?.facilities} />}
          <StationDirectory name={toName} line={lastLine} previousStation={previousStation}
            paths={arrival?.paths} facilities={endFacilities} showGuide={false} />
          {arrival?.facilities?.length > 0 && <>
            <SignCue label={t("stationTrip.signExit")} />
            <StreetDetails station={to} result={endStreet} initiallyOpen={!hasArrival3D} />
          </>}
          <StationMap station={to} line={lastLine} />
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
      const options = stationTripOptions(await findTransitRoutes(start, end, signal), from, to);
      const [route] = options;
      if (!route) {
        setError("stationTrip.noSubway");
        return;
      }

      const data = await loadTripData(route, from, to, signal);
      if (signal.aborted || !online) return;

      setTrip({ route, options, from: fromEp, to: toEp, ...data });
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

  async function changeRoute(route) {
    if (!online || !route || requestRef.current) return;
    const request = new AbortController();
    requestRef.current = request;
    setBusy(true);
    try {
      const data = await loadTripData(route, trip.from.name, trip.to.name, request.signal);
      if (!request.signal.aborted) setTrip({ ...trip, route, ...data });
    } finally {
      if (requestRef.current === request) {
        setBusy(false);
        requestRef.current = null;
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
            requestRef.current?.abort();
            setTrip(null);
            window.scrollTo({ top: 0, behavior: "instant" });
          }}
        >
          {t("stationTrip.back")}
        </button>
        <TripGuide key={trip.options.indexOf(trip.route)} trip={trip} onRoute={changeRoute} busy={busy} />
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
                onSuggestionsChange={items => {
                  if (items.length) suggestionsByFieldRef.current[f.id] = { query: normalizeLookupText(f.input), items };
                }}
                enabled={online && !f.selected && !busy}
                placeholder={t("stationTrip.stationPlaceholder")}
                enterKeyHint={f.hint}
              />
            </div>
          ))}
        </div>
        <button className="search-button" type="submit" disabled={busy || !online}
          onMouseDown={event => event.preventDefault()}>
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
