/* =====================================================================
   GREEN KETHA — intro.js
   The logo builds itself, then pops into the page.

   0. "Tap to open": a green seed waits in the middle of a white screen.
      That tap is what lets the browser play sound, so everything after it
      has sound. The seed then drops into place.
   1. Lines fly in from the edges of the screen and meet at one point.
   2. A seed pops there, and the stem grows from it in a line, round the
      curve and up, while the inner swoosh sweeps the other way.
   3. The three leaves fly in from the left, the right and the top, each
      trailing a line, and snap onto the stem with a little burst.
   4. The finished leaf mark pops, slides left, and "Green" then "KETHA"
      rise letter by letter (like the jitter.video reference).
   5. The logo pops, its three pieces fly into the header, and the white
      opens out in a circle to show the shop. (Tapping again skips ahead.)

   The logo shapes come from the <symbol>s at the top of index.html, so the
   intro and the header always match.

   Sound: browsers never play sound before the visitor's first tap, which is
   why step 0 exists. Where the browser already allows sound (the installed
   app, regular visitors in Chrome, "Replay intro"), step 0 is skipped and
   the logo builds straight away with sound. If nobody taps within
   introAutoEnter seconds, it plays anyway, silently.
   Phones that support it give a small vibration on each pop.

   All times below are milliseconds from the tap.
   ===================================================================== */
