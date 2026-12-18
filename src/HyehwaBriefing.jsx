import LiveDistance from "./LiveDistance.jsx";
import { rideMs } from "./liftMotion.js";
import { useEffect, useRef, useState } from "react";
import StationPreview, { BackToPlan } from "./StationPreview.jsx";
import { useLanguage } from "./i18n/LanguageProvider.jsx";
import { confirmedView, guideSteps, landmarks, liftStatus, locate, platformDoors, sides, startGuide, streetLifts, streetStatus, streetView, waypointSegment } from "./hyehwaGuide.js";
import "./stationGuide.css";

const base = import.meta.env.BASE_URL;
const icons = {
  close: "M6 6l12 12M6 18 18 6",
  locate: "M12 2v3m0 14v3M2 12h3m14 0h3M12 5a7 7 0 1 0 .01 0M12 10a2 2 0 1 0 .01 0",
  reset: "M3 11a9 9 0 1 1 2 7M3 4v7h7",
  previous: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7",
  play: "M6 4l13 8-13 8Z", pause: "M8 5v14M16 5v14",
  plus: "M5 12h14M12 5v14", minus: "M5 12h14",
};
function Icon({ name }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]} /></svg>;
}

export default function HyehwaBriefing({ approach = "search", streetFacilities, facilities }) {
  const { t } = useLanguage();
  const [choice, setChoice] = useState("dongdaemun");
  const side = approach === "search" ? choice : approach;
  const full = Boolean(platformDoors[side]);
  const status = liftStatus(facilities, side);
  const outage = status === "outage";
  return <>
    <StationPreview station="혜화" line="4" compact={approach!=="search" && full && status==="working"}
      image={"hyehwa-"+(full && !outage ? side : "unknown")}
      ride={{facilities,canPlay:place=>!place?.exit || streetLifts.some(l=>l.exit===place.exit),
        target:full ? {line:"4",...platformDoors[side],outage} : undefined,
        outage:place=>place?.exit ? streetStatus(streetFacilities,place.exit)==="outage" : outage,
        render:options=><Viewer streetFacilities={streetFacilities} approach={approach}
          initialSide={side} facilities={facilities} {...options} />}}
      title={t(full && !outage ? "guide.boardAt" : "guide.streetTitle", platformDoors[side])}
      selector={<div className="briefing-direction">
        <span>{t("line.title", { line: 4 })}</span> {approach === "search" ?
          <select aria-label={t("guide.direction")} value={side} onChange={event => setChoice(event.target.value)}>
            {Object.keys(sides).map(key => <option key={key} value={key}>{t("guide."+key)}</option>)}
          </select> : t("guide." + side)}
      </div>}>
      <p className={outage ? "guide-status outage" : undefined}>
        {t(outage ? "guide.outage" : full ? "guide.whyDoor" : "guide.findText")}
      </p>
    </StationPreview>
  </>;
}

