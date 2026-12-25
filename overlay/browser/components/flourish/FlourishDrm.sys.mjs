// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors
import { FlourishState } from "chrome://browser/content/flourish/FlourishState.sys.mjs";

export const DRM_UNAVAILABLE = "DRM playback is not available on this device.";
export const DRM_DOWNLOAD_FAILED = "Widevine could not be downloaded. Check your connection and try again.";

export function isAvailable() {
  try { return Services.prefs.getBoolPref("flourish.drm.supported", true); } catch (_) { return false; }
}
export async function setEnabled(value) {
  const on = !!value;
  await FlourishState.update(d => { d.drmEnabled = on; });
  try { Services.prefs.setBoolPref("media.eme.enabled", on); } catch (_) {}
  return on;
}
export const FlourishDrm = { isAvailable, setEnabled, DRM_UNAVAILABLE, DRM_DOWNLOAD_FAILED };
