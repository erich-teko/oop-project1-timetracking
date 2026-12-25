import { ProjectBudget } from '../domain/projects/ProjectBudget.js';

/** Lesender Anwendungsfall für die Projektübersicht (US-13). */
export class ProjectOverviewService {
  #projects;
  #timeEntries;
  #clock;

  /**
   * @param {{
   *   projects: { list: Function },
   *   timeEntries: { list: Function },
   *   clock: import('../domain/clock/Clock.js').Clock,
   * }} dependencies
   */
  constructor({ projects, timeEntries, clock }) {
    this.#projects = projects;
    this.#timeEntries = timeEntries;
    this.#clock = clock;
  }

  /**
   * Alle Abfragen sind auf den angemeldeten Benutzer begrenzt (NFR-06).
   * Ein gemeinsamer Zeitpunkt gilt für alle Budgets dieser Antwort (A-18).
   * @param {number} userId
   * @param {{ activeOnly?: boolean }} [options]
   * @returns {Promise<Array<{ project: import('../domain/projects/Project.js').Project, budget: ProjectBudget }>>}
   */
  async list(userId, options) {
    const now = this.#clock.now();
    const [projects, entries] = await Promise.all([
      this.#projects.list(userId, options),
      this.#timeEntries.list(userId),
    ]);
    const entriesByProject = Map.groupBy(entries, (entry) => entry.projectId);
    return projects.map((project) => ({
      project,
      budget: new ProjectBudget({ project, entries: entriesByProject.get(project.id) ?? [], now }),
    }));
  }
}
