import useSWR from "swr";
import { listCustomers } from "@/api/customerApi";
import { useSession } from "@/hooks/useSession";

const CUSTOMERS_PATH = "/customers";

/**
 * SWR-Schlüssel der Kundenliste, eigener Schlüssel je Benutzer (FR-01).
 *
 * SWR hält Antworten im Speicher des Browsers und fasst Anfragen auf denselben Schlüssel zusammen.
 * Mit einem gemeinsamen Schlüssel sähe ein Benutzer, der sich im selben Tab anmeldet, die Liste des vorherigen.
 * Ohne angemeldeten Benutzer gibt es keinen Schlüssel. Dann lädt SWR nichts.
 *
 * @param {{ id: number } | null} user angemeldeter Benutzer
 * @returns {[string, number] | null}
 */
export function customersKey(user) {
  if (!user) {
    return null;
  }
  return [CUSTOMERS_PATH, user.id];
}

/**
 * Kundenliste des angemeldeten Benutzers (US-08).
 *
 * Lädt GET /api/customers. Die Liste kommt sortiert und mit der Anzahl Projekte vom Backend (AK-08.1, AK-08.2).
 * Nach dem Erfassen, Ändern oder Löschen lädt reload() die Liste neu. So zeigt sie zum Beispiel den neuen Ort (AK-07.1).
 *
 * @returns {{
 *   customers: object[],
 *   isLoading: boolean,
 *   error: Error | undefined,
 *   reload: () => Promise<unknown>,
 * }} customers ist leer, solange nichts geladen ist
 */
export function useCustomers() {
  const { user } = useSession();
  const { data, error, isLoading, mutate } = useSWR(customersKey(user), () => listCustomers());

  let customers = [];
  if (data) {
    customers = data;
  }

  function reload() {
    return mutate();
  }

  return { customers, isLoading, error, reload };
}
