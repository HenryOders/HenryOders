"""Erzeugt alle Texturen der Polizeiwache prozedural (kachelbar) und speichert sie als DDS (fuer GTA) und PNG (fuer Vorschau).
Ausgabe: xml/pwache_txd/*.dds, png/*.png, texturen.json (Formate, Farbatlas, Schilder-Atlas)"""
import json
import os
import sys

import numpy as np

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER)
from dds import dds_schreiben  # noqa: E402
from png import png_schreiben  # noqa: E402

DDS_ORDNER = os.path.join(HIER, 'xml', 'pwache_txd')
PNG_ORDNER = os.path.join(HIER, 'png')
os.makedirs(DDS_ORDNER, exist_ok=True)
os.makedirs(PNG_ORDNER, exist_ok=True)
SCHRIFT = np.load(os.path.join(HIER, 'schrift.npz'))


# ------------------------------------------------------------------------------------------------ Hilfen
def rauschen(n, sx, sy=None, seed=0, m=None):
    """Kachelbares Rauschen (Mittel 0, Std 1). sx/sy: Strukturgroesse in Pixeln je Achse."""
    sy = sx if sy is None else sy
    m = n if m is None else m
    r = np.random.default_rng(seed)
    w = r.standard_normal((m, n))
    fy = np.fft.fftfreq(m)[:, None]
    fx = np.fft.fftfreq(n)[None, :]
    filt = np.exp(-((fx * sx) ** 2 + (fy * sy) ** 2) * (2 * np.pi) ** 2 / 2)
    out = np.real(np.fft.ifft2(np.fft.fft2(w) * filt))
    return (out - out.mean()) / (out.std() + 1e-9)


def farbe(h, w, rgb):
    b = np.zeros((h, w, 3), np.float32)
    b[:] = np.array(rgb, np.float32)
    return b


def mischen(bild, maske, rgb):
    maske = np.clip(maske, 0, 1)[..., None]
    return bild * (1 - maske) + np.array(rgb, np.float32) * maske


