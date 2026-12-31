// The datacenter on the last night: its walls, its cooling fans, its servers behind glass, and the floodlights
// that wash over the dry pond.
import { program, vao, attr } from "./gl.js";

/** The yard past the pond, from YARD_* in src/summer.blood. The front wall stands behind the coolers. */
export const YARD = { z: 56, left: -36, right: 86, base: 2 };
const FRONT = 76, BACK = 118, LEFT = -30, RIGHT = 80, TOP = 13.5, BANKS = [-18, -5, 8, 42, 55, 68], HALL = [16, 34];
export const LAMPS = [[-20, 12.6, 74.3], [2, 12.6, 74.3], [25, 12.6, 74.3], [48, 12.6, 74.3], [70, 12.6, 74.3]];
/** Which way every lamp points: out over the yard and down. */
const AIM = [0, -0.36, -0.933], POWER = 1700, COLOR = [0.80, 0.92, 1.12];
/** One map of the shadows, drawn from the middle lamp. */
export const FLOOD_FROM = { at: [25, 12.6, 73.6], dir: [0, -0.1, -0.995], reach: 210 };
export const CLAD = 6, GLARE = 7, DOOR = 8, FAN = 9, RACK = 10;
const v3 = a => `vec3(${a.map(x => x.toFixed(4)).join(",")})`;

/** Needs SHADE before it, for `flood`: how far the lamps have come on, from 0 to 1. They light one after another. */
export const FLOOD = `
uniform float late; uniform highp sampler2DShadow floodMap; uniform mat4 floodAt;
const vec3 LAMPS[5] = vec3[5](${LAMPS.map(v3).join(",")});
float lampOn(int i) { int from = i == 2 ? 0 : i == 1 ? 1 : i == 3 ? 2 : i == 0 ? 3 : 4; return smoothstep(0.0, 0.12, flood - float(from) * 0.2); }
bool inYard(vec2 q) { return late > 0.5 && q.y > ${YARD.z + 4}.0 && q.x > ${YARD.left}.0 && q.x < ${YARD.right}.0; }
/** What the floodlights add to a surface. soft: how much of the light wraps around it. */
vec3 flooded(vec3 p, vec3 n, float soft) {
  if (flood <= 0.0) return vec3(0.0);
  float sum = 0.0;
  for (int i = 0; i < 5; i++) {
    vec3 to = LAMPS[i] - p; float d = length(to); to /= d;
    sum += lampOn(i) * smoothstep(-0.05, 0.75, dot(-to, ${v3(AIM)})) * max(0.0, mix(dot(n, to), 0.7, soft)) / (d * d + 160.0);
    if (p.z > 73.0) sum += lampOn(i) * max(0.0, 0.25 + n.y - n.z) * 0.05 / (d * d + 30.0);
  }
  // The bright yard lights up what faces away from the lamps.
  float bounce = n.z < -0.3 && p.z > 63.0 && p.z < 73.2 ? 0.55 * flood * smoothstep(9.0, 2.0, p.y) : 0.0;
  vec4 c = floodAt * vec4(p + n * 0.12 + normalize(LAMPS[2] - p) * (0.15 + 0.004 * distance(LAMPS[2], p)), 1.0); float open = 1.0;
  if (c.w > 0.2) { vec3 s = c.xyz / c.w * 0.5 + 0.5; if (all(greaterThan(s.xy, vec2(0.01))) && all(lessThan(s, vec3(0.99)))) {
    open = 0.0; for (int i = 0; i < 4; i++) open += 0.25 * textureLod(floodMap, vec3(s.xy + (vec2(i & 1, i >> 1) - 0.5) * 0.0011, s.z), 0.0);
  } }
  return ${v3(COLOR)} * ${POWER}.0 * sum * (0.10 + 0.90 * open) + ${v3(COLOR)} * bounce;
}`;

/** The same light at one spot, without shadows, for the bat and the insects. */
export function lampAt([x, y, z], flood) {
  let sum = 0;
  LAMPS.forEach(([a, b, c], i) => {
    const from = [3, 1, 0, 2, 4][i], on = Math.min(1, Math.max(0, (flood - from * 0.2) / 0.12)), to = [a - x, b - y, c - z], d = Math.hypot(...to);
    const cone = Math.min(1, Math.max(0, (-(to[0] * AIM[0] + to[1] * AIM[1] + to[2] * AIM[2]) / d + 0.05) / 0.8));
    sum += on * cone * cone * (3 - 2 * cone) / (d * d + 160);
  });
  return sum * POWER;
}

