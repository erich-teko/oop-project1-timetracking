import { ProjectCounts } from './ProjectCounts.js';

/**
 * Schnittstelle für das Speichern von Projekten (US-10 bis US-13).
 * Services kennen nur diese Klasse, nicht Prisma (NFR-12). Abstrakt.
 *
 * Sie erweitert ProjectCounts. Der CustomerService braucht nur die Projektzahlen
 * und kennt darum weiterhin nur ProjectCounts (Interface Segregation).
 *
 * Jede Methode erhält die ID des Benutzers oder ein Projekt mit userId.
 * Projekte eines anderen Benutzers verhalten sich wie nicht vorhanden (FR-01, NFR-06).
 */
export class ProjectRepository extends ProjectCounts {
  constructor() {
    super();
    if (new.target === ProjectRepository) {
      throw new TypeError('ProjectRepository ist abstrakt. Bitte eine Unterklasse verwenden.');
    }
  }

  /**
   * @param {number} userId angemeldeter Benutzer
   * @param {number} id gesuchtes Projekt
   * @returns {Promise<Project | null>} null, wenn das Projekt fehlt oder einem anderen Benutzer gehört
   */
  async findById() {
    throw new Error(`${this.constructor.name} muss findById() umsetzen.`);
  }

  /**
   * Listet Projekte eines Benutzers.
   * @param {number} userId angemeldeter Benutzer
   * @param {{ activeOnly?: boolean }} [options] Filter für aktive Projekte
   * @returns {Promise<Project[]>}
   */
  async list() {
    throw new Error(`${this.constructor.name} muss list() umsetzen.`);
  }

  /**
   * Speichert ein neues Projekt und vergibt eine ID.
   * @param {Project} project Projekt ohne ID
   * @returns {Promise<Project>} dasselbe Projekt mit ID
   * @throws {NotFoundError} wenn der Kunde fehlt oder einem anderen Benutzer gehört (A-13)
   */
  async add() {
    throw new Error(`${this.constructor.name} muss add() umsetzen.`);
  }

  /**
   * Speichert Name, Beschreibung und Zielstunden eines aktiven Projekts (US-11). Der Kunde ändert sich nie (FR-11).
   * @param {Project} project Projekt mit ID
   * @returns {Promise<Project>} das gespeicherte Projekt
   * @throws {NotFoundError} wenn das Projekt fehlt oder einem anderen Benutzer gehört
   * @throws {BusinessRuleError} wenn das Projekt abgeschlossen ist
   */
  async update() {
    throw new Error(`${this.constructor.name} muss update() umsetzen.`);
  }

  /**
   * Schliesst ein Projekt ab, wenn kein offener Zeiteintrag besteht (FR-15).
   * Prüfen und Speichern geschehen zusammen. Sonst könnte dazwischen eine Zeit starten.
   * @param {Project} project zu schliessendes Projekt
   * @returns {Promise<Project | null>} null, wenn ein offener Zeiteintrag den Abschluss verhindert
   * @throws {NotFoundError} wenn das Projekt fehlt oder einem anderen Benutzer gehört
   */
  async close() {
    throw new Error(`${this.constructor.name} muss close() umsetzen.`);
  }
}
