"""DDS-Dateien (DXT1/DXT5 mit Mipmaps) aus RGBA-Arrays schreiben, komprimiert mit etcpak."""
import struct

import etcpak
import numpy as np


def mipmaps(rgba):
    stufen = [rgba]
    bild = rgba
    while bild.shape[0] > 4 and bild.shape[1] > 4:
        b = bild.astype(np.uint16)
        bild = ((b[0::2, 0::2] + b[1::2, 0::2] + b[0::2, 1::2] + b[1::2, 1::2] + 2) // 4).astype(np.uint8)
        stufen.append(bild)
    return stufen


def dds_schreiben(pfad, rgba, mit_alpha=False):
    """rgba: (H, W, 4) uint8, H und W Zweierpotenzen >= 4. Gibt (Breite, Hoehe, Mipmaps, Format) zurueck."""
    rgba = np.ascontiguousarray(rgba, dtype=np.uint8)
    h, w = rgba.shape[:2]
    stufen = mipmaps(rgba)
    packen = etcpak.compress_bc3 if mit_alpha else etcpak.compress_bc1
    daten = [packen(np.ascontiguousarray(s).tobytes(), s.shape[1], s.shape[0]) for s in stufen]
    fourcc = b'DXT5' if mit_alpha else b'DXT1'
    kopf = struct.pack('<4sIIIIIII44x', b'DDS ', 124, 0x1 | 0x2 | 0x4 | 0x1000 | 0x20000 | 0x80000, h, w, len(daten[0]), 0,
                       len(stufen))
    pixelformat = struct.pack('<II4sIIIII', 32, 0x4, fourcc, 0, 0, 0, 0, 0)
    caps = struct.pack('<IIIII', 0x1000 | 0x400000 | 0x8, 0, 0, 0, 0)
    with open(pfad, 'wb') as d:
        d.write(kopf + pixelformat + caps + b''.join(daten))
    return w, h, len(stufen), ('D3DFMT_DXT5' if mit_alpha else 'D3DFMT_DXT1')
