# Frontend – Freelancer-Zeiterfassung

## Beschreibung

Das Frontend unserer Zeiterfassungs-App wurde mit React,
Vite, Tailwind CSS und shadcn/ui erstellt.

Es enthält die Registrierung und Anmeldung, die Verwaltung der Kunden
sowie die Navigation für Projekte, Zeiten und Auswertungen.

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
Ohne Backend zeigt die Anmeldeseite oben rechts "Offline".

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

## Kunden

Die Seite "Kunden" (US-05 bis US-09) zeigt die Kundenliste mit Name, Ort und Anzahl Projekte.  
Mit "Kunde erfassen" öffnet sich das Formular für eine Firma oder eine Privatperson. Das Land ist mit "Schweiz" vorbelegt.  
Jedes Feld nimmt höchstens 100 Zeichen an (A-15).  
Sind Pflichtfelder leer, nennt eine Meldung über dem Formular alle auf einmal (A-14).  
"Bearbeiten" öffnet dasselbe Formular mit den Daten des Kunden. Die Art lässt sich dort nicht ändern (AK-07.3).  
"Löschen" fragt zuerst nach. Hat der Kunde Projekte, meldet das Backend das, und der Kunde bleibt (AK-09.2).

Sortieren, Zählen der Projekte und alle verbindlichen Prüfungen macht das Backend (NFR-12).  
Die Prüfungen in `src/lib/customerFormRules.js` sind nur eine Eingabehilfe mit denselben Meldungen wie das Backend.  
Ändert sich eine Meldung im Backend, muss sie auch in `customerFormRules.js` nachgeführt werden.

| Datei | Aufgabe |
|---|---|
| `src/pages/CustomersPage.jsx` | Seite: Liste oder Formular, Fehler beim Löschen |
| `src/components/CustomerList.jsx` | Tabelle mit "Noch keine Kunden erfasst", wenn sie leer ist |
| `src/components/CustomerForm.jsx` | Formular zum Erfassen und Bearbeiten |
| `src/components/MissingFieldsNotice.jsx` | Sammelmeldung mit allen leeren Pflichtfeldern (A-14) |
| `src/components/DeleteCustomerDialog.jsx` | Rückfrage vor dem Löschen |
| `src/hooks/useCustomers.js` | Lädt die Kundenliste mit SWR, mit eigenem Schlüssel je Benutzer (FR-01) |
| `src/api/customerApi.js` | Anfragen an `/api/customers` |
| `src/lib/customerFormRules.js` | Eingabehilfe und Formularwerte, mit Höchstlänge 100 Zeichen |
| `src/lib/submitForm.js` | Ablauf beim Absenden, auch für Anmelden und Registrieren |
| `src/lib/removeCustomer.js` | Ablauf nach der Bestätigung "Löschen": löschen, Liste neu laden, erst dann zurückmelden |
| `src/lib/deleteDialogActions.js` | Was "Löschen" und "Abbrechen" in der Rückfrage tun (AK-09.1, AK-09.3) |

## Helles und dunkles Theme

Der Knopf mit Mond oder Sonne oben rechts wechselt das Theme. Er ist auch auf der Anmeldeseite sichtbar.  
Die letzte Wahl liegt im `localStorage` des Browsers und gilt nach dem Neuladen weiter.  
Ohne gespeicherte Wahl gilt die Einstellung des Betriebssystems.  
Die Logik steht in `src/lib/theme.js`, die Farben stehen in `src/index.css` unter `:root` und `.dark`.

## Status der API

Neben dem Knopf für das Theme steht ein grüner Leuchtpunkt mit "Online" oder ein roter mit "Offline" (A-17).  
Er ist auch auf der Anmeldeseite sichtbar.  
Die App fragt dafür alle 10 Sekunden `GET /api/health` ab. "Offline" erscheint auch, wenn nur die Datenbank fehlt.  
Die Abfrage steht in `src/hooks/useApiStatus.js`, die Anzeige in `src/components/ApiStatus.jsx`.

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
- Kunden erfassen, auflisten, bearbeiten und löschen (US-05 bis US-09)
- Fehler der API erscheinen beim betroffenen Feld oder allgemein über dem Formular
- Vier React-Seiten mit Navigation, nur mit Anmeldung sichtbar
- Zentraler API-Client
- Zentrale Fehleranzeige
- Automatische Anzeige "Online" oder "Offline" für die Verbindung zur API
- SWR für die Sitzung, die Kundenliste und den Status der API

Projekte, Zeiten und Auswertungen zeigen noch Platzhalter.  
API-Client, Formularprüfungen, Fehlerzuordnung und Seiten werden mit Vitest getestet.
