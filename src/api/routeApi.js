import { elevatorLookupLine } from "../routeModel.js";

const API_ERROR_MESSAGES = {
  kakao_not_configured: "error.kakaoNotConfigured",
  request_too_large: "error.requestTooLarge",
  invalid_request: "error.invalidRequest",
  kakao_unavailable: "error.kakaoUnavailable",
  invalid_route_points: "error.invalidRoutePoints",
  no_routes: "error.noRoutes",
  invalid_place: "error.invalidPlace",
  place_not_found: "error.placeNotFound",
  invalid_station: "error.invalidStation",
};

const apiBase = (import.meta.env?.VITE_API_BASE_URL || "").replace(/\/+$/, "");

function buildQuery(params) {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) {
      searchParams.set(key, String(value));
    }
  }
  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

async function readResponse(response) {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload?.error || `Request failed (${response.status})`);
    error.status = response.status;
    error.code = payload?.code;
    error.messageKey =
      (payload?.code && API_ERROR_MESSAGES[payload.code]) || "error.generic";
    throw error;
  }
  return payload;
}

async function request(path, options = {}) {
  const response = await fetch(`${apiBase}${path}`, options);
  return readResponse(response);
}

export async function findTransitRoutes(start, end, signal) {
  const data = await request("/api/routes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ start, end }),
    signal,
  });
  return data.itineraries ?? [];
}

export async function findPlace(query, signal) {
  return request(`/api/place${buildQuery({ query })}`, { signal });
}

export async function findSuggestions(query, type = "place", signal) {
  const data = await request(`/api/suggestions${buildQuery({ query, type })}`, { signal });
  return data.suggestions ?? [];
}

export async function findElevatorMovement(name, line, signal) {
  const number = elevatorLookupLine(line);
  const data = await request(`/api/elevators${buildQuery({ name, line: number })}`, { signal });
  // The API accepts numbers only. An unfiltered interchange response can
  // contain records for other operators, never assign those to a named line.
  if (line && !number) return { status: "unsupported", facilities: [], paths: [] };
  return data;
}

export async function findTransferMovement(transfer, signal) {
  if (!elevatorLookupLine(transfer.fromLine) || !elevatorLookupLine(transfer.toLine)) {
    return { status: "unsupported", paths: [] };
  }
  const query = buildQuery({
    station: transfer.station,
    fromLine: transfer.fromLine,
    toLine: transfer.toLine,
    previous: transfer.previousStation,
    next: transfer.nextStation,
  });
  return request(`/api/transfer${query}`, { signal });
}
