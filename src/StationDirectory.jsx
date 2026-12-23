import { useLanguage } from "./i18n/LanguageProvider.jsx";
import { RoomLocation, RoomWaypoint } from "./NursingRooms.jsx";
import { roomsForStation } from "./nursingRooms.js";
import { normalizeStationName } from "./routeModel.js";
import directory from "./metroDirectory.json";
import LiftGuide from "./LiftGuide.jsx";
import { PlanOnlyPreview } from "./StationPreview.jsx";
import FacilityRow from "./FacilityRow.jsx";
import { availableGuides, liftLabel, stationElevators } from "./stationGuides.js";

function ElevatorRow({lift, showStatus}) {
  const { t,language } = useLanguage();
  const { facility, id, levels, place, signs } = lift;
  const status = facility?.operating === false ? "outage" : facility?.operating === true ? "working" : "unknown";
  return <details className="metro-lift">
    <summary>
      <span className="metro-signs">
        {signs.length ? signs.map(sign=>
          <span key={sign.direction+sign.door}>{liftLabel(lift,sign,language,t)} <b>{sign.door}{sign.conflict && sign.alternative ? ` / ${sign.alternative}` : ""}</b>
            {sign.conflict && <small className="door-alert">{t("station.confirmDoor")}</small>}</span>
        ) : liftLabel(lift,null,language,t)}
      </span>
      <span className="metro-levels">{levels}
        {showStatus && <span className={"guide-status "+status}>{t("elevator."+status)}</span>}
      </span>
    </summary>
    <div lang="ko">{id} · {facility?.location || place}{facility?.statusText && " · "+facility.statusText}</div>
  </details>;
}

function ElevatorList({station, records, remaining}) {
  const {t} = useLanguage();
  const lines = [...new Set(records.map(r=>r.line))];
  const allWorking = !remaining.length && records.every(r=>r.facility?.operating===true);
  const matched = records.some(r=>r.facility?.operating != null);
  return <details className="metro-group">
    <summary>{records.some(r=>r.facility) ? t("station.inventory") : t("metro.directory",{total:records.length})}
      {allWorking && <span className="guide-status working">{t("metro.allWorking")}</span>}
      {!matched && <span className="guide-status">{t("elevator.unknown")}</span>}
    </summary>
    {lines.map(line=><div className="metro-line" key={line}>
      <strong>{t(line ? "line.title" : "line.unknown",{line})}</strong>
      {records.filter(r=>r.line===line).map(lift=><ElevatorRow lift={lift} key={lift.id} showStatus={!allWorking && matched} />)}
    </div>)}
    {remaining.length > 0 && <details className="metro-lift">
      <summary>{t("metro.otherReports",{total:remaining.length})}</summary>
      {remaining.map((f,i)=><div key={i}>
        {f.line && <strong>{t("line.title",{line:f.line})}</strong>}
        <FacilityRow facility={f} />
      </div>)}
    </details>}
    {station === "혜화" && <p>{t("metro.mapNote")}</p>}
    <small>{t(matched ? "metro.verify" : "metro.snapshot")}</small>
    <a href="https://www.data.go.kr/data/15044261/fileData.do" target="_blank" rel="noreferrer">{t("metro.source")} · 2026-09-01</a>
  </details>;
}

export function RoomList({station,journey,facilities}) {
  const {t}=useLanguage();
  const rooms=roomsForStation(station);
  if (!rooms.length) return null;
  return <details className="metro-group">
    <summary>{t("metro.room")}<span>{rooms.map(room=>t("line.title",room)).join(" · ")}</span></summary>
    {rooms.map(room =>
      <div className="metro-line" key={room.key}>
        {rooms.length > 1 && <strong>{t("line.title",room)}</strong>}
        <RoomLocation room={room} />
        <RoomWaypoint room={room} journey={journey} facilities={facilities}/>
      </div>)}
    {rooms[0].mapOnly ?
      <a href="https://www.data.go.kr/data/15004974/fileData.do" target="_blank" rel="noreferrer">{t("stationTrip.mapCredit")}</a> :
      <a href="https://www.data.go.kr/data/15044264/fileData.do" target="_blank" rel="noreferrer">{t("metro.source")} · 2026-06-16</a>}
  </details>;
}

// Keep Korean equipment IDs and sign text in the expanded location rows.
export default function StationDirectory({ name, line, previousStation, paths = [], facilities = [], showGuide = true }) {
  const { t,language } = useLanguage();
  const station = normalizeStationName(name);
  const entry = Object.hasOwn(directory, station) ? directory[station] : null;
  const routes = paths.filter(path => path.steps?.length);
  // A trip can include station-wide street entrances from another line.
  // Keep those in the separate street list, never in this line's inventory.
  const { records,remaining } = stationElevators(station, line
    ? facilities.filter(f => !f.line || f.line === line)
    : facilities);
  const inventory = line ? records.filter(r => r.line === line) : records;
  if (!entry && !records.length && !routes.length) return showGuide ? <PlanOnlyPreview station={station} line={line}/> : null;
  const guides = station === "혜화" ? [] : availableGuides(inventory);
  const outages = facilities.filter(f=>f.operating===false && (!line || !f.line || f.line===line));
  return <div className="metro-directory">
    {inventory.length > 0 && outages.map((f,i)=>{
      const lift = inventory.find(r=>r.facility===f);
      const label = lift?.signs.length
        ? lift.signs.map(sign=>liftLabel(lift,sign,language,t)+" "+sign.door).join(" / ")
        : lift ? liftLabel(lift,null,language,t) : f.location || f.name;
      return <div className="metro-outage" role="status" key={i}>
        <strong>{t("elevator.outage")}</strong> · {f.line && t("line.title",{line:f.line})+" · "}{label}
      </div>;
    })}
    {showGuide && guides.length > 0 && <LiftGuide key={station+"-"+line} guides={guides}
      journey={line ? {previousStation,fromLine:line} : undefined} />}
    {showGuide && !guides.length && station!=="혜화" && <PlanOnlyPreview station={station} line={line} />}
    {inventory.length > 0 && <ElevatorList station={station} records={inventory} remaining={remaining} />}
    <RoomList station={station} facilities={facilities} journey={line ? {previousStation,fromLine:line} : undefined}/>
    {routes.map(({label,steps}, i) => <details className="metro-group" key={i} lang="ko">
      <summary>KRIC · {label}</summary>
      <ol>{steps.map((text,j) => <li key={j}>{text}</li>)}</ol>
    </details>)}
  </div>;
}
