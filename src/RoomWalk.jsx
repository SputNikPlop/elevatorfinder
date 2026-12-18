import { useEffect, useMemo, useRef, useState } from "react";
import { findElevatorMovement } from "./api/routeApi.js";
import { useLanguage } from "./i18n/LanguageProvider.jsx";
import { roomDescription } from "./nursingRooms.js";
import { roomFrame, roomLifts, roomRideBlocked, roomRoute, roomStart, roomTimeline } from "./roomRoutes.js";
import { liftLabel } from "./stationGuides.js";

// Fetch only for the open viewer. Interchanges can file a platform lift
// under another line (Cheonggu's Line 5 lift belongs to Line 6).
export function usePlanReports(model,facilities) {
  const [report,setReport]=useState();
  const station=model.station;
  const lines=model.files ? Object.keys(model.files) : model.rooms.map(([line])=>line);
  const line=lines.length===1 ? lines[0] : "";
  const reported=lines.every(l=>facilities?.some(f=>String(f.line)===l));
  useEffect(()=>{
    if (reported || !navigator.onLine) return;
    const request=new AbortController();
    findElevatorMovement(station,line,request.signal).then(result=>{
      if (!request.signal.aborted) setReport({station,line,facilities:result.facilities});
    }).catch(()=>{});
    return ()=>request.abort();
  },[station,line,reported]);
  const fresh=report?.station===station && report.line===line && report.facilities;
  return useMemo(()=>{
    if (reported || !fresh?.length) return facilities;
    // A partial interchange response must not erase the status of an
    // elevator already supplied by the selected line's guide.
    const missing=facilities?.filter(f=>!fresh.some(r=>String(r.line)===String(f.line)));
    return missing?.length ? [...fresh,...missing] : fresh;
  },[reported,fresh,facilities]);
}

export function useRoomWalk({model,place,facilities,journey,target,atRoom,scene,ready}) {
  const [direction,setDirection]=useState();
  const lifts=useMemo(()=>roomLifts(model,place,facilities),[model,place,facilities]);
  const {choices,lift,preferred}=roomStart(lifts,target,journey,direction);
  const blocked=roomRideBlocked(lift) ||
    !!(target?.outage && target.line===place?.line && target.id===lift?.id);
  // A service refresh that only adds another sign or confirms operation
  // must not rebuild the scene or rewind a walk in progress.
  const route=useMemo(()=>blocked ? undefined : roomRoute(model,place,lift),[model,place,lift?.id,lift?.from,lift?.transfer?.lift.id,blocked]);
  const timeline=useMemo(()=>route && roomTimeline(route),[route]);
  const elapsed=useRef(0),progress=useRef(null);
  const [playing,setPlaying]=useState(false), [index,setIndex]=useState(0);
  const step=timeline?.steps[index] || timeline?.steps[0];
  const last=timeline && timeline.steps.length-1;
  const end=step?.type==="arrived";

  useEffect(()=>{
    if (!timeline) return;
    elapsed.current=atRoom ? timeline.duration : 0;
    setIndex(atRoom ? timeline.steps.length-1 : 0);
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    setPlaying(!atRoom && !reduced.matches && !document.hidden);
    function pause() { if (document.hidden || reduced.matches) setPlaying(false); }
    document.addEventListener("visibilitychange",pause);
    reduced.addEventListener("change",pause);
    return ()=>{
      document.removeEventListener("visibilitychange",pause);
      reduced.removeEventListener("change",pause);
    };
  },[timeline,atRoom,direction]);

  function draw(ms) {
    elapsed.current=ms;
    const frame=roomFrame(timeline,ms);
    scene.current.drawWalk(frame);
    if (progress.current) progress.current.style.transform="scaleX("+ms/timeline.duration+")";
    return frame.index;
  }
  useEffect(()=>{
    if (!ready || !timeline) return;
    let id,previous,shown;
    function tick(now) {
      // Do not fast-forward the animation after a tab or a slow GPU wakes up.
      const delta=previous==null ? 0 : Math.min(100,now-previous);
      previous=now;
      const ms=Math.min(timeline.duration,elapsed.current+delta);
      const active=draw(ms);
      if (active!==shown) { shown=active;setIndex(active); }
      if (ms===timeline.duration) setPlaying(false);
      else if (playing) id=requestAnimationFrame(tick);
    }
    // The plan viewer installs this route on the same React commit.
    id=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(id);
  },[ready,playing,timeline,atRoom,direction]);

  function seek(i) {
    if (!ready || !timeline?.steps[i]) return;
    setPlaying(false);
    setIndex(draw(timeline.steps[i].start));
  }
  function toggle() {
    if (end) {seek(0);setPlaying(true);}
    else setPlaying(p=>!p);
  }
  return {route,choices,preferred,setDirection,blocked,step,playing,end,progress,
    index,last,seek,toggle,elapsed,timeline};
}

export function WalkControls({walk}) {
  const {t}=useLanguage();
  const {playing,index,end,seek,toggle}=walk;
  return <>
    <div className="guide-playback room-playback">
      <button type="button" aria-label={t("guide.previous")} disabled={!index} onClick={()=>seek(index-1)}>
        <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><path d="M2 3h2v12H2zM16 3v12L6 9z"/></svg>
      </button>
      <button type="button" onClick={toggle}>
        <svg width="17" height="17" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">
          {end ? <path fill="none" stroke="currentColor" strokeWidth="2" d="M2 2v5h5M2 7a7 7 0 1 1 1 6"/> :
            <path d={playing ? "M4 2h3.5v14H4zM10.5 2H14v14h-3.5z" : "M4 2v14L16 9z"}/>}
        </svg>
        {t(playing?"guide.pause":end?"guide.replay":"guide.play")}
      </button>
      <button type="button" aria-label={t("guide.next")} disabled={end} onClick={()=>seek(index+1)}>
        <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><path d="M14 3h2v12h-2zM2 3v12l10-6z"/></svg>
      </button>
    </div>
    <div className="guide-progress" ref={walk.progress} aria-hidden="true"/>
  </>;
}

export function WalkCue({walk,place}) {
  const {t,language}=useLanguage();
  const {route,step}=walk;
  const title=step.type==="platform" ? t("rooms.walkLift") :
    step.type==="transfer" ? t("rooms.changeLift") :
    step.type==="lift" ? t("rooms.ride",step) : t("rooms.walkRoom");
  const heading=step.type==="platform" ? t("plan.platform",{line:place.line,floor:route.from}) :
    step.type==="transfer" || (step.type==="lift" && step.to===route.transfer?.floor)
      ? t("rooms.changeAt",{floor:route.transfer.floor,to:route.to}) : roomDescription(place.room,language);
  return <div className="room-cue" role="status">
    <div><strong>{title}</strong>
      <small>{heading}</small>
    </div>
    <button type="button" onClick={()=>walk.seek(walk.last)}>{t("rooms.skip")}</button>
  </div>;
}

export function WalkDirection({walk,onChange}) {
  const {t,language}=useLanguage();
  const {choices,preferred}=walk;
  if (new Set(choices.map(c=>c.id)).size<2) return null;
  return <select className="walk-direction" aria-label={t("rooms.platform")}
    value={preferred?.key || ""} onChange={e=>onChange(e.target.value)}>
    <option value="" disabled>{t("rooms.platform")}</option>
    {choices.map(c=><option value={c.key} key={c.key}>
      {liftLabel(c,c.sign,language,t)}{c.sign && " · "+c.sign.door}{roomRideBlocked(c) && " · "+t("elevator.outage")}
    </option>)}
  </select>;
}
