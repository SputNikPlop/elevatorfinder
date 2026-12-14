import { useSyncExternalStore } from "react";

const WIDE_LAYOUT_QUERY = "(min-width: 900px)";

function subscribeOnline(listener) {
  if (typeof window === "undefined") return () => {};

  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);

  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

function getOnlineSnapshot() {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine;
}

function getOnlineServerSnapshot() {
  return true;
}

export function useOnline() {
  return useSyncExternalStore(
    subscribeOnline,
    getOnlineSnapshot,
    getOnlineServerSnapshot
  );
}

function getWideMediaQuery() {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return null;
  }
  return window.matchMedia(WIDE_LAYOUT_QUERY);
}

function subscribeWideLayout(listener) {
  const mediaQuery = getWideMediaQuery();
  if (!mediaQuery) return () => {};

  if (typeof mediaQuery.addEventListener === "function") {
    mediaQuery.addEventListener("change", listener);
    return () => mediaQuery.removeEventListener("change", listener);
  }

  mediaQuery.addListener(listener);
  return () => mediaQuery.removeListener(listener);
}

function getWideLayoutSnapshot() {
  const mediaQuery = getWideMediaQuery();
  return mediaQuery ? mediaQuery.matches : false;
}

function getWideLayoutServerSnapshot() {
  return false;
}

// Keep this breakpoint aligned with the wide layout in navigation.css.
export function useWideLayout() {
  return useSyncExternalStore(
    subscribeWideLayout,
    getWideLayoutSnapshot,
    getWideLayoutServerSnapshot
  );
}
