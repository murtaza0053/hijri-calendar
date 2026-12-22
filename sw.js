// Calendar app service worker. The Dua read-along (dua/) has its own worker and caches
// ("readalong-*"), so this one must leave dua/ requests and those caches alone.
const CACHE = "hijri-cal-v375";
const ASSETS = ["./", "index.html", "themes.css", "theme-init.js", "nozoom.js", "hijri.js", "i18n.js", "cities.js", "haptic.js", "bugreport.js", "wakelock.js", "ziyarat.html", "qibla.html", "washeq.html", "washeq-text.json", "lafz.html", "lafz.json", "marasi.html", "iftar.html", "iftar-dua.js", "icons/logo-mark.png", "fonts/ArefRuqaa-mubarak.woff2", "ziyarat.json", "version.json", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];
const DUA = new URL("dua/", self.registration.scope).href;
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("hijri-cal-") && k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
// Stale-while-revalidate: a page/asset that is already cached opens at once, and is refreshed from the network in the background (the next open has the new
// copy). Not cached yet → network, then cached. version.json (the update check) stays network-first. Offline → any cached copy.
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || r.url.startsWith(DUA) || r.url.includes(".mp3") || u.origin !== location.origin) return;
  const fresh = () => fetch(r.url, { cache: "no-cache", credentials: "same-origin" }).then(x => { if (x.ok) { const copy = x.clone(); caches.open(CACHE).then(c => c.put(r, copy)); } return x; });
  const offline = () => caches.match(r, { ignoreSearch: true }).then(x => x || caches.match("index.html"));
  if (/\/version\.json$/.test(u.pathname)) { e.respondWith(fresh().catch(offline)); return; }
  e.respondWith(caches.match(r).then(hit => {
    if (hit) { e.waitUntil(fresh().catch(() => {})); return hit; }
    return fresh().catch(offline);
  }));
});

// ---- Web Push (alerts sent by the mumin-push worker) ----
self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Mumin", { body: d.body || "", icon: "icons/icon-192.png", badge: "icons/icon-192.png", tag: d.tag, data: { url: d.url || "./" } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  if (!url.startsWith(self.registration.scope)) return e.waitUntil(self.clients.openWindow(url));   // outside link (Daily Para → YouTube): new window, keep the app where it is
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    for (const c of cs) if (c.url.startsWith(self.registration.scope)) { if (c.navigate) c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
