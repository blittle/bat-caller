// How her calls show the world. An echo is not light: it has no color and casts no glow. It tells how far
// away something is, its shape and its texture, and nearer things answer first. So each call leaves a still
// map of what it could reach, in lines of equal distance from where she called, and the map crumbles.
export const CALLS = 18;
/** Map reach compared with the reach in the rules, how wide the call opens, and how long it lasts in seconds. */
export const LOUD = { reach: 1.6, from: -0.1, to: 0.45, life: 2.7, gain: 1.0 }, QUIET = { reach: 1.0, from: 0.2, to: 0.8, life: 0.75, gain: 0.16 };
export const MOON = (v => v.map(x => x / Math.hypot(...v)))([-0.66, 0.52, 0.50]);
export const KEY = (v => v.map(x => x / Math.hypot(...v)))([-0.62, 0.62, -0.42]);
const v3 = a => `vec3(${a.map(x => x.toFixed(4)).join(",")})`;

export const NOISE = `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }`;

export const HEARD = `
uniform highp int heard; uniform float now;
uniform vec4 callPos[${CALLS}]; // position, reach
uniform vec4 callDir[${CALLS}]; // direction, time
uniform vec4 callHow[${CALLS}]; // beam from, beam to, life, strength
float beamAt(int i, vec3 dir, float d) { return d < 1.0 ? 1.0 : mix(1.0, smoothstep(callHow[i].x, callHow[i].y, dot(dir, callDir[i].xyz)), smoothstep(1.0, 7.0, d)); }
/** How strongly a point still echoes, for things that move: the owl and the rain. */
float echoAt(vec3 p) {
  float most = 0.0;
  for (int i = 0; i < heard; i++) {
    vec3 to = p - callPos[i].xyz; float d = length(to), reach = callPos[i].w, age = now - callDir[i].w - d / 90.0;
    if (d > reach || age < 0.0) continue;
    most = max(most, beamAt(i, to / max(d, 0.01), d) * callHow[i].w * (1.0 - smoothstep(0.35, 1.0, d / reach)) * (1.0 - smoothstep(0.2, 1.0, age / callHow[i].z)));
  }
  return most;
}`;
/** Two maps at a time: the newest call, and the farthest-reaching one still fresh wherever the newest doesn't cover. */
export const MEMORY = `
uniform highp sampler2DShadow memoryMap0, memoryMap1; uniform mat4 memoryAt[2]; uniform vec4 memoryPos[2]; uniform vec2 memoryHow[2]; // time, life
int newest(vec3 p) {
  float d = length(p - memoryPos[0].xyz); vec4 c = memoryAt[0] * vec4(p, 1.0);
  return memoryPos[0].w > 0.0 && d < memoryPos[0].w * 0.8 && now - memoryHow[0].x > d / 90.0 && c.w > 0.1 && max(abs(c.x), abs(c.y)) < c.w * 0.86 ? 0 : 1;
}
/** Only what the call could reach in a straight line answers. */
float remembered(vec3 p, vec3 n, float rough) {
  int k = newest(p);
  if (memoryPos[k].w <= 0.0) return 0.0;
  vec3 to = p - memoryPos[k].xyz; float d = length(to);
  if (d > memoryPos[k].w || now - memoryHow[k].x < d / 90.0) return 0.0;
  vec3 dir = to / max(d, 0.01); vec4 c = memoryAt[k] * vec4(p - dir * min(0.35, d * 0.06), 1.0);
  if (c.w <= 0.1) return 0.0;
  vec3 s = c.xyz / c.w; vec2 rim = smoothstep(1.0, 0.75, abs(s.xy)); s = s * 0.5 + 0.5;
  float seen = k == 0 ? textureLod(memoryMap0, s, 0.0) : textureLod(memoryMap1, s, 0.0), facing = max(0.0, -dot(n, dir));
  return seen * rim.x * rim.y * mix(pow(facing, 1.4), 0.35 + 0.65 * facing, rough) * (1.0 - smoothstep(0.5, 1.0, d / memoryPos[k].w));
}`;
/** For fragment shaders only. The map falls apart in flecks. */
export const CRUMBLE = `
float crumble(vec3 p) {
  int k = newest(p); float d = length(p - memoryPos[k].xyz), t = (now - memoryHow[k].x - d / 90.0) / memoryHow[k].y;
  float grain = hash(floor(p.xz * 9.0) + floor(p.y * 9.0) * 17.0) * 0.55 + noise(p.xz * 0.8 + p.y) * 0.45, left = smoothstep(t - 0.03, t + 0.10, 0.18 + grain * 0.82) * (1.0 - 0.6 * t);
  // A line for every step in distance from where she called. Far off, where lines would blur together, there are fewer.
  float wide = clamp(fwidth(d), 0.0005, 2.0), gap = 0.35 * exp2(ceil(max(0.0, log2(wide * 7.0 / 0.35))));
  float off = abs(fract(d / gap) - 0.5) * gap, line = smoothstep(wide * 1.5, wide * 0.4, off);
  return left * (line * 1.5 + 0.09 + 0.22 * (glow - 1.0)); // brighter echoes also fill in between the lines
}`;
export const SHADE = `
uniform float dawn, mist, bolt, glow, moon, flood; uniform vec3 eye; // bolt: how bright lightning is right now. glow: how bright echoes are
const vec3 KEY = ${v3(KEY)}, SUN = vec3(0.77, 0.26, -0.58), PALE = vec3(0.70, 0.84, 1.0), MOON = ${v3(MOON)};
float moonlit = 1.0; // how much of the moon reaches this spot. Only the film at the barn has a moon.
vec3 film(vec3 c) {
  // In dim light the eye sees less color, and more blue than red.
  float l = dot(c, vec3(0.25, 0.62, 0.13)); c = mix(vec3(l) * vec3(0.84, 0.99, 1.22), c, 0.35 + 0.45 * min(max(dawn, flood), 1.3)) * 1.05;
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}
/** Dawn and lightning on a surface. Calls add nothing here. shade is how much of the brighter sky reaches it, hollow how open it is. */
vec3 light(vec3 n, float shade, float hollow) {
  return dawn * (vec3(0.115, 0.125, 0.17) * (0.55 + 0.45 * n.y) * hollow + vec3(0.17, 0.095, 0.06) * max(0.0, dot(n, SUN)) * (0.4 + 0.6 * hollow))
    + moon * (vec3(0.055, 0.070, 0.100) * hollow + vec3(0.92, 0.97, 1.08) * max(0.0, dot(n, MOON)) * moonlit)
    + bolt * vec3(0.80, 0.90, 1.15) * (0.32 * (0.55 + 0.45 * n.y) * hollow + 1.25 * max(0.0, dot(n, KEY)) * shade);
}
/** c: the lit surface. ghost: echoes on top of it, which have no color of their own. */
vec3 finish(vec3 c, vec3 ghost, vec3 p) {
  float haze = 1.0 - exp(-length(p - eye) * (0.0042 + 0.012 * mist));
  return film(mix(c, dawn * vec3(0.125, 0.105, 0.115) + flood * vec3(0.014, 0.017, 0.022) + bolt * vec3(0.040, 0.048, 0.066), haze)) + ghost * glow * (1.0 - 0.6 * flood); // echoes pale in bright light
}`;
export const SHADOW = `
uniform highp sampler2DShadow shadowMap; uniform mat4 shadowAt;
vec3 shadowSpot(vec3 p) { return (shadowAt * vec4(p, 1.0)).xyz * 0.5 + 0.5; }`;

