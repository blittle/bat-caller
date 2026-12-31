"""Pack the Yale Bright Star Catalog into web/stars.bin.

Get the catalog from http://tdc-www.harvard.edu/catalogs/bsc5.dat.gz, then run
    python3 tools/stars.py bsc5.dat.gz

Each star is 8 bytes: x, y, z as signed 16-bit (J2000 direction, x toward RA 0, z toward the pole),
brightness as an unsigned byte (magnitude + 2, times 25), and B-V color as a signed byte (times 50).
"""
import gzip, math, pathlib, struct, sys

out = bytearray()
for line in gzip.open(sys.argv[1], "rt", encoding="latin-1"):
    try:
        ra = math.radians(15 * (int(line[75:77]) + int(line[77:79]) / 60 + float(line[79:83]) / 3600))
        dec = math.radians(int(line[84:86]) + int(line[86:88]) / 60 + int(line[88:90]) / 3600)
        mag = float(line[102:107])
    except ValueError:
        continue  # a few entries turned out not to be stars, and have no position
    if line[83] == "-":
        dec = -dec
    if mag > 6.5:
        continue
    try:
        color = float(line[109:114])
    except ValueError:
        color = 0.4
    d = [math.cos(dec) * math.cos(ra), math.cos(dec) * math.sin(ra), math.sin(dec)]
    out += struct.pack("<3hBb", *(round(v * 32767) for v in d), round((mag + 2) * 25), round(max(-0.5, min(2.5, color)) * 50))
target = pathlib.Path(__file__).parent.parent / "web" / "stars.bin"
target.write_bytes(out)
print(len(out) // 8, "stars")
