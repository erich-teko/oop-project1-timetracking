# Frontend – Freelancer-Zeiterfassung

## Beschreibung

Das Frontend unserer Zeiterfassungs-App wurde mit React,
Vite, Tailwind CSS und shadcn/ui erstellt.

Es enthält die Registrierung und Anmeldung, die Verwaltung der Kunden und Projekte
sowie das Erfassen, Bearbeiten und Löschen von Zeiten. Dazu kommen die Stoppuhr und die Auswertungen.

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
| `src/lib/removeItem.js` | Ablauf nach der Bestätigung "Löschen", auch für Zeiten: löschen, Liste neu laden, erst dann zurückmelden |
| `src/lib/deleteDialogActions.js` | Was "Löschen" und "Abbrechen" in der Rückfrage tun (AK-09.1, AK-09.3) |

## Projekte und Budget (US-10 bis US-13)

Die Seite "Projekte" zeigt Kunde, Name, Status, Ist-Zeit (`h:mm`), Zielstunden und Budgetverbrauch. Der Statusfilter zeigt alle, aktive oder abgeschlossene Projekte.

Der Projektname ist aufklappbar, auch mit der Tastatur. Darunter steht die vollständige Auftragsbeschreibung mit Zeilenumbrüchen (AK-13.5). Abgeschlossene Projekte bleiben lesbar und bieten keine Bearbeitungsaktionen an.

`GET /api/projects` liefert `actualMinutes`, `budgetPercent` und `isOverBudget`. `ProjectList` verwendet diese Werte unverändert und formatiert nur die Minuten mit `formatDuration()`.

`isOverBudget` steuert die Hervorhebung mit der Theme-Farbe `destructive` und dem Text "Budget überschritten". Die Hervorhebung sperrt keine Aktion (FR-17). Sie funktioniert im hellen und dunklen Theme.

`useProjects` lädt die Werte nach Änderungen erneut. Laufende Zeiten berechnet ausschliesslich das Backend (A-18). Der SWR-Schlüssel bleibt je Benutzer getrennt (NFR-06). Die Kundennamen kommen weiterhin aus `GET /api/customers`.

## Zeiten

Die Seite "Zeiten" zeigt die Tagesliste (US-23).  
Eine Zeit über Mitternacht steht an beiden Tagen, mit dem Anteil des Tages (`dayMinutes`) und der ganzen Dauer (AK-23.3).  
Die Pfeile blättern einen Tag zurück oder vor. Ein Klick auf das Datum öffnet den Kalender, "Heute" springt zum heutigen Tag (AK-23.5).  
"Zeit erfassen" öffnet das Formular mit dem angezeigten Tag (US-16).  
"Bearbeiten" öffnet dasselbe Formular mit den Daten des Eintrags (US-17).  
Ist beim Ende keine Uhrzeit eingegeben, ist die Zeit offen. Eine Uhrzeit ohne Datum oder eine halb getippte Uhrzeit meldet das Formular (A-21). Die Beschreibung ist mehrzeilig (A-22).  
"Löschen" fragt zuerst nach (US-18).  
Einträge abgeschlossener Projekte haben keine Knöpfe. Das Backend liefert dafür `projectClosed` (AK-17.3, AK-18.3).  
Nach dem Speichern zeigt die Seite den Tag des Beginns.  
"Eintrag bearbeiten" im Hinweis auf eine offene Zeit öffnet diese Zeit direkt im Formular (AK-19.2).

Überschneidet sich eine Zeit mit anderen, antwortet das Backend mit einem Korrekturvorschlag (US-20).  
"Übernehmen" sendet dieselbe Anfrage mit dem Fingerabdruck des Vorschlags nochmals (US-21).  
Ist der Vorschlag veraltet, erscheint der neue. "Abbrechen" speichert nichts, und das Formular bleibt offen.

Das Formular prüft nur, ob die Pflichtfelder ausgefüllt und die Angaben zum Ende vollständig sind. Alle Fachregeln prüft das Backend.  
Datum und Uhrzeit gehen als lokale Werte an die API (ADR-05).

