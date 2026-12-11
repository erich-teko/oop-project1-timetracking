import { BusinessRuleError } from './BusinessRuleError.js';

const MESSAGE = 'Benutzername bereits vergeben';
const FIELD = 'username';

/**
 * Der Benutzername ist schon vergeben (FR-02, AK-01.2).
 * Service und Repository werfen denselben Fehler, damit die Meldung nur an einem Ort steht.
 * Als BusinessRuleError ergibt er in der API HTTP 409.
 */
export class UsernameAlreadyTakenError extends BusinessRuleError {
  constructor() {
    super(MESSAGE);
  }

  /** Betroffenes Eingabefeld, damit das Frontend die Meldung dort zeigt (NFR-03). */
  get field() {
    return FIELD;
  }
}