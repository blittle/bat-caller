// The pup's first flight, on night 5. First a short film at the hatch, then it flies beside her
// while the player steers, and then it leaves. This is only for show: the rules know nothing of the pup.
export const PUP_NIGHT = 5; // the night in the rules with no owl, no weather and no hunger
/** Seconds: when it lets go of the barn, when its wings catch, and how long the film lasts. */
const LETS_GO = 2.7, CATCHES = 3.4, FILM = 4.9;
/** Seconds of flight: when it knows how, when it leaves, and when all is over. */
const LEARNED = 11, LEAVES = 19, OVER = 31.2, FADES = [26.3, 30], PLAYS = [12.5], PLAY_LASTS = 3;
const SIZE = 0.72, STEP = 1 / 60;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** `say` shows words. `chirp` is given where the pup is. */
export function openPup({ trees, barn, ground, home, say, chirp }) {
  const calls = Array.from({ length: 6 }, () => [0, 0, 0, 0, 0, 1, 0, -99]);
  const wall = barn.z + barn.hl, p = [home[0] + 0.17, home[1] - 1.29, wall + 0.05], v = [0, 0, 0];
  let filming = true, t = 0, left = 0, phase = -Math.PI / 2, power = 0, bank = 0, facing = [0.10, -1, 0.02], open = 0, made = 0, nextCall = 0, answerAt = Infinity, together = 0, cried = -9, heard = 0, away = null, apart = 0, aim = [...p], near = true, playTurn = 0;
  const told = new Set(), at = (when, f) => { if (t >= when && !told.has(when)) { told.add(when); if (t < when + 1) f(); } };
  const call = (from, dir, reach, now) => (calls[made++ % calls.length] = [...from, ...dir, reach, now]);
  const cry = () => chirp(p);
  const body = (where, dir, tilt, size, ph, pw, open = 1, back = [0, 1, 0]) => { const r = unit(cross(dir, back)), u = cross(r, dir), right = r.map((x, i) => x * Math.cos(tilt) - u[i] * Math.sin(tilt)); return { at: where, dir, right, up: cross(right, dir), phase: ph, power: pw, size, open, shine: filming ? (near ? 0 : 1.2) : size === 1 ? 0 : 0.45 + (away ? 2.4 * smooth((t - LEAVES) / 4) : 0) }; };
  /** As it leaves it is drawn larger than life, or it would be lost among the stars at once. */
  const pup = () => body(p, facing, bank, SIZE * (away ? clamp(apart / 4.5, 1, 6) : 1), phase, power, open, [0, open, 1.001 - open]), here = () => 1 - smooth((t - FADES[0]) / (FADES[1] - FADES[0]));

  // ---- The film ----
  // Two places to watch from: near the wall where they roost, through a long lens, then below, where the fall ends.
  const roosts = [home[0] + 0.02, home[1] - 1.27, wall], low = [home[0] + 1.5, home[1] - 4.3, home[2] + 5.2];
  const near1 = () => { const k = t / 14; return [roosts[0] + 0.62 - 0.12 * k, roosts[1] - 0.34, roosts[2] + 1.75 - 0.5 * k]; }; // it creeps closer
  const lightUp = y => call(low, unit([home[0] - low[0], home[1] + y - low[1], home[2] - low[2]]), 30, t);
  function shoot() {
    t += STEP;
    at(0.5, () => { cry(); say("Your pup is ready", 1.9); });
    at(1.9, cry);
    at(LETS_GO + 0.16, () => { near = false; aim = [p[0], p[1] - 0.8, p[2]]; });
    at(CATCHES + 0.3, () => { cry(); lightUp(-2.5); say("It can fly!", 1.4); });
    if (t < LETS_GO) {
      // It looks about, shifts its grip, and half opens its wings.
      const stirs = smooth((t - 0.7) / 0.5) * smooth((1.5 - t) / 0.4), ready = smooth((t - 1.8) / 0.7);
      open = 0.05 * stirs + 0.16 * ready + 0.015 * ready * Math.sin(t * 40);
      facing = unit([0.10 + 0.16 * stirs * Math.sin(t * 6), -1, 0.02 + 0.10 * stirs + 0.22 * ready]);
      return;
    }
    const caught = smooth((t - CATCHES) / 0.35), falls = t - LETS_GO;
    // Wings flail on the way down, then bite.
    open = Math.max(open, smooth(falls / 0.5));
    phase += STEP * (26 + 22 * smooth((falls - 0.2) / 0.5)); power = 0.3 + 0.5 * smooth(falls / 0.6) + 0.5 * caught;
    v[1] += (-6 + caught * 22) * STEP; v[1] = Math.min(v[1], 0.9);
    v[2] += (caught ? 4.2 - v[2] : 1.1) * STEP * (caught ? 2.6 : 1); v[0] += (caught ? -1.0 - v[0] : 0) * STEP * 2;
    p.forEach((_, i) => (p[i] += v[i] * STEP));
    bank = Math.sin(t * 9) * 0.35 * open * (1 - 0.4 * caught);
    facing = unit(facing.map((x, i) => x + (unit([v[0] * 0.4, v[1] * 0.35, Math.max(v[2], 1.5)])[i] - x) * STEP * 6));
  }
  /** Move the film on by dt. False once it is over. */
  function film(dt) {
    for (left += dt; left >= STEP; left -= STEP) if (t < FILM) shoot();
    aim = near ? roosts : aim.map((x, i) => x + (p[i] - x) * (1 - Math.exp(-dt * 6)));
    return t < FILM;
  }
  function shot() {
    const eye = near ? near1() : low, fwd = unit(aim.map((x, i) => x - eye[i])), right = unit(cross(fwd, [0, 1, 0]));
    // She hangs still, and only breathes.
    const breath = Math.sin(t * 5) * 0.0012, hers = [home[0] - 0.09, home[1] - 1.24, wall + 0.052 + breath], mother = body(hers, unit([-0.05, -1, 0.015]), 0, 1, 0, 0, 0, [0, 0, 1]);
    const roost = new Float32Array(16), set = (k, c, d, size) => { roost.set([...c.map((x, i) => x - d[i] * 0.13 * size), 0.058 * size, ...c.map((x, i) => x + d[i] * 0.15 * size), 0], k * 8); };
    set(0, hers, mother.dir, 1); if (open < 0.6) set(1, p, unit(facing), SIZE);
    return { eye, fwd, right, up: cross(right, fwd), bat: mother, pup: pup(), now: t, calls, moon: near ? 0.85 : 0.6, zoom: near ? 2.25 : 1, roost };
  }

  // ---- The flight ----
  /** The cut: she drops from the hatch behind it. */
  function cut(n, from = 0) {
    filming = false; t = Math.min(from, LEAVES - 0.5); told.clear(); made = 0; for (const c of calls) c[7] = -99;
    p.splice(0, 3, n.x + 0.5, n.y - 2.4, n.z + 3.6); v.splice(0, 3, 0, 1.5, 6); facing = [0, 0, 1]; open = 1; power = 1; heard = n.loud; nextCall = n.time + 3; together = n.time;
    say("Fly with it", 4);
  }
  function step(n) {
    t += STEP;
    const level = Math.sqrt(1 - n.climb * n.climb), f = [n.fx, 0, n.fz], r = [-n.fz, 0, n.fx], new1 = 1 - smooth(t / LEARNED);
    at(LEAVES, () => { away = [0.06, 0, 1]; /* south, into the Milky Way */ say("It can find its own way now", 5); cry(); });
    // Where it wants to be: ahead of her and to one side or the other. A beginner is never quite there.
    let ahead = 1.9 + 0.5 * Math.sin(t * 0.37), aside = 1.25 * Math.sin(t * 0.55 + 0.6) + new1 * 0.7 * Math.sin(t * 2.9), over = 0.55 + 0.35 * Math.sin(t * 0.8) + new1 * (0.4 * Math.sin(t * 3.7) - 0.1);
    const play = PLAYS.find(s => t >= s && t < s + PLAY_LASTS);
    playTurn = 0;
    if (play !== undefined) {
      // Once it can, it flies a ring around her.
      const k = (t - play) / PLAY_LASTS, a = smooth(k) * 2 * Math.PI, w = Math.sin(Math.PI * k) ** 0.6;
      ahead += (0.9 - ahead) * w; aside += (1.5 * Math.sin(a) - aside) * w; over += (1.15 * (1 - Math.cos(a)) - 0.5 - over) * w; playTurn = w;
    }
    const near = [n.x, n.y, n.z], hers = [f[0] * level * n.speed, n.climb * n.speed, f[2] * level * n.speed], wide = [aside, 0, aside];
    let want = near.map((x, i) => hers[i] + (x + f[i] * ahead + r[i] * wide[i] + (i === 1 ? over : 0) - p[i]) * (2.2 + 2.2 * playTurn));
    if (away) { away[0] = 0.06 + 0.27 * smooth((t - LEAVES - 1) / 6); /* the Milky Way leans east as it rises */ const k = smooth((t - LEAVES) / 2.5), up = 0.27 + 0.42 * smooth((t - LEAVES - 1.5) / 6), pace = 8.8 + 3 * smooth((t - LEAVES - 4) / 4), go = [away[0] * pace + 4.2 * Math.sin((t - LEAVES) * 1.5), clamp((n.y + 0.8 + up * Math.hypot(p[0] - n.x, p[2] - n.z) - p[1]) * 1.5, -2, 9), away[2] * pace]; want = want.map((x, i) => x + (go[i] - x) * k); }
    const fast = Math.hypot(...want), most = 15; if (fast > most) want = want.map(x => x * most / fast);
    keepClear(want);
    const old = Math.atan2(v[0], v[2]);
    v.forEach((x, i) => (v[i] += (want[i] - x) * STEP * (4 + 4 * playTurn)));
    p.forEach((_, i) => (p[i] += v[i] * STEP));
    p[1] = Math.max(p[1], Math.max(0, ground(p[0], p[2])) + 0.6);
    let yaw = Math.atan2(v[0], v[2]) - old; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)) / STEP;
    bank += (clamp(-yaw * 0.45, -0.95, 0.95) + new1 * 0.35 * Math.sin(t * 5.3) - bank) * STEP * 6;
    const dir = unit([v[0], v[1] * 0.7, v[2]]); facing = unit(facing.map((x, i) => x + (dir[i] - x) * STEP * 8));
    apart = Math.hypot(p[0] - n.x, p[1] - n.y, p[2] - n.z);
    // Small wings beat faster, and a beginner's fastest.
    phase += STEP * (37 + 9 * new1 + v[1] * 2); power += (clamp(0.95 + v[1] * 0.12 + 0.2 * new1, 0.45, 1.3) - power) * STEP * 5;

    // It calls now and then, and answers when she does.
    if (n.loud > heard) { heard = n.loud; answerAt = Math.max(n.time + 0.45, cried + 2); }
    if (n.time >= Math.min(nextCall, answerAt) && t < FADES[1] - 1) {
      call(p, facing, 22, n.time); cried = n.time; nextCall = n.time + (away ? 3.6 : 6); answerAt = Infinity;
      cry();
    }
    // She calls with it, so the valley never goes dark.
    if (n.time >= together) { together = n.time + 4.5; call([n.x, n.y, n.z], unit([n.fx, 0, n.fz]), 48, n.time); }
    return t < OVER;
  }
  /** Bend its way around treetops, trunks and the barn. */
  function keepClear(want) {
    const push = (dx, dz, room, hard) => { const d = Math.max(0.1, Math.hypot(dx, dz)); if (d < room) { const k = (1 - d / room) * hard; want[0] += dx / d * k; want[2] += dz / d * k; } };
    for (const q of trees) {
      const dx = p[0] - q.x, dz = p[2] - q.z; if (Math.abs(dx) > 14 || Math.abs(dz) > 14) continue;
      const middle = q.base + q.height * 0.64, half = q.height * 0.36, off = Math.abs(p[1] - middle) / (half + 1);
      if (off < 1) push(dx, dz, (q.crown + 1.5) * Math.sqrt(1 - off * off) + 1, 26);
      if (p[1] < middle) push(dx, dz, q.trunk + 1.6, 22);
    }
    const bx = p[0] - barn.x, bz = p[2] - barn.z, sx = barn.hw + 1.5 - Math.abs(bx), sz = barn.hl + 1.0 - Math.abs(bz);
    if (sx > 0 && sz > 0 && p[1] < barn.base + barn.ridge + 1) { if (sx < sz) want[0] += Math.sign(bx) * 14; else want[2] += Math.sign(bz) * 14; }
  }

  return {
    film, shot, cut, step, calls,
    /** It fades among the stars at the very end. */
    pup: () => ({ ...pup(), fade: here() }),
    /** Its last call, as a ring that grows around it once it is leaving. */
    ring(now, right, up) { const k = (now - cried) / 1.1; return away && k < 1 ? { at: p, right, up, size: (0.5 + 3.2 * k) * clamp(apart / 9, 0.4, 3), charge: (1 - k) ** 1.5 * here() } : null; },
    /** Once it leaves, she turns after it by herself: how hard to steer and climb, or null while the player flies. */
    follow: n => (away ? [n.fz < 0 ? Math.sign(n.fx || 1) : clamp((away[2] * n.fx - away[0] * n.fz) * 2, -1, 1), 0.12] : null),
    get filming() { return filming; }, get time() { return t; }, get at() { return p; },
    /** How much the view turns to follow it as it leaves, and how much of the sunrise shows, from 0 to 1. */
    get leaving() { return away ? smooth((t - LEAVES) / 4) : 0; },
    /** Seconds from the start of the film until its wings catch: the tune starts there. */
    lead: CATCHES, ends: FILM,
  };
}
