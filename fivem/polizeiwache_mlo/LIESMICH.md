# Polizeiwache (MLO) für FiveM

Freistehende Polizeiwache mit begehbarem Innenraum. Gebäude, Texturen, Schilder und Wappen sind komplett selbst
erstellt (kein echtes Behördenlogo, keine Inhalte aus anderen Spielen oder Mods).

![Außen bei Tag](vorschau/aussen_tag.jpg)

| | |
|---|---|
| ![Nacht](vorschau/aussen_nacht.jpg) | ![Luftbild](vorschau/luftbild.jpg) |
| ![Grundriss ohne Dach](vorschau/grundriss.jpg) | ![Empfang](vorschau/empfang.jpg) |
| ![Flur](vorschau/flur.jpg) | ![Büro](vorschau/buero.jpg) |
| ![Besprechung](vorschau/besprechung.jpg) | ![Umkleide](vorschau/umkleide.jpg) |
| ![Verhör](vorschau/verhoer.jpg) | ![Zellen](vorschau/zellen.jpg) |
| ![Asservaten](vorschau/asservaten.jpg) | |

Die Bilder sind mit Blender gerendert. Im Spiel sieht das Licht anders aus, Formen und Texturen sind aber dieselben.

## Was drin ist

**Gebäude:** 32 × 20 m, Flachdach mit Attika, Klimageräte und Funkantenne auf dem Dach. Über dem Eingang ein
leuchtender Schriftzug „POLIZEI“ und ein eigenes Wappen, darunter ein Vordach mit Strahlern. Davor ein 5 m tiefer
Vorplatz mit Pollern und einem „POLIZEI“-Schild. Seitenausgang an der Ostseite.

**Innen (8 Räume):**

| Raum | Einrichtung |
|---|---|
| Empfang | L-förmiger Tresen mit 2 Arbeitsplätzen, Kundenbildschirm, Wartebereich, Pinnwand, Pflanzen, Hängeschild |
| Büro | 8 Arbeitsplätze mit Bildschirm, Tastatur, Rechner und Stuhl, Aktenschränke, Drucker, Whiteboard |
| Besprechung | Konferenztisch mit 11 Stühlen, großer Bildschirm an einer blauen Wand, Rednerpult |
| Flur | Türschilder über jeder Tür, leuchtendes AUSGANG-Schild, Wappen mit „Schützen und Helfen“, Bank, Feuerlöscher, Schwarzes Brett |
| Umkleide | 31 Spinde, 2 Bänke, Spiegel |
| Verhör | Verhörraum mit Einwegspiegel (von der anderen Seite durchsichtig) und Beobachtungsraum |
| Zellen | 3 Zellen mit Gitter, Pritsche und Edelstahl-WC (Türen stehen offen), Aufnahme mit Tresen, Messwand und Kamera |
| Asservaten | Ausgabetresen, Gitterkäfig mit offenem Tor, Schwerlastregale mit Kartons, Waffenschränke |

**Technik:**
- 35 Lampen innen, 7 Außenleuchten (die gehen nur nachts an, 19 bis 7 Uhr).
- Kollision für Wände, Böden, Decken und alle größeren Möbel. Jeder Raum hat seine eigene Raum-ID.
- 10 Portale (Durchgänge zwischen den Räumen), 2 davon nach draußen (Haupteingang, Seitenausgang).
- Die Außenhülle hat ihre eigene Kollision eingebaut, sie wandert also beim Verschieben mit.
- Größe der Ressource: ca. 3,3 MB.

## Installation

1. Den Ordner `polizeiwache_mlo` nach `resources/` kopieren.
2. In die `server.cfg` schreiben: `ensure polizeiwache_mlo`
3. Server neu starten und neu verbinden.

**Update von Version 1.0 (Absturz `GTA5_b3889.exe+93AFD7`):** Den alten Ordner `polizeiwache_mlo` vorher **komplett
löschen**, nicht nur überschreiben. Einige Dateien heißen jetzt anders, und alte Reste im Ordner `stream/` würden sich
mit den neuen beißen. Danach den Server-Cache leeren (Ordner `cache/` des Servers löschen) und den Server neu starten.

Ursache des Absturzes in 1.0: Die Kollision des Innenraums war dem Spiel nicht als Innenraum-Kollision bekannt.
Version 1.1 meldet sie über eine `_manifest.ymf` an und verweist im MLO darauf. Genau so wurde derselbe Absturz bei
einem anderen MLO-Exporter behoben.

## Wo steht die Wache? (bitte lesen)

Ich kenne dein Grundstück nicht. Deshalb steht die Wache gerade an einem **Platzhalter-Ort** auf dem Flughafengelände
(X -1300, Y -3100, Z 13,05). Dort solltest du sie nicht lassen. Du hast zwei Möglichkeiten:

### A) Position an mich schicken (am einfachsten)

1. Ressource starten und ins Spiel gehen.
2. Stell dich auf die Stelle, an der die **Mitte** des Gebäudes stehen soll.
3. Schau in die Richtung, in die der **Eingang** zeigen soll (meist zur Straße).
4. Im Chat `/wachepos` eingeben. Es erscheint eine Zeile wie
   `Wache: X 123.45  Y -678.90  Z 30.12  Blick 90.0`
