// ============================================================
// BEANOS STUDIOS — shared front-end logic
// ============================================================

/* ---------- Nav toggle (mobile) ---------- */
document.addEventListener("DOMContentLoaded", () => {
  const toggle = document.querySelector(".nav-toggle");
  const links = document.querySelector(".nav-links");
  if (toggle && links) {
    toggle.addEventListener("click", () => links.classList.toggle("open"));
  }
});

/* ---------- Helpers ---------- */
function thumbUrl(videoId) {
  return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
}

/* ---------- Thumbnails ----------
   YouTube's hqdefault image is 4:3 with black bars baked in. For normal 16:9
   films we crop the bars (same as before). For vertical / odd-shaped videos
   (e.g. DIXTER) the image has black bars on the SIDES; we crop to the real
   picture and fill the rest of the 16:9 frame with a blurred copy of it. */
const THUMB_KEY = "beanos-thumbcrop-v1";
let THUMB_CACHE = {};
try { THUMB_CACHE = JSON.parse(localStorage.getItem(THUMB_KEY) || "{}"); } catch (e) { THUMB_CACHE = {}; }
const THUMB_PROBED = new Set();

function thumbCropFor(film) {
  if (film.thumbCrop) return film.thumbCrop;
  return THUMB_CACHE[film.videoId] || null;
}
function applyThumbCrop(frame, crop) {
  const x0 = crop ? crop[0] : 0;
  const x1 = crop ? crop[1] : 1;
  const cw = Math.max(0.2, x1 - x0);
  const pillar = cw < 0.92;
  const y0 = pillar ? 0 : 0.125;
  const y1 = pillar ? 1 : 0.875;
  const ch = y1 - y0;
  frame.classList.toggle("is-pillar", pillar);
  frame.style.setProperty("--cw", cw);
  frame.style.setProperty("--ch", ch);
  frame.style.setProperty("--x0", x0);
  frame.style.setProperty("--y0", y0);
  frame.style.setProperty("--ar", ((cw * 4) / (3 * ch)).toFixed(4));
}
function thumbHtml(film) {
  const url = thumbUrl(film.videoId);
  const crop = thumbCropFor(film);
  const x0 = crop ? crop[0] : 0, x1 = crop ? crop[1] : 1;
  const cw = Math.max(0.2, x1 - x0), pillar = cw < 0.92;
  const y0 = pillar ? 0 : 0.125, ch = (pillar ? 1 : 0.875) - y0;
  const vars = `--thumb:url('${url}');--cw:${cw};--ch:${ch};--x0:${x0};--y0:${y0};--ar:${((cw * 4) / (3 * ch)).toFixed(4)}`;
  return `<span class="thumb-frame${pillar ? " is-pillar" : ""}" data-thumb-id="${film.videoId}" style="${vars}"><span class="thumb-bg"></span><span class="thumb-crop"><img src="${url}" alt="${escapeHtml(film.title)} thumbnail" loading="lazy" draggable="false"></span></span>`;
}
// Best effort: if the browser lets us read the thumbnail, look for black side bars.
function probeThumb(film) {
  const id = film.videoId;
  if (film.thumbCrop || THUMB_CACHE[id] || THUMB_PROBED.has(id)) return;
  THUMB_PROBED.add(id);
  const im = new Image();
  im.crossOrigin = "anonymous";
  im.onload = () => {
    try {
      const W = 96, H = 72;
      const c = document.createElement("canvas");
      c.width = W; c.height = H;
      const g = c.getContext("2d", { willReadFrequently: true });
      g.drawImage(im, 0, 0, W, H);
      const d = g.getImageData(0, 0, W, H).data;
      const colMax = [];
      for (let x = 0; x < W; x++) {
        let m = 0;
        for (let y = 4; y < H - 4; y++) {
          const i = (y * W + x) * 4;
          const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          if (l > m) m = l;
        }
        colMax.push(m);
      }
      let L = 0; while (L < W && colMax[L] < 28) L++;
      let R = 0; while (R < W && colMax[W - 1 - R] < 28) R++;
      const bars = L >= 12 && R >= 12 && Math.abs(L - R) <= 6 && L + R < W * 0.8;
      THUMB_CACHE[id] = bars ? [Math.round((L / W) * 1000) / 1000, Math.round(((W - R) / W) * 1000) / 1000] : [0, 1];
      try { localStorage.setItem(THUMB_KEY, JSON.stringify(THUMB_CACHE)); } catch (e) { /* ignore */ }
      if (bars) document.querySelectorAll(`.thumb-frame[data-thumb-id="${id}"]`).forEach((f) => applyThumbCrop(f, THUMB_CACHE[id]));
    } catch (e) { /* canvas blocked: keep the default crop */ }
  };
  im.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}