(function () {
  const cfg = window.GK_CONFIG;
  const $ = s => document.querySelector(s);
  const NS = "http://www.w3.org/2000/svg";

  const T = {
    seed: 640,                  // lines meet, seed pops
    stem: 660, stemDur: 760,    // stem draws from the seed up to the fork
    sw: 780, swDur: 720,        // inner swoosh draws the other way
    fly: 560,                   // each leaf's flight
    bloom: 2020,                // finished mark pops
    shift: 2240, shiftDur: 720, // mark slides left
    green: 2420, ketha: 2800,   // letters rise
    ready: 3560,                // logo complete
    hold: 650                   // pause on the finished logo before it pops into the page
  };
  const LEAVES = [
    { cls: "p-ll", ax: 65, ay: 101, at: 1080, rot: -170, bend: .32, from: (w, h) => [-(w * .55 + 80), -h * .22] },
    { cls: "p-lr", ax: 69, ay: 103, at: 1240, rot: 160, bend: -.3, from: (w, h) => [w * .55 + 80, h * .16] },
    { cls: "p-lt", ax: 72, ay: 68, at: 1400, rot: -240, bend: .26, from: (w, h) => [w * .12, -(h * .55 + 70)] }
  ];
  // centre lines (in logo units) used to "draw" the stem and the swoosh
  const STEM_LINE = [[135.5, 211.6], [122.6, 211.7], [111.1, 210.4], [101, 207.3], [93, 203.6], [83.8, 197.6], [76.3, 190.7], [66.2, 176.4], [60.3, 160.1], [58.8, 147.2], [61.3, 117.4], [64.8, 104], [65.6, 94]];
  const SW_LINE = [[78.6, 113], [75.6, 133.2], [75.1, 143.5], [76, 151.8], [79.1, 162.2], [83.1, 170.5], [88, 177.6], [95.2, 185], [103.6, 191], [120.1, 197.7], [129.1, 198.9], [140.6, 198.2], [151.4, 195.9], [160, 192.4], [167.2, 188.3], [178.5, 179.5]];
  const SEED = [131.5, 211.6];
  const GREENS = ["#8cc152", "#b5d589", "#9bb984", "#d3e6b5"];
  const SHIFT = 51 / 298;       // the mark starts centred, then slides left by this much of the logo width

  let el, lk, mark, green, ketha, fx, opts = {}, template = null;
  let state = "idle", anims = [], timers = [], autoTimer = 0, gateTimer = 0, sways = [], parts = null, startedAt = 0;

  function seen() { try { return sessionStorage.getItem("gk-intro") === "1"; } catch (e) { return false; } }
  function markSeen() { try { sessionStorage.setItem("gk-intro", "1"); } catch (e) { /* ignore */ } }

  function mk(tag, attrs, parent) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  const play = (node, frames, o) => { const a = node.animate(frames, o); anims.push(a); return a; };
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const sfx = (ms, name, ...args) => later(ms, () => { if (Sound.running) Sound.play(name, ...args); });
  /* a short vibration on phones that support it (only after a tap, and only with sound on) */
  const buzz = ms => {
    try {
      const ua = navigator.userActivation;
      if (Sound.enabled && navigator.vibrate && (!ua || ua.hasBeenActive)) navigator.vibrate(ms);
    } catch (e) { /* ignore */ }
  };

  /* smooth path through points (Catmull-Rom as cubic Béziers) */
  function curve(P) {
    let d = `M${P[0][0]} ${P[0][1]}`;
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(i - 1, 0)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(i + 2, P.length - 1)];
      d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0]} ${p2[1]}`;
    }
    return d;
  }
  /* n+1 points spaced evenly along a quadratic curve, so a leaf and its trail move together */
  function alongCurve(p0, c, p1, n) {
    const N = 120, pts = [], len = [0];
    for (let i = 0; i <= N; i++) {
      const t = i / N, u = 1 - t;
      pts.push([u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]]);
      if (i) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    }
    const out = [];
    for (let k = 0; k <= n; k++) {
      const want = len[N] * k / n;
      let i = 1; while (i < N && len[i] < want) i++;
      const f = (want - len[i - 1]) / ((len[i] - len[i - 1]) || 1);
      out.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f]);
    }
    return out;
  }

  /* ---------- build the logo from the symbols in the page ---------- */
  function buildLogo() {
    const sym = id => document.getElementById(id);
    mark.innerHTML = ""; green.innerHTML = ""; ketha.innerHTML = "";
    green.setAttribute("viewBox", sym("gk-green").getAttribute("viewBox"));
    ketha.setAttribute("viewBox", sym("gk-ketha").getAttribute("viewBox"));
    const defs = mk("defs", {}, mark);
    const mask = (id, pts, w) => {
      const m = mk("mask", { id, maskUnits: "userSpaceOnUse", x: -40, y: -40, width: 280, height: 300 }, defs);
      return mk("path", { d: curve(pts), fill: "none", stroke: "#fff", "stroke-width": w, "stroke-linecap": "butt", "stroke-linejoin": "round", pathLength: 1, "stroke-dasharray": "1 2", "stroke-dashoffset": 0 }, m);
    };
    const parts = {};
    [...sym("gk-mark").children].forEach(p => {
      const c = p.cloneNode(true), cls = c.getAttribute("class");
      if (/p-l[lrt]/.test(cls)) { const g = mk("g", { class: "leaf" }, mark); g.appendChild(c); parts[cls] = g; }
      else { mark.appendChild(c); parts[cls] = c; }
    });
    parts.stemDraw = mask("gkiStem", STEM_LINE, 24);
    parts.swDraw = mask("gkiSw", SW_LINE, 18);
    parts.fxLayer = mk("g", {}, mark);
    const letters = (symId, into) => { const g = mk("g", { fill: "currentColor" }, into); return [...sym(symId).querySelectorAll("path")].map(p => g.appendChild(p.cloneNode(true))); };
    parts.green = letters("gk-green", green);
    parts.ketha = letters("gk-ketha", ketha);
    return parts;
  }

  /* ---------- run ---------- */
  function run(o = {}) {
    opts = o;
    el = $("#intro");
    if (!el) { reveal(); done(); return; }
    if (!template) template = el.cloneNode(true);
    if (!cfg.introEveryVisit && seen() && !o.replay) { el.remove(); reveal(); done(); return; }
    lk = $("#lk"); mark = $("#lkMark"); green = $("#lkGreen"); ketha = $("#lkKetha"); fx = $("#introFx");
    state = "gate"; anims = []; timers = []; sways = [];

    el.addEventListener("click", onTap);
    el.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onTap(); } });
    document.addEventListener("keydown", onEsc);
    $("#introSound").addEventListener("click", e => {
      e.stopPropagation();
      Sound.unlock(); Sound.set(!Sound.enabled); syncSoundLabel();
    });
    syncSoundLabel();
    setTimeout(() => el && el.focus({ preventScroll: true }), 50);
    parts = buildLogo();

    // 0. wait for the tap, unless the browser already allows sound
    Sound.canAutoplay().then(ok => { if (ok) start("auto"); });
    gateTimer = setTimeout(() => start("timeout"), Math.max(3, Number(cfg.introAutoEnter) || 8) * 1000);
  }
  function onEsc(e) { if (e.key === "Escape") enter(); }
  function onTap() {
    if (state === "gate") start("tap");
    else if (performance.now() - startedAt > 700) enter();   // a second tap skips ahead
  }

  /* the tap (or the browser's permission) starts the show */
  function start(how) {
    if (state !== "gate") return;
    state = "building"; startedAt = performance.now();
    clearTimeout(gateTimer);
    if (how === "tap") { Sound.unlock(); buzz(8); }
    if (how !== "timeout") Sound.play("plant");
    el.classList.remove("gate");
    el.setAttribute("aria-label", "Skip intro");
    if (FX.reduce) {
      if (how !== "timeout") Sound.play("bloom");
      lk.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500 });
      later(900, () => ready(parts));
      return;
    }
    build(parts);
  }

  function syncSoundLabel() {
    const b = $("#introSound"); if (!b) return;
    b.querySelector("span").textContent = Sound.enabled ? "Sound on" : "Sound off";
    b.querySelector("use").setAttribute("href", Sound.enabled ? "#i-sound" : "#i-mute");
  }

  function build(P) {
    const box = lk.getBoundingClientRect();           // measured before anything moves
    const ppu = box.width / 298, shift = box.width * SHIFT;
    const scr = (x, y) => [box.left + shift + x * ppu, box.top + y * ppu];
    const W = innerWidth, H = innerHeight;

    // the mark starts centred; the whole logo slides left later
    play(lk, [{ transform: `translateX(${shift}px)` }, { transform: "none" }],
      { delay: T.shift, duration: T.shiftDur, easing: "cubic-bezier(.7,0,.2,1)", fill: "both" });

    // 0. the waiting seed drops into place
    const seed = scr(...SEED), far = Math.hypot(W, H) * .6;
    const gs = $("#gateSeed");
    if (gs) {
      const g = gs.getBoundingClientRect(), dx = seed[0] - (g.left + g.width / 2), dy = seed[1] - (g.top + g.height / 2);
      play(gs, [
        { transform: "translate(0px,0px) scale(1)" },
        { transform: "translate(0px,0px) scale(.65)", offset: .1 },
        { transform: `translate(${(dx * .45).toFixed(1)}px, ${(dy * .45 - 46).toFixed(1)}px) scale(1.15)`, offset: .45 },
        { transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(.75)`, offset: .97 },
        { transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(0)` }
      ], { duration: T.seed, easing: "cubic-bezier(.45,0,.55,1)", fill: "forwards" });
    }

    // 1. lines fly in from the edges and meet at the seed
    [-168, -126, -80, -34, 16, 64, 130].forEach((deg, i) => {
      const a = (deg + (Math.random() - .5) * 14) * Math.PI / 180, len = far * (.8 + Math.random() * .3);
      const x0 = seed[0] + Math.cos(a) * len, y0 = seed[1] + Math.sin(a) * len;
      const line = mk("path", {
        d: `M${x0.toFixed(1)} ${y0.toFixed(1)}L${seed[0].toFixed(1)} ${seed[1].toFixed(1)}`, fill: "none",
        stroke: i === 3 ? "#000" : GREENS[i % 3], "stroke-width": i === 3 ? 1.4 : 2 + (i % 3) * .7,
        "stroke-linecap": "round", pathLength: 1, "stroke-dasharray": ".34 2", "stroke-dashoffset": ".34"
      }, fx);
      const dur = 420 + (i * 67) % 230, start = T.seed - dur * .8;
      play(line, [
        { strokeDashoffset: .34, easing: "cubic-bezier(.55,0,.9,.5)" },
        { strokeDashoffset: -.66, offset: .8 },
        { strokeDashoffset: -1 }
      ], { delay: start, duration: dur, fill: "both" });
      sfx(start, "streak", Math.max(-1, Math.min(1, Math.cos(a))) * .85, dur / 1000);
    });

    // 2. the seed pops, then the stem and swoosh draw themselves
    const L = P.fxLayer;
    const dot = mk("circle", { cx: SEED[0], cy: SEED[1], r: 5.5, fill: "#8cc152" }, L);
    dot.style.transformBox = "fill-box"; dot.style.transformOrigin = "center";
    play(dot, [{ transform: "scale(0)" }, { transform: "scale(1.7)", offset: .25 }, { transform: "scale(1)", offset: .5 }, { transform: "scale(0)" }],
      { delay: T.seed, duration: 620, easing: "ease-out", fill: "both" });
    const ring = mk("circle", { cx: SEED[0], cy: SEED[1], r: 6, fill: "none", stroke: "#8cc152", "stroke-width": 1.2, "vector-effect": "non-scaling-stroke" }, L);
    ring.style.transformBox = "fill-box"; ring.style.transformOrigin = "center";
    play(ring, [{ transform: "scale(.4)", opacity: 0 }, { transform: "scale(.4)", opacity: 1, offset: .01 }, { transform: "scale(5)", opacity: 0 }],
      { delay: T.seed, duration: 700, easing: "cubic-bezier(.2,.7,.3,1)", fill: "both" });
    sfx(T.seed, "seed");
    later(T.seed, () => buzz(14));

    P["p-stem"].setAttribute("mask", "url(#gkiStem)");
    P["p-sw"].setAttribute("mask", "url(#gkiSw)");
    play(P.stemDraw, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { delay: T.stem, duration: T.stemDur, easing: "cubic-bezier(.4,0,.2,1)", fill: "both" });
    play(P.swDraw, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { delay: T.sw, duration: T.swDur, easing: "cubic-bezier(.4,0,.2,1)", fill: "both" });
    sfx(T.stem, "grow", (T.sw + T.swDur - T.stem) / 1000);

    // 3. leaves fly in along a curve, trailing a line, and snap on
    LEAVES.forEach((f, i) => {
      const g = P[f.cls];
      g.style.transformOrigin = `${f.ax}px ${f.ay}px`;
      const [fx0, fy0] = f.from(W, H);                       // start, in screen px from the attach point
      const len = Math.hypot(fx0, fy0), nx = -fy0 / len, ny = fx0 / len;
      const c = [fx0 / 2 + nx * len * f.bend, fy0 / 2 + ny * len * f.bend];
      const pts = alongCurve([fx0, fy0], c, [0, 0], 24);
      play(g, pts.map(([x, y], k) => {
        const t = k / 24;
        return {
          transform: `translate(${(x / ppu).toFixed(2)}px, ${(y / ppu).toFixed(2)}px) rotate(${(f.rot * (1 - t)).toFixed(1)}deg) scale(${(.45 + .55 * t).toFixed(3)})`,
          opacity: Math.min(1, t * 7)
        };
      }), { delay: f.at, duration: T.fly, easing: "cubic-bezier(.3,.55,.15,1)", fill: "both" });
      // wobble as it attaches
      play(g, [
        { transform: "rotate(0deg) scale(1)" }, { transform: `rotate(${i === 1 ? -9 : 9}deg) scale(1.07)`, offset: .3 },
        { transform: `rotate(${i === 1 ? 4 : -4}deg) scale(.98)`, offset: .62 }, { transform: "rotate(0deg) scale(1)" }
      ], { delay: f.at + T.fly, duration: 560, easing: "ease-out" });

      // the trail
      const a = scr(f.ax, f.ay);
      const trail = mk("path", {
        d: `M${(a[0] + fx0).toFixed(1)} ${(a[1] + fy0).toFixed(1)}Q${(a[0] + c[0]).toFixed(1)} ${(a[1] + c[1]).toFixed(1)} ${a[0].toFixed(1)} ${a[1].toFixed(1)}`,
        fill: "none", stroke: i === 2 ? "#d3e6b5" : "#b5d589", "stroke-width": 2.4, "stroke-linecap": "round",
        pathLength: 1, "stroke-dasharray": ".4 2", "stroke-dashoffset": ".4"
      }, fx);
      play(trail, [{ strokeDashoffset: .4 }, { strokeDashoffset: -.6 }], { delay: f.at, duration: T.fly, easing: "cubic-bezier(.3,.55,.15,1)", fill: "both" });
      play(trail, [{ strokeDashoffset: -.6 }, { strokeDashoffset: -1 }], { delay: f.at + T.fly, duration: 200, easing: "ease-in", fill: "forwards" });

      // a little burst where it lands
      for (let k = 0; k < 7; k++) {
        const ang = (k / 7) * Math.PI * 2 + i, d = 12 + (k * 5) % 13;
        const s = mk("circle", { cx: f.ax, cy: f.ay, r: 1.2 + (k % 3) * .7, fill: GREENS[(k + i) % 4] }, L);
        play(s, [
          { transform: "translate(0px,0px)", opacity: 0 }, { transform: "translate(0px,0px)", opacity: 1, offset: .01 },
          { transform: `translate(${(Math.cos(ang) * d).toFixed(1)}px, ${(Math.sin(ang) * d).toFixed(1)}px)`, opacity: 0 }
        ], { delay: f.at + T.fly - 20, duration: 560, easing: "cubic-bezier(.2,.7,.3,1)", fill: "both" });
      }
      const pan = i === 0 ? -.7 : i === 1 ? .7 : 0;
      sfx(f.at, "flight", pan, T.fly / 1000);
      sfx(f.at + T.fly - 30, "attach", i, pan * .5);
      later(f.at + T.fly - 30, () => buzz(6));
    });

    // 4. the finished mark pops, slides left, and the name rises
    play(mark, [{ transform: "scale(1)" }, { transform: "scale(1.08)", offset: .32 }, { transform: "scale(.97)", offset: .68 }, { transform: "scale(1)" }],
      { delay: T.bloom, duration: 520, easing: "ease-out" });
    sfx(T.bloom, "bloom");
    later(T.bloom, () => buzz(12));
    P.green.forEach((p, i) => play(p, [{ transform: "translateY(58px)" }, { transform: "none" }],
      { delay: T.green + i * 60, duration: 640, easing: "cubic-bezier(.2,.85,.25,1)", fill: "both" }));
    P.ketha.forEach((p, i) => play(p, [{ transform: "translateY(22px)" }, { transform: "none" }],
      { delay: T.ketha + i * 45, duration: 520, easing: "cubic-bezier(.2,.85,.25,1)", fill: "both" }));
    sfx(T.green, "type");

    later(T.ready, () => ready(P));
  }

  /* the logo is complete: clean up, let the leaves sway, then pop into the page */
  function ready(P) {
    if (state !== "building") return;
    state = "ready";
    finishBuild(P);
    if (!FX.reduce) {
      LEAVES.forEach((f, i) => {
        const g = P[f.cls]; g.style.transformOrigin = `${f.ax}px ${f.ay}px`;
        sways.push(g.animate([{ transform: "rotate(0deg)" }, { transform: `rotate(${i === 1 ? -2.5 : 2.5}deg)` }],
          { duration: 1700 + i * 350, iterations: Infinity, direction: "alternate", easing: "ease-in-out" }));
      });
    }
    autoTimer = setTimeout(enter, FX.reduce ? 1200 : T.hold);
  }
  /* jump straight to the finished logo (used when tapping early) */
  function finishBuild(P) {
    timers.forEach(clearTimeout); timers = [];
    anims.forEach(a => { try { a.cancel(); } catch (e) { /* ignore */ } }); anims = [];
    fx.innerHTML = "";
    el.classList.remove("gate");
    const gate = el.querySelector(".intro-gate"); if (gate) gate.remove();
    const pp = P || parts;
    pp["p-stem"].removeAttribute("mask"); pp["p-sw"].removeAttribute("mask");
    mark.querySelectorAll("defs, circle").forEach(n => n.remove());
  }

  /* ---------- tap: the logo pops off into the header ---------- */
  function enter() {
    if (state !== "gate" && state !== "building" && state !== "ready") return;
    state = "leaving";
    clearTimeout(autoTimer); clearTimeout(gateTimer);
    finishBuild();
    sways.forEach(a => a.cancel()); sways = [];
    markSeen();
    document.removeEventListener("keydown", onEsc);
    el.classList.add("leaving");
    Sound.unlock();
    Sound.play("popoff");
    later(90, () => buzz(16));

    if (FX.reduce) {
      reveal();
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: "forwards" }).onfinish = finish;
      return;
    }
    const hb = $("#hdrBrand");
    const pairs = [[mark, hb && hb.querySelector(".b-mark")], [green, hb && hb.querySelector(".b-green")], [ketha, hb && hb.querySelector(".b-ketha")]];
    const m = mark.getBoundingClientRect(), cx = m.left + m.width * .45, cy = m.top + m.height * .5;

    // pop
    lk.animate([{ transform: "scale(1)" }, { transform: "scale(.93)", offset: .25 }, { transform: "scale(1.07)", offset: .6 }, { transform: "scale(1)" }],
      { duration: 380, easing: "ease-out" });
    burst(cx, cy, m.width);

    // fly each piece to its place in the header
    el.classList.add("flying");
    pairs.forEach(([from, to], i) => {
      const a = from.getBoundingClientRect();
      if (!to || !a.width) { from.animate([{ opacity: 1 }, { opacity: 0 }], { delay: 200, duration: 400, fill: "forwards" }); return; }
      const b = to.getBoundingClientRect(), s = b.width / a.width;
      const dx = (b.left + b.width / 2) - (a.left + a.width / 2), dy = (b.top + b.height / 2) - (a.top + a.height / 2);
      from.style.transformOrigin = "50% 50%";
      from.animate([
        { transform: "translate(0,0) rotate(0deg) scale(1)" },
        { transform: `translate(${dx * .42}px, ${dy * .42 - 36}px) rotate(${i ? 0 : -10}deg) scale(${(1 + s) / 2 * 1.05})`, offset: .5 },
        { transform: `translate(${dx}px, ${dy}px) rotate(0deg) scale(${s})` }
      ], { delay: 230 + i * 40, duration: 820, easing: "cubic-bezier(.6,0,.2,1)", fill: "both" });
    });

    // open the white from the logo outwards
    const hole = $("#introHole"), D = 2 * Math.max(Math.hypot(cx, cy), Math.hypot(innerWidth - cx, cy), Math.hypot(cx, innerHeight - cy), Math.hypot(innerWidth - cx, innerHeight - cy)) + 40;
    hole.style.left = cx + "px"; hole.style.top = cy + "px";
    hole.animate([{ width: "0px", height: "0px" }, { width: D + "px", height: D + "px" }],
      { delay: 300, duration: 950, easing: "cubic-bezier(.65,0,.25,1)", fill: "forwards" });
    setTimeout(reveal, 340);
    setTimeout(finish, 1140);
  }

  /* sparks when the logo pops */
  function burst(cx, cy, size) {
    const ring = mk("circle", { cx, cy, r: size * .28, fill: "none", stroke: "#b5d589", "stroke-width": 2 }, fx);
    ring.style.transformBox = "fill-box"; ring.style.transformOrigin = "center";
    ring.animate([{ transform: "scale(.6)", opacity: 0 }, { transform: "scale(.6)", opacity: .9, offset: .01 }, { transform: "scale(2.6)", opacity: 0 }],
      { delay: 90, duration: 620, easing: "cubic-bezier(.2,.7,.3,1)", fill: "both" });
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2 + Math.random() * .3, d = size * (.45 + Math.random() * .5);
      const s = mk("circle", { cx, cy, r: 2 + Math.random() * 3.5, fill: k % 5 === 0 ? "#000" : GREENS[k % 4] }, fx);
      s.animate([
        { transform: "translate(0px,0px)", opacity: 0 }, { transform: "translate(0px,0px)", opacity: 1, offset: .01 },
        { transform: `translate(${(Math.cos(a) * d * .8).toFixed(1)}px, ${(Math.sin(a) * d * .8).toFixed(1)}px)`, opacity: 1, offset: .55 },
        { transform: `translate(${(Math.cos(a) * d).toFixed(1)}px, ${(Math.sin(a) * d + 26).toFixed(1)}px)`, opacity: 0 }
      ], { delay: 90, duration: 760, easing: "cubic-bezier(.2,.7,.3,1)", fill: "both" });
    }
  }

  function finish() {
    if (state === "done") return;
    state = "done";
    if (el) el.remove();
    done();
  }
  function reveal() {
    document.body.classList.add("is-ready");
    opts.onReveal && opts.onReveal();
  }
  function done() {
    document.body.classList.remove("is-intro");
    opts.onDone && opts.onDone();
  }

  /* play it again (after a tap, so the sound is unlocked) */
  function replay() {
    if (state !== "done" || !template) return;
    window.scrollTo(0, 0);
    document.body.classList.add("is-intro");
    document.body.classList.remove("is-ready");
    document.body.insertBefore(template.cloneNode(true), document.querySelector(".skip"));
    Sound.unlock();
    run(Object.assign({}, opts, { replay: true }));
  }

  window.Intro = { run, replay };
})();
