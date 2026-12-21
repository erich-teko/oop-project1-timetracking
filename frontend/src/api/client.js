import { ApiError } from "./ApiError.js";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
const NO_CONTENT = 204;
// So antwortet der Proxy vor dem Backend (zum Beispiel Vite), wenn das Backend nicht läuft.
const BAD_GATEWAY = 502;
const GATEWAY_TIMEOUT = 504;

export async function apiGet(path) {
  return request(path, { method: "GET" });
}

export async function apiPost(path, body) {
  return request(path, withJsonBody("POST", body));
}

export async function apiPut(path, body) {
  return request(path, withJsonBody("PUT", body));
}

export async function apiDelete(path) {
  return request(path, { method: "DELETE" });
}

/** Optionen für fetch. Ein Inhalt wird als JSON gesendet, ohne Inhalt bleibt der Body weg. */
function withJsonBody(method, body) {
  const options = { method };
  if (body !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(body);
  }
  return options;
}

async function request(path, options) {
  const response = await send(buildUrl(path), options);

  if (!response.ok) {
    throw await errorFrom(response);
  }

  if (response.status === NO_CONTENT) {
    return null;
  }

  try {
    return await response.json();
  } catch {
    throw new ApiError("API-Antwort ist kein gültiges JSON.", {
      status: response.status,
    });
  }
}

function buildUrl(path) {
  if (!API_BASE_URL) {
    throw new ApiError("API-Adresse ist nicht konfiguriert");
  }
  return `${API_BASE_URL.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;
}

async function send(url, options) {
  try {
    // Das Sitzungs-Cookie ist HttpOnly. Der Browser sendet es selbst mit (NFR-05).
    return await fetch(url, { ...options, credentials: "same-origin" });
  } catch {
    throw unreachableError();
  }
}

function unreachableError(status) {
  return new ApiError(
    "Die API ist nicht erreichbar. Bitte Verbindung prüfen und erneut versuchen.",
    { status, isUnreachable: true },
  );
}

async function errorFrom(response) {
  if (response.status === BAD_GATEWAY || response.status === GATEWAY_TIMEOUT) {
    return unreachableError(response.status);
  }

  let message = `API-Fehler: ${response.status}`;
  let field;
  try {
    const data = await response.json();
    if (typeof data?.error?.message === "string") {
      message = data.error.message;
    }
    if (typeof data?.error?.field === "string") {
      field = data.error.field;
    }
  } catch {
    // Bei ungültiger Fehlerantwort den HTTP-Status verwenden.
  }
  return new ApiError(message, { status: response.status, field });
}