5. Diese Zeile schickst du mir. Ich setze die Wache dann genau dorthin und gebe dir die neue Datei.

Platzbedarf: 32 m quer zum Eingang, 20 m tief, dazu 5 m Vorplatz vor dem Eingang. Der Boden muss möglichst **eben**
sein. Kleine Unebenheiten verdeckt der Sockel, der 1 m in den Boden reicht. Wenn der Boden aber im Gebäude höher liegt
als der Fußboden, läuft man drinnen über Hügel aus der normalen Spielwelt.

### B) Selbst verschieben mit CodeWalker

1. CodeWalker öffnen (Weltansicht) und oben auf **Project window** klicken.
2. Im Projektfenster `File → Open Folder...` und den Ordner `stream` wählen. Damit lädt CodeWalker Modelle, Texturen,
   Typen und Karten, und du siehst die Wache auch in CodeWalker. Mit der Maus zu X -1300, Y -3100 fliegen.
3. Es gibt zwei Karten: `pwache_karte.ymap` (Außenhülle) und `pwache_mlo_milo_.ymap` (Innenraum).
   In `pwache_karte.ymap` das Objekt **`pwache_aussen`** auswählen und bei **Position** die neuen Werte eintragen.
4. In `pwache_mlo_milo_.ymap` die MLO-Instanz **`pwache_mlo`** auswählen und **genau dieselbe Position** eintragen.
5. Wenn du drehen willst, aufpassen: CodeWalker speichert die Drehung bei normalen Objekten umgekehrt. Für eine
   Drehung um z. B. 90° trägst du bei `pwache_aussen` **-90** ein und bei `pwache_mlo` **+90**.
6. **Beide** ymaps auswählen und jeweils **Calculate extents** klicken. Ohne diesen Schritt lädt das Spiel die Karten am
   neuen Ort nicht.
7. Beide mit `File → Save Item` speichern und zurück nach `stream/` kopieren (falls du woanders gespeichert hast).
   Die Dateinamen nicht ändern, die `_manifest.ymf` verweist auf `pwache_mlo_milo_`.

Für die Höhe (Z) nimm die Bodenhöhe plus 0,1 m. Dann flimmert der Fußboden nicht mit dem Gelände darunter.

## Ehrliche Hinweise

- **Nicht im Spiel getestet.** Hier läuft kein GTA V. Ich habe alle Dateien mit der Bibliothek von CodeWalker erzeugt
  und danach jede wieder eingelesen und geprüft: Modelle, Kollision, Texturen, Räume, Portale und die Karte sind
  vollständig. Ob im Spiel alles so aussieht wie auf den Bildern, kann ich trotzdem nicht garantieren.
- **Türen:** Die Durchgänge sind offen, es gibt keine Türen zum Öffnen und Schließen. Die kann man später in CodeWalker
  als Objekte in die Durchgänge setzen (z. B. Türen aus dem Spiel); sag Bescheid, wenn ich das machen soll.
- **Fenster** sind Attrappen: Von außen sieht man getöntes Glas, von innen Jalousien bzw. Glasflächen. Man kann nicht
  hindurchsehen. Das ist bei Wachen so gewollt und spart Leistung.
- **Wenn ein Raum von einer Seite unsichtbar ist** (man sieht durch eine Tür ins Leere): Dann zeigt das Portal falsch
  herum. In CodeWalker beim MLO unter *Portals* die Reihenfolge der vier Ecken umdrehen. Sag mir einfach, welche Tür,
  dann mache ich das.
- **Licht drinnen zu dunkel oder zu hell:** Die Lampen stecken in den Raummodellen. Sag mir, welcher Raum, dann
  ändere ich die Stärke. Man kann in CodeWalker pro Raum auch einen „Timecycle“ einstellen (Raumstimmung).
- Das Sollumz-Addon für Blender konnte ich in meiner Umgebung nicht benutzen. Deshalb habe ich einen eigenen Exporter
  geschrieben, der dieselben Formate erzeugt (CodeWalker-XML → GTA-Dateien).

## Dateien

| Datei | Inhalt |
|---|---|
| `stream/pwache_mlo.ytyp` | Typen: 8 Raum-Modelle, Außenhülle, das MLO mit Räumen und Portalen |
| `stream/pwache_karte.ymap` | Platzierung der Außenhülle in der Welt |
| `stream/pwache_mlo_milo_.ymap` | Platzierung des Innenraums (MLO-Instanz) an derselben Stelle |
| `stream/pwache_mlo.ybn` | Kollision des Innenraums mit Raum-IDs (Name muss gleich dem MLO sein) |
| `stream/_manifest.ymf` | Meldet `pwache_mlo.ybn` als Kollision des Innenraums an (ohne sie stürzt das Spiel ab) |
| `stream/pwache_*.ydr` | Modelle: `aussen` und je eins pro Raum (mit Lampen) |
| `stream/pwache_txd.ytd` | Alle 21 Texturen |
| `client.lua` | Befehl `/wachepos` zum Ausmessen der Position |
| `werkzeug/` | Die Skripte, mit denen alles erzeugt wurde (zum Ändern und neu Bauen) |
