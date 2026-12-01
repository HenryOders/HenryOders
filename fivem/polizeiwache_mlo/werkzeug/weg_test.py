"""Begehbarkeit: Hindernisse aus der Kollision (0,15 bis 1,8 m Hoehe) auf ein 10-cm-Raster, um Figurbreite erweitern,
dann vom Vorplatz aus fluten und pruefen, ob alle wichtigen Stellen erreichbar sind."""
from collections import deque

import numpy as np
import wache as w

teile = [w.bau_eingang(), w.bau_buero(), w.bau_besprechung(), w.bau_flur(), w.bau_umkleide(), w.bau_verhoer(), w.bau_zellen(),
         w.bau_asservaten(), w.bau_aussen()]
K = np.array([d for t in teile for d, _ in t.kol])
X0, Y0, ZELLE = -18.0, -15.5, 0.1
NX, NY = int(36 / ZELLE), int(26 / ZELLE)
belegt = np.zeros((NX, NY), bool)
for tri in K:
    if tri[:, 2].max() < 0.15 or tri[:, 2].min() > 1.8:
        continue
    kanten = max(np.linalg.norm(tri[1] - tri[0]), np.linalg.norm(tri[2] - tri[0]), np.linalg.norm(tri[2] - tri[1]))
    n = max(2, int(kanten / 0.04))
    a, b = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n))
    m = (a + b) <= 1
    p = tri[0] + a[m, None] * (tri[1] - tri[0]) + b[m, None] * (tri[2] - tri[0])
    p = p[(p[:, 2] > 0.15) & (p[:, 2] < 1.8)]
    ix = ((p[:, 0] - X0) / ZELLE).astype(int)
    iy = ((p[:, 1] - Y0) / ZELLE).astype(int)
    ok = (ix >= 0) & (ix < NX) & (iy >= 0) & (iy < NY)
    belegt[ix[ok], iy[ok]] = True
# Figur ~ 0,3 m Radius
r = 3
gross = belegt.copy()
for dx in range(-r, r + 1):
    for dy in range(-r, r + 1):
        if dx * dx + dy * dy <= r * r:
            gross |= np.roll(np.roll(belegt, dx, 0), dy, 1)


def zelle(x, y):
    return int((x - X0) / ZELLE), int((y - Y0) / ZELLE)


start = zelle(-11.0, -13.0)
erreicht = np.zeros_like(gross)
q = deque([start])
erreicht[start] = True
while q:
    i, j = q.popleft()
    for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        a, b = i + di, j + dj
        if 0 <= a < NX and 0 <= b < NY and not gross[a, b] and not erreicht[a, b]:
            erreicht[a, b] = True
            q.append((a, b))
ziele = {
    'Empfang Wartebereich': (-14.3, -3.5), 'Hinter dem Tresen': (-8.0, -2.3), 'Buero': (0.2, -3.0), 'Buero am Fenster': (-2.5, -8.6), 'Buero zwischen Tischgruppen': (0.15, -5.7),
    'Besprechung': (10.5, -3.0), 'Flur West': (-14.5, -0.25), 'Seitenausgang aussen': (17.2, -0.25), 'Umkleide an den Spinden': (-14.4, 5.2), 'Umkleide Nordspinde': (-12.0, 8.7),
    'Verhoerraum': (-8.9, 2.4), 'Beobachtungsraum': (-6.4, 8.5), 'Aufnahme': (1.5, 3.5), 'Zelle 1': (-3.5, 7.5),
    'Zelle 2': (0.5, 7.5), 'Zelle 3': (4.5, 7.5), 'Asservaten Ausgabe': (10.5, 2.4), 'Asservaten Lager': (11.0, 8.0),
}
fehler = 0
for name, (x, y) in ziele.items():
    i, j = zelle(x, y)
    ok = bool(erreicht[i, j])
    fehler += not ok
    print(f'{name:22s} {"erreichbar" if ok else "NICHT erreichbar"}{"" if not gross[i, j] else " (Punkt liegt im Hindernis)"}')
print('Fehler gesamt:', fehler)
