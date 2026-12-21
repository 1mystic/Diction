/* Offline shell, and cross-origin isolation for static hosts.
   Cross-origin isolation (COOP/COEP headers) lets WebAssembly use several threads, which makes the on-device voice and recogniser faster.
   `serve.py` sends the headers itself; on a host that cannot (GitHub Pages) this worker adds them to same-origin responses. */
const V = 'diction-v19';
const SHELL = ['./', 'index.html', 'css/app.css','css/games.css','js/edition.js','js/games.js','js/result-card.js','js/daily-words.js','js/daily-craft.js','js/daily-finale.js','js/daily-speech.js','1.jpg','js/clips.js','data/pack-1.json','data/images.json', 'js/app.js', 'js/util.js', 'js/store.js', 'js/wasm.js', 'js/fit.js', 'js/sound.js', 'js/imgscore.js', 'js/images.js', 'js/speech.js', 'js/tts.js','js/tts-worker.js', 'js/curriculum.js', 'js/select.js', 'favicon.svg','icon-32.png','icon-180.png', 'assets/original-bird.png', 'wasm/core.wasm', 'data/meta.json', 'data/index.json'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('diction-v') && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
const isolate = (r) => {
  if (!r || r.status === 0 || r.type === 'opaque') return r;
  const h = new Headers(r.headers);
  h.set('Cross-Origin-Embedder-Policy', 'credentialless'); h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Resource-Policy', 'same-origin');
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
};
self.addEventListener('fetch', (e) => {
  const rq = e.request, u = new URL(rq.url);
  if (rq.method !== 'GET' || u.origin !== location.origin) return;
  if (rq.cache === 'only-if-cached' && rq.mode !== 'same-origin') return;
  /* network first so updates always arrive; the cache answers when offline */
  e.respondWith(fetch(rq).then((r) => { if (r.ok) { const cp = r.clone(); caches.open(V).then((c) => c.put(rq, cp)); } return isolate(r); }).catch(() => caches.match(rq).then(isolate)));
});
