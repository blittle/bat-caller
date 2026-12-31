// The meadow as real surfaces: ground, trees, barn, grass, reeds and water. Sizes and places come from
// the rules, so what she sees is what she can hit.
import { program, buffer, vao, attr } from "./gl.js";
import { sprigs, tufts } from "./photos.js";
import { NOISE, HEARD, MEMORY, CRUMBLE, SHADE, SHADOW, KEY, lightUniforms } from "./light.js";
import { FLOOD, FLOOD_FROM, CENTER_LOOK, buildCenter } from "./datacenter.js";

export const BARN = { x: 0, z: -70, hw: 6, hl: 9, base: 2, wall: 6, ridge: 10 };
const POND = { x: 25, z: 30, r: 24 };
const SIDE = 280, CELLS = 256, SPREAD = 150;
const GROUND = 0, BARK = 1, PLANKS = 2, ROOF = 3, HOLE = 4, TRIM = 5;

const SOLID_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a; layout(location=1) in vec3 n; layout(location=2) in vec2 uv; layout(location=3) in vec2 extra;
uniform mat4 vp; out vec3 p, normal; out vec2 st; out float hollow; flat out float what;
void main() { p = a; normal = n; st = uv; what = extra.x; hollow = extra.y; gl_Position = vp * vec4(a, 1.0); }`;
const SOLID_FS = `#version 300 es
precision highp float;
in vec3 p, normal; in vec2 st; in float hollow; flat in float what; out vec4 o;
uniform sampler2D meadow, litter, bark, planks, roof; uniform vec4 roost[4]; uniform vec3 hatch; uniform float clock;
${NOISE}${HEARD}${SHADE}${FLOOD}${SHADOW}${MEMORY}${CRUMBLE}${CENTER_LOOK}
vec3 raw(sampler2D t, vec2 uv) { vec3 c = texture(t, uv).rgb; return c * c; }
// Treat dark parts of a photo as hollows, so its grain catches the light.
vec3 bump(sampler2D t, vec2 uv, vec3 n, float deep) {
  vec2 du = dFdx(uv), dv = dFdy(uv); vec3 px = dFdx(p), py = dFdy(p);
  float h = texture(t, uv).g, hx = texture(t, uv + du).g - h, hy = texture(t, uv + dv).g - h;
  vec3 r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1);
  vec3 g = sign(det) * (hx * r1 + hy * r2) * deep;
  return normalize(max(abs(det), 1e-7) * n - g);
}
/** What stands between a board and the moon: the frame of the hatch, and the bats that hang on the wall. */
float shaded(vec3 q) {
  float free = 1.0, up = hatch.z + 0.12 - q.z;
  if (up > 0.002) { float r = length((q + MOON * up / MOON.z).xy - hatch.xy); free *= 1.0 - smoothstep(0.79, 0.81, r) * smoothstep(1.05, 1.03, r); }
  for (int i = 0; i < 4; i += 2) {
    vec3 a = roost[i].xyz, d = roost[i + 1].xyz - a, w = q - a; float wide = roost[i].w; if (wide <= 0.0) continue;
    // The nearest that the way to the moon comes to the line of a body.
    float b = dot(MOON, d), c = dot(d, d), e = dot(MOON, w), f = dot(d, w), k = clamp((f - b * e) / max(1e-4, c - b * b), 0.0, 1.0), s = max(0.0, k * b - e);
    float away = length(w + MOON * s - d * k), soft = 0.006 + s * 0.10;
    free *= smoothstep(wide - soft, wide + soft, away);
    free *= 0.35 + 0.65 * smoothstep(0.0, 0.09, length(w - d * clamp(f / c, 0.0, 1.0)) - wide * 0.8);
  }
  return free;
}
void main() {
  vec3 n = normalize(normal); float still = remembered(p, n, what < 0.5 ? 0.7 : 0.25);
  if (what > 6.5 && what < 7.5) { float on = 0.0; for (int i = 0; i < 5; i++) if (abs(p.x - LAMPS[i].x) < 2.0) on = lampOn(i); o = vec4(mix(vec3(0.02), vec3(1.0), on), 1.0); return; }
  if (what > 9.5) { o = vec4(finish(racks(st, clock) * smoothstep(0.0, 0.2, flood), vec3(0.0), p), 1.0); return; }
  if (dawn + bolt + moon + flood + still < 0.002) { o = vec4(finish(vec3(0.0), vec3(0.0), p), 1.0); return; }
  vec3 c; float open = hollow;
  if (what < 0.5) {
    float patchy = noise(p.xz * 0.09), fine = noise(p.xz * 0.7);
    vec3 grass = mix(raw(meadow, p.xz * 0.31), raw(meadow, p.zx * 0.083 + 0.4), 0.45);
    grass = mix(grass * vec3(0.11, 0.18, 0.085), grass * vec3(0.20, 0.215, 0.125), smoothstep(0.3, 0.8, patchy * 0.7 + fine * 0.3));
    vec3 leaves = raw(litter, p.xz * 0.24) * 1.15;
    float woods = smoothstep(0.75, 0.25, hollow + (fine - 0.5) * 0.25);
    c = mix(grass, leaves, woods);
    float wet = smoothstep(0.42, 0.05, p.y); c *= mix(1.0, 0.38, wet); 
    c *= 0.65 + 0.7 * noise(p.xz * vec2(2.6, 2.1)); // standing grass, seen from afar
    vec3 turf = bump(meadow, p.xz * 0.31, n, 0.05); open = 0.45 + 0.55 * hollow;
    if (late > 0.5) {
      // The dry summer: straw, bare mud where the water stood, and tarmac.
      c = mix(c, vec3(dot(c, vec3(0.4))), 0.45) * vec3(1.55, 1.15, 0.72); vec3 bed = n, clay = mud(p, bed); float bare = smoothstep(0.42, 0.16, p.y + (fine - 0.5) * 0.35);
      c = mix(c, clay, bare); turf = normalize(mix(turf, bed, bare)); if (inYard(p.xz)) { c = yard(p); turf = n; open = 1.0; }
    }
    n = turf;
  } else if (what < 1.5) { c = raw(bark, st) * 0.95; n = bump(bark, st, n, 0.07);
  } else if (what < 2.5) {
    float board = hash(vec2(floor(st.x * 9.0), 3.0));
    c = raw(planks, st) * (1.35 + 0.9 * board); c = mix(vec3(dot(c, vec3(0.33))), c, 0.75);
    // Rain has bleached the boards from the bottom up, and streaked them below the eaves.
    c *= 0.72 + 0.5 * noise(vec2(p.x * 3.0 + p.z * 3.0, p.y * 0.35)); n = bump(planks, st, n, 0.03);
    if (moon > 0.0) {
      // Seen from this near, a photo alone is too smooth: add the raised grain of weathered wood, and silver it.
      vec2 g = vec2(p.x * 190.0 + noise(p.xy * vec2(9.0, 3.0)) * 9.0, p.y * 5.0); float fine = smoothstep(0.9, 0.25, fwidth(p.x) * 190.0), ridge = mix(0.5, noise(g) * 0.65 + noise(g * vec2(2.3, 3.0)) * 0.35, fine); // too fine to show from far off
      float slope = noise(g + vec2(0.7, 0.0)) - noise(g - vec2(0.7, 0.0)); n = normalize(n + vec3(slope * 0.75 * fine, 0.0, 0.0));
      c = mix(c, vec3(dot(c, vec3(0.4))) * vec3(1.0, 0.98, 0.95), 0.45) * (0.55 + 0.9 * ridge); moonlit = shaded(p);
    }
  } else if (what < 3.5) {
    float rust = smoothstep(0.35, 0.7, noise(p.xz * vec2(0.6, 0.45)) * 0.7 + noise(p.xz * 2.3) * 0.3);
    c = mix(vec3(0.17, 0.18, 0.185), raw(roof, st) * 1.2, rust * 0.85); c *= 0.8 + 0.35 * noise(p.xz * 7.0);
    n = normalize(n + vec3(0.0, 0.0, 0.42) * sin(p.z * 41.0));
  } else if (what < 4.5) { c = vec3(0.004); open = 0.1;
  } else if (what > 8.5) { c = fan(st, p, clock);
  } else if (what > 7.5) { c = vec3(0.20, 0.21, 0.22) * (0.8 + 0.3 * noise(p.xy * 0.8)) * mix(0.55, 1.0, smoothstep(0.02, 0.06 + fwidth(p.y), abs(fract(p.y / 0.55) - 0.5) * 0.55));
  } else if (what > 5.5) { c = wall(st, n);
  } else {
    c = raw(planks, st) * 2.6; n = bump(planks, st, n, 0.03);
    if (moon > 0.0) { float fine = smoothstep(0.9, 0.25, fwidth(st.x) * 420.0), grain = mix(0.5, noise(st * vec2(420.0, 14.0)), fine); n = normalize(n + vec3(grain - 0.5, noise(st * vec2(420.0, 14.0) + 3.0) - 0.5, 0.0) * 0.5 * fine); c = mix(c, vec3(dot(c, vec3(0.4))), 0.45) * (0.5 + 0.8 * grain); moonlit = shaded(p + vec3(0.0, 0.0, 0.001)); }
  }
  vec3 s = shadowSpot(p + n * 0.12); float shade = 0.0;
  for (int i = 0; i < 4; i++) shade += texture(shadowMap, vec3(s.xy + (vec2(i & 1, i >> 1) - 0.5) * 0.00042, s.z - 0.0009)) * 0.25;
  // Echoes carry the grain of a surface but not its color.
  float grain = 0.45 + 1.6 * sqrt(dot(c, vec3(0.33)));
  if (still > 0.0) still = remembered(p, normalize(normal), 0.8) * crumble(p);
  o = vec4(finish(c * (light(n, shade, open) + flooded(p, n, 0.0) * (0.35 + 0.65 * open)), PALE * grain * still, p), 1.0);
}`;

const WAVE = `uniform float clock, gust; vec3 sway(vec3 q, float high) { float w = sin(q.x * 0.35 + q.z * 0.28 + clock * (1.3 + gust)) + 0.5 * sin(q.x * 1.7 - q.z * 1.3 + clock * 3.1); return vec3(0.75, -0.1, 0.45) * w * high * (0.035 + 0.075 * gust); }`;
const LEAF_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 mid; layout(location=1) in vec3 across; layout(location=2) in vec3 upward; layout(location=3) in vec3 n; layout(location=4) in vec3 extra; // cell, how open, tint
uniform mat4 vp; out vec2 st; out vec3 lamp, p, tint; out float shown;
${NOISE}${HEARD}${SHADE}${FLOOD}${SHADOW}${MEMORY}${WAVE}
void main() {
  vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  p = mid + across * (k.x - 0.5) + upward * k.y;
  p += sway(p, extra.x > 6.5 ? k.y * 1.4 : 0.9);
  float cell = mod(extra.x, 4.0);
  st = (vec2(mod(cell, 2.0), floor(cell / 2.0)) + vec2(k.x, 1.0 - k.y) * 0.994 + 0.003) * 0.5;
  gl_Position = vp * vec4(p, 1.0);
  if (gl_Position.w < -2.0) { lamp = vec3(0.0); return; }
  shown = remembered(p, n, 0.8); lamp = vec3(0.0); tint = vec3(1.0);
  if (dawn + bolt > 0.002) {
    vec3 s = shadowSpot(p + n * 0.5);
    float shade = 0.5 * textureLod(shadowMap, vec3(s.xy, s.z - 0.002), 0.0) + 0.5 * textureLod(shadowMap, vec3(s.xy + 0.0012, s.z - 0.002), 0.0);
    // Leaves are thin, so some light comes through from behind.
    lamp = light(normalize(n + KEY * 0.35), shade * 0.85 + 0.15, extra.y);
    tint = mix(vec3(0.26, 0.36, 0.24), vec3(0.50, 0.50, 0.32), extra.z);
  }
  if (flood > 0.0) { tint = extra.x > 6.5 ? vec3(0.72, 0.48, 0.26) : mix(vec3(0.34, 0.31, 0.18), vec3(0.66, 0.46, 0.26), extra.z); lamp += flooded(p, n, 0.4) * extra.y; }
}`;
const LEAF_FS = `#version 300 es
precision highp float;
in vec2 st; in vec3 lamp, p, tint; in float shown; out vec4 o; uniform sampler2D leaves;
${NOISE}${HEARD}${SHADE}${MEMORY}${CRUMBLE}
void main() {
  vec4 t = texture(leaves, st);
  // Keep the edge one pixel wide at any distance.
  float a = clamp((t.a - 0.42) / max(fwidth(t.a), 0.02) + 0.5, 0.0, 1.0);
  if (a < 0.05) discard;
  float ghost = shown > 0.0 ? shown * crumble(p) * 0.9 : 0.0;
  o = vec4(finish(t.rgb * t.rgb * tint * lamp, PALE * ghost * (0.25 + 1.3 * t.g), p), a);
}`;
const GRASS_VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 seed; // place in the tile, turn, size
uniform mat4 vp; uniform vec2 middle; uniform float tile; uniform sampler2D heights;
out vec2 st; out vec3 lamp, p, tint; out float shown;
${NOISE}${HEARD}${SHADE}${FLOOD}${SHADOW}${MEMORY}${WAVE}
float ground(vec2 q) {
  vec2 g = (q / ${SIDE}.0 + 0.5) * ${CELLS}.0, i = floor(g), f = g - i; ivec2 k = ivec2(i);
  #define H(x, y) texelFetch(heights, clamp(k + ivec2(x, y), ivec2(0), ivec2(${CELLS})), 0).r
  return mix(mix(H(0,0), H(1,0), f.x), mix(H(0,1), H(1,1), f.x), f.y);
}
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); lamp = vec3(0.0);
  vec2 off = seed.xy * tile, base = off + tile * floor((middle - off) / tile + 0.5);
  vec4 look = vp * vec4(base.x, eye.y - 2.0, base.y, 1.0);
  if (look.w < -1.0 || abs(look.x) > look.w + 5.0) return;
  float away = length(base - middle) / (tile * 0.5), y = ground(base);
  if (away > 1.0 || y < (late > 0.5 ? 0.38 : 0.07) || inYard(base) || length(base) > 122.0 || (abs(base.x) < 6.3 && abs(base.y + 70.0) < 9.3)) return;
  float patchy = noise(base * 0.09), woods = smoothstep(80.0, 92.0, length(base));
  float size = (0.55 + 0.75 * seed.w) * (0.7 + 0.75 * patchy) * (1.0 - 0.55 * woods) * smoothstep(1.0, 0.75, away);
  int face = gl_VertexID / 6, c = gl_VertexID % 6; vec2 k = vec2(c == 1 || c == 2 || c == 4, c == 2 || c == 4 || c == 5);
  float turn = seed.z * 6.2832 + float(face) * 1.75; vec2 along = vec2(cos(turn), sin(turn));
  p = vec3(base.x, y - 0.03, base.y) + vec3(along.x, 0.0, along.y) * (k.x - 0.5) * size * 1.25 + vec3(0.0, k.y * size, 0.0);
  p += sway(p, k.y * size * 1.2);
  float cell = seed.w > 0.97 ? 2.0 : floor(seed.w * 20.0) - 2.0 * floor(seed.w * 10.0);
  st = (vec2(mod(cell, 2.0), floor(cell / 2.0)) + vec2(k.x, 1.0 - k.y) * 0.994 + 0.003) * 0.5;
  vec3 n = normalize(vec3(along.y * 0.5, 1.0, -along.x * 0.5));
  gl_Position = vp * vec4(p, 1.0);
  shown = remembered(p, n, 0.9) * (0.2 + 0.5 * k.y); tint = vec3(1.0);
  if (dawn + bolt > 0.002) {
    vec3 s = shadowSpot(p + vec3(0.0, 0.3, 0.0));
    lamp = light(n, textureLod(shadowMap, vec3(s.xy, s.z - 0.002), 0.0), 0.25 + 0.75 * k.y) * (0.35 + 0.75 * k.y);
    tint = mix(vec3(0.46, 0.60, 0.38), vec3(0.72, 0.64, 0.44), smoothstep(0.3, 0.8, patchy)) * (0.75 + 0.5 * seed.w);
  }
  if (flood > 0.0) { tint = mix(vec3(0.80, 0.50, 0.26), vec3(1.05, 0.72, 0.42), smoothstep(0.3, 0.8, patchy)) * (0.75 + 0.5 * seed.w); lamp += flooded(p, n, 0.5) * (0.25 + 0.75 * k.y); }
}`;
const WATER_VS = `#version 300 es
precision highp float; layout(location=0) in vec2 corner; uniform mat4 vp; out vec3 p;
void main() { p = vec3(${POND.x}.0 + (corner.x - 0.5) * 66.0, 0.0, ${POND.z}.0 + (corner.y - 0.5) * 66.0); gl_Position = vp * vec4(p, 1.0); }`;
const WATER_FS = `#version 300 es
precision highp float; in vec3 p; out vec4 o; uniform float clock, gust, rain;
${NOISE}${SHADE}
float swell(vec2 q) { return noise(q * 1.1 + clock * 0.35) * 0.6 + noise(q * 2.7 - clock * vec2(0.5, 0.3)) * 0.3 + noise(q * 7.0 + clock * 0.9) * (0.08 + 0.10 * gust + 0.3 * rain); }
void main() {
  vec3 v = normalize(eye - p); float far = length(eye - p), rough = (0.10 + 0.12 * gust + 0.16 * rain) / (1.0 + far * 0.03), h = swell(p.xz);
  vec3 n = normalize(vec3((h - swell(p.xz + vec2(0.12, 0.0))) * rough * 8.0, 1.0, (h - swell(p.xz + vec2(0.0, 0.12))) * rough * 8.0));
  vec3 r = reflect(-v, n);
  float glance = 0.025 + 0.975 * pow(1.0 - max(0.0, dot(n, v)), 5.0);
  // The far trees stand mirrored along the bank, below a paler sky.
  float sky = smoothstep(0.04, 0.30, r.y + (noise(vec2(atan(r.x, r.z) * 14.0, 1.0)) - 0.5) * 0.10);
  vec3 mirror = mix(vec3(0.006, 0.012, 0.007), vec3(0.075, 0.10, 0.145), sky) * dawn * mix(vec3(0.01), vec3(0.22, 0.17, 0.19), sky);
  vec3 c = mirror * glance + vec3(0.006, 0.011, 0.009) * (dawn * 0.3) + bolt * mix(vec3(0.004), vec3(0.24, 0.28, 0.36), sky) * glance;
  // Calm water throws a call away from her, so the pond stays a dark hole in the echoes.
  o = vec4(finish(c, vec3(0.0), p), 1.0);
}`;
const DEPTH_FS = `#version 300 es
precision mediump float; void main() {}`;
const LEAF_DEPTH_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 mid; layout(location=1) in vec3 across; layout(location=2) in vec3 upward; layout(location=4) in vec3 extra;
uniform mat4 vp; out vec2 st;
void main() { vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1); float cell = mod(extra.x, 4.0); st = (vec2(mod(cell, 2.0), floor(cell / 2.0)) + vec2(k.x, 1.0 - k.y)) * 0.5; gl_Position = vp * vec4(mid + across * (k.x - 0.5) + upward * k.y, 1.0); }`;
const LEAF_DEPTH_FS = `#version 300 es
precision mediump float; in vec2 st; uniform sampler2D leaves; void main() { if (texture(leaves, st).a < 0.4) discard; }`;

