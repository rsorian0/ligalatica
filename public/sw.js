// ── Ligalatica Service Worker ─────────────────────────────────────────────────
// Estratégia:
//   - Network-First para index.html / navegação SPA (sempre busca versão nova)
//   - Cache-First para logos e fontes (assets imutáveis ou versionados)
//   - JS/CSS da Vite: Cache-First (têm hash no nome, são imutáveis por definição)
//   - Supabase auth/storage/functions: Network-Only (sempre rede)
//   - Supabase REST GET (/rest/v1/): Stale-While-Revalidate (60s TTL)
//     → resposta instantânea do cache + atualização em background
//
// ⚠️ Incrementar CACHE_VERSION a cada deploy para forçar invalidação do cache antigo.
// ─────────────────────────────────────────────────────────────────────────────

const CACHE_VERSION  = 7; // ← incrementar a cada deploy
const CACHE_NAME     = `ligalatica-v${CACHE_VERSION}`;
const API_CACHE_NAME = `ligalatica-api-v${CACHE_VERSION}`;

// TTL para respostas cacheadas da API Supabase (ms)
// 24h: garante leitura offline por sessões longas; background fetch atualiza sempre que online.
const API_CACHE_TTL = 24 * 60 * 60 * 1000; // 24 horas

// Assets imutáveis para pré-cachear
const PRECACHE = [
  '/logo.svg',
  '/logo1.svg',
  '/logo2.svg',
  '/logo3.svg',
  '/fonts/fonts.css',
  '/fonts/courier-prime-400.woff2',
  '/fonts/courier-prime-400-italic.woff2',
  '/fonts/courier-prime-700.woff2',
  '/fonts/courier-prime-700-italic.woff2',
  '/fonts/silkscreen-400.woff2',
  '/fonts/silkscreen-700.woff2',
];

// Padrões que SEMPRE vão à rede (auth, storage, mutations, funções)
const NETWORK_ONLY_PATTERNS = [
  '/auth/v1/',       // Supabase Auth
  '/storage/v1/',    // Supabase Storage
  '/functions/v1/',  // Edge Functions
];

// ── Install: pré-cacheia assets imutáveis ────────────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

// ── Activate: limpa caches de versões anteriores e força reload nos clientes ──
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME && key !== API_CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
      .then(() =>
        // Notifica todos os tabs abertos para recarregar com os assets novos.
        // Só ocorre quando um SW *substitui* um anterior — na primeira instalação
        // não há clientes controlados, então matchAll retorna vazio.
        self.clients.matchAll({ type: 'window', includeUncontrolled: false }).then((clientList) => {
          clientList.forEach((client) => client.navigate(client.url));
        })
      )
  );
});

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Stale-While-Revalidate com TTL manual.
 *
 * Comportamento:
 *  - Cache fresco (< TTL): serve imediatamente + atualiza em background.
 *  - Cache expirado: tenta rede; se offline, serve o cache stale (fallback seguro).
 *  - Sem cache: tenta rede; se offline, retorna 503.
 *
 * Fix: o catch do bgFetch não retornava fallback — corrigido para sempre ter
 * uma Response válida quando a rede falha com cache disponível.
 */
async function staleWhileRevalidate(request, cacheName, ttl) {
  const cache  = await caches.open(cacheName);
  const cached = await cache.match(request);
  const now    = Date.now();

  /** Faz fetch e armazena no cache; retorna a Response ou lança erro de rede */
  const fetchAndCache = async () => {
    const response = await fetch(request);
    if (response.ok) await cacheWithTimestamp(cache, request, response.clone());
    return response;
  };

  if (cached) {
    const cachedAt = Number(cached.headers.get('sw-cached-at') || 0);
    const fresh    = now - cachedAt < ttl;

    if (fresh) {
      // Fresco → serve imediatamente, atualiza silenciosamente em background
      fetchAndCache().catch(() => {});
      return cached;
    }

    // Expirado → tenta rede; cai no cache stale se offline
    try {
      return await fetchAndCache();
    } catch {
      return cached; // fallback: cache stale é melhor que erro
    }
  }

  // Sem cache → rede ou erro estruturado
  try {
    return await fetchAndCache();
  } catch {
    return new Response(JSON.stringify({ error: 'offline' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

/** Clona a resposta adicionando header sw-cached-at com timestamp */
async function cacheWithTimestamp(cache, request, response) {
  const headers = new Headers(response.headers);
  headers.set('sw-cached-at', String(Date.now()));
  const body   = await response.arrayBuffer();
  const cloned = new Response(body, { status: response.status, statusText: response.statusText, headers });
  await cache.put(request, cloned);
}

// ── Fetch ─────────────────────────────────────────────────────────────────────
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Ignora requisições não-GET
  if (request.method !== 'GET') return;

  // Ignora extensões de browser
  if (!request.url.startsWith('http')) return;

  const url = new URL(request.url);

  // Network-Only para auth, storage e edge functions (nunca cachear)
  const isNetworkOnly = NETWORK_ONLY_PATTERNS.some((p) => url.pathname.includes(p));
  if (isNetworkOnly) return;

  // ── Stale-While-Revalidate para Supabase REST API GETs ───────────────────
  // Permite acesso offline à última lista de campanhas/notificações/fichas.
  // Supabase RT subscriptions cuidam da consistência em tempo real quando online.
  if (url.hostname.includes('supabase.co') && url.pathname.includes('/rest/v1/')) {
    event.respondWith(staleWhileRevalidate(request, API_CACHE_NAME, API_CACHE_TTL));
    return;
  }

  // Ignora outras chamadas externas (CDNs, etc.)
  if (url.hostname !== self.location.hostname) return;

  // ── Network-First para navegação SPA (index.html) ─────────────────────────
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
        .catch(() => caches.match('/index.html') || caches.match('/'))
    );
    return;
  }

  // ── Cache-First para assets com hash Vite (imutáveis por definição) ────────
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

  // ── Cache-First para logos, fontes e outros assets estáticos ──────────────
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

// ── Mensagens do app → SW ────────────────────────────────────────────────────
self.addEventListener('message', (event) => {
  if (!event.data) return;

  // App voltou online: limpa cache da API para forçar dados frescos
  if (event.data.type === 'INVALIDATE_API_CACHE') {
    event.waitUntil(
      caches.delete(API_CACHE_NAME).then(() => {
        console.log('[sw] API cache invalidado — dados frescos no próximo fetch');
      })
    );
  }
});
