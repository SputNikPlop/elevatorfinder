import { useId, useState } from "react";
import { useLanguage } from "./i18n/LanguageProvider.jsx";
import { guideLayout } from "./stationGuides.js";
import StationPlanViewer from "./StationPlanViewer.jsx";
import { planFor } from "./stationPlans.js";

// A drawing can exist even when the installation list doesn't cover this
// station. Let riders explore it without offering an unverified lift ride.
export function PlanOnlyPreview({station,line}) {
  const {t}=useLanguage();
  const plan=planFor(station,line);
  if (!plan) return null;
  const platform=plan.platforms.find(p=>!line || p.line===line);
  return <StationPreview station={plan.station} line={platform.line}
    selector={<div className="briefing-direction"><span>{t("line.title",platform)}</span></div>}
    title={t("plan.overview")} />;
}

export function StationPoster({image, lift}) {
  const name = image || "elevator-"+guideLayout(lift);
  return <span className="station-poster" data-scene={name} aria-hidden="true">
    <img src={import.meta.env.BASE_URL+"briefings/"+name+".webp"} width="632" height="394" alt="" />
    {lift && !image && !lift.unconfirmed && <>
      <span className="lift-floor preview-upper">{lift.upper}</span>
      <span className="lift-floor preview-lower">{lift.lower}</span>
    </>}
  </span>;
}

export function BackToPlan({back}) {
  const {t}=useLanguage();
  if (!back) return null;
  return <button type="button" className="plan-back" onClick={back} aria-label={t("plan.back")} title={t("plan.back")}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6"/></svg>
  </button>;
}

function CubeIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 2 3 7v10l9 5 9-5V7L12 2Zm0 20V12m-9-5 9 5 9-5"/>
  </svg>;
}

// Keep the search card usable without WebGL. The full scene loads on tap.
export default function StationPreview({ image, lift, selector, title, children, station, line, ride, journey, compact, onClose }) {
  const { t } = useLanguage();
  const id = useId();
  const [dialog,setDialog]=useState(null);
  const name=station || lift?.station;
  const rail=line || lift?.line;
  const plan=planFor(name,rail);
  const explore=()=>setDialog({view:plan ? "plan" : "ride",point:lift?.exit && "exit-"+lift.exit});
  const close=()=>{ setDialog(null); onClose?.(); };
  const showRide=ride && {
    ...ride,
    open:place=>{
      ride.select?.(place);
      setDialog({view:"ride",point:place?.id,exit:place?.exit});
    },
  };
  const poster = <StationPoster image={plan ? "plan-"+plan.id : image} lift={lift} />;
  return <>
    {compact ? (
      <button type="button" className="trip-model-toggle" aria-label={t("guide.open")} aria-describedby={id}
        aria-haspopup="dialog" onClick={explore}>
        {poster}
        <span className="trip-model-caption">
          <strong id={id}>{title}</strong>
          <span className="briefing-toggle"><CubeIcon /> {t("guide.open")}</span>
        </span>
      </button>
    ) : (
      <section className={"station-briefing"+(lift ? " lift-guide" : "")} aria-labelledby={id}>
        <div className="briefing-guide">
          {selector}
          <h3 id={id} aria-live="polite">{title}</h3>
          {children}
          <button type="button" className="briefing-toggle" aria-haspopup="dialog" onClick={explore}>
            <CubeIcon />
            {t("guide.open")}
          </button>
        </div>
        <button type="button" className="briefing-scene" aria-label={t("guide.previewOpen")}
          aria-haspopup="dialog" onClick={explore}>
          {poster}
        </button>
      </section>
    )}
    {dialog?.view==="plan" && plan && <StationPlanViewer plan={plan} station={name}
      line={journey?.fromLine || rail} toLine={journey?.toLine} startPoint={dialog.point}
      close={close} ride={showRide} journey={journey} facilities={ride?.facilities}/>}
    {dialog?.view==="ride" && ride?.render({
      close, startExit:dialog.exit, back:plan && (()=>setDialog({view:"plan",point:dialog.point})),
    })}
  </>;
}
