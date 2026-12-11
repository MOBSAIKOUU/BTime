const CACHE_PREFIX = "btime-";
const CACHE_VERSION = "v82"; // Replaced with a content digest by scripts/build-static-site.cjs.
const RELEASE_ASSET_ROOT = "/assets";
const SHELL_CACHE = `${CACHE_PREFIX}${CACHE_VERSION}-shell`;
const VERSIONED_ASSET = /^\/assets\/releases\/[a-f0-9]{20}\//;
const HASHED_VENDOR_FILE = /^\/assets\/vendor\/[a-f0-9]{20}\.(mjs|wasm|bin)$/;
const SHELL_CACHE_NAME = /^btime-(?:v\d+|[a-f0-9]{20})-shell$/;

const DOCUMENTS = new Set(["/index.html", "/guide.html"]);
const APP_FILES = [
  "css/color-palettes.css",
  "css/timer-app.css",
  "css/timer-guide.css",
  "js/start-timer-app.js",
  "js/history/solve-history-store.js",
  "js/history/solve-history.js",
  "js/history/solve-list.js",
  "js/offline/install-and-updates.js",
  "js/puzzles/puzzle-events.js",
  "js/scrambles/fit-scramble-notation.js",
  "js/scrambles/scramble-drawing.js",
  "js/scrambles/scramble-queue.js",
  "js/scrambles/tnoodle-client.mjs",
  "js/scrambles/tnoodle-worker.mjs",
  "js/settings/preferences.js",
  "js/settings/settings-menu.js",
  "js/solves/solve-format.js",
  "js/solves/solve-records.js",
  "js/solves/solve-statistics.js",
  "js/solves/solve-time.js",
  "js/statistics/session-statistics.js",
  "js/timer/solve-timer.js",
  "js/ui/clipboard.js",
  "js/ui/confirmation-tap.js",
  "js/ui/solve-dialogs.js",
];
const SHARED_FILES = [
  "/manifest.webmanifest",
  "/assets/Images/Logo/BtimeLogo-clean.png",
  "/assets/Images/Logo/Favicon%20Assets/favicon.ico",
  "/assets/Images/Logo/Favicon%20Assets/apple-touch-icon.png",
  "/assets/icons/icon-192.png",
  "/assets/icons/icon-512.png",
  "/assets/icons/icon-maskable-512.png",
  "/assets/vendor/entries.json",
];
const isLocalSource = RELEASE_ASSET_ROOT === "/assets";
const inventoryPath = isLocalSource
  ? "/assets/vendor/inventory.json"
  : `${RELEASE_ASSET_ROOT}/inventory.json`;
const documentCachePath = (path) => isLocalSource ? path : RELEASE_ASSET_ROOT + path;
const releaseFiles = new Set([
  ...[...DOCUMENTS].map(documentCachePath),
  ...APP_FILES.map((path) => `${RELEASE_ASSET_ROOT}/${path}`),
  ...SHARED_FILES,
  inventoryPath,
]);

async function installRelease() {
  const response = await fetch(inventoryPath, { cache: "reload" });
  if (!response.ok) throw new Error("Offline dependency inventory unavailable");
  const inventory = await response.json();
  if (!Array.isArray(inventory) || !inventory.length ||
      inventory.some((entry) => !HASHED_VENDOR_FILE.test(entry?.path))) {
    throw new Error("Invalid offline dependency inventory");
  }
  const cache = await caches.open(SHELL_CACHE);
  const paths = new Set([...releaseFiles, ...inventory.map((entry) => entry.path)]);
  // The inventory has already been read from this release.
  paths.delete(inventoryPath);
  try {
    const required = [...paths];
    for (let first = 0; first < required.length; first += 8) {
      const batch = required.slice(first, first + 8);
      await cache.addAll(batch.map((path) => new Request(path, { cache: "reload" })));
    }
    await cache.put(inventoryPath, new Response(JSON.stringify(inventory), {
      headers: { "Content-Type": "application/json" },
    }));
  } catch (error) {
    await caches.delete(SHELL_CACHE);
    throw error;
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(installRelease());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    // A page in another tab may still request a lazy module from the previous release.
    const previous = isLocalSource ? undefined : names.filter(
      (name) => name !== SHELL_CACHE && SHELL_CACHE_NAME.test(name),
    ).pop();
    await Promise.all(names
      .filter((name) => name.startsWith(CACHE_PREFIX) && name !== SHELL_CACHE && name !== previous)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING" && event.source?.url &&
      new URL(event.source.url).origin === self.location.origin) {
    event.waitUntil(self.skipWaiting());
  }
});

async function serveReleaseFile(path, request, allowPrevious = false) {
  const cache = await caches.open(SHELL_CACHE);
  const installed = await cache.match(path);
  if (installed) return installed;
  if (allowPrevious) {
    const previous = (await caches.keys()).filter(
      (name) => name !== SHELL_CACHE && SHELL_CACHE_NAME.test(name),
    ).pop();
    if (previous) {
      const oldCache = await caches.open(previous);
      const oldFile = await oldCache.match(path);
      if (oldFile) return oldFile;
    }
  }
  return fetch(request);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const path = url.pathname;
  const documentPath = path === "/" ? "/index.html" : path;
  if (DOCUMENTS.has(documentPath)) {
    event.respondWith(serveReleaseFile(documentCachePath(documentPath), request));
  } else if (releaseFiles.has(path)) {
    event.respondWith(serveReleaseFile(path, request));
  } else if (VERSIONED_ASSET.test(path) || HASHED_VENDOR_FILE.test(path) ||
      (!isLocalSource && /^\/assets\/(css|js)\//.test(path))) {
    event.respondWith(serveReleaseFile(path, request, true));
  }
});
