// App-shell service worker for Reducktor

const VERSION = "1";
const CACHE_NAME = `reducktor-v${VERSION}`;

// App-shell files
const PRECACHE_FILES = [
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
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_FILES))
      .then(() => self.skipWaiting()),
  );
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
