import useSWR from "swr";
import { apiGet } from "@/api/client";

const HEALTH_KEY = "/health";
const CHECK_INTERVAL_MS = 10_000;

export const API_STATUS = Object.freeze({
  CHECKING: "checking",
  ONLINE: "online",
  OFFLINE: "offline",
});

/**
 * SWR wartet nach jedem Fehler länger bis zum nächsten Versuch.
 * Hier bleibt der Abstand gleich, damit die Anzeige rasch wieder auf online wechselt.
 */
function retryAtFixedInterval(error, key, config, revalidate, options) {
  setTimeout(() => revalidate(options), CHECK_INTERVAL_MS);
}

/**
 * Prüft regelmässig über GET /api/health, ob Backend und Datenbank erreichbar sind.
 *
 * @returns {"checking" | "online" | "offline"} ein Wert aus API_STATUS
 */
export function useApiStatus() {
  const { data, error } = useSWR(HEALTH_KEY, apiGet, {
    refreshInterval: CHECK_INTERVAL_MS,
    refreshWhenOffline: true,
    onErrorRetry: retryAtFixedInterval,
  });

  // SWR behält nach einem Fehler die letzten Daten. Der Fehler hat deshalb Vorrang.
  if (error) {
    return API_STATUS.OFFLINE;
  }
  if (data) {
    return API_STATUS.ONLINE;
  }
  return API_STATUS.CHECKING;
}
