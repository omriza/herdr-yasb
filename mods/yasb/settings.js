// Per-screen settings, kept in the mod's localStorage.
const KEY = "yasb.settings";
const DEFAULTS = { autoFold: true, idleMinutes: 30 };

export function loadSettings() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return { ...DEFAULTS }; }
}

export function saveSettings(s) {
  localStorage.setItem(KEY, JSON.stringify(s));
}
