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
      box.innerHTML = `<span class="pill-on">Activos</span><button type="button" class="btn btn-line btn-sm" data-probar>Probar notificación</button>
        <div class="ejemplos"><small>Pruebas (temporal): toca uno, cierra el panel y abre el aviso para ver adónde lleva.</small>
          ${[["cita", "Nueva cita"], ["pedido", "Nuevo pedido"], ["solicitud", "Solicitud de cancelación"]]
            .map(([t, n]) => `<button type="button" class="btn btn-line btn-sm" data-ejemplo="${t}">${n}</button>`).join("")}</div>`;
    } else {
      box.innerHTML = `<button type="button" class="btn btn-red btn-sm" data-activar>Activar avisos</button>`;
    }
  }

  /* Avisos apagados: la sesión dura 30 días, así que la ventana para activarlos sale cada vez que
     abre el panel y cada vez que vuelve a Citas (el inicio), no solo al poner el PIN.
     Si dice "Ahora no", queda el recordatorio arriba y el botón en Tu negocio.
     En iPhone sin instalar no sale: primero va la invitación a instalar. */
  const banner = $("#panelAvisos");
  const DESPUES = "rdb-panel-avisos-despues"; // cerró también el recordatorio de arriba
  const ses = { get: (k) => { try { return sessionStorage.getItem(k) === "1"; } catch (e) { return false; } },
    set: (k) => { try { sessionStorage.setItem(k, "1"); } catch (e) { /* */ } } };
  const faltanAvisos = () => {
    const est = window.AVISOS ? window.AVISOS.estado() : "no-soportado";
    return !A.DEMO && !$("#app").hidden && (est === "sin-permiso" || (est === "listo" && !yaActivo()));
  };
  const CAMPANA = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>';
  const ERR = { bloqueado: "Quedaron bloqueados. Actívalos en los ajustes del celular (Notificaciones).", "sin-permiso": "Hace falta tu permiso para avisarte.",
    "sin-llave": "Falta configurar las llaves de avisos en la plataforma. Avísale a SDS." };

  /** Activa en el mismo toque (en iPhone el permiso solo se pide dentro del gesto). */
  async function activarYa(b, out) {
    b.disabled = true; out.textContent = "";
    try {
      const sub = await window.AVISOS.activar(() => window.AVISOS.llave(C.apiUrl));
      const r = await A.api("suscribirPush", { sub });
      if (!r.ok) throw new Error(r.error);
      marcar(true);
      const p = await A.api("probarPush").catch(() => null);
      pintarAvisos();
      return p && p.enviadas ? "Te mandamos uno de prueba." : "Desde ahora te llegan aquí.";
    } catch (err) {
      b.disabled = false;
      out.textContent = ERR[err.message] || A.errText(err.message);
      return null;
    }
  }

  let modal = null;
  function abrirModal() {
    if (!modal) {
      modal = document.createElement("div");
      modal.className = "sheet avisos-modal";
      modal.hidden = true;
      modal.innerHTML = `<div class="sheet-card" role="dialog" aria-modal="true" aria-labelledby="avModT" tabindex="-1">
        <span class="avisos-campana grande" aria-hidden="true">${CAMPANA}</span>
        <h2 id="avModT">Activa los avisos</h2>
        <p class="sheet-who">Te llega una notificación al momento de cada cita, pedido y solicitud de cancelación, aunque tengas el panel cerrado.</p>
        <p class="avisos-banner-msg" role="status"></p>
        <div class="sheet-foot"><button type="button" class="btn btn-line" data-ahora-no>Ahora no</button><button type="button" class="btn btn-red" data-activar-modal>Activar avisos</button></div>
      </div>`;
      document.body.appendChild(modal);
      const cerrar = () => { modal.hidden = true; document.body.style.overflow = ""; pintarBanner(); };
      modal.addEventListener("click", async (e) => {
        if (e.target === modal || e.target.closest("[data-ahora-no]")) return cerrar();
        const b = e.target.closest("[data-activar-modal]");
        if (!b) return;
        const ok = await activarYa(b, $(".avisos-banner-msg", modal));
        if (ok) {
          $(".sheet-card", modal).innerHTML = `<span class="avisos-campana grande" aria-hidden="true">✓</span><h2>Avisos activos</h2><p class="sheet-who">${ok}</p>
            <div class="sheet-foot"><button type="button" class="btn btn-red" data-ahora-no>Listo</button></div>`;
        }
      });
    }
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    $(".sheet-card", modal).focus();
  }

  function pintarBanner() {
    if (!banner) return;
    const ver = faltanAvisos() && !ses.get(DESPUES) && (!modal || modal.hidden);
    banner.hidden = !ver;
    if (!ver) return;
    banner.innerHTML = `<div class="avisos-banner">
      <span class="avisos-campana" aria-hidden="true">${CAMPANA}</span>
      <div class="avisos-banner-txt"><b>Tus avisos están apagados</b><span>Actívalos para enterarte de cada cita y pedido al momento.</span></div>
      <button type="button" class="btn btn-red btn-sm" data-activar-banner>Activar</button>
      <button type="button" class="avisos-x" data-despues aria-label="Después">×</button>
      <p class="avisos-banner-msg" role="status"></p></div>`;
  }

  /** En Citas (el inicio), con los avisos apagados: la ventana. Al volver a la app, solo si estuvo fuera un rato. */
  let ultima = 0;
  const enInicio = () => !$("#app").hidden && !$("#board").hidden;
  function alEntrar() {
    pintarBanner();
    if (!faltanAvisos() || !enInicio() || (modal && !modal.hidden)) return;
    if (document.querySelector(".sheet:not([hidden]):not(.avisos-modal), .sdsi-hoja:not([hidden])")) return; // no encimar otra ventana
    ultima = Date.now();
    setTimeout(() => { if (faltanAvisos() && enInicio()) abrirModal(); }, 700);
  }

  if (banner) {
    banner.addEventListener("click", async (e) => {
      if (e.target.closest("[data-despues]")) { ses.set(DESPUES); banner.hidden = true; return; }
      const b = e.target.closest("[data-activar-banner]");
      if (!b) return;
      const ok = await activarYa(b, $(".avisos-banner-msg", banner));
      if (ok) {
        banner.innerHTML = `<div class="avisos-banner ok"><span class="avisos-campana" aria-hidden="true">✓</span><div class="avisos-banner-txt"><b>Avisos activos</b><span>${ok}</span></div></div>`;
        setTimeout(() => { banner.hidden = true; }, 4000);
      }
    });
    // al entrar con el PIN, al abrir la app y cada vez que regresa a Citas
    new MutationObserver(alEntrar).observe($("#app"), { attributes: true, attributeFilter: ["hidden"] });
    new MutationObserver(() => { if (!$("#board").hidden) alEntrar(); }).observe($("#board"), { attributes: true, attributeFilter: ["hidden"] });
    // al volver a la app desde otra (si pasaron 2 minutos desde la última vez)
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - ultima > 2 * 60 * 1000) alEntrar(); else pintarBanner();
    });
    alEntrar();
  }
  // Al salir (Salir), el recordatorio de arriba vuelve a salir aunque lo haya cerrado.
  const salir = $("#logout");
  if (salir) salir.addEventListener("click", () => { try { sessionStorage.removeItem(DESPUES); } catch (e) { /* */ } });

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
      const p = await A.api("probarPush", b.dataset.ejemplo ? { tipo: b.dataset.ejemplo } : {});
      if (!p.ok) throw new Error(p.error);
      msg(p.enviadas ? (b.dataset.ejemplo ? "Enviado. Revisa tus notificaciones." : "Listo: te llegó una notificación de prueba.") : "No se pudo entregar. Toca “Activar avisos” otra vez.");
      if (!p.enviadas) marcar(false);
    } catch (err) {
      msg({ bloqueado: "Quedaron bloqueados. Actívalos en los ajustes del navegador.", "sin-permiso": "Hace falta tu permiso para avisarte.",
        "sin-llave": "Falta configurar las llaves de avisos en la plataforma (VAPID). Avísale a SDS." }[err.message] || A.errText(err.message));
    } finally { pintarAvisos(); pintarBanner(); }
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
    ul.innerHTML = r.clientes.length ? r.clientes.map((c) => `<li data-cliente="${A.esc(c.id)}" tabindex="0" role="button" aria-label="Ver a ${A.esc(c.nombre)}">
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
      b.querySelectorAll("select, textarea").forEach((s) => { s.disabled = !on; });
    });
  }
  ["#aRecOn", "#aAntOn", "#aRutOn", "#aCumOn", "#aCanOn"].forEach((s) => $(s).addEventListener("change", bloquear));
  async function pintarAuto() {
    if (A.DEMO) { $("#autoPanel").hidden = true; $("#difusionPanel").hidden = true; return; }
    const r = await A.api("avisosConfig").catch(() => ({ ok: false }));
    if (!r.ok) { aMsg(A.errText(r.error)); return; }
    const { recordatorio: rc, rutina: rt } = r.avisos;
    $("#aRecOn").checked = rc.activo; $("#aRecDias").value = rc.dias; $("#aRecHora").value = rc.hora;
    const an = r.avisos.antes || { activo: true, minutos: 60 };
    $("#aAntOn").checked = an.activo; $("#aAntMin").value = an.minutos;
    $("#aRutOn").checked = rt.activo; $("#aRutDias").value = rt.dias; $("#aRutHora").value = rt.hora;
    $("#aRutVeces").value = rt.veces; $("#aRutSem").value = rt.semanas;
    const cu = r.avisos.cumple, ca = r.avisos.cancelacion;
    $("#aCumOn").checked = cu.activo; $("#aCumHora").value = cu.hora; $("#aCumMsg").value = cu.mensaje;
    $("#aCanOn").checked = ca.activo; $("#aCanHoras").value = ca.horas;
    pintarCampanas();
    $("#conAvisos").textContent = `${r.conAvisos} ${r.conAvisos === 1 ? "cliente" : "clientes"}`;
    bloquear();
  }
  $("#autoGuardar").addEventListener("click", async (e) => {
    const b = e.currentTarget; b.disabled = true; aMsg("Guardando…");
    const avisos = {
      recordatorio: { activo: $("#aRecOn").checked, dias: +$("#aRecDias").value, hora: +$("#aRecHora").value },
      antes: { activo: $("#aAntOn").checked, minutos: +$("#aAntMin").value },
      rutina: { activo: $("#aRutOn").checked, dias: +$("#aRutDias").value, hora: +$("#aRutHora").value, veces: +$("#aRutVeces").value, semanas: +$("#aRutSem").value },
      cumple: { activo: $("#aCumOn").checked, hora: +$("#aCumHora").value, mensaje: $("#aCumMsg").value.trim() },
      cancelacion: { activo: $("#aCanOn").checked, horas: +$("#aCanHoras").value },
    };
    const r = await A.api("guardarAvisos", { avisos }).catch(() => ({ ok: false }));
    b.disabled = false;
    aMsg(r.ok ? "Guardado. Los siguientes avisos ya salen así." : A.errText(r.error));
  });

  /* ---------- campañas y avisos a todos los clientes ---------- */
  const PLANTILLAS = {
    producto: ["producto", "tienda", "Llegó algo nuevo", "Ya está en la tienda. Apártalo en la app y recógelo en la barbería."],
    corte: ["corte", "reserva", "El corte de moda", "Ya lo hacemos en la barbería. Aparta tu lugar y pídelo."],
    promo: ["promo", "promos", "Promoción de la semana", "Esta semana tu corte trae algo extra. Revisa la promo del día."],
    cerrado: ["aviso", "inicio", "Hoy está cerrado", "Hoy no abrimos. Mañana te esperamos en el horario de siempre."],
    temprano: ["aviso", "reserva", "Hoy cerramos temprano", "Hoy cerramos a las 5:00 pm. Aparta tu lugar antes."],
    horario: ["aviso", "inicio", "Cambió el horario", "Nuevo horario: lunes a sábado de 10:00 am a 8:00 pm. Revísalo en la app."],
    otro: ["aviso", "inicio", "", ""],
  };
  let difTipo = "aviso", difFoto = "";
  function pintarFotoDif() {
    $("#difFotoImg").hidden = !difFoto; if (difFoto) $("#difFotoImg").src = difFoto;
    $("#difFotoQuitar").hidden = !difFoto;
  }
  $("#difusionPanel").addEventListener("click", (e) => {
    const c = e.target.closest("[data-plantilla]");
    if (!c) return;
    const [tipo, destino, t, m] = PLANTILLAS[c.dataset.plantilla];
    difTipo = tipo;
    $("#difTitulo").value = t; $("#difCuerpo").value = m; $("#difDestino").value = destino;
    document.querySelectorAll("[data-plantilla]").forEach((x) => x.setAttribute("aria-pressed", String(x === c)));
    $("#difTitulo").focus();
  });
  $("#difFoto").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f || !/^image\//.test(f.type)) return;
    $("#difMsg").textContent = "Subiendo foto…";
    try {
      const dataUrl = await new Promise((res, rej) => {
        const url = URL.createObjectURL(f), img = new Image();
        img.onload = () => {
          const k = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight)), cv = document.createElement("canvas");
          cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
          cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
          URL.revokeObjectURL(url); res(cv.toDataURL("image/jpeg", 0.82));
        };
        img.onerror = () => rej(new Error("imagen")); img.src = url;
      });
      const r = await A.api("subirFoto", { nombre: "campana", tipo: "image/jpeg", datos: dataUrl.split(",")[1] });
      if (!r.ok) throw new Error(r.error);
      difFoto = r.foto; pintarFotoDif(); $("#difMsg").textContent = "";
    } catch (err) { $("#difMsg").textContent = err.message === "grande" ? "La foto pesa demasiado." : "No se pudo subir la foto."; }
  });
  $("#difFotoQuitar").addEventListener("click", () => { difFoto = ""; pintarFotoDif(); });
  $("#difEnviar").addEventListener("click", async (e) => {
    const titulo = $("#difTitulo").value.trim(), cuerpo = $("#difCuerpo").value.trim();
    if (titulo.length < 3 || cuerpo.length < 3) { $("#difMsg").textContent = "Escribe un título y el mensaje."; return; }
    if (!confirm(`¿Mandar a tus clientes?\n\n${titulo}\n${cuerpo}`)) return;
    const b = e.currentTarget; b.disabled = true; $("#difMsg").textContent = "Mandando…";
    const r = await A.api("campana", { tipo: difTipo, destino: $("#difDestino").value, titulo, cuerpo, imagen: difFoto }).catch(() => ({ ok: false }));
    b.disabled = false;
    $("#difMsg").textContent = r.ok ? `Listo: llegó a ${r.enviadas} ${r.enviadas === 1 ? "teléfono" : "teléfonos"} y quedó en la bandeja de ${r.registrados} ${r.registrados === 1 ? "cliente" : "clientes"}.`
      : r.error === "limite" ? "Ya mandaste 6 hoy. Mañana puedes mandar más." : A.errText(r.error);
    if (r.ok) { $("#difTitulo").value = ""; $("#difCuerpo").value = ""; difFoto = ""; pintarFotoDif(); pintarCampanas(); }
  });
  const ETQ = { aviso: "Aviso", producto: "Producto", corte: "Corte", promo: "Promo" };
  async function pintarCampanas() {
    const r = await A.api("campanas").catch(() => ({ ok: false }));
    const ul = $("#campanasLista");
    if (!r.ok) { ul.innerHTML = ""; return; }
    ul.innerHTML = r.campanas.length ? r.campanas.map((c) => `<li>${c.imagen ? `<img src="${A.esc(c.imagen)}" alt="">` : ""}
      <div><b>${A.esc(c.titulo)}</b><span>${A.esc(c.cuerpo)}</span><small>${ETQ[c.tipo] || "Aviso"} · ${A.esc(c.creado)} · llegó a ${c.enviadas} de ${c.clientes} clientes</small></div></li>`).join("")
      : `<li class="vacio">Aún no mandas ninguna.</li>`;
  }

  /* ---------- ficha del cliente ---------- */
  const fmtFecha = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short", year: "numeric" }); };
  const hora12 = (hh) => { const [h, m] = hh.split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };
  async function abrirFicha(id) {
    const f = $("#ficha");
    $("#fichaBody").innerHTML = A.loading("Cargando…");
    f.hidden = false; document.body.style.overflow = "hidden";
    f.querySelector(".sheet-card").focus();
    const r = await A.api("fichaCliente", { id }).catch(() => ({ ok: false }));
    if (!r.ok) { $("#fichaBody").innerHTML = `<p class="err">${A.esc(A.errText(r.error))}</p>`; return; }
    const c = r.cliente, z = r.resumen;
    $("#fichaBody").innerHTML = `
      <h2 id="fichaT">${A.esc(c.nombre)} ${A.esc(c.apellidos)}</h2>
      <p class="sheet-who">${c.telefono.replace(/(\d{3})(\d{3})(\d{4})/, "$1 $2 $3")}${c.nacimiento ? ` · cumple el ${fmtFecha(c.nacimiento).replace(/^\w+\.?,?\s*/, "").replace(/\s+de\s+\d{4}$|\s+\d{4}$/, "")} (${edad(c.nacimiento)} años)` : ""} · ${c.avisos ? "avisos activos" : "sin avisos"}</p>
      <div class="ficha-stats">
        <div><b>${z.visitas}</b><span>visitas</span></div>
        <div><b>$${(z.gastoCitas + z.gastoTienda).toLocaleString("es-MX")}</b><span>gastado</span></div>
        <div><b>${z.ultimaVisita ? fmtFecha(z.ultimaVisita).replace(/\s+de\s+\d{4}$|\s+\d{4}$/, "") : "—"}</b><span>última visita</span></div>
      </div>
      <p class="ficha-linea">${z.favorito ? `Suele pedir: <b>${A.esc(z.favorito)}</b> · ` : ""}${z.proximas} próximas · ${z.noVino} no vino · ${z.canceladas} canceladas · cliente desde ${A.esc(String(c.creado).slice(0, 10))}</p>
      <a class="btn btn-whats" href="${A.waLink(c.telefono, `Hola ${c.nombre}, te escribimos de ${C.nombre || "la barbería"}.`)}" target="_blank" rel="noopener">WhatsApp</a>
      <h3 class="ficha-sub">Citas</h3>
      <ul class="ficha-lista">${r.citas.length ? r.citas.map((x) => `<li><span class="estado estado-${A.esc(x.estado.replace(/\s+/g, "-"))}">${A.esc(x.estado)}</span>
        <div><b>${fmtFecha(x.fecha)} · ${hora12(x.hora)}</b><span>${A.esc(x.servicio)} · $${x.precio}</span>
        ${x.respuesta ? `<small>Motivo: ${A.esc(x.respuesta)}</small>` : ""}${x.solicitud === "pendiente" ? `<small>Pidió cancelar</small>` : ""}</div></li>`).join("") : `<li class="vacio">Sin citas.</li>`}</ul>
      <h3 class="ficha-sub">Pedidos de la tienda</h3>
      <ul class="ficha-lista">${r.pedidos.length ? r.pedidos.map((p) => `<li><span class="estado">${A.esc(p.estado)}</span>
        <div><b>${A.esc(p.creado)} · $${p.total}</b><span>${A.esc(p.detalle).replace(/\n/g, " · ")}</span></div></li>`).join("") : `<li class="vacio">Sin pedidos.</li>`}</ul>`;
  }
  function cerrarFicha() { $("#ficha").hidden = true; document.body.style.overflow = ""; }
  $("#ficha").addEventListener("click", (e) => { if (e.target.id === "ficha" || e.target.closest("[data-cerrar-ficha]")) cerrarFicha(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrarFicha(); });
  $("#clientesLista").addEventListener("click", (e) => {
    const li = e.target.closest("[data-cliente]");
    if (li && !e.target.closest("a")) abrirFicha(li.dataset.cliente);
  });

  new MutationObserver(() => { if (!sec.hidden) { pintarAvisos(); pintarClientes(); pintarAuto(); } }).observe(sec, { attributes: true, attributeFilter: ["hidden"] });
})();
