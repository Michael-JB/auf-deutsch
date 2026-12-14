// Service worker: makes the app work offline.
//
// Strategy: network first, cache as fallback. When online you always get the
// latest version from GitHub Pages (no version numbers to bump); when offline
// the last fetched copy is served. GitHub API calls are never cached.

const CACHE = "auf-deutsch";
const SHELL = [
  "./", "index.html", "app.css", "manifest.webmanifest", "data/words.json", "data/sentences.json", "data/topics.json",
  "icons/icon.svg", "icons/apple-touch-icon.png",
  "src/app.js", "src/cards.js", "src/conjugate.js", "src/dom.js", "src/fsrs.js", "src/icons.js", "src/model.js", "src/motion.js",
  "src/stats.js", "src/store.js", "src/sync.js", "src/time.js",
  "src/views/practise.js", "src/views/progress.js",
  "src/views/settings.js", "src/views/words.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        if (response.ok) caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true })),
  );
});
