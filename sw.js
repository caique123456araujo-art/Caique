// FootballUniverse 4.13.0 — offline do jogo publicado.
const CACHE = 'footballuniverse-v4-13-0';
const ASSETS = ['./', 'index.html', 'manifest.webmanifest', 'icon.svg', 'privacy.html'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;

  // Página do jogo: tenta a rede primeiro para não prender o jogador numa
  // versão velha; sem internet, abre a cópia guardada neste aparelho.
  if (event.request.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/')) {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then(cache => cache.put('index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('index.html', { ignoreSearch: true }))
    );
    return;
  }

  // No GitHub Pages via branch, os PNG entram como .b64 porque a integração
  // não grava binário; o service worker materializa o PNG e guarda em cache.
  if (/\/icon(?:-maskable)?-(?:192|512)\.png$/.test(url.pathname)) {
    event.respondWith(
      caches.match(event.request, { ignoreSearch: true }).then(cached => cached || fetch(url.pathname.split('/').pop() + '.b64')
        .then(response => response.text())
        .then(base64 => {
          const binary = atob(base64.trim());
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
          const png = new Response(bytes, { headers: { 'Content-Type': 'image/png' } });
          caches.open(CACHE).then(cache => cache.put(event.request, png.clone()));
          return png;
        }))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(cached => cached || fetch(event.request).then(response => {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(event.request, copy));
      }
      return response;
    }))
  );
});
