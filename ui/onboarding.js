/* Flourish (FinnOS Browser) — Layout Onboarding Script (MIT) */
(() => {
  "use strict";

  const STORAGE_KEY = "flourish.layout.choice";
  let selected = "classic";
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "classic" || saved === "sidebar") selected = saved;
  } catch (_) {}

  const cards = Array.from(document.querySelectorAll(".ob-card"));
  const cmdEl = document.getElementById("ob-cmd");
  const statusEl = document.getElementById("ob-status");
  const copyBtn = document.getElementById("ob-copy");

  function applySelection(layout) {
    selected = layout === "sidebar" ? "sidebar" : "classic";
    for (const card of cards) {
      const match = card.dataset.layout === selected;
      card.classList.toggle("is-selected", match);
      card.setAttribute("aria-checked", match ? "true" : "false");
    }
    const label = selected === "sidebar" ? "Sidebar" : "Classic";
    if (cmdEl) cmdEl.textContent = `flourish-launcher --layout ${selected}`;
    if (statusEl) statusEl.textContent = `Selected: ${label}`;
    try {
      localStorage.setItem(STORAGE_KEY, selected);
    } catch (_) {}
  }

  for (const card of cards) {
    card.addEventListener("click", () => applySelection(card.dataset.layout));
  }

  copyBtn?.addEventListener("click", async () => {
    const cmd = `flourish-launcher --layout ${selected}`;
    try {
      await navigator.clipboard.writeText(cmd);
      copyBtn.textContent = "Copied";
    } catch (_) {
      copyBtn.textContent = "Unavailable";
    }
    setTimeout(() => {
      copyBtn.textContent = "Copy";
    }, 1600);
  });

  applySelection(selected);
})();
