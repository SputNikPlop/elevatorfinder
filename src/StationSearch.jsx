import { useEffect, useRef, useState } from "react";
import { findElevatorMovement, findSuggestions } from "./api/routeApi.js";
import { normalizeStationName } from "./routeModel.js";
import { isGroundExitFacility } from "./elevatorPresentation.js";
import { useLanguage } from "./i18n/LanguageProvider.jsx";
import { suggestionName } from "./i18n/messages.js";
import FacilityRow from "./FacilityRow.jsx";
import HyehwaBriefing from "./HyehwaBriefing.jsx";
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

function getEmptyMessageKey(result) {
  if (result?.status === "not_configured") return "station.notConfigured";
  if (result?.sources?.seoul === "rejected") return "station.sourceUnavailable";
  return "station.noData";
}

function facilityKey(facility, line, index, includeLocation) {
  if (facility?.id != null) return facility.id;
  const locationPart = includeLocation ? `-${facility?.location ?? ""}` : "";
  return `${line}-${facility?.name ?? ""}${locationPart}-${index}`;
}

function LineFacilityGroups({ facilities, mode, t, showHyehwaBriefing = false }) {
  const grouped = groupByLine(facilities);

  if (mode === "ground") {
    return grouped.map(([line, items]) => (
      <div className="station-ground-line" key={line || "unknown"}>
        <strong>{t(line ? "line.title" : "line.unknown", { line })}</strong>
        {items.map((facility, index) => (
          <FacilityRow
            key={facilityKey(facility, line, index, false)}
            facility={facility}
          />
        ))}
      </div>
    ));
  }

  return grouped.map(([line, items]) => (
    <section
      className="station-line"
      key={line || "unknown"}
      aria-label={t(line ? "line.title" : "line.unknown", { line })}
    >
      <h3>
        {t(line ? "line.platform" : "line.unknown", { line })}{" "}
        <span>{t("station.platformCount", { count: items.length })}</span>
      </h3>
      {items.map((facility, index) => (
        <div key={facilityKey(facility, line, index, true)}>
          <FacilityRow facility={facility} />
          {showHyehwaBriefing && line === "4" &&
            /동대문.*방면\s*3-4/u.test(`${facility.location ?? ""} ${facility.name ?? ""}`) &&
            <HyehwaBriefing />}
        </div>
      ))}
    </section>
  ));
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
      const normalized = normalizeStationName(effectiveStation?.name ?? query);
      const station = /^hyehwa(?:\s+station)?$/i.test(normalized) ? "혜화" : normalized;
      if (!station) {
        setError("error.stationInput");
        return;
      }

      const englishName = station === "혜화" ? "Hyehwa Station" : resolveEnglishName(effectiveStation, query);

      if (matchedFreeText) {
        setSelectedStation(
          englishName ? { ...matchedFreeText, englishName } : matchedFreeText
        );
      }

      setResult(null);
      setSearched({ name: station, englishName });

      const details = await findElevatorMovement(station, "", controller.signal);
      if (!controller.signal.aborted && online) {
        setResult(details);
      }
    } catch (cause) {
      if (!controller.signal.aborted && online) {
        setError(cause?.messageKey || "error.stationSearch");
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setBusy(false);
      }
    }
  }

  const facilities = Array.isArray(result?.facilities) ? result.facilities : [];
  const hasBriefing = searched?.name === "혜화";
  const platformFacilities = facilities.filter((facility) => !isGroundExitFacility(facility));
  const exitFacilities = facilities.filter(isGroundExitFacility);
  const isSaved = searched?.name
    ? savedStations.some((item) => item.name === searched.name)
    : false;
  const inputValue = getStationDisplayValue(selectedStation, query, language);
  const resolvedSearchedEnglish = searched ? resolveEnglishName(searched) : "";
  const stationHeading =
    language === "en" && resolvedSearchedEnglish
      ? resolvedSearchedEnglish
      : t("station.title", { station: searched?.name ?? "" });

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
            enabled={online && !selectedStation}
            placeholder={t("station.example")}
            enterKeyHint="search"
          />
          <button className="search-button" type="submit" disabled={busy || !online}>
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

          {facilities.length > 0 ? (
            <>
              <p className="station-results-help">{t("station.directionsHelp")}</p>
              <LineFacilityGroups facilities={platformFacilities} mode="platform" t={t} showHyehwaBriefing={hasBriefing} />
              <p className="station-source">{t("station.source")}</p>
            </>
          ) : (
            <div className="station-no-data">{t(getEmptyMessageKey(result))}</div>
          )}

          {exitFacilities.length > 0 && (
            <section className="station-ground">
              <h3>
                {t("elevator.ground")}{" "}
                <span>{t("station.exitCount", { count: exitFacilities.length })}</span>
              </h3>
              <p>{t("station.groundHelp")}</p>
              <LineFacilityGroups facilities={exitFacilities} mode="ground" t={t} />
            </section>
          )}
        </div>
      )}
    </section>
  );
}
