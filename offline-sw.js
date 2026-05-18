const CACHE_NAME = 'ai-offline-shell-reset-v6';
const APP_SHELL_URLS = [
  '/favicon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
      .then(() => self.registration.unregister())
      .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
      .then((clients) => Promise.all(
        clients.map((client) => {
          const url = new URL(client.url || self.location.origin, self.location.origin);
          if (url.origin !== self.location.origin) return Promise.resolve();
          url.pathname = '/';
          url.search = `?sw_reset=${Date.now()}`;
          url.hash = '';
          return client.navigate(url.href).catch(() => {});
        })
      ))
  );
});

const isSameOriginGet = (request) => (
  request.method === 'GET'
  && new URL(request.url).origin === self.location.origin
);

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (!isSameOriginGet(request)) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'reload' })
        .then((response) => {
          return response;
        })
        .catch(async () => (
          await caches.match('/index.html')
          || await caches.match('/')
          || Response.error()
        ))
    );
    return;
  }

  if (['script', 'style'].includes(request.destination)) {
    event.respondWith(
      fetch(request, { cache: 'reload' }).then((response) => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      }).catch(() => caches.match(request))
    );
    return;
  }

  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  );
});
