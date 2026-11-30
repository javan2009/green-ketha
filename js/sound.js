/* =====================================================================
   GREEN KETHA — sound.js
   Every sound is made live with the Web Audio API, so there are no audio
   files to host. Each recipe in SFX below is a few lines: change the
   numbers to change the sound.

   Browsers block sound until the visitor taps or clicks once, so the
   intro opens on "Tap to open" and that tap starts the animation with
   sound. Where the browser already allows sound (installed app, regular
   visitors in Chrome), canAutoplay() says so and the intro skips the tap.
   The intro's sounds are "plant" to "popoff" below, in playing order.

   Sound.play("add")      play a named sound
   Sound.set(false)       mute (remembered in this browser)
   ===================================================================== */
(function () {
  const KEY = "gk-sound";
  let ctx = null, master = null, send = null, noiseBuf = null;
  let enabled = readPref();

  function readPref() { try { return localStorage.getItem(KEY) !== "off"; } catch (e) { return true; } }
  function savePref() { try { localStorage.setItem(KEY, enabled ? "on" : "off"); } catch (e) { /* storage blocked */ } }
  function reflect() { document.documentElement.classList.toggle("sound-off", !enabled); }
  reflect();

  function build() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ctx = new AC(); } catch (e) { return false; }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 4;
    master = ctx.createGain(); master.gain.value = enabled ? 0.8 : 0;
    master.connect(comp); comp.connect(ctx.destination);
    const verb = ctx.createConvolver(); verb.buffer = impulse(2.6, 2.8);
    send = ctx.createGain();
    const ret = ctx.createGain(); ret.gain.value = 0.3;
    send.connect(verb); verb.connect(ret); ret.connect(master);
    noiseBuf = makeNoise();
    return true;
  }
  /* Call from a click or tap. */
  function unlock() {
    // iPhone: play like media, so the sound still plays when the silent switch is on (iOS 17+)
    try { if (navigator.audioSession && enabled) navigator.audioSession.type = "playback"; } catch (e) { /* ignore */ }
    if (!build()) return false;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return true;
  }
  /* Try to start without a tap. Returns true only if the browser allowed it. */
  function tryAutoplay() {
    if (!build()) return false;
    if (ctx.state === "running") return true;
    try { ctx.resume().catch(() => {}); } catch (e) { /* ignore */ }
    return ctx.state === "running";
  }
  /* Ask the browser whether sound may play before any tap (installed app, regular
     visitors in Chrome, sound already unlocked). Resolves true or false within ~0.3 s. */
  function canAutoplay(wait = 300) {
    try {
      const policy = navigator.getAutoplayPolicy && navigator.getAutoplayPolicy("audiocontext");
      if (policy === "disallowed" || policy === "allowed-muted") return Promise.resolve(false);
    } catch (e) { /* not supported */ }
    if (!build()) return Promise.resolve(false);
    if (ctx.state === "running") return Promise.resolve(true);
    return new Promise(res => {
      let settled = false;
      const end = v => { if (!settled) { settled = true; res(v); } };
      try { ctx.resume().then(() => end(ctx.state === "running"), () => end(false)); } catch (e) { end(false); }
      setTimeout(() => end(ctx.state === "running"), wait);
    });
  }
  const running = () => ctx && ctx.state === "running";

  function impulse(seconds, decay) {
    const len = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
    return buf;
  }
  function makeNoise() {
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }
  const live = () => enabled && ctx && ctx.state !== "closed";

  /* route a voice: optional stereo pan (number or curve) and reverb send */
  function route(node, t, dur, pan, rev) {
    let out = node;
    if (pan !== undefined && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      if (Array.isArray(pan)) p.pan.setValueCurveAtTime(new Float32Array(pan), t, dur);
      else p.pan.value = pan;
      node.connect(p); out = p;
    }
    out.connect(master);
    if (rev) { const g = ctx.createGain(); g.gain.value = rev; out.connect(g); g.connect(send); }
  }

  function tone({ type = "sine", f = 440, f2 = 0, at = 0, dur = .2, vol = .2, attack = .005, pan, rev = 0 } = {}) {
    if (!live()) return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(f2, 1), t + dur);
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); route(g, t, dur, pan, rev);
    o.start(t); o.stop(t + dur + .05);
  }
  function noise({ at = 0, dur = .3, vol = .2, type = "bandpass", f = 1000, f2 = 0, q = 1, attack = .01, pan, rev = 0 } = {}) {
    if (!live()) return;
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true;
    fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(fl); fl.connect(g); route(g, t, dur, pan, rev);
    s.start(t); s.stop(t + dur + .05);
  }
  /* ---------------- recipes ---------------- */
  const SFX = {
    // intro 0: the visitor taps and the seed drops into place
    plant() {
      tone({ type: "sine", f: 880, f2: 1320, dur: .06, vol: .16, attack: .002 });
      tone({ type: "triangle", f: 440, f2: 400, dur: .12, vol: .08, attack: .002 });
      noise({ type: "bandpass", f: 3200, f2: 700, q: 1.6, at: .05, dur: .55, vol: .06, attack: .4, pan: [0, .25] });
    },
    // intro 1: a line streaking in from one side of the screen
    streak(pan = 0, sec = .5) {
      noise({ type: "bandpass", f: 700, f2: 4800, q: 2.4, dur: sec + .06, vol: .1, attack: sec * .8, pan: [pan, pan * .5, 0], rev: .35 });
    },
    // intro 2: the lines meet and a seed pops
    seed() {
      tone({ type: "sine", f: 320, f2: 1250, dur: .07, vol: .32, attack: .002 });          // bubble pop
      tone({ type: "sine", f: 150, f2: 48, at: .01, dur: .5, vol: .6, attack: .003 });     // soft thump
      noise({ type: "lowpass", f: 2600, f2: 300, dur: .1, vol: .14, attack: .001 });
      tone({ type: "sine", f: 1567.98, at: .05, dur: .7, vol: .035, rev: 1 });
    },
    // intro 3: the stem and the swoosh draw themselves, in opposite directions
    grow(sec = .9) {
      noise({ type: "bandpass", f: 420, f2: 2800, q: 4, dur: sec, vol: .12, attack: sec * .55, pan: [.5, 0, -.4], rev: .45 });
      noise({ type: "bandpass", f: 2600, f2: 650, q: 4, at: .1, dur: sec - .1, vol: .085, attack: sec * .5, pan: [-.5, 0, .4], rev: .45 });
      tone({ type: "sine", f: 196, f2: 392, dur: sec + .25, vol: .075, attack: sec * .6, rev: .6 });
    },
    // intro 4: a leaf flies in from its side
    flight(pan = 0, sec = .55) {
      noise({ type: "bandpass", f: 1400, f2: 5200, q: 1.3, dur: sec, vol: .085, attack: sec * .75, pan: [pan, pan * .45, 0], rev: .3 });
    },
    // intro 5: the leaf snaps on (a wooden note; each leaf is higher)
    attach(i = 0, pan = 0) {
      const f = [783.99, 987.77, 1174.66][i % 3];
      tone({ type: "sine", f, dur: .5, vol: .17, attack: .002, pan, rev: .6 });
      tone({ type: "sine", f: f * 4.01, dur: .07, vol: .04, attack: .001, pan });
      tone({ type: "triangle", f: f / 2, f2: f / 2 * .93, dur: .13, vol: .1, attack: .001, pan });
      noise({ type: "highpass", f: 5200, dur: .03, vol: .05, attack: .001, pan });
    },
    // intro 6: the finished logo pops, with a warm open chord
    bloom() {
      tone({ type: "sine", f: 112, f2: 44, dur: .85, vol: .6, attack: .004 });
      noise({ type: "lowpass", f: 1800, f2: 150, dur: .3, vol: .13, attack: .002, rev: .5 });
      [392, 493.88, 587.33, 739.99, 880].forEach((f, i) =>
        tone({ type: i % 2 ? "triangle" : "sine", f, at: .03 + i * .03, dur: 2.2, vol: .045, attack: .02, pan: -.5 + i * .25, rev: 1 }));
    },
    // intro 7: the name rises, letter by letter
    type() {
      [2093, 2349.32, 2637.02, 2793.83, 3135.96].forEach((f, i) =>
        tone({ type: "sine", f, at: i * .06, dur: .2, vol: .03, attack: .003, pan: -.4 + i * .2, rev: .8 }));
    },
    // tap: the logo pops off and flies into the page
    popoff() {
      noise({ type: "bandpass", f: 500, f2: 2600, q: 2, dur: .12, vol: .07, attack: .1 });          // quick breath in
      tone({ type: "sine", f: 1100, f2: 160, at: .09, dur: .13, vol: .45, attack: .002 });          // POP
      noise({ type: "lowpass", f: 3200, f2: 220, at: .09, dur: .14, vol: .2, attack: .001 });
      tone({ type: "sine", f: 66, f2: 34, at: .09, dur: .95, vol: .55, attack: .004 });             // body
      noise({ type: "bandpass", f: 520, f2: 4600, q: 1.2, at: .22, dur: .8, vol: .1, attack: .38, pan: [0, -.3, .35, 0], rev: .5 }); // whoosh to the header
      tone({ type: "sine", f: 523.25, at: 1.02, dur: .2, vol: .1, attack: .002 });                  // lands
      [1318.51, 1975.53, 2637.02].forEach((f, i) =>
        tone({ type: "sine", f, at: 1.02 + i * .05, dur: 1.5, vol: .035, attack: .006, pan: -.35 + i * .35, rev: 1 }));
    },
    // UI
    click() { tone({ type: "sine", f: 880, f2: 1320, dur: .045, vol: .07 }); },
    add() {
      tone({ type: "sine", f: 587.3, dur: .09, vol: .13 });
      tone({ type: "sine", f: 880, at: .07, dur: .45, vol: .11, rev: .7 });
      noise({ type: "highpass", f: 6000, dur: .04, vol: .03 });
    },
    remove() { tone({ type: "sine", f: 660, f2: 330, dur: .15, vol: .09 }); },
    open() { noise({ type: "bandpass", f: 700, f2: 2400, q: .9, dur: .32, vol: .045, attack: .14 }); },
    close() { noise({ type: "bandpass", f: 2200, f2: 600, q: .9, dur: .26, vol: .035, attack: .03 }); },
    success() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone({ type: "sine", f, at: i * .085, dur: 1.4, vol: .12, rev: .9, pan: -.45 + i * .3 }));
    },
    error() { tone({ type: "triangle", f: 220, f2: 170, dur: .14, vol: .08 }); tone({ type: "triangle", f: 220, f2: 170, at: .17, dur: .14, vol: .08 }); },
    on() { tone({ type: "sine", f: 523.25, f2: 1046.5, dur: .18, vol: .1, rev: .5 }); }
  };

  window.Sound = {
    unlock, tryAutoplay, canAutoplay,
    get running() { return running(); },
    play(name, ...args) { try { if (live() && SFX[name]) SFX[name](...args); } catch (e) { /* never break the page over audio */ } },
    get enabled() { return enabled; },
    set(on) {
      enabled = !!on; savePref(); reflect();
      if (on) unlock();
      if (master && ctx) master.gain.setTargetAtTime(on ? .8 : 0, ctx.currentTime, .04);
      return enabled;
    },
    toggle() { const v = this.set(!enabled); if (v) SFX.on(); return v; }
  };
})();
