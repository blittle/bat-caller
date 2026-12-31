// A great horned owl and, after sunrise, a red-tailed hawk on the same frame, drawn twice life size. She is drawn four times life size, so a true one would look harmless. x right, y up, z forward, in meters.
import { program, buffer, vao, attr } from "./gl.js";
import { NOISE, HEARD, SHADE, lightUniforms } from "./light.js";

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a; layout(location=1) in vec3 n; layout(location=2) in vec3 how; // part, along, across
uniform mat4 vp; uniform mat3 turn, face; uniform vec3 at; uniform float flap, fold, hawk;
out vec3 p, normal, own; flat out float part; out vec2 st;
const vec3 NECK = vec3(0.0, 0.03, 0.17);
void main() {
  vec3 q = a, m = n; part = how.x; st = how.yz; own = a;
  if (part > 0.5 && part < 1.5) {
    float side = sign(a.x), s = how.y;
    // The inner wing leads the beat and the hand follows it.
    float lift = flap * 0.75 * s + 0.12 * s - 0.22 * s * s * (1.0 - flap);
    vec3 spread = vec3(a.x * (1.0 - 0.10 * abs(flap)), a.y + lift * 0.62, a.z);
    // Diving, the hawk draws its wings in, with the hands swept back.
    spread = mix(spread, vec3(a.x * (1.0 - 0.38 * s), a.y + 0.10 * s, a.z - 0.30 * s * s), hawk);
    vec3 shut = vec3(side * (0.105 + 0.02 * sin(s * 3.1) - how.z * 0.035 * s), 0.055 - how.z * 0.13 * (1.0 - s * 0.5), 0.10 - s * 0.44 - how.z * 0.05);
    q = mix(spread, shut, fold); m = normalize(mix(vec3(-side * flap * 0.5, 1.0, 0.1), vec3(side, 0.3, 0.0), fold));
  }
  if (hawk > 0.5 && part > 1.5) {
    // A hawk's head is narrower than an owl's, with an eye on each side and a heavy hooked beak.
    if (part < 2.5) { vec3 c = vec3(0.0, 0.045, 0.215); q = length(n) > 1.01 ? c : c + (a - c) * vec3(0.70, 0.74, 0.98); } // the ear tufts are tucked away
    else if (part < 3.5) { float side = sign(a.x); vec3 d = a - vec3(side * 0.036, 0.052, 0.278); q = vec3(side * (0.0475 + d.z * 0.7), 0.060 + d.y * 0.62, 0.252 - side * d.x * 0.62); m = vec3(side * n.z, n.y, -side * n.x); }
    else { vec3 d = (a - vec3(0.0, 0.022, 0.292)) * vec3(1.7, 1.5, 2.2); q = vec3(d.x, 0.030 + d.y - max(0.0, d.z) * 0.9, 0.294 + d.z); }
  }
  bool head = part > 1.5 && part < 2.5;
  p = at + (head ? turn * NECK + face * (q - NECK) : turn * q) * 2.0;
  normal = head ? face * m : turn * m;
  gl_Position = vp * vec4(p, 1.0);
}`;
const FS = `#version 300 es
precision highp float;
in vec3 p, normal, own; flat in float part; in vec2 st; out vec4 o; uniform float hawk;
${NOISE}${HEARD}${SHADE}
void main() {
  vec3 n = normalize(normal), v = normalize(eye - p); if (dot(n, v) < 0.0) n = -n;
  vec3 c; vec3 dark = vec3(0.045, 0.032, 0.022), mid = vec3(0.20, 0.135, 0.075), pale = vec3(0.33, 0.255, 0.17);
  if (part < 0.5) {
    // Fine bars across a pale chest, mottled brown on the back.
    float a = atan(own.x, own.y) * 6.0, row = own.z * 62.0, scale = noise(vec2(a * 2.0, row * 0.6));
    float bar = smoothstep(0.1, 0.6, sin(row * 3.4 + noise(vec2(a * 2.0, row * 1.5)) * 4.0));
    vec3 chest = mix(pale, dark * 1.6, bar * (0.35 + 0.5 * scale)), back = mix(dark, mid, scale) + pale * 0.35 * smoothstep(0.72, 0.9, noise(vec2(a * 5.0, row * 1.4)));
    c = mix(chest, back, smoothstep(-0.03, 0.04, own.y)); c = mix(c, vec3(0.55, 0.51, 0.45), 0.8 * smoothstep(0.05, 0.02, length((own - vec3(0.0, -0.07, 0.17)) * vec3(0.8, 1.0, 1.6))));
  } else if (part < 1.5) {
    // Flight feathers: barred vanes that part into fingers toward the tip.
    float s = st.x, t = st.y, feather = s * 17.0, f = fract(feather);
    if (s > 0.62 && t > 0.0 && abs(f - 0.5) > 0.5 - 0.30 * smoothstep(0.62, 1.0, s) * smoothstep(0.1, 0.5, t)) discard;
    if (t > 0.93 + 0.07 * sin(f * 3.14159) - 0.04) discard;
    float bars = smoothstep(-0.1, 0.4, sin(t * 26.0 + s * 9.0 + noise(vec2(feather * 2.0, t * 9.0)) * 1.6));
    c = mix(mix(mid, pale, 0.35), dark, bars * smoothstep(0.25, 0.45, t)); c = mix(mix(dark, mid, noise(st * vec2(60.0, 40.0))), c, smoothstep(0.2, 0.42, t));
    c *= 0.65 + 0.35 * smoothstep(0.0, 0.16, min(f, 1.0 - f)); c *= 0.8 + 0.4 * noise(vec2(feather * 9.0, t * 70.0));
  } else if (part < 2.5) {
    vec2 q = vec2(abs(own.x), own.y - 0.045); float front = smoothstep(0.24, 0.275, own.z);
    float disc = length((q - vec2(0.038, 0.0)) * vec2(1.0, 0.85));
    c = mix(dark, mid, noise(own.xy * 90.0 + own.z * 40.0));
    vec3 facec = mix(vec3(0.36, 0.20, 0.09), pale, smoothstep(0.045, 0.01, abs(q.x - q.y * 0.4)) * 0.6) * (0.8 + 0.3 * noise(q * vec2(260.0, 120.0)));
    facec = mix(facec, dark * 0.6, smoothstep(0.050, 0.060, disc)); c = mix(c, facec, front);
  } else if (part < 3.5) {
    // Eyes: st is the place on the ball.
    float r = length(st); c = mix(vec3(0.62, 0.33, 0.02), vec3(0.004), smoothstep(0.52, 0.46, r)); c = mix(c, vec3(0.004), smoothstep(0.86, 0.95, r));
  } else if (part < 4.5) c = vec3(0.035); else c = mix(dark, mid, noise(own.xy * 80.0) * 0.7);
  if (hawk > 0.5) {
    vec3 rust = vec3(0.42, 0.15, 0.055), cream = vec3(0.36, 0.29, 0.20), brown = vec3(0.12, 0.072, 0.040);
    if (part < 0.5) {
      // Pale below with a band of dark streaks across the belly.
      float streak = smoothstep(0.45, 0.75, noise(vec2(atan(own.x, own.y) * 9.0, own.z * 22.0))) * smoothstep(0.10, 0.03, abs(own.z + 0.02));
      c = mix(mix(cream, brown, streak), brown * (0.7 + 0.6 * noise(own.xz * 70.0)), smoothstep(-0.02, 0.03, own.y));
    } else if (part < 1.5 && own.z < -0.17 && abs(own.x) < 0.17) {
      c = mix(rust, rust * 0.3, smoothstep(0.03, 0.0, abs(st.y - 0.84))) * (0.8 + 0.3 * noise(own.xz * vec2(160.0, 30.0)));
    } else if (part < 1.5) {
      float bar = smoothstep(-0.2, 0.5, sin(st.y * 34.0));
      vec3 under = mix(cream, brown, bar * 0.65 * smoothstep(0.3, 0.6, st.y)); under = mix(under, brown * 0.6, max(smoothstep(0.86, 0.95, st.y), smoothstep(0.80, 0.98, st.x)));
      under = mix(under, brown * 0.7, smoothstep(0.16, 0.08, st.y) * smoothstep(0.65, 0.35, st.x));
      c = v.y < 0.0 ? under : brown * (0.7 + 0.7 * noise(st * vec2(70.0, 40.0)));
    } else if (part < 2.5) {
      c = mix(brown * 1.3, cream, smoothstep(0.02, -0.02, own.y)) * (0.8 + 0.4 * noise(own.xy * 90.0));
    } else if (part < 3.5) { float r = length(st); c = mix(vec3(0.30, 0.15, 0.03), vec3(0.004), smoothstep(0.56, 0.48, r));
    } else c = mix(vec3(0.40, 0.29, 0.03), vec3(0.03, 0.03, 0.035), smoothstep(0.292, 0.298, own.z));
  }
  vec3 lit = c * light(n, 0.85, 0.9); float e = echoAt(p);
  // Her quiet calls pick out the owl too. Its echoes are red, as a warning.
  e = min(1.0, e * 3.0); float bits = step(hash(floor(own.xy * 150.0) + floor(own.z * 150.0) * 7.0), 0.25 + 0.75 * e) * e;
  vec3 ghost = vec3(1.0, 0.36, 0.24) * bits * (0.30 + 0.70 * max(0.0, dot(n, v))) * (0.35 + 1.5 * sqrt(c.g));
  if (part > 2.5 && part < 3.5) ghost = vec3(1.0, 0.72, 0.2) * e * smoothstep(0.46, 0.55, length(st));
  o = vec4(finish(lit, ghost * (1.0 - hawk), p), 1.0);
}`;

export function openOwl(gl) {
  const prog = program(gl, VS, FS), v = [], ix = [];
  const grid = (f, nu, nv) => { const k = v.length / 9; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) v.push(...f(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = k + j * (nu + 1) + i; ix.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); } };
  const ball = (part, at, r) => grid((u, w) => {
    const a = u * Math.PI * 2, b = (w - 0.5) * Math.PI, n = [Math.cos(b) * Math.sin(a), Math.cos(b) * Math.cos(a), Math.sin(b)];
    return [...n.map((x, i) => at[i] + x * r[i]), ...n, part, n[0], n[1]];
  }, 20, 14);
  // Body: from the tail coverts to the neck.
  const shape = [[-0.24, 0.03], [-0.19, 0.062], [-0.12, 0.092], [-0.03, 0.112], [0.06, 0.112], [0.13, 0.096], [0.18, 0.075], [0.21, 0.04]];
  grid((u, w) => {
    const k = Math.min(shape.length - 1.001, w * (shape.length - 1)), i = Math.floor(k), t = k - i, g = t * t * (3 - 2 * t), a = u * Math.PI * 2, r = shape[i][1] + (shape[i + 1][1] - shape[i][1]) * g;
    return [r * Math.sin(a), r * 0.95 * Math.cos(a), shape[i][0] + (shape[i + 1][0] - shape[i][0]) * t, Math.sin(a), Math.cos(a), (w - 0.45) * 0.9, 0, u, w];
  }, 28, 24);
  for (const m of [-1, 1]) grid((s, t) => {
    const chord = 0.27 * (1 - 0.35 * s * s) * (s > 0.85 ? 1 - (s - 0.85) * 2.4 : 1), x = 0.05 + s * 0.60, lead = 0.13 + 0.05 * Math.sin(s * 2.6) - 0.13 * s * s;
    return [m * x, 0.045 + 0.025 * Math.sin(Math.PI * Math.min(1, t * 1.4)) * (1 - s), lead - t * chord, 0, 1, 0, 1, s, t];
  }, 34, 10);
  // Tail, a short fan.
  grid((u, w) => { const a = (u - 0.5) * 0.75; return [Math.sin(a) * (0.05 + w * 0.20), 0.004 - w * 0.012 + 0.01 * Math.cos(a), -0.17 - Math.cos(a) * w * 0.20, 0, 1, 0, 1, u * 0.55, 0.3 + w * 0.6]; }, 14, 8);
  ball(2, [0, 0.045, 0.215], [0.088, 0.078, 0.076]);
  for (const m of [-1, 1]) {
    ball(3, [m * 0.036, 0.052, 0.278], [0.018, 0.018, 0.012]);
    grid((u, w) => { const a = (u - 0.5) * 2 * (1 - w); return [m * (0.048 + w * 0.03) + a * 0.018, 0.095 + w * 0.065, 0.235 - w * 0.02 - a * a * 0.008, 0, 0.2, 1, 2, u, w]; }, 6, 6); // ear tufts
  }
  ball(4, [0, 0.022, 0.292], [0.009, 0.017, 0.012]);
  const buf = buffer(gl, new Float32Array(v)), mesh = vao(gl, () => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (let i = 0; i < 3; i++) attr(gl, i, 3, 36, i * 12);
    buffer(gl, new Uint16Array(ix), gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER);
  });
  const unit = q => { const l = Math.hypot(...q) || 1; return q.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const frame = dir => { const f = unit(dir), r = unit(cross(f, [0, 1, 0.0001])); return new Float32Array([...r, ...cross(r, f), ...f]); };
  return {
    /** at: where. dir: where it flies, or where it looks when perched. beat: wing angle from -1 to 1. */
    draw({ at, dir, perched, beat, hawk }, lit, vp) {
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
      const flat = unit([dir[0], 0, dir[2]]), stand = unit([flat[0] * 0.35, 1, flat[2] * 0.35]);
      // Perched, the body stands up and the head still looks at her.
      const body = perched ? (() => { const r = unit(cross(flat, [0, 1, 0])), up = cross(r, stand); return new Float32Array([...r, ...up, ...stand]); })() : frame(dir);
      gl.useProgram(prog.p);
      gl.uniformMatrix4fv(prog.u("vp"), false, vp); gl.uniformMatrix3fv(prog.u("turn"), false, body); gl.uniformMatrix3fv(prog.u("face"), false, frame(dir));
      gl.uniform3f(prog.u("at"), at[0], at[1] + (perched ? 0.42 : 0), at[2]); gl.uniform1f(prog.u("flap"), beat); gl.uniform1f(prog.u("fold"), perched ? 1 : 0); gl.uniform1f(prog.u("hawk"), hawk ? 1 : 0);
      lightUniforms(gl, prog, lit); gl.bindVertexArray(mesh); gl.drawElements(gl.TRIANGLES, ix.length, gl.UNSIGNED_SHORT, 0);
    },
  };
}
