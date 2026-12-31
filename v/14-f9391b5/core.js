// Loads the Blood core and gives the page a typed view of its memory.
// The layout is documented beside each struct in src/*.blood.
export const NIGHT_F = ["x", "y", "z", "fx", "fz", "climb", "turn", "speed", "energy", "charge", "stun", "time", "homeX", "homeY", "homeZ", "called"];
export const NIGHT_U = ["state", "rng", "loud", "quiet", "midges", "moths", "warned", "bumps", "wait", "buzz"];
const MORE_F = ["skim", "rain", "windX", "windZ", "rest", "owlX", "owlY", "owlZ", "owlVx", "owlVy", "owlVz", "owlTime"];
const MORE_U = ["level", "owl", "perch", "strikes", "dodged", "feeds", "away", "target"];
export const OUT = 0, HOME = 1, SPENT = 2, DAYLIGHT = 3, CAUGHT = 4, INSIDE = 5;
export const PERCHED = 1, DIVING = 2, LEAVING = 3, HAWK = 4, FOOLED = 5;
export const MIDGE = 0, MOTH = 1, LOUD_SLOTS = 6;
const SIZES = { night: 360, tree: 48, insect: 160, call: 64 };

export async function loadCore(bytes) {
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const core = instance.exports;
  core.__wasm_call_ctors?.();
  for (const [k, size] of Object.entries(SIZES))
    if (core[k + "_bytes"]() !== size) throw new Error("the page and the core disagree about the memory layout");
  const T = core.max_trees(), I = core.max_insects(), C = core.max_calls();
  const alloc = n => { const p = core.blood_alloc(n, 16) >>> 0; if (!p) throw new Error("out of memory"); return p; };
  const night = alloc(SIZES.night), trees = alloc(T * SIZES.tree), insects = alloc(I * SIZES.insect), calls = alloc(C * SIZES.call);
  let f, u;
  const fresh = () => { if (!f?.length) { f = new Float64Array(core.memory.buffer); u = new Uint32Array(core.memory.buffer); } };
  const n = {};
  const read = () => {
    fresh();
    NIGHT_F.forEach((k, i) => (n[k] = f[(night >> 3) + i]));
    NIGHT_U.forEach((k, i) => (n[k] = u[(night >> 2) + 32 + i]));
    MORE_F.forEach((k, i) => (n[k] = f[(night >> 3) + 22 + i]));
    MORE_U.forEach((k, i) => (n[k] = u[(night >> 2) + 68 + i]));
    [n.lockUntil, n.dodge, n.slip, n.contact, n.milk, n.poison, n.sick] = f.subarray((night >> 3) + 38, (night >> 3) + 45);
    return n;
  };
  return {
    night: n, length: core.night_length(), lastLevel: core.last_level(), maxCalls: C, maxInsects: I,
    ground: core.ground_at, feeds: core.night_feeds, mark: core.milk_mark(), cost: core.call_cost,
    start(seed, level = 1) { if (!core.night_start(night, trees, T, insects, I, calls, C, seed, level)) throw new Error("could not start"); return read(); },
    step(steer, lift, hold, ticks, dive = false) { core.night_step(night, trees, T, insects, I, calls, C, steer, lift, hold ? 1 : 0, dive ? 1 : 0, ticks); return read(); },
    hash: () => BigInt.asUintN(64, core.night_hash(night, insects, I)),
    trees() {
      fresh();
      return Array.from({ length: T }, (_, i) => {
        const [x, z, base, height, trunk, crown] = f.subarray((trees >> 3) + i * 6, (trees >> 3) + i * 6 + 6);
        return { x, z, base, height, trunk, crown };
      }).filter(t => t.height > 0);
    },
    /** x, y, z, dx, dy, dz, reach, born */
    call(i) { fresh(); const o = (calls >> 3) + i * 8; return f.subarray(o, o + 8); },
    /** Where the insect she is locked onto is. The only one she truly follows. */
    locked() { if (!n.target) return null; fresh(); const o = (insects + (n.target - 1) * SIZES.insect) >> 3; return [f[o], f[o + 1], f[o + 2]]; },
    /** Where an insect really is, or null once it is eaten. Only for the last night, when lamps light them. */
    lit(i) { fresh(); const o = (insects + i * SIZES.insect) >> 3, w = (insects + i * SIZES.insect + 144) >> 2; return u[w + 1] ? { x: f[o], y: f[o + 1], z: f[o + 2], kind: u[w] } : null; },
    /** For page checks only: put her somewhere, and maybe an owl ahead of her. */
    place({ t = 20, x, y, z, fx, fz, owl, perch, energy = 60 }) {
      fresh(); const o = night >> 3, w = night >> 2; f[o + 11] = t; f[o + 8] = energy;
      if (perch) { fx = 0; fz = 1; x = f[o + 27]; y = f[o + 28]; z = f[o + 29] - 7; f[o + 33] = 1e9; }
      const l = Math.hypot(fx, fz); f[o] = x; f[o + 1] = y; f[o + 2] = z; f[o + 3] = fx / l; f[o + 4] = fz / l;
      if (owl) { u[w + 69] = 2; f[o + 27] = x + fx * 15 + 3; f[o + 28] = y + 3; f[o + 29] = z + fz * 15; f[o + 33] = t + 9; f[o + 30] = -fx * 4; f[o + 31] = 0; f[o + 32] = -fz * 4; }
    },
    /** What the last echo showed. Never where the insect is now. */
    seen(i, into = {}) {
      fresh();
      const o = (insects + i * SIZES.insect) >> 3, w = (insects + i * SIZES.insect + 144) >> 2;
      into.x = f[o + 8]; into.y = f[o + 9]; into.z = f[o + 10]; into.at = f[o + 11]; into.loud = f[o + 12];
      into.kind = u[w]; into.scared = u[w + 2] === 1;
      return into;
    },
  };
}
