// The little brown bat. Her own space is x right, y up, z forward, in game meters, drawn about four
// times life size so she can be read on screen. Proportions follow Myotis lucifugus.
import { program, buffer, vao, attr } from "./gl.js";
import { MOON } from "./light.js";

const NOISE = `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }`;
// Starlight from above, a cool skylight, and the sunrise when it comes.
const LIGHT = `
uniform vec3 eye, ahead, HIGH; uniform float dawn, bolt, moon, fade;
const vec3 SUN = vec3(0.77, 0.26, -0.58);
vec3 lit(vec3 n) {
  // By the barn the moon is low and to one side, so one side of her is dark.
  if (moon > 0.0) return moon * (vec3(0.075, 0.090, 0.125) * (0.7 + 0.3 * n.y) + vec3(1.75, 1.80, 1.90) * smoothstep(-0.15, 1.0, dot(n, HIGH))) + bolt * vec3(0.5, 0.55, 0.65);
  return vec3(0.23, 0.26, 0.33) * (0.55 + 0.45 * n.y) + vec3(1.02, 1.0, 0.98) * max(0.0, dot(n, HIGH) * 0.8 + 0.2)
    + bolt * vec3(1.0, 1.15, 1.45) * (0.35 + 1.3 * max(0.0, n.y)) + dawn * vec3(1.1, 0.62, 0.42) * max(0.0, dot(n, SUN) * 0.7 + 0.3);
}
// Moonlight is too dim for the eye to see much color.
vec3 dusk(vec3 c) { return moon > 0.0 ? mix(dot(c, vec3(0.3, 0.55, 0.15)) * vec3(0.92, 0.98, 1.10), c, 0.42) : c; }`;
const SKIN_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a; layout(location=1) in vec3 n; layout(location=2) in vec2 uv; layout(location=3) in float kind;
uniform mat4 vp; uniform mat3 turn; uniform vec3 at;
out vec3 world, normal; out vec2 st; flat out float what;
void main() { world = at + turn * a; normal = turn * n; st = uv; what = kind; gl_Position = vp * vec4(world, 1.0); }`;
const SKIN_FS = `#version 300 es
precision highp float;
in vec3 world, normal; in vec2 st; flat in float what; out vec4 o;
${NOISE}${LIGHT}
void main() {
  vec3 v = normalize(eye - world), n = normalize(normal);
  if (dot(n, v) < 0.0) n = -n;
  vec3 c; float shine = 0.10, tight = 14.0;
  if (what < 0.5) {
    // Wing skin: thin, dark and finely wrinkled, with elastic bands and branching vessels.
    float wrinkle = noise(vec2(st.x * 46.0, st.y * 9.0)) * 0.6 + noise(vec2(st.x * 90.0 + 7.0, st.y * 22.0)) * 0.4;
    float warp = noise(st * vec2(5.0, 6.0) + 3.0);
    float vessel = smoothstep(0.045, 0.0, abs(noise(vec2(st.x * 7.0 + warp * 2.0, st.y * 4.0 + 11.0)) - 0.5)) * 0.6;
    float bands = smoothstep(0.72, 1.0, sin((st.y + warp * 0.12) * 44.0)) * 0.35;
    vec3 side = normalize(cross(n, ahead) + 0.001);
    n = normalize(n + side * (wrinkle - 0.5) * 0.55 + ahead * (bands - 0.1) * 0.25);
    c = mix(vec3(0.105, 0.072, 0.058), vec3(0.165, 0.112, 0.086), wrinkle);
    c = mix(c, vec3(0.20, 0.085, 0.065), vessel);
    c = mix(c, vec3(0.20, 0.145, 0.115), bands * 0.5);
    // Light leaking through where the skin is thinnest, away from the bones.
    float thin = 4.0 * st.x * (1.0 - st.x) * smoothstep(0.05, 0.5, st.y);
    c = c * lit(n) + thin * vec3(0.070, 0.026, 0.016) * (0.55 + 1.6 * dawn) * (1.0 - 0.6 * vessel);
    c += vec3(0.05, 0.042, 0.038) * smoothstep(0.955, 0.995, st.y); // the free edge catches light
  } else if (what < 1.5) {
    c = mix(vec3(0.25, 0.165, 0.125), vec3(0.17, 0.115, 0.09), noise(st * vec2(8.0, 30.0))) * lit(n); shine = 0.16;
  } else {
    float ridge = smoothstep(0.6, 1.0, sin(st.y * 34.0)) * 0.25;
    c = mix(vec3(0.17, 0.115, 0.095), vec3(0.10, 0.068, 0.058), st.y) * (1.0 + ridge) * lit(n) + vec3(0.05, 0.018, 0.012);
  }
  float edge = pow(1.0 - max(0.0, dot(n, v)), 3.0);
  c += shine * pow(max(0.0, dot(n, normalize(v + HIGH))), tight) * vec3(0.8, 0.9, 1.0) + edge * vec3(0.035, 0.042, 0.06);
  o = vec4(pow(dusk(c) * 0.92, vec3(0.86)), fade);
}`;
// Fur: the body drawn many times, each layer a little farther out, keeping only the hairs that reach it.
const LAYERS = 22;
const FUR_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a; layout(location=1) in vec3 n; layout(location=2) in vec2 uv; layout(location=3) in float thick;
uniform mat4 vp; uniform mat3 turn; uniform vec3 at; uniform float now;
out vec3 world, normal; out vec2 st; out float layer, bald;
void main() {
  layer = float(gl_InstanceID) / ${LAYERS - 1}.0; bald = thick;
  // Hair lies back along the body and lifts a little in the wind.
  vec3 p = a + (n * layer + vec3(0.0, -0.15, -1.15) * layer * layer * 1.5 * (1.0 + 0.12 * sin(now * 11.0 + a.z * 40.0))) * 0.0165 * thick;
  world = at + turn * p; normal = turn * n; st = uv; gl_Position = vp * vec4(world, 1.0);
}`;
const FUR_FS = `#version 300 es
precision highp float;
in vec3 world, normal; in vec2 st; in float layer, bald; out vec4 o;
${NOISE}${LIGHT}
void main() {
  // Hairs are long and thin, and clump at the tips. Bend the strands so they never line up in rows.
  float around = st.x + (noise(st * vec2(14.0, 22.0)) - 0.5) * 0.045;
  float clump = noise(vec2(around * 38.0, st.y * 17.0)); if (moon > 0.0) clump = mix(clump, noise(vec2(around * 95.0, st.y * 26.0)), 0.6);
  float hair = noise(vec2(around * 210.0, st.y * 34.0 + 5.0)) * 0.6 + noise(vec2(around * 430.0 + 9.0, st.y * 60.0)) * 0.4;
  float tall = clamp(0.12 + 1.15 * hair * (0.7 + 0.5 * clump), 0.0, 1.0);
  float a = layer < 0.02 ? 1.0 : smoothstep(0.0, 0.22, tall - layer * 0.9);
  if (a < 0.05) discard;
  vec3 v = normalize(eye - world), n = normalize(normal), t = normalize(-ahead + n * 0.35);
  // Dark at the root, glossy bronze at the tip.
  vec3 c = mix(vec3(0.058, 0.038, 0.029), vec3(0.315, 0.200, 0.122), pow(layer, 0.8)) * (0.70 + 0.55 * clump) * (0.70 + 0.65 * hair);
  c = mix(vec3(0.11, 0.075, 0.062), c, smoothstep(0.1, 0.5, bald));
  c *= lit(n) * mix(0.42, 1.12, layer);
  float along = dot(t, normalize(v + HIGH));
  c += pow(sqrt(max(0.0, 1.0 - along * along)), 26.0) * layer * vec3(0.15, 0.125, 0.10) * max(0.0, n.y * 0.6 + 0.4);
  c += pow(1.0 - max(0.0, dot(n, v)), 2.5) * layer * vec3(0.05, 0.055, 0.07);
  o = vec4(pow(dusk(c) * 0.92, vec3(0.86)), a * fade);
}`;

