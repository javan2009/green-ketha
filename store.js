/* =====================================================================
   GREEN KETHA — store.js
   One data layer for the shop and the dashboard.

   Firebase mode   when js/config.js has a Firebase config: products, orders
                   and reviews live in Firestore and update in real time.
   Demo mode       otherwise: data lives in this browser (localStorage), and
                   changes made in the dashboard tab show up in the shop tab.
   ===================================================================== */
(function () {
  const cfg = window.GK_CONFIG, data = window.GK_DATA;
  const K = { over: "gk-product-overrides", added: "gk-products-added", orders: "gk-orders", reviews: "gk-reviews" };
  const subs = new Set(), orderSubs = new Set();
  let mode = "local", db = null, fb = null, ready = false, seeded = true;
  let products = [], userReviews = [], orders = [], ordersListening = false;

  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  const emit = () => subs.forEach(f => { try { f(); } catch (e) { console.error(e); } });
  const emitOrders = () => orderSubs.forEach(f => { try { f(orders); } catch (e) { console.error(e); } });
  const toISO = ts => ts && ts.toDate ? ts.toDate().toISOString() : (ts || new Date().toISOString());

  function normalize(p) {
    const out = Object.assign({ active: true, capacity: 50, tags: [], hue: "#a9d86e", image: "assets/img/products/seeds.jpg", unit: "each", category: "supplies" }, p);
    out.price = Math.max(0, Number(out.price) || 0);
    out.stock = Math.max(0, Math.floor(Number(out.stock) || 0));
    out.capacity = Math.max(1, Number(out.capacity) || 50);
    return out;
  }

  /* ---------------- demo (local) mode ---------------- */
  function localProducts() {
    const over = ls.get(K.over, {});
    const added = ls.get(K.added, []);
    return data.products.concat(added).map(p => normalize(Object.assign({}, p, over[p.id] || {})));
  }
  function loadLocal() {
    products = localProducts();
    userReviews = ls.get(K.reviews, []);
    orders = ls.get(K.orders, []);
  }
  function hasFirebase() { const f = cfg.firebase || {}; return !!(f.apiKey && f.projectId && f.appId); }
  function script(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src; s.async = true; s.onload = resolve;
      s.onerror = () => reject(new Error("Could not load " + src));
      document.head.appendChild(s);
    });
  }

  /* ---------------- start up ---------------- */
  async function init(opts = {}) {
    if (hasFirebase()) {
      try {
        const base = `https://www.gstatic.com/firebasejs/${cfg.firebaseSdkVersion || "10.12.2"}/`;
        await script(base + "firebase-app-compat.js");
        await Promise.all([
          script(base + "firebase-firestore-compat.js"),
          opts.auth ? script(base + "firebase-auth-compat.js") : null
        ].filter(Boolean));
        fb = window.firebase;
        if (!fb.apps.length) fb.initializeApp(cfg.firebase);
        db = fb.firestore();
        mode = "firebase";

        await new Promise(resolve => {
          let first = true;
          db.collection("products").onSnapshot(snap => {
            seeded = !snap.empty;
            // Until you upload products from the dashboard, the shop shows the sample catalogue.
            products = snap.empty ? data.products.map(normalize)
              : snap.docs.map(d => normalize(Object.assign({ id: d.id }, d.data())));
            emit();
            if (first) { first = false; resolve(); }
          }, err => {
            console.warn("[Green Ketha] Could not read products. Check firebase/firestore.rules.", err);
            if (first) { first = false; mode = "local"; loadLocal(); resolve(); }
          });
        });

        if (mode === "firebase") {
          db.collection("reviews").orderBy("createdAt", "desc").limit(300).onSnapshot(snap => {
            userReviews = snap.docs.map(d => {
              const r = d.data({ serverTimestamps: "estimate" });
              return Object.assign({}, r, { id: d.id, date: toISO(r.createdAt) });
            });
            emit();
          }, err => console.warn("[Green Ketha] Could not read reviews.", err));
        }
        ready = true;
        emit();
        return mode;
      } catch (e) {
        console.warn("[Green Ketha] Firebase unavailable, running in demo mode.", e);
        mode = "local";
      }
    }

    loadLocal();
    ready = true;
    // keep tabs in sync: the dashboard in one tab updates the shop in another
    window.addEventListener("storage", e => {
      if (!e.key || [K.over, K.added, K.orders, K.reviews].indexOf(e.key) === -1) return;
      loadLocal(); emit(); emitOrders();
    });
    emit();
    return mode;
  }

  /* ---------------- reads ---------------- */
  const product = id => products.find(p => p.id === id);
  function reviewsFor(id) {
    return data.reviews.filter(r => r.productId === id)
      .concat(userReviews.filter(r => r.productId === id))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }
  function allReviews() {
    return userReviews.map(r => Object.assign({ mine: true }, r)).concat(data.reviews)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }
  function customers() {
    const map = new Map();
    orders.forEach(o => {
      const c = o.customer || {}, key = c.phone || c.name || o.id;
      const cur = map.get(key) || { name: c.name, phone: c.phone, city: c.city, district: c.district, orders: 0, spent: 0, last: "" };
      cur.orders += 1;
      if (o.status !== "cancelled") cur.spent += Number(o.total) || 0;
      if (!cur.last || String(o.createdAt) > cur.last) { cur.last = String(o.createdAt); cur.name = c.name; cur.city = c.city; cur.district = c.district; }
      map.set(key, cur);
    });
    return [...map.values()].sort((a, b) => b.last.localeCompare(a.last));
  }

  /* ---------------- writes: customers ---------------- */
  async function addReview(r) {
    const review = {
      productId: String(r.productId), name: String(r.name).slice(0, 40),
      rating: Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5))), text: String(r.text).slice(0, 600)
    };
    if (mode === "firebase") {
      await db.collection("reviews").add(Object.assign({}, review, { createdAt: fb.firestore.FieldValue.serverTimestamp() }));
      return;
    }
    const saved = Object.assign({ id: "r" + Date.now().toString(36), date: new Date().toISOString() }, review);
    userReviews.unshift(saved);
    ls.set(K.reviews, userReviews);
    emit();
  }

  async function createOrder(order) {
    if (mode === "firebase") {
      const doc = Object.assign({}, order, { createdAt: fb.firestore.FieldValue.serverTimestamp() });
      await db.collection("orders").doc(order.id).set(doc);
      return order.id;
    }
    orders = ls.get(K.orders, []);
    orders.unshift(order);
    ls.set(K.orders, orders);
    emitOrders();
    return order.id;
  }

  /* ---------------- writes: dashboard ---------------- */
  async function updateProduct(id, patch) {
    const clean = Object.assign({}, patch);
    if ("price" in clean) clean.price = Math.max(0, Number(clean.price) || 0);
    if ("stock" in clean) clean.stock = Math.max(0, Math.floor(Number(clean.stock) || 0));
    if (mode === "firebase") { await db.collection("products").doc(id).set(clean, { merge: true }); return; }
    const added = ls.get(K.added, []);
    const i = added.findIndex(p => p.id === id);
    if (i > -1) { added[i] = Object.assign({}, added[i], clean); ls.set(K.added, added); }
    else { const over = ls.get(K.over, {}); over[id] = Object.assign({}, over[id], clean); ls.set(K.over, over); }
    products = localProducts();
    emit();
  }

  async function addProduct(p) {
    const base = String(p.name || "item").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "item";
    let id = base, n = 2;
    while (product(id)) id = base + "-" + n++;
    const item = normalize(Object.assign({}, p, { id }));
    if (mode === "firebase") { await db.collection("products").doc(id).set(item); return id; }
    const added = ls.get(K.added, []); added.push(item); ls.set(K.added, added);
    products = localProducts(); emit();
    return id;
  }

  async function seed() {
    if (mode !== "firebase") return;
    const batch = db.batch();
    data.products.forEach(p => batch.set(db.collection("products").doc(p.id), normalize(p)));
    await batch.commit();
  }

  function listenOrders(cb) {
    orderSubs.add(cb);
    if (mode === "firebase") {
      if (!ordersListening) {
        ordersListening = true;
        db.collection("orders").orderBy("createdAt", "desc").limit(500).onSnapshot(snap => {
          orders = snap.docs.map(d => {
            const o = d.data({ serverTimestamps: "estimate" });
            return Object.assign({}, o, { id: d.id, createdAt: toISO(o.createdAt) });
          });
          emitOrders();
        }, err => console.warn("[Green Ketha] Could not read orders (are you signed in as an admin?)", err));
      }
    } else {
      cb(orders);
    }
    return () => orderSubs.delete(cb);
  }

  /* Confirming an order takes its items out of stock (once).
     Cancelling a confirmed order puts them back. */
  const TAKES_STOCK = ["confirmed", "shipped", "delivered"];
  async function setOrderStatus(id, status) {
    if (mode === "firebase") {
      const oref = db.collection("orders").doc(id);
      await db.runTransaction(async tx => {
        const osnap = await tx.get(oref);
        if (!osnap.exists) return;
        const o = osnap.data();
        const take = TAKES_STOCK.includes(status) && !o.stockApplied;
        const give = status === "cancelled" && o.stockApplied;
        const refs = (take || give) ? o.items.map(i => db.collection("products").doc(i.id)) : [];
        const snaps = await Promise.all(refs.map(r => tx.get(r)));
        snaps.forEach((s, i) => {
          if (!s.exists) return;
          const cur = Number(s.data().stock) || 0, q = Number(o.items[i].qty) || 0;
          tx.update(refs[i], { stock: Math.max(0, take ? cur - q : cur + q) });
        });
        const patch = { status };
        if (take) patch.stockApplied = true;
        if (give) patch.stockApplied = false;
        tx.update(oref, patch);
      });
      return;
    }
    orders = ls.get(K.orders, []);
    const o = orders.find(x => x.id === id);
    if (!o) return;
    const take = TAKES_STOCK.includes(status) && !o.stockApplied;
    const give = status === "cancelled" && o.stockApplied;
    if (take || give) {
      const over = ls.get(K.over, {}), added = ls.get(K.added, []);
      o.items.forEach(item => {
        const p = product(item.id); if (!p) return;
        const next = Math.max(0, take ? p.stock - item.qty : p.stock + item.qty);
        const ai = added.findIndex(a => a.id === item.id);
        if (ai > -1) added[ai].stock = next; else over[item.id] = Object.assign({}, over[item.id], { stock: next });
      });
      ls.set(K.over, over); ls.set(K.added, added);
      o.stockApplied = take ? true : false;
    }
    o.status = status;
    ls.set(K.orders, orders);
    products = localProducts();
    emit(); emitOrders();
  }

  async function deleteReview(id) {
    if (mode === "firebase") { await db.collection("reviews").doc(id).delete(); return; }
    userReviews = userReviews.filter(r => r.id !== id);
    ls.set(K.reviews, userReviews); emit();
  }

  /* ---------------- dashboard sign-in ---------------- */
  async function signIn(email, password) {
    if (mode !== "firebase") throw new Error("Firebase is not connected.");
    const cred = await fb.auth().signInWithEmailAndPassword(email, password);
    return cred.user;
  }
  async function isAdmin(uid) {
    if (mode !== "firebase") return false;
    try { const s = await db.collection("admins").doc(uid).get(); return s.exists; } catch (e) { return false; }
  }
  function onAuth(cb) { if (mode === "firebase" && fb.auth) return fb.auth().onAuthStateChanged(cb); cb(null); return () => {}; }
  function signOut() { if (mode === "firebase" && fb.auth) return fb.auth().signOut(); return Promise.resolve(); }

  window.Store = {
    init, product, reviewsFor, allReviews, customers,
    products: () => products,
    orders: () => orders,
    get mode() { return mode; },
    get ready() { return ready; },
    get seeded() { return seeded; },
    onChange(fn) { subs.add(fn); return () => subs.delete(fn); },
    addReview, createOrder, updateProduct, addProduct, seed, listenOrders, setOrderStatus, deleteReview,
    signIn, signOut, onAuth, isAdmin
  };
})();
