import { Project } from '../domain/projects/Project.js';
import { BusinessRuleError } from '../domain/errors/BusinessRuleError.js';
import { NotFoundError } from '../domain/errors/NotFoundError.js';
import { CUSTOMER_NOT_FOUND_MESSAGE } from '../domain/customer/customerMessages.js';

const OPEN_TIME_ENTRY_MESSAGE = 'Bitte zuerst die laufende Zeit stoppen';

/**
 * @typedef {object} ProjectRepository
 * @property {(userId: number, id: number) => Promise<Project | null>} findById
 * @property {(userId: number, options?: { activeOnly?: boolean }) => Promise<Project[]>} list
 * @property {(project: Project) => Promise<Project>} add
 * @property {(project: Project) => Promise<Project>} update
 * @property {(project: Project) => Promise<Project | null>} close
 */

/**
 * Anwendungsfälle für Projekte (US-10 bis US-12).
 * Jede Abfrage verwendet die ID des angemeldeten Benutzers (NFR-06).
 */
export class ProjectService {
  #projects;
  #customers;

  /**
   * @param {{
   *   projects: ProjectRepository,
   *   customers: import('../repositories/CustomerRepository.js').CustomerRepository,
   * }} dependencies
   */
  constructor({ projects, customers }) {
    this.#projects = projects;
    this.#customers = customers;
  }

  /**
   * Listet Projekte eines Benutzers.
   * @param {number} userId angemeldeter Benutzer
   * @param {{ activeOnly?: boolean }} [options]
   * @returns {Promise<Project[]>}
   */
  list(userId, options) { return this.#projects.list(userId, options); }

  /**
   * Erfasst ein Projekt für einen eigenen Kunden (US-10, FR-11).
   * @param {number} userId angemeldeter Benutzer
   * @param {{ customerId: number, name: string, description?: string, targetHours: number }} values
   * @returns {Promise<Project>}
   * @throws {import('../domain/errors/ValidationError.js').ValidationError} wenn die Eingaben ungültig sind
   * @throws {NotFoundError} wenn der Kunde fehlt oder einem anderen Benutzer gehört (NFR-06, A-13)
   */
  async create(userId, { customerId, name, description, targetHours }) {
    const project = new Project({ userId, customerId, name, description, targetHours });
    const customer = await this.#customers.findById(userId, customerId);
    if (!customer) {
      throw new NotFoundError(CUSTOMER_NOT_FOUND_MESSAGE);
    }
    return this.#projects.add(project);
  }

  /**
   * Ändert Name, Zielstunden und optional die Beschreibung (US-11).
   * @param {number} userId angemeldeter Benutzer
   * @param {number} id Projekt-ID
   * @param {{ name: string, description?: string, targetHours: number }} changes
   * @returns {Promise<Project>}
   * @throws {NotFoundError} wenn das Projekt fehlt oder einem anderen Benutzer gehört
   * @throws {BusinessRuleError} wenn das Projekt abgeschlossen ist
   */
  async update(userId, id, changes) {
    const project = await this.#load(userId, id);
    project.update(changes);
    return this.#projects.update(project);
  }

  /**
   * Schliesst ein Projekt atomar ab (US-12, FR-15).
   * @param {number} userId angemeldeter Benutzer
   * @param {number} id Projekt-ID
   * @returns {Promise<Project>}
   * @throws {NotFoundError} wenn das Projekt fehlt oder einem anderen Benutzer gehört
   * @throws {BusinessRuleError} wenn ein offener Zeiteintrag den Abschluss verhindert
   */
  async close(userId, id) {
    const project = await this.#load(userId, id);
    if (project.isClosed()) return project;
    const closed = await this.#projects.close(project);
    if (!closed) throw new BusinessRuleError(OPEN_TIME_ENTRY_MESSAGE);
    return closed;
  }

  /** @throws {NotFoundError} wenn das Projekt fehlt oder einem anderen Benutzer gehört */
  async #load(userId, id) {
    const project = await this.#projects.findById(userId, id);
    if (!project) throw new NotFoundError('Projekt nicht gefunden.');
    return project;
  }
}
