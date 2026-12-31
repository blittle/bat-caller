// Loads the photo textures, and arranges photographed leaves and grass blades into sprigs and tufts.
const NAMES = ["meadow", "litter", "bark", "planks", "roof", "maple", "hazel", "blades", "heads"];

export async function loadPhotos() {
  const all = await Promise.all(NAMES.map(async n => {
    const r = await fetch(`photos/${n}.webp`);
    if (!r.ok) throw new Error("The photo textures are missing. Run tools/textures.sh once.");
    return [n, await createImageBitmap(await r.blob())];
  }));
  return Object.fromEntries(all);
}

function chance(seed) { let s = seed; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const sheet = size => { const c = document.createElement("canvas"); c.width = c.height = size; return c; };

/** One leaf or blade from a photo, a little darker or lighter than the last. */
function cut(photo, [x, y, w, h], shade) {
  const c = document.createElement("canvas"); c.width = Math.round(w * photo.width); c.height = Math.round(h * photo.height);
  const g = c.getContext("2d");
  g.drawImage(photo, x * photo.width, y * photo.height, c.width, c.height, 0, 0, c.width, c.height);
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = shade < 0 ? `rgba(12,24,8,${-shade})` : `rgba(214,220,130,${shade})`;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

/** Four cells. Top: two maple sprigs. Bottom: two hazel sprigs. Each grows up from the bottom middle of its cell. */
export function sprigs(photos, size = 1024) {
  const c = sheet(size), g = c.getContext("2d"), r = chance(77), half = size / 2;
  const maple = [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]];
  const hazel = [0, 1, 2].flatMap(i => [0, 0.5].map(y => [i / 3, y, 1 / 3, 0.5]));
  for (let cell = 0; cell < 4; cell++) {
    const isMaple = cell < 2, photo = isMaple ? photos.maple : photos.hazel, spots = isMaple ? maple : hazel;
    g.save(); g.beginPath(); g.rect((cell % 2) * half, Math.floor(cell / 2) * half, half, half); g.clip();
    g.translate((cell % 2) * half + half / 2, Math.floor(cell / 2) * half + half * 0.98); g.scale(half, half);
    g.strokeStyle = "#3d3323"; g.lineCap = "round";
    const twig = (x0, y0, x1, y1, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + 0.02, (y0 + y1) / 2, x1, y1); g.stroke(); };
    twig(0, 0.02, 0, -0.62, 0.012);
    for (let i = 0; i < 5; i++) { const y = -0.12 - i * 0.12, q = i % 2 ? 1 : -1; twig(0, y, q * (0.36 - i * 0.03), y - 0.2, 0.006); }
    const at = [];
    for (let i = 0; i < 5; i++) for (const k of [0.45, 0.75, 1]) { const y = -0.12 - i * 0.12, q = i % 2 ? 1 : -1; at.push([q * (0.36 - i * 0.03) * k, y - 0.2 * k, q * (k === 1 ? 1 : 0.3 + 1.6 * r())]); }
    for (let i = 0; i < 8; i++) at.push([0, -0.1 - i * 0.072, (i % 2 ? 1 : -1) * (1.7 - i * 0.12)]);
    at.push([0, -0.64, 0], [0, -0.62, 0.6], [0, -0.62, -0.6]);
    for (const [x, y, turn] of at) {
      const leaf = cut(photo, spots[Math.floor(r() * spots.length)], r() * 0.62 - 0.44), s = (isMaple ? 0.245 : 0.21) * (0.8 + r() * 0.4);
      g.save(); g.translate(x, y); g.rotate(turn + r() * 0.5 - 0.25);
      // Leaves tip toward or away from the camera, so each is squeezed a little.
      g.scale(0.55 + r() * 0.45, 1);
      const w = s * (leaf.width / leaf.height); g.drawImage(leaf, -w / 2, -s * 0.97, w, s); g.restore();
    }
    g.restore();
  }
  return bleed(g, size);
}

/** Four cells: two of plain grass, one with seed heads, one of cattails. */
export function tufts(photos, size = 1024) {
  const c = sheet(size), g = c.getContext("2d"), r = chance(5), half = size / 2;
  const blades = [[0.02, 0.07], [0.13, 0.07], [0.23, 0.07], [0.325, 0.065], [0.41, 0.09], [0.52, 0.07], [0.62, 0.09], [0.725, 0.07]].map(([x, w]) => [x, 0.05, w, 0.86]);
  const heads = [[0.07, 0.15], [0.37, 0.11], [0.60, 0.12], [0.81, 0.10]].map(([x, w]) => [x, 0.06, w, 0.9]);
  const stand = (img, x, turn, tall, wide) => { g.save(); g.translate(x, 0.01); g.rotate(turn); g.drawImage(img, -wide / 2, -tall, wide, tall); g.restore(); };
  for (let cell = 0; cell < 4; cell++) {
    g.save(); g.beginPath(); g.rect((cell % 2) * half, Math.floor(cell / 2) * half, half, half); g.clip();
    g.translate((cell % 2) * half + half / 2, (Math.floor(cell / 2) + 1) * half); g.scale(half, half);
    const reeds = cell === 3, count = reeds ? 15 : 46;
    for (let i = 0; i < count; i++) {
      const x = (r() - 0.5) * (reeds ? 0.5 : 0.8), tall = (reeds ? 0.55 : 0.35) + r() * (reeds ? 0.4 : 0.5) * (1 - i / count * 0.4);
      stand(cut(photos.blades, blades[Math.floor(r() * blades.length)], r() * 0.7 - 0.5), x, x * 0.6 + (r() - 0.5) * 0.4, tall, reeds ? 0.045 : 0.03 + r() * 0.015);
    }
    if (cell === 2) for (let i = 0; i < 9; i++) { const x = (r() - 0.5) * 0.75; stand(cut(photos.heads, heads[i % 4], r() * 0.4 - 0.3), x, x * 0.4 + (r() - 0.5) * 0.2, 0.7 + r() * 0.26, 0.09); }
    if (reeds) for (let i = 0; i < 4; i++) {
      const x = -0.2 + i * 0.13, top = -0.72 - r() * 0.2;
      g.strokeStyle = "#6c7040"; g.lineWidth = 0.007; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 0.02, top - 0.06); g.stroke();
      const f = g.createLinearGradient(x, 0, x + 0.04, 0); f.addColorStop(0, "#2c1a0e"); f.addColorStop(0.4, "#7a5230"); f.addColorStop(1, "#24150b");
      g.fillStyle = f; g.beginPath(); g.roundRect(x + 0.003, top, 0.034, 0.17, 0.017); g.fill();
    }
    g.restore();
  }
  return bleed(g, size);
}

/** Give clear pixels a leaf color, so that shrinking the picture doesn't leave dark rims. */
function bleed(g, size) {
  const d = g.getImageData(0, 0, size, size).data;
  let r = 0, gr = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; gr += d[i + 1]; b += d[i + 2]; n++; }
  const mean = [r / n, gr / n, b / n];
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3] / 255;
    if (a < 0.5) for (let k = 0; k < 3; k++) d[i + k] = d[i + k] * a * 2 + mean[k] * (1 - a * 2);
  }
  return { data: new Uint8Array(d.buffer), size };
}
