/* Panel → Tu negocio → "Tu app": cuántos clientes la tienen instalada, cuántos la abren
   y una gráfica por día (instalada vs. navegador, y el día que cada quien la instaló). */
(function () {
  "use strict";
  const A = window.ADMIN;
  const $ = (s, r) => (r || document).querySelector(s);
  const caja = $("#usoBody");
  if (!A || !caja) return;
  const esc = A.esc;
  let dias = 30, ultimo = null, cargando = false;

  const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  const corta = (iso) => { const [, m, d] = iso.split("-").map(Number); return `${d} ${MESES[m - 1]}`; };

  function demo(n) {
    const out = [], hoy = new Date();
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(hoy); d.setDate(d.getDate() - i);
      const k = d.toLocaleDateString("en-CA"), base = Math.round(4 + (n - i) * 0.25);
      out.push({ fecha: k, app: Math.max(0, base + ((i * 7) % 5) - 2), web: 3 + ((i * 3) % 6), nuevas: i % 4 === 0 ? 1 + (i % 3) : 0 });
    }
    return { ok: true, totales: { instalada: 23, abrieronSemana: 14, webSemana: 31, conAvisos: 19, cuentas: 27 }, plataformas: { ios: 9, android: 13, otro: 1 }, serie: out };
  }

  /** Barras apiladas (instalada abajo en dorado, navegador arriba en gris) + puntos de instalaciones nuevas. */
  function grafica(serie) {
    const W = 360, H = 170, pi = 24, pd = 4, ps = 10, pa = 22; // medido para celular: así las letras no salen diminutas
    const max = Math.max(4, ...serie.map((d) => d.app + d.web));
    const paso = Math.pow(10, Math.floor(Math.log10(max))) * (max / Math.pow(10, Math.floor(Math.log10(max))) > 5 ? 2 : 1);
    const tope = Math.ceil(max / paso) * paso;
    const ancho = (W - pi - pd) / serie.length, barra = Math.max(2, ancho * 0.68);
    const y = (v) => ps + (H - ps - pa) * (1 - v / tope);
    let g = "";
    for (let v = 0; v <= tope; v += paso) {
      g += `<line x1="${pi}" x2="${W - pd}" y1="${y(v)}" y2="${y(v)}" class="uso-reja"/><text x="${pi - 6}" y="${y(v) + 4}" class="uso-eje" text-anchor="end">${v}</text>`;
    }
    const cadaCuanto = Math.ceil(serie.length / 4);
    serie.forEach((d, i) => {
      const x = pi + i * ancho + (ancho - barra) / 2, ya = y(d.app), yw = y(d.app + d.web);
      g += `<g class="uso-dia" tabindex="0" data-i="${i}">
        <rect x="${pi + i * ancho}" y="${ps}" width="${ancho}" height="${H - ps - pa}" class="uso-hit"/>
        ${d.web ? `<rect x="${x}" y="${yw}" width="${barra}" height="${Math.max(0, ya - yw - 1)}" rx="2" class="uso-web"/>` : ""}
        ${d.app ? `<rect x="${x}" y="${ya}" width="${barra}" height="${y(0) - ya}" rx="2" class="uso-app"/>` : ""}
        ${d.nuevas ? `<circle cx="${x + barra / 2}" cy="${yw - 8}" r="4" class="uso-nueva"/>` : ""}
      </g>`;
      if ((i % cadaCuanto === 0 && serie.length - 1 - i >= cadaCuanto / 2) || i === serie.length - 1) {
        const ult = i === serie.length - 1, pri = i === 0; // el primero y el último pegados a la orilla para que no se corten
        g += `<text x="${ult ? W - pd : pri ? pi : pi + i * ancho + ancho / 2}" y="${H - 8}" class="uso-eje" text-anchor="${ult ? "end" : pri ? "start" : "middle"}">${corta(d.fecha)}</text>`;
      }
    });
    return `<svg viewBox="0 0 ${W} ${H}" class="uso-svg" role="img" aria-label="Clientes que abrieron la app por día">${g}</svg>`;
  }

  function pintar(r) {
    ultimo = r;
    const t = r.totales, s = r.serie;
    const nuevasPeriodo = s.reduce((a, d) => a + d.nuevas, 0);
    const p = r.plataformas, totalP = p.ios + p.android + p.otro;
    caja.innerHTML = `
      <div class="uso-kpis">
        <div><b>${t.instalada}</b><span>la tienen instalada</span><small>${nuevasPeriodo ? `+${nuevasPeriodo} en ${dias} días` : `sin nuevas en ${dias} días`}</small></div>
        <div><b>${t.abrieronSemana}</b><span>la abrieron esta semana</span><small>${t.webSemana} más entraron desde el navegador</small></div>
        <div><b>${t.conAvisos}</b><span>reciben tus avisos</span><small>${t.cuentas} con cuenta</small></div>
      </div>
      ${grafica(s)}
      <div class="uso-ley">
        <span><i class="l-app"></i>Abrieron la app</span><span><i class="l-web"></i>Desde el navegador</span><span><i class="l-nueva"></i>La instalaron ese día</span>
      </div>
      <p class="uso-detalle" id="usoDetalle" aria-live="polite">Toca un día para ver el detalle.</p>
      ${totalP ? `<div class="uso-plat"><span>En qué celulares:</span>
        <div class="uso-barra">${["ios", "android", "otro"].filter((k) => p[k]).map((k) => `<i class="p-${k}" style="flex:${p[k]}" title="${k}"></i>`).join("")}</div>
        <small>iPhone ${p.ios} · Android ${p.android}${p.otro ? ` · otros ${p.otro}` : ""}</small></div>` : ""}`;
    caja.querySelectorAll(".uso-dia").forEach((g) => {
      const ver = () => {
        const d = s[Number(g.dataset.i)];
        caja.querySelectorAll(".uso-dia.on").forEach((x) => x.classList.remove("on")); g.classList.add("on");
        $("#usoDetalle").innerHTML = `<b>${corta(d.fecha)}</b>: ${d.app} abrieron la app · ${d.web} desde el navegador${d.nuevas ? ` · <b>${d.nuevas} la instalaron</b>` : ""}`;
      };
      g.addEventListener("click", ver); g.addEventListener("focus", ver);
    });
  }

  async function cargar() {
    if (cargando || $("#app").hidden) return;
    cargando = true;
    if (!ultimo) caja.innerHTML = `<p class="set-note">Cargando…</p>`;
    try {
      const r = A.DEMO ? demo(dias) : await A.api("estadisticas", { dias });
      if (!r.ok) throw new Error(r.error);
      pintar(r);
      if (A.DEMO) caja.insertAdjacentHTML("afterbegin", `<p class="set-note">Datos de ejemplo (modo demo).</p>`);
    } catch (e) {
      caja.innerHTML = `<p class="set-note">${e.message === "datos" || e.message === "desconocida" ? "Falta actualizar la plataforma para ver esto." : "No se pudo cargar. " + esc(A.errText(e.message))}</p>`;
    } finally { cargando = false; }
  }

  document.querySelectorAll('[name="usoDias"]').forEach((r) => r.addEventListener("change", () => { dias = Number(r.value); cargar(); }));
  // se carga al abrir la pestaña "Clientes"
  const vista = $("#clientes");
  new MutationObserver(() => { if (!vista.hidden) cargar(); }).observe(vista, { attributes: true, attributeFilter: ["hidden"] });
  if (!vista.hidden) cargar();
})();
