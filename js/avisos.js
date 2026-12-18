/* Notificaciones push del navegador, compartido por el sitio (cuenta del cliente) y el panel.
   window.AVISOS.estado()  -> "listo" | "sin-permiso" | "bloqueado" | "instalar-ios" | "no-soportado"
   window.AVISOS.activar(llavePublica) -> la suscripción (toJSON) para mandarla a la API.
   En iPhone los avisos solo funcionan con la app instalada (Compartir → Agregar a inicio), iOS 16.4 o más. */
(function () {
  "use strict";

  const esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const instalada = () => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const soportado = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

  function estado() {
    if (esIOS && !instalada()) return "instalar-ios";
    if (!soportado()) return "no-soportado";
    if (Notification.permission === "denied") return "bloqueado";
    if (Notification.permission === "granted") return "listo";
    return "sin-permiso";
  }

  function bytes(b64u) {
    // Se ignora cualquier cosa que no sea base64url (espacios, comillas…) para no tronar en atob.
    const t = String(b64u || "").replace(/^\s*[A-Z_]+\s*=\s*/, "").replace(/[^A-Za-z0-9_-]/g, "").replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(t + "===".slice((t.length + 3) % 4));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  }
  const mismaLlave = (sub, llave) => {
    const k = sub.options && sub.options.applicationServerKey;
    if (!k) return true;
    const a = new Uint8Array(k), b = bytes(llave);
    return a.length === b.length && a.every((x, i) => x === b[i]);
  };

  // Se dejan listos el service worker y la llave desde que abre la página: en iPhone, pushManager.subscribe
  // tiene que llamarse en el mismo toque del usuario, sin esperar nada antes (si no, iOS lo rechaza).
  let regCache = null, llaveCache = null;
  if (soportado()) navigator.serviceWorker.ready.then((r) => { regCache = r; }).catch(() => {});

  const error = (e) => new Error(Notification.permission === "denied" ? "bloqueado" : (e && (e.name || e.message)) || "error");

  /**
   * Activa los avisos en este navegador y regresa la suscripción. Llamar directo desde el toque.
   * subscribe() mismo pide el permiso; así el iPhone lo cuenta como parte del toque.
   * llave: texto, promesa o función que regresa la llave pública.
   */
  async function activar(llave) {
    if (!soportado()) throw new Error("no-soportado");
    if (Notification.permission === "denied") throw new Error("bloqueado");
    const lista = typeof llave === "string" ? llave : llaveCache;

    // Camino rápido (el bueno para iPhone): todo listo, se suscribe sin esperar nada antes.
    if (regCache && lista) {
      try {
        const sub = await regCache.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(lista) });
        return sub.toJSON();
      } catch (e) {
        if (e && e.name === "InvalidStateError") { // suscrito con otra llave: se cambia
          const vieja = await regCache.pushManager.getSubscription();
          if (vieja) await vieja.unsubscribe();
          const sub = await regCache.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(lista) }).catch((x) => { throw error(x); });
          return sub.toJSON();
        }
        throw error(e);
      }
    }

    // Camino lento (por si aún no cargaba la llave): permiso primero, luego lo demás.
    const permiso = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (permiso !== "granted") throw new Error(permiso === "denied" ? "bloqueado" : "sin-permiso");
    if (typeof llave === "function") llave = llave();
    llave = await llave;
    if (!llave) throw new Error("sin-llave");
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (sub && !mismaLlave(sub, llave)) { await sub.unsubscribe(); sub = null; }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(llave) }).catch((x) => { throw error(x); });
    return sub.toJSON();
  }

  /** La suscripción actual de este navegador (o null), sin pedir nada. */
  async function actual() {
    if (!soportado() || Notification.permission !== "granted") return null;
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = reg && await reg.pushManager.getSubscription();
    return sub ? sub.toJSON() : null;
  }

  async function llave(apiUrl) {
    if (llaveCache) return llaveCache;
    const r = await (await fetch(apiUrl + (apiUrl.includes("?") ? "&" : "?") + "action=vapid")).json();
    llaveCache = r.llave || "";
    return llaveCache;
  }

  window.AVISOS = { estado, activar, actual, llave, esIOS };
})();
