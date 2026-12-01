"""Polizeiwache als MLO: Geometrie aller Raeume und der Aussenhuelle, Licht, Kollision, Portale -> CodeWalker-XML.

Lokale Koordinaten: Ursprung = Gebaeudemitte auf Hoehe des Innenbodens (z = 0), Haupteingang an der Suedseite (-y).
Aussenmass 32 x 20 m, Raumhoehe 3,2 m, Flachdach mit Attika bis 4,3 m.
"""
import json
import math
import os
import sys

import numpy as np

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER)
import gta_xml as gx  # noqa: E402

XML = os.path.join(HIER, 'xml')
META = json.load(open(os.path.join(HIER, 'texturen.json'), encoding='utf-8'))
ATLAS, SCHILDER, TEXTUREN = META['atlas'], META['schilder'], META['texturen']
SCHRIFT = np.load(os.path.join(HIER, 'schrift.npz'))

PRAEFIX = 'pwache_'
TXD = PRAEFIX + 'txd'
MLO_NAME = PRAEFIX + 'mlo'                # MLO-Archetyp = Name der Innenraum-Kollision (.ybn) = Name der Typdatei (.ytyp)
YTYP_NAME = MLO_NAME
YMAP_NAME = PRAEFIX + 'karte'              # Karte mit der Aussenhuelle
MILO_NAME = MLO_NAME + '_milo_'            # Karte nur mit der MLO-Instanz (im _manifest.ymf als INTERIOR_DATA angemeldet)
RAUM_TIMECYCLE = 'int_gasstation'          # Innenraum-Lichtstimmung aus dem Spiel
RAUM_FLAGS = 96
PORTAL_FLAGS_AUSSEN = 8192                 # Durchgang nach draussen ("Use Light Bleed")
H = 3.2                                  # lichte Raumhoehe
Z = np.array([0.0, 0.0, 1.0])
VOLL_UV = [(0, 0), (1, 0), (1, 1), (0, 1)]

# Platzhalter-Position in der Welt (Hoehe = Innenboden). Siehe LIESMICH: in CodeWalker verschieben oder Koordinaten schicken.
WELT_POS = (-1300.0, -3100.0, 13.05)
WELT_RICHTUNG = 0.0                      # Grad, gegen den Uhrzeigersinn um z

# Nachtbeleuchtung aussen: 19 bis 6 Uhr
NACHT = sum(1 << h for h in list(range(0, 7)) + list(range(19, 24)))

# ---------------------------------------------------------------------------------------------------- Grundriss
AX0, AX1, AY0, AY1 = -16.0, 16.0, -10.0, 10.0        # Aussenkante
IX0, IX1, IY0, IY1 = -15.7, 15.7, -9.7, 9.7          # Innenkante der Aussenwaende (Wand 30 cm)
VY, FY, HY = (IY0, -1.65), (-1.5, 1.0), (1.15, IY1)  # vordere Raeume, Flur, hintere Raeume (Innenwaende 15 cm)
RAEUME = {
    1: ('eingang', (IX0, -6.15), VY),
    2: ('buero', (-6.0, 6.85), VY),
    3: ('besprechung', (7.0, IX1), VY),
    4: ('flur', (IX0, IX1), FY),
    5: ('umkleide', (IX0, -10.15), HY),
    6: ('verhoer', (-10.0, -5.65), HY),
    7: ('zellen', (-5.5, 6.85), HY),
    8: ('asservaten', (7.0, IX1), HY),
}
# Durchgaenge: achse = Richtung der Wandnormalen (0 = x, 1 = y), wand = Lage der Wand auf dieser Achse,
# w = Bereich entlang der Wand, h = Hoehe, laibung = Raum, der die Leibung (Wandstaerke) zeichnet
TUEREN = [
    dict(von=1, nach=0, achse=1, wand=(AY0, IY0), w=(-12.15, -9.75), h=2.6, laibung=1),   # Haupteingang
    dict(von=4, nach=0, achse=0, wand=(IX1, AX1), w=(-0.85, 0.35), h=2.2, laibung=4),     # Seitenausgang
    dict(von=1, nach=4, achse=1, wand=(-1.65, -1.5), w=(-8.6, -7.4), h=2.2, laibung=4),
    dict(von=1, nach=2, achse=0, wand=(-6.15, -6.0), w=(-3.3, -2.1), h=2.2, laibung=1),
    dict(von=2, nach=4, achse=1, wand=(-1.65, -1.5), w=(1.0, 2.2), h=2.2, laibung=4),
    dict(von=3, nach=4, achse=1, wand=(-1.65, -1.5), w=(10.0, 11.2), h=2.2, laibung=4),
    dict(von=5, nach=4, achse=1, wand=(1.0, 1.15), w=(-13.5, -12.3), h=2.2, laibung=4),
    dict(von=6, nach=4, achse=1, wand=(1.0, 1.15), w=(-8.6, -7.4), h=2.2, laibung=4),
    dict(von=7, nach=4, achse=1, wand=(1.0, 1.15), w=(-0.2, 1.4), h=2.2, laibung=4),
    dict(von=8, nach=4, achse=1, wand=(1.0, 1.15), w=(10.0, 11.2), h=2.2, laibung=4),
]
# Fenster (nur Attrappen: aussen getoentes Glas, innen Jalousie bzw. Glas): Fassadenseite, Bereich, Bruestung, Sturz
FENSTER = [
    ('s', -15.0, -13.0, 0.9, 2.5), ('s', -8.9, -6.9, 0.9, 2.5),
    ('s', -4.4, -2.4, 0.9, 2.5), ('s', -0.6, 1.4, 0.9, 2.5), ('s', 3.2, 5.2, 0.9, 2.5),
    ('s', 8.2, 10.2, 0.9, 2.5), ('s', 12.4, 14.4, 0.9, 2.5),
    ('w', -7.6, -5.6, 0.9, 2.5), ('w', 5.0, 7.0, 2.05, 2.6),
    ('n', -14.4, -12.4, 2.05, 2.6), ('n', -4.3, -2.7, 2.1, 2.6), ('n', -0.2, 1.4, 2.1, 2.6), ('n', 3.9, 5.5, 2.1, 2.6),
    ('o', -9.0, -7.4, 0.9, 2.5),
]

# ---------------------------------------------------------------------------------------------------- Materialien
# t: Textur (ohne Praefix), g: Kachelgroesse in m fuer die Weltprojektion, k: Kollisionsmaterial, e: Leuchtkraft (emissive)
MAT = {
    'fliesen': dict(t='fliesen', g=2.4, k='CERAMIC'),
    'teppich': dict(t='teppich', g=2.0, k='CARPET_SOLID'),
    'beton': dict(t='beton', g=4.0, k='CONCRETE'),
    'pflaster': dict(t='pflaster', g=2.0, k='PAVING_SLAB'),
    'putz': dict(t='putz', g=2.0, k='PLASTER_SOLID'),
    'putz_grau': dict(t='putz_grau', g=2.0, k='PLASTER_SOLID'),
    'decke': dict(t='decke', g=1.2, k='PLASTER_SOLID'),
    'fassade': dict(t='fassade', g=3.0, k='CONCRETE'),
    'sockel': dict(t='sockel', g=2.0, k='CONCRETE'),
    'dach': dict(t='dach', g=3.0, k='ROOF_FELT'),
    'holz': dict(t='holz', g=1.0, k='WOOD_SOLID_MEDIUM'),
    'metall': dict(t='metall', g=1.0, k='METAL_SOLID_MEDIUM'),
    'jalousie': dict(t='jalousie', g=1.0, k=None),
    'pinnwand': dict(t='pinnwand', k=None),
    'karton': dict(t='karton', k=None),
    'glas': dict(t='glas', k=None),
    'messwand': dict(t='messwand', k=None),
    'licht': dict(t='licht', k=None, e=2.5),
    'bildschirm': dict(t='bildschirm', k=None, e=1.0),
    'schild': dict(t='schilder', k=None),
    'schild_leucht': dict(t='schilder', k=None, e=1.5),
    'leucht_weiss': dict(t='farben', atlas='weiss', k=None, e=2.0),
}
for _name in ATLAS:
    MAT.setdefault(_name, dict(t='farben', atlas=_name, k='METAL_SOLID_SMALL'))

LICHT_WARM = (255, 241, 222)
LICHT_KALT = (236, 242, 255)


# ---------------------------------------------------------------------------------------------------- Bausteine
def newell(P):
    n = np.zeros(3)
    for i in range(len(P)):
        a, b = P[i], P[(i + 1) % len(P)]
        n += ((a[1] - b[1]) * (a[2] + b[2]), (a[2] - b[2]) * (a[0] + b[0]), (a[0] - b[0]) * (a[1] + b[1]))
    return n


def auto_uv(P, n, m):
    if 'atlas' in m:
        return np.tile(ATLAS[m['atlas']], (len(P), 1)).astype(float)
    g = m.get('g') or 1.0
    a = np.abs(n)
    if a[2] >= a[0] and a[2] >= a[1]:
        u, v = P[:, 0], P[:, 1]
    elif a[0] >= a[1]:
        u, v = P[:, 1] * np.sign(n[0]), P[:, 2]
    else:
        u, v = -P[:, 0] * np.sign(n[1]), P[:, 2]
    return np.stack([u, v], 1) / g


class Teil:
    """Ein Drawable im Aufbau: Flaechen je Material, Kollisionsdreiecke und Lichter."""

    def __init__(self, name, raum=0):
        self.name, self.raum = name, raum
        self.gruppen = {}
        self.kol = []
        self.lichter = []

    def _anhaengen(self, mat, ebene, P, N, uv, idx):
        g = self.gruppen.setdefault((mat, ebene), dict(pos=[], nor=[], uv=[], idx=[], n=0))
        g['pos'].append(P)
        g['nor'].append(N)
        g['uv'].append(np.asarray(uv, float))
        g['idx'].append(np.asarray(idx))
        g['n'] += len(P)

    def poly(self, mat, ecken, n=None, uv=None, kol=None, ebene=''):
        """Ebenes, konvexes Vieleck. n: erwartete Normale (Reihenfolge wird bei Bedarf umgedreht).
        kol: None = Kollision laut Material, False = keine, sonst Materialname."""
        P = np.asarray(ecken, float)
        nn = newell(P)
        laenge = np.linalg.norm(nn)
        if laenge < 1e-10:
            return
        nn = nn / laenge
        if uv is not None:
            uv = np.asarray(uv, float)
        if n is not None and np.dot(nn, np.asarray(n, float)) < 0:
            P, nn = P[::-1].copy(), -nn
            if uv is not None:
                uv = uv[::-1].copy()
        m = MAT[mat]
        if uv is None:
            uv = auto_uv(P, nn, m)
        idx = np.array([[0, i, i + 1] for i in range(1, len(P) - 1)]).reshape(-1)
        self._anhaengen(mat, ebene, P, np.tile(nn, (len(P), 1)), uv, idx)
        km = m.get('k') if kol is None else kol
        if km:
            for i in range(1, len(P) - 1):
                self.kol.append((P[[0, i, i + 1]].copy(), km))

    def netz(self, mat, ecken, dreiecke, kol=False, ebene=''):
        """Dreiecksnetz mit flachen Normalen (jede Flaeche bekommt eigene Ecken)."""
        tri = np.asarray(ecken, float)[np.asarray(dreiecke).reshape(-1)].reshape(-1, 3, 3)
        nor = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
        laenge = np.linalg.norm(nor, axis=1)
        ok = laenge > 1e-12
        tri, nor = tri[ok], nor[ok] / laenge[ok, None]
        P = tri.reshape(-1, 3)
        N = np.repeat(nor, 3, axis=0)
        m = MAT[mat]
        uv = np.tile(ATLAS[m['atlas']], (len(P), 1)) if 'atlas' in m else np.zeros((len(P), 2))
        self._anhaengen(mat, ebene, P, N, uv, np.arange(len(P)))
        if kol:
            for d in tri:
                self.kol.append((d.copy(), kol))

    def kol_poly(self, km, ecken):
        P = np.asarray(ecken, float)
        for i in range(1, len(P) - 1):
            self.kol.append((P[[0, i, i + 1]].copy(), km))

    def licht(self, pos, **kw):
        self.lichter.append(dict(pos=tuple(float(v) for v in pos), **kw))



