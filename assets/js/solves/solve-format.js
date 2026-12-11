import { formatTime } from './solve-time.js';
import { getSolveValue } from './solve-statistics.js';

export function formatHistoryValue(entry) {
  if (!entry || entry.result === 'dnf') {
    return 'DNF';
  }

  const value = getSolveValue(entry);
  if (value === null) {
    return 'DNF';
  }

  return entry.result === '+2' ? `${formatTime(value)} +2` : formatTime(value);
}
