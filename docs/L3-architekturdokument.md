# L3 – Architektur- und Designdokument

**Projekt:** Freelancer-Zeiterfassung  
**Modul:** Objektorientiertes Programmieren mit JavaScript, TEKO Luzern  
**Team:** Gruppe 2 – Ahmad Yaser Daqiq, Hendrik Ott, Erich Imfeld

| Version | Datum | Stand | Änderung |
|---|---|---|---|
| 0.1 | 21.11.2026 | Entwurf | Entitätendiagramm |
| 0.2 | 28.12.2026 | Entwurf | Schichten, Klassendiagramme nach Code, Datenmodell und API. Enthält die Stoppuhr (#61), die Zeiten (#63) und die Wochenauswertung (#76). |
| 0.3 | 02.01.2027 | Entwurf | Stoppuhr an den Stand nach dem Review von #61 angepasst: `stoppedEntry`, `expectsRunning` und A-26. Projektauswertung (#77) ergänzt. Abstrakte Klassen `ProjectRepository` und `TimeEntryRepository`. Verweis auf ADR-06. |

> **Bezug zur Bewertung**
> - D3 UML-Klassendiagramm → [Kapitel 2](#2-klassendiagramme)
> - D4 Datenmodell → [Kapitel 3](#3-datenmodell)
> - D4 API-Spezifikation → [Kapitel 4](#4-api-spezifikation)

## Inhalt

1. [Schichtenübersicht](#1-schichtenübersicht)
2. [Klassendiagramme](#2-klassendiagramme)
3. [Datenmodell](#3-datenmodell)
4. [API-Spezifikation](#4-api-spezifikation)

---

> **Diagramme bearbeiten:** Die Bilder in [`L3-diagramme`](L3-diagramme) enthalten das bearbeitbare Diagramm. Die Datei `.drawio.png` in draw.io öffnen, ändern und speichern. Das Bild ist danach nachgeführt.

## 1. Schichtenübersicht

Die Anwendung hat drei Schichten: Frontend, Business-Logik und Datenablage. Die REST-API verbindet Frontend und Business-Logik.  
Die Pfeile zeigen, wer wen kennt.

![Schichten und ihre Abhängigkeiten](L3-diagramme/schichten.drawio.png)

| Schicht | Ordner | Aufgabe | Kennt nicht |
|---|---|---|---|
| Frontend | `frontend/src` | Anzeigen, Eingaben entgegennehmen, API aufrufen | Fachregeln, Zeitzone, Datenbank |
| API | `backend/src/api` | Form der Anfrage prüfen, Service aufrufen, Fehler in HTTP-Status übersetzen | Prisma |
| Services | `backend/src/services` | Einen Anwendungsfall steuern, laden und speichern | Express, Prisma |
| Domäne | `backend/src/domain` | Fachregeln, Berechnungen, Zustände | alle anderen Schichten |
| Repositories | `backend/src/repositories` | Laden und speichern, einziger Ort mit Prisma (NFR-12) | Express, Services |

**Zusammensetzen der Objekte:** `app.js` erzeugt Services und Router und übergibt ihnen ihre Abhängigkeiten.  
`server.js` wählt die Datenablage: `PrismaRepositories` im Betrieb. Tests verwenden `InMemoryRepositories`.  
Die Repositories einer Datenablage erzeugt die jeweilige Unterklasse von `Repositories`.

**Zeit:** Domäne und Services lesen die aktuelle Zeit nur über die injizierte `Clock`. Tests verwenden eine feste Zeit.

### 1.1 Entwurfsmuster

Die Gründe für Schichten und Muster stehen in [ADR-06](L4-designentscheide.md#adr-06-schichtenarchitektur-und-entwurfsmuster).

| Muster | Wo | Gelöstes Problem |
|---|---|---|
| Repository | `UserRepository`, `CustomerRepository`, `ProjectRepository`, `TimeEntryRepository` | Services arbeiten ohne Kenntnis der Datenbank |
| Data Mapper | `UserMapper`, `CustomerMapper`, `ProjectMapper`, `TimeEntryMapper` | Domänenklassen bleiben frei von Tabellen und Prisma |
| Command | `CorrectionAction` mit vier Unterklassen | Korrekturen zuerst zeigen, erst nach der Bestätigung ausführen (FR-32) |
| Abstrakte Fabrik | `Repositories` mit zwei Unterklassen | Die ganze Datenablage an einer Stelle austauschen |
| Dependency Injection | `app.js` | Abhängigkeiten in Tests ersetzen |

### 1.2 Ablauf: Zeit mit Überschneidung speichern

Der Ablauf zeigt das Zusammenspiel der Schichten (US-20, US-21).

![Ablauf beim Speichern einer Zeit mit Überschneidung](L3-diagramme/ablauf-ueberschneidung.drawio.png)

---

## 2. Klassendiagramme

Lesehilfe:

- `-` ist ein privates Feld (`#feld`), `+` ist öffentlich. Statische Methoden erscheinen unterstrichen, abstrakte kursiv.
- Zu den privaten Feldern der Entitäten und Wertobjekte gibt es lesende Getter. Die Diagramme zeigen sie nur, wenn sie etwas berechnen oder anders heissen.
- Ausgefüllte Raute = Komposition, leere Raute = Aggregation, Dreieck = Vererbung, Pfeil = Assoziation, gestrichelt = Abhängigkeit.
- Private Hilfsmethoden sind weggelassen.
- Beziehungen zwischen Entitäten laufen über IDs, zum Beispiel `customerId`. Der Pfeil zeigt zur Klasse, deren ID gespeichert ist.

### 2.1 Übersicht der Domäne

Alle Klassen dieses Diagramms liegen in der Domänenschicht. Die Gruppen entsprechen den Ordnern in `backend/src/domain`.  
Die Fehlerklassen stehen in [Kapitel 2.6](#26-fehler).

![Alle Klassen der Domäne mit Beziehungen](L3-diagramme/domaene-uebersicht.drawio.png)

### 2.2 Benutzer und Zeitquelle

![Klassen für Benutzer und Zeitquelle](L3-diagramme/benutzer.drawio.png)

`User` kennt nur den Hash des Passworts (NFR-04). Das Prüfen übernimmt `PasswordHasher` in der Service-Schicht.

### 2.3 Kunden und Projekte

![Klassen für Kunden und Projekte](L3-diagramme/kunden-projekte.drawio.png)

- `type`, `name`, `description`, `targetHours` und `isOverBudget` sind Getter. `details` in `Project` hält Name, Beschreibung und Zielstunden gemeinsam.
- `ProjectStatus` ist im Code das eingefrorene Objekt `PROJECT_STATUS`.
- `createCustomer()` wählt die Kundenklasse über eine Map. Eine neue Kundenart braucht eine neue Klasse und einen Eintrag.
- `withDetails()` erzeugt ein neues Objekt derselben Klasse. Darum kann sich die Art eines Kunden nicht ändern (AK-07.3).

### 2.4 Zeiten und Auswertungen

![Klassen für Zeiten und Auswertungen](L3-diagramme/zeiten.drawio.png)

- `start` und `end` in `TimeRange` sowie `monday` und `sunday` in `CalendarWeek` sind Getter.
- `ReportPeriod` ist der Zeitraum einer Projektauswertung, mit Von- und Bis-Datum (US-25). Beide Tage zählen ganz (A-25).
- `ProjectReport` zählt nur die Einträge eines Projekts. Den Budgetverbrauch berechnet `ProjectBudget` (AK-25.2).
- `TimeRange` schneidet Beginn und Ende auf die ganze Minute ab (FR-18) und prüft die Höchstdauer (FR-23).
- `DayList`, `WeekReport` und `ProjectReport` teilen Einträge über Mitternacht mit `minutesWithin()` auf (FR-24).
- `assertStartsAfterAll()` verhindert, dass eine gestartete Zeit in einen im Voraus erfassten Eintrag läuft (A-24).
- `assertStillRunning()` verhindert, dass ein altes Formular eine gestoppte Zeit wieder öffnet (A-26).
- Die Zeitzone Europe/Zurich steckt in den Hilfsfunktionen `timeEntryCalendar.js` und `localDateTime.js` (FR-26, ADR-05).

### 2.5 Überschneidungen

![Klassen für Überschneidungen](L3-diagramme/ueberschneidungen.drawio.png)

| Klasse | Fall in L2, Kapitel 5.4 | Wirkung auf den anderen Eintrag |
|---|---|---|
| `TrimEndCorrection` | A | Ende wird gekürzt |
| `DeleteCorrection` | B | Eintrag wird gelöscht |
| `MoveStartCorrection` | C | Beginn wird verschoben |
| `SplitCorrection` | D | Eintrag wird in zwei Einträge aufgeteilt |

- `kind` ist ein Getter.
- `createCorrection()` fragt jede Klasse mit `matches()`, ob sie zum Fall passt.
- `Span` hat anders als `TimeRange` immer ein Ende. Ein offener Eintrag läuft darin bis jetzt und mindestens eine Minute (FR-29).
- `fingerprint()` erkennt, ob der bestätigte Vorschlag noch dem aktuellen Stand entspricht.

### 2.6 Fehler

![Fehlerklassen](L3-diagramme/fehler.drawio.png)

`details` und `field` sind Getter. Den HTTP-Status je Klasse zeigt [Kapitel 4.2](#42-fehler).

### 2.7 Services

Services erhalten alle Abhängigkeiten über den Konstruktor. Sie liegen in `backend/src/services`.

| Service | Öffentliche Methoden | Repositories | Weitere Abhängigkeiten |
|---|---|---|---|
| `RegistrationService` | `register` | User | `PasswordPolicy`, `PasswordHasher` |
| `LoginService` | `login` | User | `PasswordHasher`, `LoginThrottle` |
| `CustomerService` | `list`, `create`, `update`, `delete` | Customer | `ProjectCounts` |
| `ProjectService` | `list`, `create`, `update`, `close` | Project, Customer | – |
| `ProjectOverviewService` | `list` | Project, TimeEntry | `Clock` |
| `TimeEntryService` | `create`, `update`, `delete` | TimeEntry, Project | `TimeEntryCorrectionService` |
| `TimeEntryCorrectionService` | `save` | TimeEntry | `Clock` |
| `StopwatchService` | `running`, `start`, `stop` | TimeEntry, Project | `Clock` |
| `DayListService` | `dayList` | TimeEntry, Project, Customer | `Clock` |
| `WeekReportService` | `weekReport` | TimeEntry, Project, Customer | `Clock` |
| `ProjectReportService` | `projectReport` | TimeEntry, Project, Customer | `Clock` |
| `OpenEntryReminderService` | `forgottenOpenEntry` | TimeEntry | `Clock` |
| `TokenService` | `issue`, `verify` | – | `Clock` |

`PasswordHasher` ist abstrakt mit `hash()` und `verify()`. `BcryptPasswordHasher` setzt sie mit bcrypt um (NFR-04).

### 2.8 Repositories

![Repository-Klassen](L3-diagramme/repositories.drawio.png)

- Jedes Repository hat eine abstrakte Klasse mit dem Vertrag. Die InMemory- und die Prisma-Variante erben davon und setzen alle Methoden um.
- `ProjectRepository` erweitert `ProjectCounts`. `CustomerService` braucht nur die Projektzahlen und kennt darum nur `ProjectCounts` (Interface Segregation).
- Ein `Object` als Rückgabe von `add()` enthält `entry` und `previousEntry`. Bei `stopOpen()` enthält es `action` und `entry`.
- `close()` im `ProjectRepository` liefert `null`, wenn eine offene Zeit den Abschluss verhindert (FR-15).
- Jeder Mapper hat die Methoden `toDomain()` und `toPersistence()`.
- Jede Abfrage enthält die ID des Benutzers. Fremde Daten verhalten sich wie nicht vorhanden (FR-01, NFR-06).
- Vertragstests prüfen beide Umsetzungen mit denselben Tests.

---

## 3. Datenmodell

Die Datenbank ist SQLite. Das Schema steht in [`backend/prisma/schema.prisma`](../backend/prisma/schema.prisma).

![Tabellen der Datenbank](L3-diagramme/datenmodell.drawio.png)

Die Wertebereiche prüft die Domäne, nicht die Datenbank. Alle IDs vergibt die Datenbank fortlaufend.

### 3.1 User

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `id` | Int | ja | Primärschlüssel |
| `username` | String | ja | Eindeutig, in Kleinbuchstaben, 3 bis 30 Zeichen (FR-02, FR-03) |
| `passwordHash` | String | ja | bcrypt-Hash, nie das Passwort (NFR-04) |

### 3.2 Customer

Beide Kundenarten liegen in einer Tabelle. Die Felder der anderen Art bleiben leer.

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `id` | Int | ja | Primärschlüssel |
| `userId` | Int | ja | Benutzer, dem der Kunde gehört (FR-01) |
| `type` | String | ja | `company` oder `private`, bestimmt die Klasse |
| `companyName` | String | nur Firma | Firmenname |
| `contactPerson` | String | nein | Kontaktperson, nur Firma |
| `uidNumber` | String | nein | UID-Nummer, nur Firma |
| `firstName`, `lastName` | String | nur Privatperson | Vorname und Nachname |
| `street`, `zip`, `city`, `country` | String | ja | Adresse. In der Schweiz hat die PLZ 4 Ziffern. |
| `demoKey` | String | nein | Kennzeichnet Demo-Daten |

Jedes Textfeld hat höchstens 100 Zeichen (A-15).

### 3.3 Project

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `id` | Int | ja | Primärschlüssel |
| `userId` | Int | ja | Benutzer, dem das Projekt gehört |
| `customerId` | Int | ja | Kunde, nach dem Anlegen fest (FR-11) |
| `name` | String | ja | 1 bis 80 Zeichen (FR-13) |
| `description` | String | ja, Standard leer | Auftragsbeschreibung, höchstens 2000 Zeichen (FR-13) |
| `targetHours` | Int | ja | Ganze Zahl von 1 bis 9999 (FR-12) |
| `status` | String | ja, Standard `ACTIVE` | `ACTIVE` oder `CLOSED` (FR-14) |
| `demoKey` | String | nein | Kennzeichnet Demo-Daten |

### 3.4 TimeEntry

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `id` | Int | ja | Primärschlüssel |
| `userId` | Int | ja | Benutzer, dem der Eintrag gehört |
| `projectId` | Int | ja | Projekt des Eintrags |
| `description` | String | ja | 1 bis 200 Zeichen (FR-25) |
| `start` | DateTime | ja | Beginn, auf die Minute abgeschnitten (FR-18) |
| `end` | DateTime | nein | Ende. Leer heisst, die Zeit läuft noch. |
| `demoKey` | String | nein | Kennzeichnet Demo-Daten |

### 3.5 Beziehungen und Regeln in der Datenbank

| Beziehung | Fremdschlüssel | Beim Löschen |
|---|---|---|
| Customer → User | `userId` | Kunden werden mitgelöscht |
| Project → User | `userId` | Projekte werden mitgelöscht |
| Project → Customer | `customerId`, `userId` | Löschen des Kunden wird verhindert (FR-10) |
| TimeEntry → Project | `projectId`, `userId` | Zeiteinträge werden mitgelöscht |

Die zusammengesetzten Fremdschlüssel enthalten `userId`. So kann ein Projekt nie zum Kunden eines anderen Benutzers gehören und ein Zeiteintrag nie zu einem fremden Projekt (NFR-06).

---

## 4. API-Spezifikation

### 4.1 Allgemeines

- Alle Adressen beginnen mit `/api`. Inhalte sind JSON.
- **Anmeldung:** Das Cookie `session` enthält ein JWT und ist 8 Stunden gültig. Es ist `HttpOnly` und `SameSite=Strict` (NFR-05).
- Geschützte Endpunkte sind mit "ja" in der Spalte "Login" markiert. Ohne gültiges Cookie antworten sie mit 401.
- **Datum und Uhrzeit** sind lokale Werte in Europe/Zurich, zum Beispiel `"2026-11-23"` und `"08:00"` (ADR-05).
- Dauern sind Minuten als ganze Zahl.
- Beispiele zum Ausprobieren liegen als Bruno-Sammlung in [`bruno`](../bruno/README.md).

### 4.2 Fehler

Jeder Fehler hat dasselbe Format (ADR-04):

```json
{ "error": { "message": "Der Name fehlt.", "field": "name" } }
```

`field` nennt das Eingabefeld und fehlt, wenn keines betroffen ist.  
`details` kommt nur bei einem Korrekturvorschlag dazu ([Kapitel 4.7](#47-zeiten)).

| Status | Fehlerklasse | Bedeutung |
|---|---|---|
| 400 | `ValidationError` | Ungültige Eingabe oder ungültiges JSON |
| 401 | `AuthenticationError` | Nicht angemeldet oder Anmeldung fehlgeschlagen |
| 404 | `NotFoundError` | Eintrag fehlt oder gehört einem anderen Benutzer. Gilt auch für unbekannte Adressen. |
| 409 | `BusinessRuleError` | Verletzung einer Fachregel |
| 500 | alle anderen | Unerwarteter Fehler, ohne technische Details (NFR-03) |

Status 500 ist bei jedem Endpunkt möglich und steht darum nicht in den folgenden Tabellen. Dasselbe gilt für 400 bei ungültigem JSON.

### 4.3 System

| Methode | Pfad | Login | Eingabe | Ausgabe | Status |
|---|---|---|---|---|---|
| GET | `/api` | nein | – | `name`, `version`, `endpoints` | 200 |
| GET | `/api/health` | nein | – | `status`, `time`, `database` | 200, 503 ohne Datenbank |

`GET /` leitet mit 302 auf `/api` weiter.

### 4.4 Benutzerkonto

| Methode | Pfad | Login | Eingabe | Ausgabe | Status |
|---|---|---|---|---|---|
| POST | `/api/auth/register` | nein | `username`, `password` | `id`, `username` und Cookie | 201, 400, 409 Name vergeben |
| POST | `/api/auth/login` | nein | `username`, `password` | `id`, `username` und Cookie | 200, 401 falsch oder gesperrt |
| POST | `/api/auth/logout` | nein | – | leer, Cookie gelöscht | 204 |
| GET | `/api/auth/me` | ja | – | `id` | 200, 401 |

### 4.5 Kunden

| Methode | Pfad | Login | Eingabe | Ausgabe | Status |
|---|---|---|---|---|---|
| GET | `/api/customers` | ja | – | Liste von Kunden mit `projectCount` | 200, 401 |
| POST | `/api/customers` | ja | Kundendaten mit `type` | Kunde | 201, 400, 401 |
| PUT | `/api/customers/:id` | ja | alle Kundendaten, `type` freiwillig | Kunde | 200, 400, 401, 404, 409 Art geändert |
| DELETE | `/api/customers/:id` | ja | – | leer | 204, 401, 404, 409 Kunde hat Projekte |

**Kundendaten einer Firma:** `type` = `"company"`, `companyName`, `contactPerson`, `uidNumber`, `street`, `zip`, `city`, `country`.  
**Kundendaten einer Privatperson:** `type` = `"private"`, `firstName`, `lastName`, `street`, `zip`, `city`, `country`.  
**Kunde in der Ausgabe:** dieselben Felder, dazu `id` und `displayName`.

```json
{
  "id": 1, "type": "company", "companyName": "Muster AG", "contactPerson": null, "uidNumber": null,
  "street": "Bahnhofstrasse 1", "zip": "6003", "city": "Luzern", "country": "Schweiz",
  "displayName": "Muster AG"
}
```

### 4.6 Projekte

| Methode | Pfad | Login | Eingabe | Ausgabe | Status |
|---|---|---|---|---|---|
| GET | `/api/projects` | ja | `?active=true` nur aktive, freiwillig | Liste von Projekten mit Budget | 200, 401 |
| POST | `/api/projects` | ja | `customerId`, `name`, `description`, `targetHours` | Projekt | 201, 400, 401, 404 Kunde fehlt |
| PUT | `/api/projects/:id` | ja | `name`, `description`, `targetHours`, `customerId` freiwillig | Projekt | 200, 400, 401, 404, 409 abgeschlossen oder Kunde geändert |
| POST | `/api/projects/:id/close` | ja | – | Projekt | 200, 400, 401, 404, 409 Zeit läuft |

**Projekt:** `id`, `customerId`, `name`, `description`, `targetHours`, `status`.  
**Budget in der Liste:** `actualMinutes`, `budgetPercent`, `isOverBudget` (FR-17).  
Eine ungültige Projekt-ID ergibt 400. Bei Kunden und Zeiten ergibt sie 404.

### 4.7 Zeiten

| Methode | Pfad | Login | Eingabe | Ausgabe | Status |
|---|---|---|---|---|---|
| GET | `/api/time-entries/day` | ja | `?date=JJJJ-MM-TT`, ohne Angabe heute | Tagesliste | 200, 400, 401 |
| GET | `/api/time-entries/open-reminder` | ja | – | `reminder` mit `id`, `date`, `startTime` oder `null` | 200, 401 |
| GET | `/api/time-entries/running` | ja | – | `running` oder `null` | 200, 401 |
| POST | `/api/time-entries/start` | ja | `projectId`, `description` | `running`, `message`, `stoppedEntry` | 201, 400, 401, 404, 409 |
| POST | `/api/time-entries/stop` | ja | – | `message`, `stoppedEntry` | 200, 400, 401, 409 keine Zeit läuft |
| POST | `/api/time-entries` | ja | Zeitdaten | `entry`, `corrections` | 201, 400, 401, 404, 409 |
| PUT | `/api/time-entries/:id` | ja | Zeitdaten, `expectsRunning` freiwillig | `entry`, `corrections` | 200, 400, 401, 404, 409 |
| DELETE | `/api/time-entries/:id` | ja | – | leer | 204, 401, 404, 409 Projekt abgeschlossen |

**Zeitdaten:** `projectId`, `description`, `startDate`, `startTime`, `endDate`, `endTime` und freiwillig `confirmedFingerprint`. Fehlen `endDate` und `endTime`, läuft die Zeit weiter (A-21).  
**`entry`:** `id`, `projectId`, `description`, `startDate`, `startTime`, `endDate`, `endTime`.  
**`corrections`:** Texte der ausgeführten Korrekturen.  
**`running`:** `id`, `projectId`, `projectName`, `description`, `startDate`, `startTime`.  
**`stoppedEntry`:** `id`, `endDate`, `endTime` der gestoppten Zeit. `null`, wenn keine Zeit lief oder die Zeit unter einer Minute verworfen wurde (FR-19).  
**`expectsRunning`:** `true`, wenn das Formular die Zeit für laufend hält. Ohne Angabe gilt `false`. Andere Werte als `true` und `false` ergeben 400.  
**Tagesliste:** `date`, `previousDate`, `nextDate`, `totalMinutes` und `entries`. Jeder Eintrag hat die Felder von `entry` und dazu `isRunning`, `dayMinutes`, `durationMinutes`, `customerName`, `projectName`, `projectClosed`.

**409 beim Starten:** Das Projekt ist abgeschlossen (FR-16), eine Zeit läuft seit einem früheren Tag (FR-21) oder ein anderer Eintrag endet erst später (A-24).  
**400 beim Stoppen:** Die Zeit läuft seit mehr als 24 Stunden (FR-23).

**409 beim Speichern** hat zwei Bedeutungen:

- **Mit `details`:** Die Zeit überschneidet sich mit anderen Einträgen. Nichts ist gespeichert (FR-32). Zum Bestätigen geht dieselbe Anfrage nochmals ein, mit `fingerprint` als `confirmedFingerprint`. Hat sich der Stand inzwischen geändert, kommt ein neuer Vorschlag.
- **Ohne `details`:** Eine Fachregel verbietet das Speichern, zum Beispiel FR-16, FR-22 oder FR-34. Dazu gehört A-26: Mit `expectsRunning: true` und ohne Ende öffnet PUT eine inzwischen gestoppte Zeit nicht wieder. Die Meldung nennt das Ende.

```json
{
  "error": {
    "message": "Die Zeit überschneidet sich mit anderen Einträgen. Bitte die Korrekturen bestätigen.",
    "details": {
      "corrections": [
        { "kind": "trimEnd", "entryId": 7, "description": "08:00–10:00 wird auf 08:00–09:00 gekürzt" }
      ],
      "fingerprint": "..."
    }
  }
}
```

`kind` ist `trimEnd`, `delete`, `moveStart` oder `split`.

### 4.8 Auswertungen

| Methode | Pfad | Login | Eingabe | Ausgabe | Status |
|---|---|---|---|---|---|
| GET | `/api/reports/week` | ja | `?date=JJJJ-MM-TT`, beliebiger Tag der Woche, ohne Angabe die aktuelle Woche | Wochenauswertung | 200, 400, 401 |
| GET | `/api/reports/project` | ja | `?projectId=1&from=JJJJ-MM-TT&to=JJJJ-MM-TT`, alle Pflicht | Projektauswertung | 200, 400, 401, 404 Projekt fehlt |

**Wochenauswertung:** `startDate`, `endDate`, `previousDate`, `nextDate`, `totalMinutes`, `days` und `projects`.  
**`days`:** sieben Tage mit `date` und `totalMinutes`.  
**`projects`:** `projectId`, `projectName`, `customerName`, `totalMinutes`.

**Projektauswertung:** `project`, `startDate`, `endDate`, `totalMinutes` und `entries`. `totalMinutes` gilt nur für den Zeitraum (AK-25.1).  
**`project`:** `id`, `name`, `description`, `customerName`, `targetHours`, `actualMinutes`, `budgetPercent`, `isOverBudget`. Die Werte gelten für das ganze Projekt (AK-25.2).  
**`entries`:** `id`, `startDate`, `startTime`, `endDate`, `endTime`, `isRunning`, `periodMinutes`, `durationMinutes`, `description`. `periodMinutes` ist der Anteil am Zeitraum (AK-25.4), `durationMinutes` die ganze Dauer.

**400 bei der Projektauswertung:** Ein Wert fehlt oder ist ungültig, oder das Bis-Datum liegt vor dem Von-Datum (AK-25.3). `field` nennt `projectId`, `from` oder `to`.
