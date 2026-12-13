import { DomainError } from './DomainError.js';

/** Eine Ressource fehlt oder gehört nicht dem aktuellen Benutzer (NFR-06). */
export class NotFoundError extends DomainError {}
