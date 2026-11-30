/* =====================================================================
   GREEN KETHA — ui.js
   Renders the shop: announcement bar, category and product rails, the
   shop grid, product sheet, bag, search, menu, reviews, and the shared
   open/close logic for every panel.
   ===================================================================== */
(function () {
  const cfg = window.GK_CONFIG, data = window.GK_DATA;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = n => `${cfg.currency} ${Math.round(Number(n) || 0).toLocaleString("en-US")}`;
  const isPhone = () => matchMedia("(max-width: 899px)").matches;
  const state = { filter: "all", sort: "featured" };
  let current = null, pdpQty = 1;

  /* ---------------- helpers ---------------- */
  const catName = id => (data.categories.find(c => c.id === id) || {}).name || id;
  const filterName = f => f === "all" ? "Shop all" : f === "fresh" ? "Fresh produce" : f === "grow" ? "Grow your own" : catName(f);
  const matches = (p, f) => f === "all" || (data.groups[f] ? data.groups[f].includes(p.category) : p.category === f);
  const active = () => Store.products().filter(p => p.active !== false);
  function stockState(p) { if (p.stock <= 0) return "out"; if (p.stock <= cfg.lowStockAt) return "low"; return "ok"; }
  function stockText(p) { const s = stockState(p); return s === "out" ? "Sold out" : s === "low" ? `Only ${p.stock} left` : `${p.stock} in stock`; }
  function ratingOf(id) {
    const r = Store.reviewsFor(id);
    return r.length ? { avg: r.reduce((a, x) => a + Number(x.rating || 0), 0) / r.length, count: r.length } : { avg: 0, count: 0 };
  }
  const stars = v => `<span class="stars" style="--v:${Number(v).toFixed(2)}" role="img" aria-label="${Number(v).toFixed(1)} out of 5 stars"></span>`;
  const fmtDate = d => { const x = new Date(d); return isNaN(x) ? "" : x.toLocaleDateString("en-GB", { month: "short", year: "numeric" }); };
  const waNumber = () => String(cfg.whatsappNumber || "").replace(/\D/g, "");
  const waLink = text => (waNumber() ? `https://wa.me/${waNumber()}` : "https://wa.me/") + "?text=" + encodeURIComponent(text);
  function fmtPhone(digits) {
    const d = String(digits || "").replace(/\D/g, "");
    return d.length === 11 && d.startsWith("94") ? `+94 ${d.slice(2, 4)} ${d.slice(4, 7)} ${d.slice(7)}` : (d ? "+" + d : "");
  }

  /* ---------------- toasts ---------------- */
  function toast(msg, opt = {}) {
    const box = $("#toasts"); if (!box) return;
    const t = document.createElement("div");
    t.className = "toast " + (opt.type || "");
    if (opt.img) { const i = document.createElement("img"); i.src = opt.img; i.alt = ""; t.appendChild(i); }
    const m = document.createElement("span"); m.className = "t-msg"; m.textContent = msg; t.appendChild(m);
    if (opt.action) {
      const b = document.createElement("button"); b.type = "button"; b.className = "t-act"; b.textContent = opt.action.label; b.dataset.sfx = "custom";
      b.addEventListener("click", () => { opt.action.fn(); kill(); });
      t.appendChild(b);
    }
    box.appendChild(t);
    while (box.children.length > 2) box.firstElementChild.remove();
    const timer = setTimeout(kill, opt.action ? 4200 : 2600);
    function kill() { clearTimeout(timer); t.classList.add("out"); setTimeout(() => t.remove(), 300); }
  }

  /* ---------------- panels ---------------- */
  const stack = [];
  function openLayer(el) {
    if (typeof el === "string") el = document.getElementById(el);
    if (!el || stack.includes(el)) return;
    el._return = document.activeElement;
    $$("#toasts .toast").forEach(t => t.remove()); // a panel opening clears old notices
    el.hidden = false;
    stack.push(el);
    document.documentElement.classList.add("lock");
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("is-open")));
    setTimeout(() => { const f = el.querySelector("[data-autofocus]") || el.querySelector("[data-close]:not(.layer-bg)"); f && f.focus({ preventScroll: true }); }, 90);
  }
  function closeLayer(el, opts = {}) {
    if (typeof el === "string") el = document.getElementById(el);
    if (!el || el.hidden) return;
    el.classList.remove("is-open");
    const i = stack.indexOf(el); if (i > -1) stack.splice(i, 1);
    if (!stack.length) document.documentElement.classList.remove("lock");
    if (!opts.silent) Sound.play("close");
    setTimeout(() => { if (!el.classList.contains("is-open")) el.hidden = true; }, 620);
    if (!opts.noFocus && el._return && document.contains(el._return)) el._return.focus({ preventScroll: true });
  }
  const top = () => stack[stack.length - 1];
  function onKeys(e) {
    const t = top(); if (!t) return;
    if (e.key === "Escape") { e.preventDefault(); closeLayer(t); return; }
    if (e.key !== "Tab") return;
    const f = $$('button:not([disabled]), [href], input:not([disabled]), select, textarea, summary, [tabindex]:not([tabindex="-1"])', t).filter(n => n.offsetParent !== null);
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }

  /* ---------------- announcement bar ---------------- */
  function startAnnounce() {
    const box = $("#announce"), msgs = (cfg.announcements || []).filter(Boolean);
    if (!box || !msgs.length) return;
    box.innerHTML = msgs.map((m, i) => `<p class="${i === 0 ? "on" : ""}">${esc(m)}</p>`).join("");
    if (msgs.length < 2 || FX.reduce) return;
    let i = 0;
    setInterval(() => {
      const ps = box.children, cur = ps[i];
      cur.classList.remove("on"); cur.classList.add("off");
      setTimeout(() => cur.classList.remove("off"), 700);
      i = (i + 1) % ps.length;
      ps[i].classList.add("on");
    }, 4200);
  }

  /* ---------------- product card ---------------- */
  function cardHTML(p, i = 0) {
    const s = stockState(p), n = Cart.qtyOf(p.id);
    const tag = s === "out" ? '<span class="pc-tag out">Sold out</span>'
      : s === "low" ? `<span class="pc-tag low">Only ${p.stock} left</span>`
      : p.tag ? `<span class="pc-tag new">${esc(p.tag)}</span>` : "";
    return `<article class="pc${s === "out" ? " is-out" : ""}" data-id="${esc(p.id)}" style="--i:${i}">
      <div class="pc-media" data-open="${esc(p.id)}">
        <img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy" decoding="async">
        ${p.image2 ? `<img class="alt" src="${esc(p.image2)}" alt="" loading="lazy" decoding="async">` : ""}
        ${tag}
      </div>
      <button class="pc-add${n ? " in" : ""}" type="button" data-add="${esc(p.id)}" data-sfx="custom" aria-label="Add ${esc(p.name)} to bag${n ? `, ${n} in bag` : ""}">${n ? `<span>${n}</span>` : '<svg class="ico" aria-hidden="true"><use href="#i-plus"/></svg>'}</button>
      <div class="pc-info">
        <h3 class="pc-name"><button type="button" data-open="${esc(p.id)}">${esc(p.name)}</button></h3>
        <p class="pc-sub"><span>${esc(p.unit)}, ${esc(p.origin || "")}</span>${p.si ? `<span class="si" lang="si">${esc(p.si)}</span>` : ""}</p>
        <p class="pc-price"><span class="price">${money(p.price)}</span></p>
      </div>
    </article>`;
  }
  function refreshCards() {
    $$(".pc").forEach(card => {
      const p = Store.product(card.dataset.id), b = card.querySelector(".pc-add"); if (!p || !b) return;
      const n = Cart.qtyOf(p.id);
      b.classList.toggle("in", n > 0);
      b.innerHTML = n ? `<span>${n}</span>` : '<svg class="ico" aria-hidden="true"><use href="#i-plus"/></svg>';
      b.setAttribute("aria-label", `Add ${p.name} to bag${n ? `, ${n} in bag` : ""}`);
    });
  }

  /* ---------------- rails ---------------- */
  function renderCategories() {
    const list = active();
    $("#catRail").innerHTML = data.categories.map(c => {
      const n = list.filter(p => p.category === c.id).length;
      if (!n) return "";
      return `<a class="cat" href="#shop" data-filter="${esc(c.id)}">
        <div class="cat-media"><img src="${esc(c.image)}" alt="" loading="lazy" decoding="async"></div>
        <p class="cat-name">${esc(c.name)}<small>${n}</small></p></a>`;
    }).join("");
  }
  function renderNew() {
    const list = active().filter(p => p.stock > 0).sort((a, b) => (b.tag ? 1 : 0) - (a.tag ? 1 : 0)).slice(0, 8);
    $("#newRail").innerHTML = list.map((p, i) => cardHTML(p, i)).join("");
  }

  /* ---------------- shop grid ---------------- */
  function renderTabs() {
    const list = active();
    const opts = [["all", "All"], ["fresh", "Fresh produce"], ["grow", "Grow your own"]].concat(data.categories.map(c => [c.id, c.name]));
    $("#tabs").innerHTML = opts.map(([id, name]) => {
      const n = list.filter(p => matches(p, id)).length;
      if (!n && id !== "all") return "";
      return `<button class="tab" type="button" data-filter="${esc(id)}" aria-pressed="${state.filter === id}">${esc(name)}<sup>${n}</sup></button>`;
    }).join("");
    // bring the active tab into view sideways only (never scroll the page)
    const tabs = $("#tabs"), on = $("#tabs [aria-pressed=true]");
    if (on) {
      const l = on.offsetLeft - tabs.offsetLeft, r = l + on.offsetWidth;
      if (l < tabs.scrollLeft || r > tabs.scrollLeft + tabs.clientWidth) tabs.scrollTo({ left: Math.max(0, l - 24), behavior: "smooth" });
    }
  }
  function visible() {
    let list = active().filter(p => matches(p, state.filter));
    const sorters = {
      "price-asc": (a, b) => a.price - b.price,
      "price-desc": (a, b) => b.price - a.price,
      rating: (a, b) => ratingOf(b.id).avg - ratingOf(a.id).avg
    };
    if (sorters[state.sort]) list = [...list].sort(sorters[state.sort]);
    return [...list].sort((a, b) => (a.stock <= 0) - (b.stock <= 0));
  }
  function renderGrid(animate) {
    const list = visible(), grid = $("#grid");
    grid.classList.toggle("animate", !!animate);
    grid.innerHTML = list.map((p, i) => cardHTML(p, i)).join("");
    $("#empty").hidden = list.length > 0;
    $("#count").textContent = `${list.length} product${list.length === 1 ? "" : "s"}`;
    $("#shopTitle").textContent = filterName(state.filter);
  }
  function setFilter(f, scroll) {
    state.filter = f;
    renderTabs(); renderGrid(true);
    $$(".hdr-nav a[data-filter]").forEach(a => a.setAttribute("aria-current", a.dataset.filter === f && f !== "all"));
    if (scroll) {
      const shop = $("#shop"), bar = $(".shop-bar");
      const y = shop.getBoundingClientRect().top + scrollY - 20;
      window.scrollTo({ top: y, behavior: FX.reduce ? "auto" : "smooth" });
      void bar;
    }
  }

  /* ---------------- product sheet ---------------- */
  function openProduct(id) {
    const p = Store.product(id); if (!p) return;
    current = id; pdpQty = 1;
    renderPdp(true);
    openLayer("pdp");
    Sound.play("open");
  }
  function renderPdp(fresh) {
    const p = Store.product(current); if (!p) return;
    const s = stockState(p), r = ratingOf(p.id), reviews = Store.reviewsFor(p.id);
    const imgs = [p.image, p.image2].filter(Boolean);
    const pct = s === "out" ? 0 : Math.max(4, Math.min(100, p.stock / p.capacity * 100));
    const openRv = $("#pdpBody .acc-rv") && $("#pdpBody .acc-rv").open;
    const writeOpen = $("#pdpBody .rv-form") && !$("#pdpBody .rv-form").hidden;
    $("#pdpBody").innerHTML = `
      <div class="pdp-gallery">
        <div class="pdp-track" id="pdpTrack">${imgs.map((src, i) => `<img src="${esc(src)}" alt="${i ? "" : esc(p.name)}">`).join("")}</div>
        ${imgs.length > 1 ? `<div class="pdp-dots">${imgs.map((_, i) => `<button type="button" data-slide="${i}" aria-label="Photo ${i + 1}" aria-current="${i === 0}"></button>`).join("")}</div>` : ""}
        <button class="icon-btn pdp-close" type="button" data-close aria-label="Close"><svg class="ico" aria-hidden="true"><use href="#i-x"/></svg></button>
      </div>
      <div class="pdp-info">
        <div class="pdp-head">
          <h2 class="pdp-name display" id="pdpName">${esc(p.name)}</h2>
          ${p.si ? `<p class="pdp-si si" lang="si">${esc(p.si)}</p>` : ""}
        </div>
        <p class="pdp-price"><span class="price">${money(p.price)}</span><small>per ${esc(p.unit)}</small>${r.count ? `<small style="margin-left:auto">${stars(r.avg)} ${r.avg.toFixed(1)}</small>` : ""}</p>
        <div class="meter ${s}"><div class="meter-bar"><i style="width:${pct.toFixed(1)}%"></i></div><div class="meter-txt"><b>${esc(stockText(p))}</b><span>Updated live</span></div></div>
        <p>${esc(p.desc || "")}</p>
        <div class="acc">
          <details open><summary>Where it's from</summary><div class="acc-body"><p>${esc(p.origin || "Partner farms")}. Packed for your order and delivered ${esc(cfg.deliveryTime)}.</p></div></details>
          <details><summary>Delivery and payment</summary><div class="acc-body"><p>${cfg.freeDeliveryOver > 0 ? `Free delivery on orders over ${money(cfg.freeDeliveryOver)}, otherwise ${money(cfg.deliveryFee)}.` : `Delivery is ${money(cfg.deliveryFee)}.`} Pay the rider in cash, or by bank transfer once we confirm your order on WhatsApp.</p></div></details>
          <details class="acc-rv"${openRv ? " open" : ""}><summary>Reviews (${r.count})</summary><div class="acc-body">
            ${reviews.length ? reviews.map(x => `<div class="rv-item"><p class="who">${esc(x.name)}<span>${stars(x.rating)}</span></p><p>${esc(x.text)}</p><span class="fine">${esc(fmtDate(x.date))}</span></div>`).join("") : '<p class="muted">No reviews yet. Bought this before? Tell others how it was.</p>'}
            <button class="btn btn-line sm" type="button" id="rvOpen"${writeOpen ? " hidden" : ""}>Write a review</button>
            <form class="rv-form" id="reviewForm" novalidate${writeOpen ? "" : " hidden"}>
              <fieldset class="field"><legend>Your rating</legend><div class="rate-input">
                ${[5, 4, 3, 2, 1].map(n => `<input type="radio" name="rating" id="rt${n}" value="${n}"${n === 5 ? " checked" : ""}><label for="rt${n}"><span aria-hidden="true">★</span><span class="sr">${n} star${n > 1 ? "s" : ""}</span></label>`).join("")}
              </div></fieldset>
              <div class="field"><label for="rvName">Your name</label><input class="input" id="rvName" name="name" maxlength="40" autocomplete="given-name"><span class="err" id="rvNameErr"></span></div>
              <div class="field"><label for="rvText">Your review</label><textarea class="input" id="rvText" name="text" maxlength="600" placeholder="Freshness, taste, delivery"></textarea><span class="err" id="rvTextErr"></span></div>
              <button class="btn btn-dark" type="submit" data-sfx="custom">Post review</button>
            </form>
          </div></details>
        </div>
      </div>`;
    renderPdpFoot();
    if (fresh) $("#pdpBody").scrollTop = 0;
    const track = $("#pdpTrack");
    track.addEventListener("scroll", () => {
      const i = Math.round(track.scrollLeft / track.clientWidth);
      $$("#pdpBody .pdp-dots button").forEach((b, k) => b.setAttribute("aria-current", k === i));
    }, { passive: true });
  }
  function renderPdpFoot() {
    const p = Store.product(current); if (!p) return;
    const room = Math.max(0, p.stock - Cart.qtyOf(p.id));
    pdpQty = Math.max(1, Math.min(pdpQty, room || 1));
    const msg = `Hi ${cfg.storeName}, I'd like to order ${p.name} (${p.unit}) × ${pdpQty} = ${money(p.price * pdpQty)}. Can you confirm stock and delivery?`;
    $("#pdpFoot").innerHTML = `
      <div class="pdp-buy">
        <div class="qty" role="group" aria-label="Quantity">
          <button type="button" data-pdp-step="-1" aria-label="One fewer" ${pdpQty <= 1 ? "disabled" : ""}>−</button>
          <output aria-live="polite">${pdpQty}</output>
          <button type="button" data-pdp-step="1" aria-label="One more" ${pdpQty >= room ? "disabled" : ""}>+</button>
        </div>
        <button class="btn btn-dark" type="button" id="pdpAdd" data-sfx="custom" ${room <= 0 ? "disabled" : ""}>${p.stock <= 0 ? "Sold out" : room <= 0 ? "All stock is in your bag" : `Add to bag, ${money(p.price * pdpQty)}`}</button>
      </div>
      ${p.stock > 0 ? `<a class="btn btn-line btn-block" href="${esc(waLink(msg))}" target="_blank" rel="noopener"><svg class="ico" aria-hidden="true"><use href="#i-wa"/></svg>Order just this on WhatsApp</a>` : ""}`;
  }
  async function submitReview(form) {
    const name = form.name.value.trim(), text = form.text.value.trim();
    const rating = Number((form.querySelector("[name=rating]:checked") || {}).value || 5);
    $("#rvNameErr").textContent = name.length < 2 ? "Add your name so others know who wrote this." : "";
    $("#rvTextErr").textContent = text.length < 6 ? "Write a few words about the product." : "";
    form.name.setAttribute("aria-invalid", name.length < 2);
    form.text.setAttribute("aria-invalid", text.length < 6);
    if (name.length < 2 || text.length < 6) { Sound.play("error"); return; }
    try {
      await Store.addReview({ productId: current, name, rating, text });
      form.hidden = true;
      Sound.play("success");
      toast("Review posted. Thank you!");
      renderPdp(); renderReviews();
    } catch (e) { Sound.play("error"); toast("Couldn't post the review. Check your connection and try again.", { type: "err" }); }
  }

  /* ---------------- bag ---------------- */
  function bagTarget() { return isPhone() ? $("#tbBag") : $("#bagBtn"); }
  function bump() { [$("#bagBtn"), $("#tbBag")].forEach(b => { if (!b) return; b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); }); }
  function addToCart(id, qty = 1, img) {
    const res = Cart.add(id, qty), p = Store.product(id);
    if (!res.ok) {
      Sound.play("error");
      toast(res.reason === "out" ? `${p ? p.name : "That item"} just sold out.` : `Only ${res.max} in stock, and they're all in your bag.`, { type: "warn" });
      return false;
    }
    Sound.play("add");
    FX.flyTo(img, bagTarget(), bump);
    toast(res.capped ? `Added ${res.added}. That's all we have.` : `${p.name} added`, { img: p.image, action: { label: "View bag", fn: openBag } });
    return true;
  }
  function openBag() { renderBag(); openLayer("bag"); Sound.play("open"); }
  function renderBag() {
    const lines = Cart.lines(), t = Cart.totals(), count = Cart.count();
    $("#bagCount").textContent = count; $("#bagCount").dataset.n = count;
    $("#tbCount").textContent = count || ""; $("#tbCount").dataset.n = count;
    $("#bagBtn").setAttribute("aria-label", `Open bag, ${count} item${count === 1 ? "" : "s"}`);
    $("#bagTitle").textContent = count ? `Your bag (${count})` : "Your bag";
    const body = $("#bagBody"), foot = $("#bagFoot");
    if (!lines.length) {
      body.innerHTML = `<div class="bag-empty"><svg class="ico" aria-hidden="true"><use href="#i-bag"/></svg><h3>Your bag is empty</h3><p>Add something from this week's harvest and it will show up here.</p><button class="btn btn-dark" type="button" data-filter="all" data-close>Shop the harvest</button></div>`;
      foot.hidden = true; foot.innerHTML = "";
      return;
    }
    const seen = new Set($$(".line", body).map(n => n.dataset.id));
    const need = cfg.freeDeliveryOver - t.sub;
    body.innerHTML = (cfg.freeDeliveryOver > 0 ? `<div class="bag-free"><span>${need > 0 ? `You're <b>${money(need)}</b> away from free delivery` : "<b>Free delivery</b> on this order"}</span><div class="meter-bar"><i style="width:${Math.min(100, t.sub / cfg.freeDeliveryOver * 100).toFixed(1)}%"></i></div></div>` : "") +
      lines.map(l => {
        const p = l.product;
        return `<div class="line${seen.has(p.id) ? "" : " enter"}" data-id="${esc(p.id)}">
          <img class="line-img" src="${esc(p.image)}" alt="">
          <div>
            <h4>${esc(p.name)}</h4>
            <p class="muted">${money(p.price)} per ${esc(p.unit)}</p>
            <div class="qty sm" role="group" aria-label="Quantity of ${esc(p.name)}">
              <button type="button" data-line-step="-1" data-sfx="custom" aria-label="One fewer ${esc(p.name)}">−</button>
              <output>${l.qty}</output>
              <button type="button" data-line-step="1" data-sfx="custom" aria-label="One more ${esc(p.name)}" ${l.qty >= p.stock ? "disabled" : ""}>+</button>
            </div>
          </div>
          <div class="line-side"><span class="line-total">${money(l.total)}</span><button class="link-btn" type="button" data-line-remove data-sfx="custom">Remove</button></div>
        </div>`;
      }).join("");
    foot.hidden = false;
    foot.innerHTML = `
      <div class="sum-row"><span>Subtotal</span><span>${money(t.sub)}</span></div>
      <div class="sum-row"><span>Delivery</span><span>${t.delivery ? money(t.delivery) : "Free"}</span></div>
      <div class="sum-row total"><span>Total</span><span>${money(t.total)}</span></div>
      <button class="btn btn-dark btn-block" type="button" id="toCheckout"><svg class="ico" aria-hidden="true"><use href="#i-wa"/></svg>Checkout on WhatsApp</button>
      <p class="fine">Next you add your delivery details. Nothing is charged online.</p>`;
  }

  /* ---------------- search ---------------- */
  function openSearch() { renderSearch(""); $("#q").value = ""; openLayer("search"); Sound.play("open"); }
  function renderSearch(q) {
    q = q.trim().toLowerCase();
    const body = $("#searchBody");
    if (!q) {
      const picks = ["Tomatoes", "Gotukola", "Mango", "Rice", "Seedlings", "Compost"];
      body.innerHTML = `<p class="label muted">Popular right now</p><div class="search-suggest">${picks.map(w => `<button type="button" data-suggest="${esc(w)}">${esc(w)}</button>`).join("")}</div>`;
      return;
    }
    const res = active().filter(p => [p.name, p.si, p.category, catName(p.category), p.origin, (p.tags || []).join(" ")].join(" ").toLowerCase().includes(q));
    body.innerHTML = res.length
      ? `<p class="label muted" style="margin-bottom:10px">${res.length} result${res.length === 1 ? "" : "s"}</p><div class="search-results">${res.map(p => `<button class="sr-item" type="button" data-result="${esc(p.id)}"><img src="${esc(p.image)}" alt=""><span><b>${esc(p.name)}</b><span>${esc(p.unit)}, ${esc(stockText(p))}</span></span><span class="price">${money(p.price)}</span></button>`).join("")}</div>`
      : `<p class="muted">Nothing matches "${esc(q)}". Try another word, like a vegetable or a category.</p>`;
  }

  /* ---------------- menu ---------------- */
  function renderMenu() {
    const list = active();
    const items = [["all", "Shop all"], ["fresh", "Fresh produce"], ["grow", "Grow your own"]].concat(data.categories.map(c => [c.id, c.name]));
    $("#menuLinks").innerHTML = items.map(([id, name]) => {
      const n = list.filter(p => matches(p, id)).length;
      return n ? `<a href="#shop" data-filter="${esc(id)}" data-close>${esc(name)}<small>${n}</small></a>` : "";
    }).join("") + `<a href="#how" data-close>How it works</a><a href="#app" data-close>Get the app</a>`;
    syncSound();
  }
  function syncSound() {
    const on = Sound.enabled;
    const b = $("#soundBtn");
    if (b) { b.setAttribute("aria-pressed", on); b.setAttribute("aria-label", on ? "Sound effects on" : "Sound effects off"); }
    const m = $("#menuSound"); if (m) m.textContent = `Sound effects: ${on ? "on" : "off"}`;
  }

  /* ---------------- reviews section ---------------- */
  function renderReviews() {
    const all = Store.allReviews(), n = all.length;
    const avg = n ? all.reduce((a, r) => a + Number(r.rating || 0), 0) / n : 0;
    $("#rvScore").textContent = avg.toFixed(1);
    $("#rvStars").innerHTML = stars(avg);
    $("#rvCount").textContent = `from ${n} review${n === 1 ? "" : "s"}`;
    $("#rvRail").innerHTML = all.slice(0, 16).map(r => {
      const p = Store.product(r.productId);
      return `<figure class="rv-card">
        <div>${stars(r.rating)}<blockquote style="margin-top:14px">${esc(r.text)}</blockquote></div>
        <figcaption class="rv-who">${p ? `<img src="${esc(p.image)}" alt="">` : ""}<span><b>${esc(r.name)}</b><span>${p ? esc(p.name) : ""}${r.date ? `, ${esc(fmtDate(r.date))}` : ""}</span></span></figcaption>
      </figure>`;
    }).join("");
  }

  /* ---------------- config text ---------------- */
  function renderConfigText() {
    const hello = waLink(`Hi ${cfg.storeName}, I have a question.`);
    $$("[data-wa]").forEach(a => { a.href = hello; });
    $("#footPhone").textContent = waNumber() ? fmtPhone(waNumber()) : "Add your number in js/config.js";
    $("#footHours").textContent = cfg.businessHours || "";
    $("#year").textContent = new Date().getFullYear();
    $("#factDelivery").textContent = String(cfg.deliveryTime || "").split(",")[0];
    $("#factFree").textContent = cfg.freeDeliveryOver > 0 ? `Over ${money(cfg.freeDeliveryOver)}` : money(cfg.deliveryFee);
    if (!(cfg.freeDeliveryOver > 0)) $("#factFree").previousElementSibling.textContent = "Delivery fee";
  }

  /* ---------------- install as app ---------------- */
  let installEvt = null;
  function setupInstall() {
    const btn = $("#installBtn");
    window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; });
    if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) {
      btn.textContent = "You're using the app"; btn.disabled = true;
    }
    btn.addEventListener("click", async () => {
      if (installEvt) {
        installEvt.prompt();
        try { const r = await installEvt.userChoice; if (r.outcome === "accepted") toast("Green Ketha added to your home screen"); } catch (e) { /* ignore */ }
        installEvt = null;
      } else {
        const how = $("#installHow"); how.hidden = !how.hidden;
      }
    });
  }

  function renderAll(animate) {
    renderCategories(); renderNew(); renderTabs(); renderGrid(animate); renderBag(); renderReviews(); renderMenu();
    if (current && !$("#pdp").hidden) { renderPdp(); }
  }

  /* ---------------- events ---------------- */
  function init() {
    renderConfigText();
    startAnnounce();
    setupInstall();
    $$(".rail-nav").forEach(n => { const sync = FX.railNav(n); if (sync) requestAnimationFrame(sync); });
    document.addEventListener("keydown", onKeys);

    document.addEventListener("click", e => {
      const filt = e.target.closest("[data-filter]");
      const closer = e.target.closest("[data-close]");
      if (closer) { const layer = closer.closest(".layer"); if (layer) closeLayer(layer, { silent: !!filt, noFocus: !!filt }); }
      if (filt) { e.preventDefault(); setFilter(filt.dataset.filter, true); return; }

      const open = e.target.closest("[data-open]");
      if (open) { openProduct(open.dataset.open); return; }
      const add = e.target.closest("[data-add]");
      if (add) { const card = add.closest(".pc"); addToCart(add.dataset.add, 1, card && card.querySelector(".pc-media img")); return; }
    });

    $("#sort").addEventListener("change", e => { state.sort = e.target.value; renderGrid(true); });

    // header + tab bar
    $("#bagBtn").addEventListener("click", openBag);
    $("#tbBag").addEventListener("click", openBag);
    $("#searchBtn").addEventListener("click", openSearch);
    $("#tbSearch").addEventListener("click", openSearch);
    $("#menuBtn").addEventListener("click", () => { renderMenu(); openLayer("menu"); Sound.play("open"); });
    $("#menuSound").addEventListener("click", () => { Sound.toggle(); syncSound(); });

    // product sheet
    $("#pdpBody").addEventListener("click", e => {
      const dot = e.target.closest("[data-slide]");
      if (dot) { const tr = $("#pdpTrack"); tr.scrollTo({ left: tr.clientWidth * Number(dot.dataset.slide), behavior: "smooth" }); }
      if (e.target.closest("#rvOpen")) { $("#reviewForm").hidden = false; e.target.closest("#rvOpen").hidden = true; $("#rvName").focus(); }
    });
    $("#pdpBody").addEventListener("submit", e => { if (e.target.id === "reviewForm") { e.preventDefault(); submitReview(e.target); } });
    $("#pdpFoot").addEventListener("click", e => {
      const step = e.target.closest("[data-pdp-step]");
      if (step) { pdpQty += Number(step.dataset.pdpStep); Sound.play("click"); renderPdpFoot(); const again = $(`#pdpFoot [data-pdp-step="${step.dataset.pdpStep}"]`); again && !again.disabled && again.focus(); return; }
      if (e.target.closest("#pdpAdd")) {
        const img = $("#pdpTrack img");
        if (addToCart(current, pdpQty, img)) { pdpQty = 1; renderPdpFoot(); renderPdp(); }
      }
    });

    // bag
    $("#bagBody").addEventListener("click", e => {
      const line = e.target.closest(".line"); if (!line) return;
      const id = line.dataset.id, step = e.target.closest("[data-line-step]");
      if (step) {
        const d = Number(step.dataset.lineStep);
        Cart.set(id, Cart.qtyOf(id) + d);
        Sound.play(d > 0 ? "add" : "remove");
        const again = $(`.line[data-id="${CSS.escape(id)}"] [data-line-step="${d}"]`);
        again && !again.disabled && again.focus();
      }
      if (e.target.closest("[data-line-remove]")) {
        const p = Store.product(id), q = Cart.qtyOf(id);
        Cart.remove(id); Sound.play("remove");
        toast(`${p ? p.name : "Item"} removed`, { action: { label: "Undo", fn: () => { Cart.set(id, q); Sound.play("add"); } } });
      }
    });
    $("#bagFoot").addEventListener("click", e => {
      if (e.target.closest("#toCheckout")) { closeLayer("bag", { silent: true, noFocus: true }); setTimeout(() => Checkout.open(), 150); }
    });

    // search
    let qt;
    $("#q").addEventListener("input", e => { clearTimeout(qt); qt = setTimeout(() => renderSearch(e.target.value), 90); });
    $("#searchBody").addEventListener("click", e => {
      const s = e.target.closest("[data-suggest]");
      if (s) { $("#q").value = s.dataset.suggest; renderSearch(s.dataset.suggest); $("#q").focus(); return; }
      const r = e.target.closest("[data-result]");
      if (r) { closeLayer("search", { silent: true, noFocus: true }); setTimeout(() => openProduct(r.dataset.result), 200); }
    });
  }

  window.UI = {
    init, renderAll, renderGrid, renderBag, refreshCards, renderReviews, syncSound,
    openLayer, closeLayer, toast, openBag, openProduct,
    esc, money, waLink, fmtPhone, stockText
  };
})();
