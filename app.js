// Sunny's Advent in New York
// Door contents live in doors.js (generated from content.json by tools/encode.py).

(function () {
  "use strict";

  const KEY = "sunny-nyc-2026";           // must match tools/encode.py
  const YEAR = 2026;
  const MONTH = 12;
  const FIRST_DAY = 6;            // Dec 6 is the wide welcome door above the grid
  const LAST_DAY = 14;
  const TIME_ZONE = "America/New_York";
  // Shuffled like a real advent calendar.
  const WELCOME_DAY = 6;
  const DOOR_ORDER = [WELCOME_DAY, 10, 7, 13, 9, 14, 8, 12, 11];
  const STORAGE_KEY = "sunny-advent-opened";

  // ---------- Dates ----------

  const pad = (n) => String(n).padStart(2, "0");
  const isoFor = (day) => `${YEAR}-${pad(MONTH)}-${pad(day)}`;

  function addDays(iso, n) {
    const d = new Date(iso + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }

  // Today's date in New York, or a preview date from ?date=YYYY-MM-DD.
  function today() {
    const preview = new URLSearchParams(location.search).get("date");
    if (preview && /^\d{4}-\d{2}-\d{2}$/.test(preview)) return preview;
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
    }).format(new Date());
  }

  function pretty(iso, opts) {
    return new Date(iso + "T12:00:00Z").toLocaleDateString("de-DE",
      Object.assign({ timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }, opts));
  }

  // ---------- Content ----------

  function decode(blob) {
    const bin = atob(blob);
    const key = new TextEncoder().encode(KEY);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i) ^ key[i % key.length];
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  let doors = {};
  try {
    for (const d of decode(window.DOORS || "")) doors[d.day] = d;
  } catch (e) {
    console.error("Could not read doors.js", e);
  }

  // Phones can keep an old copy of doors.js for a long time. Ask the server for
  // the newest one in the background and swap it in if the texts changed.
  fetch("doors.js?fresh=" + Date.now(), { cache: "no-store" })
    .then((r) => (r.ok ? r.text() : ""))
    .then((js) => {
      const m = js.match(/window\.DOORS\s*=\s*"([^"]*)"/);
      if (!m || m[1] === window.DOORS) return;
      const fresh = {};
      for (const d of decode(m[1])) fresh[d.day] = d;
      window.DOORS = m[1];
      doors = fresh;
    })
    .catch(() => { /* offline: keep what we have */ });

  // A phone may show a tab from hours ago without reloading it. When the page
  // comes back after a while (or from the back/forward cache), load it fresh so
  // new doors unlock and new texts appear.
  let hiddenAt = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt > 30 * 60 * 1000) location.reload();
  });
  addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); });

  // ---------- Remember opened doors (per device) ----------

  // Hidden helper: ?reset clears the remembered doors on this device,
  // then removes itself from the address (other parameters like ?date stay).
  (function resetIfAsked() {
    const params = new URLSearchParams(location.search);
    if (!params.has("reset")) return;
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
    params.delete("reset");
    const qs = params.toString();
    history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
  })();

  function loadOpened() {
    try { return new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]")); }
    catch (e) { return new Set(); }
  }
  const opened = loadOpened();
  function markOpened(day) {
    opened.add(day);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify([...opened])); } catch (e) { /* ignore */ }
  }

  // ---------- State ----------

  function stateFor(day, now) {
    const iso = isoFor(day);
    return now < iso ? "locked" : "available";
  }

  // ---------- Render ----------

  const grid = document.getElementById("grid");
  const now = today();

  const dayIcons = { 6: "💌", 7: "✈️", 8: "🗽", 9: "🍎", 10: "⛸️", 11: "🎄", 12: "☕", 13: "🎁", 14: "❤️" };

  function render() {
    grid.innerHTML = "";
    DOOR_ORDER.forEach((day, i) => {
      const state = stateFor(day, now);
      const btn = document.createElement("button");
      btn.type = "button";
      const look = day === WELCOME_DAY ? "door-wide" : i % 2 ? "door-red" : "door-green";
      btn.className = `door ${look} is-${state}` + (opened.has(day) ? " is-open" : "");
      btn.dataset.day = day;
      const label = state === "locked" ? day + ". Dez." : opened.has(day) ? "Geöffnet" : day === WELCOME_DAY ? "Hier beginnt's" : "Öffne mich";
      btn.setAttribute("aria-label", `Türchen ${day}, ${label}`);
      btn.innerHTML = `
        <span class="door-inside" aria-hidden="true">${dayIcons[day] || "⭐"}</span>
        <span class="door-panel" aria-hidden="true">
          <span class="door-number">${day}</span>
          <span class="door-label">${label}</span>
          <span class="door-knob"></span>
        </span>`;
      btn.addEventListener("click", () => onDoor(btn, day, state));
      grid.appendChild(btn);
    });

    const todayEl = document.getElementById("today");
    const first = isoFor(FIRST_DAY);
    const last = addDays(isoFor(LAST_DAY), 1);
    if (now < first) todayEl.textContent = `Das erste Türchen öffnet sich am ${pretty(first)} ✨`;
    else if (now <= last) todayEl.textContent = `Heute in New York: ${pretty(now)}`;
    else todayEl.textContent = "Willkommen zu Hause ❤️";
  }

  // ---------- Interactions ----------

  const toastEl = document.getElementById("toast");
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3200);
  }

  function shake(btn) {
    btn.classList.remove("shake");
    void btn.offsetWidth;
    btn.classList.add("shake");
  }

  function onDoor(btn, day, state) {
    if (state === "locked") {
      shake(btn);
      toast(`Geduld! Dieses Türchen öffnet sich am ${pretty(isoFor(day), { weekday: "short", month: "short" })} 🎄`);
      return;
    }
    const wasOpen = btn.classList.contains("is-open");
    btn.classList.add("is-open");
    btn.querySelector(".door-label").textContent = "Geöffnet";
    markOpened(day);
    setTimeout(() => showReveal(day), wasOpen ? 0 : 750);
  }

  const dialog = document.getElementById("reveal");
  function showReveal(day) {
    const d = doors[day] || { title: "Kommt bald", text: "Dieses Türchen wird gerade noch mit Liebe gefüllt." };
    document.getElementById("reveal-date").textContent = pretty(isoFor(day));
    document.getElementById("reveal-title").textContent = d.title || "";
    const textEl = document.getElementById("reveal-text");
    textEl.textContent = d.text || "";
    textEl.hidden = !d.text;

    // Optional voucher card: { kicker, number, icon, title, body, meta: [[label, value], ...] }
    const voucher = document.getElementById("reveal-voucher");
    const v = d.voucher;
    voucher.hidden = !v;
    dialog.classList.toggle("has-voucher", !!v);
    if (v) {
      voucher.querySelector(".voucher-kicker").textContent = v.kicker || "Gutschein";
      document.getElementById("voucher-no").textContent = v.number || "";
      document.getElementById("voucher-icon").textContent = v.icon || "🎁";
      document.getElementById("voucher-title").textContent = v.title || "";
      document.getElementById("voucher-body").textContent = v.body || "";
      const meta = document.getElementById("voucher-meta");
      meta.innerHTML = "";
      for (const [label, value] of v.meta || []) {
        const row = document.createElement("div");
        const dt = document.createElement("dt"); dt.textContent = label;
        const dd = document.createElement("dd"); dd.textContent = value;
        row.append(dt, dd); meta.appendChild(row);
      }
      meta.hidden = !(v.meta && v.meta.length);

      // Optional tear-off stubs: "stubs": [{ "label": "Nr. 1", "value": "1 Woche" }, ...]
      const stubs = document.getElementById("voucher-stubs");
      stubs.innerHTML = "";
      for (const s of v.stubs || []) {
        const el = document.createElement("div");
        el.className = "voucher-stub";
        const icon = document.createElement("span"); icon.className = "stub-icon"; icon.textContent = s.icon || v.stubIcon || "🎟️";
        const val = document.createElement("strong"); val.textContent = s.value || "";
        const lab = document.createElement("span"); lab.className = "stub-label"; lab.textContent = s.label || "";
        el.append(icon, val, lab); stubs.appendChild(el);
      }
      stubs.hidden = !(v.stubs && v.stubs.length);
    }

    const img = document.getElementById("reveal-image");
    if (d.image) { img.src = d.image; img.alt = d.imageAlt || ""; img.hidden = false; }
    else { img.hidden = true; img.removeAttribute("src"); }

    const link = document.getElementById("reveal-link");
    if (d.link) { link.href = d.link; link.textContent = d.linkText || "Öffnen"; link.hidden = false; }
    else { link.hidden = true; }

    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    burst();
  }

  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });

  // ---------- Skyline ----------

  function drawSkyline() {
    const svg = document.getElementById("skyline");
    const W = 1600, H = 170;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let parts = "";
    let x = 0;
    while (x < W) {
      const w = 40 + rnd() * 70;
      const h = 45 + rnd() * 90;
      parts += `<rect x="${x.toFixed(1)}" y="${(H - h).toFixed(1)}" width="${(w + 1).toFixed(1)}" height="${h.toFixed(1)}" fill="var(--building)"/>`;
      for (let wy = H - h + 10; wy < H - 8; wy += 14) {
        for (let wx = x + 7; wx < x + w - 8; wx += 12) {
          if (rnd() < 0.28) {
            parts += `<rect x="${wx.toFixed(1)}" y="${wy.toFixed(1)}" width="5" height="7" fill="var(--window)" opacity="${(0.5 + rnd() * 0.5).toFixed(2)}"/>`;
          }
        }
      }
      x += w;
    }
    // A tall stepped tower with a spire, and a small star on top.
    const cx = W * 0.5;
    parts += `<g fill="var(--building)">
      <rect x="${cx - 46}" y="${H - 120}" width="92" height="120"/>
      <rect x="${cx - 32}" y="${H - 150}" width="64" height="30"/>
      <rect x="${cx - 20}" y="${H - 168}" width="40" height="18"/>
      <rect x="${cx - 4}" y="${H - 200}" width="8" height="32"/>
    </g>`;
    svg.setAttribute("viewBox", `0 -40 ${W} ${H + 40}`);
    parts += `<text x="${cx}" y="${H - 202}" font-size="22" text-anchor="middle">⭐</text>`;
    svg.innerHTML = parts;
  }

  // ---------- Snow ----------

  function snow() {
    const canvas = document.getElementById("snow");
    const ctx = canvas.getContext("2d");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let flakes = [];
    let W, H, dpr;
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.width = innerWidth * dpr;
      H = canvas.height = innerHeight * dpr;
      const count = Math.round((innerWidth * innerHeight) / 9000);
      flakes = Array.from({ length: count }, () => ({
        x: Math.random() * W, y: Math.random() * H,
        r: (0.8 + Math.random() * 2.2) * dpr,
        s: (0.3 + Math.random() * 0.9) * dpr,
        d: Math.random() * Math.PI * 2,
      }));
    }
    function frame() {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "rgba(255,255,255,.85)";
      for (const f of flakes) {
        f.y += f.s; f.d += 0.01; f.x += Math.sin(f.d) * 0.4 * dpr;
        if (f.y > H) { f.y = -5; f.x = Math.random() * W; }
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      }
      if (!reduce) requestAnimationFrame(frame);
    }
    addEventListener("resize", resize);
    resize();
    frame();
  }

  // A little sparkle burst when a door opens.
  function burst() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const symbols = ["✨", "❄️", "⭐", "❤️"];
    for (let i = 0; i < 18; i++) {
      const s = document.createElement("span");
      s.textContent = symbols[i % symbols.length];
      s.style.cssText = `position:fixed;left:50%;top:50%;z-index:20;pointer-events:none;font-size:${14 + Math.random() * 14}px;transition:transform 1.1s cubic-bezier(.1,.8,.3,1),opacity 1.1s;`;
      document.body.appendChild(s);
      const a = Math.random() * Math.PI * 2, dist = 120 + Math.random() * 160;
      requestAnimationFrame(() => {
        s.style.transform = `translate(${Math.cos(a) * dist}px, ${Math.sin(a) * dist}px) rotate(${Math.random() * 360}deg)`;
        s.style.opacity = "0";
      });
      setTimeout(() => s.remove(), 1200);
    }
  }

  drawSkyline();
  render();
  snow();
})();
