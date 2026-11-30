/* =====================================================================
   GREEN KETHA — main.js
   Starts everything: data -> UI -> intro -> sounds -> app install support.
   ===================================================================== */
(function () {
  const $ = s => document.querySelector(s);

  UI.init();
  UI.renderAll(false);

  Store.init().then(() => { Cart.reconcile(); UI.renderAll(false); });
  Store.onChange(() => {
    const trimmed = Cart.reconcile();
    if (trimmed.length && Store.ready) UI.toast("Some items sold out, so your bag was updated.", { type: "warn" });
    UI.renderAll(false);
  });
  Cart.onChange(() => { UI.renderBag(); UI.refreshCards(); });

  Intro.run({
    onReveal() { UI.renderGrid(true); }
  });
  // footer link: watch the logo build again (with sound, since this click unlocks audio)
  $("#replayIntro").addEventListener("click", () => Intro.replay());

  // header gets a hairline once the page scrolls; tab bar follows the section in view
  const hdr = $("#hdr"), shop = $("#shop");
  let ticking = false;
  window.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      hdr.classList.toggle("scrolled", window.scrollY > 40);
      const r = shop.getBoundingClientRect(), inShop = r.top < innerHeight * .5 && r.bottom > innerHeight * .5;
      document.querySelectorAll(".tabbar [data-tab]").forEach(t => t.classList.toggle("on", t.dataset.tab === (inShop ? "shop" : "home")));
      ticking = false;
    });
  }, { passive: true });

  // sound toggle in the header
  $("#soundBtn").addEventListener("click", () => {
    const on = Sound.toggle();
    UI.syncSound();
    UI.toast(on ? "Sound effects on" : "Sound effects off");
  });
  UI.syncSound();

  // audio may only start after a tap
  document.addEventListener("pointerdown", () => Sound.unlock(), { passive: true });

  // a soft tick on buttons (actions with their own sound opt out with data-sfx="custom")
  document.addEventListener("click", e => {
    const t = e.target.closest("button, a.btn, .tab, .hdr-nav a, .tabbar a, .cat, .tile");
    if (!t || t.closest('[data-sfx="custom"]') || t.closest(".intro")) return;
    Sound.play("click");
  }, true);

  // works offline and installs as an app on real hosting (not inside previews)
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", () => { navigator.serviceWorker.register("sw.js").catch(() => {}); });
  }
})();