/** Send the calls that still show anything. */
export function lightUniforms(gl, prog, lit) {
  gl.uniform1i(prog.u("heard"), lit.count); gl.uniform1f(prog.u("now"), lit.now);
  if (lit.count) { gl.uniform4fv(prog.u("callPos"), lit.pos, 0, lit.count * 4); gl.uniform4fv(prog.u("callDir"), lit.dir, 0, lit.count * 4); gl.uniform4fv(prog.u("callHow"), lit.how, 0, lit.count * 4); }
  gl.uniform1f(prog.u("dawn"), lit.dawn); gl.uniform1f(prog.u("mist"), lit.mist); gl.uniform1f(prog.u("bolt"), lit.bolt); gl.uniform1f(prog.u("glow"), lit.glow); gl.uniform1f(prog.u("moon"), lit.moon); gl.uniform1f(prog.u("flood"), lit.flood); gl.uniform3fv(prog.u("eye"), lit.eye);
}

export function openLight(core, loudSlots) {
  const lit = { count: 0, now: 0, pos: new Float32Array(CALLS * 4), dir: new Float32Array(CALLS * 4), how: new Float32Array(CALLS * 4), dawn: 0, bolt: 0, glow: 1, moon: 0, flood: 0, roost: null, mist: 0, eye: [0, 0, 0], maps: [] };
  return (now, linger, extra) => {
    lit.count = 0; lit.now = now; lit.maps = [];
    const loud = [], add = (c, k, slot = 0) => {
      const life = k.life * linger;
      if (!(c[6] > 0) || now - c[7] > life + 1.2 || lit.count >= CALLS) return;
      const i = lit.count++ * 4;
      lit.pos.set([c[0], c[1], c[2], c[6] * k.reach], i); lit.dir.set([c[3], c[4], c[5], c[7]], i); lit.how.set([k.from, k.to, life, k.gain], i);
if (k === LOUD) loud.push({ at: [c[0], c[1], c[2]], dir: [c[3], c[4], c[5]], reach: c[6] * k.reach, born: c[7], life, slot });
    };
    if (extra) extra.forEach((c, i) => add(c, LOUD, i));
    else for (let i = 0; i < core.maxCalls; i++) add(core.call(i), i < loudSlots ? LOUD : QUIET, i);
    loud.sort((a, b) => b.born - a.born);
    const left = m => m.reach * Math.max(0, 1 - (now - m.born) / m.life), rest = loud.slice(1).sort((a, b) => left(b) - left(a));
    lit.maps = [loud[0], rest[0]];
    return lit;
  };
}
