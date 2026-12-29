const CACHE_NAME = "Julio-carneiro-app-v59";

const FILES_TO_CACHE = [
  "./",
  "./index.html",
  "./style.css",
  "./script.js",
  "./manifest.json",
  "./cbo.json",
  "./logo-jc.svg",
  "./logo-julio.png",
  "./logo-original-branca.webp",
  "./logo-julio.svg",
  "./logo-julio-oficial.jpg",
  "./icons/icon-192.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.svg"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(FILES_TO_CACHE.map(function(file){return cache.add(file).catch(function(error){console.warn("Cache ignorado:",file,error);});}));
    })
  );

  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (key) {
            return key !== CACHE_NAME;
          })
          .map(function (key) {
            return caches.delete(key);
          })
      );
    })
  );

  self.clients.claim();
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);

  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then(function (cachedFile) {
      return cachedFile || fetch(event.request);
    })
  );
});