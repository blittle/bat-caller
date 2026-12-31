// NIGHT=4 picks which night of the summer.
// Fly whole nights with scripted bats. They know only what echoes showed them, where home is,
// and trees within reach of a quiet call.
import { readFileSync } from "node:fs";
import { loadCore, HOME, SPENT, CAUGHT, INSIDE, DIVING, MOTH } from "../web/core.js";

const core = await loadCore(readFileSync(new URL("../web/bat.wasm", import.meta.url)));
const NIGHTS = +(process.argv[2] ?? 40);
const LEVEL = +(process.env.NIGHT ?? 1);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

function fly(seed, bat) {
  let n = core.start(seed, LEVEL), hold = 0, next = 0, low = 100, goal = null, ate = 0, meals = 0, first = null, gap = 0, held = [0, 0], again = 0, dodge = 0;
  const trees = core.trees();
  while (n.state === 0 || n.state === INSIDE) {
    if (n.state === INSIDE) { goal = null; core.step(0, 0, false, 1); n = core.step(0, 0, true, 1); continue; }
    let want = null;
    const home = Math.hypot(n.x - n.homeX, n.z - n.homeZ);
    // With milk to give, and a little to spare for the trip, go home.
    const visit = n.energy > core.mark + 4;
    if (!visit && n.time + home / 5 + 14 <= core.length) goal = null;
    if (visit || n.time + home / 5 + 14 > core.length) {
      // Line up in front of the barn before going in.
      const far = Math.hypot(n.x - n.homeX, n.z - n.homeZ - 14);
      if (n.z > n.homeZ + 12 || far < 5) goal = "in";
      want = goal === "in" ? { x: n.homeX, y: n.homeY, z: n.homeZ } : { x: n.homeX, y: n.homeY, z: n.homeZ + 16 };
    } else if (bat.hunts) {
      let best = 1e9;
      for (let i = 0; i < core.maxInsects; i++) {
        const s = core.seen(i), age = n.time - s.at;
        if (age < 0 || age > (bat.clumsy ? 2.5 : 6)) continue;
        const d = Math.hypot(s.x - n.x, s.z - n.z), turn = Math.abs(wrap(Math.atan2(s.x - n.x, s.z - n.z) - Math.atan2(n.fx, n.fz)));
        const score = d + turn * 6 + age * 2 - (s.kind === MOTH ? 12 : 0);
        if (d > 1.5 && score < best) { best = score; want = s; }
      }
    }
    const idle = !want;
    if (!want) want = { x: 5 + 48 * Math.sin(n.time / 11), y: 4, z: 14 + 45 * Math.cos(n.time / 14) };
    const dx = want.x - n.x, dz = want.z - n.z, far = Math.hypot(dx, dz);
    let steer = -wrap(Math.atan2(dx, dz) - Math.atan2(n.fx, n.fz)) * 2, lift = (want.y - n.y) / Math.max(2, far) * 1.6;
    for (const t of trees) {
      const tx = t.x - n.x, tz = t.z - n.z, d = Math.hypot(tx, tz);
      if (!bat.beginner && d < 7 + t.crown && (tx * n.fx + tz * n.fz) / d > 0.5 && n.y < t.base + t.height + 1) steer = (n.fx * tz - n.fz * tx) > 0 ? -1 : 1;
    }
    // Ping to keep a lock, softly when something is near, and louder when there is nothing to chase.
    if (hold > 0) hold--;
    else if (bat.every && n.time >= next && (bat.always || !n.target || n.lockUntil - n.time < 0.6)) { const loud = bat.always || idle ? bat.loud : Math.min(bat.loud, 0.1); hold = Math.max(1, Math.round(loud * 42 / 4)); next = n.time + bat.every; }
    // A clumsy bat reacts late and never aims quite right, more like a person.
    if (bat.clumsy) {
      if (n.time >= again) { const off = bat.beginner ? 0.8 : 0.4;
        held = [Math.max(-1, Math.min(1, steer)) + Math.sin(n.time * 7.3 + seed) * off, lift + Math.sin(n.time * 5.1 + seed) * 0.3];
        // A beginner watches left and right, and mostly forgets about height.
        if (bat.beginner && Math.abs(lift) < 0.45) held[1] = 0;
        again = n.time + (bat.beginner ? 0.6 : 0.3); }
      [steer, lift] = held;
    }
    if (n.owl === DIVING) {
      const d = Math.hypot(n.owlX - n.x, n.owlY - n.y, n.owlZ - n.z);
      if (d < (bat.beginner ? 9 : 7)) { dodge ||= Math.sin(n.time * 9) > 0 ? 1 : -1; if (!bat.ignores && (!bat.beginner || Math.sin(seed * 3 + n.dodged * 5 + n.strikes) > -0.5)) steer = dodge; } else dodge = 0;
    }
    n = core.step(steer, lift, hold > 0, 4);
    if (n.midges + n.moths > meals) { meals = n.midges + n.moths; first ??= n.time; ate = n.time; }
    gap = Math.max(gap, n.time - ate);
    low = Math.min(low, n.energy);
  }
  return { ...n, low, first: first ?? n.time, gap };
}

const bats = {
  "never pings": { hunts: true },
  "pings now and then": { hunts: true, every: 6, loud: 0.6 },
  "pings to keep its lock": { hunts: true, every: 0.7, loud: 0.5 },
  "same, but never dodges the owl": { hunts: true, every: 0.7, loud: 0.5, ignores: true },
  "shouts all night": { hunts: true, every: 0.9, loud: 1, always: true },
  "beginner": { hunts: true, every: 1.6, loud: 0.6, clumsy: true, beginner: true },
  "beginner who pings now and then": { hunts: true, every: 6, loud: 0.6, clumsy: true, beginner: true },
};
for (const [name, bat] of Object.entries(bats)) {
  if (process.argv[3] && !process.argv[3].split(",").includes(String(Object.keys(bats).indexOf(name)))) continue;
  const r = Array.from({ length: NIGHTS }, (_, i) => fly(i + 1, bat));
  const won = r.filter(n => n.state === HOME && n.feeds >= core.feeds(LEVEL)).length;
  const mean = k => (r.reduce((a, n) => a + n[k], 0) / NIGHTS).toFixed(1);
  console.log(`${name}: won ${won}, home ${r.filter(n => n.state === HOME).length}/${NIGHTS}, spent ${r.filter(n => n.state === SPENT).length}, caught ${r.filter(n => n.state === CAUGHT).length}, struck ${mean("strikes")}, dodged ${mean("dodged")}, feeds ${mean("feeds")}, time ${mean("time")}s, energy ${mean("energy")}, low ${mean("low")}, first meal ${mean("first")}s, longest wait ${mean("gap")}s, midges ${mean("midges")}, moths ${mean("moths")}, warned ${mean("warned")}, bumps ${mean("bumps")}, loud ${mean("loud")}`);
}
