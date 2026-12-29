# oop-project1-timetracking

TEKO OOP Projektarbeit 1 (JS)

## Voraussetzungen

- Node.js 24 und npm

## Installation und Start

```bash
npm install
```

Vor dem ersten Start braucht das Backend eine eigene Datei `backend/.env` (NFR-05).  
Ohne Geheimnis für die Anmeldung bricht der Start mit der Meldung "JWT_SECRET fehlt" ab.  
So richtest du sie einmalig ein:

1. `backend/.env.example` nach `backend/.env` kopieren.
2. Ein Geheimnis erzeugen: `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`
3. Den Wert in `backend/.env` hinter `JWT_SECRET=` einfügen.

Jede Person erzeugt ihr eigenes Geheimnis. Die Datei `.env` kommt nie in Git.

Danach die Datenbank einrichten und das Backend starten:

```bash
npm run db:setup
npm start
```

`npm install` erzeugt auch den Prisma-Client.  
`npm run db:setup` legt die SQLite-Datenbank `backend/prisma/dev.db` an und schreibt die Demo-Daten.  
Der Befehl lässt sich jederzeit wiederholen, zum Beispiel nach einem `git pull` mit neuen Migrationen.  
Danach gibt es den Demo-Benutzer `demo` mit dem Passwort aus `DEMO_USER_PASSWORD` in `backend/.env`.  
Mit ihm kann man sich direkt anmelden. Eigene Konten legt man über die Registrierung an.  
Der Demo-Benutzer hat zwei Kunden mit je einem Projekt und Zeiten am 23.11.2026 und 01.12.2026.  
Unter "Zeiten" zum 23.11.2026 zurückblättern, um die Tagesliste mit einem Eintrag über Mitternacht zu sehen.  
Unter "Wochenauswertung" zeigt die Woche vom 23.11.2026 dieselben Zeiten pro Tag und pro Projekt.  
Unter "Projektauswertung" zählt das Projekt "Hosting" vom 01.11.2026 bis 23.11.2026 den Eintrag über Mitternacht nur bis 24:00. Die Summe ist 4:15.

Das Backend läuft danach auf <http://localhost:3000>.  
Diese Adresse leitet auf die Infoseite <http://localhost:3000/api> weiter.  
Sie nennt Name, Version und die verfügbaren Adressen der API.  
Ob Backend und Datenbank laufen, zeigt <http://localhost:3000/api/health>.  
Ist die Datenbank nicht erreichbar, antwortet dieser Endpunkt mit HTTP 503.

Für die Entwicklung startet `npm run dev` das Backend neu, sobald sich eine Datei ändert.

Die Einstellungen stehen in `backend/.env`:

| Variable | Standardwert | Bedeutung |
|---|---|---|
| `PORT` | `3000` | Port des Backends |
| `JWT_SECRET` | keiner, Pflicht | Geheimnis für die Sitzungs-Tokens (NFR-05) |
| `DATABASE_URL` | `file:./prisma/dev.db` | SQLite-Datei, ein relativer Pfad gilt ab dem Ordner `backend` |
| `DEMO_USER_PASSWORD` | keiner | Passwort des Demo-Benutzers, nur für den Seed |

Die Datenbankdatei und `backend/.env` kommen nie ins Repository.  
Wie die Datenablage aufgebaut ist und wie ein Feature sie erweitert, steht im [README der Repository-Schicht](backend/src/repositories/README.md).

Benutzerkonten liegen in der Datenbank und bleiben auch nach einem Neustart des Backends erhalten.

## Tests

```bash
npm test
npm run coverage
```

`npm test` führt die Backend-Tests aus. Die Unit-Tests brauchen keine Datenbank.

Die Tests der Repositories legen selbst eine temporäre Datenbank an und löschen sie danach.  
`npm run coverage` zeigt zusätzlich die Abdeckung pro Ordner, also auch für `src/domain`.  
Liegt die Domänenschicht unter 70 % Zeilenabdeckung, schlägt der Befehl fehl (NFR-11).  
Den ausführlichen Bericht öffnet `backend/coverage/index.html` im Browser.

Das Frontend hat eigene Abhängigkeiten und Prüfungen:

```bash
npm ci --prefix frontend
npm test --prefix frontend
npm run lint --prefix frontend
npm run build --prefix frontend
```

## Projektübersicht mit Budget (US-13)

Die Seite "Projekte" zeigt Kunde, Projektname, Status, Ist-Zeit als `h:mm`, Zielstunden und Budgetverbrauch. Ein Klick auf den Projektnamen öffnet die vollständige Auftragsbeschreibung mit Zeilenumbrüchen. Das funktioniert auch bei abgeschlossenen Projekten (AK-13.5).

