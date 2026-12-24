/* Service worker de El Rey del Bigote: hace que el sitio y el panel abran como app y carguen rápido.
   - Páginas (HTML): primero la red; si no hay internet, la última copia guardada.
   - CSS, JS, imágenes y fuentes: primero la copia guardada, y se actualiza por detrás.
   - La API (otro dominio) nunca se guarda: citas, pedidos y piezas siempre van en vivo.
   Al cambiar archivos del sitio, sube VERSION aquí y el ?v= de index.html y admin.html (los dos el mismo):
   así la página nueva nunca se mezcla con CSS/JS viejo guardado en el celular. */
const VERSION = "rdb-2026-12-23e";
const BASE = [
  "./", "index.html", "admin.html", "css/styles.css", "css/admin.css",
  "js/config.js", "js/negocio.js", "js/promo-iconos.js", "js/tienda.js", "js/app.js", "js/tienda-ui.js", "js/pantallas.js", "js/pwa.js", "js/privacidad.js", "js/sds-instalar.js", "css/sds-instalar.css", "js/avisos.js", "js/cuenta.js", "js/splash.js",
  "js/admin.js", "js/admin-tienda.js", "js/admin-clientes.js", "js/admin-bandeja.js", "js/admin-uso.js", "js/admin-ventas.js", "js/admin-perfil.js", "assets/logo.svg", "assets/icono.svg", "assets/app-192.png", "assets/panel-192.png", "assets/badge-96.png", "assets/productos-pomada-recorte.webp", "assets/productos-fussion-blue-recorte.webp",
];

self.addEventListener("install", (e) => {
  // cache: "reload" = bajar todo nuevo de internet, no de la memoria del navegador
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(BASE.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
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
    }).catch(() => guardada || caches.match(req, { ignoreSearch: true }));
    return guardada || red;
  }));
});

/* ---------- avisos push ---------- */
self.addEventListener("push", (e) => {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch (err) { m = { cuerpo: e.data && e.data.text() }; }
  const titulo = m.titulo || m.negocio || "El Rey del Bigote";
  // Si el panel o el sitio están abiertos, que se pongan al día solos.
  self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ws) => ws.forEach((w) => w.postMessage({ tipo: "push", tag: m.tag || "" })));
  e.waitUntil(self.registration.showNotification(titulo, {
    body: m.cuerpo || "",
    icon: (m.url || "").startsWith("/admin") ? "assets/panel-192.png" : "assets/app-192.png",
    badge: "assets/badge-96.png",
    image: m.imagen || undefined,
    tag: m.tag || undefined,
    renotify: !!m.tag,
    data: { url: m.url || "/" },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const destino = new URL((e.notification.data && e.notification.data.url) || "/", self.location.origin);
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ventanas) => {
    const mismaApp = (u) => new URL(u).pathname.startsWith("/admin") === destino.pathname.startsWith("/admin");
    const v = ventanas.find((w) => mismaApp(w.url));
    if (v) return v.focus().then((w) => (w && "navigate" in w ? w.navigate(destino.href) : w));
    return self.clients.openWindow(destino.href);
  }));
});
