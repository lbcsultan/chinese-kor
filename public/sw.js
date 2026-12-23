/* 중국어 첫걸음 서비스 워커
 * - 화면(HTML·RSC): 네트워크 먼저, 안 되면 저장해 둔 것 (오프라인에서도 열림)
 * - /_next/static: 한 번 받으면 저장 (파일 이름에 해시가 있어 바뀌지 않음)
 * - /data: 저장한 것을 바로 쓰고 뒤에서 새로 받아 둠
 * - /audio: 처음 들을 때 받아서 저장, 다음부터는 저장한 것으로 (전체 76MB를 미리 받지 않음)
 */
const VERSION = "v3";
const PAGES = `pages-${VERSION}`;
const STATIC = `static-${VERSION}`;
const DATA = `data-${VERSION}`;
const AUDIO = "audio-v1"; // 녹음은 앱을 고쳐도 그대로 쓸 수 있게 따로 둔다
const KEEP = [PAGES, STATIC, DATA, AUDIO];

const PRECACHE_PAGES = ["/", "/study", "/review", "/quiz", "/tones", "/chars", "/words", "/topics", "/typing", "/typing/free", "/reader", "/guide", "/guide/tricky", "/guide/unfamiliar", "/guide/sound", "/settings"];
// ime.json: 자유 입력 사전 (gzip 약 460 KB). 여행 중처럼 인터넷이 안 될 때도 처음부터 쓰도록 미리 받는다
const PRECACHE_DATA = ["/data/chars-lite.json", "/data/words-lite.json", "/data/audio.json", "/data/ime.json"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const data = await caches.open(DATA);
      await Promise.allSettled(PRECACHE_DATA.map((u) => data.add(u)));
      const pages = await caches.open(PAGES);
      await Promise.allSettled(PRECACHE_PAGES.map((u) => pages.add(u)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (!KEEP.includes(key)) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  const fresh = fetch(request)
    .then((res) => {
      if (res.ok) cache.put(request, res.clone());
      return res;
    })
    .catch(() => hit);
  return hit || fresh;
}

async function networkFirst(request, cacheName, fallbackUrl) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch (e) {
    const hit = (await cache.match(request)) || (fallbackUrl && (await cache.match(fallbackUrl)));
    if (hit) return hit;
    throw e;
  }
}

/** 녹음: 오디오 태그는 Range 로 일부만 요청하는데 206 응답은 저장할 수 없어서, 파일 전체를 받아 저장하고 전체를 돌려준다 */
async function audio(request) {
  const url = new URL(request.url);
  const key = url.origin + url.pathname;
  const cache = await caches.open(AUDIO);
  const hit = await cache.match(key);
  if (hit) return hit;
  const res = await fetch(key);
  if (res.ok) await cache.put(key, res.clone());
  return res;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const p = url.pathname;

  if (p.startsWith("/audio/")) return event.respondWith(audio(request));
  if (p.startsWith("/_next/static/") || p.startsWith("/icons/")) return event.respondWith(cacheFirst(request, STATIC));
  if (p.startsWith("/data/")) return event.respondWith(staleWhileRevalidate(request, DATA));
  if (p === "/sw.js" || p.startsWith("/_next/")) return; // 개발용 요청 등은 그대로
  if (request.mode === "navigate") return event.respondWith(networkFirst(request, PAGES, "/"));
  // 화면 이동 때 받는 RSC 데이터와 그 밖의 같은 출처 요청
  event.respondWith(networkFirst(request, PAGES));
});
