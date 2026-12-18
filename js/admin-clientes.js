/* Panel → Tu negocio: avisos push en este teléfono y la lista de clientes registrados.
   Se carga cada vez que se abre "Tu negocio". */
(function () {
  "use strict";
  const A = window.ADMIN, C = window.BARBERIA || {};
  const $ = (s) => document.querySelector(s);
  const sec = $("#settings");
  if (!A || !sec) return;
  const CLAVE = "rdb-panel-avisos";

  const msg = (t) => { $("#avisosMsg").textContent = t || ""; };
  const yaActivo = () => { try { return localStorage.getItem(CLAVE) === "1"; } catch (e) { return false; } };
  const marcar = (v) => { try { v ? localStorage.setItem(CLAVE, "1") : localStorage.removeItem(CLAVE); } catch (e) { /* */ } };

  function pintarAvisos() {
    const est = window.AVISOS ? window.AVISOS.estado() : "no-soportado";
    const box = $("#avisosAcc");
    if (A.DEMO) { box.innerHTML = `<p class="set-note">En la demo no hay avisos.</p>`; return; }
    if (est === "instalar-ios") {
      box.innerHTML = `<button type="button" class="btn btn-red btn-sm" data-instalar>Cómo instalar el panel</button>`;
    } else if (est === "bloqueado") {
      box.innerHTML = `<p class="set-note">Bloqueaste los avisos para este sitio. Actívalos en los ajustes del navegador.</p>`;
    } else if (est === "no-soportado") {
      box.innerHTML = `<p class="set-note">Este navegador no recibe avisos.</p>`;
    } else if (est === "listo" && yaActivo()) {
      box.innerHTML = `<span class="pill-on">Activos</span><button type="button" class="btn btn-line btn-sm" data-probar>Probar notificación</button>`;
    } else {
      box.innerHTML = `<button type="button" class="btn btn-red btn-sm" data-activar>Activar avisos</button>`;
    }
  }

  $("#avisosAcc").addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-instalar")) { window.PWA && window.PWA.instalar(); return; }
    b.disabled = true;
    msg("");
    try {
      if (b.hasAttribute("data-activar")) {
        const sub = await window.AVISOS.activar(() => window.AVISOS.llave(C.apiUrl));
        const r = await A.api("suscribirPush", { sub });
        if (!r.ok) throw new Error(r.error);
        marcar(true);
      }
      const p = await A.api("probarPush");
      if (!p.ok) throw new Error(p.error);
      msg(p.enviadas ? "Listo: te llegó una notificación de prueba." : "No se pudo entregar. Toca “Activar avisos” otra vez.");
      if (!p.enviadas) marcar(false);
    } catch (err) {
      msg({ bloqueado: "Quedaron bloqueados. Actívalos en los ajustes del navegador.", "sin-permiso": "Hace falta tu permiso para avisarte.",
        "sin-llave": "Falta configurar las llaves de avisos en la plataforma (VAPID). Avísale a SDS." }[err.message] || A.errText(err.message));
    } finally { pintarAvisos(); }
  });

  const edad = (iso) => {
    if (!iso) return "";
    const [y, m, d] = iso.split("-").map(Number), h = new Date();
    return h.getFullYear() - y - ((h.getMonth() + 1 < m || (h.getMonth() + 1 === m && h.getDate() < d)) ? 1 : 0);
  };
  const cumpleProximo = (iso) => {
    if (!iso) return false;
    const [, m, d] = iso.split("-").map(Number), h = new Date();
    const c = new Date(h.getFullYear(), m - 1, d);
    if (c < new Date(h.getFullYear(), h.getMonth(), h.getDate())) c.setFullYear(h.getFullYear() + 1);
    return (c - h) / 864e5 <= 7;
  };

  async function pintarClientes() {
    const ul = $("#clientesLista");
    if (A.DEMO) { ul.innerHTML = `<li class="vacio">En la demo no hay clientes.</li>`; return; }
    ul.innerHTML = A.loading("Cargando clientes…");
    const r = await A.api("clientes").catch(() => ({ ok: false }));
    if (!r.ok) { ul.innerHTML = `<li class="vacio">${A.esc(A.errText(r.error))}</li>`; return; }
    $("#clientesN").textContent = r.clientes.length ? `(${r.clientes.length})` : "";
    ul.innerHTML = r.clientes.length ? r.clientes.map((c) => `<li>
        <div><strong>${A.esc(c.nombre)} ${A.esc(c.apellidos)}</strong>
        <small>${c.citas} ${c.citas === 1 ? "cita" : "citas"}${c.nacimiento ? ` · ${edad(c.nacimiento)} años` : ""}${cumpleProximo(c.nacimiento) ? " · 🎂 cumple esta semana" : ""}</small></div>
        <span class="${c.avisos ? "pill-on" : "pill-off"}">${c.avisos ? "Avisos" : "Sin avisos"}</span>
        <a class="btn btn-line btn-sm" href="${A.waLink(c.telefono, `Hola ${c.nombre}, te escribimos de ${(C.nombre || "la barbería")}.`)}" target="_blank" rel="noopener">WhatsApp</a>
      </li>`).join("")
      : `<li class="vacio">Aún no hay clientes registrados. Se registran en el sitio, en “Cuenta”.</li>`;
  }

  if (window.AVISOS && C.apiUrl && !A.DEMO) window.AVISOS.llave(C.apiUrl).catch(() => {}); // lista antes del toque
  new MutationObserver(() => { if (!sec.hidden) { pintarAvisos(); pintarClientes(); } }).observe(sec, { attributes: true, attributeFilter: ["hidden"] });
})();
