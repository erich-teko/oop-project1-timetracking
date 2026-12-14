/**
 * Zählt die Projekte je Kunde. Der CustomerService braucht nur diese eine Abfrage (Interface Segregation):
 * für die Spalte "Anzahl Projekte" (AK-08.1) und für die Löschsperre (FR-10, AK-09.2).
 *
 * Bis die Projekte aus #60 da sind, liefert EmptyProjectCounts immer 0.
 * Danach setzt das Projekt-Repository diese Schnittstelle um. Der Service bleibt dabei unverändert.
 *
 * Abstrakt.
 */
export class ProjectCounts {
  constructor() {
    if (new.target === ProjectCounts) {
      throw new TypeError('ProjectCounts ist abstrakt. Bitte eine Unterklasse verwenden.');
    }
  }

  /**
   * @param {number} userId angemeldeter Benutzer (FR-01)
   * @returns {Promise<Map<number, number>>} Anzahl Projekte je Kunden-ID. Kunden ohne Projekte fehlen in der Map.
   */
  async byCustomer() {
    throw new Error(`${this.constructor.name} muss byCustomer() umsetzen.`);
  }
}
