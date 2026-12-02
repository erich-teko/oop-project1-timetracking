# Frontend – Freelancer-Zeiterfassung

## Beschreibung

Das Frontend unserer Zeiterfassungs-App wurde mit React,
Vite, Tailwind CSS und shadcn/ui erstellt.

Es enthält die Navigation für Kunden, Projekte,
Zeiten und Auswertungen.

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

```bash
npm run dev
```

Danach im Browser öffnen:

http://localhost:5173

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

- Vier React-Seiten mit Navigation
- Zentraler API-Client
- Zentrale Fehleranzeige
- API-Testkomponente mit Lade-, Erfolgs- und Fehleranzeige
- SWR für den manuellen API-Verbindungstest eingebunden

Die echte Backend-Verbindung ist noch offen. API-Client und Fehleranzeige werden mit Vitest getestet.
