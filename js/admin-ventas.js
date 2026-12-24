/* Panel → Clientes → "Lo que más se vende": total vendido en la tienda y los productos
   ordenados por piezas vendidas. Sale de los pedidos (los cancelados no cuentan). */
(function () {
  "use strict";
  const A = window.ADMIN;
  const $ = (s, r) => (r || document).querySelector(s);
  const caja = $("#ventasBody"), vista = $("#clientes");
  if (!A || !caja || !vista) return;
  const esc = A.esc, money = A.money;
  let dias = 30, cargando = false;

  function resumen(pedidos) {
    const validos = pedidos.filter((p) => p.estado !== "Cancelado");
    const prods = new Map();
    let piezas = 0;
    validos.forEach((p) => (p.lineas || []).forEach((l) => {
      const k = l.id || l.nombre, n = Number(l.cantidad) || 0;
      const x = prods.get(k) || { nombre: l.nombre, piezas: 0, total: 0 };
      x.piezas += n; x.total += Number(l.total) || 0; piezas += n;
      prods.set(k, x);
    }));
    return {
      total: validos.reduce((s, p) => s + (Number(p.total) || 0), 0),
      pedidos: validos.length,
      pendientes: validos.filter((p) => p.estado === "Pendiente").length,
      piezas,
      lista: [...prods.values()].sort((a, b) => b.piezas - a.piezas || b.total - a.total),
    };
  }

  function pintar(r) {
    if (!r.pedidos) { caja.innerHTML = `<p class="set-note vacio">Aún no hay pedidos en estos ${dias} días.</p>`; return; }
    const max = r.lista[0] ? r.lista[0].piezas : 1;
    caja.innerHTML = `
      <div class="uso-kpis">
        <div><b>${money(r.total)}</b><span>vendido</span><small>sin cancelados</small></div>
        <div><b>${r.pedidos}</b><span>${r.pedidos === 1 ? "pedido" : "pedidos"}</span><small>${r.pendientes ? `${r.pendientes} por entregar` : "todos entregados"}</small></div>
        <div><b>${r.piezas}</b><span>${r.piezas === 1 ? "pieza" : "piezas"}</span><small>${r.lista.length} ${r.lista.length === 1 ? "producto" : "productos"}</small></div>
      </div>
      <ol class="ventas-lista">${r.lista.map((p, i) => `
        <li><span class="v-pos">${i + 1}</span>
          <div class="v-info"><div class="v-top"><b>${esc(p.nombre)}</b><span>${p.piezas} ${p.piezas === 1 ? "pza" : "pzas"} · ${money(p.total)}</span></div>
            <div class="v-barra"><i style="width:${Math.max(4, Math.round((p.piezas / max) * 100))}%"></i></div></div></li>`).join("")}
      </ol>`;
  }

  async function cargar() {
    if (cargando || $("#app").hidden) return;
    cargando = true;
    if (!caja.innerHTML) caja.innerHTML = `<p class="set-note">Cargando…</p>`;
    try {
      const r = await A.api("pedidos", { dias });
      if (!r.ok) throw new Error(r.error);
      pintar(resumen(r.pedidos || []));
    } catch (e) {
      caja.innerHTML = `<p class="set-note">No se pudo cargar. ${esc(A.errText(e.message))}</p>`;
    } finally { cargando = false; }
  }

  document.querySelectorAll('[name="ventasDias"]').forEach((r) => r.addEventListener("change", () => { dias = Number(r.value); cargar(); }));
  new MutationObserver(() => { if (!vista.hidden) cargar(); }).observe(vista, { attributes: true, attributeFilter: ["hidden"] });
  if (!vista.hidden) cargar();
})();
