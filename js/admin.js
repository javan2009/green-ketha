/* =====================================================================
   GREEN KETHA — admin.js
   Store dashboard: live stock editing, orders (confirming takes stock),
   customers and review moderation.
   ===================================================================== */
(function () {
  const cfg = window.GK_CONFIG, data = window.GK_DATA;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = n => `${cfg.currency} ${Math.round(Number(n) || 0).toLocaleString("en-US")}`;
  const STATUSES = [["new", "New"], ["confirmed", "Confirmed"], ["shipped", "Out for delivery"], ["delivered", "Delivered"], ["cancelled", "Cancelled"]];
  const statusName = s => (STATUSES.find(x => x[0] === s) || [s, s])[1];
  const ART = [...new Set(data.products.flatMap(p => [p.image, p.image2]).filter(Boolean))]; // photos you can pick in the editor
  const DEFAULT_IMG = "assets/img/products/seeds.jpg";
  const ui = { tab: "stock", stockFilter: "all", stockQ: "", orderFilter: "all", editing: null, started: false, loginMsg: "" };

  const fmtWhen = iso => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }); };
  const fmtDay = iso => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }); };
  function fmtPhone(d) { d = String(d || "").replace(/\D/g, ""); return d.length === 11 && d.startsWith("94") ? `+94 ${d.slice(2, 4)} ${d.slice(4, 7)} ${d.slice(7)}` : (d ? "+" + d : ""); }

  function toast(msg, type = "ok") {
    const box = $("#toasts"), t = document.createElement("div");
    t.className = "toast " + type;
    t.innerHTML = `<span class="dot" aria-hidden="true"></span><span class="t-msg"></span>`;
    t.querySelector(".t-msg").textContent = msg;
    box.appendChild(t);
    while (box.children.length > 2) box.firstElementChild.remove();
    setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 300); }, 2600);
  }

  /* ---------------- sign in ---------------- */
  function showLogin(msg) {
    $("#dash").hidden = true; $("#signOut").hidden = true; $("#login").hidden = false;
    const fbMode = Store.mode === "firebase";
    $("#loginHelp").textContent = msg || (fbMode
      ? "Use the admin email and password you created in Firebase Authentication."
      : `Demo mode: enter the dashboard PIN from js/config.js (it is ${cfg.adminDemoPin} until you change it). Data stays in this browser.`);
    $("#loginForm").innerHTML = fbMode ? `
      <div class="field"><label for="lgEmail">Email</label><input class="input" id="lgEmail" type="email" autocomplete="username" required></div>
      <div class="field"><label for="lgPass">Password</label><input class="input" id="lgPass" type="password" autocomplete="current-password" required></div>
      <span class="err" id="lgErr"></span>
      <button class="btn btn-dark" type="submit">Sign in</button>` : `
      <div class="field"><label for="lgPin">Dashboard PIN</label><input class="input" id="lgPin" type="password" inputmode="numeric" autocomplete="off" required></div>
      <span class="err" id="lgErr"></span>
      <button class="btn btn-dark" type="submit">Open dashboard</button>`;
    setTimeout(() => { const f = $("#loginForm input"); f && f.focus(); }, 50);
  }

  async function onLogin(e) {
    e.preventDefault();
    const err = $("#lgErr"); err.textContent = "";
    if (Store.mode === "firebase") {
      const btn = $("#loginForm button"); btn.classList.add("loading"); btn.disabled = true;
      try { await Store.signIn($("#lgEmail").value.trim(), $("#lgPass").value); }
      catch (x) { err.textContent = "That email and password didn't work. Check them and try again."; Sound.play("error"); }
      btn.classList.remove("loading"); btn.disabled = false;
      return;
    }
    if ($("#lgPin").value === String(cfg.adminDemoPin)) {
      try { sessionStorage.setItem("gk-admin", "1"); } catch (x) { /* ignore */ }
      showDash();
    } else { err.textContent = "Wrong PIN. It's set in js/config.js as adminDemoPin."; Sound.play("error"); }
  }

  /* ---------------- dashboard ---------------- */
  function showDash(email) {
    $("#login").hidden = true; $("#dash").hidden = false; $("#signOut").hidden = false;
    $("#dashSub").textContent = Store.mode === "firebase"
      ? `Signed in as ${email || "admin"}. Stock and orders update live across every device.`
      : "Demo mode. Open the shop in another tab: orders placed there appear here, and stock you change here shows there.";
    if (ui.started) { renderAll(); return; }
    ui.started = true;
    Store.onChange(renderAll);
    Store.listenOrders(() => { renderKpis(); renderOrders(); renderCustomers(); });
    renderAll();
  }
  function renderAll() { renderKpis(); renderStock(); renderOrders(); renderCustomers(); renderReviews(); $("#seedBanner").hidden = !(Store.mode === "firebase" && !Store.seeded); }

  function renderKpis() {
    const ps = Store.products().filter(p => p.active !== false), os = Store.orders();
    const units = ps.reduce((a, p) => a + p.stock, 0);
    const low = ps.filter(p => p.stock > 0 && p.stock <= cfg.lowStockAt).length;
    const out = ps.filter(p => p.stock <= 0).length;
    const fresh = os.filter(o => o.status === "new").length;
    const revenue = os.filter(o => ["confirmed", "shipped", "delivered"].includes(o.status)).reduce((a, o) => a + Number(o.total || 0), 0);
    const tiles = [
      ["Units in stock", units.toLocaleString("en-US"), `across ${ps.length} products`, ""],
      ["Low stock", low, `${cfg.lowStockAt} units or fewer`, low ? "warn" : ""],
      ["Sold out", out, out ? "restock or hide" : "nothing sold out", out ? "bad" : ""],
      ["New orders", fresh, fresh ? "waiting for you to confirm" : "all caught up", fresh ? "warn" : ""],
      ["Customers", Store.customers().length, "unique phone numbers", ""],
      ["Confirmed sales", money(revenue), (n => `${n} order${n === 1 ? "" : "s"} in total`)(os.filter(o => o.status !== "cancelled").length), "good"]
    ];
    $("#kpis").innerHTML = tiles.map(t => `<dl class="kpi ${t[3]}"><dt>${t[0]}</dt><dd>${esc(t[1])}</dd><small>${esc(t[2])}</small></dl>`).join("");
    $("#nOrders").textContent = fresh || "";
  }

  /* ---------------- stock ---------------- */
  function stockPill(p) {
    if (p.active === false) return `<span class="pill">Hidden</span>`;
    if (p.stock <= 0) return `<span class="pill out">Sold out</span>`;
    if (p.stock <= cfg.lowStockAt) return `<span class="pill low">Low</span>`;
    return `<span class="pill ok">In stock</span>`;
  }
  function renderStock() {
    // keep focus + caret if the user is typing in the table
    const a = document.activeElement, keep = a && a.closest && a.closest("#stockTable tr") ? { id: a.closest("tr").dataset.id, f: a.dataset.f || a.dataset.adj } : null;
    const q = ui.stockQ.trim().toLowerCase();
    const list = Store.products().filter(p => {
      if (q && ![p.name, p.si, p.category, p.id].join(" ").toLowerCase().includes(q)) return false;
      if (ui.stockFilter === "low") return p.stock > 0 && p.stock <= cfg.lowStockAt;
      if (ui.stockFilter === "out") return p.stock <= 0;
      if (ui.stockFilter === "hidden") return p.active === false;
      return true;
    });
    const cat = id => (data.categories.find(c => c.id === id) || {}).name || id;
    $("#stockTable tbody").innerHTML = list.map(p => `
      <tr data-id="${esc(p.id)}"${p.active === false ? ' class="is-hidden"' : ""}>
        <td data-l="Product"><div class="p-cell"><img src="${esc(p.image)}" alt=""><div><b>${esc(p.name)}</b><small>${esc(p.unit)}, ${esc(cat(p.category))}</small></div></div></td>
        <td data-l="Price (${esc(cfg.currency)})" class="num"><input class="input mini" type="number" min="0" step="10" inputmode="numeric" value="${p.price}" data-f="price" aria-label="Price of ${esc(p.name)}"></td>
        <td data-l="Stock" class="num"><div class="qty sm" role="group" aria-label="Stock of ${esc(p.name)}"><button type="button" data-adj="-1" aria-label="One less">−</button><input type="number" min="0" inputmode="numeric" value="${p.stock}" data-f="stock" aria-label="Units of ${esc(p.name)} in stock"><button type="button" data-adj="1" aria-label="One more">+</button></div></td>
        <td data-l="Status">${stockPill(p)}</td>
        <td data-l="In shop"><label class="switch"><input type="checkbox" data-f="active"${p.active !== false ? " checked" : ""}><span></span><b class="sr">Show ${esc(p.name)} in the shop</b></label></td>
        <td><button class="btn btn-line sm" type="button" data-edit>Edit</button></td>
      </tr>`).join("");
    $("#stockEmpty").hidden = list.length > 0;
    if (keep) {
      const row = $(`#stockTable tr[data-id="${CSS.escape(keep.id)}"]`);
      const el = row && (row.querySelector(`[data-f="${keep.f}"]`) || row.querySelector(`[data-adj="${keep.f}"]`));
      if (el) { el.focus({ preventScroll: true }); }
    }
  }

  const pending = new Map();
  function queueSave(id, patch, label) {
    const cur = pending.get(id) || { patch: {}, t: 0 };
    Object.assign(cur.patch, patch);
    clearTimeout(cur.t);
    cur.t = setTimeout(async () => {
      pending.delete(id);
      try { await Store.updateProduct(id, cur.patch); toast(`Saved ${label}`); }
      catch (x) { toast("Couldn't save. Check you're signed in and the Firestore rules.", "err"); Sound.play("error"); }
    }, 450);
    pending.set(id, cur);
  }

  /* ---------------- orders ---------------- */
  function renderOrders() {
    const os = Store.orders();
    const counts = Object.fromEntries(STATUSES.map(s => [s[0], os.filter(o => o.status === s[0]).length]));
    $("#orderChips").innerHTML = [["all", "All"]].concat(STATUSES).map(s =>
      `<button class="chip" type="button" data-of="${s[0]}" aria-pressed="${ui.orderFilter === s[0]}">${s[1]} <small>${s[0] === "all" ? os.length : counts[s[0]]}</small></button>`).join("");
    const list = ui.orderFilter === "all" ? os : os.filter(o => o.status === ui.orderFilter);
    if (!list.length) {
      $("#orderList").innerHTML = `<p class="empty-row">${os.length ? "No orders with this status." : "No orders yet. Place a test order from the shop and it will show up here."}</p>`;
      return;
    }
    $("#orderList").innerHTML = list.map(o => {
      const c = o.customer || {};
      const msg = `Hi ${c.name || ""}, this is ${cfg.storeName}. Your order ${o.id} (${money(o.total)}) is confirmed. `;
      return `<article class="order${o.status === "new" ? " is-new" : ""}" data-id="${esc(o.id)}">
        <header><span class="oid">${esc(o.id)}</span><span class="when">${esc(fmtWhen(o.createdAt))}</span><span class="pill st-${esc(o.status)}">${esc(statusName(o.status))}</span><span class="o-total">${money(o.total)}</span></header>
        <div class="o-grid">
          <div>
            <h4>Deliver to</h4>
            <p><b>${esc(c.name)}</b><br>${esc(fmtPhone(c.phone))}<br>${esc(c.address)}<br>${esc(c.city)}${c.district ? `, ${esc(c.district)} District` : ""}</p>
            ${c.notes ? `<p class="note">${esc(c.notes)}</p>` : ""}
          </div>
          <div>
            <h4>Items</h4>
            <ul class="o-items">${(o.items || []).map(i => `<li><span>${esc(i.name)} (${esc(i.unit)}) × ${Number(i.qty)}</span><span>${money(i.total)}</span></li>`).join("")}</ul>
            <div class="o-sum"><span>Subtotal ${money(o.subtotal)}, delivery ${o.delivery ? money(o.delivery) : "free"}</span><span>Payment: ${esc(o.payment)}</span></div>
          </div>
        </div>
        <footer>
          <label>Status <select class="input" data-status aria-label="Status of order ${esc(o.id)}">${STATUSES.map(s => `<option value="${s[0]}"${s[0] === o.status ? " selected" : ""}>${s[1]}</option>`).join("")}</select></label>
          ${c.phone ? `<a class="btn btn-wa sm" href="https://wa.me/${esc(String(c.phone).replace(/\D/g, ""))}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener"><svg class="ico" aria-hidden="true"><use href="#i-wa"/></svg>Message customer</a>` : ""}
          <span class="fine">${o.stockApplied ? "Items taken out of stock" : "Stock not taken yet. Confirming takes it."}</span>
        </footer>
      </article>`;
    }).join("");
  }

  /* ---------------- customers ---------------- */
  function renderCustomers() {
    const cs = Store.customers();
    $("#custTable tbody").innerHTML = cs.map(c => `<tr>
      <td data-l="Customer"><b>${esc(c.name)}</b></td>
      <td data-l="Phone">${c.phone ? `<a href="https://wa.me/${esc(String(c.phone).replace(/\D/g, ""))}" target="_blank" rel="noopener">${esc(fmtPhone(c.phone))}</a>` : ""}</td>
      <td data-l="Area">${esc(c.city || "")}${c.district ? `, ${esc(c.district)}` : ""}</td>
      <td data-l="Orders" class="num">${c.orders}</td>
      <td data-l="Spent" class="num">${money(c.spent)}</td>
      <td data-l="Last order">${esc(fmtDay(c.last))}</td></tr>`).join("");
    $("#custEmpty").hidden = cs.length > 0;
  }

  /* ---------------- reviews ---------------- */
  function renderReviews() {
    const all = Store.allReviews();
    $("#rvList").innerHTML = all.length ? all.map(r => {
      const p = Store.product(r.productId);
      return `<div class="rv-a" data-id="${esc(r.id || "")}">
        <div class="who"><b>${esc(r.name)}</b><span class="stars" style="--v:${Number(r.rating)}" role="img" aria-label="${Number(r.rating)} out of 5"></span><span>${esc(p ? p.name : r.productId)}</span><span>${esc(fmtDay(r.date))}</span></div>
        <p>${esc(r.text)}</p>
        <div class="side">${r.mine ? `<button class="btn btn-danger sm" type="button" data-del>Delete</button>` : `<span class="tag">Sample, edit in js/data.js</span>`}</div>
      </div>`;
    }).join("") : `<p class="empty-row">No reviews yet.</p>`;
  }

  /* ---------------- product editor ---------------- */
  function openEditor(id) {
    const p = id ? Store.product(id) : null;
    ui.editing = id || null;
    $("#peTitle").textContent = p ? `Edit ${p.name}` : "Add a product";
    const v = p || { name: "", si: "", category: data.categories[0].id, price: "", unit: "1 kg", stock: 0, capacity: 50, origin: "", image: DEFAULT_IMG, desc: "", active: true };
    $("#peForm").innerHTML = `
      <div class="field full"><label for="pe-name">Product name</label><input class="input" id="pe-name" name="name" value="${esc(v.name)}" maxlength="60" required><span class="err" id="pe-name-err"></span></div>
      <div class="field"><label for="pe-si">Sinhala name <span class="opt">(optional)</span></label><input class="input" id="pe-si" name="si" value="${esc(v.si || "")}" maxlength="40" lang="si"></div>
      <div class="field"><label for="pe-cat">Category</label><select class="input" id="pe-cat" name="category">${data.categories.map(c => `<option value="${c.id}"${c.id === v.category ? " selected" : ""}>${esc(c.name)}</option>`).join("")}</select></div>
      <div class="field"><label for="pe-price">Price (${esc(cfg.currency)})</label><input class="input" id="pe-price" name="price" type="number" min="0" step="10" inputmode="numeric" value="${esc(v.price)}" required><span class="err" id="pe-price-err"></span></div>
      <div class="field"><label for="pe-unit">Sold per</label><input class="input" id="pe-unit" name="unit" value="${esc(v.unit)}" maxlength="30" placeholder="1 kg, bunch, each"></div>
      <div class="field"><label for="pe-stock">Units in stock</label><input class="input" id="pe-stock" name="stock" type="number" min="0" inputmode="numeric" value="${esc(v.stock)}"></div>
      <div class="field"><label for="pe-cap">Full shelf (for the stock bar)</label><input class="input" id="pe-cap" name="capacity" type="number" min="1" inputmode="numeric" value="${esc(v.capacity)}"></div>
      <div class="field"><label for="pe-origin">Where it's from</label><input class="input" id="pe-origin" name="origin" value="${esc(v.origin || "")}" maxlength="50"></div>
      <div class="field full"><label for="pe-image">Picture</label><input class="input" id="pe-image" name="image" list="artList" value="${esc(v.image)}" placeholder="assets/products/your-photo.jpg">
        <datalist id="artList">${ART.map(a => `<option value="${a}">`).join("")}</datalist>
        <span class="fine">Pick one of the sample photos, or put your own in assets/img/products/ and type its path.</span></div>
      <div class="pe-preview full"><img id="pePreview" src="${esc(v.image)}" alt=""><span class="muted">Preview</span></div>
      <div class="field full"><label for="pe-desc">Description</label><textarea class="input" id="pe-desc" name="desc" maxlength="400">${esc(v.desc || "")}</textarea></div>
      <label class="check full"><input type="checkbox" name="active"${v.active !== false ? " checked" : ""}> Show this product in the shop</label>
      <div class="pe-actions full"><button class="btn btn-line" type="button" data-close>Cancel</button><button class="btn btn-dark" type="submit">${p ? "Save changes" : "Add product"}</button></div>`;
    const layer = $("#productEditor");
    layer.hidden = false;
    document.documentElement.classList.add("lock");
    requestAnimationFrame(() => requestAnimationFrame(() => layer.classList.add("is-open")));
    setTimeout(() => $("#pe-name").focus(), 80);
  }
  function closeEditor() {
    const layer = $("#productEditor");
    layer.classList.remove("is-open");
    document.documentElement.classList.remove("lock");
    setTimeout(() => { layer.hidden = true; }, 450);
  }
  async function saveEditor(form) {
    const f = Object.fromEntries(new FormData(form));
    const nameOk = f.name.trim().length > 1, priceOk = f.price !== "" && Number(f.price) >= 0;
    $("#pe-name-err").textContent = nameOk ? "" : "Give the product a name.";
    $("#pe-price-err").textContent = priceOk ? "" : "Enter a price.";
    if (!nameOk || !priceOk) { Sound.play("error"); return; }
    const p = {
      name: f.name.trim(), si: f.si.trim(), category: f.category, price: Number(f.price), unit: f.unit.trim() || "each",
      stock: Number(f.stock) || 0, capacity: Number(f.capacity) || 50, origin: f.origin.trim(),
      image: f.image.trim() || DEFAULT_IMG, desc: f.desc.trim(), active: !!f.active
    };
    try {
      if (ui.editing) { await Store.updateProduct(ui.editing, p); toast(`Saved ${p.name}`); }
      else { await Store.addProduct(p); toast(`${p.name} added to the shop`); }
      Sound.play("success"); closeEditor();
    } catch (x) { toast("Couldn't save. Check you're signed in and the Firestore rules.", "err"); Sound.play("error"); }
  }

  /* ---------------- events ---------------- */
  function bind() {
    $("#loginForm").addEventListener("submit", onLogin);
    $("#signOut").addEventListener("click", async () => {
      try { sessionStorage.removeItem("gk-admin"); } catch (x) { /* ignore */ }
      await Store.signOut();
      showLogin("Signed out.");
    });

    // tabs
    $$(".tab").forEach(t => t.addEventListener("click", () => selectTab(t.id.replace("tab-", ""))));
    $(".tabs").addEventListener("keydown", e => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const tabs = $$(".tab"), i = tabs.findIndex(t => t.getAttribute("aria-selected") === "true");
      const next = tabs[(i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
      selectTab(next.id.replace("tab-", "")); next.focus();
    });

    // stock table
    $("#stockSearch").addEventListener("input", e => { ui.stockQ = e.target.value; renderStock(); });
    $("#stockFilter").addEventListener("change", e => { ui.stockFilter = e.target.value; renderStock(); });
    $("#addProduct").addEventListener("click", () => openEditor(null));
    const tbody = $("#stockTable tbody");
    tbody.addEventListener("click", e => {
      const row = e.target.closest("tr"); if (!row) return;
      const p = Store.product(row.dataset.id); if (!p) return;
      const adj = e.target.closest("[data-adj]");
      if (adj) {
        const input = row.querySelector('[data-f="stock"]');
        const next = Math.max(0, (Number(input.value) || 0) + Number(adj.dataset.adj));
        input.value = next;
        Sound.play(Number(adj.dataset.adj) > 0 ? "add" : "remove");
        queueSave(p.id, { stock: next }, `${p.name}: ${next} in stock`);
      }
      if (e.target.closest("[data-edit]")) openEditor(p.id);
    });
    tbody.addEventListener("change", e => {
      const row = e.target.closest("tr"), f = e.target.dataset.f; if (!row || !f) return;
      const p = Store.product(row.dataset.id); if (!p) return;
      if (f === "active") queueSave(p.id, { active: e.target.checked }, `${p.name} is now ${e.target.checked ? "shown in" : "hidden from"} the shop`);
      if (f === "price") queueSave(p.id, { price: Number(e.target.value) || 0 }, `${p.name}: ${money(e.target.value)}`);
      if (f === "stock") queueSave(p.id, { stock: Math.max(0, Number(e.target.value) || 0) }, `${p.name}: ${Math.max(0, Number(e.target.value) || 0)} in stock`);
    });
    $("#seedBtn").addEventListener("click", async e => {
      e.target.classList.add("loading"); e.target.disabled = true;
      try { await Store.seed(); toast("Sample products uploaded to Firebase"); Sound.play("success"); }
      catch (x) { toast("Upload failed. Check the Firestore rules and that this account is an admin.", "err"); }
      e.target.classList.remove("loading"); e.target.disabled = false;
    });

    // orders
    $("#orderChips").addEventListener("click", e => { const b = e.target.closest("[data-of]"); if (b) { ui.orderFilter = b.dataset.of; renderOrders(); } });
    $("#orderList").addEventListener("change", async e => {
      if (!e.target.matches("[data-status]")) return;
      const id = e.target.closest(".order").dataset.id, status = e.target.value;
      try {
        await Store.setOrderStatus(id, status);
        Sound.play(status === "cancelled" ? "remove" : "success");
        toast(`Order ${id}: ${statusName(status).toLowerCase()}${status === "confirmed" ? ". Items taken out of stock." : status === "cancelled" ? ". Any taken stock was put back." : ""}`);
      } catch (x) { toast("Couldn't update the order. Check your connection and the Firestore rules.", "err"); Sound.play("error"); }
    });

    // reviews: two-step delete (no browser confirm dialogs)
    $("#rvList").addEventListener("click", async e => {
      const b = e.target.closest("[data-del]"); if (!b) return;
      if (!b.classList.contains("armed")) { b.classList.add("armed"); b.textContent = "Tap again to delete"; setTimeout(() => { b.classList.remove("armed"); b.textContent = "Delete"; }, 3000); return; }
      try { await Store.deleteReview(b.closest(".rv-a").dataset.id); toast("Review deleted"); Sound.play("remove"); }
      catch (x) { toast("Couldn't delete the review.", "err"); }
    });

    // product editor
    $("#productEditor").addEventListener("click", e => { if (e.target.closest("[data-close]")) closeEditor(); });
    $("#productEditor").addEventListener("submit", e => { e.preventDefault(); saveEditor(e.target); });
    $("#productEditor").addEventListener("input", e => { if (e.target.id === "pe-image") $("#pePreview").src = e.target.value; });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#productEditor").hidden) closeEditor(); });

    // sounds on buttons
    document.addEventListener("pointerdown", () => Sound.unlock(), { passive: true });
    document.addEventListener("click", e => { if (e.target.closest(".tab, .chip, .btn:not(.wa)") && !e.target.closest("[data-adj]")) Sound.play("click"); }, true);
  }

  function selectTab(name) {
    ui.tab = name;
    $$(".tab").forEach(t => { const on = t.id === "tab-" + name; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; });
    $$(".panel-sec").forEach(p => { p.hidden = p.id !== "panel-" + name; });
  }

  /* ---------------- start ---------------- */
  (async function boot() {
    bind();
    selectTab("stock");
    await Store.init({ auth: true });
    const pill = $("#modePill");
    pill.textContent = Store.mode === "firebase" ? "Live, Firebase" : "Demo, this browser only";
    pill.className = "mode-pill " + Store.mode;
    if (Store.mode === "firebase") {
      Store.onAuth(async user => {
        if (!user) { showLogin(ui.loginMsg); ui.loginMsg = ""; return; }
        if (await Store.isAdmin(user.uid)) { showDash(user.email); return; }
        ui.loginMsg = `${user.email} signed in, but isn't an admin yet. Add a document with ID ${user.uid} to the "admins" collection (see README).`;
        await Store.signOut();
      });
    } else {
      let ok = false;
      try { ok = sessionStorage.getItem("gk-admin") === "1"; } catch (x) { /* ignore */ }
      ok ? showDash() : showLogin();
    }
  })();
})();
