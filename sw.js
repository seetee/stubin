const CACHE = 'progress-clocks-v7';
const ASSETS = [
  './',
  './index.html',
  './app.js',
  './model.js',
  './view.js',
  './manifest.json',
  './icon.svg',
  './icon-maskable.svg',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches
      .open(CACHE)
      // Bypass the HTTP cache: GitHub Pages lets files live there for 10 minutes,
      // which would lock old files into the new version.
      .then(c => c.addAll(ASSETS.map(url => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

// Caches are shared with every site on seetee.github.io, so only delete our own old versions.
self.addEventListener('activate', e => {
  e.waitUntil(
    caches
      .keys()
      .then(keys =>
        Promise.all(
          keys
            .filter(k => k.startsWith('progress-clocks-') && k !== CACHE)
            .map(k => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', e => {
  // Cache-first for same-origin requests; anything else goes untouched to the network.
  // Look only in our own cache: caches.match() would search every site's on the origin.
  if (new URL(e.request.url).origin === self.location.origin) {
    e.respondWith(
      caches
        .open(CACHE)
        .then(c => c.match(e.request))
        .then(r => r || fetch(e.request)),
    );
  }
});
