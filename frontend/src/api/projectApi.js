import { apiGet, apiPost, apiPut } from "@/api/client.js";

const PROJECTS_PATH = "/projects";

/**
 * Projekte des angemeldeten Benutzers mit Budget (US-10 bis US-13).
 * actualMinutes, budgetPercent und isOverBudget werden ausschliesslich im Backend berechnet.
 * @returns {Promise<Array<object>>}
 */
export async function listProjects() {
  return apiGet(PROJECTS_PATH);
}

/**
 * Erfasst ein Projekt (US-10).
 * @param {object} values Projektfelder inklusive customerId
 * @returns {Promise<object>}
 */
export async function createProject(values) {
  return apiPost(PROJECTS_PATH, values);
}

/**
 * Ändert Name, Beschreibung und Zielstunden eines Projekts (US-11).
 * @param {number} id Projekt
 * @param {object} values zu speichernde Projektfelder
 * @returns {Promise<object>}
 */
export async function updateProject(id, values) {
  return apiPut(`${PROJECTS_PATH}/${id}`, values);
}

/**
 * Schliesst ein Projekt ab (US-12).
 * @param {number} id Projekt
 * @returns {Promise<object>}
 */
export async function closeProject(id) {
  return apiPost(`${PROJECTS_PATH}/${id}/close`);
}
