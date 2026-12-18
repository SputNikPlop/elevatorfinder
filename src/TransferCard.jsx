import { PlatformLocations } from "./StationGuidance.jsx";
import { directionLabel } from "./elevatorPresentation.js";
import { demoStationName } from "./demoRoute.js";
import { useLanguage } from "./i18n/LanguageProvider.jsx";
import { lineLabel, stopKey } from "./routeModel.js";

function selectTransferPath(movement) {
  const paths = Array.isArray(movement?.paths) ? movement.paths : [];
  return paths[0] ?? null;
}

function corridorStatusKey(path, movement) {
  if (!path) return "transfer.stepFreeUnverified";
  const stepFreeConfirmed =
    path.stepFree === true ||
    path.isStepFree === true ||
    movement?.stepFree === true;
  return stepFreeConfirmed ? "transfer.seeDetails" : "transfer.details";
}

function TransferPath({ path, demo, fallbackLang, t }) {
  if (!path) {
    return demo ? <p className="transfer-caution">{t("demo.transferWarning")}</p> : null;
  }

  const steps = Array.isArray(path.steps) ? path.steps : [];
  const pathLang = path.lang ?? fallbackLang;

  return (
    <div className="transfer-path">
      <strong>{t("transfer.details")}</strong>
      {path.from && path.to && (
        <p lang={pathLang}>
          {path.from} → {path.to}
        </p>
      )}
      {steps.length > 0 && (
        <ol lang={pathLang}>
          {steps.map((step, index) => (
            <li key={`${index}-${step}`}>{step}</li>
          ))}
        </ol>
      )}
      <small>{t("transfer.source")}</small>
    </div>
  );
}

export default function TransferCard({ transfer, elevatorData, movement, demo }) {
  const { language, t } = useLanguage();
  const { station, fromLine, toLine, previousStation, nextStation } = transfer;
  const path = selectTransferPath(movement);
  const title = demo ? demoStationName(station, t) : directionLabel(station, fromLine, language);
  const from = lineLabel(fromLine, language);
  const to = lineLabel(toLine, language);

  return (
    <article className="transfer-card" aria-label={t("transfer.label", { station: title })}>
      <div className="transfer-card-heading">
        <span className="transfer-icon" aria-hidden="true">↔</span>
        <div>
          <small>{t("transfer.title")}</small>
          <h3>{t("station.title", { station: title.replace(/ Station$/u, "") })}</h3>
          <p>{t("transfer.lines", { from, to })}</p>
        </div>
      </div>
      <PlatformLocations station={station} line={fromLine} role="exit" previousStation={previousStation}
        result={elevatorData[stopKey(station, fromLine)]} transfer />
      <p className="transfer-caution">{t(corridorStatusKey(path, movement))}</p>
      <TransferPath path={path} demo={demo} fallbackLang={language} t={t} />
      <PlatformLocations station={station} line={toLine} role="entry" nextStation={nextStation}
        result={elevatorData[stopKey(station, toLine)]} transfer />
    </article>
  );
}
