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
  /* ---------- avisos automáticos: tiempos ---------- */
  const h12 = (h) => `${((h + 11) % 12) + 1}:00 ${h < 12 ? "am" : "pm"}`;
  document.querySelectorAll("[data-horas]").forEach((s) => { for (let h = 7; h <= 20; h++) s.add(new Option(h12(h), String(h))); });
  const aMsg = (t) => { $("#autoMsg").textContent = t || ""; };
  function bloquear() {
    $("#autoPanel").querySelectorAll(".auto-bloque").forEach((b) => {
      const on = b.querySelector("input[type=checkbox]").checked;
      b.querySelectorAll("select").forEach((s) => { s.disabled = !on; });
    });
  }
  ["#aRecOn", "#aRutOn"].forEach((s) => $(s).addEventListener("change", bloquear));
  async function pintarAuto() {
    if (A.DEMO) { $("#autoPanel").hidden = true; $("#difusionPanel").hidden = true; return; }
    const r = await A.api("avisosConfig").catch(() => ({ ok: false }));
    if (!r.ok) { aMsg(A.errText(r.error)); return; }
    const { recordatorio: rc, rutina: rt } = r.avisos;
    $("#aRecOn").checked = rc.activo; $("#aRecDias").value = rc.dias; $("#aRecHora").value = rc.hora;
    $("#aRutOn").checked = rt.activo; $("#aRutDias").value = rt.dias; $("#aRutHora").value = rt.hora;
    $("#aRutVeces").value = rt.veces; $("#aRutSem").value = rt.semanas;
    $("#conAvisos").textContent = `${r.conAvisos} ${r.conAvisos === 1 ? "cliente" : "clientes"}`;
    bloquear();
  }
  $("#autoGuardar").addEventListener("click", async (e) => {
    const b = e.currentTarget; b.disabled = true; aMsg("Guardando…");
    const avisos = {
      recordatorio: { activo: $("#aRecOn").checked, dias: +$("#aRecDias").value, hora: +$("#aRecHora").value },
      rutina: { activo: $("#aRutOn").checked, dias: +$("#aRutDias").value, hora: +$("#aRutHora").value, veces: +$("#aRutVeces").value, semanas: +$("#aRutSem").value },
    };
    const r = await A.api("guardarAvisos", { avisos }).catch(() => ({ ok: false }));
    b.disabled = false;
    aMsg(r.ok ? "Guardado. Los siguientes avisos ya salen así." : A.errText(r.error));
  });

  /* ---------- aviso a todos los clientes ---------- */
  const PLANTILLAS = {
    cerrado: ["Hoy está cerrado", "Hoy no abrimos. Mañana te esperamos en el horario de siempre."],
    temprano: ["Hoy cerramos temprano", "Hoy cerramos a las 5:00 pm. Aparta tu lugar antes."],
    horario: ["Cambió el horario", "Nuevo horario: lunes a sábado de 10:00 am a 8:00 pm. Revísalo en la app."],
    otro: ["", ""],
  };
  $("#difusionPanel").addEventListener("click", (e) => {
    const c = e.target.closest("[data-plantilla]");
    if (!c) return;
    const [t, m] = PLANTILLAS[c.dataset.plantilla];
    $("#difTitulo").value = t; $("#difCuerpo").value = m;
    document.querySelectorAll("[data-plantilla]").forEach((x) => x.setAttribute("aria-pressed", String(x === c)));
    (t ? $("#difCuerpo") : $("#difTitulo")).focus();
  });
  $("#difEnviar").addEventListener("click", async (e) => {
    const titulo = $("#difTitulo").value.trim(), cuerpo = $("#difCuerpo").value.trim();
    if (titulo.length < 3 || cuerpo.length < 3) { $("#difMsg").textContent = "Escribe un título y el mensaje."; return; }
    if (!confirm(`¿Mandar este aviso a ${$("#conAvisos").textContent}?\n\n${titulo}\n${cuerpo}`)) return;
    const b = e.currentTarget; b.disabled = true; $("#difMsg").textContent = "Mandando…";
    const r = await A.api("difundir", { titulo, cuerpo }).catch(() => ({ ok: false }));
    b.disabled = false;
    $("#difMsg").textContent = r.ok ? `Listo: le llegó a ${r.enviadas} ${r.enviadas === 1 ? "teléfono" : "teléfonos"}.`
      : r.error === "limite" ? "Ya mandaste 6 avisos hoy. Mañana puedes mandar más." : A.errText(r.error);
    if (r.ok) { $("#difTitulo").value = ""; $("#difCuerpo").value = ""; }
  });

  new MutationObserver(() => { if (!sec.hidden) { pintarAvisos(); pintarClientes(); pintarAuto(); } }).observe(sec, { attributes: true, attributeFilter: ["hidden"] });
})();
