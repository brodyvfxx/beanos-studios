// ============================================================
// BEANILLION — a daily Beanos trivia dive (in the style of Krillion)
// One prompt a day. Name an answer before the clock runs out.
// The rarer the answer, the deeper the bean dives.
// ============================================================
(function () {
  "use strict";

  const DATA = window.BEANILLION_DATA;
  const { TIERS, TIER_ORDER } = DATA;

  // ---------- settings ----------
  const PROMPTS_PER_DAY = 1;          // set to 2 or 3 for a longer daily dive
  const ANSWER_SECONDS = 25;          // Krillion's clock
  const READ_SECONDS = 3;             // short look at the prompt before the clock starts
  const START_DATE = new Date(2026, 11, 15); // Dive #1 (local time)
  const SITE_URL = "beanosstudios.com/beanillion.html";
  const STORE_KEY = "beanillion-v1";
  const MAX_DEPTH = PROMPTS_PER_DAY * 1000;

  // ============================================================
  // Small helpers
  // ============================================================
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function slug(s) { return norm(s).replace(/ /g, "-"); }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // ============================================================
  // Text matching — forgiving, like Krillion's
  // ============================================================
  function norm(s) {
    let t = String(s || "")
      .normalize("NFD").replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/['’`]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
    t = t.replace(/^(the|a|an) /, "");
    return t;
  }
  function singular(key) {
    return key.split(" ").map((w) => (w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w)).join(" ");
  }
  const STOP = new Set(("the of a an in from mr mrs dr boy girl guy kid man officer police friend king grandma grandpa chief " +
    "detective lady sister brother mom dad mother father young old younger little lil big fighter hunter bounty fan fans store " +
    "owner jewelry music pink haired blue grey gray red random at start sweatshirt who never got to play water bottle salesman " +
    "president alien von cat killer skull opening victim guard trojan crew member roman general modern day colonial and " +
    "film movie character with s new news reporter the").split(" "));

  // Optimal string alignment distance (Levenshtein + swaps)
  function editDistance(a, b, cap) {
    const la = a.length, lb = b.length;
    if (Math.abs(la - lb) > cap) return cap + 1;
    let prev2 = null, prev = new Array(lb + 1), cur = new Array(lb + 1);
    for (let j = 0; j <= lb; j++) prev[j] = j;
    for (let i = 1; i <= la; i++) {
      cur[0] = i;
      let rowMin = cur[0];
      for (let j = 1; j <= lb; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
        cur[j] = v;
        if (v < rowMin) rowMin = v;
      }
      if (rowMin > cap) return cap + 1;
      prev2 = prev.slice(); const tmp = prev; prev = cur; cur = tmp;
    }
    return prev[lb];
  }
  function typoAllowance(len) {
    if (len < 4) return 0;
    if (len <= 5) return 1;
    if (len <= 8) return 2;
    if (len <= 12) return 3;
    return 4;
  }
  // sound-alike spelling: "sherill" ≈ "sheryl", "debby" ≈ "debbie", "kolin" ≈ "colin"
  function loose(s) {
    return s.replace(/ph/g, "f").replace(/ck/g, "k").replace(/q/g, "k").replace(/c(?=[aour]|$)/g, "k")
      .replace(/z/g, "s").replace(/ie\b|y\b|ee\b|ey\b/g, "i").replace(/y/g, "i").replace(/(.)\1+/g, "$1");
  }

  function indexAnswers(answers) {
    answers.forEach((a) => {
      const keys = [a.name].concat(a.aliases || []).map(norm).filter(Boolean);
      a._keys = Array.from(new Set(keys)).map((k) => {
        const tokens = k.split(" ");
        return {
          k, s: singular(k), c: k.replace(/ /g, ""), l: loose(k.replace(/ /g, "")),
          sorted: k.split(" ").sort().join(" "), tokens, sig: tokens.filter((t) => !STOP.has(t))
        };
      });
    });
    return answers;
  }

  // how alike two single words are, 0–1
  function wordSim(a, b) {
    if (a === b || singular(a) === singular(b)) return 1;
    if (loose(a) === loose(b)) return 0.96;
    if (a.length >= 3 && b.startsWith(a)) return a.length >= 5 ? 0.93 : 0.86;   // "skul" → "skull", "pepper" → "pepperoni"
    if (b.length >= 4 && a.startsWith(b)) return 0.92;                            // "russian" → "russia"
    const la = loose(a), lb = loose(b);
    if (la.length >= 3 && lb.startsWith(la)) return 0.84;                         // "lucy" → "lucielle"
    const L = Math.max(a.length, b.length), cap = typoAllowance(L);
    if (!cap) return 0;
    const d = editDistance(a, b, cap);
    if (d <= cap) return 1 - d / L;
    if (Math.min(la.length, lb.length) < 3) return 0;
    const LL = Math.max(la.length, lb.length);
    const dl = editDistance(la, lb, typoAllowance(LL));
    return dl <= typoAllowance(LL) ? 1 - dl / LL - 0.04 : 0;
  }

  // how well the typed text fits one name, 0–1
  function keyScore(k, kc, inTokens, key) {
    let best = 0;
    // whole string, spaces ignored ("waterbottle kiker")
    const L = Math.max(kc.length, key.c.length), cap = typoAllowance(L);
    if (cap) {
      const d = editDistance(kc, key.c, cap);
      if (d <= cap) best = Math.max(best, 1 - d / L);
    }
    if (loose(kc) === key.l) best = Math.max(best, 0.96);
    // word by word, allowing missing or extra filler words
    const sigIn = inTokens.filter((t) => !STOP.has(t));
    const useIn = sigIn.length ? sigIn : inTokens;
    if (useIn.length && key.tokens.length) {
      const used = new Set();
      let sum = 0, hit = 0, miss = 0, strong = false;
      for (const t of useIn) {
        let bs = 0, bi = -1;
        key.tokens.forEach((kt, i) => { const s = wordSim(t, kt); if (s > bs) { bs = s; bi = i; } });
        if (bs < 0.68) { miss++; continue; }
        hit++; sum += bs; used.add(key.tokens[bi]);
        if (bs >= 0.9) strong = true;
      }
      // a stray extra word ("obi one") counts half against you instead of ruling it out
      const ok = hit > 0 && (miss === 0 || (strong && hit >= miss));
      if (ok) {
        const coverage = sum / (hit + 0.5 * miss);
        const keySig = key.sig.length ? key.sig : key.tokens;
        const covered = keySig.filter((t) => used.has(t)).length / keySig.length;
        let s = 0.8 * coverage + 0.2 * covered;
        if (!sigIn.length) s = Math.min(s, 0.78);        // only filler words ("officer") → suggest, never auto-accept
        best = Math.max(best, s);
      }
    }
    // squashed together or split apart ("hairyball", "water bottlekicker")
    if (kc.length >= 5 && sigIn.length && key.c.includes(kc)) best = Math.max(best, 0.8 + 0.15 * (kc.length / key.c.length));
    return best;
  }

  function matchAnswer(input, answers) {
    const k = norm(input);
    if (!k) return { type: "empty" };
    const kc = k.replace(/ /g, ""), ks = singular(k), ksorted = k.split(" ").sort().join(" ");

    // 1) exact (ignoring case, accents, punctuation, spaces, "the", plurals, word order)
    for (const a of answers) {
      for (const key of a._keys) {
        if (key.k === k || key.c === kc || key.s === ks || key.sorted === ksorted || singular(key.c) === singular(kc)) {
          return { type: "exact", answer: a };
        }
      }
    }

    // 2) score every answer and take the closest
    const inTokens = k.split(" ");
    const scored = answers.map((a) => ({ a, s: Math.max(...a._keys.map((key) => keyScore(k, kc, inTokens, key))) }))
      .filter((x) => x.s >= 0.55)
      .sort((x, y) => y.s - x.s || TIER_ORDER.indexOf(x.a.tier) - TIER_ORDER.indexOf(y.a.tier));
    if (!scored.length) return { type: "none" };
    const top = scored[0], second = scored[1];
    // a clear winner that's close enough → just accept it
    if (top.s >= 0.84 && (!second || second.s < top.s - 0.07)) return { type: "exact", answer: top.a, fuzzy: true };
    const options = scored.filter((x) => x.s >= Math.max(0.55, top.s - 0.15)).slice(0, 4).map((x) => x.a);
    return { type: "suggest", options };
  }

  // Everything that exists in Beanos lore, for a friendlier "not on this list" message
  let LORE = null;
  function loreAnswers() {
    if (LORE) return LORE;
    const all = [];
    DATA.CHARACTERS.forEach((c) => all.push({ name: c[0], aliases: c[5] }));
    Object.values(DATA.FILMS).forEach((f) => all.push({ name: f.title, aliases: f.aliases }));
    DATA.CAST.forEach((c) => all.push({ name: c[0], aliases: c[2] }));
    DATA.HAND_PROMPTS.forEach((p) => (p.answers || []).concat(p.extraAnswers || []).forEach((a) => all.push({ name: a[0], aliases: a[2] })));
    LORE = indexAnswers(all);
    return LORE;
  }

  // ============================================================
  // Prompt building
  // ============================================================
  function mergeChars(rows) {
    const map = new Map();
    rows.forEach((r) => {
      const [name, film, actors, status, fame, aliases, flag] = r;
      const key = norm(name);
      let m = map.get(key);
      if (!m) { m = { name, fame, clever: flag === "C", aliases: [], films: [], actors: [] }; map.set(key, m); }
      m.fame = Math.max(m.fame, fame);
      if (flag === "C") m.clever = true;
      (aliases || []).forEach((a) => { if (!m.aliases.includes(a)) m.aliases.push(a); });
      if (!m.films.includes(film)) m.films.push(film);
      (actors || "").split("; ").filter(Boolean).forEach((a) => { if (!m.actors.includes(a)) m.actors.push(a); });
    });
    return [...map.values()];
  }

  function rankTiers(items, pid, oiakName) {
    let oi = oiakName ? items.find((i) => i.name === oiakName) : null;
    if (!oi) {
      const pool = items.filter((i) => !i.clever);
      const minF = Math.min(...pool.map((i) => i.fame));
      const low = pool.filter((i) => i.fame === minF).sort((a, b) => a.name.localeCompare(b.name));
      oi = low[hashStr(pid) % low.length];
    }
    oi.tier = "O";
    items.forEach((i) => { if (i !== oi && i.clever) i.tier = "C"; });
    const rest = items.filter((i) => i !== oi && !i.clever).sort((a, b) => b.fame - a.fame || a.name.localeCompare(b.name));
    // tiers by rank; answers with equal fame share a tier, judged at the middle of their group
    const m = rest.length;
    let idx = 0;
    while (idx < m) {
      let end = idx;
      while (end < m && rest[end].fame === rest[idx].fame) end++;
      const f = (idx + end) / 2 / m;
      const tier = f < 0.22 ? "P" : f < 0.48 ? "S" : f < 0.76 ? "R" : "D";
      for (let k = idx; k < end; k++) rest[k].tier = tier;
      idx = end;
    }
    return items;
  }

  function filmTitles(ids) { return ids.map((id) => DATA.FILMS[id].title).join(", "); }

  const promptCache = {};
  function buildPrompt(id) {
    if (promptCache[id]) return promptCache[id];
    const F = DATA.FILMS;
    let q = "", answers = [];
    const hand = DATA.HAND_PROMPTS.find((p) => p.id === id);

    if (hand && hand.answers) {
      q = hand.q;
      answers = hand.answers.map(([name, tier, aliases, note]) => ({ name, tier, aliases: aliases || [], note: note || "" }));
    } else if (hand && hand.films) {
      q = hand.q;
      const items = Object.entries(F).filter(([, f]) => !f.extra).map(([, f]) => ({ name: f.title, fame: f.fame, aliases: f.aliases, note: "" }));
      hand.extraAnswers.forEach(([name, , aliases, note]) => items.push({ name, fame: 0, aliases, note }));
      answers = rankTiers(items, id, hand.extraAnswers[0][0]);
    } else if (id === "characters") {
      q = "Name a Beanos character";
      const items = mergeChars(DATA.CHARACTERS).map((c) => ({ ...c, note: filmTitles(c.films) }));
      answers = rankTiers(items, id, "Hairy Ball");
    } else if (id === "dead") {
      q = "Name a Beanos character who dies";
      const items = mergeChars(DATA.CHARACTERS.filter((c) => c[3] === "D" && !F[c[1]].extra)).map((c) => ({ ...c, note: filmTitles(c.films) }));
      answers = rankTiers(items, id);
    } else if (id.startsWith("chars-actor-")) {
      const actor = DATA.ACTOR_SLUGS[id.slice(12)];
      q = `Name a character played by ${actor}`;
      const items = mergeChars(DATA.CHARACTERS.filter((c) => c[2].split("; ").includes(actor))).map((c) => ({ ...c, note: filmTitles(c.films) }));
      answers = rankTiers(items, id);
    } else if (id.startsWith("chars-film-")) {
      const fid = id.slice(11);
      q = `Name a character from ${F[fid].title}`;
      const items = mergeChars(DATA.CHARACTERS.filter((c) => c[1] === fid)).map((c) => ({ ...c, note: c.actors.join(", ") }));
      answers = rankTiers(items, id);
    } else if (id.startsWith("films-actor-")) {
      const actor = DATA.ACTOR_SLUGS[id.slice(12)];
      q = `Name a Beanos film ${actor} appears in`;
      const ids = [...new Set(DATA.CHARACTERS.filter((c) => c[2].split("; ").includes(actor) && !F[c[1]].extra).map((c) => c[1]))];
      const items = ids.map((fid) => ({ name: F[fid].title, fame: F[fid].fame, aliases: F[fid].aliases, note: "" }));
      answers = rankTiers(items, id);
    } else if (id === "edited-noran") {
      q = "Name a film edited by Noran Keefer";
      const ids = ["cf1", "ph", "aah", "tot", "pb", "exp", "hp", "gab", "ed", "bs", "fix", "risk", "ody", "dix"];
      answers = rankTiers(ids.map((fid) => ({ name: F[fid].title, fame: F[fid].fame, aliases: F[fid].aliases, note: "" })), id);
    } else {
      return null;
    }
    answers.forEach((a) => { a.id = slug(a.name); });
    const p = { id, q, answers: indexAnswers(answers) };
    promptCache[id] = p;
    return p;
  }

  // ============================================================
  // Days and saves
  // ============================================================
  function midnight(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function todayDiveNo() {
    const days = Math.round((midnight(new Date()) - midnight(START_DATE)) / 86400000);
    return Math.max(1, days + 1);
  }
  function diveDate(n) { const d = new Date(START_DATE); d.setDate(d.getDate() + n - 1); return d; }
  function fmtDate(d) { return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }); }
  function promptIdsFor(n) {
    const order = DATA.BEANILLION_ORDER, ids = [];
    for (let i = 0; i < PROMPTS_PER_DAY; i++) ids.push(order[((n - 1) * PROMPTS_PER_DAY + i) % order.length]);
    return ids;
  }

  let memStore = { games: {}, seenHelp: false };
  function load() {
    try { const raw = localStorage.getItem(STORE_KEY); if (raw) memStore = Object.assign({ games: {} }, JSON.parse(raw)); } catch (e) { /* private mode */ }
    return memStore;
  }
  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(memStore)); } catch (e) { /* ignore */ } }
  function gameRecord(n) {
    if (!memStore.games[n]) memStore.games[n] = { status: "new", results: [], archive: n !== todayDiveNo() };
    return memStore.games[n];
  }
  function gameDepth(g) { return g.results.reduce((s, r) => s + (r.pts || 0) * 10, 0); }

  function computeStats() {
    const today = todayDiveNo();
    const daily = Object.entries(memStore.games).filter(([, g]) => g.status === "done" && !g.archive).map(([n, g]) => [Number(n), g]);
    const doneSet = new Set(daily.map(([n]) => n));
    let streak = 0, d = doneSet.has(today) ? today : today - 1;
    while (doneSet.has(d)) { streak++; d--; }
    let maxStreak = 0, run = 0;
    for (let i = 1; i <= today; i++) { if (doneSet.has(i)) { run++; maxStreak = Math.max(maxStreak, run); } else run = 0; }
    const depths = daily.map(([, g]) => gameDepth(g));
    const tally = {}; TIER_ORDER.forEach((t) => (tally[t] = 0)); tally.X = 0;
    Object.values(memStore.games).forEach((g) => g.results.forEach((r) => { tally[r.tier || "X"]++; }));
    return {
      played: daily.length, streak, maxStreak,
      best: depths.length ? Math.max(...depths) : 0,
      avg: depths.length ? Math.round(depths.reduce((a, b) => a + b, 0) / depths.length) : 0,
      tally
    };
  }

  // ============================================================
  // Sound — 8-bit blips, synthesized live (respects the site mute button)
  // ============================================================
  let actx = null, noiseBuf = null;
  function muted() { try { return localStorage.getItem("beanos-sound-muted") === "1"; } catch (e) { return false; } }
  function ac() {
    if (muted()) return null;
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      actx = new AC();
    }
    if (actx.state === "suspended") actx.resume();
    return actx;
  }
  function note(freq, { at = 0, dur = 0.1, type = "square", vol = 0.05, glide = null, attack = 0.005 } = {}) {
    const c = ac(); if (!c) return;
    try {
      const t = c.currentTime + at;
      const o = c.createOscillator(), g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* never break the game over audio */ }
  }
  function noise({ at = 0, dur = 0.6, vol = 0.05, from = 1800, to = 200 } = {}) {
    const c = ac(); if (!c) return;
    try {
      if (!noiseBuf) {
        noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      const t = c.currentTime + at;
      const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      src.buffer = noiseBuf;
      f.type = "lowpass";
      f.frequency.setValueAtTime(from, t);
      f.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f); f.connect(g); g.connect(c.destination);
      src.start(t); src.stop(t + dur + 0.05);
    } catch (e) { /* ignore */ }
  }
  const sfx = {
    sonar() { note(1046, { dur: 1.1, type: "sine", vol: 0.06 }); note(1046, { at: 0.38, dur: 0.9, type: "sine", vol: 0.02 }); },
    key() { note(1300 + Math.random() * 300, { dur: 0.018, type: "triangle", vol: 0.012 }); },
    bubble() { note(320, { dur: 0.09, type: "sine", vol: 0.07, glide: 980 }); note(520, { at: 0.06, dur: 0.07, type: "sine", vol: 0.04, glide: 1300 }); },
    wrong() { note(196, { dur: 0.09, vol: 0.045 }); note(147, { at: 0.1, dur: 0.16, vol: 0.045 }); },
    suggest() { note(523, { dur: 0.07, vol: 0.04 }); note(698, { at: 0.08, dur: 0.12, vol: 0.04 }); },
    tick(urgent) { note(urgent ? 1760 : 1180, { dur: 0.035, type: "triangle", vol: urgent ? 0.06 : 0.035 }); },
    go() { note(784, { dur: 0.08, vol: 0.05 }); note(1568, { at: 0.09, dur: 0.14, vol: 0.05 }); },
    timeout() { note(440, { dur: 0.55, vol: 0.05, glide: 98 }); noise({ dur: 0.5, vol: 0.03, from: 900, to: 120 }); },
    reveal(tier) {
      const runs = {
        P: [523, 659], C: [523, 622, 740], S: [523, 659, 784], R: [523, 659, 784, 1047],
        D: [523, 659, 784, 1047, 1319], O: [523, 659, 784, 1047, 1319, 1568, 2093]
      }[tier] || [392];
      runs.forEach((f, i) => note(f, { at: i * 0.075, dur: 0.12, vol: 0.05 }));
      const end = runs.length * 0.075;
      if (tier === "O") {
        [1047, 1319, 1568].forEach((f) => note(f, { at: end + 0.05, dur: 0.9, type: "triangle", vol: 0.04 }));
        for (let i = 0; i < 10; i++) note(2000 + Math.random() * 2400, { at: end + 0.1 + i * 0.06, dur: 0.05, type: "triangle", vol: 0.02 });
      } else if (tier === "D") {
        [784, 988].forEach((f) => note(f, { at: end + 0.04, dur: 0.5, type: "triangle", vol: 0.035 }));
      }
    },
    descend(sec) {
      noise({ dur: Math.max(0.8, sec), vol: 0.045, from: 1400, to: 120 });
      for (let i = 0; i < 6; i++) note(400 + Math.random() * 500, { at: i * 0.12 + Math.random() * 0.05, dur: 0.06, type: "sine", vol: 0.03, glide: 1200 });
    },
    results() { [392, 523, 659, 784].forEach((f, i) => note(f, { at: i * 0.1, dur: 0.18, type: "triangle", vol: 0.05 })); },
    hop() { note(260, { dur: 0.16, type: "square", vol: 0.045, glide: 720 }); note(520, { at: 0.12, dur: 0.12, type: "triangle", vol: 0.03, glide: 1040 }); },
    land() { note(150, { dur: 0.22, type: "sine", vol: 0.09, glide: 60 }); noise({ dur: 0.35, vol: 0.03, from: 700, to: 100 }); },
    pop() { note(900, { dur: 0.05, type: "square", vol: 0.04, glide: 200 }); }
  };

  // ============================================================
  // The ocean (pixel-art canvas)
  // ============================================================
  const PAL = {
    o: "#2b0b52", P: "#8e3cff", L: "#c18bff", D: "#5b1fc0", k: "#170d2e", w: "#ffffff", b: "#120a24", y: "#ffd23f"
  };
  const BEAN = [
    "....oooooo....", "..ooLLPPPPoo..", ".oLLPPPPPPPPo.", ".oLPPPPPPPPPo.", "oPPPPPPPPPPPPo",
    "okkkkkkkkkkkko", "okwwbkPPkwwbko", "okwbbkPPkwbbko", "okkkkkPPkkkkko", "oPPPPPPPPPPPPo",
    "oPPPkPPPPkPPPo", "oPPPPkkkkPPPPo", "oDPPPPPPPPPPDo", "oDPPPPPPPPPPDo", "oDDPPPPPPPPDDo",
    ".oDDPPPPPPDDo.", ".oDDDDDDDDDDo.", "..ooDDDDDDoo..", "....oooooo....", "...yy....yy...", "..yyy....yyy.."
  ];
  const BEAN_BLINK = BEAN.map((r, i) => (i === 6 || i === 7 ? "okkkkkPPkkkkko" : r));
  const FISH = ["..fffff.t", ".fffffftt", "fefffffft", ".fffffftt", "..fffff.t"];
  const JELLY = ["..jjj..", ".jJJJj.", "jJJJJJj", "jjjjjjj", ".t.t.t.", ".t.t.t.", "t..t..t", ".t...t."];
  const ANGLER = ["l...........", ".a..........", "..aaaaaa....", ".aaaaaaaaa.a", "aaeaaaaaaaaa", "aaaaaaaaaaa.", ".twtwaaaaa.a", "..aaaaaa...."];
  const KRILL = [".kkkk.", "kkkkkk", ".k.k.k"];
  const VHS = ["bbbbbbbbbb", "bwwwwwwwwb", "bwppppppwb", "bbbbbbbbbb", "bbcbbbbcbb", "bbbbbbbbbb"];

  function makeSprite(rows, pal, flip) {
    const h = rows.length, w = rows[0].length;
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const x = c.getContext("2d");
    rows.forEach((r, yy) => {
      for (let xx = 0; xx < w; xx++) {
        const ch = r[flip ? w - 1 - xx : xx];
        if (ch === "." || !pal[ch]) continue;
        x.fillStyle = pal[ch];
        x.fillRect(xx, yy, 1, 1);
      }
    });
    return c;
  }

  const WATER_STOPS = [
    [0, [79, 211, 245]], [60, [42, 166, 224]], [200, [22, 112, 184]], [400, [15, 74, 143]],
    [600, [11, 45, 99]], [800, [7, 27, 64]], [1000, [4, 13, 36]], [1400, [2, 6, 15]]
  ];
  function waterAt(m) {
    if (m <= 0) return WATER_STOPS[0][1];
    for (let i = 1; i < WATER_STOPS.length; i++) {
      if (m <= WATER_STOPS[i][0]) {
        const [m0, c0] = WATER_STOPS[i - 1], [m1, c1] = WATER_STOPS[i];
        const t = (m - m0) / (m1 - m0);
        return c0.map((v, j) => Math.round(v + (c1[j] - v) * t));
      }
    }
    return WATER_STOPS[WATER_STOPS.length - 1][1];
  }
  const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

  function zoneName(m) {
    if (m < 200) return "Sunlight Shallows";
    if (m < 500) return "Twilight Zone";
    if (m < 800) return "Midnight Zone";
    if (m < 1000) return "The Abyss";
    return "The Beanos Trench";
  }

  const scene = {
    cv: null, ctx: null, IW: 0, IH: 0, scale: 4, PPM: 0.5,
    depth: 0, target: 0, anim: null, t: 0, bubbles: [], snow: [], creatures: [],
    sprites: {}, blinkUntil: 0, nextBlink: 0, shake: 0, onDepth: null,
    focus: 0, focusTarget: 0, lag: 0, vel: 0, frac: 0, streaks: [], dive: null, blinking: false,
    pose: { y: 0, rot: 0, sx: 1, sy: 1 },

    init(canvas, beanEl) {
      this.cv = canvas;
      this.ctx = canvas.getContext("2d");
      this.beanEl = beanEl;
      beanEl.width = BEAN[0].length;
      beanEl.height = BEAN.length;
      this.beanCtx = beanEl.getContext("2d");
      this.sprites.bean = makeSprite(BEAN, PAL);
      this.sprites.blink = makeSprite(BEAN_BLINK, PAL);
      const fishPal = (f) => ({ f, e: "#0b1020", t: f });
      this.sprites.fish = ["#ff9f43", "#ffd23f", "#ff6b6b", "#5ec8ff", "#9be15d", "#c8d6e5"].map((c) => [makeSprite(FISH, fishPal(c)), makeSprite(FISH, fishPal(c), true)]);
      this.sprites.jelly = [["#ff8fd8", "#ffc4ee", "#ff8fd8"], ["#b48cff", "#dcc8ff", "#b48cff"], ["#7fe6ff", "#c9f6ff", "#7fe6ff"]]
        .map(([j, J, t]) => makeSprite(JELLY, { j, J, t }));
      this.sprites.angler = [makeSprite(ANGLER, { l: "#fff59d", a: "#1b2a4a", e: "#ffffff", t: "#e6e6e6", w: "#e6e6e6" }), makeSprite(ANGLER, { l: "#fff59d", a: "#1b2a4a", e: "#ffffff", t: "#e6e6e6", w: "#e6e6e6" }, true)];
      this.sprites.krill = [makeSprite(KRILL, { k: "#ff7aa8" }), makeSprite(KRILL, { k: "#ff7aa8" }, true)];
      this.sprites.vhs = makeSprite(VHS, { b: "#14141c", w: "#f3f0e6", p: "#9b6dff", c: "#5b5b6b" });

      // the world: fixed so every visitor sees the same ocean
      const r = rng(4242);
      const add = (type, m, extra) => this.creatures.push(Object.assign({ type, m, x: r(), dir: r() < 0.5 ? -1 : 1, speed: 0.02 + r() * 0.05, phase: r() * 6.28 }, extra || {}));
      for (let m = 18; m < 260; m += 16 + r() * 18) add("fish", m, { v: Math.floor(r() * 3) });
      for (let m = 40; m < 420; m += 70 + r() * 50) add("school", m, { n: 6 + Math.floor(r() * 7) });
      for (let m = 160; m < 620; m += 34 + r() * 30) add("fish", m, { v: 3 + Math.floor(r() * 3) });
      for (let m = 220; m < 900; m += 45 + r() * 50) add("jelly", m, { v: Math.floor(r() * 3), speed: 0.006 + r() * 0.01 });
      for (let m = 380; m < 960; m += 90 + r() * 60) add("krill", m, { n: 5 + Math.floor(r() * 6) });
      [470, 690, 905].forEach((m) => add("vhs", m, { speed: 0.004 }));
      for (let m = 760; m < MAX_DEPTH + 40; m += 85 + r() * 60) add("angler", m, { speed: 0.012 + r() * 0.01 });
      for (let i = 0; i < 70; i++) this.snow.push({ x: r(), m: r() * (MAX_DEPTH + 100), s: 0.3 + r() * 0.7 });

      window.addEventListener("resize", () => this.resize());
      this.resize();
      requestAnimationFrame((ts) => this.frame(ts));
    },

    resize() {
      const stage = this.cv.parentElement.getBoundingClientRect();
      this.cssH = stage.height;
      this.scale = stage.width < 560 ? 3 : 4;
      this.IW = Math.max(80, Math.ceil(stage.width / this.scale));
      this.IH = Math.max(80, Math.ceil(stage.height / this.scale));
      // canvas is drawn at exact whole-pixel scale, one row taller, and slid by a fraction of a pixel for smooth scrolling
      this.cv.width = this.IW;
      this.cv.height = this.IH + 2;
      this.cv.style.width = this.IW * this.scale + "px";
      this.cv.style.height = (this.IH + 2) * this.scale + "px";
      this.PPM = (this.IH * 2.6) / 1000;
      this.ctx.imageSmoothingEnabled = false;
      if (!this.dark) this.dark = document.createElement("canvas");
      this.dark.width = this.IW; this.dark.height = this.IH + 2;
      this.beanEl.style.width = BEAN[0].length * this.scale + "px";
      this.beanEl.style.height = BEAN.length * this.scale + "px";
      if (!this.focusTarget) this.focusTarget = this.cssH * 0.3;
      if (!this.focus) this.focus = this.focusTarget;
    },

    beanCssH() { return BEAN.length * this.scale; },
    // where the bean sits on screen, in canvas pixels
    beanScreenY() { return (this.focus + this.lag) / this.scale; },

    // a plain glide (used when loading a finished dive)
    diveTo(m, done) {
      const from = this.depth, to = clamp(m, 0, MAX_DEPTH);
      const dur = 900 + Math.abs(to - from) * 1.2;
      this.anim = { from, to, start: performance.now(), dur, done };
      return dur;
    },

    // the real dive: hop, flip head-first, plunge, flip back and land
    diveSequence(m, onLand) {
      const from = this.depth, to = clamp(m, 0, MAX_DEPTH);
      const W = 300, D = 900 + Math.min(2400, Math.abs(to - from) * 2.1), L = 620;
      this.anim = null;
      this.dive = { from, to, start: performance.now(), W, D, L, onLand, landed: false };
      sfx.hop();
      setTimeout(() => sfx.descend(D / 1000), W);
      return W + D + L;
    },

    spawnBubble(fromBean) {
      const IW = this.IW;
      if (fromBean) {
        const bx = IW / 2 + (Math.random() * 10 - 5);
        this.bubbles.push({ x: bx, wy: this.depth * this.PPM + 2 + Math.random() * 6, r: Math.random() < 0.3 ? 2 : 1, vy: 0.4 + Math.random() * 0.6, wob: Math.random() * 6 });
      } else {
        const camY = this.depth * this.PPM - this.beanScreenY();
        this.bubbles.push({ x: Math.random() * IW, wy: camY + this.IH + 4, r: Math.random() < 0.25 ? 2 : 1, vy: 0.25 + Math.random() * 0.4, wob: Math.random() * 6 });
      }
    },

    frame(ts) {
      requestAnimationFrame((t2) => this.frame(t2));
      const dt = this.lastTs ? Math.min(50, ts - this.lastTs) : 16;
      this.lastTs = ts;
      this.t += dt / 1000;
      const prevDepth = this.depth;
      const now = performance.now();
      const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
      const pose = this.pose;
      pose.y = 0; pose.rot = 0; pose.sx = 1; pose.sy = 1;

      if (this.anim) {
        const a = this.anim;
        const p = clamp((now - a.start) / a.dur, 0, 1);
        this.depth = a.from + (a.to - a.from) * ease(p);
        if (Math.random() < 0.5) this.spawnBubble(true);
        if (p >= 1) { this.anim = null; this.depth = a.to; if (a.done) a.done(); }
      }

      if (this.dive) {
        const d = this.dive, t = now - d.start, sc = this.scale;
        // 1) hop up and tip over
        const hop = clamp(t / (d.W + 260), 0, 1);
        pose.y = -6 * sc * Math.sin(Math.PI * hop);
        if (t < 120) { const q = t / 120; pose.sy = 1 - 0.18 * Math.sin(Math.PI * q); pose.sx = 1 + 0.12 * Math.sin(Math.PI * q); }
        pose.rot = 180 * ease(clamp((t - 90) / (d.W + 200), 0, 1));
        // 2) the plunge
        const p = clamp((t - d.W) / d.D, 0, 1);
        if (t >= d.W) {
          this.depth = d.from + (d.to - d.from) * ease(p);
          if (Math.random() < 0.8) this.spawnBubble(true);
        }
        // 3) flip back upright and land with a squash
        const u = clamp((t - d.W - d.D) / d.L, 0, 1);
        if (t >= d.W + d.D) {
          const c1 = 1.70158, c3 = c1 + 1;
          const back = 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
          pose.rot = 180 + 180 * back;
          const sq = Math.sin(Math.PI * clamp(u * 1.6, 0, 1)) * (1 - u);
          pose.sy = 1 - 0.22 * sq; pose.sx = 1 + 0.16 * sq;
          pose.y = 3 * sc * sq;
          if (!d.landed) { d.landed = true; sfx.land(); for (let i = 0; i < 18; i++) this.spawnBubble(true); }
        }
        if (t >= d.W + d.D + d.L) {
          this.depth = d.to; this.dive = null; pose.rot = 0; pose.sy = pose.sx = 1; pose.y = 0;
          if (d.onLand) d.onLand();
        }
      }

      // speed → stretch, camera lag and streaks
      const v = dt > 0 ? ((this.depth - prevDepth) / dt) * 1000 : 0;
      this.vel += (v - this.vel) * 0.25;
      const speed = Math.abs(this.vel);
      if (this.dive && speed > 30) {
        const st = Math.min(0.22, speed / 2600);
        pose.sy *= 1 + st; pose.sx *= 1 - st * 0.6;
      }
      const lagT = clamp(this.vel * 0.16, -this.cssH * 0.08, this.cssH * 0.1);
      this.lag += (lagT - this.lag) * (1 - Math.exp(-dt / 220));
      this.focus += (this.focusTarget - this.focus) * (1 - Math.exp(-dt / 160));
      if (speed > 60) {
        const n = Math.min(4, Math.floor(speed / 140) + 1);
        for (let i = 0; i < n; i++) this.streaks.push({ x: Math.random() * this.IW, y: this.IH + Math.random() * 12, len: 3 + speed * 0.014 });
      }

      if (this.onDepth) this.onDepth(this.depth);
      this.draw(dt);
      this.drawBean(now);
    },

    drawBean(now) {
      if (now > this.nextBlink) { this.blinkUntil = now + 140; this.nextBlink = now + 2500 + Math.random() * 3500; }
      const blink = now < this.blinkUntil;
      if (blink !== this.blinking || !this.beanDrawn) {
        this.blinking = blink; this.beanDrawn = true;
        this.beanCtx.clearRect(0, 0, this.beanEl.width, this.beanEl.height);
        this.beanCtx.drawImage(blink ? this.sprites.blink : this.sprites.bean, 0, 0);
      }
      const p = this.pose;
      const idle = this.dive || this.anim ? 0 : Math.sin(this.t * 2) * 1.6 * this.scale;
      const top = this.focus + this.lag + p.y + idle;
      this.beanEl.style.transform = `translate3d(-50%, ${(top - this.beanCssH() / 2).toFixed(2)}px, 0) rotate(${p.rot.toFixed(1)}deg) scale(${p.sx.toFixed(3)}, ${p.sy.toFixed(3)})`;
    },

    draw(dt) {
      const { ctx, IW, PPM } = this;
      if (!IW) return;
      const IH = this.IH + 2;
      const t = this.t;
      const beanYf = this.beanScreenY();
      const camF = this.depth * PPM - beanYf;               // world px at top of screen
      const camY = Math.floor(camF);
      this.frac = camF - camY;
      const beanY = beanYf + this.frac;
      const toY = (m) => Math.round(m * PPM - camY);
      const surfaceY = toY(0);

      // --- water, posterized into bands with a dithered edge ---
      const band = 10;
      for (let y = 0; y < IH; y++) {
        const m = (camY + y) / PPM;
        if (m < 0) continue;
        const b = Math.floor(m / band);
        ctx.fillStyle = rgb(waterAt(b * band));
        ctx.fillRect(0, y, IW, 1);
        const mNext = (camY + y + 1) / PPM;
        if (Math.floor(mNext / band) !== b) {
          ctx.fillStyle = rgb(waterAt((b + 1) * band));
          for (let x = (y & 1); x < IW; x += 2) ctx.fillRect(x, y, 1, 1);
        }
      }

      // --- sky + sun + clouds above the surface ---
      if (surfaceY > 0) {
        const skyH = surfaceY;
        for (let y = 0; y < skyH; y++) {
          const k = y / Math.max(1, skyH);
          ctx.fillStyle = k < 0.33 ? "#7fd8ff" : k < 0.66 ? "#a5e6ff" : "#cdf3ff";
          ctx.fillRect(0, y, IW, 1);
        }
        ctx.fillStyle = "#fff3a8";
        const sx = Math.round(IW * 0.8), sy = Math.round(surfaceY - IH * 0.16);
        ctx.fillRect(sx - 5, sy - 3, 10, 6); ctx.fillRect(sx - 3, sy - 5, 6, 10); ctx.fillRect(sx - 4, sy - 4, 8, 8);
        ctx.fillStyle = "#ffffff";
        [[0.15, 0.3, 14], [0.45, 0.18, 10], [0.62, 0.36, 18]].forEach(([fx, fy, w], i) => {
          const cx = Math.round(((fx * IW + t * (2 + i)) % (IW + 30)) - 15), cy = Math.round(surfaceY - IH * fy);
          ctx.fillRect(cx, cy, w, 3); ctx.fillRect(cx + 3, cy - 2, w - 6, 2);
        });
      }

      // --- light rays near the surface ---
      if (this.depth < 320) {
        ctx.save();
        ctx.globalAlpha = 0.09 * (1 - this.depth / 320);
        ctx.fillStyle = "#ffffff";
        for (let i = 0; i < 5; i++) {
          const x0 = ((i * 0.23 + Math.sin(t * 0.2 + i) * 0.03) * IW) | 0;
          ctx.beginPath();
          ctx.moveTo(x0, Math.max(0, surfaceY));
          ctx.lineTo(x0 + 10, Math.max(0, surfaceY));
          ctx.lineTo(x0 + 10 + IH * 0.6, IH);
          ctx.lineTo(x0 + IH * 0.45, IH);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // --- kelp in the shallows ---
      for (let i = 0; i < 9; i++) {
        const baseM = 70 + i * 22;
        const bx = i % 2 ? IW - 5 - (i * 7) % 18 : 4 + (i * 5) % 16;
        const yb = toY(baseM + 40), yt = toY(baseM);
        if (yb < 0 || yt > IH) continue;
        for (let y = yt; y < yb; y += 2) {
          const sway = Math.round(Math.sin(t * 1.2 + y * 0.08 + i) * 2 * ((yb - y) / Math.max(1, yb - yt)));
          ctx.fillStyle = y % 6 < 3 ? "#1f8f5a" : "#2fb26d";
          ctx.fillRect(bx + sway, y, 2, 2);
        }
      }

      // --- rock walls on both sides, for a sense of falling ---
      for (let y = 0; y < IH; y += 2) {
        const m = (camY + y) / PPM;
        if (m < 140) continue;
        const fade = clamp((m - 140) / 120, 0, 1);
        const n1 = Math.sin(m * 0.09) * 3 + Math.sin(m * 0.031 + 1) * 5 + Math.sin(m * 0.21) * 1.5;
        const n2 = Math.sin(m * 0.07 + 2) * 3 + Math.sin(m * 0.027 + 4) * 5 + Math.sin(m * 0.19 + 1) * 1.5;
        const wl = Math.round((8 + n1) * fade), wr = Math.round((8 + n2) * fade);
        const c = waterAt(m).map((v) => Math.round(v * 0.45));
        ctx.fillStyle = rgb(c);
        if (wl > 0) ctx.fillRect(0, y, wl, 2);
        if (wr > 0) ctx.fillRect(IW - wr, y, wr, 2);
        ctx.fillStyle = rgb(waterAt(m).map((v) => Math.round(v * 0.7)));
        if (wl > 0) ctx.fillRect(wl - 1, y, 1, 2);
        if (wr > 0) ctx.fillRect(IW - wr, y, 1, 2);
      }

      // --- the seafloor and its treasure ---
      const floorY = toY(MAX_DEPTH + 30);
      if (floorY < IH) {
        for (let y = Math.max(0, floorY); y < IH; y++) {
          ctx.fillStyle = (y - floorY) % 5 === 0 ? "#3b2f2a" : "#4d3d33";
          ctx.fillRect(0, y, IW, 1);
        }
        for (let x = 0; x < IW; x += 3) {
          const h = Math.round(2 + Math.abs(Math.sin(x * 0.37)) * 4);
          ctx.fillStyle = "#2a211d";
          ctx.fillRect(x, floorY - h, 3, h);
        }
        const cx = Math.round(IW / 2 + 16), cy = floorY - 9;
        ctx.fillStyle = "#6b3f1d"; ctx.fillRect(cx, cy, 14, 9);
        ctx.fillStyle = "#ffd23f"; ctx.fillRect(cx, cy + 3, 14, 1); ctx.fillRect(cx + 6, cy + 2, 2, 3);
        ctx.globalAlpha = 0.35 + 0.25 * Math.sin(t * 3);
        ctx.fillRect(cx - 2, cy - 4, 18, 2);
        ctx.globalAlpha = 1;
      }

      // --- creatures ---
      for (const c of this.creatures) {
        const y = toY(c.m);
        if (y < -40 || y > IH + 40) continue;
        const span = IW + 40;
        let x = ((c.x * span + c.dir * t * c.speed * 60) % span + span) % span - 20;
        if (c.type === "fish") {
          const s = this.sprites.fish[c.v % this.sprites.fish.length][c.dir > 0 ? 1 : 0];
          ctx.drawImage(s, Math.round(x), y + Math.round(Math.sin(t * 2 + c.phase)));
        } else if (c.type === "school") {
          ctx.fillStyle = "#cfe9ff";
          for (let i = 0; i < c.n; i++) {
            const ox = Math.round(x + (i % 4) * 5 + Math.sin(t * 3 + i) * 1.5), oy = y + Math.floor(i / 4) * 4 + Math.round(Math.sin(t * 2 + i * 0.7) * 1.5);
            ctx.fillRect(ox, oy, 2, 1); ctx.fillRect(ox + (c.dir > 0 ? -1 : 2), oy, 1, 1);
          }
        } else if (c.type === "jelly") {
          const jx = Math.round(c.x * (IW - 20) + 10 + Math.sin(t * 0.4 + c.phase) * 8);
          const jy = y + Math.round(Math.sin(t * 1.4 + c.phase) * 3);
          ctx.globalAlpha = 0.85;
          ctx.drawImage(this.sprites.jelly[c.v], jx, jy);
          ctx.globalAlpha = 1;
        } else if (c.type === "krill") {
          for (let i = 0; i < c.n; i++) {
            const kx = Math.round(x + (i * 7) % 22 + Math.sin(t * 2.5 + i) * 2), ky = y + (i * 5) % 12 + Math.round(Math.cos(t * 2 + i) * 1.5);
            ctx.drawImage(this.sprites.krill[c.dir > 0 ? 1 : 0], kx, ky);
          }
        } else if (c.type === "vhs") {
          ctx.save();
          const vx = Math.round(c.x * (IW - 30) + 15), vy = y + Math.round(Math.sin(t * 0.8 + c.phase) * 3);
          ctx.drawImage(this.sprites.vhs, vx, vy);
          ctx.restore();
        } else if (c.type === "angler") {
          const s = this.sprites.angler[c.dir > 0 ? 1 : 0];
          const ax = Math.round(x), ay = y + Math.round(Math.sin(t + c.phase) * 2);
          ctx.drawImage(s, ax, ay);
          ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 4 + c.phase);
          ctx.fillStyle = "#fff59d";
          ctx.fillRect(ax + (c.dir > 0 ? 9 : -1), ay - 2, 4, 4);
          ctx.globalAlpha = 1;
        }
      }

      // --- marine snow in the deep ---
      ctx.fillStyle = "#cfe3ff";
      for (const s of this.snow) {
        if (s.m < 380) continue;
        const y = Math.round(toY(s.m + ((t * 4 * s.s) % 40)));
        if (y < 0 || y > IH) continue;
        ctx.globalAlpha = 0.35 * s.s;
        ctx.fillRect(Math.round(s.x * IW + Math.sin(t + s.m) * 2), y, 1, 1);
      }
      ctx.globalAlpha = 1;

      // --- bubbles ---
      if (Math.random() < 0.08) this.spawnBubble(false);
      if (!this.anim && Math.random() < 0.03) this.spawnBubble(true);
      for (let i = this.bubbles.length - 1; i >= 0; i--) {
        const b = this.bubbles[i];
        b.wy -= b.vy;
        const y = Math.round(b.wy - camY);
        if (y < -4 || b.wy < 0) { this.bubbles.splice(i, 1); continue; }
        if (y > IH + 6) continue;
        const x = Math.round(b.x + Math.sin(this.t * 3 + b.wob) * 1.2);
        ctx.fillStyle = "rgba(220,245,255,0.75)";
        if (b.r === 2) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x - 1, y + 2, 3, 1); ctx.fillRect(x - 2, y + 1, 1, 1); ctx.fillRect(x + 2, y + 1, 1, 1); }
        else ctx.fillRect(x, y, 1, 1);
      }
      if (this.bubbles.length > 220) this.bubbles.splice(0, this.bubbles.length - 220);

      // --- waves on the surface ---
      if (surfaceY > -6 && surfaceY < IH + 4) {
        for (let x = 0; x < IW; x++) {
          const w = Math.round(Math.sin(x * 0.18 + t * 2.2) * 1.2 + Math.sin(x * 0.07 - t * 1.3));
          ctx.fillStyle = "#e9fbff";
          ctx.fillRect(x, surfaceY + w - 1, 1, 1);
          ctx.fillStyle = "rgba(255,255,255,0.35)";
          ctx.fillRect(x, surfaceY + w, 1, 2);
        }
      }

      // --- speed streaks while plunging ---
      const flow = Math.abs(this.vel) * PPM * 1.35;
      ctx.fillStyle = "rgba(220,242,255,0.28)";
      for (let i = this.streaks.length - 1; i >= 0; i--) {
        const s = this.streaks[i];
        s.y -= (flow * (dt || 16)) / 1000;
        if (s.y + s.len < 0 || flow < 5) { this.streaks.splice(i, 1); continue; }
        ctx.fillRect(Math.round(s.x), Math.round(s.y), 1, Math.round(s.len));
      }

      // --- darkness with a headlamp around the bean ---
      const darkness = clamp((this.depth - 180) / 820, 0, 0.82);
      if (darkness > 0.01) {
        const d = this.dark.getContext("2d");
        d.clearRect(0, 0, IW, IH);
        d.globalCompositeOperation = "source-over";
        d.fillStyle = `rgba(1,3,10,${darkness})`;
        d.fillRect(0, 0, IW, IH);
        d.globalCompositeOperation = "destination-out";
        const rad = Math.min(IW, IH) * 0.42;
        const g = d.createRadialGradient(IW / 2, beanY, rad * 0.15, IW / 2, beanY, rad);
        g.addColorStop(0, "rgba(0,0,0,1)");
        g.addColorStop(0.6, "rgba(0,0,0,0.6)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        d.fillStyle = g;
        d.fillRect(0, 0, IW, IH);
        d.globalCompositeOperation = "source-over";
        ctx.drawImage(this.dark, 0, 0);
      }
      this.cv.style.transform = `translate3d(0, ${(-this.frac * this.scale).toFixed(2)}px, 0)`;
    }
  };

  // ============================================================
  // UI
  // ============================================================
  const el = {};
  const state = {
    dive: 1, prompts: [], game: null, pi: 0, phase: "intro",
    timer: null, readUntil: 0, endsAt: 0, lastTick: -1, suggestion: null, lastSuggestInput: "", archive: false
  };

  function tierPill(tier, extra) {
    const T = TIERS[tier];
    return `<span class="bn-pill bn-t-${tier}" style="--tc:${T.color}">${esc(T.name)}${extra || ""}</span>`;
  }

  function setDepthUI(m) {
    el.depthNum.textContent = Math.round(m).toLocaleString();
    el.zone.textContent = zoneName(m);
    // ruler
    const s = scene;
    if (!s.IW) return;
    const camY = s.depth * s.PPM - s.beanScreenY();
    const pxPerInternal = s.scale;
    el.rulerTicks.forEach((tk) => {
      const y = (tk.m * s.PPM - camY) * pxPerInternal;
      tk.node.style.transform = `translateY(${y.toFixed(1)}px)`;
      tk.node.style.opacity = y < -10 || y > el.stage.clientHeight + 10 ? 0 : 1;
    });
  }

  function buildRuler() {
    el.ruler.innerHTML = "";
    el.rulerTicks = [];
    for (let m = 0; m <= MAX_DEPTH; m += 100) {
      const n = document.createElement("div");
      n.className = "bn-tick" + (m % 500 === 0 ? " major" : "");
      n.innerHTML = `<i></i><span>${m}m</span>`;
      el.ruler.appendChild(n);
      el.rulerTicks.push({ m, node: n });
    }
  }

  function showScreen(html, cls) {
    el.panel.className = "bn-panel " + (cls || "");
    el.panel.innerHTML = html;
    el.panel.scrollTop = 0;
    el.panel.classList.remove("bn-in");
    void el.panel.offsetWidth;
    el.panel.classList.add("bn-in");
    updateFocus();
  }
  function hidePanel() {
    el.panel.classList.remove("bn-in");
    el.panel.classList.add("bn-out");
    updateFocus(true);
  }

  // keep the bean centred in the open water between the HUD and the panel
  function updateFocus(panelHidden) {
    if (!el.stage || !scene.cssH) return;
    const H = el.stage.clientHeight;
    const top = el.hud.offsetTop + el.hud.offsetHeight + 6;
    el.stage.style.setProperty("--hud-h", Math.round(top) + "px");
    const bottom = panelHidden || el.panel.classList.contains("bn-out") ? H * 0.86 : el.panel.offsetTop - 6;
    const half = scene.beanCssH() / 2 + 4;
    let y = (top + bottom) / 2;
    y = clamp(y, top + half, Math.max(top + half, H - half));
    scene.focusTarget = y;
  }

  // ---------- intro ----------
  function renderIntro() {
    state.phase = "intro";
    const date = fmtDate(diveDate(state.dive));
    const legend = TIER_ORDER.map((t) => `<li>${tierPill(t)}<b>${TIERS[t].pts}</b><span>+${TIERS[t].pts * 10}m</span></li>`).join("");
    showScreen(`
      <div class="bn-intro">
        <p class="bn-kicker">${state.archive ? "Archive" : "Daily Dive"} #${state.dive} · ${esc(date)}</p>
        <h1 class="bn-logo" aria-label="Beanillion">${"BEANILLION".split("").map((c, i) => `<span style="--i:${i}">${c}</span>`).join("")}</h1>
        <p class="bn-tag">Name the <b>rarest</b> Beanos answer you can. Obvious answers barely get you wet. Rare ones send the bean to the bottom.</p>
        <ul class="bn-legend">${legend}</ul>
        <p class="bn-meta">${PROMPTS_PER_DAY} prompt${PROMPTS_PER_DAY > 1 ? "s" : ""} · ${ANSWER_SECONDS} seconds each · one try a day</p>
        <button class="bn-btn bn-btn-go" id="bn-start" type="button">▼ Start the dive</button>
      </div>`, "bn-panel-intro");
    $("#bn-start").addEventListener("click", startDive);
  }

  function startDive() {
    sfx.sonar();
    const g = state.game;
    g.status = "playing";
    save();
    nextPrompt();
  }

  // ---------- prompt ----------
  function nextPrompt() {
    const g = state.game;
    state.pi = g.results.length;
    if (state.pi >= state.prompts.length) return finish();
    const p = state.prompts[state.pi];
    state.suggestion = null;
    state.lastSuggestInput = "";
    const now = Date.now();
    if (!g.current || g.current.pi !== state.pi) {
      g.current = { pi: state.pi, startedAt: now };
      save();
    }
    const elapsed = (now - g.current.startedAt) / 1000;
    state.readUntil = g.current.startedAt + READ_SECONDS * 1000;
    state.endsAt = g.current.startedAt + (READ_SECONDS + ANSWER_SECONDS) * 1000;
    if (elapsed >= READ_SECONDS + ANSWER_SECONDS) return timeUp();

    state.phase = "prompt";
    showScreen(`
      <div class="bn-q">
        <div class="bn-q-top">
          <span>Prompt ${state.pi + 1}/${state.prompts.length}</span>
          <span class="bn-clock" id="bn-clock">${ANSWER_SECONDS}</span>
        </div>
        <div class="bn-bar" id="bn-bar">${'<i></i>'.repeat(ANSWER_SECONDS)}</div>
        <h2 class="bn-prompt">${esc(p.q)}</h2>
        <form class="bn-form" id="bn-form" autocomplete="off">
          <input id="bn-input" type="text" maxlength="60" placeholder="Type an answer…" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Your answer">
          <button class="bn-btn bn-btn-dive" type="submit">Dive</button>
        </form>
        <div class="bn-feedback" id="bn-feedback" aria-live="polite"><span class="bn-ready">Get ready…</span></div>
      </div>`, "bn-panel-q");
    const input = $("#bn-input");
    input.focus({ preventScroll: true });
    input.addEventListener("input", () => {
      sfx.key();
      if (state.suggestion && norm(input.value) !== state.lastSuggestInput) {
        state.suggestion = null;
        $("#bn-feedback").innerHTML = "";
      }
    });
    $("#bn-form").addEventListener("submit", (e) => { e.preventDefault(); submit(input.value); });
    clearInterval(state.timer);
    state.lastTick = -1;
    state.timer = setInterval(tickTimer, 100);
    tickTimer();
  }

  function tickTimer() {
    const now = Date.now();
    const clock = $("#bn-clock"), bar = $("#bn-bar");
    if (!clock) return;
    if (now < state.readUntil) {
      const p = 1 - (state.readUntil - now) / (READ_SECONDS * 1000);
      bar.style.setProperty("--read", p.toFixed(3));
      bar.classList.add("reading");
      clock.textContent = ANSWER_SECONDS;
      return;
    }
    if (bar.classList.contains("reading")) {
      bar.classList.remove("reading");
      sfx.go();
      const fb = $("#bn-feedback");
      if (fb && fb.querySelector(".bn-ready")) fb.innerHTML = "";
    }
    const left = Math.max(0, (state.endsAt - now) / 1000);
    const secs = Math.ceil(left);
    clock.textContent = secs;
    const segs = bar.children;
    for (let i = 0; i < segs.length; i++) segs[i].classList.toggle("off", i >= secs);
    bar.classList.toggle("urgent", secs <= 5);
    clock.classList.toggle("urgent", secs <= 5);
    if (secs !== state.lastTick && secs <= 5 && secs > 0) sfx.tick(secs <= 3);
    state.lastTick = secs;
    if (left <= 0) timeUp();
  }

  function feedback(html, cls) {
    const fb = $("#bn-feedback");
    if (!fb) return;
    fb.className = "bn-feedback " + (cls || "");
    fb.innerHTML = html;
    if (cls === "bad") {
      const card = el.panel;
      card.classList.remove("bn-shake"); void card.offsetWidth; card.classList.add("bn-shake");
    }
  }

  function submit(raw) {
    if (state.phase !== "prompt") return;
    const p = state.prompts[state.pi];
    const input = $("#bn-input");
    const k = norm(raw);
    if (!k) return;
    // confirm a "Did you mean" by pressing Dive again
    if (state.suggestion && k === state.lastSuggestInput) return accept(state.suggestion[0], raw);
    const res = matchAnswer(raw, p.answers);
    if (res.type === "exact") return accept(res.answer, raw);
    if (res.type === "suggest") {
      sfx.suggest();
      state.suggestion = res.options;
      state.lastSuggestInput = k;
      const chips = res.options.map((a, i) => `<button type="button" class="bn-chip" data-i="${i}">${esc(a.name)}</button>`).join("");
      feedback(`<span class="bn-dym">Did you mean</span> ${chips}<span class="bn-dym">?</span>${res.options.length === 1 ? `<small>Press Dive again to confirm.</small>` : ""}`, "maybe");
      $("#bn-feedback").querySelectorAll(".bn-chip").forEach((b) => b.addEventListener("click", () => accept(res.options[Number(b.dataset.i)], raw)));
      return;
    }
    sfx.wrong();
    const lore = matchAnswer(raw, loreAnswers());
    const msg = lore.type === "exact"
      ? `Not recognized — real Beanos lore, but it doesn't fit this prompt.`
      : `Not recognized. Try another!`;
    feedback(`✕ ${esc(msg)}`, "bad");
    input.select();
  }

  function accept(answer, raw) {
    clearInterval(state.timer);
    state.phase = "diving";
    sfx.bubble();
    const g = state.game;
    const T = TIERS[answer.tier];
    g.results.push({ prompt: state.prompts[state.pi].id, input: raw, answer: answer.name, tier: answer.tier, pts: T.pts });
    g.current = null;
    save();
    const total = gameDepth(g);
    const last = g.results.length >= state.prompts.length;

    // 1) lock it in
    const input = $("#bn-input");
    if (input) { input.value = answer.name; input.disabled = true; }
    const btn = el.panel.querySelector(".bn-btn-dive"); if (btn) btn.disabled = true;
    feedback(`<span class="bn-locked">✓ Locked in: <b>${esc(answer.name)}</b></span>`, "good");

    let revealed = false;
    const reveal = () => {
      if (revealed) return;
      revealed = true;
      el.stage.removeEventListener("click", skip);
      el.banner.classList.add("bn-banner-out");
      showReveal(answer, T, last);
    };
    const skip = (e) => { if (state.phase === "banner" && !e.target.closest(".bn-icons")) reveal(); };

    // 2) panel slides away, bean dives, 3) tier appears when it lands
    setTimeout(() => {
      hidePanel();
      el.stage.classList.add("bn-diving");
      setTimeout(() => {
        scene.diveSequence(total, () => {
          el.stage.classList.remove("bn-diving");
          state.phase = "banner";
          showBanner(answer, T);
          sfx.reveal(answer.tier);
          celebrate(answer.tier);
          el.stage.addEventListener("click", skip);
          setTimeout(reveal, answer.tier === "O" ? 2600 : answer.tier === "D" ? 2100 : 1700);
        });
      }, 380);
    }, 650);
  }

  function celebrate(tier) {
    if (!window.beanosConfetti) return;
    const r = el.banner.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (tier === "O") { window.beanosConfetti.cannons(["#ffd23f", "#fff3a8", "#ffffff", "#ff9f43"]); window.beanosConfetti.burst(cx, cy, 80, ["#ffd23f", "#ffffff"]); }
    else if (tier === "D") window.beanosConfetti.burst(cx, cy, 70, ["#ff5ea8", "#ffffff", "#b48cff"]);
    else if (tier === "R") window.beanosConfetti.burst(cx, cy, 40, ["#b48cff", "#ffffff"]);
  }

  function showBanner(answer, T) {
    el.banner.innerHTML = `
      <div class="bn-banner-inner bn-r-${answer.tier}" style="--tc:${T.color}">
        <span class="bn-banner-rays" aria-hidden="true"></span>
        <span class="bn-banner-tier">${esc(T.name)}</span>
        <span class="bn-banner-pts">+${T.pts} pts · +${T.pts * 10}m</span>
      </div>`;
    const y = Math.max(el.hud.offsetTop + el.hud.offsetHeight + 10, scene.focus - scene.beanCssH() / 2 - 14);
    el.banner.style.top = y + "px";
    el.banner.className = "bn-banner";
    void el.banner.offsetWidth;
    el.banner.classList.add("bn-banner-in");
  }

  function showReveal(answer, T, last) {
    state.phase = "reveal";
    showScreen(`
      <div class="bn-reveal bn-r-${answer.tier}" style="--tc:${T.color}">
        <p class="bn-q-top"><span>Prompt ${state.pi + 1}/${state.prompts.length}</span><span>${esc(state.prompts[state.pi].q)}</span></p>
        <p class="bn-you">You said <b>${esc(answer.name)}</b></p>
        <div class="bn-tier-card">
          <span class="bn-tier-name">${esc(T.name)}</span>
          <span class="bn-tier-pts">+${T.pts} pts · <b>+${T.pts * 10}m</b></span>
          <span class="bn-tier-blurb">${esc(T.blurb)}</span>
          ${answer.note ? `<span class="bn-tier-note">${esc(answer.note)}</span>` : ""}
        </div>
        <button class="bn-btn bn-btn-go" id="bn-next" type="button">${last ? "Surface for results" : "▼ Descend"}</button>
      </div>`, "bn-panel-reveal");
    const b = $("#bn-next");
    b.addEventListener("click", () => {
      el.banner.className = "bn-banner";
      last ? finish() : nextPrompt();
    });
    setTimeout(() => { if (el.banner.classList.contains("bn-banner-out")) el.banner.className = "bn-banner"; }, 500);
    b.focus({ preventScroll: true });
  }

  function timeUp() {
    clearInterval(state.timer);
    state.phase = "reveal";
    sfx.timeout();
    const g = state.game;
    g.results.push({ prompt: state.prompts[state.pi].id, input: "", answer: null, tier: null, pts: 0 });
    g.current = null;
    save();
    const last = g.results.length >= state.prompts.length;
    showScreen(`
      <div class="bn-reveal bn-r-X">
        <p class="bn-q-top"><span>Prompt ${state.pi + 1}/${state.prompts.length}</span><span>${esc(state.prompts[state.pi].q)}</span></p>
        <div class="bn-tier-card"><span class="bn-tier-name">Time's up!</span><span class="bn-tier-pts">+0 pts · the bean stays put</span></div>
        <button class="bn-btn bn-btn-go" id="bn-next" type="button">${last ? "Surface for results" : "▼ Descend"}</button>
      </div>`, "bn-panel-reveal");
    $("#bn-next").addEventListener("click", () => (last ? finish() : nextPrompt()));
    $("#bn-next").focus();
  }

  // ---------- results ----------
  function shareText(n, g) {
    const depth = gameDepth(g);
    const row = g.results.map((r) => (r.tier ? TIERS[r.tier].emoji : "⬛")).join("");
    const names = PROMPTS_PER_DAY === 1 && g.results[0] && g.results[0].tier ? ` ${TIERS[g.results[0].tier].name}` : "";
    return `Beanillion #${n} 🫘 ${depth.toLocaleString()}m\n${row}${names}\n${SITE_URL}`;
  }

  function finish() {
    clearInterval(state.timer);
    const g = state.game;
    if (g.status !== "done") { g.status = "done"; g.finishedAt = Date.now(); save(); sfx.results(); }
    state.phase = "results";
    const depth = gameDepth(g);
    if (Math.abs(scene.depth - depth) > 1) scene.diveTo(depth);
    const st = computeStats();
    const rows = g.results.map((r, i) => {
      const p = buildPrompt(r.prompt);
      return `<li><span class="bn-res-q">${esc(p ? p.q : "")}</span>
        <span class="bn-res-a">${r.answer ? `<b>${esc(r.answer)}</b> ${tierPill(r.tier, ` · ${r.pts}`)}` : `<b>—</b> <span class="bn-pill bn-t-X">Time's up · 0</span>`}</span></li>`;
    }).join("");
    showScreen(`
      <div class="bn-results">
        <p class="bn-kicker">${g.archive ? "Archive" : "Daily Dive"} #${state.dive} · ${esc(fmtDate(diveDate(state.dive)))}</p>
        <h2 class="bn-final"><span id="bn-final-num">${depth.toLocaleString()}</span><small>m</small></h2>
        <p class="bn-final-zone">${esc(zoneName(depth))}</p>
        <ul class="bn-res-list">${rows}</ul>
        <div class="bn-res-actions">
          <button class="bn-btn bn-btn-go" id="bn-share" type="button">Share result</button>
          <button class="bn-btn" id="bn-sheet" type="button">Answer sheet</button>
        </div>
        <div class="bn-res-stats">
          <div><b>${st.played}</b><span>Dives</span></div>
          <div><b>${st.streak}</b><span>Streak</span></div>
          <div><b>${st.best.toLocaleString()}m</b><span>Deepest</span></div>
        </div>
        <p class="bn-next-dive">${g.archive ? `<a href="#" id="bn-today">Back to today's dive</a>` : `Next dive in <b id="bn-countdown">--:--:--</b>`}</p>
      </div>`, "bn-panel-results");
    $("#bn-share").addEventListener("click", () => copyShare(state.dive, g));
    $("#bn-sheet").addEventListener("click", () => openSheet());
    const today = $("#bn-today");
    if (today) today.addEventListener("click", (e) => { e.preventDefault(); loadDive(todayDiveNo(), false); });
    startCountdown();
  }

  function startCountdown() {
    clearInterval(state.cd);
    const tick = () => {
      const node = $("#bn-countdown");
      if (!node) { clearInterval(state.cd); return; }
      const now = new Date();
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      let s = Math.max(0, Math.floor((next - now) / 1000));
      if (s === 0) { clearInterval(state.cd); loadDive(todayDiveNo(), false); return; }
      const h = Math.floor(s / 3600); s %= 3600;
      const m = Math.floor(s / 60); s %= 60;
      node.textContent = [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
    };
    tick();
    state.cd = setInterval(tick, 1000);
  }

  function copyShare(n, g) {
    const text = shareText(n, g);
    const done = () => (window.beanosToast ? window.beanosToast("📋 Copied! Paste it in the group chat.") : alert("Copied!"));
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, done));
    } else fallbackCopy(text, done);
  }
  function fallbackCopy(text, done) {
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); done(); } catch (e) { window.prompt("Copy your result:", text); }
    ta.remove();
  }

  // ---------- modals ----------
  function openModal(title, body, cls) {
    el.modalTitle.textContent = title;
    el.modalBody.innerHTML = body;
    el.modal.className = "bn-modal open " + (cls || "");
    el.modal.querySelector(".bn-modal-close").focus();
  }
  function closeModal() { el.modal.className = "bn-modal"; const i = $("#bn-input"); if (i) i.focus({ preventScroll: true }); }

  function openSheet() {
    const g = state.game;
    const blocks = state.prompts.map((p, i) => {
      const mine = g.results[i] && g.results[i].answer;
      const groups = TIER_ORDER.map((t) => {
        const list = p.answers.filter((a) => a.tier === t).sort((a, b) => a.name.localeCompare(b.name));
        if (!list.length) return "";
        const items = list.map((a) => `<li class="${a.name === mine ? "mine" : ""}" title="${esc(a.note || "")}">${esc(a.name)}${a.note ? `<small>${esc(a.note)}</small>` : ""}</li>`).join("");
        if (t === "O") {
          const isMine = list.some((a) => a.name === mine);
          return `<div class="bn-sheet-tier bn-oiak ${isMine ? "flipped" : ""}">
            <h4>${tierPill("O")} <span>${TIERS.O.pts} pts</span></h4>
            <button type="button" class="bn-flip" ${isMine ? "hidden" : ""}>Tap to reveal the One in a Beanillion</button>
            <ul>${items}</ul></div>`;
        }
        return `<div class="bn-sheet-tier"><h4>${tierPill(t)} <span>${TIERS[t].pts} pts · ${list.length}</span></h4><ul>${items}</ul></div>`;
      }).join("");
      return `<section class="bn-sheet-q"><h3>${esc(p.q)}</h3><p class="bn-sheet-count">${p.answers.length} accepted answers</p>${groups}</section>`;
    }).join("");
    openModal("Answer sheet", blocks, "bn-modal-wide");
    el.modalBody.querySelectorAll(".bn-flip").forEach((b) => b.addEventListener("click", () => {
      b.closest(".bn-oiak").classList.add("flipped"); b.hidden = true; sfx.reveal("O");
    }));
  }

  function openHelp() {
    const rows = TIER_ORDER.map((t) => `<tr><td>${tierPill(t)}</td><td>${TIERS[t].pts}</td><td>${TIERS[t].pts * 10}m</td><td>${esc(TIERS[t].blurb)}</td></tr>`).join("");
    openModal("How to play", `
      <ol class="bn-how">
        <li>Every day there's <b>${PROMPTS_PER_DAY === 1 ? "one new prompt" : PROMPTS_PER_DAY + " new prompts"}</b>, the same for everyone — like <i>"Name a Beanos character"</i>.</li>
        <li>You get a quick look, then <b>${ANSWER_SECONDS} seconds</b> to type one answer and press <b>Dive</b> (or Enter).</li>
        <li>Any correct answer counts — but the <b>rarer</b> it is, the more points you score. Each point sends the bean <b>10 meters</b> deeper.</li>
        <li>Wrong answers cost nothing but time. Close spellings get a <b>"Did you mean…?"</b> — press Dive again to confirm.</li>
        <li>Capitals, "the", punctuation and plurals don't matter. Nicknames often work too.</li>
        <li>Leave mid-dive and the clock keeps running.</li>
      </ol>
      <table class="bn-tier-table"><thead><tr><th>Tier</th><th>Pts</th><th>Depth</th><th></th></tr></thead><tbody>${rows}</tbody></table>
      <p class="bn-small">Every answer comes from the Beanos Studios wiki. Rarity is how deep in Beanos lore an answer sits, not a vote. New dive every day at midnight.</p>
    `);
  }

  function openStats() {
    const st = computeStats();
    const maxT = Math.max(1, ...TIER_ORDER.map((t) => st.tally[t]), st.tally.X);
    const bars = TIER_ORDER.concat(["X"]).map((t) => {
      const T = TIERS[t] || { name: "Time's up", color: "#55607a" };
      const v = st.tally[t];
      return `<div class="bn-bar-row"><span>${esc(T.name)}</span><div><i style="width:${Math.max(4, (v / maxT) * 100)}%;background:${T.color}"></i></div><b>${v}</b></div>`;
    }).join("");
    openModal("Your dives", `
      <div class="bn-res-stats big">
        <div><b>${st.played}</b><span>Dives</span></div>
        <div><b>${st.streak}</b><span>Streak</span></div>
        <div><b>${st.maxStreak}</b><span>Best streak</span></div>
        <div><b>${st.best.toLocaleString()}m</b><span>Deepest</span></div>
        <div><b>${st.avg.toLocaleString()}m</b><span>Average</span></div>
      </div>
      <h4 class="bn-sub">Answers by tier</h4>
      <div class="bn-bars">${bars}</div>
      <p class="bn-small">Stats live in this browser.</p>`);
  }

  function openArchive() {
    const today = todayDiveNo();
    if (today <= 1) {
      openModal("Archive", `<p class="bn-small" style="font-size:1rem">Past dives show up here starting tomorrow. Today is Dive #1!</p>`);
      return;
    }
    const items = [];
    for (let n = today - 1; n >= 1; n--) {
      const g = memStore.games[n];
      const status = g && g.status === "done" ? `${gameDepth(g).toLocaleString()}m ${g.results.map((r) => (r.tier ? TIERS[r.tier].emoji : "⬛")).join("")}` : "Play";
      items.push(`<li><button type="button" data-n="${n}"><span>#${n}</span><span>${esc(fmtDate(diveDate(n)))}</span><b>${status}</b></button></li>`);
    }
    openModal("Archive", `<p class="bn-small">Missed a day? Play past dives here. They don't count toward your streak.</p><ul class="bn-archive">${items.join("")}</ul>`);
    el.modalBody.querySelectorAll("[data-n]").forEach((b) => b.addEventListener("click", () => { closeModal(); loadDive(Number(b.dataset.n), true); }));
  }

  // ---------- loading a dive ----------
  function loadDive(n, archive) {
    clearInterval(state.timer);
    clearInterval(state.cd);
    state.dive = n;
    state.archive = archive;
    state.prompts = promptIdsFor(n).map(buildPrompt).filter(Boolean);
    state.game = gameRecord(n);
    if (archive) state.game.archive = true;
    el.diveNo.textContent = `#${n}`;
    const depth = gameDepth(state.game);
    scene.anim = null;
    scene.depth = state.game.status === "done" ? depth : depth;
    if (state.game.status === "done") return finish();
    if (state.game.status === "playing") return nextPrompt();
    renderIntro();
  }

  function init() {
    load();
    const nav = document.querySelector(".site-nav");
    const setNav = () => { if (nav) document.documentElement.style.setProperty("--nav-h", nav.offsetHeight + "px"); };
    setNav();
    window.addEventListener("resize", setNav);
    el.stage = $("#bn-stage");
    el.panel = $("#bn-panel");
    el.depthNum = $("#bn-depth-num");
    el.zone = $("#bn-zone");
    el.ruler = $("#bn-ruler");
    el.diveNo = $("#bn-dive-no");
    el.hud = $("#bn-hud");
    el.banner = $("#bn-banner");
    el.modal = $("#bn-modal");
    el.modalTitle = $("#bn-modal-title");
    el.modalBody = $("#bn-modal-body");
    buildRuler();
    scene.init($("#bn-canvas"), $("#bn-bean"));
    scene.onDepth = setDepthUI;
    const onResize = () => { scene.resize(); updateFocus(); };
    window.addEventListener("resize", onResize);
    if (window.visualViewport) window.visualViewport.addEventListener("resize", () => setTimeout(updateFocus, 50));

    $("#bn-help").addEventListener("click", openHelp);
    $("#bn-stats").addEventListener("click", openStats);
    $("#bn-archive").addEventListener("click", openArchive);
    el.modal.querySelector(".bn-modal-close").addEventListener("click", closeModal);
    el.modal.addEventListener("click", (e) => { if (e.target === el.modal) closeModal(); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && el.modal.classList.contains("open")) closeModal();
      if (e.key === "Enter" && state.phase === "banner") { e.preventDefault(); el.stage.click(); return; }
      if (e.key === "Enter" && state.phase === "reveal" && !el.modal.classList.contains("open")) {
        const b = $("#bn-next"); if (b && !b.disabled && document.activeElement !== b) { e.preventDefault(); b.click(); }
      }
    });

    const m = /dive-(\d+)/.exec(location.hash);
    const today = todayDiveNo();
    if (m && Number(m[1]) < today) loadDive(Number(m[1]), true);
    else loadDive(today, false);

    if (!memStore.seenHelp) { memStore.seenHelp = true; save(); setTimeout(openHelp, 400); }
  }

  // exposed for testing in the console
  window.Beanillion = { buildPrompt, matchAnswer, promptIdsFor, todayDiveNo, TIERS };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