| Datei | Aufgabe |
|---|---|
| `src/pages/TimesPage.jsx` | Seite: Tagesliste oder Formular, Fehler beim Löschen |
| `src/components/DayNavigation.jsx` | Tag wählen: Pfeile, Kalender und "Heute" |
| `src/components/DayList.jsx` | Tabelle mit Tagessumme und den Knöpfen pro Eintrag |
| `src/components/TimeEntryForm.jsx` | Formular zum Erfassen und Bearbeiten |
| `src/components/CorrectionDialog.jsx` | Rückfrage mit allen Korrekturen |
| `src/components/DeleteTimeEntryDialog.jsx` | Rückfrage vor dem Löschen |
| `src/hooks/useDayList.js` | Lädt die Tagesliste mit SWR und nach einer Änderung alle Tage neu |
| `src/api/timeEntryApi.js` | Anfragen an `/api/time-entries` |
| `src/lib/calendarDate.js` | Übersetzt zwischen den Tagen der API und dem Kalender |
| `src/lib/timeEntryFormRules.js` | Pflichtfelder und Formularwerte |
| `src/lib/saveOrPropose.js` | Trennt den Korrekturvorschlag von echten Fehlern |
| `src/lib/findOpenEntry.js` | Sucht die offene Zeit zum Hinweis |

## Auswertungen

Es gibt zwei Seiten: die Wochenauswertung (US-24) und die Projektauswertung für einen Zeitraum (US-25).  
Alle Summen und Daten kommen fertig vom Backend (ADR-05, NFR-12).

### Wochenauswertung

Sie zeigt die Summe pro Wochentag, die Wochensumme und die Summe pro Projekt.  
Sie beginnt mit der aktuellen Woche. Die Pfeile wechseln zur Nachbarwoche. Ein Klick auf die Woche öffnet den Kalender, "Diese Woche" springt zurück (A-23).  
Die Tage erscheinen als Balken, die Projekte als Ring mit Prozentzahlen und einer Liste daneben.  
Das Frontend rechnet nur die Grösse der Balken und die Anteile im Ring.  
Die Diagramme sind eigene Komponenten aus HTML und SVG, ohne Diagramm-Bibliothek.  
Die Farben des Rings stehen in `src/index.css` als `--series-1` bis `--series-6`, je für helles und dunkles Theme.

| Datei | Aufgabe |
|---|---|
| `src/pages/WeekReportPage.jsx` | Seite: Woche laden, Ladeanzeige und Fehler |
| `src/components/WeekNavigation.jsx` | Woche wählen: Pfeile, Kalender und "Diese Woche" |
| `src/components/WeekReport.jsx` | Anordnung der Diagramme, mit der Wochensumme |
| `src/components/WeekdayBars.jsx` | Balken pro Wochentag |
| `src/components/ProjectRing.jsx` | Ring und Liste pro Projekt |
| `src/lib/projectRing.js` | Abschnitte, Farben und Anteile des Rings |
| `src/hooks/useWeekReport.js` | Lädt die Woche mit SWR, mit eigenem Schlüssel je Benutzer und Woche (FR-01) |
| `src/api/reportApi.js` | Anfragen an `/api/reports`, auch für die Projektauswertung |

### Projektauswertung

Sie dient als Nachweis für den Kunden. Man wählt ein Projekt und einen Zeitraum und klickt auf "Auswerten" (A-25).  
Der erste Klick im Kalender setzt den Beginn, der zweite das Ende. Für einen einzelnen Tag klickt man ihn zweimal an.  
Von und Bis lassen sich so nicht vertauschen. AK-25.3 prüft das Backend.  
Oben stehen Kunde, Projektname und Auftragsbeschreibung, danach das Budget des ganzen Projekts und die Zeiten im Zeitraum mit ihrer Summe.  
Zählt nur ein Teil einer Zeit, steht die ganze Dauer darunter (AK-25.4).  
Die Prüfung im Formular ist eine Eingabehilfe. Verbindlich prüft das Backend (NFR-02).

