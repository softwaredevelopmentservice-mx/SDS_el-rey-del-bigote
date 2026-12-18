/* Modo app del sitio: en el celular (o instalado) la página larga se vuelve pantallas con barra abajo.
   Cada pantalla tiene su #ancla, así los enlaces de siempre (#reserva, #precios…) llevan a su pantalla
   y el botón "atrás" del celular regresa a la anterior. En computadora no cambia nada. */
(function () {
  "use strict";

  // pantalla -> secciones que muestra (en orden)
  const PANTALLAS = {
    inicio: ["inicio", "promos", "lando", "visitanos"],
    precios: ["precios"],
    reserva: ["reserva"],
    tienda: ["tienda"],
    cuenta: ["cuenta"],
  };
  const seccionA = {};
  Object.entries(PANTALLAS).forEach(([p, ids]) => ids.forEach((id) => { seccionA[id] = p; }));

  const raiz = document.documentElement;
  const consulta = window.matchMedia("(max-width: 760px)");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const scrollDe = {};       // se recuerda dónde iba cada pantalla
  let actual = "";

  const enModoApp = () => consulta.matches || raiz.classList.contains("instalada");

  // Marca cada sección con su pantalla; el pie va al final de Inicio.
  Object.entries(seccionA).forEach(([id, p]) => { const el = document.getElementById(id); if (el) el.dataset.pantalla = p; });
  const pie = document.querySelector(".foot");
  if (pie) pie.dataset.pantalla = "inicio";
  const cinta = document.querySelector(".ticker");
  if (cinta) cinta.dataset.pantalla = "inicio";

  function destino(hash) {
    const id = decodeURIComponent(String(hash || "").replace(/^#/, ""));
    if (PANTALLAS[id]) return { pantalla: id, seccion: id };
    if (seccionA[id]) return { pantalla: seccionA[id], seccion: id };
    return { pantalla: "inicio", seccion: "" };
  }

  /** Cambio animado (View Transitions). Si otra la interrumpe, solo se salta la animación. */
  function transicion(fn) {
    const t = document.startViewTransition(fn);
    [t.ready, t.finished, t.updateCallbackDone].forEach((pr) => pr && pr.catch(() => {}));
  }

  function mostrar(hash, { animar = true } = {}) {
    if (!raiz.classList.contains("modo-app")) return;
    const d = destino(hash);
    const cambia = d.pantalla !== actual;
    if (actual) scrollDe[actual] = window.scrollY;

    const aplicar = () => {
      document.querySelectorAll("[data-pantalla]").forEach((el) => el.classList.toggle("pantalla-on", el.dataset.pantalla === d.pantalla));
      document.querySelectorAll(".tabbar a").forEach((a) => {
        if (a.dataset.tab === d.pantalla) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
      });
      actual = d.pantalla;
      raiz.dataset.vista = d.pantalla;
      // Sección interna (ej. #promos dentro de Inicio): ir a ella; si no, donde se había quedado.
      const sec = d.seccion && d.seccion !== d.pantalla ? document.getElementById(d.seccion) : null;
      if (sec) sec.scrollIntoView({ block: "start" });
      else window.scrollTo(0, cambia ? (scrollDe[d.pantalla] || 0) : 0);
      document.dispatchEvent(new CustomEvent("pantalla", { detail: d.pantalla }));
    };

    if (cambia && animar && !reduced && document.startViewTransition) transicion(aplicar);
    else aplicar();
  }

  function activar() {
    const on = enModoApp();
    raiz.classList.toggle("modo-app", on);
    if (on) { actual = ""; mostrar(location.hash, { animar: false }); }
    else { document.querySelectorAll(".pantalla-on").forEach((el) => el.classList.remove("pantalla-on")); delete raiz.dataset.vista; raiz.classList.remove("cabecera-oculta"); }
  }

  /* En Inicio el encabezado se esconde mientras se ve el título grande, y aparece al bajar. */
  let pendiente = false;
  function cabecera() {
    pendiente = false;
    const titulo = document.querySelector(".hero h1");
    const umbral = titulo ? titulo.getBoundingClientRect().bottom + window.scrollY - 60 : 160;
    raiz.classList.toggle("cabecera-oculta", raiz.classList.contains("modo-app") && actual === "inicio" && window.scrollY < umbral);
  }
  window.addEventListener("scroll", () => { if (!pendiente) { pendiente = true; requestAnimationFrame(cabecera); } }, { passive: true });
  document.addEventListener("pantalla", cabecera);

  window.addEventListener("hashchange", () => mostrar(location.hash));
  // Enlaces a la misma pantalla en la que ya estás (ej. "Reservar" estando en Reservar): vuelve arriba.
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || !raiz.classList.contains("modo-app")) return;
    const h = a.getAttribute("href");
    if (h.length < 2) return;
    if (h === location.hash) { e.preventDefault(); mostrar(h, { animar: false }); }
    else if (e.defaultPrevented) { location.hash = h; } // otro script canceló el salto: igual cambiamos de pantalla
  });
  consulta.addEventListener("change", activar);
  activar();

  window.PANTALLAS = { ir: (p) => { location.hash = p; }, actual: () => actual };
})();
