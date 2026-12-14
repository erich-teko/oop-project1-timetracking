import { UserRepository } from './UserRepository.js';
import { User } from '../domain/user/User.js';
import { UsernameAlreadyTakenError } from '../domain/errors/UsernameAlreadyTakenError.js';

/**
 * Hält Benutzer im Speicher. Für Tests ohne Datenbank (NFR-11).
 * Im Betrieb speichert PrismaUserRepository die Benutzer.
 *
 * In create() laufen Prüfen und Speichern ohne await dazwischen.
 * Darum kann keine gleichzeitige Anfrage denselben Namen ein zweites Mal speichern (FR-02).
 */
export class InMemoryUserRepository extends UserRepository {
  #users = new Map();
  #nextId = 1;

  async findByUsername(username) {
    const found = this.#users.get(username.value);
    if (found === undefined) {
      return null;
    }
    return found;
  }

  async create(user) {
    const key = user.username.value;
    if (this.#users.has(key)) {
      throw new UsernameAlreadyTakenError();
    }

    const saved = new User({ id: this.#nextId, username: user.username, passwordHash: user.passwordHash });
    this.#nextId += 1;
    this.#users.set(key, saved);
    return saved;
  }
}