function watchThumbs(root) {
  (root || document).querySelectorAll(".thumb-frame").forEach((f) => {
    const film = FILMS.find((x) => x.videoId === f.dataset.thumbId);
    if (film) probeThumb(film);
  });
}
function embedUrl(videoId) {
  return `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`;
}
function tagLabel(tags) {
  return tags.slice(0, 3).join(" · ");
}
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}
function getClientId() {
  let id = localStorage.getItem("beanos-client-id");
  if (!id) {
    id = (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
    localStorage.setItem("beanos-client-id", id);
  }
  return id;
}

/* ---------- Watch history (for the homepage "Continue Watching" row) ---------- */
function recordWatched(filmId) {
  let list = [];
  try { list = JSON.parse(localStorage.getItem("beanos-watched") || "[]"); } catch (e) { /* ignore */ }
  list = list.filter((id) => id !== filmId);
  list.unshift(filmId);
  localStorage.setItem("beanos-watched", JSON.stringify(list.slice(0, 10)));
}
function getWatchedFilms() {
  let list = [];
  try { list = JSON.parse(localStorage.getItem("beanos-watched") || "[]"); } catch (e) { /* ignore */ }
  return list.map((id) => FILMS.find((f) => f.id === id)).filter(Boolean);
}

/* ---------- YouTube view counts & publish dates ----------
   Optional: gracefully does nothing until a YOUTUBE_API_KEY secret is
   configured on the Worker. One batched request covers every film. */
let YT_STATS_CACHE = null;
async function ensureYtStats() {
  if (YT_STATS_CACHE) return YT_STATS_CACHE;
  try {
    const ids = FILMS.map((f) => f.videoId).join(",");
    const res = await fetch(`/api/youtube-stats?ids=${encodeURIComponent(ids)}`);
    YT_STATS_CACHE = res.ok ? await res.json() : {};
  } catch (e) {
    YT_STATS_CACHE = {};
  }
  return YT_STATS_CACHE;
}
function formatViewCount(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, "") + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K";
  return String(n);
}
function formatRelativeAge(dateStr) {
  if (!dateStr) return "";
  const days = Math.floor((Date.now() - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24));
  if (days < 1) return "today";
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  if (days < 365) {
    const months = Math.floor(days / 30);
    return `${months} month${months === 1 ? "" : "s"} ago`;
  }
  const years = Math.floor(days / 365);
  return `${years} year${years === 1 ? "" : "s"} ago`;
}

/* ---------- Banner picks (used for the Films-page hero banner) ----------
   Featured films (like Risk) always lead. Remaining slots are filled from
   a pool of relatively recent films, ranked by rating. */
async function getBannerFilms(maxCount = 3, recentPoolSize = 6) {
  const featured = FILMS.filter((f) => f.featured).sort((a, b) => b.order - a.order);
  const rest = FILMS.filter((f) => !f.featured);

  const ytStats = await ensureYtStats();
  const withDates = rest.filter((f) => ytStats[f.videoId] && ytStats[f.videoId].publishedAt);
  const recentPool = (withDates.length > 0
    ? withDates.slice().sort((a, b) => new Date(ytStats[b.videoId].publishedAt) - new Date(ytStats[a.videoId].publishedAt))
    : rest.slice().sort((a, b) => b.order - a.order)
  ).slice(0, recentPoolSize);

  const ratings = await fetchAllRatings();
  const ranked = recentPool.slice().sort((a, b) => {
    const ar = ratings[a.id] && ratings[a.id].count > 0 ? ratings[a.id].average : -1;
    const br = ratings[b.id] && ratings[b.id].count > 0 ? ratings[b.id].average : -1;
    return br - ar;
  });

  const remaining = Math.max(0, maxCount - featured.length);
  return [...featured, ...ranked.slice(0, remaining)].slice(0, maxCount);
}
/* ---------- Random-but-recent picks (used on the homepage) ---------- */
async function renderRandomRecentFilms(container, count = 4, poolSize = 8) {
  const featured = FILMS.filter((f) => f.featured).sort((a, b) => b.order - a.order);
  const rest = FILMS.filter((f) => !f.featured);
  const stats = await ensureYtStats();
  const withDates = rest.filter((f) => stats[f.videoId] && stats[f.videoId].publishedAt);
  let pool;
  if (withDates.length >= count) {
    pool = withDates
      .slice()
      .sort((a, b) => new Date(stats[b.videoId].publishedAt) - new Date(stats[a.videoId].publishedAt))
      .slice(0, poolSize);
  } else {
    // YouTube stats not configured yet — fall back to the given film order.
    pool = rest.slice().sort((a, b) => b.order - a.order).slice(0, poolSize);
  }
  const shuffled = pool.slice().sort(() => Math.random() - 0.5);
  const remaining = Math.max(0, count - featured.length);
  const finalList = [...featured, ...shuffled.slice(0, remaining)].slice(0, count);
  renderFilmGrid(container, finalList);
}

