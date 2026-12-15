// يجلب النسخة الأحدث عند وجود إنترنت، ويعمل من الذاكرة عند انقطاعه.
// لا حاجة لتغيير أي رقم نسخة عند تعديل index.html.
const CACHE = 'taallam-s1';
const CORE = ['./', './index.html'];
const OPTIONAL = ['./manifest.json', './icon-192.png', './icon-512.png'];
const WAIT_MS = 3000; // إن كان الاتصال ضعيفًا جدًا نفتح من الذاكرة بعد 3 ثوانٍ

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(CORE).then(() =>
        Promise.all(OPTIONAL.map(u => c.add(u).catch(() => {})))
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function networkFirst(request) {
  return new Promise(resolve => {
    let settled = false;
    const done = (value) => { if (!settled) { settled = true; resolve(value); } };

    const timer = setTimeout(() => {
      caches.match(request, { ignoreSearch: true }).then(c => { if (c) done(c); });
    }, WAIT_MS);

    // cache:'no-cache' يتجاوز ذاكرة المتصفح المؤقتة (GitHub Pages يحتفظ بالملف ~10 دقائق)
    fetch(request.url, { cache: 'no-cache' }).then(res => {
      clearTimeout(timer);
      if (res && res.status === 200 && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(request, copy));
      }
      done(res);
    }).catch(() => {
      clearTimeout(timer);
      caches.match(request, { ignoreSearch: true }).then(c => {
        if (c) return done(c);
        if (request.mode === 'navigate') return caches.match('./index.html').then(done);
        done(Response.error());
      });
    });
  });
}

self.addEventListener('fetch', (e) => {
  const request = e.request;
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;
  e.respondWith(networkFirst(request));
});
