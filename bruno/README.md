# Bruno-Sammlung

Mit dieser Sammlung lässt sich das ganze Backend von Hand oder automatisch prüfen.  
Jeder Endpunkt hat mindestens einen Eintrag mit Tests für Status und Antwort.

## Benutzen

1. Backend starten: `npm run dev` im Hauptverzeichnis.
2. In [Bruno](https://www.usebruno.com/) den Ordner `bruno` als Sammlung öffnen.
3. Rechts oben die Umgebung `local` wählen.
4. Einen Eintrag senden oder die ganze Sammlung mit "Run" ausführen.

## Aufbau

| Ordner          | Inhalt                                                                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `System`        | Infoseite, Weiterleitung von `/` und Health                                                                                                |
| `Fehlerfaelle`  | Einheitliches Fehlerformat: unbekannte Adresse, ungültiges JSON, zu grosser und unlesbarer Inhalt                                          |
| `Benutzerkonto` | Registrieren, Anmelden, Abmelden und Zugriffsschutz (US-01 bis US-04)                                                                      |
| `Kunden`        | Kunden erfassen, auflisten, bearbeiten und löschen (US-05 bis US-09), mit eigenem Konto                                                    |
| `Zeiten`        | Tagesliste und Hinweis auf eine offene Zeit (US-19, US-23), mit dem Konto aus `Benutzerkonto`                                              |
| `Projekte`      | Projekte verwalten und FR-10-Kundensperre prüfen (US-10 bis US-12), mit eigenem Konto und Kunden; Projektauswahl über `GET /api/customers` |
| `environments`  | Umgebung `local` mit `baseUrl` und `userId`                                                                                                |

Neue Pakete legen pro Fachbereich einen eigenen Ordner an, zum Beispiel `Kunden` oder `Projekte`.  
Pro Endpunkt gibt es einen Eintrag für den Erfolgsfall und einen für jeden Fehlerfall (400, 401, 404, 409).  
Der Name eines Eintrags nennt die betroffene ID, wo es passt, zum Beispiel `AK-15.2 Eintrag unter einer Minute`.

## Variablen

Ein Eintrag verwendet eine Variable mit doppelten geschweiften Klammern, zum Beispiel `{{baseUrl}}/api/health`.  
Alle Variablen stehen an einem einzigen Ort: in der Umgebung `local`, Datei `environments/local.bru`.  
Die Sammlung selbst definiert keine Variablen. So gibt es keine doppelten Werte.

| Variable  | Wert                    | Zweck                                                   |
| --------- | ----------------------- | ------------------------------------------------------- |
| `baseUrl` | `http://localhost:3000` | Adresse des Backends, Anfang jeder URL                  |
| `userId`  | geheim                  | ID des angemeldeten Benutzers, gesetzt durch "Anmelden" |

**Wichtig:** Ohne gewählte Umgebung ist `{{baseUrl}}` unbekannt und jede Anfrage schlägt fehl.  
Darum immer zuerst rechts oben die Umgebung `local` wählen.

Werte ansehen und ändern: rechts oben bei der Umgebung "Configure" wählen.  
Läuft das Backend auf einem anderen Port, dort `baseUrl` anpassen, zum Beispiel auf `http://localhost:4000`.  
Diese Änderung nicht committen, solange sie nur für den eigenen Rechner gilt.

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
bru.setEnvVar("userId", res.body.id);
```

"Registrieren" erzeugt bei jedem Lauf einen neuen Benutzernamen in der Laufzeitvariablen `username`.  
So lässt sich der Ordner beliebig oft ausführen, ohne das Backend neu zu starten.
Der Ordner `Kunden` macht es gleich mit `customerUsername`. Seine Liste beginnt darum immer leer.  
Die IDs der erfassten Kunden merkt er sich in `companyCustomerId` und `privateCustomerId`.  
Der Ordner `Zeiten` meldet das Konto aus `Benutzerkonto` mit `bru.runRequest` wieder an. Er läuft darum nur in der ganzen Sammlung.

Im Frontend darf das Token nie im localStorage liegen, sonst verliert das HttpOnly-Cookie seinen Schutz.

## Projektverwaltung

- `Projektkunden.bru` verwendet `GET /api/customers` und prüft den Anzeigenamen des eigenen Kunden.
- Eine Projektbearbeitung verwendet `PUT /api/projects/:id` mit Name und Zielstunden sowie der optionalen Beschreibung.
- Die Fehlerfälle senden ebenfalls vollständige Pflichtfelder, damit der jeweilige Fehlergrund geprüft wird.
- `US-10-404-Kunde-nicht-gefunden.bru` prüft den 404-Fehler bei einer nicht vorhandenen Kunden-ID.
- Fremde und nicht vorhandene Kunden erhalten dieselbe Meldung. Die Besitzprüfung ist zusätzlich durch API-Tests abgesichert.
- Der Zugriffsschutz für `GET /api/customers` wird bereits im Ordner `Kunden` geprüft; der doppelte 401-Request wurde darum aus `Projekte` entfernt.
