// Keeps the whole game on the device, so it opens with no network. tools/deploy.sh fills in the two lines below.
const VERSION = "13-50e5c6f";
const FILES = ["v/13-50e5c6f/air.js","v/13-50e5c6f/bat.js","v/13-50e5c6f/bat.wasm","v/13-50e5c6f/core.js","v/13-50e5c6f/draw.js","v/13-50e5c6f/gl.js","v/13-50e5c6f/install.js","v/13-50e5c6f/light.js","v/13-50e5c6f/main.js","v/13-50e5c6f/milkyway.webp","v/13-50e5c6f/music.js","v/13-50e5c6f/owl.js","v/13-50e5c6f/photos.js","v/13-50e5c6f/photos/bark.webp","v/13-50e5c6f/photos/blades.webp","v/13-50e5c6f/photos/hazel.webp","v/13-50e5c6f/photos/heads.webp","v/13-50e5c6f/photos/litter.webp","v/13-50e5c6f/photos/maple.webp","v/13-50e5c6f/photos/meadow.webp","v/13-50e5c6f/photos/planks.webp","v/13-50e5c6f/photos/roof.webp","v/13-50e5c6f/pup.js","v/13-50e5c6f/screens.js","v/13-50e5c6f/sky.js","v/13-50e5c6f/sound.js","v/13-50e5c6f/sounds/crickets.mp3","v/13-50e5c6f/sounds/hawk.mp3","v/13-50e5c6f/sounds/owl-1.mp3","v/13-50e5c6f/sounds/owl-2.mp3","v/13-50e5c6f/sounds/owl-3.mp3","v/13-50e5c6f/sounds/thunder-1.mp3","v/13-50e5c6f/sounds/thunder-2.mp3","v/13-50e5c6f/stars.bin","v/13-50e5c6f/store.js","v/13-50e5c6f/storm.js","v/13-50e5c6f/style.css","v/13-50e5c6f/summer.js","v/13-50e5c6f/world.js","app.webmanifest","icon.svg","icon-192.png",];

const MINE = "bat-caller ", CACHE = MINE + VERSION, HOME = new URL("./", location).href; // other games share this site's caches

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll([new Request("./", { cache: "reload" }), ...FILES])));
});
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(MINE) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

/** The newest page if the network answers soon, or else the one kept here. Each page names the folder of its own version. */
async function page(request) {
  const kept = await caches.match(HOME, { cacheName: CACHE });
  if (!kept) return fetch(request);
  const late = new Promise(done => setTimeout(done, 3000, kept));
  return Promise.race([fetch(request).then(r => (r.ok ? r : kept), () => kept), late]);
}
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (e.request.mode === "navigate") { if (url.origin + url.pathname === HOME) e.respondWith(page(e.request)); return; }
  e.respondWith(caches.match(e.request, { cacheName: CACHE }).then(r => r || fetch(e.request)));
});
