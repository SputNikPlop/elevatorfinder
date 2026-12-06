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

export default function FacilityRow({ facility }) {
  const { t } = useLanguage();
  const safeFacility = facility ?? {};

  const { label, door } = facilityPosition(safeFacility, t);
  const { statusKey, reportedStatus, hasDetail } = resolveFacilityStatus(safeFacility);
  const section = safeFacility.section?.trim() || "";
  const showTransferTag = Boolean(isTransferFacility(safeFacility));
  const hasMeta = Boolean(section || showTransferTag || hasDetail);
  const statusText = t(`elevator.${statusKey}`);

  return (
    <div className="readable-facility">
      <div className="readable-facility-main">
        <div className="readable-facility-place">
          <strong>{label}</strong>
          {door && (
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
          {showTransferTag && (
            <small className="transfer-tag">{t("elevator.transferTag")}</small>
          )}
          {hasDetail && (
            <small lang={safeFacility.statusLang ?? "ko"}>{reportedStatus}</small>
          )}
        </div>
      )}
    </div>
  );
}
