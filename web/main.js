import { loadCore, HOME, SPENT, DAYLIGHT, CAUGHT, PERCHED, DIVING, LEAVING, HAWK, MOTH, LOUD_SLOTS } from "./core.js";
import { BARN } from "./world.js";
import { loadPhotos } from "./photos.js";
import { openDrawing } from "./draw.js";
import { openSound } from "./sound.js";
import { openStorm } from "./storm.js";

const $ = id => document.getElementById(id);
const DT = 1 / 60, FED = 70, PUP_NEEDS = 60, LATE = 50;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const recall = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

async function open() {
  const [[reply, chart, photo], photos] = await Promise.all([Promise.all(["bat.wasm", "stars.bin", "milkyway.webp"].map(f => fetch(f))), loadPhotos()]);
  if (!chart.ok || !photo.ok) throw new Error("The star files are missing from the web folder.");
  if (!reply.ok) throw new Error("bat.wasm is missing. Build it first: see README.md.");
  const core = await loadCore(await reply.arrayBuffer());
  core.start(1);
  const drawing = openDrawing($("view"), core, photos, await chart.arrayBuffer(), await createImageBitmap(await photo.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" })), sound = openSound(), storm = openStorm(sound), trees = core.trees();
  const wish = new URLSearchParams(location.search), asked = +wish.get("seed");
  if (wish.has("debug")) { window.batCore = core; window.batStorm = storm; } // for the page check in tools

  let mode = "title", linger = +recall("linger", 1) || 1, left = 0, last = 0, clock = 0;
  let was = null, look = null, told = new Set(), sayUntil = 0, nextPup = 0, pupAt = -9, nights = 0;
  const night = v => clamp(Math.round(+v) || 1, 1, core.lastLevel);
  let level = night(wish.get("night") ?? recall("night", 1)), nextHoot = 0, hoots = -9;

  // ---- Steering ----
  const keys = new Set(), mouse = { x: 0, y: 0, on: false, down: false }, touch = { id: null, x0: 0, y0: 0, x: 0, y: 0, call: false };
  const NAMES = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", Space: "call" };
  addEventListener("keydown", e => {
    if (e.code === "KeyM" && !e.repeat) say(sound.mute() ? "Sound off" : "Sound on", 1.5);
    if (e.code === "Escape" && mode === "fly") return pause();
    const k = NAMES[e.code];
    if (!k || mode !== "fly") return;
    e.preventDefault();
    keys.add(k);
    if (k !== "call") mouse.on = false;
  });
  addEventListener("keyup", e => keys.delete(NAMES[e.code]));
  const view = $("view");
  view.addEventListener("pointermove", e => {
    if (e.pointerType === "touch") { if (e.pointerId === touch.id) { touch.x = clamp((e.clientX - touch.x0) / 70, -1, 1); touch.y = clamp((touch.y0 - e.clientY) / 70, -1, 1); } return; }
    mouse.on = true;
    mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = 1 - (e.clientY / innerHeight) * 2;
  });
  view.addEventListener("pointerdown", e => {
    if (e.pointerType === "touch") { touch.id = e.pointerId; touch.x0 = e.clientX; touch.y0 = e.clientY; touch.x = touch.y = 0; $("callButton").hidden = false; }
    else if (e.button === 0) mouse.down = true;
  });
  const lift = e => { if (e.pointerId === touch.id) { touch.id = null; touch.x = touch.y = 0; } if (e.pointerType !== "touch") mouse.down = false; };
  addEventListener("pointerup", lift); addEventListener("pointercancel", lift);
  $("callButton").addEventListener("pointerdown", e => { e.preventDefault(); touch.call = true; });
  for (const t of ["pointerup", "pointercancel", "pointerleave"]) $("callButton").addEventListener(t, () => (touch.call = false));
  $("callButton").addEventListener("contextmenu", e => e.preventDefault());
  const letGo = () => { keys.clear(); mouse.down = false; touch.call = false; touch.id = null; touch.x = touch.y = 0; };
  addEventListener("blur", () => mode === "fly" && pause());
  document.addEventListener("visibilitychange", () => document.hidden && mode === "fly" && pause());
  const ease = (v, still = 0.06) => { const a = Math.max(0, Math.abs(v) - still) / 0.55; return Math.sign(v) * Math.min(1, a ** 1.4); };
  function steering() {
    const kx = keys.has("right") - keys.has("left"), ky = keys.has("up") - keys.has("down");
    const x = kx || (touch.id !== null ? touch.x : mouse.on ? ease(mouse.x) : 0), y = ky || (touch.id !== null ? touch.y : mouse.on ? ease(mouse.y, 0.25) : 0);
    return [x, y, keys.has("call") || mouse.down || touch.call];
  }

  // ---- Words ----
  function say(text, seconds = 5) { $("say").textContent = text; $("say").classList.add("on"); sayUntil = clock + seconds; }
  const once = (key, text, seconds) => { if (!told.has(key)) { told.add(key); say(text, seconds); } };
  const lingerRow = () => `<label>Echoes last <select id="linger"><option value="0.6">briefly</option><option value="1">normally</option><option value="2.2">longer</option></select></label>`;
  function card(html, action, label) {
    $("card").innerHTML = html + `<div class="row"><button id="go">${label}</button>${lingerRow()}${mode === "title" ? picker() : ""}</div>`;
    $("linger").value = String(linger);
    if (!$("linger").value) $("linger").value = "1";
    $("linger").onchange = e => { linger = +e.target.value; keep("linger", linger); };
    $("go").onclick = action;
    $("screen").hidden = false; $("screen").scrollTop = 0; $("hud").hidden = true; $("callButton").hidden = true;
    $("go").focus({ preventScroll: true });
  }
  const howTo = `<dl><dt>Steer</dt><dd>Move the mouse left or right, or use the arrow keys or WASD. On a phone, drag. She keeps a good height by herself, but you can steer up and down too.</dd><dt>Ping</dt><dd>Tap Space, the mouse button or the Call button. Hold it longer to hear farther.</dd><dt>Hunt</dt><dd>A ping locks onto the insect ahead, and she turns after it. Ping again before the ring runs out. Without a lock, insects are very hard to catch.</dd><dt>Pause</dt><dd>Escape. M turns sound off.</dd></dl>`;

  // What each night adds. The rules for them are in src/weather.blood and src/owl.blood.
  const NIGHTS = [
    ["Night 1: a warm, still night", "Your pup is a day old. Hunt until your energy passes the mark, then come home before sunrise."],
    ["Night 2: a hungry pup", "Your pup is growing, and can't wait until morning. Come home partway through the night to give it milk, go out again, and come back once more before sunrise."],
    ["Night 3: rain on the way", "Your pup needs two visits again. A shower is coming. Rain hides echoes, grounds half the insects and makes flying cost more, so eat before it starts."],
    ["Night 4: the owl", "A great horned owl is hunting the meadow. It can't hear your calls, but it sees well. When it dives, turn hard as it reaches you. It is fast, but it can't turn like you can. And it leaves you alone near the barn."],
    ["Night 5: everything at once", "Wind, two showers and the owl. Your pup is almost ready to fly, and needs more milk than ever."],
  ];
  const picker = () => { const far = Math.max(level, night(recall("furthest", 1))); return far < 2 ? "" : `<label>Night <select id="pick">${Array.from({ length: far }, (_, i) => `<option${i + 1 === level ? " selected" : ""}>${i + 1}</option>`).join("")}</select></label>`; };
  function title() {
    mode = "title";
    const [head, text] = NIGHTS[level - 1];
    card(`<h1>Bat caller</h1><p>You are a little brown bat with one pup in the barn behind you. It is very dark, so you find your way by the echoes of your calls.</p><p>Ping often. Each ping leaves a map of what it reached, which soon crumbles, and locks you onto the nearest insect. Soft pings are nearly free. Loud ones reach farther, but they burn energy, and moths hear them.</p><h2>${head}</h2><p>${text}</p>${howTo}`, begin, "Leave the barn");
    $("pick")?.addEventListener("change", e => { level = night(e.target.value); keep("night", level); title(); });
  }
  function pause() {
    letGo(); sound.rest(); storm.clear(); paint(core.night, 0, 0); mode = "pause"; // never freeze on a flash
    card(`<h1>Paused</h1>${howTo}`, () => { sound.start(); show(); }, "Keep flying");
  }
  function show() { $("screen").hidden = true; $("hud").hidden = false; if (matchMedia("(pointer: coarse)").matches) $("callButton").hidden = false; document.activeElement?.blur(); left = 0; mode = "fly"; }
  function begin() {
    sound.start(); letGo(); mouse.on = false;
    const n = core.start(nights++ === 0 && asked ? asked : 1 + Math.floor(Math.random() * 4e9), level);
    was = { ...n }; look = null; told = new Set(); nextPup = 12; pupAt = -9; nextHoot = 6; hoots = -9; storm.clear();
    $("pupFood").hidden = level < 2; $("need").hidden = level > 1;
    show();
    say(matchMedia("(pointer: coarse)").matches ? "Tap Call to ping. Hold it to hear farther." : "Tap Space or the mouse button to ping. Hold it to hear farther.", 6);
  }
  function finish(n) {
    letGo(); mode = "done"; storm.clear(); paint(n, 0, 0);
    const tally = `<p>You ate ${n.midges} ${n.midges === 1 ? "midge" : "midges"} and ${n.moths} ${n.moths === 1 ? "moth" : "moths"}. You called loudly ${n.loud} ${n.loud === 1 ? "time" : "times"}, using ${Math.round(n.called)} energy, and moths heard you ${n.warned} ${n.warned === 1 ? "time" : "times"}.</p>`;
    const fed = n.state === HOME && (n.level === 1 ? n.energy >= FED : n.pup >= PUP_NEEDS);
    let head, text, next = "Try this night again";
    if (fed) {
      sound.home();
      if (n.level < core.lastLevel) {
        [head, text] = ["Your pup is full", n.level === 1 ? "You found your pup by its voice, and there was plenty of milk tonight." : "You fed your pup in the night and again before dawn. It is getting heavier."];
        level = n.level + 1; next = "Go to night " + level;
        keep("furthest", Math.max(level, night(recall("furthest", 1))));
        text += `</p><h2>${NIGHTS[level - 1][0]}</h2><p>${NIGHTS[level - 1][1]}`;
      } else [head, text, next] = ["Your pup flew tonight", "It dropped from the rafters, opened its wings and followed you out through the hatch. Most summers a mother gets one chance at this. You made yours count.", "Fly this night again"];
      keep("night", level);
    } else if (n.state === HOME) {
      sound.home();
      if (n.level === 1) [head, text] = ["Your pup is still hungry", "You made it home safe, but without enough milk. Eat until your energy passes the mark."];
      else [head, text] = ["Your pup is still hungry", n.feeds < 2 ? "You came home only once, and your pup can't drink a whole night's milk in one go. Visit it partway through the night as well." : "You came home twice, but didn't have enough milk to give. Eat more before each visit."];
    } else {
      sound.lost();
      if (n.state === SPENT) [head, text] = ["Too tired to fly", "You ran out of energy and came down in the grass. Your pup waited."];
      if (n.state === DAYLIGHT) [head, text] = ["A hawk caught you", "The sun came up while you were still out. By day you are slow, plain to see, and food. Your pup called until evening."];
      if (n.state === CAUGHT) [head, text] = ["The owl caught you", "It came down on silent wings. Your pup called until morning."];
    }
    const extra = [];
    if (n.level >= 2) extra.push("<li>Mothers often come back to nurse partway through the night. In this game that is one visit, fitted into 200 seconds.</li>");
    if (n.level === 3 || n.level === 5) extra.push('<li>In one study, bats with wet fur used <a href="https://royalsocietypublishing.org/doi/10.1098/rsbl.2011.0313" target="_blank" rel="noopener">about twice as much energy</a> in flight as dry ones.</li>');
    if (n.level >= 4) extra.push("<li>Owls hear well, but not sounds as high as a little brown bat's calls. They find bats by watching, often near a roost.</li>");
    if (n.state === DAYLIGHT) extra.push('<li>Hawks and falcons really do hunt bats by day. One review found <a href="https://hal.science/hal-01531603" target="_blank" rel="noopener">143 kinds of raptor that take them</a>, which may be part of why bats fly at night. The red-tailed hawk\'s cry is <a href="https://freesound.org/s/575524/" target="_blank" rel="noopener">a recording by 1888software</a>.</li>');
    card(`<h1>${head}</h1><p>${text}</p>${tally}<h2>What's real</h2><ul>${extra.join("")}
      <li>Bats spend almost nothing extra on <a href="https://www.nature.com/articles/350421a0" target="_blank" rel="noopener">ordinary calls in flight</a>, but <a href="https://link.springer.com/article/10.1038/s41559-020-1249-8" target="_blank" rel="noopener">very loud ones cost energy</a>.</li>
      <li>Some moths hear bats <a href="https://pubmed.ncbi.nlm.nih.gov/20727755/" target="_blank" rel="noopener">more than 30 meters away</a>, and dive or turn away. In this game they only turn, to make them easier to follow.</li>
      <li>Little brown bats raise one pup a year. It can fly at <a href="https://animaldiversity.org/accounts/Myotis_lucifugus" target="_blank" rel="noopener">about three weeks</a>.</li>
      <li>The distances, energy and length of the night are game numbers, not measurements.</li>
      <li>The stars and Milky Way are real, over New York in June. <a href="https://svs.gsfc.nasa.gov/4851" target="_blank" rel="noopener">Milky Way map: NASA/Goddard, with ESA Gaia data</a>. The leaves, grass, bark and boards are photos from <a href="https://ambientcg.com" target="_blank" rel="noopener">ambientCG</a> and <a href="https://polyhaven.com" target="_blank" rel="noopener">Poly Haven</a>.</li>
      <li>The crickets are a recording from <a href="https://freesound.org/s/704381/" target="_blank" rel="noopener">Northern California, by ellie.vanderlip</a>.${n.level >= 4 ? ' The owl is a <a href="https://freesound.org/s/363472/" target="_blank" rel="noopener">great horned owl, recorded by Sclolex</a>. It calls more often here than it might outside, to give you fair warning.' : ""}${n.level === 3 || n.level === 5 ? ' The thunder is from <a href="https://freesound.org/s/399656/" target="_blank" rel="noopener">Bulgaria, by bajko</a>, and <a href="https://freesound.org/s/446753/" target="_blank" rel="noopener">a summer storm, by BlueDelta</a>.' : ""}</li></ul><br>`, begin, next);
  }

  // ---- What happened since the last step ----
  const side = (n, x, z) => ((x - n.x) * -n.fz + (z - n.z) * n.fx) / Math.max(1, Math.hypot(x - n.x, z - n.z));
  function react(n) {
    if (n.quiet > was.quiet) sound.quiet(n.buzz);
    if (n.loud > was.loud) {
      const c = core.call((n.loud - 1) % LOUD_SLOTS), loudness = (c[6] - 16) / 34;
      const echoes = [...trees, { x: BARN.x, z: BARN.z }].map(t => ({ far: Math.hypot(t.x - n.x, t.z - n.z), pan: side(n, t.x, t.z), ahead: (t.x - n.x) * n.fx + (t.z - n.z) * n.fz }))
        .filter(e => e.far < c[6] && e.ahead > e.far * 0.4).sort((a, b) => a.far - b.far).slice(0, 5);
      sound.loud(loudness, echoes);
      if (n.loud === 6) once("ghost", "An echo shows where an insect was, not where it is.", 5);
      if (n.loud === 9) once("soft", "Tap softly when you are close, so that moths don't hear you.", 5);
    }
    if (n.target && n.lockUntil !== was.lockUntil) {
      lockFor = n.lockUntil - n.time; sound.lock(n.target === was.target);
      once("lock", "Locked on. She turns after it until the ring runs out, so keep pinging.", 6);
    }
    if (n.midges > was.midges) { sound.midge(); once("midge", "A midge. Small, but it can't hear you.", 4); }
    if (n.moths > was.moths) { sound.moth(); once("moth", "A moth. Worth six midges.", 4); }
    if (n.warned > was.warned) { sound.flutter(n.turn * 0.5); once("warned", "A moth heard you and is swerving. It will tire, so ping again.", 4); }
    if (n.bumps > was.bumps) { sound.bump(); once("bump", "Bumping into things costs energy.", 4); }
    if (n.energy < 15 && was.energy >= 15) say("You are nearly out of energy. Find midges, quietly.", 5);
    if (n.time > core.length - LATE && was.time <= core.length - LATE) say("The sky is getting light. Listen for your pup and go home.", 7);
    if (n.feeds > was.feeds && n.state === 0) {
      sound.home(); look = null;
      const got = Math.round(n.pup - was.pup);
      say(got > 5 ? "Your pup drank. Eat again, and be back before sunrise." : "You had no milk to spare. Go and eat, then come back.", 6);
    }
    if (n.level > 1) {
      if (n.feeds === 0 && n.energy >= 55 && n.time > 35 && n.time < core.length - LATE) once("visit", "You have milk to give. Take it to your pup in the barn.", 6);
      if (n.pup < 18 && was.pup >= 18) say("Your pup is very hungry.", 5);
    }
    if (n.rain > 0.15 && was.rain <= 0.15) say("Rain. Echoes won't carry as far, and flying is harder work.", 5);
    if (n.rain < 0.15 && was.rain >= 0.15) say("The rain is passing. The insects will be back.", 4);
    if (storm.step(n.time, n.rain, Math.atan2(n.fx, n.fz))) once("storm", "Lightning. Count until the thunder: 3 seconds means it is a kilometer away.", 5);
    if (n.time > core.length - 15 && was.time <= core.length - 15) say("The hawks are waking. Get inside the barn!", 6);
    if (n.owl === HAWK && was.owl !== HAWK) { sound.hawk(side(n, n.owlX, n.owlZ)); say("A hawk! You can't outfly it. Get inside!", 6); }
    if (n.owl === DIVING && was.owl !== DIVING) { sound.swoop(side(n, n.owlX, n.owlZ)); say("Owl! Turn hard as it reaches you.", 3.5); }
    if (n.strikes > was.strikes) { sound.bump(); say("It tore your wing. Another strike will kill you.", 5); }
    else if (n.dodged > was.dodged) say(Math.hypot(n.homeX - n.x, n.homeZ - n.z) < 20 ? "The owl won't follow you to the barn." : "It missed you.", 3);
    if (n.owl === PERCHED && n.time > nextHoot) { nextHoot = n.time + 24; hoots = n.time; const far = Math.hypot(n.owlX - n.x, n.owlZ - n.z); sound.hoot(side(n, n.owlX, n.owlZ), clamp(1 - far / 150, 0.2, 1)); once("hoot", "An owl is calling from a treetop. The red ring shows where.", 5); }
    if (n.level === 1 && n.energy >= FED && was.energy < FED) once("full", "You have enough milk for your pup. Listen for the barn.", 6);
    if (n.time >= nextPup) {
      const far = Math.hypot(n.homeX - n.x, n.homeZ - n.z);
      nextPup = n.time + (n.time > core.length - LATE ? 4 : 8); pupAt = n.time;
      sound.pup(side(n, n.homeX, n.homeZ), clamp(1 - far / 170, 0.15, 1));
      once("pup", "That was your pup. The ring points to the barn.", 5);
    }
    was = { ...n };
  }

  // ---- Drawing ----
  const echo = {}; let lockFor = 1;
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  function echoes(now, eye) {
    // The one she is locked onto shows where it really is.
    const at = core.locked(), prey = core.night.target - 1;
    if (at) { const far = Math.hypot(...at.map((v, i) => v - eye[i])), moth = core.seen(prey, echo).kind === MOTH; drawing.insect(...at, 2.3 * Math.max(moth ? 0.24 : 0.1, far * (moth ? 0.015 : 0.0105)), 1, moth ? (echo.scared ? 2 : 1) : 0, 0.62 + 0.38 * Math.sin(clock * (moth ? 26 : 40)), Math.sin(prey * 7.7) * 0.6); }
    for (let i = 0; i < core.maxInsects; i++) {
      const s = core.seen(i, echo), age = now - s.at;
      if (age < 0 || age > 9 || (at && i === prey)) continue;
      const b = Math.min(1, 1.15 * Math.exp(-age / (s.loud > 0 ? 2.8 * linger : 1.1)));
      if (b < 0.02) continue;
      // Drawn larger than life when far off, or nobody would find them.
      const far = Math.hypot(s.x - eye[0], s.y - eye[1], s.z - eye[2]), moth = s.kind === MOTH;
      const size = 2 * Math.max(moth ? 0.24 : 0.085, far * (moth ? 0.015 : 0.0095));
      const beat = calm.matches ? 0.9 : 0.62 + 0.38 * Math.sin(clock * (moth ? 26 : 40) + i * 2.1);
      drawing.insect(s.x, s.y, s.z, size, b, moth ? (s.scared ? 2 : 1) : 0, beat, Math.sin(i * 7.7) * 0.6);
    }
  }
  let beat = 0, power = 1;
  let flashed = null;
  function paint(n, back, dt) {
    let dir, p, breath = null, owl = null, flash = null;
    if (mode === "title") {
      const a = clock * 0.03 + 0.6;
      dir = unit([Math.sin(a), -0.02, Math.cos(a)]); p = [5, 5.5, -25];
      // Now and then a call sounds out the valley behind the title.
      if (!flashed || clock - flashed[7] > 7) flashed = [...p, ...dir, 50, clock];
      flash = flashed;
    } else {
      const level = Math.sqrt(1 - n.climb * n.climb);
      dir = [n.fx * level, n.climb, n.fz * level];
      p = [n.x, n.y, n.z].map((v, i) => v - dir[i] * n.speed * back);
    }
    const goal = [dir[0], dir[1] * 0.75, dir[2]], k = look ? 1 - Math.exp(-dt * 6) : 1;
    look = unit(goal.map((v, i) => (look ? look[i] + (v - look[i]) * k : v)));
    const eye = p.map((v, i) => v - look[i] * 2.05 + (i === 1 ? 0.66 : 0));
    eye[1] = Math.max(eye[1], Math.max(0, core.ground(eye[0], eye[2])) + 0.35);
    const fwd = unit([look[0], look[1] - 0.09, look[2]]);
    let right = unit(cross(fwd, [0, 1, 0])), up = cross(right, fwd);
    const roll = calm.matches ? 0 : n.turn * 0.1, c = Math.cos(roll), s = Math.sin(roll);
    [right, up] = [right.map((v, i) => v * c - up[i] * s), up.map((v, i) => v * c + right[i] * s)];
    let bat = null;
    if (mode !== "title") {
      const dr = unit(cross(dir, [0, 1, 0])), tilt = n.turn * 0.55, du = cross(dr, dir);
      const r2 = dr.map((v, i) => v * Math.cos(tilt) - du[i] * Math.sin(tilt));
      echoes(n.time, eye);
      if (n.charge > 0) breath = { at: p.map((v, i) => v + dir[i] * 0.7), right: r2, up: cross(r2, dir), size: 0.45 + n.charge * 0.6, charge: n.charge };
      if (n.owl) {
        const hawk = n.owl === HAWK, sits = n.owl === PERCHED, v = [n.owlVx, n.owlVy, n.owlVz], at = [n.owlX, n.owlY, n.owlZ].map((x, i) => sits ? x : x - v[i] * back);
        // It glides down silently, and beats its wings only to climb away.
        owl = { at, dir: sits ? unit(p.map((x, i) => x - at[i])) : unit(v), perched: sits, hawk, beat: hawk ? 0.55 + 0.05 * Math.sin(clock * 9) : Math.sin(clock * (n.owl === DIVING ? 3 : 11)) * (n.owl === DIVING ? 0.18 : 0.8) };
      }
      // She works harder to climb, and half glides on the way down.
      beat += dt * (calm.matches ? 9 : 31 + 14 * n.climb); power += (clamp(1 + n.climb * 1.1, 0.4, 1.3) * (calm.matches ? 0.5 : 1) - power) * Math.min(1, dt * 5);
      bat = { at: p, dir, right: r2, up: cross(r2, dir), phase: beat, power };
    }
    // Past sunrise the light comes up fast, to well above dawn's 1.
    const d = clamp((n.time - (core.length - LATE)) / LATE, 0, 1), day = clamp((n.time - core.length + 0.5) / 2.5, 0, 1);
    drawing.frame({ eye, fwd, right, up, now: flash ? clock : n.time, clock, bat, owl, breath, flash, rain: mode === "title" ? 0 : n.rain, wind: mode === "title" ? [0.3, 0.2] : [n.windX, n.windZ], cloud: mode === "title" ? 0 : n.level === 3 || n.level === 5 ? 0.5 + 0.5 * n.rain : 0, still: calm.matches, linger, bolt: mode === "title" ? [0, 0, 0, 0] : storm.light(n.time, calm.matches), dawn: mode === "title" ? 0 : d * d * (3 - 2 * d) + 2.4 * day * day * (3 - 2 * day) });
  }
  function hud(n) {
    const cost = n.charge > 0 ? core.cost(Math.max(0.1, n.charge)) : 0;
    $("energy").style.width = Math.max(0, n.energy - cost) + "%";
    $("cost").style.left = Math.max(0, n.energy - cost) + "%"; $("cost").style.width = Math.min(cost, n.energy) + "%";
    $("food").classList.toggle("low", n.energy < 15);
    $("moon").style.left = Math.min(1, n.time / core.length) * 100 + "%";
    const late = n.time > core.length - LATE;
    $("sky").classList.toggle("late", late);
    const text = n.time >= core.length ? "The sun is up" : late ? "Sunrise is close" : "Night"; if ($("skyText").textContent !== text) $("skyText").textContent = text;
    if (n.level > 1) { $("pupFull").style.width = n.pup + "%"; $("pupFood").classList.toggle("low", n.pup < 18); }
    sound.weather(n.rain, Math.hypot(n.windX, n.windZ) / 1.5, clamp(1 - (core.length - n.time) / LATE, 0, 1), n.y);
    const ring = $("lock"), prey = core.locked();
    if (prey) {
      const q = drawing.project(...prey), part = clamp((n.lockUntil - n.time) / lockFor, 0, 1);
      ring.style.left = (clamp(q.ahead ? q.x : side(n, prey[0], prey[2]) >= 0 ? 2 : -2, -0.95, 0.95) + 1) * 50 + "%"; ring.style.top = (1 - clamp(q.ahead ? q.y : 0, -0.9, 0.9)) * 50 + "%";
      ring.style.setProperty("--left", part * 360 + "deg"); ring.style.opacity = 1; ring.classList.toggle("fading", part < 0.35);
    } else ring.style.opacity = 0;
    const warn = $("owl"), seen = n.time - hoots;
    const dives = n.owl === DIVING || n.owl === HAWK;
    if (dives || seen < 2.5) {
      const o = drawing.project(n.owlX, n.owlY, n.owlZ), right = side(n, n.owlX, n.owlZ) >= 0;
      warn.style.left = (clamp(o.ahead ? o.x : right ? 2 : -2, -0.9, 0.9) + 1) * 50 + "%"; warn.style.top = (1 - clamp(o.ahead ? o.y : 0, -0.6, 0.8)) * 50 + "%";
      // The ring steps aside once the owl itself fills the view.
      warn.style.opacity = dives ? (o.ahead && Math.hypot(n.owlX - n.x, n.owlZ - n.z) < 9 ? 0.25 : 1) : 1 - seen / 2.5; warn.classList.toggle("dive", dives);
    } else warn.style.opacity = 0;
    if (clock > sayUntil) $("say").classList.remove("on");
    const age = n.time - pupAt, pup = $("pup");
    if (age > 2) { pup.style.opacity = 0; return; }
    const h = drawing.project(n.homeX, n.homeY, n.homeZ);
    let { x, y } = h;
    if (!h.ahead) { x = side(n, n.homeX, n.homeZ) >= 0 ? 2 : -2; y = 0; }
    pup.style.left = (clamp(x, -0.92, 0.92) + 1) * 50 + "%"; pup.style.top = (1 - clamp(y, -0.7, 0.8)) * 50 + "%";
    pup.style.opacity = 0.9 * (1 - age / 2); pup.style.transform = `scale(${0.5 + age * 0.6})`;
  }

  function frame(t) {
    const dt = clamp((t - last) / 1000, 0, 0.1); last = t; clock += dt;
    const n = core.night;
    if (mode === "fly") {
      left += dt;
      const [x, y, call] = steering();
      while (left >= DT && n.state === 0) { core.step(x, y, call, 1); left -= DT; react(n); }
      paint(n, DT - left, dt); hud(n);
      if (n.state !== 0) finish(n);
    } else if (mode === "title") paint(n, 0, dt);
    requestAnimationFrame(frame);
  }
  title();
  requestAnimationFrame(t => { last = t; frame(t); });
}
open().catch(e => { console.error(e); $("card").innerHTML = "<h1>Couldn't start</h1><p></p>"; $("card").querySelector("p").textContent = e.message; });
