/* Offline cache for the RideRefine shell. Bump VERSION on every release. */
const VERSION = "rr-v3.1.0";
const SHELL = ["./", "index.html", "styles.css", "seed.js", "app.js", "pm.css", "manifest.webmanifest", "privacy.html", "fonts/bigshoulders.woff2", "fonts/instrumentsans.woff2", "pm.html", "pm.js", "trails.svg",
  "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/favicon-32.png", "icons/apple-touch-icon.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return; // never cache third-party or write requests
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request).then(m => m || caches.match("index.html"))));
});