/* ---------- Film grid rendering ---------- */
function renderFilmGrid(container, films) {
  container.innerHTML = "";
  films.forEach((film) => {
    const card = document.createElement("button");
    card.className = "tape-card" + (film.badge ? " tape-card-gold" : "");
    card.setAttribute("data-film-id", film.id);
    card.innerHTML = `
      <div class="tape-thumb">
        ${thumbHtml(film)}
        <div class="play-badge"><div class="tri"></div></div>
        ${film.featured ? `<span class="featured-badge${film.badge ? " anniversary" : ""}">${film.badge ? escapeHtml(film.badge) : "★ Featured"}</span>` : ""}
      </div>
      <div class="tape-label">
        <p class="tape-title">${escapeHtml(film.title)}</p>
        <p class="tape-tags">${tagLabel(film.tags)}</p>
        <p class="tape-rating" data-rating-summary="${film.id}">Loading rating…</p>
        <p class="tape-views" data-yt-stats="${film.id}"></p>
      </div>
    `;
    card.addEventListener("click", () => openFilmModal(film));
    container.appendChild(card);
    loadRatingSummary(film.id, `[data-rating-summary="${film.id}"]`);
  });

  watchThumbs(container);
  ensureYtStats().then((stats) => {
    films.forEach((film) => {
      const el = container.querySelector(`[data-yt-stats="${film.id}"]`);
      const s = stats[film.videoId];
      if (!el || !s) return;
      const parts = [];
      if (s.viewCount) parts.push(`${formatViewCount(s.viewCount)} views`);
      if (s.publishedAt) parts.push(formatRelativeAge(s.publishedAt));
      el.textContent = parts.join(" · ");
    });
  });
}

/* ============================================================
   MODAL (CRT frame): details, play, rating, comments
   ============================================================ */
let modalEl, currentFilm;

function ensureModal() {
  if (modalEl) return modalEl;
  modalEl = document.createElement("div");
  modalEl.className = "modal-overlay";
  modalEl.innerHTML = `
    <div class="crt" role="dialog" aria-modal="true">
      <button class="crt-close" aria-label="Close">✕</button>
      <div class="crt-screen"></div>
      <div class="crt-body"></div>
    </div>
  `;
  document.body.appendChild(modalEl);
  modalEl.addEventListener("click", (e) => {
    if (e.target === modalEl) closeFilmModal();
  });
  modalEl.querySelector(".crt-close").addEventListener("click", closeFilmModal);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeFilmModal();
  });
  return modalEl;
}

function closeFilmModal() {
  if (!modalEl) return;
  modalEl.classList.remove("open");
  modalEl.querySelector(".crt-screen").innerHTML = "";
}

