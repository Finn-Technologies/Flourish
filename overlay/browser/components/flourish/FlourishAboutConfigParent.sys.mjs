// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors
export class FlourishAboutConfigParent extends JSWindowActorParent {
  receiveMessage(message) {
    if (message.name === "FlourishAboutConfig:Inject") {
      return null;
    }
  }
}
