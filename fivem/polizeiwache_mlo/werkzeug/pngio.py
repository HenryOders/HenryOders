import struct
import zlib

import numpy as np


def png_lesen(pfad):
    d = open(pfad, 'rb').read()
    pos, idat, w, h, k = 8, b'', 0, 0, 0
    while pos < len(d):
        n = struct.unpack('>I', d[pos:pos + 4])[0]
        typ, dat = d[pos + 4:pos + 8], d[pos + 8:pos + 8 + n]
        if typ == b'IHDR':
            w, h, _, ft = struct.unpack('>IIBB', dat[:10])
            k = {2: 3, 6: 4}[ft]
        elif typ == b'IDAT':
            idat += dat
        pos += 12 + n
    roh = np.frombuffer(zlib.decompress(idat), np.uint8).reshape(h, w * k + 1)
    assert (roh[:, 0] == 0).all(), 'nur PNGs ohne Zeilenfilter'
    return roh[:, 1:].reshape(h, w, k)
