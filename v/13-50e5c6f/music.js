// The lullaby for the pup's first flight: a music box over soft chords, in G, three beats to a bar.
// It is written here as notes, so nothing has to load.
const BEAT = 0.652;
// One string for each bar. A note is a name and its beats.
const TUNE = [
  "B4 1 D5 1 G5 1", "F#5 2 D5 1", "E5 1 G5 1 B5 1", "G5 2 E5 1", "D5 1 G5 1 B5 1", "C6 2 A5 1", "A5 3", "F#5 1 E5 1 D5 1",
  "B5 1 D6 1 G6 1", "F#6 2 D6 1", "E6 1 D6 1 B5 1", "C6 2 E6 1", "D6 1 B5 1 G5 1", "A5 2 B5 1", "E5 1 G5 1 C6 1", "B5 3",
];
// The lowest note first.
const CHORDS = { G: "G2 B3 D4 G4", D: "F#2 A3 D4 F#4", Em: "E2 B3 E4 G4", C: "C3 C4 E4 G4", Am: "A2 C4 E4 A4", D7: "D3 A3 C4 F#4" };
const UNDER = "G D Em C G Am D7 D7 G D Em C G D7 C G".split(" ");
const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pitch = s => 440 * 2 ** ((STEPS[s[0]] + (s[1] === "#" ? 1 : 0) + 12 * (+s.at(-1) + 1) - 69) / 12);

/** Play it into `out`. `lead` is the seconds before the first bar, while the pup finds its nerve. Returns a way to stop. */
export function lullaby(ctx, out, lead) {
  const all = ctx.createGain(), dry = ctx.createGain(), room = ctx.createConvolver(), wet = ctx.createGain(), start = ctx.currentTime + 0.05;
  const long = Math.floor(ctx.sampleRate * 2.6), tail = ctx.createBuffer(2, long, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = tail.getChannelData(c); for (let i = 0; i < long; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / long) ** 3.2; }
  room.buffer = tail; wet.gain.value = 0.3; all.gain.value = 2;
  dry.connect(all); dry.connect(room); room.connect(wet); wet.connect(all); all.connect(out);

  const tone = (f, at, peak, attack, fall, type = "sine") => {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + attack + fall);
    o.connect(g); g.connect(dry); o.start(at); o.stop(at + attack + fall + 0.05);
  };
  // A struck tine: its overtones are not in tune with it, and die first.
  const tine = (f, at, loud) => { tone(f, at, loud, 0.003, 1.7); tone(f * 2, at, loud * 0.22, 0.003, 0.8); tone(f * 5.4, at, loud * 0.10, 0.002, 0.12); };

  // Before the first bar: a few shy notes, then nothing while it falls.
  [["D5", 0.7], ["G5", 1.2], ["D5", 2.1]].forEach(([n, t]) => tine(pitch(n), start + t, 0.07));
  let at = start + lead;
  TUNE.forEach((bar, i) => {
    // It slows down at the very end.
    const beat = BEAT * (i > 12 ? 1 + (i - 12) * 0.09 : 1), swell = i < 4 ? 0.75 : i < 8 ? 0.9 : 1, chord = CHORDS[UNDER[i]].split(" ").map(pitch), last = i === TUNE.length - 1;
    const notes = bar.split(" "); let t = at;
    for (let k = 0; k < notes.length; k += 2) { if (notes[k] !== "-") tine(pitch(notes[k]), t, 0.13 * swell); t += notes[k + 1] * beat; }
    // The chord breathes in and out under the tune, and after four bars the box plays along.
    chord.forEach((f, k) => tone(f, at, (k ? 0.020 : 0.050) * swell, beat * 1.1, beat * (last ? 6 : 2.7), k ? "triangle" : "sine"));
    if (i >= 4) [[1, 1], [1.5, 2], [2, 3], [2.5, 2]].forEach(([b, k]) => tine(chord[k], at + b * beat, 0.030 * swell));
    if (last) [1, 2, 3].forEach(k => tine(chord[k] * 2, at + k * beat * 0.5, 0.06));
    at += 3 * beat;
  });
  return { ends: at - start, stop(over = 1.2) { const t = ctx.currentTime; all.gain.setTargetAtTime(0, t, over / 3); setTimeout(() => all.disconnect(), over * 1500); } };
}
