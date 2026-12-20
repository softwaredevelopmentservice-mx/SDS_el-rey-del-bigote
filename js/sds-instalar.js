/* SDS · Guía para instalar un sitio como app (iPhone y Android). Pieza reusable para cualquier sitio de SDS.
   Versión 1 · fuente original en sds-plataforma/kit/instalar (copiar de ahí a cada sitio).

   Uso:
   1. En la página, antes de este script:
        <script>window.SDS_INSTALAR = { nombre: "Mi Negocio", icono: "assets/app-192.png", logo: "assets/logo.svg" };</script>
      Opciones (todas opcionales salvo nombre e icono):
        nombre     nombre del ícono en el celular (el "short_name" del manifest)
        icono      ícono cuadrado de la app (192 px)
        logo       logo que se dibuja en el sitio de ejemplo (si falta, se usa el ícono)
        articulo   "la app" | "el panel" … cómo se nombra en los textos (por defecto "la app")
        texto      frase de la invitación (por defecto "Ábrela con un toque y recibe tus avisos.")
        final      texto del último paso (qué hacer al abrirla por primera vez)
        color      color de acento de los dibujos (por defecto el de --sdsi-acento o dorado)
        clave      prefijo para recordar "no por ahora" (por defecto el nombre)
   2. Donde quieras la invitación: <div data-instalar hidden></div> (puede haber varias; opcional).
   3. Colores y letra: variables --sdsi-* en css/sds-instalar.css (cada sitio las cambia en su :root).
   API: window.SdsInstalar.instalar() abre el diálogo de Android o la guía; .instalada(); .esIOS; .esSafari.

   iPhone: solo Safari instala con avisos. Si se abrió en Chrome, Facebook, WhatsApp…, primero "Abrir en Safari"
   (x-safari-, iOS 17+) o copiar el enlace; al llegar con ?instalar=1 se abre sola la guía con dibujos.
   Android: si Chrome ofrece su diálogo de instalación, se usa ese. Si no (otro navegador, el de Facebook o
   WhatsApp, o Chrome ya no lo ofrece), se muestra la guía con dibujos o "Abrir en Chrome". */
