// What is in the air: insects as the last echo found them, falling rain, and the breath she draws.
import { program, buffer, vao, attr } from "./gl.js";
import { HEARD, SHADE, lightUniforms } from "./light.js";

const SPRITE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 corner; layout(location=1) in vec4 spot; layout(location=2) in vec4 how; // size, brightness, kind, flap
uniform mat4 vp; uniform vec3 right, up; out vec2 st; flat out vec3 k;
void main() {
  st = corner * 2.0 - 1.0; k = how.yzw;
  float tilt = spot.w, c = cos(tilt), s = sin(tilt); vec2 q = vec2(st.x * c - st.y * s, st.x * s + st.y * c) * how.x;
  gl_Position = vp * vec4(spot.xyz + right * q.x + up * q.y, 1.0);
}`;
const SPRITE_FS = `#version 300 es
precision highp float;
in vec2 st; flat in vec3 k; out vec4 o; // k: brightness, kind, flap
float h(float x) { return fract(sin(x * 91.7) * 4375.5); }
void main() {
  // The body fills the middle half. The rest is glow, so a tiny insect can be found in the dark.
  vec2 q = st * 2.0; float glow = exp(-dot(st, st) * 5.5) * (1.0 - smoothstep(0.7, 1.0, length(st))); vec3 c; float a;
  if (k.y < 0.5) {
    // Midge: a small dark body with blurred clear wings and long legs.
    float body = smoothstep(0.17, 0.08, length(q * vec2(1.0, 0.36))), wing = smoothstep(0.55, 0.15, length((vec2(abs(q.x), q.y) - vec2(0.42, 0.22)) * vec2(1.0, 2.3)));
    float legs = smoothstep(0.05, 0.0, abs(abs(q.x) - 0.12 - 0.35 * abs(q.y + 0.35))) * step(q.y, -0.1) * step(-0.85, q.y) * 0.5;
    c = vec3(0.70, 0.86, 0.82) * wing * 0.75 + vec3(1.0, 0.98, 0.86) * body + vec3(0.6) * legs; a = max(max(body, wing * 0.65), legs);
    c += vec3(0.42, 0.66, 0.62) * glow * 0.55;
  } else {
    // Moth: scalloped forewings and rounder hindwings, squeezed as they beat, over a furry body.
    vec2 w = vec2(abs(q.x) / max(0.28, k.z), q.y); float r = length(w - vec2(0.0, 0.05)), t = atan(w.y - 0.05, w.x);
    float fore = 0.98 - 0.42 * abs(t - 0.52) - 0.03 * sin(t * 40.0), hind = 0.72 - 0.30 * abs(t + 0.62) + 0.02 * sin(t * 34.0);
    float inF = smoothstep(0.0, 0.05, fore - r) * smoothstep(-0.12, -0.04, t), inH = smoothstep(0.0, 0.05, hind - r) * smoothstep(0.10, 0.0, t) * smoothstep(-1.5, -1.35, t);
    float bands = 0.5 + 0.5 * sin(r * 24.0 + sin(t * 9.0) * 1.2), dust = 0.8 + 0.3 * h(floor(w.x * 40.0) + floor(w.y * 40.0) * 57.0);
    vec3 scale = mix(vec3(0.86, 0.68, 0.46), vec3(0.40, 0.26, 0.16), bands * 0.65) * dust;
    scale = mix(scale, vec3(0.13, 0.08, 0.06), smoothstep(0.10, 0.06, abs(length(w - vec2(0.45, 0.32)) - 0.02))); scale = mix(scale, vec3(0.95, 0.80, 0.58), smoothstep(0.12, 0.0, abs(r - fore + 0.10)) * inF * 0.6);
    float body = smoothstep(0.13, 0.08, length((q - vec2(0.0, -0.05)) * vec2(1.0, 0.27))), feel = smoothstep(0.035, 0.0, abs(abs(q.x) - (q.y - 0.32) * 0.65)) * step(0.32, q.y) * step(q.y, 0.75);
    a = max(max(inF, inH), max(body, feel * 0.8)); c = mix(scale, vec3(0.62, 0.46, 0.32) * (0.75 + 0.4 * h(floor(q.y * 30.0))), body) * a;
    c += (k.y > 1.5 ? vec3(1.0, 0.30, 0.16) : vec3(0.95, 0.62, 0.30)) * glow * (k.y > 1.5 ? 0.75 : 0.42);
  }
  o = vec4(c * k.x, a * min(1.0, k.x * 1.2));
}`;
const RAIN_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 corner; layout(location=1) in vec4 seed;
uniform mat4 vp; uniform vec3 right; uniform vec2 wind; uniform float clock, rain; out float shown; out float across;
${HEARD}${SHADE}
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); shown = 0.0; across = corner.x * 2.0 - 1.0;
  if (seed.w > rain) return;
  const vec3 BOX = vec3(26.0, 18.0, 26.0);
  vec3 fall = vec3(wind.x, -9.5 - seed.w * 2.0, wind.y), q = seed.xyz * BOX + fall * clock;
  q += BOX * floor((eye - q) / BOX + 0.5);
  shown = echoAt(q) * 0.4 + dawn * 0.12 + bolt * 0.7;
  if (shown < 0.004 || distance(q, eye) < 1.2) return;
  gl_Position = vp * vec4(q - normalize(fall) * corner.y * 0.30 + right * (corner.x - 0.5) * 0.009 * (1.0 + distance(q, eye) * 0.12), 1.0);
}`;
const RAIN_FS = `#version 300 es
precision mediump float; in float shown, across; out vec4 o; void main() { float a = shown * (1.0 - across * across) * 0.5; o = vec4(vec3(0.62, 0.70, 0.80) * a, a); }`;
const RING_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 corner; uniform mat4 vp; uniform vec3 at, right, up; uniform float size; out vec2 st;
void main() { st = corner * 2.0 - 1.0; gl_Position = vp * vec4(at + (right * st.x + up * st.y) * size * 1.5, 1.0); }`;
const RING_FS = `#version 300 es
precision mediump float; in vec2 st; uniform float charge; out vec4 o;
void main() { float r = length(st) * 1.5, a = exp(-pow((r - 1.0) / (0.05 + 0.10 * charge), 2.0)) * (0.10 + 0.45 * charge) + 0.10 * charge * smoothstep(1.0, 0.2, r); o = vec4(vec3(1.0, 0.84, 0.58) * a, 0.0); }`;

export function openAir(gl, corners, light) {
  const sprite = program(gl, SPRITE_VS, SPRITE_FS), drop = program(gl, RAIN_VS, RAIN_FS), ring = program(gl, RING_VS, RING_FS);
  const MOST = 160, data = new Float32Array(MOST * 8), buf = buffer(gl, data, gl.DYNAMIC_DRAW); let count = 0;
  const sprites = vao(gl, () => { gl.bindBuffer(gl.ARRAY_BUFFER, corners); attr(gl, 0, 2, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, buf); attr(gl, 1, 4, 32, 0, 1); attr(gl, 2, 4, 32, 16, 1); });
  const DROPS = light ? 3500 : 9000, seeds = buffer(gl, new Float32Array(DROPS * 4).map(() => Math.random()));
  const drops = vao(gl, () => { gl.bindBuffer(gl.ARRAY_BUFFER, corners); attr(gl, 0, 2, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, seeds); attr(gl, 1, 4, 0, 0, 1); });
  const flat = vao(gl, () => { gl.bindBuffer(gl.ARRAY_BUFFER, corners); attr(gl, 0, 2, 0, 0); });
  return {
    /** Show an insect for this frame. kind: 0 midge, 1 moth, 2 scared moth. */
    insect(x, y, z, size, bright, kind, flap, tilt) { if (count < MOST) data.set([x, y, z, tilt, size, bright, kind, flap], count++ * 8); },
    draw({ vp, right, up, lit, clock, rain, wind, breath }) {
      gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (rain > 0.02) {
        gl.useProgram(drop.p); lightUniforms(gl, drop, lit);
        gl.uniformMatrix4fv(drop.u("vp"), false, vp); gl.uniform3fv(drop.u("right"), right); gl.uniform2f(drop.u("wind"), wind[0] * 1.5, wind[1] * 1.5); gl.uniform1f(drop.u("clock"), clock); gl.uniform1f(drop.u("rain"), rain);
        gl.bindVertexArray(drops); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, DROPS);
      }
      if (count) {
        gl.useProgram(sprite.p); gl.uniformMatrix4fv(sprite.u("vp"), false, vp); gl.uniform3fv(sprite.u("right"), right); gl.uniform3fv(sprite.u("up"), up);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * 8);
        gl.bindVertexArray(sprites); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); count = 0;
      }
      if (breath) {
        gl.useProgram(ring.p); gl.uniformMatrix4fv(ring.u("vp"), false, vp);
        gl.uniform3fv(ring.u("at"), breath.at); gl.uniform3fv(ring.u("right"), breath.right); gl.uniform3fv(ring.u("up"), breath.up); gl.uniform1f(ring.u("size"), breath.size); gl.uniform1f(ring.u("charge"), breath.charge);
        gl.bindVertexArray(flat); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.depthMask(true);
    },
  };
}