const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const bend = (a, b, c, t) => lerp(lerp(a, b, t), lerp(b, c, t), t);
const clamp01 = v => Math.min(1, Math.max(0, v));

// Right wing at rest.
const REST = {
  shoulder: [0.040, 0.012, 0.062], elbow: [0.130, 0.004, 0.000], wrist: [0.205, 0.016, 0.092], thumb: [0.222, 0.022, 0.120],
  bend3: [0.345, 0.012, 0.074], tip3: [0.480, 0.000, -0.030], bend4: [0.300, 0.010, -0.018], tip4: [0.372, 0.000, -0.128],
  bend5: [0.232, 0.008, -0.050], tip5: [0.236, 0.000, -0.158], knee: [0.052, -0.008, -0.140], ankle: [0.078, -0.012, -0.192],
};
// Right wing folded, as she hangs from a wall: the forearm along her side, the fingers laid back under it.
const FOLDED = {
  shoulder: [0.036, 0.012, 0.066], elbow: [0.064, 0.002, -0.052], wrist: [0.054, 0.002, 0.082], thumb: [0.058, 0.000, 0.108],
  bend3: [0.069, -0.008, -0.004], tip3: [0.056, -0.014, -0.090], bend4: [0.065, -0.013, 0.000], tip4: [0.050, -0.017, -0.082],
  bend5: [0.059, -0.016, 0.004], tip5: [0.043, -0.019, -0.074], knee: [0.046, -0.010, -0.150], ankle: [0.034, -0.020, -0.200],
};
const S = 14, T = 12, SIDES = 6;

