/* Service worker de El Rey del Bigote: hace que el sitio y el panel abran como app y carguen rápido.
   - Páginas (HTML): primero la red; si no hay internet, la última copia guardada.
   - CSS, JS, imágenes y fuentes: primero la copia guardada, y se actualiza por detrás.
   - La API (otro dominio) nunca se guarda: citas, pedidos y piezas siempre van en vivo.
   Al cambiar archivos del sitio, sube VERSION para que los celulares tomen lo nuevo. */
const VERSION = "rdb-2026-12-17";
const BASE = [
  "./", "index.html", "admin.html", "css/styles.css", "css/admin.css",
  "js/config.js", "js/negocio.js", "js/tienda.js", "js/app.js", "js/tienda-ui.js", "js/pantallas.js", "js/pwa.js",
  "js/admin.js", "js/admin-tienda.js", "assets/logo.svg", "assets/icono.svg", "assets/app-192.png", "assets/panel-192.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const esMismoSitio = (url) => url.origin === self.location.origin;
const esFuente = (url) => /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (!esMismoSitio(url) && !esFuente(url)) return; // API, WhatsApp, mapas: directo a la red

  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then((res) => {
      const copia = res.clone();
      caches.open(VERSION).then((c) => c.put(req, copia));
      return res;
    }).catch(() => caches.match(req).then((r) => r || caches.match(url.pathname.startsWith("/admin") ? "admin.html" : "index.html"))));
    return;
  }

  e.respondWith(caches.match(req).then((guardada) => {
    const red = fetch(req).then((res) => {
      if (res.ok || res.type === "opaque") { const copia = res.clone(); caches.open(VERSION).then((c) => c.put(req, copia)); }
      return res;
    }).catch(() => guardada);
    return guardada || red;
  }));
});
