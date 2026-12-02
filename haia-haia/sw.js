/* Haia-Haia Service Worker */
const CACHE_NAME = 'haia-haia-shell-v1';

const APP_SHELL = [
  './',
  './index.html',
  './style.css',
  './config.js',
  './api.js',
  './push.js',
  './ui.js',
  './app.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/badge-96.png',
];

function isApiRequest(url) {
  return (
    url.pathname.startsWith('/api/') ||
    url.pathname === '/api' ||
    url.pathname.includes('/api/')
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never cache /api calls or cross-origin requests
  if (url.origin !== self.location.origin || isApiRequest(url)) {
    return;
  }

  const acceptHeader = request.headers.get('accept') || '';
  const isHtmlRequest =
    request.mode === 'navigate' ||
    acceptHeader.includes('text/html') ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('.html');

  if (isHtmlRequest) {
    // Network-first for HTML so app updates arrive promptly
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put('./index.html', copy))
              .catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          return (
            (await cache.match('./index.html')) ||
            (await cache.match('./')) ||
            new Response('Offline – bitte kurz warten.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          );
        })
    );
    return;
  }

  // Static app shell assets: cache-first with background refresh
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request, { ignoreSearch: true });
      const networkPromise = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            cache.put(request, response.clone()).catch(() => {});
          }
          return response;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(networkPromise);
        return cached;
      }

      const networkResponse = await networkPromise;
      return (
        networkResponse ||
        new Response('', { status: 504, statusText: 'Offline' })
      );
    })
  );
});

self.addEventListener('push', (event) => {
  let title = 'Haia-Haia 🌙';
  let body = 'Schau mal rein – neuer Status bei Haia-Haia!';
  let tag = 'haia-haia';
  let pushType = 'unknown';

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        if (typeof parsed.title === 'string' && parsed.title.trim()) {
          title = parsed.title;
        }
        if (typeof parsed.body === 'string' && parsed.body.trim()) {
          body = parsed.body;
        }
        if (typeof parsed.tag === 'string' && parsed.tag.trim()) {
          tag = parsed.tag;
        }
        if (typeof parsed.type === 'string') {
          pushType = parsed.type;
        }
      }
    } catch {
      try {
        const text = event.data.text();
        if (text && text.trim()) {
          body = text.trim().slice(0, 240);
        }
      } catch {
        // Keep fallback title & body
      }
    }
  }

  const scopeUrl = new URL('./', self.registration.scope).href;
  const iconUrl = new URL('./icons/icon-192.png', self.registration.scope).href;
  const badgeUrl = new URL('./icons/badge-96.png', self.registration.scope).href;

  const showNotif = self.registration.showNotification(title, {
    body,
    icon: iconUrl,
    badge: badgeUrl,
    tag,
    renotify: true,
    data: {
      url: scopeUrl,
      type: pushType,
    },
  });

  const notifyClients = self.clients
    .matchAll({ type: 'window', includeUncontrolled: true })
    .then((clients) => {
      for (const client of clients) {
        try {
          client.postMessage({ type: 'state-changed', pushType });
        } catch {
          // Ignore individual client postMessage errors
        }
      }
    });

  event.waitUntil(Promise.all([showNotif, notifyClients]));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const targetUrl =
    (event.notification.data && event.notification.data.url) ||
    new URL('./', self.registration.scope).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clients) => {
        const scopeOrigin = new URL(self.registration.scope).origin;
        const scopePath = new URL(self.registration.scope).pathname;

        for (const client of clients) {
          const clientUrl = new URL(client.url);
          if (
            clientUrl.origin === scopeOrigin &&
            clientUrl.pathname.startsWith(scopePath)
          ) {
            try {
              client.postMessage({ type: 'state-changed' });
            } catch {
              // Ignore
            }
            if ('focus' in client) {
              return client.focus();
            }
          }
        }

        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
