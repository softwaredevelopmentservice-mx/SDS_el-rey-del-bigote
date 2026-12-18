/* Instalar como app: registra el service worker y muestra la invitación para instalar.
   Android/Chrome: botón que abre el diálogo de instalación del navegador.
   iPhone/iPad: no hay diálogo; se explica Compartir → Agregar a inicio (desde iOS 16.4 también recibe push).
   Cada página pone un contenedor <div data-instalar="clientes|panel"> donde quiere la invitación. */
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

  /* ---------- iPhone: guía de instalación ----------
     Solo Safari puede instalar la app con push. Si se abrió en Chrome, Facebook, Instagram, etc.,
     primero se ofrece "Abrir en Safari" (x-safari-, iOS 17+) o copiar el enlace; al llegar a Safari
     con ?instalar=1 se abre sola la guía paso a paso con dibujos. */
  const UA = navigator.userAgent;
  const esSafari = /Safari\//.test(UA) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|DuckDuckGo|YaBrowser|Brave|FBAN|FBAV|FB_IAB|Instagram|Line\/|TikTok|musical_ly|BytedanceWebview|Snapchat|Twitter|Pinterest|LinkedInApp|WhatsApp/.test(UA);
  const ICONO = `assets/${app === "panel" ? "panel" : "app"}-192.png`;
  const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const ico = {
    compartir: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>',
    mas: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>',
    safari: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2.2 4.8-4.8 2.2 2.2-4.8z"/></svg>',
  };

  /* Dibujos de cada paso (pantalla de iPhone simplificada; el anillo dorado marca dónde tocar). */
  const marco = (contenido) => `<svg class="paso-dibujo" viewBox="0 0 180 300" aria-hidden="true">
      <rect x="4" y="4" width="172" height="292" rx="26" fill="#0b0c0f" stroke="#3a3f4a" stroke-width="2"/>
      <rect x="12" y="12" width="156" height="276" rx="19" fill="#f2f2f5"/>
      <rect x="66" y="18" width="48" height="12" rx="6" fill="#0b0c0f"/>
      ${contenido}</svg>`;
  const anillo = (cx, cy, r = 15) => `<circle class="toque" cx="${cx}" cy="${cy}" r="${r}"/><circle class="toque-2" cx="${cx}" cy="${cy}" r="${r}"/>`;
  const sitio = `<rect x="12" y="38" width="156" height="150" fill="#101114"/>
      <image href="assets/logo.svg" x="62" y="62" width="56" height="45"/>
      <rect x="40" y="118" width="100" height="9" rx="3" fill="#f4f2ee"/><rect x="52" y="133" width="76" height="6" rx="3" fill="#6e7380"/>
      <rect x="52" y="150" width="76" height="18" rx="9" fill="#d9b24a"/>`;
  const barraSafari = (marcaCompartir) => `<rect x="12" y="236" width="156" height="52" fill="#f8f8fa"/>
      <rect x="24" y="244" width="132" height="18" rx="9" fill="#e4e4ea"/><text x="90" y="257" font-size="8" text-anchor="middle" fill="#555">elreydelbigote.pages.dev</text>
      <g fill="none" stroke="#1a73e8" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M34 276l-4-4 4-4"/><path d="M58 268l4 4-4 4" stroke="#b9bdc7"/>
        <g transform="translate(83 265)"><path d="M7 0v9M4 3l3-3 3 3"/><path d="M2 6v6a1.5 1.5 0 0 0 1.5 1.5h7A1.5 1.5 0 0 0 12 12V6"/></g>
        <path d="M114 268v9h8v-9M112 268h12"/><rect x="140" y="267" width="10" height="10" rx="2"/></g>
      ${marcaCompartir ? anillo(90, 272) : ""}`;

  const PASOS = [
    { t: "Toca el botón Compartir", d: `Es el cuadro con flecha ${ico.compartir} en la barra de abajo de Safari. Si no lo ves, toca <b>···</b> y luego <b>Compartir</b>.`,
      img: () => marco(sitio + `<rect x="12" y="188" width="156" height="48" fill="#15171c"/>` + barraSafari(true)) },
    { t: "Elige “Agregar a pantalla de inicio”", d: `Desliza la lista hacia abajo hasta ver ${ico.mas} <b>Agregar a pantalla de inicio</b> y tócalo.`,
      img: () => marco(sitio.replace('fill="#101114"', 'fill="#5d5f66"') + `<rect x="12" y="120" width="156" height="168" rx="14" fill="#f2f2f5"/>
        <rect x="76" y="126" width="28" height="4" rx="2" fill="#c7c7cc"/>
        ${["Copiar", "Agregar a favoritos", "Agregar a pantalla de inicio", "Marcar en la página"].map((x, i) => `
          <rect x="22" y="${140 + i * 34}" width="136" height="28" rx="8" fill="${i === 2 ? "#fff" : "#fafafc"}"/>
          <text x="32" y="${158 + i * 34}" font-size="8.5" fill="#1c1c1e" font-weight="${i === 2 ? 700 : 400}">${x}</text>
          <rect x="138" y="${148 + i * 34}" width="10" height="10" rx="2.5" fill="none" stroke="#1c1c1e" stroke-width="1.2"/>`).join("")}
        <rect x="20" y="206" width="140" height="32" rx="9" fill="none" stroke="#d9b24a" stroke-width="2.5"/>
        ${anillo(143, 222, 10)}`) },
    { t: "Toca “Agregar”", d: "Arriba a la derecha. Si aparece <b>Abrir como app web</b>, déjalo encendido.",
      img: () => marco(`<rect x="12" y="38" width="156" height="250" fill="#f2f2f5"/>
        <text x="22" y="58" font-size="7.5" fill="#1a73e8">Cancelar</text><text x="90" y="58" font-size="7.5" font-weight="700" text-anchor="middle" fill="#1c1c1e">Agregar a inicio</text>
        <text x="158" y="58" font-size="7.5" font-weight="700" text-anchor="end" fill="#1a73e8">Agregar</text>
        <rect x="22" y="72" width="136" height="56" rx="10" fill="#fff"/>
        <image href="${ICONO}" x="30" y="80" width="40" height="40"/>
        <text x="80" y="96" font-size="9" fill="#1c1c1e">${app === "panel" ? "Panel Rey" : "Rey del Bigote"}</text><rect x="80" y="104" width="62" height="5" rx="2.5" fill="#c7c7cc"/>
        <rect x="22" y="138" width="136" height="28" rx="10" fill="#fff"/><text x="32" y="156" font-size="8.5" fill="#1c1c1e">Abrir como app web</text>
        <rect x="128" y="145" width="22" height="13" rx="6.5" fill="#34c759"/><circle cx="143.5" cy="151.5" r="5" fill="#fff"/>
        ${anillo(144, 55, 14)}`) },
    { t: app === "panel" ? "¡Listo! Ábrelo desde tu inicio" : "¡Listo! Ábrela desde tu inicio", d: app === "panel" ? "Te queda el ícono dorado del panel. Ábrelo desde ahí y en Tu negocio activa los avisos de citas y pedidos." : "Te queda el ícono junto a tus apps. Ábrela desde ahí y activa los avisos.",
      img: () => marco(`<rect x="12" y="12" width="156" height="276" rx="19" fill="#20232b"/>
        ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => `<rect x="${26 + (i % 4) * 34}" y="${48 + Math.floor(i / 4) * 44}" width="26" height="26" rx="7" fill="${["#4a90d9", "#5ac8fa", "#ff9500", "#34c759", "#af52de", "#ff3b30", "#8e8e93", "#ffcc00", "#5856d6", "#30b0c7", "#ff2d55"][i]}" opacity=".85"/>`).join("")}
        <image href="${ICONO}" x="128" y="136" width="26" height="26"/>
        <text x="141" y="172" font-size="5.5" text-anchor="middle" fill="#fff">${app === "panel" ? "Panel Rey" : "Rey del Bi…"}</text>
        ${anillo(141, 149, 18)}
        <rect x="22" y="246" width="136" height="34" rx="12" fill="#ffffff" opacity=".18"/>`) },
  ];

  function hoja(id, html) {
    let d = document.getElementById(id);
    if (!d) {
      d = document.createElement("div");
      d.id = id;
      d.className = "guia";
      document.body.appendChild(d);
      d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-accion='guia-ok']")) cerrarGuia(d); });
    }
    d.innerHTML = `<div class="guia-card" role="dialog" aria-modal="true" aria-labelledby="${id}T" tabindex="-1">${html}</div>`;
    d.hidden = false;
    d.querySelector(".guia-card").focus();
    return d;
  }
  let timer = null;
  function cerrarGuia(d) { d.hidden = true; clearInterval(timer); }

  /** No es Safari: hay que llevarlo a Safari primero. */
  function guiaOtroNavegador() {
    const url = new URL(location.href);
    url.searchParams.set("instalar", "1");
    const d = hoja("guiaSafari", `
      <h2 id="guiaSafariT">Ábrelo en Safari</h2>
      <p>En iPhone ${NOMBRE} se instala desde <b>Safari</b>, y solo así te llegan los avisos. Ábrelo ahí y te mostramos los pasos.</p>
      <button type="button" class="btn btn-red btn-lg" data-accion="safari">${ico.safari} Abrir en Safari</button>
      <button type="button" class="btn btn-line" data-accion="copiar">Copiar enlace</button>
      <p class="guia-nota" data-msg>¿No se abrió? Copia el enlace, abre <b>Safari</b> y pégalo en la barra de arriba.</p>
      <button type="button" class="guia-cerrar" data-accion="guia-ok">Ahora no</button>`);
    d.onclick = async (e) => {
      const b = e.target.closest("[data-accion]");
      if (!b) return;
      if (b.dataset.accion === "safari") location.href = "x-safari-" + url.href; // iOS 17 o más nuevo
      if (b.dataset.accion === "copiar") {
        try { await navigator.clipboard.writeText(url.href); d.querySelector("[data-msg]").innerHTML = "<b>Enlace copiado.</b> Abre Safari, toca la barra de dirección y pégalo."; }
        catch (err) { d.querySelector("[data-msg]").textContent = url.href; }
      }
    };
  }

  /** En Safari: pasos con dibujos que avanzan solos. */
  function guiaPasos() {
    const d = hoja("guiaIOS", `
      <h2 id="guiaIOST">Instala ${NOMBRE} en 4 pasos</h2>
      <div class="pasos" aria-live="polite">
        ${PASOS.map((p, i) => `<figure class="paso" data-paso="${i}" ${i ? "hidden" : ""}>
          ${p.img()}
          <figcaption><span class="paso-n">Paso ${i + 1} de ${PASOS.length}</span><b>${p.t}</b><span>${p.d}</span></figcaption>
        </figure>`).join("")}
      </div>
      <div class="pasos-nav">
        <button type="button" class="btn btn-line btn-sm" data-ir="-1" aria-label="Paso anterior">‹</button>
        <div class="pasos-puntos">${PASOS.map((_, i) => `<button type="button" data-punto="${i}" aria-label="Paso ${i + 1}"></button>`).join("")}</div>
        <button type="button" class="btn btn-line btn-sm" data-ir="1" aria-label="Paso siguiente">›</button>
      </div>
      <button type="button" class="btn btn-red" data-accion="guia-ok">Entendido</button>`);
    let i = 0;
    const ir = (n, manual) => {
      i = (n + PASOS.length) % PASOS.length;
      d.querySelectorAll(".paso").forEach((f) => { f.hidden = Number(f.dataset.paso) !== i; });
      d.querySelectorAll("[data-punto]").forEach((b) => b.setAttribute("aria-current", String(Number(b.dataset.punto) === i)));
      if (manual) clearInterval(timer);
    };
    d.onclick = (e) => {
      const a = e.target.closest("[data-ir]"), p = e.target.closest("[data-punto]");
      if (a) ir(i + Number(a.dataset.ir), true);
      if (p) ir(Number(p.dataset.punto), true);
    };
    ir(0);
    clearInterval(timer);
    if (!reducido) timer = setInterval(() => ir(i + 1), 4200);
  }

  function guiaIOS() { if (esSafari) guiaPasos(); else guiaOtroNavegador(); }

  // Llegó a Safari desde "Abrir en Safari": se abre sola la guía y se limpia el enlace.
  if (esIOS && /[?&]instalar=1/.test(location.search)) {
    const limpio = new URL(location.href);
    limpio.searchParams.delete("instalar");
    history.replaceState(history.state, "", limpio.pathname + limpio.search + limpio.hash);
    if (esSafari && !instalada()) window.addEventListener("load", () => setTimeout(guiaPasos, 400));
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
    const bloqueado = () => document.body.style.overflow === "hidden" || document.querySelector(".guia:not([hidden]), .ficha:not([hidden])");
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
      location.reload();
    });
  }
  jalarParaActualizar();

  window.PWA = { instalada, instalar, esSafari };
})();
