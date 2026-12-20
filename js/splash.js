/* Pantalla de carga (igual que la de SOLE, con el logo del Rey en lugar del tenis).
   El logo entra girando, el nombre se abre, se llena la barra y luego el logo vuela a su lugar en el inicio.
   Sale una vez por sesión (al abrir la app); se puede saltar. */
(function () {
  "use strict";
  const sp = document.getElementById("splash");
  if (!sp || sp.hidden) return;
  // si por algo no cargó su estilo, no se muestra (nunca dejar el logo gigante encima de la página)
  if (getComputedStyle(sp).position !== "fixed") { sp.remove(); return; }
  try { sessionStorage.setItem("rdb-splash", "1"); } catch (e) { /* */ }
  document.documentElement.classList.add("con-splash");
  const logo = sp.querySelector(".sp-logo");
  const RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let hecho = false;
  function fin() {
    if (hecho) return;
    hecho = true;
    document.documentElement.classList.remove("con-splash");
    const to = document.querySelector(".hero-mark");
    const quitar = () => setTimeout(() => sp.remove(), 1100);
    if (RM || !to || to.getBoundingClientRect().bottom < 0 || !to.offsetParent) { sp.classList.add("out"); quitar(); return; }
    // el logo vuela del centro a su lugar en el inicio
    const a = logo.getBoundingClientRect(), b = to.getBoundingClientRect(), c = document.createElement("div");
    c.className = "fly"; c.innerHTML = logo.innerHTML;
    Object.assign(c.style, { left: a.left + "px", top: a.top + "px", width: a.width + "px" });
    document.body.appendChild(c);
    logo.style.visibility = "hidden"; to.style.visibility = "hidden"; sp.classList.add("out");
    // en el inicio el logo es una marca de agua girada y tenue: el vuelo termina igual
    const k = b.width / a.width, dx = b.left - a.left, dy = b.top - a.top, op = parseFloat(getComputedStyle(to).opacity) || 1;
    c.style.transformOrigin = "0 0";
    c.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${dx * 0.55}px,${dy * 0.4 - 30}px) scale(${(1 + k) / 2}) rotate(-8deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px,${dy}px) scale(${k}) rotate(-8deg)`, opacity: op }], { duration: 1100, easing: "cubic-bezier(.7,0,.2,1)", fill: "forwards" })
      .onfinish = () => { to.style.visibility = ""; c.remove(); };
    quitar();
  }
  document.getElementById("spSkip").onclick = fin;
  const minT = new Promise((r) => setTimeout(r, RM ? 0 : 2900));
  const fuentes = Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise((r) => setTimeout(r, 4000))]);
  Promise.all([minT, fuentes]).then(fin);
})();
