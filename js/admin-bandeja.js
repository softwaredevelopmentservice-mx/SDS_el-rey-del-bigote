/* Panel → Notificaciones: la campana de arriba muestra los avisos que le han llegado al dueño
   (cita nueva, pedido, solicitud de cancelación…) y cuántos no ha visto. Al abrirla se marcan como
   leídos (se siguen viendo resaltados hasta cerrarla). Tocar uno lleva a donde corresponde. */
(function () {
  "use strict";
  const A = window.ADMIN;
  const $ = (s, r) => (r || document).querySelector(s);
  if (!A || !$("#refresh")) return;
  const esc = A.esc;

  const ICO = {
    cita: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    pedido: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1 12H6Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
    solicitud: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M9.5 13.5l5 5M14.5 13.5l-5 5"/></svg>',
    aviso: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>',
  };
  const haceCuanto = (seg) => {
    const m = Math.floor((Date.now() / 1000 - seg) / 60);
    if (m < 1) return "ahora";
    if (m < 60) return `hace ${m} min`;
    const h = Math.floor(m / 60);
    if (h < 24) return `hace ${h} h`;
    const d = Math.floor(h / 24);
    return d === 1 ? "ayer" : `hace ${d} días`;
  };

  // campana junto a "Actualizar"
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "icon-btn"; btn.id = "toBandeja";
  btn.setAttribute("aria-label", "Notificaciones"); btn.title = "Notificaciones";
  btn.innerHTML = ICO.aviso + '<span class="icon-badge" id="bandejaBadge" hidden>0</span>';
  $("#refresh").before(btn);

  const hoja = document.createElement("div");
  hoja.className = "sheet bandeja-panel"; hoja.hidden = true;
  hoja.innerHTML = `<div class="sheet-card" role="dialog" aria-modal="true" aria-labelledby="bjT" tabindex="-1">
    <button type="button" class="icon-btn sheet-x" data-cerrar aria-label="Cerrar"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    <h2 id="bjT">Notificaciones</h2>
    <div class="bj-filtros" role="tablist">
      <button type="button" role="tab" data-f="todas" aria-selected="true">Todas</button>
      <button type="button" role="tab" data-f="nuevas" aria-selected="false">Sin leer <b data-n></b></button>
    </div>
    <ul class="bandeja" id="bandejaPanel"></ul>
  </div>`;
  document.body.appendChild(hoja);

  let mensajes = [], sinLeer = 0, filtro = "todas", cargando = null, marcar = null;

  const DEMO_MSGS = () => {
    const ahora = Math.floor(Date.now() / 1000);
    return [
      { id: 3, titulo: "Nueva cita", cuerpo: "Mateo Ramírez · mañana · 4:00 pm · Corte de adulto", url: "/admin#citas", tipo: "cita", creado: ahora - 300, leido: false },
      { id: 2, titulo: "Nuevo pedido", cuerpo: "Jesús Méndez · 2 piezas · $330", url: "/admin#tienda", tipo: "pedido", creado: ahora - 5400, leido: false },
      { id: 1, titulo: "Solicitud de cancelación", cuerpo: "Luis Pérez · lun 21/12 · 10:00 am", url: "/admin#citas", tipo: "solicitud", creado: ahora - 90000, leido: true },
    ];
  };

  function pintarBadge() {
    const b = $("#bandejaBadge");
    b.hidden = !sinLeer; b.textContent = sinLeer > 9 ? "9+" : sinLeer;
    btn.setAttribute("aria-label", sinLeer ? `Notificaciones, ${sinLeer} sin leer` : "Notificaciones");
  }
  function pintarLista() {
    const lista = filtro === "nuevas" ? mensajes.filter((m) => !m.leido || m.recien) : mensajes;
    $("[data-n]", hoja).textContent = sinLeer || mensajes.filter((m) => m.recien).length || "";
    $("#bandejaPanel").innerHTML = lista.length ? lista.map((m) => `
      <li class="${m.leido && !m.recien ? "" : "nuevo"}"><a href="${esc(m.url || "/admin#citas")}" data-id="${m.id}">
        <span class="bj-ico bj-ico-${esc(m.tipo)}" aria-hidden="true">${ICO[m.tipo] || ICO.aviso}</span>
        <span class="bj-txt"><b>${esc(m.titulo)}</b><span>${esc(m.cuerpo)}</span><small>${haceCuanto(m.creado)}</small></span>
        ${m.leido && !m.recien ? "" : '<i class="bj-punto" aria-label="Sin leer"></i>'}
      </a></li>`).join("")
      : `<li class="bj-vacia">${filtro === "nuevas" ? "No tienes notificaciones sin leer." : "Aquí van a quedar los avisos de citas, pedidos y solicitudes de cancelación."}</li>`;
  }

  async function cargar() {
    if ($("#app").hidden) return;
    if (cargando) return cargando;
    cargando = (async () => {
      try {
        if (A.DEMO) { if (!mensajes.length) mensajes = DEMO_MSGS(); }
        else {
          const r = await A.api("bandeja");
          if (r.ok) {
            const recientes = new Set(mensajes.filter((m) => m.recien).map((m) => m.id));
            mensajes = r.mensajes.map((m) => Object.assign(m, { recien: recientes.has(m.id) }));
          }
        }
        sinLeer = mensajes.filter((m) => !m.leido).length;
        pintarBadge();
        if (!hoja.hidden) { pintarLista(); marcarLeidas(); }
      } catch (e) { /* sin internet: queda lo que había */ }
      finally { cargando = null; }
    })();
    return cargando;
  }

  // Al verlas se marcan leídas en el servidor, pero siguen resaltadas mientras la hoja esté abierta.
  function marcarLeidas() {
    if (!sinLeer) return;
    clearTimeout(marcar);
    marcar = setTimeout(() => {
      mensajes.forEach((m) => { if (!m.leido) { m.leido = true; m.recien = true; } });
      sinLeer = 0; pintarBadge();
      if (!A.DEMO) A.api("leido").catch(() => {});
    }, 1200);
  }

  function abrir() {
    filtro = sinLeer ? "nuevas" : "todas";
    hoja.querySelectorAll("[data-f]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.f === filtro)));
    hoja.hidden = false; document.body.style.overflow = "hidden";
    pintarLista(); $(".sheet-card", hoja).focus();
    cargar().then(marcarLeidas);
  }
  function cerrar() {
    hoja.hidden = true; document.body.style.overflow = "";
    mensajes.forEach((m) => { m.recien = false; });
  }

  btn.addEventListener("click", abrir);
  hoja.addEventListener("click", (e) => {
    if (e.target === hoja || e.target.closest("[data-cerrar]")) return cerrar();
    const f = e.target.closest("[data-f]");
    if (f) {
      filtro = f.dataset.f;
      hoja.querySelectorAll("[data-f]").forEach((b) => b.setAttribute("aria-selected", String(b === f)));
      return pintarLista();
    }
    const a = e.target.closest("a[data-id]");
    if (a) {
      e.preventDefault();
      cerrar();
      const h = (a.getAttribute("href").split("#")[1]) || "citas";
      if (location.hash.slice(1) !== h) location.hash = h; // el panel abre la vista de ese #ancla
    }
  });
  hoja.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrar(); });

  // se actualiza al entrar, al volver a la app, al llegar un aviso y cada minuto con el panel a la vista
  new MutationObserver(() => { if (!$("#app").hidden) cargar(); }).observe($("#app"), { attributes: true, attributeFilter: ["hidden"] });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") cargar(); });
  if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", (e) => { if (e.data && e.data.tipo === "push") setTimeout(cargar, 800); });
  setInterval(() => { if (document.visibilityState === "visible") cargar(); }, 60 * 1000);
  $("#logout") && $("#logout").addEventListener("click", () => { mensajes = []; sinLeer = 0; pintarBadge(); });
  cargar();

  window.ADMIN_BANDEJA = { abrir, cargar };
})();
