// The hidden night after the pup has flown: the next summer. It starts like any other. The rules are in
// src/summer.blood, and the datacenter and its light in datacenter.js. Here is when things happen, and how it ends.
export const LAST_SUMMER = 6;
const LIGHTS_BY = 14, LIGHTING = 2.4;            // seconds until the floodlights start, and until all are on
const CALLS = [1.6, 4.6, 7.6], DARK = 9.4, DONE = 10.8; // seconds after she lies still
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };

export function openSummer({ say, sound, side, pond, middle }) {
  let flood = 0, since = null, over = -1, from = null, told = new Set(), ate = null;
  const once = (key, f) => { if (!told.has(key)) { told.add(key); f(); } };
  return {
    /** One tick of flight. `was` is the tick before. */
    step(n, was) {
      if (since === null && (n.time > LIGHTS_BY || n.z > -8)) since = n.time;
      if (since !== null) {
        flood = clamp((n.time - since) / LIGHTING, 0, 1);
        for (let i = 0; i < 5; i++) if (flood > i * 0.2) once("lamp" + i, () => sound.clunk(side(n, middle[0] + [0, -25, 25, -45, 45][i], middle[2])));
        if (n.time > since + 1.2) once("light", () => say("A new datacenter, past the pond", 4));
      }
      const far = Math.hypot(pond[0] - n.x, pond[2] - n.z);
      if (flood === 1 && far < 34 && n.time > since + 5) once("pond", () => say("The pond is dry", 4));
      if (n.midges + n.moths > was.midges + was.moths) ate ??= n.time;
      if (ate !== null && n.time > ate + 1.6) once("bad", () => { sound.sick(); say("Something is wrong with that bug", 4); });
      if (n.sick > 0.55 && n.energy > 0) once("weak", () => { sound.sick(); say("It is hard to fly", 4); });
      if (ate === null && n.time > 34) once("few", () => say("The last bugs circle the lamps", 5));
    },
    get flood() { return flood; }, get over() { return over; },
    /** The drone of the fans: faint across the valley, and loud below the wall. */
    hum(n) { const far = Math.hypot(Math.max(0, Math.abs(n.x - middle[0]) - 45), middle[2] - n.z, n.y - 6); return flood * (0.008 + 0.34 * clamp(1.15 - far / 95, 0, 1) ** 3); },
    /** Her last moments, frame by frame. Returns "dark" when the view should fade, and "done" at the end. */
    rest(dt) {
      const last = Math.max(0, over); over = last + dt;
      CALLS.forEach((t, i) => { if (last < t && over >= t) { sound.pup(-0.2, 0.5 - i * 0.12); if (i === 0) say("Your pup is calling", 5); } });
      return over > DONE ? "done" : over > DARK ? "dark" : "";
    },
    /** The view draws back from her, to show the lamps over the dry pond. */
    shot(p, eye, fwd) {
      from ??= { eye, fwd };
      const k = smooth(over / 7.5), a = smooth(over / 2.5), to = [p[0] - 0.6 - 0.5 * k, p[1] + 0.55 + 0.2 * k, p[2] - 1.15 - 0.6 * k], aim = unit([p[0] + 0.25 * k - to[0], p[1] + 0.05 + 0.6 * k - to[1], p[2] + 1.2 * k - to[2]]);
      return { eye: to.map((x, i) => from.eye[i] + (x - from.eye[i]) * a), fwd: unit(aim.map((x, i) => from.fwd[i] + (x - from.fwd[i]) * a)) };
    },
  };
}
