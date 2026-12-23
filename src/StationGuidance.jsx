import { useLanguage } from "./i18n/LanguageProvider.jsx";
import { directionGroups, directionLabel, groupFacilities } from "./elevatorPresentation.js";
import { selectDirectionalElevators } from "./elevatorDirection.js";
import { directionTerminus } from "./subwayNetwork.js";
import { stationLabel } from "./stationGuides.js";
import { elevatorLookupLine, lineLabel, normalizeStationName } from "./routeModel.js";
import { planFor } from "./stationPlans.js";
import FacilityRow from "./FacilityRow.jsx";

export function stationGroups(station, line, facilities) {
  const floor = planFor(station, line)?.platforms.find(p => p.line === line)?.floor;
  return groupFacilities(facilities, floor);
}

function DirectionRow({ group, line, role, detail }) {
  const { t, language } = useLanguage();
  const { rows, doors, direction } = group;
  const label = directionLabel(direction, line, language);
  const [door, ...others] = doors;
  if (others.length || rows.length > 1) {
    const outages = rows.filter(row => row.operating === false);
    return (
      <details className="door-report">
        <summary>
          <span>{t("stationTrip.signDirection", { station: label })} <b>{door}</b>
            {others.length > 0 && <> ({t("station.doorConflict", { doors: others.join(", ") })})</>}
          </span>
          <small>{[...new Set(rows.map(row => row.section))].filter(Boolean).join(" · ")}</small>
          {outages.length > 0 && <strong className="readable-status outage">{t("elevator.outage")}</strong>}
          {others.length > 0 && <small className="door-alert">{t("station.confirmDoor")}</small>}
        </summary>
        {rows.map((row, index) => <FacilityRow key={index} facility={row} grouped />)}
      </details>
    );
  }
  let instruction;
  if (role === "exit" && door && rows[0].operating === true) {
    const text = t("station.alightDoor", { direction: label, door });
    const [before, after] = text.split(door);
    instruction = <>{before}<b className="door-code">{door}</b>{after}</>;
  }
  return <FacilityRow facility={rows[0]} instruction={instruction} detail={detail} grouped />;
}

export function FacilityGroup({ type, facilities, station, line, role, detail, title }) {
  const { t } = useLanguage();
  if (!facilities?.length) return null;
  return (
    <section className={"facility-group group-" + type}>
      <h4>{title || t("station.role." + type)}</h4>
      {type === "platform" || type === "corridor"
        ? directionGroups(facilities, { station, line }).map((group, index) =>
            <DirectionRow key={index} group={group} line={line} role={role} detail={detail} />)
        : facilities.map((facility, index) =>
            <FacilityRow key={facility.id ?? index} facility={facility} grouped />)}
    </section>
  );
}

// Station trips and Directions use the same selection, status and caution.
// Concourse and corridor signs must never generate train-door instructions.
export function PlatformLocations({ station, line, result, nextStation, previousStation, role, transfer = false }) {
  const { language, t } = useLanguage();
  const name = normalizeStationName(station?.name || station);
  const action = role || (previousStation ? "exit" : "entry");
  const title = action === "entry"
    ? t("stationTrip.platformAccessAt", { station: stationLabel(name, language, t), line: lineLabel(line, language) })
    : lineLabel(line, language) + " · " + t("station.role." + action);
  const named = line && !elevatorLookupLine(line);
  if (!result && !named) {
    return <div className="trip-platform"><h4>{title}</h4><p role="status">{t("station.checking")}</p></div>;
  }
  const facilities = named ? [] : (result?.facilities || []).filter(f => !f.line || !line || f.line === line);
  if (!facilities.length) {
    const unavailable = result?.status === "unavailable" || result?.sources?.seoul === "rejected";
    const key = named || result?.status === "unsupported" || line === "9" ? "station.noLineData"
      : unavailable ? "station.sourceUnavailable" : result?.status === "not_configured" ? "station.notConfigured" : "station.noData";
    return <div className="trip-platform"><h4>{title}</h4><p className="trip-caution">{t(key)}</p></div>;
  }

  const groups = stationGroups(name, line, facilities);
  const context = { station: name, line, nextStation, previousStation };
  const selected = selectDirectionalElevators(groups.platform, context);
  const matched = selected.status === "matched";
  const terminus = matched && directionTerminus(name, line, selected.direction);
  const detail = terminus && t("stationTrip.terminal", { station: directionLabel(terminus, line, language) });

  return (
    <div className="trip-platform">
      <h4>{title}</h4>
      {selected.status === "unverified" && <p className="trip-caution" role="status">{t("stationTrip.directionUnverified")}</p>}
      {!selected.facilities.length && <p className="trip-caution">{t("station.noPlatform")}</p>}
      {directionGroups(selected.facilities, context).map((group, index) =>
        <DirectionRow key={index} group={group} line={line} role={matched ? action : undefined} detail={detail} />)}
      {(action === "exit" || transfer) &&
        <FacilityGroup type="concourse" facilities={groups.concourse} station={name} line={line} />}
      <FacilityGroup type="corridor" facilities={groups.corridor} station={name} line={line} />
      {groups.other.length > 0 && <FacilityGroup type="other" facilities={groups.other} station={name} line={line} />}
    </div>
  );
}
