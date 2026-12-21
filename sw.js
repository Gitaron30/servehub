// ServeHub offline support. Pages load fresh when online, and from the saved copy when offline.
const CACHE = 'servehub-v1';
const CORE = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/privacy.html'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // The app page: always try the network first so updates show up right away.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(url.pathname === '/privacy.html' ? '/privacy.html' : '/', copy)); return res; })
        .catch(() => caches.match(url.pathname === '/privacy.html' ? '/privacy.html' : '/'))
    );
    return;
  }

  // Firebase code files never change for a given version, so keep them.
  if (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; })));
    return;
  }

  // Icons and images on servehub.me.
  if (url.origin === self.location.origin) {
    e.respondWith(caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; }).catch(() => hit);
      return hit || net;
    }));
  }
  // Everything else (sign-in, saving hours, address lookups) goes straight to the network.
});
