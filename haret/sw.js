'use strict';

// إصدار البيلد — بيتغيّر مع كل بناء (بيتكتب من سكربت البناء)
const SW_VERSION = '1798389432';
const CACHE_STATIC = `haret-static-${SW_VERSION}`;

// الملفات اللي الكود بيتغيّر فيها — دايماً من الشبكة الأول (network-first)
function isCodeRequest(url) {
  const u = new URL(url);
  const path = u.pathname;
  return (
    path.endsWith('/main.dart.js') ||
    path.endsWith('/flutter_bootstrap.js') ||
    path.endsWith('/flutter.js') ||
    path.endsWith('/index.html') ||
    path.endsWith('/') ||
    path.endsWith('/manifest.json') ||
    path.endsWith('/version.json') ||
    path.endsWith('/sw.js')
  );
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // امسح أي كاش مش بإصدار النسخة الحالية
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k !== CACHE_STATIC)
          .map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') {
    return;
  }
  const url = request.url;
  if (!url.startsWith(self.location.origin)) {
    return;
  }

  // التنقّل بين الصفحات: من الشبكة الأول
  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
    return;
  }

  if (isCodeRequest(url)) {
    event.respondWith(networkFirst(request));
    return;
  }

  // الباقي (خطوط · أيقونات · canvaskit · صور): من الكاش الأول
  event.respondWith(cacheFirst(request));
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE_STATIC);
  try {
    const response = await fetch(request, { cache: 'no-store' });
    if (response && response.status === 200) {
      cache.put(request, response.clone());
    }
    return response;
  } catch (e) {
    const cached = await cache.match(request);
    if (cached) {
      return cached;
    }
    throw e;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_STATIC);
  const cached = await cache.match(request);
  if (cached) {
    return cached;
  }
  const response = await fetch(request);
  if (response && response.status === 200) {
    cache.put(request, response.clone());
  }
  return response;
}
