import { BusinessRuleError } from './BusinessRuleError.js';

const FIRST_MESSAGE = 'Die Zeit überschneidet sich mit anderen Einträgen. Bitte die Korrekturen bestätigen.';
const CHANGED_MESSAGE = 'Der Korrekturvorschlag ist nicht mehr aktuell. Bitte den neuen Vorschlag prüfen.';

function messageFor(changed) {
  if (changed) {
    return CHANGED_MESSAGE;
  }
  return FIRST_MESSAGE;
}

/**
 * Die bearbeitete Zeit überschneidet sich mit anderen Einträgen.
 * Das System speichert erst, wenn der Benutzer den Korrekturvorschlag bestätigt (FR-32).
 * Der Fehler trägt den Vorschlag, damit das Frontend ihn anzeigen kann. Die API antwortet mit HTTP 409.
 */
export class CorrectionConfirmationRequiredError extends BusinessRuleError {
  #proposal;

  /**
   * @param {import('../overlaps/CorrectionProposal.js').CorrectionProposal} proposal
   * @param {{ changed?: boolean }} [options] changed: Der bestätigte Vorschlag ist veraltet (AK-21.4).
   */
  constructor(proposal, { changed = false } = {}) {
    super(messageFor(changed));
    this.#proposal = proposal;
  }

  get proposal() { return this.#proposal; }

  /** Korrekturen für den Bestätigungsdialog und der Fingerabdruck, den der Benutzer damit bestätigt. */
  get details() {
    return {
      corrections: this.#proposal.actions.map((action) => ({
        kind: action.kind, entryId: action.entry.id, description: action.describe(),
      })),
      fingerprint: this.#proposal.fingerprint(),
    };
  }
}
