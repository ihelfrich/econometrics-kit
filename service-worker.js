const CACHE_PREFIX =
  "stataverse:" + new URL(self.registration.scope).pathname + ":";
const REGISTERED_PATH = new URL(self.registration.scope).pathname;
const LEGACY_BASE = ["/STATAverse/", "/learn/stata/"].find(
  (base) => base === REGISTERED_PATH,
);
const LEGACY_SCOPE = Boolean(LEGACY_BASE);
const CACHE_NAME = CACHE_PREFIX + "v54";
const CORE_ASSETS = [
  "index.html",
  "Learn/",
  "Labs/",
  "Labs/Regression/",
  "Labs/Inference/",
  "Labs/Data/",
  "Labs/IV/",
  "Labs/Project/",
  "assets/css/project-lab.css",
  "assets/css/iv.css",
  "assets/js/iv-lab.js",
  "assets/js/iv-project-ui.js",
  "assets/js/iv-investigation-ui.js",
  "MethodLab/",
  "assets/css/method-lab.css",
  "assets/js/method-lab.js",
  "CodeLibrary/",
  "assets/css/worked-reader.css",
  "assets/js/worked-reader.js",
  "assets/css/data-lab.css",
  "assets/js/data-lab.js",
  "assets/css/inference.css",
  "assets/js/inference-lab.js",
  "assets/js/inference-worker.js",
  "assets/css/labs.css",
  "assets/css/design-tokens.css",
  "assets/js/regression-lab.js",
  "assets/css/learn.css",
  "assets/css/home.css",
  "assets/css/site.css",
  "assets/js/learn.js",
  "assets/js/practice-worker.js",
  "ScriptLibrary/builder.html",
  "assets/css/do-builder.css",
  "assets/js/do-builder.js",
  "assets/js/home.js",
  "assets/js/site.js",
  "assets/js/app-nav.js",
  "assets/js/legacy-location.js",
  "assets/data/site-index.json",
  "assets/js/practice-shared-EDDDMKQP.js",
];
const CORE_URLS = new Set(
  CORE_ASSETS.map((file) => new URL(file, self.registration.scope).href),
);
self.addEventListener("install", (event) => {
  event.waitUntil(
    LEGACY_SCOPE
      ? Promise.resolve()
      : caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)),
  );
  self.skipWaiting();
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                (key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME) ||
                (LEGACY_BASE === "/STATAverse/" &&
                  /^stataverse-v\d+$/.test(key)),
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request,
    url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    !url.href.startsWith(self.registration.scope)
  )
    return;
  if (LEGACY_SCOPE && request.mode === "navigate") {
    // The old worker served cache-first pages. Replace it without clearing
    // another app's caches or touching the browser's saved student work.
    const destination = new URL(
      "/learn/econometrics-kit/" + url.pathname.slice(LEGACY_BASE.length),
      url.origin,
    );
    destination.search = url.search;
    event.respondWith(
      Promise.resolve(Response.redirect(destination.href, 302)),
    );
    return;
  }
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          event.waitUntil(
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)),
          );
        }
        return response;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        let cached = await cache.match(request);
        // Module requests carry Origin; precache requests may not. Public core
        // files have one representation, even when a host sends Vary: Origin.
        // Reuse only an exact allowlisted core URL, never another app or query.
        if (!cached && CORE_URLS.has(url.href))
          cached = await cache.match(url.href);
        // These static readers interpret their query choices in the client.
        // History changes do not fetch a URL; reuse the matching shell offline.
        const methodURL = ["MethodLab/", "CodeLibrary/"]
          .map((route) => new URL(route, self.registration.scope))
          .find((route) =>
            [route.pathname, route.pathname + "index.html"].includes(
              url.pathname,
            ),
          );
        if (!cached && request.mode === "navigate" && methodURL) {
          cached = await cache.match(methodURL.href);
        }
        return (
          cached ||
          new Response(
            "This page is not available offline. Reconnect and reload.",
            {
              status: 503,
              headers: { "Content-Type": "text/plain;charset=utf-8" },
            },
          )
        );
      }),
  );
});