const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function build(core, light, late) {
  let s = 90210;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296), span = (a, b) => a + (b - a) * rnd();
  const v = [], ix = [], leaf = [], reed = [], G = core.ground, trees = core.trees();
  const put = (p, n, u, t, mat, open = 1) => { v.push(p[0], p[1], p[2], n[0], n[1], n[2], u, t, mat, open); return v.length / 10 - 1; };

  // Ground, darker and leaf-strewn below trees.
  const N = CELLS + 1, step = SIDE / CELLS, high = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) high[j * N + i] = G(i * step - SIDE / 2, j * step - SIDE / 2);
  const open = new Float32Array(N * N).fill(1);
  for (const t of trees) {
    const r = t.crown * 1.35, gi = (t.x + SIDE / 2) / step, gj = (t.z + SIDE / 2) / step, w = Math.ceil(r / step);
    for (let j = Math.max(0, Math.floor(gj - w)); j <= Math.min(N - 1, gj + w); j++) for (let i = Math.max(0, Math.floor(gi - w)); i <= Math.min(N - 1, gi + w); i++) {
      const d = Math.hypot(i - gi, j - gj) * step / r; if (d < 1) open[j * N + i] = Math.min(open[j * N + i], 0.25 + 0.75 * d * d);
    }
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i * step - SIDE / 2, z = j * step - SIDE / 2, h = (a, b) => high[Math.min(N - 1, Math.max(0, b)) * N + Math.min(N - 1, Math.max(0, a))];
    const woods = Math.min(1, Math.max(0, (Math.hypot(x, z) - 84) / 14));
    put([x, high[j * N + i], z], unit([h(i - 1, j) - h(i + 1, j), 2 * step, h(i, j - 1) - h(i, j + 1)]), 0, 0, GROUND, Math.min(open[j * N + i], 1 - 0.6 * woods));
  }
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) { const k = j * N + i; ix.push(k, k + N, k + 1, k + 1, k + N, k + N + 1); }

  /** A round limb through some points, each with a radius. */
  function limb(points, sides) {
    const first = v.length / 10; let run = 0;
    points.forEach(([x, y, z, r], j) => {
      const a = points[Math.max(0, j - 1)], b = points[Math.min(points.length - 1, j + 1)], d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      const e = unit(cross(d, Math.abs(d[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])), f = cross(d, e);
      if (j) run += Math.hypot(x - a[0], y - a[1], z - a[2]);
      for (let i = 0; i <= sides; i++) {
        const q = (i / sides) * Math.PI * 2, n = e.map((c, h) => c * Math.cos(q) + f[h] * Math.sin(q));
        put([x + n[0] * r, y + n[1] * r, z + n[2] * r], n, i / sides * Math.max(1, Math.round(r * 5)) * 0.5, run * 0.4, BARK, 0.75);
      }
    });
    for (let j = 0; j + 1 < points.length; j++) for (let i = 0; i < sides; i++) { const k = first + j * (sides + 1) + i, m = k + sides + 1; ix.push(k, k + 1, m, k + 1, m + 1, m); }
  }
  const CARDS = light ? 14 : 34;
  for (const t of trees) {
    const mid = t.base + t.height * 0.64, half = t.height * 0.36, kind = rnd() < 0.62 ? 0 : 2, hue = rnd(), bend = [span(-0.3, 0.3), span(-0.3, 0.3)];
    const trunk = k => [t.x + bend[0] * Math.sin(k * 3), t.base - 0.4 + (mid + half * 0.55 - t.base) * k, t.z + bend[1] * Math.sin(k * 3.4), t.trunk * 1.05 * (1 - 0.86 * k) * (1 + 0.9 * Math.exp(-k * 26))];
    limb([0, 0.03, 0.07, 0.16, 0.3, 0.45, 0.6, 0.75, 0.9, 1].map(trunk), 9);
    const clumps = 24 + Math.round(t.crown * 3);
    for (let i = 0; i < clumps; i++) {
      // Spread evenly over the crown, with a few clumps inside.
      const y = 1 - (2 * (i + 0.5)) / clumps, a = i * 2.39996 + hue * 6, q = Math.sqrt(1 - y * y), r = span(0.62, 0.86) * (i % 5 === 4 ? 0.5 : 1);
      const c = [t.x + t.crown * r * q * Math.cos(a), mid + half * r * y, t.z + t.crown * r * q * Math.sin(a)];
      const from = trunk(Math.min(0.97, Math.max(0.3, (c[1] - t.base) / (mid + half * 0.55 - t.base) - span(0.12, 0.3)))), thick = Math.max(0.03, from[3] * 0.5);
      if (i % 2 === 0 || !light) limb([[from[0], from[1], from[2], thick], [(from[0] * 1.2 + c[0]) / 2.2 + span(-0.15, 0.15), (from[1] + c[1]) / 2 + span(-0.1, 0.35), (from[2] * 1.2 + c[2]) / 2.2 + span(-0.15, 0.15), thick * 0.6], [c[0], c[1], c[2], 0.015]], 5);
      const wide = t.crown * span(0.26, 0.4);
      for (let k = 0; k < CARDS; k++) {
        const d = unit([span(-1, 1), span(-1, 1), span(-1, 1)]), R = wide * Math.cbrt(span(0.1, 1));
        const p = [c[0] + d[0] * R, c[1] + d[1] * R * 0.75, c[2] + d[2] * R];
        const e = [(p[0] - t.x) / t.crown, (p[1] - mid) / half, (p[2] - t.z) / t.crown], depth = Math.min(1, Math.hypot(...e));
        const n = unit([e[0] * 0.9 + d[0] * 0.55, e[1] * 0.9 + d[1] * 0.55 + 0.15, e[2] * 0.9 + d[2] * 0.55]);
        // Twigs reach outward and droop.
        const up = unit([d[0] + e[0] + span(-0.4, 0.4), d[1] * 0.5 + span(-0.45, 0.5), d[2] + e[2] + span(-0.4, 0.4)]), side = unit(cross(up, unit([n[0] + span(-0.5, 0.5), n[1] + 0.4, n[2] + span(-0.5, 0.5)]))), size = span(0.6, 1.0) * (light ? 1.4 : 1);
        leaf.push(...p.map((x, h) => x - up[h] * size * 0.4), ...side.map(x => x * size), ...up.map(x => x * size), ...n, kind + (rnd() < 0.5 ? 0 : 1), 0.22 + 0.78 * depth ** 2.2 * (0.75 + 0.25 * e[1]), 0.65 * hue + 0.35 * rnd());
      }
    }
  }
  for (let i = 0, made = 0; i < 12000 && made < 620; i++) {
    const r = POND.r + span(-6, 5), a = span(0, Math.PI * 2), x = POND.x + r * Math.cos(a), z = POND.z + r * Math.sin(a), y = G(x, z);
    // Stands of cattails with open water between.
    if (y < -0.4 || y > 0.25 || Math.sin(a * 5 + 1) + Math.sin(a * 11) * 0.6 < -0.2) continue;
    made++;
    for (let k = 0; k < 2; k++) { const q = span(0, Math.PI), h = span(1.5, 2.4); reed.push(x, (late ? y : Math.max(-0.1, y)) - 0.08, z, Math.cos(q) * h * 0.8, 0, Math.sin(q) * h * 0.8, 0, h, 0, Math.sin(q) * 0.4, 0.9, -Math.cos(q) * 0.4, 7, 0.75, span(0.4, 1)); }
  }

  // The barn.
  const { x: X, z: Z, hw, hl, base, wall, ridge } = BARN, w = base + wall, top = base + ridge, low = base - 1;
  const face = (pts, n, uv, mat, open = 1) => { const k = pts.map((p, i) => put(p, n, uv[i][0], uv[i][1], mat, open)); for (let i = 2; i < k.length; i++) ix.push(k[0], k[i - 1], k[i]); };
  for (const e of [-1, 1]) {
    const z = Z + e * hl, pts = [[X - hw, low, z], [X + hw, low, z], [X + hw, w, z], [X, top, z], [X - hw, w, z]];
    face(pts, [0, 0, e], pts.map(p => [p[0] / 2.6, -p[1] / 2.6]), PLANKS);
    const x = X + e * hw, q = [[x, low, Z - hl], [x, low, Z + hl], [x, w, Z + hl], [x, w, Z - hl]];
    face(q, [e, 0, 0], q.map(p => [p[2] / 2.6, -p[1] / 2.6]), PLANKS);
    // Roof sheets, reaching past the walls, with a shaded underside.
    const ox = hw + 0.45, oy = w - 0.45 * (ridge - wall) / hw, oz = hl + 0.5, n = unit([e * (ridge - wall), hw, 0]), run = Math.hypot(ox, top - oy);
    for (const [lift, flip, m] of [[0.12, 1, ROOF], [0.02, -1, TRIM]]) face([[X + e * ox, oy + lift, Z - oz], [X + e * ox, oy + lift, Z + oz], [X, top + lift, Z + oz], [X, top + lift, Z - oz]], n.map(c => c * flip), [[0, 0], [2 * oz / 2, 0], [2 * oz / 2, run / 2], [0, run / 2]], m, flip > 0 ? 1 : 0.35);
  }
  /** A flat board on a gable, from one point to another. */
  const board = (ax, ay, bx, by, wide, z, deep = 0.08) => {
    const d = unit([bx - ax, by - ay, 0]), sx = -d[1] * wide / 2, sy = d[0] * wide / 2, e = Math.sign(z - Z), L = Math.hypot(bx - ax, by - ay);
    const p = [[ax + sx, ay + sy], [bx + sx, by + sy], [bx - sx, by - sy], [ax - sx, ay - sy]].map(q => [X + q[0], q[1], z + e * deep]), u = rnd();
    face(p, [0, 0, e], [[u, 0], [u, L / 2.6], [u + wide / 2.6, L / 2.6], [u + wide / 2.6, 0]], TRIM);
    for (let i = 0; i < 4; i++) { const a = p[i], b = p[(i + 1) % 4], n = unit([b[1] - a[1], a[0] - b[0], 0]).map(c => c * e); face([a, b, [b[0], b[1], z], [a[0], a[1], z]], n, [[0, 0], [0, 1], [0.05, 1], [0.05, 0]], TRIM, 0.6); }
  };
  for (const e of [-1, 1]) {
    const z = Z + e * hl;
    for (const q of [-1, 1]) { board(q * (hw + 0.4), w - 0.3, 0, top, 0.32, Z + e * (hl + 0.5), 0.02); board(q * (hw - 0.12), low, q * (hw - 0.12), w, 0.26, z); }
  }
  const F = Z + hl, hatch = base + 7.4;
  // Big doors with crossed braces, and the round hatch where the colony lives.
  for (const q of [-1, 1]) { const a = q * 0.06, b = q * 2.3, t = base + 3.6; board(a + q * 0.1, base, a + q * 0.1, t, 0.2, F); board(b, base, b, t, 0.2, F); board(a, base + 0.2, b, base + 0.2, 0.2, F); board(a, t, b, t, 0.2, F); board(a, base + 0.25, b, t - 0.05, 0.17, F, 0.06); }
  board(-2.7, base + 3.85, 2.7, base + 3.85, 0.16, F, 0.14);
  const circle = Array.from({ length: 28 }, (_, i) => [X + 0.8 * Math.cos(i * Math.PI / 14), hatch + 0.8 * Math.sin(i * Math.PI / 14), F + 0.03]);
  face(circle, [0, 0, 1], circle.map(() => [0, 0]), HOLE);
  // Its frame: fourteen short boards, cut to meet at the corners.
  for (let i = 0; i < 14; i++) {
    const a = i * Math.PI / 7, b = a + Math.PI / 7 - 0.006, u = rnd(), at = (r, q, z) => [X + r * Math.cos(q), hatch + r * Math.sin(q), z], m = (a + b) / 2, L = 0.42 / 2.6, W = 0.24 / 2.6;
    face([at(1.05, a, F + 0.12), at(1.05, b, F + 0.12), at(0.79, b, F + 0.12), at(0.79, a, F + 0.12)], [0, 0, 1], [[u, 0], [u, L], [u + W, L], [u + W, 0]], TRIM);
    for (const [r, e] of [[1.05, 1], [0.79, -1]]) face([at(r, a, F + 0.12), at(r, b, F + 0.12), at(r, b, F), at(r, a, F)], [e * Math.cos(m), e * Math.sin(m), 0], [[u, 0], [u, L], [u + 0.05, L], [u + 0.05, 0]], TRIM, 0.6);
  }
  if (late) buildCenter(face, HOLE);
  return { solid: new Float32Array(v), index: new Uint32Array(ix), leaf: new Float32Array(leaf), reed: new Float32Array(reed), high };
}