| Datei | Aufgabe |
|---|---|
| `src/pages/ProjectReportPage.jsx` | Seite: Projekte laden, Ladeanzeige und Fehler, Formular und Auswertung |
| `src/components/ProjectReportForm.jsx` | Auswahl von Projekt und Zeitraum, lädt die Auswertung mit `submitForm()` |
| `src/components/PeriodField.jsx` | Zeitraum mit Kalender, Beschriftung und Fehlermeldung |
| `src/components/ProjectReport.jsx` | Auswertung mit Kopfdaten, Budget und Zeiten |
| `src/lib/projectReportFormRules.js` | Eingabeprüfung und Auswahl der Projekte |

## Stoppuhr

Die Stoppuhr steht auf jeder Seite über der Navigation (US-14, US-15). So braucht Starten und Stoppen wenige Klicks (NFR-07).  
"Starten" ist immer verfügbar. Läuft schon eine Zeit von heute, beendet das Backend sie (AK-14.2).  
"Stoppen" erscheint nur, wenn eine Zeit läuft (AK-15.3).  
Die Beschreibung ist mehrzeilig (A-22). Enter ergibt eine neue Zeile, Ctrl+Enter startet.  
Die Meldung nach dem Klick kommt vom Backend, zum Beispiel "Website gestoppt, Hosting gestartet".

Danach laden die laufende Zeit, alle Tageslisten, der Hinweis auf eine offene Zeit, die Projekte mit Budget und eine angezeigte Wochenauswertung neu (AK-19.3, AK-23.4, US-13, US-24).  
Wer eine Zeit oder einen Projektnamen ändert, ruft darum auch `reload()` aus `useRunningEntry` auf.  
Wer einen Kunden ändert, lädt auch die Projekte neu, weil die Auswahl den Kundennamen zeigt.  
Stoppt jemand die Zeit, die gerade im Formular offen ist, übernimmt das Formular das Ende aus `stoppedEntry` der Antwort (A-26).  
Weiss das Formular nichts davon, zum Beispiel in einem zweiten Tab, lehnt das Backend das Speichern ab (`expectsRunning`).

| Datei | Aufgabe |
|---|---|
| `src/components/Stopwatch.jsx` | Laufende Zeit, Formular zum Starten und Meldungen |
| `src/hooks/useStopwatch.js` | Daten und Aktionen der Stoppuhr, lädt nach jeder Aktion neu |
| `src/hooks/useRunningEntry.js` | Lädt die laufende Zeit mit SWR, mit eigenem Schlüssel je Benutzer (FR-01) |
| `src/api/stopwatchApi.js` | Anfragen an `/api/time-entries/running`, `/start` und `/stop` |
| `src/lib/stopwatchFormRules.js` | Pflichtfelder und Formularwerte |
| `src/lib/runAndReload.js` | Führt eine Änderung aus und lädt danach neu, auch nach einem Fehler |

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
- Projekte erfassen, bearbeiten, abschliessen und mit Budget anzeigen (US-10 bis US-13)
- Zeit starten und stoppen (US-14, US-15)
- Tagesliste und Hinweis auf eine offene Zeit (US-19, US-23)
- Zeiten erfassen, bearbeiten und löschen, mit Korrekturvorschlag bei Überschneidungen (US-16 bis US-18, US-20 bis US-22)
- Wochenauswertung pro Tag und pro Projekt (US-24)
- Projektauswertung für einen Zeitraum mit Budget (US-25)
- Fehler der API erscheinen beim betroffenen Feld oder allgemein über dem Formular
- Fünf React-Seiten mit Navigation, nur mit Anmeldung sichtbar
- Zentraler API-Client
- Zentrale Fehleranzeige
- Automatische Anzeige "Online" oder "Offline" für die Verbindung zur API
- SWR für die Sitzung, die Listen, die laufende Zeit, den Hinweis auf eine offene Zeit und den Status der API

API-Client, Formularprüfungen, Fehlerzuordnung und Seiten werden mit Vitest getestet.
