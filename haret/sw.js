'use strict';

// إصدار البيلد — بيتغيّر مع كل بناء (بيتكتب من سكربت البناء)
const SW_VERSION = '1798421908';
const CACHE_STATIC = `haret-static-${SW_VERSION}`;

// لو الكود موجود في الكاش: نستنى الشبكة ٤ ثواني وبعدها نرجع للكاش.
// لو مش موجود في الكاش: مفيش timeout خالص — نستنى الشبكة للنهاية.
const CODE_TIMEOUT_MS = 4000;

// اللي بنجهّزه بعد أول فريم عشان الأوفلاين يشتغل من أول زيارة
const PRECACHE_PATHS = [
  'main.dart.js',
  'flutter_bootstrap.js',
  'canvaskit/chromium/canvaskit.wasm',
  'canvaskit/canvaskit.wasm',
];

// ملفات الكود + CanvasKit — دايماً من الشبكة الأول
function isCodeRequest(path) {
  return (
    path.endsWith('/main.dart.js') ||
    path.endsWith('/flutter_bootstrap.js') ||
    path.endsWith('/flutter.js') ||
    path.endsWith('/index.html') ||
    path.endsWith('/') ||
    path.endsWith('/manifest.json') ||
    path.endsWith('/version.json') ||
    path.endsWith('/sw.js') ||
    path.endsWith('/canvaskit.js') ||
    path.endsWith('/canvaskit.wasm')
  );
}

// مفيش skipWaiting هنا بقصد: النسخة الجديدة تستنى، والصفحة بتوري
// زرار «نسخة جديدة» بدل ما تعمل reload لوحدها في نص التحميل الأول.
self.addEventListener('install', () => {});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'skipWaiting') {
    self.skipWaiting();
    return;
  }
  if (data.type === 'precache') {
    event.waitUntil(precache());
  }
});

async function precache() {
  const cache = await caches.open(CACHE_STATIC);
  await Promise.all(
    PRECACHE_PATHS.map(async (path) => {
      const url = new URL(path, self.registration.scope).toString();
      try {
        const response = await fetch(url, { cache: 'reload' });
        if (response && response.status === 200) {
          await cache.put(url, response);
        }
      } catch (e) {
        // الشبكة مش متاحة — الكاش هيتكمّل في زيارة تانية
      }
    })
  );
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k !== CACHE_STATIC).map((k) => caches.delete(k))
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
  let url;
  try {
    url = new URL(request.url);
  } catch (e) {
    return;
  }
  // أي طلب مش من نفس الـorigin (Firestore · gstatic · أي API) — متتدخلش فيه
  if (url.origin !== self.location.origin) {
    return;
  }

  if (request.mode === 'navigate' || isCodeRequest(url.pathname)) {
    event.respondWith(networkFirst(request));
    return;
  }

  event.respondWith(cacheFirst(request));
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE_STATIC);
  const cached = await cache.match(request);

  if (!cached) {
    const response = await fetch(request);
    if (response && response.status === 200) {
      cache.put(request, response.clone());
    }
    return response;
  }

  let timer;
  try {
    const response = await Promise.race([
      fetch(request, { cache: 'no-store' }),
      new Promise((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), CODE_TIMEOUT_MS);
      }),
    ]);
    clearTimeout(timer);
    if (response && response.status === 200) {
      cache.put(request, response.clone());
    }
    return response;
  } catch (e) {
    clearTimeout(timer);
    return cached;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_STATIC);
  const hit = await cache.match(request);
  if (hit) {
    return hit;
  }
  const response = await fetch(request);
  if (response && response.status === 200) {
    cache.put(request, response.clone());
  }
  return response;
}
