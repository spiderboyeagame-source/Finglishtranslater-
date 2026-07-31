const APP_CACHE = 'ecb-app-v1';
const MODEL_CACHE = 'ecb-models-v1';

// فایل‌های اصلی اپ که همیشه باید کش بمونن
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(APP_CACHE).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== APP_CACHE && k !== MODEL_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const url = e.request.url;

  // فایل‌های مدل و کتابخانه‌ی transformers.js: کش-اول (Cache First)
  // یک‌بار دانلود می‌شن، بعد از اون حتی آفلاین هم از کش لود می‌شن
  const isModelOrLib =
    url.includes('huggingface.co') ||
    url.includes('jsdelivr.net') ||
    url.includes('.onnx') ||
    url.includes('cdn-lfs');

  if (isModelOrLib) {
    e.respondWith(
      caches.open(MODEL_CACHE).then(async (cache) => {
        const cached = await cache.match(e.request);
        if (cached) return cached;
        try {
          const res = await fetch(e.request);
          if (res.ok) cache.put(e.request, res.clone());
          return res;
        } catch (err) {
          if (cached) return cached;
          throw err;
        }
      })
    );
    return;
  }

  // بقیه‌ی فایل‌های اپ: کش-اول با فال‌بک به شبکه
  e.respondWith(
    caches.match(e.request).then((cached) => {
      return (
        cached ||
        fetch(e.request).then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(APP_CACHE).then((c) => c.put(e.request, clone));
          }
          return res;
        })
      );
    })
  );
});
