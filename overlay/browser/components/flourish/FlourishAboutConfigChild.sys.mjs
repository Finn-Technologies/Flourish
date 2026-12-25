// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors
export class FlourishAboutConfigChild extends JSWindowActorChild {
  handleEvent(event) {
    if (event.type === "DOMContentLoaded") {
      const doc = event.target;
      if (doc.querySelector && !doc.querySelector("link[href*='aboutconfig.css']")) {
        const link = doc.createElement("link");
        link.rel = "stylesheet";
        link.href = "chrome://browser/content/flourish/aboutconfig.css";
        (doc.head || doc.documentElement).appendChild(link);
      }
    }
  }
}
