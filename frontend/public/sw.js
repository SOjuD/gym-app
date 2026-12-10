const CACHE_NAME = 'trainings-v1';
const SHELL_URLS = ['/', '/manifest.webmanifest', '/icon.svg'];

async function installShell() {
  const cache = await caches.open(CACHE_NAME);
  await cache.addAll(SHELL_URLS);
  await self.skipWaiting();
}

async function activateCache() {
  const cacheNames = await caches.keys();
  const oldCacheNames = cacheNames.filter((name) => name !== CACHE_NAME);
  await Promise.all(oldCacheNames.map((name) => caches.delete(name)));
  await self.clients.claim();
}

async function tryCacheResponse(request, response) {
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response);
    return true;
  } catch {
    return false;
  }
}

async function fetchWithCacheFallback(request) {
  try {
    const response = await fetch(request);
    if (response.ok || response.type === 'opaque') {
      void tryCacheResponse(request, response.clone());
    }
    return response;
  } catch {
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }
    if (request.mode === 'navigate') {
      const cachedShell = await caches.match('/');
      if (cachedShell) {
        return cachedShell;
      }
    }
    return Response.error();
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(installShell());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(activateCache());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.pathname.startsWith('/api/')) {
    return;
  }
  if (url.origin !== self.location.origin && request.destination !== 'image') {
    return;
  }
  event.respondWith(fetchWithCacheFallback(request));
});