/** Move the joints for this moment of the wingbeat. Down with the wing spread, up with it part folded. */
function pose(phase, power, open = 1) {
  power *= open;
  const lift = 0.10 * open + 0.72 * power * Math.cos(phase), whip = 0.50 * power * Math.cos(phase - 1.15);
  const fold = 0.62 * power * Math.max(0, -Math.sin(phase)) ** 1.3, J = {};
  const turn = (p, o, angle, i, j) => { const c = Math.cos(angle), s = Math.sin(angle), x = p[i] - o[i], y = p[j] - o[j], q = [...p]; q[i] = o[i] + x * c - y * s; q[j] = o[j] + x * s + y * c; return q; };
  const hand = ["thumb", "bend3", "tip3", "bend4", "tip4", "bend5", "tip5"];
  for (const k in REST) J[k] = lerp(FOLDED[k], REST[k], open);
  const wristAt = J.wrist, shoulderAt = J.shoulder;
  for (const k of hand) {
    J[k] = turn(J[k], wristAt, -fold * (k.endsWith("5") ? 0.35 : k.endsWith("4") ? 0.7 : 1), 0, 2);
    J[k] = turn(J[k], wristAt, whip * (k === "thumb" ? 0.4 : 1), 0, 1);
  }
  for (const k of ["elbow", "wrist", ...hand]) { J[k] = turn(J[k], shoulderAt, fold * 0.18, 0, 2); J[k] = turn(J[k], shoulderAt, lift, 0, 1); }
  J.billow = 0.030 * power * Math.sin(phase) + 0.012 * open;
  return J;
}