/** Adds the walls, the cooling machines, the server hall and the lamps. `face` comes from the builder in world.js. */
export function buildCenter(face, dark) {
  const box = (x0, x1, y0, y1, z0, z1, mat, open = 1) => {
    const side = (pts, n, flat) => face(pts, n, pts.map(p => flat(p)), mat, open);
    side([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1], p => [p[0], p[1]]);
    side([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], p => [p[0], p[1]]);
    side([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], p => [p[2], p[1]]);
    side([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [1, 0, 0], p => [p[2], p[1]]);
    side([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], p => [p[0], p[2]]);
  };
  const fan = (x, y, z, r) => face([[x - r, y - r, z], [x + r, y - r, z], [x + r, y + r, z], [x - r, y + r, z]], [0, 0, -1], [[-1, -1], [1, -1], [1, 1], [-1, 1]], FAN);
  const y = YARD.base;
  box(LEFT, RIGHT, y - 2, TOP, FRONT, BACK, CLAD);
  box(LEFT - 0.15, RIGHT + 0.15, TOP - 0.1, TOP + 0.35, FRONT - 0.15, BACK, DOOR);
  // Air intakes high on the wall.
  for (const x of BANKS) box(x - 4.6, x + 4.6, y + 5.6, y + 7.6, FRONT - 0.12, FRONT, DOOR, 0.6);
  // Banks of coolers in the yard, three fans each, and a row of them along the roof.
  for (const x of BANKS) {
    box(x - 5, x + 5, y + 0.3, y + 3.9, FRONT - 7.5, FRONT - 3, DOOR, 0.9); box(x - 4.8, x + 4.8, y - 0.2, y + 0.3, FRONT - 7.3, FRONT - 3.2, dark, 0.4);
    for (const k of [-1, 0, 1]) fan(x + k * 3.2, y + 2.15, FRONT - 7.56, 1.5);
  }
  for (let x = LEFT + 6; x < RIGHT - 4; x += 8) { box(x - 2.9, x + 2.9, TOP + 0.35, TOP + 3.3, FRONT + 2, FRONT + 7, DOOR); for (const k of [-1, 1]) fan(x + k * 1.42, TOP + 1.85, FRONT + 1.94, 1.25); }
  // Diesel generators at each end, with their exhaust pipes.
  for (const x of [LEFT + 3, RIGHT - 3]) { box(x - 1.6, x + 1.6, y, y + 3.2, FRONT - 11, FRONT - 1.5, CLAD, 0.9); for (const z of [FRONT - 9.5, FRONT - 8.3]) box(x - 0.2, x + 0.2, y + 3.2, y + 7.2, z, z + 0.4, dark, 0.7); }
  // The server hall, behind glass.
  box(HALL[0] - 0.3, HALL[1] + 0.3, y, y + 5.2, FRONT - 0.3, FRONT, dark, 0.7);
  face([[HALL[0], y + 0.4, FRONT - 0.34], [HALL[1], y + 0.4, FRONT - 0.34], [HALL[1], y + 4.9, FRONT - 0.34], [HALL[0], y + 4.9, FRONT - 0.34]], [0, 0, -1], [[0, 0], [HALL[1] - HALL[0], 0], [HALL[1] - HALL[0], 4.5], [0, 4.5]], RACK);
  for (const [x, h, z] of LAMPS) { box(x - 0.08, x + 0.08, h + 0.1, h + 0.25, z, FRONT, dark); box(x - 1.15, x + 1.15, h - 0.17, h + 0.57, z + 0.05, z + 0.3, dark); face([[x - 1.08, h - 0.12, z], [x + 1.08, h - 0.12, z], [x + 1.08, h + 0.52, z + 0.03], [x - 1.08, h + 0.52, z + 0.03]], [0, -0.2, -0.98], [[-1, -1], [1, -1], [1, 1], [-1, 1]], GLARE); }
}

/** How the parts look, inside the shader for solid things. */
export const CENTER_LOOK = `
float cell(vec2 q) { // how far a point is from the nearest crack between plates of mud
  vec2 i = floor(q), f = fract(q); float a = 9.0, b = 9.0;
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), k = i + g, r = g + vec2(hash(k), hash(k + 37.0)) * 0.86 - f; float d = dot(r, r); if (d < a) { b = a; a = d; } else b = min(b, d); }
  return sqrt(b) - sqrt(a);
}
/** The bed of the pond. Changes the way the surface faces, and returns its color. */
vec3 mud(vec3 p, inout vec3 n) {
  // Bend the grid at two sizes, so that no two plates are alike.
  vec2 q = p.xz + 0.9 * (vec2(noise(p.xz * 0.6), noise(p.zx * 0.6 + 9.0)) - 0.5) + 0.22 * (vec2(noise(p.xz * 3.1), noise(p.zx * 3.1 + 4.0)) - 0.5);
  float wide = fwidth(p.x) + fwidth(p.z), size = 1.15 + 0.5 * noise(p.xz * 0.12 + 3.0);
  float big = cell(q * 1.25), small = cell(q * 3.4 + 5.0), tiny = noise(p.xz * 14.0), near = smoothstep(0.30, 0.04, wide);
  float crack = smoothstep(0.0, 0.055 * size + wide * 0.9, big - 0.02 * tiny), fine = mix(1.0, 0.45 + 0.55 * smoothstep(0.0, 0.07 + wide * 2.5, small - 0.03 * tiny), near * step(0.38, noise(p.xz * 0.45 + 20.0)));
  float plate = noise(floor(q * 1.25) * 0.77 + 2.0), dry = noise(p.xz * 0.16), deep = smoothstep(-0.2, -1.15, p.y);
  vec3 c = mix(vec3(0.235, 0.175, 0.115), vec3(0.37, 0.30, 0.215), dry * 0.75 + plate * 0.25) * (0.70 + 0.6 * noise(p.xz * 2.3)) * (0.82 + 0.36 * tiny) * (0.88 + 0.24 * hash(floor(p.xz * 60.0)));
  // The last damp spot, in the middle.
  c *= mix(1.0, 0.40, smoothstep(0.58, 0.85, deep * 0.75 + 0.4 * noise(p.xz * 0.5)) * smoothstep(9.0, 3.0, length(p.xz - vec2(29.0, 27.0))));
  // Plates curl up at their edges, and their tops are never quite flat.
  vec2 slope = vec2(noise(p.xz * 5.0 + vec2(0.2, 0.0)) - noise(p.xz * 5.0 - vec2(0.2, 0.0)), noise(p.xz * 5.0 + vec2(0.0, 0.2)) - noise(p.xz * 5.0 - vec2(0.0, 0.2)));
  n = normalize(n + vec3(slope.x, 0.0, slope.y) * 0.5 * near); c *= 1.0 + 0.30 * smoothstep(0.30, 0.10, big) * near;
  return c * mix(0.13, 1.0, crack) * fine;
}
vec3 wall(vec2 q, inout vec3 n) {
  float fine = smoothstep(1.2, 0.3, fwidth(q.x) * 20.0), rib = sin(q.x * 20.9);
  n = normalize(n + vec3(n.z, 0.0, -n.x) * rib * 0.35 * fine);
  float dirt = noise(vec2(q.x * 1.7, q.y * 0.22)) * 0.6 + noise(q * 0.4) * 0.4, seam = smoothstep(0.0, 0.03 + fwidth(q.x), abs(fract(q.x / 6.0) - 0.5) * 6.0);
  vec3 c = mix(vec3(0.33, 0.35, 0.37), vec3(0.22, 0.235, 0.25), dirt * 0.8) * mix(0.75, 1.0, seam);
  return q.y > 11.0 ? c * vec3(0.16, 0.22, 0.34) : c * (0.82 + 0.18 * smoothstep(2.0, 4.0, q.y));
}
/** A cooling fan: blades that turn behind a wire guard. */
vec3 fan(vec2 q, vec3 p, float t) {
  float r = length(q), soft = fwidth(r) + 0.01, turn = atan(q.y, q.x) + t * (7.0 + 2.0 * hash(floor(p.xz * 0.6))), blade = smoothstep(-0.25, 0.25, sin(turn * 5.0 + r * 2.2));
  vec3 c = mix(vec3(0.012), vec3(0.15, 0.16, 0.17), blade * 0.8) * smoothstep(0.95, 0.80, r);
  c = mix(c, vec3(0.07), smoothstep(0.20, 0.17, r));
  float wire = smoothstep(0.035 + soft, 0.02, abs(fract(r * 7.0) - 0.5) / 7.0) * smoothstep(0.10, 0.02, soft); c = mix(c, vec3(0.20, 0.21, 0.22), wire * 0.55);
  return mix(c, vec3(0.24, 0.25, 0.26), smoothstep(0.92 - soft, 0.92 + soft, r));
}
/** Rows of server cabinets behind glass. Their small lights blink. q is in meters. */
vec3 racks(vec2 q, float t) {
  float bay = q.x / 1.1, side = abs(fract(bay) - 0.5) * 1.1, near = smoothstep(0.10, 0.03, fwidth(q.x)); vec2 unit = vec2(q.x / 0.092, q.y / 0.115), k = floor(unit), f = fract(unit) - 0.5;
  float r = hash(k + 3.0), on = step(0.45, r) * step(0.25, fract(r * 57.0 + t * (0.4 + 2.2 * fract(r * 13.0)))), cabinet = step(side, 0.46) * step(0.15, q.y) * step(q.y, 4.0);
  vec3 led = r > 0.94 ? vec3(1.0, 0.55, 0.15) : r > 0.74 ? vec3(0.25, 1.0, 0.55) : vec3(0.25, 0.62, 1.0);
  // From far off the lights run together.
  float dot1 = mix(0.16, on * smoothstep(0.34, 0.14, length(f * vec2(1.0, 1.25))), near);
  vec3 c = vec3(0.020, 0.045, 0.085) * (0.6 + 0.8 * smoothstep(0.0, 4.5, q.y)) + cabinet * mix(vec3(0.25, 0.62, 1.0), led, near) * dot1;
  c += vec3(0.45, 0.70, 1.0) * smoothstep(0.10, 0.03, abs(q.y - 4.25)); // the strip light above them
  return c * (1.0 - 0.85 * step(0.965, abs(fract(q.x / 3.0) - 0.5) * 2.0));
}
vec3 yard(vec3 p) {
  vec3 c = vec3(0.062, 0.064, 0.068) * (0.7 + 0.6 * noise(p.xz * 0.5)) * (0.85 + 0.3 * hash(floor(p.xz * 26.0)));
  c *= 1.0 - 0.45 * smoothstep(0.60, 0.72, noise(p.xz * vec2(0.9, 0.35) + 3.0)); // oil
  return c;
}`;

const HALO_VS = `#version 300 es
precision highp float; layout(location=0) in vec2 corner; uniform mat4 vp; uniform vec3 at, right, up, eye; uniform float size; out vec2 st;
void main() { st = corner * 2.0 - 1.0; vec3 p = at + normalize(eye - at) * 0.6; gl_Position = vp * vec4(p + (right * st.x + up * st.y) * size, 1.0); }`;
const HALO_FS = `#version 300 es
precision highp float; in vec2 st; uniform float power, spread; out vec4 o;
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))) - 0.5; }
void main() {
  float r = length(st), edge = smoothstep(1.0, 0.5, r), glow = exp(-r * spread) * edge;
  // A lens smears a bright lamp a little, sideways most of all.
  float streak = exp(-abs(st.y) * 60.0) * exp(-abs(st.x) * 5.0) * edge * 0.5;
  o = vec4(max(vec3(0.0), vec3(0.72, 0.87, 1.10) * power * (glow + streak) + grain(gl_FragCoord.xy) / 255.0), 0.0);
}`;
export function openHalos(gl, corners) {
  const halo = program(gl, HALO_VS, HALO_FS), flat = vao(gl, () => { gl.bindBuffer(gl.ARRAY_BUFFER, corners); attr(gl, 0, 2, 0, 0); });
  return ({ vp, right, up, eye, flood }) => {
    gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(halo.p); gl.bindVertexArray(flat);
    gl.uniformMatrix4fv(halo.u("vp"), false, vp); gl.uniform3fv(halo.u("right"), right); gl.uniform3fv(halo.u("up"), up); gl.uniform3fv(halo.u("eye"), eye);
    LAMPS.forEach((at, i) => {
      const on = Math.min(1, Math.max(0, (flood - [3, 1, 0, 2, 4][i] * 0.2) / 0.12)); if (!on) return;
      // The lamps point down and out, so from behind or above they glare less.
      const to = eye.map((x, k) => x - at[k]), d = Math.hypot(...to), seen = 0.25 + 0.75 * Math.max(0, (to[0] * AIM[0] + to[1] * AIM[1] + to[2] * AIM[2]) / d);
      gl.uniform3fv(halo.u("at"), at);
      for (const [size, power, spread] of [[2.4 + d * 0.075, 1.5, 7], [26, 0.26, 3.4]]) { gl.uniform1f(halo.u("size"), size); gl.uniform1f(halo.u("power"), power * on * seen); gl.uniform1f(halo.u("spread"), spread); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    });
    gl.depthMask(true); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };
}
