#!/bin/sh
# Make web/milkyway.webp from NASA's Deep Star Maps 2020 (https://svs.gsfc.nasa.gov/4851).
# Download milkyway_2020_4k.exr and hiptyc_2020_4k.exr there, then run
#     tools/milkyway.sh milkyway_2020_4k.exr hiptyc_2020_4k.exr
# Needs ffmpeg and cwebp. Bright stars are held back, because the page draws those itself.
# Values are stored as their square root to keep detail in the dark parts.
set -e
out="$(cd "$(dirname "$0")/.." && pwd)/web/milkyway.webp"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
for i in 1 2; do ffmpeg -v error -i "$(eval echo \"\$$i\")" -f rawvideo -pix_fmt gbrpf32le "$tmp/$i.raw"; done
node -e '
const fs = require("fs"), N = 4096 * 2048, [glow, stars] = [1, 2].map(i => { const b = fs.readFileSync(`${process.argv[1]}/${i}.raw`); return new Float32Array(b.buffer, b.byteOffset, N * 3); });
const out = Buffer.alloc(N * 3), plane = [2, 0, 1];
for (let i = 0; i < N; i++) {
  const s = plane.map(p => stars[p * N + i]), top = Math.max(...s), hold = top > 0.16 ? 0.16 / top : 1;
  for (let c = 0; c < 3; c++) out[i * 3 + c] = Math.round(255 * Math.sqrt(Math.min(1, Math.max(0, glow[plane[c] * N + i] + s[c] * hold))));
}
fs.writeFileSync(`${process.argv[1]}/out.ppm`, Buffer.concat([Buffer.from("P6\n4096 2048\n255\n"), out]));' "$tmp"
cwebp -quiet -q 82 -m 6 "$tmp/out.ppm" -o "$out"
ls -l "$out"
