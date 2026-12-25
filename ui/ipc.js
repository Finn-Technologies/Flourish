/* Flourish (FinnOS Browser) — file:// content -> browser chrome bridge client (MIT)
 *
 * The browser chrome process observes navigations to chrome/bridge.html?d=...
 * through a tab progress listener (see bridge/flourish.cfg). A hidden iframe
 * is the only channel that works reliably across Gecko's content/chrome
 * process boundary without privileged content scripts. */
(() => {
  "use strict";

  let frame = null;
  let seq = 0;

  function send(message) {
    try {
      if (!frame || !frame.isConnected) {
        frame = document.createElement("iframe");
        frame.setAttribute("aria-hidden", "true");
        frame.tabIndex = -1;
        frame.style.cssText = "position:fixed;width:0;height:0;border:0;opacity:0;pointer-events:none;";
        (document.body || document.documentElement).appendChild(frame);
      }
      seq += 1;
      frame.src = `bridge.html?d=${encodeURIComponent(JSON.stringify(message))}&n=${seq}`;
      return true;
    } catch (_) {
      return false;
    }
  }

  window.FlourishIPC = { send };
})();
