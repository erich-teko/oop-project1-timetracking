# Repository-Schicht

Hier liegt jeder Zugriff auf die Datenbank (NFR-12).  
Services und Domäne kennen Prisma nicht. Sie arbeiten nur mit den abstrakten Repository-Klassen.  
ESLint meldet einen Fehler, wenn Prisma ausserhalb dieser Schicht importiert wird.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `Repositories.js` | Abstrakter Zugang zu allen Repositories einer Datenablage |
| `InMemoryRepositories.js` | Datenablage im Speicher für Tests, ohne Datenbank |
| `prisma/PrismaRepositories.js` | Datenablage in SQLite über Prisma |
| `prisma/createPrismaClient.js` | Einzige Stelle, die einen `PrismaClient` erzeugt |
| `prisma/prismaErrors.js` | Erkennt Prisma-Fehler, zum Beispiel verletzte Unique- und Fremdschlüssel |
| `UserRepository.js`, `CustomerRepository.js`, `ProjectRepository.js`, `TimeEntryRepository.js` | Abstrakte Schnittstellen, die die Services kennen |
| `InMemoryUserRepository.js`, `InMemoryCustomerRepository.js` | Umsetzungen im Speicher für Tests |
| `prisma/PrismaUserRepository.js`, `prisma/PrismaCustomerRepository.js` | Umsetzungen in SQLite |
| `prisma/UserMapper.js`, `prisma/CustomerMapper.js` | Übersetzen zwischen Tabelle und Domänenklasse |
| `ProjectCounts.js` | Abstrakt: Anzahl Projekte je Kunde für AK-08.1 und FR-10. `ProjectRepository` erweitert sie. |
| `projects/InMemoryProjectRepository.js`, `prisma/projects/PrismaProjectRepository.js` | Projekte speichern und Projektzahlen je Kunde liefern |
| `timeEntries/InMemoryTimeEntryRepository.js`, `prisma/timeEntries/PrismaTimeEntryRepository.js` | Zeiteinträge speichern und offene Einträge prüfen |
| `../../prisma/schema.prisma` | Datenbankschema |
| `../../prisma/migrations` | Migrationen, kommen ins Repository |
| `../../prisma/seed/demoData.js` | Demo-Daten für die lokale Entwicklung |
| `../../prisma/seed/customerDemo.js` | Demo-Kunden "Muster AG" und "Meier Hans" |
| `../../prisma/seed/timeEntryDemo.js` | Demo-Projekte "Website" und "Hosting" mit Demo-Zeiten, auch für die Tagesliste (US-23) |

## Datenbank austauschen

`server.js` wählt die Datenablage und übergibt sie an `createApp()`:

```js
const repositories = new PrismaRepositories({ prisma: createPrismaClient({ databaseUrl }) });
const app = createApp({ repositories });
```

Tests rufen `createApp()` ohne `repositories` auf und arbeiten im Speicher.  
Eine andere Datenbank braucht nur eine neue Unterklasse von `Repositories`.  
Services, Routen und Domäne bleiben unverändert.

`Repositories` ist eine Abstrakte Fabrik: Jede Unterklasse erzeugt die Repositories ihrer Datenablage.  
Das ist die einzige Ausnahme von der Regel "alle Objekte entstehen in app.js".  
Ohne sie müsste `app.js` jedes Prisma-Repository kennen, und die Datenbank wäre nicht mehr an einer Stelle austauschbar.  
Den Entscheid hält das Team in den Designentscheiden (L4) fest.

Der Vertragstest `test/repositories/RepositoriesContract.test.js` prüft jede Umsetzung mit denselben Tests.  
Eine neue Umsetzung kommt dort in die Liste `implementations`.

## Muster für ein Feature-Issue

Am Beispiel der Kunden aus #59. Die genannten Dateien gibt es, sie dienen als Vorlage für weitere Features.

### 1. Schema und Migration

Modell in `prisma/schema.prisma` ergänzen, gemäss `docs/L3-architekturdokument.md`.  
Jede Tabelle mit Benutzerdaten hat eine Spalte `userId` (FR-01).  
Danach die Migration erzeugen und einspielen:

```bash
npm run db:migrate:new --workspace backend -- --name create_customer
```

