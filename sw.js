// Offline support and updates.
// VERSION is stamped by release.mjs, so this file changes whenever the site changes.
// That is what tells a phone a new version exists.
const VERSION = "e5d27a55f1";
const CACHE = "washcycles-" + VERSION;
const FILES = ["./", "index.html", "styles.css", "app.js", "engine.js", "guides.js", "tour.js", "version.js", "suggestions.json",
  "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "icons/favicon-32.png"];

// No skipWaiting() on install: the page decides when to switch, so an update never
// swaps files out from under someone halfway through using the app.
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))));
});
self.addEventListener("message", (e) => { if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.endsWith("/version.json")) return; // always ask the network
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).catch(() => (req.mode === "navigate" ? caches.match("index.html") : Response.error()))));
});
