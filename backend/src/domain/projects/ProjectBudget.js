import { Project } from './Project.js';
import { TimeEntry } from '../timeEntries/TimeEntry.js';
import { ValidationError } from '../errors/ValidationError.js';

const MINUTES_PER_HOUR = 60;
const FULL_BUDGET_PERCENT = 100;

/** Unveränderliche Momentaufnahme des Projektbudgets (US-13, FR-17). */
export class ProjectBudget {
  #actualMinutes;
  #budgetPercent;

  /**
   * @param {{ project: Project, entries: TimeEntry[], now: Date }} values
   * Laufende Zeiten zählen bis zur aktuellen Minute (A-18).
   * Zeitspannen zählen vollständig, auch über Mitternacht und Zeitumstellungen.
   */
  constructor({ project, entries, now }) {
    if (!(project instanceof Project)
      || !Array.isArray(entries) || !entries.every((entry) => entry instanceof TimeEntry)
      || !(now instanceof Date) || !Number.isFinite(now.getTime())) {
      throw new ValidationError('Bitte gültige Projektdaten, Zeiteinträge und einen Zeitpunkt angeben.');
    }

    this.#actualMinutes = entries
      .filter((entry) => entry.projectId === project.id && entry.userId === project.userId)
      .reduce((total, entry) => total + entry.range.durationMinutes(now), 0);
    this.#budgetPercent = Math.round(
      this.#actualMinutes * FULL_BUDGET_PERCENT / (project.targetHours * MINUTES_PER_HOUR),
    );
    Object.freeze(this);
  }

  get actualMinutes() { return this.#actualMinutes; }
  get budgetPercent() { return this.#budgetPercent; }
  /** FR-17: Der angezeigte Prozentwert über 100 wird hervorgehoben, ohne Schreibsperre. */
  get isOverBudget() { return this.#budgetPercent > FULL_BUDGET_PERCENT; }
}