Die neue Datei unter `prisma/migrations` kommt mit ins Repository.  
Eine bestehende Migration wird nie geändert, nur eine neue ergänzt.

### 2. Schnittstelle

`CustomerRepository.js` ist eine abstrakte Klasse, wie `Clock`.  
Sie bietet nur die Methoden an, die die Services wirklich brauchen (Interface Segregation).  
Jede Methode erhält die `userId`. So kann kein Benutzer fremde Daten lesen (FR-01, NFR-06).

```js
export class CustomerRepository {
  constructor() {
    if (new.target === CustomerRepository) {
      throw new TypeError('CustomerRepository ist abstrakt. Bitte eine Unterklasse verwenden.');
    }
  }

  /**
   * @param {number} userId angemeldeter Benutzer
   * @param {number} customerId gesuchter Kunde
   * @returns {Promise<Customer | null>} null, wenn der Kunde fehlt oder einem anderen Benutzer gehört
   */
  async findById() {
    throw new Error(`${this.constructor.name} muss findById() umsetzen.`);
  }
}
```

Die abstrakte Methode nennt ihre Parameter nur im JSDoc.  
Sonst meldet ESLint unbenutzte Variablen (NFR-13).

### 3. Mapper

`prisma/CustomerMapper.js` übersetzt zwischen Datenbank und Domäne:

- `toDomain(record)` erzeugt aus einer Zeile ein gültiges Domänenobjekt.
- `toPersistence(customer)` erzeugt aus einem Domänenobjekt die Daten für Prisma.

Der Mapper enthält keine Fachregeln. Diese prüft der Konstruktor der Domänenklasse.  
Für Unterklassen wie `CompanyCustomer` und `PrivateCustomer` gilt: Polymorphie oder eine Tabelle je Art statt `if`/`switch`.

### 4. Zwei Umsetzungen

| Klasse | Ort | Speichert in |
|---|---|---|
| `InMemoryCustomerRepository` | `src/repositories` | `Map` im Speicher |
| `PrismaCustomerRepository` | `src/repositories/prisma` | SQLite über den Mapper |

Beide erben von `CustomerRepository` und verhalten sich gleich.  
Die InMemory-Variante gibt nie dasselbe Objekt heraus, das sie speichert, sondern eine neue Instanz.  
Sonst würde ein Test eine Änderung sehen, die nie gespeichert wurde.  
`InMemoryUserRepository` darf das gespeicherte Objekt herausgeben, weil `User` unveränderlich ist.

Die `TimeEntry`-Repositories verhalten sich beim Start gleich. `add()` liefert `{ entry, previousEntry }`.

`previousEntry` ist `null`, wenn keine laufende Zeit betroffen war. Andernfalls enthält es die Aktion (`stopped` oder `discarded`) und den betroffenen Eintrag.

Beim Start einer Zeit lehnt `add()` ab, wenn ein anderer Eintrag erst nach dem Beginn endet (A-24).

`stopOpen(userId, now)` stoppt die laufende Zeit ohne neuen Start (US-15). Es liefert dieselbe Angabe wie `previousEntry` oder `null`, wenn keine Zeit läuft.

Die Budgetübersicht (US-13) verwendet die bestehenden Methoden `projects.list(userId, options)` und `timeEntries.list(userId)`. Beide Umsetzungen liefern nur Daten des angegebenen Benutzers, einschliesslich laufender Zeiten und Zeiten abgeschlossener Projekte.

Der `ProjectOverviewService` gruppiert die geladenen Zeiten nach Projekt. `ProjectBudget` berechnet Minuten und Prozentwerte mit `TimeRange` (FR-17, A-18). Im Repository wird kein Budget berechnet oder gespeichert. Schema und Mapper bleiben unverändert.

`TimeEntryRepositoryContract.test.js` prüft die Budgetübersicht, Benutzertrennung und das Weitererfassen über 100 % gegen InMemory und Prisma.

Die Prisma-Variante filtert jede Abfrage nach `userId` (FR-01).  
Ändern und Löschen laufen über `updateMany` und `deleteMany`, weil die Bedingung neben der ID auch den Benutzer enthält.  
Die Anzahl betroffener Zeilen zeigt, ob der Eintrag da war:

