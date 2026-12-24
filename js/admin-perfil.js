/* Panel → Tu negocio → "Datos del negocio" y "Barberos".
   WhatsApp, correo, dirección, redes, "quiénes somos" y el equipo (nombre, puesto, foto, días y bio).
   Todo viaja junto a la API (op "guardarPerfil") y el sitio lo toma de la config. */
(function () {
  "use strict";
  const A = window.ADMIN, N = window.NEGOCIO, C = window.BARBERIA;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const sec = $("#settings"), ancla = $("#setBody");
  if (!A || !N || !sec || !ancla) return;
  const esc = A.esc;
  const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  const ORDEN = [1, 2, 3, 4, 5, 6, 0];
  const FOTO_MAX = 720;
  const RED = { instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok" };
  let edit = null, guardando = false, lastFocus = null, accesos = [];
  const esDueno = (b) => /due[ñn]o/i.test(b.rol || "");

  const iniciales = (n) => String(n || "").trim().split(/\s+/).slice(0, 2).map((p) => p[0] || "").join("").toUpperCase();
  const avatar = (b, cls = "pf-av") => `<span class="${cls}">${b.foto ? `<img src="${esc(b.foto)}" alt="">` : `<b>${esc(iniciales(b.nombre) || "+")}</b>`}</span>`;
  const telBonito = (w) => { const d = String(w || "").replace(/^52/, ""); return d.length === 10 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : d; };
  const diasTexto = (dias) => dias.length === 7 ? "Todos los días" : ORDEN.filter((d) => dias.includes(d)).map((d) => DIAS[d]).join(" · ");

  /* ---------- tarjetas ---------- */
  const caja = document.createElement("div");
  caja.id = "perfilCards";
  caja.innerHTML = `
    <section class="set-card" id="datosNegocio">
      <div class="pf-h"><h2>Datos del negocio</h2><button type="button" class="btn btn-line btn-sm" data-pf="datos">Editar</button></div>
      <dl class="pf-datos" id="pfResumen"></dl>
    </section>
    <section class="set-card" id="barberosPanel">
      <div class="pf-h"><h2>Barberos</h2><button type="button" class="btn btn-line btn-sm" data-pf="nuevo">+ Agregar</button></div>
      <ul class="pf-equipo" id="pfEquipo"></ul>
    </section>`;
  sec.insertBefore(caja, ancla);

  const hoja = document.createElement("div");
  hoja.className = "sheet"; hoja.id = "perfilSheet"; hoja.hidden = true;
  hoja.innerHTML = `<div class="sheet-card pf-edit" role="dialog" aria-modal="true" aria-labelledby="pfTitle" tabindex="-1">
      <button type="button" class="icon-btn sheet-x" data-pf-cerrar aria-label="Cerrar"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      <h2 id="pfTitle"></h2>
      <div id="pfForm"></div>
      <p class="err" id="pfErr" role="alert"></p>
      <div class="sheet-foot">
        <button type="button" class="btn btn-line pe-delete" id="pfBorrar" hidden>Quitar barbero</button>
        <button type="button" class="btn btn-line" data-pf-cerrar>Cancelar</button>
        <button type="button" class="btn btn-red" id="pfGuardar">Guardar</button>
      </div>
    </div>`;
  document.body.appendChild(hoja);

  function pintar() {
    const p = N.perfilActual();
    const redes = Object.keys(RED).filter((k) => p.redes[k]).map((k) => `${RED[k]} @${esc(p.redes[k])}`);
    $("#pfResumen").innerHTML = `
      <div><dt>WhatsApp</dt><dd>${esc(telBonito(p.whatsapp)) || "—"}</dd></div>
      <div><dt>Correo</dt><dd>${esc(p.correo) || "<em>Sin correo</em>"}</dd></div>
      <div><dt>Dirección</dt><dd>${esc(p.direccion) || "—"}</dd></div>
      <div><dt>Redes</dt><dd>${redes.join(" · ") || "<em>Sin redes</em>"}</dd></div>
      <div class="pf-w"><dt>Quiénes somos</dt><dd>${esc(p.quienes) || "<em>Sin texto</em>"}</dd></div>`;
    $("#pfEquipo").innerHTML = p.barberos.map((b, i) => `
      <li><button type="button" class="pf-barbero" data-pf-b="${i}">${avatar(b)}
        <span class="pf-bt"><b>${esc(b.nombre)}${accesos.includes(b.id) ? ` <i class="pf-acceso">Entra al panel</i>` : ""}</b><small>${esc(b.rol || "Barbero")} · ${diasTexto(b.dias)}</small></span>
        <span class="pf-lapiz" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m14 6 4 4"/></svg></span>
      </button></li>`).join("");
  }

  /* ---------- hoja de edición ---------- */
  function abrir(tipo, i) {
    const p = N.perfilActual();
    edit = { tipo, i, perfil: p, barbero: tipo === "nuevo" ? { id: "", nombre: "", rol: "Barbero", foto: "", bio: "", dias: [1, 2, 3, 4, 5, 6], instagram: "", frase: "", experiencia: "", especialidad: "", favoritos: [] } : (tipo === "barbero" ? JSON.parse(JSON.stringify(p.barberos[i])) : null), subiendo: false };
    lastFocus = document.activeElement;
    $("#pfErr").textContent = "";
    $("#pfBorrar").hidden = !(tipo === "barbero" && p.barberos.length > 1);
    $("#pfBorrar").dataset.confirmar = "";
    $("#pfBorrar").textContent = "Quitar barbero";
    if (tipo === "datos") {
      $("#pfTitle").textContent = "Datos del negocio";
      $("#pfForm").innerHTML = `<div class="pe-grid">
        <label class="set-f wide"><span>WhatsApp de la barbería</span><input type="tel" id="pfWa" inputmode="numeric" maxlength="16" placeholder="10 dígitos" value="${esc(telBonito(p.whatsapp))}"></label>
        <label class="set-f wide"><span>Correo <em>(opcional)</em></span><input type="email" id="pfCorreo" maxlength="120" placeholder="tucorreo@gmail.com" value="${esc(p.correo)}"></label>
        <label class="set-f wide"><span>Dirección <em>(también mueve el mapa)</em></span><input type="text" id="pfDir" maxlength="160" placeholder="Calle, número y colonia" value="${esc(p.direccion)}"></label>
        ${Object.keys(RED).map((k) => `<label class="set-f"><span>${RED[k]}</span><input type="text" id="pfRed-${k}" maxlength="120" placeholder="@usuario" value="${p.redes[k] ? "@" + esc(p.redes[k]) : ""}"></label>`).join("")}
        <label class="set-f wide"><span>Quiénes somos <em>(sale arriba de los barberos)</em></span><textarea id="pfQuienes" rows="3" maxlength="600" placeholder="Una o dos líneas sobre la barbería">${esc(p.quienes)}</textarea></label>
      </div>`;
    } else {
      const b = edit.barbero;
      $("#pfTitle").textContent = tipo === "nuevo" ? "Nuevo barbero" : "Editar barbero";
      $("#pfForm").innerHTML = `
        <div class="foto-box">
          <div class="pf-foto" id="pfFotoPrev"></div>
          <div class="foto-actions">
            <button type="button" class="btn btn-line btn-sm" id="pfFotoBtn">Subir foto</button>
            <button type="button" class="btn btn-line btn-sm" id="pfFotoQuitar">Quitar</button>
            <small>De frente, con fondo liso. Vertical se ve mejor.</small>
          </div>
          <input type="file" id="pfFoto" accept="image/*" hidden>
        </div>
        <div class="pe-grid">
          <label class="set-f wide"><span>Nombre</span><input type="text" id="pfNombre" maxlength="40" placeholder="Ej. Beto" value="${esc(b.nombre)}"></label>
          <label class="set-f wide"><span>Puesto</span><input type="text" id="pfRol" maxlength="40" placeholder="Ej. Barbero" value="${esc(b.rol)}"></label>
          <div class="set-f wide"><span>Días que trabaja</span>
            <div class="pf-dias" role="group" aria-label="Días que trabaja">${ORDEN.map((d) => `<button type="button" class="pf-dia" data-dia="${d}" aria-pressed="${b.dias.includes(d)}">${DIAS[d]}</button>`).join("")}</div>
          </div>
          <label class="set-f wide"><span>Instagram <em>(opcional)</em></span><input type="text" id="pfIg" maxlength="120" placeholder="@usuario" value="${b.instagram ? "@" + esc(b.instagram) : ""}"></label>
          <label class="set-f wide"><span>Sobre él <em>(opcional)</em></span><textarea id="pfBio" rows="3" maxlength="400" placeholder="Cómo empezó, qué lo hace distinto">${esc(b.bio)}</textarea></label>
          <label class="set-f wide"><span>Frase <em>(opcional)</em></span><input type="text" id="pfFrase" maxlength="80" placeholder="Ej. Aquí sales como rey" value="${esc(b.frase)}"></label>
          <label class="set-f"><span>Experiencia <em>(opcional)</em></span><input type="text" id="pfExp" maxlength="40" placeholder="Ej. 8 años" value="${esc(b.experiencia)}"></label>
          <label class="set-f"><span>Especialidad <em>(opcional)</em></span><input type="text" id="pfEsp" maxlength="60" placeholder="Ej. Degradados" value="${esc(b.especialidad)}"></label>
          <label class="set-f wide"><span>Lo que más hace <em>(separa con comas, hasta 6)</em></span><input type="text" id="pfFav" maxlength="200" placeholder="Degradado bajo, Barba con navaja" value="${esc((b.favoritos || []).join(", "))}"></label>
        </div>
        ${tipo === "barbero" && !esDueno(b) ? `
        <div class="pf-panel">
          <h3>Acceso al panel</h3>
          <p class="set-note">${accesos.includes(b.id) ? `${esc(b.nombre)} ya entra al panel con su PIN y solo ve sus citas.` : `Dale un PIN a ${esc(b.nombre)} para que entre al panel desde su celular. Solo verá sus citas, sin tienda, clientes ni precios.`}</p>
          <div class="pf-pin">
            <input type="tel" id="pfPin" inputmode="numeric" maxlength="8" placeholder="PIN de 4 a 8 dígitos" autocomplete="off">
            <button type="button" class="btn btn-line btn-sm" id="pfPinDar">${accesos.includes(b.id) ? "Cambiar PIN" : "Dar acceso"}</button>
            ${accesos.includes(b.id) ? `<button type="button" class="btn btn-line btn-sm pe-delete" id="pfPinQuitar">Quitar acceso</button>` : ""}
          </div>
          <p class="sync" id="pfPinMsg" aria-live="polite"></p>
        </div>` : ""}`;
      pintarFoto();
      $("#pfFotoBtn").addEventListener("click", () => $("#pfFoto").click());
      $("#pfFoto").addEventListener("change", (e) => subirFoto(e.target.files[0]));
      $("#pfFotoQuitar").addEventListener("click", () => { edit.barbero.foto = ""; pintarFoto(); });
      if ($("#pfPinDar")) $("#pfPinDar").addEventListener("click", () => darAcceso($("#pfPin").value.replace(/\D/g, "")));
      if ($("#pfPinQuitar")) $("#pfPinQuitar").addEventListener("click", () => darAcceso(""));
      $$(".pf-dia", hoja).forEach((x) => x.addEventListener("click", () => x.setAttribute("aria-pressed", String(x.getAttribute("aria-pressed") !== "true"))));
    }
    hoja.hidden = false;
    document.body.style.overflow = "hidden";
    $(".sheet-card", hoja).focus({ preventScroll: true });
  }

  function cerrar() {
    if (hoja.hidden) return;
    hoja.hidden = true;
    document.body.style.overflow = "";
    edit = null;
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }

  function pintarFoto() {
    const b = edit.barbero;
    $("#pfFotoPrev").innerHTML = edit.subiendo ? `<span class="pf-sub">Subiendo…</span>` : (b.foto ? `<img src="${esc(b.foto)}" alt="">` : `<b>${esc(iniciales($("#pfNombre") ? $("#pfNombre").value : b.nombre) || "+")}</b>`);
    $("#pfFotoQuitar").hidden = !b.foto || edit.subiendo;
  }

  /** Recorta al centro en 4:5 y la deja de 720 px de ancho como máximo. */
  function achicar(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const w0 = img.naturalWidth, h0 = img.naturalHeight, r = 4 / 5;
        let sw = w0, sh = h0;
        if (w0 / h0 > r) sw = h0 * r; else sh = w0 / r;
        const k = Math.min(1, FOTO_MAX / sw);
        const c = document.createElement("canvas");
        c.width = Math.round(sw * k); c.height = Math.round(sh * k);
        c.getContext("2d").drawImage(img, (w0 - sw) / 2, (h0 - sh) / 2, sw, sh, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("imagen")); };
      img.src = url;
    });
  }

  async function subirFoto(file) {
    if (!file || !edit) return;
    if (!/^image\//.test(file.type)) { $("#pfErr").textContent = "Elige una imagen (JPG o PNG)."; return; }
    edit.subiendo = true; pintarFoto(); $("#pfGuardar").disabled = true;
    try {
      const datos = (await achicar(file)).split(",")[1];
      const r = await A.api("subirFoto", { nombre: $("#pfNombre").value.trim() || "barbero", tipo: "image/jpeg", datos });
      if (!r.ok) throw new Error(r.error);
      if (edit) edit.barbero.foto = r.foto;
      $("#pfErr").textContent = "";
    } catch (e) {
      $("#pfErr").textContent = e.message === "imagen" ? "No pudimos leer esa imagen. Prueba con otra." : A.errText(e.message);
    } finally {
      if (edit) { edit.subiendo = false; pintarFoto(); }
      $("#pfGuardar").disabled = false;
      const inp = $("#pfFoto"); if (inp) inp.value = "";
    }
  }

  /* ---------- guardar ---------- */
  const usuario = (v) => String(v || "").trim().replace(/^@/, "").replace(/^(?:https?:\/\/)?(?:www\.|m\.)?(?:instagram\.com|facebook\.com|fb\.com|tiktok\.com)\/@?([^/?#]+).*$/i, "$1");

  function leer() {
    const p = edit.perfil;
    if (edit.tipo === "datos") {
      const wa = $("#pfWa").value.replace(/\D/g, "");
      if (!(wa.length === 10 || (wa.length === 12 && wa.startsWith("52")))) return "Escribe el WhatsApp a 10 dígitos.";
      const correo = $("#pfCorreo").value.trim();
      if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) return "Revisa el correo.";
      const dir = $("#pfDir").value.trim();
      if (dir.length < 5) return "Escribe la dirección.";
      p.whatsapp = wa.length === 10 ? "52" + wa : wa;
      p.correo = correo; p.direccion = dir; // el mapa busca la dirección con la ciudad (si no la trae)
      const ciudad = C.ciudad || "";
      p.mapa = ciudad && !dir.toLowerCase().includes(ciudad.split(",")[0].toLowerCase()) ? `${dir}, ${ciudad}` : dir;
      p.redes = {};
      Object.keys(RED).forEach((k) => { const u = usuario($("#pfRed-" + k).value); if (u) p.redes[k] = u; });
      p.quienes = $("#pfQuienes").value.trim();
      return "";
    }
    const b = edit.barbero;
    b.nombre = $("#pfNombre").value.trim();
    if (b.nombre.length < 2) return "Escribe el nombre del barbero.";
    b.rol = $("#pfRol").value.trim();
    b.dias = $$(".pf-dia[aria-pressed='true']", hoja).map((x) => Number(x.dataset.dia));
    if (!b.dias.length) return "Marca al menos un día que trabaje.";
    b.instagram = usuario($("#pfIg").value);
    b.bio = $("#pfBio").value.trim();
    b.frase = $("#pfFrase").value.trim();
    b.experiencia = $("#pfExp").value.trim();
    b.especialidad = $("#pfEsp").value.trim();
    b.favoritos = $("#pfFav").value.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 6);
    if (edit.tipo === "nuevo") p.barberos.push(b); else p.barberos[edit.i] = b;
    return "";
  }

  async function enviar(perfil) {
    const r = await A.api("guardarPerfil", { perfil });
    if (!r.ok) throw new Error(r.error);
    N.aplicar({ perfil: r.perfil });
    try { // la caché del sitio en este navegador también
      const k = "rdb-config", c = JSON.parse(localStorage.getItem(k) || "null");
      if (c && c.cfg) { c.cfg.perfil = r.perfil; localStorage.setItem(k, JSON.stringify(c)); }
    } catch (e) { /* sin almacenamiento */ }
    pintar();
  }

  async function guardar() {
    if (guardando || !edit || edit.subiendo) return;
    const err = leer();
    if (err) { $("#pfErr").textContent = err; return; }
    const btn = $("#pfGuardar");
    guardando = true; btn.disabled = true; btn.textContent = "Guardando…";
    try {
      await enviar(edit.perfil);
      const nuevo = edit.tipo === "nuevo";
      cerrar();
      A.toast(nuevo ? "Barbero agregado. Ya sale en el sitio." : "Guardado. Se ve en el sitio en unos minutos.");
    } catch (e) {
      if (edit && edit.tipo === "nuevo") edit.perfil.barberos.pop();
      $("#pfErr").textContent = e.message === "datos" ? "Revisa los datos e inténtalo otra vez." : A.errText(e.message);
    } finally { guardando = false; btn.disabled = false; btn.textContent = "Guardar"; }
  }

  async function borrar() {
    const btn = $("#pfBorrar");
    if (!edit || edit.tipo !== "barbero") return;
    if (!btn.dataset.confirmar) { btn.dataset.confirmar = "1"; btn.textContent = `Sí, quitar a ${edit.barbero.nombre}`; return; }
    btn.disabled = true;
    try {
      edit.perfil.barberos.splice(edit.i, 1);
      await enviar(edit.perfil);
      cerrar();
      A.toast("Barbero quitado. Sus citas ya apartadas se quedan en tu agenda.");
    } catch (e) {
      $("#pfErr").textContent = A.errText(e.message);
    } finally { btn.disabled = false; }
  }

  /* ---------- acceso de cada barbero al panel ---------- */
  async function cargarAccesos() {
    if (A.DEMO || A.esBarbero()) return;
    const r = await A.api("accesos").catch(() => null);
    if (r && r.ok) { accesos = r.accesos || []; pintar(); }
  }
  async function darAcceso(pin) {
    if (!edit || edit.tipo !== "barbero") return;
    const msg = $("#pfPinMsg"), b = edit.barbero;
    if (pin && !/^\d{4,8}$/.test(pin)) { msg.textContent = "El PIN va de 4 a 8 números."; return; }
    msg.textContent = pin ? "Guardando…" : "Quitando…";
    const r = await A.api("accesoBarbero", { barbero: b.id, pin }).catch(() => ({ ok: false }));
    if (!r.ok) { msg.textContent = r.error === "no-existe" ? "Primero guarda al barbero." : A.errText(r.error); return; }
    accesos = r.accesos || [];
    pintar();
    const i = edit.i;
    cerrar();
    A.toast(pin ? `Listo. ${b.nombre} entra al panel con ese PIN.` : `${b.nombre} ya no puede entrar al panel.`);
    if (pin) abrir("barbero", i);
  }

  caja.addEventListener("click", (e) => {
    const t = e.target.closest("[data-pf], [data-pf-b]");
    if (!t) return;
    if (t.dataset.pf === "datos") abrir("datos");
    else if (t.dataset.pf === "nuevo") abrir("nuevo");
    else abrir("barbero", Number(t.dataset.pfB));
  });
  hoja.addEventListener("click", (e) => { if (e.target === hoja || e.target.closest("[data-pf-cerrar]")) cerrar(); });
  $("#pfGuardar").addEventListener("click", guardar);
  $("#pfBorrar").addEventListener("click", borrar);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrar(); });

  new MutationObserver(() => { if (!sec.hidden) { pintar(); cargarAccesos(); } }).observe(sec, { attributes: true, attributeFilter: ["hidden"] });
  pintar();
})();
