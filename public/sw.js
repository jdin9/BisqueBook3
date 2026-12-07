// The Mudroom's service worker. Kept deliberately small:
// - pages always come from the network (they're personal and change often);
//   when there's no connection, the offline page is shown instead;
// - the app's own built files (/_next/static, never changed once published)
//   and icons are cached, so the app opens quickly.
// Nothing personal (pages, photos, data) is ever stored here.

const VERSION = "v1";
const SHELL = `mudroom-shell-${VERSION}`;
const STATIC = `mudroom-static-${VERSION}`;
const OFFLINE_URL = "/offline";

// Save the offline page (fetched signed out, so it holds nothing personal)
// with the styles and scripts it needs to show without a connection.
async function saveOfflinePage() {
  const res = await fetch(new Request(OFFLINE_URL, { credentials: "omit" }));
  if (!res.ok) throw new Error("offline page unavailable");
  const html = await res.clone().text();
  await (await caches.open(SHELL)).put(OFFLINE_URL, res);
  const assets = [...new Set(html.match(/\/_next\/static\/[^"'\s)<>]+/g) ?? [])];
  const stat = await caches.open(STATIC);
  await Promise.all([...assets, "/icons/icon-192.png"].map((u) => stat.add(u).catch(() => {})));
}

self.addEventListener("install", (event) => {
  event.waitUntil(saveOfflinePage().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== STATIC).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Full page loads: network first, the offline page if that fails.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(async () => (await caches.match(OFFLINE_URL, { cacheName: SHELL })) ?? Response.error()),
    );
    return;
  }

  // Built files and icons: from the cache, else fetch and keep.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.open(STATIC).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      }),
    );
  }
});
