import { useEffect, useState } from "react";
import { useLanguage } from "./i18n/LanguageProvider.jsx";
import { watchStation } from "./stationTracking.js";

export default function LiveDistance({ onStart }) {
  const { t } = useLanguage();
  const [active, setActive] = useState(false);
  const [reading, setReading] = useState(null);

  useEffect(() => {
    if (!active) return;
    const stop = watchStation(navigator.geolocation, value => {
      setReading(value);
      if (["denied", "unavailable"].includes(value.state)) setActive(false);
    });
    function hide() {
      if (document.hidden) {
        stop();
        setActive(false);
        setReading(null);
      }
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", hide);
    };
  }, [active]);

  function toggle() {
    setReading(null);
    if (!active) {
      onStart();
      if (!window.isSecureContext || !navigator.geolocation) {
        setReading({ state:"unavailable" });
        return;
      }
    }
    setActive(!active);
  }

  return <>
    <button className="live-toggle" type="button" aria-pressed={active} onClick={toggle}>
      <span aria-hidden="true" />{t(active ? "live.stop" : "live.start")}
    </button>
    {reading && <div className="live-reading">
      <strong role="status">{t("live."+reading.state, reading)}</strong>
      {reading.accuracy != null && <span>{t("live.accuracy", reading)}</span>}
      {active && <small>{t("live.indoor")}</small>}
    </div>}
  </>;
}