```js
const { count } = await this.#prisma.customer.deleteMany({ where: { id: customerId, userId } });
return count > 0;
```

`ProjectRepository` erbt `byCustomer(userId)` von `ProjectCounts`. Der Kundenservice verwendet die Zahlen für AK-08.1 und FR-10.

Die InMemory-Löschsperre bildet die `ON DELETE RESTRICT`-Wirkung des Fremdschlüssels nach. Beide Umsetzungen werfen bei einem Kunden mit Projekten denselben `BusinessRuleError`. Zusätzlich schützt der zusammengesetzte Fremdschlüssel das Löschen eines Kunden in SQLite.

Beim Projektabschluss prüft nur das Projekt-Repository atomar, ob ein offener Zeiteintrag den Abschluss verhindert. Der Service wertet das Ergebnis aus und meldet den Fehler. Das Repository-`close()` liefert `null`, wenn ein offener Zeiteintrag den Abschluss verhindert. `Project.close()` ändert nur den Zustand.

Prisma-Fehler übersetzt sie in Fehler der Domäne, wie `PrismaUserRepository` beim vergebenen Benutzernamen:

```js
try {
  return this.#mapper.toDomain(await this.#prisma.user.create({ data }));
} catch (error) {
  if (isUniqueConstraintViolation(error)) {
    throw new UsernameAlreadyTakenError();
  }
  throw error;
}
```

### 5. Anmelden bei Repositories

Den Getter in allen drei Klassen ergänzen.  
Der Vertragstest `test/repositories/RepositoriesContract.test.js` bekommt dazu einen Test, dass `customers` ein `CustomerRepository` ist.

```js
// Repositories.js
get customers() {
  throw new Error(`${this.constructor.name} muss customers umsetzen.`);
}

// InMemoryRepositories.js
#customers = new InMemoryCustomerRepository();

get customers() {
  return this.#customers;
}

// prisma/PrismaRepositories.js
#customers;

constructor({ prisma }) {
  super();
  this.#prisma = prisma;
  this.#customers = new PrismaCustomerRepository({ prisma, mapper: new CustomerMapper() });
}

get customers() {
  return this.#customers;
}
```

Jedes Feature ändert diese drei Dateien.  
Laufen mehrere Branches parallel, gibt es dort kleine Merge-Konflikte. Beide Getter bleiben einfach stehen.

### 6. Verdrahten

In `app.js` erhält der Service nur sein Repository, nie das ganze `repositories`:

```js
const customerService = new CustomerService({ customerRepository: repositories.customers, clock });
```

### 7. Tests

- Services und Domäne: Unit-Tests mit `InMemoryCustomerRepository` und `FixedClock`, ohne Datenbank (NFR-11).
- Repositories: ein Vertragstest mit `describe.each` über beide Umsetzungen.  
  Die Prisma-Variante erhält mit `createTestDatabase()` eine frische Datenbank mit allen Migrationen.  
  Vorlage ist `test/repositories/CustomerRepositoryContract.test.js`.
- Die Prisma-Tests brauchen den erzeugten Prisma-Client. Nach einer Änderung am Schema zuerst `npm run db:generate --workspace backend`.

### 8. Demo-Daten

Die eigenen Daten in einer eigenen Datei unter `prisma/seed` anlegen, wie `customerDemo.js`, und in `demoData.js` innerhalb der Transaktion aufrufen.  
Der Seed muss sich mehrmals ausführen lassen, ohne Daten zu verdoppeln, zum Beispiel mit `upsert`.

## Befehle

Alle im Hauptverzeichnis:

| Befehl | Wirkung |
|---|---|
| `npm run db:setup` | Migrationen einspielen und Demo-Daten schreiben |
| `npm run db:migrate --workspace backend` | Nur die Migrationen einspielen |
| `npm run db:seed --workspace backend` | Nur die Demo-Daten schreiben |
| `npm run db:migrate:new --workspace backend -- --name <name>` | Neue Migration aus dem geänderten Schema erzeugen |
| `npm run db:generate --workspace backend` | Prisma-Client neu erzeugen, läuft auch bei `npm install` |

Der Prisma-Client entsteht in `src/generated/prisma` und kommt nicht ins Repository.  
Er ist TypeScript. Node.js 24 führt ihn ohne Build-Schritt aus.