(function () {
  "use strict";
  const CFG = Object.assign({ articulo: "la app", texto: "Ábrela con un toque y recibe tus avisos." }, window.SDS_INSTALAR || {});
  const NOMBRE = CFG.nombre || document.title;
  const ICONO = CFG.icono || "";
  const LOGO = CFG.logo || ICONO;
  const ART = CFG.articulo;                           // "la app" / "el panel"
  const FEM = /^la\b/i.test(ART);
  const corto = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const UA = navigator.userAgent;
  const esIOS = /iphone|ipad|ipod/i.test(UA) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const esAndroid = /android/i.test(UA);
  const DENTRO_DE_APP = /FBAN|FBAV|FB_IAB|Instagram|Line\/|TikTok|musical_ly|BytedanceWebview|Snapchat|Twitter|Pinterest|LinkedInApp|WhatsApp|GSA\/|; wv\)/;
  const esSafari = esIOS && /Safari\//.test(UA) && !/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|YaBrowser|Brave/.test(UA) && !DENTRO_DE_APP.test(UA);
  const esChrome = esAndroid && /Chrome\//.test(UA) && !/SamsungBrowser|EdgA|OPR|Firefox|UCBrowser|YaBrowser|MiuiBrowser|HuaweiBrowser/.test(UA) && !DENTRO_DE_APP.test(UA);
  const instalada = () => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.documentElement.classList.toggle("instalada", instalada());

  const cajas = [...document.querySelectorAll("div[data-instalar]")];
  const ocultar = () => cajas.forEach((c) => { c.hidden = true; });
  const CERRADA = "sdsi-cerrada-" + (CFG.clave || NOMBRE);
  const PENDIENTE = "sdsi-guia-pendiente";
  const cerrada = () => { try { return localStorage.getItem(CERRADA) === "1"; } catch (e) { return false; } };
  let evento = null; // beforeinstallprompt guardado (Chrome en Android)

  /* ---------- invitación ---------- */
  function pintar() {
    if (instalada() || cerrada() || !(esIOS || esAndroid)) { ocultar(); return; }
    cajas.forEach((caja) => {
    caja.hidden = false;
    caja.classList.add("sdsi-banner");
    caja.innerHTML = `
      ${ICONO ? `<img src="${esc(ICONO)}" alt="" width="48" height="48">` : ""}
      <div class="sdsi-banner-txt"><b>Instala ${esc(ART)}</b><span>${esc(CFG.texto)}</span></div>
      <button type="button" class="sdsi-btn sdsi-btn-sm" data-sdsi="instalar">Instalar</button>
      <button type="button" class="sdsi-x" data-sdsi="cerrar" aria-label="No por ahora">×</button>`;
    });
  }

  /* ---------- dibujos ---------- */
  const COLOR = CFG.color || "var(--sdsi-acento, #d9b24a)";
  const ico = {
    compartir: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>',
    mas: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>',
    puntos: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>',
    safari: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2.2 4.8-4.8 2.2 2.2-4.8z"/></svg>',
    chrome: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/><path d="M12 8.5h8.2M9 13.8 4.9 6.7M15 13.8l-4.1 7.1"/></svg>',
  };
  const marco = (contenido) => `<svg class="sdsi-dibujo" viewBox="0 0 180 300" aria-hidden="true">
      <rect x="4" y="4" width="172" height="292" rx="26" fill="#0b0c0f" stroke="#3a3f4a" stroke-width="2"/>
      <rect x="12" y="12" width="156" height="276" rx="19" fill="#f2f2f5"/>
      <rect x="66" y="18" width="48" height="12" rx="6" fill="#0b0c0f"/>
      ${contenido}</svg>`;
  const anillo = (cx, cy, r = 15) => `<circle class="sdsi-toque" cx="${cx}" cy="${cy}" r="${r}"/><circle class="sdsi-toque sdsi-toque-2" cx="${cx}" cy="${cy}" r="${r}"/>`;
  const sitio = (y = 38, fondo = "#101114") => `<rect x="12" y="${y}" width="156" height="150" fill="${fondo}"/>
      ${LOGO ? `<image href="${esc(LOGO)}" x="62" y="${y + 24}" width="56" height="45"/>` : ""}
      <rect x="40" y="${y + 80}" width="100" height="9" rx="3" fill="#f4f2ee"/><rect x="52" y="${y + 95}" width="76" height="6" rx="3" fill="#6e7380"/>
      <rect x="52" y="${y + 112}" width="76" height="18" rx="9" style="fill:${COLOR}"/>`;
  const dominio = esc(corto(location.host || "tusitio.com", 30));
  const inicio = (nombreCorto) => `<rect x="12" y="12" width="156" height="276" rx="19" fill="#20232b"/>
      ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => `<rect x="${26 + (i % 4) * 34}" y="${48 + Math.floor(i / 4) * 44}" width="26" height="26" rx="7" fill="${["#4a90d9", "#5ac8fa", "#ff9500", "#34c759", "#af52de", "#ff3b30", "#8e8e93", "#ffcc00", "#5856d6", "#30b0c7", "#ff2d55"][i]}" opacity=".85"/>`).join("")}
      ${ICONO ? `<image href="${esc(ICONO)}" x="128" y="136" width="26" height="26"/>` : `<rect x="128" y="136" width="26" height="26" rx="7" style="fill:${COLOR}"/>`}
      <text x="141" y="172" font-size="5.5" text-anchor="middle" fill="#fff">${esc(nombreCorto)}</text>
      ${anillo(141, 149, 18)}
      <rect x="22" y="246" width="136" height="34" rx="12" fill="#ffffff" opacity=".18"/>`;
  const fichaApp = (y) => `<rect x="22" y="${y}" width="136" height="56" rx="10" fill="#fff"/>
      ${ICONO ? `<image href="${esc(ICONO)}" x="30" y="${y + 8}" width="40" height="40"/>` : ""}
      <text x="80" y="${y + 24}" font-size="9" fill="#1c1c1e">${esc(corto(NOMBRE, 16))}</text><rect x="80" y="${y + 32}" width="62" height="5" rx="2.5" fill="#c7c7cc"/>`;
  const listo = CFG.final || (FEM ? "Te queda el ícono junto a tus apps. Ábrela desde ahí y activa los avisos." : "Te queda el ícono junto a tus apps. Ábrelo desde ahí y activa los avisos.");
  const tituloListo = `¡Listo! ${FEM ? "Ábrela" : "Ábrelo"} desde tu inicio`;

  /* iPhone · Safari */
  const barraSafari = (marca) => `<rect x="12" y="236" width="156" height="52" fill="#f8f8fa"/>
      <rect x="24" y="244" width="132" height="18" rx="9" fill="#e4e4ea"/><text x="90" y="257" font-size="8" text-anchor="middle" fill="#555">${dominio}</text>
      <g fill="none" stroke="#1a73e8" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M34 276l-4-4 4-4"/><path d="M58 268l4 4-4 4" stroke="#b9bdc7"/>
        <g transform="translate(83 265)"><path d="M7 0v9M4 3l3-3 3 3"/><path d="M2 6v6a1.5 1.5 0 0 0 1.5 1.5h7A1.5 1.5 0 0 0 12 12V6"/></g>
        <path d="M114 268v9h8v-9M112 268h12"/><rect x="140" y="267" width="10" height="10" rx="2"/></g>
      ${marca ? anillo(90, 272) : ""}`;
  const PASOS_IOS = [
    { t: "Toca el botón Compartir", d: `Es el cuadro con flecha ${ico.compartir} en la barra de abajo de Safari. Si no lo ves, toca <b>···</b> y luego <b>Compartir</b>.`,
      img: () => marco(sitio() + `<rect x="12" y="188" width="156" height="48" fill="#15171c"/>` + barraSafari(true)) },
    { t: "Elige “Agregar a pantalla de inicio”", d: `Desliza la lista hacia abajo hasta ver ${ico.mas} <b>Agregar a pantalla de inicio</b> y tócalo.`,
      img: () => marco(sitio(38, "#5d5f66") + `<rect x="12" y="120" width="156" height="168" rx="14" fill="#f2f2f5"/>
        <rect x="76" y="126" width="28" height="4" rx="2" fill="#c7c7cc"/>
        ${["Copiar", "Agregar a favoritos", "Agregar a pantalla de inicio", "Marcar en la página"].map((x, i) => `
          <rect x="22" y="${140 + i * 34}" width="136" height="28" rx="8" fill="${i === 2 ? "#fff" : "#fafafc"}"/>
          <text x="32" y="${158 + i * 34}" font-size="8.5" fill="#1c1c1e" font-weight="${i === 2 ? 700 : 400}">${x}</text>
          <rect x="138" y="${148 + i * 34}" width="10" height="10" rx="2.5" fill="none" stroke="#1c1c1e" stroke-width="1.2"/>`).join("")}
        <rect x="20" y="206" width="140" height="32" rx="9" fill="none" style="stroke:${COLOR}" stroke-width="2.5"/>
        ${anillo(143, 222, 10)}`) },
    { t: "Toca “Agregar”", d: "Arriba a la derecha. Si aparece <b>Abrir como app web</b>, déjalo encendido.",
      img: () => marco(`<rect x="12" y="38" width="156" height="250" fill="#f2f2f5"/>
        <text x="22" y="58" font-size="7.5" fill="#1a73e8">Cancelar</text><text x="90" y="58" font-size="7.5" font-weight="700" text-anchor="middle" fill="#1c1c1e">Agregar a inicio</text>
        <text x="158" y="58" font-size="7.5" font-weight="700" text-anchor="end" fill="#1a73e8">Agregar</text>
        ${fichaApp(72)}
        <rect x="22" y="138" width="136" height="28" rx="10" fill="#fff"/><text x="32" y="156" font-size="8.5" fill="#1c1c1e">Abrir como app web</text>
        <rect x="128" y="145" width="22" height="13" rx="6.5" fill="#34c759"/><circle cx="143.5" cy="151.5" r="5" fill="#fff"/>
        ${anillo(144, 55, 14)}`) },
    { t: tituloListo, d: listo, img: () => marco(inicio(corto(NOMBRE, 13))) },
  ];

  /* Android · Chrome */
  const barraChrome = (marca) => `<rect x="12" y="34" width="156" height="30" fill="#f8f8fa"/>
      <rect x="20" y="40" width="122" height="18" rx="9" fill="#e4e4ea"/><text x="81" y="52.5" font-size="7.5" text-anchor="middle" fill="#555">${dominio}</text>
      <g fill="#3c4043"><circle cx="156" cy="43" r="1.7"/><circle cx="156" cy="49" r="1.7"/><circle cx="156" cy="55" r="1.7"/></g>
      ${marca ? anillo(156, 49, 12) : ""}`;
  const PASOS_ANDROID = [
    { t: "Toca los tres puntos", d: `Están arriba a la derecha de Chrome ${ico.puntos}.`,
      img: () => marco(barraChrome(true) + sitio(64) + `<rect x="12" y="214" width="156" height="74" fill="#15171c"/>`) },
    { t: "Elige “Instalar app”", d: `En algunos celulares dice <b>Agregar a la pantalla principal</b>. Es lo mismo.`,
      img: () => marco(barraChrome(false) + sitio(64, "#5d5f66") + `<rect x="62" y="36" width="104" height="176" rx="10" fill="#fff" stroke="#e0e0e6"/>
        ${["Nueva pestaña", "Historial", "Descargas", "Compartir…", "Instalar app", "Configuración"].map((x, i) => `
          <text x="72" y="${58 + i * 26}" font-size="8" fill="#1c1c1e" font-weight="${i === 4 ? 700 : 400}">${x}</text>`).join("")}
        <rect x="65" y="${43 + 4 * 26}" width="98" height="22" rx="6" fill="none" style="stroke:${COLOR}" stroke-width="2.5"/>
        ${anillo(150, 54 + 4 * 26, 10)}`) },
    { t: "Toca “Instalar”", d: "Confirma en el cuadro que aparece. Puede tardar unos segundos.",
      img: () => marco(sitio(38, "#5d5f66") + `<rect x="12" y="188" width="156" height="100" fill="#5d5f66"/>
        <rect x="24" y="100" width="132" height="104" rx="14" fill="#fff"/>
        <text x="36" y="120" font-size="9" font-weight="700" fill="#1c1c1e">¿Instalar app?</text>
        ${ICONO ? `<image href="${esc(ICONO)}" x="36" y="130" width="28" height="28"/>` : ""}
        <text x="72" y="142" font-size="8" fill="#1c1c1e">${esc(corto(NOMBRE, 14))}</text><text x="72" y="153" font-size="6.5" fill="#666">${dominio}</text>
        <text x="96" y="190" font-size="8" fill="#1a73e8" text-anchor="end">Cancelar</text>
        <text x="142" y="190" font-size="8" font-weight="700" fill="#1a73e8" text-anchor="end">Instalar</text>
        ${anillo(129, 187, 12)}`) },
    { t: tituloListo, d: listo, img: () => marco(inicio(corto(NOMBRE, 13))) },
  ];

  /* ---------- hojas ---------- */
  let timer = null;
  function hoja(id, html) {
    let d = document.getElementById(id);
    if (!d) {
      d = document.createElement("div");
      d.id = id;
      d.className = "sdsi-hoja";
      document.body.appendChild(d);
      d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-sdsi='ok']")) cerrar(d); });
      d.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrar(d); });
    }
    d.innerHTML = `<div class="sdsi-card" role="dialog" aria-modal="true" aria-labelledby="${id}T" tabindex="-1">${html}</div>`;
    d.hidden = false;
    document.documentElement.classList.add("sdsi-abierta");
    d.querySelector(".sdsi-card").focus();
    return d;
  }
  function cerrar(d) {
    d.hidden = true; clearInterval(timer); document.documentElement.classList.remove("sdsi-abierta");
    try { sessionStorage.removeItem(PENDIENTE); } catch (e) { /* nada */ }
  }

  function urlConGuia() { const u = new URL(location.href); u.searchParams.set("instalar", "1"); return u; }

  /** Hay que cambiar de navegador primero (iPhone → Safari; Android → Chrome). */
  function guiaOtroNavegador(destino) {
    const url = urlConGuia();
    const enSafari = destino === "safari";
    const d = hoja("sdsiNav", `
      <h2 id="sdsiNavT">Ábrelo en ${enSafari ? "Safari" : "Chrome"}</h2>
      <p>${enSafari
        ? `En iPhone ${esc(ART)} se instala desde <b>Safari</b>, y solo así te llegan los avisos.`
        : `Para instalar ${esc(ART)} ábrelo en <b>Chrome</b>.`} Ahí te mostramos los pasos.</p>
      <button type="button" class="sdsi-btn" data-sdsi="abrir">${enSafari ? ico.safari : ico.chrome} Abrir en ${enSafari ? "Safari" : "Chrome"}</button>
      <button type="button" class="sdsi-btn sdsi-btn-linea" data-sdsi="copiar">Copiar enlace</button>
      <p class="sdsi-nota" data-msg>¿No se abrió? Copia el enlace, abre <b>${enSafari ? "Safari" : "Chrome"}</b> y pégalo en la barra de arriba.</p>
      <button type="button" class="sdsi-cerrar" data-sdsi="ok">Ahora no</button>`);
    d.onclick = async (e) => {
      const b = e.target.closest("[data-sdsi]");
      if (!b) return;
      if (b.dataset.sdsi === "abrir") {
        location.href = enSafari
          ? "x-safari-" + url.href // iOS 17 o más nuevo
          : `intent://${url.host}${url.pathname}${url.search}${url.hash}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url.href)};end`;
      }
      if (b.dataset.sdsi === "copiar") {
        try { await navigator.clipboard.writeText(url.href); d.querySelector("[data-msg]").innerHTML = `<b>Enlace copiado.</b> Abre ${enSafari ? "Safari" : "Chrome"}, toca la barra de dirección y pégalo.`; }
        catch (err) { d.querySelector("[data-msg]").textContent = url.href; }
      }
    };
  }

  /** Pasos con dibujos que avanzan solos. */
  function guiaPasos(PASOS) {
    const d = hoja("sdsiPasos", `
      <h2 id="sdsiPasosT">Instala ${esc(ART)} en ${PASOS.length} pasos</h2>
      <div class="sdsi-pasos" aria-live="polite">
        ${PASOS.map((p, i) => `<figure class="sdsi-paso" data-paso="${i}" ${i ? "hidden" : ""}>
          ${p.img()}
          <figcaption><span class="sdsi-paso-n">Paso ${i + 1} de ${PASOS.length}</span><b>${p.t}</b><span>${p.d}</span></figcaption>
        </figure>`).join("")}
      </div>
      <div class="sdsi-nav">
        <button type="button" class="sdsi-btn sdsi-btn-linea sdsi-flecha" data-ir="-1" aria-label="Paso anterior">‹</button>
        <div class="sdsi-puntos">${PASOS.map((_, i) => `<button type="button" data-punto="${i}" aria-label="Paso ${i + 1}"></button>`).join("")}</div>
        <button type="button" class="sdsi-btn sdsi-btn-linea sdsi-flecha" data-ir="1" aria-label="Paso siguiente">›</button>
      </div>
      <button type="button" class="sdsi-btn" data-sdsi="ok">Entendido</button>`);
    let i = 0;
    const ir = (n, manual) => {
      i = (n + PASOS.length) % PASOS.length;
      d.querySelectorAll(".sdsi-paso").forEach((f) => { f.hidden = Number(f.dataset.paso) !== i; });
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

  function guia() {
    if (esIOS) return esSafari ? guiaPasos(PASOS_IOS) : guiaOtroNavegador("safari");
    if (esAndroid && !esChrome && DENTRO_DE_APP.test(UA)) return guiaOtroNavegador("chrome");
    return guiaPasos(PASOS_ANDROID); // Chrome sin diálogo, Samsung Internet, etc.: el menú se parece
  }

  async function instalar() {
    if (evento && !esIOS) { // Chrome en Android: su propio diálogo
      evento.prompt();
      const r = await evento.userChoice.catch(() => null);
      evento = null;
      if (r && r.outcome === "accepted") ocultar();
      return;
    }
    guia();
  }

  /* Llegó desde "Abrir en Safari/Chrome": se abre sola la guía y se limpia el enlace.
     Se recuerda en la sesión hasta que la cierre: si la página se recarga sola (p. ej. al llegar
     una versión nueva del sitio), la guía vuelve a abrirse en vez de perderse. */
  if (/[?&]instalar=1/.test(location.search)) {
    const limpio = new URL(location.href);
    limpio.searchParams.delete("instalar");
    history.replaceState(history.state, "", limpio.pathname + limpio.search + limpio.hash);
    try { sessionStorage.setItem(PENDIENTE, "1"); } catch (e) { /* nada */ }
  }
  let pendiente = false;
  try { pendiente = sessionStorage.getItem(PENDIENTE) === "1"; } catch (e) { /* nada */ }
  if (pendiente && !instalada() && (esSafari || esChrome)) {
    const abrir = () => setTimeout(() => { if ((esIOS || !evento) && !document.querySelector(".sdsi-hoja:not([hidden])")) guia(); }, 900);
    if (document.readyState === "complete") abrir(); else window.addEventListener("load", abrir);
  }

  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); evento = e; pintar(); });
  window.addEventListener("appinstalled", () => { evento = null; ocultar(); document.documentElement.classList.add("instalada"); });
  cajas.forEach((caja) => caja.addEventListener("click", (e) => {
    const b = e.target.closest("[data-sdsi]");
    if (!b) return;
    if (b.dataset.sdsi === "instalar") instalar();
    if (b.dataset.sdsi === "cerrar") { try { localStorage.setItem(CERRADA, "1"); } catch (err) { /* nada */ } ocultar(); }
  }));
  pintar();

  window.SdsInstalar = { instalar, instalada, esIOS, esAndroid, esSafari, esChrome, guia };
})();
