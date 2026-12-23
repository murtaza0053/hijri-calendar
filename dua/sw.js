// Bump CACHE when app files change. Media (audio/pdf) is cached by app.js in 'readalong-media-v1'.
const CACHE = 'readalong-shell-v131';
const SHELL = ['./', 'index.html', 'app.js', 'loader.js', '../icons/logo-mark.png', 'vendor/pdf.min.js', 'vendor/pdf.worker.min.js',
  'quran.html', 'joshan.html', 'faazil.html', 'kumail.html', 'tasbeeh.html', 'img/tasbih-7-days.jpg', 'book.html', 'barakat.html', 'quran/36.json', 'quran/48.json', 'quran/18.json', 'quran/55.json', 'quran/56.json', 'quran/59.json', 'quran/62.json', 'quran/72.json', 'quran/youtube.json', 'fonts/NotoNaskhArabic-arabic.woff2', 'fonts/AmiriQuran-arabic.woff2',
  '../themes.css', '../theme-init.js', '../nozoom.js', '../i18n.js', '../wakelock.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('readalong-shell') && k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (/\/media\/.+\.(m4a|mp3|aac|wav|ogg|opus|pdf)$/i.test(u.pathname)) return; // app.js handles these
  if (/\/books\/.+\.pdf$/i.test(u.pathname)) return; // big books: pdf.js range requests straight to the network
  // stale-while-revalidate: cached → opens at once and is refreshed in the background; not cached yet → network, then cached; offline → any cached copy
  const r = e.request, fresh = () => fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' }).then(x => { if (x.ok) { const c = x.clone(); caches.open(CACHE).then(ca => ca.put(r, c)); } return x; });
  e.respondWith(caches.match(r).then(hit => {
    if (hit) { e.waitUntil(fresh().catch(() => {})); return hit; }
    return fresh().catch(() => caches.match(r, { ignoreSearch: true }));
  }));
});
