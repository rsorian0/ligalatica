// ── Ligalatica Service Worker ─────────────────────────────────────────────────
// Estratégia: Cache-First para assets estáticos, Network-First para API/auth.
// Preparado para Web Push (Fase 4) via VAPID.
// ─────────────────────────────────────────────────────────────────────────────

const CACHE_NAME = 'ligalatica-v1';

// Assets para pré-cachear na instalação
const PRECACHE = [
  '/',
  '/index.html',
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

// ── Install: pré-cacheia assets críticos ─────────────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

// ── Activate: limpa caches antigos ───────────────────────────────────────────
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

// ── Fetch: Cache-First para estático, Network-First para API ─────────────────
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Ignora requisições não-GET
  if (request.method !== 'GET') return;

  // Ignora extensões de browser e chrome-extension
  if (!request.url.startsWith('http')) return;

  // Network-Only para Supabase e APIs
  const isNetworkOnly = NETWORK_ONLY.some((pattern) =>
    request.url.includes(pattern)
  );
  if (isNetworkOnly) return; // deixa o browser lidar normalmente

  // Cache-First para assets estáticos
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;

      return fetch(request)
        .then((response) => {
          // Cacheia apenas respostas OK de mesma origem
          if (
            response.ok &&
            response.type === 'basic' &&
            !request.url.includes('vite') // não cacheia HMR
          ) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => {
          // Offline fallback: retorna index.html para navegação SPA
          if (request.mode === 'navigate') {
            return caches.match('/index.html');
          }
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
