import { EVENTS } from '../puzzles/puzzle-events.js';

export function createPreferences(getStorage) {
  const STORAGE_KEY = 'bcube-timer-history';
  const EVENT_STORAGE_KEY = 'bcube-timer-event';
  const INSPECTION_STORAGE_KEY = 'bcube-timer-inspection';
  const THEME_STORAGE_KEY = 'bcube-timer-theme';
  const HOLD_TO_START_STORAGE_KEY = 'bcube-timer-hold-to-start';
  const MANUAL_TIME_STORAGE_KEY = 'bcube-timer-manual-time';
  const HIDE_TIME_STORAGE_KEY = 'bcube-timer-hide-time';

  const MAX_SCRAMBLE_LENGTH = 10000;
  const MAX_STORAGE_LENGTH = 1000000;

  const VALID_PALETTES = [
    'light',
    'night',
    'spidey',
    'tuxedo',
    'cartoon',
    'shell-pink',
    'dessert',
    'purple',
    'purple-mango',
    'chessboard',
    'oilspill',
    'sunrise',
    'shibuya',
    'christmas',
    'halloween',
    'milk-stick',
    'conan-blue',
  ];

  function eventStorageKey(eventCode) {
    return eventCode === '333' ? STORAGE_KEY : `${STORAGE_KEY}-${eventCode}`;
  }

  function scrambleStorageKey(eventCode) {
    return `bcube-timer-scramble-${eventCode}`;
  }

  // Treat persisted data as untrusted; all rendering continues to use textContent.
  function readStoredValue(key, fallback = null) {
    try {
      const value = getStorage().getItem(key);
      return value !== null && value.length <= MAX_STORAGE_LENGTH ? value : fallback;
    } catch {
      return fallback;
    }
  }

  function readStoredJson(key, fallback = null) {
    const value = readStoredValue(key);
    if (value === null) return fallback;
    try { return JSON.parse(value); } catch { return fallback; }
  }

  function writeStoredValue(key, value) {
    try { getStorage().setItem(key, value); } catch { /* Storage is optional. */ }
  }

  function readBooleanPreference(key, fallback) {
    const value = readStoredJson(key);
    return typeof value === 'boolean' ? value : fallback;
  }

  function normalizeScramble(value) {
    return typeof value === 'string' && value.length <= MAX_SCRAMBLE_LENGTH &&
      !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f<>]/.test(value)
      ? value.trim() : '';
  }

  function loadSavedScramble(eventCode) {
    return normalizeScramble(readStoredValue(scrambleStorageKey(eventCode), ''));
  }

  function saveScramble(eventCode, value) {
    const normalized = normalizeScramble(value);
    if (normalized) writeStoredValue(scrambleStorageKey(eventCode), normalized);
  }

  function loadEventPreference() {
    const saved = readStoredValue(EVENT_STORAGE_KEY);
    return EVENTS.some((event) => event.code === saved) ? saved : '333';
  }

  function saveEventPreference(currentEvent) {
    writeStoredValue(EVENT_STORAGE_KEY, currentEvent);
  }

  function loadInspectionPreference() {
    return readBooleanPreference(INSPECTION_STORAGE_KEY, true);
  }

  function saveInspectionPreference(inspectionEnabled) {
    writeStoredValue(INSPECTION_STORAGE_KEY, JSON.stringify(inspectionEnabled));
  }

  function loadThemePreference() {
    try {
      const saved = readStoredValue(THEME_STORAGE_KEY);
      if (saved === null) {
        return 'light';
      }

      const parsed = JSON.parse(saved);
      if (typeof parsed === 'boolean') {
        return parsed ? 'night' : 'light';
      }

      const normalized = typeof parsed === 'string' ? parsed.toLowerCase() : parsed;
      if (normalized === 'liquid-glass') {
        writeStoredValue(THEME_STORAGE_KEY, JSON.stringify('tuxedo'));
        return 'tuxedo';
      }
      return VALID_PALETTES.includes(normalized) ? normalized : 'light';
    } catch (error) {
      return 'light';
    }
  }

  function saveThemePreference(colorPalette) {
    writeStoredValue(THEME_STORAGE_KEY, JSON.stringify(colorPalette));
  }

  function loadHoldToStartPreference() {
    return readBooleanPreference(HOLD_TO_START_STORAGE_KEY, false);
  }

  function saveHoldToStartPreference(holdToStartEnabled) {
    writeStoredValue(HOLD_TO_START_STORAGE_KEY, JSON.stringify(holdToStartEnabled));
  }

  function loadManualTimeEntryPreference() {
    return readBooleanPreference(MANUAL_TIME_STORAGE_KEY, false);
  }

  function saveManualTimeEntryPreference(manualTimeEntryEnabled) {
    writeStoredValue(MANUAL_TIME_STORAGE_KEY, JSON.stringify(manualTimeEntryEnabled));
  }

  function loadHideTimePreference() {
    return readBooleanPreference(HIDE_TIME_STORAGE_KEY, false);
  }

  function saveHideTimePreference(hideTimeWhileSolving) {
    writeStoredValue(HIDE_TIME_STORAGE_KEY, JSON.stringify(hideTimeWhileSolving));
  }

  return {
    eventStorageKey,
    readStoredValue,
    writeStoredValue,
    normalizeScramble,
    loadSavedScramble,
    saveScramble,
    loadEventPreference,
    saveEventPreference,
    loadInspectionPreference,
    saveInspectionPreference,
    loadHoldToStartPreference,
    saveHoldToStartPreference,
    loadManualTimeEntryPreference,
    saveManualTimeEntryPreference,
    loadHideTimePreference,
    saveHideTimePreference,
    loadThemePreference,
    saveThemePreference,
  };
}
