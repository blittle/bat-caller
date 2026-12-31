// The words and the panels: home, pause, the end of a night, and the two sheets.
// Keep every line short. Sources and credits live in the "Real bats" sheet.
import { installer } from "./install.js";
const $ = id => document.getElementById(id);

const svg = body => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
const DROP = "M12 2.5c4 5 6.5 8.3 6.5 12a6.5 6.5 0 0 1-13 0c0-3.7 2.5-7 6.5-12z";
/** One drop for each feed the night needs. The first `full` of them are filled. */
export const drops = (needs, full) => Array.from({ length: needs }, (_, i) => `<svg class="drop${i < full ? " full" : ""}" viewBox="0 0 24 24" aria-hidden="true"><path d="${DROP}"/><path class="milk" d="${DROP}"/></svg>`).join("");
export const ICONS = {
  gear: svg('<path d="M4 7h9m5 0h2M4 17h2m5 0h9"/><circle cx="15.5" cy="7" r="2.5"/><circle cx="8.5" cy="17" r="2.5"/>'),
  book: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/>'),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  get: svg('<path d="M12 4v11M7.5 11l4.5 4.500 4.500-4.500M5 19.500h14"/>'),
  share: svg('<path d="M12 15V3.500M8 7l4-3.800L16 7M8 10.500H5.500V20.500h13V10.500H16"/>'),
  add: svg('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.500v7M8.500 12h7"/>'),
  lamp: svg('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900V15h7v-1.100A6 6 0 0 0 12 3z"/>'),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300l1.800 1.800M16.900 16.900l1.800 1.800M5.300 18.700l1.800-1.800M16.900 7.100l1.800-1.800"/>'),
  poison: svg('<path d="M10 3h4M11 3v5l-5 9.500A2.400 2.400 0 0 0 8.100 21h7.800a2.400 2.400 0 0 0 2.100-3.500L13 8V3M8 15h8"/>'),
  out: svg('<path d="M8 16 16 8M9.5 8H16v6.5"/>'),
};

// What each night adds. The rules for them are in src/weather.blood and src/owl.blood.
export const NIGHTS = [
  ["Calm", "Fill your energy to the mark, then fly home."],
  ["Hungry pup", "Feed your pup twice before sunrise."],
  ["The owl", "Dodge the owl. Feed your pup twice."],
  ["Owl and rain", "Eat before the rain. Feed your pup twice."],
  ["First flight", "Your pup is ready. Fly with it."],
];

const FACTS = {
  raptor: ["143 kinds of raptor hunt bats by day.", "https://hal.science/hal-01531603"],
  owl: ["Owls can't hear a bat's high calls. They hunt bats by sight."],
  wet: ["Wet fur can double the energy a bat needs to fly.", "https://royalsocietypublishing.org/doi/10.1098/rsbl.2011.0313"],
  loud: ["Normal calls cost a flying bat almost nothing.", "https://www.nature.com/articles/350421a0"],
  louder: ["Very loud calls do cost energy.", "https://link.springer.com/article/10.1038/s41559-020-1249-8"],
  moth: ["Some moths hear bats from 30 meters away.", "https://pubmed.ncbi.nlm.nih.gov/20727755/"],
  pup: ["A little brown bat raises one pup a year. It flies at about three weeks.", "https://animaldiversity.org/accounts/Myotis_lucifugus"],
  nurse: ["Mothers often come home in the night to nurse."],
};
const HELP = ["Turn off outdoor lights at night", "Point the lights you need at the ground", "Use fewer insect poisons", "Protect ponds and streams"];
const WHY = [
  ["In one study, little brown bats came on 65% of dark nights, but on 14% of lit nights.", "https://pmc.ncbi.nlm.nih.gov/articles/PMC8131776/"],
  ["In western North America, fewer bats have young in hot, dry years.", "https://doi.org/10.1890/09-0091.1"],
  ["In a lab, an insect poison made big brown bats shake and fly badly.", "https://doi.org/10.1007/s00244-016-0307-3"],
];
const CREDITS = [
  ["Milky Way", "NASA/Goddard, with ESA Gaia data", "https://svs.gsfc.nasa.gov/4851"],
  ["Stars", "Yale Bright Star Catalog", "http://tdc-www.harvard.edu/catalogs/bsc5.html"],
  ["Photos", "ambientCG", "https://ambientcg.com"],
  ["Photos", "Poly Haven", "https://polyhaven.com"],
  ["Crickets", "ellie.vanderlip", "https://freesound.org/s/704381/"],
  ["Owl", "Sclolex", "https://freesound.org/s/363472/"],
  ["Hawk", "1888software", "https://freesound.org/s/575524/"],
  ["Thunder", "bajko", "https://freesound.org/s/399656/"],
  ["Thunder", "BlueDelta", "https://freesound.org/s/446753/"],
];

