// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors

// Shared Quiet Glass UI primitives: menu builder, modal dialog helper, confirm
// dialog, toast host, and theme/transparency helpers.

const HTML_NS = "http://www.w3.org/1999/xhtml";

function el(doc, tag, className = "", attrs = {}) {
  const node = doc.createElementNS(HTML_NS, tag);
  if (className) {
    node.className = className;
  }
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v === null || v === undefined) {
      continue;
    }
    node.setAttribute(k, v === true ? "" : String(v));
  }
  return node;
}

export function resolveTransparency(win, value) {
  if (value === "on" || value === "off") {
    return value;
  }
  try {
    if (win.matchMedia("(prefers-reduced-transparency: reduce)").matches) {
      return "off";
    }
  } catch (_) {}
  return "on";
}

export function applyThemeAttrs(root, state) {
  try {
    const style = root.style;
    const accent = state.accentColor || "#6746E8";
    const accent2 = state.accentColor2 || "#12B5C9";
    style.setProperty("--fl-accent", accent);
    style.setProperty("--fl-accent-ink", accent);
    style.setProperty("--fl-accent-2", accent2);
    style.setProperty("--fl-blur-panel", `${state.glassBlur ?? 35}px`);
    style.setProperty("--fl-chrome-bg", `color-mix(in srgb, ${accent} ${state.ambientTint ?? 12}%, var(--fl-chrome))`);
    style.setProperty("--fl-chrome-alpha", String((state.chromeOpacity ?? 85) / 100));
    style.setProperty("--fl-gradient-accent", state.gradientAccent === false ? "none" : `linear-gradient(120deg, ${accent}, ${accent2})`);
  } catch (_) {}
  root.setAttribute("data-flourish-layout", state.layout);
  if (state.theme === "light" || state.theme === "dark") {
    root.setAttribute("data-fl-theme", state.theme);
  } else {
    root.removeAttribute("data-fl-theme");
  }
  root.setAttribute(
    "data-fl-transparency",
    resolveTransparency(root.ownerGlobal, state.reduceTransparency)
  );
  root.setAttribute("data-fl-ready", "true");
}

let activeMenu = null;

export function closeActiveMenu(restoreFocus = true) {
  if (!activeMenu) {
    return;
  }
  const { panel, opener, cleanup } = activeMenu;
  activeMenu = null;
  cleanup();
  panel.remove();
  if (restoreFocus && opener && typeof opener.focus === "function") {
    try {
      opener.focus();
    } catch (_) {}
  }
}

/**
 * Open a one-column Quiet Glass menu.
 * items: {type:"item", id, label, icon?, shortcut?, checked?, disabled?, tooltip?, destructive?, onActivate?}
 *        {type:"label", label} | {type:"separator"} | {type:"header", label, dot?}
 */
