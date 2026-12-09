# Frontend – Freelancer-Zeiterfassung

## Beschreibung

Das Frontend unserer Zeiterfassungs-App wurde mit React,
Vite, Tailwind CSS und shadcn/ui erstellt.

Es enthält die Registrierung und Anmeldung sowie die Navigation
für Kunden, Projekte, Zeiten und Auswertungen.

## Voraussetzungen

- Node.js 24
- npm

## Installation

Im Ordner `frontend` folgenden Befehl ausführen:

```bash
npm install
```

Die Datei `.env.example` als `.env.local` kopieren.

## Frontend starten

Zuerst das Backend starten, wie im [Haupt-README](../README.md#installation-und-start) beschrieben.  
Ohne Backend zeigt die Anmeldeseite die Meldung, dass die API nicht erreichbar ist.

Danach im Ordner `frontend`:

```bash
npm run dev
```

Danach im Browser öffnen:

http://localhost:5173

## Anmelden

Nach `npm run db:setup` gibt es den Demo-Benutzer `demo` mit dem Passwort aus `DEMO_USER_PASSWORD` in `backend/.env`.  
Eigene Konten legt man über "Jetzt registrieren" an, zum Beispiel `anna.muster` mit dem Passwort `kaffeetasseblau`.  
Nach der Registrierung ist man direkt angemeldet.

Die Konten liegen in der Datenbank. Sie bleiben auch nach einem Neustart des Backends erhalten.

## Sitzung und Weiterleitung

- Die Sitzung läuft über ein HttpOnly-Cookie (NFR-05). Das Frontend liest oder speichert kein Token.
- Beim Start fragt die App `GET /api/auth/me` ab. Bei 401 erscheint die Anmeldeseite.
- Es gibt keinen Router. Jede Adresse lädt dieselbe App. Ohne Sitzung erscheint deshalb immer die Anmeldeseite (AK-03.2).
- Die Prüfungen im Formular in `src/lib/authFormRules.js` sind nur eine Eingabehilfe. Verbindlich prüft das Backend.

## Konfiguration

Die Variable `VITE_API_BASE_URL` legt den API-Pfad fest.

Standardwert: `/api`

Vite leitet Anfragen mit `/api` an das lokale
Express-Backend weiter. Standardport ist 3000. Dieser kann über `PORT` in `.env.local` geändert werden.

## Codeprüfung und Tests

```bash
npm run lint
npm run build
npm test
```

## Aktueller Stand

- Registrierung, Anmeldung und Abmelden (US-01 bis US-03)
- Fehler der API erscheinen beim betroffenen Feld oder allgemein über dem Formular
- Vier React-Seiten mit Navigation, nur mit Anmeldung sichtbar
- Zentraler API-Client
- Zentrale Fehleranzeige
- API-Testkomponente mit Lade-, Erfolgs- und Fehleranzeige
- SWR für die Sitzung und den manuellen API-Verbindungstest

Kunden, Projekte, Zeiten und Auswertungen zeigen noch Platzhalter.  
API-Client, Formularprüfungen, Fehlerzuordnung und Seiten werden mit Vitest getestet.