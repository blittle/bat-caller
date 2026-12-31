import { loadCore, OUT, INSIDE, HOME, SPENT, DAYLIGHT, CAUGHT, PERCHED, DIVING, LEAVING, HAWK, FOOLED, MOTH, LOUD_SLOTS } from "./core.js";
import { BARN } from "./world.js";
import { loadPhotos } from "./photos.js";
import { openDrawing } from "./draw.js";
import { openSound } from "./sound.js";
import { openStorm } from "./storm.js";
import { openScreens, factFor, drops } from "./screens.js";
import "./install.js";
import { openPup, PUP_NIGHT } from "./pup.js";
import { openSummer, LAST_SUMMER } from "./summer.js";
import { LAMPS, lampAt } from "./datacenter.js";

const $ = id => document.getElementById(id);
const DT = 1 / 60, DODGE = 0.9, PULSE = 2.4, LATE = 50;
const calm = matchMedia("(prefers-reduced-motion: reduce)"), coarse = matchMedia("(pointer: coarse)").matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const recall = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

async function open() {
  const [[reply, chart, photo], photos] = await Promise.all([Promise.all(["bat.wasm", "stars.bin", "milkyway.webp"].map(f => fetch(f))), loadPhotos()]);
  if (!chart.ok || !photo.ok) throw new Error("The star files are missing from the web folder.");
  if (!reply.ok) throw new Error("bat.wasm is missing. Build it first: see README.md.");
  const core = await loadCore(await reply.arrayBuffer());
  core.start(1);
  const drawing = openDrawing($("view"), core, photos, await chart.arrayBuffer(), await createImageBitmap(await photo.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" })), sound = openSound(), storm = openStorm(sound);
  let trees = core.trees();
  const wish = new URLSearchParams(location.search), asked = +wish.get("seed");
  if (wish.has("debug")) { window.batCore = core; window.batStorm = storm; } // for the page check in tools

  let mode = "title", linger = +recall("linger", 1) || 1, left = 0, last = 0, clock = 0;
  let was = null, look = null, told = new Set(), learned = new Set(recall("learned", "").split(",")), tipsOn = recall("tips", "1") === "1", quietNow = recall("muted", "0") === "1", sayUntil = 0, nextPup = 0, pupAt = -9, nights = 0, flashed = null, pulse = 0;
  const night = v => clamp(Math.round(+v) || 1, 1, PUP_NIGHT);
  let level = night(wish.get("night") ?? recall("night", 1)), reached = Math.max(level, night(recall("furthest", 1))), nextHoot = 0, hoots = -9, nextBlip = 0, nextNudge = 0, side0 = 1;

  let free = null; // the flight with the pup, on night 5
  let summer = null; // the hidden night after it
  const playing = () => mode === "fly" || mode === "film" || mode === "rest";

  // ---- Steering ----
  const keys = new Set(), mouse = { x: 0, y: 0, on: false, down: false }, touch = { id: null, x0: 0, y0: 0, x: 0, y: 0, call: false };
  const NAMES = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", Space: "call" };
  addEventListener("keydown", e => {
    if (e.code === "KeyM" && !e.repeat && !screens.busy) { hush(!quietNow); say(quietNow ? "Sound off" : "Sound on", 1.5); }
    if (e.code === "Escape" && !e.repeat && !screens.busy) { if (playing()) return pause(); if (mode === "pause") return resume(); if (teaching) return title(); }
    if ((e.code === "Enter" || (e.code === "Space" && teaching)) && !e.repeat && !playing() && !screens.busy && !e.target.closest?.("button, a, input")) { e.preventDefault(); return screens.enter(); }
    if (e.code === "KeyE" && !e.repeat && mode === "fly") diving = true;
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
    if (e.pointerType === "touch") { touch.id = e.pointerId; touch.x0 = e.clientX; touch.y0 = e.clientY; touch.x = touch.y = 0; buttons(true); }
    else if (e.button === 0) mouse.down = true;
    else if (e.button === 2) diving = true;
  });
  const lift = e => { if (e.pointerId === touch.id) { touch.id = null; touch.x = touch.y = 0; } if (e.pointerType !== "touch" && e.button !== 2) mouse.down = false; };
  addEventListener("pointerup", lift); addEventListener("pointercancel", lift);
  $("callButton").addEventListener("pointerdown", e => { e.preventDefault(); touch.call = true; });
  for (const t of ["pointerup", "pointercancel", "pointerleave"]) $("callButton").addEventListener(t, () => (touch.call = false));
  $("callButton").addEventListener("contextmenu", e => e.preventDefault());
  let leaving = false, diving = false;
  // Touch buttons. Dive is there only on the nights with an owl.
  const buttons = on => { on = on && core.night.state !== INSIDE && !free?.filming && !(summer?.over >= 0); $("callButton").hidden = !on; $("diveButton").hidden = !on || !core.night.owl; };
  $("diveButton").addEventListener("pointerdown", e => { e.preventDefault(); diving = true; });
  $("flyOut").addEventListener("click", () => (leaving = true));
  $("pauseButton").addEventListener("click", () => playing() && pause());
  addEventListener("contextmenu", e => { if (!e.target.closest("a")) e.preventDefault(); });
  const letGo = () => { diving = false; keys.clear(); mouse.down = false; touch.call = false; touch.id = null; touch.x = touch.y = 0; };
  addEventListener("blur", () => playing() && pause());
  document.addEventListener("visibilitychange", () => document.hidden && playing() && pause());
  const ease = (v, still = 0.06) => { const a = Math.max(0, Math.abs(v) - still) / 0.55; return Math.sign(v) * Math.min(1, a ** 1.4); };
  function steering() {
    const kx = keys.has("right") - keys.has("left"), ky = keys.has("up") - keys.has("down");
    const x = kx || (touch.id !== null ? touch.x : mouse.on ? ease(mouse.x) : 0), y = ky || (touch.id !== null ? touch.y : mouse.on ? ease(mouse.y, 0.25) : 0);
    return [x, y, keys.has("call") || mouse.down || touch.call || leaving];
  }

  // ---- Words ----
  function say(text, seconds = 5) { $("say").textContent = text; $("say").classList.add("on"); sayUntil = clock + seconds; }
  const once = (key, text, seconds) => { if (!told.has(key)) { told.add(key); say(text, seconds); } };
  // A tip teaches something once, ever. Turning tips on again in the settings starts them over.
  const tip = (key, text, seconds = 4) => { if (tipsOn && !free && !summer && !learned.has(key) && (key === "dodge" || core.night.owl !== DIVING)) { learned.add(key); keep("learned", [...learned].join(",")); say(text, seconds); } };
  const hush = off => { if (off !== quietNow) sound.mute(); quietNow = off; keep("muted", off ? "1" : "0"); };
  if (quietNow) sound.mute();
  const screens = openScreens({
    sound: { get: () => !quietNow, set: v => hush(!v) },
    tips: { get: () => tipsOn, set: v => { tipsOn = v; keep("tips", v ? "1" : "0"); if (v) { learned = new Set(); keep("learned", ""); } } },
    linger: { get: () => linger, set: v => { linger = v; keep("linger", v); } },
  }, coarse);
  const cover = () => { $("hud").hidden = true; buttons(false); };
  function title() {
    if (teaching) taught = teaching = false;
    endFlight(); letGo(); sound.rest(); storm.clear(); cover(); mode = "title"; look = null; flashed = null;
    screens.home({ level, open: reached, play: begin, pick: v => { level = v; keep("night", v); title(); } });
  }
  function pause() {
    letGo(); sound.rest(); storm.clear(); if (mode === "fly") paint(core.night, 0, 0); mode = "pause"; // never freeze on a flash
    cover(); screens.pause({ resume, home: title });
  }
  function resume() { sound.start(); show(); }
  function show() { screens.hide(); $("hud").hidden = false; buttons(coarse); left = 0; mode = free?.filming ? "film" : summer?.over >= 0 ? "rest" : "fly"; }
  // Night 1 opens with the controls, once each visit.
  let taught = false, teaching = false;
  function begin() {
    if (wish.get("ending") === "dark") { teaching = false; sound.start(); return dusk(); }
    if (level === PUP_NIGHT || wish.has("ending")) { teaching = false; sound.start(); return fly(); } // ?ending shows the end without winning
    endFlight();
    if (level === 1 && !taught) {
      taught = teaching = true; cover();
      screens.guide({ start: begin, home: title });
      return;
    }
    if (teaching) { learned.add("start"); keep("learned", [...learned].join(",")); }
    teaching = false;
    sound.start(); letGo(); mouse.on = false;
    const n = core.start(nights++ === 0 && asked ? asked : 1 + Math.floor(Math.random() * 4e9), level);
    trees = core.trees(); was = { ...n }; look = null; told = new Set(); nextPup = 12; pupAt = -9; nextHoot = 6; hoots = -9; nextBlip = 0; nextNudge = 0; storm.clear();
    leaving = false; $("barn").className = ""; $("hud").classList.remove("nursing");
    $("need").style.left = core.mark + "%"; showFeeds(n);
    show();
    $("say").classList.remove("on");
    tip("start", coarse ? "Drag to steer. Tap Ping to see." : "Mouse to steer. Space to ping.", 6);
  }
  const showFeeds = n => { const needs = core.feeds(n.level); $("feeds").innerHTML = drops(needs, n.feeds); $("feeds").setAttribute("aria-label", `Fed ${n.feeds} of ${needs}`); };
  // She lands, the pup drinks, and she rests until the player is ready to leave.
  function land(n, fed) {
    letGo(); leaving = false; $("say").classList.remove("on"); buttons(false);
    const needs = core.feeds(n.level), barn = $("barn");
    $("barnDrops").innerHTML = drops(needs, was.feeds);
    $("barnText").textContent = fed ? n.feeds >= needs ? "Your pup is full" : "Your pup is drinking" : "Not enough milk yet";
    barn.className = "on"; $("hud").classList.add("nursing");
    showFeeds(n);
    if (fed) { sound.pup(0, 1); void barn.offsetWidth; barn.querySelectorAll(".drop")[n.feeds - 1].classList.add("full"); }
  }
  function rested(n) {
    const needs = core.feeds(n.level);
    $("barn").classList.add("ready");
    $("barnText").textContent = n.feeds ? `Fed ${n.feeds} of ${needs}. Hunt for more.` : "Fill your energy to the mark.";
  }
  function launch() {
    leaving = false; look = null; $("barn").className = ""; $("hud").classList.remove("nursing"); buttons(coarse);
    nextPup = Math.max(nextPup, was.time + 8); nextNudge = 0;
  }
  /** Night 5: a short film, and a flight with the pup. Nothing can go wrong. */
  function fly() {
    letGo(); storm.clear();
    was = { ...core.start(1 + Math.floor(Math.random() * 4e9), PUP_NIGHT) }; trees = core.trees(); look = null; told = new Set(); leaving = false;
    nextPup = nextHoot = nextNudge = Infinity; pupAt = hoots = -9;
    const cry = p => sound.pup(side(core.night, p[0], p[2]), 0.7);
    free = openPup({ trees, barn: BARN, ground: core.ground, home: [was.homeX, was.homeY, was.homeZ], say, chirp: cry });
    $("barn").className = ""; $("hud").classList.remove("nursing"); $("hud").classList.add("free"); $("say").classList.remove("on");
    sound.lullaby(free.lead);
    dip(); show();
    // ?ending=45 skips the film and starts that many seconds into the flight.
    if (+wish.get("ending")) { free.cut(core.night, +wish.get("ending")); mode = "fly"; buttons(coarse); }
    if (wish.has("debug")) window.batPup = () => ({ t: free.time, at: free.at, seen: drawing.project(...free.at), calls: free.calls.map(c => +(core.night.time - c[7]).toFixed(1)), her: [core.night.x, core.night.y, core.night.z] });
  }
  /** Through black, for a cut. */
  function dip() { const v = $("veil"); v.style.transition = "none"; v.classList.add("on"); void v.offsetWidth; v.style.transition = ""; v.classList.remove("on"); }
  /** The night after the end: "Fly again" leads here, and nothing else does. It looks like night 1, until it doesn't. */
  function dusk() {
    endFlight(); letGo(); storm.clear(); mouse.on = false; cover(); mode = "wait"; screens.hide();
    const veil = $("veil"); veil.style.transition = "none"; veil.classList.add("on");
    const n = core.start(1 + Math.floor(Math.random() * 4e9), LAST_SUMMER);
    trees = core.trees(); was = { ...n }; look = null; told = new Set(); nextPup = 7; pupAt = hoots = -9; nextHoot = nextNudge = Infinity; leaving = false;
    // Building the changed valley takes a moment, so wait until the page is black.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (mode !== "wait") return;
      drawing.grow();
      summer = openSummer({ say, sound, side, pond: [25, 0, 30], middle: LAMPS[2] });
      $("barn").className = ""; $("hud").classList.remove("nursing", "free"); $("need").style.left = core.mark + "%"; showFeeds(n);
      dip(); show(); say("A new summer. Feed your pup", 4);
      if (wish.has("debug")) window.batSummer = () => ({ flood: summer?.flood, over: summer?.over, mode });
    }));
  }
  function gone() {
    letGo(); mode = "done"; cover(); $("veil").classList.remove("on"); $("hud").classList.remove("free"); sound.rest();
    screens.lost({ home: title });
  }
  function endFlight() { if (summer) { summer = null; sound.hushMains(); $("hud").classList.remove("free"); $("veil").classList.remove("on"); } if (!free) return; free = null; sound.hushTune(); $("hud").classList.remove("free"); $("veil").classList.remove("on"); }
  function flown() {
    letGo(); mode = "done"; cover();
    screens.done({
      head: "Your pup flew!", text: "You kept it fed, and it grew strong.", label: "Fly again", next: dusk, home: title,
      tally: [],
      fact: factFor({ turn: 0 }),
    });
  }
  function finish(n) {
    if (summer) { letGo(); sound.bump(); $("hud").classList.add("free"); $("lock").style.opacity = 0; $("say").classList.remove("on"); summer.rest(0); buttons(false); mode = "rest"; return; }
    letGo(); mode = "done"; storm.clear(); paint(n, 0, 0);
    const needs = core.feeds(n.level), fed = n.state === HOME && n.feeds >= needs;
    let head, text, label = "Try again";
    if (fed) sound.home(); else sound.lost();
    if (fed) {
      [head, text, label] = n.level < core.lastLevel ? ["Your pup is full", "It grows heavier each night.", "Next night"] : ["Your pup is strong", "Tonight it will fly.", "Fly with it"];
      level = n.level + 1; reached = Math.max(level, reached); keep("furthest", reached);
    } else if (n.state === HOME) [head, text] = ["Your pup is still hungry", n.feeds ? `Fed ${n.feeds} of ${needs}. Eat faster.` : "Fill your energy to the mark, then fly home."];
    else if (n.state === SPENT) [head, text] = ["Too tired to fly", "Eat sooner, and ping softly."];
    else if (n.state === DAYLIGHT) [head, text] = ["A hawk caught you", "Be home before sunrise."];
    else if (n.state === CAUGHT) [head, text] = ["The owl caught you", `Dodge it next time. ${coarse ? "Tap Dive" : "Press E"} when the ring turns red.`];
    if (fed) keep("night", level);
    cover();
    screens.done({
      head, text, label, next: begin, home: title,
      tally: [[n.midges, n.midges === 1 ? "midge" : "midges"], [n.moths, n.moths === 1 ? "moth" : "moths"], [n.warned, "heard you"]],
      fact: factFor({ hawk: n.state === DAYLIGHT, owl: n.state === CAUGHT, spent: n.state === SPENT, wet: n.level >= 4, turn: nights - 1 }),
    });
  }

  // ---- What happened since the last step ----
  const side = (n, x, z) => ((x - n.x) * -n.fz + (z - n.z) * n.fx) / Math.max(1, Math.hypot(x - n.x, z - n.z));
  function react(n) {
    if (n.state === INSIDE && was.state === OUT) land(n, n.feeds > was.feeds);
    if (n.state === INSIDE && n.rest < 0 && was.rest >= 0) rested(n);
    if (n.state === OUT && was.state === INSIDE) launch();
    if (n.quiet > was.quiet) sound.quiet(n.buzz);
    if (n.loud > was.loud) {
      const c = core.call((n.loud - 1) % LOUD_SLOTS), loudness = (c[6] - 16) / 34;
      const echoes = [...trees, { x: BARN.x, z: BARN.z }].map(t => ({ far: Math.hypot(t.x - n.x, t.z - n.z), pan: side(n, t.x, t.z), ahead: (t.x - n.x) * n.fx + (t.z - n.z) * n.fz }))
        .filter(e => e.far < c[6] && e.ahead > e.far * 0.4).sort((a, b) => a.far - b.far).slice(0, 5);
      sound.loud(loudness, echoes);
      if (n.loud === 6) tip("ghost", "Echoes show where it was");
      if (n.loud === 3) tip("hold", "Hold to hear farther");
      if (n.loud === 9) tip("soft", "Tap softly near moths");
    }
    if (n.target && n.lockUntil !== was.lockUntil) {
      lockFor = n.lockUntil - n.time; sound.lock(n.target === was.target);
      tip("lock", "Locked on. Keep pinging!");
    }
    if (n.midges > was.midges) { sound.midge(); }
    if (n.moths > was.moths) { sound.moth(); tip("moth", "A moth! A big meal"); }
    if (n.warned > was.warned) { sound.flutter(n.turn * 0.5); tip("warned", "It heard you. Ping again"); }
    if (n.bumps > was.bumps) { sound.bump(); tip("bump", "Bumps cost energy", 3); }
    if (n.energy < 15 && was.energy >= 15) say("Almost out of energy", 4);
    if (!free && n.time > core.length - LATE && was.time <= core.length - LATE) say("Sunrise is close", 5);
    if (n.rain > 0.15 && was.rain <= 0.15) say("Rain. Echoes are shorter", 4);
    if (n.rain < 0.15 && was.rain >= 0.15) say("The rain is passing", 3);
    if (storm.step(n.time, n.rain, Math.atan2(n.fx, n.fz))) tip("storm", "Count to the thunder: 3 seconds is 1 km", 5);
    if (n.time > core.length - 15 && was.time <= core.length - 15) say("Hawks are waking. Get inside!", 5);
    if (n.owl === HAWK && was.owl !== HAWK) { sound.hawk(side(n, n.owlX, n.owlZ)); say("Hawk! Get inside!", 5); }
    if (n.owl === DIVING && was.owl !== DIVING) { sound.swoop(side(n, n.owlX, n.owlZ)); say(coarse ? "Owl! Dive on red" : "Owl! Press E on red", 3); tip("dodge", coarse ? "Owl! Tap Dive when it turns red" : "Owl! Press E when the ring turns red", 5); }
    if (n.owl === DIVING && n.time >= nextBlip) {
      nextBlip = n.time + clamp(n.contact * 0.22, 0.09, 0.5);
      sound.danger(side(n, n.owlX, n.owlZ), clamp(1 - n.contact / 3.5, 0, 1));
      const ring = $("owl"); ring.classList.remove("blip"); void ring.offsetWidth; ring.classList.add("blip");
    }
    if (n.owl === DIVING && n.contact < DODGE && was.contact >= DODGE) navigator.vibrate?.(35);
    if (n.dodge > 0 && was.dodge <= 0) { side0 = Math.sign(n.slip); sound.dodge(side0 * 0.6); }
    if (n.strikes > was.strikes) { sound.bump(); say("Wing torn. One more kills you", 4); }
    else if (n.dodged > was.dodged) say(Math.hypot(n.homeX - n.x, n.homeZ - n.z) < 20 ? "Safe near the barn" : "It missed!", 2.5);
    if (n.owl === PERCHED && n.time > nextHoot) { nextHoot = n.time + 24; hoots = n.time; const far = Math.hypot(n.owlX - n.x, n.owlZ - n.z); sound.hoot(side(n, n.owlX, n.owlZ), clamp(1 - far / 150, 0.2, 1)); once("hoot", "An owl is watching", 4); }
    summer?.step(n, was);
    if (n.time > 24 && n.owl !== DIVING) tip("pond", "Most bugs fly near the pond", 5);
    if (n.milk && !was.milk) nextNudge = Math.min(nextNudge, n.time);
    // The first night keeps reminding her. Later nights say it once for each feed.
    if (n.milk && n.time >= nextNudge && n.owl !== DIVING) { nextNudge = n.level === 1 ? n.time + 14 : Infinity; say("Enough milk! Follow the blue marker home", 5); }
    if (n.time >= nextPup) {
      const far = Math.hypot(n.homeX - n.x, n.homeZ - n.z);
      nextPup = n.time + (n.time > core.length - LATE ? 4 : 8); pupAt = n.time;
      sound.pup(side(n, n.homeX, n.homeZ), clamp(1 - far / 170, 0.15, 1));
      tip("pup", "Your pup! The ring shows home", 5);
    }
    was = { ...n };
  }

  // ---- Drawing ----
  const echo = {}; let lockFor = 1;
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  function echoes(now, eye) {
    // In the floodlights she simply sees them.
    const seen = new Set();
    if (summer?.flood) for (let i = 0; i < core.maxInsects; i++) {
      const b = core.lit(i), bright = b ? Math.min(1, lampAt([b.x, b.y, b.z], summer.flood) * 0.9) : 0; if (bright < 0.12) continue;
      const far = Math.hypot(b.x - eye[0], b.y - eye[1], b.z - eye[2]), moth = b.kind === MOTH; seen.add(i);
      if (i !== core.night.target - 1) drawing.insect(b.x, b.y, b.z, 2 * Math.max(moth ? 0.2 : 0.07, far * (moth ? 0.009 : 0.005)), bright, moth ? 1 : 0, 0.62 + 0.38 * Math.sin(clock * (moth ? 26 : 40) + i * 2.1), Math.sin(i * 7.7) * 0.6);
    }
    // The one she is locked onto shows where it really is.
    const at = core.locked(), prey = core.night.target - 1;
    if (at) { const far = Math.hypot(...at.map((v, i) => v - eye[i])), moth = core.seen(prey, echo).kind === MOTH; drawing.insect(...at, 2.3 * Math.max(moth ? 0.24 : 0.1, far * (moth ? 0.015 : 0.0105)), 1, moth ? (echo.scared ? 2 : 1) : 0, 0.62 + 0.38 * Math.sin(clock * (moth ? 26 : 40)), Math.sin(prey * 7.7) * 0.6); }
    for (let i = 0; i < core.maxInsects; i++) {
      const s = core.seen(i, echo), age = now - s.at;
      if (age < 0 || age > 9 || seen.has(i) || (at && i === prey)) continue;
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
  /** Her loud calls and the pup's. */
  const heardBoth = () => [...Array.from({ length: LOUD_SLOTS }, (_, i) => core.call(i)), ...free.calls];
  const paintFilm = () => { const s = free.shot(); drawing.frame({ ...s, clock, flash: s.calls, rain: 0, wind: [0.2, 0.1], cloud: 0, still: calm.matches, linger: 1.8, glow: 0.8, bolt: [0, 0, 0, 0], dawn: 0 }); };
  function paint(n, back, dt) {
    let dir, p, breath = null, owl = null, flash = null;
    if (mode === "title") {
      const a = clock * 0.03 + 0.6;
      dir = unit([Math.sin(a), -0.02, Math.cos(a)]); p = [5, 5.5, -25];
      // Calls keep sounding out the valley behind the title. Each starts before the last has crumbled, so it is never black.
      if (!flashed) flashed = Array.from({ length: LOUD_SLOTS }, () => [0, 0, 0, 0, 0, 1, 0, -99]);
      if (clock - flashed[pulse % LOUD_SLOTS][7] > PULSE) flashed[++pulse % LOUD_SLOTS] = [...p, ...dir, 90, clock];
      flash = flashed;
    } else {
      const level = Math.sqrt(1 - n.climb * n.climb);
      dir = [n.fx * level, n.climb, n.fz * level];
      p = [n.x, n.y, n.z].map((v, i) => v - dir[i] * n.speed * back);
    }
    let goal = [dir[0], dir[1] * 0.75, dir[2]];
    if (free?.leaving) { const to = unit(free.at.map((v, i) => v - p[i])); to[1] = clamp(to[1] - 0.16, -0.1, 0.42); goal = unit(goal.map((v, i) => v + (to[i] - v) * free.leaving)); } // watch it go
    const k = look ? 1 - Math.exp(-dt * 6) : 1;
    look = unit(goal.map((v, i) => (look ? look[i] + (v - look[i]) * k : v)));
    let eye = p.map((v, i) => v - look[i] * 2.05 + (i === 1 ? 0.66 : 0));
    eye[1] = Math.max(eye[1], Math.max(0, core.ground(eye[0], eye[2])) + 0.35);
    let fwd = unit([look[0], look[1] - 0.09, look[2]]);
    const still = mode !== "title" && summer?.over >= 0;
    if (still) ({ eye, fwd } = summer.shot(p, eye, fwd));
    let right = unit(cross(fwd, [0, 1, 0])), up = cross(right, fwd);
    if (mode !== "title" && !calm.matches) eye.forEach((_, i) => (eye[i] -= right[i] * n.slip * 0.065 * Math.min(innerWidth / innerHeight, 1.8))); // the view trails a dodge, less on a narrow screen
    const sway = summer && !still && !calm.matches ? n.sick * 0.11 * Math.sin(clock * 1.15) : 0, roll = calm.matches || still ? 0 : n.turn * 0.1 + sway, c = Math.cos(roll), s = Math.sin(roll);
    [right, up] = [right.map((v, i) => v * c - up[i] * s), up.map((v, i) => v * c + right[i] * s)];
    let bat = null;
    if (mode !== "title") {
      const dr = unit(cross(dir, [0, 1, 0])), spin = n.dodge > 0 ? 1 - n.dodge / 0.45 : 0, tilt = n.turn * 0.55 + side0 * (calm.matches ? Math.sin(spin * Math.PI) * 0.6 : spin * spin * (3 - 2 * spin) * 2 * Math.PI), du = cross(dr, dir);
      const r2 = dr.map((v, i) => v * Math.cos(tilt) - du[i] * Math.sin(tilt));
      if (!free?.leaving) echoes(n.time, eye); // nothing else flies through the goodbye
      if (n.charge > 0) breath = { at: p.map((v, i) => v + dir[i] * 0.7), right: r2, up: cross(r2, dir), size: 0.45 + n.charge * 0.6, charge: n.charge };
      if (n.owl) {
        const hawk = n.owl === HAWK, sits = n.owl === PERCHED, v = [n.owlVx, n.owlVy, n.owlVz], at = [n.owlX, n.owlY, n.owlZ].map((x, i) => sits ? x : x - v[i] * back);
        // It glides down silently, and beats its wings only to climb away.
        owl = { at, dir: sits ? unit(p.map((x, i) => x - at[i])) : unit(v), perched: sits, hawk, beat: hawk ? 0.55 + 0.05 * Math.sin(clock * 9) : Math.sin(clock * (n.owl !== LEAVING ? 3 : 11)) * (n.owl !== LEAVING ? 0.18 : 0.8) };
      }
      // She works harder to climb, and half glides on the way down.
      beat += dt * (calm.matches ? 9 : 31 + 14 * n.climb); power += (clamp(1 + n.climb * 1.1, 0.4, 1.3) * (calm.matches ? 0.5 : 1) - power) * Math.min(1, dt * 5);
      bat = { at: p, dir, right: r2, up: cross(r2, dir), phase: beat, power: n.dodge > 0 ? 0.25 : power };
      if (summer && n.energy <= 0) { bat.power *= 0.45; if (still) { const rest = clamp(summer.over / 1.2, 0, 1); bat.power *= 1 - rest; bat.open = 1 - 0.8 * rest * rest * (3 - 2 * rest); } }
    }
    if (free) { drawing.frame({ eye, fwd, right, up, now: n.time, clock, bat, pup: free.pup(), breath: breath ?? free.ring(n.time, right, up), flash: heardBoth(), rain: 0, wind: [0.2, 0.1], cloud: 0, still: calm.matches, linger: 2.6, glow: 1.7, bolt: [0, 0, 0, 0], dawn: 0.12 * free.leaving }); return; }
    // Past sunrise the light comes up fast, to well above dawn's 1.
    const d = clamp((n.time - (core.length - LATE)) / LATE, 0, 1), day = clamp((n.time - core.length + 0.5) / 2.5, 0, 1);
    drawing.frame({ eye, fwd, right, up, now: flash ? clock : n.time, clock, bat, owl, breath, flash, late: mode !== "title" && !!summer, flood: mode === "title" ? 0 : summer?.flood ?? 0, rain: mode === "title" ? 0 : n.rain, wind: mode === "title" ? [0.3, 0.2] : [n.windX, n.windZ], cloud: mode === "title" ? 0 : n.level >= 4 ? 0.5 + 0.5 * n.rain : 0, still: calm.matches, linger: mode === "title" ? 2.6 : linger, glow: mode === "title" ? 2.4 : 1, bolt: mode === "title" ? [0, 0, 0, 0] : storm.light(n.time, calm.matches), dawn: mode === "title" ? 0 : d * d * (3 - 2 * d) + 2.4 * day * day * (3 - 2 * day) });
  }
  const meter = (id, v) => { v = String(Math.round(clamp(v, 0, 100))); if ($(id).getAttribute("aria-valuenow") !== v) $(id).setAttribute("aria-valuenow", v); };
  function guideHome(n, ready) {
    const mark = $("home"); mark.classList.toggle("on", ready);
    if (!ready) return;
    const h = drawing.project(n.homeX, n.homeY, n.homeZ), wide = 1 - 100 / innerWidth;
    const x = h.ahead ? h.x : side(n, n.homeX, n.homeZ) >= 0 ? 2 : -2, y = h.ahead ? h.y : 0, X = clamp(x, -wide, wide), Y = clamp(y, -0.35, 0.65);
    mark.style.left = (X + 1) * 50 + "%"; mark.style.top = (1 - Y) * 50 + "%";
    mark.classList.toggle("away", x !== X); mark.firstChild.style.transform = x < 0 ? "rotate(180deg)" : "";
    const far = Math.round(Math.hypot(n.homeX - n.x, n.homeZ - n.z)) + " m"; if (mark.lastChild.textContent !== far) mark.lastChild.textContent = far;
  }
  function hud(n) {
    const cost = n.charge > 0 ? core.cost(Math.max(0.1, n.charge)) : 0;
    $("energy").style.width = Math.max(0, n.energy - cost) + "%";
    $("cost").style.left = Math.max(0, n.energy - cost) + "%"; $("cost").style.width = Math.min(cost, n.energy) + "%";
    $("energyGauge").classList.toggle("low", n.energy < 15); $("energyGauge").classList.toggle("ready", !!n.milk); $("energyGauge").classList.toggle("sick", n.sick > 0);
    $("moon").style.left = Math.min(1, n.time / core.length) * 100 + "%";
    const late = n.time > core.length - LATE;
    $("sky").classList.toggle("late", late);
    meter("energyGauge", n.energy); meter("sky", n.time / core.length * 100);
    sound.weather(n.rain, Math.hypot(n.windX, n.windZ) / 1.5, clamp(1 - (core.length - n.time) / LATE, 0, 1), n.y, summer ? 0.3 : 1, summer ? summer.hum(n) : 0);
    const ring = $("lock"), prey = core.locked();
    if (prey) {
      const q = drawing.project(...prey), part = clamp((n.lockUntil - n.time) / lockFor, 0, 1);
      ring.style.left = (clamp(q.ahead ? q.x : side(n, prey[0], prey[2]) >= 0 ? 2 : -2, -0.95, 0.95) + 1) * 50 + "%"; ring.style.top = (1 - clamp(q.ahead ? q.y : 0, -0.9, 0.75)) * 50 + "%";
      ring.style.setProperty("--left", part * 360 + "deg"); ring.style.opacity = 1; ring.classList.toggle("fading", part < 0.35);
    } else ring.style.opacity = 0;
    const warn = $("owl"), seen = n.time - hoots;
    const dives = n.owl === DIVING || n.owl === HAWK;
    if (dives || seen < 2.5) {
      const o = drawing.project(n.owlX, n.owlY, n.owlZ), right = side(n, n.owlX, n.owlZ) >= 0;
      warn.style.left = (clamp(o.ahead ? o.x : right ? 2 : -2, -0.9, 0.9) + 1) * 50 + "%"; warn.style.top = (1 - clamp(o.ahead ? o.y : 0, -0.8, 0.72)) * 50 + "%";
      // The ring steps aside once the owl itself fills the view.
      warn.style.opacity = dives ? (o.ahead && Math.hypot(n.owlX - n.x, n.owlZ - n.z) < 9 ? 0.25 : 1) : 1 - seen / 2.5; warn.classList.toggle("dive", dives);
    } else warn.style.opacity = 0;
    const near = n.owl === DIVING && n.contact < 3, now = near && n.contact < DODGE, close = $("danger");
    if (near) {
      const at = drawing.project(n.x, n.y, n.z);
      close.style.left = (at.x + 1) * 50 + "%"; close.style.top = (1 - at.y) * 50 + "%"; close.style.transform = `scale(${1 + Math.max(0, n.contact - DODGE) * 1.3})`;
    }
    close.style.opacity = now ? 1 : near ? 0.75 : 0; close.classList.toggle("now", now);
    $("diveButton").classList.toggle("now", now); $("diveButton").classList.toggle("tired", n.dodge < 0);
    if (clock > sayUntil) $("say").classList.remove("on");
    const age = n.time - pupAt, pup = $("pup"), ready = n.state === OUT && (n.milk > 0 || n.time > core.length - 15);
    guideHome(n, ready);
    if (age > 2 || ready) { pup.style.opacity = 0; return; }
    const h = drawing.project(n.homeX, n.homeY, n.homeZ);
    let { x, y } = h;
    if (!h.ahead) { x = side(n, n.homeX, n.homeZ) >= 0 ? 2 : -2; y = 0; }
    pup.style.left = (clamp(x, -0.92, 0.92) + 1) * 50 + "%"; pup.style.top = (1 - clamp(y, -0.8, 0.72)) * 50 + "%";
    pup.style.opacity = 0.9 * (1 - age / 2); pup.style.transform = `scale(${0.5 + age * 0.6})`;
  }

  function frame(t) {
    const dt = clamp((t - last) / 1000, 0, 0.1); last = t; clock += dt;
    const n = core.night;
    if (mode === "fly") {
      left += dt;
      let [x, y, call] = steering();
      while (left >= DT && (n.state === OUT || n.state === INSIDE)) { if (free) [x, y] = free.follow(n) ?? [x, y]; core.step(x, y, call, 1, diving); diving = false; left -= DT; react(n); if (free && !free.step(n)) { flown(); break; } }
      paint(n, mode === "fly" ? DT - left : 0, dt); hud(n);
      if (n.state !== OUT && n.state !== INSIDE) finish(n);
    } else if (mode === "film") {
      const on = free.film(dt); paintFilm(); if (clock > sayUntil) $("say").classList.remove("on");
      if (free.time > free.ends - 0.35) $("veil").classList.add("on");
      if (!on) { free.cut(n); look = null; left = 0; mode = "fly"; buttons(coarse); $("veil").classList.remove("on"); }
    } else if (mode === "rest") {
      const now = summer.rest(dt); paint(n, 0, dt); if (clock > sayUntil) $("say").classList.remove("on");
      if (now) $("veil").classList.add("on");
      if (now === "done") gone();
    } else if (mode === "title") paint(n, 0, dt);
    requestAnimationFrame(frame);
  }
  title();
  requestAnimationFrame(t => { last = t; frame(t); });
}
open().catch(e => {
  console.error(e);
  const box = $("screen"); box.className = "home"; box.innerHTML = "<h1>Can't start</h1><section><p></p></section>"; box.querySelector("p").textContent = e.message;
});
