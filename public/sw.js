const CACHE_NAME = 'nutrilens-static-v2';
const STATIC_ASSETS = [
  '/manifest.webmanifest',
  '/icons/icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
];

const OFFLINE_HTML = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="color-scheme" content="light dark" />
  <title>Sin conexión — NutriLens</title>
  <style>
    :root { color-scheme: light dark; }
    body {
      margin: 0;
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: 1.25rem;
      font-family: system-ui, -apple-system, sans-serif;
      background: #0f100e;
      color: #f3f2ed;
    }
    @media (prefers-color-scheme: light) {
      body { background: #f6f5f0; color: #141413; }
      .card { background: #ffffff; border-color: #dcd9cf; }
    }
    .card {
      max-width: 400px;
      width: 100%;
      background: #171816;
      border: 1px solid #2e312b;
      border-radius: 16px;
      padding: 1.5rem;
      text-align: center;
      box-sizing: border-box;
    }
    .badge {
      display: inline-grid;
      place-items: center;
      width: 44px;
      height: 44px;
      border-radius: 12px;
      background: #ff6b3d;
      color: #0f100e;
      font-weight: 800;
      margin-bottom: 0.75rem;
    }
    h1 { font-size: 1.15rem; margin: 0 0 0.5rem; }
    p { font-size: 0.9rem; opacity: 0.78; margin: 0 0 1.25rem; line-height: 1.5; }
    button {
      background: #ff6b3d;
      color: #0f100e;
      border: 0;
      border-radius: 999px;
      padding: 0.65rem 1.4rem;
      font-weight: 700;
      font-size: 0.9rem;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="badge" aria-hidden="true">NL</div>
    <h1>Estás sin conexión a internet</h1>
    <p>NutriLens necesita conexión para sincronizar tu diario nutricional y analizar fotos.</p>
    <button type="button" onclick="window.location.reload()">Reintentar conexión</button>
  </main>
</body>
</html>`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .catch((err) => console.warn('SW precache warning:', err))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')) return;

  // Navegación de documentos HTML: network-first con respaldo offline limpio
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response(OFFLINE_HTML, {
            status: 200,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          })
      )
    );
    return;
  }

  // Iconos y manifest: stale-while-revalidate para permitir actualizaciones sin bloqueo
  if (STATIC_ASSETS.includes(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkPromise;
      })
    );
  }
});