function Viewer({ streetFacilities, initialSide, approach, facilities, close, startExit, back }) {
  const { t } = useLanguage();
  const dialog = useRef(null), picker = useRef(null), canvas = useRef(null);
  const label = useRef(null), scene = useRef(null), progress = useRef(null);
  const phase = useRef(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reduced] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [guide, setGuide] = useState(() => startExit ? streetView(startGuide(initialSide),startExit) : startGuide(initialSide));
  const [playing, setPlaying] = useState(!reduced);
  const [finished, setFinished] = useState(false);
  const [choice, setChoice] = useState(null);
  const [view, setView] = useState(0);
  const { side, step, position, floor, overview } = guide;
  const door = platformDoors[side];
  const steps = guideSteps(approach, side);
  const index = steps.indexOf(step);
  const next = steps[index+1];
  const street = step === "street" && !overview;
  const selectedExit = streetLifts.find(l => l.exit === guide.exit);
  const choosing = street && !selectedExit;
  const status = street ? streetStatus(streetFacilities, guide.exit) : liftStatus(facilities, side);
  const atLobby = position === "lobby" && guide.positionExit === guide.exit;
  const outside = position === "outside" && guide.positionExit === guide.exit;
  const locationValues = { ...door, exit: guide.positionExit };
  const outage = status === "outage";
  const segment = waypointSegment({ ...guide, outage });
  const active = playing && !failed && !outage && !choosing;
  const cue = landmarks[position]?.step === step ? next : step;
  const focus = step === "arrive" ? "door" : step === "ride" ? "upper" : "lower";

  useEffect(() => {
    const modal = dialog.current;
    modal.showModal();
    let cancelled = false;
    const pause = () => setPlaying(false);
    const fail = () => { if (!cancelled) { setFailed(true); pause(); } };
    import("./stationScene.js").then(({ createStationScene }) => {
      if (cancelled) return;
      scene.current = createStationScene(canvas.current, { label: label.current, fail, pick });
      setReady(true);
    }).catch(fail);
    document.addEventListener("visibilitychange", pause);
    return () => {
      cancelled = true;
      scene.current?.dispose();
      document.removeEventListener("visibilitychange", pause);
    };
  }, []);

  useEffect(() => {
    if (!ready || failed) return;
    let frame, last;
    const duration = step === "ride" || street ? rideMs : 5500;
    function draw(now) {
      if (last != null) phase.current = Math.min(1, phase.current + (now-last)/duration);
      last = now;
      const p = phase.current;
      progress.current.style.transform = "scaleX("+p+")";
      scene.current.update({ ...guide, view, outage, segment, reduced, phase: p });
      if (!active) return;
      if (p < 1) frame = requestAnimationFrame(draw);
      else if (next) {
        if (next === "street") setPlaying(false);
        phase.current = 0;
        setGuide(g => ({ ...g, step: next }));
      } else { setPlaying(false); setFinished(true); }
    }
    draw(performance.now());
    return () => cancelAnimationFrame(frame);
  }, [ready, failed, guide, step, view, active, next, outage, street, segment, reduced]);

  function show(state, play = false, time = 0) {
    phase.current = time;
    setGuide(state);
    setPlaying(play);
    setFinished(false);
    setView(v => v+1);
  }
  function jump(key, play = false) {
    show({ ...guide, step: key, floor: null, overview: false }, play, play || key === "street" ? 0 : key === "ride" ? 1 : .55);
  }
  function toggle() {
    if (active) setPlaying(false);
    else if (floor && position === "lower" && step === "find") jump("ride", true);
    else if (floor && position === "upper" && step === "ride") advanceLandmark();
    else if (street && finished) jump("street", true);
    else if (finished || overview || floor || phase.current === 1) jump(finished || overview ? steps[0] : step, true);
    else setPlaying(true);
  }
  function pick(key = null) {
    setPlaying(false);
    setChoice(key);
    picker.current.showModal();
  }
  function confirm(key, direction) {
    const selected = locate(approach, direction, key);
    if (selected) show(selected, false, key === "upper" ? 1 : .55);
    picker.current.close();
  }
  function restorePosition() {
    const state = confirmedView(guide);
    if (state) show(state, false, position === "outside" || position === "upper" ? 1 : position === "lobby" ? 0 : .55);
  }
  function advanceLandmark() {
    if (position === "upper") {
      show({ ...guide, overview:false, floor:null, step:"street", exit:null });
      return;
    }
    const key = position === "door" ? "lower" : "upper";
    show(locate(approach, side, key), false, key === "upper" ? 1 : .55);
  }
  function adjust(key) { scene.current?.adjust(key); }
  function onKey(e) {
    const action = { ArrowLeft:"left", ArrowRight:"right", "+":1.25, "=":1.25, "-":.8 }[e.key];
    if (action) { e.preventDefault(); adjust(action); }
  }
  const playKey = active ? "pause" : finished ? "replay" : "play";
  return <dialog ref={dialog} className="station-viewer" aria-label={t("guide.name")} onCancel={close}>
    <header className="live-header">
      <BackToPlan back={back}/>
      <div className="live-heading"><strong>{t("guide.name")}</strong><small>{t("guide."+side)}</small></div>
      <LiveDistance onStart={() => setPlaying(false)} />
      <button type="button" onClick={close} aria-label={t("guide.close")}><Icon name="close" /></button>
    </header>
    {failed ? <div className="guide-fallback">
      <p role="status">{t("guide.fallback")}</p>
      <a href={base+"station-maps/hyehwa-line4.jpg"} target="_blank" rel="noreferrer">
        <img src={base+"station-maps/hyehwa-line4.jpg"} alt="" />
        {t("guide.map")}
      </a>
      {outage ? <p className="guide-status outage">{t("guide.outage")}</p> :
        <ol>{steps.map(key => <li key={key}>{t("guide."+key+"Text", door)}</li>)}</ol>}
      <p>{t("elevator."+status)} · {t("guide.note")}</p>
    </div> : <>
      <nav aria-label={t("guide.steps")}>{steps.map((key,i) =>
        <button type="button" key={key} aria-current={!overview && key === step ? "step" : undefined}
          onClick={() => jump(key)}>{i+1} · {t("guide."+key)}</button>)}</nav>
      <div className="guide-stage">
        <canvas ref={canvas} tabIndex="0" aria-label={t("guide.controls")} onKeyDown={onKey} />
        {!ready && <span className="guide-loading" role="status">{t("guide.loading")}</span>}
        <button type="button" className="guide-label" hidden ref={label} onClick={() => street ? pick() : pick(focus)}>
          <span>{street ? t("guide.exit", {exit:guide.exit}) : focus === "door" ? door.door : t("guide.lift")}</span>
        </button>
        {street && selectedExit ? <div className="guide-floors">{["B1","1F"].map(level =>
          <button type="button" key={level} onClick={() => show(guide, false, level === "1F" ? 1 : 0)}>{level}</button>)}</div> : <div className="guide-floors">{["B2","B1"].map(level =>
          <button type="button" key={level} aria-pressed={level === floor} onClick={() => {
            if (level === floor) jump(step);
            else show({ ...guide, overview: false, floor: level, step: level === "B1" ? "ride" : "find" }, false, .6);
          }}>{level}</button>)}</div>}
        <div className="guide-zoom">
          <button type="button" aria-label={t("guide.minus")} onClick={() => adjust(.8)}><Icon name="minus" /></button>
          <button type="button" aria-label={t("guide.plus")} onClick={() => adjust(1.25)}><Icon name="plus" /></button>
          <button type="button" aria-label={t("guide.reset")} onClick={() => adjust("reset")}><Icon name="reset" /></button>
        </div>
        {!choosing && <div className="guide-playback">
          <button type="button" disabled={!index} aria-label={t("guide.previous")} onClick={() => jump(steps[index-1])}><Icon name="previous" /></button>
          <button type="button" disabled={!ready || outage} onClick={toggle}>
            <Icon name={finished ? "reset" : playKey} />{t("guide."+playKey)}
          </button>
          <button type="button" disabled={!next} aria-label={t("guide.next")} onClick={() => jump(next)}><Icon name="next" /></button>
        </div>}
        {choosing && <small>{t("guide.drag")}</small>}
        <div className="guide-progress" ref={progress} />
      </div>
      <div className="guide-panel">
        {street && <div className="street-options" role="group" aria-label={t("guide.streetText")}>
          {streetLifts.map(({exit,id}) => {
            const service = streetStatus(streetFacilities, exit);
            return <button type="button" key={exit} aria-pressed={guide.exit === exit}
              onClick={() => { if (guide.exit !== exit) show(streetView(guide, exit), !reduced && service !== "outage"); }}>
              <strong>{t("guide.exit",{exit})} · {id}</strong>
              <small className={"guide-status "+service}>{t("elevator."+service)}</small>
            </button>;
          })}
        </div>}
        <div role="status">
          {!street && <strong className={"guide-status "+status}>{t("guide.lift")} {door?.id} · {t("elevator."+status)}</strong>}
          <p>{t(outage ? "guide.outage" : overview ? "guide.overviewText" : street && selectedExit ? outside ? "guide.done" : atLobby ? "guide.upOne" : "guide.toStreet" : "guide."+cue+"Text", { ...door, exit:guide.exit })}</p>
        </div>
        {position && <div className="guide-position">
          <button type="button" onClick={restorePosition} title={t("guide.restore")}>
            <Icon name="locate" /><span><small>{t("guide.here")}</small>{t("guide."+position, locationValues)}</span>
          </button>
          <button type="button" onClick={() => pick()}>{t("guide.edit")}</button>
        </div>}
        <div className="guide-actions">
          {street && selectedExit && !outage && !outside ?
            <button type="button" onClick={() => show(streetView(guide, guide.exit, atLobby ? "1F" : "B1"), false, atLobby ? 1 : 0)}>
              {t(atLobby ? "guide.confirmStreet" : "guide.confirmLobby", {exit:guide.exit})}
            </button>
          : street && outside ?
            <button type="button" onClick={close}>{t("guide.finish")}</button>
          : !street && !outage && position && landmarks[position] ?
            <button type="button" onClick={advanceLandmark}>
              {t("guide.next."+position)} <Icon name="next" />
            </button>
          : !position && <button type="button" onClick={() => pick()}><Icon name="locate" />{t("guide.locate")}</button>}
          {!position && selectedExit && street && !outage &&
            <button type="button" className="guide-other" onClick={() => pick()} aria-label={t("guide.locate")}><Icon name="locate" /></button>}
        </div>

        <small className="guide-disclaimer">{segment && !reduced && !floor && <span className="preview-key">{t("guide.previewDot")} · </span>}{t("guide.note")}</small>
      </div>
      <dialog ref={picker} className="guide-picker" aria-label={t("guide.locate")} onCancel={e => e.stopPropagation()}>
        <header><strong>{t(choice ? "guide.confirm" : "guide.see")}</strong>
          <button type="button" onClick={() => picker.current.close()} aria-label={t("guide.close")}><Icon name="close" /></button>
        </header>
        {choice ? <>
          <p>{t("guide."+choice, door)} · {t("guide.direction")}</p>
          {Object.keys(sides).filter(direction => (choice !== "door" || direction === side) && locate(approach,direction,choice)).map(direction =>
            <button type="button" key={direction} onClick={() => confirm(choice,direction)}>{t("guide."+direction)}<Icon name="next" /></button>)}
          <button type="button" onClick={() => setChoice(null)}>{t("guide.back")}</button>
        </> : <>
          {Object.keys(landmarks).filter(k => steps.includes(landmarks[k].step)).map(k =>
            <button type="button" key={k} onClick={() => setChoice(k)}>{t("guide."+k, door)}<Icon name="next" /></button>)}
        </>}
        {street && selectedExit && !choice && ["B1","1F"].map(level =>
          <button type="button" key={level} onClick={() => {
            show(streetView(guide,guide.exit,level), false, level === "1F" ? 1 : 0);
            picker.current.close();
          }}>{t(level === "1F" ? "guide.confirmStreet" : "guide.confirmLobby",{exit:guide.exit})}</button>)}
        <button type="button" onClick={() => { show({ ...guide, overview:true, floor:null }); picker.current.close(); }}>
          {t("guide.overview")}</button>
        {position && <button type="button" onClick={() => {
          setGuide({ ...guide, position:null, positionExit:null });
          picker.current.close();
        }}>{t("guide.clear")}</button>}
        <small>{t("guide.manual")}</small>
      </dialog>
    </>}
  </dialog>;
}
