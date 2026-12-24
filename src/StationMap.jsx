import { useId, useRef, useState } from "react";
import { useLanguage } from "./i18n/LanguageProvider.jsx";
import { lineLabel, normalizeStationName } from "./routeModel.js";
import { stationLabel } from "./stationGuides.js";
import { planImage } from "./stationPlans.js";

export default function StationMap({ station, line }) {
  const { language, t } = useLanguage();
  const dialogRef = useRef(null);
  const backdropDownRef = useRef(false);
  const titleId = useId();
  const [zoom, setZoom] = useState(100);
  const name = normalizeStationName(station?.name || station);
  const image = planImage(name, line);
  const [opened, setOpened] = useState(false);
  const [failed, setFailed] = useState("");
  if (!image || failed === image) {
    return <p className="map-missing">{t("stationTrip.mapMissing")}</p>;
  }

  const title = t("stationTrip.mapTitle", { station: stationLabel(name, language, t), line: lineLabel(line, language) });
  const src = `${import.meta.env.BASE_URL}${image}`;
  const openMap = () => {
    setOpened(true);
    setZoom(typeof window !== "undefined" && window.matchMedia("(max-width: 600px)").matches ? 200 : 100);
    dialogRef.current?.showModal();
  };
  const handleClick = (e) => {
    const close = e.target === dialogRef.current && backdropDownRef.current;
    backdropDownRef.current = false;
    if (close) dialogRef.current?.close();
  };

  return (
    <div className="trip-map">
      <button type="button" className="trip-map-open" onClick={openMap} aria-label={t("stationTrip.mapOpenLabel", { title })}>
      <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" fill="none" aria-hidden="true">
        <path d="M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zm6-2v16m6-14v16"/>
      </svg>
      <strong>{lineLabel(line, language)} · {t("plan.source")}</strong>
      </button>
      <dialog
        ref={dialogRef}
        className="trip-map-dialog"
        aria-labelledby={titleId}
        onPointerDown={(e) => {
          backdropDownRef.current = e.target === dialogRef.current;
        }}
        onClick={handleClick}
      >
        <div className="trip-map-dialog-head">
          <strong id={titleId}>{title}</strong>
          <div className="trip-map-controls">
            <button type="button" aria-label={t("stationTrip.mapZoomOut")} disabled={zoom <= 100} onClick={() => setZoom((z) => Math.max(100, z - 50))}>
              −
            </button>
            <span aria-live="polite">{zoom}%</span>
            <button type="button" aria-label={t("stationTrip.mapZoomIn")} disabled={zoom >= 300} onClick={() => setZoom((z) => Math.min(300, z + 50))}>
              +
            </button>
            <button type="button" className="trip-map-close" aria-label={t("stationTrip.mapClose")} onClick={() => dialogRef.current?.close()}>
              ×
            </button>
          </div>
        </div>
        <div className="trip-map-viewer">
          {opened && <img src={src} alt={title} onError={() => setFailed(image)} style={{ width: `${zoom}%`, maxWidth: "none" }} />}
        </div>
        <p>{t("stationTrip.mapNote")}</p>
      </dialog>
    </div>
  );
}