export function openBat(gl) {
  const skin = program(gl, SKIN_VS, SKIN_FS), fur = program(gl, FUR_VS, FUR_FS);

  // ---- Wings: rebuilt every frame from the joints ----
  const verts = [], index = [];
  let at = 0, building = true;
  const put = (p, n, u, v, kind) => { verts[at++] = p[0]; verts[at++] = p[1]; verts[at++] = p[2]; verts[at++] = n[0]; verts[at++] = n[1]; verts[at++] = n[2]; verts[at++] = u; verts[at++] = v; verts[at++] = kind; };
  function sheet(f, kind, nu = S, nv = T) {
    const grid = [], base = at / 9;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) grid.push(f(i / nu, j / nv));
    const g = (i, j) => grid[Math.min(nv, Math.max(0, j)) * (nu + 1) + Math.min(nu, Math.max(0, i))];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = g(i - 1, j), b = g(i + 1, j), c = g(i, j - 1), d = g(i, j + 1);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1;
      put(g(i, j), n.map(x => x / l), i / nu, j / nv, kind);
    }
    if (building) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = base + j * (nu + 1) + i; index.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); }
  }
  /** A bone along a curve, thinning toward the tip. */
  function bone(curve, r0, r1, m, steps = 8) {
    const base = at / 9;
    for (let j = 0; j <= steps; j++) {
      const t = j / steps, p = curve(t), a = curve(Math.max(0, t - 0.05)), b = curve(Math.min(1, t + 0.05));
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, k = d.map(x => x / l);
      let s = [k[2], 0, -k[0]]; const sl = Math.hypot(...s) || 1; s = s.map(x => x / sl);
      const u = [k[1] * s[2] - k[2] * s[1], k[2] * s[0] - k[0] * s[2], k[0] * s[1] - k[1] * s[0]];
      // Joints are a little thicker than the shafts between them.
      const r = r0 + (r1 - r0) * t;
      for (let i = 0; i <= SIDES; i++) { const q = (i / SIDES) * Math.PI * 2, n = s.map((x, h) => x * Math.cos(q) + u[h] * Math.sin(q)); put([(p[0] + n[0] * r) * m, p[1] + n[1] * r, p[2] + n[2] * r], [n[0] * m, n[1], n[2]], i / SIDES, t, 1); }
    }
    if (building) for (let j = 0; j < steps; j++) for (let i = 0; i < SIDES; i++) { const k = base + j * (SIDES + 1) + i; index.push(k, k + 1, k + SIDES + 1, k + 1, k + SIDES + 2, k + SIDES + 1); }
  }
  function wing(J, m) {
    const flip = f => (s, t) => { const p = f(s, t); return [p[0] * m, p[1], p[2]]; };
    const d3 = t => bend(J.wrist, lerp(J.bend3, lerp(J.wrist, J.tip3, 0.5), -0.75), J.tip3, t), d4 = t => bend(J.wrist, lerp(J.bend4, lerp(J.wrist, J.tip4, 0.5), -0.6), J.tip4, t), d5 = t => bend(J.wrist, lerp(J.bend5, lerp(J.wrist, J.tip5, 0.5), -0.6), J.tip5, t);
    const upper = t => lerp(J.shoulder, J.elbow, t), fore = t => lerp(J.elbow, J.wrist, t);
    // Skin stretched between two bones, scalloped at the free edge and filled by the air.
    const span = (A, B, dip, puff) => flip((s, t) => { const k = 4 * s * (1 - s), q = t * (1 - dip * k), p = lerp(A(q), B(q), s); p[1] += J.billow * puff * k * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.1)); return p; });
    sheet(span(d3, d4, 0.17, 0.8), 0); sheet(span(d4, d5, 0.15, 0.9), 0);
    const side = t => bend(J.shoulder, J.knee, J.ankle, t), front = s => (s < 0.55 ? lerp(J.wrist, J.elbow, s / 0.55) : lerp(J.elbow, J.shoulder, (s - 0.55) / 0.45));
    sheet(flip((s, t) => {
      const k = 4 * s * (1 - s), q = t * (1 - 0.13 * k), p = lerp(d5(q), side(q), s), f = front(s), e = lerp(J.wrist, J.shoulder, s), w = (1 - q) ** 1.4;
      for (let i = 0; i < 3; i++) p[i] += (f[i] - e[i]) * w;
      p[1] += J.billow * 1.3 * k * Math.sin(Math.PI * q);
      return p;
    }), 0);
    sheet(flip((s, t) => { const f = front(1 - s), p = lerp(f, lerp(J.shoulder, J.wrist, s), t * (1 - 0.25 * 4 * s * (1 - s))); p[1] -= 0.006 * Math.sin(Math.PI * s) * t; return p; }), 0, S, 4);
    bone(upper, 0.0125, 0.0080, m); bone(fore, 0.0080, 0.0062, m); bone(d3, 0.0050, 0.0014, m, 12); bone(d4, 0.0042, 0.0012, m, 10); bone(d5, 0.0042, 0.0012, m, 10);
    bone(t => lerp(J.wrist, J.thumb, t), 0.0045, 0.0010, m, 4);
    // Leg, foot, and the skin between the legs, with the tail along its middle.
    const hip = [0.022, -0.012, -0.120], tail = t => bend([0, -0.004, -0.130], [0, 0.004, -0.200], [0, -0.022, -0.262], t), leg = t => bend(hip, J.knee, J.ankle, t);
    bone(leg, 0.0080, 0.0040, m, 5); bone(t => lerp(J.ankle, [J.ankle[0] + 0.004, J.ankle[1] - 0.004, J.ankle[2] - 0.026], t), 0.0045, 0.0018, m, 3);
    sheet(flip((s, t) => { const q = t * (1 - 0.10 * 4 * s * (1 - s)), p = lerp(leg(q), tail(q), s); p[1] += 0.006 * Math.sin(Math.PI * s) * t; return p; }), 0, 8, 8);
    if (m > 0) bone(tail, 0.0045, 0.0014, 1, 8);
    // Ears: slim cupped leaves, open forward.
    sheet(flip((s, t) => {
      const w = 0.0165 * Math.sin(Math.PI * (0.16 + 0.84 * t) ** 0.8) ** 0.8, a = (s - 0.5) * 2;
      return [0.021 + t * 0.017 + a * w, 0.038 + t * 0.052, 0.131 - 0.010 * t + a * a * 0.012 - t * t * 0.004];
    }), 2, 8, 8);
  }
  const build = (phase, power, open) => { at = 0; const J = pose(phase, power, open); wing(J, 1); wing(J, -1); };
  build(0, 1); building = false;
  const data = new Float32Array(verts.length), skinBuf = buffer(gl, data, gl.DYNAMIC_DRAW), skinCount = index.length;
  const skinVao = vao(gl, () => {
    gl.bindBuffer(gl.ARRAY_BUFFER, skinBuf);
    attr(gl, 0, 3, 36, 0); attr(gl, 1, 3, 36, 12); attr(gl, 2, 2, 36, 24); attr(gl, 3, 1, 36, 32);
    buffer(gl, new Uint16Array(index), gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER);
  });

  // ---- Body: length, half width, middle height, and how thick the fur is ----
  const OUTLINE = [[-0.150, 0.004, -0.006, 0.4], [-0.142, 0.020, -0.006, 0.7], [-0.118, 0.034, -0.004, 1], [-0.080, 0.043, 0, 1], [-0.030, 0.049, 0.002, 1], [0.020, 0.051, 0.004, 1], [0.060, 0.047, 0.006, 1], [0.092, 0.039, 0.011, 1], [0.112, 0.037, 0.015, 0.95], [0.134, 0.036, 0.018, 0.8], [0.154, 0.030, 0.017, 0.6], [0.172, 0.020, 0.012, 0.25], [0.186, 0.013, 0.008, 0.06], [0.196, 0.008, 0.006, 0.02], [0.199, 0.001, 0.006, 0]];
  const outline = z => {
    let i = 1; while (i < OUTLINE.length - 1 && OUTLINE[i][0] < z) i++;
    const [a, b] = [OUTLINE[i - 1], OUTLINE[i]], [p, q] = [OUTLINE[Math.max(0, i - 2)], OUTLINE[Math.min(OUTLINE.length - 1, i + 1)]], t = clamp01((z - a[0]) / (b[0] - a[0]));
    return [1, 2, 3].map(k => { const v = 0.5 * (2 * a[k] + (b[k] - p[k]) * t + (2 * p[k] - 5 * a[k] + 4 * b[k] - q[k]) * t * t + (3 * a[k] - p[k] - 3 * b[k] + q[k]) * t ** 3); return Math.max(0, k === 2 ? v : Math.max(0.0005, v)); });
  };
  const RING = 40, LONG = 54, body = [], bodyIndex = [];
  for (let j = 0; j <= LONG; j++) for (let i = 0; i <= RING; i++) {
    const z = -0.150 + 0.349 * (j / LONG), a = (i / RING) * Math.PI * 2, [r, y, f] = outline(z), [r2, y2] = outline(z + 0.003), [r1, y1] = outline(z - 0.003), tall = 0.86;
    const n = [Math.sin(a) * tall, -Math.cos(a), -((r2 - r1) / 0.006) - ((y2 - y1) / 0.006) * -Math.cos(a)], l = Math.hypot(...n);
    body.push(r * Math.sin(a), y - r * tall * Math.cos(a), z, n[0] / l, n[1] / l, n[2] / l, i / RING, j / LONG, f);
    if (j < LONG && i < RING) { const k = j * (RING + 1) + i; bodyIndex.push(k, k + 1, k + RING + 1, k + 1, k + RING + 2, k + RING + 1); }
  }
  const bodyBuf = buffer(gl, new Float32Array(body)), bodyVao = vao(gl, () => {
    gl.bindBuffer(gl.ARRAY_BUFFER, bodyBuf);
    attr(gl, 0, 3, 36, 0); attr(gl, 1, 3, 36, 12); attr(gl, 2, 2, 36, 24); attr(gl, 3, 1, 36, 32);
    buffer(gl, new Uint16Array(bodyIndex), gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER);
  });

  const turn = new Float32Array(9);
  return {
    draw({ at: where, right, up, dir, phase, power, size = 1, shine = 0, open = 1, fade = 1 }, { vp, eye, dawn, bolt, moon = 0, now }) {
      build(phase, power, open); data.set(verts);
      gl.bindBuffer(gl.ARRAY_BUFFER, skinBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
      // The body rides up as the wings push down.
      const bob = -0.022 * size * power * Math.cos(phase), spot = where.map((v, i) => v + up[i] * bob);
      turn.set([...right, ...up, ...dir].map(x => x * size));
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      for (const [prog, mesh, count, layers] of [[skin, skinVao, skinCount, 0], [fur, bodyVao, bodyIndex.length, LAYERS]]) {
        gl.useProgram(prog.p);
        gl.uniformMatrix4fv(prog.u("vp"), false, vp); gl.uniformMatrix3fv(prog.u("turn"), false, turn); gl.uniform3fv(prog.u("at"), spot);
        gl.uniform3fv(prog.u("eye"), eye); gl.uniform3fv(prog.u("ahead"), dir); gl.uniform1f(prog.u("dawn"), dawn); gl.uniform1f(prog.u("moon"), moon); gl.uniform1f(prog.u("fade"), fade); gl.uniform3fv(prog.u("HIGH"), moon ? MOON : [-0.35, 0.86, -0.37]); gl.uniform1f(prog.u("bolt"), bolt + shine);
        gl.bindVertexArray(mesh);
        if (layers) { gl.uniform1f(prog.u("now"), now); gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0, layers); }
        else gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      }
    },
  };
}
