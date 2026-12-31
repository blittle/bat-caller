// Keeps the whole game on the device, so it opens with no network. tools/deploy.sh fills in the two lines below.
const VERSION = "11-85fa020";
const FILES = ["v/11-85fa020/air.js","v/11-85fa020/bat.js","v/11-85fa020/bat.wasm","v/11-85fa020/core.js","v/11-85fa020/draw.js","v/11-85fa020/gl.js","v/11-85fa020/install.js","v/11-85fa020/light.js","v/11-85fa020/main.js","v/11-85fa020/milkyway.webp","v/11-85fa020/owl.js","v/11-85fa020/photos.js","v/11-85fa020/photos/bark.webp","v/11-85fa020/photos/blades.webp","v/11-85fa020/photos/hazel.webp","v/11-85fa020/photos/heads.webp","v/11-85fa020/photos/litter.webp","v/11-85fa020/photos/maple.webp","v/11-85fa020/photos/meadow.webp","v/11-85fa020/photos/planks.webp","v/11-85fa020/photos/roof.webp","v/11-85fa020/screens.js","v/11-85fa020/sky.js","v/11-85fa020/sound.js","v/11-85fa020/sounds/crickets.mp3","v/11-85fa020/sounds/hawk.mp3","v/11-85fa020/sounds/owl-1.mp3","v/11-85fa020/sounds/owl-2.mp3","v/11-85fa020/sounds/owl-3.mp3","v/11-85fa020/sounds/thunder-1.mp3","v/11-85fa020/sounds/thunder-2.mp3","v/11-85fa020/stars.bin","v/11-85fa020/storm.js","v/11-85fa020/style.css","v/11-85fa020/world.js","app.webmanifest","icon.svg","icon-192.png",];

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
