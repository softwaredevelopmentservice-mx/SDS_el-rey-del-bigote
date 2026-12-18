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
    const t = b64u.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(t + "===".slice((t.length + 3) % 4));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  }
  const mismaLlave = (sub, llave) => {
    const k = sub.options && sub.options.applicationServerKey;
    if (!k) return true;
    const a = new Uint8Array(k), b = bytes(llave);
    return a.length === b.length && a.every((x, i) => x === b[i]);
  };

  /** Pide permiso (debe llamarse desde un toque del usuario) y suscribe este navegador. */
  async function activar(llave) {
    if (!llave) throw new Error("sin-llave");
    if (!soportado()) throw new Error("no-soportado");
    const permiso = await Notification.requestPermission();
    if (permiso !== "granted") throw new Error(permiso === "denied" ? "bloqueado" : "sin-permiso");
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (sub && !mismaLlave(sub, llave)) { await sub.unsubscribe(); sub = null; } // cambiaron las llaves del servidor
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(llave) });
    return sub.toJSON();
  }

  /** La suscripción actual de este navegador (o null), sin pedir nada. */
  async function actual() {
    if (!soportado() || Notification.permission !== "granted") return null;
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = reg && await reg.pushManager.getSubscription();
    return sub ? sub.toJSON() : null;
  }

  let llaveCache = null;
  async function llave(apiUrl) {
    if (llaveCache) return llaveCache;
    const r = await (await fetch(apiUrl + (apiUrl.includes("?") ? "&" : "?") + "action=vapid")).json();
    llaveCache = r.llave || "";
    return llaveCache;
  }

  window.AVISOS = { estado, activar, actual, llave, esIOS };
})();