/** One fact that fits how the night went. */
export function factFor({ hawk, owl, spent, wet, turn }) {
  if (hawk) return FACTS.raptor[0];
  if (owl) return FACTS.owl[0];
  if (spent) return (wet ? FACTS.wet : FACTS.louder)[0];
  const rest = [FACTS.pup, FACTS.moth, FACTS.nurse, FACTS.loud];
  return rest[turn % rest.length][0];
}

const controls = touch => `<dl>${(touch
  ? [["Steer", "Drag"], ["Ping", "Tap Ping"], ["Hear farther", "Hold Ping"], ["Dodge the owl", "Tap Dive"]]
  : [["Steer", "Mouse or arrows"], ["Ping", "Space or click"], ["Hear farther", "Hold"], ["Dodge the owl", "E or right-click"], ["Mute", "M"]]).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>`;

const key = (...names) => names.map(n => `<kbd>${n}</kbd>`).join("");
const lesson = touch => (touch
  ? [[key("Drag"), "Steer"], [key("Ping"), "See, and lock onto bugs"], [`Hold ${key("Ping")}`, "Hear farther"], [key("Dive"), "Dodge owls, later on"]]
  : [[`Mouse or ${key("←", "→")}`, "Steer"], [key("Space"), "See, and lock onto bugs"], [`Hold ${key("Space")}`, "Hear farther"], [key("E"), "Dodge owls, later on"]])
  .map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("");

