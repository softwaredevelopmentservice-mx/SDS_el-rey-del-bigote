/* El Rey del Bigote: panel del barbero */
(function () {
  "use strict";

  const C = window.BARBERIA;
  const N = window.NEGOCIO;
  const T = window.TIENDA;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const DIAS_CORTO = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  const DEMO = !C.apiUrl;
  const DEMO_PIN = "1234";
  const DEMO_KEY = "rdb-admin-demo";
  const DEMO_CFG = "rdb-admin-demo-config";
  // El navegador guarda un token de sesión (30 días), nunca el PIN.
  const SESSION_KEY = "rdb-admin-sesion";
  const BARBERO_KEY = SESSION_KEY + "-barbero"; // "" = el dueño; si no, el barbero que entró con su PIN
  const PIN_VIEJO_KEY = "rdb-admin-pin"; // versiones anteriores guardaban el PIN aquí: se borra al cargar
  const VER_DIAS = 8;

  const state = { token: "", barbero: "", citas: [], dia: null, showCancel: false, sheet: null, loading: false };

  /* ---------- utilidades ---------- */
  const loading = (txt) => `<div class="loader" role="status"><span class="loader-pole" aria-hidden="true"><img src="assets/logo.svg" alt=""></span><span>${txt}</span></div>`;
  const toMin = (h) => { const [a, b] = h.split(":").map(Number); return a * 60 + b; };
  const toHHMM = (m) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  const fmt12 = (h) => { let [a, b] = h.split(":").map(Number); const s = a >= 12 ? "pm" : "am"; a = a % 12 || 12; return `${a}:${String(b).padStart(2, "0")} ${s}`; };
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const fromIso = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const dayLong = (s) => fromIso(s).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" });
  const money = (n) => "$" + Number(n || 0).toLocaleString("es-MX");
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const firstName = (n) => String(n || "").trim().split(/\s+/)[0] || "";
  const barberName = (id) => (C.barberos.find((b) => b.id === id) || C.barberos[0] || { nombre: "" }).nombre;
  const waLink = (tel, text) => `https://wa.me/52${String(tel).replace(/\D/g, "").slice(-10)}?text=${encodeURIComponent(text)}`;
  // La sesión dura 30 días aunque se cierre el navegador (o la app instalada). Solo guarda el token.
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } },
    del(k) { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) { /* sin almacenamiento */ } },
  };

  /* ---------- modo demo: citas de ejemplo guardadas en este navegador ---------- */
  let demoMem = null;
  function demoLoad() {
    if (demoMem) return demoMem;
    try { demoMem = JSON.parse(localStorage.getItem(DEMO_KEY) || "null"); } catch (e) { demoMem = null; }
    if (!demoMem) demoMem = demoSeed();
    return demoMem;
  }
  function demoSave() { try { localStorage.setItem(DEMO_KEY, JSON.stringify(demoMem)); } catch (e) { /* en memoria */ } }
  function demoSeed() {
    const t = today();
    const b = (C.barberos[0] || { id: "lando" }).id;
    const rows = [
      [0, "10:00", 45, "Corte de adulto, degradado", 170, "Mateo Ramírez", "7865550101", "", "Atendida"],
      [0, "11:30", 60, "Corte de adulto, clásico + barba", 200, "Jesús Méndez", "7865550102", "Barba con toalla caliente", "Confirmada"],
      [0, "13:00", 30, "Corte de niño, escolar", 100, "Santiago Torres", "7865550103", "Viene con su mamá", "Confirmada"],
      [0, "17:30", 45, "Corte de adolescente, degradado", 140, "Kevin Álvarez", "7865550104", "", "Confirmada"],
      [1, "10:30", 40, "Corte de adulto, clásico", 150, "Iván Correa", "7865550105", "", "Confirmada"],
      [1, "16:00", 20, "Arreglo de barba", 80, "Rogelio Pineda", "7865550106", "", "Confirmada"],
      [2, "12:00", 60, "Corte de adulto, clásico + barba", 200, "Emiliano Cruz", "7865550107", "Trae foto del corte", "Confirmada"],
      [3, "11:00", 30, "Corte de niño, escolar", 100, "Leo Vargas", "7865550108", "", "Confirmada"],
    ];
    return rows.map((r, i) => {
      const fecha = iso(addDays(t, r[0]));
      const precio = N.precioConPromo(r[4], fecha);
      return {
        id: "demo" + i, creada: "", fecha, hora: r[1], minutos: r[2], barbero: b, servicio: r[3], precio, base: r[4],
        promo: N.textoPromo(fecha), nombre: r[5], telefono: r[6], nota: r[7], estado: r[8],
      };
    });
  }

  function demoConfig() {
    try {
      const guardada = JSON.parse(localStorage.getItem(DEMO_CFG) || "null");
      if (guardada) return guardada;
    } catch (e) { /* sin almacenamiento */ }
    return N.instantanea();
  }

  function demoApi(op, p) {
    const list = demoLoad();
    if (op === "login" ? p.pin !== DEMO_PIN : p.token !== "demo") return { ok: false, error: "pin" };
    const find = (id) => list.find((c) => c.id === id);
    const busy = (fecha, barbero, excepto) => list.filter((c) => c.fecha === fecha && c.barbero === barbero && c.estado !== "Cancelada" && c.id !== excepto)
      .map((c) => ({ hora: c.hora, minutos: c.minutos }));
    switch (op) {
      case "login": return { ok: true, token: "demo" };
      case "citas": return { ok: true, citas: list.filter((c) => c.fecha >= p.desde && c.fecha <= p.hasta).sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora)) };
      case "ocupados": return { ok: true, ocupados: busy(p.fecha, p.barbero, p.excepto) };
      case "estado": { const c = find(p.id); if (!c) return { ok: false, error: "no-existe" }; c.estado = p.estado; demoSave(); return { ok: true, cita: c }; }
      case "mover": {
        const c = find(p.id); if (!c) return { ok: false, error: "no-existe" };
        const ini = toMin(p.hora), fin = ini + c.minutos;
        if (busy(p.fecha, c.barbero, c.id).some((o) => ini < toMin(o.hora) + o.minutos && fin > toMin(o.hora))) return { ok: false, error: "ocupado" };
        c.nota = `Movida desde ${c.fecha} ${c.hora}` + (c.nota ? `. ${c.nota}` : "");
        c.fecha = p.fecha; c.hora = p.hora; c.estado = "Confirmada";
        c.base = c.base || c.precio;
        c.promo = N.textoPromo(p.fecha);
        c.precio = N.precioConPromo(c.base, p.fecha);
        demoSave();
        return { ok: true, cita: c };
      }
      case "config": return { ok: true, config: demoConfig() };
      case "guardarConfig": {
        try { localStorage.setItem(DEMO_CFG, JSON.stringify(p.config)); } catch (e) { /* sin almacenamiento */ }
        return { ok: true, config: p.config };
      }
      // Tienda: misma lógica que Code.gs, guardada en este navegador (js/tienda.js)
      case "productos": return { ok: true, productos: T.demo.productos() };
      case "guardarProducto": return T.demo.guardarProducto(p.producto);
      case "borrarProducto": return T.demo.borrarProducto(p.id);
      case "subirFoto": return { ok: true, foto: "data:" + p.tipo + ";base64," + p.datos };
      case "guardarPerfil": return { ok: true, perfil: p.perfil };
      case "pedidos": return { ok: true, pedidos: T.demo.pedidos() };
      case "estadoPedido": return T.demo.estadoPedido(p.id, p.estado);
      default: return { ok: false, error: "datos" };
    }
  }

  /* ---------- API ---------- */
  async function api(op, payload = {}) {
    const body = Object.assign({ action: "admin", op, token: state.token }, payload);
    if (DEMO) { await new Promise((r) => setTimeout(r, 250)); return demoApi(op, JSON.parse(JSON.stringify(body))); }
    const res = await fetch(C.apiUrl, { method: "POST", body: JSON.stringify(body) });
    const r = await res.json();
    // La sesión ya no vale (pasaron los 30 días o se cerró en el servidor): se avisa y se pide el PIN.
    if (r && r.error === "pin" && op !== "login" && state.token) sesionCerrada();
    return r;
  }

  const ERRORES = {
    pin: "Ese PIN no es correcto.",
    bloqueado: "Demasiados intentos. Espera 10 minutos y vuelve a probar.",
    ocupado: "Ese horario ya está ocupado. Elige otro.",
    "no-existe": "Eso ya no existe. Actualiza la lista.",
    negocio: "Este negocio no está activo en la plataforma. Avísale a SDS.",
    servidor: "Algo falló de nuestro lado. Inténtalo en un momento.",
    datos: "Faltan datos para hacer el cambio.",
    agotado: "Ya no alcanzan las piezas para eso.",
    grande: "La foto pesa demasiado. Prueba con otra.",
    permiso: "Eso solo lo puede hacer el dueño.",
    "pin-usado": "Ese PIN ya lo usa alguien más. Elige otro.",
    motivo: "Escribe el motivo para el cliente.",
    estado: "Esa solicitud ya se respondió. Actualiza la lista.",
  };
  const errText = (e) => ERRORES[e] || "No se pudo conectar. Revisa tu internet e inténtalo otra vez.";

  /* ---------- entrada ---------- */
  async function login(pin, silent) {
    const btn = $("#loginBtn");
    btn.disabled = true; btn.textContent = "Entrando…";
    $("#pinErr").textContent = "";
    try {
      const r = await api("login", { pin, token: "" });
      if (!r.ok || !r.token) throw new Error(r.error || "pin");
      state.token = r.token;
      state.barbero = r.barbero || "";
      store.set(SESSION_KEY, r.token);
      if (state.barbero) store.set(BARBERO_KEY, state.barbero); else store.del(BARBERO_KEY);
      store.set(SESSION_KEY + "-hasta", String(Date.now() + 30 * 864e5)); // dura 30 días (igual que en el servidor)
      document.documentElement.classList.add("con-sesion");
      showApp();
    } catch (e) {
      state.token = "";
      store.del(SESSION_KEY);
      if (!silent) {
        $("#pinErr").textContent = errText(e.message);
        const card = $(".login-card"); card.classList.remove("shake"); void card.offsetWidth; card.classList.add("shake");
        $("#pin").select();
      }
    } finally {
      btn.disabled = false; btn.textContent = "Entrar";
    }
  }

  function showApp() {
    $("#login").hidden = true;
    document.documentElement.classList.toggle("modo-barbero", !!state.barbero);
    if (state.barbero && /^#(tienda|negocio|clientes)$/.test(location.hash)) history.replaceState(null, "", "#citas");
    $("#app").hidden = false;
    $("#tabbar").hidden = false;
    marcarTab(["board", "settings", "shop", "clientes"].find((v) => $("#" + v) && !$("#" + v).hidden) || "board");
    const saludo = () => {
      const b = state.barbero ? C.barberos.find((x) => x.id === state.barbero) : C.barberos[0];
      $("#hello").textContent = `Hola, ${b ? firstName(b.nombre) : "barbero"}`;
    };
    saludo();
    const hoy = dayLong(iso(today()));
    $("#today").textContent = hoy.charAt(0).toUpperCase() + hoy.slice(1);
    // cuándo se cierra la sesión sola (las sesiones de antes de este cambio no traen la fecha)
    const hasta = +store.get(SESSION_KEY + "-hasta");
    $("#sesionHasta").textContent = hasta > Date.now()
      ? `Tu sesión sigue abierta hasta el ${new Date(hasta).toLocaleDateString("es-MX", { day: "numeric", month: "long" })}. Luego te pedirá tu PIN.`
      : "Tu sesión dura 30 días desde que pusiste tu PIN. Luego te lo vuelve a pedir.";
    if (!state.dia) state.dia = iso(today());
    load();
    cargarConfig().then((cambio) => { saludo(); if (cambio && !$("#board").hidden) render(); });
    if (window.ADMIN_TIENDA && !state.barbero) window.ADMIN_TIENDA.alEntrar();
    // al recargar en #tienda o #clientes: esperar a que carguen todos los scripts del panel
    if (location.hash && location.hash !== "#citas") {
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", rutaPanel, { once: true });
      else setTimeout(rutaPanel, 0);
    }
  }

  /** Con una sesión guardada se entra directo al panel (sin pasar por el PIN); se revisa por detrás que
      siga viva. Si ya no vale, sale el aviso de sesión cerrada. Sin internet se queda adentro. */
  function reanudar(token) {
    state.token = token;
    state.barbero = store.get(BARBERO_KEY) || "";
    showApp();
  }

  /** Aviso fijo (no se puede cerrar): la sesión se cerró por seguridad y hay que volver a poner el PIN. */
  function sesionCerrada() {
    if (document.querySelector(".sesion-cerrada")) return;
    const venc = +store.get(SESSION_KEY + "-hasta");
    state.token = "";
    store.del(SESSION_KEY); store.del(SESSION_KEY + "-hasta"); store.del(BARBERO_KEY);
    document.documentElement.classList.remove("con-sesion");
    const d = document.createElement("div");
    d.className = "sheet sesion-cerrada";
    d.innerHTML = `<div class="sheet-card" role="alertdialog" aria-modal="true" aria-labelledby="scT" aria-describedby="scD" tabindex="-1">
      <span class="sc-candado" aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></span>
      <h2 id="scT">Tu sesión se cerró</h2>
      <p class="sheet-who" id="scD">${venc && venc <= Date.now() ? "Pasaron los 30 días de tu sesión." : "Se cerró desde otro lugar o ya no era válida."} Por seguridad, escribe tu PIN para entrar de nuevo.</p>
      <button type="button" class="btn btn-red btn-lg" data-entrar>Entrar con mi PIN</button></div>`;
    document.body.appendChild(d);
    document.body.style.overflow = "hidden";
    // no se cierra tocando afuera ni con Escape: solo con el botón
    d.addEventListener("keydown", (e) => { if (e.key === "Escape") e.preventDefault(); });
    d.querySelector("[data-entrar]").addEventListener("click", () => {
      d.remove(); document.body.style.overflow = "";
      document.querySelectorAll(".sheet:not([hidden])").forEach((x) => { if (!x.classList.contains("sesion-cerrada")) x.hidden = true; });
      logout();
      setTimeout(() => $("#pin").focus(), 50);
    });
    d.querySelector("[data-entrar]").focus();
  }

  function logout() {
    document.documentElement.classList.remove("con-sesion");
    if (state.token && !DEMO) api("logout").catch(() => {}); // cierra la sesión también en el servidor
    store.del(SESSION_KEY); store.del(BARBERO_KEY);
    state.token = ""; state.citas = []; state.barbero = "";
    document.documentElement.classList.remove("modo-barbero");
    store.del(SESSION_KEY + "-hasta");
    if (window.ADMIN_TIENDA) window.ADMIN_TIENDA.alSalir();
    $("#app").hidden = true;
    $("#tabbar").hidden = true;
    $("#login").hidden = false;
    $("#pin").value = "";
    $("#pin").focus();
  }

  /* ---------- carga ---------- */
  async function load(quiet) {
    if (state.loading) return;
    state.loading = true;
    const btn = $("#refresh");
    btn.classList.remove("spin"); void btn.offsetWidth; btn.classList.add("spin");
    if (!quiet && !state.citas.length) $("#citas").innerHTML = `<li>${loading("Cargando tus citas…")}</li>`;
    try {
      const desde = iso(addDays(today(), -7)); // una semana atrás: para ver las canceladas recientes
      const hasta = iso(addDays(today(), VER_DIAS + 14));
      const r = await api("citas", { desde, hasta });
      if (!r.ok) {
        if (r.error === "pin" || r.error === "bloqueado") { logout(); $("#pinErr").textContent = errText(r.error); return; }
        throw new Error(r.error);
      }
      state.citas = r.citas;
      const h = new Date();
      $("#sync").textContent = (DEMO ? "Modo demo con citas de ejemplo. " : "") + `Actualizado a las ${fmt12(toHHMM(h.getHours() * 60 + h.getMinutes()))}`;
      render();
    } catch (e) {
      $("#sync").textContent = errText(e.message);
      if (!state.citas.length) $("#citas").innerHTML = `<li class="empty"><b>Sin conexión</b>${esc(errText(e.message))}</li>`;
    } finally {
      state.loading = false;
    }
  }

  /* ---------- pintar ---------- */
  const activa = (c) => c.estado !== "Cancelada";

  function renderDays() {
    const box = $("#days");
    const t = today();
    let html = "";
    for (let i = 0; i < VER_DIAS; i++) {
      const d = addDays(t, i), k = iso(d);
      const n = state.citas.filter((c) => c.fecha === k && activa(c)).length;
      const nc = state.showCancel ? state.citas.filter((c) => c.fecha === k && !activa(c)).length : 0;
      const abierto = !!C.horario[d.getDay()];
      html += `<button type="button" class="day" role="radio" aria-checked="${k === state.dia}" data-day="${k}" aria-label="${dayLong(k)}, ${n} citas${abierto ? "" : ", cerrado"}">
        ${n ? `<span class="day-count" aria-hidden="true">${n}</span>` : ""}
        ${nc ? `<span class="day-count day-count-x" aria-hidden="true" title="${nc} canceladas">${nc}</span>` : ""}
        <span class="day-w">${i === 0 ? "Hoy" : i === 1 ? "Mañana" : DIAS_CORTO[d.getDay()]}</span><span class="day-n">${d.getDate()}</span><span class="day-m">${d.toLocaleDateString("es-MX", { month: "short" }).replace(".", "")}</span>
      </button>`;
    }
    box.innerHTML = html;
    $$(".day", box).forEach((b) => b.addEventListener("click", () => { state.dia = b.dataset.day; render(); }));
  }

  function nextCita(list) {
    const now = new Date();
    const isToday = state.dia === iso(today());
    const minNow = now.getHours() * 60 + now.getMinutes();
    return list.find((c) => c.estado === "Confirmada" && (!isToday || toMin(c.hora) + c.minutos > minNow));
  }

  function render() {
    renderDays();
    renderSolicitudes();
    const delDia = state.citas.filter((c) => c.fecha === state.dia);
    const activas = delDia.filter(activa);
    const orden = (x, y) => (x.estado === "Cancelada") - (y.estado === "Cancelada") || x.hora.localeCompare(y.hora);
    const visibles = (state.showCancel ? delDia : activas).slice().sort(orden);
    const sig = nextCita(activas.slice().sort((x, y) => x.hora.localeCompare(y.hora)));
    const isToday = state.dia === iso(today());

    $("#sCount").textContent = activas.length;
    $("#sMoney").textContent = money(activas.filter((c) => c.estado !== "No vino").reduce((s, c) => s + Number(c.precio || 0), 0));
    $("#sNext").textContent = sig ? `${fmt12(sig.hora)} ${firstName(sig.nombre)}` : "-";
    $("#sNextL").textContent = isToday ? "siguiente" : "primera cita";
    $("#listTitle").textContent = isToday ? "Citas de hoy" : `Citas del ${dayLong(state.dia)}`;

    const list = $("#citas");
    if (!visibles.length && state.showCancel) {
      // ninguna cancelada este día: se listan las de los otros días (la semana pasada y las próximas)
      const otras = state.citas.filter((c) => !activa(c)).sort((x, y) => (y.fecha + y.hora).localeCompare(x.fecha + x.hora));
      list.innerHTML = `<li class="empty"><b>Sin canceladas este día</b>${otras.length ? "Estas son las canceladas de otros días:" : "No hay citas canceladas de la semana pasada ni de las próximas."}</li>` +
        otras.map((c) => `<li class="canc-otra"><button type="button" data-ir-dia="${c.fecha}" ${fromIso(c.fecha) < addDays(today(), 0) ? "data-pasada" : ""}>
          <span class="co-fecha">${esc(dayLong(c.fecha))} · ${fmt12(c.hora)}</span>
          <span class="co-quien">${esc(c.nombre)} · ${esc(c.servicio)}</span></button></li>`).join("");
      $$("[data-ir-dia]", list).forEach((b) => b.addEventListener("click", () => {
        if (b.hasAttribute("data-pasada")) { toast("Esa cita fue antes de hoy; el panel muestra desde hoy en adelante."); return; }
        state.dia = b.dataset.irDia; render();
        window.scrollTo({ top: $("#citas").getBoundingClientRect().top + scrollY - 160, behavior: "smooth" });
      }));
      return;
    }
    if (!visibles.length) {
      const cerrado = !C.horario[fromIso(state.dia).getDay()];
      list.innerHTML = `<li class="empty"><b>${cerrado ? "Día de descanso" : "Sin citas"}</b>${cerrado ? "Este día la barbería está cerrada." : "Cuando alguien reserve en el sitio, aparece aquí solo."}</li>`;
      return;
    }
    list.innerHTML = visibles.map((c, i) => citaHTML(c, i, sig && sig.id === c.id)).join("");
  }

  /** Aviso arriba de las citas con las solicitudes de cancelación pendientes (de cualquier día). */
  function renderSolicitudes() {
    const box = $("#solicitudes");
    const pend = state.citas.filter((c) => c.solicitud === "pendiente" && c.estado === "Confirmada").sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
    box.hidden = !pend.length;
    if (!pend.length) return;
    box.innerHTML = `<p><b>${pend.length === 1 ? "1 solicitud de cancelación" : `${pend.length} solicitudes de cancelación`}</b> · toca para verla</p>
      ${pend.map((c) => `<button type="button" class="sol-item" data-ir="${esc(c.fecha)}" data-cita="${esc(c.id)}">${esc(firstName(c.nombre))} · ${esc(dayLong(c.fecha))} ${fmt12(c.hora)}</button>`).join("")}`;
  }

  function citaHTML(c, i, isNext) {
    const cls = ["cita", isNext ? "is-next" : "", c.estado === "Cancelada" ? "is-cancel" : "", (c.estado === "Atendida" || c.estado === "No vino") ? "is-done" : ""].join(" ");
    const pendiente = c.estado === "Confirmada";
    const recordatorio = !pendiente ? `Hola ${firstName(c.nombre)}, te escribe ${barberName(c.barbero)} de ${C.nombre}.` : `Hola ${firstName(c.nombre)}, te escribe ${barberName(c.barbero)} de ${C.nombre}. Te recuerdo tu cita el ${dayLong(c.fecha)} a las ${fmt12(c.hora)}. ¡Te espero!`;
    return `<li class="${cls}" data-id="${esc(c.id)}" style="--i:${i}">
      <div class="cita-time"><b>${fmt12(c.hora).split(" ")[0]}</b><span>${fmt12(c.hora).split(" ")[1]}</span><span>${c.minutos} min</span></div>
      <div class="cita-body">
        <div class="cita-top">
          <p class="cita-name">${esc(c.nombre)}</p>
          <span class="estado estado-${esc(c.estado.replace(/\s+/g, "-"))}">${esc(c.estado)}</span>
        </div>
        <p class="cita-service">${esc(c.servicio)}</p>
        <div class="cita-meta">
          <span class="pill pill-money">${money(c.precio)}</span>
          ${c.promo ? `<span class="pill pill-promo">${esc(c.promo)}</span>` : ""}
          ${c.nota ? `<span class="pill pill-note">${esc(c.nota)}</span>` : ""}
          ${c.estado === "Cancelada" && c.respuesta ? `<span class="pill pill-note">Motivo: ${esc(c.respuesta)}</span>` : ""}
        </div>
        ${c.solicitud === "pendiente" && c.estado === "Confirmada" ? `<div class="cita-solicitud">
          <p><b>Pidió cancelar</b>${c.solicitudMotivo ? `: “${esc(c.solicitudMotivo)}”` : ""}</p>
          <div><button type="button" class="btn btn-red btn-sm" data-act="aprobar">Aprobar</button>
          <button type="button" class="btn btn-line btn-sm" data-act="rechazar">Rechazar</button></div>
        </div>` : ""}
      </div>
      <div class="cita-actions">
          <a class="btn btn-whats" href="${waLink(c.telefono, recordatorio)}" target="_blank" rel="noopener" aria-label="WhatsApp a ${esc(c.nombre)}">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3a.5.5 0 0 0 0-.4l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.4-.3Z"/></svg>
            ${pendiente ? "Recordar" : "WhatsApp"}
          </a>
          ${c.estado !== "Cancelada" ? `<button type="button" class="btn btn-line" data-act="mover">Recorrer</button>` : ""}
          ${pendiente ? `<button type="button" class="btn btn-line" data-act="Atendida">Atendida</button><button type="button" class="btn btn-line" data-act="No vino">No vino</button>` : ""}
          ${c.estado === "Atendida" || c.estado === "No vino" ? `<button type="button" class="btn btn-line" data-act="Confirmada">Deshacer</button>` : ""}
          ${c.estado !== "Cancelada" ? `<button type="button" class="btn btn-line" data-act="cancelar">Cancelar</button>` : `<button type="button" class="btn btn-line" data-act="Confirmada">Reactivar</button>`}
      </div>
    </li>`;
  }

  /* ---------- acciones rápidas ---------- */
  async function setEstado(id, estado) {
    const c = state.citas.find((x) => x.id === id);
    if (!c) return;
    if (estado === "Confirmada" && c.estado === "Cancelada") {
      // al reactivar, revisar que el horario siga libre
      const r = await api("ocupados", { fecha: c.fecha, barbero: c.barbero, excepto: c.id });
      if (r.ok && r.ocupados.some((o) => toMin(c.hora) < toMin(o.hora) + o.minutos && toMin(c.hora) + c.minutos > toMin(o.hora))) { toast("Ese horario ya lo ocupó otra cita. Usa Recorrer.", true); return; }
    }
    const prev = c.estado;
    c.estado = estado; render(); flash(id);
    try {
      const r = await api("estado", { id, estado });
      if (!r.ok) throw new Error(r.error);
      Object.assign(c, r.cita);
      toast(estado === "Atendida" ? `${firstName(c.nombre)} quedó como atendido` : estado === "No vino" ? `${firstName(c.nombre)} quedó como "No vino"` : "Cita reactivada");
    } catch (e) {
      c.estado = prev; render();
      toast(errText(e.message), true);
    }
  }

  function flash(id) {
    const el = document.querySelector(`.cita[data-id="${CSS.escape(id)}"]`);
    if (el) { el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); }
  }

  let toastTimer = null;
  function toast(text, isErr) {
    const t = $("#toast");
    t.textContent = text; t.classList.toggle("err", !!isErr); t.hidden = false;
    t.style.animation = "none"; void t.offsetWidth; t.style.animation = "";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
  }

  /* ---------- hoja: cancelar y recorrer ---------- */
  let lastFocus = null;
  function openSheet(kind, c) {
    state.sheet = { kind, cita: c, fecha: c.fecha, hora: null };
    lastFocus = document.activeElement;
    $("#sheetErr").textContent = "";
    $("#sheetDone").hidden = true;
    $("#sheetFoot").hidden = false;
    $("#msgBox").hidden = false;
    $("#msg").readOnly = false;
    $("#motivoBox").hidden = true;
    $("#motivo").value = "";
    $("#sheetWhats").hidden = false;
    $("#sheetWho").textContent = `${c.nombre}, ${c.servicio}. ${dayLong(c.fecha)} a las ${fmt12(c.hora)}.`;
    if (kind === "aprobar" || kind === "rechazar") {
      // Respuesta a la solicitud de cancelación del cliente: le llega como aviso en la app.
      $("#sheetTitle").textContent = kind === "aprobar" ? `¿Aprobar la cancelación de ${firstName(c.nombre)}?` : `¿Rechazar la cancelación de ${firstName(c.nombre)}?`;
      $("#moveBox").hidden = true;
      $("#msgBox").hidden = true;
      $("#motivoBox").hidden = false;
      $("#motivoL").textContent = kind === "aprobar" ? "Mensaje para el cliente (opcional)" : "Motivo";
      $("#motivo").placeholder = kind === "aprobar" ? "Ej. Sin problema, te esperamos otro día" : "Ej. Ya no hay tiempo de cubrir ese horario";
      $("#sheetYes").textContent = kind === "aprobar" ? "Sí, cancelar la cita" : "Rechazar";
      $("#sheetYes").disabled = false;
    } else if (kind === "cancelar") {
      $("#motivoBox").hidden = false;
      $("#motivoL").textContent = "Motivo";
      $("#motivo").placeholder = "Ej. Se fue la luz en la barbería";
      $("#sheetTitle").textContent = `¿Cancelar la cita de ${firstName(c.nombre)}?`;
      $("#moveBox").hidden = true;
      $("#sheetYes").textContent = "Sí, cancelar";
      $("#sheetYes").disabled = false;
      state.sheet.base = `Hola ${firstName(c.nombre)}, te escribe ${barberName(c.barbero)} de ${C.nombre}. Tuve que cancelar tu cita del ${dayLong(c.fecha)} a las ${fmt12(c.hora)}.`;
      $("#msg").value = `${state.sheet.base} Perdón por el cambio. Si quieres, te aparto otro horario.`;
    } else {
      $("#sheetTitle").textContent = `Recorrer a ${firstName(c.nombre)}`;
      $("#moveBox").hidden = false;
      $("#sheetYes").textContent = "Mover cita";
      $("#sheetYes").disabled = true;
      renderMoveDays();
      renderMoveSlots();
      updateMoveMsg();
      updateMovePromo();
    }
    $("#sheet").hidden = false;
    document.body.style.overflow = "hidden";
    $(".sheet-card").focus();
  }

  function closeSheet() {
    if ($("#sheet").hidden) return;
    $("#sheet").hidden = true;
    document.body.style.overflow = "";
    state.sheet = null;
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }

  function renderMoveDays() {
    const s = state.sheet;
    const t = today();
    let html = "";
    for (let i = 0; i < (C.diasReserva || 10); i++) {
      const d = addDays(t, i), k = iso(d);
      const ok = !!C.horario[d.getDay()];
      html += `<button type="button" class="day" role="radio" aria-checked="${k === s.fecha}" data-mday="${k}" ${ok ? "" : "disabled"}>
        <span class="day-w">${i === 0 ? "Hoy" : i === 1 ? "Mañana" : DIAS_CORTO[d.getDay()]}</span><span class="day-n">${d.getDate()}</span><span class="day-m">${d.toLocaleDateString("es-MX", { month: "short" }).replace(".", "")}</span>
      </button>`;
    }
    $("#moveDays").innerHTML = html;
    $$("[data-mday]").forEach((b) => b.addEventListener("click", () => {
      s.fecha = b.dataset.mday; s.hora = null;
      $$("[data-mday]").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
      $("#sheetYes").disabled = true;
      renderMoveSlots(); updateMoveMsg(); updateMovePromo();
    }));
  }

  async function renderMoveSlots() {
    const s = state.sheet, c = s.cita;
    const box = $("#moveSlots");
    const h = C.horario[fromIso(s.fecha).getDay()];
    if (!h) { box.innerHTML = '<p class="slots-empty">Ese día está cerrado.</p>'; return; }
    box.innerHTML = loading("Revisando la agenda…");
    const fecha = s.fecha;
    let r;
    try { r = await api("ocupados", { fecha, barbero: c.barbero, excepto: c.id }); } catch (e) { r = { ok: false }; }
    if (!state.sheet || state.sheet.fecha !== fecha) return; // cambió de día mientras cargaba
    if (!r.ok) { box.innerHTML = `<p class="slots-empty">${esc(errText(r.error))}</p>`; return; }
    const now = new Date();
    const minNow = fecha === iso(today()) ? now.getHours() * 60 + now.getMinutes() : -1;
    let html = "", i = 0, libres = 0;
    for (let t = toMin(h.abre); t + c.minutos <= toMin(h.cierra); t += C.intervalo || 30) {
      if (t < minNow) continue;
      const hh = toHHMM(t);
      const actual = fecha === c.fecha && hh === c.hora;
      const ok = !actual && !r.ocupados.some((o) => t < toMin(o.hora) + o.minutos && t + c.minutos > toMin(o.hora));
      if (ok) libres++;
      html += `<button type="button" class="slot" style="--i:${i++}" role="radio" aria-checked="false" data-mhora="${hh}" ${ok ? "" : "disabled"} aria-label="${fmt12(hh)}${actual ? ", hora actual" : ok ? "" : ", ocupado"}">${fmt12(hh).replace(" ", " ")}</button>`;
    }
    box.innerHTML = libres ? html : '<p class="slots-empty">No quedan horarios libres ese día.</p>';
    $$("[data-mhora]", box).forEach((b) => b.addEventListener("click", () => {
      s.hora = b.dataset.mhora;
      $$("[data-mhora]", box).forEach((x) => x.setAttribute("aria-checked", String(x === b)));
      $("#sheetYes").disabled = false;
      updateMoveMsg();
    }));
  }

  /** Lo que cambia por mudarse de día: la promo es la del día nuevo, y con ella el total. */
  function cambioPorDia(c, fecha) {
    const base = c.base || c.precio;
    return { promo: N.textoPromo(fecha), precio: N.precioConPromo(base, fecha) };
  }

  function updateMovePromo() {
    const s = state.sheet, c = s.cita;
    const el = $("#movePromo");
    if (!el) return;
    if (s.fecha === c.fecha) { el.hidden = true; return; }
    const n = cambioPorDia(c, s.fecha);
    const promoTxt = n.promo ? `la promo es <b>${esc(n.promo)}</b>` : "<b>no hay promoción</b>";
    const precioTxt = n.precio === c.precio
      ? `El total sigue en ${money(c.precio)}.`
      : `El total pasa de ${money(c.precio)} a <b>${money(n.precio)}</b>.`;
    el.innerHTML = `Ese día ${promoTxt}. ${precioTxt}`;
    el.hidden = false;
  }

  function updateMoveMsg() {
    const s = state.sheet, c = s.cita;
    const cuando = s.hora ? `al ${dayLong(s.fecha)} a las ${fmt12(s.hora)}` : "al [elige día y hora]";
    let txt = `Hola ${firstName(c.nombre)}, te escribe ${barberName(c.barbero)} de ${C.nombre}. Tuve que recorrer tu cita del ${dayLong(c.fecha)} a las ${fmt12(c.hora)} ${cuando}. Si no te queda, contéstame y lo arreglamos.`;
    if (s.hora && s.fecha !== c.fecha) {
      const n = cambioPorDia(c, s.fecha);
      if (n.precio !== c.precio) txt += ` Ese día la promoción es otra, así que el total queda en ${money(n.precio)}.`;
      else if (n.promo && n.promo !== c.promo) txt += ` Ese día te toca ${n.promo.toLowerCase()}.`;
      else if (!n.promo && c.promo) txt += ` Eso sí, ese día no hay promoción.`;
    }
    $("#msg").value = txt;
  }

  async function confirmSheet() {
    const s = state.sheet;
    if (!s) return;
    const c = s.cita;
    const btn = $("#sheetYes");
    const label = btn.textContent;
    btn.disabled = true; btn.textContent = "Guardando…";
    $("#sheetErr").textContent = "";
    try {
      const motivo = $("#motivo").value.trim();
      if (s.kind === "rechazar" && motivo.length < 3) throw new Error("motivo");
      const r = s.kind === "cancelar" ? await api("estado", { id: c.id, estado: "Cancelada", motivo })
        : s.kind === "aprobar" || s.kind === "rechazar" ? await api("responderSolicitud", { id: c.id, aprobar: s.kind === "aprobar", motivo })
        : await api("mover", { id: c.id, fecha: s.fecha, hora: s.hora });
      if (!r.ok) throw new Error(r.error);
      const local = state.citas.find((x) => x.id === c.id);
      if (local) Object.assign(local, r.cita);
      if (s.kind === "mover") state.dia = s.fecha;
      render();
      flash(c.id);
      // paso 2: avisar al cliente con un toque
      $("#sheetFoot").hidden = true;
      $("#moveBox").hidden = true;
      $("#msg").readOnly = true;
      $("#motivoBox").hidden = true;
      if (s.kind === "aprobar" || s.kind === "rechazar") {
        $("#doneMsg").textContent = s.kind === "aprobar"
          ? `Cita cancelada. A ${firstName(c.nombre)} ya le llegó el aviso en la app y el horario quedó libre.`
          : `Listo. A ${firstName(c.nombre)} le llegó el aviso de que su cita sigue en pie.`;
        $("#sheetWhats").hidden = true;
        $("#sheetDone").hidden = false;
        $("#sheetDoneClose").focus();
        return;
      }
      $("#doneMsg").textContent = s.kind === "cancelar"
        ? "Cita cancelada. El horario ya quedó libre y, si tiene la app, ya le llegó el aviso con el motivo."
        : `Cita movida al ${dayLong(s.fecha)} a las ${fmt12(s.hora)}.`;
      $("#sheetWhats").href = waLink(c.telefono, $("#msg").value);
      $("#sheetWhatsL").textContent = `Avisar a ${firstName(c.nombre)} por WhatsApp`;
      $("#sheetDone").hidden = false;
      $("#sheetWhats").focus();
    } catch (e) {
      $("#sheetErr").textContent = errText(e.message);
      if (e.message === "ocupado" && s.kind === "mover") { s.hora = null; renderMoveSlots(); }
      btn.disabled = false;
    } finally {
      btn.textContent = label;
      if (!$("#sheetFoot").hidden && s.kind === "mover" && !s.hora) btn.disabled = true;
    }
  }

  /* ---------- precios, promos y horarios ---------- */
  const DIAS_ORDEN = [1, 2, 3, 4, 5, 6, 0];
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

  async function cargarConfig() {
    try {
      const r = await api("config");
      if (!r.ok || !r.config) return false;
      const cambio = N.aplicar(r.config);
      N.guardarEnCache(r.config); // para que el sitio en este mismo navegador no muestre precios viejos
      return cambio;
    } catch (e) {
      return false;
    }
  }

  /** Solo una vista a la vez: citas, tu negocio o tienda. */
  /** Cambio animado (View Transitions). Si otra la interrumpe, solo se salta la animación. */
  function transicion(fn) {
    const t = document.startViewTransition(fn);
    [t.ready, t.finished, t.updateCallbackDone].forEach((pr) => pr && pr.catch(() => {}));
  }
  const ANCLA = { board: "citas", settings: "negocio", shop: "tienda", clientes: "clientes" };
  /** Marca en la barra de abajo la vista que se ve (también al abrir el panel, que entra en Citas). */
  function marcarTab(id) {
    $$("#tabbar a").forEach((a) => { if (a.dataset.tab === ANCLA[id]) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  }
  function vista(id) {
    const cambia = $("#" + id).hidden;
    const aplicar = () => {
      ["board", "settings", "shop", "clientes"].forEach((v) => { const el = $("#" + v); if (el) el.hidden = v !== id; });
      marcarTab(id);
      window.scrollTo(0, 0);
    };
    // Cada vista tiene su #ancla: el botón "atrás" del celular regresa a la anterior.
    if (location.hash.slice(1) !== ANCLA[id]) history.pushState(null, "", "#" + ANCLA[id]);
    if (cambia && !reducido && document.startViewTransition) transicion(aplicar); else aplicar();
  }

  /** Abre la vista que pide el #ancla (al cargar, al tocar la barra o con "atrás"). */
  function rutaPanel() {
    if ($("#app").hidden) return;
    const h = location.hash.slice(1);
    if (state.barbero && h !== "citas" && h) { history.replaceState(null, "", "#citas"); if ($("#board").hidden) closeSettings(); return; }
    if (h === "negocio") { if ($("#settings").hidden) openSettings(); }
    else if (h === "tienda") { if ($("#shop").hidden && window.ADMIN_TIENDA) window.ADMIN_TIENDA.abrir(); }
    else if (h === "clientes") { if ($("#clientes").hidden) vista("clientes"); }
    else if ($("#board").hidden) closeSettings();
  }

  function openSettings() {
    vista("settings");
    $("#setErr").textContent = "";
    $("#setBody").innerHTML = loading("Cargando precios y horarios…");
    $("#setSync").textContent = "";
    cargarConfig().then(() => {
      renderSettings();
      $("#setSync").textContent = DEMO ? "Modo demo: esto se guarda solo en este navegador." : "";
    });
    window.scrollTo(0, 0);
  }

  function closeSettings() {
    vista("board");
    render();
  }

  function campoNum(etq, nombre, valor, attrs) {
    return `<label class="set-f"><span>${etq}</span><input type="number" name="${nombre}" value="${valor}" ${attrs} inputmode="numeric"></label>`;
  }
  /** Campo compacto en una línea: "$ [150]" o "[45] min". */
  function mini(nombre, valor, attrs, antes, despues, etq) {
    return `<label class="mini"><span class="visually-hidden">${etq}</span>${antes ? `<i>${antes}</i>` : ""}<input type="number" name="${nombre}" value="${valor}" ${attrs} inputmode="numeric">${despues ? `<i>${despues}</i>` : ""}</label>`;
  }
  const fila = (nombre, precio, minutos, idP, idM, maxMin, minMin, etqP) => `<div class="cfg-fila"><b>${esc(nombre)}</b>
      ${mini(idP, precio, 'min="0" max="99999" step="10"', etqP === "Se suma" ? "+$" : "$", "", etqP + " · " + nombre)}
      ${mini(idM, minutos, `min="${minMin}" max="${maxMin}" step="5"`, "", "min", "Minutos · " + nombre)}</div>`;

  /* Cortes: cada uno en su renglón (precio, minutos, prendido/apagado, borrar). Los datos que no se ven
     (nombre, estilos, barba) viajan en el propio renglón para que guardar lea todo de la pantalla. */
  const TRASH = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
  function corteHTML(id, sv) {
    const on = sv.activo !== false;
    return `<div class="cfg-fila corte${on ? "" : " is-off"}" data-corte="${esc(id)}" data-nombre="${esc(sv.nombre)}" data-corto="${esc(sv.corto || "")}"
        data-estilos="${esc((sv.estilos || []).join(","))}" data-barba="${sv.barba ? 1 : 0}">
      <b>${esc(sv.nombre)}${sv.barba ? '<small class="corte-tag">+ barba</small>' : ""}</b>
      ${mini("serv-precio-" + id, sv.precio, 'min="0" max="99999" step="10"', "$", "", "Precio · " + sv.nombre)}
      ${mini("serv-min-" + id, sv.minutos, 'min="5" max="480" step="5"', "", "min", "Minutos · " + sv.nombre)}
      <label class="toggle" title="Se ve en el sitio"><input type="checkbox" name="serv-activo-${esc(id)}" ${on ? "checked" : ""} aria-label="${esc(sv.nombre)} se ve en el sitio"><span class="toggle-ui" aria-hidden="true"></span></label>
      <button type="button" class="corte-borrar" data-borrar-corte="${esc(id)}" aria-label="Borrar ${esc(sv.nombre)}" title="Borrar">${TRASH}</button>
    </div>`;
  }
  /** Ventana de confirmación sencilla: resuelve true si toca el botón rojo. */
  function confirmar(titulo, texto, si) {
    return new Promise((resolver) => {
      const d = document.createElement("div");
      d.className = "sheet confirmar-hoja";
      d.innerHTML = `<div class="sheet-card" role="alertdialog" aria-modal="true" aria-labelledby="cfT" tabindex="-1">
        <h2 id="cfT">${esc(titulo)}</h2><p class="sheet-who">${esc(texto)}</p>
        <div class="sheet-foot"><button type="button" class="btn btn-line" data-no>Cancelar</button><button type="button" class="btn btn-danger" data-si>${esc(si)}</button></div></div>`;
      document.body.appendChild(d);
      document.body.style.overflow = "hidden";
      const fin = (v) => { d.remove(); document.body.style.overflow = ""; resolver(v); };
      d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-no]")) fin(false); else if (e.target.closest("[data-si]")) fin(true); });
      d.addEventListener("keydown", (e) => { if (e.key === "Escape") fin(false); });
      d.querySelector("[data-no]").focus();
    });
  }
  function formCorte() {
    const C0 = window.BARBERIA;
    return `<p class="pr-lbl">Nuevo corte</p>
      <label class="set-f wide"><span>Nombre</span><input type="text" id="ncNombre" maxlength="60" placeholder="Ej. Corte y cejas"></label>
      <div class="nc-fila">
        ${mini("ncPrecio", "", 'min="0" max="99999" step="10" placeholder="150" id="ncPrecio"', "$", "", "Precio")}
        ${mini("ncMin", "30", 'min="5" max="480" step="5" id="ncMin"', "", "min", "Minutos")}
        <label class="nc-barba"><span>Se le puede sumar barba</span><span class="toggle"><input type="checkbox" id="ncBarba" checked><span class="toggle-ui" aria-hidden="true"></span></span></label>
      </div>
      <span class="pr-lbl">Estilos que puede elegir <em>· opcional</em></span>
      <div class="chips-pct" id="ncEstilos">${Object.keys(C0.estilos).map((e) => `<button type="button" data-estilo="${esc(e)}">${esc(C0.estilos[e].nombre)}</button>`).join("")}</div>
      <p class="err" id="ncErr"></p>
      <div class="nc-acc"><button type="button" class="btn btn-line btn-sm" data-nc-cancelar>Cancelar</button><button type="button" class="btn btn-red btn-sm" data-nc-ok>Agregar</button></div>`;
  }
  const slug = (t) => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "corte";
  function bindCortes() {
    const tabla = $("#cortesTabla"), nuevo = $("#corteNuevo"), add = $("#corteAgregar");
    tabla.addEventListener("change", (e) => {
      const t = e.target.closest('[name^="serv-activo-"]');
      if (t) t.closest(".corte").classList.toggle("is-off", !t.checked);
    });
    tabla.addEventListener("click", (e) => {
      const b = e.target.closest("[data-borrar-corte]");
      if (!b) return;
      const fila = b.closest(".corte");
      confirmar(`¿Borrar “${fila.dataset.nombre}”?`, "Ya no saldrá en el sitio ni para reservar. Si solo quieres ocultarlo un tiempo, mejor apágalo con el interruptor.", "Sí, borrar")
        .then((si) => { if (si) { fila.remove(); toast(`“${fila.dataset.nombre}” borrado. Toca Guardar cambios para publicarlo.`); } });
    });
    add.addEventListener("click", () => {
      nuevo.innerHTML = formCorte(); nuevo.hidden = false; add.hidden = true;
      $("#ncNombre").focus();
    });
    nuevo.addEventListener("click", (e) => {
      const est = e.target.closest("[data-estilo]");
      if (est) { est.classList.toggle("on"); return; }
      if (e.target.closest("[data-nc-cancelar]")) { nuevo.hidden = true; nuevo.innerHTML = ""; add.hidden = false; return; }
      if (!e.target.closest("[data-nc-ok]")) return;
      const nombre = $("#ncNombre").value.trim(), precio = Math.round(Number($("#ncPrecio").value)), minutos = Math.round(Number($("#ncMin").value));
      const err = (m) => { $("#ncErr").textContent = m; };
      if (!nombre) return err("Escribe el nombre del corte.");
      if (!isFinite(precio) || $("#ncPrecio").value === "" || precio < 0 || precio > 99999) return err("Escribe el precio.");
      if (!isFinite(minutos) || minutos < 5 || minutos > 480) return err("Los minutos van de 5 a 480.");
      let id = slug(nombre), n = 2;
      while ($(`[data-corte="${id}"]`)) id = slug(nombre) + "-" + n++;
      const corto = /^corte\s+de\s+/i.test(nombre) ? nombre.replace(/^corte\s+de\s+/i, "") : nombre; // "Corte de niño" → "Niño"
      const sv = { nombre, corto: corto.charAt(0).toUpperCase() + corto.slice(1), precio, minutos, activo: true, barba: $("#ncBarba").checked,
        estilos: $$("#ncEstilos .on").map((b) => b.dataset.estilo) };
      tabla.insertAdjacentHTML("beforeend", corteHTML(id, sv));
      tabla.lastElementChild.classList.add("recien");
      nuevo.hidden = true; nuevo.innerHTML = ""; add.hidden = false;
      toast(`“${nombre}” agregado. Toca Guardar cambios para publicarlo.`);
    });
  }

  /* Promos: una fila por día; al tocarla se abre su editor (regalo o descuento, ícono, letra chica). */
  const PCT_RAPIDOS = [5, 10, 15, 20, 25];
  function promoResumen(p) {
    if (!p.titulo && !p.porcentaje) return "Sin promoción";
    return p.titulo || (p.porcentaje + "% de descuento");
  }
  function promoHTML(d, p) {
    const I = window.PROMO_ICONOS;
    const esDesc = p.porcentaje > 0;
    const icAuto = I.iconoDe(Object.assign({}, p, { icono: "" }));
    const icSel = p.icono || "";
    const vacia = !p.titulo && !p.porcentaje;
    return `<div class="pr${p.activa === false || vacia ? " is-off" : ""}" data-dia="${d}">
      <div class="pr-h">
        <button type="button" class="pr-abrir" data-abrir="${d}" aria-expanded="false">
          <span class="pr-ico" data-ico>${I.svgDe(p)}</span>
          <span class="pr-txt"><b>${cap(DIAS[d])}</b><small data-res>${esc(promoResumen(p))}</small></span>
          <svg class="pr-flecha" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
        </button>
        <label class="toggle"><input type="checkbox" name="promo-activa-${d}" ${p.activa === false || vacia ? "" : "checked"} aria-label="Promo del ${DIAS[d]} activa"><span class="toggle-ui" aria-hidden="true"></span></label>
      </div>
      <div class="pr-body" hidden>
        <div class="seg" role="radiogroup" aria-label="Tipo de promoción">
          <label><input type="radio" name="promo-tipo-${d}" value="regalo" ${esDesc ? "" : "checked"}><span>Regalo</span></label>
          <label><input type="radio" name="promo-tipo-${d}" value="descuento" ${esDesc ? "checked" : ""}><span>Descuento</span></label>
        </div>
        <label class="set-f wide pr-regalo" ${esDesc ? "hidden" : ""}><span>¿Qué regalas?</span>
          <input type="text" name="promo-titulo-${d}" value="${esc(esDesc ? "" : p.titulo)}" maxlength="60" placeholder="Ej. Cerveza bien fría"></label>
        <div class="pr-desc" ${esDesc ? "" : "hidden"}>
          <span class="pr-lbl">¿Cuánto descuento?</span>
          <div class="chips-pct">${PCT_RAPIDOS.map((n) => `<button type="button" data-pct="${n}" class="${p.porcentaje === n ? "on" : ""}">${n}%</button>`).join("")}
            ${mini("promo-pct-" + d, p.porcentaje || "", 'min="0" max="90" step="1" placeholder="Otro"', "", "%", "Porcentaje")}</div>
        </div>
        <label class="set-f wide"><span>Letra chica <em>· opcional</em></span>
          <input type="text" name="promo-detalle-${d}" value="${esc(p.detalle)}" maxlength="200" placeholder="Ej. Con cualquier corte o barba."></label>
        <span class="pr-lbl">Ícono</span>
        <div class="pr-iconos" role="radiogroup" aria-label="Ícono">
          <label title="Automático"><input type="radio" name="promo-icono-${d}" value="" ${icSel ? "" : "checked"}><span class="auto">${I.ICONOS[icAuto].svg}<small>Auto</small></span></label>
          ${Object.keys(I.ICONOS).map((id) => `<label title="${I.ICONOS[id].nombre}"><input type="radio" name="promo-icono-${d}" value="${id}" ${icSel === id ? "checked" : ""}><span>${I.ICONOS[id].svg}</span></label>`).join("")}
        </div>
      </div>
    </div>`;
  }
  function refrescarPromo(box) {
    const d = Number(box.dataset.dia), I = window.PROMO_ICONOS;
    const desc = $(`[name="promo-tipo-${d}"]:checked`, box).value === "descuento";
    $(".pr-regalo", box).hidden = desc;
    $(".pr-desc", box).hidden = !desc;
    const pct = Math.round(Number($(`[name="promo-pct-${d}"]`, box).value)) || 0;
    $$("[data-pct]", box).forEach((b) => b.classList.toggle("on", Number(b.dataset.pct) === pct));
    const p = { titulo: desc ? "" : $(`[name="promo-titulo-${d}"]`, box).value.trim(), porcentaje: desc ? pct : 0,
      icono: $(`[name="promo-icono-${d}"]:checked`, box).value };
    if (desc && pct) p.titulo = pct + "% de descuento";
    $("[data-ico]", box).innerHTML = I.svgDe(p);
    $(".auto", box).innerHTML = I.ICONOS[I.iconoDe(Object.assign({}, p, { icono: "" }))].svg + "<small>Auto</small>";
    $("[data-res]", box).textContent = promoResumen(p);
    const act = $(`[name="promo-activa-${d}"]`, box);
    box.classList.toggle("is-off", !act.checked);
  }

  function renderSettings() {
    const cfg = N.instantanea();
    let h = "";

    h += `<section class="set-card"><h2>Cortes</h2>
      <p class="set-note">Precio y minutos de cada uno. El interruptor lo muestra u oculta en el sitio.</p>
      <div class="cfg-tabla" id="cortesTabla">${Object.keys(cfg.servicios).map((id) => corteHTML(id, cfg.servicios[id])).join("")}</div>
      <div class="corte-nuevo" id="corteNuevo" hidden></div>
      <button type="button" class="btn btn-line btn-sm corte-agregar" id="corteAgregar">+ Agregar corte</button></section>`;

    h += `<section class="set-card"><h2>Extras</h2>
      <p class="set-note">Lo que se le suma a un corte. En $0 sale como “Incluido”.</p><div class="cfg-tabla">`;
    Object.keys(cfg.estilos).forEach((id) => {
      const e = cfg.estilos[id];
      h += fila(e.nombre, e.extra, e.minutos, "est-precio-" + id, "est-min-" + id, 240, 0, "Se suma");
    });
    h += fila("Barba con el corte", cfg.barbaExtra.precio, cfg.barbaExtra.minutos, "barba-precio", "barba-min", 240, 0, "Se suma");
    h += `</div></section>`;

    h += `<section class="set-card"><h2>Promociones</h2>
      <p class="set-note">Una por día. Toca el día para cambiarla; el interruptor la prende o apaga.</p><div class="pr-lista">`;
    DIAS_ORDEN.forEach((d) => {
      const p = cfg.promociones.filter((x) => x.dia === d)[0] || { dia: d, titulo: "", regalo: "", porcentaje: 0, detalle: "", activa: false, icono: "" };
      h += promoHTML(d, p);
    });
    h += `</div></section>`;

    h += `<section class="set-card"><h2>Horarios</h2><p class="set-note">Un día cerrado no aparece para reservar.</p><div class="cfg-tabla">`;
    DIAS_ORDEN.forEach((d) => {
      const hh = cfg.horario[d];
      h += `<div class="cfg-fila cfg-dia${hh ? "" : " is-off"}"><b>${cap(DIAS[d]).slice(0, 3)}</b>
        <input type="time" name="h-abre-${d}" value="${hh ? hh.abre : "10:00"}" ${hh ? "" : "disabled"} aria-label="Abre el ${DIAS[d]}">
        <span class="a">a</span>
        <input type="time" name="h-cierra-${d}" value="${hh ? hh.cierra : "20:00"}" ${hh ? "" : "disabled"} aria-label="Cierra el ${DIAS[d]}">
        <label class="toggle" title="Abierto"><input type="checkbox" data-abierto="${d}" ${hh ? "checked" : ""} aria-label="Abierto el ${DIAS[d]}"><span class="toggle-ui" aria-hidden="true"></span></label>
        <input type="checkbox" name="h-cerrado-${d}" ${hh ? "" : "checked"} hidden>
      </div>`;
    });
    h += `</div></section>`;

    $("#setBody").innerHTML = h;
    bindCortes();
    $$("[data-abierto]").forEach((ch) => ch.addEventListener("change", () => {
      const d = ch.dataset.abierto;
      $(`[name="h-cerrado-${d}"]`).checked = !ch.checked;
      $(`[name="h-abre-${d}"]`).disabled = !ch.checked;
      $(`[name="h-cierra-${d}"]`).disabled = !ch.checked;
      ch.closest(".cfg-fila").classList.toggle("is-off", !ch.checked);
    }));
    $$(".pr").forEach((box) => {
      box.addEventListener("click", (e) => {
        const ab = e.target.closest("[data-abrir]");
        if (ab) {
          const body = $(".pr-body", box), abrir = body.hidden;
          $$(".pr-body").forEach((x) => { x.hidden = true; }); $$("[data-abrir]").forEach((x) => x.setAttribute("aria-expanded", "false"));
          body.hidden = !abrir; ab.setAttribute("aria-expanded", String(abrir));
          if (abrir) { const inp = $(".pr-regalo:not([hidden]) input", box); if (inp && !inp.value) inp.focus(); }
          return;
        }
        const pc = e.target.closest("[data-pct]");
        if (pc) { $(`[name="promo-pct-${box.dataset.dia}"]`, box).value = pc.dataset.pct; refrescarPromo(box); }
      });
      box.addEventListener("input", (e) => {
        // al escribir una promo se prende sola (si no la apagó él a mano)
        const d = box.dataset.dia, act = $(`[name="promo-activa-${d}"]`, box);
        if (e.target.name && !e.target.name.startsWith("promo-activa") && !act.dataset.tocado) {
          const tiene = $(`[name="promo-titulo-${d}"]`, box).value.trim() || Number($(`[name="promo-pct-${d}"]`, box).value) > 0;
          if (tiene) act.checked = true;
        }
        refrescarPromo(box);
      });
      box.addEventListener("change", (e) => {
        // al escribir una promo nueva se prende sola
        if (e.target.name && !e.target.name.startsWith("promo-activa")) {
          const act = $(`[name="promo-activa-${box.dataset.dia}"]`, box), d = box.dataset.dia;
          const tiene = $(`[name="promo-titulo-${d}"]`, box).value.trim() || Number($(`[name="promo-pct-${d}"]`, box).value) > 0;
          if (tiene && box.classList.contains("is-off") && !act.dataset.tocado) act.checked = true;
        } else if (e.target.name) e.target.dataset.tocado = "1";
        refrescarPromo(box);
      });
    });
  }

  /** Arma la config desde el formulario. Devuelve el primer problema que encuentre. */
  function leerSettings() {
    const cfg = N.instantanea();
    const caja = $("#setBody");
    const val = (n) => { const el = $(`[name="${n}"]`, caja); return el ? el.value : ""; };
    const chk = (n) => { const el = $(`[name="${n}"]`, caja); return !!(el && el.checked); };
    const ent = (v) => { const n = Math.round(Number(v)); return isFinite(n) ? n : null; };
    let error = "";
    const falla = (msg) => { if (!error) error = msg; };

    // Cortes: lo que está en pantalla, en ese orden (los borrados ya no están; los nuevos sí).
    cfg.servicios = {};
    $$(".corte", caja).forEach((f) => {
      const id = f.dataset.corte, nombre = f.dataset.nombre;
      const precio = ent(val("serv-precio-" + id)), minutos = ent(val("serv-min-" + id));
      if (precio === null || precio < 0 || precio > 99999) falla(`Revisa el precio de ${nombre}.`);
      if (minutos === null || minutos < 5 || minutos > 480) falla(`Los minutos de ${nombre} van de 5 a 480.`);
      cfg.servicios[id] = { nombre, corto: f.dataset.corto || nombre, precio, minutos, activo: chk("serv-activo-" + id),
        estilos: f.dataset.estilos ? f.dataset.estilos.split(",") : [], barba: f.dataset.barba === "1" };
    });
    if (!Object.keys(cfg.servicios).length) falla("Deja al menos un corte.");
    else if (!Object.values(cfg.servicios).some((sv) => sv.activo)) falla("Deja al menos un corte prendido para que puedan reservar.");
    Object.keys(cfg.estilos).forEach((id) => {
      const e = cfg.estilos[id];
      const extra = ent(val("est-precio-" + id)), minutos = ent(val("est-min-" + id));
      if (extra === null || extra < 0 || extra > 99999) falla(`Revisa lo que se suma por ${e.nombre}.`);
      if (minutos === null || minutos < 0 || minutos > 240) falla(`Los minutos de ${e.nombre} van de 0 a 240.`);
      e.extra = extra; e.minutos = minutos;
    });
    const bp = ent(val("barba-precio")), bm = ent(val("barba-min"));
    if (bp === null || bp < 0 || bp > 99999) falla("Revisa lo que se suma por la barba.");
    if (bm === null || bm < 0 || bm > 240) falla("Los minutos de la barba van de 0 a 240.");
    cfg.barbaExtra = { precio: bp, minutos: bm };

    const promos = [];
    DIAS_ORDEN.forEach((d) => {
      if (!$(`[name="promo-titulo-${d}"]`, caja)) return;
      const tipoEl = $(`[name="promo-tipo-${d}"]:checked`, caja);
      const desc = !!tipoEl && tipoEl.value === "descuento";
      const pct = desc ? (ent(val("promo-pct-" + d)) || 0) : 0;
      const cosa = desc ? "" : val("promo-titulo-" + d).trim();
      const titulo = desc ? (pct ? pct + "% de descuento" : "") : cosa;
      const regalo = desc ? "" : (/regalo/i.test(cosa) ? cosa : (cosa ? cosa + " de regalo" : ""));
      const detalle = val("promo-detalle-" + d).trim();
      const icEl = $(`[name="promo-icono-${d}"]:checked`, caja);
      const icono = icEl ? icEl.value : "";
      const activa = chk("promo-activa-" + d);
      // Día en blanco y apagado: ese día simplemente no tiene promoción.
      if (!activa && !titulo && !detalle) return;
      if (pct < 0 || pct > 90) falla(`El descuento del ${DIAS[d]} va de 1 a 90.`);
      if (activa && desc && !pct) falla(`Elige cuánto descuento das el ${DIAS[d]} o apágala.`);
      if (activa && !desc && !cosa) falla(`Escribe qué regalas el ${DIAS[d]} o apágala.`);
      promos.push({ dia: d, titulo: titulo, regalo: regalo, porcentaje: pct, detalle: detalle, activa: activa, icono: icono });
    });
    cfg.promociones = promos;

    const horario = {};
    let abiertos = 0;
    DIAS_ORDEN.forEach((d) => {
      if (chk("h-cerrado-" + d)) return;
      const abre = val("h-abre-" + d), cierra = val("h-cierra-" + d);
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(abre) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(cierra)) { falla(`Revisa el horario del ${DIAS[d]}.`); return; }
      if (toMin(abre) >= toMin(cierra)) { falla(`El ${DIAS[d]} cierras antes de abrir.`); return; }
      horario[d] = { abre: abre, cierra: cierra };
      abiertos++;
    });
    if (!abiertos) falla("Deja abierto al menos un día.");
    cfg.horario = horario;

    return { cfg: cfg, error: error };
  }

  async function guardarSettings() {
    const btn = $("#setSave");
    $("#setErr").textContent = "";
    const r = leerSettings();
    if (r.error) { $("#setErr").textContent = r.error; return; }
    btn.disabled = true; btn.textContent = "Guardando…";
    try {
      const res = await api("guardarConfig", { config: r.cfg });
      if (!res.ok) throw new Error(res.error);
      N.aplicar(res.config);
      N.guardarEnCache(res.config);
      renderSettings();
      $("#setSync").textContent = DEMO
        ? "Guardado en este navegador."
        : "Guardado. El sitio lo toma en unos minutos.";
    } catch (e) {
      $("#setErr").textContent = errText(e.message);
    } finally {
      btn.disabled = false; btn.textContent = "Guardar cambios";
    }
  }

  /* ---------- eventos ---------- */
  function bind() {
    $("#loginForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const pin = $("#pin").value.trim();
      if (!/^\d{4,8}$/.test(pin)) { $("#pinErr").textContent = "El PIN son de 4 a 8 números."; return; }
      login(pin);
    });
    $("#pin").addEventListener("input", (e) => { e.target.value = e.target.value.replace(/\D/g, ""); });
    $("#logout").addEventListener("click", logout);
    $("#refresh").addEventListener("click", () => load(true));
    $("#toSettings").addEventListener("click", openSettings);
    $("#toClientes").addEventListener("click", () => vista("clientes"));
    $("#backToBoard").addEventListener("click", closeSettings);
    $("#setSave").addEventListener("click", guardarSettings);
    $("#showCancel").addEventListener("change", (e) => { state.showCancel = e.target.checked; render(); });
    $("#citas").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-act]");
      if (!btn) return;
      const id = btn.closest(".cita").dataset.id;
      const c = state.citas.find((x) => x.id === id);
      if (!c) return;
      const act = btn.dataset.act;
      if (act === "cancelar" || act === "aprobar" || act === "rechazar") openSheet(act, c);
      else if (act === "mover") openSheet("mover", c);
      else setEstado(id, act);
    });
    $("#solicitudes").addEventListener("click", (e) => {
      const b = e.target.closest("[data-ir]");
      if (!b) return;
      state.dia = b.dataset.ir; render();
      const el = document.querySelector(`.cita[data-id="${CSS.escape(b.dataset.cita)}"]`);
      if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); flash(b.dataset.cita); }
    });
    // el motivo también va en el mensaje de WhatsApp
    $("#motivo").addEventListener("input", () => {
      const s = state.sheet;
      if (!s || s.kind !== "cancelar" || !s.base) return;
      const m = $("#motivo").value.trim();
      $("#msg").value = `${s.base}${m ? ` Motivo: ${m}${/[.!?]$/.test(m) ? "" : "."}` : ""} Perdón por el cambio. Si quieres, te aparto otro horario.`;
    });
    $("#sheetYes").addEventListener("click", confirmSheet);
    $("#sheetNo").addEventListener("click", closeSheet);
    $("#sheetClose").addEventListener("click", closeSheet);
    $("#sheetDoneClose").addEventListener("click", closeSheet);
    $("#sheetWhats").addEventListener("click", () => setTimeout(closeSheet, 500));
    $("#sheet").addEventListener("click", (e) => { if (e.target.id === "sheet") closeSheet(); });
    $("#msg").addEventListener("focus", () => { $("#msg").readOnly = false; });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSheet(); });
    window.addEventListener("popstate", rutaPanel);
    window.addEventListener("hashchange", rutaPanel);
    // actualizar solo cada minuto si la pestaña está visible y no hay nada abierto
    const puedeRefrescar = () => state.token && document.visibilityState === "visible" && !state.sheet && !$("#board").hidden;
    setInterval(() => { if (puedeRefrescar()) load(true); }, 60000);
    document.addEventListener("visibilitychange", () => { if (puedeRefrescar()) load(true); });
    if (navigator.serviceWorker) navigator.serviceWorker.addEventListener("message", (e) => {
      if (e.data && e.data.tipo === "push" && (e.data.tag === "cita" || e.data.tag === "solicitud") && state.token && !state.sheet) load(true);
    });
  }

  /* ---------- lo que comparte con el panel de la tienda (js/admin-tienda.js) ---------- */
  window.ADMIN = { api, toast, errText, loading, esc, money, waLink, firstName, vista, DEMO, esBarbero: () => !!state.barbero,
    barbero: () => barberName((C.barberos[0] || {}).id), volver: closeSettings };

  /* ---------- inicio ---------- */
  bind();
  if (DEMO) $("#demoHint").hidden = false;
  store.del(PIN_VIEJO_KEY);
  const saved = store.get(SESSION_KEY);
  const hastaGuardado = +store.get(SESSION_KEY + "-hasta");
  if (saved && hastaGuardado && hastaGuardado <= Date.now()) { state.token = saved; sesionCerrada(); } // venció estando cerrado
  else if (saved) reanudar(saved);
  else $("#pin").focus();
})();
