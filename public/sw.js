// ── Ligalatica Service Worker ─────────────────────────────────────────────────
// Estratégia:
//   - Network-First para index.html / navegação SPA (sempre busca versão nova)
//   - Cache-First para logos (assets imutáveis — mesmo nome entre deploys)
//   - JS/CSS da Vite: Cache-First (têm hash no nome, são imutáveis por definição)
//   - Network-Only para Supabase (auth, API, storage)
//
// ⚠️ Incrementar CACHE_VERSION a cada deploy para forçar invalidação do cache antigo.
// ─────────────────────────────────────────────────────────────────────────────

const CACHE_VERSION = 5; // ← incrementar a cada deploy
const CACHE_NAME = `ligalatica-v${CACHE_VERSION}`;

// Assets imutáveis para pré-cachear (logos — nome fixo entre deploys)
const PRECACHE = [
  '/logo.svg',
  '/logo1.svg',
  '/logo2.svg',
  '/logo3.svg',
];

// Padrões que NUNCA devem ser cacheados (sempre rede)
const NETWORK_ONLY = [
  '/rest/v1/',       // PostgREST (Supabase)
  '/auth/v1/',       // Supabase Auth
  '/storage/v1/',    // Supabase Storage
  '/functions/v1/',  // Edge Functions
  'supabase.co',     // qualquer chamada ao Supabase
];

// ── Install: pré-cacheia assets imutáveis ────────────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

// ── Activate: limpa caches de versões anteriores ─────────────────────────────
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// ── Fetch ─────────────────────────────────────────────────────────────────────
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Ignora requisições não-GET
  if (request.method !== 'GET') return;

  // Ignora extensões de browser
  if (!request.url.startsWith('http')) return;

  // Network-Only para Supabase e APIs
  const isNetworkOnly = NETWORK_ONLY.some((pattern) =>
    request.url.includes(pattern)
  );
  if (isNetworkOnly) return;

  const url = new URL(request.url);

  // ── Network-First para navegação SPA (index.html) ─────────────────────────
  // Crítico: evita servir index.html desatualizado após novos deploys,
  // o que causaria carregamento de chunks JS com hashes errados.
  if (request.mode === 'navigate' || url.pathname === '/' || url.pathname === '/index.html') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => {
          // Offline: usa cache (melhor que nada)
          return caches.match('/index.html') || caches.match('/');
        })
    );
    return;
  }

  // ── Cache-First para assets com hash Vite (imutáveis por definição) ────────
  // Arquivos como /assets/index-Abc123.js têm hash no nome: nunca mudam.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok && response.type === 'basic') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        });
      })
    );
    return;
  }

  // ── Cache-First para logos e outros assets estáticos ──────────────────────
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      });
    })
  );
});

// ── Push ─────────────────────────────────────────────────────────────────────
self.addEventListener('push', (event) => {
  if (!event.data) return;
  const { title = 'Ligalatica', body = '', url = '/', type = 'push' } = event.data.json();

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
      // App aberto → envia mensagem para o sininho in-app
      if (clientList.length > 0) {
        clientList.forEach(client =>
          client.postMessage({ type: 'PUSH_NOTIFICATION', notifType: type, title, body, url })
        );
        return;
      }
      // App fechado → notificação nativa do SO
      return self.registration.showNotification(title, {
        body,
        icon: '/logo1.svg',
        badge: '/logo.svg',
        data: { url },
      });
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url || '/';
  event.waitUntil(clients.openWindow(url));
});
