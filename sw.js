// Service worker: يخزّن ملفات التطبيق ليعمل بدون إنترنت.
// غيّر رقم النسخة عند أي تعديل على الملفات.
const CACHE = 'hadi-v28';
const FILES = [
  './',
  'index.html',
  'css/app.css',
  'js/hijri.js',
  'js/prayer.js',
  'js/calendar-data.js',
  'js/events.js',
  'js/duas.js',
  'js/sky.js',
  'js/world.js',
  'js/scene.js',
  'js/app.js',
  'img/moon.jpg',
  'img/moon-n.jpg',
  'img/milky.jpg',
  'fonts/readex-pro-arabic-wght-normal.woff2',
  'fonts/readex-pro-latin-wght-normal.woff2',
  'fonts/vazirmatn-arabic-wght-normal.woff2',
  'fonts/vazirmatn-latin-wght-normal.woff2',
  'fonts/amiri-arabic-400-normal.woff2',
  'fonts/amiri-arabic-700-normal.woff2',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'duas/dua_10.json',
  'duas/dua_11.json',
  'duas/dua_12.json',
  'duas/dua_13.json',
  'duas/dua_14.json',
  'duas/dua_15.json',
  'duas/dua_16.json',
  'duas/dua_17.json',
  'duas/dua_170.json',
  'duas/dua_18.json',
  'duas/dua_19.json',
  'duas/dua_20.json',
  'duas/dua_21.json',
  'duas/dua_22.json',
  'duas/dua_23.json',
  'duas/dua_24.json',
  'duas/dua_25.json',
  'duas/dua_26.json',
  'duas/dua_27.json',
  'duas/dua_28.json',
  'duas/dua_280.json',
  'duas/dua_288.json',
  'duas/dua_289.json',
  'duas/dua_29.json',
  'duas/dua_30.json',
  'duas/dua_8.json',
  'duas/dua_9.json',
  'duas/zyarat_106.json',
  'duas/zyarat_278.json',
  'duas/zyarat_279.json',
  'duas/zyarat_312.json',
  'duas/zyarat_313.json',
  'duas/zyarat_60.json',
  'duas/zyarat_61.json',
  'duas/zyarat_62.json',
  'duas/zyarat_63.json',
  'duas/zyarat_64.json',
  'duas/zyarat_65.json',
  'duas/zyarat_66.json',
  'duas/zyarat_67.json',
  'duas/zyarat_68.json',
  'duas/zyarat_69.json',
  'duas/zyarat_70.json',
  'duas/zyarat_71.json',
  'duas/zyarat_72.json'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

// الملفات الثابتة (خطوط وصور وأدعية) من النسخة المخزّنة فوراً. والباقي من الشبكة أولاً لتصل التحديثات،
// فإذا تأخرت أكثر من ثانيتين تقريباً أو انقطعت نفتح المخزّن حتى لا ينتظر المستخدم.
let slowUntil = 0;                 // إذا علقت الشبكة مرة لا ننتظرها في بقية الملفات
self.addEventListener('fetch', function (e) {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  const still = /\/(fonts|img|duas|icons)\//.test(u.pathname), opt = { ignoreSearch: true };
  const net = function () {
    return fetch(e.request).then(function (res) {
      if (res.ok && res.type === 'basic') { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(function (c) { return c.put(e.request, copy); })); }
      return res;
    });
  };
  const old = function () { return caches.match(e.request, opt).then(function (r) { return r || (e.request.mode === 'navigate' ? caches.match('index.html') : undefined); }); };
  e.respondWith(still ? old().then(function (r) { return r || net(); }) : new Promise(function (ok, no) {
    let done = false; const end = function (r) { if (!done && r) { done = true; clearTimeout(t); ok(r); } };
    const t = setTimeout(function () { slowUntil = Date.now() + 15000; old().then(end); }, Date.now() < slowUntil ? 120 : 1800);
    net().then(end, function (err) { old().then(function (r) { if (r) end(r); else if (!done) { done = true; clearTimeout(t); no(err); } }); });
  }));
});

// تنبيهات الأذان والمناسبات القادمة من خادم الهادي (Web Push)
self.addEventListener('push', function (e) {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch (x) { m = { title: 'تقويم الهادي', body: e.data ? e.data.text() : '' }; }
  const scope = self.registration.scope;
  e.waitUntil(self.registration.showNotification(m.title || 'تقويم الهادي', {
    body: m.body || '', tag: m.tag || undefined, lang: 'ar', dir: 'rtl',
    icon: scope + 'icons/icon-192.png', badge: scope + 'icons/icon-192.png',
    data: { url: new URL(m.url || './', scope).href }
  }));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (wins) {
    for (const w of wins) { if (w.url.indexOf(self.registration.scope) === 0 && 'focus' in w) return w.focus(); }
    return self.clients.openWindow(target);
  }));
});
