/* =====================================================================
   GREEN KETHA — checkout.js
   Delivery details -> save the order (Firebase or this browser) ->
   hand the customer a WhatsApp message with everything filled in.
   ===================================================================== */
(function () {
  const cfg = window.GK_CONFIG;
  const $ = s => document.querySelector(s);
  const CUSTOMER_KEY = "gk-customer";
  const DISTRICTS = ["Ampara", "Anuradhapura", "Badulla", "Batticaloa", "Colombo", "Galle", "Gampaha", "Hambantota", "Jaffna", "Kalutara",
    "Kandy", "Kegalle", "Kilinochchi", "Kurunegala", "Mannar", "Matale", "Matara", "Monaragala", "Mullaitivu", "Nuwara Eliya",
    "Polonnaruwa", "Puttalam", "Ratnapura", "Trincomalee", "Vavuniya"];
  let lastMessage = "";

  const saved = () => { try { return JSON.parse(localStorage.getItem(CUSTOMER_KEY)) || {}; } catch (e) { return {}; } };

  /* Sri Lankan numbers -> 94XXXXXXXXX, or "" if it doesn't look valid */
  function normPhone(v) {
    let d = String(v || "").replace(/\D/g, "");
    if (d.startsWith("0094")) d = d.slice(2);
    if (d.length === 10 && d.startsWith("0")) d = "94" + d.slice(1);
    if (d.length === 9) d = "94" + d;
    return /^94\d{9}$/.test(d) ? d : "";
  }
  function orderId() {
    return "GK-" + Date.now().toString(36).toUpperCase().slice(-4) + Math.random().toString(36).toUpperCase().slice(2, 4);
  }
  function field(name, label, o = {}) {
    const { type = "text", value = "", auto = "", place = "", cls = "", max = 120 } = o;
    return `<div class="field ${cls}">
      <label for="co-${name}">${label}</label>
      <input class="input" id="co-${name}" name="${name}" type="${type}" value="${UI.esc(value)}" autocomplete="${auto}" placeholder="${UI.esc(place)}" maxlength="${max}" required aria-describedby="err-${name}">
      <span class="err" id="err-${name}"></span>
    </div>`;
  }

  function open() {
    if (!Cart.count()) { UI.toast("Your bag is empty. Add something first.", { type: "warn" }); return; }
    render();
    UI.openLayer("checkout");
    Sound.play("open");
  }

  function render() {
    const c = saved();
    $("#checkout .co-page").classList.remove("is-done");
    $("#coDone").innerHTML = "";
    $("#coMain").innerHTML = `
      <h2 class="co-title display" id="coTitle">Delivery details</h2>
      <p class="muted">These go into your WhatsApp order, so we can deliver without any back and forth.</p>
      <form class="co-form" id="checkoutForm" novalidate>
        ${field("name", "Full name", { value: c.name, auto: "name", max: 60 })}
        ${field("phone", "Mobile number", { type: "tel", value: c.phoneLocal, auto: "tel", place: "077 123 4567", max: 20 })}
        ${field("address", "Street address", { value: c.address, auto: "street-address", place: "House number, street, area", cls: "full", max: 160 })}
        ${field("city", "City or town", { value: c.city, auto: "address-level2", max: 60 })}
        <div class="field">
          <label for="co-district">District</label>
          <select class="input" id="co-district" name="district" required aria-describedby="err-district">
            <option value="">Choose your district</option>
            ${DISTRICTS.map(d => `<option${d === c.district ? " selected" : ""}>${d}</option>`).join("")}
          </select>
          <span class="err" id="err-district"></span>
        </div>
        <div class="field full">
          <label for="co-notes">Delivery notes <span class="opt">(optional)</span></label>
          <textarea class="input" id="co-notes" name="notes" maxlength="300" placeholder="Landmark, best time to call, gate colour">${UI.esc(c.notes || "")}</textarea>
        </div>
        <fieldset class="field full pay-opts">
          <legend>Payment</legend>
          <label class="pay-opt"><input type="radio" name="payment" value="Cash on delivery"${c.payment !== "Bank transfer" ? " checked" : ""}><span><b>Cash on delivery</b><small>Pay the rider when your order arrives.</small></span></label>
          <label class="pay-opt"><input type="radio" name="payment" value="Bank transfer"${c.payment === "Bank transfer" ? " checked" : ""}><span><b>Bank transfer</b><small>We send our account details on WhatsApp once stock is confirmed.</small></span></label>
          ${cfg.showOnlinePaymentSoon ? `<label class="pay-opt soon"><input type="radio" name="payment" value="Card" disabled><span><b>Card or online payment</b><small>Coming soon.</small></span></label>` : ""}
        </fieldset>
        <label class="check full"><input type="checkbox" name="remember"${c.name ? " checked" : ""}> Remember my details on this device</label>
        <button class="btn btn-dark btn-block full" type="submit" id="placeOrder" data-sfx="custom"><svg class="ico" aria-hidden="true"><use href="#i-wa"/></svg><span>Place order on WhatsApp</span></button>
      </form>`;
    renderSummary();
    setTimeout(() => { const f = $("#co-name"); f && !f.value && f.focus({ preventScroll: true }); }, 150);
  }

  function renderSummary() {
    const lines = Cart.lines(), t = Cart.totals();
    $("#coSide").innerHTML = `
      <h3>Your order</h3>
      <div class="co-items">${lines.map(l => `<div class="co-item"><span class="thumb"><img src="${UI.esc(l.product.image)}" alt=""><span class="q">${l.qty}</span></span><span>${UI.esc(l.product.name)}<br><span class="muted">${UI.esc(l.product.unit)}</span></span><span>${UI.money(l.total)}</span></div>`).join("")}</div>
      <div class="sum-row"><span>Subtotal</span><span>${UI.money(t.sub)}</span></div>
      <div class="sum-row"><span>Delivery</span><span>${t.delivery ? UI.money(t.delivery) : "Free"}</span></div>
      <div class="sum-row total"><span>Total</span><span>${UI.money(t.total)}</span></div>
      <p class="fine">Delivery ${UI.esc(cfg.deliveryTime)}. We confirm stock and timing on WhatsApp before anything is packed.</p>`;
  }

  /* The message that lands in the shop's WhatsApp. Change the wording here. */
  function message(o) {
    const c = o.customer, L = [];
    L.push(`*New order ${o.id}*`);
    L.push(`${cfg.storeName} website`);
    L.push("");
    L.push("*Items*");
    o.items.forEach(i => L.push(`• ${i.name} (${i.unit}) × ${i.qty} = ${UI.money(i.total)}`));
    L.push("");
    L.push(`Subtotal: ${UI.money(o.subtotal)}`);
    L.push(`Delivery: ${o.delivery ? UI.money(o.delivery) : "Free"}`);
    L.push(`*Total: ${UI.money(o.total)}*`);
    L.push(`Payment: ${o.payment}`);
    L.push("");
    L.push("*Deliver to*");
    L.push(`Name: ${c.name}`);
    L.push(`Phone: ${UI.fmtPhone(c.phone)}`);
    L.push(`Address: ${c.address}`);
    L.push(`City: ${c.city}, ${c.district} District`);
    if (c.notes) L.push(`Notes: ${c.notes}`);
    L.push("");
    L.push("Please confirm availability and delivery time. Thank you!");
    return L.join("\n");
  }

  function showError(name, msg) {
    const input = document.getElementById("co-" + name), err = document.getElementById("err-" + name);
    if (input) input.setAttribute("aria-invalid", msg ? "true" : "false");
    if (err) err.textContent = msg || "";
  }

  async function submit(form) {
    const v = Object.fromEntries(new FormData(form));
    const phone = normPhone(v.phone);
    const errors = {
      name: (v.name || "").trim().length < 2 ? "Enter your name." : "",
      phone: phone ? "" : "Enter a Sri Lankan mobile number, like 077 123 4567.",
      address: (v.address || "").trim().length < 5 ? "Enter the street address for delivery." : "",
      city: (v.city || "").trim() ? "" : "Enter your city or town.",
      district: v.district ? "" : "Choose your district."
    };
    Object.keys(errors).forEach(k => showError(k, errors[k]));
    const first = Object.keys(errors).find(k => errors[k]);
    if (first) { Sound.play("error"); document.getElementById("co-" + first).focus(); return; }

    if (Cart.reconcile().length) UI.toast("Stock changed while you were checking out. Your bag was updated.", { type: "warn" });
    const lines = Cart.lines();
    if (!lines.length) { UI.toast("Those items just sold out.", { type: "err" }); UI.closeLayer("checkout"); return; }
    const t = Cart.totals();
    const order = {
      id: orderId(),
      status: "new",
      createdAt: new Date().toISOString(),
      items: lines.map(l => ({ id: l.id, name: l.product.name, unit: l.product.unit, price: l.product.price, qty: l.qty, total: l.total })),
      subtotal: t.sub, delivery: t.delivery, total: t.total,
      payment: v.payment || "Cash on delivery",
      customer: { name: v.name.trim(), phone, address: v.address.trim(), city: v.city.trim(), district: v.district, notes: (v.notes || "").trim() },
      source: "website"
    };
    try {
      if (v.remember) localStorage.setItem(CUSTOMER_KEY, JSON.stringify({ name: order.customer.name, phoneLocal: v.phone.trim(), address: order.customer.address, city: order.customer.city, district: order.customer.district, notes: order.customer.notes, payment: order.payment }));
      else localStorage.removeItem(CUSTOMER_KEY);
    } catch (e) { /* storage blocked */ }

    const btn = $("#placeOrder");
    btn.classList.add("loading"); btn.disabled = true; btn.querySelector("span").textContent = "Placing your order";
    try { await Store.createOrder(order); }
    catch (e) { console.warn("[Green Ketha] Order not saved to the database. It still goes out on WhatsApp.", e); }

    /* PAYMENT HOOK ------------------------------------------------------
       To take card payments later (for example PayHere in Sri Lanka), start
       the payment here when order.payment === "Card", and only show the
       WhatsApp step once the gateway confirms. The gateway's secret key must
       live on a server (e.g. a Firebase Cloud Function), never in this file.
       ------------------------------------------------------------------- */

    Cart.clear();
    done(order);
    Sound.play("success");
  }

  function done(o) {
    lastMessage = message(o);
    const link = UI.waLink(lastMessage);
    const preview = UI.esc(lastMessage).replace(/\*(.+?)\*/g, "<b>$1</b>");
    $("#checkout .co-page").classList.add("is-done");
    $("#checkout .panel-body").scrollTop = 0;
    $("#coDone").innerHTML = `
      <svg class="done-mark" viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="42"/><path d="M26 43l11 11 22-24" pathLength="1"/></svg>
      <h2 class="display">Your order is ready to send</h2>
      <p>Order <b style="color:var(--ink);white-space:nowrap">${UI.esc(o.id)}</b>. Tap the green button to open WhatsApp with your order filled in, then press send. We'll reply to confirm stock and delivery time.</p>
      <div class="chat-wrap"><div class="msg-preview" aria-label="Your WhatsApp message">${preview}</div></div>
      <div class="done-actions">
        <a class="btn btn-wa" href="${UI.esc(link)}" target="_blank" rel="noopener" data-autofocus><svg class="ico" aria-hidden="true"><use href="#i-wa"/></svg>Send order on WhatsApp</a>
        <button class="btn btn-line" type="button" id="copyOrder" data-sfx="custom">Copy order text</button>
      </div>
      ${String(cfg.whatsappNumber || "").replace(/\D/g, "") ? "" : `<p class="warn-note">Demo: the shop's WhatsApp number isn't set yet, so WhatsApp will ask you to choose a chat. Add it in js/config.js.</p>`}
      <button class="link-btn" type="button" data-close>Back to the shop</button>`;
    setTimeout(() => { const a = $("#coDone [data-autofocus]"); a && a.focus({ preventScroll: true }); }, 120);
  }

  document.addEventListener("submit", e => { if (e.target.id === "checkoutForm") { e.preventDefault(); submit(e.target); } });
  document.addEventListener("click", e => {
    if (!e.target.closest("#copyOrder")) return;
    if (!navigator.clipboard) { UI.toast("Copy isn't available here. Select the message and copy it.", { type: "warn" }); return; }
    navigator.clipboard.writeText(lastMessage)
      .then(() => { UI.toast("Order text copied. Paste it into WhatsApp."); Sound.play("click"); })
      .catch(() => UI.toast("Copy was blocked. Select the message and copy it.", { type: "warn" }));
  });
  document.addEventListener("input", e => {
    if (!e.target.closest("#checkoutForm")) return;
    if (e.target.getAttribute("aria-invalid") === "true") showError(e.target.name, "");
  });

  window.Checkout = { open, message, normPhone };
})();
