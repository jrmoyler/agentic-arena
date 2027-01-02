const CACHE = "agentic-arena-journey-6";
const files = [
  "/",
  "/index.html",
  "/play.js",
  "/replay.js",
  "/chapters.webp",
  "/play.css",
  "/runtime.js",
  "/home.css",
  "/board.js",
  "/board.css",
  "/decks.js",
  "/decks.css",
  "/art.css",
  "/frames.css",
  "/plates.js",
  "/art/0.webp",
  "/art/1.webp",
  "/art/2.webp",
  "/art/3.webp",
  "/art/4.webp",
  "/art/5.webp",
  "/art/6.webp",
  "/art/7.webp",
  "/art/8.webp",
  "/art/9.webp",
  "/art/10.webp",
  "/art/11.webp",
  "/art/12.webp",
  "/art/13.webp",
  "/art/14.webp",
  "/art/15.webp",
  "/art/16.webp",
  "/art/17.webp",
  "/art/18.webp",
  "/art/19.webp",
  "/art/20.webp",
  "/art/21.webp",
  "/art/22.webp",
  "/art/23.webp",
  "/art/24.webp",
  "/art/25.webp",
  "/art/26.webp",
  "/art/27.webp",
  "/art/28.webp",
  "/art/29.webp",
  "/art/30.webp",
  "/art/31.webp",
  "/art/32.webp",
  "/art/33.webp",
  "/art/34.webp",
  "/art/35.webp",
  "/art/36.webp",
  "/art/37.webp",
  "/art/38.webp",
  "/art/39.webp",
  "/art/40.webp",
  "/art/41.webp",
  "/art/42.webp",
  "/art/43.webp",
  "/art/44.webp",
  "/art/45.webp",
  "/art/46.webp",
  "/art/47.webp",
  "/art/48.webp",
  "/art/49.webp",
  "/art/50.webp",
  "/art/51.webp",
  "/art/52.webp",
  "/art/53.webp",
  "/art/54.webp",
  "/art/55.webp",
  "/art/56.webp",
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
