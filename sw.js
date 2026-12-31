// Keeps the whole game on the device, so it opens with no network. tools/deploy.sh fills in the two lines below.
const VERSION = "14-f9391b5";
const FILES = ["v/14-f9391b5/air.js","v/14-f9391b5/bat.js","v/14-f9391b5/bat.wasm","v/14-f9391b5/core.js","v/14-f9391b5/datacenter.js","v/14-f9391b5/draw.js","v/14-f9391b5/gl.js","v/14-f9391b5/install.js","v/14-f9391b5/light.js","v/14-f9391b5/main.js","v/14-f9391b5/milkyway.webp","v/14-f9391b5/music.js","v/14-f9391b5/owl.js","v/14-f9391b5/photos.js","v/14-f9391b5/photos/bark.webp","v/14-f9391b5/photos/blades.webp","v/14-f9391b5/photos/hazel.webp","v/14-f9391b5/photos/heads.webp","v/14-f9391b5/photos/litter.webp","v/14-f9391b5/photos/maple.webp","v/14-f9391b5/photos/meadow.webp","v/14-f9391b5/photos/planks.webp","v/14-f9391b5/photos/roof.webp","v/14-f9391b5/pup.js","v/14-f9391b5/screens.js","v/14-f9391b5/sky.js","v/14-f9391b5/sound.js","v/14-f9391b5/sounds/crickets.mp3","v/14-f9391b5/sounds/hawk.mp3","v/14-f9391b5/sounds/owl-1.mp3","v/14-f9391b5/sounds/owl-2.mp3","v/14-f9391b5/sounds/owl-3.mp3","v/14-f9391b5/sounds/thunder-1.mp3","v/14-f9391b5/sounds/thunder-2.mp3","v/14-f9391b5/stars.bin","v/14-f9391b5/storm.js","v/14-f9391b5/style.css","v/14-f9391b5/summer.js","v/14-f9391b5/world.js","app.webmanifest","icon.svg","icon-192.png",];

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
