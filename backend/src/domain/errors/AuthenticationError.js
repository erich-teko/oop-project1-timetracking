import { DomainError } from './DomainError.js';

/** Anmeldung fehlgeschlagen oder nicht angemeldet. Die API antwortet mit HTTP 401. */
export class AuthenticationError extends DomainError {}
