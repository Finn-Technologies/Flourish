// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors
export class FlourishRedirectChild extends JSWindowActorChild {
  handleEvent(event) {
    if (event.type === "DOMContentLoaded") {
      const href = this.contentWindow.location.href;
      this.sendQuery("FlourishRedirect:Route", { href }).catch(() => {});
    }
  }
}
