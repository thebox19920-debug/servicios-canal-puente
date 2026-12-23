// Mi botón administradora: instalable, sin guardar datos privados en caché.
self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', (event) => {
  // Siempre red: nunca servir una copia vieja de la puerta privada.
  event.respondWith(fetch(event.request));
});
