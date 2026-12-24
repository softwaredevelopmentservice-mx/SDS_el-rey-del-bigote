/* App: registra el service worker (actualizaciones solas) y "jalar para actualizar" en la app instalada.
   La invitación y la guía para instalar están en js/sds-instalar.js. */
(function () {
  "use strict";

  /* Actualizaciones: al abrir o volver a la app se busca versión nueva; cuando llega, la página se
     recarga una vez sola para mostrarla (antes había que cerrar y abrir la app dos veces). */
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    const habiaVersion = !!navigator.serviceWorker.controller;
    let recargando = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!habiaVersion || recargando) return; // la primera instalación no necesita recargar
      recargando = true;
      window.scrollTo(0, 0);
      location.reload();
    });
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((reg) => {
        const buscar = () => reg.update().catch(() => {});
        document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") buscar(); });
        setInterval(buscar, 30 * 60 * 1000);
      }).catch(() => {});
    });
  }

  /* Instalar como app: guía para iPhone y Android en js/sds-instalar.js (pieza reusable de SDS). */
  const SI = window.SdsInstalar || { instalada: () => false, instalar: () => {}, esSafari: false };
  const instalada = SI.instalada;

  /* ---------- jalar hacia abajo para actualizar (solo en la app instalada) ----------
     iPhone no lo trae en las apps instaladas desde un sitio. Arriba de todo, jalar ~80px y soltar:
     busca versión nueva y recarga. No se activa con una ventana abierta ni al deslizar de lado. */
  function jalarParaActualizar() {
    if (!instalada() || !("ontouchstart" in window)) return;
    const UMBRAL = 80;
    const ind = document.createElement("div");
    ind.className = "jalar";
    ind.setAttribute("aria-hidden", "true");
    ind.innerHTML = `<img src="assets/logo.svg" alt="">`;
    document.body.appendChild(ind);
    let y0 = null, x0 = 0, dy = 0, activo = false;
    const bloqueado = () => document.body.style.overflow === "hidden" || document.querySelector(".guia:not([hidden]), .ficha:not([hidden]), .sdsi-hoja:not([hidden])");
    window.addEventListener("touchstart", (e) => {
      if (window.scrollY > 0 || bloqueado() || e.touches.length !== 1) { y0 = null; return; }
      y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; activo = false;
    }, { passive: true });
    window.addEventListener("touchmove", (e) => {
      if (y0 === null) return;
      const t = e.touches[0];
      dy = t.clientY - y0;
      if (!activo && (Math.abs(t.clientX - x0) > Math.abs(dy) || dy < 8 || window.scrollY > 0)) { if (dy < 0) y0 = null; return; }
      activo = true;
      const d = Math.min(dy * 0.5, UMBRAL + 20);
      ind.style.transform = `translate(-50%, ${d}px) rotate(${d * 3}deg)`;
      ind.style.opacity = String(Math.min(1, d / UMBRAL));
      ind.classList.toggle("listo", d >= UMBRAL * 0.9);
    }, { passive: true });
    window.addEventListener("touchend", async () => {
      if (y0 === null || !activo) { y0 = null; return; }
      y0 = null;
      if (!ind.classList.contains("listo")) { ind.style.transform = ""; ind.style.opacity = "0"; return; }
      ind.classList.add("girando");
      ind.style.transform = "translate(-50%, 70px)";
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) await Promise.race([reg.update(), new Promise((r) => setTimeout(r, 2500))]);
      } catch (err) { /* sin internet: igual recarga */ }
      window.scrollTo(0, 0);
      location.reload();
    });
  }
  // Al jalar para actualizar (o recargar) se vuelve a abrir hasta arriba, no donde estaba.
  try { if ("scrollRestoration" in history) history.scrollRestoration = "manual"; } catch (e) { /* */ }
  jalarParaActualizar();

  window.PWA = { instalada, instalar: SI.instalar, esSafari: SI.esSafari };

  /* Conteo anónimo de la app de clientes (lo ve Lando en el panel): un aviso por día y por celular,
     diciendo si la abrieron instalada o en el navegador. El id es al azar y no se liga a la cuenta. */
  (function contarUso() {
    const C = window.BARBERIA || {};
    if (!C.apiUrl || /\/admin(\.html)?\/?$/.test(location.pathname)) return; // el panel no cuenta
    let id = "";
    try { id = localStorage.getItem("rdb-dispositivo") || ""; } catch (e) { return; }
    if (!/^[a-z0-9]{12,40}$/.test(id)) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join("") + Date.now().toString(36);
      try { localStorage.setItem("rdb-dispositivo", id); } catch (e) { return; }
    }
    const ua = navigator.userAgent;
    const plataforma = SI.esIOS || /iphone|ipad|ipod/i.test(ua) ? "ios" : /android/i.test(ua) ? "android" : "otro";
    const enviar = () => {
      const modo = instalada() ? "app" : "web";
      const hoy = new Date().toLocaleDateString("en-CA");
      const clave = "rdb-uso-" + modo;
      try { if (localStorage.getItem(clave) === hoy) return; } catch (e) { return; }
      fetch(C.apiUrl, { method: "POST", keepalive: true, body: JSON.stringify({ action: "uso", dispositivo: id, modo, plataforma }) })
        .then((r) => r.json()).then((r) => { if (r && r.ok) try { localStorage.setItem(clave, hoy); } catch (e) { /* */ } })
        .catch(() => {});
    };
    enviar();
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") enviar(); });
  })();
})();
