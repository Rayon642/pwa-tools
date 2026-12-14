// 个人效率工具箱 —— 根作用域 Service Worker
// 策略：除"点击更新"外一律读本地缓存，打开页面不访问网络。
// 更新：页面发 REFRESH_ALL 消息，把根页面 + 各子工具的最新 HTML 写入各自缓存。
const CACHE_NAME = 'toolbox-root';
const ASSETS = ['./', './index.html', './manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const has = await cache.match('./index.html');
    if (!has) await cache.addAll(ASSETS);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.indexOf('toolbox-shell-') === 0).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 导航：只用本地缓存，没有缓存才联网（首次安装）
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match('./index.html');
      if (cached) return cached;
      try {
        const res = await fetch(req);
        if (res && res.ok) cache.put('./index.html', res.clone());
        return res;
      } catch (e) {
        return new Response('离线中，且页面尚未缓存', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(req);
    if (cached) return cached;
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
      return res;
    } catch (e) {
      return new Response('offline', { status: 503 });
    }
  })());
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') { self.skipWaiting(); return; }
  if (data.type !== 'REFRESH_ALL') return;

  const port = event.ports && event.ports[0];
  const targets = [
    { cache: 'toolbox-root', path: './index.html' },
    { cache: 'toolbox-plant-todo', path: './pwa/plant-todo/index.html' },
    { cache: 'toolbox-beat', path: './pwa/beat/index.html' },
    { cache: 'toolbox-fx', path: './pwa/fx/index.html' },
    { cache: 'toolbox-notes', path: './pwa/notes/index.html' }
  ];

  event.waitUntil((async () => {
    const results = [];
    for (const t of targets) {
      try {
        const base = new URL(t.path, self.registration.scope);
        const bust = new URL(base.href);
        bust.searchParams.set('_', String(Date.now()));
        const res = await fetch(bust.href, { cache: 'no-store' });
        if (!res || !res.ok) throw new Error('HTTP ' + (res ? res.status : '?'));
        const text = await res.text();
        if (!/<!DOCTYPE html>/i.test(text) || text.length < 500) throw new Error('内容异常');
        const cache = await caches.open(t.cache);
        await cache.put(new Request(base.href), new Response(text, {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' }
        }));
        results.push({ cache: t.cache, ok: true });
      } catch (err) {
        results.push({ cache: t.cache, ok: false, error: String((err && err.message) || err) });
      }
    }
    const payload = { ok: results.every((r) => r.ok), results };
    if (port) port.postMessage(payload);
    else if (event.source && event.source.postMessage) event.source.postMessage(payload);
  })());
});