/** `settings` holds sound, tips and linger, each { get, set }. */
export function openScreens(settings, touch) {
  const screen = $("screen"), sheet = $("sheet");
  let main = null;
  function show(kind, html, actions) {
    screen.className = kind; screen.innerHTML = html;
    for (const [id, f] of Object.entries(actions)) $(id).onclick = f;
    main = $("go"); screen.hidden = false; screen.removeAttribute("aria-busy");
    // Focus the panel, not a button: she may still be holding Space to ping.
    screen.focus({ preventScroll: true });
  }
  const corner = `<nav><button class="icon" id="facts" aria-label="Real bats">${ICONS.book}</button><button class="icon" id="prefs" aria-label="Settings">${ICONS.gear}</button></nav>`;
  const tools = { facts: openFacts, prefs: openPrefs };

  function openSheet(name, body) {
    sheet.innerHTML = `<header><h2>${name}</h2><button class="icon" id="shut" aria-label="Close">${ICONS.close}</button></header><div class="body" tabindex="-1" autofocus>${body}</div>`;
    $("shut").onclick = () => sheet.close();
    sheet.showModal();
  }
  sheet.addEventListener("click", e => { if (e.target === sheet) sheet.close(); });

  function openPrefs() {
    const flip = (id, label, on) => `<label class="line"><span>${label}</span><input type="checkbox" role="switch" id="${id}"${on ? " checked" : ""}></label>`;
    openSheet("Settings", `<div class="group">${flip("sound", "Sound", settings.sound.get())}${flip("tips", "Tips", settings.tips.get())}${document.fullscreenEnabled ? flip("full", "Full screen", !!document.fullscreenElement) : ""}
      ${installer.ready ? `<button class="line" id="install"><span>Install the app</span></button>` : ""}<div class="line" role="radiogroup" aria-label="Echoes last"><span>Echoes last</span><div class="choice">${[[0.6, "Short"], [1, "Normal"], [2.2, "Long"]].map(([v, t]) => `<label><input type="radio" name="linger" value="${v}"${settings.linger.get() === v ? " checked" : ""}><span>${t}</span></label>`).join("")}</div></div></div>`);
    if ($("install")) $("install").onclick = () => { sheet.close(); installer.ask(); };
    $("sound").onchange = e => settings.sound.set(e.target.checked);
    $("tips").onchange = e => settings.tips.set(e.target.checked);
    for (const r of sheet.querySelectorAll("[name=linger]")) r.onchange = () => settings.linger.set(+r.value);
    if ($("full")) $("full").onchange = async e => { const box = e.target; try { await (box.checked ? document.documentElement.requestFullscreen() : document.exitFullscreen()); } catch { box.checked = !!document.fullscreenElement; } };
  }
  document.addEventListener("fullscreenchange", () => { if ($("full")) $("full").checked = !!document.fullscreenElement; });

  /** Phones get a button on the home screen. Other devices find it in the settings. */
  const offerApp = () => { const b = $("get"); if (b) b.hidden = !(touch && (installer.ready || installer.byHand)); };
  installer.watch(offerApp);
  function getApp() {
    if (installer.ready) return installer.ask();
    openSheet("Install the app", `<div class="group"><div class="line">${ICONS.share}<span>Tap Share in your browser</span></div><div class="line">${ICONS.add}<span>Tap Add to Home Screen</span></div></div>`);
  }

  function openFacts() {
    const link = (url, a, b = "") => `<a class="line" href="${url}" target="_blank" rel="noopener"><span>${a}</span>${b ? `<small>${b}</small>` : ""}${ICONS.out}</a>`;
    openSheet("Real bats", `<div class="group">${Object.values(FACTS).map(([t, url]) => url ? link(url, t) : `<div class="line"><span>${t}</span></div>`).join("")}</div>
      <h3>Changed for the game</h3><div class="group"><div class="line"><span>Distances, energy and the length of the night</span></div><div class="line"><span>Calls are lowered so you can hear them</span></div><div class="line"><span>Moths only turn. Real ones also dive</span></div><div class="line"><span>The owl hoots more, to warn you</span></div></div>
      <h3>Source code</h3><div class="group">${link("https://github.com/blittle/bat-caller", "See how it is made", "GitHub")}</div>
      <h3>Credits</h3><div class="group">${CREDITS.map(([a, b, url]) => link(url, a, b)).join("")}</div>`);
  }

  // The hidden last night. Its facts and sources stay here, so the "Real bats" sheet doesn't give it away.
  function openHelp() {
    const link = (url, a, b = "") => `<a class="line" href="${url}" target="_blank" rel="noopener"><span>${a}</span>${b ? `<small>${b}</small>` : ""}${ICONS.out}</a>`;
    openSheet("Help real bats", `<div class="group">${HELP.map(t => `<div class="line"><span>${t}</span></div>`).join("")}${link("https://www.nps.gov/subjects/bats/conservation-at-home.htm", "More ways to help", "Park Service")}</div>
      <h3>What we know</h3><div class="group">${WHY.map(([t, url]) => link(url, t)).join("")}</div>`);
  }

  return {
    get busy() { return sheet.open; },
    hide() { screen.hidden = true; document.activeElement?.blur(); },
    /** Enter does the main thing, unless a button is already chosen. */
    enter() { if (!screen.hidden && !sheet.open) main?.click(); },
    home({ level, open, play, pick }) {
      const [name, goal] = NIGHTS[level - 1];
      show("home", `<button class="get" id="get" hidden>${ICONS.get}Install app</button>${corner}<h1>Bat caller</h1><section><div class="nights" role="group" aria-label="Night">${NIGHTS.map((_, i) => `<button data-night="${i + 1}" aria-label="Night ${i + 1}"${i + 1 === level ? ' aria-pressed="true"' : ""}${i < open ? "" : " disabled"}>${i + 1}</button>`).join("")}</div><h2>${name}</h2><p>${goal}</p><button class="main" id="go">Fly</button></section>`, { ...tools, go: play, get: getApp });
      offerApp();
      for (const b of screen.querySelectorAll("[data-night]")) b.onclick = () => pick(+b.dataset.night);
    },
    /** Before the first night: how to fly, and what to do. */
    guide({ start, home }) {
      show("panel", `${corner}<section><h1>How to fly</h1><dl class="lesson">${lesson(touch)}</dl><p class="goal">Eat bugs until your energy reaches the mark. Then fly home to your pup.</p><button class="main" id="go">Start</button><button class="plain" id="leave">Home</button></section>`, { ...tools, go: start, leave: home });
    },
    pause({ resume, home }) {
      show("panel", `${corner}<section><h1>Paused</h1>${controls(touch)}<button class="main" id="go">Resume</button><button class="plain" id="leave">Home</button></section>`, { ...tools, go: resume, leave: home });
    },
    /** The end of the hidden night: one line for each cause, and a way to help. */
    lost({ home }) {
      const row = (icon, name, text) => `<li>${icon}<span><b>${name}</b>${text}</span></li>`;
      show("panel", `<section class="causes"><h1>Your pup is still waiting</h1><ul>${row(ICONS.lamp, "Light at night", "Bright lights drive bats from the places where they feed.")}${row(ICONS.sun, "A hotter climate", "In dry years, water goes and fewer bats have young.")}${row(ICONS.poison, "Pesticides", "Poison kills insects, and harms the bats that eat them.")}</ul><button class="main" id="go">Try to change it</button><button class="plain" id="leave">Home</button></section>`, { go: openHelp, leave: home });
    },
    done({ head, text, tally, fact, label, next, home }) {
      show("panel", `${corner}<section><h1>${head}</h1><p>${text}</p>${tally.length ? `<ul class="tally">` : ""}${tally.map(([v, t]) => `<li><b>${v}</b>${t}</li>`).join("")}${tally.length ? "</ul>" : ""}<p class="fact">${fact}</p><button class="main" id="go">${label}</button><button class="plain" id="leave">Home</button></section>`, { ...tools, go: next, leave: home });
    },
  };
}
