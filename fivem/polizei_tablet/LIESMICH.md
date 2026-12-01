# Polizei-Tablet für FiveM (ESX) · Version 2

Ein mobiles Datenterminal (MDT) für Polizeibeamte auf ESX-Servern. Der Beamte holt das Tablet aus der Tasche (mit Animation und Tablet in der Hand) und arbeitet darauf wie auf einem echten Tablet: Sperrbildschirm mit Abzeichen, Startseite mit Apps und Widgets, Benachrichtigungen von oben.

## Was drin ist

**Tablet**
- **Sperrbildschirm** mit Uhrzeit, Abzeichen, Behördenname und Hinweisen (offene Einsätze, neue Ansagen, aktive Haftbefehle). Anmelden per Klick oder Enter.
- **Startseite** mit Begrüßung, Dienstkarte (Schichtuhr, Status, Notfallknopf), Lage (Einsätze, Haftbefehle, Fahndungen, Beamte im Dienst), Schwarzem Brett, offenen Einsätzen und einem Dock für die wichtigsten Apps
- **13 Apps** mit eigenen Symbolen, seitlicher App-Leiste und Zahlen an den Symbolen (offene Einsätze, ungelesene Ansagen)
- **Benachrichtigungen** von oben für neue Einsätze, Haftbefehle, Fahndungen und Ansagen. Ein Klick öffnet die passende App.
- **Einstellungen** je Beamter: vier Hintergründe, Töne an/aus, größere Schrift, Tablet sperren

**Apps**
- **Leitstelle:** offene Einsätze mit Priorität, annehmen (Wegpunkt wird gesetzt, Status springt auf 10-97), abschließen, selbst anlegen. Dazu alle Einheiten mit Rufname und Funkstatus.
- **Personen:** Bürger nach Name, Telefonnummer oder ID suchen, Akte mit Telefonnummer, Notizen, Foto und „gefährlich“-Markierung, Lizenzen, Fahrzeuge, Strafregister, Haftbefehle, Fahndungen und Berichte zur Person
- **Fahrzeuge:** Kennzeichen abfragen, Halter, Modell, „gestohlen“-Meldung, Notizen, Fahndungen
- **Berichte:** schreiben (mit Vorlage), beteiligte Personen verknüpfen, suchen, lesen, löschen
- **Bußgelder:** Katalog mit 42 Delikten in fünf Kategorien, Strafrechner, Strafe verhängen mit Eintrag ins Strafregister, Rechnung oder Abbuchung und optional Haft über dein Gefängnis-Skript
- **Haftbefehle** und **Fahndungen** (Person oder Fahrzeug) ausstellen und schließen
- **Kennzeichen-Scanner:** Kennzeichen von Hand prüfen und den Verlauf aller Messungen aus dem Streifenwagen sehen
- **Personal:** alle Beamten deiner Behörde mit Rang, Rufname, Stunden diese Woche und Status. Personalakte mit Dienstzeiten und Verlauf. Die Leitung kann befördern, zurückstufen, einstellen, entlassen und Einträge schreiben (Lob, Ermahnung, Notiz).
- **Dienstzeiten:** Dienst beginnen und beenden, laufende Schichtuhr, Stunden diese Woche, letzte Woche und gesamt, Liste der letzten Dienste
- **Ansagen (Schwarzes Brett):** Mitteilungen der Leitung an alle Beamten, wichtige werden oben angeheftet
- **Handbuch:** Funkcodes, Buchstabieralphabet, Tasten und Befehle

**Kennzeichen-Scanner im Streifenwagen**
Sitzt ein Beamter vorne in einem Einsatzfahrzeug, erscheint am Bildschirmrand die Scanner-Anzeige. Sie liest das Kennzeichen des Fahrzeugs vor und hinter dem Streifenwagen und prüft es sofort:
- **Rot (Treffer, mit Warnton):** als gestohlen gemeldet, Fahndung nach dem Fahrzeug, Haftbefehl oder Fahndung gegen den Halter
- **Gelb (Hinweis):** Halter als gefährlich markiert oder Halter ohne Führerschein
- **Grün:** registriert, ohne Befund · **Grau:** kein Eintrag im Register (z. B. Fahrzeuge von Einheimischen)

Mit einer Taste friert der Beamte die Anzeige ein, mit einer zweiten öffnet er das Tablet direkt bei der Fahrzeugakte.

**Notruf für alle Spieler:** `/notruf <Text>` oder `/911 <Text>` erzeugt einen Einsatz am Standort des Anrufers, mit Kartenmarkierung für die Beamten im Dienst. In der Leitstelle steht die Rückrufnummer des Anrufers dabei.

**Telefonnummern:** Beamte tragen die Nummer in der Personenakte ein. Speichert dein Handy-Skript die Nummer in der Tabelle `users` (Spalte `phone_number`, z. B. bei gcphone, npwd oder esx_phone), liest das Tablet sie automatisch mit. Eine eingetragene Nummer hat Vorrang. Bei der Suche zählen nur die Ziffern: `555-0142`, `555 0142` und `5550142` finden dieselbe Person.

