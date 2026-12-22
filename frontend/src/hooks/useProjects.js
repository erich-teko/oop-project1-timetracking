import useSWR from "swr";
import { listCustomers } from "@/api/customerApi.js";
import { listProjects } from "@/api/projectApi.js";
import { useSession } from "@/hooks/useSession.js";

const PROJECTS_PATH = "/projects";

/**
 * SWR-Schlüssel der Projektübersicht, eigener Schlüssel je Benutzer (FR-01).
 * @param {{ id: number } | null} user angemeldeter Benutzer
 * @returns {[string, number] | null}
 */
export function projectsKey(user) {
  if (!user) {
    return null;
  }
  return [PROJECTS_PATH, user.id];
}

/**
 * Lädt Projekte mit Budget und Kunden für die Projektverwaltung (US-10 bis US-13).
 * Kundennamen stammen aus GET /api/customers (AK-10.1).
 *
 * @returns {{
 *   projects: object[],
 *   customers: object[],
 *   isLoading: boolean,
 *   error: Error | undefined,
 *   reload: () => Promise<unknown>,
 * }}
 */
export function useProjects() {
  const { user } = useSession();
  const { data, error, isLoading, mutate } = useSWR(
    projectsKey(user),
    async () => {
      const [projects, customers] = await Promise.all([listProjects(), listCustomers()]);
      return { projects, customers };
    },
  );

  return {
    projects: data?.projects ?? [],
    customers: data?.customers ?? [],
    isLoading,
    error,
    reload: () => mutate(),
  };
}
