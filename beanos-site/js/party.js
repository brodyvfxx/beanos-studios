// ============================================================
// BEANOS STUDIOS — party extras (left over from the 1-year anniversary)
// The 🎉 confetti button in the nav, floating balloons you can pop,
// and a confetti burst on anything marked data-confetti.
// Exposes window.beanosConfetti for other scripts (Beanillion uses it).
// ============================================================
(function () {
  "use strict";

  const COLORS = ["#ff4fd8", "#39ff8f", "#9b6dff", "#ffd23f", "#ffffff", "#ff8a3d"];
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  /* ---------- toast ---------- */
  let toastEl, toastTimer;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "party-toast";
      toastEl.setAttribute("role", "status");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    void toastEl.offsetWidth;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
  }
  window.beanosToast = toast;

  /* ---------- confetti: a small canvas particle engine ---------- */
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
    canvas.className = "party-confetti";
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
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        w: rand(6, 12), h: rand(3, 7), rot: rand(0, Math.PI * 2), vr: rand(-0.3, 0.3),
        tilt: rand(0, Math.PI * 2), color: pick(colors || COLORS), round: Math.random() < 0.22,
        life: 0, max: rand(120, 220)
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
      p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.tilt += 0.16;
      if (p.y > H + 30 || p.life > p.max) { parts.splice(i, 1); continue; }
      const fade = p.life > p.max - 40 ? (p.max - p.life) / 40 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, fade);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, Math.cos(p.tilt));
      ctx.fillStyle = p.color;
      if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.h * 0.7, 0, Math.PI * 2); ctx.fill(); }
      else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (parts.length) raf = requestAnimationFrame(tick);
    else { raf = null; if (canvas) { canvas.remove(); canvas = null; ctx = null; } }
  }

  const confetti = {
    burst(x, y, count, colors) {
      if (reduceMotion) return;
      addParticles(x, y, -Math.PI / 2, 9, Math.PI * 2, count || 70, colors);
    },
    cannons(colors) {
      if (reduceMotion) return;
      ensureCanvas();
      addParticles(0, H, -Math.PI / 3, 24, 0.7, 90, colors);
      addParticles(W, H, (-2 * Math.PI) / 3, 24, 0.7, 90, colors);
    },
    rain(ms, colors) {
      if (reduceMotion) return;
      ensureCanvas();
      const end = Date.now() + (ms || 1800);
      const t = setInterval(() => {
        if (Date.now() > end) { clearInterval(t); return; }
        addParticles(rand(0, W), -10, Math.PI / 2, 3, 0.6, 6, colors);
      }, 60);
    }
  };
  window.beanosConfetti = confetti;

  function party() {
    confetti.cannons();
    setTimeout(() => confetti.rain(1600), 250);
    if (window.playPartySound) window.playPartySound();
    toast(pick(["🎉 Party time!", "🥳 Beanos forever.", "🎈 Somebody call the cameraman.", "🎉 That's a wrap!", "🫘 Bean there, done that."]));
  }
  window.beanosParty = party;

  /* ---------- 🎉 button in the nav ---------- */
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
    links.insertBefore(btn, links.querySelector(".sound-toggle") || null);
  }

  /* ---------- balloons: float up now and then, click to pop ---------- */
  let popped = 0;
  function spawnBalloon() {
    if (reduceMotion || document.hidden || document.body.hasAttribute("data-no-balloons")) return;
    if (document.querySelectorAll(".party-balloon").length >= 2) return;
    if (window.matchMedia && window.matchMedia("(max-width: 700px)").matches) return;
    const b = document.createElement("div");
    const color = pick(["#ff4fd8", "#39ff8f", "#9b6dff", "#ffd23f", "#ff8a3d"]);
    b.className = "party-balloon";
    b.setAttribute("aria-hidden", "true");
    b.style.left = (Math.random() < 0.5 ? rand(1, 7) : rand(91, 96)) + "vw"; // keep to the page edges, off the content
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

  function init() {
    buildPartyButton();
    document.addEventListener("click", (e) => {
      const el = e.target.closest("[data-confetti]");
      if (el) confetti.burst(e.clientX, e.clientY, 60);
    });
    setTimeout(spawnBalloon, 7000);
    setInterval(spawnBalloon, 16000);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