def skalieren(maske, hoehe):
    """Maske (h, w) auf neue Hoehe bringen (bilinear, Seitenverhaeltnis bleibt)."""
    h, w = maske.shape
    nh, nw = hoehe, max(1, int(round(w * hoehe / h)))
    ys = (np.arange(nh) + 0.5) * h / nh - 0.5
    xs = (np.arange(nw) + 0.5) * w / nw - 0.5
    y0 = np.clip(np.floor(ys).astype(int), 0, h - 1)
    x0 = np.clip(np.floor(xs).astype(int), 0, w - 1)
    y1, x1 = np.clip(y0 + 1, 0, h - 1), np.clip(x0 + 1, 0, w - 1)
    fy, fx = (ys - y0)[:, None], (xs - x0)[None, :]
    # erst mit Flaechenmittel verkleinern, damit nichts flimmert
    faktor = max(1, int(h / nh))
    if faktor > 1:
        k = maske[:h - h % faktor, :w - w % faktor].reshape(h // faktor, faktor, w // faktor, faktor).mean((1, 3))
        return skalieren(k, hoehe)
    a, b, c, d = maske[y0][:, x0], maske[y0][:, x1], maske[y1][:, x0], maske[y1][:, x1]
    return a * (1 - fy) * (1 - fx) + b * (1 - fy) * fx + c * fy * (1 - fx) + d * fy * fx


def _zuschneiden(m):
    zeilen = np.where(m.max(1) > 0.05)[0]
    spalten = np.where(m.max(0) > 0.05)[0]
    return m[max(zeilen[0] - 2, 0):zeilen[-1] + 3, max(spalten[0] - 2, 0):spalten[-1] + 3]


# Versalhoehe in Pixeln der Rohmasken (alle mit gleicher Aufloesung gerendert) - gemessen an einem Wort ohne Umlaut
KAPPE_ROH = _zuschneiden(SCHRIFT['maske_EMPFANG']).shape[0] - 4


def text_maske(text, kappe_px):
    """Maske eines Textes, so skaliert, dass Grossbuchstaben kappe_px hoch sind (Umlaute ragen darueber hinaus).
    Unterkante der Maske = Grundlinie (keiner der Texte hat Unterlaengen)."""
    m = _zuschneiden(SCHRIFT['maske_' + text])
    return skalieren(m, max(1, int(round(m.shape[0] * kappe_px / KAPPE_ROH))))


def einsetzen(bild, maske, y, x, rgb):
    h, w = maske.shape
    bereich = bild[y:y + h, x:x + w]
    bild[y:y + h, x:x + w] = mischen(bereich, maske[:bereich.shape[0], :bereich.shape[1]], rgb)


TEXTUREN = {}


def speichern(name, bild, alpha=None):
    rgb = np.clip(bild, 0, 255).astype(np.uint8)
    h, w = rgb.shape[:2]
    rgba = np.dstack([rgb, np.full((h, w), 255, np.uint8) if alpha is None else np.clip(alpha, 0, 255).astype(np.uint8)])
    breite, hoehe, mips, fmt = dds_schreiben(os.path.join(DDS_ORDNER, name + '.dds'), rgba, mit_alpha=alpha is not None)
    png_schreiben(os.path.join(PNG_ORDNER, name + '.png'), rgba)
    TEXTUREN[name] = dict(name=name, breite=breite, hoehe=hoehe, mips=mips, format=fmt, datei=name + '.dds')
    print(f'{name:18s} {breite}x{hoehe} {fmt} {mips} Mipmaps')


# ------------------------------------------------------------------------------------------------ Boeden
def fliesen():
    n, k = 1024, 4                      # 4 x 4 Fliesen (je 60 cm), Textur = 2,4 m
    f = n // k
    b = farbe(n, n, (206, 206, 201))
    y, x = np.mgrid[0:n, 0:n]
    r = np.random.default_rng(3)
    ton = r.normal(0, 3.5, (k, k))
    b += ton[y // f, x // f][..., None]
    b += rauschen(n, 1.2, seed=1)[..., None] * 5 + rauschen(n, 40, seed=2)[..., None] * 3
    punkte = (r.random((n, n)) > 0.996).astype(np.float32)
    b = mischen(b, punkte * 0.6, (150, 150, 148))
    fx, fy = x % f, y % f
    fuge = ((fx < 3) | (fx > f - 4) | (fy < 3) | (fy > f - 4)).astype(np.float32)
    rand = np.exp(-np.minimum(np.minimum(fx, f - 1 - fx), np.minimum(fy, f - 1 - fy)) / 6.0) * 0.25
    b = b * (1 - rand[..., None] * 0.15)
    b = mischen(b, fuge, (138, 138, 134))
    speichern('pwache_fliesen', b)


def teppich():
    n, k = 512, 4                        # Teppichfliesen 50 cm, Textur = 2 m
    f = n // k
    y, x = np.mgrid[0:n, 0:n]
    b = farbe(n, n, (66, 75, 90))
    fein = rauschen(n, 0.7, seed=4)
    streifen_h = np.sin(y * 1.9) * 0.5 + rauschen(n, 0.6, 3.5, seed=5) * 0.5
    streifen_v = np.sin(x * 1.9) * 0.5 + rauschen(n, 3.5, 0.6, seed=6) * 0.5
    schach = ((x // f + y // f) % 2).astype(np.float32)
    b += (fein * 7 + (streifen_h * schach + streifen_v * (1 - schach)) * 5)[..., None]
    b += rauschen(n, 50, seed=7)[..., None] * 4
    naht = (((x % f) < 1) | ((y % f) < 1)).astype(np.float32) * 0.35
    b = mischen(b, naht, (50, 56, 68))
    speichern('pwache_teppich', b)


def beton():
    n = 1024                              # Textur = 4 m
    b = farbe(n, n, (172, 172, 168))
    b += rauschen(n, 90, seed=8)[..., None] * 9 + rauschen(n, 18, seed=9)[..., None] * 4
    b += rauschen(n, 1.0, seed=10)[..., None] * 4
    flecken = np.clip(rauschen(n, 40, seed=11) - 1.6, 0, 1)
    b = mischen(b, flecken * 0.35, (135, 133, 128))
    r = np.random.default_rng(12)
    poren = (r.random((n, n)) > 0.997).astype(np.float32)
    b = mischen(b, poren * 0.5, (120, 120, 118))
    speichern('pwache_beton', b)


def pflaster():
    n = 512                               # Textur = 2 m, Steine 20 x 10 cm im Verband
    y, x = np.mgrid[0:n, 0:n]
    sh, sw = n // 20, n // 10              # 10 cm hoch, 20 cm breit
    reihe = y // sh
    xv = (x + (reihe % 2) * sw // 2) % n
    stein_id = reihe * 100 + xv // sw
    r = np.random.default_rng(13)
    ton = r.normal(0, 7, 4000)
    b = farbe(n, n, (168, 162, 152)) + ton[stein_id % 4000][..., None]
    b += rauschen(n, 1.0, seed=14)[..., None] * 5
    fuge = (((y % sh) < 2) | ((xv % sw) < 2)).astype(np.float32)
    b = mischen(b, fuge, (95, 92, 88))
    speichern('pwache_pflaster', b)


# ------------------------------------------------------------------------------------------------ Waende und Decken
def putz():
    n = 512
    b = farbe(n, n, (231, 229, 223)) + rauschen(n, 1.2, seed=15)[..., None] * 2.5 + rauschen(n, 40, seed=16)[..., None] * 2
    speichern('pwache_putz', b)
    g = farbe(n, n, (118, 122, 128)) + rauschen(n, 1.2, seed=17)[..., None] * 3 + rauschen(n, 40, seed=18)[..., None] * 3
    speichern('pwache_putz_grau', g)


def decke():
    n, k = 512, 2                         # 2 x 2 Platten (60 cm), Textur = 1,2 m
    f = n // k
    y, x = np.mgrid[0:n, 0:n]
    b = farbe(n, n, (236, 236, 233)) + rauschen(n, 0.8, seed=19)[..., None] * 3
    r = np.random.default_rng(20)
    loecher = (r.random((n, n)) > 0.985).astype(np.float32) * 0.5
    b = mischen(b, loecher, (205, 205, 200))
    fx, fy = x % f, y % f
    schiene = ((fx < 5) | (fx > f - 6) | (fy < 5) | (fy > f - 6)).astype(np.float32)
    b = mischen(b, schiene, (214, 215, 216))
    kante = ((fx == 5) | (fy == 5)).astype(np.float32) * 0.4
    b = mischen(b, kante, (180, 180, 178))
    speichern('pwache_decke', b)


def licht():
    n = 256
    y, x = np.mgrid[0:n, 0:n] / (n - 1)
    rand = np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y))
    b = farbe(n, n, (255, 252, 242))
    b *= (0.9 + 0.1 * np.clip(rand * 8, 0, 1))[..., None]
    rahmen = (rand < 0.035).astype(np.float32)
    b = mischen(b, rahmen, (205, 205, 200))
    speichern('pwache_licht', b)


def fassade():
    n = 1024                               # Textur = 3 m x 3 m, Platten 3 m x 1,5 m
    y, x = np.mgrid[0:n, 0:n]
    b = farbe(n, n, (201, 197, 187))
    b += rauschen(n, 70, seed=21)[..., None] * 6 + rauschen(n, 6, seed=22)[..., None] * 3
    b += rauschen(n, 1.0, seed=23)[..., None] * 4
    laeufe = np.clip(rauschen(n, 3, 120, seed=24) - 1.2, 0, 1) * 0.25   # senkrechte Schmutzlaeufe
    b = mischen(b, laeufe, (160, 156, 148))
    fuge = ((x % n < 5) | (y % (n // 2) < 5)).astype(np.float32)
    b = mischen(b, fuge, (120, 118, 112))
    speichern('pwache_fassade', b)
    s = farbe(512, 512, (72, 74, 77)) + rauschen(512, 1.0, seed=25)[..., None] * 8 + rauschen(512, 30, seed=26)[..., None] * 5
    speichern('pwache_sockel', s)


def dach():
    n = 512
    r = np.random.default_rng(27)
    b = farbe(n, n, (118, 118, 115)) + rauschen(n, 0.6, seed=28)[..., None] * 16 + rauschen(n, 25, seed=29)[..., None] * 5
    hell = (rauschen(n, 1.4, seed=30) > 1.3).astype(np.float32) * 0.5
    b = mischen(b, hell, (165, 163, 158))
    del r
    speichern('pwache_dach', b)


# ------------------------------------------------------------------------------------------------ Materialien
def holz():
    n = 1024                               # Textur = 1 m
    y, x = np.mgrid[0:n, 0:n]
    verzug = rauschen(n, 60, 200, seed=31) * 14
    jahre = np.sin((y + verzug) * 2 * np.pi / 22.0)
    fein = rauschen(n, 40, 0.8, seed=32)
    b = farbe(n, n, (186, 146, 102))
    b += (jahre * 9 + fein * 6)[..., None] * np.array([1.0, 0.85, 0.6])
    b += rauschen(n, 120, seed=33)[..., None] * 5
    speichern('pwache_holz', b)


def metall():
    n = 512
    b = farbe(n, n, (166, 170, 175))
    b += rauschen(n, 80, 0.5, seed=34)[..., None] * 7 + rauschen(n, 30, seed=35)[..., None] * 3
    speichern('pwache_metall', b)


ATLAS_FARBEN = [
    ('navy', (26, 41, 76)), ('dunkelgrau', (56, 59, 63)), ('schwarz', (24, 25, 27)), ('weiss', (238, 238, 236)),
    ('gold', (199, 158, 60)), ('gruen', (64, 118, 58)), ('notgruen', (18, 128, 70)), ('rot', (168, 36, 36)),
    ('hellgrau', (190, 192, 195)), ('blau', (45, 95, 165)), ('beige', (182, 170, 148)), ('orange', (220, 118, 40)),
    ('braun', (108, 74, 46)), ('edelstahl', (176, 179, 183)), ('stoff', (34, 39, 54)), ('gelb', (226, 196, 40)),
]
ATLAS = {}


def farbatlas():
    n, k = 512, 4
    f = n // k
    b = farbe(n, n, (0, 0, 0))
    for i, (name, rgb) in enumerate(ATLAS_FARBEN):
        zy, zx = i // k, i % k
        b[zy * f:(zy + 1) * f, zx * f:(zx + 1) * f] = rgb
        ATLAS[name] = [(zx + 0.5) / k, 1 - (zy + 0.5) / k]
    b += rauschen(n, 1.0, seed=36)[..., None] * 2
    speichern('pwache_farben', b)


def bildschirm():
    n = 512
    y, x = np.mgrid[0:n, 0:n]
    b = farbe(n, n, (14, 24, 44)) + (y / n * 10)[..., None]
    b[0:46] = (28, 52, 100)
    b[10:36, 14:200] = (60, 95, 160)
    b[60:n - 14, 14:150] = (22, 36, 64)                 # Seitenleiste
    for i in range(8):
        b[78 + i * 44:104 + i * 44, 26:138] = (52, 96, 190) if i == 1 else (36, 56, 96)
    for i in range(4):                                  # Kacheln
        x0 = 170 + i * 82
        b[64:130, x0:x0 + 72] = (30, 48, 86)
        b[78:94, x0 + 10:x0 + 40] = (230, 236, 245)
    for i in range(7):                                  # Listenzeilen
        y0 = 150 + i * 46
        b[y0:y0 + 36, 170:n - 18] = (26, 42, 76)
        b[y0 + 10:y0 + 18, 184:184 + 120 + (i * 37) % 140] = (200, 214, 235)
        b[y0 + 22:y0 + 27, 184:184 + 80 + (i * 53) % 90] = (110, 130, 170)
    b[150 + 46 * 2:150 + 46 * 2 + 36, n - 90:n - 30] = (170, 50, 50)
    speichern('pwache_bildschirm', b)


def jalousie():
    n = 512
    y, x = np.mgrid[0:n, 0:n]
    lamelle = y % 24
    b = farbe(n, n, (226, 228, 230))
    b *= (0.86 + 0.14 * np.sin(lamelle / 24 * np.pi))[..., None]
    b = mischen(b, (lamelle < 2).astype(np.float32) * 0.6, (150, 152, 158))
    b *= (1.06 - y / n * 0.12)[..., None]
    b += rauschen(n, 1.0, seed=37)[..., None] * 2
    speichern('pwache_jalousie', b)


def glas():
    n = 512
    y, x = np.mgrid[0:n, 0:n] / n
    b = farbe(n, n, (0, 0, 0))
    b[..., 0] = 52 + 48 * (1 - y)
    b[..., 1] = 66 + 56 * (1 - y)
    b[..., 2] = 82 + 70 * (1 - y)
    streif = np.clip(np.sin((x * 3 + y * 1.4) * np.pi) ** 24, 0, 1) * 0.35
    b = mischen(b, streif, (210, 225, 240))
    speichern('pwache_glas', b)


def messwand():
    n = 1024                              # deckt 1,0 m Hoehe ab (1,3 m bis 2,3 m), 0,9 m Breite
    b = farbe(n, n, (214, 216, 218)) + rauschen(n, 1.0, seed=38)[..., None] * 2
    pro_cm = n / 100.0
    for cm in range(0, 101, 2):
        y = int(n - 1 - cm * pro_cm)
        dicke = 5 if cm % 10 == 0 else 2
        laenge = n if cm % 10 == 0 else n // 6
        b[max(y - dicke // 2, 0):y + dicke // 2 + 1, :laenge] = (40, 44, 50)
        if cm % 10 == 0:
            b[max(y - dicke // 2, 0):y + dicke // 2 + 1, n - n // 6:] = (40, 44, 50)
    for wert in (150, 160, 170, 180, 190, 200):
        cm = wert - 130
        y = int(n - 1 - cm * pro_cm)
        m = text_maske(str(wert), 40)
        einsetzen(b, m, y - 10 - m.shape[0], n // 2 - m.shape[1] // 2, (30, 34, 40))
    speichern('pwache_messwand', b)


def pinnwand():
    n = 512
    r = np.random.default_rng(39)
    b = farbe(n, n, (166, 122, 78)) + rauschen(n, 0.8, seed=40)[..., None] * 14 + rauschen(n, 12, seed=41)[..., None] * 6
    for i in range(9):
        w, h = r.integers(90, 150), r.integers(110, 170)
        x0, y0 = r.integers(10, n - w - 10), r.integers(10, n - h - 10)
        papier = (246, 246, 240) if i % 3 else (240, 228, 120)
        b[y0 + 4:y0 + h + 4, x0 + 4:x0 + w + 4] *= 0.7
        b[y0:y0 + h, x0:x0 + w] = papier
        for z in range(y0 + 18, y0 + h - 12, 12):
            b[z:z + 4, x0 + 10:x0 + 10 + r.integers(w // 3, w - 20)] = (120, 124, 130)
        b[y0 + 4:y0 + 12, x0 + w // 2 - 4:x0 + w // 2 + 4] = (200, 40, 40)
    speichern('pwache_pinnwand', b)


def karton():
    n = 256
    b = farbe(n, n, (176, 136, 88)) + rauschen(n, 1.0, 6, seed=42)[..., None] * 6 + rauschen(n, 30, seed=43)[..., None] * 4
    b[:, n // 2 - 18:n // 2 + 18] = (196, 160, 110)
    b[40:70, 30:110] = (240, 240, 235)
    b[48:52, 38:100] = (90, 90, 90)
    b[58:62, 38:80] = (90, 90, 90)
    speichern('pwache_karton', b)


SCHILDER = {}


def schilder():
    """Schilder-Atlas: 16 Zeilen je 64 px, weisse Schrift auf Grund. Speichert UV-Rechtecke je Schild."""
    n, zh = 1024, 64
    b = farbe(n, n, (26, 41, 76))
    eintraege = [
        ('EMPFANG', None), ('BÜRO', None), ('BESPRECHUNG', None), ('UMKLEIDE', None), ('VERHÖR', None), ('ZELLEN', None),
        ('ASSERVATEN', None), ('ZELLE 1', None), ('ZELLE 2', None), ('ZELLE 3', None), ('NUR PERSONAL', (150, 32, 32)),
        ('AUSGANG', (16, 122, 66)), ('Schützen und Helfen', None), ('WACHE', None), ('KEIN ZUTRITT', (150, 32, 32)),
        ('POLIZEI', None),
    ]
    for i, (text, grund) in enumerate(eintraege):
        y0 = i * zh
        if grund:
            b[y0:y0 + zh] = grund
        m = text_maske(text, 30)
        rand = 18
        einsetzen(b, m, y0 + (zh + 30) // 2 - m.shape[0], rand, (250, 250, 250))
        breite = m.shape[1] + 2 * rand
        b[y0:y0 + 2, :breite] = (200, 205, 215)          # feine Kante oben/unten
        b[y0 + zh - 2:y0 + zh, :breite] = (200, 205, 215)
        SCHILDER[text] = [0.0, 1 - (y0 + zh) / n, breite / n, 1 - y0 / n, breite / zh]
    speichern('pwache_schilder', b)


for f in (fliesen, teppich, beton, pflaster, putz, decke, licht, fassade, dach, holz, metall, farbatlas, bildschirm, jalousie, glas,
          messwand, pinnwand, karton, schilder):
    f()

with open(os.path.join(HIER, 'texturen.json'), 'w', encoding='utf-8') as d:
    json.dump(dict(texturen=TEXTUREN, atlas=ATLAS, schilder=SCHILDER), d, ensure_ascii=False, indent=1)

print(len(TEXTUREN), 'Texturen, DDS gesamt', sum(os.path.getsize(os.path.join(DDS_ORDNER, t['datei'])) for t in TEXTUREN.values()) // 1024, 'KB')
