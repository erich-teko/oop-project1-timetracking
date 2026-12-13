import { User } from '../../domain/user/User.js';
import { Username } from '../../domain/user/Username.js';

/**
 * Übersetzt zwischen der Tabelle User und der Domänenklasse User (Data Mapper).
 *
 * Er enthält keine Fachregeln. Diese prüfen die Konstruktoren von User und Username.
 */
export class UserMapper {
  /**
   * @param {{ id: number, username: string, passwordHash: string }} record Zeile aus der Datenbank
   * @returns {User}
   */
  toDomain(record) {
    return new User({
      id: record.id,
      username: new Username(record.username),
      passwordHash: record.passwordHash,
    });
  }

  /**
   * Die ID fehlt bewusst. Sie vergibt die Datenbank.
   * Der Benutzername ist schon in Kleinbuchstaben (FR-02). Der Unique-Index greift darum auch bei "Anna" und "anna".
   *
   * @param {User} user
   * @returns {{ username: string, passwordHash: string }}
   */
  toPersistence(user) {
    return {
      username: user.username.value,
      passwordHash: user.passwordHash,
    };
  }
}
