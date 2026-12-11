import { useId, useState } from "react";
import { useLanguage } from "./i18n/LanguageProvider.jsx";

const media = `${import.meta.env.BASE_URL}briefings/hyehwa-line4`;
export default function HyehwaBriefing({ liftOnly = false }) {
  const { language, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(null);
  const [failed, setFailed] = useState(false);
  const id = useId();
  const base = liftOnly ? `${media}-lift` : media;
  const video = liftOnly ? `${base}.mp4` : `${media}-scene.mp4`;
  const steps = liftOnly ? ["arrive", "ride"] : ["board", "arrive", "ride"];

  function togglePlayer() {
    setStep(null);
    setFailed(false);
    setOpen(!open);
  }

  return <section className="station-briefing" aria-labelledby={id}>
    <div className="briefing-guide">
      <div className="briefing-direction">
        <span>{t("line.title", { line: 4 })}</span> {t(liftOnly ? "briefing.levels" : "briefing.direction")}
      </div>
      <h3 id={id}>{t(liftOnly ? "briefing.liftTitle" : "briefing.title")}</h3>
      <ol className="briefing-steps">
        {steps.map((key, index) => <li key={key} aria-current={open && step === index ? "step" : undefined}>
          <span aria-hidden="true">{index + 1}</span>{t(`briefing.${key}`)}
        </li>)}
      </ol>
      <button type="button" className="briefing-toggle" aria-expanded={open} aria-controls={`${id}-scene`} onClick={togglePlayer}>
        <span aria-hidden="true">{open ? "×" : "▶"}</span>
        {open ? t("briefing.close") : t("briefing.watch", { seconds: liftOnly ? 6 : 18 })}
      </button>
    </div>
    <div className="briefing-scene" id={`${id}-scene`}>
      {open && !failed
        ? <video controls playsInline autoPlay muted width="632" height="394" poster={`${base}.webp`}
            aria-labelledby={id} src={video} onError={() => { setFailed(true); setStep(null); }}
            onTimeUpdate={({ currentTarget }) => setStep(liftOnly ? Number(currentTarget.currentTime >= 1.2) : Math.min(2, Math.floor(currentTarget.currentTime / 6)))}>
            <track kind="subtitles" src={`${base}.ko.vtt`} srcLang="ko" label="한국어" default={language === "ko"} />
            <track kind="subtitles" src={`${base}.en.vtt`} srcLang="en" label="English" />
          </video>
        : <img src={`${base}.webp`} width="632" height="394" alt={t(liftOnly ? "briefing.liftPreview" : "briefing.preview")} />}
      {failed && <a className="briefing-file" href={`${base}.mp4`}>{t("briefing.openFile")}</a>}
    </div>
  </section>;
}
