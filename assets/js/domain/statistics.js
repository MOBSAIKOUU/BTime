export const AVERAGE_SIZES = [5, 12, 25, 50, 100];

export function getSolveValue(entry) {
  if (!entry || entry.result === 'dnf') {
    return null;
  }

  const baseValue = Number(entry.baseTimeMs ?? entry.timeMs ?? 0);
  if (!Number.isFinite(baseValue)) {
    return null;
  }

  return entry.result === '+2' ? baseValue + 2000 : baseValue;
}

export function getTrimmedAverage(solves, solveCount, valueOf = getSolveValue) {
  if (solves.length < solveCount) {
    return { value: null, isDnf: false, solves: [], excludedIndices: [] };
  }
  const windowSolves = solves.slice(-solveCount);
  const ranked = windowSolves.map((solve, index) => ({
    index, value: valueOf(solve) ?? Infinity,
  })).sort((a, b) => (a.value - b.value) || (a.index - b.index));
  const trimCount = Math.ceil(solveCount * 0.05);
  const excludedIndices = [...ranked.slice(0, trimCount), ...ranked.slice(-trimCount)].map(solve => solve.index);
  const counted = ranked.slice(trimCount, -trimCount);
  const isDnf = counted.some(solve => !Number.isFinite(solve.value));
  return {
    value: isDnf ? null : counted.reduce((sum, solve) => sum + solve.value, 0) / counted.length,
    isDnf, solves: windowSolves, excludedIndices,
  };
}

export function getBestAverage(solves, solveCount) {
  let best = null;
  for (let end = solveCount; end <= solves.length; end += 1) {
    const average = getTrimmedAverage(solves.slice(end - solveCount, end), solveCount);
    if (!average.isDnf && average.value !== null && (!best || average.value < best.value)) best = average;
  }
  return best;
}
