// オフラインで遊べるようにする Service Worker
// VERSION は配信ファイルの内容から決まる値。ファイルを変えて npm test を実行すると、設定すべき値が表示される
const VERSION = '14df0ccc3e86';

// 同じオリジン(github.io)の他のサイトのキャッシュを消さないように接頭辞を付ける
const PREFIX = 'spider-';
const CACHE = PREFIX + VERSION;
const ASSETS = [
  './',
  'index.html',
  'style.css',
  'game.js',
  'art.js',
  'ui.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-192.png',
  'icons/icon-maskable-512.png',
  'cards/back.svg',
  ...['spade', 'heart', 'club', 'diamond'].flatMap((suit) => Array.from(
    { length: 13 }, (_, i) => `cards/game/${suit}-${String(i + 1).padStart(2, '0')}.svg`,
  )),
];

self.addEventListener('install', (event) => {
  // cache: 'reload' でブラウザのHTTPキャッシュに残った古いファイルを避ける
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith(PREFIX) && key !== CACHE)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// HTML: Network First。つながらないときは同じバージョンで保存した画面を返す
async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = async () => (await cache.match(request, { ignoreSearch: true })) || cache.match('index.html');
  try {
    const response = await fetch(request.url, { cache: 'no-cache' });
    return response.ok ? response : (await cached()) || response;
  } catch (error) {
    const fallback = await cached();
    if (fallback) return fallback;
    throw error;
  }
}

// 静的ファイル: Cache First
async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  return (await cache.match(request, { ignoreSearch: true })) || fetch(request);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  const isHtml = request.mode === 'navigate' || (request.headers.get('accept') || '').includes('text/html');
  event.respondWith(isHtml ? networkFirst(request) : cacheFirst(request));
});
