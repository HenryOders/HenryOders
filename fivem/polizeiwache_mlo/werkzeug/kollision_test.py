"""Rechnerische Pruefung der Kollision: Boden ohne Loecher (mit richtiger Raum-ID) und freie Durchgaenge."""
import numpy as np
import wache as w

raeume = [w.bau_eingang(), w.bau_buero(), w.bau_besprechung(), w.bau_flur(), w.bau_umkleide(), w.bau_verhoer(), w.bau_zellen(),
          w.bau_asservaten()]
aussen = w.bau_aussen()
K = np.array([d for t in raeume for d, _ in t.kol])                 # (M, 3, 3)
R = np.array([t.raum for t in raeume for _ in t.kol])
KA = np.array([d for d, _ in aussen.kol])
V = np.array([d for t in raeume + [aussen] for (mat, e), g in t.gruppen.items() for d in
              [np.concatenate(g['pos'])[np.concatenate([i + sum(len(p) for p in g['pos'][:k]) for k, i in enumerate(g['idx'])])].reshape(-1, 3, 3)]],
             dtype=object)
V = np.concatenate(list(V))


def senkrecht(tri, x, y):
    """Hoehen aller Dreiecke unter/ueber (x, y) (2D-Punkt-in-Dreieck auf der Grundflaeche)."""
    a, b, c = tri[:, 0], tri[:, 1], tri[:, 2]
    v0, v1 = c[:, :2] - a[:, :2], b[:, :2] - a[:, :2]
    v2 = np.array([x, y]) - a[:, :2]
    d00, d01, d11 = (v0 * v0).sum(1), (v0 * v1).sum(1), (v1 * v1).sum(1)
    d20, d21 = (v2 * v0).sum(1), (v2 * v1).sum(1)
    nenner = d00 * d11 - d01 * d01
    ok = np.abs(nenner) > 1e-12
    u = np.where(ok, (d11 * d20 - d01 * d21) / np.where(ok, nenner, 1), -1)
    v = np.where(ok, (d00 * d21 - d01 * d20) / np.where(ok, nenner, 1), -1)
    drin = ok & (u >= -1e-9) & (v >= -1e-9) & (u + v <= 1 + 1e-9)
    z = a[:, 2] + u * (c[:, 2] - a[:, 2]) + v * (b[:, 2] - a[:, 2])
    return drin, z


def strahl(tri, o, d, laenge):
    """Moeller-Trumbore: trifft das Segment o + t*d (0 <= t <= laenge) ein Dreieck?"""
    e1, e2 = tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]
    p = np.cross(d, e2)
    det = (e1 * p).sum(1)
    ok = np.abs(det) > 1e-12
    inv = np.where(ok, 1 / np.where(ok, det, 1), 0)
    s = o - tri[:, 0]
    u = (s * p).sum(1) * inv
    q = np.cross(s, e1)
    v = (q * d).sum(1) * inv
    t = (e2 * q).sum(1) * inv
    return ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t >= 0) & (t <= laenge)


fehler = 0
# 1) Boden in jedem Raum: Raster alle 25 cm, direkt unter jedem Punkt muss Boden (z = 0) mit der Raum-ID liegen
for rid, (name, (x0, x1), (y0, y1)) in w.RAEUME.items():
    luecken = 0
    for x in np.arange(x0 + 0.05, x1 - 0.04, 0.25):
        for y in np.arange(y0 + 0.05, y1 - 0.04, 0.25):
            drin, z = senkrecht(K, x, y)
            boden = drin & (np.abs(z) < 1e-4) & (R == rid)
            if not boden.any():
                luecken += 1
    print(f'Boden {name:12s} Luecken: {luecken}')
    fehler += luecken
# 2) Durchgaenge: Boden in der Leibung vorhanden, keine Kollision und keine sichtbare Flaeche quer im Weg
for i, tu in enumerate(w.TUEREN):
    c = sum(tu['wand']) / 2
    m = sum(tu['w']) / 2
    achse = tu['achse']
    x, y = (c, m) if achse == 0 else (m, c)
    drin, z = senkrecht(K, x, y)
    hat_boden = (drin & (np.abs(z) < 1e-4)).any()
    blockiert_k = blockiert_v = 0
    for zz in (0.3, 1.0, 1.9):
        for versatz in (-0.4, 0.0, 0.4):
            o = np.array([x, y, zz], float)
            o[1 - achse] += versatz
            d = np.zeros(3)
            d[achse] = 1.0
            o[achse] -= 0.6
            blockiert_k += strahl(np.concatenate([K, KA]), o, d, 1.2).sum()
            blockiert_v += strahl(V, o, d, 1.2).sum()
    ok = hat_boden and blockiert_k == 0 and blockiert_v == 0
    fehler += not ok
    print(f'Durchgang {tu["von"]}->{tu["nach"]}: Boden {"ja" if hat_boden else "NEIN"}, Kollision im Weg {blockiert_k}, Flaechen im Weg {blockiert_v}')
# 3) Vorplatz aussen begehbar
drin, z = senkrecht(KA, -11.0, -12.5)
print('Vorplatz Boden:', bool((drin & (np.abs(z) < 1e-4)).any()))
print('Fehler gesamt:', fehler)