Prozentwerte über 100 sind hervorgehoben und mit "Budget überschritten" beschriftet. Die Zeiterfassung bleibt möglich (FR-17).

`GET /api/projects` ergänzt die bisherigen Projektfelder um:

| Feld | Bedeutung | Beispiel |
|---|---|---|
| `actualMinutes` | Summe aller Projektzeiten in ganzen Minuten | `1800` |
| `budgetPercent` | Verbrauch, auf ganze Prozent gerundet | `75` |
| `isOverBudget` | Der gerundete Prozentwert liegt über 100 | `false` |

30:00 Stunden bei 40 Zielstunden ergeben 75 %, 42:00 ergeben 105 %. 1:00 Stunde bei 3 Zielstunden ergibt 33 % (AK-13.2 bis AK-13.4). Ohne Zeiten sind beide Werte 0.

Laufende Zeiten zählen bis zur aktuellen Minute der Backend-Clock, auch nach mehreren Tagen (A-18). Über Mitternacht und Zeitumstellungen zählt jede Minute einmal.

`ProjectOverviewService` lädt nur Projekte und Zeiten des angemeldeten Benutzers (NFR-06). `ProjectBudget` berechnet die Werte in der Domäne mit `TimeRange.durationMinutes()`.

Das Frontend formatiert nur. `?active=true` filtert weiterhin auf aktive Projekte. Die Antworten beim Anlegen, Bearbeiten und Abschliessen bleiben unverändert. Es gibt keine neue Migration oder Abhängigkeit.

## Codequalität

```bash
npm run lint
```

ESLint prüft das ganze Repository und muss 0 Fehler melden (NFR-13).  
Vor jedem Commit müssen `npm test` und `npm run lint` fehlerfrei laufen.

## Automatische Prüfung

Bei jedem Pull Request auf `main` laufen Lint und Tests mit Abdeckung in GitHub Actions.  
Der Workflow steht in [`.github/workflows/ci.yml`](.github/workflows/ci.yml).  
Ein roter Lauf zeigt den Pull Request als fehlgeschlagen an.

## API von Hand prüfen mit Bruno

