"""Prueft, ob Boeden, Decken und Raumwaende in den Raum zeigen und die Fassade nach aussen."""
import numpy as np
import wache as w

D = np.load('vorschau.npz')
fehler = 0
for key in D.files:
    if not key.endswith('|pos'):
        continue
    teil, mat, ebene = key[:-4].split('|')
    P = D[key]
    I = D[key[:-4] + '|idx'].reshape(-1, 3)
    tri = P[I]
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    m = tri.mean(1)
    if teil == 'pwache_aussen':
        for achse, wert, richtung in ((0, -16, -1), (0, 16, 1), (1, -10, -1), (1, 10, 1)):
            auf = (np.abs(tri[:, :, achse] - wert).max(1) < 1e-4) & (np.abs(n[:, achse]) > 0.99)
            falsch = auf & (n[:, achse] * richtung < 0)
            fehler += falsch.sum()
            if falsch.any():
                print('Fassade falsch:', key, falsch.sum())
        continue
    rid = next(r for r, (name, _, _) in w.RAEUME.items() if teil == w.PRAEFIX + name)
    _, (x0, x1), (y0, y1) = w.RAEUME[rid]
    pruefungen = [(0, x0, 1), (0, x1, -1), (1, y0, 1), (1, y1, -1), (2, 0.0, 1), (2, w.H, -1)]
    for achse, wert, richtung in pruefungen:
        auf = (np.abs(tri[:, :, achse] - wert).max(1) < 1e-4) & (np.abs(n[:, achse]) > 0.99)
        if achse == 2:   # nur Flaechen, die den Raum bedecken (nicht z.B. Moebelunterseiten auf z=0)
            auf &= (m[:, 0] > x0) & (m[:, 0] < x1) & (m[:, 1] > y0) & (m[:, 1] < y1) & (mat in ('decke', 'fliesen', 'teppich', 'beton'))
        falsch = auf & (n[:, achse] * richtung < 0)
        if falsch.any():
            fehler += falsch.sum()
            print('falsch:', key, 'Ebene', 'xyz'[achse], '=', wert, falsch.sum())
print('Fehler gesamt:', fehler)
