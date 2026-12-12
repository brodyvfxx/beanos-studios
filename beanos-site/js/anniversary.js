// ============================================================
// BEANOS STUDIOS — 1 YEAR ANNIVERSARY (December 12, 2026)
// Confetti, balloons, ticker, party button, live clock, birthday cake.
// To turn it all off: remove the <script> and css/anniversary.css link
// from each page.
// ============================================================
(function () {
  "use strict";

  const FOUNDED = new Date(2025, 11, 12, 0, 0, 0); // Dec 12, 2025, local time
  const FEATURE_LINK = "films.html#back-to-the-beanos";
  const COLORS = ["#ff4fd8", "#39ff8f", "#9b6dff", "#ffd23f", "#ffffff", "#ff8a3d"];
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- tiny helpers ---------- */
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function safeSession(key, val) {
    try {
      if (val === undefined) return sessionStorage.getItem(key);
      sessionStorage.setItem(key, val);
    } catch (e) { /* storage blocked — fine */ }
    return null;
  }

  /* ---------- toast ---------- */
  let toastEl, toastTimer;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "ann-toast";
      toastEl.setAttribute("role", "status");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    // force reflow so the transition replays
    void toastEl.offsetWidth;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2800);
  }

  /* ============================================================
     CONFETTI — small canvas particle engine
     ============================================================ */
  let canvas, ctx, parts = [], raf = null, W = 0, H = 0, dpr = 1;

  function sizeCanvas() {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function ensureCanvas() {
    if (canvas) return;
    canvas = document.createElement("canvas");
    canvas.className = "ann-confetti";
    canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvas);
    ctx = canvas.getContext("2d");
    sizeCanvas();
  }
  window.addEventListener("resize", sizeCanvas);

  function addParticles(x, y, angle, speed, spread, count, colors) {
    ensureCanvas();
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const v = speed * rand(0.45, 1.15);
      parts.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        w: rand(6, 12),
        h: rand(3, 7),
        rot: rand(0, Math.PI * 2),
        vr: rand(-0.3, 0.3),
        tilt: rand(0, Math.PI * 2),
        color: pick(colors || COLORS),
        round: Math.random() < 0.22,
        life: 0,
        max: rand(120, 220)
      });
    }
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function tick() {
    ctx.clearRect(0, 0, W, H);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life++;
      p.vx *= 0.985;
      p.vy = p.vy * 0.985 + 0.2;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.tilt += 0.16;
      if (p.y > H + 30 || p.life > p.max) { parts.splice(i, 1); continue; }
      const fade = p.life > p.max - 40 ? (p.max - p.life) / 40 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, fade);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, Math.cos(p.tilt));
      ctx.fillStyle = p.color;
      if (p.round) {
        ctx.beginPath();
        ctx.arc(0, 0, p.h * 0.7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
      ctx.restore();
    }
    if (parts.length) {
      raf = requestAnimationFrame(tick);
    } else {
      raf = null;
      if (canvas) { canvas.remove(); canvas = null; ctx = null; }
    }
  }

  const confetti = {
    // a round burst from a point
    burst(x, y, count, colors) {
      if (reduceMotion) return;
      addParticles(x, y, -Math.PI / 2, 9, Math.PI * 2, count || 70, colors);
    },
    // two cannons firing up and inward from the bottom corners
    cannons() {
      if (reduceMotion) return;
      ensureCanvas();
      addParticles(0, H, -Math.PI / 3, 24, 0.7, 90);
      addParticles(W, H, (-2 * Math.PI) / 3, 24, 0.7, 90);
    },
    // a shower from the top edge
    rain(ms) {
      if (reduceMotion) return;
      ensureCanvas();
      const end = Date.now() + (ms || 1800);
      const t = setInterval(() => {
        if (Date.now() > end) { clearInterval(t); return; }
        addParticles(rand(0, W), -10, Math.PI / 2, 3, 0.6, 6);
      }, 60);
    }
  };
  window.beanosConfetti = confetti;

  function party() {
    confetti.cannons();
    setTimeout(() => confetti.rain(1600), 250);
    if (window.playPartySound) window.playPartySound();
    toast(pick([
      "🎉 Happy 1st birthday, Beanos Studios!",
      "🥳 One year down. Year two incoming.",
      "🎂 365 days of chaos. Thanks for watching!",
      "🎈 Cheers to year one!"
    ]));
  }
  window.beanosParty = party;

  /* ============================================================
     TOP TICKER
     ============================================================ */
  function buildTicker() {
    if (document.querySelector(".ann-ticker")) return;
    const unit =
      '<span><b>🎉 Happy 1st birthday, Beanos Studios!</b><i class="sep">★</i>' +
      'One year · December 12, 2026<i class="sep">★</i>' +
      '<b>Now showing: BACK TO THE BEANOS</b><i class="sep">★</i>' +
      'Thanks for watching year one<i class="sep">★</i></span>';
    const a = document.createElement("a");
    a.className = "ann-ticker";
    a.href = FEATURE_LINK;
    a.setAttribute("aria-label", "Happy 1st birthday, Beanos Studios. Now showing BACK TO THE BEANOS.");
    // the track holds two identical halves so the loop is seamless
    a.innerHTML = '<div class="ann-ticker-track">' + unit + unit + unit + unit + "</div>";
    a.querySelectorAll("span").forEach((s, i) => { if (i > 0) s.setAttribute("aria-hidden", "true"); });
    document.body.insertBefore(a, document.body.firstChild);
  }

  /* ============================================================
     NAV PARTY BUTTON + FOOTER NOTE
     ============================================================ */
  function buildPartyButton() {
    const links = document.querySelector(".nav-links");
    if (!links || links.querySelector(".party-btn")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sound-toggle party-btn";
    btn.setAttribute("aria-label", "Throw a party");
    btn.title = "Party time!";
    btn.textContent = "🎉";
    btn.addEventListener("click", (e) => { e.stopPropagation(); party(); });
    const sound = links.querySelector(".sound-toggle");
    links.insertBefore(btn, sound || null);
  }

  function buildFooterNote() {
    const wrap = document.querySelector("footer .wrap");
    if (!wrap || wrap.querySelector(".ann-footer-note")) return;
    const note = document.createElement("div");
    note.className = "ann-footer-note";
    note.textContent = "🎂 Happy 1st birthday, Beanos Studios — Dec 12, 2025 → Dec 12, 2026. Thank you for watching year one.";
    wrap.insertBefore(note, wrap.firstChild);
  }

  /* ============================================================
     BALLOONS — float up now and then; click to pop
     ============================================================ */
  let popped = 0;
  function spawnBalloon() {
    if (reduceMotion || document.hidden) return;
    if (document.querySelectorAll(".ann-balloon").length >= 4) return;
    const b = document.createElement("div");
    const color = pick(COLORS.slice(0, 4).concat(["#ff8a3d"]));
    b.className = "ann-balloon";
    b.setAttribute("aria-hidden", "true");
    b.style.left = rand(2, 94) + "vw";
    b.style.setProperty("--c", color);
    b.style.setProperty("--dur", rand(14, 24).toFixed(1) + "s");
    b.addEventListener("animationend", () => b.remove());
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      const r = b.getBoundingClientRect();
      confetti.burst(r.left + r.width / 2, r.top + r.height / 2, 36, [color, "#ffffff", "#ffd23f"]);
      if (window.playPopSound) window.playPopSound();
      b.remove();
      popped++;
      if (popped === 5) toast("🎈 5 balloons popped!");
      else if (popped === 15) toast("🎈 15 popped. Okay, you're good at this.");
      else if (popped === 30) toast("🎈 30 balloons. Somebody stop them.");
    });
    document.body.appendChild(b);
  }

  /* ============================================================
     LIVE CLOCK — time since Dec 12, 2025
     ============================================================ */
  function pad(n) { return String(n).padStart(2, "0"); }
  function updateClock() {
    const els = {
      d: document.querySelector("[data-ann-d]"),
      h: document.querySelector("[data-ann-h]"),
      m: document.querySelector("[data-ann-m]"),
      s: document.querySelector("[data-ann-s]")
    };
    if (!els.d) return false;
    const diff = Math.max(0, Date.now() - FOUNDED.getTime());
    const sec = Math.floor(diff / 1000);
    els.d.textContent = Math.floor(sec / 86400);
    els.h.textContent = pad(Math.floor((sec % 86400) / 3600));
    els.m.textContent = pad(Math.floor((sec % 3600) / 60));
    els.s.textContent = pad(sec % 60);
    return true;
  }

  /* ============================================================
     BIRTHDAY CAKE — blow out / relight the candle
     ============================================================ */
  function wireCake() {
    const cake = document.querySelector("[data-cake]");
    if (!cake) return;
    const msg = document.querySelector("[data-cake-msg]");
    cake.addEventListener("click", () => {
      const out = cake.classList.toggle("out");
      cake.setAttribute("aria-pressed", out ? "true" : "false");
      if (out) {
        const r = cake.getBoundingClientRect();
        confetti.burst(r.left + r.width / 2, r.top + r.height * 0.25, 90);
        if (window.playPartySound) window.playPartySound();
        if (msg) msg.innerHTML = '🎉 Wish received. Want to help it come true? <a href="suggestions.html">Send us a suggestion.</a>';
      } else if (msg) {
        msg.textContent = "Relit. Tap the candle to blow it out.";
      }
    });
  }

  /* ============================================================
     Anything with data-confetti fires a burst at the click
     ============================================================ */
  function wireConfettiTriggers() {
    document.addEventListener("click", (e) => {
      const el = e.target.closest("[data-confetti]");
      if (!el) return;
      confetti.burst(e.clientX, e.clientY, 60);
    });
  }

  /* ============================================================
     INIT
     ============================================================ */
  function init() {
    buildTicker();
    buildPartyButton();
    buildFooterNote();
    wireCake();
    wireConfettiTriggers();

    if (updateClock()) setInterval(updateClock, 1000);

    // Balloons drift up every few seconds.
    setTimeout(spawnBalloon, 2500);
    setInterval(spawnBalloon, 5000);

    // First page of a visit gets the big welcome burst (once per session).
    if (!safeSession("beanos-anniv-welcome")) {
      safeSession("beanos-anniv-welcome", "1");
      setTimeout(() => { confetti.cannons(); setTimeout(() => confetti.rain(1400), 300); }, 500);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
