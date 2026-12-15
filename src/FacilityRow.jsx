import { facilityPosition, isTransferFacility } from "./elevatorPresentation.js";
import { useLanguage } from "./i18n/LanguageProvider.jsx";

const KOREAN_STANDARD_STATUS = {
  working: "사용가능",
  outage: "사용불가",
  unknown: "",
};

function resolveFacilityStatus(facility) {
  const operating = facility?.operating;
  const statusKey =
    operating === true ? "working" : operating === false ? "outage" : "unknown";

  const reportedStatus = facility?.statusText?.trim().replace(/\s+/g, " ") || "";
  const standardStatus = KOREAN_STANDARD_STATUS[statusKey];
  const hasDetail = Boolean(
    reportedStatus && reportedStatus.replace(/\s+/g, "") !== standardStatus
  );

  return {
    statusKey,
    reportedStatus,
    hasDetail,
  };
}

export default function FacilityRow({ facility, instruction, detail, grouped = false }) {
  const { language, t } = useLanguage();
  const safeFacility = facility ?? {};

  const { label, door } = facilityPosition(safeFacility, t, language);
  const { statusKey, reportedStatus, hasDetail } = resolveFacilityStatus(safeFacility);
  const section = safeFacility.section?.trim() || "";
  const translatedStatus = /보수|수리/u.test(reportedStatus) ? t("station.statusRepair")
    : /점검/u.test(reportedStatus) ? t("station.statusInspection") : "";
  const showTransferTag = !grouped && isTransferFacility(safeFacility);
  const hasMeta = Boolean(section || showTransferTag || hasDetail || detail);
  const statusText = t(`elevator.${statusKey}`);

  return (
    <div className="readable-facility">
      <div className="readable-facility-main">
        <div className="readable-facility-place">
          <strong>{instruction || label}</strong>
          {door && !instruction && (
            <span className="readable-door" aria-label={t("elevator.door", { door })}>
              {door}
            </span>
          )}
        </div>
        <span
          className={`readable-status ${statusKey}`}
          aria-label={t("elevator.statusAria", { status: statusText })}
        >
          {statusText}
        </span>
      </div>

      {hasMeta && (
        <div className="readable-facility-meta">
          {section && <small>{t("elevator.floors", { floors: section })}</small>}
          {detail && <small>{detail}</small>}
          {showTransferTag && (
            <small className="transfer-tag">{t("elevator.transferTag")}</small>
          )}
          {hasDetail && (
            <small lang={translatedStatus ? language : safeFacility.statusLang ?? "ko"}>{translatedStatus || reportedStatus}</small>
          )}
        </div>
      )}
    </div>
  );
}
