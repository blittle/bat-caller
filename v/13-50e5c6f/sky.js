// The June night sky over a New York valley. Every star is real: the bright ones come from the Yale
// Bright Star Catalog, and the Milky Way and faint stars from NASA's Deep Star Maps 2020, which was made
// from the Gaia, Hipparcos and Tycho catalogs. North is -z and east is +x.
import { program, buffer, vao, attr } from "./gl.js";

const LATITUDE = (42.5 * Math.PI) / 180;
/** Star time when the night starts and ends, in hours. The turning is slowed so that it doesn't distract. */
const FROM = 17.6, TO = 19.4;
const CLOUD = `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
float clouds(vec3 d, float t) {
  vec2 q = d.xz / (max(d.y, 0.0) + 0.22) * 1.6 + t * vec2(0.012, 0.007);
  return noise(q) * 0.5 + noise(q * 2.1 + 5.0) * 0.27 + noise(q * 4.7) * 0.15 + noise(q * 11.0) * 0.08;
}
float hidden(float puff) { return smoothstep(0.80 - cloud * 0.75, 1.02 - cloud * 0.62, puff) * step(0.001, cloud); }`;
const FLAT_VS = `#version 300 es
layout(location=0) in vec2 corner; out vec2 at; void main() { at = corner * 2.0 - 1.0; gl_Position = vec4(at, 1.0, 1.0); }`;
const SKY_FS = `#version 300 es
precision highp float;
in vec2 at; uniform vec3 fwd, right, up; uniform vec2 lens; uniform float dawn, now, cloud, wash; uniform mat3 toStars; uniform sampler2D milky; uniform vec4 bolt; out vec4 o; // bolt: bearing, brightness, shape, sharpness
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
${CLOUD}
// Straight pieces between random points, so a stroke is jagged and not curly.
float zig(float x, float k) { float i = floor(x); return mix(hash(vec2(i, k)), hash(vec2(i + 1.0, k)), x - i) - 0.5; }
/** Where a stroke has wandered to at a height, sideways. */
float path(float h, float k) { return zig(h * 9.0, k) * 0.13 + zig(h * 31.0, k + 9.0) * 0.045 + zig(h * 97.0, k + 20.0) * 0.016; }
/** Its distance from a point, measured straight across the stroke. */
float off(float side, float h, float k, float lean) { float x = path(h, k) + lean * h, s = (path(h + 0.0015, k) + lean * (h + 0.0015) - x) / 0.0015; return abs(side - x) / sqrt(1.0 + s * s); }
vec3 lightning(vec3 d, float h, float puff) {
  float side = atan(d.x, d.z) - bolt.x; side -= 6.2831853 * floor(side / 6.2831853 + 0.5);
  // The cloud lights up from inside, most around the strike.
  float near = exp(-side * side * 1.6) * exp(-pow((h - 0.42) / 0.34, 2.0));
  vec3 c = bolt.y * vec3(0.62, 0.72, 1.0) * (0.10 + 0.95 * near) * (0.35 + 1.0 * puff);
  if (bolt.w < 0.01 || abs(side) > 0.7) return c;
  h = d.y; // the stroke runs on below eye level, down to the hills
  float k = floor(bolt.z), lean = (fract(bolt.z) - 0.5) * 0.35, top = smoothstep(0.46, 0.32, h), a = off(side, h, k, lean);
  // One branch leaves the main stroke partway down, and gives out before it reaches the ground.
  float fork = 0.17 + 0.12 * fract(bolt.z * 3.7), way = fract(bolt.z * 7.1) < 0.5 ? 0.8 : -0.8, b = 9.0;
  if (h < fork) b = off(side - path(fork, k) - lean * fork + path(fork, k + 40.0) + way * fork, h, k + 40.0, way);
  float m = smoothstep(0.0026, 0.0008, a) * 1.6 + exp(-a * 60.0) * 0.36, e = (smoothstep(0.0018, 0.0, b) * 0.7 + exp(-b * 90.0) * 0.14) * smoothstep(0.04, 0.12, h);
  m *= top; e *= top;
  return c + bolt.w * vec3(0.80, 0.87, 1.0) * (m + e);
}
void main() {
  vec3 d = normalize(fwd + right * at.x * lens.x + up * at.y * lens.y);
  float h = max(d.y, 0.0), air = 1.0 / (h + 0.045), night = max(0.0, 1.0 - dawn) * max(0.0, 1.0 - dawn);
  float around = atan(d.x, d.z);
  // The map is centered on right ascension 0, which grows to the left.
  vec3 s = toStars * d;
  vec2 uv = vec2(0.5 - atan(s.y, s.x) / 6.2831853, 0.5 - asin(clamp(s.z, -1.0, 1.0)) / 3.14159265);
  vec3 m = textureLod(milky, uv, 0.0).rgb; m *= m;
  // Hold back the brightest parts and mute the color, as a camera's film curve does.
  float l = dot(m, vec3(0.3, 0.5, 0.2));
  m = mix(vec3(l), m, 0.62) * vec3(0.97, 1.0, 1.07) * 1.25 / (1.0 + 2.0 * l);
  // Air swallows light near the ground, blue first.
  m *= exp(-(air - 0.95) * vec3(0.075, 0.105, 0.165));
  vec3 c = max(m, 0.0) * night * (1.0 - 0.96 * min(1.0, wash * 1.15));
  // Airglow: the upper air shines faintly by itself, green and uneven, strongest low in the sky.
  float wave = 0.7 + 0.6 * noise(vec2(around * 3.0 + now * 0.01, h * 9.0)) * noise(vec2(around * 1.3 + 4.0, h * 3.0));
  c += night * (vec3(0.0080, 0.0115, 0.0200) + wave * vec3(0.010, 0.017, 0.018) * exp(-h * 3.4) * (1.0 - 0.45 * exp(-h * 26.0)));
  // The glow of a town beyond the hills, to the southwest.
  float town = exp(-pow((around + 0.95) / 0.42, 2.0));
  c += night * town * vec3(0.105, 0.066, 0.034) * exp(-h * 11.0);
  c += night * vec3(0.016, 0.014, 0.013) * exp(-h * 14.0);
  // Floodlights past the pond, to the south: their glow hangs in the air and hides the stars.
  float south = exp(-pow(around / 0.85, 2.0));
  c += wash * vec3(0.80, 0.92, 1.10) * (0.034 * exp(-h * 1.0) + 0.17 * south * exp(-h * 5.0) + 0.10 * exp(-pow(around / 1.8, 2.0)) * exp(-h * 2.6));
  float east = pow(max(0.0, dot(normalize(vec3(d.x, 0.0001, d.z)), vec3(0.8, 0.0, -0.6))) * 0.5 + 0.5, 2.0);
  c += dawn * (vec3(0.42, 0.20, 0.10) * exp(-h * 9.0) * east * east + vec3(0.20, 0.11, 0.14) * exp(-h * 4.0) * east + vec3(0.07, 0.10, 0.17) * exp(-h * 1.6));
  // Broken cloud drifting over, darker than the clear sky away from the town.
  float puff = clouds(d, now), hid = hidden(puff);
  c = mix(c, night * (vec3(0.010, 0.0125, 0.017) * (0.5 + 1.1 * puff) + town * vec3(0.075, 0.048, 0.028) * exp(-h * 5.0)) + dawn * vec3(0.17, 0.15, 0.17) * (0.5 + puff), hid);
  if (bolt.y > 0.0) c += lightning(d, h, puff);
  // Sensor grain, as in a photo of the night sky. It also hides banding.
  float g = hash(gl_FragCoord.xy + floor(now * 12.0) * 17.0) + grain(gl_FragCoord.xy) - 1.0;
  o = vec4(c + g * 0.007, 1.0);
}`;
const STAR_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 dir; layout(location=1) in float bright; layout(location=2) in float hue;
uniform mat3 toWorld; uniform mat4 turn; uniform float now, ratio, dawn, still, cloud, drift, wash;
${CLOUD}
out vec3 col; out float big;
vec3 tint(float bv) { // from blue-white through yellow to orange
  return bv < 0.4 ? mix(vec3(0.64, 0.76, 1.0), vec3(1.0, 0.98, 0.96), clamp((bv + 0.3) / 0.7, 0.0, 1.0))
                  : mix(vec3(1.0, 0.98, 0.96), vec3(1.0, 0.70, 0.42), clamp((bv - 0.4) / 1.3, 0.0, 1.0));
}
void main() {
  vec3 d = toWorld * dir;
  float mag = bright * 255.0 / 25.0 - 2.0;
  float air = 1.0 / (max(d.y, 0.0) + 0.045);
  mag += hidden(clouds(d, drift)) * 9.0;
  mag += 0.17 * (air - 0.95) + dawn * 7.0 + wash * 5.2; // air dims stars near the ground
  float flux = pow(10.0, -0.4 * (mag - 2.0));
  float seed = fract(dir.x * 913.7 + dir.y * 371.3) * 6.2831;
  flux *= 1.0 + (1.0 - still) * clamp(air * 0.045, 0.03, 0.32) * (sin(now * 9.0 + seed) + sin(now * 14.3 + seed * 3.0)) * 0.5;
  big = clamp(1.7 + 3.0 * pow(flux, 0.40), 2.0, 17.0) * ratio;
  // Low stars redden, as the setting sun does.
  col = tint(hue * 127.0 / 50.0) * exp(-(air - 0.95) * vec3(0.0, 0.035, 0.085)) * min(1.3, 1.25 * pow(flux, 0.44));
  gl_PointSize = big;
  vec4 spot = turn * vec4(d, 0.0);
  spot.z = 0.0; // stars are past the far edge, so don't let them be cut off there
  gl_Position = d.y < -0.05 || mag > 9.0 ? vec4(2.0, 2.0, 2.0, 1.0) : spot;
}`;
const STAR_FS = `#version 300 es
precision highp float;
in vec3 col; in float big; out vec4 o;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0, px = r * big * 0.5;
  // A tight core with a faint halo, as a lens would show it.
  float core = exp(-px * px / (0.9 + big * 0.12)), halo = 0.20 * exp(-r * r * 5.0) * (1.0 - r);
  o = vec4(mix(col, vec3(max(col.r, max(col.g, col.b))), core * 0.45) * (core + max(0.0, halo)), 1.0);
}`;

export function openSky(gl, corners, stars, milkyWay) {
  const sky = program(gl, FLAT_VS, SKY_FS), star = program(gl, STAR_VS, STAR_FS);
  const flat = vao(gl, () => { gl.bindBuffer(gl.ARRAY_BUFFER, corners); attr(gl, 0, 2, 0, 0); });
  const count = stars.byteLength / 8;
  const starBuf = buffer(gl, stars), starVao = vao(gl, () => {
    gl.bindBuffer(gl.ARRAY_BUFFER, starBuf);
    attr(gl, 0, 3, 8, 0, 0, gl.SHORT, true); attr(gl, 1, 1, 8, 6, 0, gl.UNSIGNED_BYTE, true); attr(gl, 2, 1, 8, 7, 0, gl.BYTE, true);
  });
  const picture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, picture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, milkyWay);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);

  const sinL = Math.sin(LATITUDE), cosL = Math.cos(LATITUDE), toWorld = new Float32Array(9), toStars = new Float32Array(9);
  function aim(part) {
    const t = ((FROM + (TO - FROM) * part) * Math.PI) / 12, c = Math.cos(t), s = Math.sin(t);
    // Where each J2000 axis points: east (x), up (y), south (z).
    toWorld.set([-s, cosL * c, sinL * c, c, cosL * s, sinL * s, 0, sinL, -cosL]);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) toStars[j * 3 + i] = toWorld[i * 3 + j];
  }
  return {
    draw({ fwd, right, up, tx, ty, vp, dawn, cloud, bolt, part, now, ratio, still, wash = 0 }) {
      aim(part);
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
      gl.useProgram(sky.p);
      gl.uniform3fv(sky.u("fwd"), fwd); gl.uniform3fv(sky.u("right"), right); gl.uniform3fv(sky.u("up"), up);
      gl.uniform2f(sky.u("lens"), tx, ty); gl.uniform1f(sky.u("dawn"), dawn); gl.uniform1f(sky.u("now"), still ? 0 : now); gl.uniformMatrix3fv(sky.u("toStars"), false, toStars);
      gl.uniform1f(sky.u("cloud"), cloud); gl.uniform1f(sky.u("wash"), wash); gl.uniform4fv(sky.u("bolt"), bolt); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, picture); gl.uniform1i(sky.u("milky"), 0);
      gl.bindVertexArray(flat); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(star.p);
      gl.uniformMatrix3fv(star.u("toWorld"), false, toWorld); gl.uniformMatrix4fv(star.u("turn"), false, vp);
      gl.uniform1f(star.u("now"), now); gl.uniform1f(star.u("cloud"), cloud); gl.uniform1f(star.u("wash"), wash); gl.uniform1f(star.u("drift"), still ? 0 : now); gl.uniform1f(star.u("ratio"), ratio); gl.uniform1f(star.u("dawn"), dawn); gl.uniform1f(star.u("still"), still ? 1 : 0);
      gl.bindVertexArray(starVao); gl.drawArrays(gl.POINTS, 0, count);
      gl.depthMask(true);
    },
  };
}
