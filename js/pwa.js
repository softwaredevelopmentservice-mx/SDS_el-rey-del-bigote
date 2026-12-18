/* Instalar como app: registra el service worker y muestra la invitación para instalar.
   Android/Chrome: botón que abre el diálogo de instalación del navegador.
   iPhone/iPad: no hay diálogo; se explica Compartir → Agregar a inicio (desde iOS 16.4 también recibe push).
   Cada página pone un contenedor <div data-instalar="clientes|panel"> donde quiere la invitación. */
(function () {
  "use strict";

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }

  const caja = document.querySelector("[data-instalar]");
  const app = caja ? caja.dataset.instalar : "clientes";
  const CERRADA = "rdb-instalar-cerrada-" + app;
  const instalada = () => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const esCelular = esIOS || /android/i.test(navigator.userAgent);
  const cerrada = () => { try { return localStorage.getItem(CERRADA) === "1"; } catch (e) { return false; } };

  document.documentElement.classList.toggle("instalada", instalada());

  const NOMBRE = app === "panel" ? "el panel" : "la app";
  const TEXTO = app === "panel"
    ? "Abre tus citas y pedidos con un toque, como cualquier app."
    : "Reserva más rápido y recibe tus recordatorios de cita.";

  let evento = null; // beforeinstallprompt guardado (Android)

  function pintar() {
    if (!caja || instalada() || cerrada() || !esCelular) { if (caja) caja.hidden = true; return; }
    if (!esIOS && !evento) { caja.hidden = true; return; }
    caja.hidden = false;
    caja.innerHTML = `
      <img src="assets/${app === "panel" ? "panel" : "app"}-192.png" alt="" width="48" height="48">
      <div class="instalar-txt"><b>Instala ${NOMBRE}</b><span>${TEXTO}</span></div>
      <button type="button" class="btn btn-red btn-sm" data-accion="instalar">Instalar</button>
      <button type="button" class="instalar-x" data-accion="cerrar" aria-label="No por ahora">×</button>`;
  }

  function guiaIOS() {
    let d = document.getElementById("guiaIOS");
    if (!d) {
      d = document.createElement("div");
      d.id = "guiaIOS";
      d.className = "guia";
      d.innerHTML = `
        <div class="guia-card" role="dialog" aria-modal="true" aria-labelledby="guiaT" tabindex="-1">
          <h2 id="guiaT">Instala ${NOMBRE} en tu iPhone</h2>
          <ol>
            <li>Abre esta página en <b>Safari</b>.</li>
            <li>Toca <b>Compartir</b> <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="(el cuadro con flecha hacia arriba)"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg> abajo en la pantalla.</li>
            <li>Elige <b>Agregar a inicio</b> y toca <b>Agregar</b>.</li>
          </ol>
          <p>Listo: te queda el ícono en tu pantalla de inicio y se abre como app.</p>
          <button type="button" class="btn btn-red" data-accion="guia-ok">Entendido</button>
        </div>`;
      document.body.appendChild(d);
      d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-accion='guia-ok']")) d.hidden = true; });
    }
    d.hidden = false;
    d.querySelector(".guia-card").focus();
  }

  async function instalar() {
    if (esIOS) { guiaIOS(); return; } // en iPhone no hay diálogo del navegador: siempre la guía
    if (evento) {
      evento.prompt();
      const r = await evento.userChoice.catch(() => null);
      evento = null;
      if (r && r.outcome === "accepted" && caja) caja.hidden = true;
    }
  }

  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); evento = e; pintar(); });
  window.addEventListener("appinstalled", () => { evento = null; if (caja) caja.hidden = true; document.documentElement.classList.add("instalada"); });
  if (caja) {
    caja.addEventListener("click", (e) => {
      const b = e.target.closest("[data-accion]");
      if (!b) return;
      if (b.dataset.accion === "instalar") instalar();
      if (b.dataset.accion === "cerrar") { try { localStorage.setItem(CERRADA, "1"); } catch (err) { /* nada */ } caja.hidden = true; }
    });
  }
  pintar();

  window.PWA = { instalada, instalar };
})();
