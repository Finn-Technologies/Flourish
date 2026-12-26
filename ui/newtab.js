/* Flourish (FinnOS Browser) - Minimal New Tab + Flowing Contour Canvas (MIT)
 * Search engine comes strictly from Settings -> Search (flourish.settings.v2).
 * Zero telemetry, zero external requests, pauses on hidden tabs & reduced motion. */
(() => {
  "use strict";

  const STORAGE_PINS_KEY = "flourish.newtab.pins.v2";
  const MAX_CUSTOM_PINS = 8;

  const DEFAULT_FAVORITES = [
    { label: "DuckDuckGo", url: "https://duckduckgo.com/" },
    { label: "Wikipedia", url: "https://www.wikipedia.org/" },
    { label: "GitHub", url: "https://github.com/" },
    { label: "FinnOS", url: "https://finn-os.org/" },
  ];

  // Must stay in sync with the engines shipped in the browser runtime.
  const ENGINES = {
    ddg: { name: "DuckDuckGo", tpl: (q) => `https://duckduckgo.com/?q=${encodeURIComponent(q)}` },
    google: { name: "Google", tpl: (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}` },
    bing: { name: "Bing", tpl: (q) => `https://www.bing.com/search?q=${encodeURIComponent(q)}` },
    wiki: { name: "Wikipedia", tpl: (q) => `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(q)}` },
  };

  function getActiveEngine() {
    try {
      const cfg = window.FlourishTheme?.loadSettings?.();
      const stored = localStorage.getItem("flourish.settings.v2");
      if (stored && cfg?.engine && ENGINES[cfg.engine]) return cfg.engine;
      // Fresh profile: localStorage has no Settings yet. Use the engine the
      // launcher persisted for this profile so New Tab matches the address bar.
      const seeded = window.FlourishProfileDefaults?.engine;
      if (ENGINES[seeded]) return seeded;
      if (cfg?.engine && ENGINES[cfg.engine]) return cfg.engine;
      const legacy = localStorage.getItem("flourish.newtab.engine.v1");
      if (legacy && ENGINES[legacy]) return legacy;
    } catch (_) {}
    return "ddg";
  }

  let favorites = [...DEFAULT_FAVORITES];

  function safeHttpUrl(raw) {
    const s = (raw || "").trim();
    if (!s || /\s|\\/.test(s)) return null;
    const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(s) ? s : `https://${s}`;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
      if (parsed.username || parsed.password) return null;
      return parsed.href;
    } catch (_) {
      return null;
    }
  }

  function resolveInput(raw) {
    const q = (raw || "").trim();
    if (!q) return null;
    if (/^(https?|about):/i.test(q)) return q;
    const looksLikeHost =
      !q.includes(" ") && (q.includes(".") || q === "localhost" || q.startsWith("localhost:"));
    if (looksLikeHost) {
      const normalized = safeHttpUrl(q);
      if (normalized) return normalized;
    }
    const engine = ENGINES[getActiveEngine()] || ENGINES.ddg;
    return engine.tpl(q);
  }

  function displayHost(url) {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch (_) {
      return "";
    }
  }

  function initialLetter(label, url) {
    const src = (label || "").trim() || displayHost(url);
    return (src[0] || "F").toUpperCase();
  }

  function updateClock() {
    const now = new Date();
    const timeEl = document.getElementById("nt-time");
    const dateEl = document.getElementById("nt-date");
    if (timeEl) {
      timeEl.textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    }
    if (dateEl) {
      dateEl.textContent = now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
    }
  }

  function saveLocalPins() {
    try {
      localStorage.setItem(STORAGE_PINS_KEY, JSON.stringify(favorites));
    } catch (_) {}
  }

  function loadLocalPins() {
    try {
      const raw = localStorage.getItem(STORAGE_PINS_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return null;
      const clean = parsed
        .filter((item) => item && typeof item.label === "string" && safeHttpUrl(item.url))
        .map((item) => ({ label: item.label.trim(), url: safeHttpUrl(item.url) }))
        .slice(0, MAX_CUSTOM_PINS);
      // Keep an empty list: removing every favorite must survive a reload
      // and show the empty state instead of restoring the defaults.
      return clean;
    } catch (_) {
      return null;
    }
  }

  function renderFavorites() {
    const grid = document.getElementById("nt-grid");
    const emptyEl = document.getElementById("nt-fav-empty");
    if (!grid) return;
    grid.textContent = "";
    if (emptyEl) emptyEl.hidden = favorites.length > 0;
    favorites.slice(0, MAX_CUSTOM_PINS).forEach((item, idx) => {
      const validUrl = safeHttpUrl(item.url);
      if (!validUrl) return;

      const wrap = document.createElement("div");
      wrap.className = "nt-tile-wrap";

      const a = document.createElement("a");
      a.className = "nt-tile";
      a.href = validUrl;
      a.title = validUrl;

      const badge = document.createElement("span");
      badge.className = "nt-tile-badge";
      badge.setAttribute("aria-hidden", "true");
      badge.textContent = initialLetter(item.label, validUrl);

      const label = document.createElement("span");
      label.className = "nt-tile-label";
      label.textContent = item.label || displayHost(validUrl);

      a.append(badge, label);

      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "nt-tile-remove";
      rm.setAttribute("aria-label", `Remove ${item.label || validUrl}`);
      const xIc = document.createElement("span");
      xIc.className = "nt-x-icon";
      xIc.setAttribute("aria-hidden", "true");
      rm.append(xIc);
      rm.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        favorites.splice(idx, 1);
        saveLocalPins();
        renderFavorites();
      });

      wrap.append(a, rm);
      grid.append(wrap);
    });
  }

  // Flowing contour-line canvas animation (subtle, architectural, accent-synced)
  function startContourCanvas() {
    const canvas = document.getElementById("nt-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const settingsReduced = () => document.documentElement.dataset.motion === "reduced";
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let pointerX = 0.5;
    let pointerY = 0.5;
    let targetX = 0.5;
    let targetY = 0.5;
    let t = 0;

    function hexToRgb(hex) {
      const m = /^#?([0-9a-f]{6})$/i.exec((hex || "").trim());
      if (!m) return { r: 0, g: 102, b: 219 };
      const v = m[1];
      return {
        r: parseInt(v.slice(0, 2), 16),
        g: parseInt(v.slice(2, 4), 16),
        b: parseInt(v.slice(4, 6), 16),
      };
    }

    function accentRgb() {
      const cs = getComputedStyle(document.documentElement);
      return hexToRgb(cs.getPropertyValue("--finn-accent") || "#0066DB");
    }

    function isDark() {
      const theme = document.documentElement.dataset.theme;
      if (theme === "dark") return true;
      if (theme === "light") return false;
      return !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawFrame() {
      ctx.clearRect(0, 0, width, height);
      const { r, g, b } = accentRgb();
      const dark = isDark();
      const lines = 12;
      const baseAlpha = dark ? 0.14 : 0.10;
      const step = 18;
      const px = (pointerX - 0.5) * 42;
      const py = (pointerY - 0.5) * 28;

      ctx.lineWidth = 1.1;

      for (let i = 0; i < lines; i += 1) {
        const ratio = i / (lines - 1);
        const yBase = height * (0.18 + ratio * 0.68) + py * (ratio - 0.5);
        const ampA = 22 + Math.sin(i * 0.7) * 14;
        const ampB = 12 + Math.cos(i * 0.9) * 8;
        const alpha = baseAlpha * (1 - Math.abs(ratio - 0.52) * 0.85);
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;

        ctx.beginPath();
        for (let x = -20; x <= width + 20; x += step) {
          const nx = x / Math.max(width, 640);
          const wave =
            Math.sin(nx * 3.1 + t * 0.42 + i * 0.42 + px * 0.008) * ampA +
            Math.cos(nx * 5.2 - t * 0.28 + i * 0.25) * ampB;
          const y = yBase + wave;
          if (x === -20) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }

    function tick() {
      if (settingsReduced()) {
        drawFrame();
        rafId = 0;
        return;
      }
      pointerX += (targetX - pointerX) * 0.04;
      pointerY += (targetY - pointerY) * 0.04;
      t += 0.012;
      drawFrame();
      rafId = requestAnimationFrame(tick);
    }
    window.addEventListener("flourish-theme-change", () => {
      drawFrame();
      if (settingsReduced()) {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!reduce && !rafId && !document.hidden) {
        rafId = requestAnimationFrame(tick);
      }
    });

    resize();
    drawFrame();

    window.addEventListener("resize", () => {
      resize();
      if (reduce) drawFrame();
    });

    if (!reduce) {
      window.addEventListener("pointermove", (e) => {
        targetX = e.clientX / Math.max(width, 1);
        targetY = e.clientY / Math.max(height, 1);
      }, { passive: true });

      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          cancelAnimationFrame(rafId);
        } else {
          if (!settingsReduced()) rafId = requestAnimationFrame(tick);
        }
      });

      if (!settingsReduced()) rafId = requestAnimationFrame(tick);
    }
  }

  // Search form (engine configured in Settings -> Search). The field never
  // names the engine; the engine is only chosen once, in Settings.
  const form = document.getElementById("nt-search-form");
  const input = document.getElementById("nt-search-input");
  function syncPlaceholder() {
    if (!input) return;
    input.placeholder = "Search or enter an address";
  }
  syncPlaceholder();

  if (form && input) {
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const target = resolveInput(input.value);
      if (target) window.location.assign(target);
    });
  }

  window.addEventListener("storage", (ev) => {
    if (ev.key === "flourish.settings.v2" || ev.key === "flourish.newtab.engine.v1") {
      refreshTheme();
    }
  });

  // Keyboard shortcuts
  document.addEventListener("keydown", (ev) => {
    const tag = (document.activeElement && document.activeElement.tagName) || "";
    if (ev.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA") {
      ev.preventDefault();
      if (input) input.focus();
    } else if (ev.key === "Escape") {
      const addForm = document.getElementById("nt-add-form");
      if (addForm && !addForm.hidden) {
        addForm.hidden = true;
        document.getElementById("nt-add-toggle")?.setAttribute("aria-expanded", "false");
      } else if (input && document.activeElement === input && input.value) {
        input.value = "";
      }
    }
  });

  // Add favorite form
  const addToggle = document.getElementById("nt-add-toggle");
  const addForm = document.getElementById("nt-add-form");
  const addCancel = document.getElementById("nt-add-cancel");
  const formError = document.getElementById("nt-form-error");
  const labelInput = document.getElementById("nt-pin-label");
  const urlInput = document.getElementById("nt-pin-url");

  if (addToggle && addForm) {
    addToggle.addEventListener("click", () => {
      const next = addForm.hidden;
      addForm.hidden = !next;
      addToggle.setAttribute("aria-expanded", next ? "true" : "false");
      if (formError) formError.hidden = true;
      if (next && labelInput) labelInput.focus();
    });
    addCancel?.addEventListener("click", () => {
      addForm.hidden = true;
      addToggle.setAttribute("aria-expanded", "false");
      if (formError) formError.hidden = true;
    });
    addForm.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const label = (labelInput?.value || "").trim();
      const validUrl = safeHttpUrl(urlInput?.value || "");
      if (!label) {
        if (formError) {
          formError.textContent = "Enter a short name.";
          formError.hidden = false;
        }
        return;
      }
      if (!validUrl) {
        if (formError) {
          formError.textContent = "Use a valid http:// or https:// address.";
          formError.hidden = false;
        }
        return;
      }
      if (favorites.length >= MAX_CUSTOM_PINS) favorites.pop();
      favorites.push({ label, url: validUrl });
      saveLocalPins();
      renderFavorites();
      addForm.reset();
      addForm.hidden = true;
      addToggle.setAttribute("aria-expanded", "false");
      if (formError) formError.hidden = true;
    });
  }

  // Respect Settings -> Home toggles and re-apply them when another page changes Settings.
  function applyVisibility(cfg) {
    const clockEl = document.getElementById("nt-clock");
    const favSection = document.getElementById("nt-favorites");
    if (clockEl) clockEl.hidden = cfg.showClock === false;
    if (favSection) favSection.hidden = cfg.showFavorites === false;
  }
  function refreshTheme() {
    const cfg = window.FlourishTheme?.loadSettings?.() || {};
    applyVisibility(cfg);
    syncPlaceholder();
    window.FlourishTheme?.applyTheme?.(cfg);
  }
  refreshTheme();

  // The clock shows minutes, so wake exactly at the next minute boundary
  // instead of polling four times a minute. A hidden tab catches up on return.
  function scheduleClock() {
    updateClock();
    const now = new Date();
    const untilNextMinute = (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 50;
    setTimeout(() => {
      updateClock();
      scheduleClock();
    }, Math.max(1000, untilNextMinute));
  }
  scheduleClock();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) updateClock();
  });
  startContourCanvas();

  const localPins = loadLocalPins();
  if (localPins) {
    favorites = localPins;
    renderFavorites();
  } else {
    renderFavorites();
    fetch("newtab-pins.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          const valid = data
            .filter((item) => item && typeof item.label === "string" && safeHttpUrl(item.url))
            .map((item) => ({ label: item.label.trim(), url: safeHttpUrl(item.url) }));
          if (valid.length > 0) {
            favorites = valid;
            renderFavorites();
          }
        }
      })
      .catch(() => {});
  }
})();