function openFilmModal(film) {
  currentFilm = film;
  const modal = ensureModal();
  const screen = modal.querySelector(".crt-screen");
  const body = modal.querySelector(".crt-body");
  screen.style.display = "";

  screen.innerHTML = `
    ${thumbHtml(film)}
    <div class="play-badge"><div class="tri"></div></div>
  `;
  watchThumbs(screen);
  screen.querySelector(".thumb-frame").addEventListener("click", () => playFilm(film.videoId, film.id));
  screen.querySelector(".play-badge").addEventListener("click", () => playFilm(film.videoId, film.id));

  const castHtml = film.cast
    .map(([name, role]) => `<span><b class="cast-name-link" data-cast-name="${escapeHtml(name)}">${escapeHtml(name)}</b>${role ? " — " + escapeHtml(role) : ""}</span>`)
    .join("");

  body.innerHTML = `
    <h2>${escapeHtml(film.title)}</h2>
    <p class="tape-tags">${tagLabel(film.tags)}</p>
    <p class="modal-views" data-modal-views></p>
    <p class="desc">${escapeHtml(film.description)}</p>
    <div class="crt-cast">${castHtml}</div>

    <div class="rating-row">
      <div class="stars" data-stars></div>
      <span class="rating-summary" data-rating-detail>Loading rating…</span>
      <span class="rating-hint" data-rating-hint style="display:none;">(tap a star to change your rating)</span>
    </div>

    <div class="comments-section">
      <h3>Guestbook — what did you think?</h3>
      <form class="comment-form" data-comment-form>
        <div class="row">
          <div class="field" style="flex:1; min-width:160px;">
            <label for="c-name">Name (optional)</label>
            <input type="text" id="c-name" name="name" maxlength="40" placeholder="Anonymous">
          </div>
        </div>
        <div class="field">
          <label for="c-msg">Comment</label>
          <textarea id="c-msg" name="message" rows="2" maxlength="500" required placeholder="What did you think of this one?"></textarea>
        </div>
        <input class="hp-field" tabindex="-1" autocomplete="off" type="text" name="website" placeholder="Leave blank">
        <button type="submit" class="btn btn-primary" style="align-self:flex-start;">Post comment</button>
      </form>
      <div class="comment-list" data-comment-list><p class="empty-note">Loading comments…</p></div>
    </div>
  `;

  buildStars(body.querySelector("[data-stars]"), film.id);
  loadRatingDetail(film.id, body.querySelector("[data-rating-detail]"));
  loadComments(film.id, body.querySelector("[data-comment-list]"));
  ensureYtStats().then((stats) => {
    const el = body.querySelector("[data-modal-views]");
    const s = stats[film.videoId];
    if (!el || !s) return;
    const parts = [];
    if (s.viewCount) parts.push(`${formatViewCount(s.viewCount)} views`);
    if (s.publishedAt) parts.push(formatRelativeAge(s.publishedAt));
    el.textContent = parts.join(" · ");
  });
  body.querySelector("[data-comment-form]").addEventListener("submit", (e) => {
    e.preventDefault();
    submitComment(film.id, e.target);
  });
  body.querySelectorAll("[data-cast-name]").forEach((el) => {
    el.addEventListener("click", () => showPersonFilmography(el.dataset.castName));
  });

  modal.classList.add("open");
}

function showPersonFilmography(name) {
  const modal = ensureModal();
  const screen = modal.querySelector(".crt-screen");
  const body = modal.querySelector(".crt-body");
  const films = FILMS.filter((f) => f.cast.some(([castName]) => castName === name));

  screen.style.display = "none";
  body.innerHTML = `
    <button class="btn btn-outline" data-back-to-film style="margin-bottom:16px;">← Back to ${escapeHtml(currentFilm.title)}</button>
    <p class="eyebrow">Appears in ${films.length} film${films.length === 1 ? "" : "s"}</p>
    <h2>${escapeHtml(name)}</h2>
    <div class="film-grid" data-person-films style="margin-top:16px;"></div>
  `;
  renderFilmGrid(body.querySelector("[data-person-films]"), films);
  body.querySelector("[data-back-to-film]").addEventListener("click", () => openFilmModal(currentFilm));
}