export function openWorld(gl, core, photos, corners, light) {
  const solid = program(gl, SOLID_VS, SOLID_FS), leaf = program(gl, LEAF_VS, LEAF_FS), grass = program(gl, GRASS_VS, LEAF_FS), water = program(gl, WATER_VS, WATER_FS);
  const cards = data => { const b = buffer(gl, data); return { count: data.length / 15, vao: vao(gl, () => { gl.bindBuffer(gl.ARRAY_BUFFER, b); for (let i = 0; i < 5; i++) attr(gl, i, 3, 60, i * 12, 1); }) }; };
  const TILE = light ? 40 : 60, TUFTS = light ? 9000 : 34000, seeds = new Float32Array(TUFTS * 4).map(() => Math.random()), seedBuf = buffer(gl, seeds);
  const grassVao = vao(gl, () => { gl.bindBuffer(gl.ARRAY_BUFFER, seedBuf); attr(gl, 0, 4, 0, 0, 1); }), waterVao = vao(gl, () => { gl.bindBuffer(gl.ARRAY_BUFFER, corners); attr(gl, 0, 2, 0, 0); });

  // ---- Textures ----
  const more = gl.getExtension("EXT_texture_filter_anisotropic");
  const texture = (fill, wrap, mips = true) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); fill();
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, x] of [[gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_MAG_FILTER, mips ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
    if (more && mips) gl.texParameterf(gl.TEXTURE_2D, more.TEXTURE_MAX_ANISOTROPY_EXT, light ? 2 : 8);
    return t;
  };
  const photo = p => texture(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, p), gl.REPEAT);
  const sheet = p => texture(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, p.size, p.size, 0, gl.RGBA, gl.UNSIGNED_BYTE, p.data), gl.CLAMP_TO_EDGE);
  const surfaces = ["meadow", "litter", "bark", "planks", "roof"].map(k => [k, photo(photos[k])]);
  const sprig = sheet(sprigs(photos)), tuft = sheet(tufts(photos));
  const bind = (prog, name, unitNo, t) => { gl.activeTexture(gl.TEXTURE0 + unitNo); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(prog.u(name), unitNo); };

  /** The meadow as it is now, or as it is a year later, with the datacenter. */
  const settle = late => {
    const made = build(core, light, late), solidBuf = buffer(gl, made.solid), solidVao = vao(gl, () => {
      gl.bindBuffer(gl.ARRAY_BUFFER, solidBuf);
      attr(gl, 0, 3, 40, 0); attr(gl, 1, 3, 40, 12); attr(gl, 2, 2, 40, 24); attr(gl, 3, 2, 40, 32);
      buffer(gl, made.index, gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER);
    });
    gl.activeTexture(gl.TEXTURE0);
    return { late, solidVao, count: made.index.length, leaves: cards(made.leaf), reeds: cards(made.reed), heights: texture(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, CELLS + 1, CELLS + 1, 0, gl.RED, gl.FLOAT, made.high), gl.CLAMP_TO_EDGE, false) };
  };
  let land = settle(false), after = null; const first = land;

  // ---- Shadows: nothing here moves, so they are drawn once ----
  const size = light ? 2048 : 4096, shadowMap = gl.createTexture(), shadowAt = new Float32Array(16);
  {
    const r = unit(cross(KEY, [0, 1, 0])), u = cross(r, KEY).map(x => -x), rows = [r, u, KEY.map(x => -x)];
    rows.forEach((row, j) => row.forEach((x, i) => (shadowAt[i * 4 + j] = x / SPREAD))); shadowAt[15] = 1;
    gl.bindTexture(gl.TEXTURE_2D, shadowMap); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
    for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowMap, 0); gl.drawBuffers([gl.NONE]);
    gl.viewport(0, 0, size, size); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT);
    const d1 = program(gl, SOLID_VS, DEPTH_FS), d2 = program(gl, LEAF_DEPTH_VS, LEAF_DEPTH_FS);
    gl.useProgram(d1.p); gl.uniformMatrix4fv(d1.u("vp"), false, shadowAt); gl.bindVertexArray(land.solidVao); gl.drawElements(gl.TRIANGLES, land.count, gl.UNSIGNED_INT, 0);
    gl.useProgram(d2.p); gl.uniformMatrix4fv(d2.u("vp"), false, shadowAt); bind(d2, "leaves", 7, sprig); gl.bindVertexArray(land.leaves.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, land.leaves.count);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f);
  }

  // ---- What one call could reach, drawn from where she called ----
  const WIDE = light ? 768 : 1536, memoryFrame = gl.createFramebuffer(), memories = [];
  /** One map for each loud call the rules keep. */
  const memoryOf = slot => memories[slot] ??= (() => {
    const map = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, map); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, WIDE, WIDE);
    for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
    return { map, view: new Float32Array(16), key: "" };
  })();
  const deep = program(gl, SOLID_VS, DEPTH_FS), deepLeaf = program(gl, LEAF_DEPTH_VS, LEAF_DEPTH_FS);
  function remember({ at, dir, reach }, { map, view: memoryAt }) {
    const r = unit(cross(dir, [0, 1, 0])), u = cross(r, dir), t = 1.75, n = 0.3, f = reach + 5, A = (f + n) / (f - n), B = (-2 * f * n) / (f - n), dot = q => -(q[0] * at[0] + q[1] * at[1] + q[2] * at[2]);
    const R = [...r, dot(r)], U = [...u, dot(u)], K = [...dir, dot(dir)];
    for (let i = 0; i < 4; i++) { memoryAt[i * 4] = R[i] / t; memoryAt[i * 4 + 1] = U[i] / t; memoryAt[i * 4 + 2] = A * K[i] + (i === 3 ? B : 0); memoryAt[i * 4 + 3] = K[i]; }
    const was = gl.getParameter(gl.VIEWPORT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, memoryFrame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0); gl.drawBuffers([gl.NONE]); gl.viewport(0, 0, WIDE, WIDE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(deep.p); gl.uniformMatrix4fv(deep.u("vp"), false, memoryAt); gl.bindVertexArray(land.solidVao); gl.drawElements(gl.TRIANGLES, land.count, gl.UNSIGNED_INT, 0);
    gl.useProgram(deepLeaf.p); gl.uniformMatrix4fv(deepLeaf.u("vp"), false, memoryAt); bind(deepLeaf, "leaves", 7, sprig); gl.bindVertexArray(land.leaves.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, land.leaves.count);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(...was);
  }

  const FLOOD_SLOT = "flood";
  return {
    /** Build next summer's meadow from the trees the rules have now. Do it while the screen is black. */
    grow() { if (after) return; after = land = settle(true); remember(FLOOD_FROM, memoryOf(FLOOD_SLOT)); land = first; },
    draw({ vp, lit, eye, fwd, clock, gust, rain }) {
      land = lit.late && after ? after : first;
      const maps = [0, 1].map(i => {
        const call = lit.maps[i], m = memoryOf(call ? call.slot : i);
        const key = call && call.at.join() + call.born + land.late; if (call && m.key !== key) { m.key = key; remember(call, m); }
        return { call, m };
      });
      const views = new Float32Array([...maps[0].m.view, ...maps[1].m.view]), places = maps.flatMap(({ call }) => call ? [...call.at, call.reach] : [0, 0, 0, 0]), times = maps.flatMap(({ call }) => call ? [call.born, call.life] : [0, 1]);
      const use = prog => { gl.useProgram(prog.p); gl.uniformMatrix4fv(prog.u("vp"), false, vp); lightUniforms(gl, prog, lit); gl.uniform1f(prog.u("clock"), clock); gl.uniform1f(prog.u("gust"), gust); bind(prog, "shadowMap", 6, shadowMap); gl.uniformMatrix4fv(prog.u("shadowAt"), false, shadowAt);
        maps.forEach(({ m }, i) => bind(prog, "memoryMap" + i, 9 + i, m.map)); gl.uniformMatrix4fv(prog.u("memoryAt"), false, views); gl.uniform4fv(prog.u("memoryPos"), places); gl.uniform2fv(prog.u("memoryHow"), times);
        const f = memoryOf(FLOOD_SLOT); bind(prog, "floodMap", 11, f.map); gl.uniformMatrix4fv(prog.u("floodAt"), false, f.view); gl.uniform1f(prog.u("late"), land.late ? 1 : 0); };
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
      use(solid); gl.uniform4fv(solid.u("roost"), lit.roost ?? new Float32Array(16)); gl.uniform3f(solid.u("hatch"), BARN.x, BARN.base + 7.4, BARN.z + BARN.hl); surfaces.forEach(([k, t], i) => bind(solid, k, 1 + i, t));
      gl.bindVertexArray(land.solidVao); gl.drawElements(gl.TRIANGLES, land.count, gl.UNSIGNED_INT, 0);
      if (!land.late) { use(water); gl.uniform1f(water.u("rain"), rain); gl.bindVertexArray(waterVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      use(leaf); bind(leaf, "leaves", 7, sprig); gl.bindVertexArray(land.leaves.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, land.leaves.count);
      bind(leaf, "leaves", 7, tuft); gl.bindVertexArray(land.reeds.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, land.reeds.count);
      // Grass grows only around her, in a patch that moves along.
      const flat = Math.hypot(fwd[0], fwd[2]) || 1;
      use(grass); bind(grass, "leaves", 7, tuft); bind(grass, "heights", 8, land.heights);
      gl.uniform1f(grass.u("tile"), TILE); gl.uniform2f(grass.u("middle"), eye[0] + fwd[0] / flat * TILE * 0.42, eye[2] + fwd[2] / flat * TILE * 0.42);
      gl.bindVertexArray(grassVao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 12, TUFTS);
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.activeTexture(gl.TEXTURE0);
    },
  };
}
