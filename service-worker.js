const CACHE_NAME = "Julio-carneiro-app-v64";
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

self.addEventListener("install", function(event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      return cache.addAll(FILES_TO_CACHE.map(function(path) {
        return new Request(path, { cache: "reload" });
      })).catch(function(error) {
        console.warn("Falha ao pré-carregar cache:", error);
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(keys.filter(function(key) {
        return key !== CACHE_NAME;
      }).map(function(key) {
        return caches.delete(key);
      }));
    }).then(function() {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function(event) {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Sempre tenta a versão publicada primeiro, evitando servir telas antigas.
  if (event.request.mode === "navigate") {
    event.respondWith(fetch(event.request).catch(function() {
      return caches.match("./index.html");
    }));
    return;
  }

  event.respondWith(fetch(event.request).then(function(response) {
    if (response && response.ok) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(function(cache) {
        cache.put(event.request, copy);
      });
    }
    return response;
  }).catch(function() {
    return caches.match(event.request);
  }));
});