function playFilm(videoId, filmId) {
  const screen = document.querySelector(".crt-screen");
  screen.innerHTML = `<iframe src="${embedUrl(videoId)}" title="Beanos Studios film" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
  if (filmId) recordWatched(filmId);
}

/* ---------- Star rating ---------- */
function buildStars(container, filmId) {
  container.innerHTML = "";
  for (let i = 1; i <= 5; i++) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = "★";
    b.dataset.value = i;
    b.addEventListener("click", () => submitRating(filmId, i, container));
    container.appendChild(b);
  }
  const storedKey = `beanos-rated-${filmId}`;
  const already = localStorage.getItem(storedKey);
  if (already) highlightStars(container, Number(already));
  const hint = container.parentElement.querySelector("[data-rating-hint]");
  if (hint) hint.style.display = already ? "inline" : "none";
}

function highlightStars(container, value) {
  container.querySelectorAll("button").forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.value) <= value);
  });
}

async function submitRating(filmId, value, starsContainer) {
  const storedKey = `beanos-rated-${filmId}`;
  highlightStars(starsContainer, value);
  localStorage.setItem(storedKey, String(value));
  const hint = starsContainer.parentElement.querySelector("[data-rating-hint]");
  if (hint) hint.style.display = "inline";
  try {
    await fetch("/api/ratings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ film_id: filmId, rating: value, client_id: getClientId() })
    });
  } catch (err) { /* fails silently — rating still shows locally */ }
  loadRatingDetail(filmId, document.querySelector("[data-rating-detail]"));
  loadRatingSummary(filmId, `[data-rating-summary="${filmId}"]`);
}

async function fetchRating(filmId) {
  try {
    const res = await fetch(`/api/ratings?film=${encodeURIComponent(filmId)}`);
    if (!res.ok) throw new Error("bad response");
    return await res.json();
  } catch (err) {
    return { average: null, count: 0 };
  }
}

async function fetchAllRatings() {
  try {
    const res = await fetch("/api/ratings");
    if (!res.ok) throw new Error("bad response");
    return await res.json(); // { film_id: { average, count }, ... }
  } catch (err) {
    return {};
  }
}

/* ---------- Sorting (used on the Films page) ---------- */
async function sortFilms(films, mode) {
  const list = films.slice();
  if (mode === "newest" || mode === "oldest") {
    const stats = await ensureYtStats();
    const dateOf = (f) => {
      const s = stats[f.videoId];
      return s && s.publishedAt ? new Date(s.publishedAt).getTime() : null;
    };
    return list.sort((a, b) => {
      const av = dateOf(a), bv = dateOf(b);
      if (av === null && bv === null) return mode === "newest" ? b.order - a.order : a.order - b.order;
      if (av === null) return 1;
      if (bv === null) return -1;
      return mode === "newest" ? bv - av : av - bv;
    });
  }
  if (mode === "alpha") return list.sort((a, b) => a.title.localeCompare(b.title));
  if (mode === "rating-desc" || mode === "rating-asc") {
    const ratings = await fetchAllRatings();
    const avg = (f) => (ratings[f.id] && ratings[f.id].count > 0 ? ratings[f.id].average : null);
    return list.sort((a, b) => {
      const av = avg(a), bv = avg(b);
      if (av === null && bv === null) return 0;
      if (av === null) return 1; // unrated films sink to the end either way
      if (bv === null) return -1;
      return mode === "rating-desc" ? bv - av : av - bv;
    });
  }
  return list;
}

async function loadRatingSummary(filmId, selector) {
  const el = document.querySelector(selector);
  if (!el) return;
  const { average, count } = await fetchRating(filmId);
  el.textContent = count > 0 ? `★ ${average.toFixed(1)} (${count})` : "No ratings yet";
}

async function loadRatingDetail(filmId, el) {
  if (!el) return;
  const { average, count } = await fetchRating(filmId);
  el.textContent = count > 0 ? `${average.toFixed(1)} / 5 · ${count} rating${count === 1 ? "" : "s"}` : "Be the first to rate this one";
}

/* ---------- Comments ---------- */
async function loadComments(filmId, listEl) {
  listEl.innerHTML = `<p class="empty-note">Loading comments…</p>`;
  try {
    const res = await fetch(`/api/comments?film=${encodeURIComponent(filmId)}`);
    const comments = await res.json();
    renderComments(listEl, comments);
  } catch (err) {
    listEl.innerHTML = `<p class="empty-note">Couldn't load comments right now.</p>`;
  }
}

function commentInnerHtml(c) {
  const liked = localStorage.getItem(`beanos-liked-${c.id}`);
  const reported = localStorage.getItem(`beanos-reported-${c.id}`);
  return `
    <div class="meta">
      <span>${escapeHtml(c.name || "Anonymous")}</span>
      <span style="display:flex; gap:6px;">
        <button class="like-btn ${liked ? "liked" : ""}" data-like="${c.id}">♥ <span data-like-count>${c.likes}</span></button>
        <button class="report-btn ${reported ? "reported" : ""}" data-report="${c.id}">${reported ? "Reported" : "⚑ Report"}</button>
      </span>
    </div>
    <p class="msg">${escapeHtml(c.message)}</p>
  `;
}

