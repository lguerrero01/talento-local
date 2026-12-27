// Service worker: hace instalable la app y muestra los avisos push (vacantes de tu zona, estados, mensajes).
// Sin conexión abre la última versión vista. Solo guarda archivos de la app: nunca datos de Supabase.

const CACHE = 'app-v1';
const MAX_FILES = 100;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function save(key, res) {
  const cache = await caches.open(CACHE);
  await cache.put(key, res);
  // Cada deploy trae archivos con nombre nuevo: se borran los más viejos.
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_FILES)).map((k) => cache.delete(k)));
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;

  // Páginas: siempre de la red; la copia (una sola, sirve para cualquier ruta) es para cuando no hay conexión.
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request).then(
        (res) => {
          if (res.ok && !res.redirected && res.headers.get('content-type')?.includes('text/html')) e.waitUntil(save('/', res.clone()));
          return res;
        },
        async () => (await caches.match('/')) ?? Response.error(),
      ),
    );
    return;
  }

  // JS y CSS con hash en el nombre: no cambian nunca, van primero de la copia.
  const hashed = /-[A-Z0-9]{8}\.(js|css)$/.test(url.pathname);
  if (!hashed && !/\.(png|ico|webmanifest)$/.test(url.pathname)) return;
  const network = () =>
    fetch(e.request).then((res) => {
      if (res.ok) e.waitUntil(save(e.request, res.clone()));
      return res;
    });
  e.respondWith(
    hashed
      ? caches.match(e.request).then((hit) => hit ?? network())
      : network().catch(async () => (await caches.match(e.request)) ?? Response.error()),
  );
});

self.addEventListener('push', (e) => {
  let data = {};
  try {
    data = e.data ? e.data.json() : {};
  } catch {
    data = { body: e.data && e.data.text() };
  }
  e.waitUntil(
    self.registration.showNotification(data.title || 'Empleate Digital', {
      body: data.body || '',
      icon: 'icon-192.png',
      badge: 'icon-192.png',
      tag: data.tag,
      data: { url: data.url || '/' },
    }),
  );
});

// Al tocar el aviso: enfoca una pestaña abierta de la app o abre una nueva en el enlace.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/', self.registration.scope).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => c.url.startsWith(self.registration.scope));
      if (open) return open.focus().then((c) => c.navigate(url));
      return self.clients.openWindow(url);
    }),
  );
});
