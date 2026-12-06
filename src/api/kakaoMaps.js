const rawJavascriptKey = String(import.meta.env.VITE_KAKAO_MAP_JS_KEY ?? "").trim();
const hasConfiguredJavascriptKey =
  Boolean(rawJavascriptKey) && !rawJavascriptKey.includes("PLACEHOLDER");
const apiBase = String(import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/u, "");

let loadingMaps = null;

export function hasKakaoMapKey() {
  return hasConfiguredJavascriptKey || Boolean(apiBase);
}

async function getJavascriptKey() {
  if (hasConfiguredJavascriptKey) {
    return rawJavascriptKey;
  }

  const response = await fetch(`${apiBase}/api/map-key`);
  if (!response.ok) {
    throw new Error("카카오 지도 키를 불러오지 못했어요.");
  }

  const payload = await response.json().catch(() => null);
  const key = typeof payload?.key === "string" ? payload.key.trim() : "";
  if (!key) {
    throw new Error("카카오 지도 JavaScript 키를 먼저 연결해 주세요.");
  }

  return key;
}

function loadSdkScript(key) {
  return new Promise((resolve, reject) => {
    if (typeof document === "undefined" || typeof window === "undefined") {
      reject(new Error("Kakao Maps SDK could not be loaded."));
      return;
    }

    const existing = document.querySelector('script[data-kakao-maps-sdk="true"]');
    if (existing) {
      existing.remove();
    }

    const script = document.createElement("script");
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&autoload=false`;
    script.async = true;
    script.dataset.kakaoMapsSdk = "true";

    script.onload = () => {
      if (typeof window.kakao?.maps?.load !== "function") {
        script.remove();
        reject(new Error("카카오 지도 서비스를 불러오지 못했어요."));
        return;
      }

      window.kakao.maps.load(() => {
        if (!window.kakao?.maps?.Map) {
          script.remove();
          reject(new Error("카카오 지도 서비스를 불러오지 못했어요."));
          return;
        }
        resolve(window.kakao.maps);
      });
    };

    script.onerror = () => {
      script.remove();
      reject(new Error("Kakao Maps SDK could not be loaded."));
    };

    document.head.appendChild(script);
  });
}

export function loadKakaoMaps() {
  if (!hasKakaoMapKey()) {
    return Promise.reject(
      new Error("카카오 지도 JavaScript 키를 먼저 연결해 주세요.")
    );
  }

  if (typeof window !== "undefined" && window.kakao?.maps?.Map) {
    return Promise.resolve(window.kakao.maps);
  }

  if (loadingMaps) {
    return loadingMaps;
  }

  loadingMaps = getJavascriptKey()
    .then((key) => loadSdkScript(key))
    .catch((error) => {
      loadingMaps = null;
      throw error;
    });

  return loadingMaps;
}