def zusammenfassen(stuecke):
    """Liste von (pos, nor, uv, idx lokal) -> zusammengefasste Arrays mit fortlaufenden Indizes."""
    pos, nor, uv, idx, n = [], [], [], [], 0
    for P, N, U, I in stuecke:
        pos.append(P)
        nor.append(N)
        uv.append(U)
        idx.append(np.asarray(I) + n)
        n += len(P)
    return np.concatenate(pos), np.concatenate(nor), np.concatenate(uv), np.concatenate(idx)


def _box_flaechen(o, r, f, u, w, z):
    o, r, f = (np.asarray(v, float) for v in (o, r, f))
    if len(o) == 2:
        o = np.append(o, 0.0)

    def P(a, b, c):
        return o + r * a + f * b + Z * c
    (u0, u1), (w0, w1), (z0, z1) = u, w, z
    return {
        'vorne': ([P(u0, w1, z0), P(u1, w1, z0), P(u1, w1, z1), P(u0, w1, z1)], f),
        'hinten': ([P(u1, w0, z0), P(u0, w0, z0), P(u0, w0, z1), P(u1, w0, z1)], -f),
        'rechts': ([P(u1, w1, z0), P(u1, w0, z0), P(u1, w0, z1), P(u1, w1, z1)], r),
        'links': ([P(u0, w0, z0), P(u0, w1, z0), P(u0, w1, z1), P(u0, w0, z1)], -r),
        'oben': ([P(u0, w0, z1), P(u1, w0, z1), P(u1, w1, z1), P(u0, w1, z1)], Z),
        'unten': ([P(u0, w1, z0), P(u1, w1, z0), P(u1, w0, z0), P(u0, w0, z0)], -Z),
    }


def lbox(t, mat, o, r, f, u, w, z, mats=None, uvs=None, kol=None, ohne=(), ebene=''):
    """Quader in einem lokalen Rahmen: Ursprung o, r = rechts (vom Betrachter vor der Vorderseite aus), f = vorne, z = oben.
    u/w/z: Bereiche entlang r, f und der Hoehe (z relativ zu o)."""
    for name, (ecken, n) in _box_flaechen(o, r, f, u, w, z).items():
        if name in ohne:
            continue
        m = (mats or {}).get(name, mat)
        uv = VOLL_UV if uvs == 'voll' else (uvs or {}).get(name) if isinstance(uvs, dict) else None
        t.poly(m, ecken, n=n, uv=uv, kol=kol, ebene=ebene)


def lbox_kol(t, km, o, r, f, u, w, z):
    for ecken, _ in _box_flaechen(o, r, f, u, w, z).values():
        t.kol_poly(km, ecken)


WELT_NAMEN = {'nord': 'vorne', 'sued': 'hinten', 'ost': 'rechts', 'west': 'links', 'oben': 'oben', 'unten': 'unten'}


def wbox(t, mat, a, b, mats=None, ohne=(), kol=None, ebene=''):
    """Achsparalleler Quader von a nach b (Welt). Seitennamen: oben, unten, nord (+y), sued, ost (+x), west."""
    lbox(t, mat, (0, 0, 0), (1, 0, 0), (0, 1, 0), (a[0], b[0]), (a[1], b[1]), (a[2], b[2]),
         mats={WELT_NAMEN[k]: v for k, v in (mats or {}).items()}, ohne=tuple(WELT_NAMEN[k] for k in ohne), kol=kol, ebene=ebene)


def wbox_kol(t, km, a, b):
    lbox_kol(t, km, (0, 0, 0), (1, 0, 0), (0, 1, 0), (a[0], b[0]), (a[1], b[1]), (a[2], b[2]))


def rahmen(grad):
    """Blickrichtung f (Grad um z, 0 = +x) und zugehoeriges 'rechts' r = z x f."""
    w = math.radians(grad)
    f = np.array([math.cos(w), math.sin(w), 0.0])
    return np.cross(Z, f), f


