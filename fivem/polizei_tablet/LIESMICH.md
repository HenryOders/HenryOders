# Polizei-Tablet für FiveM (ESX)

Ein mobiles Datenterminal (MDT) für Polizeibeamte auf ESX-Servern. Der Beamte holt das Tablet aus der Tasche (mit Animation und Tablet in der Hand) und hat darauf alles, was er im Dienst braucht:

- **Übersicht:** aktive Haftbefehle, Fahndungen, offene Einsätze und Einheiten im Dienst auf einen Blick, dazu die letzten Berichte
- **Personen:** Bürger suchen, Akte mit Notizen, Foto und „gefährlich“-Markierung, Lizenzen, Fahrzeuge, Strafregister, Haftbefehle, Fahndungen und Berichte zur Person
- **Fahrzeuge:** Kennzeichen abfragen, Halter, Modell, „gestohlen“-Meldung, Notizen, Fahndungen
- **Haftbefehle:** ausstellen (mit Delikten aus dem Katalog) und als vollstreckt schließen
- **Fahndungen:** nach Personen oder Fahrzeugen (BOLO) ausschreiben und beenden
- **Berichte:** schreiben (mit Vorlage), beteiligte Personen verknüpfen, suchen, lesen, löschen
- **Bußgelder:** Katalog mit 42 Delikten in fünf Kategorien, Strafrechner (Summe aus Geld und Haft), Strafe verhängen mit Eintrag ins Strafregister, Rechnung oder Abbuchung und optional Haft über dein Gefängnis-Skript
- **Leitstelle:** offene Einsätze mit Priorität, Einsatz annehmen (Wegpunkt wird gesetzt), abschließen oder selbst anlegen. Dazu alle Einheiten mit Rufname und Funkstatus (10-8, 10-97, 10-23 …) und ein Notfallknopf (10-99), der allen Kollegen deinen Standort schickt
- **Notruf für alle Spieler:** `/notruf <Text>` oder `/911 <Text>` erzeugt einen Einsatz am Standort des Anrufers, mit Kartenmarkierung für alle Beamten

Neue Einsätze, Haftbefehle und Fahndungen erscheinen sofort bei allen Beamten, die das Tablet offen haben.

## Installation

1. Den Ordner `polizei_tablet` nach `resources/` kopieren.
2. `sql/polizei_tablet.sql` in deine Datenbank importieren (legt sieben Tabellen `mdt_…` an; an den ESX-Tabellen ändert sich nichts).
3. In der `server.cfg` nach `oxmysql` und `es_extended` eintragen:

   ```
   ensure oxmysql
   ensure es_extended
   ensure polizei_tablet
   ```

4. `config.lua` anpassen (siehe unten) und den Server neu starten.

Voraussetzungen: ESX Legacy und oxmysql. Für Rechnungen `esx_billing`, für das direkte Abbuchen `esx_addonaccount`, für Lizenzen `esx_license`. Die Spielernamen kommen aus den Spalten `firstname` und `lastname` der Tabelle `users`, wie esx_identity sie anlegt.

## Bedienung

| Was | Wie |
|---|---|
| Tablet öffnen | Taste **F7** oder `/tablet`. Jeder Spieler kann die Taste in den GTA-Einstellungen unter Tastenbelegung → FiveM ändern. |
| Tablet schließen | **Esc** oder das ✕ oben rechts |
| Notruf absetzen | `/notruf Schüsse an der Tankstelle` oder `/911 …` (für alle Spieler, höchstens alle 30 Sekunden) |
| Einsatz annehmen | Leitstelle → **Annehmen**: Wegpunkt wird gesetzt, dein Status springt auf 10-97 |
| Notfall | roter Knopf **10-99** oben im Tablet |

## Einstellungen (`config.lua`)

