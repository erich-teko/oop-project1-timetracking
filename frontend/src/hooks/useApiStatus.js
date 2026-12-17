import useSWR from "swr";
import { apiGet } from "@/api/client";

const HEALTH_KEY = "/health";
const CHECK_INTERVAL_MS = 10_000;

export const API_STATUS = Object.freeze({
  CHECKING: "checking",
  ONLINE: "online",
  OFFLINE: "offline",
});

let retryTimer;

/**
 * Bei einem Fehler pausiert refreshInterval in SWR. Ohne diesen Retry bliebe die Anzeige auf "Offline".
 * Der Abstand bleibt gleich, statt wie im Standard von SWR nach jedem Fehler zu wachsen.
 * Jeder Fehler (Fokus, Wechsel der Ansicht) plant einen Retry. Es läuft immer nur einer,
 * sonst entstünden parallele Ketten von Abfragen.
 */
function retryAtFixedInterval(error, key, config, revalidate, options) {
  clearTimeout(retryTimer);
  retryTimer = setTimeout(() => revalidate(options), CHECK_INTERVAL_MS);
}

/**
 * Prüft regelmässig über GET /api/health, ob Backend und Datenbank erreichbar sind.
 *
 * @returns {"checking" | "online" | "offline"} ein Wert aus API_STATUS
 */
export function useApiStatus() {
  const { data, error } = useSWR(HEALTH_KEY, apiGet, {
    refreshInterval: CHECK_INTERVAL_MS,
    // Sonst bliebe die Anzeige auf "Online", wenn der Browser das Netz verliert.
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
