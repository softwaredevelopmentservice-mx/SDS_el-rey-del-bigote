/* Aviso de privacidad: lo abre cualquier botón con data-privacidad (pie de página y al crear cuenta). */
(function () {
  "use strict";
  const C = window.BARBERIA || {};
  const hoja = document.getElementById("privacidad");
  if (!hoja) return;
  hoja.querySelectorAll("[data-negocio]").forEach((e) => { e.textContent = C.nombre || e.textContent; });
  hoja.querySelectorAll("[data-direccion]").forEach((e) => { e.textContent = C.direccion || "Ciudad Hidalgo, Michoacán"; });
  hoja.querySelectorAll("[data-whats]").forEach((a) => {
    a.href = `https://wa.me/${C.whatsapp || ""}?text=${encodeURIComponent("Hola, quiero ver, corregir o borrar mis datos de la app.")}`;
  });
  let antes = null;
  const abrir = () => {
    antes = document.activeElement;
    hoja.hidden = false;
    document.body.style.overflow = "hidden";
    hoja.querySelector(".guia-card").scrollTop = 0;
    hoja.querySelector(".guia-card").focus();
  };
  const cerrar = () => {
    hoja.hidden = true;
    document.body.style.overflow = "";
    if (antes) antes.focus({ preventScroll: true });
  };
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-privacidad]")) { e.preventDefault(); abrir(); }
  });
  hoja.addEventListener("click", (e) => { if (e.target === hoja || e.target.closest("[data-cerrar-priv]")) cerrar(); });
  hoja.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrar(); });
  window.PRIVACIDAD = { abrir };
})();