| Einstellung | Bedeutung |
|---|---|
| `Config.Behoerde` | Kürzel, Name und Leitspruch oben im Tablet und auf dem Abzeichen. Hier trägst du den Namen deiner Polizei ein, zum Beispiel deines Servers. Das Abzeichen ist ein eigenes Design. Echte Abzeichen oder Wappen sind bewusst nicht enthalten. |
| `Config.Jobs` | ESX-Jobs, die das Tablet benutzen dürfen (Standard `police` und `sheriff`) |
| `Config.Rechte` | Mindest-Dienstgrad (job_grade) für Haftbefehle, Fahndungen, Strafen, Löschen von Berichten und Abschließen von Einsätzen |
| `Config.Befehl`, `Config.Taste` | Befehl und Standardtaste zum Öffnen |
| `Config.Item` | Name eines Items, das das Tablet öffnet (z. B. `'police_tablet'`), oder `nil` |
| `Config.NotrufBefehle`, `Config.NotrufSperre` | Befehle für den Notruf und Sperrzeit zwischen zwei Notrufen |
| `Config.EinsatzBlips` | Einsätze als blinkende Markierung auf der Karte der Beamten |
| `Config.Datenbank.Lizenzen` | Lizenzen aus `user_licenses` anzeigen (esx_license) |
| `Config.Datenbank.Telefonspalte` | Spalte in `users` mit der Telefonnummer, falls dein Handy-Skript eine hat (z. B. `'phone_number'`) |
| `Config.Bussgeld.Modus` | `'billing'` = Rechnung über esx_billing, `'direkt'` = sofort vom Bankkonto auf das Gesellschaftskonto, `'aus'` = nur ins Strafregister |
| `Config.Haft` | Monate im Katalog in Sekunden umrechnen und dein Gefängnis-Skript aufrufen (Beispiel für esx_jail steht auskommentiert in der Datei) |
| `Config.Status` | Funkcodes mit Text und Farbe |
| `Config.BerichtArten` | Auswahl beim Schreiben eines Berichts |
| `Config.Bussgelder` | der Bußgeldkatalog: Kategorien mit Delikten, Geld in $ und Haft in Monaten |

Die Strafe wird immer auf dem Server aus dem Katalog berechnet, nicht im Tablet. Ist die Person nicht in der Stadt, landet die Strafe nur im Strafregister.

## Für andere Skripte

Andere Ressourcen (z. B. Raubüberfälle oder Alarmanlagen) können auf dem Server Einsätze anlegen:

```lua
local id = exports.polizei_tablet:NeuerEinsatz({
    titel = 'Ladenraub',
    beschreibung = 'Stiller Alarm im 24/7 an der Grove Street',
    prioritaet = 1,                      -- 1 dringend, 2 normal, 3 niedrig
    coords = { x = 25.7, y = -1347.3, z = 29.5 },
    strasse = 'Grove Street',
    von = 'Alarmanlage',
})
exports.polizei_tablet:EinsatzSchliessen(id)
```

## Sicherheit

- Jede Anfrage prüft der Server: Job, Dienstgrad und alle Eingaben (Länge, Zahlenbereiche, bekannte Delikt-Nummern). Die Datenbank wird nur mit Platzhaltern abgefragt.
- Texte aus Berichten und Notizen zeigt das Tablet immer als reinen Text an, eingeschleustes HTML wird nicht ausgeführt.
- Fotos in Akten müssen mit `https://` beginnen.

## Getestet

- Lua: Syntax aller Dateien mit Lua 5.4 geprüft.
- Datenbank: Schema und alle 40 Abfragen gegen MariaDB 10.11 mit einer ESX-Testdatenbank ausgeführt, ohne Fehler.
- Oberfläche: alle Seiten in Chromium mit Testdaten durchgeklickt (Suche, Akten, Strafrechner, Dialoge, Leitstelle), ohne Fehler in der Konsole.
- Auf einem laufenden FiveM-Server ist die Ressource noch nicht getestet. Wenn etwas nicht passt, steht der Fehler mit `[polizei_tablet]` in der Server-Konsole oder mit F8 in der Client-Konsole.
