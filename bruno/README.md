# Bruno-Sammlung

Mit dieser Sammlung lässt sich das ganze Backend von Hand oder automatisch prüfen.  
Jeder Endpunkt hat mindestens einen Eintrag mit Tests für Status und Antwort.

## Benutzen

1. Einmalig `bruno/.env.example` nach `bruno/.env` kopieren. Port und Passwort des Demo-Benutzers gleich setzen wie in `backend/.env`.
2. Backend starten: `npm run dev` im Hauptverzeichnis.
3. In [Bruno](https://www.usebruno.com/) den Ordner `bruno` als Sammlung öffnen.
4. Rechts oben die Umgebung `local` wählen.
5. Einen Eintrag senden oder die ganze Sammlung mit "Run" ausführen.

## Aufbau

| Ordner | Inhalt |
|---|---|
| `System` | Infoseite, Weiterleitung von `/` und Health |
| `Fehlerfaelle` | Einheitliches Fehlerformat: unbekannte Adresse, ungültiges JSON, zu grosser und unlesbarer Inhalt |
| `Benutzerkonto` | Registrieren, Anmelden, Abmelden und Zugriffsschutz (US-01 bis US-04) |
| `Kunden` | Kunden erfassen, auflisten, bearbeiten und löschen (US-05 bis US-09), mit eigenem Konto |
| `Zeiten` | Tagesliste und Hinweis auf eine offene Zeit (US-19, US-23), mit eigenem Konto |
| `Projekte` | Projekte verwalten, Budgetübersicht und FR-10-Kundensperre prüfen (US-10 bis US-13), mit eigenem Konto und Kunden; Projektauswahl über `GET /api/customers` |
| `Ueberschneidungen` | Zeiten erfassen, bearbeiten, löschen (US-16 bis US-18) und die Fälle A bis D auflösen (US-20, US-21), mit dem Demo-Benutzer |
| `Auswertungen` | Wochenauswertung (US-24) und Projektauswertung für einen Zeitraum (US-25), mit dem Demo-Benutzer |
| `Stoppuhr` | Zeit starten und stoppen (US-14, US-15), mit eigenem Konto, Kunden und Projekten |
| `environments` | Umgebung `local` mit allen Variablen |

Neue Pakete legen pro Fachbereich einen eigenen Ordner an, zum Beispiel `Kunden` oder `Projekte`.  
Pro Endpunkt gibt es einen Eintrag für den Erfolgsfall und einen für jeden Fehlerfall (400, 401, 404, 409).  
Der Name eines Eintrags nennt die betroffene ID, wo es passt, zum Beispiel `AK-15.2 Eintrag unter einer Minute`.

## Variablen

Ein Eintrag verwendet eine Variable mit doppelten geschweiften Klammern, zum Beispiel `{{baseUrl}}/api/health`.  
Alle Variablen stehen an einem einzigen Ort: in der Umgebung `local`, Datei `environments/local.bru`.  
Die Sammlung selbst definiert keine Variablen. So gibt es keine doppelten Werte.

| Variable | Wert | Zweck |
|---|---|---|
| `baseUrl` | `http://localhost:` und `PORT` aus `bruno/.env` | Adresse des Backends, Anfang jeder URL |
| `userId` | geheim | ID des angemeldeten Benutzers, gesetzt durch "Anmelden" |
| `username` | `demo` | Konto für "Anmelden". "Registrieren" überschreibt den Namen zur Laufzeit. |
| `pw` | aus `bruno/.env` | Passwort für "Registrieren" und "Anmelden" |
| `overlapDay` | `2020-03-02` | Testtag im Ordner `Ueberschneidungen` |
| `demoProjectId` | geheim | Projekt des Demo-Benutzers, gesetzt durch "Demo-Projekt suchen" |
| `entryId` | geheim | Zuletzt erfasste Zeit, gesetzt durch "Zeit erfassen" und die Fälle |
| `otherStart`, `otherEnd` | `17:00`, `18:00` | Beginn und Ende des anderen Eintrags. Jeder Fall überschreibt sie zur Laufzeit. |
| `fingerprint` | geheim | Vorschlag zum Bestätigen, gesetzt durch "Vorschlag" |
| `reportProjectId` | geheim | Demo-Projekt "Hosting" für die Projektauswertung, gesetzt durch "US-25 Projekt im Zeitraum" |

"Geheim" heisst hier: Eine Anfrage setzt den Wert, und er kommt nicht in Git.

**Wichtig:** Ohne gewählte Umgebung ist `{{baseUrl}}` unbekannt und jede Anfrage schlägt fehl.  
Darum immer zuerst rechts oben die Umgebung `local` wählen.

Werte ansehen und ändern: rechts oben bei der Umgebung "Configure" wählen.  

Was pro Rechner anders ist, steht nur in `bruno/.env`, nie in `local.bru`. Git ignoriert diese Datei.  
So muss niemand `local.bru` für sich anpassen.

| Eintrag in `bruno/.env` | Gleich wie in `backend/.env`, sonst |
|---|---|
| `PORT` | erreicht Bruno das Backend nicht |
| `DEMO_USER_PASSWORD` | antwortet "Anmelden" beim Demo-Benutzer mit 401 |

Ein Passwort mit Sonderzeichen wie `#` in einfache Anführungszeichen setzen.

Neue Variablen kommen ebenfalls in die Umgebung, nicht in die Sammlung oder in einzelne Einträge.  
Werte, die nicht in Git gehören, kommen in die Liste `vars:secret`.

Geheime Variablen (`vars:secret`) stehen in der Datei nur mit ihrem Namen.  
Ihren Wert speichert Bruno lokal auf dem eigenen Rechner. So kommt kein Token in Git.  
Die Variable `userId` füllt der Eintrag "Anmelden" im Ordner `Benutzerkonto`.  
Den aktuellen Wert zeigt das Auge-Symbol in der Umgebung unter "Configure".

## Anmeldung und Token

Die Sitzung läuft über ein HttpOnly-Cookie (NFR-05).  
Bruno speichert dieses Cookie selbst und sendet es bei jeder weiteren Anfrage mit.  
Die Antwort der Anmeldung enthält das Token nicht, nur `id` und `username`.  
Der Eintrag "Anmelden" speichert darum nur die Benutzer-ID, im Block `script:post-response`:

```js
bru.setEnvVar("userId", String(res.body.id));
```

Werte immer als Text speichern. Bei einer Zahl ergänzt Bruno sonst einen Typ in `local.bru`.

"Registrieren" erzeugt bei jedem Lauf einen neuen Benutzernamen in der Laufzeitvariablen `username`.  
So lässt sich der Ordner beliebig oft ausführen, ohne das Backend neu zu starten.
Der Ordner `Kunden` macht es gleich mit `customerUsername`. Seine Liste beginnt darum immer leer.  
Die IDs der erfassten Kunden merkt er sich in `companyCustomerId` und `privateCustomerId`.  
Der Ordner `Zeiten` läuft auch allein. Er meldet zuerst ab und legt dann mit `Benutzerkonto/Registrieren` ein neues Konto ohne Zeiten an.  
Der Ordner `Ueberschneidungen` läuft auch allein. Er meldet den Demo-Benutzer mit `Benutzerkonto/Anmelden` an. Er braucht die Demo-Daten aus `npm run db:setup` und löscht alle Zeiten des Demo-Benutzers am 02.03.2020.
Der Ordner `Auswertungen` läuft auch allein. Er meldet zuerst ab und danach den Demo-Benutzer mit `Benutzerkonto/Anmelden` an. Er braucht die Demo-Daten aus `npm run db:setup`. Er liest nur und meldet am Schluss wieder ab.

Im Frontend darf das Token nie im localStorage liegen, sonst verliert das HttpOnly-Cookie seinen Schutz.

## Projektverwaltung

- `Projektkunden.bru` verwendet `GET /api/customers` und prüft den Anzeigenamen des eigenen Kunden.
- Eine Projektbearbeitung verwendet `PUT /api/projects/:id` mit Name und Zielstunden sowie der optionalen Beschreibung.
- Die Fehlerfälle senden ebenfalls vollständige Pflichtfelder, damit der jeweilige Fehlergrund geprüft wird.
- `US-10-404-Kunde-nicht-gefunden.bru` prüft den 404-Fehler bei einer nicht vorhandenen Kunden-ID.
- Fremde und nicht vorhandene Kunden erhalten dieselbe Meldung. Die Besitzprüfung ist zusätzlich durch API-Tests abgesichert.
- Der Zugriffsschutz für `GET /api/customers` wird bereits im Ordner `Kunden` geprüft; der doppelte 401-Request wurde darum aus `Projekte` entfernt.

## Projektbudget (US-13, FR-17)

`Projektliste.bru` prüft die bisherigen Felder sowie `actualMinutes: 0`, `budgetPercent: 0` und `isOverBudget: false` für ein Projekt ohne Zeiten (AK-13.1).

`US-13-Abgeschlossenes-Projekt.bru` prüft Budgetfelder und die vollständige mehrzeilige Beschreibung nach dem Abschluss (AK-13.5).

`US-13-Aktive-Projektuebersicht.bru` prüft, dass die aktive Auswahl abgeschlossene Projekte ausschliesst.

Der bestehende 401-Test schützt auch die erweiterten Budgetdaten.

Der Projekteordner lässt sich vollständig mit der Bruno-CLI ausführen:

```bash
bru run Projekte --env local
```

Die API-Endpunkte zum Erfassen, Bearbeiten und Löschen von Zeiten sind seit PR #93 vorhanden (US-16 bis US-18). Die konkreten Budgetbeispiele mit 30:00, 42:00 oder 1:00 Stunden werden im Ordner `Projekte` noch nicht durch eigens erfasste Zeiten aufgebaut.

Die Domänen-, Service-, API- und Repository-Tests prüfen diese Werte sowie Rundung, laufende Zeiten und Benutzertrennung. Die UI-Tests prüfen die Anzeige von 75 %, 105 % und 33 % einschliesslich Hervorhebung.