## Installation

1. Den Ordner `polizei_tablet` nach `resources/` kopieren.
2. In der `server.cfg` nach `oxmysql` und `es_extended` eintragen:

   ```
   ensure oxmysql
   ensure es_extended
   ensure polizei_tablet
   ```

3. `config.lua` anpassen (siehe unten) und den Server starten.

Die Tabellen (`mdt_…`) legt das Tablet beim ersten Start selbst an. Wer das nicht möchte, stellt `Config.Datenbank.TabellenAnlegen = false` und importiert `sql/polizei_tablet.sql` von Hand. An den ESX-Tabellen ändert das Tablet nur etwas, wenn die Leitung über die Personal-App befördert, zurückstuft, einstellt oder entlässt (Spalten `job` und `job_grade` in `users`).

Voraussetzungen: ESX Legacy und oxmysql. Für Rechnungen `esx_billing`, für das direkte Abbuchen `esx_addonaccount`, für Lizenzen `esx_license`. Die Spielernamen kommen aus `firstname` und `lastname` in `users` (esx_identity), die Dienstgrade aus `job_grades`.

### Von Version 1 aktualisieren

Ordner ersetzen und Server neu starten. Die neuen Tabellen und die Spalte für die Telefonnummer werden automatisch angelegt, alle Akten, Berichte und Strafregister bleiben erhalten. Eine eigene `config.lua` aus Version 1 funktioniert weiter (fehlende Einstellungen bekommen Standardwerte), die neuen Abschnitte kannst du aus der neuen `config.lua` übernehmen.

## Bedienung

| Was | Wie |
|---|---|
| Tablet öffnen | Taste **F7** oder `/tablet` |
| Tablet schließen | **Esc** oder Ein/Aus-Symbol oben rechts |
| Zur Startseite | Haus-Symbol in der App-Leiste oder Strich unten am Bildschirm |
| Dienst beginnen/beenden | Startseite, App Dienstzeiten oder Status-Knopf. Ein Status wie 10-8 beginnt den Dienst, 10-7 beendet ihn. |
| Notfall | roter Knopf **10-99** |
| Scanner an/aus | **F5** (im Einsatzfahrzeug) |
| Scanner-Anzeige einfrieren | **Num 5** |
| Fahrzeugakte aus dem Scanner | **Num 6** |
| Notruf absetzen | `/notruf Schüsse an der Tankstelle` (für alle Spieler, höchstens alle 30 Sekunden) |

Alle Tasten kann jeder Spieler in GTA unter Einstellungen → Tastenbelegung → FiveM ändern.

## Einstellungen (`config.lua`)

| Einstellung | Bedeutung |
|---|---|
| `Config.Behoerde` | Kürzel, Name und Leitspruch auf Sperrbildschirm, Startseite und Abzeichen. Hier trägst du den Namen deiner Polizei ein. Das Abzeichen ist ein eigenes Design. Echte Abzeichen oder Wappen sind bewusst nicht enthalten. |
| `Config.Sperrbildschirm` | Sperrbildschirm beim ersten Öffnen nach dem Einloggen (`true`/`false`) |
| `Config.Jobs` | ESX-Jobs, die das Tablet benutzen dürfen (Standard `police` und `sheriff`) |
| `Config.Rechte` | Mindest-Dienstgrad (`job_grade`) für Haftbefehle, Fahndungen, Strafen, Berichte löschen, Einsätze schließen, Ansagen (`AnsageSchreiben`, Standard 3) und Personalverwaltung (`PersonalVerwalten`, Standard 4) |
| `Config.Dienst.Pflicht` | `true`: Abfragen, Berichte usw. erst nach Dienstbeginn |
| `Config.Dienst.MeldungenNurImDienst` | Einsätze, Kartenmarkierungen und Meldungen nur an Beamte im Dienst (Standard `true`) |
| `Config.Dienst.Wechsel` | eigene Aktion bei Dienstbeginn und -ende, z. B. Dienstkleidung (Beispiel in der Datei) |
| `Config.Personal` | Job und Grad nach einer Entlassung (Standard `unemployed`, 0) |
| `Config.Scanner` | Scanner an/aus, automatisch beim Einsteigen, nur Einsatzfahrzeuge (GTA-Klasse 18) plus eigene Modelle, Reichweite vorne/hinten, Winkel, Messintervall, Führerschein-Typen, Position der Anzeige (`mitte-rechts`, `oben-rechts`, `unten-rechts`, `oben-mitte`) und Tasten |
| `Config.Befehl`, `Config.Taste`, `Config.Item` | Befehl, Standardtaste und optional ein Item zum Öffnen |
| `Config.NotrufBefehle`, `Config.NotrufSperre` | Befehle für den Notruf und Sperrzeit zwischen zwei Notrufen |
| `Config.EinsatzBlips` | Einsätze als Markierung auf der Karte |
| `Config.Datenbank` | Tabellen automatisch anlegen, Lizenzen anzeigen (esx_license), Telefonnummer vom Handy-Skript: `Telefonspalte = 'auto'` sucht `users.phone_number`, ein eigener Spaltenname geht auch, `false` schaltet es aus |
| `Config.Bussgeld.Modus` | `'billing'` = Rechnung über esx_billing, `'direkt'` = sofort vom Bankkonto auf das Gesellschaftskonto, `'aus'` = nur ins Strafregister |
| `Config.Haft` | Monate im Katalog in Sekunden umrechnen und dein Gefängnis-Skript aufrufen (Beispiel für esx_jail in der Datei) |
| `Config.Status` | Funkcodes mit Text und Farbe für den Status |
| `Config.BerichtArten` | Auswahl beim Schreiben eines Berichts |
| `Config.Funkcodes`, `Config.Alphabet` | Inhalt des Handbuchs |
| `Config.Bussgelder` | der Bußgeldkatalog: Kategorien mit Delikten, Geld in $ und Haft in Monaten |

