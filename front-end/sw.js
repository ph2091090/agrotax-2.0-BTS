const CACHE_NAME = 'agrotax-pwa-v1';
const OFFLINE_URL = '/index.html';

const essentialFiles = [
  './',
  './index.html',
  './css/estilo.css',
  './js/app.js',
  './js/calculadora.js',
  './js/guia.js',
  './js/contato.js',
  './js/exportar.js',
  './js/exportar.js',
  './assets/favicon.svg',
  './manifest.json'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(essentialFiles))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(keys.map(key => {
        if (key !== CACHE_NAME) {
          return caches.delete(key);
        }
      }));
    })
    .then(() => {
      self.clients.claim();
    })
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  
  // Don't cache API requests or external domains
  if (url.origin !== self.origin || url.pathname.startsWith('/api')) {
    event.respondWith(fetch(event.request));
    return;
  }

  event.respondWith(
    caches.match(event.request).then(response => {
      if (response) {
        return response;
      }
      return fetch(event.request).then(networkResponse => {
        // Don't cache HTML pages that are error responses
        if (networkResponse.status >= 400 || !networkResponse.ok) {
          return networkResponse;
        }
        const responseToCache = networkResponse.clone();
        caches.open(CACHE_NAME).then(cache => {
          cache.addAll([event.request]).catch(e => {
            // Ignore cache errors for individual requests
          });
        });
        return networkResponse;
      });
    })
  );
});