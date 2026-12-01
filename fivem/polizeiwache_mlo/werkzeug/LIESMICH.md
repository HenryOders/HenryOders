# Werkzeug: Polizeiwache neu bauen

Mit diesen Skripten ist die Wache entstanden. Du brauchst sie nur, wenn du etwas am Gebäude ändern oder die Position
neu setzen willst. Für den Server reicht der Ordner `stream/`.

## Was wofür ist

| Datei | Aufgabe |
|---|---|
| `texturen.py` | Erzeugt alle 21 Texturen (DDS für GTA, PNG zum Ansehen) und `texturen.json` |
| `wache.py` | Das Gebäude: Räume, Möbel, Lampen, Kollision, Portale, Außenhülle; schreibt CodeWalker-XML nach `xml/` |
| `gta_xml.py` | Schreibt die XML-Formate (ydr, ybn, ytd, ytyp, ymap) und die `_manifest.ymf` (als `.ymf.pso.xml`) |
| `dds.py`, `png.py`, `pngio.py` | Bilddateien schreiben/lesen |
| `schrift.py` | Rendert Schrift für Schilder und den 3D-Schriftzug mit Blender (Ergebnis liegt schon in `schrift.npz`) |
| `cwkonverter/` | Kleines .NET-Programm: XML → GTA-Dateien und Prüfung durch Wiedereinlesen (nutzt CodeWalker.Core) |
| `normalen_test.py` | Prüft, ob alle Wände in den Raum und die Fassade nach außen zeigen |
| `kollision_test.py` | Prüft rechnerisch: Boden in jedem Raum lückenlos (mit richtiger Raum-ID), alle Durchgänge frei |
| `weg_test.py` | Prüft, ob eine Spielfigur vom Vorplatz aus alle Räume, Zellen und das Lager erreicht |
| `vorschau.py` | Vorschaubilder mit Blender (Cycles) |

## Neu bauen

Voraussetzungen: Python 3 mit `numpy` und `etcpak`, .NET 8 SDK. Blender als Python-Modul (`bpy`) nur für
`schrift.py` und `vorschau.py`.

```bash
python texturen.py                    # Texturen -> xml/pwache_txd/, png/, texturen.json
python wache.py                       # Gebaeude -> xml/*.xml
python normalen_test.py               # sollte "Fehler gesamt: 0" melden
python kollision_test.py              # ebenso
python weg_test.py                    # ebenso

git clone https://github.com/dexyfex/CodeWalker codewalker
dotnet build -c Release cwkonverter
cwkonverter/bin/Release/net8.0/cwkonverter konvert xml bin
cp xml/namen.txt bin/ && cwkonverter/bin/Release/net8.0/cwkonverter pruefe bin
cp bin/*.ydr bin/*.ybn bin/*.ytd bin/*.ytyp bin/*.ymap bin/_manifest.ymf ../stream/
```

## Position ändern

In `wache.py` oben:

```python
WELT_POS = (-1300.0, -3100.0, 13.05)   # X, Y, Hoehe des Innenbodens (Bodenhoehe + 0,1)
WELT_RICHTUNG = 0.0                    # Drehung in Grad; aus /wachepos: Blick + 180
```

Danach `python wache.py`, umwandeln und die beiden Karten `pwache_karte.ymap` und `pwache_mlo_milo_.ymap` nach
`stream/` kopieren.
