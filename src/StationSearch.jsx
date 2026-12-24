import { useEffect, useRef, useState } from "react";
import { findElevatorMovement, findSuggestions } from "./api/routeApi.js";
import { normalizeStationName } from "./routeModel.js";
import { FacilityGroup, stationGroups } from "./StationGuidance.jsx";
import { guideStation, stationLabel } from "./stationGuides.js";
import { planFor } from "./stationPlans.js";
import { englishStationLabel } from "../server/stationLabels.js";
import StationDirectory from "./StationDirectory.jsx";
import HyehwaBriefing from "./HyehwaBriefing.jsx";
import { useLanguage } from "./i18n/LanguageProvider.jsx";
import { suggestionName } from "./i18n/messages.js";
import StationMap from "./StationMap.jsx";
import SuggestionInput from "./SuggestionInput.jsx";

const SAVED_STATIONS_KEY = "naeriljari-saved-stations-v1";
const MAX_SAVED_STATIONS = 20;

function readSavedStations() {
  try {
    if (typeof localStorage === "undefined") return [];
    const raw = JSON.parse(localStorage.getItem(SAVED_STATIONS_KEY) || "[]");
    if (!Array.isArray(raw)) return [];

    return raw
      .map((entry) => {
        if (typeof entry === "string") {
          const name = normalizeStationName(entry) || entry.trim();
          return name ? { name, englishName: "" } : null;
        }
        if (entry && typeof entry.name === "string") {
          const name = normalizeStationName(entry.name) || entry.name.trim();
          const englishName =
            typeof entry.englishName === "string" ? entry.englishName.trim() : "";
          return name ? { name, englishName } : null;
        }
        return null;
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

function writeSavedStations(stations) {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(SAVED_STATIONS_KEY, JSON.stringify(stations));
  } catch {
    // Private browsing or storage quota limits can block writes.
  }
}

function normalizeLookupText(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\s*station$/i, "")
    .replace(/역$/, "")
    .trim();
}

function resolveFreeTextStation(rawInput, suggestions) {
  const needle = normalizeLookupText(rawInput);
  if (!needle || !Array.isArray(suggestions) || suggestions.length === 0) {
    return null;
  }

  const candidatesFor = (station) =>
    [
      station?.name,
      station?.englishName,
      suggestionName(station, "en"),
      suggestionName(station, "ko"),
    ]
      .map(normalizeLookupText)
      .filter(Boolean);

  const exact = suggestions.find((station) => candidatesFor(station).includes(needle));
  if (exact) return exact;

  const prefixMatches = suggestions.filter((station) =>
    candidatesFor(station).some((candidate) => candidate.startsWith(needle))
  );
  return prefixMatches.length === 1 ? prefixMatches[0] : null;
}

function resolveEnglishName(station, fallbackInput = "") {
  const koreanName = normalizeStationName(station?.name ?? fallbackInput) || fallbackInput.trim();
  const fromObj =
    typeof station?.englishName === "string" ? station.englishName.trim() : "";
  const fromHelper = station ? suggestionName(station, "en").trim() : "";
  const candidate = fromObj || fromHelper;

  if (candidate && (normalizeStationName(candidate) !== koreanName || !/\p{Script=Hangul}/u.test(candidate))) {
    return candidate;
  }

  const trimmedInput = String(fallbackInput ?? "").trim();
  if (trimmedInput && !/\p{Script=Hangul}/u.test(trimmedInput)) {
    return trimmedInput;
  }

  return "";
}

function getStationDisplayValue(selectedStation, query, language) {
  if (!selectedStation) return query;
  if (language === "en") {
    return resolveEnglishName(selectedStation, query) || selectedStation.name || query;
  }
  return selectedStation.name || suggestionName(selectedStation, "ko") || query;
}

function formatSavedStationLabel(entry, language, t) {
  if (language === "en") {
    const enName = resolveEnglishName(entry);
    if (enName) return enName;
  }
  return t("station.title", { station: entry.name });
}

function compareLines(a, b) {
  const strA = String(a ?? "").trim();
  const strB = String(b ?? "").trim();
  const numA = Number(strA.replace(/호선$/, ""));
  const numB = Number(strB.replace(/호선$/, ""));
  const aIsNum = strA !== "" && Number.isFinite(numA);
  const bIsNum = strB !== "" && Number.isFinite(numB);

  if (aIsNum && bIsNum) return numA - numB;
  if (aIsNum) return -1;
  if (bIsNum) return 1;
  if (!strA) return 1;
  if (!strB) return -1;
  return strA.localeCompare(strB, "ko");
}

function groupByLine(facilities) {
  const groups = new Map();
  for (const facility of facilities) {
    const line = facility?.line || "";
    if (!groups.has(line)) groups.set(line, []);
    groups.get(line).push(facility);
  }
  return [...groups].sort(([a], [b]) => compareLines(a, b));
}

export function getEmptyMessageKey(result, known = true) {
  if (result?.status === "not_configured") return "station.notConfigured";
  if (result?.status === "unavailable" || result?.sources?.seoul === "rejected") return "station.sourceUnavailable";
  return known ? "station.noData" : "station.invalidName";
}

function LineFacilityGroups({ station, facilities }) {
  const { t } = useLanguage();
  return groupByLine(facilities).map(([line, rows]) => {
    const groups = stationGroups(station, line, rows);
    const title = t(line ? "line.title" : "line.unknown", { line });
    return (
      <section className="station-line" key={line || "unknown"} aria-label={title}>
        <h3>{title} <span>{t("station.platformCount", { count: rows.length })}</span></h3>
        {Object.entries(groups).map(([type, items]) => (
          <FacilityGroup key={type} type={type} station={station} line={line} facilities={items} />
        ))}
        <StationMap station={station} line={line} />
      </section>
    );
  });
}

export default function StationSearch({ online }) {
  const { language, t } = useLanguage();
  const requestRef = useRef(null);
  const suggestionsRef = useRef([]);

  const [query, setQuery] = useState("");
  const [selectedStation, setSelectedStation] = useState(null);
  const [searched, setSearched] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [savedStations, setSavedStations] = useState(() => readSavedStations());

  function updateSavedStations(updater) {
    setSavedStations((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      writeSavedStations(next);
      return next;
    });
  }

  function toggleStation() {
    const station = searched?.name;
    if (!station) return;

    const englishName = searched?.englishName || "";
    updateSavedStations((prev) => {
      if (prev.some((item) => item.name === station)) {
        return prev.filter((item) => item.name !== station);
      }
      return [{ name: station, englishName }, ...prev].slice(0, MAX_SAVED_STATIONS);
    });
  }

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
    setResult(null);
    setError("");
    setBusy(false);
  }, [online]);

  async function search(event, savedEntry) {
    event?.preventDefault();
    if (!online || requestRef.current) return;
    event?.currentTarget?.querySelector("input")?.blur();

    const controller = new AbortController();
    requestRef.current = controller;
    setBusy(true);
    setError("");

    try {
      let pool = suggestionsRef.current;
      if (!savedEntry && !selectedStation && (!Array.isArray(pool) || pool.length === 0) && query.trim()) {
        const fetched = await findSuggestions(query.trim(), "station", controller.signal).catch(() => []);
        if (controller.signal.aborted || !online) return;
        pool = Array.isArray(fetched) ? fetched : [];
      }

      const matchedFreeText =
        !savedEntry && !selectedStation
          ? resolveFreeTextStation(query, pool)
          : null;

      const effectiveStation = savedEntry ?? selectedStation ?? matchedFreeText;
      const station = guideStation(effectiveStation?.name ?? query);
      if (!station) {
        setError("error.stationInput");
        return;
      }

      const englishName = effectiveStation?.englishName || englishStationLabel(station) || resolveEnglishName(effectiveStation, query);

      if (matchedFreeText) {
        setSelectedStation(
          englishName ? { ...matchedFreeText, englishName } : matchedFreeText
        );
      }

      setResult(null);
      setSearched({ name: station, englishName, known: Boolean(effectiveStation || englishStationLabel(station) || planFor(station)) });

      const details = await findElevatorMovement(station, "", controller.signal);
      if (!controller.signal.aborted && online) {
        setResult(details);
      }
    } catch (cause) {
      if (!controller.signal.aborted && online) {
        setResult({ status: "unavailable", facilities: [] });
        if (cause?.code === "invalid_station") setError("error.invalidStation");
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setBusy(false);
      }
    }
  }

  const facilities = Array.isArray(result?.facilities) ? result.facilities : [];
  const hyehwa = searched?.name === "혜화" && stationGroups("혜화", "4", facilities);
  const isSaved = searched?.name
    ? savedStations.some((item) => item.name === searched.name)
    : false;
  const inputValue = getStationDisplayValue(selectedStation, query, language);
  const resolvedSearchedEnglish = searched ? resolveEnglishName(searched) : "";
  const stationHeading =
    language === "en" && resolvedSearchedEnglish
      ? resolvedSearchedEnglish
      : stationLabel(searched?.name, language, t);

  return (
    <section className="station-search" aria-label={t("station.searchLabel")}>
      <form className="station-search-card" onSubmit={search}>
        <h1>{t("station.searchMode")}</h1>
        <label htmlFor="station-name">{t("station.nameLabel")}</label>
        <div className="station-search-input">
          <SuggestionInput
            id="station-name"
            type="station"
            value={inputValue}
            onChange={(value) => {
              setSelectedStation(null);
              setQuery(value);
            }}
            onSelect={(station) => {
              setSelectedStation(station);
              setQuery(getStationDisplayValue(station, "", language));
            }}
            onSuggestionsChange={(items) => {
              suggestionsRef.current = Array.isArray(items) ? items : [];
            }}
            enabled={online && !selectedStation && !busy}
            placeholder={t("station.example")}
            enterKeyHint="search"
          />
          <button className="search-button" type="submit" disabled={busy || !online}
            onMouseDown={event => event.preventDefault()}>
            {t(busy ? "station.searching" : "station.search")}
          </button>
        </div>
        <p>{t("station.searchHelp")}</p>
      </form>

      {savedStations.length > 0 && (
        <section className="trip-saved station-saved" aria-label={t("stationTrip.savedStations")}>
          <h2>{t("stationTrip.savedStations")}</h2>
          <ul>
            {savedStations.map((entry) => {
              const label = formatSavedStationLabel(entry, language, t);
              return (
                <li key={entry.name}>
                  <button
                    type="button"
                    className="trip-saved-open"
                    disabled={busy || !online}
                    onClick={() => {
                      setSelectedStation(entry);
                      setQuery(getStationDisplayValue(entry, entry.name, language));
                      search(null, entry);
                    }}
                  >
                    {label}
                  </button>
                  <button
                    type="button"
                    className="station-favorite-star"
                    aria-pressed="true"
                    aria-label={t("stationTrip.removeStation", { station: label })}
                    onClick={() =>
                      updateSavedStations((prev) =>
                        prev.filter((item) => item.name !== entry.name)
                      )
                    }
                  >
                    ★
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

      {result && online && (
        <div className="station-results" aria-live="polite">
          <div className="station-results-heading">
            <div>
              <span className="section-kicker">{t("station.searchMode")}</span>
              <div className="station-title-row">
                <h2>{stationHeading}</h2>
                {searched?.name && (
                  <button
                    type="button"
                    className="station-favorite-star"
                    aria-pressed={isSaved}
                    aria-label={t(
                      isSaved ? "stationTrip.removeStation" : "stationTrip.saveStationNamed",
                      { station: stationHeading }
                    )}
                    onClick={toggleStation}
                  >
                    {isSaved ? "★" : "☆"}
                  </button>
                )}
              </div>
            </div>
            <span>{t("station.facilityCount", { count: facilities.length })}</span>
          </div>

          {!facilities.length && <div className="station-no-data" role="status">
            {t(getEmptyMessageKey(result, searched.known))}
          </div>}
          {hyehwa && <HyehwaBriefing streetFacilities={hyehwa.street} facilities={hyehwa.platform} />}
          <StationDirectory key={searched.name} name={searched.name} paths={result.paths}
            facilities={facilities} />
          {facilities.length > 0 ? (
            <>
              <LineFacilityGroups station={searched.name} facilities={facilities} />
              <p className="station-source">{t("station.source")}</p>
            </>
          ) : (
            <StationMap station={searched.name} line={Object.keys(planFor(searched.name)?.files || {})[0]} />
          )}
        </div>
      )}
    </section>
  );
}
