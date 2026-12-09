const CACHE = "kantou-static-v2";

const STATIC_FILES = [
  "/kantou-192.png",
  "/kantou-512.png",
  "/kantou-maskable.png",
  "/kantou-icon.svg"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE).then(cache =>
      Promise.allSettled(
        STATIC_FILES.map(path => cache.add(path))
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key =>
            key.startsWith("kantou-static-") &&
            key !== CACHE
          )
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);

  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin
  ) return;

  // Never cache rooms, APIs, authentication or playback data.
  if (!STATIC_FILES.includes(url.pathname)) return;

  event.respondWith(
    caches.match(request).then(cached =>
      cached || fetch(request)
    )
  );
});
