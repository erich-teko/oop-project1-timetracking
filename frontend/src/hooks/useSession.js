import useSWR from "swr";
import { fetchCurrentUser, logout } from "@/api/authApi";

const SESSION_KEY = "/auth/me";

/**
 * Zustand der Sitzung (US-02, US-03).
 *
 * Fragt GET /api/auth/me ab: ein Benutzer heisst angemeldet, null heisst nicht angemeldet.
 * Das Token selbst liegt im HttpOnly-Cookie und ist für das Frontend unsichtbar (NFR-05).
 * SWR fragt erneut, wenn das Fenster wieder in den Vordergrund kommt.
 * Eine abgelaufene Sitzung führt so von selbst zur Anmeldeseite.
 *
 * @returns {{
 *   user: object | null,
 *   isLoading: boolean,
 *   error: Error | undefined,
 *   signIn: (user: object) => Promise<void>,
 *   signOut: () => Promise<void>,
 * }}
 */
export function useSession() {
  const { data, error, isLoading, mutate } = useSWR(SESSION_KEY, fetchCurrentUser, {
    shouldRetryOnError: false,
  });

  let user = null;
  if (data) {
    user = data;
  }

  async function signIn(signedInUser) {
    await mutate(signedInUser, { revalidate: false });
  }

  async function signOut() {
    await logout();
    await mutate(null, { revalidate: false });
  }

  return { user, isLoading, error, signIn, signOut };
}