/* Íconos de las promociones (los usan el sitio y el panel).
   Cada promo puede traer su ícono elegido en el panel; si no, se adivina por el título. */
(function () {
  "use strict";
  const svg = (d) => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICONOS = {
    regalo: { nombre: "Regalo", svg: svg('<path d="M8 20h32v20a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2Z"/><path d="M6 14h36v6H6Z"/><path d="M24 14v28"/><path d="M24 14c-6 0-10-2-10-5s4-3 6-1 4 6 4 6Zm0 0c6 0 10-2 10-5s-4-3-6-1-4 6-4 6Z"/>') },
    descuento: { nombre: "Descuento", svg: svg('<path d="M36 12 12 36"/><circle cx="15" cy="15" r="5"/><circle cx="33" cy="33" r="5"/>') },
    paleta: { nombre: "Paleta", svg: svg('<path d="M16 8h16a4 4 0 0 1 4 4v18a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V12a4 4 0 0 1 4-4Z"/><path d="M24 34v8"/><path d="M12 20l24-6"/>') },
    cerveza: { nombre: "Cerveza", svg: svg('<path d="M12 14h20v26a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2Z"/><path d="M32 18h4a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4h-4"/><path d="M12 14c0-4 3-6 6-6 1-2 3-3 5-3s4 1 5 3c3 0 4 2 4 6"/><path d="M18 22v12M26 22v12"/>') },
    refresco: { nombre: "Refresco", svg: svg('<path d="M14 14h20l-3 28H17Z"/><path d="M26 14l4-10 6 2"/><path d="M15 24h18"/>') },
    papitas: { nombre: "Papitas", svg: svg('<path d="M14 6h20l-2 6 2 6-2 6 2 6-2 6 2 6H14l2-6-2-6 2-6-2-6 2-6Z"/><path d="M20 20h8M20 28h8"/>') },
    dulce: { nombre: "Dulce", svg: svg('<rect x="16" y="16" width="16" height="16" rx="5"/><path d="M16 24 6 18v12ZM32 24l10-6v12Z"/>') },
    cafe: { nombre: "Café", svg: svg('<path d="M10 18h24v12a10 10 0 0 1-10 10h-4a10 10 0 0 1-10-10Z"/><path d="M34 21h3a5 5 0 0 1 0 10h-4"/><path d="M18 6c-2 3 2 5 0 8M26 6c-2 3 2 5 0 8"/>') },
    tijeras: { nombre: "Corte", svg: svg('<circle cx="13" cy="35" r="5"/><circle cx="35" cy="35" r="5"/><path d="M16.5 31.5 36 8M31.5 31.5 12 8"/>') },
    estrella: { nombre: "Especial", svg: svg('<path d="m24 6 5.6 11.4 12.4 1.8-9 8.8 2.1 12.4L24 34.6 12.9 40.4 15 28 6 19.2l12.4-1.8Z"/>') },
  };
  const PISTAS = [
    [/paleta|helad|nieve/i, "paleta"], [/cerve|chela|michel/i, "cerveza"], [/refresco|agua|soda|jugo/i, "refresco"],
    [/caf[eé]|capuch/i, "cafe"], [/papita|botana|sabrita/i, "papitas"], [/dulce|chocolate|caramelo|chicle|paleta de dulce/i, "dulce"],
    [/corte gratis|ceja|lavado|tijera/i, "tijeras"], [/%|descuento|rebaja/i, "descuento"],
  ];
  function iconoDe(p) {
    if (p && p.icono && ICONOS[p.icono]) return p.icono;
    const t = `${(p && p.titulo) || ""} ${(p && p.regalo) || ""}`;
    for (const [re, id] of PISTAS) if (re.test(t)) return id;
    return p && p.porcentaje ? "descuento" : "regalo";
  }
  window.PROMO_ICONOS = { ICONOS, iconoDe, svgDe: (p) => ICONOS[iconoDe(p)].svg };
})();
