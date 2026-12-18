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
  $("#formRegistro [name=nacimiento]").max = hoyISO();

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
      refrescar();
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
    if (!v.nacimiento || v.nacimiento >= hoyISO()) return error(f, "nacimiento", "Elige tu fecha de nacimiento.");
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
  let datos = { citas: [], avisos: 0, push: true };

  function pintarAvisos() {
    const box = $("#avisosBox");
    const est = window.AVISOS ? window.AVISOS.estado() : "no-soportado";
    const activos = datos.avisos > 0 && est === "listo";
    $("#tabCuenta").hidden = activos || !sesion;
    let html;
    if (activos) {
      html = `<div class="avisos-on"><span class="avisos-ico on" aria-hidden="true"></span>
        <div><strong>Avisos activos</strong><p>Te avisamos un día antes de tu cita y cuando tu horario de siempre esté libre.</p></div></div>
        <button type="button" class="btn btn-line btn-sm" data-probar>Probar notificación</button>`;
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

  function pintarCitas() {
    const ul = $("#misCitas");
    ul.innerHTML = datos.citas.length
      ? datos.citas.map((c) => `<li><span class="mc-dia">${esc(fechaLarga(c.fecha))}</span><strong>${fmt12(c.hora)}</strong>
          <small>${esc(c.servicio)}${c.barbero ? " · con " + esc(barbero(c.barbero)) : ""}</small></li>`).join("")
      : `<li class="mc-vacia">No tienes citas apartadas.</li>`;
  }

  function pintar() {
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
  }

  async function refrescar() {
    if (!sesion) return;
    try {
      const r = await api("yo");
      sesion.cliente = r.cliente; guardar(sesion);
      datos = { citas: r.citas || [], avisos: r.avisos || 0, push: r.push };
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
      if (b.hasAttribute("data-activar")) {
        const llave = await window.AVISOS.llave(C.apiUrl);
        if (!llave) throw new Error("sin-llave");
        const sub = await window.AVISOS.activar(llave);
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
        "sin-llave": "Los avisos aún no están listos en el servidor. Inténtalo más tarde.", limite: "Ya probaste varias veces; espera un rato." }[err.message] || "No se pudo. Inténtalo otra vez.");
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
  };

  pintar();
  refrescar();
})();
