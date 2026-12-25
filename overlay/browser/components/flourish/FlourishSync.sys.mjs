// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors

// Sync to a local folder. Data is plain JSON or an AES-256-GCM envelope (PBKDF2-SHA-256, 600000 iterations).
const FORMAT = "flourish-sync";
const ENC_FORMAT = "flourish-sync-enc";
const PBKDF2_ITERATIONS = 600000;
const BACKUP_FIELDS = ["layout", "theme", "reduceTransparency", "newtab", "homepage", "suggestions", "spacesEnabled", "spaces", "folders", "pins", "splitView", "downloads", "shortcuts", "searchEngineName", "extensionSlugs"];

function toB64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}
function fromB64(str) {
  const bin = atob(str);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
async function deriveKey(passphrase, salt) {
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey("raw", enc.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}
export function exportState(state) {
  const out = {};
  for (const field of BACKUP_FIELDS) {
    if (state[field] !== undefined) out[field] = state[field];
  }
  return out;
}
export async function encryptBundle(data, passphrase) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(data)));
  return { format: ENC_FORMAT, version: 1, kdf: "PBKDF2-SHA-256", iterations: PBKDF2_ITERATIONS, salt: toB64(salt), iv: toB64(iv), data: toB64(cipher) };
}
export async function decryptBundle(envelope, passphrase) {
  if (!envelope || envelope.format !== ENC_FORMAT) throw new Error("Unsupported bundle format");
  const key = await deriveKey(passphrase, fromB64(envelope.salt));
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(envelope.iv) }, key, fromB64(envelope.data));
  return JSON.parse(new TextDecoder().decode(plain));
}
export async function syncNow(folder, { passphrase = "" } = {}) {
  const state = (await ChromeUtils.importESModule("chrome://browser/content/flourish/FlourishState.sys.mjs")).FlourishState.get();
  if (!folder) throw new Error("Choose a sync folder first.");
  const dir = PathUtils.join(folder, "Flourish Sync");
  await IOUtils.makeDirectory(dir, { ignoreExisting: true, createAncestors: true });
  let local = exportState(state);
  const dataPath = PathUtils.join(dir, "data.json");
  const manifestPath = PathUtils.join(dir, "manifest.json");
  // Merge remote state when present.
  let remote = null;
  try {
    if (await IOUtils.exists(dataPath)) {
      const raw = JSON.parse(await IOUtils.readUTF8(dataPath));
      remote = raw && raw.format === FORMAT ? raw.data : null;
      if (remote) {
        const merged = { ...remote, ...local };
        for (const key of ["folders", "pins", "spaces"]) {
          if (Array.isArray(remote[key])) {
            const seen = new Set((local[key] || []).map(x => JSON.stringify(x)));
            merged[key] = [...(local[key] || []), ...remote[key].filter(x => !seen.has(JSON.stringify(x)))];
          }
        }
        local = merged;
      }
    }
  } catch (_) {}
  let payload;
  if (passphrase) {
    payload = JSON.stringify(await encryptBundle({ format: FORMAT, version: 1, data: local }, passphrase));
    await IOUtils.writeUTF8(PathUtils.join(dir, "data.enc"), payload);
  } else {
    payload = JSON.stringify({ format: FORMAT, version: 1, data: local }, null, 2);
    await IOUtils.writeUTF8(dataPath, payload);
  }
  await IOUtils.writeUTF8(manifestPath, JSON.stringify({ format: FORMAT, version: 1, encrypted: !!passphrase, updatedAt: Date.now() }, null, 2));
  return { merged: local, remote };
}
export const FlourishSync = { exportState, encryptBundle, decryptBundle, syncNow };
