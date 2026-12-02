/* global SHELL_VERSION, SHELL_PATHS */
const cachePrefix = "elevatorfinder-shell-";
const cacheName = cachePrefix + SHELL_VERSION;
const shellPaths = new Set(SHELL_PATHS);

self.addEventListener("install", (event) => {
  const requests = SHELL_PATHS.map((path) => new Request(path, { cache: "reload" }));
  event.waitUntil(caches.open(cacheName)
    .then((cache) => cache.addAll(requests))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(Promise.all([
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key.startsWith(cachePrefix) && key !== cacheName)
        .map((key) => caches.delete(key)),
    )),
    self.clients.claim(),
  ]));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const scopePath = new URL(self.registration.scope).pathname;
  const isAppLaunch = request.mode === "navigate" && (url.pathname === scopePath || url.pathname === `${scopePath}index.html`);
  const path = isAppLaunch ? `${scopePath}index.html` : url.pathname;
  if (!shellPaths.has(path)) return;

  event.respondWith(caches.open(cacheName)
    .then((cache) => cache.match(path))
    .then((cached) => cached || fetch(request)));
});