export function openMenu(win, anchor, items, { id = "fl-menu", x = null, y = null, onClose = null } = {}) {
  closeActiveMenu(false);
  const doc = win.document;
  const panel = el(doc, "div", "fl-menu", { id, role: "menu", tabindex: "-1" });
  const rows = [];
  for (const item of items) {
    if (!item) {
      continue;
    }
    if (item.type === "separator") {
      panel.appendChild(el(doc, "div", "fl-menu-separator", { role: "separator" }));
      continue;
    }
    if (item.type === "label") {
      const g = el(doc, "div", "fl-menu-group-label", { role: "presentation" });
      g.textContent = item.label;
      panel.appendChild(g);
      continue;
    }
    if (item.type === "header") {
      const header = el(doc, "div", "fl-menu-header", { role: "presentation" });
      if (item.dot) {
        header.appendChild(el(doc, "span", `fl-space-dot fl-space-${item.dot}`));
      }
      const label = el(doc, "span", "fl-menu-header-label");
      label.textContent = item.label;
      header.appendChild(label);
      panel.appendChild(header);
      continue;
    }
    const row = el(doc, "div", "fl-menu-item", {
      role: item.checked !== undefined ? "menuitemcheckbox" : "menuitem",
      tabindex: "-1",
      "aria-checked": item.checked !== undefined ? String(!!item.checked) : null,
      "aria-disabled": item.disabled ? "true" : null,
      "data-id": item.id || "",
      title: item.tooltip || null,
    });
    if (item.destructive) {
      row.classList.add("fl-destructive");
    }
    if (item.disabled) {
      row.classList.add("fl-disabled");
    }
    if (item.icon && typeof item.icon === "string" && /^<svg[\s>]/i.test(item.icon) && !/\son\w+\s*=/i.test(item.icon)) {
      const icon = el(doc, "span", "fl-menu-icon");
      icon.innerHTML = item.icon;
      row.appendChild(icon);
    }
    if (item.checked !== undefined) {
      row.appendChild(el(doc, "span", "fl-menu-check", { "aria-hidden": "true" }));
      row.classList.add("fl-checkable");
    }
    const label = el(doc, "span", "fl-menu-label");
    label.textContent = item.label;
    row.appendChild(label);
    if (item.shortcut) {
      const hint = el(doc, "span", "fl-menu-shortcut");
      hint.textContent = item.shortcut;
      row.appendChild(hint);
    }
    row.addEventListener("click", ev => {
      ev.preventDefault();
      if (item.disabled) {
        return;
      }
      if (item.checked !== undefined) {
        item.checked = !item.checked;
        row.setAttribute("aria-checked", String(item.checked));
      }
      if (typeof item.onActivate === "function") {
        item.onActivate(item, row, anchor, win);
      }
      closeActiveMenu(true);
    });
    row.addEventListener("mouseenter", () => {
      if (!row.classList.contains("fl-disabled")) {
        focusRow(row, rows, false);
      }
    });
    panel.appendChild(row);
    rows.push(row);
  }

  function focusRow(row, allRows, focus = true) {
    for (const r of allRows) {
      r.classList.toggle("fl-focus", r === row);
      r.setAttribute("tabindex", r === row ? "0" : "-1");
    }
    if (focus && typeof row.focus === "function") {
      row.focus();
    }
  }

  const onKey = ev => {
    if (!activeMenu || activeMenu.panel !== panel) {
      return;
    }
    const enabled = rows.filter(r => !r.classList.contains("fl-disabled"));
    const all = rows;
    const current = all.indexOf(doc.activeElement);
    switch (ev.key) {
      case "Escape":
        ev.preventDefault();
        ev.stopPropagation();
        closeActiveMenu(true);
        break;
      case "Tab":
        ev.preventDefault();
        closeActiveMenu(true);
        break;
      case "ArrowDown": {
        ev.preventDefault();
        if (!enabled.length) {
          break;
        }
        const idx = enabled.indexOf(all[current]);
        focusRow(enabled[(idx + 1 + enabled.length) % enabled.length], all);
        break;
      }
      case "ArrowUp": {
        ev.preventDefault();
        if (!enabled.length) {
          break;
        }
        const idx = enabled.indexOf(all[current]);
        focusRow(enabled[(idx - 1 + enabled.length) % enabled.length], all);
        break;
      }
      case "Home":
        ev.preventDefault();
        if (enabled.length) {
          focusRow(enabled[0], all);
        }
        break;
      case "End":
        ev.preventDefault();
        if (enabled.length) {
          focusRow(enabled[enabled.length - 1], all);
        }
        break;
      case "Enter":
      case " ": {
        if (current >= 0) {
          ev.preventDefault();
          const row = all[current];
          if (!row.classList.contains("fl-disabled")) {
            row.click();
          }
        }
        break;
      }
      default: {
        if (ev.key && ev.key.length === 1) {
          const ch = ev.key.toLowerCase();
          const match = enabled.find(r => (r.textContent || "").trim().toLowerCase().startsWith(ch));
          if (match) {
            focusRow(match, all);
          }
        }
      }
    }
  };

  const onPointerDown = ev => {
    if (!panel.contains(ev.target) && ev.target !== anchor) {
      closeActiveMenu(true);
    }
  };

  doc.addEventListener("keydown", onKey, true);
  doc.addEventListener("pointerdown", onPointerDown, true);
  const cleanup = () => {
    doc.removeEventListener("keydown", onKey, true);
    doc.removeEventListener("pointerdown", onPointerDown, true);
    if (typeof onClose === "function") {
      onClose();
    }
  };

  doc.documentElement.appendChild(panel);

  const rect = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : null;
  const panelRect = panel.getBoundingClientRect();
  const margin = 16;
  let left = x ?? (rect ? rect.left : 0);
  let top = y ?? (rect ? rect.bottom + 4 : 0);
  if (x === null && rect && left + panelRect.width > win.innerWidth - margin) {
    left = Math.max(margin, win.innerWidth - margin - panelRect.width);
  }
  if (x === null && rect && top + panelRect.height > win.innerHeight - margin) {
    top = Math.max(margin, rect.top - 4 - panelRect.height);
  }
  panel.style.left = `${Math.round(left)}px`;
  panel.style.top = `${Math.round(top)}px`;
  activeMenu = { win, panel, opener: anchor, cleanup };
  const first = rows.find(r => !r.classList.contains("fl-disabled")) || rows[0];
  if (first) {
    focusRow(first, rows, false);
  }
  return panel;
}