def stab(t, mat, a, b, dicke=0.025, kol=False):
    """Vierkantstab von Punkt a nach Punkt b (beliebig geneigt)."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    achse = (b - a) / np.linalg.norm(b - a)
    hilf = Z if abs(achse[2]) < 0.9 else np.array([1.0, 0, 0])
    u = np.cross(achse, hilf)
    u /= np.linalg.norm(u)
    v = np.cross(achse, u)
    h = dicke / 2
    ring = [u * h + v * h, -u * h + v * h, -u * h - v * h, u * h - v * h]
    for i in range(4):
        p, q2 = ring[i], ring[(i + 1) % 4]
        t.poly(mat, [a + p, a + q2, b + q2, b + p], n=(p + q2), kol=kol)


def zylinder(t, mat, cx, cy, r, z0, z1, seg=10, kol=None, deckel=True, boden=False):
    pts = [(cx + r * math.cos(2 * math.pi * i / seg), cy + r * math.sin(2 * math.pi * i / seg)) for i in range(seg)]
    for i in range(seg):
        (xa, ya), (xb, yb) = pts[i], pts[(i + 1) % seg]
        mw = 2 * math.pi * (i + 0.5) / seg
        t.poly(mat, [(xa, ya, z0), (xb, yb, z0), (xb, yb, z1), (xa, ya, z1)], n=(math.cos(mw), math.sin(mw), 0), kol=kol)
    if deckel:
        t.poly(mat, [(x, y, z1) for x, y in pts], n=Z, kol=kol)
    if boden:
        t.poly(mat, [(x, y, z0) for x, y in pts], n=-Z, kol=kol)


# ---------------------------------------------------------------------------------------------------- Waende
def wandrahmen(a, b):
    """Wandflaeche von a nach b (von vorne gesehen links nach rechts). Rueckgabe: (a3, d = rechts, n = Normale, Laenge)."""
    a3, b3 = np.array([a[0], a[1], 0.0]), np.array([b[0], b[1], 0.0])
    L = float(np.linalg.norm(b3 - a3))
    d = (b3 - a3) / L
    return a3, d, np.array([d[1], -d[0], 0.0]), L


def raumwaende(x0, x1, y0, y1):
    """Die vier Innenseiten eines Raumes (Normalen zeigen in den Raum)."""
    return {'s': wandrahmen((x1, y0), (x0, y0)), 'n': wandrahmen((x0, y1), (x1, y1)),
            'w': wandrahmen((x0, y0), (x0, y1)), 'o': wandrahmen((x1, y1), (x1, y0))}


def s_von(wf, w0, w1):
    """Weltbereich entlang der Wandachse -> Abschnitt (s0, s1) auf der Wand."""
    a3, d = wf[0], wf[1]
    achse = 0 if abs(d[0]) > 0.5 else 1
    s0, s1 = (w0 - a3[achse]) * d[achse], (w1 - a3[achse]) * d[achse]
    return min(s0, s1), max(s0, s1)


def rechtecke(L, z0, z1, oeffnungen):
    """Wandflaeche [0, L] x [z0, z1] ohne Oeffnungen (s0, s1, unten, oben) als Liste von Rechtecken."""
    schnitte = sorted({0.0, L} | {min(L, max(0.0, s)) for o in oeffnungen for s in o[:2]})
    aus = []
    for sa, sb in zip(schnitte[:-1], schnitte[1:]):
        if sb - sa < 1e-6:
            continue
        o = next((o for o in oeffnungen if o[0] <= sa + 1e-6 and o[1] >= sb - 1e-6), None)
        if o is None:
            aus.append((sa, sb, z0, z1))
            continue
        if min(o[2], z1) > z0 + 1e-6:
            aus.append((sa, sb, z0, min(o[2], z1)))
        if max(o[3], z0) < z1 - 1e-6:
            aus.append((sa, sb, max(o[3], z0), z1))
    return aus


def wand(t, wf, baender, oeffnungen=(), kol=None, ebene=''):
    a3, d, n, L = wf
    for z0, z1, mat in baender:
        for sa, sb, za, zb in rechtecke(L, z0, z1, oeffnungen):
            t.poly(mat, [a3 + d * sa + Z * za, a3 + d * sb + Z * za, a3 + d * sb + Z * zb, a3 + d * sa + Z * zb], n=n, kol=kol, ebene=ebene)


def wbx(t, mat, wf, s, tiefe, z, **kw):
    """Quader an einer Wand: s entlang der Wand, tiefe vor der Wand (positiv = in den Raum), z Hoehe."""
    lbox(t, mat, wf[0], wf[1], wf[2], s, tiefe, z, **kw)


def sockelleiste(t, wf, oeffnungen, mat='dunkelgrau', h=0.08, tiefe=0.012):
    tueren = [(s0, s1, -1.0, 99.0) for (s0, s1, zb, zt) in oeffnungen if zb <= 0.01]
    for sa, sb, _, _ in rechtecke(wf[3], 0, h, tueren):
        wbx(t, mat, wf, (sa, sb), (0, tiefe), (0, h), kol=False, ohne=('hinten', 'unten', 'links', 'rechts'))


def laibung(t, wf, s0, s1, zb, zt, dicke, mat, boden=None, kol=None):
    """Leibung einer Oeffnung: Seitenflaechen und Sturz ueber die ganze Wandstaerke (hinter der Wandflaeche)."""
    a3, d, n, _ = wf

    def P(s, z, tt):
        return a3 + d * s - n * tt + Z * z
    t.poly(mat, [P(s0, zb, 0), P(s0, zb, dicke), P(s0, zt, dicke), P(s0, zt, 0)], n=d, kol=kol)
    t.poly(mat, [P(s1, zb, 0), P(s1, zb, dicke), P(s1, zt, dicke), P(s1, zt, 0)], n=-d, kol=kol)
    t.poly(mat, [P(s0, zt, 0), P(s1, zt, 0), P(s1, zt, dicke), P(s0, zt, dicke)], n=-Z, kol=kol)
    if boden:
        t.poly(boden, [P(s0, zb, 0), P(s1, zb, 0), P(s1, zb, dicke), P(s0, zb, dicke)], n=Z, kol=kol)


def zarge(t, wf, s0, s1, zt, mat='dunkelgrau', b=0.06, tiefe=0.018, zb=0.0, unten=False):
    teile = [(s0 - b, s0, zb, zt + b), (s1, s1 + b, zb, zt + b), (s0, s1, zt, zt + b)]
    if unten:
        teile.append((s0, s1, zb - b, zb))
        teile[0] = (s0 - b, s0, zb - b, zt + b)
        teile[1] = (s1, s1 + b, zb - b, zt + b)
    for sa, sb, za, zz in teile:
        wbx(t, mat, wf, (sa, sb), (0, tiefe), (za, zz), kol=False, ohne=('hinten',))


def fenster_innen(t, wf, s0, s1, zb, zt, art='jalousie'):
    wbx(t, art, wf, (s0, s1), (0, 0.01), (zb, zt), kol=False, uvs={'vorne': VOLL_UV} if art == 'glas' else None,
        ohne=('hinten', 'unten', 'oben', 'links', 'rechts'))
    for sa, sb, za, zz in [(s0 - 0.05, s0, zb, zt + 0.05), (s1, s1 + 0.05, zb, zt + 0.05), (s0, s1, zt, zt + 0.05)]:
        wbx(t, 'weiss', wf, (sa, sb), (0, 0.03), (za, zz), kol=False, ohne=('hinten',))
    wbx(t, 'weiss', wf, (s0 - 0.08, s1 + 0.08), (0, 0.16), (zb - 0.035, zb), kol=False, ohne=('hinten',))


def deckenlicht(t, x, y, lx=1.2, ly=0.6, licht=True, staerke=3.0, reichweite=7.0, farbe=LICHT_WARM):
    z = H - 0.012
    t.poly('licht', [(x - lx / 2, y - ly / 2, z), (x - lx / 2, y + ly / 2, z), (x + lx / 2, y + ly / 2, z), (x + lx / 2, y - ly / 2, z)],
           n=-Z, uv=VOLL_UV, kol=False, ebene='decke')
    # Rahmen der Leuchte
    for a, b in [((x - lx / 2 - 0.02, y - ly / 2 - 0.02), (x + lx / 2 + 0.02, y - ly / 2)),
                 ((x - lx / 2 - 0.02, y + ly / 2), (x + lx / 2 + 0.02, y + ly / 2 + 0.02)),
                 ((x - lx / 2 - 0.02, y - ly / 2), (x - lx / 2, y + ly / 2)),
                 ((x + lx / 2, y - ly / 2), (x + lx / 2 + 0.02, y + ly / 2))]:
        wbox(t, 'weiss', (a[0], a[1], H - 0.02), (b[0], b[1], H), kol=False, ohne=('oben',), ebene='decke')
    if licht:
        t.licht((x, y, H - 0.3), staerke=staerke, reichweite=reichweite, farbe=farbe)


def schild_uv(text):
    u0, v0, u1, v1, aspekt = SCHILDER[text]
    return [(u0, v0), (u1, v0), (u1, v1), (u0, v1)], aspekt


def schild_grund(text):
    return 'rot' if text in ('NUR PERSONAL', 'KEIN ZUTRITT') else 'notgruen' if text == 'AUSGANG' else 'navy'


def wandschild(t, wf, s_mitte, z_mitte, hoehe, text, leucht=False, tiefe=0.025):
    uv, aspekt = schild_uv(text)
    b = hoehe * aspekt
    wbx(t, schild_grund(text), wf, (s_mitte - b / 2, s_mitte + b / 2), (0, tiefe), (z_mitte - hoehe / 2, z_mitte + hoehe / 2),
        mats={'vorne': 'schild_leucht' if leucht else 'schild'}, uvs={'vorne': uv}, kol=False, ohne=('hinten',))


def haengeschild(t, mitte, blick_grad, hoehe, text, tiefe=0.04, abhaengen=True):
    """Beidseitig beschriftetes Schild, an zwei Stangen von der Decke abgehaengt."""
    uv, aspekt = schild_uv(text)
    b = hoehe * aspekt
    r, f = rahmen(blick_grad)
    lbox(t, schild_grund(text), mitte, r, f, (-b / 2, b / 2), (-tiefe / 2, tiefe / 2), (-hoehe / 2, hoehe / 2),
         mats={'vorne': 'schild', 'hinten': 'schild'}, uvs={'vorne': uv, 'hinten': uv}, kol=False)
    if abhaengen:
        for su in (-b / 2 + 0.1, b / 2 - 0.1):
            lbox(t, 'edelstahl', mitte, r, f, (su - 0.008, su + 0.008), (-0.008, 0.008), (hoehe / 2, H - mitte[2]), kol=False,
                 ohne=('oben', 'unten'))


def pinnwand(t, wf, s0, s1, z0, z1, art='pinnwand'):
    wbx(t, 'braun' if art == 'pinnwand' else 'edelstahl', wf, (s0, s1), (0, 0.025), (z0, z1),
        mats={'vorne': art}, uvs={'vorne': VOLL_UV} if art == 'pinnwand' else None, kol=False, ohne=('hinten',))


# ---------------------------------------------------------------------------------------------------- Moebel
def schreibtisch(t, o, blick, breite=1.6, tiefe=0.8, hoehe=0.75, platte='holz', gestell='dunkelgrau'):
    """Tisch, an dessen Vorderseite (Richtung 'blick') jemand sitzt."""
    r, f = rahmen(blick)
    b, tf = breite / 2, tiefe / 2
    lbox(t, platte, o, r, f, (-b, b), (-tf, tf), (hoehe - 0.03, hoehe), kol='WOOD_SOLID_MEDIUM')
    for su in (-b + 0.02, b - 0.05):
        lbox(t, gestell, o, r, f, (su, su + 0.03), (-tf + 0.03, tf - 0.03), (0, hoehe - 0.03), kol='METAL_SOLID_SMALL', ohne=('unten',))
    lbox(t, gestell, o, r, f, (-b + 0.05, b - 0.05), (-tf + 0.04, -tf + 0.06), (0.3, hoehe - 0.03), kol=False)


def monitor(t, o, blick, z0=0.75, breite=0.56, hoehe=0.33):
    r, f = rahmen(blick)
    lbox(t, 'schwarz', o, r, f, (-0.11, 0.11), (-0.12, 0.06), (z0, z0 + 0.015), kol=False, ohne=('unten',))
    lbox(t, 'schwarz', o, r, f, (-0.025, 0.025), (-0.07, -0.03), (z0 + 0.015, z0 + 0.22), kol=False, ohne=('unten',))
    lbox(t, 'schwarz', o, r, f, (-breite / 2, breite / 2), (-0.03, 0.0), (z0 + 0.12, z0 + 0.12 + hoehe), kol=False,
         mats={'vorne': 'bildschirm'}, uvs={'vorne': [(0.02, 0.02), (0.98, 0.02), (0.98, 0.98), (0.02, 0.98)]})


def buerostuhl(t, o, blick, polster='stoff'):
    r, f = rahmen(blick)
    lbox(t, 'schwarz', o, r, f, (-0.27, 0.27), (-0.03, 0.03), (0.03, 0.07), kol=False, ohne=('unten',))
    lbox(t, 'schwarz', o, r, f, (-0.03, 0.03), (-0.27, 0.27), (0.03, 0.07), kol=False, ohne=('unten',))
    lbox(t, 'schwarz', o, r, f, (-0.03, 0.03), (-0.03, 0.03), (0.07, 0.42), kol=False, ohne=('unten', 'oben'))
    lbox(t, polster, o, r, f, (-0.24, 0.24), (-0.22, 0.24), (0.42, 0.5), kol=False)
    lbox(t, polster, o, r, f, (-0.22, 0.22), (-0.29, -0.23), (0.56, 1.0), kol=False)
    lbox(t, 'schwarz', o, r, f, (-0.025, 0.025), (-0.27, -0.23), (0.47, 0.58), kol=False)
    lbox_kol(t, 'PLASTIC_HOLLOW', o, r, f, (-0.26, 0.26), (-0.29, 0.25), (0.0, 0.5))


def stuhl(t, o, blick, sitz='blau', gestell='edelstahl'):
    """Einfacher Stuhl (Warte- oder Besucherstuhl)."""
    r, f = rahmen(blick)
    for su in (-0.21, 0.18):
        for sw in (-0.2, 0.17):
            lbox(t, gestell, o, r, f, (su, su + 0.03), (sw, sw + 0.03), (0, 0.43), kol=False, ohne=('unten', 'oben'))
    lbox(t, sitz, o, r, f, (-0.23, 0.23), (-0.22, 0.23), (0.43, 0.48), kol=False)
    lbox(t, sitz, o, r, f, (-0.23, 0.23), (-0.26, -0.22), (0.52, 0.88), kol=False)
    for su in (-0.21, 0.18):
        lbox(t, gestell, o, r, f, (su, su + 0.03), (-0.25, -0.22), (0.43, 0.6), kol=False, ohne=('unten', 'oben'))
    lbox_kol(t, 'PLASTIC_HOLLOW', o, r, f, (-0.23, 0.23), (-0.26, 0.23), (0.0, 0.48))


def arbeitsplatz(t, o, blick, stuhl_abstand=0.72):
    """Schreibtisch mit Bildschirm, Tastatur, Rechner und Stuhl. 'blick' zeigt von der Tischmitte zur sitzenden Person."""
    o = np.asarray(o, float)
    r, f = rahmen(blick)
    schreibtisch(t, o, blick)
    monitor(t, o - f * 0.2, blick)
    lbox(t, 'schwarz', o, r, f, (-0.22, 0.22), (0.05, 0.2), (0.75, 0.77), kol=False, ohne=('unten',))
    lbox(t, 'dunkelgrau', o, r, f, (0.38, 0.58), (-0.3, 0.15), (0.0, 0.45), kol=False, ohne=('unten',))
    buerostuhl(t, o + f * stuhl_abstand, blick + 180)


def spind(t, o, blick, breite=0.4, tiefe=0.5, hoehe=1.85, korpus='hellgrau', tuer='blau'):
    r, f = rahmen(blick)
    lbox(t, korpus, o, r, f, (-breite / 2 + 0.004, breite / 2 - 0.004), (0, tiefe), (0.1, 0.1 + hoehe), mats={'vorne': tuer},
         kol=False, ohne=('unten', 'hinten'))
    lbox(t, 'edelstahl', o, r, f, (breite / 2 - 0.08, breite / 2 - 0.05), (tiefe, tiefe + 0.025), (1.0, 1.16), kol=False, ohne=('hinten',))
    for i in range(3):
        zz = 0.1 + hoehe - 0.25 + i * 0.045
        lbox(t, 'schwarz', o, r, f, (-0.12, 0.12), (tiefe, tiefe + 0.002), (zz, zz + 0.018), kol=False,
             ohne=('hinten', 'oben', 'unten', 'links', 'rechts'))


def regal(t, o, blick, laenge, tiefe=0.6, hoehe=2.2, boeden=(0.1, 0.6, 1.1, 1.6, 2.1), seed=0, kartons=True):
    """Schwerlastregal; Vorderseite zeigt in Richtung 'blick'. o = Mitte der Grundflaeche."""
    r, f = rahmen(blick)
    rng = np.random.default_rng(seed)
    felder = max(1, int(round(laenge / 1.0)))
    for i in range(felder + 1):
        su = -laenge / 2 + laenge * i / felder
        for sw in (-tiefe / 2, tiefe / 2 - 0.04):
            lbox(t, 'metall', o, r, f, (su - 0.02, su + 0.02), (sw, sw + 0.04), (0, hoehe), kol=False, ohne=('unten',))
    for zb in boeden:
        lbox(t, 'hellgrau', o, r, f, (-laenge / 2, laenge / 2), (-tiefe / 2, tiefe / 2), (zb, zb + 0.025), kol=False)
    lbox_kol(t, 'METAL_SOLID_MEDIUM', o, r, f, (-laenge / 2, laenge / 2), (-tiefe / 2, tiefe / 2), (0, hoehe))
    if not kartons:
        return
    for zb in boeden[:-1]:
        su = -laenge / 2 + 0.05
        while True:
            b = rng.uniform(0.28, 0.5)
            if su + b > laenge / 2 - 0.05:
                break
            if rng.random() < 0.8:
                tf = rng.uniform(0.3, tiefe - 0.08)
                hh = rng.uniform(0.18, 0.4)
                lbox(t, 'karton', o, r, f, (su, su + b), (tiefe / 2 - 0.03 - tf, tiefe / 2 - 0.03), (zb + 0.025, zb + 0.025 + hh),
                     uvs='voll', kol=False, ohne=('unten',))
            su += b + rng.uniform(0.03, 0.12)


def gitter(t, a3, d, n, s0, s1, z0, z1, abstand=0.13, st=0.03, mat='dunkelgrau', kol='METAL_SOLID_SMALL', riegel=(0.06, 1.05)):
    """Gitterwand entlang a3 + d*s (Staebe senkrecht, Querriegel)."""
    anzahl = max(1, int(round((s1 - s0) / abstand)))
    for i in range(anzahl + 1):
        s = s0 + (s1 - s0) * i / anzahl
        lbox(t, mat, a3, d, n, (s - st / 2, s + st / 2), (-st / 2, st / 2), (z0, z1), kol=False, ohne=('unten', 'oben'))
    for zr in tuple(riegel) + (z1 - z0 - 0.06,):
        lbox(t, mat, a3, d, n, (s0 - st / 2, s1 + st / 2), (-0.012, 0.012), (z0 + zr, z0 + zr + 0.05), kol=False)
    if kol:
        lbox_kol(t, kol, a3, d, n, (s0, s1), (-0.02, 0.02), (z0, z1))


def pflanze(t, x, y, hoehe=1.15, topf='dunkelgrau', seed=None, reichweite=0.42):
    """Topfpflanze: Topf mit Erde und rund 30 schmalen, beidseitig sichtbaren Blaettern, die nach aussen ueberhaengen.
    reichweite: groesster waagerechter Abstand einer Blattspitze von der Topfmitte (Abstand zur Wand beachten)."""
    rng = np.random.default_rng(seed if seed is not None else int(abs(x * 100 + y * 7)) % 10000)
    zylinder(t, topf, x, y, 0.21, 0, 0.42, seg=12, kol='PLASTIC_HOLLOW', deckel=False)
    zylinder(t, 'braun', x, y, 0.205, 0.4, 0.41, seg=12, kol=False)
    for k in range(30):
        w = rng.uniform(0, 2 * math.pi)
        neigung = rng.uniform(0.15, 1.0)                     # 0 = senkrecht, 1 = stark nach aussen
        laenge = rng.uniform(0.45, 0.75) * (hoehe - 0.4) / 0.75
        aus = np.array([math.cos(w), math.sin(w), 0.0])
        quer = np.array([-math.sin(w), math.cos(w), 0.0])
        neigung = min(neigung, (reichweite - 0.08) / (0.95 * laenge))
        fuss = np.array([x, y, 0.41]) + aus * rng.uniform(0.0, 0.08)
        mitte = fuss + aus * laenge * 0.45 * neigung + Z * laenge * (0.75 - 0.25 * neigung)
        spitze = fuss + aus * laenge * 0.95 * neigung + Z * laenge * (0.95 - 0.75 * neigung ** 2)
        b = rng.uniform(0.035, 0.06)
        ecken = [fuss, mitte - quer * b, spitze, mitte + quer * b]
        n = np.cross(ecken[1] - ecken[0], ecken[3] - ecken[0])
        t.poly('gruen', ecken, n=n, kol=False)
        t.poly('gruen', ecken[::-1], n=-n, kol=False)


def bank(t, o, blick, laenge, sitz='holz', gestell='edelstahl', tiefe=0.4):
    r, f = rahmen(blick)
    lbox(t, sitz, o, r, f, (-laenge / 2, laenge / 2), (-tiefe / 2, tiefe / 2), (0.42, 0.46), kol=False)
    for su in (-laenge / 2 + 0.1, laenge / 2 - 0.14):
        lbox(t, gestell, o, r, f, (su, su + 0.04), (-tiefe / 2 + 0.04, tiefe / 2 - 0.04), (0, 0.42), kol=False, ohne=('unten', 'oben'))
    lbox_kol(t, 'WOOD_SOLID_MEDIUM', o, r, f, (-laenge / 2, laenge / 2), (-tiefe / 2, tiefe / 2), (0, 0.46))


def tresen(t, a, b, korpus='holz', platte='dunkelgrau', h=1.08, ueberstand=None, ohne=()):
    """Tresenblock von a nach b (Welt, achsparallel) mit Arbeitsplatte. ohne: Seiten, die an einer Wand liegen."""
    wbox(t, korpus, (a[0], a[1], 0), (b[0], b[1], h - 0.04), ohne=('unten',) + tuple(ohne), kol='WOOD_SOLID_MEDIUM')
    ue = ueberstand or {}
    wbox(t, platte, (a[0] - ue.get('west', 0), a[1] - ue.get('sued', 0), h - 0.04), (b[0] + ue.get('ost', 0), b[1] + ue.get('nord', 0), h),
         ohne=tuple(ohne), kol='WOOD_SOLID_MEDIUM')


def abzeichen(t, o, r, n, hoehe):
    """Eigenes Wappen (keine echte Behoerde): goldener Schild, dunkelblaues Feld, fuenfzackiger Stern."""
    o, r, n = (np.asarray(v, float) for v in (o, r, n))
    arc = [(0.42 * math.cos(k / 8 * math.pi / 2), 0.1 - 0.6 * math.sin(k / 8 * math.pi / 2)) for k in range(0, 9)]
    umriss = [(0.0, -0.5)] + [p for p in arc[::-1][1:]] + [(0.42, 0.5), (-0.42, 0.5)] + [(-u, v) for u, v in arc[:-1]]
    stern = []
    for k in range(10):
        w = math.pi / 2 + k * math.pi / 5
        rr = 0.25 if k % 2 == 0 else 0.1
        stern.append((rr * math.cos(w), 0.05 + rr * math.sin(w)))

    def platte(mat, pts, t0, t1, mitte):
        def P(u, v, tt):
            return o + r * (u * hoehe) + Z * (v * hoehe) + n * tt
        c = P(mitte[0], mitte[1], t1)
        for i in range(len(pts)):
            (ua, va), (ub, vb) = pts[i], pts[(i + 1) % len(pts)]
            t.poly(mat, [c, P(ua, va, t1), P(ub, vb, t1)], n=n, kol=False)
            aussen = np.array([(ua + ub) / 2 - mitte[0], (va + vb) / 2 - mitte[1]])
            t.poly(mat, [P(ua, va, t0), P(ub, vb, t0), P(ub, vb, t1), P(ua, va, t1)], n=r * aussen[0] + Z * aussen[1], kol=False)
    platte('gold', umriss, 0.0, 0.03, (0.0, 0.05))
    platte('navy', [(u * 0.86, v * 0.86 + 0.01) for u, v in umriss], 0.03, 0.042, (0.0, 0.05))
    platte('gold', stern, 0.042, 0.056, (0.0, 0.05))


def text3d(t, mat, text, o, r, n, kappe, abstand=0.03):
    E = SCHRIFT['netz_' + text + '_ecken'].astype(float)
    D = SCHRIFT['netz_' + text + '_dreiecke']
    s = kappe / E[:, 1].max()
    xm = (E[:, 0].min() + E[:, 0].max()) / 2
    W = (np.asarray(o, float) + np.outer((E[:, 0] - xm) * s, r) + np.outer(E[:, 1] * s, Z)
         + np.outer((E[:, 2] - E[:, 2].min()) * s + abstand, n))
    t.netz(mat, W, D)
    return (E[:, 0].max() - E[:, 0].min()) * s


# ---------------------------------------------------------------------------------------------------- Raumhuelle
def raumhuelle(t, raum, boden, baender, leiste='dunkelgrau', fenster_art='jalousie', zarge_mat='dunkelgrau'):
    """Boden, Decke, vier Waende mit Durchgaengen, Leibungen, Zargen, Sockelleisten und Fenster-Innenseiten."""
    _, (x0, x1), (y0, y1) = RAEUME[raum]
    t.poly(boden, [(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0)], n=Z)
    t.poly('decke', [(x0, y0, H), (x0, y1, H), (x1, y1, H), (x1, y0, H)], n=-Z, ebene='decke')
    waende = raumwaende(x0, x1, y0, y1)
    ebenen = {'s': (1, y0), 'n': (1, y1), 'w': (0, x0), 'o': (0, x1)}
    spannen = {'s': (x0, x1), 'n': (x0, x1), 'w': (y0, y1), 'o': (y0, y1)}
    aussen = {'s': IY0, 'n': IY1, 'w': IX0, 'o': IX1}
    info = {}
    for seite, wf in waende.items():
        achse, c = ebenen[seite]
        lo, hi = spannen[seite]
        oe, tueren, fenster = [], [], []
        for tu in TUEREN:
            if raum not in (tu['von'], tu['nach']) or tu['achse'] != achse:
                continue
            if min(abs(c - tu['wand'][0]), abs(c - tu['wand'][1])) > 1e-6 or tu['w'][1] <= lo or tu['w'][0] >= hi:
                continue
            s0, s1 = s_von(wf, *tu['w'])
            oe.append((s0, s1, 0.0, tu['h']))
            tueren.append((tu, s0, s1))
        for fs, w0, w1, zb, zt in FENSTER:
            if fs == seite and abs(c - aussen[fs]) < 1e-6 and w0 < hi and w1 > lo:
                fenster.append((*s_von(wf, w0, w1), zb, zt))
        wand(t, wf, baender, oe)
        if leiste:
            sockelleiste(t, wf, oe, leiste)
        for tu, s0, s1 in tueren:
            if tu['laibung'] == raum:
                laibung(t, wf, s0, s1, 0.0, tu['h'], abs(tu['wand'][1] - tu['wand'][0]), zarge_mat, boden=boden)
            zarge(t, wf, s0, s1, tu['h'], zarge_mat)
        for s0, s1, zb, zt in fenster:
            fenster_innen(t, wf, s0, s1, zb, zt, art=fenster_art)
        info[seite] = dict(wf=wf, oe=oe, tueren=tueren)
    return info


def tuer_s(info, seite, w0):
    """Mitte (s) des Durchgangs auf einer Raumseite, der bei Weltkoordinate w0 beginnt."""
    for tu, s0, s1 in info[seite]['tueren']:
        if abs(tu['w'][0] - w0) < 1e-6:
            return (s0 + s1) / 2
    raise KeyError((seite, w0))


def trennwand(t, x0, x1, y0, y1, baender, kol=None, enden=('s',)):
    """Freistehende Wandscheibe (Rechteck im Grundriss) bis zur Decke; sichtbar: lange Seiten und gewuenschte Stirnseiten."""
    seiten = {'s': wandrahmen((x0, y0), (x1, y0)), 'n': wandrahmen((x1, y1), (x0, y1)),
              'w': wandrahmen((x0, y1), (x0, y0)), 'o': wandrahmen((x1, y0), (x1, y1))}
    lang = ('w', 'o') if (y1 - y0) > (x1 - x0) else ('s', 'n')
    for k in lang + tuple(enden):
        wand(t, seiten[k], baender, kol=kol)
        sockelleiste(t, seiten[k], ())


# ---------------------------------------------------------------------------------------------------- Raeume
def bau_eingang():
    t = Teil(PRAEFIX + 'eingang', 1)
    info = raumhuelle(t, 1, 'fliesen', [(0, H, 'putz')])
    # L-foermiger Empfangstresen; Mitarbeiterbereich dahinter (Richtung Flur und Buero)
    tresen(t, (-9.7, -4.5), (-6.15, -3.9), ueberstand={'sued': 0.08, 'west': 0.0}, ohne=('ost',))
    tresen(t, (-10.3, -4.5), (-9.7, -2.6), ueberstand={'sued': 0.08, 'west': 0.08, 'nord': 0.04})
    wbox(t, 'hellgrau', (-9.7, -3.9, 0.72), (-6.2, -3.3, 0.75), ohne=('sued',), kol='WOOD_SOLID_MEDIUM')
    wbox(t, 'dunkelgrau', (-9.68, -3.88, 0.0), (-9.64, -3.32, 0.72), kol=False, ohne=('unten',))
    for x in (-8.9, -7.1):
        monitor(t, (x, -3.7, 0), 90, z0=0.75)
        buerostuhl(t, (x, -2.85), -90)
    monitor(t, (-8.0, -4.2, 0), -90, z0=1.08, breite=0.4, hoehe=0.25)         # Kundenbildschirm auf dem Tresen
    wbox(t, 'hellgrau', (-7.25, -2.1, 0), (-6.2, -1.65, 1.9), kol='METAL_SOLID_MEDIUM', ohne=('unten', 'nord'))
    for z in (0.62, 1.25):
        wbox(t, 'dunkelgrau', (-7.2, -2.102, z), (-6.25, -2.1, z + 0.01), kol=False, ohne=('nord', 'unten', 'oben', 'west', 'ost'))
    haengeschild(t, (-7.9, -4.25, 2.62), -90, 0.3, 'EMPFANG')
    # Wartebereich an der Westwand
    for y in (-4.8, -4.15, -3.5, -2.85):
        stuhl(t, (-15.4, y), 0)
    pinnwand(t, info['w']['wf'], 5.35, 7.25, 1.2, 2.1)
    pflanze(t, -12.75, -9.15)
    pflanze(t, -9.15, -9.15)
    pflanze(t, -15.12, -2.12, hoehe=1.3, reichweite=0.4)
    t.poly('stoff', [(-12.15, -9.7, 0.006), (-9.75, -9.7, 0.006), (-9.75, -8.3, 0.006), (-12.15, -8.3, 0.006)], n=Z, kol=False)
    wandschild(t, info['n']['wf'], tuer_s(info, 'n', -8.6), 2.43, 0.2, 'NUR PERSONAL')
    for x in (-13.4, -8.9):
        for y in (-7.2, -3.6):
            deckenlicht(t, x, y, staerke=3.2, reichweite=7.0)
    return t


def bau_buero():
    t = Teil(PRAEFIX + 'buero', 2)
    info = raumhuelle(t, 2, 'teppich', [(0, H, 'putz')])
    for cx in (-2.5, 2.8):
        cy = -5.7
        for dx in (-0.8, 0.8):
            arbeitsplatz(t, (cx + dx, cy - 0.4, 0), -90)
            arbeitsplatz(t, (cx + dx, cy + 0.4, 0), 90)
        wbox(t, 'stoff', (cx - 1.6, cy - 0.015, 0.75), (cx + 1.6, cy + 0.015, 1.18), kol=False)
    # Aktenschraenke an der Ostwand
    wf = info['o']['wf']
    for i in range(5):
        s0 = 2.35 + i * 0.92                          # Ostwand: s = -1.65 - y -> Schraenke zwischen y = -4.0 und -8.6
        wbx(t, 'hellgrau', wf, (s0, s0 + 0.9), (0, 0.5), (0, 1.3), kol='METAL_SOLID_MEDIUM', ohne=('hinten', 'unten'))
        for z in (0.43, 0.86):
            wbx(t, 'dunkelgrau', wf, (s0 + 0.02, s0 + 0.88), (0.5, 0.502), (z, z + 0.008), kol=False, ohne=('hinten', 'unten', 'oben', 'links', 'rechts'))
        for z in (0.3, 0.73, 1.16):
            wbx(t, 'edelstahl', wf, (s0 + 0.35, s0 + 0.55), (0.5, 0.52), (z, z + 0.025), kol=False, ohne=('hinten',))
    wbx(t, 'dunkelgrau', wf, (5.3, 5.8), (0.05, 0.45), (1.3, 1.58), kol=False, ohne=('unten',))         # Drucker
    wbx(t, 'weiss', wf, (5.35, 5.75), (0.1, 0.4), (1.58, 1.6), kol=False, ohne=('unten',))
    wfn = info['n']['wf']
    pinnwand(t, wfn, 1.2, 3.7, 1.0, 2.1, art='weiss')            # Whiteboard
    pinnwand(t, wfn, 4.2, 6.2, 1.0, 2.0)
    for x in (-3.4, 0.4, 4.2):
        for y in (-7.4, -4.0):
            deckenlicht(t, x, y, staerke=2.8, reichweite=6.5)
    return t


def bau_besprechung():
    t = Teil(PRAEFIX + 'besprechung', 3)
    info = raumhuelle(t, 3, 'teppich', [(0, H, 'putz')])
    # Konferenztisch mit Stuehlen
    wbox(t, 'holz', (8.6, -6.5, 0.72), (13.4, -4.9, 0.76), kol='WOOD_SOLID_MEDIUM')
    for x in (9.3, 12.5):
        wbox(t, 'dunkelgrau', (x, -6.0, 0), (x + 0.2, -5.4, 0.72), kol='METAL_SOLID_SMALL', ohne=('unten',))
    for x in (9.0, 10.0, 11.0, 12.0, 13.0):
        buerostuhl(t, (x, -7.05), 90)
        buerostuhl(t, (x, -4.35), -90)
    buerostuhl(t, (8.05, -5.7), 0)
    # Grosser Bildschirm mit Akzentwand an der Ostwand
    wf = info['o']['wf']
    wbx(t, 'navy', wf, (2.0, 5.6), (0, 0.006), (0.55, 2.85), kol=False, ohne=('hinten',))
    wbx(t, 'schwarz', wf, (2.85, 5.25), (0.006, 0.07), (1.05, 2.4), kol=False, ohne=('hinten',),
        mats={'vorne': 'bildschirm'}, uvs={'vorne': [(0.01, 0.01), (0.99, 0.01), (0.99, 0.99), (0.01, 0.99)]})
    wbx(t, 'holz', wf, (2.6, 5.5), (0.006, 0.45), (0, 0.6), kol='WOOD_SOLID_MEDIUM', ohne=('hinten', 'unten'))
    wandschild(t, wf, 4.05, 2.62, 0.26, 'POLIZEI', tiefe=0.03)
    # Rednerpult
    lbox(t, 'holz', (14.7, -3.0, 0), *rahmen(180), (-0.32, 0.32), (-0.25, 0.25), (0, 1.1), kol='WOOD_SOLID_MEDIUM', ohne=('unten',))
    pinnwand(t, info['w']['wf'], 1.3, 3.4, 1.0, 2.05)
    for x in (9.2, 13.4):
        for y in (-7.3, -4.1):
            deckenlicht(t, x, y, staerke=3.0, reichweite=6.5)
    return t


def bau_flur():
    t = Teil(PRAEFIX + 'flur', 4)
    info = raumhuelle(t, 4, 'fliesen', [(0, 1.1, 'putz_grau'), (1.1, H, 'putz')])
    schilder = {('s', -8.6): 'EMPFANG', ('s', 1.0): 'BÜRO', ('s', 10.0): 'BESPRECHUNG', ('n', -13.5): 'UMKLEIDE',
                ('n', -8.6): 'VERHÖR', ('n', -0.2): 'ZELLEN', ('n', 10.0): 'ASSERVATEN'}
    for (seite, w0), text in schilder.items():
        wandschild(t, info[seite]['wf'], tuer_s(info, seite, w0), 2.45, 0.22, text)
    wandschild(t, info['o']['wf'], tuer_s(info, 'o', -0.85), 2.45, 0.22, 'AUSGANG', leucht=True)
    s_ass = tuer_s(info, 'n', 10.0)
    wandschild(t, info['n']['wf'], s_ass + 1.35, 1.55, 0.16, 'KEIN ZUTRITT')
    # Wappen und Leitspruch an der Stirnwand (West)
    wf = info['w']['wf']
    abzeichen(t, wf[0] + wf[1] * 1.25 + Z * 1.85, wf[1], wf[2], 0.62)
    wandschild(t, wf, 1.25, 1.27, 0.16, 'Schützen und Helfen')
    # Sitzbank, Feuerloescher, Schwarzes Brett
    bank(t, (5.0, 0.75, 0), -90, 2.0)
    zylinder(t, 'rot', -4.0, -1.39, 0.08, 0.25, 0.82, seg=10, kol=False)
    wbox(t, 'schwarz', (-4.04, -1.5, 0.55), (-3.96, -1.44, 0.68), kol=False, ohne=('sued',))
    pinnwand(t, info['s']['wf'], s_von(info['s']['wf'], 4.0, 6.6)[0], s_von(info['s']['wf'], 4.0, 6.6)[1], 1.15, 2.05)
    for x in (-13.5, -9.6, -5.7, -1.8, 2.6, 6.6, 10.6, 14.2):
        deckenlicht(t, x, -0.25, staerke=2.6, reichweite=5.5)
    return t


def bau_umkleide():
    t = Teil(PRAEFIX + 'umkleide', 5)
    raumhuelle(t, 5, 'fliesen', [(0, 1.5, 'fliesen'), (1.5, H, 'putz')], fenster_art='glas')
    # Spinde an West- und Nordwand, auf Sockel
    wbox(t, 'dunkelgrau', (-15.7, 1.6, 0), (-15.2, 9.2, 0.1), kol=False, ohne=('unten', 'west'))
    for i in range(19):
        spind(t, (-15.7, 1.8 + i * 0.4, 0), 0, tuer='blau' if i % 2 == 0 else 'navy')
    wbox_kol(t, 'METAL_SOLID_MEDIUM', (-15.7, 1.6, 0), (-15.2, 9.2, 1.95))
    wbox(t, 'dunkelgrau', (-15.2, 9.2, 0), (-10.4, 9.7, 0.1), kol=False, ohne=('unten', 'nord'))
    for i in range(12):
        spind(t, (-15.0 + i * 0.4, 9.7, 0), -90, tuer='blau' if i % 2 == 0 else 'navy')
    wbox_kol(t, 'METAL_SOLID_MEDIUM', (-15.2, 9.2, 0), (-10.4, 9.7, 1.95))
    bank(t, (-12.9, 3.8, 0), 0, 2.0)
    bank(t, (-12.9, 6.6, 0), 0, 2.0)
    # Spiegel an der Ostwand
    wfo = raumwaende(*RAEUME[5][1], *RAEUME[5][2])['o']
    wbx(t, 'edelstahl', wfo, (2.0, 3.1), (0, 0.02), (1.0, 2.1), mats={'vorne': 'glas'}, uvs={'vorne': VOLL_UV}, kol=False, ohne=('hinten',))
    deckenlicht(t, -12.9, 3.6, staerke=2.8, reichweite=6.0)
    deckenlicht(t, -12.9, 7.4, staerke=2.8, reichweite=6.0)
    return t


def bau_verhoer():
    t = Teil(PRAEFIX + 'verhoer', 6)
    baender = [(0, 1.2, 'putz_grau'), (1.2, H, 'putz')]
    raumhuelle(t, 6, 'beton', baender)
    x0, x1 = RAEUME[6][1]
    # Trennwand mit Einwegspiegel zwischen Verhoerraum (Sued) und Beobachtungsraum (Nord)
    ys, yn = 6.4, 6.55
    wf_s = wandrahmen((x0, ys), (x1, ys))
    wf_n = wandrahmen((x1, yn), (x0, yn))
    fenster = (-9.4, -7.4, 0.9, 2.1)
    tuer = (-6.95, -5.95, 0.0, 2.1)
    for wf in (wf_s, wf_n):
        oe = [(*s_von(wf, fenster[0], fenster[1]), fenster[2], fenster[3]), (*s_von(wf, tuer[0], tuer[1]), tuer[2], tuer[3])]
        wand(t, wf, baender, oe)
        sockelleiste(t, wf, oe)
        zarge(t, wf, *s_von(wf, tuer[0], tuer[1]), tuer[3])
        zarge(t, wf, *s_von(wf, fenster[0], fenster[1]), fenster[3], zb=fenster[2], unten=True, b=0.05)
    laibung(t, wf_s, *s_von(wf_s, tuer[0], tuer[1]), 0.0, tuer[3], yn - ys, 'dunkelgrau', boden='beton')
    laibung(t, wf_s, *s_von(wf_s, fenster[0], fenster[1]), fenster[2], fenster[3], yn - ys, 'dunkelgrau', boden='dunkelgrau')
    # Spiegelglas nur zur Verhoerseite sichtbar (Rueckseite wird nicht gezeichnet = von hinten durchsichtig)
    ym = (ys + yn) / 2
    t.poly('glas', [(fenster[0], ym, fenster[2]), (fenster[1], ym, fenster[2]), (fenster[1], ym, fenster[3]), (fenster[0], ym, fenster[3])],
           n=(0, -1, 0), uv=VOLL_UV, kol='DEFAULT')
    # Verhoertisch und Stuehle
    wbox(t, 'edelstahl', (-8.6, 3.2, 0.72), (-7.0, 4.0, 0.75), kol='METAL_SOLID_MEDIUM')
    for x, y in ((-8.55, 3.25), (-7.1, 3.25), (-8.55, 3.9), (-7.1, 3.9)):
        wbox(t, 'dunkelgrau', (x, y, 0), (x + 0.05, y + 0.05, 0.72), kol=False, ohne=('unten', 'oben'))
    for x in (-7.93, -7.69):                                                              # Haltebuegel auf der Platte
        wbox(t, 'edelstahl', (x, 3.3, 0.75), (x + 0.02, 3.33, 0.8), kol=False, ohne=('unten',))
    wbox(t, 'edelstahl', (-7.93, 3.3, 0.8), (-7.67, 3.33, 0.82), kol=False)
    stuhl(t, (-7.8, 2.75), 90, sitz='dunkelgrau', gestell='dunkelgrau')
    stuhl(t, (-8.3, 4.5), -90, sitz='dunkelgrau', gestell='dunkelgrau')
    stuhl(t, (-7.3, 4.5), -90, sitz='dunkelgrau', gestell='dunkelgrau')
    wbox(t, 'schwarz', (-9.95, 1.2, 2.85), (-9.75, 1.4, 3.0), kol=False)                 # Kamera in der Ecke
    # Beobachtungsraum
    wbox(t, 'hellgrau', (-9.6, 6.6, 0.72), (-7.4, 7.2, 0.75), kol='WOOD_SOLID_MEDIUM')
    for x in (-9.57, -7.47):
        wbox(t, 'dunkelgrau', (x, 6.63, 0), (x + 0.04, 7.17, 0.72), kol=False, ohne=('unten',))
    monitor(t, (-7.8, 6.75, 0), 90)
    buerostuhl(t, (-9.0, 7.6), -90)
    buerostuhl(t, (-8.1, 7.6), -90)
    deckenlicht(t, -7.8, 3.6, staerke=3.6, reichweite=6.0, farbe=LICHT_KALT)
    deckenlicht(t, -7.8, 8.3, lx=0.6, staerke=1.6, reichweite=4.5)
    return t


def bau_zellen():
    t = Teil(PRAEFIX + 'zellen', 7)
    baender = [(0, 1.2, 'putz_grau'), (1.2, H, 'putz')]
    info = raumhuelle(t, 7, 'beton', baender, fenster_art='glas')
    x0, x1 = RAEUME[7][1]
    yg = 6.2                                                          # Gitterlinie der Zellen
    zellen = [(-5.5, -1.48), (-1.33, 2.68), (2.83, 6.85)]
    for wx0, wx1 in ((-1.48, -1.33), (2.68, 2.83)):
        trennwand(t, wx0, wx1, yg, IY1, baender)
    # Sturz ueber den Gittern bis zur Decke
    sturz_s = wandrahmen((x0, yg - 0.075), (x1, yg - 0.075))
    wand(t, sturz_s, [(2.7, H, 'putz')])
    for wx0, wx1 in zellen:
        wand(t, wandrahmen((wx1, yg + 0.075), (wx0, yg + 0.075)), [(2.7, H, 'putz')])
    t.poly('putz', [(x0, yg - 0.075, 2.7), (x1, yg - 0.075, 2.7), (x1, yg + 0.075, 2.7), (x0, yg + 0.075, 2.7)], n=-Z)
    a3, d, n = np.array([0.0, yg, 0.0]), np.array([1.0, 0, 0]), np.array([0, -1.0, 0])
    for nr, (cx0, cx1) in enumerate(zellen, 1):
        tuer0, tuer1 = cx1 - 0.9, cx1
        gitter(t, a3, d, n, cx0 + 0.03, tuer0 - 0.03, 0.0, 2.7)
        for px, breite, ohne in ((cx0, 0.03, ('west',) if cx0 == x0 else ()), (tuer0 - 0.03, 0.06, ()),
                                 (cx1 - 0.03, 0.03, ('ost',) if cx1 == x1 else ())):
            wbox(t, 'dunkelgrau', (px, yg - 0.03, 0), (px + breite, yg + 0.03, 2.7), kol=False, ohne=('unten',) + ohne)
        # offene Zellentuer (nach aussen aufgeschwenkt)
        gitter(t, np.array([cx1 - 0.06, yg - 0.05, 0.0]), np.array([0, -1.0, 0]), np.array([1.0, 0, 0]), 0.05, 0.86, 0.02, 2.6)
        wandschild(t, sturz_s, (cx0 + cx1) / 2 - x0, 2.95, 0.2, f'ZELLE {nr}')
        # Pritsche mit Matratze, Edelstahl-WC
        wbox(t, 'beton', (cx0 + 0.25, 9.05, 0), (cx0 + 2.25, 9.7, 0.45), kol='CONCRETE', ohne=('unten', 'nord'))
        wbox(t, 'blau', (cx0 + 0.3, 9.1, 0.45), (cx0 + 2.2, 9.65, 0.5), kol=False, ohne=('unten',))
        wbox(t, 'edelstahl', (cx1 - 0.62, 9.2, 0), (cx1 - 0.22, 9.7, 0.42), kol='METAL_SOLID_MEDIUM', ohne=('unten', 'nord'))
        wbox(t, 'edelstahl', (cx1 - 0.6, 9.55, 0.42), (cx1 - 0.24, 9.7, 0.75), kol=False, ohne=('nord',))
        deckenlicht(t, (cx0 + cx1) / 2, 8.0, lx=0.6, staerke=2.0, reichweite=4.5, farbe=LICHT_KALT)
    # Aufnahme: Tresen, Messwand mit Kamera, Wartebank
    tresen(t, (-5.0, 2.3), (-2.8, 2.9), korpus='hellgrau', platte='holz', ueberstand={'sued': 0.06})
    monitor(t, (-3.9, 2.75, 0), 90, z0=1.08, breite=0.46, hoehe=0.28)
    buerostuhl(t, (-3.9, 3.55), -90)
    wf = info['o']['wf']
    s0, s1 = s_von(wf, 2.2, 3.2)
    wbx(t, 'hellgrau', wf, (s0, s1), (0, 0.02), (0.3, 1.3), kol=False, ohne=('hinten',))
    wbx(t, 'hellgrau', wf, (s0, s1), (0, 0.02), (1.3, 2.3), mats={'vorne': 'messwand'}, uvs={'vorne': VOLL_UV}, kol=False, ohne=('hinten',))
    t.poly('gelb', [(5.95, 2.4, 0.005), (6.45, 2.4, 0.005), (6.45, 3.0, 0.005), (5.95, 3.0, 0.005)], n=Z, kol=False)
    o, (r, f) = np.array([3.7, 2.7, 0.0]), rahmen(0)
    for k in range(3):
        _, fk = rahmen(k * 120 + 30)
        stab(t, 'schwarz', o + Z * 0.95 + fk * 0.03, o + fk * 0.36, dicke=0.022)
    lbox(t, 'schwarz', o, r, f, (-0.025, 0.025), (-0.025, 0.025), (0.9, 1.45), kol=False)
    lbox(t, 'schwarz', o, r, f, (-0.09, 0.09), (-0.1, 0.08), (1.45, 1.6), kol=False)
    lbox(t, 'dunkelgrau', o, r, f, (-0.045, 0.045), (0.08, 0.16), (1.48, 1.57), kol=False)
    bank(t, (-5.27, 4.4, 0), 0, 2.0, sitz='holz')
    for x in (-2.6, 3.4):
        deckenlicht(t, x, 3.6, staerke=3.0, reichweite=6.5, farbe=LICHT_KALT)
    return t


def bau_asservaten():
    t = Teil(PRAEFIX + 'asservaten', 8)
    raumhuelle(t, 8, 'beton', [(0, 1.1, 'putz_grau'), (1.1, H, 'putz')])
    x0, x1 = RAEUME[8][1]
    yg = 3.8
    a3, d, n = np.array([0.0, yg, 0.0]), np.array([1.0, 0, 0]), np.array([0, -1.0, 0])
    tor0, tor1 = 13.9, 14.9
    gitter(t, a3, d, n, x0 + 0.03, tor0, 0.0, 2.6, abstand=0.11, st=0.022)
    gitter(t, a3, d, n, tor1, x1 - 0.03, 0.0, 2.6, abstand=0.11, st=0.022)
    for px in (tor0 - 0.03, tor1 - 0.03):
        wbox(t, 'dunkelgrau', (px, yg - 0.03, 0), (px + 0.06, yg + 0.03, 2.6), kol=False, ohne=('unten',))
    wbox(t, 'dunkelgrau', (x0, yg - 0.04, 2.6), (x1, yg + 0.04, 2.68), kol=False, ohne=('west', 'ost'))
    gitter(t, np.array([tor1 - 0.06, yg + 0.05, 0.0]), np.array([0, 1.0, 0]), np.array([1.0, 0, 0]), 0.05, 0.92, 0.02, 2.5,
           abstand=0.11, st=0.022)
    tresen(t, (9.0, 3.2), (12.0, 3.75), korpus='hellgrau', platte='holz', ueberstand={'sued': 0.06})
    monitor(t, (10.0, 3.55, 0), -90, z0=1.08, breite=0.46, hoehe=0.28)
    # Lagerbereich hinter dem Gitter
    regal(t, (11.35, 9.38, 0), -90, 7.5, seed=1)
    regal(t, (11.0, 6.7, 0), -90, 5.0, seed=2)
    regal(t, (11.0, 6.1, 0), 90, 5.0, seed=3)
    for yc in (4.85, 5.95):
        lbox(t, 'dunkelgrau', (x0, yc, 0), *rahmen(0), (-0.5, 0.5), (0, 0.6), (0, 2.0), kol='METAL_SOLID_MEDIUM', ohne=('unten', 'hinten'))
        lbox(t, 'schwarz', (x0, yc, 0), *rahmen(0), (-0.004, 0.004), (0.6, 0.602), (0.05, 1.95), kol=False,
             ohne=('hinten', 'oben', 'unten', 'links', 'rechts'))
        for su in (-0.08, 0.05):
            lbox(t, 'edelstahl', (x0, yc, 0), *rahmen(0), (su, su + 0.03), (0.6, 0.625), (0.95, 1.15), kol=False, ohne=('hinten',))
    for x, y in ((9.2, 2.4), (11.0, 5.2), (11.0, 8.1), (14.4, 5.2)):
        deckenlicht(t, x, y, staerke=2.8, reichweite=6.0, farbe=LICHT_KALT)
    return t


# ---------------------------------------------------------------------------------------------------- Aussenhuelle
def fenster_aussen(t, wf, s0, s1, zb, zt, tiefe=0.15):
    a3, d, n, _ = wf

    def P(s, z, tt):
        return a3 + d * s + n * tt + Z * z
    t.poly('fassade', [P(s0, zb, 0), P(s0, zb, -tiefe), P(s0, zt, -tiefe), P(s0, zt, 0)], n=d, kol=False)
    t.poly('fassade', [P(s1, zb, 0), P(s1, zb, -tiefe), P(s1, zt, -tiefe), P(s1, zt, 0)], n=-d, kol=False)
    t.poly('fassade', [P(s0, zt, 0), P(s1, zt, 0), P(s1, zt, -tiefe), P(s0, zt, -tiefe)], n=-Z, kol=False)
    t.poly('fassade', [P(s0, zb, 0), P(s1, zb, 0), P(s1, zb, -tiefe), P(s0, zb, -tiefe)], n=Z, kol=False)
    t.poly('glas', [P(s0, zb, -tiefe + 0.04), P(s1, zb, -tiefe + 0.04), P(s1, zt, -tiefe + 0.04), P(s0, zt, -tiefe + 0.04)], n=n,
           uv=VOLL_UV, kol=False)
    e, rb = 0.003, 0.06
    profile = [(s0 + e, s0 + rb, zb + e, zt - e), (s1 - rb, s1 - e, zb + e, zt - e), (s0 + rb, s1 - rb, zt - rb, zt - e),
               (s0 + rb, s1 - rb, zb + e, zb + rb)]
    if s1 - s0 > 1.4:
        sm = (s0 + s1) / 2
        profile.append((sm - 0.03, sm + 0.03, zb + rb, zt - rb))
    for sa, sb, za, zz in profile:
        wbx(t, 'dunkelgrau', wf, (sa, sb), (-tiefe + 0.02, -tiefe + 0.07), (za, zz), kol=False)
    wbx(t, 'edelstahl', wf, (s0 - 0.04, s1 + 0.04), (-tiefe + 0.075, 0.06), (zb - 0.035, zb + 0.006), kol=False, ohne=('hinten',))


def bau_aussen():
    t = Teil(PRAEFIX + 'aussen', 0)
    fassaden = {'s': wandrahmen((AX0, AY0), (AX1, AY0)), 'n': wandrahmen((AX1, AY1), (AX0, AY1)),
                'w': wandrahmen((AX0, AY1), (AX0, AY0)), 'o': wandrahmen((AX1, AY0), (AX1, AY1))}
    ebene = {'s': (1, AY0), 'n': (1, AY1), 'w': (0, AX0), 'o': (0, AX1)}
    for seite, wf in fassaden.items():
        achse, c = ebene[seite]
        tueren = [tu for tu in TUEREN if tu['nach'] == 0 and tu['achse'] == achse and min(abs(c - v) for v in tu['wand']) < 1e-6]
        oe_tuer = [(*s_von(wf, *tu['w']), 0.0, tu['h']) for tu in tueren]
        oe_fenster = [(*s_von(wf, w0, w1), zb, zt) for fs, w0, w1, zb, zt in FENSTER if fs == seite]
        wand(t, wf, [(-1.0, 0.45, 'sockel'), (0.45, 4.3, 'fassade')], oe_tuer + oe_fenster, kol=False)
        a3, d, n, L = wf
        for sa, sb, za, zb in rechtecke(L, -1.0, 4.36, oe_tuer):
            t.kol_poly('CONCRETE', [a3 + d * sa + Z * za, a3 + d * sb + Z * za, a3 + d * sb + Z * zb, a3 + d * sa + Z * zb])
        for s0, s1, zb, zt in oe_fenster:
            fenster_aussen(t, wf, s0, s1, zb, zt)
        for s0, s1, _, h in oe_tuer:
            zarge(t, wf, s0, s1, h, 'dunkelgrau', b=0.09, tiefe=0.03)
        # dunkelblaues Band unter der Attika
        wbx(t, 'navy', wf, (-0.012, L + 0.012), (0, 0.008), (4.02, 4.18), kol=False, ohne=('hinten',))
    # Dach, Attika, Abdeckung
    t.poly('dach', [(IX0, IY0, 3.6), (IX1, IY0, 3.6), (IX1, IY1, 3.6), (IX0, IY1, 3.6)], n=Z, kol='ROOF_FELT')
    for wf in raumwaende(IX0, IX1, IY0, IY1).values():
        wand(t, wf, [(3.6, 4.3, 'fassade')], kol='CONCRETE')
    for a, b in [((AX0 - 0.03, AY0 - 0.03), (AX1 + 0.03, IY0 + 0.03)), ((AX0 - 0.03, IY1 - 0.03), (AX1 + 0.03, AY1 + 0.03)),
                 ((AX0 - 0.03, IY0 + 0.03), (IX0 + 0.03, IY1 - 0.03)), ((IX1 - 0.03, IY0 + 0.03), (AX1 + 0.03, IY1 - 0.03))]:
        wbox(t, 'edelstahl', (a[0], a[1], 4.3), (b[0], b[1], 4.36), kol='METAL_SOLID_MEDIUM')
    # Dachaufbauten
    for xa in (-6.0, -2.8):
        wbox(t, 'metall', (xa, 3.0, 3.6), (xa + 1.8, 4.2, 4.6), kol='METAL_SOLID_MEDIUM', ohne=('unten',))
        zylinder(t, 'schwarz', xa + 0.9, 3.6, 0.42, 4.6, 4.62, seg=16, kol=False)
    zylinder(t, 'edelstahl', 6.0, -4.0, 0.18, 3.6, 4.5, seg=12, kol='METAL_SOLID_MEDIUM')
    wbox(t, 'dunkelgrau', (9.0, -6.0, 3.6), (10.0, -5.0, 3.95), kol='METAL_SOLID_MEDIUM', ohne=('unten',))
    wbox(t, 'dunkelgrau', (12.2, 6.2, 3.6), (12.8, 6.8, 3.7), kol='METAL_SOLID_MEDIUM', ohne=('unten',))
    zylinder(t, 'edelstahl', 12.5, 6.5, 0.06, 3.7, 11.0, seg=8, kol=False)
    zylinder(t, 'edelstahl', 12.5, 6.5, 0.02, 11.0, 12.6, seg=6, kol=False)
    wbox(t, 'edelstahl', (12.0, 6.47, 9.8), (13.0, 6.53, 9.86), kol=False)
    wbox(t, 'edelstahl', (12.47, 6.0, 10.4), (12.53, 7.0, 10.46), kol=False)
    # Vordach ueber dem Haupteingang mit Downlights
    wbox(t, 'weiss', (-13.6, -12.2, 2.95), (-8.3, AY0, 3.15), mats={'oben': 'edelstahl', 'sued': 'navy', 'west': 'navy', 'ost': 'navy'},
         ohne=('nord',), kol='METAL_SOLID_MEDIUM')
    for x in (-12.3, -9.6):
        t.poly('leucht_weiss', [(x - 0.15, -11.25, 2.945), (x + 0.15, -11.25, 2.945), (x + 0.15, -10.95, 2.945), (x - 0.15, -10.95, 2.945)],
               n=-Z, kol=False)
        t.licht((x, -11.1, 2.7), staerke=4.0, reichweite=6.5, farbe=LICHT_WARM, zeit=NACHT)
    # Schriftzug POLIZEI (leuchtend) und Wappen ueber dem Eingang
    wf = fassaden['s']
    text3d(t, 'leucht_weiss', 'POLIZEI', np.array([-10.95, AY0, 3.3]), wf[1], wf[2], 0.56)
    abzeichen(t, np.array([-13.25, AY0, 3.6]), wf[1], wf[2], 0.72)
    # kleines Vordach und Leuchte am Seitenausgang
    wbox(t, 'weiss', (AX1, -1.35, 2.5), (16.9, 0.85, 2.62), mats={'oben': 'edelstahl', 'ost': 'navy', 'sued': 'navy', 'nord': 'navy'},
         ohne=('west',), kol='METAL_SOLID_MEDIUM')
    # Wandleuchten (Nacht)
    leuchten = [((-15.4, AY0), (0, -1)), ((15.4, AY0), (0, -1)), ((-8.0, AY1), (0, 1)), ((8.0, AY1), (0, 1)), ((AX1, -0.25), (1, 0))]
    for (x, y), (nx, ny) in leuchten:
        z = 2.95 if abs(nx) < 0.5 else 2.35
        if abs(nx) > 0.5:
            wbox(t, 'dunkelgrau', (x, y - 0.15, z), (x + 0.12, y + 0.15, z + 0.12), mats={'unten': 'leucht_weiss'}, ohne=('west',), kol=False)
        else:
            y0, y1 = (y - 0.12, y) if ny < 0 else (y, y + 0.12)
            wbox(t, 'dunkelgrau', (x - 0.15, y0, z), (x + 0.15, y1, z + 0.12), mats={'unten': 'leucht_weiss'},
                 ohne=('nord',) if ny < 0 else ('sued',), kol=False)
        t.licht((x + nx * 0.35, y + ny * 0.35, z - 0.1), staerke=3.0, reichweite=6.0, farbe=LICHT_WARM, zeit=NACHT)
    # Vorplatz mit Bordstein, Poller, Hinweisschild; Podest am Seitenausgang
    t.poly('pflaster', [(-17.5, -14.8, 0), (17.5, -14.8, 0), (17.5, AY0, 0), (-17.5, AY0, 0)], n=Z)
    wbox(t, 'beton', (-17.5, -15.0, -0.6), (17.5, -14.8, 0.0), ohne=('unten', 'nord'), kol='CONCRETE')
    for xs, nx in ((-17.5, -1), (17.5, 1)):
        t.poly('beton', [(xs, -14.8, -0.6), (xs, AY0, -0.6), (xs, AY0, 0), (xs, -14.8, 0)], n=(nx, 0, 0))
    wbox(t, 'beton', (AX1, -1.6, -0.6), (18.0, 1.1, 0.0), ohne=('unten', 'west'), kol='CONCRETE')
    for x in (-13.5, -12.0, -10.5, -9.0, -7.5):
        zylinder(t, 'dunkelgrau', x, -13.4, 0.1, 0.0, 0.85, seg=10, kol=False)
        zylinder(t, 'weiss', x, -13.4, 0.102, 0.66, 0.72, seg=10, kol=False, deckel=False)
        wbox_kol(t, 'METAL_SOLID_MEDIUM', (x - 0.1, -13.5, 0), (x + 0.1, -13.3, 0.85))
    uv, aspekt = schild_uv('POLIZEI')
    b = 0.55 * aspekt
    lbox(t, 'navy', (-15.2, -14.4, 2.0), *rahmen(-90), (-b / 2, b / 2), (-0.03, 0.03), (-0.275, 0.275),
         mats={'vorne': 'schild_leucht', 'hinten': 'schild_leucht'}, uvs={'vorne': uv, 'hinten': uv}, kol=False)
    for su in (-b / 2 - 0.05, b / 2 + 0.0):
        lbox(t, 'edelstahl', (-15.2, -14.4, 0), *rahmen(-90), (su, su + 0.05), (-0.025, 0.025), (0, 2.3), kol='METAL_SOLID_SMALL',
             ohne=('unten',))
    return t


# ---------------------------------------------------------------------------------------------------- Ausgabe
def gruppen_nach_shader(t):
    """Fasst die Flaechen eines Teils je Shader (Datei + Textur + Leuchtkraft) zusammen."""
    shader, stuecke = [], []
    schluessel = {}
    for (mat, _), g in sorted(t.gruppen.items()):
        m = MAT[mat]
        k = ('emissive.sps' if 'e' in m else 'default.sps', PRAEFIX + m['t'], m.get('e', 1.0))
        if k not in schluessel:
            schluessel[k] = len(shader)
            shader.append(dict(datei=k[0], textur=k[1], emissiv=k[2]))
            stuecke.append([])
        stuecke[schluessel[k]] += list(zip(g['pos'], g['nor'], g['uv'], g['idx']))
    aus = []
    for i, st in enumerate(stuecke):
        pos, nor, uv, idx = zusammenfassen(st)
        assert len(pos) <= 65535, (t.name, len(pos))
        aus.append(dict(shader=i, pos=pos, nor=nor, uv=uv, idx=idx, farbe=np.full((len(pos), 4), 255, np.uint8)))
    return aus, shader


def kollision_teile(teile):
    tri = np.array([d for t in teile for d, _ in t.kol])
    mat = [m for t in teile for _, m in t.kol]
    raum = [t.raum for t in teile for _ in t.kol]
    return [dict(pos=tri.reshape(-1, 3), dreiecke=np.arange(len(tri) * 3).reshape(-1, 3), material=mat, raum=raum)]


def main():
    for f in os.listdir(XML):
        if f.endswith('.xml') and f != TXD + '.ytd.xml':
            os.remove(os.path.join(XML, f))
    raeume = [bau_eingang(), bau_buero(), bau_besprechung(), bau_flur(), bau_umkleide(), bau_verhoer(), bau_zellen(), bau_asservaten()]
    aussen = bau_aussen()

    archetypen, grenzen = [], {}
    print(f'{"Teil":22s} {"Ecken":>7s} {"Dreiecke":>8s} {"Kollision":>9s} {"Lichter":>7s}')
    for t in raeume + [aussen]:
        geos, shader = gruppen_nach_shader(t)
        kol = kollision_teile([t]) if t is aussen else None
        bmin, bmax, mitte, radius = gx.drawable_schreiben(os.path.join(XML, t.name + '.ydr.xml'), t.name, geos, shader, t.lichter,
                                                           kollision=kol)
        grenzen[t.name] = (bmin, bmax)
        lod = 500 if t is aussen else 150
        archetypen.append(dict(name=t.name, lod=lod, bmin=bmin, bmax=bmax, mitte=mitte, radius=radius, txd=TXD, flags=32))
        print(f'{t.name:22s} {sum(len(g["pos"]) for g in geos):7d} {sum(len(g["idx"]) // 3 for g in geos):8d} {len(t.kol):9d} '
              f'{len(t.lichter):7d}')

    n_tri, n_ecken = gx.kollision_schreiben(os.path.join(XML, MLO_NAME + '.ybn.xml'), kollision_teile(raeume))
    print(f'MLO-Kollision: {n_tri} Dreiecke, {n_ecken} Ecken')

    # Raeume und Portale
    mitten = {rid: ((x[0] + x[1]) / 2, (y[0] + y[1]) / 2) for rid, (_, x, y) in RAEUME.items()}
    portale, zaehler = [], {rid: 0 for rid in range(9)}
    extra = {rid: [] for rid in RAEUME}
    for tu in TUEREN:
        c = sum(tu['wand']) / 2
        w0, w1, h = tu['w'][0], tu['w'][1], tu['h']
        ecken = np.array([(w0, c, 0), (w1, c, 0), (w1, c, h), (w0, c, h)] if tu['achse'] == 1 else
                         [(c, w0, 0), (c, w1, 0), (c, w1, h), (c, w0, h)], float)
        richtung = np.zeros(3)
        richtung[tu['achse']] = 1.0 if c > mitten[tu['von']][tu['achse']] else -1.0
        if np.dot(np.cross(ecken[1] - ecken[0], ecken[2] - ecken[0]), richtung) < 0:
            ecken = ecken[::-1]
        portale.append(dict(von=tu['von'], nach=tu['nach'], ecken=ecken.tolist(),
                            flags=PORTAL_FLAGS_AUSSEN if 0 in (tu['von'], tu['nach']) else 0))
        zaehler[tu['von']] += 1
        zaehler[tu['nach']] += 1
        for rid in (tu['von'], tu['nach']):
            if rid:
                extra[rid].append(ecken)
    raum_defs = []
    for i, t in enumerate(raeume):
        rid = t.raum
        bmin, bmax = grenzen[t.name]
        pts = np.vstack([bmin, bmax] + extra[rid])
        raum_defs.append(dict(name=RAEUME[rid][0], bmin=pts.min(0) - 0.05, bmax=pts.max(0) + 0.05, objekte=[i], portale=zaehler[rid],
                              flags=RAUM_FLAGS, tcm=RAUM_TIMECYCLE))
    mlo_min = np.min([r['bmin'] for r in raum_defs], axis=0)
    mlo_max = np.max([r['bmax'] for r in raum_defs], axis=0)
    raum_defs.insert(0, dict(name='limbo', bmin=mlo_min, bmax=mlo_max, objekte=[], portale=zaehler[0], flags=RAUM_FLAGS, tcm=RAUM_TIMECYCLE))
    mlo_mitte = (mlo_min + mlo_max) / 2
    mlo = dict(name=MLO_NAME, lod=200, bmin=mlo_min, bmax=mlo_max, mitte=mlo_mitte, radius=float(np.linalg.norm(mlo_max - mlo_mitte)),
               txd='', physik=MLO_NAME,
               entities=[dict(archetyp=t.name, pos=(0, 0, 0), lod=150, flags=1572896, guid=1000 + i) for i, t in enumerate(raeume)],
               raeume=raum_defs, portale=portale)
    gx.maptypes_schreiben(os.path.join(XML, YTYP_NAME + '.ytyp.xml'), YTYP_NAME, archetypen, mlo)

    # Platzierung in der Welt (ymap): Aussenhuelle als normales Objekt, Innenraum als MLO-Instanz an gleicher Stelle
    pos = np.array(WELT_POS, float)
    w = math.radians(WELT_RICHTUNG)
    rot = np.array([[math.cos(w), -math.sin(w), 0], [math.sin(w), math.cos(w), 0], [0, 0, 1]])
    amin, amax = grenzen[aussen.name]
    ecken = np.array([[x, y, z] for x in (amin[0], amax[0]) for y in (amin[1], amax[1]) for z in (amin[2], amax[2])]) @ rot.T + pos
    emin, emax = ecken.min(0), ecken.max(0)
    gx.mapdata_schreiben(os.path.join(XML, YMAP_NAME + '.ymap.xml'), YMAP_NAME,
                         [dict(archetyp=aussen.name, pos=tuple(pos), rot=gx.quat_um_z(-WELT_RICHTUNG), lod=500, flags=1572896, guid=48151)],
                         [], (emin - 500, emax + 500, emin, emax))
    gx.mapdata_schreiben(os.path.join(XML, MILO_NAME + '.ymap.xml'), MILO_NAME, [],
                         [dict(archetyp=MLO_NAME, pos=tuple(pos), rot=gx.quat_um_z(WELT_RICHTUNG), lod=200, flags=1572865, guid=48152,
                               lod_stufe='LODTYPES_DEPTH_HD', ausgaenge=zaehler[0])],
                         (emin - 100, emax + 100, emin, emax), content_flags=9)
    gx.manifest_schreiben(os.path.join(XML, '_manifest.ymf.pso.xml'), MLO_NAME, MILO_NAME, YTYP_NAME, [MLO_NAME])
    gx.texturen_schreiben(os.path.join(XML, TXD + '.ytd.xml'), list(TEXTUREN.values()))

    # Namen fuer die Pruefung (Hash -> Text) und Daten fuer die Blender-Vorschau
    with open(os.path.join(XML, 'namen.txt'), 'w', encoding='utf-8') as d:
        d.write('\n'.join([t.name for t in raeume + [aussen]] + [MLO_NAME, TXD, YTYP_NAME, YMAP_NAME, MILO_NAME, RAUM_TIMECYCLE]
                          + [r['name'] for r in raum_defs]
                          + [PRAEFIX + v['t'] for v in MAT.values()]))
    vorschau = {}
    for t in raeume + [aussen]:
        for (mat, ebene), g in t.gruppen.items():
            k = f'{t.name}|{mat}|{ebene}'
            pos, nor, uv, idx = zusammenfassen(zip(g['pos'], g['nor'], g['uv'], g['idx']))
            vorschau[k + '|pos'] = pos.astype(np.float32)
            vorschau[k + '|nor'] = nor.astype(np.float32)
            vorschau[k + '|uv'] = uv.astype(np.float32)
            vorschau[k + '|idx'] = idx.astype(np.int32)
        if t.lichter:
            vorschau[f'{t.name}|lichter'] = np.array([list(li['pos']) + list(li.get('farbe', LICHT_WARM)) + [li.get('staerke', 3.0),
                                                      li.get('reichweite', 7.0)] for li in t.lichter], np.float32)
    np.savez_compressed(os.path.join(HIER, 'vorschau.npz'), **vorschau)
    with open(os.path.join(HIER, 'vorschau.json'), 'w', encoding='utf-8') as d:
        json.dump(dict(mat={k: dict(t=v['t'], e=v.get('e', 0)) for k, v in MAT.items()},
                       portale=portale, raeume=[dict(name=r['name'], bmin=list(map(float, r['bmin'])), bmax=list(map(float, r['bmax'])))
                                                for r in raum_defs]), d, indent=1)
    print('Portale:', len(portale), ' Ausgaenge:', zaehler[0], ' Raeume:', [r['name'] for r in raum_defs])


if __name__ == '__main__':
    main()