Der Ordner [`bruno`](bruno/README.md) enthält eine [Bruno](https://www.usebruno.com/)-Sammlung mit allen Endpunkten.  
Jeder Eintrag prüft Status und Antwort. So lässt sich das ganze Backend zusätzlich zu den Vitest-Tests prüfen.

1. Einmalig `bruno/.env.example` nach `bruno/.env` kopieren. Port und Passwort des Demo-Benutzers gleich setzen wie in `backend/.env`.
2. Backend starten: `npm run dev`.
3. In Bruno den Ordner `bruno` als Sammlung öffnen.
4. Rechts oben die Umgebung `local` wählen. Ohne sie schlägt jede Anfrage fehl.
5. Einen Eintrag senden oder die ganze Sammlung mit "Run" ausführen.

Alle Variablen wie `baseUrl` und `userId` stehen nur in der Umgebung `local` (`bruno/environments/local.bru`).  
Wie man sie benutzt und ändert, steht im [README der Sammlung](bruno/README.md#variablen).

## Visual Studio Code

Am einfachsten öffnet man `oop-project1-timetracking.code-workspace` über Datei → "Arbeitsbereich aus Datei öffnen".  
Wer nur den Ordner öffnet, erhält keine Empfehlungen und keine Konfigurationen.

### Erweiterungen installieren

VS Code schlägt die Erweiterungen nur vor, es installiert sie nicht.  
Ohne die Erweiterung Vitest fehlen die Testansicht und die Buttons zum Starten einzelner Tests.

```bash
code --install-extension dbaeumer.vscode-eslint
```

```bash
code --install-extension vitest.explorer
```

Danach VS Code neu laden: Ctrl+Shift+P, dann "Developer: Reload Window".

| Erweiterung | Nutzen |
|---|---|
| ESLint (`dbaeumer.vscode-eslint`) | Zeigt Lint-Fehler direkt im Code und korrigiert beim Speichern |
| Vitest (`vitest.explorer`) | Testansicht mit dem Reagenzglas-Symbol links, Buttons ▶ neben jedem `describe` und `it` |

Erscheinen die Tests nicht, hilft die Ausgabe unter Ansicht → Ausgabe → "Vitest".

### Starten und Debuggen

In der Ansicht "Ausführen und Debuggen" stehen diese Konfigurationen bereit:

| Konfiguration | Zweck |
|---|---|
| Backend und Frontend starten | Startet beide zusammen. Stopp beendet beide. |
| Backend starten (npm run dev) | Startet das Backend mit Neustart bei Änderungen |
| Frontend starten (npm run dev) | Startet den Vite-Server und öffnet das Frontend im Browser |
| Tests: alle (Vitest) | Führt alle Tests im Debugger aus |
| Tests: aktuelle Datei (Vitest) | Führt die offene Testdatei im Debugger aus |
| Tests: Abdeckung (Vitest) | Erzeugt den Abdeckungsbericht |

Haltepunkte greifen im Backend und in den Tests.  
Den Code des Frontends debuggt man in den Entwicklerwerkzeugen des Browsers.

## Aufbau

Das Repository ist ein npm-Workspace.  
Alle Befehle laufen im Hauptverzeichnis.

| Ordner | Inhalt |
|---|---|
| `backend/src/api` | REST-API mit Express: Routen und Middleware |
| `backend/src/services` | Anwendungsfälle, laden und speichern über Repositories |
| `backend/src/domain` | Domänenklassen mit den Fachregeln, ohne Express und Prisma |
| `backend/src/repositories` | Datenzugriff, der einzige Ort mit Prisma (NFR-12) |
| `backend/prisma` | Datenbankschema, Migrationen und Demo-Daten |
| `backend/src/app.js` | Composition Root: erzeugt und verbindet alle Objekte |
| `backend/src/server.js` | Wählt die Datenbank als Datenablage und startet den Server |
| `backend/data` | Sperrliste für Passwörter (FR-05) mit Quelle und Lizenz |

Die Regeln zur Architektur stehen in [`AGENTS.md`](AGENTS.md), Kapitel 3.

## Fehler der API

Fehler kommen immer im selben JSON-Format zurück:

```json
{ "error": { "message": "Der Name fehlt.", "field": "name" } }
```

`field` fehlt, wenn der Fehler kein Eingabefeld betrifft.

| Fehler | HTTP-Status |
|---|---|
| `ValidationError`: ungültige Eingabe oder ungültiges JSON | 400 |
| `AuthenticationError`: Anmeldung fehlgeschlagen oder nicht angemeldet | 401 |
| `NotFoundError`: Eintrag fehlt oder gehört einem anderen Benutzer (NFR-06) | 404 |
| Unbekannte Adresse | 404 |
| `BusinessRuleError`: Verletzung einer Fachregel | 409 |
| Unerwarteter Fehler, ohne technische Details (NFR-03) | 500 |

## Dokumentation

Die Projektdokumentation liegt im Ordner [`docs`](docs/README.md).

## Frontend

Die Anleitung zur Installation und zum Starten des Frontends steht in der [Frontend-README](frontend/README.md).

## Zeiteinträge

Die Datenbank speichert Zeiteinträge mit Benutzer- und Projektbezug. Repository-Abfragen begrenzen den Zugriff auf den jeweiligen Benutzer. Ein laufender Eintrag wird beim Start einer weiteren Zeit gestoppt oder verworfen.

Die Stoppuhr startet und stoppt eine Zeit per Klick (US-14, US-15). Sie steht nach der Anmeldung auf jeder Seite.

| Methode | Adresse | Wirkung |
|---|---|---|
| GET | `/api/time-entries/running` | Laufende Zeit oder `null` |
| POST | `/api/time-entries/start` | Zeit ab jetzt starten, mit `projectId` und `description` |
| POST | `/api/time-entries/stop` | Laufende Zeit stoppen, unter einer Minute verwerfen (FR-19) |

Endet ein anderer Eintrag erst in der Zukunft, lässt sich keine Zeit starten (A-24).

## Projekte

- Im Reiter "Projekte" lassen sich Projekte anlegen, bearbeiten und abschliessen.
- Projekt-Endpunkte sind nur mit gültigem Login-Cookie erreichbar.
- Die Projektauswahl lädt Kunden über `GET /api/customers` und verwendet deren `displayName`.
- Bearbeitungen erfolgen mit `PUT /api/projects/:id` und enthalten Name und Zielstunden; die Beschreibung bleibt optional.
- Fremde oder nicht vorhandene Kunden ergeben bei der Projektanlage dieselbe 404-Meldung.
- Ein laufender Zeiteintrag verhindert den Projektabschluss.

## KI-Vorgaben

Die Vorgaben für KI-Assistenten stehen in [`AGENTS.md`](AGENTS.md).  
Claude Code liest sie über `CLAUDE.md`, GitHub Copilot über `.github/copilot-instructions.md`.
