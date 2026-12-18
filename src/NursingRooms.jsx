import { useState } from "react";
import { useLanguage } from "./i18n/LanguageProvider.jsx";
import { findRooms, roomDescription } from "./nursingRooms.js";
import { planFor } from "./stationPlans.js";
import StationPlanViewer, { WaypointIcon } from "./StationPlanViewer.jsx";
import "./nursingRooms.css";

export function RoomLocation({ room }) {
  const { language,t } = useLanguage();
  return <div className="room-location">
    <strong title={room.location}>{roomDescription(room,language)}</strong>
    {room.mapOnly ? <span className="room-caution">{t("rooms.mapOnly")}</span> :
      <span>{t(room.inside ? "metro.inside" : "metro.outside")} · {t("metro.tables",room)}</span>}
    {room.viaOffice && !room.location.includes("내부") && <span>{t("metro.office")}</span>}
  </div>;
}

export function RoomWaypoint({ room,journey,facilities }) {
  const { language,t } = useLanguage();
  const [open,setOpen] = useState(false);
  const plan = planFor(room.station,room.line);
  const title = language==="en" && room.english || t("station.title",room);
  return <>
    <button type="button" className="room-link" aria-haspopup="dialog"
      aria-label={t("rooms.openLabel",{station:title,line:room.line})} onClick={()=>setOpen(true)}>
      <WaypointIcon />{t("rooms.open")}
    </button>
    {open && <StationPlanViewer station={room.station} line={room.line} plan={plan}
      room={room} journey={journey} facilities={facilities} close={()=>setOpen(false)} />}
  </>;
}

export default function NursingRooms() {
  const { language,t } = useLanguage();
  const [query,setQuery] = useState("");
  const [line,setLine] = useState("");
  const [gate,setGate] = useState("");
  const [limit,setLimit] = useState(8);
  const results = findRooms({query,line,gate});
  function change(update) {
    return event=>{ update(event.target.value); setLimit(8); };
  }
  function clear() {
    setQuery(""); setLine(""); setGate(""); setLimit(8);
  }
  return <section className="room-search" aria-label={t("rooms.title")}>
    <h1>{t("rooms.title")}</h1>
    <div role="search" className="room-filters">
      <label>{t("station.nameLabel")}
        <input type="search" value={query} placeholder={t("rooms.example")} onChange={change(setQuery)} />
      </label>
      <select aria-label={t("diagram.line")} value={line} onChange={change(setLine)}>
        <option value="">{t("rooms.allLines")}</option>
        {[1,2,3,4,5,6,7,8].map(n=><option key={n} value={n}>{t("line.title",{line:n})}</option>)}
      </select>
      <select aria-label={t("rooms.gate")} value={gate} onChange={change(setGate)}>
        <option value="">{t("rooms.allGates")}</option>
        <option value="inside">{t("metro.inside")}</option>
        <option value="outside">{t("metro.outside")}</option>
      </select>
    </div>
    <div className="room-count">
      <span role="status">{t("rooms.count",{count:results.length})}</span>
      {(query || gate || line) && <button type="button" onClick={clear}>{t("rooms.reset")}</button>}
    </div>
    {results.length ? <ul className="room-list">
      {results.slice(0,limit).map(room=><li key={room.key}>
        <div>
          <h2><span>{t("line.title",room)}</span>{language==="en" && room.english || t("station.title",room)}</h2>
          <RoomLocation room={room} />
        </div>
        <RoomWaypoint room={room} />
      </li>)}
    </ul> : <p>{t("rooms.empty")}</p>}
    {results.length>limit && <button type="button" className="room-more" onClick={()=>setLimit(limit+8)}>{t("rooms.more")}</button>}
    <p className="room-source"><a href="https://www.data.go.kr/data/15044264/fileData.do" target="_blank" rel="noreferrer">{t("metro.source")} · 2026-06-16</a> · {t("rooms.verify")}</p>
  </section>;
}
