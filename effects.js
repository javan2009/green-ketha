/* =====================================================================
   GREEN KETHA — effects.js
   Small motion helpers: flying a product photo into the bag, and
   arrow buttons for the sideways rails.
   ===================================================================== */
(function () {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* Fly a copy of a product photo into the bag button, in a short arc. */
  function flyTo(img, target, done) {
    if (!img || !target || reduce || !img.animate) { done && done(); return; }
    const a = img.getBoundingClientRect(), b = target.getBoundingClientRect();
    if (!a.width || !b.width) { done && done(); return; }
    const size = Math.min(a.width, 160);
    const ghost = document.createElement("img");
    ghost.src = img.currentSrc || img.src;
    Object.assign(ghost.style, {
      position: "fixed", left: (a.left + a.width / 2 - size / 2) + "px", top: (a.top + a.height / 2 - size / 2) + "px",
      width: size + "px", height: size + "px", objectFit: "cover", borderRadius: "50%", zIndex: 500, pointerEvents: "none",
      boxShadow: "0 12px 30px rgba(0,0,0,.25)"
    });
    document.body.appendChild(ghost);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    ghost.animate([
      { transform: "translate(0,0) scale(.4)", opacity: 0 },
      { transform: "translate(0,0) scale(1)", opacity: 1, offset: .2 },
      { transform: `translate(${dx * .5}px, ${dy * .5 - 90}px) scale(.55)`, opacity: 1, offset: .6 },
      { transform: `translate(${dx}px, ${dy}px) scale(.12)`, opacity: .3 }
    ], { duration: 820, easing: "cubic-bezier(.45,0,.25,1)" }).onfinish = () => { ghost.remove(); done && done(); };
  }

  /* Arrow buttons beside a sideways rail: <div class="rail-nav" data-rail="railId"> */
  function railNav(nav) {
    const rail = document.getElementById(nav.dataset.rail);
    if (!rail) return;
    const [prev, next] = nav.querySelectorAll("button");
    const sync = () => {
      prev.disabled = rail.scrollLeft <= 4;
      next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4;
    };
    nav.addEventListener("click", e => {
      const b = e.target.closest("[data-dir]"); if (!b) return;
      rail.scrollBy({ left: Number(b.dataset.dir) * rail.clientWidth * .8, behavior: reduce ? "auto" : "smooth" });
    });
    rail.addEventListener("scroll", () => requestAnimationFrame(sync), { passive: true });
    rail.addEventListener("keydown", e => {
      if (e.key === "ArrowRight") { e.preventDefault(); rail.scrollBy({ left: rail.clientWidth * .8, behavior: "smooth" }); }
      if (e.key === "ArrowLeft") { e.preventDefault(); rail.scrollBy({ left: -rail.clientWidth * .8, behavior: "smooth" }); }
    });
    new ResizeObserver(sync).observe(rail);
    return sync;
  }

  window.FX = { flyTo, railNav, reduce, finePointer };
})();
