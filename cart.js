/* =====================================================================
   GREEN KETHA — cart.js
   The basket. Kept in this browser, never more than the stock allows.
   ===================================================================== */
(function () {
  const KEY = "gk-cart";
  const subs = new Set();
  let items = load();

  function load() { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) { /* storage blocked */ }
    subs.forEach(f => { try { f(items); } catch (e) { console.error(e); } });
  }

  function add(id, qty = 1) {
    const p = Store.product(id);
    if (!p) return { ok: false, reason: "missing" };
    const line = items.find(i => i.id === id);
    const cur = line ? line.qty : 0;
    const next = Math.min(p.stock, cur + qty);
    if (next <= cur) return { ok: false, reason: p.stock === 0 ? "out" : "max", max: p.stock };
    if (line) line.qty = next; else items.push({ id, qty: next });
    save();
    return { ok: true, qty: next, added: next - cur, capped: next < cur + qty };
  }

  function set(id, qty) {
    const p = Store.product(id);
    const max = p ? p.stock : 0;
    const q = Math.max(0, Math.min(max, Math.floor(qty)));
    if (q === 0) { remove(id); return 0; }
    const line = items.find(i => i.id === id);
    if (line) line.qty = q; else items.push({ id, qty: q });
    save();
    return q;
  }

  function remove(id) { items = items.filter(i => i.id !== id); save(); }
  function clear() { items = []; save(); }

  function lines() {
    return items.map(i => {
      const p = Store.product(i.id);
      return p ? { id: i.id, qty: i.qty, product: p, total: p.price * i.qty } : null;
    }).filter(Boolean);
  }
  const count = () => lines().reduce((a, l) => a + l.qty, 0);
  const qtyOf = id => (items.find(i => i.id === id) || {}).qty || 0;

  function totals() {
    const cfg = window.GK_CONFIG;
    const sub = lines().reduce((a, l) => a + l.total, 0);
    const free = cfg.freeDeliveryOver > 0 && sub >= cfg.freeDeliveryOver;
    const delivery = sub === 0 || free ? 0 : cfg.deliveryFee;
    return { sub, delivery, total: sub + delivery };
  }

  /* When stock changes (another order, the dashboard), trim the basket to fit. */
  function reconcile() {
    if (!Store.ready) return [];
    const changed = [];
    items = items.filter(i => {
      const p = Store.product(i.id);
      if (!p || p.active === false || p.stock <= 0) { changed.push(i.id); return false; }
      if (i.qty > p.stock) { i.qty = p.stock; changed.push(i.id); }
      return true;
    });
    if (changed.length) save();
    return changed;
  }

  // another tab changed the basket
  window.addEventListener("storage", e => { if (e.key === KEY) { items = load(); subs.forEach(f => f(items)); } });

  window.Cart = { add, set, remove, clear, lines, count, qtyOf, totals, reconcile, onChange: f => subs.add(f) };
})();
