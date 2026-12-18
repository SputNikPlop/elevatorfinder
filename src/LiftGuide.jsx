import { useEffect, useRef, useState } from "react";
import { useLanguage } from "./i18n/LanguageProvider.jsx";
import { rideMs, walkMs } from "./liftMotion.js";
import { guideChoices, guideLayout, liftLabel, startsDown, preferredLift } from "./stationGuides.js";
import { planFor } from "./stationPlans.js";
import StationPreview, { BackToPlan, StationPoster } from "./StationPreview.jsx";
import "./stationGuide.css";

function cautionFor(lift) {
  if (lift.facility?.operating === false) return "";
  if (lift.possibleOutage) return "station.possibleOutage";
  if (lift.sign?.conflict) return "station.signConflict";
  if (lift.unconfirmed) return "stationTrip.directionUnverified";
  return "";
}

function LiftPicker({choices, lift, onSelect,preferred}) {
  const {t,language} = useLanguage();
  const lines = [...new Set(choices.map(option=>option.line))];
  const options = choices.filter(option=>option.line === lift.line);
  const labels = options.map(option=>liftLabel(option,option.sign,language,t));
  return <div className="briefing-direction lift-picker">
    {lines.length > 1 ?
      <select className="line-choice" aria-label={t("diagram.line")} value={lift.line}
        onChange={e=>onSelect(preferred(e.target.value))}>
        {lines.map(line=><option key={line} value={line}>{t("line.title",{line})}</option>)}
      </select> : <span>{t("line.title",{line:lift.line})}</span>}
    <select aria-label={t("diagram.choose")} value={lift.key} onChange={e=>onSelect(options.find(o=>o.key===e.target.value))}>
      {lift.unconfirmed && <option value="" disabled>{t("diagram.choose")}</option>}
      {options.map((option,i)=><option key={option.key} value={option.key}>
        {labels[i]}{labels.indexOf(labels[i])!==labels.lastIndexOf(labels[i]) ? " · "+option.id : ""}
      </option>)}
    </select>
  </div>;
}

export default function LiftGuide({guides,journey}) {
  const {t,language} = useLanguage();
  const [selected,setSelected] = useState(null);
  const choices = guideChoices(guides);
  const defaultLine=journey?.toLine || journey?.fromLine || guides[0].line;
  const preferred=line=>preferredLift(choices,line,journey);
  const initial = preferred(defaultLine) || preferred(guides[0].line);
  const lift = choices.find(option=>option.key===selected?.key) || (selected && preferred(selected.line)) || initial;
  // An unambiguous trip already shows direction, floors and service in
  // the platform step. Keep the picker inside the viewer for these rides.
  const compact = !!(journey && initial.sign && initial.facility?.operating === true && !cautionFor(initial));
  const caution = cautionFor(lift);
  const selector = <LiftPicker choices={choices} lift={lift} onSelect={setSelected} preferred={preferred} />;
  function choiceFor(place) {
    if (!place || place.type==="boarding") return lift;
    if (place.lift) return choices.find(c=>c.line===place.lift.line && c.id===place.lift.id);
    if (place.type==="platform") {
      const option=lift.line===place.line && !lift.street ? lift : preferred(place.line);
      return option?.sign || option?.unconfirmed ? option : null;
    }
  }
  const title = language === "en" && lift.english || t("station.title",{station:lift.station});
  const ride={
    facilities:guides.map(g=>g.facility).filter(Boolean),
    target:lift.sign && !caution ? {line:lift.line,id:lift.id,door:lift.sign.door,outage:lift.facility?.operating===false} : undefined,
    outage:place=>choiceFor(place)?.facility?.operating===false,
    canPlay:place=>!!choiceFor(place),
    needsChoice:place=>!!cautionFor(choiceFor(place) || {}),
    select:place=>setSelected(choiceFor(place)),
    render:({back,close})=><LiftDialog lift={lift} title={title} close={close} back={back} selector={selector} journey={journey}/>,
  };
  const status = lift.facility?.operating === true ? "working" : lift.facility?.operating === false ? "outage" : "unknown";
  return <>
    <StationPreview lift={compact ? initial : lift} ride={ride} journey={journey}
      compact={compact} onClose={compact ? ()=>setSelected(null) : undefined}
      selector={selector} title={compact ? t("guide.boardAt",initial.sign) : lift.unconfirmed ? t(planFor(lift.station,lift.line) ? "plan.overview" : "diagram.choose") : caution ? t("station.confirmRecord") : lift.sign && status !== "outage" ? t("guide.boardAt",lift.sign) : lift.levels}>
      {caution && !lift.unconfirmed && <small className="trip-caution">{t(caution)}</small>}
      {!caution && <div className="lift-meta">
        {lift.sign && status !== "outage" && <span>{lift.levels}</span>}
        <span className={"guide-status "+status}>{t("elevator."+status)}</span>
      </div>}
    </StationPreview>
  </>;
}

function LiftDialog({lift,title,close,back,selector,journey}) {
  const {t} = useLanguage();
  const dialog = useRef(null);
  useEffect(()=>{dialog.current.showModal();},[]);
  return <dialog ref={dialog} className="station-viewer lift-viewer" aria-label={title} onCancel={close}>
    <header><BackToPlan back={back}/><strong>{title}</strong><button type="button" aria-label={t("guide.close")} onClick={close}>×</button></header>
    <div className="lift-select">{selector}</div>
    {cautionFor(lift) ? <><div className="guide-stage">
      <div className="lift-still"><StationPoster lift={lift} image={back ? "plan-"+planFor(lift.station,lift.line).id : undefined}/></div>
    </div><p className="guide-panel">{t(cautionFor(lift))}</p></>
      : <LiftRide key={lift.key} lift={lift} journey={journey} />}
  </dialog>;
}

