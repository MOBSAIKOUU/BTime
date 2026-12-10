export function formatTime(ms) {
  // Round before splitting so 59.995 seconds carries into the next minute.
  const hundredths = Math.round(ms / 10);
  const minutes = Math.floor(hundredths / 6000);
  const seconds = (hundredths % 6000) / 100;

  if (minutes > 0) {
    return `${minutes}:${seconds.toFixed(2).padStart(5, '0')}`;
  }
  return `${seconds.toFixed(2)}`;
}

/**
 * Formats a statistical metric value or returns '--' when missing.
 * @param {number|null|undefined} value
 * @returns {string}
 */
export function formatMetric(value) {
  return value === null || value === undefined || Number.isNaN(value) ? '--' : formatTime(value);
}

export function parseManualTime(value) {
  if (typeof value !== 'string' || value.length > 64) return null;
  const enteredTime = value.trim().toLowerCase();
  if (enteredTime === 'dnf') {
    return { timeMs: 0, result: 'dnf' };
  }

  const match = enteredTime.match(/^(\d+(?::\d{1,2})?(?:\.\d+)?)(\+2)?$/);
  if (!match) {
    return null;
  }

  const numericTime = match[1];
  let timeMs;
  if (numericTime.includes(':')) {
    const [minutes, seconds] = numericTime.split(':').map(Number);
    if (seconds >= 60) return null;
    timeMs = Math.round((minutes * 60 + seconds) * 1000);
  } else if (numericTime.includes('.')) {
    timeMs = Math.round(Number(numericTime) * 1000);
  } else {
    // The final four digits are SScc; any preceding digits are minutes.
    const digits = Number(numericTime);
    if (!Number.isSafeInteger(digits)) return null;
    timeMs = Math.floor(digits / 10000) * 60000 + (digits % 10000) * 10;
  }

  if (!Number.isSafeInteger(timeMs) || timeMs <= 0 || timeMs > Number.MAX_SAFE_INTEGER - 2000) {
    return null;
  }

  return { timeMs, result: match[2] ? '+2' : 'ok' };
}
