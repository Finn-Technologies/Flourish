/* Flourish (FinnOS Browser) - Unified Error Page Controller (MIT) */
(() => {
  "use strict";

  const ERROR_CATALOG = {
    offline: {
      label: "Offline",
      category: "Network",
      severity: "info",
      code: "NS_ERROR_OFFLINE",
      illustration: "brand/error-offline.svg",
      title: "No internet connection",
      summary: "Flourish cannot reach the web right now. Your open tabs are safe and ready to reload once you reconnect.",
      tips: [
        "Check Wi-Fi, Ethernet, or airplane mode in FinnOS Settings.",
        "If you are on a public network, try opening the sign-in page.",
        "Reload this tab after the connection returns.",
      ],
    },
    dns: {
      label: "DNS",
      category: "Address lookup",
      severity: "info",
      code: "NS_ERROR_UNKNOWN_HOST",
      illustration: "brand/error-dns.svg",
      title: "Server not found",
      summary: "The website address could not be resolved. Check for typos or try again in a moment.",
      tips: [
        "Verify the spelling of the domain name.",
        "Confirm your DNS resolver or VPN is reachable.",
        "If the site is new, wait a few minutes and reload.",
      ],
    },
    refused: {
      label: "Refused",
      category: "Connection",
      severity: "warning",
      code: "NS_ERROR_CONNECTION_REFUSED",
      illustration: "brand/error-server.svg",
      title: "Connection refused",
      summary: "The server actively rejected the connection request on this port.",
      tips: [
        "Make sure the local or remote service is running.",
        "Check whether a firewall is blocking the port.",
        "Retry once the service finishes restarting.",
      ],
    },
    timeout: {
      label: "Timeout",
      category: "Connection",
      severity: "warning",
      code: "NS_ERROR_NET_TIMEOUT",
      illustration: "brand/error-timeout.svg",
      title: "Connection timed out",
      summary: "The server took too long to respond. It may be overloaded or temporarily unreachable.",
      tips: [
        "Check if other websites load normally.",
        "Try again in a few seconds.",
        "If you are behind a proxy or VPN, verify its status.",
      ],
    },
    reset: {
      label: "Reset",
      category: "Connection",
      severity: "warning",
      code: "NS_ERROR_NET_RESET",
      illustration: "brand/error-offline.svg",
      title: "Connection interrupted",
      summary: "The connection was reset while the page was loading.",
      tips: [
        "Wait a moment and press Try again.",
        "Switch networks if the signal is unstable.",
        "If you were paying for something, check the payment status before you submit the form again.",
      ],
    },
    tls: {
      label: "TLS / SSL",
      category: "Security",
      severity: "danger",
      code: "SEC_ERROR_UNKNOWN_ISSUER",
      illustration: "brand/error-security.svg",
      title: "Secure connection failed",
      summary: "Flourish could not verify this site's certificate. The page was not loaded to protect your data.",
      tips: [
        "Do not enter passwords or sensitive details on unverified sites.",
        "Check that your system clock and date are accurate.",
        "Contact the site owner if the certificate has expired.",
      ],
    },
    blocked: {
      label: "Blocked",
      category: "Safety",
      severity: "danger",
      code: "NS_ERROR_PHISHING_URI",
      illustration: "brand/error-blocked.svg",
      title: "Site blocked for your safety",
      summary: "This address was blocked because it matches a known phishing, malware, or security policy rule.",
      tips: [
        "Go back to the previous page to stay protected.",
        "Double-check the domain for look-alike characters.",
        "Only proceed if your administrator explicitly trusts this address.",
      ],
    },
    http5xx: {
      label: "5xx Server",
      category: "Server error",
      severity: "warning",
      code: "HTTP_503_SERVICE_UNAVAILABLE",
      illustration: "brand/error-server.svg",
      title: "Server temporarily unavailable",
      summary: "The website reached your browser, but reported an internal problem while answering the request.",
      tips: [
        "Wait a moment and try reloading the page.",
        "The issue is on the website's side, not your device.",
        "Check the service's status page if the outage persists.",
      ],
    },
    http404: {
      label: "404 Not Found",
      category: "HTTP",
      severity: "info",
      code: "HTTP_404_NOT_FOUND",
      illustration: "brand/error-dns.svg",
      title: "Page not found",
      summary: "The server responded, but there is nothing at this exact address.",
      tips: [
        "Check the URL path for missing or misspelled words.",
        "Go back to the site's home page or use search.",
        "The page may have been moved or removed.",
      ],
    },
    crash: {
      label: "Tab Crash",
      category: "Recovery",
      severity: "danger",
      code: "TAB_CRASHED",
      illustration: "brand/error-crash.svg",
      title: "This tab stopped responding",
      summary: "A web page crashed unexpectedly, but the rest of Flourish and your other tabs kept running safely.",
      tips: [
        "Press Try again to restore this tab cleanly.",
        "Close unused heavy tabs if memory is low.",
        "If it repeats, test without extensions on this site.",
      ],
    },
  };

  const params = new URLSearchParams(window.location.search);
  const rawType = (params.get("type") || "offline").toLowerCase();
  const type = ERROR_CATALOG[rawType] ? rawType : "offline";
  const spec = ERROR_CATALOG[type];
  const targetUrl = params.get("url") || "";
  const customCode = params.get("code") || spec.code;

  document.title = `${spec.title} · Flourish`;
  document.body.dataset.severity = spec.severity;

  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };

  setText("er-category", spec.category);
  setText("er-cat-detail", spec.category);
  setText("er-title", spec.title);
  setText("er-summary", spec.summary);
  setText("er-code", customCode);
  setText("er-time", new Date().toLocaleString());

  const img = document.getElementById("er-illustration");
  if (img) img.src = spec.illustration;

  let hostText = "Unknown";
  if (targetUrl) {
    const targetEl = document.getElementById("er-target");
    if (targetEl) {
      targetEl.textContent = targetUrl;
      targetEl.hidden = false;
    }
    try {
      hostText = new URL(targetUrl).hostname || targetUrl;
    } catch (_) {
      hostText = targetUrl;
    }
  }
  setText("er-host", hostText);

  const tipsEl = document.getElementById("er-tips");
  if (tipsEl) {
    tipsEl.textContent = "";
    for (const tip of spec.tips) {
      const li = document.createElement("li");
      li.textContent = tip;
      tipsEl.append(li);
    }
  }

  document.getElementById("er-retry")?.addEventListener("click", () => {
    if (targetUrl && /^https?:\/\//i.test(targetUrl)) {
      window.location.assign(targetUrl);
    } else {
      window.location.reload();
    }
  });

  document.getElementById("er-back")?.addEventListener("click", () => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.location.assign("newtab.html");
    }
  });

  const copyBtn = document.getElementById("er-copy");
  copyBtn?.addEventListener("click", async () => {
    const payload = [
      `Flourish Error Report`,
      `Title: ${spec.title}`,
      `Code: ${customCode}`,
      `Category: ${spec.category}`,
      `Host: ${hostText}`,
      `Time: ${new Date().toISOString()}`,
    ].join("\n");
    let label = "Copied";
    try {
      await navigator.clipboard.writeText(payload);
    } catch (_) {
      label = "Unavailable";
    }
    copyBtn.textContent = label;
    // Restore when focus or the pointer leaves instead of hiding the
    // confirmation behind a timer.
    const reset = () => {
      copyBtn.textContent = "Copy details";
      copyBtn.removeEventListener("blur", reset);
      copyBtn.removeEventListener("pointerleave", reset);
    };
    if (copyBtn._flResetCopy) copyBtn._flResetCopy();
    copyBtn._flResetCopy = reset;
    copyBtn.addEventListener("blur", reset);
    copyBtn.addEventListener("pointerleave", reset);
  });

  const switcher = document.getElementById("er-switcher");
  const isPreview = params.get("preview") === "1";
  if (switcher && isPreview) {
    switcher.hidden = false;
    switcher.textContent = "";
    for (const [key, item] of Object.entries(ERROR_CATALOG)) {
      const a = document.createElement("a");
      a.className = "er-sw-btn" + (key === type ? " is-active" : "");
      a.href = `error.html?type=${encodeURIComponent(key)}&preview=1`;
      a.textContent = item.label;
      switcher.append(a);
    }
  }
})();