function renderComments(listEl, comments) {
  if (!comments || comments.length === 0) {
    listEl.innerHTML = `<p class="empty-note">No comments yet — say something!</p>`;
    return;
  }

  const topLevel = comments.filter((c) => !c.parent_id);
  const repliesByParent = {};
  comments.filter((c) => c.parent_id).forEach((c) => {
    (repliesByParent[c.parent_id] = repliesByParent[c.parent_id] || []).push(c);
  });
  Object.values(repliesByParent).forEach((arr) => arr.sort((a, b) => new Date(a.created_at) - new Date(b.created_at)));
  // Top comments first, like YouTube — most liked at the top, newest as tiebreaker.
  topLevel.sort((a, b) => (b.likes - a.likes) || (new Date(b.created_at) - new Date(a.created_at)));

  listEl.innerHTML = topLevel
    .map((c) => {
      const replies = repliesByParent[c.id] || [];
      const repliesHtml = replies
        .map((r) => `<div class="comment reply" data-comment-id="${r.id}">${commentInnerHtml(r)}</div>`)
        .join("");
      return `
        <div class="comment" data-comment-id="${c.id}">
          ${commentInnerHtml(c)}
          <button class="reply-btn" data-reply-toggle="${c.id}">↩ Reply</button>
          <div class="reply-form-slot" data-reply-slot="${c.id}"></div>
          ${replies.length ? `<div class="comment-replies">${repliesHtml}</div>` : ""}
        </div>`;
    })
    .join("");

  listEl.querySelectorAll("[data-like]").forEach((btn) => btn.addEventListener("click", () => likeComment(btn)));
  listEl.querySelectorAll("[data-report]").forEach((btn) => btn.addEventListener("click", () => reportComment(btn)));
  listEl.querySelectorAll("[data-reply-toggle]").forEach((btn) => btn.addEventListener("click", () => toggleReplyForm(btn, listEl)));
}

function toggleReplyForm(btn, listEl) {
  const parentId = btn.getAttribute("data-reply-toggle");
  const slot = listEl.querySelector(`[data-reply-slot="${parentId}"]`);
  if (!slot) return;
  if (slot.innerHTML) {
    slot.innerHTML = "";
    return;
  }
  slot.innerHTML = `
    <form class="comment-form reply-form" data-reply-form="${parentId}">
      <div class="field">
        <label>Name (optional)</label>
        <input type="text" name="name" maxlength="40" placeholder="Anonymous">
      </div>
      <div class="field">
        <textarea name="message" rows="2" maxlength="500" required placeholder="Write a reply..."></textarea>
      </div>
      <input class="hp-field" tabindex="-1" autocomplete="off" type="text" name="website" placeholder="Leave blank">
      <button type="submit" class="btn btn-primary" style="padding:8px 16px; font-size:0.78rem;">Post reply</button>
    </form>
  `;
  slot.querySelector("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.target;
    const name = form.name.value.trim();
    const message = form.message.value.trim();
    if (!message || form.website.value) return; // honeypot tripped or empty
    const submitBtn = form.querySelector("button[type=submit]");
    submitBtn.disabled = true;
    try {
      await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ film_id: currentFilm.id, name, message, parent_id: parentId })
      });
      slot.innerHTML = "";
      loadComments(currentFilm.id, listEl);
    } catch (err) {
      alert("Reply couldn't be posted — try again in a moment.");
      submitBtn.disabled = false;
    }
  });
}

async function reportComment(btn) {
  const id = btn.getAttribute("data-report");
  const key = `beanos-reported-${id}`;
  if (localStorage.getItem(key)) return; // one report per browser per comment
  localStorage.setItem(key, "1");
  btn.classList.add("reported");
  btn.textContent = "Reported";
  try {
    await fetch("/api/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ comment_id: id })
    });
  } catch (err) { /* already marked locally either way */ }
}

async function submitComment(filmId, form) {
  const name = form.name.value.trim();
  const message = form.message.value.trim();
  const honeypot = form.website.value;
  if (!message) return;
  if (honeypot) return; // bot caught by honeypot, silently drop

  const submitBtn = form.querySelector("button[type=submit]");
  submitBtn.disabled = true;
  try {
    await fetch("/api/comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ film_id: filmId, name, message })
    });
    form.reset();
    loadComments(filmId, document.querySelector("[data-comment-list]"));
  } catch (err) {
    alert("Comment couldn't be posted — try again in a moment.");
  } finally {
    submitBtn.disabled = false;
  }
}

