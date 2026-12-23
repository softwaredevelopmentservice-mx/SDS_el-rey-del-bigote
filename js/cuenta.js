/* Cuenta del cliente: registro (nombre, apellidos, WhatsApp, nacimiento y NIP), sus próximas citas
   y los avisos push. La sesión vive en este teléfono (localStorage) por medio año.
   window.CUENTA.token() / .cliente() los usa la reserva para ligar la cita y llenar sus datos. */
(function () {
  "use strict";
  const C = window.BARBERIA || {};
  const $ = (s, r = document) => r.querySelector(s);
  const CLAVE = "rdb-cliente";
  const sec = $("#cuenta");
  if (!sec) return;

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE) || "null"); } catch (e) { return null; } };
  const guardar = (v) => { try { v ? localStorage.setItem(CLAVE, JSON.stringify(v)) : localStorage.removeItem(CLAVE); } catch (e) { /* modo privado */ } };
  let sesion = leer();

  async function api(op, datos = {}) {
    if (!C.apiUrl) throw new Error("sin-api");
    const r = await fetch(C.apiUrl, { method: "POST", body: JSON.stringify(Object.assign({ action: "cliente", op, token: sesion && sesion.token }, datos)) });
    const d = await r.json();
    if (!d.ok) {
      if (d.error === "sesion") { sesion = null; guardar(null); pintar(); }
      throw new Error(d.error || "error");
    }
    return d;
  }

  const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const fmt12 = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };
  const fechaLarga = (iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    const f = new Date(y, m - 1, d);
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    const dif = Math.round((f - hoy) / 864e5);
    if (dif === 0) return "Hoy";
    if (dif === 1) return "Mañana";
    return `${DIAS[f.getDay()]} ${d} de ${f.toLocaleDateString("es-MX", { month: "long" })}`;
  };
  const barbero = (id) => ((C.barberos || []).find((b) => b.id === id) || { nombre: String(id).replace(/^./, (x) => x.toUpperCase()) }).nombre;
  const tel = (v) => { let d = String(v || "").replace(/\D/g, ""); if (d.length === 12 && d.startsWith("52")) d = d.slice(2); return d; };

  /* ---------- sin sesión ---------- */
  function pestana(nueva) {
    $("#segNueva").setAttribute("aria-selected", String(nueva));
    $("#segEntrar").setAttribute("aria-selected", String(!nueva));
    $("#formRegistro").hidden = !nueva;
    $("#formEntrar").hidden = nueva;
  }
  $("#segNueva").addEventListener("click", () => pestana(true));
  $("#segEntrar").addEventListener("click", () => pestana(false));

  const hoyISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  /* Fecha de nacimiento con 3 listas (día, mes, año): el calendario de iPhone deja escoger fechas futuras
     aunque tenga límite. Aquí solo existen fechas reales y anteriores a hoy. */
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const fr = $("#formRegistro");
  const selD = fr.elements.nac_d, selM = fr.elements.nac_m, selA = fr.elements.nac_a;
  (function llenarFecha() {
    const h = new Date();
    for (let a = h.getFullYear(); a >= 1920; a--) selA.add(new Option(String(a), String(a)));
    MESES.forEach((m, i) => selM.add(new Option(m[0].toUpperCase() + m.slice(1), String(i + 1))));
    for (let d = 1; d <= 31; d++) selD.add(new Option(String(d), String(d)));
  })();
  function ajustarFecha() {
    const h = new Date(), a = Number(selA.value), m = Number(selM.value);
    const esteAno = a === h.getFullYear();
    // meses futuros (en el año actual) no se pueden
    [...selM.options].forEach((o) => { if (o.value) o.disabled = esteAno && Number(o.value) > h.getMonth() + 1; });
    if (selM.selectedOptions[0] && selM.selectedOptions[0].disabled) selM.value = "";
    // días que no existen (31 de abril, 29 de feb.) o que no han llegado
    const dias = m ? new Date(a || 2000, m, 0).getDate() : 31;
    const tope = esteAno && Number(selM.value) === h.getMonth() + 1 ? h.getDate() - 1 : dias;
    [...selD.options].forEach((o) => { if (o.value) o.disabled = Number(o.value) > Math.min(dias, tope); });
    if (selD.selectedOptions[0] && selD.selectedOptions[0].disabled) selD.value = "";
  }
  [selD, selM, selA].forEach((s) => s.addEventListener("change", ajustarFecha));
  const fechaNac = () => selD.value && selM.value && selA.value
    ? `${selA.value}-${selM.value.padStart(2, "0")}-${selD.value.padStart(2, "0")}` : "";

  function error(form, campo, msg) {
    form.querySelectorAll("[aria-invalid]").forEach((x) => x.removeAttribute("aria-invalid"));
    $("[data-err]", form).textContent = msg || "";
    if (campo) { const i = form.elements[campo]; i.setAttribute("aria-invalid", "true"); i.focus(); }
  }

  async function enviar(form, op, datos, boton) {
    boton.disabled = true;
    const txt = boton.textContent;
    boton.textContent = op === "registro" ? "Creando…" : "Entrando…";
    try {
      const r = await api(op, datos);
      sesion = { token: r.token, cliente: r.cliente };
      guardar(sesion);
      form.reset();
      pintar();
      await refrescar();
      // Si ya había dado permiso de avisos (p. ej. en la bienvenida), quedan ligados a su cuenta y le llega la prueba.
      const sub = window.AVISOS && await window.AVISOS.actual();
      if (sub) { await api("suscribir", { sub }).catch(() => {}); api("probar", { motivo: op }).catch(() => {}); datos.avisos = Math.max(1, datos.avisos); pintarAvisos(); }
      document.dispatchEvent(new CustomEvent("cuenta"));
    } catch (e) {
      const m = {
        existe: ["telefono", "Ese WhatsApp ya tiene cuenta. Entra con tu NIP en “Ya tengo cuenta”."],
        pin: ["pin", "El WhatsApp o el NIP no coinciden."],
        bloqueado: [null, "Demasiados intentos. Espera 15 minutos o escríbenos por WhatsApp."],
        datos: [null, "Revisa tus datos e inténtalo otra vez."],
      }[e.message] || [null, "No pudimos conectarnos. Revisa tu internet e inténtalo otra vez."];
      error(form, m[0], m[1]);
    } finally { boton.disabled = false; boton.textContent = txt; }
  }

  $("#formRegistro").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.currentTarget, v = Object.fromEntries(new FormData(f));
    if (v.nombre.trim().length < 2) return error(f, "nombre", "Escribe tu nombre.");
    if (v.apellidos.trim().length < 2) return error(f, "apellidos", "Escribe tus apellidos.");
    if (tel(v.telefono).length !== 10) return error(f, "telefono", "Tu WhatsApp a 10 dígitos, por ejemplo 7861234567.");
    v.nacimiento = fechaNac();
    if (!v.nacimiento || v.nacimiento >= hoyISO()) return error(f, !selD.value ? "nac_d" : !selM.value ? "nac_m" : "nac_a", "Elige tu fecha de nacimiento (día, mes y año).");
    if (!/^\d{4}$/.test(v.pin)) return error(f, "pin", "El NIP son 4 números.");
    error(f);
    enviar(f, "registro", { nombre: v.nombre.trim(), apellidos: v.apellidos.trim(), telefono: tel(v.telefono), nacimiento: v.nacimiento, pin: v.pin }, f.querySelector("[type=submit]"));
  });
  $("#formEntrar").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.currentTarget, v = Object.fromEntries(new FormData(f));
    if (tel(v.telefono).length !== 10) return error(f, "telefono", "Tu WhatsApp a 10 dígitos.");
    if (!/^\d{4}$/.test(v.pin)) return error(f, "pin", "El NIP son 4 números.");
    error(f);
    enviar(f, "entrar", { telefono: tel(v.telefono), pin: v.pin }, f.querySelector("[type=submit]"));
  });
  // NIP: solo números
  sec.querySelectorAll("[name=pin]").forEach((i) => i.addEventListener("input", () => { i.value = i.value.replace(/\D/g, "").slice(0, 4); }));

  /* ---------- con sesión ---------- */
  // TEMPORAL: botones para mandarse un ejemplo de cada aviso y revisar adónde lleva. Poner en false para quitarlos.
  const EJEMPLOS_ON = false; // botones de pruebas de avisos (se usaron antes del lanzamiento)
  let datos = { citas: [], anteriores: [], avisos: 0, push: true, sinLeer: 0, cancelacion: { activo: false, horas: 0 }, mensajes: [] };

  function pintarAvisos() {
    const box = $("#avisosBox");
    const est = window.AVISOS ? window.AVISOS.estado() : "no-soportado";
    const activos = datos.avisos > 0 && est === "listo";
    $("#tabCuenta").hidden = activos || !sesion;
    let html;
    if (activos) {
      html = `<div class="avisos-on"><span class="avisos-ico on" aria-hidden="true"></span>
        <div><strong>Avisos activos</strong><p>Te avisamos un día antes de tu cita y cuando tu horario de siempre esté libre.</p></div></div>
        ${EJEMPLOS_ON ? `<div class="ejemplos"><small>Pruebas (temporal): toca uno, cierra la app y abre el aviso para ver adónde lleva.</small>
          ${[["bienvenida", "Cuenta creada"], ["recordatorio", "Recordatorio"], ["antes", "Una hora antes"], ["rutina", "Horario libre"]] /* los de Lando están en el panel */
            .map(([t, n]) => `<button type="button" class="btn btn-line btn-sm" data-ejemplo="${t}">${n}</button>`).join("")}</div>` : ""}`;
    } else if (est === "instalar-ios") {
      html = `<div class="avisos-on"><span class="avisos-ico" aria-hidden="true"></span>
        <div><strong>Instala la app para recibir avisos</strong><p>En iPhone los avisos llegan solo con la app en tu pantalla de inicio.</p></div></div>
        <button type="button" class="btn btn-red btn-sm" data-instalar>Cómo instalarla</button>`;
    } else if (est === "bloqueado") {
      html = `<div class="avisos-on"><span class="avisos-ico" aria-hidden="true"></span>
        <div><strong>Avisos bloqueados</strong><p>Los apagaste para este sitio. Actívalos en los ajustes del navegador (Notificaciones) y vuelve aquí.</p></div></div>`;
    } else if (est === "no-soportado") {
      html = `<div class="avisos-on"><span class="avisos-ico" aria-hidden="true"></span>
        <div><strong>Este navegador no recibe avisos</strong><p>Abre el sitio en Chrome o Safari de tu celular.</p></div></div>`;
    } else {
      html = `<div class="avisos-on"><span class="avisos-ico" aria-hidden="true"></span>
        <div><strong>Activa los avisos</strong><p>Para recordarte tu cita un día antes. Nada de publicidad.</p></div></div>
        <button type="button" class="btn btn-red btn-sm" data-activar>Activar avisos</button>`;
    }
    box.innerHTML = html + `<p class="avisos-msg" role="status" aria-live="polite"></p>`;
  }

  /* ¿Ya empezó? Con la hora del celular; así una cita de hoy a las 10:00 deja de estar en "próximas"
     aunque la app se haya quedado abierta desde antes. */
  const yaPaso = (c) => new Date(`${c.fecha}T${c.hora}:00`).getTime() <= Date.now();
  let verTodas = false;
  function pintarAnteriores() {
    // las que ya pasaron estando la app abierta se suman arriba de las que mandó el servidor
    const recien = datos.citas.filter(yaPaso).map((c) => Object.assign({}, c, { estado: c.estado || "Confirmada" }));
    const ids = new Set(recien.map((c) => c.id));
    const todas = recien.concat(datos.anteriores.filter((c) => !ids.has(c.id)));
    $("#anterioresBox").hidden = !todas.length;
    const lista = verTodas ? todas : todas.slice(0, 4);
    const ESTADO = { Confirmada: ["Atendida", "ok"], Atendida: ["Atendida", "ok"], "No vino": ["No asististe", "no"], Cancelada: ["Cancelada", "x"] };
    $("#misAnteriores").innerHTML = lista.map((c) => {
      const [txt, cls] = ESTADO[c.estado] || [c.estado, ""];
      return `<li><span class="mca-fecha">${esc(fechaCorta(c.fecha))}<small>${fmt12(c.hora)}</small></span>
        <span class="mca-serv">${esc(c.servicio)}${c.barbero ? `<small>con ${esc(barbero(c.barbero))}</small>` : ""}</span>
        <span class="mca-estado ${cls}">${esc(txt)}</span></li>`;
    }).join("");
    $("#anterioresMas").hidden = verTodas || todas.length <= 4;
  }
  $("#anterioresMas").addEventListener("click", () => { verTodas = true; pintarAnteriores(); });
  // con la app abierta, cada minuto: la cita que ya empezó pasa de "próximas" a "anteriores"
  setInterval(() => { if (!document.hidden && datos.citas.some(yaPaso)) pintarCitas(); }, 60 * 1000);
  const fechaCorta = (iso) => {
    const d = new Date(iso + "T12:00:00");
    return d.toLocaleDateString("es-MX", { day: "numeric", month: "short", year: d.getFullYear() === new Date().getFullYear() ? undefined : "2-digit" }).replace(".", "");
  };

  function pintarCitas() {
    const ul = $("#misCitas");
    const proximas = datos.citas.filter((c) => !yaPaso(c));
    pintarAnteriores();
    const puede = datos.cancelacion && datos.cancelacion.activo;
    ul.innerHTML = proximas.length
      ? proximas.map((c) => {
        let extra = "";
        if (c.solicitud === "pendiente") extra = `<p class="mc-estado espera">Pediste cancelarla. Esperando respuesta de la barbería.</p>`;
        else {
          if (c.solicitud === "rechazada") extra = `<p class="mc-estado">No se pudo cancelar${c.respuesta ? `: ${esc(c.respuesta)}` : "."}</p>`;
          if (puede) extra += `<button type="button" class="mc-cancelar" data-cancelar="${esc(c.id)}">Solicitar cancelación</button>`;
        }
        return `<li data-cita="${esc(c.id)}"><span class="mc-dia">${esc(fechaLarga(c.fecha))}</span><strong>${fmt12(c.hora)}</strong>
          <small>${esc(c.servicio)}${c.barbero ? " · con " + esc(barbero(c.barbero)) : ""}</small>${extra}</li>`;
      }).join("")
      : `<li class="mc-vacia">No tienes citas apartadas.</li>`;
  }

  /* Solicitar cancelación: una ventana solo para esa cita (día, hora, servicio), con motivos rápidos.
     La barbería la aprueba o la rechaza y le llega la respuesta como aviso. */
  const MOTIVOS = ["Me salió un pendiente", "No me siento bien", "Quiero otro día", "Otro motivo"];
  let hojaCancel = null;
  function abrirCancelacion(id) {
    const c = datos.citas.find((x) => x.id === id);
    if (!c) return;
    if (!hojaCancel) {
      hojaCancel = document.createElement("div");
      hojaCancel.className = "guia cancel-hoja";
      hojaCancel.hidden = true;
      document.body.appendChild(hojaCancel);
      hojaCancel.addEventListener("click", (e) => { if (e.target === hojaCancel || e.target.closest("[data-no-cancel]")) cerrarCancelacion(); });
      hojaCancel.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrarCancelacion(); });
    }
    const horas = datos.cancelacion.horas;
    hojaCancel.innerHTML = `<div class="guia-card" role="dialog" aria-modal="true" aria-labelledby="cancelT" tabindex="-1">
      <h2 id="cancelT">Cancelar esta cita</h2>
      <div class="cancel-cita">
        <span class="cc-dia">${esc(fechaLarga(c.fecha))}</span><strong>${fmt12(c.hora)}</strong>
        <small>${esc(c.servicio)}${c.barbero ? " · con " + esc(barbero(c.barbero)) : ""}</small>
      </div>
      <p class="cc-lbl">¿Por qué? <em>(opcional)</em></p>
      <div class="cc-motivos">${MOTIVOS.map((m) => `<button type="button" data-motivo="${esc(m)}">${esc(m)}</button>`).join("")}</div>
      <input type="text" class="cc-otro" maxlength="200" placeholder="Cuéntanos (opcional)" hidden>
      <p class="mc-nota">${horas ? `Se puede pedir hasta ${horas} ${horas === 1 ? "hora" : "horas"} antes. ` : ""}La barbería te responde con un aviso.</p>
      <p class="err" data-err></p>
      <button type="button" class="btn btn-red btn-lg" data-enviar-cancel="${esc(c.id)}">Solicitar cancelación</button>
      <button type="button" class="guia-cerrar" data-no-cancel>No, la conservo</button>
    </div>`;
    let motivo = "";
    const otro = hojaCancel.querySelector(".cc-otro");
    hojaCancel.querySelectorAll("[data-motivo]").forEach((m) => m.addEventListener("click", () => {
      const on = !m.classList.contains("on");
      hojaCancel.querySelectorAll("[data-motivo]").forEach((x) => x.classList.remove("on"));
      m.classList.toggle("on", on);
      motivo = on ? m.dataset.motivo : "";
      otro.hidden = !(on && motivo === "Otro motivo");
      if (!otro.hidden) otro.focus();
    }));
    const env = hojaCancel.querySelector("[data-enviar-cancel]");
    env.addEventListener("click", async () => {
      env.disabled = true; env.textContent = "Enviando…";
      const texto = motivo === "Otro motivo" ? otro.value.trim() : [motivo, otro.hidden ? "" : otro.value.trim()].filter(Boolean).join(". ");
      try {
        await api("solicitarCancelacion", { id: c.id, motivo: texto });
        c.solicitud = "pendiente";
        pintarCitas();
        hojaCancel.querySelector(".guia-card").innerHTML = `<h2>Solicitud enviada</h2>
          <div class="cancel-cita"><span class="cc-dia">${esc(fechaLarga(c.fecha))}</span><strong>${fmt12(c.hora)}</strong><small>${esc(c.servicio)}</small></div>
          <p class="mc-nota">Tu cita sigue apartada hasta que la barbería responda. Te llega un aviso con la respuesta.</p>
          <button type="button" class="btn btn-red btn-lg" data-no-cancel>Listo</button>`;
      } catch (err) {
        env.disabled = false; env.textContent = "Solicitar cancelación";
        hojaCancel.querySelector("[data-err]").textContent = {
          tarde: `Ya es muy tarde para pedirlo en línea (mínimo ${horas} h antes). Escríbenos por WhatsApp.`,
          "no-permitido": "La barbería no tiene activas las cancelaciones en línea. Escríbenos por WhatsApp.",
          pendiente: "Ya la pediste; espera la respuesta.",
        }[err.message] || "No se pudo enviar. Inténtalo otra vez.";
      }
    });
    hojaCancel.hidden = false;
    document.body.style.overflow = "hidden";
    hojaCancel.querySelector(".guia-card").focus();
  }
  function cerrarCancelacion() { if (hojaCancel) hojaCancel.hidden = true; document.body.style.overflow = ""; }
  $("#misCitas").addEventListener("click", (e) => {
    const b = e.target.closest("[data-cancelar]");
    if (b) abrirCancelacion(b.dataset.cancelar);
  });

  /* ---------- bandeja de avisos ---------- */
  const ICONO_TIPO = { cita: "📅", rutina: "⏰", cumple: "🎂", campana: "✨", aviso: "📣" };
  const haceCuanto = (seg) => {
    const m = Math.floor((Date.now() / 1000 - seg) / 60);
    if (m < 1) return "ahora";
    if (m < 60) return `hace ${m} min`;
    const h = Math.floor(m / 60);
    if (h < 24) return `hace ${h} h`;
    const d = Math.floor(h / 24);
    return d === 1 ? "ayer" : `hace ${d} días`;
  };
  function pintarBandeja() {
    const ul = $("#bandeja");
    const n = datos.sinLeer;
    $("#bandejaN").hidden = !n; $("#bandejaN").textContent = n;
    const tab = $("#tabCuenta");
    if (tab && n) { tab.hidden = false; tab.classList.remove("tab-dot"); tab.textContent = n > 9 ? "9+" : n; }
    else if (tab) { tab.classList.add("tab-dot"); tab.textContent = ""; }
    ul.innerHTML = datos.mensajes.length ? datos.mensajes.map((m) => `
      <li class="${m.leido ? "" : "nuevo"}"><a href="${esc(m.url || "#cuenta")}">
        <span class="bj-ico" aria-hidden="true">${ICONO_TIPO[m.tipo] || ICONO_TIPO.aviso}</span>
        <span class="bj-txt"><b>${esc(m.titulo)}</b><span>${esc(m.cuerpo)}</span><small>${haceCuanto(m.creado)}</small></span>
        ${m.imagen ? `<img class="bj-img" src="${esc(m.imagen)}" alt="" loading="lazy">` : ""}
      </a></li>`).join("")
      : `<li class="bj-vacia">Aquí van a quedar tus avisos: recordatorios, cambios de tus citas y novedades de la barbería.</li>`;
  }
  // Al ver la pantalla de Cuenta, los avisos nuevos se marcan como leídos (se siguen viendo resaltados hasta salir).
  let marcando = null;
  function marcarLeidos() {
    if (!sesion || !datos.sinLeer) return;
    const visible = document.documentElement.dataset.vista === "cuenta" || (!document.documentElement.classList.contains("modo-app") && location.hash === "#cuenta");
    if (!visible) return;
    clearTimeout(marcando);
    marcando = setTimeout(async () => {
      await api("leido").catch(() => {});
      datos.sinLeer = 0;
      datos.mensajes.forEach((m) => { m.leido = true; });
      const tab = $("#tabCuenta"); if (tab) { tab.classList.add("tab-dot"); tab.textContent = ""; tab.hidden = datos.avisos > 0; }
      $("#bandejaN").hidden = true;
    }, 2500);
  }
  window.addEventListener("hashchange", marcarLeidos);
  document.addEventListener("pantalla", marcarLeidos);

  function pintarBoton() {
    const b = $("#btnCuenta");
    if (!b) return;
    if (sesion) {
      const c = sesion.cliente;
      b.classList.add("con-sesion");
      b.setAttribute("aria-label", `Mi cuenta, ${c.nombre}`);
      b.innerHTML = `<b>${esc((c.nombre[0] || "") + (c.apellidos[0] || ""))}</b>`;
    } else {
      b.classList.remove("con-sesion");
      b.setAttribute("aria-label", "Iniciar sesión o crear cuenta");
      b.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg><span>Entrar</span>`;
    }
  }

  function pintar() {
    pintarBoton();
    const dentro = !!sesion;
    $("#cuentaFuera").hidden = dentro;
    $("#cuentaDentro").hidden = !dentro;
    if (!dentro) { $("#tabCuenta").hidden = true; return; }
    const c = sesion.cliente;
    $("#cuentaIni").textContent = (c.nombre[0] || "") + (c.apellidos[0] || "");
    $("#cuentaNombre").textContent = `Hola, ${c.nombre}`;
    $("#cuentaTel").textContent = c.telefono.replace(/(\d{3})(\d{3})(\d{4})/, "$1 $2 $3");
    pintarCitas();
    pintarAvisos();
    pintarBandeja();
    marcarLeidos();
  }

  async function refrescar() {
    if (!sesion) return;
    try {
      const r = await api("yo");
      sesion.cliente = r.cliente; guardar(sesion);
      datos = Object.assign(datos, { citas: r.citas || [], anteriores: r.anteriores || [], avisos: r.avisos || 0, push: r.push, sinLeer: r.sinLeer || 0, cancelacion: r.cancelacion || datos.cancelacion });
      const b = await api("bandeja").catch(() => null);
      if (b) datos.mensajes = b.mensajes;
      // Si ya dio permiso y este navegador está suscrito, se vuelve a mandar (por si cambió el endpoint).
      const sub = window.AVISOS && await window.AVISOS.actual();
      if (sub && r.push) { await api("suscribir", { sub }).catch(() => {}); if (!datos.avisos) datos.avisos = 1; }
      pintar();
    } catch (e) { /* sin conexión: se queda lo último */ }
  }

  const msg = (t) => { const m = $(".avisos-msg", sec); if (m) m.textContent = t; };
  $("#avisosBox").addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-instalar")) { window.PWA && window.PWA.instalar(); return; }
    b.disabled = true;
    try {
      if (b.hasAttribute("data-ejemplo")) {
        const r = await api("ejemplo", { tipo: b.dataset.ejemplo });
        msg(r.enviadas ? `Enviado “${b.textContent}”. Debe llegarte en unos segundos.` : "No se pudo entregar. Toca “Activar avisos” otra vez.");
        return;
      }
      if (b.hasAttribute("data-activar")) {
        const sub = await window.AVISOS.activar(() => window.AVISOS.llave(C.apiUrl));
        await api("suscribir", { sub });
        datos.avisos = Math.max(1, datos.avisos);
        pintarAvisos();
        const r = await api("probar");
        msg(r.enviadas ? "Listo. Te mandamos una notificación de prueba." : "Activados.");
      } else if (b.hasAttribute("data-probar")) {
        const r = await api("probar");
        msg(r.enviadas ? "Enviada. Debe llegarte en unos segundos." : "No se pudo entregar. Toca “Activar avisos” otra vez.");
        if (!r.enviadas) { datos.avisos = 0; pintarAvisos(); }
      }
    } catch (err) {
      pintarAvisos();
      msg({ bloqueado: "Los avisos quedaron bloqueados. Actívalos en los ajustes del navegador.", "sin-permiso": "Necesitamos tu permiso para mandarte avisos.",
        "sin-llave": "Los avisos aún no están listos en el servidor. Inténtalo más tarde.", limite: "Ya probaste varias veces; espera un rato." }[err.message] || `No se pudo (${err.message || "error"}). Inténtalo otra vez.`);
    } finally { b.disabled = false; }
  });

  $("#cuentaSalir").addEventListener("click", async () => {
    try { await api("salir"); } catch (e) { /* igual se sale */ }
    sesion = null; guardar(null); pintar();
    document.dispatchEvent(new CustomEvent("cuenta"));
  });

  document.addEventListener("cita-apartada", refrescar);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refrescar(); });

  window.CUENTA = {
    token: () => sesion && sesion.token,
    cliente: () => sesion && sesion.cliente,
    pestana,
    /** Llena el registro con lo que ya escribió al apartar (nombre completo y WhatsApp). */
    prellenar({ nombre, telefono } = {}) {
      pestana(true);
      const f = $("#formRegistro"), partes = String(nombre || "").trim().split(/\s+/);
      if (partes[0] && !f.elements.nombre.value) f.elements.nombre.value = partes[0];
      if (partes.length > 1 && !f.elements.apellidos.value) f.elements.apellidos.value = partes.slice(1).join(" ");
      if (telefono && !f.elements.telefono.value) f.elements.telefono.value = telefono;
      setTimeout(() => { const v = [...f.elements].find((x) => x.name && !x.value && x.type !== "submit"); if (v) v.focus(); }, 400);
    },
  };

  /* ---------- bienvenida: la primera vez que abre la app instalada ----------
     Pide de una vez el permiso de avisos (en iPhone tiene que ser con un toque) y, si no tiene
     cuenta, lo lleva a crearla o a entrar para que los avisos queden ligados a sus citas. */
  const VISTA = "rdb-bienvenida";
  function bienvenida() {
    const yaVista = (() => { try { return localStorage.getItem(VISTA) === "1"; } catch (e) { return true; } })();
    if (yaVista || !window.PWA || !window.PWA.instalada()) return;
    const est = window.AVISOS ? window.AVISOS.estado() : "no-soportado";
    if (est === "listo" && sesion) return;
    const d = document.createElement("div");
    d.className = "guia bienvenida";
    const fin = () => { try { localStorage.setItem(VISTA, "1"); } catch (e) { /* */ } d.remove(); };
    const pasoCuenta = (titulo, texto) => `
      <div class="bienv-ico"><img src="assets/app-192.png" alt="" width="72" height="72"></div>
      <h2 id="bienvT">${titulo}</h2>
      <p>${texto}</p>
      <button type="button" class="btn btn-red btn-lg" data-b="nueva">Crear mi cuenta</button>
      <button type="button" class="btn btn-line" data-b="entrar">Ya tengo cuenta</button>
      <button type="button" class="guia-cerrar" data-b="despues">Después</button>`;
    const pasoAvisos = `
      <div class="bienv-ico"><img src="assets/app-192.png" alt="" width="72" height="72"></div>
      <h2 id="bienvT">¡Felicidades, ya tienes la app!</h2>
      <p>Activa los avisos y te recordamos tu cita un día antes. Si siempre vienes el mismo día, te avisamos cuando tu hora esté libre.</p>
      <button type="button" class="btn btn-red btn-lg" data-b="avisos">Activar avisos</button>
      <p class="guia-nota" data-msg></p>
      <button type="button" class="guia-cerrar" data-b="despues">Ahora no</button>`;
    const card = (html) => { d.innerHTML = `<div class="guia-card" role="dialog" aria-modal="true" aria-labelledby="bienvT" tabindex="-1">${html}</div>`; d.querySelector(".guia-card").focus(); };
    card(est === "sin-permiso" ? pasoAvisos
      : pasoCuenta("¡Felicidades, ya tienes la app!", "Crea tu cuenta en un minuto para apartar más rápido y recibir tus recordatorios."));
    document.body.appendChild(d);

    d.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-b]");
      if (!b) return;
      const accion = b.dataset.b;
      if (accion === "despues") return fin();
      if (accion === "nueva" || accion === "entrar") { fin(); pestana(accion === "nueva"); location.hash = "#cuenta"; return; }
      if (accion === "avisos") {
        b.disabled = true;
        try {
          const sub = await window.AVISOS.activar(() => window.AVISOS.llave(C.apiUrl));
          if (sesion) {
            await api("suscribir", { sub });
            await api("probar").catch(() => {});
            datos.avisos = Math.max(1, datos.avisos); pintarAvisos();
            card(`<div class="bienv-ico"><img src="assets/app-192.png" alt="" width="72" height="72"></div>
              <h2 id="bienvT">¡Avisos activados!</h2><p>Te mandamos una notificación de prueba. Ya quedó todo listo.</p>
              <button type="button" class="btn btn-red btn-lg" data-b="despues">Listo</button>`);
          } else {
            card(pasoCuenta("¡Avisos activados!", "Ahora crea tu cuenta (o entra) para que los avisos sepan cuáles son tus citas."));
          }
        } catch (err) {
          b.disabled = false;
          d.querySelector("[data-msg]").textContent = err.message === "bloqueado"
            ? "Los avisos quedaron bloqueados. Actívalos en Ajustes → Notificaciones → El Rey del Bigote."
            : err.message === "sin-permiso" ? "Necesitamos tu permiso: toca otra vez y elige Permitir."
            : `No se pudieron activar (${err.message || "error"}). Inténtalo otra vez o después desde Cuenta.`;
        }
      }
    });
  }

  /* ---------- "Tu horario está libre": confirmación en un toque ----------
     El aviso abre /?rutina=1&fecha=…&hora=…#reserva. Con sesión se muestra la cita de siempre ya armada. */
  async function rutinaRapida() {
    const q = new URLSearchParams(location.search);
    if (q.get("rutina") !== "1") return;
    const fecha = q.get("fecha"), hora = q.get("hora");
    const ejemplo = q.get("ejemplo") === "1" ? "1" : undefined; // aviso de prueba: usa los datos del ejemplo
    // se limpia el enlace para que al recargar no vuelva a salir (fecha y hora siguen en la reserva)
    history.replaceState(history.state, "", location.pathname + location.hash);
    if (!sesion || !fecha || !hora) return;
    let v;
    try { v = await api("rutinaVer", { fecha, hora, ejemplo }); } catch (e) { return; } // sin rutina: se queda la reserva normal
    const d = document.createElement("div");
    d.className = "guia rapida";
    const cerrar = () => { d.remove(); document.body.style.overflow = ""; };
    const c = v.cita;
    // otra hora: mismo servicio y día, elige hora · otro día: mismo servicio, elige día y hora ·
    // cambiar servicio: mismo día y hora (si caben), elige servicio
    const ir = (modo) => {
      cerrar();
      location.hash = "#reserva";
      if (!window.RESERVA) return;
      const datos = { barbero: c.barbero, servicio: c.servicio };
      if (modo === "hora") window.RESERVA.cargar(Object.assign(datos, { fecha: c.fecha, paso: 2 }));
      else if (modo === "dia") window.RESERVA.cargar(Object.assign(datos, { paso: 2 }));
      else window.RESERVA.cargar(Object.assign(datos, { fecha: c.fecha, hora: c.hora, paso: 1 }));
    };
    const cuando = `${fechaLarga(c.fecha)} · ${fmt12(c.hora)}`;
    const tarjeta = `<div class="rapida-cita">
        <span class="rapida-dia">${esc(cuando)}</span>
        <strong>${esc(c.servicio)}</strong>
        <small>con ${esc(barbero(c.barbero))} · ${c.minutos} min</small>
        <b class="rapida-precio">$${c.precio}${c.promo ? ` <em>${esc(c.promo)}</em>` : ""}</b>
      </div>`;
    const card = (html) => { d.innerHTML = `<div class="guia-card" role="dialog" aria-modal="true" aria-labelledby="rapT" tabindex="-1">${html}</div>`; d.querySelector(".guia-card").focus(); };
    card(v.libre
      ? `<h2 id="rapT">¿Apartamos tu cita de siempre?</h2>${tarjeta}
         <button type="button" class="btn btn-red btn-lg" data-r="si">Sí, apártala</button>
         <div class="rapida-otras"><button type="button" class="btn btn-line" data-r="hora">Prefiero otra hora</button>
         <button type="button" class="btn btn-line" data-r="dia">Prefiero otro día</button></div>
         <button type="button" class="rapida-cambiar" data-r="servicio">Seleccionar otro servicio</button>
         <p class="guia-nota" data-msg></p>`
      : `<h2 id="rapT">Ese horario ya lo ganaron</h2>${tarjeta}
         <p>Elige otra hora ese día o cambia de día.</p>
         <div class="rapida-otras"><button type="button" class="btn btn-red" data-r="hora">Ver otras horas</button>
         <button type="button" class="btn btn-line" data-r="dia">Otro día</button></div>
         <button type="button" class="rapida-cambiar" data-r="servicio">Seleccionar otro servicio</button>`);
    document.body.appendChild(d);
    document.body.style.overflow = "hidden";
    d.addEventListener("click", async (e) => {
      if (e.target === d) return cerrar();
      const b = e.target.closest("[data-r]");
      if (!b) return;
      if (b.dataset.r === "hora" || b.dataset.r === "dia" || b.dataset.r === "servicio") return ir(b.dataset.r);
      if (b.dataset.r === "listo") { cerrar(); location.hash = "#cuenta"; return; }
      b.disabled = true; b.textContent = "Apartando…";
      try {
        const r = await api("rutinaApartar", { fecha, hora, ejemplo });

        const nom = barbero(c.barbero);
        const wa = `https://wa.me/${C.whatsapp}?text=${encodeURIComponent(`Hola ${nom}, soy ${sesion.cliente.nombre} ${sesion.cliente.apellidos}. Aparté mi cita de siempre: ${cuando}, ${c.servicio}.`)}`;
        card(`<h2 id="rapT">¡Listo, te esperamos!</h2>${tarjeta}

          <a class="btn btn-red btn-lg" href="${wa}" target="_blank" rel="noopener">Avisar por WhatsApp</a>
          <button type="button" class="btn btn-line" data-r="listo">Ver mis citas</button>`);
        refrescar();
      } catch (err) {
        b.disabled = false; b.textContent = "Sí, apártala";
        d.querySelector("[data-msg]").textContent = err.message === "ocupado" ? "Alguien la acaba de apartar. Elige otra hora." : "No se pudo apartar. Revisa tu internet e inténtalo otra vez.";
      }
    });
  }

  pintar();
  refrescar();
  setTimeout(rutinaRapida, 300);
  if (window.AVISOS && C.apiUrl) window.AVISOS.llave(C.apiUrl).catch(() => {}); // lista antes de que toquen el botón
  setTimeout(bienvenida, 600);
})();
