const CACHE = "agentic-arena-journey-3";
const files = [
  "/",
  "/index.html",
  "/play.js",
  "/play.css",
  "/runtime.js",
  "/home.css",
  "/board.js",
  "/board.css",
  "/decks.js",
  "/decks.css",
  "/journey.js",
  "/engine.js",
  "/sound.js",
  "/overseers.webp",
  "/agents.webp",
  "/wardens.webp",
  "/vistas.webp",
  "/relics.webp",
  "/portraits.js",
  "/assets/card-art-engine.js",
  "/assets/card-illustration-core.js",
  "/sovereign.webp",
  "/table.jpg",
  "/card-back.jpg",
  "/manifest.webmanifest",
  "/icon-180.png",
  "/icon-192.png",
  "/icon-512.png",
  "/favicon.svg",
  "/data/card-art-catalog.json",
];
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        cache.addAll(
          files.map((path) => new Request(path, { cache: "reload" })),
        ),
      )
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name !== CACHE && /^agentic-arena-(duel|journey)-/.test(name))
          await caches.delete(name);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const { request } = event,
    url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const path = request.mode === "navigate" ? "/" : url.pathname;
  if (!files.includes(path)) return;
  event.respondWith(
    caches
      .open(CACHE)
      .then(async (cache) => (await cache.match(path)) || fetch(request)),
  );
});
