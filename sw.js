// App-shell service worker for Reducktor

// Bump when any PRECACHE_URLS changes!
const VERSION = "1";
const CACHE_NAME = `reducktor-v${VERSION}`;

// App-shell files
const PRECACHE_URLS = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/fonts.css",
  "css/variables.css",
  "css/base.css",
  "css/ui.css",
  "js/main.js",
  "js/button.js",
  "js/sw-register.js",
  "vendor/compromise.js",
  "vendor/compromise-dates.min.js",
  "assets/favicon.svg",
  "assets/reducktor.svg",
  "assets/fontawesome/css/all.min.css",
  "assets/fontawesome/webfonts/fa-solid-900.woff2",
  "assets/fonts/syne-mono-latin.woff2",
  "assets/fonts/press-start-2p-latin.woff2",
  "assets/icons/icon-192.png",
  "assets/icons/icon-512.png",
  "assets/icons/maskable-192.png",
  "assets/icons/maskable-512.png",
];

// Builds cache
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

// Clear stale caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        // Delete all caches except current one
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Guard 1: only GET. POST/PUT etc. always go to the network untouched.
  if (request.method !== "GET") return;

  // Guard 2: only same-origin.
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navigations: serve the cached shell, refresh it in the background.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cached = await caches.match("index.html");

        try {
          // fetch by URL string: a fresh Request whose redirect mode IS
          // "follow", so a 301 from the dev server is followed normally.
          const response = await fetch(request.url);
          if (response.ok && response.type === "basic") {
            const copy = response.clone();
            const cache = await caches.open(CACHE_NAME);
            cache.put("index.html", copy); // background refresh
          }
          return cached || response;
        } catch {
          // offline: serve the shell, or the "./" precache entry as fallback
          return cached || (await caches.match("./"));
        }
      })(),
    );
    return;
  }

  // Static assets: cache-first, background refresh on top.
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (
            response.ok &&
            new URL(response.url || request.url).origin === self.location.origin
          ) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});
