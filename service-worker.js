const CACHE_PREFIX = 'english-pocket-v2-';
const CACHE = 'english-pocket-v2-v13';
const ASSETS = [
  './', './index.html', './manifest.json',
  './style.css', './fsrs.bundle.js', './scheduler.js', './analytics.js', './wordlists.js', './app.js',
  './vocab.js', './phrases.js', './dialogues.js', './grammar.js', './reading.js', './course.js',
  './icon-192.png', './icon-512.png'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // 只清理本应用命名空间内的旧缓存，不触碰同源其他项目。
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const appPath = new URL(self.registration.scope).pathname;
  // 仅处理本应用同源、scope 内的请求，避免干扰同源其他项目或外部资源。
  if (url.origin !== self.location.origin || !url.pathname.startsWith(appPath)) return;
  const fresh = e.request.mode === 'navigate' || /\.(html|js|css|json)$/.test(url.pathname);
  if (fresh) {
    // 联网优先获取新版；仅缓存成功的同源响应，并等待缓存写入完成。
    e.respondWith(fetch(e.request).then(async res => {
      if (res.ok && res.type === 'basic') {
        try {
          const cache = await caches.open(CACHE);
          await cache.put(e.request, res.clone());
        } catch (err) {
          // 缓存写入失败不应阻断本次网络响应。
        }
      }
      return res;
    }).catch(async () => {
      const hit = await caches.match(e.request, { ignoreSearch: true });
      return hit || caches.match(new URL('./index.html', self.registration.scope).href);
    }));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request)));
});
