// WebGL2 drawing: the camera, and the order things are drawn in.
import { buffer } from "./gl.js";
import { openSky } from "./sky.js";
import { openBat } from "./bat.js";
import { openWorld } from "./world.js";
import { openOwl } from "./owl.js";
import { openAir } from "./air.js";
import { openLight } from "./light.js";
import { openHalos, lampAt } from "./datacenter.js";
import { LOUD_SLOTS } from "./core.js";

export function openDrawing(canvas, core, photos, stars, milkyWay) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, preserveDrawingBuffer: false });
  if (!gl) throw new Error("This game needs WebGL2, which this browser doesn't offer.");
  // Phones and tablets get fewer leaves and less grass.
  const small = matchMedia("(pointer: coarse)").matches;
  const corners = buffer(gl, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]));
  const world = openWorld(gl, core, photos, corners, small), sky = openSky(gl, corners, stars, milkyWay), bats = openBat(gl), owls = openOwl(gl), air = openAir(gl, corners, small), hear = openLight(core, LOUD_SLOTS), halos = openHalos(gl, corners);
  const vp = new Float32Array(16);
  // Draw fewer pixels when the computer can't keep up.
  let sharp = 1, slow = 0, before = 0;

  return {
    vp, insect: air.insect, grow: world.grow,
    frame({ eye, fwd, right, up, now, clock, linger, dawn, bat, pup, owl, still, rain, cloud, wind, breath, flash, bolt, glow = 1, moon = 0, roost = null, zoom = 1, late = false, flood = 0 }) {
      const dt = clock - before; before = clock;
      if (dt > 0 && dt < 0.099) { slow += (dt - slow) * 0.03; if (slow > 0.0215 && sharp > 0.5) { sharp -= 0.1; slow = 0.016; } }
      const ratio = Math.min(devicePixelRatio || 1, 2) * sharp, W = Math.round(canvas.clientWidth * ratio), H = Math.round(canvas.clientHeight * ratio);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      const aspect = W / Math.max(1, H), ty = Math.tan(aspect < 1 ? 0.72 : 0.6) / zoom, tx = ty * aspect, n = 0.15, f = 320;
      const A = -(f + n) / (f - n), B = (-2 * f * n) / (f - n), dot = v => -(v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]);
      const r = [...right, dot(right)], u = [...up, dot(up)], k = [...fwd, dot(fwd)];
      for (let i = 0; i < 4; i++) { vp[i * 4] = r[i] / tx; vp[i * 4 + 1] = u[i] / ty; vp[i * 4 + 2] = -A * k[i] + (i === 3 ? B : 0); vp[i * 4 + 3] = k[i]; }

      gl.viewport(0, 0, W, H);
      gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
      sky.draw({ fwd, right, up, tx, ty, vp, dawn, cloud, bolt, part: Math.min(1, now / core.length), now: clock, ratio, still, wash: late ? 0.05 + 0.95 * flood : 0 });
      const lit = hear(now, linger, flash); lit.dawn = dawn; lit.bolt = bolt[1]; lit.glow = glow; lit.moon = moon; lit.flood = flood; lit.late = late; lit.roost = roost; lit.mist = rain; lit.eye = eye;
      const gust = still ? 0.1 : Math.min(1, Math.hypot(...wind) / 1.5);
      world.draw({ vp, lit, eye, fwd, clock: still ? 0 : clock, gust, rain });
      if (owl) owls.draw(owl, lit, vp);
      for (const b of [bat, pup]) if (b && b.fade !== 0) bats.draw(b, { vp, eye, dawn: Math.min(dawn, 1.7), bolt: bolt[1], moon: flood ? Math.min(1.8, lampAt(b.at, flood) * 0.8) : moon, now: clock });
      if (flood) halos({ vp, right, up, eye, flood });
      air.draw({ vp, right, up, lit, clock, rain, wind, breath });
    },
    /** Where a point lands on the page, from -1 to 1, or null behind her. */
    project(x, y, z) {
      const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
      const X = vp[0] * x + vp[4] * y + vp[8] * z + vp[12], Y = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
      return { x: X / Math.abs(w || 1e-6), y: Y / Math.abs(w || 1e-6), ahead: w > 0 };
    },
  };
}
