"""Kleiner PNG-Schreiber (RGB/RGBA, 8 Bit) ohne weitere Bibliotheken."""
import struct
import zlib

import numpy as np


def png_schreiben(pfad, bild):
    bild = np.ascontiguousarray(bild, dtype=np.uint8)
    h, w, k = bild.shape
    farbtyp = {3: 2, 4: 6}[k]
    roh = b''.join(b'\x00' + bild[y].tobytes() for y in range(h))

    def block(typ, daten):
        return struct.pack('>I', len(daten)) + typ + daten + struct.pack('>I', zlib.crc32(typ + daten) & 0xFFFFFFFF)

    with open(pfad, 'wb') as d:
        d.write(b'\x89PNG\r\n\x1a\n')
        d.write(block(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, farbtyp, 0, 0, 0)))
        d.write(block(b'IDAT', zlib.compress(roh, 6)))
        d.write(block(b'IEND', b''))
