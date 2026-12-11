import { Username } from '../domain/user/Username.js';
import { User } from '../domain/user/User.js';
import { UsernameAlreadyTakenError } from '../domain/errors/UsernameAlreadyTakenError.js';

/**
 * Legt ein neues Benutzerkonto an (US-01).
 *
 * Die Abfrage vor dem Hashen ist nur eine Vorprüfung. Sie spart im Normalfall das teure Hashen.
 * Verbindlich ist die Prüfung beim Speichern im Repository (FR-02).
 * Bei gleichzeitigen Registrierungen mit demselben Namen lehnt sie alle ausser der ersten ab.
 */
export class RegistrationService {
  #userRepository;
  #passwordPolicy;
  #passwordHasher;

  constructor({ userRepository, passwordPolicy, passwordHasher }) {
    this.#userRepository = userRepository;
    this.#passwordPolicy = passwordPolicy;
    this.#passwordHasher = passwordHasher;
  }

  async register({ username, password }) {
    const name = new Username(username);
    this.#passwordPolicy.validate(password, name);

    const existing = await this.#userRepository.findByUsername(name);
    if (existing !== null) {
      throw new UsernameAlreadyTakenError();
    }

    const passwordHash = await this.#passwordHasher.hash(password);
    const user = new User({ username: name, passwordHash });
    return this.#userRepository.create(user);
  }
}