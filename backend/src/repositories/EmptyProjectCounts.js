import { ProjectCounts } from './ProjectCounts.js';

/**
 * Übergang, solange es keine Projekte gibt: Jeder Kunde hat 0 Projekte.
 * Nach dem Merge von #60 ersetzt das Projekt-Repository diese Klasse in app.js.
 */
export class EmptyProjectCounts extends ProjectCounts {
  async byCustomer() {
    return new Map();
  }
}
