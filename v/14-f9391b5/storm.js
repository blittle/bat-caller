// Lightning, for the look and sound only: it changes nothing in the rules. Thunder comes after it by the
// real speed of sound, about 3 seconds for each kilometer.
const SPEED = 343;
const between = (a, b) => a + (b - a) * Math.random();

export function openStorm(sound) {
  let next = Infinity, strike = null;
  return {
    clear() { next = Infinity; strike = null; },
    /** Strike now. heading: the way she faces, as an angle. */
    strike(time, heading, far = between(450, 2100)) {
      // Most come down somewhere in view.
      const at = heading + (Math.random() < 0.7 ? between(-0.65, 0.65) : between(-Math.PI, Math.PI));
      strike = { time, at, far, seed: Math.random() * 100, near: 1 - (far - 450) / 1650 };
      sound.thunder(far / SPEED, -Math.sin(at - heading) * 0.7, strike.near);
    },
    /** True when lightning has just struck. */
    step(time, rain, heading) {
      if (rain < 0.4) { next = Infinity; return false; }
      if (next === Infinity) next = time + between(3, 6);
      if (time < next) return false;
      next = time + between(9, 17); this.strike(time, heading);
      return true;
    },
    /**
     * What to draw: [bearing, brightness, shape, how sharply the bolt itself shows].
     * It never flashes more than twice in one strike, and strikes are far apart, because fast flashing
     * can cause seizures. With reduced motion it is one soft glow that swells and fades.
     */
    light(time, soft) {
      const t = strike ? time - strike.time : 9;
      if (t < 0 || t > 1.6) return [0, 0, 0, 0];
      const bright = 0.55 + 0.45 * strike.near;
      if (soft) return [strike.at, 0.22 * bright * Math.sin(Math.PI * t / 1.6) ** 2, strike.seed, 0];
      const first = Math.exp(-t / 0.10), again = t > 0.24 ? 0.75 * Math.exp(-(t - 0.24) / 0.22) : 0;
      return [strike.at, bright * Math.max(first, again), strike.seed, Math.max(Math.exp(-t / 0.16), again)];
    },
  };
}
