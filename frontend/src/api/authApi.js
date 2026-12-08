import { apiGet, apiPost } from "./client.js";

const UNAUTHORIZED = 401;

/**
 * Legt ein Konto an und startet die Sitzung (US-01).
 * @param {{ username: string, password: string }} credentials
 * @returns {Promise<{ id: number, username: string }>}
 */
export async function register({ username, password }) {
  return apiPost("/auth/register", { username, password });
}

/**
 * Meldet an und startet die Sitzung (US-02).
 * @param {{ username: string, password: string }} credentials
 * @returns {Promise<{ id: number, username: string }>}
 */
export async function login({ username, password }) {
  return apiPost("/auth/login", { username, password });
}

/** Beendet die Sitzung (US-03). Das Backend löscht das Cookie. */
export async function logout() {
  await apiPost("/auth/logout");
}

/**
 * Fragt, ob eine Sitzung besteht (US-03, US-04).
 * @returns {Promise<{ id: number } | null>} der Benutzer oder null, wenn niemand angemeldet ist
 */
export async function fetchCurrentUser() {
  try {
    return await apiGet("/auth/me");
  } catch (error) {
    if (error.status === UNAUTHORIZED) {
      return null;
    }
    throw error;
  }
}