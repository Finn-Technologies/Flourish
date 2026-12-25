/* Flourish (FinnOS Browser) - Layout Onboarding Script (MIT) */
(() => {
  "use strict";

  const STORAGE_KEY = "flourish.layout.choice";
  let selected = "classic";
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "classic" || saved === "sidebar") selected = saved;
  } catch (_) {}

  const cards = Array.from(document.querySelectorAll(".ob-card"));
  const statusEl = document.getElementById("ob-status");

  function applySelection(layout, announce = false) {
    selected = layout === "sidebar" ? "sidebar" : "classic";
    for (const card of cards) {
      const match = card.dataset.layout === selected;
      card.classList.toggle("is-selected", match);
      card.setAttribute("aria-checked", match ? "true" : "false");
      card.tabIndex = match ? 0 : -1;
    }
    const label = selected === "sidebar" ? "Sidebar" : "Classic";
    if (statusEl) statusEl.textContent = `${label} selected`;
    try {
      localStorage.setItem(STORAGE_KEY, selected);
    } catch (_) {}
    if (announce && window.FlourishIPC) {
      window.FlourishIPC.send({ op: "layout", layout: selected });
    }
  }

  for (const [index, card] of cards.entries()) {
    card.addEventListener("click", () => {
      applySelection(card.dataset.layout, true);
    });
    card.addEventListener("keydown", (ev) => {
      const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
      if (!keys.includes(ev.key)) return;
      ev.preventDefault();
      const step = ev.key === "ArrowRight" || ev.key === "ArrowDown" ? 1 : -1;
      const next = cards[(index + step + cards.length) % cards.length];
      next.focus();
      applySelection(next.dataset.layout, true);
    });
  }

  applySelection(selected);
})();
