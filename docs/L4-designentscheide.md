# L4 – Designentscheide (ADR)

**Projekt:** Freelancer-Zeiterfassung, Gruppe 2

Hier halten wir die Architektur- und Designentscheide des Teams fest.  
Jeder Entscheid ist ein Architecture Decision Record (ADR) mit Kontext, Entscheid und verworfenen Alternativen.  
Die Liste wird laufend nachgeführt.  
Ein neuer Entscheid bekommt die nächste freie Nummer.  
Ersetzt ein Entscheid einen früheren, bekommt der frühere den Status "ersetzt durch ADR-xx".

## Übersicht

| ID | Titel | Status | Bereich |
|---|---|---|---|
| [ADR-01](#adr-01-shadcnui-mit-dem-preset-b2bvuggyg) | shadcn/ui mit dem Preset b2BVUGgyG | angenommen | Frontend |
| [ADR-02](#adr-02-swr-als-fetcher-im-frontend) | SWR als Fetcher im Frontend | angenommen | Frontend |
| [ADR-03](#adr-03-getrennte-ordner-für-frontend-backend-und-tests) | Getrennte Ordner für Frontend, Backend und Tests | angenommen | Projektstruktur |
| [ADR-04](#adr-04-einheitliche-struktur-der-fehlerantwort) | Einheitliche Struktur der Fehlerantwort | angenommen | API |
| [ADR-05](#adr-05-zeitzone-und-kalendertag-nur-im-backend) | Zeitzone und Kalendertag nur im Backend | angenommen | API, Frontend |
| [ADR-06](#adr-06-schichtenarchitektur-und-entwurfsmuster) | Schichtenarchitektur und Entwurfsmuster | vorgeschlagen | Architektur |

## Vorlage

Jeder ADR folgt diesem Aufbau:

- **Status:** vorgeschlagen, angenommen, verworfen oder ersetzt durch ADR-xx.
- **Kontext:** Welches Problem lösen wir? Welche Vorgaben gelten?
- **Entscheid:** Was haben wir festgelegt?
- **Verworfene Alternativen:** Was stand noch zur Wahl und warum nicht?
- **Folgen:** Was wird dadurch einfacher, was schwieriger?
- **Im Code:** Wo ist der Entscheid umgesetzt?

---

## ADR-01: shadcn/ui mit dem Preset b2BVUGgyG

**Status:** angenommen

### Kontext

Das Frontend braucht Formulare, Tabellen, Dialoge und Meldungen.  
Die Technikvorgabe des Teams ist React mit Tailwind CSS.  
Drei Personen bauen an verschiedenen Seiten.  
Ohne gemeinsame Vorlage sehen die Seiten unterschiedlich aus.  
Die Oberfläche muss in den gängigen Browsern laufen und Fehler beim richtigen Feld zeigen (NFR-03, NFR-09).

### Entscheid

Wir verwenden [shadcn/ui](https://ui.shadcn.com) mit dem Design aus dem Preset [b2BVUGgyG](https://ui.shadcn.com/create?preset=b2BVUGgyG).  
Das Preset legt in `components.json` fest:

| Einstellung | Wert |
|---|---|
| Stil | `base-nova` (Komponenten auf Basis von Base UI) |
| Grundfarbe | `stone`, als CSS-Variablen |
| Schrift | Inter Variable |
| Icons | lucide (`lucide-react`) |
| Menüs | Farbe `default`, Akzent `subtle` |

Komponenten holen wir mit `npx shadcn add <name>`.  
Sie landen als Quellcode in `src/components/ui` und gehören damit zu unserem Code.  
Eigene Farben und Abstände setzen wir nur über die CSS-Variablen in `src/index.css`, nicht pro Komponente.

### Verworfene Alternativen

| Alternative | Grund |
|---|---|
| Eigene Komponenten nur mit Tailwind | Viel Aufwand für Zugänglichkeit, Fokus und Tastaturbedienung. Das ist nicht der Kern des OOP-Moduls. |
| shadcn/ui mit dem Standard-Design | Jede Person hätte Farben und Schrift selbst gewählt. Das Preset legt das Aussehen einmal für alle fest. |

### Folgen

- Alle Seiten sehen einheitlich aus, ohne dass wir ein eigenes Design entwerfen.
- Der Komponentencode liegt im Repository. Wir können ihn lesen und anpassen.
- Updates von shadcn/ui kommen nicht automatisch. Eine Komponente muss bei Bedarf neu geholt werden.
- Die Komponenten in `src/components/ui` enthalten keine Fachregeln. Diese bleiben im Backend.

### Im Code

- `frontend/components.json`
- `frontend/src/index.css`
- `frontend/src/components/ui/`

---

## ADR-02: SWR als Fetcher im Frontend

**Status:** angenommen

### Kontext

Das Frontend liest Daten über die REST-API, zum Beispiel die Sitzung, Kunden und Zeiteinträge.  
Jede Seite braucht dafür Ladezustand, Fehlerzustand und das Neuladen nach einer Änderung.  
Ohne gemeinsames Werkzeug schreibt jede Seite dafür eigenen Code mit `useEffect` und `useState`.  
Eine abgelaufene Sitzung soll das Frontend von selbst bemerken (US-03, US-04).

### Entscheid

Wir verwenden [SWR](https://swr.vercel.app) von Vercel als Fetcher im Frontend.

- Lesende Abfragen laufen über `useSWR` mit dem API-Pfad als Schlüssel.
- Ändernde Anfragen laufen über `useSWRMutation` oder über die API-Funktionen mit anschliessendem `mutate`.
- Die eigentliche HTTP-Anfrage macht immer der eigene API-Client in `src/api/client.js`.  
  SWR steuert nur Zwischenspeicher, Neuladen und Zustände.
- Eigene Hooks in `src/hooks` kapseln SWR für einen Anwendungsfall, zum Beispiel `useSession`.

### Verworfene Alternativen

| Alternative | Grund |
|---|---|
| `fetch` mit `useEffect` und `useState` in jeder Seite | Viel wiederholter Code. Lade- und Fehlerzustände würden in jeder Seite anders gelöst. |

### Folgen

- Seiten erhalten `data`, `error` und `isLoading` in einheitlicher Form.
- SWR fragt erneut, wenn das Fenster wieder in den Vordergrund kommt. Eine abgelaufene Sitzung führt so zur Anmeldeseite.
- Nach einer Änderung muss der passende Schlüssel mit `mutate` neu geladen werden. Sonst zeigt die Seite alte Daten.
- Fehler kommen als `ApiError` aus dem eigenen Client (siehe [ADR-04](#adr-04-einheitliche-struktur-der-fehlerantwort)).

### Im Code

- `frontend/src/hooks/useSession.js`
- `frontend/src/hooks/useApiStatus.js`
- `frontend/src/api/client.js`

---

## ADR-03: Getrennte Ordner für Frontend, Backend und Tests

**Status:** angenommen

### Kontext

Die Architekturvorgabe verlangt drei Schichten mit Abhängigkeiten nach innen.  
Frontend und Backend haben eigene Abhängigkeiten, eigene Konfigurationen und laufen getrennt.  
Tests können neben dem Code liegen (`User.test.js` neben `User.js`) oder in einem eigenen Ordner.  
Liegen sie neben dem Code, mischen sich Produktiv- und Testdateien in jedem Ordner.

### Entscheid

- Frontend und Backend liegen in eigenen Ordnern `frontend/` und `backend/`.  
  Jeder Ordner hat eine eigene `package.json`.
- Der Quellcode liegt in `src/`, die Tests liegen in `test/`.
- Der Ordner `test/` spiegelt den Aufbau von `src/`.  
  Der Test zu `src/domain/user/User.js` liegt in `test/domain/user/User.test.js`.
- Hilfen nur für Tests, zum Beispiel `FixedClock`, liegen in `backend/test/support/`.
- Vitest sucht Tests nur unter `test/**/*.test.js`.

```
backend/
  src/        api, services, domain, repositories
  test/       api, services, domain, repositories, support
frontend/
  src/        api, components, hooks, lib, pages
  test/       api, components, lib, pages
```

### Verworfene Alternativen

| Alternative | Grund |
|---|---|
| Tests direkt neben dem Code | Jeder Ordner enthält doppelt so viele Dateien. Testcode landet leichter im Build und in der Abdeckungsmessung. |

### Folgen

- Die Schichten sind im Dateisystem sichtbar. Ein Import von `frontend` nach `backend` fällt sofort auf.
- Die Abdeckung misst nur `src/`. Die Schwelle von 70 % gilt für `src/domain` (NFR-11).
- Wird eine Datei in `src/` verschoben, muss der Test in `test/` mitwandern.
- Tests importieren den Code über relative Pfade wie `../../../src/domain/user/User.js`.

### Im Code

- `backend/vitest.config.js`
- `backend/test/`
- `frontend/test/`

---

## ADR-04: Einheitliche Struktur der Fehlerantwort

**Status:** angenommen

### Kontext

Die API meldet ungültige Eingaben, verletzte Fachregeln und unerwartete Fehler.  
Das Frontend muss jede Meldung verständlich und auf Deutsch anzeigen (NFR-03).  
Betrifft ein Fehler ein Eingabefeld, soll die Meldung bei diesem Feld stehen.  
Technische Details wie Stacktraces dürfen nicht nach aussen gelangen.  
Die Domäne darf HTTP nicht kennen.

### Entscheid

Jede Fehlerantwort der API hat dieselbe Form:

```json
{
  "error": {
    "message": "Benutzername bereits vergeben",
    "field": "username"
  }
}
```

- `message` ist immer vorhanden. Sie ist auf Deutsch und richtet sich an den Benutzer.
- `field` nennt das betroffene Eingabefeld. Es fehlt, wenn der Fehler kein Feld betrifft.
- `details` enthält Zusatzangaben und fehlt meistens. Bei einer Überschneidung (US-20) sind es die Korrekturen und der Fingerabdruck zum Bestätigen.

Die Domäne wirft Fehlerklassen, die alle von `DomainError` erben.  
Die API übersetzt sie in einem zentralen Error-Handler in den HTTP-Status:

| Fehlerklasse | HTTP-Status | Bedeutung |
|---|---|---|
| `ValidationError` | 400 | Eingabe ungültig, zum Beispiel zu kurz oder falsches Format |
| `AuthenticationError` | 401 | Nicht angemeldet oder Anmeldung fehlgeschlagen |
| `BusinessRuleError` | 409 | Fachregel aus L2, Kapitel 5 verletzt |
| keine Route | 404 | Adresse gibt es nicht |
| jeder andere Fehler | 500 | Neutrale Meldung, der Fehler wird nur im Server-Log festgehalten |

Die Zuordnung steht in einer Tabelle (`Map`) und nicht in einer `if`-Kette.  
Ein neuer Fehlertyp braucht nur einen neuen Eintrag (Open/Closed).  
Unterklassen wie `UsernameAlreadyTakenError` erben den Status ihrer Oberklasse.

Im Frontend liest der API-Client `message` und `field` und wirft einen `ApiError` mit Status und Feld.  
`formErrorsFrom` zeigt die Meldung beim Feld oder als allgemeine Meldung über dem Formular.

### Verworfene Alternativen

| Alternative | Grund |
|---|---|
| Flache Antwort `{ "message": "..." }` | Kein Platz für das Feld und spätere Ergänzungen, ohne das Format zu brechen. |

### Folgen

- Frontend und Bruno-Tests prüfen immer dieselbe Form.
- Neue Fehlertypen brauchen keine Änderung am Frontend, solange sie `message` und `field` liefern.
- Die Meldungen der Domäne gehen unverändert an den Benutzer. Sie müssen darum verständlich und frei von technischen Details sein.
- Bei mehreren ungültigen Feldern sieht der Benutzer zuerst nur den ersten Fehler. Die Eingabehilfe im Frontend prüft darum schon vor dem Senden.

### Im Code

- `backend/src/domain/errors/`
- `backend/src/api/middleware/errorHandler.js`
- `backend/src/api/middleware/notFoundHandler.js`
- `frontend/src/api/ApiError.js`
- `frontend/src/api/client.js`
- `frontend/src/lib/formErrors.js`

---

## ADR-05: Zeitzone und Kalendertag nur im Backend

**Status:** angenommen

### Kontext

Massgebend ist die Zeitzone Europe/Zurich mit Sommer- und Winterzeit (FR-26).  
Sie bestimmt, in welchen Tageslisten ein Eintrag steht (FR-24), wann ein Tag anfängt und endet und welche Uhrzeit angezeigt wird.  
Ein Tag dauert nicht immer 24 Stunden. Bei der Umstellung auf Sommerzeit sind es 23, bei der Umstellung auf Winterzeit 25.  
Der Browser kann in einer anderen Zeitzone laufen als die Schweiz.  
Das Frontend darf keine Fachregeln aus Kapitel 5 enthalten (NFR-12).  
Die Tagesliste (US-23) und der Hinweis auf eine offene Zeit (US-19) brauchen diese Regeln als Erste.

### Entscheid

Nur das Backend rechnet mit der Zeitzone und mit Kalendertagen.

- Die API liefert Datum und Uhrzeit als lokale Werte in Europe/Zurich: das Datum als `"2026-11-23"`, die Uhrzeit als `"08:00"`.
- Dauern und Summen kommen als ganze Minuten.
- Zum Blättern liefert die API den Vortag und den nächsten Tag mit (`previousDate`, `nextDate`). Ohne Datum gilt heute nach der `Clock` des Backends.
- Das Frontend formatiert nur: `2026-11-23` als `23.11.2026` und Minuten als `h:mm` (NFR-08). Es rechnet weder mit Zeitzonen noch mit Daten.
- Im Backend kennt das Wertobjekt `CalendarDay` Beginn und Ende eines Tages in Ortszeit. Gerechnet wird mit `Intl.DateTimeFormat` und der Zeitzone Europe/Zurich, ohne zusätzliche Bibliothek.

### Verworfene Alternativen

| Alternative | Grund |
|---|---|
| API liefert ISO-Zeitpunkte, das Frontend formatiert mit `Intl` und `timeZone: "Europe/Zurich"` | FR-26 stünde an zwei Orten. Vergisst eine Komponente die Zeitzone, zeigt ein Browser im Ausland falsche Zeiten. Den Tag eines Eintrags und "heute" müsste das Frontend selbst bestimmen. |
| Eine Bibliothek wie Luxon oder date-fns-tz | Neue Abhängigkeit. `Intl` in Node.js 24 genügt für Ortszeit und Umstellung. |

### Folgen

- Das Frontend bleibt einfach. Seine Tests hängen nicht von der Zeitzone des Rechners ab.
- Die Tests des Backends prüfen die Umstellung auf Sommer- und Winterzeit an einem Ort.
- Die Antworten enthalten keine Zeitpunkte mit Zeitzone. Ein anderer Client müsste die lokalen Werte ebenso übernehmen.
- Eingaben von Zeiten (US-16, US-17) sollten ebenfalls lokale Werte senden, zum Beispiel `"2026-11-23"` und `"08:00"`. Das Backend wandelt sie in Zeitpunkte um. Das entscheidet das Team mit diesen Stories.

### Im Code

- `backend/src/domain/timeEntries/timeEntryCalendar.js`
- `backend/src/domain/timeEntries/CalendarDay.js`
- `backend/src/api/routes/timeEntryRouter.js`
- `frontend/src/lib/timeFormat.js`
- `backend/src/domain/projects/ProjectBudget.js`: vollständige Dauern für US-13, laufende Zeiten gemäss A-18
- `backend/src/services/ProjectOverviewService.js`: ein Zeitpunkt der injizierten Clock je Übersicht
- `frontend/src/components/ProjectList.jsx`: formatiert Minuten und übernimmt Prozentwert und Hervorhebung aus der API

---

## ADR-06: Schichtenarchitektur und Entwurfsmuster

**Status:** vorgeschlagen

### Kontext

Die Business-Logik muss objektorientiert und ohne Datenbank testbar sein.  
Der Datenbankzugriff soll nur an einer Stelle stehen (NFR-12).  
Die Domäne braucht mindestens 70 % Zeilenabdeckung (NFR-11).  
Entwurfsmuster sollen ein echtes Problem lösen und nicht nur vorkommen.  
Das Team hat Schichten und Muster in `AGENTS.md`, Kapitel 3 und 4 festgelegt. Dieser ADR hält die Gründe fest.

### Entscheid

Die Anwendung hat drei Schichten: Frontend, Business-Logik mit Services und Domäne sowie Datenablage.  
Die REST-API verbindet Frontend und Business-Logik. Die Domäne kennt keine andere Schicht.  
Die Übersicht mit Diagramm steht in [L3, Kapitel 1](L3-architekturdokument.md#1-schichtenübersicht).

| Muster | Problem | Lösung |
|---|---|---|
| Repository | Services sollen die Datenbank nicht kennen | Services laden und speichern über einen Vertrag mit zwei Umsetzungen: Prisma und InMemory |
| Data Mapper | Tabellen und Domänenklassen sind verschieden aufgebaut | `toDomain()` und `toPersistence()` übersetzen an einer Stelle |
| Command | Korrekturen müssen sichtbar sein, bevor sie wirken (FR-32) | Jede `CorrectionAction` beschreibt sich und wird erst nach der Bestätigung ausgeführt |
| Abstrakte Fabrik | Die Datenablage soll als Ganzes austauschbar sein | `Repositories` liefert alle Repositories einer Datenablage |
| Dependency Injection | Tests brauchen feste Zeiten und eine Datenablage im Speicher | `app.js` verbindet die Objekte, Klassen erhalten sie über den Konstruktor |

Jedes Repository hat eine abstrakte Klasse: `UserRepository`, `CustomerRepository`, `ProjectRepository` und `TimeEntryRepository`.  
Sie beschreibt den Vertrag an einer Stelle. Beide Umsetzungen erben davon.  
Gemeinsame Vertragstests prüfen zusätzlich, ob sich beide Umsetzungen gleich verhalten.

### Verworfene Alternativen

| Alternative | Grund |
|---|---|
| Prisma direkt in den Services | Fachregeln wären nur mit Datenbank testbar. Das widerspricht NFR-12. |
| Domänenklassen speichern sich selbst (Active Record) | Jede Klasse hätte zwei Aufgaben: Fachregeln und Speichern. |
| Korrekturen direkt beim Speichern ausführen | Der Benutzer könnte den Vorschlag nicht zuerst prüfen (FR-32). |
| Abstrakte Klassen nur für Benutzer und Kunden, für Projekte und Zeiteinträge nur Vertragstests | Weniger Code und technisch genügend (Review von Yaser Daqiq). Gleiche Aufgaben wären aber verschieden gelöst, und der Vertrag stünde nur in den Umsetzungen. Erich Imfeld und Hendrik Ott wollen es einheitlich. |

### Folgen

- Die Tests der Domäne laufen schnell und ohne Datenbank.
- Eine andere Datenablage braucht neue Repositories und Mapper, aber keine Änderung an Services und Domäne.
- Jede Änderung an einem Vertrag betrifft die abstrakte Klasse, beide Umsetzungen und den Vertragstest.
- Fehlt in einer Umsetzung eine Methode, nennt die Fehlermeldung Klasse und Methode. JavaScript meldet das erst beim Aufruf.
- Es gibt mehr Klassen und Dateien als bei einem direkten Datenbankzugriff.

### Im Code

- `backend/src/app.js`
- `backend/src/domain/`
- `backend/src/services/`
- `backend/src/repositories/`
- `backend/src/domain/overlaps/CorrectionAction.js`
- `backend/test/repositories/`
