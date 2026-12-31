// Keeps the whole game on the device, so it opens with no network. tools/deploy.sh fills in the two lines below.
const VERSION = "";
const FILES = [];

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
