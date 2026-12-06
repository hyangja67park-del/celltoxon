/* ==========================================================================
   셀톡스온 — Service Worker
   · 범위(scope)는 이 파일이 있는 /celltoxon/ 안으로만 한정됩니다.
   · 전략: network-first — 인터넷이 있으면 항상 새 파일을 먼저 받고,
     없을 때만 캐시로 엽니다. 그래서 고친 내용이 바로 반영됩니다.
   · 파일을 고쳐 배포할 때는 아래 VERSION 날짜만 바꾸면 옛 캐시가 지워집니다.
   · 이 파일이 있으면 안드로이드 크롬에서 '홈 화면에 앱으로 추가'(정식 PWA 설치)가
     열립니다. (localhost/https + manifest + 192px 아이콘 + 이 fetch 처리)
   ========================================================================== */

const VERSION = 'celltoxon-2026-12-07-1';
const CACHE_NAME = VERSION;

const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './pwa-install.css?v=1',
  './pwa-install.js?v=1'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    /* 일부 파일이 없어도 설치는 계속 진행합니다(모두 받을 때까지 기다리지 않음) */
    await Promise.allSettled(
      CORE.map((url) => cache.add(new Request(url, { cache: 'reload' })))
    );
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((k) => k.startsWith('celltoxon-') && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  /* 이 앱(같은 주소)의 파일만 다룹니다. 구글 폰트 같은 바깥 파일은 그대로 통과. */
  if (url.origin !== self.location.origin) return;

  event.respondWith(networkFirst(req));
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const fresh = await fetch(req, { cache: 'no-store' });
    if (fresh && fresh.status === 200 && fresh.type === 'basic') {
      cache.put(req, fresh.clone()).catch(() => {});
    }
    return fresh;
  } catch (err) {
    const cached = await cache.match(req, { ignoreSearch: true });
    if (cached) return cached;

    if (req.mode === 'navigate') {
      const shell = (await cache.match('./index.html')) || (await cache.match('./'));
      if (shell) return shell;
    }

    return new Response('오프라인입니다. 인터넷에 연결한 뒤 다시 열어 주세요.', {
      status: 503,
      statusText: 'Offline',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
}