async function likeComment(btn) {
  const id = btn.getAttribute("data-like");
  const key = `beanos-liked-${id}`;
  if (localStorage.getItem(key)) return; // one like per browser per comment
  localStorage.setItem(key, "1");
  btn.classList.add("liked");
  const countEl = btn.querySelector("[data-like-count]");
  countEl.textContent = Number(countEl.textContent) + 1;
  try {
    await fetch("/api/like", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ comment_id: id })
    });
  } catch (err) { /* count already optimistically updated */ }
}

/* ============================================================
   QUIZ — "What should I watch?"
   Films are grouped into 7 clear vibes (2 films each). Every
   question offers all 7 vibes, reworded around a different
   angle, so answers reliably converge on one vibe instead of
   scattering across loosely-related tags.
   ============================================================ */
const QUIZ_CATEGORIES = {
  "crime-parody": { label: "Crime Parody", filmIds: ["dixter", "cf1", "the-gabafather"] },
  "heist-chaos": { label: "Heist & Chaos", filmIds: ["prison-heist", "alone-at-home"] },
  "galaxy-parody": { label: "Galaxy-Sized Parody", filmIds: ["planet-battles", "project-slarp"] },
  "survival-competition": { label: "Survival Competition", filmIds: ["starvation-games", "bolan-supreme", "risk"] },
  "somethings-off": { label: "Something's Off", filmIds: ["the-experiment", "water-bottle-kicker"] },
  "family-chaos": { label: "Family Chaos", filmIds: ["earthcake-debbie", "health-project"] },
  "offbeat-heartfelt": { label: "Offbeat & Heartfelt", filmIds: ["fixation", "tales-of-a-tender"] },
  "mythic-quest": { label: "Mythic Quest", filmIds: ["the-odyssey"] },
  "time-travel": { label: "Time-Travel Chaos", filmIds: ["back-to-the-beanos"] }
};

const QUIZ_QUESTIONS = [
  {
    q: "Pick a scene you'd want to walk into.",
    options: [
      { label: "A crime scene with a wise-cracking detective", cat: "crime-parody" },
      { label: "Prisoners making a break for it", cat: "heist-chaos" },
      { label: "A galaxy far, far away", cat: "galaxy-parody" },
      { label: "An arena where only one person wins", cat: "survival-competition" },
      { label: "A simulation where something's not right", cat: "somethings-off" },
      { label: "A house that's gone completely off the rails", cat: "family-chaos" },
      { label: "A quiet bar with a strange story to tell", cat: "offbeat-heartfelt" },
      { label: "A decade-long trip home from a war", cat: "mythic-quest" },
      { label: "A time machine and a very bad idea", cat: "time-travel" }
    ]
  },
  {
    q: "What's the vibe you're chasing?",
    options: [
      { label: "Deadpan and mysterious", cat: "crime-parody" },
      { label: "Fast, chaotic, a little dumb", cat: "heist-chaos" },
      { label: "Big, epic, over-the-top", cat: "galaxy-parody" },
      { label: "Competitive and cutthroat", cat: "survival-competition" },
      { label: "Unsettling, in a funny way", cat: "somethings-off" },
      { label: "Wholesome chaos", cat: "family-chaos" },
      { label: "Sweet, with a twist", cat: "offbeat-heartfelt" },
      { label: "Epic, mythic, gods-are-involved", cat: "mythic-quest" },
      { label: "Rewriting history, one mistake at a time", cat: "time-travel" }
    ]
  },
  {
    q: "One more — pick a punchline style.",
    options: [
      { label: "A twist you didn't see coming", cat: "crime-parody" },
      { label: "Everything going wrong at once", cat: "heist-chaos" },
      { label: "Something ridiculously over-the-top", cat: "galaxy-parody" },
      { label: "Someone getting way too competitive", cat: "survival-competition" },
      { label: "Something creepy, played for laughs", cat: "somethings-off" },
      { label: "Family members losing it", cat: "family-chaos" },
      { label: "A wish that backfires", cat: "offbeat-heartfelt" },
      { label: "Ancient heroes making terrible decisions", cat: "mythic-quest" },
      { label: "Changing the past and making it worse", cat: "time-travel" }
    ]
  }
];

