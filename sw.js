// Keeps the whole game on the device, so it opens with no network. tools/deploy.sh fills in the two lines below.
const VERSION = "12-7cbe79a";
const FILES = ["v/12-7cbe79a/air.js","v/12-7cbe79a/bat.js","v/12-7cbe79a/bat.wasm","v/12-7cbe79a/core.js","v/12-7cbe79a/draw.js","v/12-7cbe79a/gl.js","v/12-7cbe79a/install.js","v/12-7cbe79a/light.js","v/12-7cbe79a/main.js","v/12-7cbe79a/milkyway.webp","v/12-7cbe79a/music.js","v/12-7cbe79a/owl.js","v/12-7cbe79a/photos.js","v/12-7cbe79a/photos/bark.webp","v/12-7cbe79a/photos/blades.webp","v/12-7cbe79a/photos/hazel.webp","v/12-7cbe79a/photos/heads.webp","v/12-7cbe79a/photos/litter.webp","v/12-7cbe79a/photos/maple.webp","v/12-7cbe79a/photos/meadow.webp","v/12-7cbe79a/photos/planks.webp","v/12-7cbe79a/photos/roof.webp","v/12-7cbe79a/pup.js","v/12-7cbe79a/screens.js","v/12-7cbe79a/sky.js","v/12-7cbe79a/sound.js","v/12-7cbe79a/sounds/crickets.mp3","v/12-7cbe79a/sounds/hawk.mp3","v/12-7cbe79a/sounds/owl-1.mp3","v/12-7cbe79a/sounds/owl-2.mp3","v/12-7cbe79a/sounds/owl-3.mp3","v/12-7cbe79a/sounds/thunder-1.mp3","v/12-7cbe79a/sounds/thunder-2.mp3","v/12-7cbe79a/stars.bin","v/12-7cbe79a/storm.js","v/12-7cbe79a/style.css","v/12-7cbe79a/world.js","app.webmanifest","icon.svg","icon-192.png",];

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
