import { getEventLabel } from '../puzzles/puzzle-events.js';

const VALID_RESULTS = new Set(['ok', '+2', 'dnf']);

export function generateSolveId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function normalizeSolve(entry, eventCode, normalizeScramble) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
  const result = entry.result ?? 'ok';
  if (!VALID_RESULTS.has(result)) return null;
  const rawTime = entry.baseTimeMs ?? entry.timeMs ?? (result === 'dnf' ? 0 : null);
  if (typeof rawTime !== 'number' && typeof rawTime !== 'string') return null;
  if (typeof rawTime === 'string' && !/^\d+(?:\.\d+)?$/.test(rawTime)) return null;
  const baseTimeMs = Number(rawTime);
  if (!Number.isFinite(baseTimeMs) || baseTimeMs < 0 || baseTimeMs > Number.MAX_SAFE_INTEGER - 2000) return null;
  const id = typeof entry.id === 'string' || typeof entry.id === 'number' ? String(entry.id) : '';
  return {
    id: id && id.length <= 128 ? id : generateSolveId(),
    baseTimeMs,
    timeMs: result === 'dnf' ? null : baseTimeMs + (result === '+2' ? 2000 : 0),
    result,
    tag: getEventLabel(eventCode),
    scramble: normalizeScramble(entry.scramble),
  };
}

export function normalizeHistory(entries, eventCode, normalizeScramble) {
  if (!Array.isArray(entries)) return [];
  const ids = new Set();
  return entries.map((entry) => normalizeSolve(entry, eventCode, normalizeScramble))
    .filter((entry) => {
      if (!entry) return false;
      if (ids.has(entry.id)) entry.id = generateSolveId();
      ids.add(entry.id);
      return true;
    });
}