function LiftRide({lift,journey}) {
  const {t} = useLanguage();
  const canvas = useRef(null), scene = useRef(null), time = useRef(0);
  const lower = useRef(null), upper = useRef(null);
  const [ready,setReady] = useState(false);
  const [failed,setFailed] = useState(false);
  const [playing,setPlaying] = useState(()=>!matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [speed,setSpeed] = useState(1);
  const outage = lift.facility?.operating === false;
  const layout = guideLayout(lift);
  const [descending,setDescending] = useState(()=>startsDown(lift,journey,
    planFor(lift.station,lift.line)?.platforms.find(p=>p.line===lift.line)?.floor));
  const [stage,setStage] = useState(0);
  const [from,to] = descending ? [lift.upper,lift.lower] : [lift.lower,lift.upper];
  const pause = ()=>setPlaying(false);
  useEffect(()=>{
    let cancelled = false;
    const fail = ()=>{if (!cancelled) {pause(); setFailed(true);}};
    import("./stationScene.js").then(({createStationScene})=>{
      if (cancelled) return;
      scene.current = createStationScene(canvas.current,{
        fail, layout, levels:{lower:lower.current, upper:upper.current},
      });
      setReady(true);
    }).catch(fail);
    document.addEventListener("visibilitychange",pause);
    return ()=>{
      cancelled = true;
      document.removeEventListener("visibilitychange",pause);
      scene.current?.dispose();
    };
  },[layout]);
  useEffect(()=>{
    if (!ready || failed) return;
    let frame, last;
    function draw(now) {
      if (last != null) time.current = Math.min(walkMs+rideMs,time.current+(now-last)*speed);
      last = now;
      const p = time.current;
      const walk = p < walkMs;
      scene.current.update({diagram:true, descending, outage, view:0,
        segment:outage ? null : walk ? descending ? "topWalk" : "baseWalk" : "street",
        phase:walk ? p/walkMs : (p-walkMs)/rideMs});
      setStage(p === walkMs+rideMs ? 2 : walk ? 0 : 1);
      if (playing && !outage && p < walkMs+rideMs) frame = requestAnimationFrame(draw);
      else if (p === walkMs+rideMs) setPlaying(false);
    }
    draw(performance.now());
    return ()=>cancelAnimationFrame(frame);
  },[ready,failed,playing,descending,stage,outage,speed]);
  function seek(step) {
    pause();
    time.current = [0,walkMs,walkMs+rideMs][step];
    setStage(step);
  }
  const adjust = action=>scene.current?.adjust(action);
  return <>
    {!outage && <nav className="ride-stepper" aria-label={t("guide.steps")}>
      {["walk","lift","arrive"].map((step,index)=><button type="button" key={step}
        aria-current={stage===index ? "step" : undefined} onClick={()=>seek(index)}>
        <span aria-hidden="true">{index+1}</span>{t("rideStep."+step)}
      </button>)}
    </nav>}
    <div className="guide-stage">
      <canvas ref={canvas} hidden={failed} tabIndex={0} aria-label={t("diagram.controls")} onKeyDown={e=>{
        const action = {ArrowLeft:"left",ArrowRight:"right","+":1.25,"=":1.25,"-":.8}[e.key];
        if (action) { e.preventDefault(); adjust(action); }
      }}/>
      {(!ready || failed) && <div className="lift-still">
        <StationPoster lift={lift} />
        <span role="status">{t(failed?"diagram.failed":"guide.loading")}</span>
      </div>}
      {!failed && <>
        <span ref={lower} hidden className="lift-floor">{lift.lower}</span>
        <span ref={upper} hidden className="lift-floor">{lift.upper}</span>
      </>}
      {ready && !failed && <>
        <div className="guide-floors"><button type="button" onClick={()=>{seek(0); setDescending(!descending);}} aria-label={t("diagram.reverse")}>{from} → {to} ⇄</button></div>
        <div className="guide-zoom">
          <button type="button" aria-label={t("guide.minus")} onClick={()=>adjust(.8)}>−</button>
          <button type="button" aria-label={t("guide.plus")} onClick={()=>adjust(1.25)}>+</button>
          <button type="button" aria-label={t("guide.reset")} onClick={()=>adjust("reset")}>↺</button>
        </div>
        {!outage && <div className="guide-playback">
          <button type="button" aria-label={t("guide.previous")} disabled={!stage} onClick={()=>seek(stage-1)}>‹</button>
          <button type="button" onClick={()=>{if (stage===2) seek(0); setPlaying(!playing);}}>
            {t(playing?"guide.pause":stage===2?"guide.replay":"guide.play")}
          </button>
          <button type="button" aria-label={t("guide.next")} disabled={stage===2} onClick={()=>seek(stage+1)}>›</button>
          <button type="button" className="speed-toggle" aria-label={t("guide.doubleSpeed")}
            aria-pressed={speed===2} onClick={()=>setSpeed(speed===2?1:2)}>2×</button>
        </div>}
      </>}
    </div>
    <div className="guide-panel">
      {(failed || (lift.sign && !outage)) && <strong>
        {[failed && lift.levels,lift.sign && !outage && t("guide.boardAt",lift.sign)].filter(Boolean).join(" · ")}
      </strong>}
      <p role="status" className={outage?"guide-status outage":undefined}>
        {t(outage?"guide.outage":stage===2?"diagram.end":stage===1?"diagram.ride":"diagram.start",{from,to})}
      </p>
      <small>{t("diagram.note")}</small>
    </div>
  </>;
}
