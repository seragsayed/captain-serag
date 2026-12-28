// Kill-switch للرابط القديم (GitHub Pages).
// بيمسح الكاش، بيلغي تسجيل نفسه، وبيحوّل أي حد على الدومين الجديد.
// الدومين الجديد: https://haret.pages.dev/
const NEW_URL = 'https://haret.pages.dev/';
const SW_VERSION = 'killswitch-1';

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map(function (k) { return caches.delete(k); }));
    } catch (e) {}
    try { await self.registration.unregister(); } catch (e) {}
    try {
      const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const c of list) { try { c.navigate(NEW_URL); } catch (e) {} }
    } catch (e) {}
  })());
});

self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'ping') {
    try { event.source.postMessage({ type: 'pong', version: SW_VERSION }); } catch (e) {}
  }
});