export function openDialog(win, { title, body, buttons, width = "420px", input = null, enterConfirms = null }) {
  return new Promise(resolve => {
    const doc = win.document;
    const previousFocus = doc.activeElement;
    const overlay = el(doc, "div", "fl-dialog-overlay", { "data-fl-dialog": "true" });
    const dialog = el(doc, "div", "fl-dialog", {
      role: "dialog",
      "aria-modal": "true",
      "aria-label": title,
    });
    dialog.style.setProperty("--fl-dialog-width", width);
    const heading = el(doc, "h1", "fl-dialog-title");
    heading.textContent = title;
    dialog.appendChild(heading);
    if (body) {
      const bodyEl = el(doc, "p", "fl-dialog-body");
      bodyEl.textContent = body;
      dialog.appendChild(bodyEl);
    }
    let inputEl = null;
    if (input) {
      inputEl = el(doc, "input", "fl-dialog-input", {
        type: input.type || "text",
        placeholder: input.placeholder || "",
        value: input.value || "",
      });
      dialog.appendChild(inputEl);
      if (input.error) {
        const err = el(doc, "p", "fl-dialog-error");
        err.textContent = input.error;
        dialog.appendChild(err);
      }
    }
    const actions = el(doc, "div", "fl-dialog-actions");
    dialog.appendChild(actions);
    const buttonEls = [];
    const finish = actionId => {
      if (finished) {
        return;
      }
      finished = true;
      doc.removeEventListener("keydown", onKey, true);
      overlay.remove();
      if (previousFocus && typeof previousFocus.focus === "function") {
        try {
          previousFocus.focus();
        } catch (_) {}
      }
      resolve({ action: actionId, value: inputEl ? inputEl.value : null });
    };
    let finished = false;
    for (const b of buttons) {
      const btn = el(doc, "button", "fl-button", { type: "button", "data-action": b.id });
      btn.classList.add(
        b.primary ? "fl-primary" : b.destructive ? "fl-destructive-filled" : "fl-secondary"
      );
      btn.textContent = b.label;
      btn.addEventListener("click", () => finish(b.id));
      actions.appendChild(btn);
      buttonEls.push(btn);
    }
    overlay.appendChild(dialog);
    doc.documentElement.appendChild(overlay);

    const focusables = () =>
      [...dialog.querySelectorAll("button, input, select, textarea, [tabindex]:not([tabindex='-1'])")].filter(
        n => !n.disabled && n.offsetParent !== null
      );

    function onKey(ev) {
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        finish("cancel");
        return;
      }
      if (ev.key === "Enter" && !(doc.activeElement && doc.activeElement.tagName === "TEXTAREA")) {
        // Never let Enter confirm a destructive dialog implicitly: only an
        // explicit primary button may be triggered. Destructive dialogs
        // have no primary (see confirmDialog), so Enter does nothing there.
        const primary = buttonEls.find(b => b.classList.contains("fl-primary"));
        if (primary) {
          ev.preventDefault();
          primary.click();
        }
        return;
      }
      if (ev.key === "Tab") {
        const list = focusables();
        if (!list.length) {
          return;
        }
        const idx = list.indexOf(doc.activeElement);
        ev.preventDefault();
        const next = ev.shiftKey ? (idx - 1 + list.length) % list.length : (idx + 1) % list.length;
        list[next].focus();
      }
    }
    doc.addEventListener("keydown", onKey, true);
    const first = inputEl || buttonEls[buttonEls.length - 1] || buttonEls[0];
    if (first) {
      try {
        first.focus();
        if (inputEl) {
          inputEl.select();
        }
      } catch (_) {}
    }
    if (typeof input?.onMount === "function") {
      input.onMount(dialog, overlay);
    }
  });
}

export function confirmDialog(win, { title, body, confirmLabel, cancelLabel = "Cancel", destructive = false }) {
  return openDialog(win, {
    title,
    body,
    buttons: [
      { id: "cancel", label: cancelLabel },
      { id: "confirm", label: confirmLabel, primary: !destructive, destructive },
    ],
  }).then(result => result.action === "confirm");
}

let toastSeq = 0;

export function showToast(win, { message, actionLabel = null, onAction = null, lifetime = 4000 }) {
  const doc = win.document;
  let host = doc.querySelector(".fl-toast-host");
  if (!host) {
    host = el(doc, "div", "fl-toast-host");
    doc.documentElement.appendChild(host);
  }
  const toast = el(doc, "div", "fl-toast", {
    role: "status",
    "aria-live": "polite",
    id: `fl-toast-${++toastSeq}`,
  });
  const text = el(doc, "span", "fl-toast-text");
  text.textContent = message;
  toast.appendChild(text);
  let timer = null;
  const dismiss = () => {
    if (timer) {
      win.clearTimeout(timer);
      timer = null;
    }
    toast.remove();
  };
  if (actionLabel) {
    const action = el(doc, "button", "fl-button fl-ghost fl-toast-action");
    action.textContent = actionLabel;
    action.addEventListener("click", ev => {
      ev.preventDefault();
      dismiss();
      if (typeof onAction === "function") {
        onAction();
      }
    });
    toast.appendChild(action);
  }
  host.appendChild(toast);
  if (lifetime > 0) {
    timer = win.setTimeout(dismiss, lifetime);
  }
  return { toast, dismiss };
}

export const FlourishUi = {
  openMenu,
  closeActiveMenu,
  openDialog,
  confirmDialog,
  showToast,
  applyThemeAttrs,
  resolveTransparency,
};
