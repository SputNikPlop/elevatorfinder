import { selectDirectionalElevators } from "./elevatorDirection.js";
import { facilityPosition, isGroundExitFacility } from "./elevatorPresentation.js";
import { demoStationName } from "./demoRoute.js";
import { useLanguage } from "./i18n/LanguageProvider.jsx";
import { stopKey } from "./routeModel.js";
import FacilityRow from "./FacilityRow.jsx";

function formatFacilitySummary(selected, t) {
  if (
    !selected ||
    selected.status !== "matched" ||
    !Array.isArray(selected.facilities) ||
    selected.facilities.length === 0
  ) {
    return t("transfer.platformUnknown");
  }

  const parts = selected.facilities
    .map((facility) => {
      const { label, door } = facilityPosition(facility, t);
      const cleanLabel = String(label ?? "").trim();
      const cleanDoor = String(door ?? "").trim();
      if (!cleanLabel && !cleanDoor) return "";
      return cleanDoor ? `${cleanLabel} ${cleanDoor}`.trim() : cleanLabel;
    })
    .filter(Boolean);

  return parts.length > 0 ? parts.join(" · ") : t("transfer.platformUnknown");
}

function resolvePlatformSelection(elevatorData, station, line, directionOptions) {
  if (!station || !line) {
    return selectDirectionalElevators([], directionOptions);
  }

  const rawFacilities = elevatorData?.[stopKey(station, line)]?.facilities;
  const platformOnly = Array.isArray(rawFacilities)
    ? rawFacilities.filter((facility) => !isGroundExitFacility(facility))
    : [];
  return selectDirectionalElevators(platformOnly, directionOptions);
}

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

function TransferSide({ title, line, selected }) {
  const { t } = useLanguage();
  const hasFacilities =
    selected?.status === "matched" &&
    Array.isArray(selected.facilities) &&
    selected.facilities.length > 0;

  return (
    <div className="transfer-side">
      <div className="transfer-side-heading">
        <span className="transfer-line-badge">{t("line.title", { line })}</span>
        <strong>{title}</strong>
      </div>

      {hasFacilities ? (
        <>
          {selected.direction && (
            <p>{t("transfer.platformDirection", { direction: selected.direction })}</p>
          )}
          {selected.facilities.map((facility, index) => (
            <FacilityRow
              key={facility.id ?? `${line}-${facility.name ?? index}`}
              facility={facility}
            />
          ))}
        </>
      ) : (
        <p className="transfer-unverified">{t("transfer.platformUnverified")}</p>
      )}
    </div>
  );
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

  const fromSelected = resolvePlatformSelection(
    elevatorData,
    transfer?.station,
    transfer?.fromLine,
    { previousStation: transfer?.previousStation }
  );

  const toSelected = resolvePlatformSelection(
    elevatorData,
    transfer?.station,
    transfer?.toLine,
    { nextStation: transfer?.nextStation }
  );

  const path = selectTransferPath(movement);
  const station = demo
    ? demoStationName(transfer?.station, t)
    : transfer?.station ?? "";
  const nextStation = demo
    ? demoStationName(transfer?.nextStation, t)
    : transfer?.nextStation ?? "";

  return (
    <article className="transfer-card" aria-label={t("transfer.label", { station })}>
      <div className="transfer-card-heading">
        <span className="transfer-icon" aria-hidden="true">↔</span>
        <div>
          <small>{t("transfer.title")}</small>
          <h3>{t("station.title", { station })}</h3>
          <p>{t("transfer.lines", { from: transfer?.fromLine, to: transfer?.toLine })}</p>
        </div>
      </div>

      <ol className="transfer-steps">
        <li>
          <strong>{t("transfer.getOff", { line: transfer?.fromLine })}</strong>
          <span>{formatFacilitySummary(fromSelected, t)}</span>
        </li>
        <li>
          <strong>{t("transfer.corridor")}</strong>
          <span>{t(corridorStatusKey(path, movement))}</span>
        </li>
        <li>
          <strong>{t("transfer.board", { line: transfer?.toLine, station: nextStation })}</strong>
          <span>{formatFacilitySummary(toSelected, t)}</span>
        </li>
      </ol>

      <div className="transfer-sides">
        <TransferSide
          title={t("transfer.arrivingPlatform")}
          line={transfer?.fromLine}
          selected={fromSelected}
        />
        <TransferSide
          title={t("transfer.departingPlatform")}
          line={transfer?.toLine}
          selected={toSelected}
        />
      </div>

      <TransferPath path={path} demo={demo} fallbackLang={language} t={t} />
    </article>
  );
}