let quizModalEl, quizStep, quizVotes;

function ensureQuizModal() {
  if (quizModalEl) return quizModalEl;
  quizModalEl = document.createElement("div");
  quizModalEl.className = "modal-overlay";
  quizModalEl.innerHTML = `
    <div class="crt" role="dialog" aria-modal="true" style="max-width:560px;">
      <button class="crt-close" aria-label="Close">✕</button>
      <div class="crt-body" data-quiz-body></div>
    </div>
  `;
  document.body.appendChild(quizModalEl);
  quizModalEl.addEventListener("click", (e) => { if (e.target === quizModalEl) closeQuiz(); });
  quizModalEl.querySelector(".crt-close").addEventListener("click", closeQuiz);
  return quizModalEl;
}

function closeQuiz() {
  if (quizModalEl) quizModalEl.classList.remove("open");
}

function startQuiz() {
  quizStep = 0;
  quizVotes = [];
  const modal = ensureQuizModal();
  renderQuizStep();
  modal.classList.add("open");
}

function renderQuizStep() {
  const body = quizModalEl.querySelector("[data-quiz-body]");
  const question = QUIZ_QUESTIONS[quizStep];
  body.innerHTML = `
    <p class="quiz-progress">Question ${quizStep + 1} of ${QUIZ_QUESTIONS.length}</p>
    <h2>${question.q}</h2>
    <div class="quiz-options">
      ${question.options.map((opt, i) => `<button data-opt="${i}">${escapeHtml(opt.label)}</button>`).join("")}
    </div>
  `;
  body.querySelectorAll("[data-opt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const opt = question.options[Number(btn.dataset.opt)];
      quizVotes.push(opt.cat);
      quizStep++;
      if (quizStep < QUIZ_QUESTIONS.length) {
        renderQuizStep();
      } else {
        renderQuizResult();
      }
    });
  });
}

function renderQuizResult() {
  // Tally votes; ties break toward the first question's pick,
  // since that's the person's strongest initial instinct.
  const tally = {};
  quizVotes.forEach((cat) => (tally[cat] = (tally[cat] || 0) + 1));
  let winner = quizVotes[0];
  let winnerVotes = 0;
  Object.keys(tally).forEach((cat) => {
    if (tally[cat] > winnerVotes) {
      winnerVotes = tally[cat];
      winner = cat;
    }
  });

  const category = QUIZ_CATEGORIES[winner];
  const matches = category.filmIds.map((id) => FILMS.find((f) => f.id === id)).filter(Boolean);

  const body = quizModalEl.querySelector("[data-quiz-body]");
  body.innerHTML = `
    <div class="quiz-result">
      <p class="eyebrow">Your vibe is...</p>
      <h2>${escapeHtml(category.label)}</h2>
      <div class="film-grid" data-result-grid style="margin:18px 0; text-align:left;"></div>
      <button class="btn btn-outline" data-retake>Take quiz again</button>
    </div>
  `;
  renderFilmGrid(body.querySelector("[data-result-grid]"), matches);
  body.querySelector("[data-retake]").addEventListener("click", startQuiz);
  // clicking a result card should close the quiz first
  body.querySelectorAll("[data-result-grid] .tape-card").forEach((card) => {
    card.addEventListener("click", closeQuiz, { once: true });
  });
}


/* ---------- Small polish: nav shadow + gentle scroll-in ---------- */
(function () {
  const nav = () => document.querySelector(".site-nav");
  const onScroll = () => { const n = nav(); if (n) n.classList.toggle("scrolled", window.scrollY > 8); };
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("DOMContentLoaded", () => {
    onScroll();
    if (document.body.classList.contains("bn-page")) return;
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const targets = document.querySelectorAll(".section-head, .film-grid, .cast-tier, .ann-feature, .bn-promo, .form-card, .aside-card, .quiz-cta, .split-2 > *");
    if (!targets.length) return;
    document.documentElement.classList.add("js-reveal");
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    targets.forEach((el) => { el.classList.add("reveal"); io.observe(el); });
    // safety net: never leave anything hidden
    setTimeout(() => targets.forEach((el) => el.classList.add("in")), 4000);
  });
})();