Die Strafe wird immer auf dem Server aus dem Katalog berechnet, nicht im Tablet. Ist die Person nicht in der Stadt, landet die Strafe nur im Strafregister.

## Für andere Skripte

Auf dem Server:

```lua
-- Einsatz anlegen, z. B. bei einem Raubüberfall oder einer Alarmanlage
local id = exports.polizei_tablet:NeuerEinsatz({
    titel = 'Ladenraub',
    beschreibung = 'Stiller Alarm im 24/7 an der Grove Street',
    prioritaet = 1,                      -- 1 dringend, 2 normal, 3 niedrig
    coords = vector3(25.7, -1347.3, 29.5),
    strasse = 'Grove Street',
    von = 'Alarmanlage',
})
exports.polizei_tablet:EinsatzSchliessen(id)

-- Wie viele Beamte sind im Dienst? (z. B. Mindestzahl für einen Banküberfall)
local anzahl = exports.polizei_tablet:BeamteImDienst()
local imDienst = exports.polizei_tablet:ImDienst(spielerId)
```

## Sicherheit

- Jede Anfrage prüft der Server: Job, Dienst (falls Pflicht), Dienstgrad und alle Eingaben. Die Datenbank wird nur mit Platzhaltern abgefragt.
- Befördern, Zurückstufen und Entlassen geht nur bei Beamten der eigenen Behörde mit niedrigerem Dienstgrad, nie bei dir selbst und nie über den eigenen Rang hinaus. Jede Änderung steht mit Namen und Datum in der Personalakte.
- Scanner-Abfragen sind auf dem Server gebremst und werden kurz zwischengespeichert. Ändert jemand eine Akte, Fahndung oder einen Haftbefehl, wird der Speicher sofort geleert.
- Texte aus Berichten, Notizen und Ansagen zeigt das Tablet immer als reinen Text an. Fotos in Akten müssen mit `https://` beginnen.

## Dienstzeiten

Dienstbeginn und -ende werden in `mdt_dienstzeiten` gespeichert. Verlässt ein Beamter die Stadt oder wechselt den Job, endet sein Dienst automatisch. Stürzt der Server ab, schließt das Tablet offene Dienste beim nächsten Start zum Zeitpunkt der letzten Rückmeldung (höchstens zwei Minuten Abweichung). Nach einem Neustart des Tablets muss jeder Beamte den Dienst neu beginnen.

## Getestet

- Lua: Syntax aller Dateien mit Lua 5.4 geprüft, ebenso das Auffüllen alter Einstellungen.
- Datenbank: Tabellen wie beim Serverstart zweimal eingespielt, alle 72 Abfragen gegen MariaDB 10.11 mit einer ESX-Testdatenbank ausgeführt, ohne Fehler. Mit echten Daten nachgerechnet: Dienstzeit-Summen (diese Woche, letzte Woche, gesamt), Kennzeichen mit Leerzeichen am Ende, das Schließen offener Dienste nach einem Neustart, die Suche nach Telefonnummern (eingetragen und vom Handy) und das Nachrüsten der Spalte `telefon` in einer Tabelle aus Version 1.
- Oberfläche: alle Apps, Dialoge, Sperrbildschirm, Statusmenü, Dienstwechsel, Benachrichtigungen und die Scanner-Anzeige in Chromium mit Testdaten durchgeklickt, ohne Fehler in der Konsole.
- Auf einem laufenden FiveM-Server ist die Ressource noch nicht getestet. Wenn etwas nicht passt, steht der Fehler mit `[polizei_tablet]` in der Server-Konsole oder mit F8 in der Client-Konsole.

## Schrift

Das Tablet bringt die Schrift Inter mit (auf lateinische Zeichen gekürzt), damit es auf jedem PC gleich aussieht. Inter steht unter der SIL Open Font License 1.1, siehe `html/schrift/OFL.txt`.
